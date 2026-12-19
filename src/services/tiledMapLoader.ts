/**
 * Tiled(.tmj / .tsj) 맵 로더.
 *
 * 규칙 (docs/TILED_MAPS.md 참고):
 * - 타일 크기 32px 원본, 게임 화면에서는 TILED_DRAW_TILE(40px)로 확대해 그린다.
 * - 타일 레이어: 이름이 `above`(또는 속성 above=true)면 캐릭터 위에 그린다. `collision` 레이어는 충돌 전용(그리지 않음).
 * - 타일 속성 `collides=true`인 타일이 놓인 칸은 어느 레이어든 막힌 칸이 된다.
 * - 오브젝트 레이어의 오브젝트는 type(클래스)으로 구분: spawn / warp / npc / sign / chest / event
 * - 타일 데이터는 CSV(JSON 배열) 또는 압축 없는 base64만 지원한다.
 */
import { CITY_TILE_SIZE } from './cityTilemapEngine';

export const TILED_DRAW_TILE = CITY_TILE_SIZE; // 40px

const FLIP_MASK = 0x1fffffff; // 상위 3비트(뒤집기 플래그) 제거

type TiledPropertyValue = string | number | boolean;

interface RawProperty {
    name: string;
    type?: string;
    value: TiledPropertyValue;
}

interface RawTile {
    id: number;
    properties?: RawProperty[];
    image?: string;
    imagewidth?: number;
    imageheight?: number;
}

interface RawTileset {
    firstgid?: number;
    source?: string;
    name?: string;
    image?: string;
    imagewidth?: number;
    imageheight?: number;
    tilewidth: number;
    tileheight: number;
    tilecount: number;
    columns: number;
    margin?: number;
    spacing?: number;
    tiles?: RawTile[];
}

interface RawObject {
    id: number;
    name?: string;
    type?: string;
    class?: string;
    x: number;
    y: number;
    width?: number;
    height?: number;
    point?: boolean;
    visible?: boolean;
    properties?: RawProperty[];
}

interface RawLayer {
    id: number;
    name: string;
    type: 'tilelayer' | 'objectgroup' | 'imagelayer' | 'group';
    width?: number;
    height?: number;
    data?: number[] | string;
    encoding?: 'csv' | 'base64';
    compression?: string;
    visible?: boolean;
    opacity?: number;
    properties?: RawProperty[];
    objects?: RawObject[];
    layers?: RawLayer[];
    /** imagelayer 전용: 통짜 배경 그림 (맵 파일 기준 상대 경로) */
    image?: string;
    offsetx?: number;
    offsety?: number;
}

interface RawMap {
    width: number;
    height: number;
    tilewidth: number;
    tileheight: number;
    infinite?: boolean;
    orientation?: string;
    properties?: RawProperty[];
    tilesets: RawTileset[];
    layers: RawLayer[];
}

export interface TiledTileRef {
    image: HTMLImageElement;
    sx: number;
    sy: number;
    sw: number;
    sh: number;
    hidden: boolean;
}

export interface TiledTileLayer {
    name: string;
    data: Uint32Array; // gid (뒤집기 플래그 제거됨), 0 = 빈 칸
    opacity: number;
    above: boolean;
}

/** 통짜 배경 그림 레이어 (2.5D 일러스트 맵용). 좌표는 40px 칸 기준 픽셀. */
export interface TiledImageLayer {
    name: string;
    image: HTMLImageElement;
    x: number;
    y: number;
    opacity: number;
    above: boolean;
}

export type TiledProps = Record<string, TiledPropertyValue>;

/** 게임 좌표(40px 칸 기준 픽셀)로 변환된 오브젝트 */
export interface TiledMapObject {
    id: number;
    name: string;
    type: string;
    x: number;
    y: number;
    w: number;
    h: number;
    isPoint: boolean;
    props: TiledProps;
}

export interface TiledMapRuntime {
    id: string;
    cols: number;
    rows: number;
    sourceTileSize: number;
    props: TiledProps;
    displayName: string;
    layers: TiledTileLayer[];
    imageLayers: TiledImageLayer[];
    /** 픽셀 단위로 막는 사각형 (precise=true 오브젝트) */
    blockRects: { x: number; y: number; w: number; h: number }[];
    solid: Uint8Array; // cols*rows, 1 = 막힘
    objects: TiledMapObject[];
    resolveTile: (gid: number) => TiledTileRef | null;
}

const toProps = (raw?: RawProperty[]): TiledProps => {
    const out: TiledProps = {};
    (raw || []).forEach(p => {
        out[p.name] = p.value;
    });
    return out;
};

const resolveUrl = (relative: string, baseUrl: string): string => new URL(relative, baseUrl).toString();

const loadImage = (url: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(`타일셋 이미지를 불러오지 못했습니다: ${url}`));
        img.src = url;
    });

const fetchJson = async <T>(url: string): Promise<T> => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`맵 파일을 불러오지 못했습니다 (${res.status}): ${url}`);
    return (await res.json()) as T;
};

const decodeLayerData = (layer: RawLayer, expected: number): Uint32Array => {
    const out = new Uint32Array(expected);
    if (Array.isArray(layer.data)) {
        for (let i = 0; i < expected && i < layer.data.length; i++) out[i] = (layer.data[i] >>> 0) & FLIP_MASK;
        return out;
    }
    if (typeof layer.data === 'string') {
        if (layer.compression) {
            throw new Error(`"${layer.name}" 레이어가 압축(${layer.compression})되어 있습니다. Tiled에서 레이어 형식을 CSV로 저장해 주세요.`);
        }
        const bin = atob(layer.data.trim());
        for (let i = 0; i < expected && i * 4 + 3 < bin.length; i++) {
            const v =
                bin.charCodeAt(i * 4) |
                (bin.charCodeAt(i * 4 + 1) << 8) |
                (bin.charCodeAt(i * 4 + 2) << 16) |
                (bin.charCodeAt(i * 4 + 3) << 24);
            out[i] = (v >>> 0) & FLIP_MASK;
        }
    }
    return out;
};

const flattenLayers = (layers: RawLayer[], parentVisible = true): RawLayer[] => {
    const out: RawLayer[] = [];
    layers.forEach(l => {
        const visible = parentVisible && l.visible !== false;
        if (l.type === 'group') out.push(...flattenLayers(l.layers || [], visible));
        else out.push({ ...l, visible });
    });
    return out;
};

interface LoadedTileset {
    firstgid: number;
    raw: RawTileset;
    sheet: HTMLImageElement | null;
    perTile: Map<number, HTMLImageElement>; // 이미지 모음 타일셋용
    tileProps: Map<number, TiledProps>;
}

const loadTileset = async (entry: RawTileset, mapUrl: string): Promise<LoadedTileset> => {
    const firstgid = entry.firstgid ?? 1;
    let raw: RawTileset = entry;
    let base = mapUrl;
    if (entry.source) {
        if (!entry.source.endsWith('.tsj') && !entry.source.endsWith('.json')) {
            throw new Error(`타일셋 "${entry.source}"이 .tsx 형식입니다. Tiled에서 JSON(.tsj)으로 내보내 주세요.`);
        }
        base = resolveUrl(entry.source, mapUrl);
        raw = await fetchJson<RawTileset>(base);
    }
    const tileProps = new Map<number, TiledProps>();
    const perTile = new Map<number, HTMLImageElement>();
    await Promise.all(
        (raw.tiles || []).map(async t => {
            if (t.properties?.length) tileProps.set(t.id, toProps(t.properties));
            if (t.image) perTile.set(t.id, await loadImage(resolveUrl(t.image, base)));
        })
    );
    const sheet = raw.image ? await loadImage(resolveUrl(raw.image, base)) : null;
    return { firstgid, raw, sheet, perTile, tileProps };
};

const isTruthy = (v: TiledPropertyValue | undefined) => v === true || v === 'true' || v === 1;

const cache = new Map<string, Promise<TiledMapRuntime>>();

export const getTiledMapsBaseUrl = (): string => {
    const base = (import.meta as any).env?.BASE_URL || './';
    const normalized = base.endsWith('/') ? base : `${base}/`;
    return new URL(`${normalized}maps/`, window.location.href).toString();
};

/** maps/ 폴더 기준 파일 이름(예: "sample_village.tmj")으로 맵을 읽는다. 같은 맵은 한 번만 내려받는다. */
export const loadTiledMap = (id: string, file: string): Promise<TiledMapRuntime> => {
    const key = `${id}|${file}`;
    const hit = cache.get(key);
    if (hit) return hit;
    const p = buildRuntime(id, resolveUrl(file, getTiledMapsBaseUrl())).catch(err => {
        cache.delete(key);
        throw err;
    });
    cache.set(key, p);
    return p;
};

const buildRuntime = async (id: string, mapUrl: string): Promise<TiledMapRuntime> => {
    const raw = await fetchJson<RawMap>(mapUrl);
    if (raw.infinite) throw new Error('무한(infinite) 맵은 지원하지 않습니다. Tiled 맵 속성에서 "무한"을 꺼 주세요.');
    if (raw.orientation && raw.orientation !== 'orthogonal') throw new Error('직각(orthogonal) 맵만 지원합니다.');

    const tilesets = (await Promise.all(raw.tilesets.map(ts => loadTileset(ts, mapUrl)))).sort((a, b) => a.firstgid - b.firstgid);
    const findTileset = (gid: number): LoadedTileset | null => {
        for (let i = tilesets.length - 1; i >= 0; i--) if (gid >= tilesets[i].firstgid) return tilesets[i];
        return null;
    };

    const tileRefCache = new Map<number, TiledTileRef | null>();
    const resolveTile = (gid: number): TiledTileRef | null => {
        if (!gid) return null;
        if (tileRefCache.has(gid)) return tileRefCache.get(gid)!;
        const ts = findTileset(gid);
        let ref: TiledTileRef | null = null;
        if (ts) {
            const local = gid - ts.firstgid;
            const hidden = isTruthy(ts.tileProps.get(local)?.hidden);
            const single = ts.perTile.get(local);
            if (single) {
                ref = { image: single, sx: 0, sy: 0, sw: single.naturalWidth, sh: single.naturalHeight, hidden };
            } else if (ts.sheet && ts.raw.columns > 0) {
                const margin = ts.raw.margin || 0;
                const spacing = ts.raw.spacing || 0;
                const col = local % ts.raw.columns;
                const row = Math.floor(local / ts.raw.columns);
                ref = {
                    image: ts.sheet,
                    sx: margin + col * (ts.raw.tilewidth + spacing),
                    sy: margin + row * (ts.raw.tileheight + spacing),
                    sw: ts.raw.tilewidth,
                    sh: ts.raw.tileheight,
                    hidden
                };
            }
        }
        tileRefCache.set(gid, ref);
        return ref;
    };
    const tileCollides = (gid: number): boolean => {
        const ts = findTileset(gid);
        return Boolean(ts && isTruthy(ts.tileProps.get(gid - ts.firstgid)?.collides));
    };

    const cols = raw.width;
    const rows = raw.height;
    const total = cols * rows;
    const solid = new Uint8Array(total);
    const layers: TiledTileLayer[] = [];
    const imageLayers: TiledImageLayer[] = [];
    const blockRects: { x: number; y: number; w: number; h: number }[] = [];
    const objects: TiledMapObject[] = [];
    const scale = TILED_DRAW_TILE / raw.tilewidth;

    const flat = flattenLayers(raw.layers);
    // 통짜 그림 레이어는 먼저 모두 내려받는다 (그림이 없어도 맵은 열리도록 실패는 건너뜀)
    const imageLoads = await Promise.all(
        flat
            .filter(l => l.type === 'imagelayer' && l.image && l.visible !== false)
            .map(async l => {
                try {
                    return { layer: l, img: await loadImage(resolveUrl(l.image as string, mapUrl)) };
                } catch {
                    return null;
                }
            })
    );
    const imageByLayer = new Map<RawLayer, HTMLImageElement>();
    imageLoads.forEach(r => r && imageByLayer.set(r.layer, r.img));

    flat.forEach(layer => {
        const lp = toProps(layer.properties);
        const lname = layer.name.trim().toLowerCase();
        if (layer.type === 'imagelayer') {
            const img = imageByLayer.get(layer);
            if (img) {
                imageLayers.push({
                    name: layer.name,
                    image: img,
                    x: (layer.offsetx || 0) * scale,
                    y: (layer.offsety || 0) * scale,
                    opacity: layer.opacity ?? 1,
                    above: lname === 'above' || lname.startsWith('above') || isTruthy(lp.above)
                });
            }
        } else if (layer.type === 'tilelayer') {
            const data = decodeLayerData(layer, total);
            const isCollisionLayer = lname === 'collision' || isTruthy(lp.collision);
            for (let i = 0; i < total; i++) {
                const gid = data[i];
                if (!gid) continue;
                if (isCollisionLayer || tileCollides(gid)) solid[i] = 1;
            }
            if (!isCollisionLayer && layer.visible !== false) {
                layers.push({
                    name: layer.name,
                    data,
                    opacity: layer.opacity ?? 1,
                    above: lname === 'above' || lname.startsWith('above') || isTruthy(lp.above)
                });
            }
        } else if (layer.type === 'objectgroup') {
            (layer.objects || []).forEach(o => {
                const type = (o.type || o.class || '').trim().toLowerCase();
                if (!type) return;
                const props = toProps(o.properties);
                objects.push({
                    id: o.id,
                    name: o.name || '',
                    type,
                    x: o.x * scale,
                    y: o.y * scale,
                    w: (o.width || 0) * scale,
                    h: (o.height || 0) * scale,
                    isPoint: Boolean(o.point) || (!o.width && !o.height),
                    props
                });
                // 오브젝트 속성 blocks=true 면 그 사각형을 막힌 칸으로 만든다
                // precise=true 면 칸 단위가 아니라 픽셀 단위로 막는다 (통짜 그림 맵의 건물·나무 윤곽용)
                if (isTruthy(props.blocks) && isTruthy(props.precise) && o.width && o.height) {
                    blockRects.push({ x: o.x * scale, y: o.y * scale, w: o.width * scale, h: o.height * scale });
                } else if (isTruthy(props.blocks) && o.width && o.height) {
                    const x0 = Math.floor(o.x / raw.tilewidth);
                    const y0 = Math.floor(o.y / raw.tileheight);
                    const x1 = Math.ceil((o.x + o.width) / raw.tilewidth) - 1;
                    const y1 = Math.ceil((o.y + o.height) / raw.tileheight) - 1;
                    for (let y = Math.max(0, y0); y <= Math.min(rows - 1, y1); y++)
                        for (let x = Math.max(0, x0); x <= Math.min(cols - 1, x1); x++) solid[y * cols + x] = 1;
                }
            });
        }
    });

    const props = toProps(raw.properties);
    return {
        id,
        cols,
        rows,
        sourceTileSize: raw.tilewidth,
        props,
        displayName: String(props.displayName || id),
        layers,
        imageLayers,
        blockRects,
        solid,
        objects,
        resolveTile
    };
};

/**
 * 타일 레이어 그리기 (40px 칸 좌표계). above=false면 캐릭터 아래 레이어, true면 위 레이어.
 * c0~c1, r0~r1은 그릴 칸 범위(화면에 보이는 칸만 넘기면 됨).
 * Tiled 규칙대로 칸보다 큰 타일은 칸의 왼쪽 아래에 맞춰 그린다.
 */
export const drawTiledLayers = (
    ctx: CanvasRenderingContext2D,
    rt: TiledMapRuntime,
    above: boolean,
    c0 = 0,
    r0 = 0,
    c1 = rt.cols - 1,
    r1 = rt.rows - 1
): void => {
    const T = TILED_DRAW_TILE;
    const scale = T / rt.sourceTileSize;
    const cs = Math.max(0, c0);
    const rs = Math.max(0, r0);
    const ce = Math.min(rt.cols - 1, c1);
    const re = Math.min(rt.rows - 1, r1);
    // 통짜 배경 그림: 원본 크기 × (40 / 원본 칸 크기)로 그린다
    for (const il of rt.imageLayers) {
        if (il.above !== above) continue;
        ctx.globalAlpha = il.opacity;
        ctx.drawImage(il.image, il.x, il.y, il.image.naturalWidth * scale, il.image.naturalHeight * scale);
    }
    for (const layer of rt.layers) {
        if (layer.above !== above) continue;
        ctx.globalAlpha = layer.opacity;
        for (let r = rs; r <= re; r++) {
            for (let c = cs; c <= ce; c++) {
                const gid = layer.data[r * rt.cols + c];
                if (!gid) continue;
                const ref = rt.resolveTile(gid);
                if (!ref || ref.hidden || !ref.image.complete || ref.image.naturalWidth === 0) continue;
                const dw = ref.sw * scale;
                const dh = ref.sh * scale;
                ctx.drawImage(ref.image, ref.sx, ref.sy, ref.sw, ref.sh, c * T, r * T + T - dh, dw, dh);
            }
        }
    }
    ctx.globalAlpha = 1;
};

export const objectCenter = (o: TiledMapObject): { x: number; y: number } =>
    o.isPoint ? { x: o.x, y: o.y } : { x: o.x + o.w / 2, y: o.y + o.h / 2 };

/** 점(px,py)과 오브젝트 사이 거리 (사각형이면 가장 가까운 변까지) */
export const distanceToObject = (o: TiledMapObject, px: number, py: number): number => {
    if (o.isPoint) return Math.hypot(o.x - px, o.y - py);
    const dx = Math.max(o.x - px, 0, px - (o.x + o.w));
    const dy = Math.max(o.y - py, 0, py - (o.y + o.h));
    return Math.hypot(dx, dy);
};

export const pointInObject = (o: TiledMapObject, px: number, py: number): boolean =>
    !o.isPoint && px >= o.x && px <= o.x + o.w && py >= o.y && py <= o.y + o.h;
