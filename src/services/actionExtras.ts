/**
 * BG3 전투에만 있던 것을 횡스크롤로 옮긴 나머지: 장비 타격 효과와 신화·마계 옵션, 턴마다 도는 패시브,
 * 사망 방지, 탈것 협공, 소환·분신, 인연 게이지, 소모품 전부, 방어 태세.
 * 계산은 BG3 쪽 함수를 그대로 부르고, 실시간에 맞게 시간(TURN)과 피해 범위만 맞춘다.
 */
import { MagyeOptionType, MythicOptionType, SkillType } from '../types';
import type { Item, Skill } from '../types';
import { calculateDamage } from '../utils/damageCalculation';
import { calculateDerivedStats, calculateFinalStats } from '../utils/statCalculation';
import { formatCompactKorean as unit } from '../utils/dateFormat';
import { createBg3SummonUnits } from './bg3ArenaEngine';
import { applyBg3ConsumableItem, applyBg3PostAttackHooks } from './bg3CombatSyncBridge';
import * as CombatUtils from './combatUtils';
import { recoverAllyBreakGauge } from './shinryokuBreakService';
import { monsterSheetUrl } from './monsterSheets';
import { addStatus, asSource, TURN } from './actionRules';
import { makeFighter, type Fighter, type SkillId, type World } from './actionCombat';

export const BOND_IDS = ['s91', 's92'] as SkillId[];
/** 인연 게이지는 BG3 처럼 30에서 시작해 100이면 쓴다 */
export const BOND_START = 30;

const say = (w: World, f: Fighter, text: string, color: string, lift = 1) =>
    w.popups.push({ x: f.x, y: f.y - f.z - f.size * lift, text, color, born: w.now });

const names = (f: Fighter) => new Set<string>((f.entity?.statusEffects || []).map((e: any) => e.name));

const HARD_CC = ['기절', '빙결', '마비', '수면', '소멸', '감전', '혼란', '공포'];
const DOTS: Record<string, number> = { 화상: 0.06, 출혈: 0.06, 중독: 0.05, 흡정: 0.04 };

/** BG3 함수가 인물에게 새로 붙인 효과를 실시간 상태로 옮긴다 */
const adopt = (w: World, f: Fighter, had: Set<string>) => {
    if (!f.entity?.statusEffects) return;
    const fresh = f.entity.statusEffects.filter((e: any) => !had.has(e.name));
    for (const e of fresh) {
        const turns = e.duration || 2;
        if (HARD_CC.includes(e.name) || e.name === '속박') addStatus(w, f, { name: e.name, kind: 'cc', turns, color: '#38bdf8' });
        else if (DOTS[e.name]) addStatus(w, f, { name: e.name, kind: 'dot', turns, dotRatio: DOTS[e.name], color: '#f97316' });
        else if (e.name === '침묵') addStatus(w, f, { name: e.name, kind: 'debuff', turns, color: '#94a3b8' });
        else {
            f.timers = { ...f.timers, [e.name]: { until: w.now + turns * TURN } };
            say(w, f, e.name, /-\s*\d/.test(e.effect || '') ? '#f43f5e' : '#fde047', 0.8);
            continue;
        }
        f.entity.statusEffects = f.entity.statusEffects.filter((o: any) => o !== e);
    }
};

/** 장비의 타격 상태이상과 흡수·악마화·저주 전파·반사 옵션. 같은 상대에게는 0.6초에 한 번 */
export const onHit = (w: World, from: Fighter, to: Fighter, dealt: number, crit: boolean) => {
    if (!from.entity || !to.entity || dealt <= 0 || to.hp <= 0) return;
    const key = `${from.id}>${to.id}`;
    const hooks = (w.hooked ||= {});
    if (w.now < (hooks[key] || 0)) return;
    hooks[key] = w.now + 600;
    const had = names(from), foeHad = names(to);
    const res = applyBg3PostAttackHooks(asSource(from), asSource(to), { damage: dealt, isCrit: crit });
    const up = Math.round(res.attacker.hp - from.hp);
    if (up > 0) say(w, from, `🩸 +${unit(up)}`, '#4ade80', 0.7);
    else if (up < 0) say(w, from, `🪞 ${unit(-up)}`, '#f43f5e', 0.7);
    from.hp = Math.max(1, Math.min(from.maxHp, res.attacker.hp));
    adopt(w, from, had);
    adopt(w, to, foeHad);
};

/** 죽음을 한 번 막는 신화·마계 옵션 (불사) */
export const undying = (f: Fighter): boolean => {
    if (!f.entity || f.undied) return false;
    try {
        const options: any[] = (calculateDerivedStats(calculateFinalStats(f.entity).finalStats, f.entity.statusEffects, undefined, undefined, false, f.entity.skills, f.entity.equipment) as any).mythicOptions || [];
        if (!options.some(o => o === MythicOptionType.UNDEAD || o === MagyeOptionType.UNDEAD || String(o).includes('사망 방지') || String(o).includes('불사'))) return false;
    } catch { return false; }
    f.undied = true;
    return true;
};

/** 한 턴(3초)마다: 재생, 열기·냉기·월암 같은 턴 패시브, 소환수 시간 */
export const turnTick = (w: World) => {
    if (w.now < (w.turnAt ?? TURN)) return;
    w.turnAt = w.now + TURN;
    w.fighters = w.fighters.filter(f => !f.summonUntil || (f.hp > 0 && f.summonUntil > w.now));
    for (const f of w.fighters) {
        if (f.hp <= 0 || !f.entity || f.summonUntil) continue;
        try {
            const entity = structuredClone(f.entity);
            const turn = CombatUtils.processTurnStart(entity, calculateFinalStats(entity).finalStats, entity.statusEffects || []);
            const heal = Math.min(f.maxHp - f.hp, Math.round(turn.hpHeal || 0));
            if (heal > 0) { f.hp += heal; say(w, f, `+${unit(heal)}`, '#86efac', 0.6); }
            f.mp = Math.min(f.maxMp, f.mp + Math.round(turn.mpHeal || 0));
            const foes = w.fighters.filter(o => o.team !== f.team && o.hp > 0 && o.entity);
            const passive = CombatUtils.processPassiveTurnEffects(f.entity, foes.map(o => ({ ...o.entity, hp: o.hp })));
            if (passive.healSelfAmount > 0) f.hp = Math.min(f.maxHp, f.hp + Math.round(passive.healSelfAmount));
            for (const hit of passive.damageEvents) {
                const foe = foes[hit.targetIndex];
                if (!foe || foe.hp <= 1) continue;
                // 턴제 수치 그대로면 실시간의 낮은 적 체력이 한 번에 사라진다. 패시브만으로 쓰러뜨리지도 않는다
                const damage = Math.min(foe.hp - 1, Math.max(1, Math.round(Math.min(hit.amount, foe.maxHp * 0.04))));
                foe.hp -= damage;
                say(w, foe, unit(damage), '#fb923c', 0.55);
            }
            for (const event of passive.debuffEvents) {
                const foe = foes[event.targetIndex];
                if (!foe) continue;
                const had = names(foe);
                foe.entity.statusEffects = [...(foe.entity.statusEffects || []).filter((e: any) => e.name !== event.status.name), { ...event.status }];
                adopt(w, foe, had);
            }
        } catch { /* 능력치가 덜 갖춰진 적은 건너뛴다 */ }
    }
};

/** 탈것 몬스터 협공: 탈것을 장착한 아군이 때리면 턴마다 한 번 튀어나와 덤으로 친다 */
export const mountStrike = (w: World, rider: Fighter, foe: Fighter): number => {
    const mount = rider.mount;
    if (!mount || rider.hp <= 0 || foe.hp <= 0 || w.now < (rider.mountAt || 0)) return 0;
    rider.mountAt = w.now + TURN;
    const usable: Skill[] = (mount.skills || []).filter((s: Skill) => s.type === SkillType.PHYSICAL || s.type === SkillType.MAGIC);
    const skill = usable.length && Math.random() < 0.65 ? usable[Math.floor(Math.random() * usable.length)] : undefined;
    const basic = rider.calc?.(foe, 'attack').damage || rider.power;
    let raw = basic;
    try {
        const r = calculateDamage(mount, foe.entity, skill, rider.owner || rider.entity, { skipHitRoll: true });
        raw = r.damage + (r.additionalDamage || []).reduce((s: number, a: any) => s + a.damage, 0);
    } catch { /* 탈것 능력치를 못 읽으면 탄 사람의 평타로 친다 */ }
    const damage = Math.max(1, Math.round(Math.max(basic * 0.6, Math.min(basic * 2, raw))));
    (w.dashes ||= []).push({ url: rider.mountUrl, from: rider.x - rider.face * 60, to: foe.x, z: foe.z, born: w.now });
    say(w, foe, `🐎 ${mount.name} ${skill ? `[${skill.name}] ` : ''}협공!`, '#34d399', 1.25);
    return damage;
};

/** 소환·분신 기술: BG3 와 같은 함수로 유닛을 만들어 같이 싸우게 한다 */
export const summon = (w: World, caster: Fighter, skill: Skill) => {
    const units = createBg3SummonUnits({ ...asSource(caster), atk: caster.power, def: 0, skills: [], moveMeters: 0, visualUrl: undefined } as any, skill, caster.x + caster.face * 70, caster.y, 9999, 9999);
    // 같은 사람이 다시 부르면 앞서 부른 것은 사라진다
    w.fighters = w.fighters.filter(f => f.summonedBy !== caster.id);
    units.forEach((u, i) => {
        const share = Math.max(0.25, Math.min(0.75, u.maxHp / Math.max(1, caster.maxHp)));
        const beast = monsterSheetUrl(u.visualUrl) ? u.visualUrl : undefined;
        const f = makeFighter({
            id: `summon_${caster.id}_${i}_${Math.round(w.now)}`, name: u.name, team: caster.team, role: caster.team === 'ally' ? 'companion' : 'monster',
            hp: u.maxHp, power: caster.power * share, speed: 300, size: caster.size * 0.88, x: caster.x + caster.face * (60 + i * 46), z: caster.z, face: caster.face,
            visualUrl: beast, spriteUrl: beast ? undefined : caster.spriteUrl, weapon: beast ? undefined : caster.weapon, ranged: beast ? false : caster.ranged, reach: caster.reach,
            summonedBy: caster.id, summonUntil: w.now + (u.summonTurnsLeft || 3) * TURN
        });
        if (caster.calc) f.calc = target => ({ damage: caster.calc!(target, 'attack').damage * share });
        w.fighters.push(f);
        w.rings.push({ x: f.x, y: f.y - f.z, r: 80, born: w.now, color: '#a78bfa' });
    });
};

/** 소모품: 회복·영약·정화·그물까지 게임의 사용 함수를 그대로 쓴다 */
export const useItem = (w: World, f: Fighter, item: Item) => {
    const foe = w.fighters.filter(o => o.team !== f.team && o.hp > 0).sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x))[0];
    if (!f.entity) return;
    const had = names(f);
    const enemy = foe?.entity ? { ...foe.entity, hp: foe.hp, maxHp: foe.maxHp } : undefined;
    // 가방은 복사본이라 저장 데이터는 줄지 않는다
    const res = applyBg3ConsumableItem(asSource(f), item, enemy && ({ ...asSource(foe), sourceEntity: enemy } as any));
    const hp = Math.min(f.maxHp - f.hp, Math.round(res.hpGain || 0));
    const mp = Math.min(f.maxMp - f.mp, Math.round(res.mpGain || 0));
    f.hp += Math.max(0, hp);
    f.mp += Math.max(0, mp);
    const text = [hp > 0 && `HP +${unit(hp)}`, mp > 0 && `MP +${unit(mp)}`].filter(Boolean).join(' ');
    if (text) say(w, f, text, '#86efac', 0.8);
    else if (res.logs[0]) say(w, f, res.logs[0].slice(0, 40), '#bae6fd', 0.8);
    if (f.entity.statusEffects && f.statuses?.length && /정화|해제|치료|만병/.test(`${item.name} ${(item as any).description || ''}`)) { f.statuses = []; f.stunUntil = 0; }
    adopt(w, f, had);
    if (res.isCaptured && foe) {
        foe.hp = 0; foe.diedAt = w.now; foe.act = undefined; foe.telegraphs = [];
        say(w, foe, `${foe.name} 포획!`, '#fde047', 1.1);
    }
};

/** ↓ 를 누르고 서 있으면 방어 태세: 피해 -45%. 두 턴마다 보호막과 신력 실드도 채운다 */
export const guardStance = (w: World, f: Fighter, on: boolean) => {
    if (on && !f.guarding && w.now >= (f.guardAt || 0)) {
        f.guardAt = w.now + TURN * 2;
        f.shield = Math.max(f.shield || 0, Math.round(f.maxHp * 0.1));
        if (f.entity && f.maxBreak) {
            f.entity.breakGauge = f.breakGauge;
            if (recoverAllyBreakGauge(f.entity, 2, f.maxBreak) > 0) f.breakGauge = f.entity.breakGauge;
        }
        say(w, f, '🛡️ 방어 태세', '#38bdf8', 0.9);
    }
    f.guarding = on;
};

export const chargeBond = (w: World, amount: number) => {
    for (const id of Object.keys(w.bond || {})) w.bond![id] = Math.min(100, w.bond![id] + amount);
};
