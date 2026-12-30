import { textWidth } from './canvasCache';
import {
    Bg3Obstacle,
    Bg3SkillTargeting,
    Bg3Unit,
    distPx,
    isPointInConeZone,
    isPointInSquareZone,
    hasBg3LineOfSight,
    isPointWalkable,
    metersToPx,
    planBg3Move,
    pxToMeters
} from '../../services/bg3ArenaEngine';

/**
 * BG3 전투 조준 미리보기.
 * 마우스(또는 터치) 위치에서 "지금 누르면 무슨 일이 일어나는지"를 실제 실행 규칙과 같은 기준으로 계산한다.
 * - 이동: 닿는 지점(사거리 초과 시 최대 지점에서 멈춤)
 * - 공격/스킬/아이템/밀치기: 맞을 대상 목록과 사거리 판정
 */

/** 행동 종류별 고정 색 — 이동·공격·지원·재배치·불가를 한눈에 구별 */
export const BG3_AIM_COLORS = {
    move: '#22d3ee', // 시안: 이동
    attack: '#f97316', // 주황: 공격·적 대상
    support: '#34d399', // 초록: 회복·버프·아군 대상
    reposition: '#c084fc', // 보라: 도약·순간이동
    shove: '#e2e8f0', // 흰색: 밀치기
    invalid: '#ef4444' // 빨강: 불가
} as const;

export type Bg3AimTone = keyof typeof BG3_AIM_COLORS;

export const SHOVE_RANGE_METERS = 2.8;
/** 도약 최대 거리. 보조행동 + 도약한 거리만큼 이동력 소모 (벽 넘기·기회공격 회피가 도약의 가치) */
export const JUMP_RANGE_METERS = 4.5;

/** 이번 턴에 실제로 도약할 수 있는 거리 = min(최대 도약 거리, 남은 이동력) */
export const getBg3JumpReach = (unit: { remainingMeters: number }): number =>
    Math.max(0, Math.min(JUMP_RANGE_METERS, unit.remainingMeters));

export type Bg3AimMode = 'move' | 'attack' | 'skill' | 'shove' | 'jump' | 'item';

export interface Bg3AimPreview {
    kind: 'move' | 'jump' | 'teleport' | 'target' | 'none';
    valid: boolean;
    tone: Bg3AimTone;
    /** 실제로 영향을 받는 유닛 (공격 대상 / 지원 대상) */
    targets: Bg3Unit[];
    /** 단일 대상이면 그 대상 */
    focus?: Bg3Unit;
    /** 이동·도약 시 실제로 도착할 지점 */
    stopPoint?: { x: number; y: number };
    /** 사거리를 넘겨 최대 지점에서 멈추는 이동인지 */
    clamped?: boolean;
    /** 이동 경로 (시작점 다음부터 도착점까지, 장애물을 돌아가는 꺾임 포함) */
    path?: Array<{ x: number; y: number }>;
    distanceM: number;
    label: string;
}

export interface Bg3AimInput {
    mode: Bg3AimMode;
    caster: Bg3Unit;
    pt: { x: number; y: number };
    /** 공격·스킬 모드의 타게팅 (이동 모드에서 적 위에 올렸을 때는 기본 공격 타게팅) */
    targeting: Bg3SkillTargeting | null;
    units: Bg3Unit[];
    obstacles: Bg3Obstacle[];
    arenaW: number;
    arenaH: number;
    isResurrectionSkill?: boolean;
    item?: { name: string; rangeMeters: number; isEnemyTarget: boolean; isRevive: boolean } | null;
}

const unitUnder = (units: Bg3Unit[], pt: { x: number; y: number }, pad: number, pred: (u: Bg3Unit) => boolean) =>
    units
        .filter(u => pred(u) && distPx(pt.x, pt.y, u.x, u.y) <= u.radius + pad)
        .sort((a, b) => distPx(pt.x, pt.y, a.x, a.y) - distPx(pt.x, pt.y, b.x, b.y))[0];

/** 이동 시 실제로 도착할 지점 — 장애물을 돌아가는 경로를 따르고, 이동력을 넘으면 경로 위 최대 지점에서 멈춘다 */
export const getBg3MoveStopPoint = (
    caster: Bg3Unit,
    pt: { x: number; y: number },
    obstacles: Bg3Obstacle[],
    units: Bg3Unit[],
    arenaW: number,
    arenaH: number
): { point: { x: number; y: number } | null; path: Array<{ x: number; y: number }>; clamped: boolean; distanceM: number } => {
    if (caster.remainingMeters < 0.35) return { point: null, path: [], clamped: true, distanceM: 0 };
    const plan = planBg3Move(caster, pt.x, pt.y, caster.remainingMeters, obstacles, units, arenaW, arenaH);
    if (!plan) return { point: null, path: [], clamped: false, distanceM: 0 };
    return { point: plan.end, path: plan.path.points, clamped: plan.clamped, distanceM: plan.distanceM };
};

/**
 * 사거리 밖(또는 시야가 막힌) 적을 눌렀을 때, 이번 턴 이동력으로 걸어가 때릴 수 있는 자리.
 * 지금 방향에서 곧장 다가가는 자리부터 보고, 막혀 있으면 적 둘레를 돌며 찾는다. 닿을 곳이 없으면 null.
 */
export const findBg3AttackApproach = (
    caster: Bg3Unit,
    target: { x: number; y: number },
    rangeMeters: number,
    obstacles: Bg3Obstacle[],
    units: Bg3Unit[],
    arenaW: number,
    arenaH: number
) => {
    const nowM = pxToMeters(distPx(caster.x, caster.y, target.x, target.y));
    if (rangeMeters < 1.5 || caster.remainingMeters <= 0.35 || nowM - rangeMeters > caster.remainingMeters + 0.5) return null;
    const base = Math.atan2(caster.y - target.y, caster.x - target.x);
    for (const dist of [rangeMeters - 0.1, rangeMeters * 0.7]) {
        const r = metersToPx(Math.min(dist, Math.max(1.5, nowM)));
        for (const deg of [0, 20, -20, 40, -40, 65, -65, 95, -95, 135, -135, 180]) {
            const a = base + (deg * Math.PI) / 180;
            const plan = planBg3Move(caster, target.x + Math.cos(a) * r, target.y + Math.sin(a) * r, caster.remainingMeters, obstacles, units, arenaW, arenaH);
            if (!plan || plan.clamped) continue;
            const { end } = plan;
            if (pxToMeters(distPx(end.x, end.y, target.x, target.y)) > rangeMeters + 0.5) continue;
            if (!hasBg3LineOfSight(end.x, end.y, target.x, target.y, obstacles)) continue;
            return { point: end, path: plan.path.points, distanceM: plan.distanceM };
        }
    }
    return null;
};

export const computeBg3AimPreview = (input: Bg3AimInput): Bg3AimPreview => {
    const { mode, caster, pt, targeting, units, obstacles, arenaW, arenaH } = input;
    const dM = pxToMeters(distPx(caster.x, caster.y, pt.x, pt.y));
    const alive = units.filter(u => u.hp > 0);
    const enemies = alive.filter(u => u.team !== caster.team);
    const none = (label: string, tone: Bg3AimTone = 'invalid'): Bg3AimPreview => ({
        kind: 'none',
        valid: false,
        tone,
        targets: [],
        distanceM: dM,
        label
    });

    // 밀치기
    if (mode === 'shove') {
        const t = unitUnder(enemies, pt, 14, () => true);
        if (!t) return none('밀칠 적 선택', 'shove');
        const tm = pxToMeters(distPx(caster.x, caster.y, t.x, t.y));
        const ok = tm <= SHOVE_RANGE_METERS;
        return {
            kind: 'target',
            valid: ok,
            tone: ok ? 'shove' : 'invalid',
            targets: [t],
            focus: t,
            distanceM: tm,
            label: ok ? `🤚 밀치기 → ${t.name}` : `너무 멂 (${tm.toFixed(1)}m / ${SHOVE_RANGE_METERS}m)`
        };
    }

    // 도약
    if (mode === 'jump') {
        const reach = getBg3JumpReach(caster);
        const ok = dM <= reach && isPointWalkable(pt.x, pt.y, caster.id, obstacles, units, arenaW, arenaH);
        return {
            kind: 'jump',
            valid: ok,
            tone: ok ? 'reposition' : 'invalid',
            targets: [],
            stopPoint: pt,
            distanceM: dM,
            label: ok
                ? `🦘 도약 ${dM.toFixed(1)}m (이동력 -${dM.toFixed(1)}m)`
                : dM > reach
                    ? reach < JUMP_RANGE_METERS
                        ? `이동력 부족 (${dM.toFixed(1)}m / 남은 ${reach.toFixed(1)}m)`
                        : `도약 거리 초과 (${dM.toFixed(1)}m / ${JUMP_RANGE_METERS}m)`
                    : '착지할 수 없는 위치'
        };
    }

    // 아이템
    if (mode === 'item' && input.item) {
        const { item } = input;
        const t = item.isEnemyTarget
            ? unitUnder(enemies, pt, 18, () => true)
            : unitUnder(units, pt, 18, u => u.team === caster.team && (item.isRevive ? u.hp <= 0 : u.hp > 0));
        const tone: Bg3AimTone = item.isEnemyTarget ? 'attack' : 'support';
        if (!t) return none(item.isEnemyTarget ? '적 선택' : item.isRevive ? '무덤 선택' : '아군 선택', tone);
        const tm = pxToMeters(distPx(caster.x, caster.y, t.x, t.y));
        const ok = tm <= item.rangeMeters + 0.5;
        return {
            kind: 'target',
            valid: ok,
            tone: ok ? tone : 'invalid',
            targets: [t],
            focus: t,
            distanceM: tm,
            label: ok ? `🎒 ${item.name} → ${t.name}` : `사거리 밖 (${tm.toFixed(1)}m / ${item.rangeMeters}m)`
        };
    }

    // 공격·스킬 (이동 모드에서 적에게 올린 기본 공격 포함)
    if (targeting) {
        if (targeting.isTeleport) {
            const walkable = isPointWalkable(pt.x, pt.y, caster.id, obstacles, units, arenaW, arenaH);
            const inRange = dM <= targeting.rangeMeters + 0.35;
            const ok = inRange && walkable;
            return {
                kind: 'teleport',
                valid: ok,
                tone: ok ? 'reposition' : 'invalid',
                targets: [],
                stopPoint: pt,
                distanceM: dM,
                label: !inRange
                    ? `사거리 초과 (${dM.toFixed(1)}m / ${targeting.rangeMeters.toFixed(1)}m)`
                    : !walkable
                        ? '이동 불가 위치'
                        : targeting.isDashMove ? `💨 이동 ${dM.toFixed(1)}m` : `⚡ 순간이동 ${dM.toFixed(1)}m`
            };
        }

        if (targeting.isSupport) {
            const allies = units.filter(u => u.team === caster.team && (input.isResurrectionSkill ? true : u.hp > 0));
            if (targeting.shape === 'single') {
                const hovered = unitUnder(allies, pt, 18, () => true);
                const t = hovered || (input.isResurrectionSkill ? allies.find(a => a.hp <= 0) : undefined) || caster;
                return {
                    kind: 'target',
                    valid: true,
                    tone: 'support',
                    targets: [t],
                    focus: t,
                    distanceM: pxToMeters(distPx(caster.x, caster.y, t.x, t.y)),
                    label: `✨ 대상: ${t.id === caster.id ? `${t.name} (자신)` : t.name}`
                };
            }
            const rPx = metersToPx(targeting.aoeRadiusMeters);
            const hit = allies.filter(a => distPx(a.x, a.y, pt.x, pt.y) <= rPx + 4);
            return {
                kind: 'target',
                valid: true,
                tone: 'support',
                targets: hit.length ? hit : [caster],
                distanceM: dM,
                label: hit.length ? `✨ 아군 ${hit.length}명에게 적용` : '✨ 범위에 아군 없음 → 자신에게 적용'
            };
        }

        if (targeting.shape === 'single') {
            const t = unitUnder(enemies, pt, 26, () => true);
            if (!t) return none('적 선택', 'attack');
            const tm = pxToMeters(distPx(caster.x, caster.y, t.x, t.y));
            const inRange = tm <= targeting.rangeMeters + 0.6;
            const sight = hasBg3LineOfSight(caster.x, caster.y, t.x, t.y, obstacles);
            const ok = inRange && sight;
            const walk = ok || !caster.hasAction ? null : findBg3AttackApproach(caster, t, targeting.rangeMeters, obstacles, units, arenaW, arenaH);
            return {
                kind: 'target',
                valid: ok || !!walk,
                tone: ok || walk ? 'attack' : 'invalid',
                targets: [t],
                focus: t,
                distanceM: tm,
                label: walk
                    ? `👣 ${walk.distanceM.toFixed(1)}m 이동 후 공격`
                    : !inRange
                    ? `사거리 밖 (${tm.toFixed(1)}m / ${targeting.rangeMeters.toFixed(1)}m)`
                    : !sight
                        ? '🧱 시야가 막힘 (장애물)'
                        : `🎯 ${t.name} · ${tm.toFixed(1)}m`
            };
        }

        let hit: Bg3Unit[] = [];
        let inRange = true;
        let sight = true;
        if (targeting.shape === 'circle') {
            inRange = dM <= targeting.rangeMeters + 0.8;
            sight = hasBg3LineOfSight(caster.x, caster.y, pt.x, pt.y, obstacles);
            const rPx = metersToPx(targeting.aoeRadiusMeters);
            hit = enemies.filter(e => distPx(e.x, e.y, pt.x, pt.y) <= rPx + 4);
        } else if (targeting.shape === 'square') {
            const wPx = metersToPx(targeting.squareWidthMeters || 5);
            const lPx = metersToPx(targeting.squareLengthMeters || 10);
            hit = enemies.filter(e => isPointInSquareZone(caster.x, caster.y, pt.x, pt.y, wPx, lPx, e.x, e.y, 4));
        } else {
            const maxPx = metersToPx(targeting.rangeMeters);
            hit = enemies.filter(e => isPointInConeZone(caster.x, caster.y, pt.x, pt.y, maxPx, targeting.coneAngleDeg || 60, e.x, e.y, 4));
        }
        const ok = inRange && sight && hit.length > 0;
        return {
            kind: 'target',
            valid: ok,
            tone: ok ? 'attack' : 'invalid',
            targets: inRange && sight ? hit : [],
            distanceM: dM,
            label: !inRange
                ? `사거리 초과 (${dM.toFixed(1)}m / ${targeting.rangeMeters.toFixed(1)}m)`
                : !sight
                    ? '🧱 시야가 막힘 (장애물)'
                    : hit.length
                    ? `💥 적 ${hit.length}명 명중`
                    : '범위 안에 적이 없음'
        };
    }

    // 자유 이동
    if (mode === 'move') {
        if (caster.remainingMeters <= 0.35) return none('이동력을 모두 썼습니다');
        const stop = getBg3MoveStopPoint(caster, pt, obstacles, units, arenaW, arenaH);
        if (!stop.point) return { ...none('이동할 수 없는 위치'), kind: 'move', distanceM: dM };
        return {
            kind: 'move',
            valid: true,
            tone: 'move',
            targets: [],
            stopPoint: stop.point,
            clamped: stop.clamped,
            path: stop.path,
            distanceM: stop.distanceM,
            label: stop.clamped
                ? `👣 최대 ${stop.distanceM.toFixed(1)}m까지 이동`
                : `👣 ${stop.distanceM.toFixed(1)}m / 잔여 ${caster.remainingMeters.toFixed(1)}m`
        };
    }

    return none('');
};

/** 캔버스에 라벨 알약 하나 그리기 */
export const drawAimPill = (ctx: CanvasRenderingContext2D, x: number, y: number, text: string, color: string, font = 'bold 11.5px sans-serif') => {
    if (!text) return;
    ctx.save();
    ctx.font = font;
    const w = textWidth(ctx, text) + 16;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 11, w, 21, 7);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
};

/** 대상 유닛 발밑 링 (유닛보다 먼저 그린다) — 맞을 적은 주황, 지원 대상은 초록 */
export const drawAimTargetRing = (
    ctx: CanvasRenderingContext2D,
    u: Bg3Unit,
    color: string,
    now: number,
    emphasize: boolean
) => {
    const pulse = 1 + Math.sin(now * 0.012) * 0.08;
    const rx = (u.radius + 12) * pulse;
    const ry = rx * 0.45;
    const gy = u.y + 14;
    ctx.save();
    ctx.fillStyle = `${color}38`;
    ctx.strokeStyle = color;
    ctx.lineWidth = emphasize ? 3.2 : 2.4;
    ctx.beginPath();
    ctx.ellipse(u.x, gy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (emphasize) {
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = '#ffffffcc';
        ctx.beginPath();
        ctx.ellipse(u.x, gy, rx + 6, ry + 3, 0, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.restore();
};

/** 유닛 이름표(HP바) 윗선의 y — Bg3ArenaCanvas의 barY와 같은 기준 */
export const getBg3UnitHeadTopY = (u: Bg3Unit) => u.y - (u.isBoss ? 96 : 68);

/** 대상 유닛 머리 위 화살표 (유닛 다음에 그려 가려지지 않게) */
export const drawAimTargetArrow = (ctx: CanvasRenderingContext2D, u: Bg3Unit, color: string, now: number) => {
    ctx.save();
    const ay = getBg3UnitHeadTopY(u) - 34 + Math.sin(now * 0.01) * 3;
    ctx.fillStyle = color;
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(u.x - 8, ay);
    ctx.lineTo(u.x + 8, ay);
    ctx.lineTo(u.x, ay + 10);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
};
