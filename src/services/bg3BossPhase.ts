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

type Pattern = 'single' | 'multi' | 'ring' | 'cross';

/** 종류·단계별 예고 공격. 두 개를 적으면 번갈아 쓴다 */
export const PATTERNS: Record<BossKind, Pattern[][]> = {
    normal: [['single']],
    messenger: [['single'], ['multi', 'ring']],
    magod: [['single'], ['cross'], ['ring', 'cross']],
    general: [['single'], ['cross', 'multi']],
    ella: [['single'], ['multi', 'cross'], ['ring', 'cross', 'multi']],
};

export const SKILL_NAMES: Record<BossKind, Record<Pattern, string>> = {
    normal: { single: '파멸의 신격 강타', multi: '분노의 연속 강타', ring: '휩쓸기', cross: '대지 가르기' },
    messenger: { single: '신격 파멸의 천벌', multi: '심판의 낙뢰', ring: '천벌의 고리', cross: '성광 십자' },
    magod: { single: '신격 파멸의 천벌', multi: '심연의 손아귀', ring: '심연의 소용돌이', cross: '심연의 십자 균열' },
    general: { single: '신격 파멸의 천벌', multi: '일제 포격', ring: '전장 휩쓸기', cross: '십자 돌격' },
    ella: { single: '창조의 심판', multi: '별의 낙하', ring: '종말의 고리', cross: '천지 분단' },
};

export const buildBossTelegraphs = (boss: Bg3Unit, target: Bg3Unit, allies: Bg3Unit[], turn: number): Bg3BossTelegraph[] => {
    const kind = bossKindOf(boss);
    const phase = boss.bossPhase || 1;
    const list = PATTERNS[kind][phase - 1] || PATTERNS[kind][0];
    const pattern = list[turn % list.length];
    const big = Boolean(boss.isMythicBoss);
    const base = {
        bossId: boss.id,
        bossName: boss.name,
        skillName: SKILL_NAMES[kind][pattern],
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
    if (tg.shape === 'ring') return d >= (tg.innerPx || 0) && d <= tg.radiusPx + radius;
    return d <= tg.radiusPx + radius;
};

/** 예고 구역 그리기 (채움·테두리 색은 미리 정해 둔다) */
export const drawTelegraphShape = (ctx: CanvasRenderingContext2D, tg: Bg3BossTelegraph) => {
    ctx.beginPath();
    if (tg.shape === 'beam') {
        ctx.save();
        ctx.translate(tg.x, tg.y);
        ctx.rotate(tg.angle || 0);
        ctx.rect(-tg.radiusPx, -(tg.halfWidthPx || 0), tg.radiusPx * 2, (tg.halfWidthPx || 0) * 2);
        ctx.restore();
    } else {
        ctx.arc(tg.x, tg.y, tg.radiusPx, 0, Math.PI * 2);
        if (tg.shape === 'ring') {
            ctx.moveTo(tg.x + (tg.innerPx || 0), tg.y);
            ctx.arc(tg.x, tg.y, tg.innerPx || 0, 0, Math.PI * 2, true);
        }
    }
    ctx.fill();
    ctx.stroke();
};
