import { Character, Skill, SkillType } from '../types';
import {
    Bg3Obstacle,
    Bg3SkillTargeting,
    Bg3SurfacePool,
    Bg3Unit,
    calculateBg3Damage,
    distPx,
    getBg3SkillTargeting,
    hasBg3LineOfSight,
    isPointInConeZone,
    isPointInSquareZone,
    isPointWalkable,
    metersToPx,
    planBg3Move,
    pxToMeters,
    truncateBg3Path
} from './bg3ArenaEngine';

/**
 * BG3 전투 AI 행동 계획.
 * 쓸 수 있는 공격(기본 공격·스킬) × 조준점마다 "어디에 서서, 누구를 몇 명 맞히고, 얼마나 피해를 주는지"를 점수로 매겨 고른다.
 * WIS가 높을수록 계산이 정확하고(범위기 최적 위치·마무리 우선·원거리 거리 벌리기), 낮을수록 실수와 무작위가 많다.
 */

/**
 * WIS → AI 지능 0.05~1.0 (로그 스케일; AGI 이동력과 같은 감각)
 * WIS 10 ≈ 0.17 · 100 ≈ 0.33 · 1,000 ≈ 0.5 · 1만 ≈ 0.67 · 10만 ≈ 0.83 · 100만 이상 1.0
 * 보스는 +0.2, 신화 보스는 +0.3
 */
export const getBg3AiSmartness = (u: Bg3Unit): number => {
    const wis = Math.max(1, u.wis || 1);
    let s = Math.log10(wis) / 6;
    if (u.isMythicBoss) s += 0.3;
    else if (u.isBoss) s += 0.2;
    return Math.max(0.05, Math.min(1, s));
};

/** 지능 단계 이름 (전투 로그·툴팁용) */
export const getBg3AiSmartnessLabel = (s: number): string =>
    s >= 0.85 ? '전략가' : s >= 0.6 ? '노련함' : s >= 0.35 ? '보통' : s >= 0.18 ? '둔함' : '멍청함';

export interface Bg3AiPlan {
    skill: Skill | null;
    targeting: Bg3SkillTargeting;
    aim: { x: number; y: number };
    /** 단일 대상이면 그 대상 (범위기는 대표 대상) */
    focus: Bg3Unit;
    /** 이동할 경로 (null이면 제자리) */
    move: { end: { x: number; y: number }; points: Array<{ x: number; y: number }> } | null;
    /** 이번 턴에 공격까지 할 수 있는지 (false면 접근만) */
    canAttack: boolean;
    expectedHits: number;
    score: number;
    /** 일부러 실수한 행동인지 (낮은 WIS) */
    blunder: boolean;
}

interface PlannerInput {
    /** 전술상 기술만 쓸 때 기본 공격을 후보에서 뺀다 */
    skipBasic?: boolean;
    /** 전술상 노릴 적 가중치 */
    bias?: (focus: Bg3Unit) => number;
    /** 전술상 설 자리 (움직임 방식, 피해야 할 예고 구역) */
    stance?: {
        movement?: string;
        anchor?: { x: number; y: number };
        danger?: (p: { x: number; y: number }) => boolean;
    };
    cur: Bg3Unit;
    units: Bg3Unit[];
    obstacles: Bg3Obstacle[];
    surfaces: Bg3SurfacePool[];
    arenaW: number;
    arenaH: number;
    playerCharacter: Character;
    smartness: number;
    rng?: () => number;
}

const needsSightFor = (t: Bg3SkillTargeting) => t.shape === 'single' || t.shape === 'circle';

/** 실행 코드(executeCombatAction)와 같은 기준으로 조준점에서 맞는 대상 */
const getHitTargets = (from: { x: number; y: number }, aim: { x: number; y: number }, t: Bg3SkillTargeting, opponents: Bg3Unit[], focus: Bg3Unit): Bg3Unit[] => {
    if (t.shape === 'single') return [focus];
    if (t.shape === 'circle') {
        const r = metersToPx(t.aoeRadiusMeters);
        return opponents.filter(e => distPx(e.x, e.y, aim.x, aim.y) <= r + 4);
    }
    if (t.shape === 'square') {
        const w = metersToPx(t.squareWidthMeters || 5);
        const l = metersToPx(t.squareLengthMeters || 10);
        return opponents.filter(e => isPointInSquareZone(from.x, from.y, aim.x, aim.y, w, l, e.x, e.y, 4));
    }
    const len = metersToPx(t.rangeMeters);
    return opponents.filter(e => isPointInConeZone(from.x, from.y, aim.x, aim.y, len, t.coneAngleDeg || 60, e.x, e.y, 4));
};

const canHitFrom = (p: { x: number; y: number }, aim: { x: number; y: number }, t: Bg3SkillTargeting, obstacles: Bg3Obstacle[]) =>
    pxToMeters(distPx(p.x, p.y, aim.x, aim.y)) <= t.rangeMeters - 0.05 && (!needsSightFor(t) || hasBg3LineOfSight(p.x, p.y, aim.x, aim.y, obstacles));

export const planBg3AiAction = (input: PlannerInput): Bg3AiPlan | null => {
    const { cur, units, obstacles, surfaces, arenaW, arenaH, playerCharacter } = input;
    const s = Math.max(0.05, Math.min(1, input.smartness));
    const rng = input.rng || Math.random;
    const opponents = units.filter(u => u.team !== cur.team && u.hp > 0);
    if (opponents.length === 0) return null;

    // 1) 쓸 수 있는 공격 수단: 기본 공격 + MP가 되는 공격·약화 스킬 (회복·버프·순간이동·소환 제외)
    const skillOptions: Array<Skill | null> = [
        ...(input.skipBasic ? [] : [null]),
        ...cur.skills.filter(
            sk =>
                (sk.mpCost || 0) <= cur.mp &&
                sk.type !== SkillType.HEAL &&
                sk.type !== SkillType.BUFF &&
                sk.type !== SkillType.TELEPORT &&
                sk.type !== SkillType.SUMMON &&
                sk.type !== SkillType.CLONE &&
                !sk.isSummonSkill
        )
    ];

    // 2) 대상별 예상 피해 (위치와 무관하므로 수단×대상마다 한 번만 계산)
    const dmgCache = new Map<string, { dmg: number; hit: number }>();
    const expected = (sk: Skill | null, t: Bg3Unit) => {
        const key = `${sk?.id || sk?.name || 'basic'}|${t.id}`;
        let v = dmgCache.get(key);
        if (!v) {
            const r = calculateBg3Damage(cur, t, sk, obstacles, surfaces, playerCharacter, true);
            v = { dmg: r.damage, hit: r.hitChance / 100 };
            dmgCache.set(key, v);
        }
        return v;
    };

    // 3) 낮은 WIS: 일정 확률로 "가장 가까운 적을 그냥 때리러 감" (계산 없이)
    const blunderChance = (1 - s) * 0.4;
    const isBlunder = rng() < blunderChance;

    let best: Bg3AiPlan | null = null;
    for (const sk of skillOptions) {
        // 평타를 뺀 전술에서는 건너뛰지 않는다 (후보가 하나도 안 남아 턴을 버리게 된다)
        if (isBlunder && !input.skipBasic && sk !== null && rng() < 0.6) continue; // 멍청할수록 스킬을 덜 쓰고 평타
        const t = getBg3SkillTargeting(cur, sk);
        // 조준 후보: 각 상대 위치 + (지능이 충분하면) 범위기의 두 상대 사이 중점
        const aims: Array<{ aim: { x: number; y: number }; focus: Bg3Unit }> = opponents.map(o => ({ aim: { x: o.x, y: o.y }, focus: o }));
        if (t.shape === 'circle' && s >= 0.35 && !isBlunder) {
            const r2 = metersToPx(t.aoeRadiusMeters) * 2;
            for (let i = 0; i < opponents.length; i++) {
                for (let j = i + 1; j < opponents.length; j++) {
                    const a = opponents[i];
                    const b = opponents[j];
                    if (distPx(a.x, a.y, b.x, b.y) <= r2) aims.push({ aim: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, focus: a });
                }
            }
        }

        for (const { aim, focus } of aims) {
            // 설 자리: 지금 자리에서 되면 제자리, 아니면 경로 위에서 처음으로 되는 지점
            let stand: { x: number; y: number } = { x: cur.x, y: cur.y };
            let move: Bg3AiPlan['move'] = null;
            let canAttack = canHitFrom(stand, aim, t, obstacles);
            if (!canAttack && cur.remainingMeters > 0.5) {
                const plan = planBg3Move(cur, aim.x, aim.y, cur.remainingMeters, obstacles, units, arenaW, arenaH);
                if (plan) {
                    move = { end: plan.end, points: plan.path.points };
                    for (let reach = metersToPx(0.8); reach < plan.path.lengthPx + 1; reach += 16) {
                        const cut = truncateBg3Path(cur.x, cur.y, plan.path, Math.min(reach, plan.path.lengthPx));
                        const end = cut.points[cut.points.length - 1];
                        if (!end) continue;
                        if (canHitFrom(end, aim, t, obstacles) && isPointWalkable(end.x, end.y, cur.id, obstacles, units, arenaW, arenaH)) {
                            move = { end, points: cut.points };
                            canAttack = true;
                            break;
                        }
                    }
                    if (!canAttack && canHitFrom(plan.end, aim, t, obstacles)) {
                        move = { end: plan.end, points: plan.path.points };
                        canAttack = true;
                    }
                    if (canAttack) stand = move.end;
                    else stand = plan.end;
                }
            }

            const hitList = canAttack ? getHitTargets(stand, aim, t, opponents, focus) : [];
            let value = 0;
            for (const h of hitList) {
                const e = expected(sk, h);
                const exp = Math.min(h.hp, e.dmg * e.hit);
                value += exp;
                // 처치 가능하면 보너스 (지능이 높을수록 마무리에 집중)
                if (e.dmg >= h.hp) value += h.maxHp * 0.35 * s * e.hit;
                // 낮은 체력 대상 집중 (지능 비례)
                value += exp * (1 - h.hp / Math.max(1, h.maxHp)) * 0.5 * s;
            }
            if (!canAttack) {
                // 이번 턴엔 못 때리면 접근 가치만: 가까워질수록, 약한 대상일수록 조금
                const before = distPx(cur.x, cur.y, focus.x, focus.y);
                const after = distPx(stand.x, stand.y, focus.x, focus.y);
                const e = expected(sk, focus);
                value = Math.max(0, before - after) * 0.02 + e.dmg * e.hit * 0.05;
            }
            // MP 절약: 지능이 높으면 평타로 충분할 때 스킬을 아낀다
            if (sk && cur.maxMp > 0) value *= 1 - Math.min(0.25, ((sk.mpCost || 0) / cur.maxMp) * 0.5) * s;
            // 멍청한 실수: 가장 가까운 적만 노림
            if (isBlunder) value = 1 / (1 + distPx(cur.x, cur.y, focus.x, focus.y)) * (canAttack ? 2 : 1);
            // 전투 역할: 적은 손이 닿는 탱커를 먼저 노리고, 뒤에 있는 서포터는 덜 노린다
            if (cur.team === 'enemy' && canAttack && !isBlunder) {
                const role = String((focus.sourceEntity as any)?.battleRole || '');
                if (role.includes('탱커')) value *= 1.8;
                else if (role.includes('서포터')) value *= 0.85;
            }
            // 판단 흔들림 (지능이 낮을수록 큼)
            value *= 1 + (rng() - 0.5) * 1.6 * (1 - s);
            if (input.bias) value *= input.bias(focus);

            if (!best || value > best.score) {
                best = { skill: sk, targeting: t, aim, focus, move, canAttack, expectedHits: hitList.length, score: value, blunder: isBlunder };
            }
        }
    }
    if (!best) return null;

    const stance = input.stance;
    const movement = stance?.movement && stance.movement !== 'AUTO' ? stance.movement : undefined;
    const plannedEnd = best.move ? best.move.end : { x: cur.x, y: cur.y };
    if (stance && (movement || stance.danger?.(plannedEnd))) {
        const planned = best;
        const gapTo = (p: { x: number; y: number }) => Math.min(...opponents.map(o => distPx(p.x, p.y, o.x, o.y)));
        const rate = (p: { x: number; y: number }) => {
            const hits = canHitFrom(p, planned.aim, planned.targeting, obstacles);
            const toFocus = distPx(p.x, p.y, planned.focus.x, planned.focus.y);
            let v = (stance.danger?.(p) ? -1e7 : 0) + (planned.canAttack && !hits ? -1e5 : 0);
            v -= distPx(p.x, p.y, plannedEnd.x, plannedEnd.y) * 0.05;
            if (movement === 'CHARGE') v -= toFocus;
            else if (movement === 'KEEP') v += Math.min(gapTo(p), metersToPx(9)) - (planned.canAttack ? 0 : toFocus * 2);
            else if (movement === 'GUARD' && stance.anchor) {
                const stray = distPx(p.x, p.y, stance.anchor.x, stance.anchor.y) - metersToPx(4);
                // 곁을 벗어나느니 공격을 포기한다
                if (stray > 0) v -= 2e5 + stray * 1000;
                if (!planned.canAttack) v -= toFocus * 0.5;
            } else v -= distPx(p.x, p.y, plannedEnd.x, plannedEnd.y);
            return { v, hits };
        };
        let pick: { move: Bg3AiPlan['move']; v: number; hits: boolean } = { move: null, ...rate(cur) };
        const consider = (move: NonNullable<Bg3AiPlan['move']>) => {
            const r = rate(move.end);
            if (r.v > pick.v) pick = { move, ...r };
        };
        if (planned.move) consider(planned.move);
        // 조준점 둘레(사거리 안)도 후보로: 예고 구역 바깥에서 때릴 자리를 놓치지 않게
        if (cur.remainingMeters > 0.5) {
            const reach = Math.min(metersToPx(Math.max(0.8, planned.targeting.rangeMeters - 0.3)), distPx(cur.x, cur.y, planned.aim.x, planned.aim.y));
            for (let k = 0; k < 12; k++) {
                const ang = (k / 12) * Math.PI * 2;
                const plan = planBg3Move(cur, planned.aim.x + Math.cos(ang) * reach, planned.aim.y + Math.sin(ang) * reach, cur.remainingMeters, obstacles, units, arenaW, arenaH);
                if (plan) consider({ end: plan.end, points: plan.path.points });
            }
        }
        if (cur.remainingMeters > 0.5) {
            for (let k = 0; k < 12; k++) {
                const ang = (k / 12) * Math.PI * 2;
                for (const frac of [0.35, 0.7, 1]) {
                    const d = metersToPx(cur.remainingMeters * frac);
                    const plan = planBg3Move(cur, cur.x + Math.cos(ang) * d, cur.y + Math.sin(ang) * d, cur.remainingMeters, obstacles, units, arenaW, arenaH);
                    if (plan) consider({ end: plan.end, points: plan.path.points });
                }
            }
        }
        best = { ...planned, move: pick.move, canAttack: pick.hits };
    }
    if (movement) return best;

    // 4) 원거리 거리 벌리기 (지능 0.5 이상): 근처에 적이 붙어 있으면, 공격 가능한 범위 안에서 가장 먼 자리로
    if (best.canAttack && s >= 0.5 && best.targeting.isRanged && best.targeting.rangeMeters >= 6 && cur.remainingMeters > 1) {
        const standNow = best.move ? best.move.end : { x: cur.x, y: cur.y };
        const minEnemyDist = (p: { x: number; y: number }) => Math.min(...opponents.map(o => distPx(p.x, p.y, o.x, o.y)));
        const threat = metersToPx(3.5);
        if (minEnemyDist(standNow) < threat) {
            let bestSpot: { end: { x: number; y: number }; points: Array<{ x: number; y: number }> } | null = null;
            let bestGap = minEnemyDist(standNow);
            for (let k = 0; k < 12; k++) {
                const ang = (k / 12) * Math.PI * 2;
                for (const frac of [1, 0.6]) {
                    const d = metersToPx(cur.remainingMeters * frac);
                    const gx = cur.x + Math.cos(ang) * d;
                    const gy = cur.y + Math.sin(ang) * d;
                    const plan = planBg3Move(cur, gx, gy, cur.remainingMeters, obstacles, units, arenaW, arenaH);
                    if (!plan) continue;
                    // 범위기는 서는 자리가 바뀌면 맞는 대상도 바뀌므로 단일·원형만 이동
                    if (best.targeting.shape !== 'single' && best.targeting.shape !== 'circle') continue;
                    if (!canHitFrom(plan.end, best.aim, best.targeting, obstacles)) continue;
                    const gap = minEnemyDist(plan.end);
                    if (gap > bestGap + metersToPx(1.5)) {
                        bestGap = gap;
                        bestSpot = { end: plan.end, points: plan.path.points };
                    }
                }
            }
            if (bestSpot) best = { ...best, move: bestSpot };
        }
    }
    return best;
};
