/**
 * BG3 전투의 규칙을 실시간 횡스크롤에 옮긴 것: 신력 상성·브레이크, 상태이상, 보호막·마나 쉴드, 흡혈·반사,
 * 지면 콤보, 동료 전술, 보스 해방 단계. 판정은 되도록 BG3 쪽 함수를 그대로 쓴다.
 * 턴은 TURN 밀리초로 친다.
 */
import { SHINRYOKU_AFFINITY } from '../constants';
import { SkillType } from '../types';
import type { Skill } from '../types';
import type { Bg3StatusEffect, Bg3SurfacePool, Bg3Unit } from './bg3ArenaEngine';
import { createBg3SurfaceFromSkill } from './bg3ArenaEngine';
import { bossKindOf, bossPhaseInfo, clampBossHp, PATTERNS, SKILL_NAMES } from './bg3BossPhase';
import { applyBg3SurfaceOps, BG3_SURFACE_INFO, findBg3Combo, getBg3ComboSurfaceOp, getBg3SurfaceTurnEffect, resolveBg3AttackShinryoku } from './bg3ElementCombos';
import { getBg3TargetBias, planBg3Tactic } from './bg3Tactics';
import { CombatShieldService } from './combatShieldService';
import { isShinryokuWeaknessHit } from './shinryokuBreakService';
import { formatCompactKorean as unit } from '../utils/dateFormat';
import { GROUND, type Fighter, type SkillId, type Telegraph, type World } from './actionCombat';

export const TURN = 3000;

export interface Status {
    name: string;
    kind: 'dot' | 'cc' | 'debuff';
    color: string;
    until: number;
    ratio?: number;
    nextTick?: number;
}

export type Pool = Bg3SurfacePool & { until: number };

const say = (w: World, f: Fighter, text: string, color: string, lift = 1) =>
    w.popups.push({ x: f.x, y: f.y - f.z - f.size * lift, text, color, born: w.now });

/** BG3 함수에 넘기는 최소한의 유닛 모양 */
const asUnit = (f: Fighter): Bg3Unit => ({
    id: f.id, name: f.name, team: f.team, isBoss: f.role === 'boss', isSummon: false, isPlayer: f.role === 'player',
    hp: f.hp, maxHp: f.maxHp, mp: f.mp, maxMp: f.maxMp, x: f.x, y: f.y - f.z, element: f.element,
    visualUrl: f.visualUrl, sourceEntity: (f as any).data, bossPhase: f.phase,
    skills: Object.values(f.kit || {}).map(s => s!.source?.skill || ({
        name: s!.name, mpCost: s!.mp,
        type: s!.form === 'heal' ? SkillType.HEAL : s!.form === 'buff' ? SkillType.BUFF : s!.form === 'blink' ? SkillType.TELEPORT : SkillType.PHYSICAL,
        targetType: s!.form === 'spin' || s!.form === 'blast' ? 'aoe' : 'single'
    } as unknown as Skill))
} as unknown as Bg3Unit);

export const has = (f: Fighter, name: string) => !!f.statuses?.some(s => s.name === name);
export const rooted = (f: Fighter) => has(f, '속박');

export const addStatus = (w: World, to: Fighter, s: Bg3StatusEffect) => {
    if (to.hp <= 0) return;
    const boss = to.role === 'boss';
    const list = (to.statuses || []).filter(o => o.name !== s.name);
    list.push({
        name: s.name, kind: s.kind, color: s.color || '#c084fc',
        until: w.now + (s.kind === 'cc' ? (boss ? 600 : 1500) : s.turns * TURN),
        // 보스는 체력이 커서 지속 피해 비율을 줄인다
        ratio: s.dotRatio ? s.dotRatio * (boss ? 0.2 : 1) : undefined,
        nextTick: s.kind === 'dot' ? w.now + 1000 : undefined
    });
    to.statuses = list;
    say(w, to, s.name, s.color || '#c084fc', 0.95);
    if (s.kind === 'cc' && s.name !== '속박') {
        to.stunUntil = w.now + (boss ? 600 : 1500);
        to.act = undefined;
        to.telegraphs = [];
    }
};

export interface Strike {
    damage: number;
    /** 콤보·브레이크로 기절 */
    stun?: boolean;
    /** 이번 타격에 콤보가 터졌다 */
    combo?: boolean;
}

/** 맞기 전 배율: 약화, 신력 브레이크, 지면 콤보 */
export const scaleDamage = (w: World, from: Fighter, to: Fighter, slot: SkillId, base: number): Strike => {
    const skill = from.kit?.[slot]?.source?.skill || null;
    const attackType = from.kit?.[slot]?.element || resolveBg3AttackShinryoku(from.element, skill);
    let damage = base * (from.boost || 1);
    if (has(from, '약화')) damage *= 0.82;
    if (has(to, '약화')) damage /= 0.82;

    let stun = false;
    let comboHit = false;
    const combo = findBg3Combo(attackType, { x: to.x, y: GROUND - to.z }, w.surfaces);
    if (combo) {
        comboHit = true;
        damage *= combo.rule.mult;
        stun = !!combo.rule.stun;
        say(w, to, `${combo.rule.name} 콤보!`, combo.rule.color, 1.15);
        const op = getBg3ComboSurfaceOp(combo);
        if (op) w.surfaces = applyBg3SurfaceOps(w.surfaces, [op]) as Pool[];
    }

    // 상성 표시와 신력 실드: 빠른 평타가 순식간에 깨지 않게 간격을 둔다
    const element = to.element;
    if (element && element !== '무속성' && w.now >= (to.affinityAt || 0)) {
        const weak = isShinryokuWeaknessHit(attackType, element);
        if (weak) {
            to.affinityAt = w.now + 900;
            if (to.maxBreak && w.now >= (to.brokenUntil || 0)) {
                to.breakGauge = (to.breakGauge ?? to.maxBreak) - 1;
                if (to.breakGauge <= 0) {
                    to.brokenUntil = w.now + TURN;
                    to.breakGauge = to.maxBreak;
                    to.stunUntil = w.now + 2500;
                    to.act = undefined;
                    to.telegraphs = [];
                    w.shake = Math.max(w.shake, 14);
                    say(w, to, '💥 신력 브레이크!', '#fbbf24', 1.3);
                } else say(w, to, `⚡ 약점! 실드 -1`, '#38bdf8', 1.05);
            }
        } else if (SHINRYOKU_AFFINITY[attackType]?.weak?.includes(element)) {
            to.affinityAt = w.now + 1600;
            say(w, to, '상성 열세', '#f87171', 1.05);
        }
    }
    if (w.now < (to.brokenUntil || 0)) damage *= 1.5;
    return { damage, stun, combo: comboHit };
};

/** 피해 감소 → 보호막 → 마나 쉴드 순으로 막고 남는 HP 피해 */
export const absorb = (w: World, to: Fighter, damage: number) => {
    let rest = Math.max(1, Math.round(damage * (1 - (to.dmgReduce || 0) / 100)));
    if ((to.shield || 0) > 0) {
        const used = Math.min(to.shield!, rest);
        to.shield! -= used;
        rest -= used;
        say(w, to, `🛡️ -${unit(used)}`, '#38bdf8', 0.6);
    }
    if ((to.manaShield || 0) > 0 && to.mp > 0 && rest > 0) {
        const mp = Math.min(to.mp, Math.max(1, Math.round(rest * to.manaShield! * 0.25)));
        to.mp -= mp;
        rest = Math.max(0, rest - mp * 4);
    }
    return rest;
};

/** 맞은 뒤: 흡혈·반사·상태이상·지면 */
export const afterHit = (w: World, from: Fighter, to: Fighter, slot: SkillId, dealt: number, hit: Strike) => {
    const s = from.kit?.[slot];
    if (from.lifesteal && from.hp > 0 && dealt > 0) {
        const up = Math.min(from.maxHp - from.hp, Math.round(dealt * from.lifesteal / 100));
        if (up > 0) { from.hp += up; say(w, from, `🩸 +${unit(up)}`, '#4ade80', 0.7); }
    }
    if (to.reflect && from.hp > 1 && dealt > 0) {
        const back = Math.min(from.hp - 1, Math.round(dealt * to.reflect / 100));
        if (back > 0) { from.hp -= back; say(w, from, `⚡ 반사 -${unit(back)}`, '#f43f5e', 0.7); }
    }
    if (hit.stun && to.role !== 'boss') to.stunUntil = Math.max(to.stunUntil, w.now + 1500);
    s?.statuses?.forEach(st => addStatus(w, to, st));
    // 계통이 있는 기술은 맞은 자리에 지면을 남긴다. 콤보로 터진 자리는 남기지 않는다
    if (s?.element && !hit.combo) lay(w, to.x, to.z, s.element);
};

export const lay = (w: World, x: number, z: number, element: string) => {
    const pool = createBg3SurfaceFromSkill(x, GROUND - z, element);
    if (!pool) return;
    pool.radius = 100;
    w.surfaces = w.surfaces.filter(p => !(p.type === pool.type && Math.hypot(p.x - pool.x, p.y - pool.y) < 90));
    w.surfaces.push({ ...pool, until: w.now + pool.turns * TURN });
};

/** 지원 기술에 붙은 보호막·정화·부활 */
export const applySupport = (w: World, caster: Fighter, id: SkillId) => {
    const s = caster.kit?.[id];
    if (!s) return;
    const friends = w.fighters.filter(f => f.team === caster.team);
    if (s.revive) {
        for (const f of friends.filter(o => o.hp <= 0)) {
            f.hp = Math.max(1, Math.round(f.maxHp * s.revive));
            Object.assign(f, { diedAt: undefined, act: undefined, statuses: [], air: false, launched: false, push: 0, invulnUntil: w.now + 1500 });
            say(w, f, '✨ 부활!', '#fde047');
        }
    }
    for (const f of friends.filter(o => o.hp > 0)) {
        if (s.cleanse && f.statuses?.length) { f.statuses = []; f.stunUntil = 0; say(w, f, '정화', '#a7f3d0', 0.9); }
        if (s.shield) {
            const add = Math.round(f.maxHp * s.shield);
            f.shield = Math.max(f.shield || 0, add);
            say(w, f, `🛡️ +${unit(add)}`, '#38bdf8', 0.9);
        }
    }
};

/** 죽음을 막는 효과 (불멸 환생 등). 살아났으면 true */
export const revive = (w: World, f: Fighter) => {
    if (!f.lifeEntity) return false;
    const res = CombatShieldService.processRevivalIfLethal(f.lifeEntity as any, 0);
    if (!(res.revivedHp > 0)) return false;
    f.hp = Math.min(f.maxHp, res.revivedHp);
    f.invulnUntil = w.now + 1200;
    say(w, f, '✨ 불멸 환생!', '#fde047');
    return true;
};

/** 지속 피해와 지면 효과. 1초마다 한 턴 몫의 1/3 */
export const tickRules = (w: World) => {
    w.surfaces = w.surfaces.filter(p => p.until > w.now);
    const second = w.now >= w.surfaceTick;
    if (second) w.surfaceTick = w.now + 1000;
    for (const f of w.fighters) {
        if (f.hp <= 0) continue;
        if (f.statuses?.length) {
            f.statuses = f.statuses.filter(s => s.until > w.now);
            for (const s of f.statuses) {
                if (s.ratio && w.now >= (s.nextTick || 0)) {
                    s.nextTick = w.now + 1000;
                    lose(w, f, f.maxHp * s.ratio / 3, s.color);
                }
            }
        }
        f.slow = 1;
        const eff = getBg3SurfaceTurnEffect({ x: f.x, y: GROUND - f.z, maxHp: f.maxHp, maxMp: f.maxMp, element: f.element }, w.surfaces);
        f.slow = eff.moveMult;
        if (!second || !w.surfaces.length) continue;
        const share = f.role === 'boss' ? 0.07 : 1 / 3;
        if (eff.hpDelta < 0) lose(w, f, -eff.hpDelta * share, '#fb923c');
        else if (eff.hpDelta > 0) f.hp = Math.min(f.maxHp, f.hp + Math.round(eff.hpDelta / 3));
        if (eff.mpDelta > 0) f.mp = Math.min(f.maxMp, f.mp + Math.round(eff.mpDelta / 3));
    }
};

/** 때린 사람 없이 닳는 피해. 지속 피해로는 쓰러지지 않고 1 남는다 (아군), 적은 쓰러진다 */
const lose = (w: World, f: Fighter, amount: number, color: string) => {
    const damage = Math.max(1, Math.round(amount));
    let next = Math.max(f.team === 'ally' ? 1 : 0, f.hp - damage);
    if (f.role === 'boss') next = clampPhase(f, next);
    if (next >= f.hp) return;
    say(w, f, unit(f.hp - next), color, 0.55);
    f.hp = next;
    if (next === 0) { f.diedAt = w.now; f.act = undefined; f.telegraphs = []; }
};

/** 보스 체력은 단계 경계 아래로 바로 내려가지 않는다 */
export const clampPhase = (f: Fighter, next: number) => {
    const res = clampBossHp(asUnit(f), next);
    if (res.phasePending) f.phasePending = true;
    return res.hp;
};

/** 경계에 닿은 보스는 해방: 보호막, 상태이상 해제, 공격력 상승 */
export const raisePhase = (w: World, f: Fighter) => {
    f.phasePending = false;
    f.phase += 1;
    const info = bossPhaseInfo(asUnit(f), f.phase);
    Object.assign(f, {
        statuses: [], stunUntil: 0, telegraphs: [], boost: (f.boost || 1) * 1.15, speed: f.speed * 1.2,
        shield: (f.shield || 0) + Math.round(f.maxHp * 0.06), breakGauge: f.maxBreak,
        invulnUntil: w.now + 1600, nextThink: w.now + 1600,
        act: { kind: 'windup', start: w.now, until: w.now + 1600 }
    });
    w.shake = 18;
    w.flash = 0.5;
    w.rings.push({ x: f.x, y: f.y - f.z, r: 360, born: w.now, color: info.color });
    w.popups.push({ x: f.x, y: f.y - f.z - f.size, text: info.title, color: info.color, born: w.now, big: true });
    say(w, f, info.line, '#ffffff', 0.7);
};

export const phaseTitle = (f: Fighter) => (f.phase > 1 ? bossPhaseInfo(asUnit(f), f.phase).title : '');

/** 단계에 맞는 예고 공격. 두 가지인 단계는 번갈아 쓴다 */
export const bossPattern = (w: World, f: Fighter, target: Fighter): Telegraph[] => {
    const kind = bossKindOf(asUnit(f));
    const steps = PATTERNS[kind][Math.min(f.phase, PATTERNS[kind].length) - 1];
    f.patternTurn = (f.patternTurn || 0) + 1;
    const pattern = steps[f.patternTurn % steps.length];
    w.popups.push({ x: f.x, y: f.y - f.z - f.size * 1.05, text: SKILL_NAMES[kind][pattern], color: '#fca5a5', born: w.now });
    const ms = f.phase > 1 ? 900 : 1100;
    const at = (over: Partial<Telegraph>): Telegraph => ({ kind: 'circle', x: target.x, y: GROUND, z: target.z, size: 150, face: f.face, start: w.now, ms, ...over });
    if (pattern === 'multi') {
        return w.fighters.filter(o => o.team === 'ally' && o.hp > 0).map((o, i) => at({ x: o.x, z: o.z, size: 110, ms: ms + i * 220 }))
            .concat(at({ x: target.x - f.face * 260, size: 110, ms: ms + 660 }));
    }
    if (pattern === 'ring') return [at({ kind: 'ring', x: f.x, z: f.z, size: 420, inner: 150, ms: ms + 250 })];
    if (pattern === 'cross') return [at({ kind: 'row', size: 700, ms }), at({ kind: 'column', size: 70, ms: ms + 350 })];
    return [at({ size: f.phase > 1 ? 190 : 150 })];
};

/** 예고 범위 안인지. pad 만큼 넓게 본다 */
export const inTelegraph = (t: Telegraph, a: { x: number; z: number }, pad = 0) => {
    const dx = a.x - t.x;
    const dist = Math.hypot(dx, (a.z - t.z) * 1.4);
    if (t.kind === 'circle') return dist < t.size + pad;
    if (t.kind === 'ring') return dist < t.size + pad && dist > (t.inner || 0) - pad;
    if (t.kind === 'column') return Math.abs(dx) < t.size + pad;
    if (t.kind === 'row') return Math.abs(dx) < t.size && Math.abs(a.z - t.z) < 38 + pad / 2;
    return dx * t.face > -30 && dx * t.face < t.size && Math.abs(a.z - t.z) < 38 + pad / 2;
};

export interface Orders {
    target?: Fighter;
    skill?: SkillId;
    /** 평타를 치지 말고 기술을 기다린다 */
    wait: boolean;
    move: 'auto' | 'keep' | 'guard' | 'hold';
    avoid: boolean;
}

/** 전술 창에서 정한 대로 동료가 무엇을 할지. 판단은 BG3 와 같은 함수를 쓴다 */
const decided = new WeakMap<Fighter, { until: number; orders: Orders }>();

/** 매 프레임 다시 따지지 않고 0.2초 동안 같은 지시를 따른다 */
export const companionOrders = (w: World, f: Fighter, usable: (id: SkillId) => boolean): Orders => {
    const last = decided.get(f);
    if (last && w.now < last.until && (!last.orders.skill || usable(last.orders.skill)) && (!last.orders.target || last.orders.target.hp > 0)) return last.orders;
    const orders = decide(w, f, usable);
    decided.set(f, { until: w.now + 200, orders });
    return orders;
};

const decide = (w: World, f: Fighter, usable: (id: SkillId) => boolean): Orders => {
    const settings = f.tactics || {};
    const units = w.fighters.map(asUnit);
    const me = units[w.fighters.indexOf(f)];
    const ids = Object.keys(f.kit || {}).filter(id => f.kit![id as SkillId]!.form !== 'item' && usable(id as SkillId)) as SkillId[];
    const nameOf = (id: SkillId) => f.kit![id]!.source?.skill?.name || f.kit![id]!.name;
    me.skills = me.skills.filter(s => ids.some(id => nameOf(id) === s.name));
    const plan = planBg3Tactic(me, units, settings, w.buffed);
    const chosen = plan.support?.skill || plan.skills[0];
    const skill = chosen ? ids.find(id => nameOf(id) === chosen.name) : undefined;
    const bias = getBg3TargetBias(me, units, settings.tacticsTarget, w.focus || null);
    const target = bias && w.fighters.find(o => o.team !== f.team && o.hp > 0 && bias(asUnit(o)) > 1);
    const move = settings.tacticsMovement === 'KEEP' ? 'keep' : settings.tacticsMovement === 'GUARD' || plan.hold ? 'guard'
        : settings.tacticsMovement === 'HOLD' ? 'hold' : 'auto';
    return { target, skill, wait: plan.skipBasic && !!skill, move, avoid: settings.tacticsAvoidDanger !== false };
};

export const surfaceColor = (p: Pool) => BG3_SURFACE_INFO[p.type];
