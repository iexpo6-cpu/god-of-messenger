/**
 * 몬스터 그림(imageUrl)별 동작 띠. public/assets/visuals/monster_motion/<그림 id>.webp
 * 12칸: 0~3 이동 · 4~7 공격 · 8~11 피격. 모두 오른쪽을 보는 그림이다.
 */
import { ATTACK_MS, HURT_MS, type AttackMotion } from './unitMotion';
import { MONSTER_SHEET_IDS } from './monsterSheetList';
import { npcLookOf } from './npcLooks';
import { monsterBaseSize } from './monsterSizes';
import { getStageArt } from '../utils/stageCanvasKit';
import { harmonizeMonsterStrip } from './monsterHarmonize';

const SHEETS = new Set(MONSTER_SHEET_IDS);
export const MONSTER_SHEET_FRAMES = 12;

/** 다듬은 몬스터 동작 띠. 아직 못 받았으면 null */
export const getMonsterArt = (path: string): HTMLImageElement | HTMLCanvasElement | null => {
    const img = getStageArt(path);
    return img ? harmonizeMonsterStrip(img, MONSTER_SHEET_FRAMES) : null;
};

const WAR_MONSTER_SLUGS = new Set([
    'skeleton', 'wyvern', 'bear', 'tiger', 'lion', 'shark',
    'pegasus', 'cockatrice', 'manticore', 'cerberus', 'demon',
    'angel', 'werewolf', 'wight', 'death_knight',
]);

const DEFAULT_MONSTER_SIMILAR_SHEET_ID: Record<string, string> = {
    def_goblin_scout: 'XrrgL65Q',
    def_goblin_warrior: 'XrrgL65Q',
    def_giant_golem: 'CZWpWvX',
    def_disaster_core: 'Ww0vY8J',
    def_void_demon: 'LzMfSTKf',
    def_fallen_angel: 'G4QBrmsg',
    def_abyss_eye: 'b5rRqD9G',
    def_mythic_being: 'GQGKC0cq',
    def_ancient_god: 'GQGKC0cq',
};

const sheetAssetUrl = (file: string): string => {
    const base = (((import.meta as any).env?.BASE_URL as string) || '/').replace(/\/?$/, '/');
    return `${base}assets/visuals/monster_motion/${file}`;
};

/** i.ibb.co/<id>/파일 → <id>, 또는 전쟁·기본 몬스터 로컬 스프라이트 → 12칸 모션 시트 */
export const monsterSheetUrl = (imageUrl?: string): string | undefined => {
    const warSlug = imageUrl?.match(/assets\/visuals\/war_monsters\/([a-z0-9_]+)\.png/i)?.[1];
    if (warSlug) {
        if (WAR_MONSTER_SLUGS.has(warSlug)) {
            return sheetAssetUrl(`war_${warSlug}.webp`);
        }
        const mappedId = DEFAULT_MONSTER_SIMILAR_SHEET_ID[warSlug];
        if (mappedId && SHEETS.has(mappedId)) {
            return sheetAssetUrl(`${mappedId}.webp`);
        }
    }
    const id = imageUrl?.match(/^https?:\/\/i\.ibb\.co\/([^\/]+)\//)?.[1];
    return id && SHEETS.has(id) ? sheetAssetUrl(`${id}.webp`) : undefined;
};

// 체급표에 없는 몬스터는 이름에서 몸집을 읽는다. 작은 것과 큰 것이 함께 붙으면 곱한다 (예: 거대 쥐)
const SMALL_BODY: [RegExp, number][] = [
    [/새끼|아기|꼬마|박쥐|다람쥐|생쥐|시궁쥐| 쥐|픽시|벌레|나방|반딧불/, 0.6],
    [/작은|고블린|임프|토끼|요정|페어리|슬라임|거미|두꺼비|고양이|너구리|라쿤|인형|장난감|도깨비불|덩어리/, 0.72],
];
const LARGE_BODY: [RegExp, number][] = [
    [/거신|거인|타이탄|티탄|드래곤|화룡|용왕|고룡|크라켄|리바이어던|베헤모스|히드라|요르문|펜리르/, 1.75],
    [/골렘|가디언|오우거|트롤|미노타|와이번|맘모스|매머드|코끼리|사이클롭스|거대|군주|제왕|황제|마왕|대왕|대공|절대자/, 1.35],
];

/**
 * 화면에 그릴 때의 크기 배율. 몬스터별 체급(monsterSizes)과 레벨로 정한다 (능력치에는 영향 없음).
 * 우두머리·보스 확대는 화면마다 따로 있어 여기서는 넣지 않는다
 */
export const monsterScale = (mon: object): number => {
    const { name = '', level, levelRange } = mon as { name?: string; level?: number; levelRange?: [number, number] };
    const body = monsterBaseSize(name)
        ?? (SMALL_BODY.find(([re]) => re.test(name))?.[1] ?? 1) * (LARGE_BODY.find(([re]) => re.test(name))?.[1] ?? 1);
    const lv = Math.max(1, level ?? levelRange?.[0] ?? 1);
    // Lv1 0.9 · Lv100 1.1 · Lv1000 1.2
    const grown = 0.9 + 0.1 * Math.log10(lv);
    return Math.min(2.3, Math.max(0.45, body * grown));
};
/** 캐릭터·동료가 입는 몬스터 외형. 스프라이트 주소 대신 'monster-look:<그림 id>' 를 저장한다 */
export const MONSTER_LOOK = 'monster-look:';
export const monsterLookSheetUrl = (spriteUrl?: string): string | undefined => {
    const id = spriteUrl?.startsWith(MONSTER_LOOK) ? spriteUrl.slice(MONSTER_LOOK.length) : npcLookOf(spriteUrl);
    return id ? sheetAssetUrl(`${id}.webp`) : undefined;
};

/** 지도 위 몬스터마다 마지막 위치와 움직인 시각 */
const trail = new WeakMap<object, { x: number; y: number; at: number }>();

/**
 * 지도를 돌아다니는 몬스터를 동작 띠로 그린다. 위치가 바뀌는 동안은 걷고, 서 있으면 첫 칸.
 * 띠가 없거나 아직 못 받았으면 false (원래 그림을 그리면 된다)
 */
export const drawFieldMonsterSheet = (
    ctx: CanvasRenderingContext2D,
    imageUrl: string | undefined,
    mon: object,
    x: number,
    y: number, // 움직임을 판단하는 위치 (흔들림 제외)
    footY: number,
    size: number,
    faceLeft: boolean,
    hurt = false
): boolean => {
    const url = monsterSheetUrl(imageUrl);
    const art = url ? getMonsterArt(url) : null;
    if (!art) return false;
    const now = performance.now();
    const last = trail.get(mon);
    const moved = !!last && Math.hypot(x - last.x, y - last.y) > 0.05;
    const at = moved ? now : last?.at ?? -1000;
    trail.set(mon, { x, y, at });
    const frame = hurt ? 9 : now - at < 150 ? Math.floor(now / 130) % 4 : 0;
    const fw = art.width / MONSTER_SHEET_FRAMES;
    const s = size * monsterScale(mon);
    ctx.save();
    ctx.translate(x, footY);
    if (faceLeft) ctx.scale(-1, 1);
    ctx.drawImage(art, frame * fw, 0, fw, art.height, -s / 2, -s * 0.98, s, s);
    ctx.restore();
    return true;
};

/** 지금 보여 줄 칸. 쉬는 중이면 null */
export const monsterFrameOf = (
    now: number,
    attack?: AttackMotion,
    hurt?: { start: number; angle: number },
    walk?: { dx: number },
    faceLeft = false // 상대가 왼쪽에 있는가. 방향이 위아래뿐일 때 쓴다
): { frame: number; flip: boolean } | null => {
    const sideways = (x: number, byX: boolean) => (Math.abs(x) < 0.15 ? faceLeft : byX);
    const h = hurt ? (now - hurt.start) / HURT_MS : -1;
    // 맞는 쪽은 때린 사람을 보고 있다
    if (h >= 0 && h < 1) {
        const c = Math.cos(hurt!.angle);
        return { frame: 8 + (h < 0.25 ? 0 : h < 0.5 ? 1 : h < 0.8 ? 2 : 3), flip: sideways(c, c > 0) };
    }
    const a = attack ? (now - attack.start) / (attack.ms || ATTACK_MS) : -1;
    if (a >= 0 && a < 1) {
        const c = Math.cos(attack!.angle);
        return { frame: 4 + (a < 0.1 ? 0 : a < 0.33 ? 1 : a < 0.7 ? 2 : 3), flip: sideways(c, c < 0) };
    }
    if (walk) return { frame: Math.floor(now / 120) % 4, flip: walk.dx === 0 ? faceLeft : walk.dx < 0 };
    return null;
};
