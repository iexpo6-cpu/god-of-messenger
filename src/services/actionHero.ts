/**
 * 저장한 내 캐릭터를 실시간 전투의 싸움꾼으로 바꾼다.
 * 능력치·장비·숙련·스킬은 게임의 계산식을 그대로 쓰고, 실시간에 맞게 적의 체력과 피해만 범위 안으로 맞춘다.
 */
import { SkillType } from '../types';
import type { Character, Enemy, Skill } from '../types';
import { calculateDamage } from '../utils/damageCalculation';
import { calculateFinalStats } from '../utils/statCalculation';
import { getEntityAllCombatSkills } from '../utils/combatStyleUtils';
import { applyConsumableEffect } from '../utils/consumableEffects';
import { checkSkillWeaponRequirement } from '../utils/weaponRequirements';
import { generateProceduralEnemy } from '../utils/enemyGeneration';
import { getSaveSlotKey } from '../utils/npcGeneration';
import { decompressData } from '../utils/saveDataCompression';
import { GameStorage } from '../storage';
import { resolveEntityRpgSprite } from './rpgSpriteManifest';
import { isRangedWeaponFx, weaponFxKind } from './weaponFxService';
import { monsterSheetUrl } from './monsterSheets';
import { makeFighter, type Fighter, type SkillId, type Slot } from './actionCombat';

export interface SlotInfo { num: number; name: string; level: number }

export const listSaves = async (): Promise<SlotInfo[]> => {
    const found: SlotInfo[] = [];
    for (let num = 0; num <= 10; num++) {
        const data = await GameStorage.get(getSaveSlotKey(num)).catch(() => null);
        if (data?.character) found.push({ num, name: data.character.name || '이름 없음', level: data.character.level || 1 });
    }
    return found;
};

export const loadSave = async (num: number): Promise<Character | null> => {
    const key = getSaveSlotKey(num);
    const data = await GameStorage.getFull(key).catch(() => GameStorage.get(key));
    return data?.character || null;
};

/** 내보낸 .sav 파일의 내용 */
export const readSaveFile = async (text: string): Promise<Character | null> => (await decompressData(text.trim()))?.character || null;

const dealt = (attacker: any, target: any, skill: Skill | undefined, owner: Character) => {
    const r = calculateDamage(attacker, target, skill, owner, { skipHitRoll: true });
    return { damage: r.isNullified ? 1 : r.damage + (r.additionalDamage || []).reduce((s, a) => s + a.damage, 0), crit: r.isCrit };
};

/** 스킬 목록에서 세 칸을 고른다: 센 것 위주로, 회복이 있으면 한 칸 */
const pickKit = (skills: Skill[]) => {
    const power = (s: Skill) => (s.powerRatio || 100) + (s.level || 1);
    const attacks = skills.filter(s => s.type === SkillType.PHYSICAL || s.type === SkillType.MAGIC).sort((a, b) => power(b) - power(a));
    const heal = skills.find(s => s.type === SkillType.HEAL);
    const area = attacks.find(s => s.targetType === 'aoe' && s.type === SkillType.PHYSICAL);
    const magic = attacks.find(s => s.type === SkillType.MAGIC && s !== area);
    const rush = attacks.find(s => s !== area && s !== magic);
    const chosen: Array<[Skill, Slot['form']]> = [];
    if (rush) chosen.push([rush, rush.type === SkillType.MAGIC ? 'blast' : 'rush']);
    if (area) chosen.push([area, 'spin']);
    if (magic) chosen.push([magic, 'blast']);
    for (const s of attacks) {
        if (chosen.length >= (heal ? 2 : 3)) break;
        if (!chosen.some(c => c[0] === s)) chosen.push([s, s.type === SkillType.MAGIC ? 'blast' : s.targetType === 'aoe' ? 'spin' : 'rush']);
    }
    const list = chosen.slice(0, heal ? 2 : 3);
    if (heal) list.push([heal, 'heal']);
    return list;
};

const cooldownOf = (form: Slot['form']) => ({ rush: 3500, spin: 5500, blast: 8000, heal: 12000, buff: 16000, blink: 4000, item: 3000 })[form];

const skillSlot = (entity: any, skill: Skill, maxMp: number): Slot | null => {
    const form: Slot['form'] | null = skill.type === SkillType.PHYSICAL ? (skill.targetType === 'aoe' ? 'spin' : 'rush')
        : skill.type === SkillType.MAGIC || skill.type === SkillType.DEBUFF ? 'blast'
            : skill.type === SkillType.HEAL ? 'heal'
                : skill.type === SkillType.BUFF ? 'buff'
                    : skill.type === SkillType.TELEPORT ? 'blink' : null;
    if (!form) return null;
    return {
        name: skill.name, form,
        mp: Math.min(skill.mpCost || 0, Math.floor(maxMp * 0.5)),
        cooldown: cooldownOf(form),
        heal: form === 'heal' ? Math.min(0.5, (Number(skill.effectFormula?.match(/(\d+)\s*%/)?.[1]) || 25) / 100) : undefined,
        strikes: form === 'blink' && /STR|INT/i.test(skill.effectFormula || ''),
        locked: !checkSkillWeaponRequirement(entity, skill).isAllowed,
        source: { skill }
    };
};

/** 게임의 전투 퀵슬롯(최대 10칸)을 그대로 옮긴다. 비워 둔 캐릭터는 가진 스킬과 회복약으로 채운다 */
const quickSlots = (character: Character, maxMp: number) => {
    const skills = getEntityAllCombatSkills(character).filter(s => s.type !== SkillType.PASSIVE);
    const potion = (name: string): Slot | null => {
        const same = (character.inventory || []).filter(i => i.name === name);
        if (!same.length || same[0].type !== 'Consumable') return null;
        const effect = applyConsumableEffect(structuredClone(character), structuredClone(same[0]));
        const restore = { hp: Math.max(0, Math.round(effect.hpGain || 0)), mp: Math.max(0, Math.round(effect.mpGain || 0)) };
        return restore.hp || restore.mp ? { name, form: 'item', mp: 0, cooldown: cooldownOf('item'), restore, count: same.length, source: { item: same[0] } } : null;
    };
    let names = Array.from({ length: 10 }, (_, i) => character.skillShortcuts?.[i] || '');
    if (!names.some(Boolean)) {
        const best = [...skills].sort((a, b) => (b.powerRatio || 0) - (a.powerRatio || 0)).map(s => s.name);
        const potions = [...new Set((character.inventory || []).filter(i => i.type === 'Consumable').map(i => i.name))].filter(n => potion(n)).slice(0, 2);
        const list = [...best.slice(0, 10 - potions.length), ...potions.map(n => `[ITEM] ${n}`)];
        names = Array.from({ length: 10 }, (_, i) => list[i] || '');
    }
    const kit: Partial<Record<SkillId, Slot>> = {};
    const skillOf: Partial<Record<SkillId, Skill>> = {};
    names.forEach((name, i) => {
        if (!name) return;
        const id = `s${i + 1}` as SkillId;
        const skill = name.startsWith('[ITEM]') ? undefined : skills.find(s => s.name === name || s.id === name);
        const slot = skill ? skillSlot(character, skill, maxMp) : potion(name.replace(/^\[ITEM\]\s*/, ''));
        if (!slot) return;
        kit[id] = slot;
        if (skill) skillOf[id] = skill;
    });
    return { kit, skillOf };
};

const fighterOf = (entity: any, owner: Character, id: string, role: 'player' | 'companion'): Fighter => {
    const stats = calculateFinalStats(entity).finalStats;
    const weapon = weaponFxKind(entity) || 'knuckle';
    const ranged = isRangedWeaponFx(weapon);
    const loc = owner.currentLocation;
    const picked = pickKit(entity.skills || []);
    const maxMp = Math.max(1, stats.maxMp || 1);
    const own = role === 'player' ? quickSlots(entity, maxMp) : null;
    const kit: Partial<Record<SkillId, Slot>> = own?.kit || {};
    const skillOf: Partial<Record<SkillId, Skill>> = own?.skillOf || {};
    if (!own) picked.forEach(([skill, form], i) => {
        const slot = `s${i + 1}` as SkillId;
        skillOf[slot] = skill;
        kit[slot] = {
            name: skill.name, form,
            mp: Math.min(skill.mpCost || 0, Math.floor(maxMp * 0.5)),
            cooldown: form === 'rush' ? 4000 : form === 'spin' ? 6000 : form === 'blast' ? 9000 : 14000,
            heal: form === 'heal' ? Math.min(0.5, (Number(skill.effectFormula?.match(/(\d+)\s*%/)?.[1]) || 25) / 100) : undefined,
            source: { skill }
        };
    });
    return makeFighter({
        id, role, name: entity.name, team: 'ally',
        hp: stats.maxHp, maxMp, power: stats.str || 10, ranged, weapon,
        speed: role === 'player' ? 340 : 300, reach: weapon === 'spear' ? 94 : 76, size: role === 'player' ? 86 : 82,
        spriteUrl: resolveEntityRpgSprite(entity, loc?.region, loc?.nation).url,
        kit,
        fxOwner: { shinryokuType: entity.shinryokuType, classTier: entity.classTier, weaponFxColor: entity.weaponFxColor, customElementFx: entity.customElementFx },
        calc: (target, slot) => {
            const enemy = (target as Fighter & { data?: Enemy }).data;
            if (!enemy) return { damage: stats.str };
            const hit = dealt(entity, enemy, undefined, owner);
            // 턴제 계산식은 방어력이 높으면 1까지 떨어진다. 실시간에서는 때리는 만큼 줄어야 해서 최소 피해를 둔다
            const basic = { damage: Math.max(hit.damage, Math.round(Math.max(stats.str || 0, stats.int || 0) * 0.35)), crit: hit.crit };
            const skill = skillOf[slot];
            if (!skill) return basic;
            const r = dealt(entity, enemy, skill, owner);
            // 대기 시간이 있는 기술이 평타보다 약하면 재미가 없다
            return { damage: Math.max(r.damage, basic.damage * 1.7), crit: r.crit };
        }
    });
};

/** 동료가 혼자 다 쓸어버리지 않게 주인공보다 약하게 친다 */
const COMPANION_POWER = 0.55;

const asCompanion = (f: Fighter): Fighter => {
    const calc = f.calc!;
    f.calc = (target, slot) => { const r = calc(target, slot); return { damage: r.damage * COMPANION_POWER, crit: r.crit }; };
    return f;
};

export const heroParty = (character: Character): Fighter[] => [
    fighterOf(character, character, 'me', 'player'),
    ...(character.companions || []).slice(0, 2).map((c, i) => asCompanion(fighterOf(c, character, `ally_${i}`, 'companion')))
];

/** 동작 시트가 있는 몬스터를 내 레벨로 만든다 */
export const enemyPool = (level: number): Enemy[] => {
    const found = new Map<string, Enemy>();
    for (let i = 0; i < 600 && found.size < 6; i++) {
        const e: any = generateProceduralEnemy(Math.max(1, level - (i > 300 ? i % level : 0)));
        if (monsterSheetUrl(e.visualUrl)) found.set(e.name, e);
    }
    return [...found.values()];
};

/** 내 캐릭터의 평타 한 대를 기준으로 적의 체력과 피해를 맞춘다 */
export const enemyFighter = (party: Fighter[], data: Enemy, f: Partial<Fighter> & { id: string; role: 'monster' | 'boss' }): Fighter => {
    const me = party[0];
    const boss = f.role === 'boss';
    const enemy = { ...data, stats: { ...data.stats } } as Enemy;
    const probe = me.calc!({ data: enemy } as any, 'attack').damage;
    const own = enemy.maxHp || enemy.stats.maxHp || enemy.stats.hp || probe * 8;
    const hp = Math.round(boss ? probe * 170 : Math.max(probe * 6, Math.min(probe * 13, own)));
    const fighter = makeFighter({ name: data.name, visualUrl: (data as any).visualUrl, team: 'enemy', hp, power: 1, ...f }) as Fighter & { data?: Enemy };
    fighter.data = enemy;
    fighter.calc = target => {
        const ally = party.find(p => p.id === target.id);
        // 몬스터의 공격력은 게임 계산식을 따르되, 한 대가 최대 HP 의 일정 범위를 벗어나지 않게 한다
        const entity = ally && heroEntity.get(ally);
        const raw = entity ? dealt(enemy, entity.entity, undefined, entity.owner).damage : target.maxHp * 0.03;
        const [lo, hi] = boss ? [0.045, 0.09] : [0.035, 0.07];
        return { damage: Math.max(target.maxHp * lo, Math.min(target.maxHp * hi, raw)) };
    };
    return fighter;
};

/** 적이 때릴 때 필요한 원래 인물 */
const heroEntity = new WeakMap<Fighter, { entity: any; owner: Character }>();

export const rememberHeroes = (party: Fighter[], character: Character) =>
    party.forEach((f, i) => heroEntity.set(f, { entity: i ? character.companions![i - 1] : character, owner: character }));
