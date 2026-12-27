/**
 * BG3 전투 — 신력 계통 × 지면(Surface) 원소 콤보
 *
 * 14개 신력 계통이 모두 (1) 지면을 남기거나 (2) 지면 위의 대상을 때릴 때 콤보를 낸다.
 * 콤보는 피해 배율 + (선택) 기절 + 지면 변화(변환/소멸/확산)로 이뤄진다.
 * 지면은 라운드 시작 시 위에 선 유닛에게 지속 효과(피해/회복/MP/이동력)를 준다.
 */
import type { Skill } from '../types';
import type { Bg3SurfacePool, Bg3SurfaceType } from './bg3ArenaEngine';

export const BG3_SHINRYOKU_LIST = [
    '화염계', '전격계', '빙결계', '해수계', '대지계', '질풍계', '초화계',
    '광휘계', '암흑계', '태양계', '월광계', '강철계', '무기강화계', '신체강화계'
] as const;

export const BG3_SHINRYOKU_COLORS: Record<string, string> = {
    화염계: '#f97316',
    전격계: '#38bdf8',
    빙결계: '#67e8f9',
    해수계: '#0ea5e9',
    대지계: '#a16207',
    질풍계: '#2dd4bf',
    초화계: '#4ade80',
    광휘계: '#fde047',
    암흑계: '#c084fc',
    태양계: '#fb923c',
    월광계: '#a5b4fc',
    강철계: '#cbd5e1',
    무기강화계: '#f43f5e',
    신체강화계: '#f59e0b'
};

/** 스킬 이름·설명에서 계통 추론 (앞쪽이 우선: 달빛→월광, 태양→태양이 화염/광휘보다 먼저) */
const SHINRYOKU_TEXT_PATTERNS: [string, RegExp][] = [
    ['태양계', /태양|작열|일광|일륜|sun|solar/],
    ['월광계', /월광|달빛|만월|초승|월식|moon|lunar/],
    ['화염계', /화염|불꽃|불길|불덩|불새|화상|업화|피닉스|flame|fire|blaze/],
    ['전격계', /전격|번개|뇌전|낙뢰|천둥|볼트|lightning|thunder|bolt/],
    ['빙결계', /빙결|얼음|서리|눈보라|블리자드|냉기|ice|frost|blizzard/],
    ['해수계', /해수|물결|파도|해일|수류|물대포|오션|water|ocean|tide|wave/],
    ['초화계', /초화|맹독|독|베놈|덩굴|가시|꽃잎|flora|poison|venom|vine/],
    ['암흑계', /암흑|어둠|심연|그림자|저주|암연|dark|abyss|shadow|curse/],
    ['광휘계', /광휘|신성|성광|정화|섬광|빛|light|holy|radiant/],
    ['질풍계', /질풍|바람|폭풍|돌풍|회오리|선풍|wind|storm|gale|cyclone/],
    ['대지계', /대지|지진|바위|암석|모래|땅|earth|quake|stone|rock/],
    ['강철계', /강철|금속|철벽|철퇴|쇠|steel|iron|metal/]
];

const isKnownShinryoku = (t?: string | null): t is string => !!t && (BG3_SHINRYOKU_LIST as readonly string[]).includes(t);

/**
 * 공격의 신력 계통 판정
 * 1) 스킬에 지정된 계통  2) 스킬 이름·설명 추론  3) 시전자 본인 계통 (기본 공격 포함)
 */
export const resolveBg3AttackShinryoku = (unitElement: string | undefined, skill: Skill | null): string => {
    const declared = (skill as any)?.shinryokuType;
    if (isKnownShinryoku(declared)) return declared;
    if (skill) {
        const text = `${skill.name || ''} ${skill.description || ''}`.toLowerCase();
        const hit = SHINRYOKU_TEXT_PATTERNS.find(([, re]) => re.test(text));
        if (hit) return hit[0];
    }
    return isKnownShinryoku(unitElement) ? unitElement : '무속성';
};

/** 돌진·순간이동 효과 색: 연구소에서 정한 색 → 신력 계통 색 → 없으면 원래 그림 색(null) */
export const getMoveSkillColor = (skill: Skill | null | undefined, element?: string): string | null => {
    // 그라데이션은 첫 색을 쓴다
    const custom = (skill as any)?.vfxColor?.match(/#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})/)?.[0];
    return custom || BG3_SHINRYOKU_COLORS[resolveBg3AttackShinryoku(element, skill || null)] || null;
};

/** 계통 → 공격 지점에 남는 지면 (무기강화·신체강화는 지면을 남기지 않는 순수 물리 계통) */
export const SHINRYOKU_TO_SURFACE: Record<string, Bg3SurfaceType> = {
    화염계: 'fire',
    전격계: 'electrified',
    빙결계: 'ice',
    해수계: 'water',
    초화계: 'poison',
    광휘계: 'holy',
    대지계: 'mud',
    질풍계: 'wind',
    암흑계: 'dark',
    월광계: 'moon',
    태양계: 'sun',
    강철계: 'steel'
};

/** 지면 → 그 지면을 만드는 계통 (해당 계통 유닛은 자기 지면의 해로운 효과를 받지 않는다) */
const SURFACE_OWNER: Partial<Record<Bg3SurfaceType, string>> = Object.fromEntries(
    Object.entries(SHINRYOKU_TO_SURFACE).map(([k, v]) => [v, k])
);

export interface Bg3SurfaceInfo {
    label: string;
    fill: string;
    edge: string;
    textColor: string;
}

export const BG3_SURFACE_INFO: Record<Bg3SurfaceType, Bg3SurfaceInfo> = {
    fire: { label: '🔥 화염 (매턴 -6% · 해수/질풍)', fill: 'rgba(239, 68, 68, 0.38)', edge: 'rgba(251, 146, 60, 0.85)', textColor: '#fed7aa' },
    water: { label: '💧 물 (전격·빙결·대지·초화)', fill: 'rgba(14, 165, 233, 0.34)', edge: 'rgba(125, 211, 252, 0.72)', textColor: '#bae6fd' },
    ice: { label: '❄️ 빙결 (이동↓ · 파쇄·화염·태양)', fill: 'rgba(103, 232, 249, 0.36)', edge: 'rgba(207, 250, 254, 0.85)', textColor: '#cffafe' },
    poison: { label: '☠️ 독 (매턴 -4% · 화염·질풍)', fill: 'rgba(74, 222, 128, 0.34)', edge: 'rgba(134, 239, 172, 0.8)', textColor: '#bbf7d0' },
    holy: { label: '✨ 성역 (매턴 +5% · 암흑)', fill: 'rgba(253, 224, 71, 0.30)', edge: 'rgba(254, 240, 138, 0.85)', textColor: '#fef08a' },
    electrified: { label: '⚡ 감전 (매턴 -3% · 강철·무기·대지)', fill: 'rgba(56, 189, 248, 0.42)', edge: 'rgba(186, 230, 253, 0.92)', textColor: '#e0f2fe' },
    mud: { label: '🟫 진흙 (이동 절반 · 해수·초화)', fill: 'rgba(120, 83, 39, 0.42)', edge: 'rgba(180, 132, 72, 0.8)', textColor: '#fde68a' },
    wind: { label: '🌪️ 돌풍 (이동↑ · 화염·빙결·질풍·신체)', fill: 'rgba(45, 212, 191, 0.22)', edge: 'rgba(153, 246, 228, 0.75)', textColor: '#ccfbf1' },
    dark: { label: '🌑 어둠 (회피+15 · 광휘·태양·월광)', fill: 'rgba(59, 7, 100, 0.45)', edge: 'rgba(192, 132, 252, 0.7)', textColor: '#e9d5ff' },
    moon: { label: '🌙 달빛 (매턴 MP+6% · 태양·암흑·광휘)', fill: 'rgba(165, 180, 252, 0.28)', edge: 'rgba(199, 210, 254, 0.8)', textColor: '#e0e7ff' },
    sun: { label: '☀️ 작열 (매턴 -4% · 월광)', fill: 'rgba(251, 146, 60, 0.32)', edge: 'rgba(253, 224, 71, 0.85)', textColor: '#ffedd5' },
    steel: { label: '⚙️ 금속 파편 (매턴 -3% · 전격·대지·무기)', fill: 'rgba(148, 163, 184, 0.34)', edge: 'rgba(226, 232, 240, 0.8)', textColor: '#f1f5f9' }
};

/** 지면 지속 턴 (돌풍은 금방 흩어진다) */
export const getBg3SurfaceDuration = (type: Bg3SurfaceType): number => (type === 'wind' ? 2 : 3);

export interface Bg3ComboRule {
    id: string;
    name: string;
    /** 공격 계통 ('무속성'은 계통 없는 기본 공격) */
    attack: string[];
    /** 대상 발밑 지면 */
    surfaces: Bg3SurfaceType[];
    mult: number;
    stun?: boolean;
    /** 콤보 후 그 지면의 변화: 다른 지면으로 변환, null이면 소멸 */
    transformTo?: Bg3SurfaceType | null;
    /** 지면 확산 배율 (반경) */
    grow?: number;
    color: string;
}

export const BG3_ELEMENT_COMBOS: Bg3ComboRule[] = [
    // 전격
    { id: 'overcurrent', name: '⚡ 과전류 감전', attack: ['전격계'], surfaces: ['water'], mult: 1.55, stun: true, transformTo: 'electrified', color: '#38bdf8' },
    { id: 'conduct', name: '⚡ 금속 전도', attack: ['전격계'], surfaces: ['steel'], mult: 1.45, stun: true, color: '#38bdf8' },
    // 화염
    { id: 'toxic_blast', name: '🔥 독기 대폭발', attack: ['화염계'], surfaces: ['poison'], mult: 1.5, transformTo: 'fire', color: '#f97316' },
    { id: 'firestorm', name: '🌪️ 화염 폭풍', attack: ['화염계'], surfaces: ['wind'], mult: 1.45, transformTo: 'fire', grow: 1.3, color: '#f97316' },
    { id: 'steam_burst', name: '♨️ 증기 폭발', attack: ['화염계'], surfaces: ['ice'], mult: 1.3, transformTo: 'water', color: '#fdba74' },
    // 빙결
    { id: 'flash_freeze', name: '❄️ 급속 빙결', attack: ['빙결계'], surfaces: ['water'], mult: 1.35, stun: true, transformTo: 'ice', color: '#67e8f9' },
    { id: 'blizzard', name: '🌨️ 눈보라', attack: ['빙결계'], surfaces: ['wind'], mult: 1.35, transformTo: 'ice', color: '#67e8f9' },
    // 물리 파쇄 (강철·무기·신체 + 계통 없는 기본 공격)
    { id: 'shatter', name: '💎 빙결 산산조각', attack: ['강철계', '무기강화계', '신체강화계', '무속성'], surfaces: ['ice'], mult: 1.4, transformTo: null, color: '#cffafe' },
    // 해수
    { id: 'steam_vent', name: '💨 증기 분출', attack: ['해수계'], surfaces: ['fire'], mult: 1.3, transformTo: 'water', color: '#7dd3fc' },
    { id: 'mud_tide', name: '🌊 진흙 해일', attack: ['해수계'], surfaces: ['mud'], mult: 1.35, color: '#0ea5e9' },
    // 대지
    { id: 'swamp', name: '🟫 늪지화', attack: ['대지계'], surfaces: ['water'], mult: 1.3, transformTo: 'mud', color: '#ca8a04' },
    { id: 'ground_backlash', name: '⛰️ 접지 역류', attack: ['대지계'], surfaces: ['electrified'], mult: 1.35, transformTo: null, color: '#ca8a04' },
    { id: 'crust_break', name: '⛰️ 지각 파쇄', attack: ['대지계'], surfaces: ['steel'], mult: 1.4, color: '#ca8a04' },
    // 질풍
    { id: 'toxic_fog', name: '☁️ 독안개 확산', attack: ['질풍계'], surfaces: ['poison'], mult: 1.3, grow: 1.35, color: '#2dd4bf' },
    { id: 'fire_wind', name: '🌪️ 불바람', attack: ['질풍계'], surfaces: ['fire'], mult: 1.35, grow: 1.3, color: '#2dd4bf' },
    // 초화
    { id: 'vine_bind', name: '🌿 덩굴 속박', attack: ['초화계'], surfaces: ['water', 'mud'], mult: 1.3, stun: true, color: '#4ade80' },
    // 광휘
    { id: 'purify', name: '✨ 어둠 정화', attack: ['광휘계'], surfaces: ['dark'], mult: 1.5, transformTo: 'holy', color: '#fde047' },
    { id: 'moon_reflect', name: '🌟 성광 반사', attack: ['광휘계'], surfaces: ['moon'], mult: 1.3, color: '#fde047' },
    // 암흑
    { id: 'defile', name: '🌑 성역 오염', attack: ['암흑계'], surfaces: ['holy'], mult: 1.45, transformTo: 'dark', color: '#c084fc' },
    { id: 'moon_abyss', name: '🌑 월하 심연', attack: ['암흑계'], surfaces: ['moon'], mult: 1.35, color: '#c084fc' },
    // 태양
    { id: 'eclipse_sun', name: '🌞 일식', attack: ['태양계'], surfaces: ['moon'], mult: 1.6, stun: true, transformTo: null, color: '#fb923c' },
    { id: 'melt', name: '☀️ 융해', attack: ['태양계'], surfaces: ['ice'], mult: 1.35, transformTo: 'water', color: '#fb923c' },
    { id: 'scorch_dark', name: '☀️ 어둠 소각', attack: ['태양계'], surfaces: ['dark'], mult: 1.45, transformTo: 'sun', color: '#fb923c' },
    // 월광
    { id: 'eclipse_moon', name: '🌘 월식', attack: ['월광계'], surfaces: ['sun'], mult: 1.6, stun: true, transformTo: null, color: '#a5b4fc' },
    { id: 'shadow_moon', name: '🌒 그림자 월광', attack: ['월광계'], surfaces: ['dark'], mult: 1.4, color: '#a5b4fc' },
    // 강철·무기·신체
    { id: 'lightning_rod', name: '⚡ 피뢰 강철', attack: ['강철계'], surfaces: ['electrified'], mult: 1.4, color: '#cbd5e1' },
    { id: 'thunder_blade', name: '⚔️ 뇌인 (도체 칼날)', attack: ['무기강화계'], surfaces: ['electrified'], mult: 1.4, color: '#f43f5e' },
    { id: 'blade_resonance', name: '⚔️ 칼날 공명', attack: ['무기강화계'], surfaces: ['steel'], mult: 1.35, color: '#f43f5e' },
    { id: 'gale_strike', name: '💨 돌풍 가속 일격', attack: ['신체강화계', '질풍계'], surfaces: ['wind'], mult: 1.35, color: '#f59e0b' }
];

const distPx = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

/** 대상 발밑의 지면들 (가장 최근 것이 위에 깔린다) */
export const getBg3PoolsUnder = (x: number, y: number, surfaces: Bg3SurfacePool[], pad = 14): Bg3SurfacePool[] =>
    surfaces.filter(s => distPx(x, y, s.x, s.y) <= s.radius + pad).reverse();

export interface Bg3ComboHit {
    rule: Bg3ComboRule;
    pool: Bg3SurfacePool | null;
}

/**
 * 콤보 판정 — 발밑 지면(위에 깔린 것부터) 중 공격 계통과 맞는 첫 규칙.
 * 숲 엄폐(coverBonus>0) + 화염은 지면 없이도 '수풀 대화재'.
 */
export const findBg3Combo = (
    attackType: string,
    defender: { x: number; y: number },
    surfaces: Bg3SurfacePool[],
    coverBonus = 0
): Bg3ComboHit | null => {
    for (const pool of getBg3PoolsUnder(defender.x, defender.y, surfaces)) {
        const rule = BG3_ELEMENT_COMBOS.find(r => r.attack.includes(attackType) && r.surfaces.includes(pool.type));
        if (rule) return { rule, pool };
    }
    if (attackType === '화염계' && coverBonus > 0) {
        return {
            rule: { id: 'forest_fire', name: '🔥 수풀 대화재', attack: ['화염계'], surfaces: [], mult: 1.5, color: '#f97316' },
            pool: null
        };
    }
    return null;
};

export interface Bg3SurfaceOp {
    poolId: string;
    transformTo?: Bg3SurfaceType | null;
    grow?: number;
}

export const getBg3ComboSurfaceOp = (hit: Bg3ComboHit | null): Bg3SurfaceOp | null => {
    if (!hit?.pool) return null;
    if (hit.rule.transformTo === undefined && !hit.rule.grow) return null;
    return { poolId: hit.pool.id, transformTo: hit.rule.transformTo, grow: hit.rule.grow };
};

/** 콤보로 인한 지면 변화(변환·소멸·확산)를 일괄 반영. 같은 지면에 여러 번 걸려도 한 번만 적용 */
export const applyBg3SurfaceOps = (surfaces: Bg3SurfacePool[], ops: Bg3SurfaceOp[]): Bg3SurfacePool[] => {
    if (ops.length === 0) return surfaces;
    const byId = new Map<string, Bg3SurfaceOp>();
    ops.forEach(op => {
        if (!byId.has(op.poolId)) byId.set(op.poolId, op);
    });
    const next: Bg3SurfacePool[] = [];
    surfaces.forEach(s => {
        const op = byId.get(s.id);
        if (!op) {
            next.push(s);
            return;
        }
        if (op.transformTo === null) return; // 소멸
        const type = op.transformTo || s.type;
        next.push({
            ...s,
            type,
            radius: Math.min(160, s.radius * (op.grow || 1)),
            turns: op.transformTo ? Math.max(s.turns, getBg3SurfaceDuration(type)) : s.turns
        });
    });
    return next;
};

/** 어둠 지면 위의 대상은 회피가 오른다 (빛 계통 공격은 어둠을 꿰뚫는다) */
export const getBg3SurfaceEvasionBonus = (attackType: string, defender: { x: number; y: number }, surfaces: Bg3SurfacePool[]): number => {
    if (attackType === '광휘계' || attackType === '태양계' || attackType === '월광계') return 0;
    return getBg3PoolsUnder(defender.x, defender.y, surfaces, 0).some(s => s.type === 'dark') ? 15 : 0;
};

export interface Bg3SurfaceTurnEffect {
    hpDelta: number;
    mpDelta: number;
    moveMult: number;
    texts: { text: string; color: string }[];
}

/**
 * 라운드 시작 지면 지속 효과. 같은 종류는 한 번만, 자기 계통 지면의 해로운 효과는 면역.
 */
export const getBg3SurfaceTurnEffect = (
    unit: { x: number; y: number; maxHp: number; maxMp: number; element?: string },
    surfaces: Bg3SurfacePool[]
): Bg3SurfaceTurnEffect => {
    const res: Bg3SurfaceTurnEffect = { hpDelta: 0, mpDelta: 0, moveMult: 1, texts: [] };
    const types = new Set(getBg3PoolsUnder(unit.x, unit.y, surfaces, 0).map(s => s.type));
    const immune = (t: Bg3SurfaceType) => SURFACE_OWNER[t] === unit.element;
    const hurt = (t: Bg3SurfaceType, pct: number, min: number, icon: string, color: string) => {
        if (!types.has(t) || immune(t)) return;
        const d = Math.max(min, Math.round(unit.maxHp * pct));
        res.hpDelta -= d;
        res.texts.push({ text: `${icon} -${d}`, color });
    };
    hurt('fire', 0.06, 40, '🔥', '#f97316');
    hurt('poison', 0.04, 30, '☠️', '#4ade80');
    hurt('sun', 0.04, 30, '☀️', '#fb923c');
    hurt('electrified', 0.03, 20, '⚡', '#38bdf8');
    hurt('steel', 0.03, 20, '⚙️', '#cbd5e1');
    if (types.has('holy')) {
        const h = Math.max(30, Math.round(unit.maxHp * 0.05));
        res.hpDelta += h;
        res.texts.push({ text: `✨ +${h}`, color: '#fde047' });
    }
    if (types.has('moon') && unit.maxMp > 0) {
        const m = Math.max(5, Math.round(unit.maxMp * 0.06));
        res.mpDelta += m;
        res.texts.push({ text: `🌙 MP +${m}`, color: '#a5b4fc' });
    }
    if (types.has('mud') && !immune('mud')) {
        res.moveMult *= 0.5;
        res.texts.push({ text: '🟫 진흙: 이동 절반', color: '#ca8a04' });
    }
    if (types.has('ice') && !immune('ice')) {
        res.moveMult *= 0.7;
        res.texts.push({ text: '❄️ 미끄러움: 이동↓', color: '#67e8f9' });
    }
    if (types.has('wind')) {
        res.moveMult *= 1.25;
        res.texts.push({ text: '🌪️ 순풍: 이동↑', color: '#2dd4bf' });
    }
    return res;
};
