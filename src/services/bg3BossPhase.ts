/**
 * 보스 단계(해방): 신의 사자·제너럴은 2단계, 마신·절대신 엘라는 3단계. 일반 보스는 단계 없음.
 * 체력이 경계에 닿으면 그 아래로는 깎이지 않고 다음 단계로 넘어가며, 단계마다 예고 공격 모양이 달라진다.
 */
import type { Bg3BossTelegraph, Bg3Unit } from './bg3ArenaEngine';

export type BossKind = 'normal' | 'messenger' | 'magod' | 'general' | 'ella';

/** 화면 좌표: 1m = 32px */
const M = 32;

/** 이름에 직함이 없이("[BOSS] 홍길동" 등) 나와도 알아보도록 보스 그림 코드로도 가린다 */
const KIND_BY_ART: Record<string, BossKind> = { 'gbQL0xPr': 'ella', 'fW2y023': 'magod', '39yK16BR': 'general', 'BHdsZwDr': 'general', 'z1WLvr5': 'general', '7Jn9195N': 'general', 'KxJyM661': 'general', 'xtZQc1xy': 'general', 'tPKGC9wQ': 'general', 'ccV9Md00': 'general', '35N5hLxg': 'general', 'WNj6hFgc': 'general', '5XP4JBp9': 'general', 'wZ8ggrkw': 'messenger', '1fZpFXbf': 'messenger', 'zT1mwBgJ': 'messenger', '2YCPhFbr': 'messenger', '7JzfS4xJ': 'messenger', 'KCxNzVh': 'messenger', 'JRCpg85B': 'messenger', 'fYdPnFSQ': 'messenger', 'DP11ZYBk': 'messenger', 'sJs06FHh': 'messenger', 'pBcf3YnS': 'messenger', 'q3pMsZ8X': 'messenger', '4RVcHNPM': 'messenger' };

export const bossKindOf = (u: Bg3Unit): BossKind => {
    const text = `${u.name || ''} ${(u.sourceEntity as any)?.job || ''}`;
    if (text.includes('분신')) return 'normal';
    const art = u.visualUrl?.match(/i\.ibb\.co\/([^\/]+)\//)?.[1];
    if (art && KIND_BY_ART[art]) return KIND_BY_ART[art];
    if (/절대신|창조신 엘라/.test(text)) return 'ella';
    if (/마신/.test(text)) return 'magod';
    if (/제너럴/.test(text)) return 'general';
    if (/의 사자|\[성전 사자\]|\[사자\]|엘클/.test(text)) return 'messenger';
    return 'normal';
};

/** 일반 보스는 단계 없음, 신의 사자·제너럴은 2단계, 마신·절대신 엘라는 3단계 */
const PHASE_COUNT: Record<BossKind, number> = { normal: 1, messenger: 2, general: 2, magod: 3, ella: 3 };

export const bossMaxPhase = (u: Bg3Unit) => (u.team === 'enemy' && u.isBoss && !u.isSummon ? PHASE_COUNT[bossKindOf(u)] : 1);

/** 지금 단계에서 더 내려가지 않는 체력. 마지막 단계면 0 */
export const bossHpFloor = (u: Bg3Unit) => {
    const max = bossMaxPhase(u);
    const phase = u.bossPhase || 1;
    if (phase >= max) return 0;
    return Math.ceil(u.maxHp * (max - phase) / max);
};

/** 피해를 입은 뒤의 체력: 경계에서 멈추고, 멈췄으면 단계 전환을 예약한다 */
export const clampBossHp = (u: Bg3Unit, nextHp: number): { hp: number; phasePending?: boolean } => {
    const floor = bossHpFloor(u);
    if (!floor || nextHp > floor) return { hp: nextHp };
    return { hp: Math.min(u.hp, floor), phasePending: true };
};

interface PhaseInfo { title: string; line: string; color: string }

const PHASES: Record<BossKind, PhaseInfo[]> = {
    normal: [{ title: '광폭화', line: '이제부터가 진짜다!', color: '#f43f5e' }],
    messenger: [
        { title: '신의 사자 해방', line: '내게 맡겨진 권능을 보여 주마.', color: '#fbbf24' },
    ],
    magod: [
        { title: '마신 해방', line: '심연이 깨어난다…', color: '#c084fc' },
        { title: '마신 완전 해방', line: '모두 어둠 속에 가라앉아라!', color: '#e11d48' },
    ],
    general: [
        { title: '제너럴 해방', line: '진형을 갖춰라. 내가 직접 간다.', color: '#fb923c' },
    ],
    ella: [
        { title: '신위 해방', line: '피조물이 여기까지 오다니.', color: '#fde68a' },
        { title: '절대신 강림', line: '창조도 파멸도 나의 것이다.', color: '#ffffff' },
    ],
};

export const bossPhaseInfo = (u: Bg3Unit, phase: number) => PHASES[bossKindOf(u)][phase - 2] || PHASES.normal[0];

/** 단계가 오른 보스: 보호막을 두르고 상태이상을 털어 내며 강해진다 */
export const raiseBossPhase = (u: Bg3Unit): Bg3Unit => {
    const phase = (u.bossPhase || 1) + 1;
    return {
        ...u,
        bossPhase: phase,
        phasePending: false,
        stunnedTurns: 0,
        breakGauge: u.maxBreakGauge,
        atk: Math.round(u.atk * 1.15),
        shieldHp: (u.shieldHp || 0) + Math.round(u.maxHp * 0.06),
        bonusShieldHp: (u.bonusShieldHp || 0) + Math.round(u.maxHp * 0.06),
        maxShieldHp: Math.max(u.maxShieldHp || 0, Math.round(u.maxHp * 0.25)),
    };
};

/** 두 전투가 함께 쓰는 기본 모양과, BG3 전장에만 있는 모양 */
type Pattern = 'single' | 'multi' | 'ring' | 'cross';
type ArenaPattern = Pattern | 'cone' | 'wings' | 'halo' | 'star' | 'lanes' | 'meteor';

/** 종류·단계별 예고 공격. 두 개를 적으면 번갈아 쓴다 */
export const PATTERNS: Record<BossKind, Pattern[][]> = {
    normal: [['single']],
    messenger: [['single'], ['multi', 'ring']],
    magod: [['single'], ['cross'], ['ring', 'cross']],
    general: [['single'], ['cross', 'multi']],
    ella: [['single'], ['multi', 'cross'], ['ring', 'cross', 'multi']],
};

/** BG3 전장의 예고 공격. 적힌 차례대로 돌려 쓰고, 단계가 오를수록 피하기 어려운 모양이 섞인다 */
const ARENA_PATTERNS: Record<BossKind, ArenaPattern[][]> = {
    normal: [['cone', 'single', 'ring', 'meteor']],
    messenger: [['cone', 'cross', 'single', 'lanes'], ['star', 'multi', 'halo', 'wings', 'ring']],
    magod: [['cone', 'meteor', 'ring', 'cross'], ['wings', 'star', 'halo', 'multi'], ['halo', 'star', 'lanes', 'ring', 'meteor']],
    general: [['lanes', 'cone', 'single', 'cross'], ['multi', 'wings', 'lanes', 'star', 'halo']],
    ella: [['star', 'cone', 'ring', 'multi'], ['halo', 'lanes', 'cross', 'meteor'], ['star', 'halo', 'wings', 'multi', 'lanes']],
};

export const SKILL_NAMES: Record<BossKind, Record<ArenaPattern, string>> = {
    normal: { single: '파멸의 신격 강타', multi: '분노의 연속 강타', ring: '휩쓸기', cross: '대지 가르기', cone: '포효', wings: '앞뒤 휩쓸기', halo: '진동파', star: '여섯 갈래 균열', lanes: '갈퀴 자국', meteor: '낙석' },
    messenger: { single: '신격 파멸의 천벌', multi: '심판의 낙뢰', ring: '천벌의 고리', cross: '성광 십자', cone: '심판의 숨결', wings: '빛의 양 날개', halo: '이중 광륜', star: '육망의 성광', lanes: '빛의 창살', meteor: '빛의 비' },
    magod: { single: '신격 파멸의 천벌', multi: '심연의 손아귀', ring: '심연의 소용돌이', cross: '심연의 십자 균열', cone: '나락의 숨결', wings: '칠흑의 양 날개', halo: '삼키는 이중 고리', star: '여섯 갈래 심연', lanes: '어둠의 발톱', meteor: '검은 유성우' },
    general: { single: '신격 파멸의 천벌', multi: '일제 포격', ring: '전장 휩쓸기', cross: '십자 돌격', cone: '정면 돌파', wings: '앞뒤 협공', halo: '포위 섬멸', star: '육로 진격', lanes: '삼열 돌격', meteor: '융단 포격' },
    ella: { single: '창조의 심판', multi: '별의 낙하', ring: '종말의 고리', cross: '천지 분단', cone: '태초의 숨결', wings: '창세의 양 날개', halo: '성좌의 이중 고리', star: '육망성의 계시', lanes: '운명의 세 갈래', meteor: '별비' },
};

const HINTS: Partial<Record<ArenaPattern, string>> = {
    ring: '보스 곁으로 파고드세요!',
    cone: '보스의 옆이나 뒤로 돌아가세요!',
    wings: '보스의 옆으로 비켜서세요!',
    halo: '두 고리 사이 빈 띠로 가세요!',
    star: '빛줄기 사이로 피하세요!',
    lanes: '줄과 줄 사이로 피하세요!',
    multi: '서로 흩어지세요!',
};

/** 예고 구역 테두리 색. 채움은 늘 붉어서 위험하다는 뜻은 같다 */
export const TELEGRAPH_COLOR: Record<BossKind, string> = { normal: '#ff6b5e', messenger: '#ffc53d', magod: '#d07bff', general: '#ff9340', ella: '#fff0b8' };

export const buildBossTelegraphs = (boss: Bg3Unit, target: Bg3Unit, allies: Bg3Unit[], turn: number): Bg3BossTelegraph[] => {
    const kind = bossKindOf(boss);
    const phase = boss.bossPhase || 1;
    const list = ARENA_PATTERNS[kind][phase - 1] || ARENA_PATTERNS[kind][0];
    // 같은 싸움에서 보스가 여럿이면 서로 다른 모양부터 시작한다
    const seed = [...boss.id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
    // 노린 대상에게 닿지 않는 모양(너무 멀거나 안전지대 안)이면 다음 모양으로 넘기고, 다 빗나가면 대상 자리에 떨어지는 것을 쓴다
    for (let i = 0; i < list.length; i++) {
        const made = shapeTelegraphs(list[(turn + seed + i) % list.length], boss, target, allies, turn, seed);
        if (made.some(tg => isInTelegraph(tg, target.x, target.y, target.radius))) return made;
    }
    return shapeTelegraphs('meteor', boss, target, allies, turn, seed);
};

const shapeTelegraphs = (pattern: ArenaPattern, boss: Bg3Unit, target: Bg3Unit, allies: Bg3Unit[], turn: number, seed: number): Bg3BossTelegraph[] => {
    const kind = bossKindOf(boss);
    const phase = boss.bossPhase || 1;
    const big = Boolean(boss.isMythicBoss);
    const base = {
        bossId: boss.id,
        bossName: boss.name,
        skillName: SKILL_NAMES[kind][pattern],
        hint: HINTS[pattern],
        damageMultiplier: (big ? 1.65 : 1.45) + (phase - 1) * 0.1,
    };
    if (pattern === 'multi') {
        const picks = [target, ...allies.filter(a => a.id !== target.id)].slice(0, phase >= 3 ? 5 : 3);
        return picks.map(a => ({ ...base, x: a.x, y: a.y, radiusPx: (big ? 4.5 : 3.5) * M }));
    }
    if (pattern === 'ring') {
        // 보스 곁(안쪽)은 안전하다
        return [{ ...base, shape: 'ring', x: boss.x, y: boss.y, innerPx: 6 * M, radiusPx: 22 * M }];
    }
    if (pattern === 'cross') {
        const angle = Math.atan2(target.y - boss.y, target.x - boss.x);
        const beam = { ...base, shape: 'beam' as const, x: boss.x, y: boss.y, radiusPx: 30 * M, halfWidthPx: (big ? 2.6 : 2) * M };
        return [{ ...beam, angle }, { ...beam, angle: angle + Math.PI / 2 }];
    }
    const toTarget = Math.atan2(target.y - boss.y, target.x - boss.x);
    if (pattern === 'cone' || pattern === 'wings') {
        const cone = { ...base, shape: 'cone' as const, x: boss.x, y: boss.y, radiusPx: (big ? 20 : 15) * M, spread: pattern === 'cone' ? 0.62 : 0.5 };
        return pattern === 'cone' ? [{ ...cone, angle: toTarget }] : [{ ...cone, angle: toTarget }, { ...cone, angle: toTarget + Math.PI }];
    }
    if (pattern === 'halo') {
        // 가운데 원과 바깥 고리 사이의 띠만 안전하다. 대상이 가까우면 가운데 원에, 멀면 고리에 들게 한다
        const far = Math.hypot(target.x - boss.x, target.y - boss.y) / M;
        const reach = far < 9 ? Math.max(9, far + 5) : Math.min(big ? 20 : 15, far);
        return [{ ...base, x: boss.x, y: boss.y, radiusPx: (reach - 4) * M }, { ...base, shape: 'ring', x: boss.x, y: boss.y, innerPx: (reach - 0.5) * M, radiusPx: (reach + 6) * M }];
    }
    if (pattern === 'star') {
        const beam = { ...base, shape: 'beam' as const, x: boss.x, y: boss.y, radiusPx: (big ? 26 : 20) * M, halfWidthPx: (big ? 1.7 : 1.4) * M };
        return [0, 1, 2].map(i => ({ ...beam, angle: toTarget + (i * Math.PI) / 3 }));
    }
    if (pattern === 'lanes') {
        // 보스에서 대상 쪽으로 뻗는 나란한 세 줄. 줄 사이 5m 안팎이 비어 있다
        const gap = (big ? 8.5 : 7) * M;
        const beam = { ...base, shape: 'beam' as const, radiusPx: (big ? 24 : 18) * M, halfWidthPx: (big ? 1.8 : 1.5) * M, angle: toTarget };
        return [0, -1, 1].map(i => ({ ...beam, x: target.x - Math.sin(toTarget) * gap * i, y: target.y + Math.cos(toTarget) * gap * i }));
    }
    if (pattern === 'meteor') {
        // 대상 자리에 하나, 그 둘레에 크기가 다른 것들이 흩어진다
        const start = seed + turn * 1.7;
        return [{ ...base, x: target.x, y: target.y, radiusPx: (big ? 4 : 3.2) * M }, ...Array.from({ length: big ? 7 : 5 }, (_, i) => {
            const a = start + i * 2.4, d = (6.5 + (i % 3) * 2.6) * M;
            return { ...base, x: target.x + Math.cos(a) * d, y: target.y + Math.sin(a) * d, radiusPx: (2 + ((i + turn) % 3) * 0.7) * M };
        })];
    }
    return [{ ...base, x: target.x, y: target.y, radiusPx: (big ? 8.5 : 5.5) * M }];
};

/** 예고 구역 안인가. beam은 (x, y)를 지나는 양방향 띠(길이의 절반 = radiusPx) */
export const isInTelegraph = (tg: Bg3BossTelegraph, x: number, y: number, radius: number) => {
    const dx = x - tg.x, dy = y - tg.y;
    if (tg.shape === 'beam') {
        const cos = Math.cos(tg.angle || 0), sin = Math.sin(tg.angle || 0);
        return Math.abs(dx * cos + dy * sin) <= tg.radiusPx && Math.abs(dy * cos - dx * sin) <= (tg.halfWidthPx || 0) + radius;
    }
    const d = Math.hypot(dx, dy);
    if (tg.shape === 'cone') {
        if (d > tg.radiusPx + radius) return false;
        if (d <= radius) return true;
        const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - (tg.angle || 0)), Math.cos(Math.atan2(dy, dx) - (tg.angle || 0))));
        return off <= (tg.spread || 0) + Math.asin(Math.min(1, radius / d));
    }
    if (tg.shape === 'ring') return d >= (tg.innerPx || 0) && d <= tg.radiusPx + radius;
    return d <= tg.radiusPx + radius;
};

const tracePath = (ctx: CanvasRenderingContext2D, tg: Bg3BossTelegraph) => {
    ctx.beginPath();
    if (tg.shape === 'beam') {
        ctx.save();
        ctx.translate(tg.x, tg.y);
        ctx.rotate(tg.angle || 0);
        ctx.rect(-tg.radiusPx, -(tg.halfWidthPx || 0), tg.radiusPx * 2, (tg.halfWidthPx || 0) * 2);
        ctx.restore();
    } else if (tg.shape === 'cone') {
        ctx.moveTo(tg.x, tg.y);
        ctx.arc(tg.x, tg.y, tg.radiusPx, (tg.angle || 0) - (tg.spread || 0), (tg.angle || 0) + (tg.spread || 0));
        ctx.closePath();
    } else {
        ctx.arc(tg.x, tg.y, tg.radiusPx, 0, Math.PI * 2);
        if (tg.shape === 'ring') {
            ctx.moveTo(tg.x + (tg.innerPx || 0), tg.y);
            ctx.arc(tg.x, tg.y, tg.innerPx || 0, 0, Math.PI * 2, true);
        }
    }
};

/**
 * 예고 구역 하나. 붉게 채운 바닥 위로 힘이 퍼져 나가는 물결(띠는 화살무늬)이 흐르고,
 * 어두운 테 위에 밝은 선을 그어 어떤 바닥에서도 경계가 보인다. px는 화면에서 최소 굵기를 지키는 배율
 */
export const drawTelegraph = (ctx: CanvasRenderingContext2D, tg: Bg3BossTelegraph, color: string, now: number, px: number) => {
    const beat = 0.5 + 0.5 * Math.sin(now * 0.006);
    ctx.save();
    ctx.setLineDash([]);
    tracePath(ctx, tg);
    ctx.fillStyle = `rgba(220, 38, 38, ${0.24 + beat * 0.12})`;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = color;
    if (tg.shape === 'beam') {
        const half = tg.halfWidthPx || 0;
        ctx.translate(tg.x, tg.y);
        ctx.rotate(tg.angle || 0);
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 7;
        ctx.beginPath();
        // 가운데에서 양 끝으로 밀려 나가는 화살무늬
        for (let d = (now * 0.12) % 64; d < tg.radiusPx + half; d += 64) {
            for (const s of [-1, 1]) {
                ctx.moveTo(s * (d - half * 0.7), -half);
                ctx.lineTo(s * d, 0);
                ctx.lineTo(s * (d - half * 0.7), half);
            }
        }
        ctx.stroke();
    } else {
        const from = tg.innerPx || 0, span = tg.radiusPx - from;
        for (let i = 0; i < 3; i++) {
            const p = (now / 1700 + i / 3) % 1;
            ctx.globalAlpha = Math.sin(p * Math.PI) * 0.6;
            ctx.lineWidth = 5 + p * 9;
            ctx.beginPath();
            ctx.arc(tg.x, tg.y, from + span * p, 0, Math.PI * 2);
            ctx.stroke();
        }
        // 바퀴살 무늬가 천천히 돈다
        ctx.globalAlpha = 0.2;
        ctx.lineWidth = 3;
        ctx.beginPath();
        const spokes = tg.shape === 'cone' ? 40 : 16;
        for (let i = 0; i < spokes; i++) {
            const a = (i / spokes) * Math.PI * 2 + (tg.shape === 'cone' ? 0 : now * 0.00025);
            const r0 = Math.max(from, tg.radiusPx * 0.3);
            ctx.moveTo(tg.x + Math.cos(a) * r0, tg.y + Math.sin(a) * r0);
            ctx.lineTo(tg.x + Math.cos(a) * tg.radiusPx, tg.y + Math.sin(a) * tg.radiusPx);
        }
        ctx.stroke();
    }
    ctx.restore();
    // 안쪽으로 번지는 가장자리 빛
    tracePath(ctx, tg);
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.25 + beat * 0.2;
    ctx.lineWidth = 34;
    ctx.stroke();
    ctx.restore();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(20, 2, 8, 0.8)';
    ctx.lineWidth = 7 * px;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.4 * px;
    ctx.stroke();
    ctx.restore();
};

/** 이름을 적을 자리 (보스 몸에 가리지 않게 대상 쪽으로 조금 나간 곳) */
export const telegraphLabelAt = (tg: Bg3BossTelegraph) => {
    if (tg.shape === 'ring') return { x: tg.x, y: tg.y + (tg.innerPx || 0) + 40 };
    if (tg.shape === 'cone') return { x: tg.x + Math.cos(tg.angle || 0) * tg.radiusPx * 0.6, y: tg.y + Math.sin(tg.angle || 0) * tg.radiusPx * 0.6 };
    if (tg.shape === 'beam') return { x: tg.x + Math.cos(tg.angle || 0) * 200, y: tg.y + Math.sin(tg.angle || 0) * 200 };
    return { x: tg.x, y: tg.y + 4 };
};

/** 터질 때 폭발을 놓을 자리들. at은 시작한 뒤 지연(ms) */
export const telegraphBlasts = (tg: Bg3BossTelegraph): Array<{ x: number; y: number; r: number; at: number }> => {
    const polar = (a: number, d: number, r: number, at: number) => ({ x: tg.x + Math.cos(a) * d, y: tg.y + Math.sin(a) * d, r, at });
    if (tg.shape === 'beam') {
        const step = tg.radiusPx / 4, r = (tg.halfWidthPx || 60) * 2.1;
        return [0, 1, 2, 3].flatMap(i => i ? [polar(tg.angle || 0, step * i, r, i * 60), polar((tg.angle || 0) + Math.PI, step * i, r, i * 60)] : [polar(0, 0, r, 0)]);
    }
    if (tg.shape === 'cone') return [[0.3, 0], [0.62, -0.5], [0.62, 0.5], [0.88, 0], [0.88, -0.7], [0.88, 0.7]].map(([d, s], i) => polar((tg.angle || 0) + s * (tg.spread || 0), tg.radiusPx * d, tg.radiusPx * 0.24, i * 55));
    if (tg.shape === 'ring') {
        const mid = ((tg.innerPx || 0) + tg.radiusPx) / 2, r = Math.max(110, (tg.radiusPx - (tg.innerPx || 0)) * 0.6);
        return Array.from({ length: 8 }, (_, i) => polar((i / 8) * Math.PI * 2, mid, r, i * 35));
    }
    return [{ x: tg.x, y: tg.y, r: tg.radiusPx, at: 0 }];
};
