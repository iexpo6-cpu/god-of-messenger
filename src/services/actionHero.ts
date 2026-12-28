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
import { isRangedWeaponFx, weaponFxKind, weaponGradeOf } from './weaponFxService';
import { monsterSheetUrl } from './monsterSheets';
import { buildBg3AllyUnits, buildBg3EnemyUnits, extractStatusEffectsFromSkill } from './bg3ArenaEngine';
import { applyBg3CombatStartPassives, getBg3ResurrectionPercent, isBg3ResurrectionSkill } from './bg3CombatSyncBridge';
import { resolveBg3AttackShinryoku } from './bg3ElementCombos';
import { BOND_IDS } from './actionExtras';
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

/** 전투 중에 건 버프·디버프를 뺀 인물 */
const clean = (f: Fighter) => ({ ...f.entity, statusEffects: (f.entity.statusEffects || []).filter((e: any) => !f.timers?.[e.name]) });

/** 걸려 있는 버프·디버프에서 이름이 맞는 능력치의 퍼센트를 더한다. 기운 조화·상충으로 줄어든 값이다 */
const percentOf = (f: Fighter, wanted: (stat: string) => boolean) => (f.entity?.statusEffects || [])
    .filter((e: any) => f.timers?.[e.name])
    .flatMap((e: any) => String(e.effect || '').replace(/\[[^\]]*\]/g, '').split(','))
    .reduce((sum: number, clause: string) => {
        const m = clause.trim().match(/^(.+?)\s*([+-]\d+(?:\.\d+)?)%/);
        return m && wanted(m[1].trim()) ? sum + Number(m[2]) : sum;
    }, 0);

/**
 * 버프·디버프가 피해를 몇 배로 바꾸는지. 화면에 보이는 퍼센트 그대로 곱한다:
 * 때리는 쪽의 공격 능력치(물리 STR, 마법 INT)만큼 늘고, 맞는 쪽의 DEF 만큼 준다.
 * 실시간에서는 피해를 일정 범위로 맞추기 때문에, 범위를 맞춘 뒤에 이 배율을 곱해야 효과가 남는다.
 */
const effectRatio = (from: Fighter, to: Fighter, skill: Skill | undefined, element?: string) => {
    const magic = skill?.type === SkillType.MAGIC || skill?.type === SkillType.DEBUFF;
    const attack = magic ? ['INT', 'M.Atk'] : ['STR', 'P.Atk'];
    const guard = ['DEF', magic ? 'M.Def' : 'P.Def'];
    const up = percentOf(from, stat => attack.includes(stat) || (!!element && stat === `${element} 피해`));
    const def = percentOf(to, stat => guard.includes(stat) || (!!element && stat === `${element} 저항`));
    return Math.max(0.3, Math.min(3, (1 + up / 100) / Math.max(0.4, 1 + def / 100)));
};

const cooldownOf = (form: Slot['form']) => ({ rush: 3500, spin: 5500, blast: 8000, heal: 12000, buff: 16000, blink: 4000, item: 3000, summon: 18000 })[form];

const skillSlot = (entity: any, skill: Skill, maxMp: number): Slot | null => {
    const text = `${skill.name || ''} ${skill.description || ''} ${skill.effectFormula || ''}`;
    const revives = isBg3ResurrectionSkill(skill);
    const element = resolveBg3AttackShinryoku(entity.shinryokuType, skill);
    const statuses = extractStatusEffectsFromSkill(skill);
    const form: Slot['form'] | null = skill.type === SkillType.SUMMON || skill.type === SkillType.CLONE ? 'summon' : revives ? 'heal' : skill.type === SkillType.PHYSICAL ? (skill.targetType === 'aoe' ? 'spin' : 'rush')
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
        element: form === 'heal' || form === 'buff' || element === '무속성' ? undefined : element,
        statuses: form !== 'heal' && form !== 'buff' && statuses.length ? statuses : undefined,
        shield: (form === 'heal' || form === 'buff') && /MANA_SHIELD|보호막|쉴드|실드/i.test(text) ? 0.25 : undefined,
        cleanse: (form === 'heal' || form === 'buff') && /정화|상태\s*이상\s*(해제|제거|회복)|CLEANSE|DISPEL/i.test(text),
        revive: revives ? Math.max(0.1, Math.min(1, getBg3ResurrectionPercent(skill) > 1 ? getBg3ResurrectionPercent(skill) / 100 : getBg3ResurrectionPercent(skill))) : undefined,
        source: { skill }
    };
};

/** 게임의 전투 퀵슬롯(최대 10칸)을 그대로 옮긴다. 비워 둔 캐릭터는 가진 스킬과 회복약으로 채운다 */
const quickSlots = (character: Character, maxMp: number, partners: { id: string }[] = []) => {
    const skills = getEntityAllCombatSkills(character).filter(s => s.type !== SkillType.PASSIVE);
    const potion = (name: string): Slot | null => {
        const same = (character.inventory || []).filter(i => i.name === name);
        if (!same.length || same[0].type !== 'Consumable') return null;
        const effect = applyConsumableEffect(structuredClone(character), structuredClone(same[0]));
        const restore = { hp: Math.max(0, Math.round(effect.hpGain || 0)), mp: Math.max(0, Math.round(effect.mpGain || 0)) };
        // 회복약이 아닌 것(영약·주문서·그물)도 넣는다. 언제든 쓸 수 있다
        return { name, form: 'item', mp: 0, cooldown: cooldownOf('item'), restore: restore.hp || restore.mp ? restore : undefined, count: same.length, source: { item: same[0] } };
    };
    let names = Array.from({ length: 10 }, (_, i) => character.skillShortcuts?.[i] || '');
    if (!names.some(Boolean)) {
        const best = [...skills].sort((a, b) => (b.powerRatio || 0) - (a.powerRatio || 0)).map(s => s.name);
        const potions = [...new Set((character.inventory || []).filter(i => i.type === 'Consumable').map(i => i.name))].filter(n => potion(n)?.restore).slice(0, 2);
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
    // 인연 기술: 동료마다 하나씩, 게이지가 차면 쓴다
    if (partners.length) {
        partners.slice(0, 2).forEach((c, i) => {
            const bond: any = (character.bondSkills || []).find((b: any) => b.companionId === c.id);
            const slot = bond && skillSlot(character, bond, maxMp);
            if (!slot) return;
            kit[BOND_IDS[i]] = { ...slot, form: slot.form === 'rush' || slot.form === 'spin' ? 'blast' : slot.form, mp: Math.min(slot.mp, Math.floor(maxMp * 0.25)), cooldown: 1000, locked: false };
            skillOf[BOND_IDS[i]] = bond;
        });
    }
    return { kit, skillOf };
};

const fighterOf = (source: any, owner: Character, id: string, role: 'player' | 'companion'): Fighter => {
    // 버프가 상태로 쌓이므로 저장 데이터가 아닌 복사본으로 싸운다
    const entity: any = structuredClone(source);
    const stats = calculateFinalStats(entity).finalStats;
    const weapon = weaponFxKind(entity) || 'knuckle';
    const ranged = isRangedWeaponFx(weapon);
    const loc = owner.currentLocation;
    const maxMp = Math.max(1, stats.maxMp || 1);
    const { kit, skillOf } = quickSlots(entity, maxMp, role === 'player' ? owner.companions || [] : []);
    const fighter = makeFighter({
        entity, owner,
        id, role, name: entity.name, team: 'ally',
        hp: stats.maxHp, maxMp, power: stats.str || 10, ranged, weapon,
        weaponGrade: weaponGradeOf(entity), weaponArt: (entity as any).customWeaponArt?.[weapon],
        speed: role === 'player' ? 340 : 300, reach: weapon === 'spear' ? 94 : 76, size: role === 'player' ? 86 : 82,
        spriteUrl: resolveEntityRpgSprite(entity, loc?.region, loc?.nation).url,
        kit,
        fxOwner: { shinryokuType: entity.shinryokuType, classTier: entity.classTier, weaponFxColor: entity.weaponFxColor, customElementFx: entity.customElementFx },
        calc: (target, slot) => {
            const foe = target as Fighter & { data?: Enemy };
            if (!foe.data) return { damage: stats.str };
            // 버프 없는 상태로 범위를 맞추고, 버프·디버프 배율은 뒤에 곱한다
            const me = clean(fighter), enemy = (foe.entity ? clean(foe) : foe.data) as Enemy;
            const ratio = effectRatio(fighter, foe, skillOf[slot], kit[slot]?.element);
            const hit = dealt(me, enemy, undefined, owner);
            // 턴제 계산식은 방어력이 높으면 1까지 떨어진다. 실시간에서는 때리는 만큼 줄어야 해서 최소 피해를 둔다
            const basic = { damage: Math.max(hit.damage, Math.round(Math.max(stats.str || 0, stats.int || 0) * 0.35)), crit: hit.crit };
            const skill = skillOf[slot];
            if (!skill) return { damage: basic.damage * ratio, crit: basic.crit };
            const r = dealt(me, enemy, skill, owner);
            // 대기 시간이 있는 기술이 평타보다 약하면 재미가 없다
            return { damage: Math.max(r.damage, basic.damage * (BOND_IDS.includes(slot) ? 6 : 1.7)) * ratio, crit: r.crit };
        }
    });
    return fighter;
};

/** 알아서 싸우는 동료가 혼자 다 쓸어버리지 않게 약하게 친다. 태그로 직접 조종하면 제 힘을 낸다 */
const COMPANION_POWER = 0.55;

const byRole = (f: Fighter): Fighter => {
    const calc = f.calc!;
    f.calc = (target, slot) => {
        const r = calc(target, slot);
        return { damage: r.damage * (f.role === 'companion' ? COMPANION_POWER : 1), crit: r.crit };
    };
    return f;
};

export const heroParty = (character: Character): Fighter[] => {
    const companions = (character.companions || []).slice(0, 2);
    // 패시브·신력·실드는 BG3 전투의 유닛을 만드는 함수에서 그대로 가져온다
    const copy = structuredClone(character);
    const units = buildBg3AllyUnits(copy, (copy.companions || []).slice(0, 2), copy.currentLocation?.region, copy.currentLocation?.nation);
    const party = [
        byRole(fighterOf(character, character, 'me', 'player')),
        ...companions.map((c, i) => byRole(fighterOf(c, character, `ally_${i}`, 'companion')))
    ];
    // 전투를 시작할 때 걸리는 패시브 효과도 BG3 전투와 같이 건다
    applyBg3CombatStartPassives(party.map((f, i) => ({ ...units[i], sourceEntity: f.entity })));
    party.forEach((f, i) => {
        const u = units[i];
        const entity: any = i ? companions[i - 1] : character;
        Object.assign(f, {
            noRun: !entity.skills?.some((s: Skill) => s.type === SkillType.TELEPORT),
            tactics: {
                currentTactics: entity.currentTactics, tacticsSkillFocus: entity.tacticsSkillFocus, preferredSkillName: entity.preferredSkillName,
                tacticsHpThreshold: entity.tacticsHpThreshold, tacticsMpThreshold: entity.tacticsMpThreshold,
                tacticsMovement: entity.tacticsMovement, tacticsTarget: entity.tacticsTarget, tacticsAvoidDanger: entity.tacticsAvoidDanger
            },
            lifeEntity: f.entity
        });
        if (u) Object.assign(f, {
            element: u.element, shield: u.shieldHp, manaShield: u.manaShieldRatio, dmgReduce: u.passiveDmgRedPct,
            lifesteal: u.passiveLifestealPct, reflect: u.passiveReflectPct, maxBreak: u.maxBreakGauge, breakGauge: u.maxBreakGauge,
            mount: (u as any).mountEntity, mountUrl: (u as any).mountVisualUrl || (u as any).mountEntity?.monsterData?.visualUrl || (u as any).mountEntity?.visualUrl
        });
    });
    return party;
};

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
    const enemy = { ...data, stats: { ...data.stats }, statusEffects: [...((data as any).statusEffects || [])] } as any as Enemy;
    const probe = me.calc!({ data: enemy } as any, 'attack').damage / (me.role === 'companion' ? COMPANION_POWER : 1);
    const own = enemy.maxHp || enemy.stats.maxHp || enemy.stats.hp || probe * 8;
    const hp = Math.round(boss ? probe * 170 : Math.max(probe * 6, Math.min(probe * 13, own)));
    const fighter = makeFighter({ name: data.name, visualUrl: (data as any).visualUrl, team: 'enemy', hp, power: 1, ...f }) as Fighter & { data?: Enemy };
    fighter.data = enemy;
    fighter.entity = enemy;
    const bg3 = buildBg3EnemyUnits([structuredClone(data)])[0];
    if (bg3) Object.assign(fighter, { element: bg3.element, maxBreak: bg3.maxBreakGauge, breakGauge: bg3.maxBreakGauge });
    // 기운 조화·상충을 따지려면 계통이 있어야 한다
    (enemy as any).shinryokuType ||= bg3?.element;
    if (boss) fighter.patternStatuses = (data.skills || []).flatMap(s => extractStatusEffectsFromSkill(s)).slice(0, 1);
    const kit: Partial<Record<SkillId, Slot>> = {};
    (data.skills || []).filter(s => s.type !== SkillType.PASSIVE && s.type !== SkillType.TELEPORT && s.type !== SkillType.SUMMON && s.type !== SkillType.CLONE).slice(0, 3).forEach((s, i) => {
        const slot = skillSlot(enemy, s, 100);
        if (slot) kit[`s${i + 1}` as SkillId] = { ...slot, mp: Math.min(slot.mp, 30), locked: false };
    });
    fighter.kit = kit;
    fighter.calc = (target, slotId) => {
        const ally = party.find(p => p.id === target.id);
        // 몬스터의 공격력은 게임 계산식을 따르되, 한 대가 최대 HP 의 일정 범위를 벗어나지 않게 한다
        const entity = ally && heroEntity.get(ally);
        const raw = entity ? dealt(clean(fighter), clean(target), undefined, entity.owner).damage : target.maxHp * 0.03;
        const ratio = entity ? effectRatio(fighter, target, undefined) : 1;
        const [lo, hi] = boss ? [0.045, 0.09] : [0.035, 0.07];
        return { damage: Math.max(target.maxHp * lo, Math.min(target.maxHp * hi, raw)) * ratio * (slotId === 'attack' ? 1 : 1.4) };
    };
    return fighter;
};

/** 적이 때릴 때 필요한 원래 인물 */
const heroEntity = new WeakMap<Fighter, { entity: any; owner: Character }>();

export const rememberHeroes = (party: Fighter[], character: Character) =>
    party.forEach((f, i) => heroEntity.set(f, { entity: f.entity || (i ? character.companions![i - 1] : character), owner: character }));
