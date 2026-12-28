/**
 * 신의 사자 RPG — 발더스 게이트 3(BG3) 스타일 무격자(Gridless) 자유 이동 전술 전투 엔진
 * - 네모 타일(격자) 완전 제거: 연속 월드 좌표 (x, y) & 미터(m) 단위 자유 이동/사거리
 * - 이니셔티브: AGI + WIS 내림차순 + 연속 아군 공유 이니셔티브 그룹
 * - BG3 행동 경제: 분할 이동(m) / 🟢 주행동 / 🟠 보조행동(밀치기·도약·포션) / 🟣 리액션(기회공격·신력 패링)
 * - BG3 조준 템플릿: 단일(투사체/근접) · 원형 AoE · 60도 부채꼴 브레스
 * - BG3 유기적 원형 원소 웅덩이(Surface) & 원소 시너지 콤보
 * - 데미지 공식: CombatInterface.tsx와 100% 동일한 `calculateDamage(src/utils.ts)`
 */

import { Character, Companion, Enemy, Skill, SkillType } from '../types';
import { PRESET_ENEMIES } from '../constants';
import { calculateDamage, calculateFinalStats, getEntityAllCombatSkills } from '../utils';
import { resolveEffectiveSkillZone, resolveWeaponBasicAttackZone, getTeleportRangeByTier, getEffectiveTeleportRange, isDashMoveTier, getSummonLevelStatMultiplier } from './skillZoneService';
import { MountCombatService } from './mountCombatService';
import { getAllyMaxBreakGauge, getEnemyMaxBreakGauge } from './shinryokuBreakService';
import { CityCultureKey, resolveCityCultureKey } from './cityAssetManifest';
import {
    resolveEntityRpgSprite,
    resolveNpcRpgSprite,
    RpgSpriteGenderKey,
    RpgSpriteRegionKey,
    SpriteDirection
} from './rpgSpriteManifest';
import {
    BG3_SHINRYOKU_COLORS,
    Bg3SurfaceOp,
    SHINRYOKU_TO_SURFACE,
    findBg3Combo,
    getBg3ComboSurfaceOp,
    getBg3SurfaceDuration,
    getBg3SurfaceEvasionBonus,
    resolveBg3AttackShinryoku, getMoveSkillColor
} from './bg3ElementCombos';

export type Bg3ArenaTier = 'skirmish' | 'boss' | 'mythic_boss' | 'war';
export type Bg3ArenaTheme = 'default' | 'training_ground' | 'tournament';

export const SKIRMISH_ARENA_W = 1504;   // 47m (일반 사냥 · 던전 · 1:1 대련/승급전)
export const SKIRMISH_ARENA_H = 1056;   // 33m
/** 대회장은 관중석 그림에 맞춘 크기 */
const TOURNAMENT_ARENA = { width: 1536, height: 1056 };
export const BOSS_ARENA_W = 3520;       // 110m (일반 보스 결전)
export const BOSS_ARENA_H = 2368;       // 74m
export const ARENA_W = 5120;            // 160m (신화 보스 · 신계 보스 · 절대신 결전)
export const ARENA_H = 3520;            // 110m
export const WAR_ARENA_W = ARENA_W;     // 160m, 신화 보스와 같은 크기 (국가/신계/마계 전면전 · 성전 공방전)
export const WAR_ARENA_H = ARENA_H;     // 110m
export const PX_PER_METER = 32;         // 1m = 32px

export const getArenaDimensions = (tier: Bg3ArenaTier): { width: number; height: number } => {
    if (tier === 'skirmish') return { width: SKIRMISH_ARENA_W, height: SKIRMISH_ARENA_H };
    if (tier === 'boss') return { width: BOSS_ARENA_W, height: BOSS_ARENA_H };
    if (tier === 'war') return { width: WAR_ARENA_W, height: WAR_ARENA_H };
    return { width: ARENA_W, height: ARENA_H }; // mythic_boss
};

/**
 * 양 진영이 서는 자리. 보스 전장은 넓어도 첫 교전까지 오래 걷지 않게 안쪽으로 당겨 세우고,
 * 뒤와 옆을 피하고 돌아 들어갈 공간으로 남긴다
 */
const spawnFrame = (arenaW: number, arenaH: number, isWar: boolean): { pad: number; at: (fx: number) => number } => {
    const [pad, spread] = isWar ? [0, arenaW] : arenaH >= ARENA_H ? [320, 4160] : arenaH >= BOSS_ARENA_H ? [224, 2880] : [0, arenaW];
    return { pad, at: fx => arenaW * 0.5 + (fx - 0.5) * spread };
};

/** 동료가 서는 자리 (1~6번째) */
const allySpawns = (arenaW: number, arenaH: number, isWar: boolean): Array<[number, number]> => {
    const { pad, at } = spawnFrame(arenaW, arenaH, isWar);
    const baseY = arenaH - pad;
    return [
        [at(0.38), baseY - 200],
        [at(0.62), baseY - 200],
        [at(0.28), baseY - 270],
        [at(0.72), baseY - 270],
        [at(0.44), baseY - 310],
        [at(0.56), baseY - 310],
    ];
};

/** 적이 서는 자리 (1~8번째) */
const enemySpawns = (arenaW: number, arenaH: number, isWar: boolean): Array<[number, number]> => {
    const { pad, at } = spawnFrame(arenaW, arenaH, isWar);
    return [
        [at(0.50), pad + 230],
        [at(0.35), pad + 340],
        [at(0.65), pad + 340],
        [at(0.24), pad + 270],
        [at(0.76), pad + 270],
        [at(0.42), pad + Math.min(480, arenaH * 0.24)],
        [at(0.58), pad + Math.min(480, arenaH * 0.24)],
        [at(0.50), pad + Math.min(560, arenaH * 0.28)],
    ];
};

/** 같은 씨앗이면 같은 배치가 나온다 (전투 도중 다시 계산돼도 자리가 바뀌지 않는다) */
const seededRandom = (seed: number) => {
    let s = seed >>> 0;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let r = Math.imul(s ^ (s >>> 15), 1 | s);
        r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
        return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
};

/**
 * 장애물과 웅덩이를 전투마다 새 자리에 놓는다. 옥좌·천막은 진영 표시라 그대로 둔다.
 * 시작 자리를 비우고, 서로 겹치지 않으며, 막는 장애물 사이로 언제나 지나갈 수 있게 띄운다
 */
const scatterArena = (obstacles: Bg3Obstacle[], surfaces: Bg3SurfacePool[], W: number, H: number, isWar: boolean, seed: number) => {
    const rnd = seededRandom(seed);
    const { pad, at } = spawnFrame(W, H, isWar);
    const starts: Array<[number, number]> = [
        [W * 0.5, H - pad - 220], ...allySpawns(W, H, isWar), ...enemySpawns(W, H, isWar),
        ...(isWar ? [
            ...Array.from({ length: 6 }, (_, k): [number, number] => [at(0.3 + k * 0.08), H - 390]),
            ...Array.from({ length: 10 }, (_, k): [number, number] => [at(0.3 + (k % 5) * 0.1), 440 + Math.floor(k / 5) * 120])
        ] : [])
    ];
    const fixed = obstacles.filter(o => o.kind === 'enemy_throne' || o.kind === 'ally_camp');
    // 천막은 시작 자리 뒤쪽에 그려지므로 그 자리도 비운다
    const placed: Array<{ x: number; y: number; radius: number }> = [...fixed, { x: W * 0.5, y: H - pad - 295, radius: 60 }];
    const top = 150 + pad * 0.4, bottom = H - 170 - pad * 0.4;
    /** [위쪽 한계, 아래쪽 한계]. 요새와 폭발물은 두 진영 사이, 숲은 위아래로 고르게 */
    const bandOf = (o: Bg3Obstacle, idx: number): [number, number] => {
        if (o.kind === 'fort' || o.kind === 'altar') return [0.34, 0.68];
        if (o.destructible) return [0.3, 0.66];
        if (o.kind === 'forest') return idx % 2 ? [0, 0.5] : [0.5, 1];
        return [0.08, 0.92];
    };
    const count: Record<string, number> = {};
    // 큰 것부터 놓아야 빈자리를 찾기 쉽다
    const moved = obstacles.filter(o => !fixed.includes(o)).sort((a, b) => b.radius - a.radius).flatMap(o => {
        const idx = count[o.kind] = (count[o.kind] || 0) + 1;
        const [lo, hi] = bandOf(o, idx);
        const flip = idx % 2 ? 0 : 0.5; // 같은 종류는 왼쪽·오른쪽 번갈아
        for (let tries = 0; tries < 240; tries++) {
            const wide = tries > 120; // 자리가 안 나면 구역 제한을 푼다
            const fx = wide ? rnd() : flip + rnd() * 0.5;
            const x = o.radius + 60 + fx * (W - (o.radius + 60) * 2);
            const y = top + (wide ? rnd() : lo + rnd() * (hi - lo)) * (bottom - top);
            const room = tries > 180 ? 40 : 66;
            if (starts.some(([sx, sy]) => distPx(x, y, sx, sy) < o.radius + 60)) continue;
            if (placed.some(p => distPx(x, y, p.x, p.y) < o.radius + p.radius + room)) continue;
            const next = { ...o, x: Math.round(x), y: Math.round(y) };
            placed.push(next);
            return [next];
        }
        return []; // 끝내 자리가 없으면 이번 전투에서는 뺀다
    });
    const pools: Bg3SurfacePool[] = [];
    surfaces.forEach(s => {
        for (let tries = 0; tries < 160; tries++) {
            const x = s.radius + 40 + rnd() * (W - (s.radius + 40) * 2);
            const y = top + (0.15 + rnd() * 0.7) * (bottom - top);
            if (starts.some(([sx, sy]) => distPx(x, y, sx, sy) < s.radius + 40)) continue;
            if (pools.some(p => distPx(x, y, p.x, p.y) < s.radius + p.radius + 80)) continue;
            pools.push({ ...s, x: Math.round(x), y: Math.round(y) });
            return;
        }
    });
    return { obstacles: [...fixed, ...moved], surfaces: pools };
};

export const isMythicBossEntity = (enemy?: Enemy | null): boolean => {
    if (!enemy) return false;
    const id = String(enemy.id || '').toLowerCase();
    const name = String(enemy.name || '');
    // 'boss_'는 일반 도시 보스 접두사라 신화 판정에 쓰지 않는다
    if (id.startsWith('mythicboss_') || id.startsWith('season_boss_') || id.includes('mythic') || id.includes('ella')) return true;
    if ((enemy as any).isMythicBoss || (enemy as any).isSeasonalBoss) return true;
    // '태양의 사자 엘클의 분신' 같은 분신은 이름에 사자·마신이 들어 있어도 신화 보스가 아니다
    if (name.includes('분신')) return false;
    if (/절대신|태양의 사자|월광의 사자|마신|\[신화\]|\[성전 사자\]/.test(name)) return true;
    if (Boolean((enemy as any).isBoss) && (((enemy as any).critResist || 0) >= 15 || (enemy.level || 0) >= 3000)) return true;
    return false;
};

/** 전쟁 전투의 출격 인원: 동료(플레이어 제외)와 적 부대의 상한 */
export const WAR_MAX_COMPANIONS = 12;
export const WAR_MAX_ENEMIES = 18;

/**
 * 전쟁에서는 적이 모자라면 증원 병력을 채운다. 기본 10부대이고, 동료를 4명보다 많이 데려가면 그만큼 더 온다.
 * 증원은 보스가 아닌 적을 본뜬 약한 병사(체력·능력치 70%)이고, 지도자만 있는 결전에서는 더 약한 호위병이 된다.
 */
export const reinforceWarEnemies = (enemies: Enemy[], companionCount: number): Enemy[] => {
    const list = [...(enemies || [])];
    if (list.length === 0) return list;
    const target = Math.min(WAR_MAX_ENEMIES, 10 + Math.max(0, companionCount - 4));
    const isLeader = (e: Enemy) => Boolean((e as any).isBoss) || isMythicBossEntity(e) || /\[(보스|BOSS|성전 사자|반역|국가 지도자|마신)\]/.test(e.name || '');
    const soldiers = list.filter(e => !isLeader(e));
    const scale = soldiers.length > 0 ? 0.7 : 0.25;
    const pool = soldiers.length > 0 ? soldiers : list;
    for (let i = 0; list.length < target; i++) {
        const src = pool[i % pool.length];
        const cut = (v: number | undefined, k = scale) => Math.max(1, Math.floor((v || 0) * k));
        const maxHp = cut(src.stats?.maxHp || src.maxHp || src.hp);
        const stats: any = src.stats ? { ...src.stats, hp: maxHp, maxHp } : undefined;
        if (stats) (['str', 'int', 'agi', 'wis', 'def', 'ctrl'] as const).forEach(k => { stats[k] = cut(stats[k], 0.7); });
        const baseName = soldiers.length > 0 ? String(src.name || '').replace(/\[.*?\]/g, '').trim() : '';
        list.push({
            ...src,
            id: `war_reinf_${i}`,
            name: `${baseName || '호위병'} (증원)`,
            level: soldiers.length > 0 ? src.level : Math.min(2999, src.level || 1),
            hp: maxHp,
            maxHp,
            stats,
            isBoss: false,
            isMythicBoss: false,
            isSeasonalBoss: false
        } as Enemy);
    }
    return list;
};

export type Bg3SurfaceType =
    | 'water'
    | 'fire'
    | 'ice'
    | 'poison'
    | 'holy'
    | 'electrified'
    | 'mud'
    | 'wind'
    | 'dark'
    | 'moon'
    | 'sun'
    | 'steel';

export interface Bg3SurfacePool {
    id: string;
    x: number;
    y: number;
    radius: number; // px
    type: Bg3SurfaceType;
    turns: number;
}

export interface Bg3Obstacle {
    id: string;
    x: number;
    y: number;
    radius: number; // px
    kind: 'forest' | 'fort' | 'altar' | 'barricade' | 'pillar' | 'lava' | 'water' | 'ally_camp' | 'enemy_throne' | 'chest' | 'fire_barrel' | 'ice_crystal' | 'mana_obelisk';
    part: string;   // props/srpg/<part>.png
    blocksMovement: boolean;
    label: string;
    defBonus?: number;
    evaBonus?: number;
    healPct?: number;
    destructible?: boolean;
    explosionRadiusMeters?: number;
    explosionEffect?: 'fire' | 'ice' | 'mana';
}

export interface Bg3ActiveBuff {
    name: string;
    atkMult?: number;
    defMult?: number;
    turns: number;
    color: string;
    icon?: string;
    imageUrl?: string;
    effectSummary?: string;
    statBonuses?: Record<string, number>;
}

export interface Bg3StatusEffect {
    name: string;
    kind: 'dot' | 'cc' | 'debuff';
    turns: number;
    dotRatio?: number;
    atkDebuffMult?: number;
    defDebuffMult?: number;
    color: string;
}

export interface Bg3Unit {
    id: string;
    name: string;
    team: 'ally' | 'enemy';
    isPlayer: boolean;
    isBoss: boolean;
    isMythicBoss?: boolean;
    isSummon?: boolean;
    summonTurnsLeft?: number;
    isDefending?: boolean;
    level: number;
    hp: number;
    maxHp: number;
    mp: number;
    maxMp: number;
    shieldHp: number;
    /** 방어 태세·보스 해방으로 얻은 보호막 (상태 효과에 없는 몫, shieldHp에 포함) */
    bonusShieldHp?: number;
    maxShieldHp: number;
    breakGauge?: number;
    maxBreakGauge?: number;
    manaShieldRatio: number; // 0~0.6 (마나 쉴드: 피해의 일정 비율을 MP로 흡수)
    passiveDmgRedPct: number;
    passiveLifestealPct: number;
    passiveReflectPct: number;
    atk: number;
    def: number;
    str: number;
    int: number;
    agi: number;
    wis: number;
    ctrl: number;
    initiative: number; // AGI + WIS
    x: number;
    y: number;
    radius: number;     // 충돌 반경 (px)
    moveMeters: number;
    remainingMeters: number;
    attackRangeMeters: number;
    meleeThreatMeters: number;
    weaponLabel: string;
    dir: SpriteDirection;
    hasAction: boolean;
    hasBonusAction: boolean;
    hasReaction: boolean;
    stunnedTurns: number;
    /** 보스 단계(1부터)와 다음 단계 전환 예약 (bg3BossPhase) */
    bossPhase?: number;
    phasePending?: boolean;
    jobLabel: string;
    element: string;
    skills: Skill[];
    activeBuffs: Bg3ActiveBuff[];
    activeStatuses: Bg3StatusEffect[];
    buffAtkMult: number;
    spriteUrl: string;
    /** 적이 NPC라 spriteUrl의 인물 그림으로 그린다 (몬스터 그림 대신) */
    npcSprite?: boolean;
    regionKey: RpgSpriteRegionKey;
    genderKey: RpgSpriteGenderKey;
    visualUrl?: string;
    enemyTokenPart?: string;
    mountName?: string;
    mountVisualUrl?: string;
    mountEntity?: Companion;
    sourceEntity: Character | Companion | Enemy;
    sourceCompanionId?: string;
}

export interface Bg3ArenaData {
    width: number;
    height: number;
    arenaTier: Bg3ArenaTier;
    arenaTheme: Bg3ArenaTheme;
    cultureKey: CityCultureKey;
    obstacles: Bg3Obstacle[];
    initialSurfaces: Bg3SurfacePool[];
    title: string;
    subtitle: string;
}

export interface Bg3SkillTargeting {
    shape: 'single' | 'circle' | 'cone' | 'square';
    rangeMeters: number;
    aoeRadiusMeters: number;
    coneAngleDeg: number;
    squareWidthMeters: number;
    squareLengthMeters: number;
    isSupport: boolean;
    isSummon: boolean;
    isDebuff: boolean;
    isTeleport?: boolean;
    /** 순간이동이 아니라 달려서 옮기는 이동 스킬 */
    isDashMove?: boolean;
    isRanged: boolean;
    shinryokuType: string;
    vfxColor: string;
}

export interface Bg3BossTelegraph {
    bossId: string;
    bossName: string;
    skillName: string;
    x: number;
    y: number;
    radiusPx: number;
    damageMultiplier: number;
    /** 없으면 원. ring은 innerPx 안쪽이 안전, beam은 angle 방향으로 양쪽 radiusPx 길이의 띠, cone은 angle 쪽 부채꼴 */
    shape?: 'ring' | 'beam' | 'cone';
    /** 부채꼴이 한쪽으로 벌어진 각도(라디안) */
    spread?: number;
    /** 피하는 요령 한마디. 한 번에 예고한 것 중 첫 구역에만 적는다 */
    hint?: string;
    innerPx?: number;
    angle?: number;
    halfWidthPx?: number;
}

export const distPx = (ax: number, ay: number, bx: number, by: number): number => Math.hypot(bx - ax, by - ay);
export const pxToMeters = (px: number): number => px / PX_PER_METER;
export const metersToPx = (m: number): number => m * PX_PER_METER;

/**
 * AGI 능력치 기반 1턴 이동 거리(m) 산출 (최대 20.0m, AGI 1억 도달 시 최대치!)
 * - AGI 10: ~6.9m | AGI 100: ~8.8m | AGI 1,000: ~10.6m
 * - AGI 10만: ~14.4m | AGI 100만: ~16.3m | AGI 1,000만: ~18.1m | AGI 1억: 20.0m (MAX)
 */
export const computeAgiMoveMeters = (agi: number, jobBonus = 0): number => {
    const safeAgi = Math.max(1, agi || 1);
    const agiRatio = Math.min(1, Math.log10(safeAgi) / 8); // log10(100,000,000) === 8
    const rawMeters = 5.0 + agiRatio * 15.0 + jobBonus * 0.25;
    return Math.round(Math.max(5.0, Math.min(20.0, rawMeters)) * 10) / 10;
};

const inferBg3Mobility = (jobStr: string, isBoss: boolean, agi: number): { moveMeters: number; attackRangeMeters: number } => {
    const j = (jobStr || '').toLowerCase();
    if (isBoss) return { moveMeters: computeAgiMoveMeters(agi, 1.0), attackRangeMeters: 5.8 };
    if (/궁수|사수|아처|레인저|저격|거너|헌터|만티코어|하피/.test(j)) return { moveMeters: computeAgiMoveMeters(agi, 0.5), attackRangeMeters: 12.0 };
    if (/마법|메이지|술사|도사|사제|성녀|신관|현자|비전|네크로|리치|정령|엘리멘탈|드래곤|와이번|피닉스|천사|세라핌|마왕/.test(j)) return { moveMeters: computeAgiMoveMeters(agi, 0), attackRangeMeters: 10.0 };
    if (/암살|닌자|기마|기수|척후|질풍/.test(j)) return { moveMeters: computeAgiMoveMeters(agi, 2.5), attackRangeMeters: 4.5 };
    if (/창|랜서|기사|장군|제너럴|거인|타이탄|골렘|베히모스/.test(j)) return { moveMeters: computeAgiMoveMeters(agi, 1.0), attackRangeMeters: 5.5 };
    if (/방패|중장|강철|수호/.test(j)) return { moveMeters: computeAgiMoveMeters(agi, -0.8), attackRangeMeters: 4.5 };
    return { moveMeters: computeAgiMoveMeters(agi, 0), attackRangeMeters: 4.5 };
};

const inferEnemyTokenPart = (enemyName: string, isBoss: boolean, region?: string, idx: number = 0): string => {
    if (isBoss) return 'enemy_boss';
    const n = (enemyName || '').toLowerCase();
    if (region === '신계' || /천사|성전|수호|빛|세라핌/.test(n)) return 'enemy_angel';
    if (region === '마계' || region === '아비살론' || /마계|악마|마인|심연|지옥|블러드/.test(n)) return 'enemy_demon';
    if (/궁수|사수|아처|저격|레인저/.test(n)) return 'enemy_archer';
    if (/마법|메이지|술사|사제|네크로|흑마/.test(n)) return 'enemy_mage';
    if (/기사|병사|수비|장군|전사/.test(n)) return 'enemy_knight';
    const pool = ['enemy_knight', 'enemy_archer', 'enemy_mage'];
    return pool[idx % pool.length];
};

/**
 * 무격자 자유 아레나 생성 (유기적 원형 장애물·요새·숲·제단·용암/물 웅덩이)
 */
export const generateBg3Arena = (params: {
    region?: string;
    nation?: string;
    city?: string;
    title: string;
    subtitle: string;
    isLargeWar?: boolean;
    arenaTier?: Bg3ArenaTier;
    arenaTheme?: Bg3ArenaTheme;
    /** 장애물 배치 씨앗. 전투마다 다르게 준다 */
    seed?: number;
}): Bg3ArenaData => {
    const tier: Bg3ArenaTier = params.arenaTier || (params.isLargeWar ? 'war' : 'boss');
    const arenaTheme: Bg3ArenaTheme = params.arenaTheme || 'default';
    const { width: W, height: H } = arenaTheme === 'tournament' && tier === 'skirmish' ? TOURNAMENT_ARENA : getArenaDimensions(tier);
    const isWar = tier === 'war';
    const cultureKey = resolveCityCultureKey(params.region, params.nation, params.city);
    const isMagye = cultureKey.startsWith('magye') || cultureKey === 'abyssalon';
    const isShingye = cultureKey.startsWith('shingye');
    const pillarPart = isShingye ? 'holy_pillar' : cultureKey === 'shingye_ice' || cultureKey === 'northern_europe' ? 'ice_pillar' : isMagye ? 'magma_vent' : 'turret';

    if (arenaTheme === 'training_ground') {
        const obstacles: Bg3Obstacle[] = [
            { id: 'obs_tg_camp_s', x: W * 0.5, y: H - 105, radius: 46, kind: 'ally_camp', part: 'ally_camp', blocksMovement: false, label: '수련자 진영' },
            { id: 'obs_tg_dummy_1', x: W * 0.22, y: H * 0.38, radius: 28, kind: 'barricade', part: 'barricade', blocksMovement: true, label: '훈련용 목인' },
            { id: 'obs_tg_dummy_2', x: W * 0.78, y: H * 0.38, radius: 28, kind: 'barricade', part: 'barricade', blocksMovement: true, label: '훈련용 목인' },
            { id: 'obs_tg_rack_1', x: W * 0.14, y: H * 0.62, radius: 30, kind: 'barricade', part: 'chest', blocksMovement: true, label: '무기 거치대' },
            { id: 'obs_tg_rack_2', x: W * 0.86, y: H * 0.62, radius: 30, kind: 'barricade', part: 'chest', blocksMovement: true, label: '무기 거치대' },
            { id: 'obs_tg_pil_1', x: W * 0.16, y: H * 0.22, radius: 32, kind: 'pillar', part: 'turret', blocksMovement: true, label: '연무장 원목 기둥' },
            { id: 'obs_tg_pil_2', x: W * 0.84, y: H * 0.22, radius: 32, kind: 'pillar', part: 'turret', blocksMovement: true, label: '연무장 원목 기둥' }
        ];
        return { width: W, height: H, arenaTier: tier, arenaTheme, cultureKey, obstacles, initialSurfaces: [], title: params.title, subtitle: params.subtitle };
    }

    if (arenaTheme === 'tournament') {
        const obstacles: Bg3Obstacle[] = [
            { id: 'obs_tour_pil_1', x: W * 0.22, y: H * 0.26, radius: 34, kind: 'pillar', part: pillarPart, blocksMovement: true, label: '투기장 석주' },
            { id: 'obs_tour_pil_2', x: W * 0.78, y: H * 0.26, radius: 34, kind: 'pillar', part: pillarPart, blocksMovement: true, label: '투기장 석주' },
            { id: 'obs_tour_pil_3', x: W * 0.22, y: H * 0.74, radius: 34, kind: 'pillar', part: pillarPart, blocksMovement: true, label: '투기장 석주' },
            { id: 'obs_tour_pil_4', x: W * 0.78, y: H * 0.74, radius: 34, kind: 'pillar', part: pillarPart, blocksMovement: true, label: '투기장 석주' }
        ];
        return { width: W, height: H, arenaTier: tier, arenaTheme, cultureKey, obstacles, initialSurfaces: [], title: params.title, subtitle: params.subtitle };
    }

    const { pad } = spawnFrame(W, H, isWar);
    const obstacles: Bg3Obstacle[] = [
        // 상단 적 본진 옥좌 & 하단 아군 지휘 천막
        { id: 'obs_throne', x: W * 0.5, y: 120 + pad, radius: 60, kind: 'enemy_throne', part: 'enemy_throne', blocksMovement: false, label: '적 사령부 옥좌' },
        { id: 'obs_camp', x: W * 0.5, y: H - 110 - pad, radius: 56, kind: 'ally_camp', part: 'ally_camp', blocksMovement: false, label: '아군 지휘 천막 (회복)', healPct: 10 },

        // 좌우 + 중앙 전략 요새 / 신성 제단 (근처에서 방어·회복 오라!)
        { id: 'obs_fort_l', x: W * 0.24, y: H * 0.48, radius: 56, kind: isShingye ? 'altar' : 'fort', part: isShingye ? 'altar' : 'fort', blocksMovement: false, label: isShingye ? '신성 제단 (스킬↑)' : '전술 요새 (방어+20%)', defBonus: 20, healPct: 10 },
        { id: 'obs_fort_r', x: W * 0.76, y: H * 0.48, radius: 56, kind: isShingye ? 'altar' : 'fort', part: isShingye ? 'altar' : 'fort', blocksMovement: false, label: isShingye ? '신성 제단 (스킬↑)' : '전술 요새 (방어+20%)', defBonus: 20, healPct: 10 },
        { id: 'obs_fort_c', x: W * 0.50, y: H * 0.50, radius: 54, kind: isShingye ? 'altar' : 'fort', part: isShingye ? 'altar' : 'fort', blocksMovement: false, label: isShingye ? '중앙 신성 성소' : '중앙 요충지 요새', defBonus: 20, healPct: 10 },

        // 광활한 전장 엄폐 숲 군락 (통과 가능, 내부에서 회피 +20%)
        { id: 'obs_forest_1', x: W * 0.14, y: H * 0.28, radius: 58, kind: 'forest', part: 'forest', blocksMovement: false, label: '숲 엄폐 (회피+20%)', evaBonus: 20 },
        { id: 'obs_forest_2', x: W * 0.86, y: H * 0.28, radius: 58, kind: 'forest', part: 'forest', blocksMovement: false, label: '숲 엄폐 (회피+20%)', evaBonus: 20 },
        { id: 'obs_forest_3', x: W * 0.34, y: H * 0.68, radius: 54, kind: 'forest', part: 'forest', blocksMovement: false, label: '숲 엄폐 (회피+20%)', evaBonus: 20 },
        { id: 'obs_forest_4', x: W * 0.66, y: H * 0.68, radius: 54, kind: 'forest', part: 'forest', blocksMovement: false, label: '숲 엄폐 (회피+20%)', evaBonus: 20 },
        { id: 'obs_forest_5', x: W * 0.15, y: H * 0.72, radius: 52, kind: 'forest', part: 'forest', blocksMovement: false, label: '숲 엄폐 (회피+20%)', evaBonus: 20 },
        { id: 'obs_forest_6', x: W * 0.85, y: H * 0.72, radius: 52, kind: 'forest', part: 'forest', blocksMovement: false, label: '숲 엄폐 (회피+20%)', evaBonus: 20 },

        // 물리 충돌 장애물 (밀치기 벽 충돌 추가 피해 유발!)
        { id: 'obs_bar_1', x: W * 0.38, y: H * 0.36, radius: 40, kind: 'barricade', part: 'barricade', blocksMovement: true, label: '전술 바리케이드' },
        { id: 'obs_bar_2', x: W * 0.62, y: H * 0.36, radius: 40, kind: 'barricade', part: 'barricade', blocksMovement: true, label: '전술 바리케이드' },
        { id: 'obs_pil_1', x: W * 0.12, y: H * 0.50, radius: 36, kind: 'pillar', part: pillarPart, blocksMovement: true, label: '전장 기믹 기둥' },
        { id: 'obs_pil_2', x: W * 0.88, y: H * 0.50, radius: 36, kind: 'pillar', part: pillarPart, blocksMovement: true, label: '전장 기믹 기둥' },
        { id: 'obs_pil_3', x: W * 0.35, y: H * 0.22, radius: 34, kind: 'pillar', part: pillarPart, blocksMovement: true, label: '전장 기믹 기둥' },
        { id: 'obs_pil_4', x: W * 0.65, y: H * 0.22, radius: 34, kind: 'pillar', part: pillarPart, blocksMovement: true, label: '전장 기믹 기둥' },
        { id: 'obs_chest', x: W * 0.92, y: H * 0.44, radius: 30, kind: 'chest', part: 'chest', blocksMovement: false, label: '전리품 상자' },
        // [NEW] 파괴 가능 전술 오브젝트 (공격 또는 범위 스킬 피격 시 즉시 폭발/전장 효과!)
        { id: 'obs_fire_barrel_1', x: W * 0.30, y: H * 0.40, radius: 26, kind: 'fire_barrel', part: 'barricade', blocksMovement: false, label: '폭발 화염통', destructible: true, explosionRadiusMeters: 4.5, explosionEffect: 'fire' },
        { id: 'obs_ice_crystal_1', x: W * 0.70, y: H * 0.40, radius: 26, kind: 'ice_crystal', part: 'ice_pillar', blocksMovement: false, label: '빙결 수정', destructible: true, explosionRadiusMeters: 4.5, explosionEffect: 'ice' },
        { id: 'obs_mana_obelisk_1', x: W * 0.50, y: H * 0.34, radius: 26, kind: 'mana_obelisk', part: 'holy_pillar', blocksMovement: false, label: '마력 오벨리스크', destructible: true, explosionRadiusMeters: 5.0, explosionEffect: 'mana' },
    ];

    if (tier === 'boss' || tier === 'mythic_boss') {
        // 넓어진 바깥쪽이 비지 않게 엄폐물을 더 둔다
        const cover = (id: string, fx: number, fy: number) => obstacles.push({ id: `obs_wide_forest_${id}`, x: W * fx, y: H * fy, radius: 56, kind: 'forest', part: 'forest', blocksMovement: false, label: '숲 엄폐 (회피+20%)', evaBonus: 20 });
        const pillar = (id: string, fx: number, fy: number) => obstacles.push({ id: `obs_wide_pil_${id}`, x: W * fx, y: H * fy, radius: 36, kind: 'pillar', part: pillarPart, blocksMovement: true, label: '전장 기믹 기둥' });
        cover('1', 0.07, 0.4);
        cover('2', 0.93, 0.4);
        cover('3', 0.24, 0.86);
        cover('4', 0.76, 0.86);
        pillar('1', 0.42, 0.6);
        pillar('2', 0.58, 0.6);
        if (tier === 'mythic_boss') {
            pillar('3', 0.25, 0.33);
            pillar('4', 0.75, 0.33);
            pillar('5', 0.07, 0.6);
            pillar('6', 0.93, 0.6);
        }
    }

    if (isWar) {
        // 대규모 전쟁 전용 추가 전선 거점 (상·하부 요새 & 추가 바리케이드 & 숲)
        obstacles.push(
            { id: 'obs_war_fort_n1', x: W * 0.33, y: H * 0.30, radius: 56, kind: isShingye ? 'altar' : 'fort', part: isShingye ? 'altar' : 'fort', blocksMovement: false, label: '북부 전초 요새 (방어+20%)', defBonus: 20, healPct: 10 },
            { id: 'obs_war_fort_n2', x: W * 0.67, y: H * 0.30, radius: 56, kind: isShingye ? 'altar' : 'fort', part: isShingye ? 'altar' : 'fort', blocksMovement: false, label: '북부 전초 요새 (방어+20%)', defBonus: 20, healPct: 10 },
            { id: 'obs_war_fort_s1', x: W * 0.33, y: H * 0.72, radius: 54, kind: isShingye ? 'altar' : 'fort', part: isShingye ? 'altar' : 'fort', blocksMovement: false, label: '남부 방어 거점 (방어+20%)', defBonus: 20, healPct: 10 },
            { id: 'obs_war_fort_s2', x: W * 0.67, y: H * 0.72, radius: 54, kind: isShingye ? 'altar' : 'fort', part: isShingye ? 'altar' : 'fort', blocksMovement: false, label: '남부 방어 거점 (방어+20%)', defBonus: 20, healPct: 10 },
            { id: 'obs_war_bar_1', x: W * 0.25, y: H * 0.58, radius: 40, kind: 'barricade', part: 'barricade', blocksMovement: true, label: '전선 방벽' },
            { id: 'obs_war_bar_2', x: W * 0.75, y: H * 0.58, radius: 40, kind: 'barricade', part: 'barricade', blocksMovement: true, label: '전선 방벽' },
            { id: 'obs_war_bar_3', x: W * 0.50, y: H * 0.64, radius: 40, kind: 'barricade', part: 'barricade', blocksMovement: true, label: '중앙 방벽' },
            { id: 'obs_war_forest_1', x: W * 0.50, y: H * 0.36, radius: 58, kind: 'forest', part: 'forest', blocksMovement: false, label: '전장 중앙 숲 (회피+20%)', evaBonus: 20 },
            { id: 'obs_war_forest_2', x: W * 0.22, y: H * 0.82, radius: 54, kind: 'forest', part: 'forest', blocksMovement: false, label: '남서 매복 숲 (회피+20%)', evaBonus: 20 },
            { id: 'obs_war_forest_3', x: W * 0.78, y: H * 0.82, radius: 54, kind: 'forest', part: 'forest', blocksMovement: false, label: '남동 매복 숲 (회피+20%)', evaBonus: 20 }
        );
    }

    const initialSurfaces: Bg3SurfacePool[] = [
        { id: 'surf_init_1', x: W * 0.22, y: H * 0.62, radius: 96, type: isMagye ? 'fire' : 'water', turns: 99 },
        { id: 'surf_init_2', x: W * 0.78, y: H * 0.62, radius: 96, type: isMagye ? 'fire' : 'water', turns: 99 },
        { id: 'surf_init_3', x: W * 0.50, y: H * 0.32, radius: 88, type: isShingye ? 'holy' : isMagye ? 'fire' : 'water', turns: 99 },
        ...(isWar
            ? [
                  { id: 'surf_war_1', x: W * 0.36, y: H * 0.48, radius: 92, type: (isMagye ? 'fire' : 'water') as Bg3SurfaceType, turns: 99 },
                  { id: 'surf_war_2', x: W * 0.64, y: H * 0.48, radius: 92, type: (isShingye ? 'holy' : 'water') as Bg3SurfaceType, turns: 99 }
              ]
            : [])
    ];

    // 작은 전장은 겹쳐 보이지 않게 가장자리 숲과 기둥을 덜어 낸다
    const placed = tier === 'skirmish' ? obstacles.filter(o => !/^obs_(forest_[56]|pil_[34])$/.test(o.id)) : obstacles;
    const spot = scatterArena(placed, initialSurfaces, W, H, isWar, params.seed ?? Math.floor(Math.random() * 1e9));

    return { width: W, height: H, arenaTier: tier, arenaTheme, cultureKey, obstacles: spot.obstacles, initialSurfaces: spot.surfaces, title: params.title, subtitle: params.subtitle };
};

/**
 * 패시브 스킬 및 기존 statusEffects에서 전투 보정치(피해감소 · 흡혈 · 반사 · 실제 MP 비례 마나쉴드량) 정확 추출
 */
const extractPassiveCombatBonuses = (skills: Skill[], maxHp: number, maxMp: number, existingStatuses?: any[]) => {
    let dmgRedPct = 0;
    let lifestealPct = 0;
    let reflectPct = 0;
    let manaShieldRatio = 0;
    let initialShieldHp = 0;

    // 1. 기존 statusEffects에 이미 부여된 마나 쉴드 / 보호막 수치(val) 계승
    if (Array.isArray(existingStatuses)) {
        for (const st of existingStatuses) {
            if (!st) continue;
            const n = String(st.name || '');
            if (/마나\s*쉴드|보호막|쉴드|shield|barrier/i.test(n) && (st.val || 0) > 0) {
                initialShieldHp += Math.floor(st.val);
            }
        }
    }

    // 2. 패시브 스킬에서 실제 CombatUtils 공식(maxMp * ratio%)으로 마나 쉴드량 계산
    for (const sk of skills || []) {
        if (!sk) continue;
        const txt = `${sk.name || ''} ${sk.description || ''} ${sk.effectFormula || ''}`;
        const lower = txt.toLowerCase();
        const msMatch = txt.match(/MANA_SHIELD\]\s*(\d+(?:\.\d+)?)%(?:\s*\(\+(\d+(?:\.\d+)?)%\s*per\s*Lv\))?/i);
        if (msMatch) {
            const base = parseFloat(msMatch[1] || '30');
            const scale = parseFloat(msMatch[2] || '5');
            const ratio = base + scale * (sk.level || 1);
            initialShieldHp += Math.floor(maxMp * (ratio / 100));
            manaShieldRatio = Math.max(manaShieldRatio, 0.35);
        } else if (/마나\s*쉴드|마력\s*방벽|마나\s*장막|mana\s*shield/.test(lower) && sk.type === SkillType.PASSIVE) {
            initialShieldHp += Math.floor(maxMp * (0.35 + (sk.level || 1) * 0.05));
            manaShieldRatio = Math.max(manaShieldRatio, 0.35);
        } else if (/보호막|방어막|실드|결계/.test(lower) && sk.type === SkillType.PASSIVE) {
            initialShieldHp += Math.round(maxHp * 0.18);
        }

        if (sk.type === SkillType.PASSIVE && Array.isArray(sk.passiveEffects)) {
            for (const pe of sk.passiveEffects) {
                const t = String(pe.target || '').toLowerCase();
                const val = Number(pe.value || 0);
                if (t.includes('피해 감소') || t.includes('받는 피해')) dmgRedPct += val;
                if (t.includes('흡혈') || t.includes('생명력 흡수')) lifestealPct += val;
                if (t.includes('반사')) reflectPct += val;
                if (t.includes('마나 쉴드') || t.includes('마나쉴드')) initialShieldHp += Math.floor((maxMp * val) / 100);
                else if (t.includes('보호막')) initialShieldHp += Math.round((maxHp * val) / 100);
            }
        }
    }

    return {
        passiveDmgRedPct: Math.min(60, dmgRedPct),
        passiveLifestealPct: Math.min(40, lifestealPct),
        passiveReflectPct: Math.min(35, reflectPct),
        manaShieldRatio,
        initialShieldHp
    };
};

export const buildBg3AllyUnits = (
    player: Character,
    selectedCompanions: Companion[],
    region?: string,
    nation?: string,
    arenaW = ARENA_W,
    arenaH = ARENA_H,
    challengerCompanionId?: string,
    isWar = false
): Bg3Unit[] => {
    const { pad, at } = spawnFrame(arenaW, arenaH, isWar);
    const baseY = arenaH - pad;
    const makeUnit = (entity: Character | Companion, isPlayer: boolean, x: number, y: number): Bg3Unit => {
        const calc = calculateFinalStats(entity as any);
        const finalStats = calc?.finalStats || entity.stats || ({} as any);
        const maxHp = Math.max(1, Math.floor(finalStats.maxHp || entity.stats?.maxHp || 1));
        const hp = Math.max(1, Math.min(maxHp, Math.floor(entity.stats?.hp || maxHp)));
        const maxMp = Math.max(0, Math.floor(finalStats.maxMp || entity.stats?.maxMp || 0));
        const mp = Math.max(0, Math.min(maxMp, Math.floor(entity.stats?.mp || maxMp)));
        const atk = Math.max(20, Math.floor(Math.max(finalStats.str || 0, finalStats.int || 0) * 1.4 + (entity.level || 1) * 4));
        const def = Math.max(10, Math.floor((finalStats.def || 10) * 0.9 + (entity.level || 1) * 1.5));
        const str = Math.max(10, Math.floor(finalStats.str || 20));
        const intStat = Math.max(10, Math.floor(finalStats.int || 20));
        const agi = Math.max(10, Math.floor(finalStats.agi || 20));
        const wis = Math.max(10, Math.floor(finalStats.wis || 20));
        const ctrl = Math.max(10, Math.floor(finalStats.ctrl || 20));
        const jobLabel = String(entity.job || '모험가');
        const mob = inferBg3Mobility(jobLabel, false, agi);
        const weaponZone = resolveWeaponBasicAttackZone(entity, { isEnemy: false });
        const sprite = resolveEntityRpgSprite(entity, region, nation);
        const allSkills = getEntityAllCombatSkills(entity as any).filter(Boolean);
        const passiveBonuses = extractPassiveCombatBonuses(allSkills, maxHp, maxMp, (entity as any).statusEffects);
        const skills = allSkills.filter(s => s.type !== SkillType.PASSIVE);
        const activeMount = MountCombatService.getActiveMount(entity as any, player);
        const validMount = activeMount && ((activeMount.stats?.hp ?? 1) > 0 && !activeMount.isDead) ? activeMount : undefined;
        const resolveMountVisual = (m?: Companion): string | undefined => {
            if (!m) return undefined;
            const direct = (m as any).monsterData?.visualUrl || m.visualUrl || (m as any).imageUrl || (m as any).appearance;
            if (typeof direct === 'string' && /^(https?:|data:|blob:|\/|\.\/|assets\/)/i.test(direct.trim())) {
                return direct.trim();
            }
            const cleanName = (m.name || '').replace(/\(.*?\)|\[.*?\]/g, '').trim();
            const preset = PRESET_ENEMIES.find(p => p.name && (p.name === cleanName || cleanName.includes(p.name) || p.name.includes(cleanName)));
            return preset?.visualUrl;
        };
        const resolvedMountVisual = resolveMountVisual(validMount);
        const maxBrk = getAllyMaxBreakGauge(player, entity as any);

        return {
            id: isPlayer ? 'bg3_player' : `bg3_comp_${entity.id}`,
            name: entity.name,
            team: 'ally',
            isPlayer,
            isBoss: false,
            level: entity.level || 1,
            hp,
            maxHp,
            mp,
            maxMp,
            shieldHp: passiveBonuses.initialShieldHp,
            maxShieldHp: Math.max(passiveBonuses.initialShieldHp, Math.round(maxHp * 0.35)),
            breakGauge: maxBrk,
            maxBreakGauge: maxBrk,
            manaShieldRatio: passiveBonuses.manaShieldRatio,
            passiveDmgRedPct: passiveBonuses.passiveDmgRedPct,
            passiveLifestealPct: passiveBonuses.passiveLifestealPct,
            passiveReflectPct: passiveBonuses.passiveReflectPct,
            atk,
            def,
            str,
            int: intStat,
            agi,
            wis,
            ctrl,
            initiative: agi + wis,
            x,
            y,
            radius: 20,
            moveMeters: mob.moveMeters,
            remainingMeters: mob.moveMeters,
            attackRangeMeters: weaponZone.rangeMeters,
            meleeThreatMeters: weaponZone.isRanged ? 2.0 : Math.max(2.4, Math.min(3.8, weaponZone.rangeMeters)),
            weaponLabel: weaponZone.weaponLabel,
            dir: 'up',
            hasAction: true,
            hasBonusAction: true,
            hasReaction: true,
            stunnedTurns: 0,
            jobLabel,
            element: String((entity as any).shinryokuType || '무속성'),
            skills,
            activeBuffs: [],
            activeStatuses: [],
            buffAtkMult: 1,
            mountName: validMount?.name,
            mountVisualUrl: resolvedMountVisual,
            mountEntity: validMount,
            spriteUrl: sprite.url,
            regionKey: sprite.regionKey,
            genderKey: sprite.genderKey,
            visualUrl: entity.visualUrl,
            sourceEntity: entity,
            sourceCompanionId: isPlayer ? undefined : entity.id
        };
    };

    if (challengerCompanionId) {
        const challenger = (player.companions || []).find(c => c.id === challengerCompanionId) || selectedCompanions.find(c => c.id === challengerCompanionId);
        if (challenger) {
            return [makeUnit(challenger, false, arenaW * 0.5, baseY - 220)];
        }
    }

    const result: Bg3Unit[] = [makeUnit(player, true, arenaW * 0.5, baseY - 220)];
    const positions = allySpawns(arenaW, arenaH, isWar);
    selectedCompanions.slice(0, isWar ? WAR_MAX_COMPANIONS : 6).forEach((c, idx) => {
        // 7번째부터는 뒷줄에 나란히 선다
        const [px, py] = positions[idx] || [at(0.3 + (idx - 6) * 0.08), baseY - 390];
        result.push(makeUnit(c, false, px, py));
    });
    return result;
};

export const buildBg3EnemyUnits = (
    enemies: Enemy[],
    region?: string,
    nation?: string,
    arenaW = ARENA_W,
    arenaH = ARENA_H,
    isWar = false
): Bg3Unit[] => {
    const { pad, at } = spawnFrame(arenaW, arenaH, isWar);
    const bossIdx = (enemies || []).findIndex(
        e => Boolean((e as any).isBoss) || Boolean(e.name && /\[보스\]|\[성전 사자\]|\[반역\]|\[국가 지도자\]|\[마신\]/.test(e.name))
    );
    const ordered = [...(enemies || [])];
    if (bossIdx > 0) {
        const [b] = ordered.splice(bossIdx, 1);
        ordered.unshift(b);
    }

    const positions = enemySpawns(arenaW, arenaH, isWar);

    return ordered.slice(0, isWar ? WAR_MAX_ENEMIES : 8).map((enemy, idx) => {
        const isMythic = isMythicBossEntity(enemy);
        const isNamedBoss = Boolean((enemy as any).isBoss) || Boolean(enemy.name && /\[보스\]|\[BOSS\]|\[성전 사자\]|\[반역\]|\[국가 지도자\]|\[마신\]/.test(enemy.name));
        const isBoss = isMythic || isNamedBoss;
        // 9번째부터는 앞 열 뒤에 두 줄로 선다
        const extra = idx - positions.length;
        const [x, y] = positions[idx] || [at(0.3 + (extra % 5) * 0.1), pad + 440 + Math.floor(extra / 5) * 120];
        let calcFinal: any = null;
        try {
            calcFinal = calculateFinalStats(enemy as any)?.finalStats || null;
        } catch {
            calcFinal = null;
        }
        const rawAtk = (enemy as any).attack ?? enemy.stats?.str ?? enemy.stats?.int ?? 40;
        const rawDef = (enemy as any).defense ?? enemy.stats?.def ?? 15;
        const maxHp = Math.max(
            (enemy.level || 1) < 20 ? 15 : 80,
            Math.floor(calcFinal?.maxHp || 0),
            Math.floor(enemy.maxHp || 0),
            Math.floor(enemy.stats?.maxHp || 0),
            Math.floor(enemy.hp || 500)
        );
        const maxMp = Math.max(
            100,
            Math.floor(calcFinal?.maxMp || 0),
            Math.floor((enemy as any).maxMp || 0),
            Math.floor(enemy.stats?.maxMp || 0),
            1000
        );
        // 전투 등장 시 몬스터는 항상 최대 HP/MP(100%)로 완충 + 원래 stats.maxHp 보존(이중 배율 방지)
        const hp = maxHp;
        const mp = maxMp;
        const syncedEnemy: Enemy = {
            ...enemy,
            hp: maxHp,
            maxHp,
            stats: enemy.stats
                ? { ...enemy.stats, hp: maxHp, mp: maxMp }
                : {
                      hp: maxHp,
                      maxHp,
                      mp: maxMp,
                      maxMp,
                      str: Math.max(10, Math.floor(calcFinal?.str || rawAtk)),
                      int: Math.max(10, Math.floor(calcFinal?.int || rawAtk)),
                      agi: Math.max(10, Math.floor(calcFinal?.agi || (enemy as any).agi || (enemy.level || 1) * 1.1 + 15)),
                      wis: Math.max(10, Math.floor(calcFinal?.wis || (enemy as any).wis || (enemy.level || 1) * 1.0 + 14)),
                      def: Math.max(8, Math.floor(calcFinal?.def || rawDef)),
                      ctrl: Math.max(10, Math.floor(calcFinal?.ctrl || (enemy.level || 1) * 1.0 + 10))
                  }
        };
        const str = Math.max(10, Math.floor(calcFinal?.str || enemy.stats?.str || rawAtk));
        const intStat = Math.max(10, Math.floor(calcFinal?.int || enemy.stats?.int || rawAtk));
        const agi = Math.max(10, Math.floor(calcFinal?.agi || enemy.stats?.agi || (enemy as any).agi || (enemy.level || 1) * 1.1 + 15));
        const wis = Math.max(10, Math.floor(calcFinal?.wis || enemy.stats?.wis || (enemy as any).wis || (enemy.level || 1) * 1.0 + 14));
        const def = Math.max(8, Math.floor(calcFinal?.def || enemy.stats?.def || rawDef));
        const ctrl = Math.max(10, Math.floor(calcFinal?.ctrl || enemy.stats?.ctrl || (enemy.level || 1) * 1.0 + 10));
        const atk = Math.max(20, Math.floor(Math.max(str, intStat) * 1.4 + (enemy.level || 1) * 4));
        const mob = inferBg3Mobility(enemy.name || '', isBoss, agi);
        const weaponZone = resolveWeaponBasicAttackZone(syncedEnemy, { isEnemy: true });
        const passiveBonuses = extractPassiveCombatBonuses(enemy.skills || [], maxHp, maxMp, (enemy as any).statusEffects);
        // 대련·결투 상대 NPC는 마을에서 보던 외형 그대로
        const npcLook = (enemy as any).npcLook;
        // 그림 주소가 없는 사람 모습 적(경비대장·자객·반란군 등)은 이름에서 역할을 읽어 기존 NPC 스프라이트를 쓴다
        const humanRole = npcLook || enemy.visualUrl ? undefined : humanEnemyRoleOf(enemy.name || '');
        const enemyGender = (enemy as any).gender || (idx % 2 === 0 ? 'male' : 'female');
        const sprite = humanRole
            ? resolveNpcRpgSprite({ id: enemy.id || `enemy_${idx}`, name: enemy.name, gender: enemyGender, role: humanRole }, region, nation)
            : resolveEntityRpgSprite(
                npcLook || { id: enemy.id || `enemy_${idx}`, name: enemy.name, gender: idx % 2 === 0 ? 'male' : 'female', visualUrl: enemy.visualUrl },
                region,
                nation
            );

        const maxBrk = getEnemyMaxBreakGauge(enemy);
        return {
            id: `bg3_enemy_${enemy.id || idx}`,
            name: enemy.name || `적군 ${idx + 1}`,
            team: 'enemy',
            isPlayer: false,
            isBoss,
            isMythicBoss: isMythic,
            level: enemy.level || 1,
            hp,
            maxHp,
            mp,
            maxMp,
            shieldHp: passiveBonuses.initialShieldHp,
            maxShieldHp: Math.max(passiveBonuses.initialShieldHp, Math.round(maxHp * 0.25)),
            breakGauge: maxBrk,
            maxBreakGauge: maxBrk,
            manaShieldRatio: passiveBonuses.manaShieldRatio,
            passiveDmgRedPct: passiveBonuses.passiveDmgRedPct,
            passiveLifestealPct: passiveBonuses.passiveLifestealPct,
            passiveReflectPct: passiveBonuses.passiveReflectPct,
            atk,
            def,
            str,
            int: intStat,
            agi,
            wis,
            ctrl,
            initiative: agi + wis,
            x,
            y,
            radius: isBoss ? 26 : 20,
            moveMeters: mob.moveMeters,
            remainingMeters: mob.moveMeters,
            attackRangeMeters: Math.max(mob.attackRangeMeters, weaponZone.rangeMeters),
            meleeThreatMeters: isBoss ? 3.2 : 2.3,
            weaponLabel: weaponZone.weaponLabel,
            dir: 'down',
            hasAction: true,
            hasBonusAction: true,
            hasReaction: true,
            stunnedTurns: 0,
            jobLabel: isBoss ? '보스 / 총사령관' : '적 정예병',
            element: String((enemy as any).element || (enemy as any).shinryokuType || '무속성'),
            skills: (enemy.skills || []).filter(s => s.type !== SkillType.PASSIVE).slice(0, 6),
            activeBuffs: [],
            activeStatuses: [],
            buffAtkMult: 1,
            spriteUrl: sprite.url,
            npcSprite: Boolean(npcLook),
            regionKey: sprite.regionKey,
            genderKey: sprite.genderKey,
            visualUrl: enemy.visualUrl,
            enemyTokenPart: inferEnemyTokenPart(enemy.name || '', isBoss, region, idx),
            sourceEntity: syncedEnemy
        };
    });
};

/** 그림 없는 사람 모습 적의 이름에서 NPC 스프라이트 역할을 읽는다 (해당 없으면 undefined) */
const humanEnemyRoleOf = (name: string): string | undefined => {
    if (/경비|수비|위병|병사|정예병|친위|호위|순찰|근위/.test(name)) return '경비병';
    if (/자객|암살|검사|무사|낭인|도적|산적|용병|기습대|침입|사냥꾼|결투 상대|투사/.test(name)) return '용병';
    if (/귀족|왕족|황제|총사령|사령관/.test(name)) return '귀족';
    if (/학자|마법사|사제|연금|술사/.test(name)) return '학자';
    if (/상인|행상|장인|대장장이/.test(name)) return '상인';
    if (/반란|주민|농민|방문객|반역자|폭도/.test(name)) return '주민';
    return undefined;
};

/**
 * BG3 이니셔티브 순서 (AGI + WIS 내림차순)
 */
export const buildBg3Initiative = (units: Bg3Unit[]): string[] => {
    return [...units]
        .filter(u => u.hp > 0)
        .sort((a, b) => {
            if (b.initiative !== a.initiative) return b.initiative - a.initiative;
            if (a.team !== b.team) return a.team === 'ally' ? -1 : 1;
            return b.level - a.level;
        })
        .map(u => u.id);
};

export const getBg3SharedAllyGroup = (order: string[], curIdx: number, units: Bg3Unit[]): string[] => {
    const map = new Map(units.map(u => [u.id, u]));
    const cur = map.get(order[curIdx]);
    if (!cur || cur.team !== 'ally' || cur.hp <= 0) return [];
    const group = [cur.id];
    for (let i = curIdx + 1; i < order.length; i++) {
        const u = map.get(order[i]);
        if (!u || u.hp <= 0) continue;
        if (u.team === 'ally') group.push(u.id);
        else break;
    }
    return group;
};

/**
 * BG3 스킬 조준 형태 (단일 TargetRadius / 광역 Cone · Square · Target) & 무기별 일반공격 범위 판별
 */
export const getBg3SkillTargeting = (unit: Bg3Unit, skill: Skill | null): Bg3SkillTargeting => {
    const text = `${skill?.name || ''} ${skill?.description || ''} ${unit.element || ''}`.toLowerCase();
    // 신력 계통: 스킬 지정 → 스킬 이름·설명 추론 → 시전자 계통 (14계통 전부)
    const shinryokuType = resolveBg3AttackShinryoku(unit.element, skill);
    const vfxColor = skill?.vfxColor || BG3_SHINRYOKU_COLORS[shinryokuType] || '#f59e0b';

    // 일반공격: 장착 무기별 고유 사거리 및 유닛 기본 사거리 중 높은 값 적용, 타겟팅은 항상 단일(single)
    if (!skill) {
        const wep = resolveWeaponBasicAttackZone(unit.sourceEntity, { isEnemy: unit.team === 'enemy' });
        const effectiveRange = Math.max(wep.rangeMeters, unit.attackRangeMeters || 0);
        return {
            shape: 'single',
            rangeMeters: effectiveRange,
            aoeRadiusMeters: 0,
            coneAngleDeg: 60,
            squareWidthMeters: 0,
            squareLengthMeters: 0,
            isSupport: false,
            isSummon: false,
            isDebuff: false,
            isRanged: wep.isRanged || effectiveRange >= 8.0,
            shinryokuType,
            vfxColor
        };
    }

    // 순수 이동(텔레포트) 스킬 -> 장애물·기회공격 무시하고 지정 위치로 즉시 순간이동
    if (skill.type === SkillType.TELEPORT) {
        const maxRange = getEffectiveTeleportRange(skill);
        return {
            shape: 'circle',
            rangeMeters: maxRange,
            aoeRadiusMeters: 0.9,
            coneAngleDeg: 60,
            squareWidthMeters: 0,
            squareLengthMeters: 0,
            isSupport: false,
            isSummon: false,
            isDebuff: false,
            isTeleport: true,
            isDashMove: isDashMoveTier(skill.tier),
            isRanged: true,
            shinryokuType,
            vfxColor: getMoveSkillColor(skill, unit.element) || '#c084fc'
        };
    }

    // [FIX] 물리/마법/버프/디버프/회복 스킬 설명에 '소환' 단어가 들어있어도 소환 스킬로 오인하지 않도록 명시적 타입/플래그만 판정!
    const isExplicitNonSummon =
        skill.type === SkillType.PHYSICAL ||
        skill.type === SkillType.MAGIC ||
        skill.type === SkillType.BUFF ||
        skill.type === SkillType.DEBUFF ||
        skill.type === SkillType.HEAL;
    const isSummon = Boolean(
        skill.type === SkillType.SUMMON ||
            skill.type === SkillType.CLONE ||
            skill.isSummonSkill ||
            (!isExplicitNonSummon && /분신술|소환수|정령\s*소환|사역마\s*소환/.test(text))
    );
    const isSupport = skill.type === SkillType.HEAL || skill.type === SkillType.BUFF;
    const isDebuff = skill.type === SkillType.DEBUFF;

    if (isSummon) {
        return {
            shape: 'circle',
            rangeMeters: 9.0,
            aoeRadiusMeters: 2.2,
            coneAngleDeg: 60,
            squareWidthMeters: 0,
            squareLengthMeters: 0,
            isSupport: false,
            isSummon: true,
            isDebuff: false,
            isRanged: true,
            shinryokuType,
            vfxColor: '#38bdf8'
        };
    }

    const eff = resolveEffectiveSkillZone(skill);
    // 장착 무기 사거리는 스킬 사거리에 더하지 않는다 (예전엔 합산돼 총잡이 스킬이 39m까지 늘어났음).
    // 단일·원형 스킬만 "스킬 사거리와 무기 사거리 중 긴 쪽"을 써서 원거리 무기 유저의 장점을 남긴다.
    const weaponRangeMeters = resolveWeaponBasicAttackZone(unit.sourceEntity, { isEnemy: unit.team === 'enemy' }).rangeMeters;

    // 보스 / 신화 보스 몬스터 전용 대형 광역 스킬 범위 자동 승격 & 확장!
    if (unit.isBoss && !skill.zoneConfig && !isSupport) {
        const isMyth = Boolean(unit.isMythicBoss);
        if (/브레스|포효|참격|베기|선풍|파도|날개|폭풍/.test(text)) {
            return {
                shape: 'cone',
                rangeMeters: isMyth ? 24 : 16,
                aoeRadiusMeters: 0,
                coneAngleDeg: isMyth ? 135 : 100,
                squareWidthMeters: 0,
                squareLengthMeters: 0,
                isSupport: false,
                isSummon: false,
                isDebuff,
                isRanged: true,
                shinryokuType,
                vfxColor
            };
        }
        if (/진격|돌진|창|일섬|관통|광선|레이저|빔|낙뢰|연격/.test(text)) {
            return {
                shape: 'square',
                rangeMeters: isMyth ? 26 : 18,
                aoeRadiusMeters: 0,
                coneAngleDeg: 60,
                squareWidthMeters: isMyth ? 11 : 7,
                squareLengthMeters: isMyth ? 26 : 18,
                isSupport: false,
                isSummon: false,
                isDebuff,
                isRanged: true,
                shinryokuType,
                vfxColor
            };
        }
        if (/영역|소멸|정화|소용돌이|붕괴|지진|폭발|버스트|메테오|군림|심판|파멸|대지/.test(text) || eff.isAoe) {
            return {
                shape: 'circle',
                rangeMeters: isMyth ? 28 : 20,
                aoeRadiusMeters: isMyth ? 11.5 : 7.5,
                coneAngleDeg: 60,
                squareWidthMeters: 0,
                squareLengthMeters: 0,
                isSupport: false,
                isSummon: false,
                isDebuff,
                isRanged: true,
                shinryokuType,
                vfxColor
            };
        }
    }

    const shape: Bg3SkillTargeting['shape'] =
        eff.zoneType === 'cone'
            ? 'cone'
            : eff.zoneType === 'square'
            ? 'square'
            : eff.zoneType === 'target'
            ? 'circle'
            : 'single';

    const rangeMeters =
        shape === 'cone'
            ? +eff.coneLength.toFixed(1)
            : shape === 'square'
            ? +eff.squareLength.toFixed(1)
            : +Math.max(eff.targetRadius, weaponRangeMeters).toFixed(1);

    return {
        shape,
        rangeMeters,
        aoeRadiusMeters: shape === 'circle' ? eff.areaRadius : 0,
        coneAngleDeg: eff.coneAngle,
        squareWidthMeters: eff.squareWidth,
        squareLengthMeters: +eff.squareLength.toFixed(1),
        isSupport,
        isSummon: false,
        isDebuff,
        isRanged: isSupport || isDebuff || skill.type === SkillType.MAGIC || shape === 'circle' || rangeMeters >= 5.5,
        shinryokuType,
        vfxColor
    };
};

/**
 * Square(회전 직사각형 OBB) 내부 피격 판정
 */
export const isPointInSquareZone = (
    casterX: number,
    casterY: number,
    aimX: number,
    aimY: number,
    widthPx: number,
    lengthPx: number,
    px: number,
    py: number,
    padPx = 14
): boolean => {
    const ang = Math.atan2(aimY - casterY, aimX - casterX);
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const dx = px - casterX;
    const dy = py - casterY;
    const forward = dx * cos + dy * sin;
    const lateral = Math.abs(-dx * sin + dy * cos);
    return forward >= -padPx && forward <= lengthPx + padPx && lateral <= widthPx * 0.5 + padPx;
};

/**
 * Cone(가변 길이 · 가변 각도) 내부 피격 판정
 */
export const isPointInConeZone = (
    casterX: number,
    casterY: number,
    aimX: number,
    aimY: number,
    lengthPx: number,
    angleDeg: number,
    px: number,
    py: number,
    padPx = 14
): boolean => {
    const d = distPx(casterX, casterY, px, py);
    if (d > lengthPx + padPx) return false;
    const aimAng = Math.atan2(aimY - casterY, aimX - casterX);
    let diff = Math.atan2(py - casterY, px - casterX) - aimAng;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const halfRad = ((angleDeg * Math.PI) / 180) * 0.5;
    return Math.abs(diff) <= halfRad + 0.12;
};

/**
 * 보호막(Shield) 및 마나 쉴드(MP 흡수) + 패시브 피해 감소 통합 계산
 */
export const absorbBg3ShieldAndMana = (
    unit: Bg3Unit,
    rawDamage: number
): { hpDamage: number; shieldAbsorbed: number; mpAbsorbed: number; nextShieldHp: number; nextMp: number } => {
    let rem = Math.max(1, Math.round(rawDamage * (1 - (unit.passiveDmgRedPct || 0) / 100)));
    let shieldAbsorbed = 0;
    let mpAbsorbed = 0;
    let nextShieldHp = unit.shieldHp || 0;
    let nextMp = unit.mp || 0;

    // 1. 일반 보호막 우선 흡수
    if (nextShieldHp > 0 && rem > 0) {
        shieldAbsorbed = Math.min(nextShieldHp, rem);
        nextShieldHp -= shieldAbsorbed;
        rem -= shieldAbsorbed;
    }

    // 2. 마나 쉴드(MP로 잔여 피해 일부 흡수)
    if ((unit.manaShieldRatio || 0) > 0 && nextMp > 0 && rem > 0) {
        const wantAbsorb = Math.round(rem * unit.manaShieldRatio);
        const mpNeeded = Math.max(1, Math.round(wantAbsorb * 0.25));
        const actualMp = Math.min(nextMp, mpNeeded);
        mpAbsorbed = Math.min(rem, Math.round(actualMp * 4));
        nextMp -= actualMp;
        rem = Math.max(0, rem - mpAbsorbed);
    }

    return { hpDamage: rem, shieldAbsorbed, mpAbsorbed, nextShieldHp, nextMp };
};

/**
 * 소환 스킬 / 닌자 분신 스킬 시전 시 전장에 독립 아군 Bg3Unit 실체화
 */
export const createBg3SummonUnits = (
    caster: Bg3Unit,
    skill: Skill,
    spawnX: number,
    spawnY: number,
    arenaW: number,
    arenaH: number
): Bg3Unit[] => {
    const sData = skill.summonData;
    const isNinjaClone = skill.type === SkillType.CLONE || /분신/.test(skill.name || '');
    const tierStr = String(skill.tier || '').toUpperCase();
    const maxClones = isNinjaClone ? (tierStr.includes('FINAL') ? 5 : tierStr.includes('LAST') ? 3 : 2) : 3;
    const count = Math.max(1, Math.min(maxClones, sData?.summonCount || (isNinjaClone ? 2 : 1)));
    const baseStatMult = isNinjaClone
        ? (tierStr.includes('FINAL') ? 0.65 : tierStr.includes('LAST') ? 0.5 : 0.35)
        : (sData?.powerLevel === 'high' ? 0.75 : sData?.powerLevel === 'medium' ? 0.55 : 0.4);
    const statMult = baseStatMult * getSummonLevelStatMultiplier(skill);
    const duration = Math.max(2, Math.min(6, sData?.durationTurns || 3));
    const baseName = sData?.summonName || (isNinjaClone ? `${caster.name}의 분신` : `${caster.name}의 소환수`);

    const spawned: Bg3Unit[] = [];
    for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count;
        const sx = Math.max(54, Math.min(arenaW - 54, spawnX + Math.cos(angle) * (count > 1 ? 48 : 0)));
        const sy = Math.max(54, Math.min(arenaH - 54, spawnY + Math.sin(angle) * (count > 1 ? 48 : 0)));
        const maxHp = Math.max(200, Math.round(caster.maxHp * statMult));
        spawned.push({
            ...caster,
            id: `bg3_summon_${Date.now()}_${i}_${Math.floor(Math.random() * 999)}`,
            name: count > 1 ? `${baseName} #${i + 1}` : baseName,
            isPlayer: false,
            isBoss: false,
            isSummon: true,
            summonTurnsLeft: duration,
            hp: maxHp,
            maxHp,
            mp: Math.round(caster.maxMp * 0.5),
            maxMp: Math.round(caster.maxMp * 0.5),
            shieldHp: 0,
            maxShieldHp: Math.round(maxHp * 0.2),
            atk: Math.max(30, Math.round(caster.atk * statMult)),
            def: Math.max(15, Math.round(caster.def * statMult)),
            x: sx,
            y: sy,
            hasAction: true,
            hasBonusAction: true,
            hasReaction: true,
            remainingMeters: caster.moveMeters,
            jobLabel: isNinjaClone ? '닌자 분신' : '소환수',
            visualUrl: sData?.summonImageUrl || caster.visualUrl,
            mountName: undefined,
            mountVisualUrl: undefined,
            mountEntity: undefined,
            activeBuffs: [],
            activeStatuses: [],
            // 닌자 분신은 정규 ninjaCloneService 규칙에 따라 일반 공격 전용!
            skills: isNinjaClone ? [] : caster.skills.filter(s => s.type !== SkillType.SUMMON && s.type !== SkillType.CLONE).slice(0, 3)
        });
    }
    return spawned;
};

/**
 * 스킬에서 상태이상(화상/중독/출혈/빙결/기절/속박/디버프) 자동 추출
 */
export const extractStatusEffectsFromSkill = (skill: Skill | null): Bg3StatusEffect[] => {
    if (!skill) return [];
    const txt = `${skill.name || ''} ${skill.description || ''} ${skill.effectFormula || ''}`;
    const list: Bg3StatusEffect[] = [];
    if (/화상/.test(txt)) list.push({ name: '화상', kind: 'dot', turns: 2, dotRatio: 0.06, color: '#f97316' });
    if (/중독|맹독/.test(txt)) list.push({ name: '중독', kind: 'dot', turns: 3, dotRatio: 0.05, color: '#4ade80' });
    if (/출혈/.test(txt)) list.push({ name: '출혈', kind: 'dot', turns: 2, dotRatio: 0.06, color: '#f43f5e' });
    if (/기절|스턴/.test(txt)) list.push({ name: '기절', kind: 'cc', turns: 1, color: '#fbbf24' });
    if (/빙결|동결/.test(txt)) list.push({ name: '빙결', kind: 'cc', turns: 1, color: '#67e8f9' });
    if (/속박/.test(txt)) list.push({ name: '속박', kind: 'cc', turns: 1, color: '#a78bfa' });
    if (skill.type === SkillType.DEBUFF || (skill.debuffEffects && skill.debuffEffects.length > 0)) {
        list.push({ name: '약화', kind: 'debuff', turns: 3, atkDebuffMult: 0.82, defDebuffMult: 0.82, color: '#c084fc' });
    }
    return list;
};

/**
 * 이동 목적지 충돌 검사 (물리 장애물 & 다른 유닛)
 */
export const isPointWalkable = (
    x: number,
    y: number,
    moverId: string,
    obstacles: Bg3Obstacle[],
    units: Bg3Unit[],
    arenaW = ARENA_W,
    arenaH = ARENA_H
): boolean => {
    if (x < 36 || x > arenaW - 36 || y < 36 || y > arenaH - 36) return false;
    for (const obs of obstacles) {
        if (obs.blocksMovement && distPx(x, y, obs.x, obs.y) < obs.radius + 16) return false;
    }
    for (const u of units) {
        if (u.hp > 0 && u.id !== moverId && distPx(x, y, u.x, u.y) < u.radius + 18) return false;
    }
    return true;
};

// ─────────────────────────────────────────────────────────────
// 벽 통과 방지: 직선 충돌 · 시야 · 장애물을 돌아가는 경로 찾기
// (막는 장애물은 blocksMovement=true인 원형 장애물 — 바리케이드·기둥 등)
// ─────────────────────────────────────────────────────────────

/** 이동 시 몸통 여유 (isPointWalkable의 +16과 같은 기준) */
const BODY_CLEARANCE_PX = 16;

/** 선분 AB와 점 C 사이 최단 거리 */
const distPointToSegment = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number => {
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    if (len2 < 1e-6) return Math.hypot(cx - ax, cy - ay);
    const t = Math.max(0, Math.min(1, ((cx - ax) * dx + (cy - ay) * dy) / len2));
    return Math.hypot(cx - (ax + dx * t), cy - (ay + dy * t));
};

/** 직선으로 걸어가는 길이 막는 장애물에 부딪히지 않는지 */
export const isBg3SegmentWalkable = (ax: number, ay: number, bx: number, by: number, obstacles: Bg3Obstacle[]): boolean =>
    !obstacles.some(o => o.blocksMovement && distPointToSegment(ax, ay, bx, by, o.x, o.y) < o.radius + BODY_CLEARANCE_PX - 1);

/**
 * 시야(사선) 판정 — 막는 장애물이 선을 가리면 원거리 공격·범위 스킬 중심을 지정할 수 없다.
 * 장애물 가장자리를 스치는 정도는 허용해 너무 빡빡하지 않게 한다.
 */
export const hasBg3LineOfSight = (ax: number, ay: number, bx: number, by: number, obstacles: Bg3Obstacle[]): boolean =>
    !obstacles.some(o => {
        if (!o.blocksMovement) return false;
        // 시작·끝점이 장애물 바로 옆이면 그 장애물은 가리지 않는 것으로 본다 (엄폐 뒤에서 쏘기 허용)
        if (distPx(ax, ay, o.x, o.y) < o.radius + 22 || distPx(bx, by, o.x, o.y) < o.radius + 22) return false;
        return distPointToSegment(ax, ay, bx, by, o.x, o.y) < o.radius * 0.8;
    });

export interface Bg3Path {
    /** 시작점 다음부터 도착점까지의 꺾이는 지점들 */
    points: Array<{ x: number; y: number }>;
    lengthPx: number;
}

const pathLength = (sx: number, sy: number, pts: Array<{ x: number; y: number }>) => {
    let len = 0;
    let px = sx;
    let py = sy;
    for (const p of pts) {
        len += Math.hypot(p.x - px, p.y - py);
        px = p.x;
        py = p.y;
    }
    return len;
};

/** 최근 경로 캐시 (매 프레임 조준 미리보기·유닛 우회 재탐색이 같은 계산을 반복하지 않도록) */
const PATH_CACHE_SIZE = 12;
const pathCache = new Map<string, Bg3Path | null>();

/**
 * 장애물을 돌아가는 최단 경로 (원형 장애물 둘레의 꼭짓점을 잇는 가시성 그래프 + 다익스트라).
 * 직선이 비어 있으면 바로 직선을 돌려준다. 길이 없으면 null.
 */
export const findBg3Path = (
    sx: number,
    sy: number,
    gx: number,
    gy: number,
    obstacles: Bg3Obstacle[],
    arenaW: number,
    arenaH: number
): Bg3Path | null => {
    if (isBg3SegmentWalkable(sx, sy, gx, gy, obstacles)) {
        return { points: [{ x: gx, y: gy }], lengthPx: Math.hypot(gx - sx, gy - sy) };
    }
    const blockers = obstacles.filter(o => o.blocksMovement);
    const key = `${Math.round(sx)},${Math.round(sy)}>${Math.round(gx / 6)},${Math.round(gy / 6)}|${blockers.map(o => `${o.id}:${Math.round(o.x)},${Math.round(o.y)}`).join(';')}`;
    if (pathCache.has(key)) {
        const hit = pathCache.get(key) as Bg3Path | null;
        pathCache.delete(key);
        pathCache.set(key, hit);
        return hit;
    }

    // 노드: 0=시작, 1=도착, 이후 각 장애물 둘레 10개 꼭짓점
    const nodes: Array<{ x: number; y: number }> = [{ x: sx, y: sy }, { x: gx, y: gy }];
    const SIDES = 10;
    blockers.forEach(o => {
        // 정다각형이 원을 감싸도록 꼭짓점 반경을 넉넉히
        const r = (o.radius + BODY_CLEARANCE_PX + 4) / Math.cos(Math.PI / SIDES);
        for (let i = 0; i < SIDES; i++) {
            const a = (i / SIDES) * Math.PI * 2;
            const x = o.x + Math.cos(a) * r;
            const y = o.y + Math.sin(a) * r;
            if (x < 40 || x > arenaW - 40 || y < 40 || y > arenaH - 40) continue;
            if (blockers.some(b => b !== o && distPx(x, y, b.x, b.y) < b.radius + BODY_CLEARANCE_PX)) continue;
            nodes.push({ x, y });
        }
    });

    const n = nodes.length;
    const dist = new Array<number>(n).fill(Infinity);
    const prev = new Array<number>(n).fill(-1);
    const done = new Array<boolean>(n).fill(false);
    dist[0] = 0;
    for (let iter = 0; iter < n; iter++) {
        let u = -1;
        for (let i = 0; i < n; i++) if (!done[i] && (u === -1 || dist[i] < dist[u])) u = i;
        if (u === -1 || dist[u] === Infinity) break;
        if (u === 1) break;
        done[u] = true;
        for (let v = 0; v < n; v++) {
            if (done[v] || v === u) continue;
            const w = Math.hypot(nodes[v].x - nodes[u].x, nodes[v].y - nodes[u].y);
            if (dist[u] + w >= dist[v]) continue;
            if (!isBg3SegmentWalkable(nodes[u].x, nodes[u].y, nodes[v].x, nodes[v].y, blockers)) continue;
            dist[v] = dist[u] + w;
            prev[v] = u;
        }
    }

    let result: Bg3Path | null = null;
    if (dist[1] < Infinity) {
        const pts: Array<{ x: number; y: number }> = [];
        for (let c = 1; c !== 0 && c !== -1; c = prev[c]) pts.unshift(nodes[c]);
        result = { points: pts, lengthPx: dist[1] };
    }
    pathCache.set(key, result);
    if (pathCache.size > PATH_CACHE_SIZE) pathCache.delete(pathCache.keys().next().value as string);
    return result;
};

/** 경로를 앞에서부터 maxPx만큼만 잘라낸다 */
export const truncateBg3Path = (sx: number, sy: number, path: Bg3Path, maxPx: number): Bg3Path => {
    if (path.lengthPx <= maxPx) return path;
    const out: Array<{ x: number; y: number }> = [];
    let px = sx;
    let py = sy;
    let left = maxPx;
    for (const p of path.points) {
        const seg = Math.hypot(p.x - px, p.y - py);
        if (seg <= left) {
            out.push(p);
            left -= seg;
            px = p.x;
            py = p.y;
            continue;
        }
        const t = seg > 0 ? left / seg : 0;
        out.push({ x: px + (p.x - px) * t, y: py + (p.y - py) * t });
        break;
    }
    return { points: out, lengthPx: Math.min(maxPx, pathLength(sx, sy, out)) };
};

/**
 * 경로탐색용 유닛 장애물 — BG3 규칙: 적 유닛은 몸으로 막고, 아군은 지나갈 수 있다(멈춰 설 수는 없음).
 * - 시작점을 이미 감싸는 적(붙어 있는 적)은 빠져나갈 수 있도록 제외
 * - 목표 지점을 감싸는 적(때리러 다가가는 대상)도 제외 → 경로 끝에서 설 수 있는 곳까지 당겨 선다
 * - 성능: 출발~목표 직선 근처(타원 회랑)의 적만 넣는다
 */
const UNIT_BLOCK_PAD_PX = 2; // + BODY_CLEARANCE_PX(16) → 중심 간 약 38px (isPointWalkable의 radius+18과 동일)
export const getBg3UnitBlockers = (mover: Bg3Unit, gx: number, gy: number, units: Bg3Unit[], corridorOnly = true): Bg3Obstacle[] => {
    const straight = Math.hypot(gx - mover.x, gy - mover.y);
    const corridor = straight + metersToPx(8);
    const out: Bg3Obstacle[] = [];
    for (const u of units) {
        if (u.hp <= 0 || u.id === mover.id || u.team === mover.team) continue;
        const r = (u.radius || 20) + UNIT_BLOCK_PAD_PX;
        const reach = r + BODY_CLEARANCE_PX;
        if (distPx(mover.x, mover.y, u.x, u.y) < reach || distPx(gx, gy, u.x, u.y) < reach) continue;
        if (corridorOnly && distPx(mover.x, mover.y, u.x, u.y) + distPx(u.x, u.y, gx, gy) > corridor) continue;
        out.push({
            id: `unit_${u.id}`,
            x: u.x,
            y: u.y,
            radius: r,
            kind: 'unit',
            label: u.name,
            blocksMovement: true
        } as unknown as Bg3Obstacle);
    }
    return out;
};

export interface Bg3MovePlan {
    path: Bg3Path;
    end: { x: number; y: number };
    /** 이동력이 모자라 경로 중간에서 멈추는지 */
    clamped: boolean;
    distanceM: number;
}

/**
 * 목표 지점까지 장애물을 돌아가는 이동 계획. 이동력(maxMeters)을 넘으면 경로 위 최대 지점에서 멈추고,
 * 멈출 자리에 유닛이 서 있으면 경로를 따라 조금씩 당겨 설 수 있는 곳을 찾는다.
 */
export const planBg3Move = (
    mover: Bg3Unit,
    gx: number,
    gy: number,
    maxMeters: number,
    obstacles: Bg3Obstacle[],
    units: Bg3Unit[],
    arenaW: number,
    arenaH: number
): Bg3MovePlan | null => {
    // 장애물 위를 누르면 그 장애물 가장자리(내 쪽)를 목표로 바꾼다
    const inside = obstacles.find(o => o.blocksMovement && distPx(gx, gy, o.x, o.y) < o.radius + BODY_CLEARANCE_PX);
    if (inside) {
        const ang = Math.atan2(mover.y - inside.y, mover.x - inside.x);
        const r = inside.radius + BODY_CLEARANCE_PX + 3;
        gx = inside.x + Math.cos(ang) * r;
        gy = inside.y + Math.sin(ang) * r;
    }
    // 적 유닛을 돌아가는 경로. 우회로가 회랑 밖의 적을 지나가면 그 적도 넣어 다시 찾는다.
    const allEnemyBlockers = getBg3UnitBlockers(mover, gx, gy, units, false);
    let unitBlockers = getBg3UnitBlockers(mover, gx, gy, units);
    let full: Bg3Path | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
        full = findBg3Path(mover.x, mover.y, gx, gy, [...obstacles, ...unitBlockers], arenaW, arenaH);
        if (!full) break;
        const inUse = new Set(unitBlockers.map(b => b.id));
        let px = mover.x;
        let py = mover.y;
        const hits: Bg3Obstacle[] = [];
        for (const p of full.points) {
            for (const b of allEnemyBlockers) {
                if (!inUse.has(b.id) && !hits.includes(b) && distPointToSegment(px, py, p.x, p.y, b.x, b.y) < b.radius + BODY_CLEARANCE_PX - 1) hits.push(b);
            }
            px = p.x;
            py = p.y;
        }
        if (hits.length === 0) break;
        unitBlockers = [...unitBlockers, ...hits];
    }
    if (!full) return null;
    const maxPx = metersToPx(Math.max(0, maxMeters));
    const fits = full.lengthPx <= maxPx + metersToPx(0.15);
    let reach = fits ? full.lengthPx : maxPx;
    const minPx = metersToPx(0.35);
    while (reach >= minPx) {
        const cut = fits && reach === full.lengthPx ? full : truncateBg3Path(mover.x, mover.y, full, reach);
        const end = cut.points[cut.points.length - 1];
        if (end && isPointWalkable(end.x, end.y, mover.id, obstacles, units, arenaW, arenaH)) {
            return { path: cut, end, clamped: !fits || reach < full.lengthPx, distanceM: pxToMeters(cut.lengthPx) };
        }
        reach -= 6;
    }
    return null;
};

/**
 * CombatInterface.tsx와 100% 동일한 calculateDamage 기반 BG3 데미지 산정
 */
export const calculateBg3Damage = (
    attacker: Bg3Unit,
    defender: Bg3Unit,
    skill: Skill | null,
    obstacles: Bg3Obstacle[],
    surfaces: Bg3SurfacePool[],
    playerCharacter: Character,
    /** 마우스 오버 미리보기: 명중 굴림 없이 맞았을 때의 피해와 명중률만 계산 */
    preview = false
): {
    damage: number;
    isCrit: boolean;
    isMiss: boolean;
    hitChance: number;
    comboName: string | null;
    comboColor?: string;
    /** 콤보로 인한 지면 변화 (빗나가면 없음) */
    surfaceOp: Bg3SurfaceOp | null;
    stunsTarget: boolean;
    affinityEffect?: string;
    additionalLogs?: string[];
} => {
    // 명중 굴림은 여기서 한 번만 한다 (화면에 보이는 명중률 = 실제 명중률)
    const base = calculateDamage(attacker.sourceEntity, defender.sourceEntity, skill || undefined, playerCharacter, { skipHitRoll: true });
    const extra = (base.additionalDamage || []).reduce((sum, a) => sum + (a.damage || 0), 0);
    const additionalLogs = (base.additionalDamage || []).map(a => a.log).filter(Boolean) as string[];
    let dmg = Math.max(1, (base.damage || 1) + extra);

    // 장애물(숲/요새) 보너스
    let defBonus = 0;
    let evaBonus = 0;
    obstacles.forEach(obs => {
        if (distPx(defender.x, defender.y, obs.x, obs.y) <= obs.radius + 24) {
            defBonus = Math.max(defBonus, obs.defBonus || 0);
            evaBonus = Math.max(evaBonus, obs.evaBonus || 0);
        }
    });

    // BG3 신력 계통 × 지면 콤보 판정 (14계통 전부, bg3ElementCombos.ts)
    const attackType = resolveBg3AttackShinryoku(attacker.element, skill);
    const combo = findBg3Combo(attackType, defender, surfaces, evaBonus);
    const comboName = combo ? `${combo.rule.name} 콤보!` : null;
    const comboMult = combo ? combo.rule.mult : 1.0;
    const stunsTarget = !!combo?.rule.stun;
    // 어둠 지면 위의 대상은 회피 상승 (빛 계통은 무시)
    evaBonus += getBg3SurfaceEvasionBonus(attackType, defender, surfaces);

    // 버프/디버프 상태이상 & 방어 태세 배율 실반영
    const atkDebuff = (attacker.activeStatuses || []).reduce((m, s) => m * (s.atkDebuffMult || 1), 1);
    const defDebuff = (defender.activeStatuses || []).reduce((m, s) => m * (s.defDebuffMult || 1), 1);
    const defBuff = (defender.activeBuffs || []).reduce((m, b) => m * (b.defMult || 1), 1);
    const defendMult = defender.isDefending ? 0.55 : 1.0;

    dmg = Math.max(
        1,
        Math.round(
            dmg *
                (attacker.buffAtkMult || 1) *
                atkDebuff *
                (1 / Math.max(0.5, defDebuff)) *
                (1 / Math.max(0.5, defBuff)) *
                defendMult *
                (1 - defBonus / 150) *
                comboMult
        )
    );
    // 명중률 = 능력치 명중률(명중-회피·레벨 차) - 엄폐(숲 등) 회피 보너스.
    // 회피 무시 옵션은 엄폐도 무시. 기절한 대상은 피할 수 없다.
    const helpless = (defender.stunnedTurns || 0) > 0;
    const hitChance = base.ignoresEvasion || helpless
        ? 100
        : Math.max(5, Math.min(98, Math.round(base.hitChance - evaBonus)));
    const isMiss = !preview && !base.isNullified && Math.random() * 100 >= hitChance;

    return {
        damage: isMiss ? 0 : dmg,
        isCrit: isMiss ? false : base.isCrit,
        isMiss,
        hitChance,
        comboName,
        comboColor: combo?.rule.color,
        surfaceOp: isMiss ? null : getBg3ComboSurfaceOp(combo),
        stunsTarget,
        affinityEffect: (base as any).affinityEffect,
        additionalLogs: isMiss ? [] : additionalLogs
    };
};

/**
 * BG3 밀치기(Shove) — 적을 4.2m 뒤로 밀어 장애물 충돌/용암 추락 피해
 */
export const resolveBg3Shove = (
    caster: Bg3Unit,
    target: Bg3Unit,
    obstacles: Bg3Obstacle[],
    surfaces: Bg3SurfacePool[],
    arenaW = ARENA_W,
    arenaH = ARENA_H
): { newX: number; newY: number; bonusDamage: number; reason: string } => {
    const dx = target.x - caster.x;
    const dy = target.y - caster.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / len;
    const uy = dy / len;
    const pushPx = metersToPx(4.2);

    let nx = target.x;
    let ny = target.y;
    let bonusDamage = 0;
    let reason = '4m 밀쳐냄!';

    for (let step = 1; step <= 8; step++) {
        const testX = target.x + ux * (pushPx * (step / 8));
        const testY = target.y + uy * (pushPx * (step / 8));
        if (testX < 40 || testX > arenaW - 40 || testY < 40 || testY > arenaH - 40) {
            bonusDamage = Math.max(120, Math.round(caster.atk * 0.65));
            reason = '전장 외벽 충돌 추가 피해!';
            break;
        }
        const hitObs = obstacles.find(o => o.blocksMovement && distPx(testX, testY, o.x, o.y) < o.radius + 18);
        if (hitObs) {
            bonusDamage = Math.max(120, Math.round(caster.atk * 0.65));
            reason = `${hitObs.label} 충돌 추가 피해!`;
            break;
        }
        nx = testX;
        ny = testY;
    }

    const inFire = surfaces.find(s => s.type === 'fire' && distPx(nx, ny, s.x, s.y) <= s.radius);
    if (inFire && bonusDamage === 0) {
        bonusDamage = Math.max(150, Math.round(target.maxHp * 0.1));
        reason = '화염 지대 추락 화상 피해!';
    }

    return { newX: nx, newY: ny, bonusDamage, reason };
};

export const createBg3SurfaceFromSkill = (
    x: number,
    y: number,
    shinryokuType: string
): Bg3SurfacePool | null => {
    const type = SHINRYOKU_TO_SURFACE[shinryokuType];
    if (!type) return null;
    return { id: `surf_${Date.now()}_${Math.random()}`, x, y, radius: 68, type, turns: getBg3SurfaceDuration(type) };
};
