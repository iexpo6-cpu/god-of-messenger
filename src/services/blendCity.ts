/**
 * 블렌더로 배치하고 제미나이로 색을 입힌 도시 그림 (시험용: 주소에 blend=1 을 붙였을 때만).
 * 그림이 처음부터 벨트스크롤 시점(바닥 0.6배, 건물은 정면)이라 다시 세울 필요가 없고,
 * 블렌더가 함께 만든 밑단 그림(R<<8|G = 물체 밑단의 월드 y, 바닥은 0)으로 앞뒤를 가린다.
 */
import type { BeltMap } from './beltView';

export interface BlendCityArt {
    /** public/ 기준 경로 */
    image: string;
    base: string;
    /** 바닥 윗변보다 위로 솟은 높이 (월드 px) */
    rise: number;
    /** 카메라 배율 (클수록 인물이 크게 보인다) */
    zoom: number;
}

const blendParam = (): string | null =>
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('blend') : null;

/** 1 = 한 장으로 그린 그림, 6 = 여섯 조각으로 그려 이어 붙인 그림 */
export const isBlendTest = (): boolean => blendParam() === '1' || blendParam() === '6';
export const isBlendSix = (): boolean => blendParam() === '6';

let cached: { key: string; map: BeltMap } | null = null;

export const getBlendBelt = (img: HTMLImageElement | null, base: HTMLImageElement | null, rise: number, worldW: number, worldH: number): BeltMap | null => {
    if (!img?.complete || !base?.complete || !img.naturalWidth || !base.naturalWidth) return null;
    if (cached?.key === img.src) return cached.map;
    const w = img.naturalWidth, outH = img.naturalHeight, k = worldW / w, h = Math.round(worldH / k);
    const read = (src: HTMLImageElement) => {
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = outH;
        const g = canvas.getContext('2d', { willReadFrequently: true });
        if (!g) return null;
        g.imageSmoothingEnabled = false;
        g.drawImage(src, 0, 0, w, outH);
        return { canvas, data: g.getImageData(0, 0, w, outH).data };
    };
    const art = read(img), depth = read(base);
    if (!art || !depth) return null;
    const outBase = new Float32Array(w * outH);
    for (let i = 0; i < outBase.length; i++) outBase[i] = ((depth.data[i * 4] << 8) | depth.data[i * 4 + 1]) / k;
    cached = { key: img.src, map: { canvas: art.canvas, pixels: art.data, outBase, srcBase: new Float32Array(w * h), w, h, outH, rise: rise / k } };
    return cached.map;
};
