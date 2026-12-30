/**
 * LPC 파츠 레이어 합성 엔진.
 *
 * - 외형(LpcAppearance)을 받아 파츠 레이어를 zPos 순서로 겹치고, 색을 입혀 192x256(64px 칸 3x4) 시트 한 장을 만든다.
 * - 합성된 스프라이트는 `대체스프라이트URL#lpc=해시` 주소로 다룬다.
 *   공통 로더(loadRpgSpriteImage)가 이 주소를 받으면 합성 결과를 캐시해서 돌려준다.
 *   공통 로더를 거치지 않는 곳은 # 앞의 대체 스프라이트(기존 103장 중 하나)를 보여 준다.
 */
import type { LpcAppearance } from '../types';
import { getLpcAssetUrl, getLpcPart, getLpcPartTint, LPC_BODY_TYPES, loadLpcManifest, LpcManifest, parseLpcCell } from './lpcPartsService';
import { tintImageData } from './spriteRecolorService';
import { getStageArt } from '../utils/stageCanvasKit';
import type { CustomPose } from './poseImport';

const LPC_MARK = '#lpc=';

/**
 * 필드 크기 보정: LPC 캐릭터는 64px 칸의 약 77%만 차지해서 기존 MV 시트(48px 칸의 92%)보다 작아 보인다.
 * 각 칸을 가운데 아래쪽 56x56으로 잘라 캐릭터 비율을 약 87%로 맞춘다 (발 아래 여백 2px로 MV와 동일).
 * 대신 아주 높은 모자 끝(2~3px)과 넓은 날개 양끝(4px)이 잘린다.
 */
export const LPC_OUTPUT_CELL = 56;
const LPC_CROP_X = 4;
const LPC_CROP_Y = 8;
const appearanceRegistry = new Map<string, LpcAppearance>();
const lazyAppearanceRegistry = new Map<string, (manifest: LpcManifest) => LpcAppearance>();

const hashString = (str: string): string => {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
};

const normalizeAppearance = (a: LpcAppearance): LpcAppearance => ({
    bodyType: LPC_BODY_TYPES.some(b => b.id === a.bodyType) ? a.bodyType : 'male',
    skinColor: a.skinColor?.toLowerCase(),
    hairColor: a.hairColor?.toLowerCase(),
    parts: (a.parts || [])
        .filter(p => p && p.partId)
        .map(p => ({ partId: p.partId, variant: p.variant || undefined, color: p.color?.toLowerCase() || undefined })),
});

/** 합성 스프라이트 주소를 만든다. fallbackUrl은 합성 전/실패 시 보일 기존 스프라이트 주소. */
export const buildLpcSpriteUrl = (fallbackUrl: string, appearance: LpcAppearance): string => {
    const normalized = normalizeAppearance(appearance);
    const hash = hashString(JSON.stringify(normalized));
    appearanceRegistry.set(hash, normalized);
    const base = fallbackUrl.includes('#') ? fallbackUrl.slice(0, fallbackUrl.indexOf('#')) : fallbackUrl;
    return `${base}${LPC_MARK}${hash}`;
};

/** manifest 로드 전에도 동기적으로 NPC용 LPC 합성 주소를 발급한다. */
export const buildLazyLpcSpriteUrl = (
    fallbackUrl: string,
    seedKey: string,
    factory: (manifest: LpcManifest) => LpcAppearance
): string => {
    const hash = `npc_${hashString(seedKey)}`;
    if (!appearanceRegistry.has(hash) && !lazyAppearanceRegistry.has(hash)) {
        lazyAppearanceRegistry.set(hash, factory);
    }
    const base = fallbackUrl.includes('#') ? fallbackUrl.slice(0, fallbackUrl.indexOf('#')) : fallbackUrl;
    return `${base}${LPC_MARK}${hash}`;
};

export interface ParsedLpcSpriteUrl {
    fallbackUrl: string;
    hash: string;
    appearance?: LpcAppearance;
    factory?: (manifest: LpcManifest) => LpcAppearance;
}

export const parseLpcSpriteUrl = (url: string): ParsedLpcSpriteUrl | null => {
    const idx = url ? url.indexOf(LPC_MARK) : -1;
    if (idx < 0) return null;
    const hash = url.slice(idx + LPC_MARK.length);
    const appearance = appearanceRegistry.get(hash);
    const factory = lazyAppearanceRegistry.get(hash);
    if (!appearance && !factory) return null;
    return { fallbackUrl: url.slice(0, idx), hash, appearance, factory };
};

export const composeLpcFromParsed = async (parsed: ParsedLpcSpriteUrl): Promise<string | null> => {
    let appearance = parsed.appearance;
    if (!appearance && parsed.factory) {
        const manifest = await loadLpcManifest();
        appearance = normalizeAppearance(parsed.factory(manifest));
        appearanceRegistry.set(parsed.hash, appearance);
        lazyAppearanceRegistry.delete(parsed.hash);
    }
    if (!appearance) return null;
    return composeLpcAppearance(appearance);
};

// 파츠 PNG 캐시
const layerImageCache = new Map<string, Promise<HTMLImageElement | null>>();

const loadLayerImage = (cellUrl: string): Promise<HTMLImageElement | null> => {
    const url = cellUrl.split('#')[0]; // 한 장에 여러 색이 묶여 있어 파일 단위로 읽는다
    let p = layerImageCache.get(url);
    if (!p) {
        p = new Promise(resolve => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = url;
        });
        layerImageCache.set(url, p);
    }
    return p;
};

interface ResolvedLayer {
    zPos: number;
    order: number;
    url: string;
    rel: string;
    /** 무기·방패는 동작 그림이 없으면 빼고 그려도 된다 */
    optional: boolean;
    tint?: string;
}

/** 외형을 그릴 레이어 목록으로 푼다 (manifest가 로드된 상태여야 함) */
const resolveLayers = (appearance: LpcAppearance): ResolvedLayer[] => {
    const out: ResolvedLayer[] = [];
    appearance.parts.forEach((sel, order) => {
        const part = getLpcPart(sel.partId);
        if (!part || !part.bodyTypes.includes(appearance.bodyType)) return;
        const tint = getLpcPartTint(part, sel, appearance);
        for (const layer of part.layers) {
            const files = layer.files[appearance.bodyType];
            if (!files) continue;
            const rel = (sel.variant && files[sel.variant]) || files.default || Object.values(files)[0];
            if (!rel) continue;
            out.push({ zPos: layer.zPos, order, url: getLpcAssetUrl(rel), rel, optional: part.slot === 'weapon' || part.slot === 'shield', tint });
        }
    });
    return out.sort((a, b) => a.zPos - b.zPos || a.order - b.order);
};

/** 외형을 합성해 PNG Data URL로 돌려준다. 그릴 레이어가 하나도 없으면 null. */
export const composeLpcAppearance = async (appearance: LpcAppearance): Promise<string | null> => {
    const manifest = await loadLpcManifest();
    const layers = resolveLayers(normalizeAppearance(appearance));
    if (layers.length === 0) return null;

    const width = manifest.frame.width * manifest.frame.cols;
    const height = manifest.frame.height * manifest.frame.rows;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = false;

    const images = await Promise.all(layers.map(l => loadLayerImage(l.url)));
    const scratch = document.createElement('canvas');
    scratch.width = width;
    scratch.height = height;
    const sctx = scratch.getContext('2d', { willReadFrequently: true } as any) as CanvasRenderingContext2D | null;

    layers.forEach((layer, i) => {
        const img = images[i];
        if (!img) return;
        const { col, row } = parseLpcCell(layer.rel);
        if (!layer.tint || !sctx) {
            ctx.drawImage(img, col * width, row * height, width, height, 0, 0, width, height);
            return;
        }
        sctx.clearRect(0, 0, width, height);
        sctx.drawImage(img, col * width, row * height, width, height, 0, 0, width, height);
        const data = sctx.getImageData(0, 0, width, height);
        tintImageData(data, layer.tint);
        sctx.putImageData(data, 0, 0);
        ctx.drawImage(scratch, 0, 0);
    });

    // 칸마다 가운데 아래쪽 영역만 잘라 최종 시트를 만든다
    const cellW = manifest.frame.width;
    const cellH = manifest.frame.height;
    const out = document.createElement('canvas');
    out.width = LPC_OUTPUT_CELL * manifest.frame.cols;
    out.height = LPC_OUTPUT_CELL * manifest.frame.rows;
    const octx = out.getContext('2d');
    if (!octx) return null;
    octx.imageSmoothingEnabled = false;
    for (let row = 0; row < manifest.frame.rows; row++) {
        for (let col = 0; col < manifest.frame.cols; col++) {
            octx.drawImage(
                canvas,
                col * cellW + LPC_CROP_X,
                row * cellH + LPC_CROP_Y,
                LPC_OUTPUT_CELL,
                LPC_OUTPUT_CELL,
                col * LPC_OUTPUT_CELL,
                row * LPC_OUTPUT_CELL,
                LPC_OUTPUT_CELL,
                LPC_OUTPUT_CELL
            );
        }
    }
    return out.toDataURL('image/png');
};

// 동작 띠: 파츠 옆의 .act.webp(한 줄에 베기·피격·찌르기·쏘기·시전 각 112x56 칸 4개)를 걷기 그림과 같은 순서로 겹친다
let actionIndex: Promise<Record<string, string>> | null = null;
const loadActionIndex = () =>
    (actionIndex ??= fetch(getLpcAssetUrl('actions.json'))
        .then(r => (r.ok ? r.json() : {}))
        .catch(() => ({})));

const ACTION_ORDER = ['s', 'h', 't', 'b', 'c'] as const;

/** LPC 무기 파츠가 원래 쓰는 동작: 창·지팡이는 찌르기, 활·석궁은 쏘기, 나머지는 베기 */
const weaponAction = (partId: string): 's' | 't' | 'b' =>
    /polearm_(spear|cane)|weapon_magic_|tool_(hoe|shovel|watering)/.test(partId) ? 't' : /weapon_ranged_/.test(partId) ? 'b' : 's';

const weaponPartId = (appearance: LpcAppearance | undefined): string | undefined =>
    appearance?.parts.find(p => getLpcPart(p.partId)?.slot === 'weapon')?.partId;

/** 무기 파츠를 든 LPC 그림인가. 그렇다면 게임의 무기 그림을 덧그리지 않는다 */
export const lpcHasWeapon = (url: string | undefined): boolean => {
    const parsed = url ? parseLpcSpriteUrl(url) : null;
    return !!weaponPartId(parsed?.appearance);
};

/** 동작 그림에도 무기가 그려져 있는가. 석궁은 원본에 쏘는 그림이 없어 게임 무기 그림을 얹는다 */
export const lpcAttackHasWeapon = (url: string | undefined): boolean => {
    const parsed = url ? parseLpcSpriteUrl(url) : null;
    const id = weaponPartId(parsed?.appearance);
    return !!id && !id.includes('crossbow');
};

const composeActionStrip = async (layers: ResolvedLayer[], index: Record<string, string>, flag: typeof ACTION_ORDER[number]): Promise<string | undefined> => {
    const has = (l: ResolvedLayer) => !!index[l.rel]?.includes(flag);
    // 몸에 걸친 파츠가 하나라도 빠지면 사라져 보이므로 만들지 않는다 (전투에서는 그림을 기울인다)
    if (layers.some(l => !l.optional && !has(l))) return undefined;
    const usable = layers.filter(has);
    const images = await Promise.all(usable.map(l => loadLayerImage(l.url.split('#')[0].replace(/\.webp$/, '.act.webp'))));
    const out = document.createElement('canvas');
    out.width = 448;
    out.height = 56;
    const scratch = document.createElement('canvas');
    scratch.width = 448;
    scratch.height = 56;
    const octx = out.getContext('2d');
    const sctx = scratch.getContext('2d', { willReadFrequently: true });
    if (!octx || !sctx) return undefined;
    const from = ACTION_ORDER.indexOf(flag) * 448;
    usable.forEach((layer, i) => {
        const img = images[i];
        if (!img) return;
        sctx.clearRect(0, 0, 448, 56);
        const { col, row, cols } = parseLpcCell(layer.rel);
        sctx.drawImage(img, from, (row * cols + col) * 56, 448, 56, 0, 0, 448, 56);
        if (layer.tint) {
            const data = sctx.getImageData(0, 0, 448, 56);
            tintImageData(data, layer.tint);
            sctx.putImageData(data, 0, 0);
        }
        octx.drawImage(scratch, 0, 0);
    });
    return out.toDataURL('image/png');
};

const actionPoses = new Map<string, CustomPose>();

/** LPC 조합 외형의 공격·피격 띠(4칸씩). 처음 부를 때 만들기 시작하고, 다 되기 전에는 빈 값 */
export const getLpcActionPose = (url: string | undefined): CustomPose | undefined => {
    const parsed = url ? parseLpcSpriteUrl(url) : null;
    if (!parsed) return undefined;
    const cached = actionPoses.get(parsed.hash);
    if (cached) return cached;
    const pose: CustomPose = {};
    actionPoses.set(parsed.hash, pose);
    (async () => {
        const [manifest, index] = await Promise.all([loadLpcManifest(), loadActionIndex()]);
        const appearance = parsed.appearance || (parsed.factory && normalizeAppearance(parsed.factory(manifest)));
        if (!appearance) return;
        const layers = resolveLayers(normalizeAppearance(appearance));
        if (layers.length === 0) return;
        const [slash, hurt, thrust, shoot, spell] = await Promise.all(ACTION_ORDER.map(f => composeActionStrip(layers, index, f)));
        const weapon = weaponPartId(appearance);
        const action = weapon ? weaponAction(weapon) : 's';
        pose.attack = (action === 't' ? thrust : action === 'b' ? shoot : slash) || slash;
        pose.hurt = hurt;
        // 무기 파츠가 없으면 마법은 시전 동작으로 나간다
        if (!weapon) pose.cast = spell;
        // 첫 공격에서 바로 보이도록 미리 읽어 둔다
        if (pose.attack) getStageArt(pose.attack);
        if (pose.hurt) getStageArt(pose.hurt);
        if (pose.cast) getStageArt(pose.cast);
    })().catch(() => actionPoses.delete(parsed.hash));
    return pose;
};
