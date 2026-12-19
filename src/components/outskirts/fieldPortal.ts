/**
 * 사냥터 포탈 그림: 신규 석조 아치 + 룬 제단 스프라이트에 티어별 색상을 입혀 렌더링.
 * 이미지 로딩 전에는 도형 기반 폴백 포탈을 표시합니다.
 */
import {
    getCachedCityAssetImage,
    getInteriorPropSpriteUrl,
    loadCityAssetImage,
} from '../../services/cityAssetManifest';

const PORTAL_BASE_FILE = 'hunting_portal_base';
const PORTAL_GLOW_FILE = 'hunting_portal_glow';

let portalAssetsRequested = false;
const ensurePortalAssets = (): [HTMLImageElement | null, HTMLImageElement | null] => {
    const baseUrl = getInteriorPropSpriteUrl(PORTAL_BASE_FILE);
    const glowUrl = getInteriorPropSpriteUrl(PORTAL_GLOW_FILE);
    if (!portalAssetsRequested) {
        portalAssetsRequested = true;
        loadCityAssetImage(baseUrl);
        loadCityAssetImage(glowUrl);
    }
    const baseImg = getCachedCityAssetImage(baseUrl);
    const glowImg = getCachedCityAssetImage(glowUrl);
    const baseReady = baseImg && baseImg.complete && baseImg.naturalWidth > 0 ? baseImg : null;
    const glowReady = glowImg && glowImg.complete && glowImg.naturalWidth > 0 ? glowImg : null;
    return [baseReady, glowReady];
};

const hexToRgb = (hex: string): [number, number, number] => {
    const h = hex.replace('#', '');
    const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.slice(0, 6);
    const n = parseInt(full, 16);
    if (Number.isNaN(n)) return [125, 211, 252];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const tintedPortalCache = new Map<string, HTMLCanvasElement>();

const getTintedPortalCanvas = (
    baseImg: HTMLImageElement,
    glowImg: HTMLImageElement,
    colorHex: string
): HTMLCanvasElement | null => {
    const key = colorHex.toLowerCase();
    const cached = tintedPortalCache.get(key);
    if (cached) return cached;

    const w = baseImg.naturalWidth;
    const h = baseImg.naturalHeight;
    if (!w || !h) return null;

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const cctx = canvas.getContext('2d');
    if (!cctx) return null;

    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = w;
    glowCanvas.height = h;
    const gctx = glowCanvas.getContext('2d');
    if (!gctx) return null;

    cctx.drawImage(baseImg, 0, 0, w, h);
    gctx.drawImage(glowImg, 0, 0, w, h);

    const baseData = cctx.getImageData(0, 0, w, h);
    const glowData = gctx.getImageData(0, 0, w, h);
    const bd = baseData.data;
    const gd = glowData.data;
    const [tr, tg, tb] = hexToRgb(colorHex);
    const cr = tr * 0.45 + 255 * 0.55;
    const cg = tg * 0.45 + 255 * 0.55;
    const cb = tb * 0.45 + 255 * 0.55;

    for (let i = 0; i < bd.length; i += 4) {
        const ga = gd[i + 3];
        if (ga === 0) continue;
        const gs = ga / 255;
        const core = gs > 0.72 ? (gs - 0.72) / 0.28 : 0;
        const coreMix = core * 0.75;
        const gr = tr * (1 - coreMix) + cr * coreMix;
        const gg = tg * (1 - coreMix) + cg * coreMix;
        const gb = tb * (1 - coreMix) + cb * coreMix;

        const keepBase = 1 - gs * 0.88;
        const addGlow = gs * 0.95;
        bd[i] = Math.min(255, bd[i] * keepBase + gr * addGlow);
        bd[i + 1] = Math.min(255, bd[i + 1] * keepBase + gg * addGlow);
        bd[i + 2] = Math.min(255, bd[i + 2] * keepBase + gb * addGlow);
    }

    cctx.putImageData(baseData, 0, 0);
    tintedPortalCache.set(key, canvas);
    return canvas;
};

const rgba = (rgb: [number, number, number], a: number) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
const mix = (rgb: [number, number, number], t: number): [number, number, number] =>
    [Math.round(rgb[0] + (255 - rgb[0]) * t), Math.round(rgb[1] + (255 - rgb[1]) * t), Math.round(rgb[2] + (255 - rgb[2]) * t)];

export interface FieldPortalOptions {
    /** 1 = 기본 크기 */
    scale?: number;
    /** 포탈마다 움직임이 다르게 보이도록 */
    seed?: number;
    /** 양옆 돌기둥 (폴백 전용) */
    pillars?: boolean;
}

/** (cx, cy): 제단 가운데 바닥 근처. 문은 그 위로 선다 */
export const drawFieldPortal = (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    colorHex: string,
    now: number,
    opts: FieldPortalOptions = {}
) => {
    const s = opts.scale ?? 1;
    const seed = opts.seed ?? 0;
    const rgb = hexToRgb(colorHex);
    const light = mix(rgb, 0.55);
    const t = now * 0.001 + seed * 1.7;
    const pulse = 0.75 + 0.25 * Math.sin(t * 2.4);

    const [baseImg, glowImg] = ensurePortalAssets();
    if (baseImg && glowImg) {
        const sprite = getTintedPortalCanvas(baseImg, glowImg, colorHex);
        if (sprite) {
            const dh = 78 * s;
            const dw = dh * (sprite.width / sprite.height);
            const dx = cx - dw / 2;
            const dy = cy + 26 * s - dh;
            const baseY = cy + 12 * s;

            ctx.save();
            // 바닥에 번지는 티어 색상 빛
            ctx.globalCompositeOperation = 'lighter';
            const floor = ctx.createRadialGradient(cx, baseY, 2, cx, baseY, 38 * s);
            floor.addColorStop(0, rgba(rgb, 0.32 * pulse));
            floor.addColorStop(1, rgba(rgb, 0));
            ctx.fillStyle = floor;
            ctx.beginPath();
            ctx.ellipse(cx, baseY, 38 * s, 16 * s, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalCompositeOperation = 'source-over';

            // 틴팅된 포탈 스프라이트
            ctx.drawImage(sprite, dx, dy, dw, dh);

            // 위로 떠오르는 빛 알갱이
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 6; i++) {
                const period = 2.2 + (i % 3) * 0.5;
                const ph = ((t + i * 0.73) % period) / period;
                const ox = Math.sin(i * 2.3 + seed) * 14 * s + Math.sin(t * 1.5 + i) * 2 * s;
                const x = cx + ox;
                const y = baseY - ph * 50 * s;
                const a = Math.sin(ph * Math.PI) * 0.85;
                ctx.fillStyle = rgba(light, a);
                ctx.beginPath();
                ctx.arc(x, y, (1.1 + (i % 2) * 0.5) * s, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
            return;
        }
    }

    const baseY = cy + 12 * s;   // 제단 중심
    const gateY = cy - 10 * s;   // 문 중심
    const gRx = 14 * s;
    const gRy = 21 * s;

    ctx.save();

    // 바닥에 번지는 빛
    ctx.globalCompositeOperation = 'lighter';
    const floor = ctx.createRadialGradient(cx, baseY, 2, cx, baseY, 40 * s);
    floor.addColorStop(0, rgba(rgb, 0.38 * pulse));
    floor.addColorStop(1, rgba(rgb, 0));
    ctx.fillStyle = floor;
    ctx.beginPath();
    ctx.ellipse(cx, baseY, 40 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    // 돌 제단 (옆면 → 윗면)
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(cx, baseY + 5 * s, 27 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f4652';
    ctx.beginPath();
    ctx.ellipse(cx, baseY + 3 * s, 25 * s, 9.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    const top = ctx.createLinearGradient(cx, baseY - 9 * s, cx, baseY + 9 * s);
    top.addColorStop(0, '#8b93a1');
    top.addColorStop(1, '#5b6370');
    ctx.fillStyle = top;
    ctx.beginPath();
    ctx.ellipse(cx, baseY, 25 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // 안쪽 마법진 홈
    ctx.strokeStyle = rgba(rgb, 0.55 + 0.3 * pulse);
    ctx.lineWidth = 1.2 * s;
    ctx.beginPath();
    ctx.ellipse(cx, baseY, 18 * s, 6.3 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.save();
    ctx.translate(cx, baseY);
    ctx.scale(1, 0.35);
    ctx.rotate(t * 0.6);
    ctx.setLineDash([4 * s, 5 * s]);
    ctx.strokeStyle = rgba(light, 0.6);
    ctx.beginPath();
    ctx.arc(0, 0, 13 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 둘레 룬석 8개 (차례로 빛남)
    for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8 + Math.PI / 8;
        const rx = cx + Math.cos(a) * 22 * s;
        const ry = baseY + Math.sin(a) * 7.8 * s;
        const glow = 0.35 + 0.65 * Math.max(0, Math.sin(t * 2 - i * 0.8));
        ctx.fillStyle = '#2b313b';
        ctx.fillRect(rx - 2 * s, ry - 2.5 * s, 4 * s, 4 * s);
        ctx.fillStyle = rgba(light, glow);
        ctx.fillRect(rx - 1 * s, ry - 1.5 * s, 2 * s, 2 * s);
    }

    // 양옆 돌기둥 (뒤쪽)
    if (opts.pillars !== false) {
        for (const side of [-1, 1]) {
            const px = cx + side * (gRx + 7 * s);
            const pTop = gateY - gRy * 0.75;
            const pBot = baseY - 1 * s;
            const pw = 5 * s;
            const pg = ctx.createLinearGradient(px - pw, 0, px + pw, 0);
            pg.addColorStop(0, side < 0 ? '#9aa3b0' : '#5b6370');
            pg.addColorStop(1, side < 0 ? '#5b6370' : '#3f4652');
            ctx.fillStyle = pg;
            ctx.beginPath();
            ctx.moveTo(px - pw, pBot);
            ctx.lineTo(px - pw * 0.8, pTop + 4 * s);
            ctx.lineTo(px, pTop);
            ctx.lineTo(px + pw * 0.8, pTop + 4 * s);
            ctx.lineTo(px + pw, pBot);
            ctx.closePath();
            ctx.fill();
            // 기둥 룬
            ctx.fillStyle = rgba(light, 0.5 + 0.5 * pulse);
            ctx.fillRect(px - 1 * s, pTop + 9 * s, 2 * s, 5 * s);
            ctx.fillRect(px - 1 * s, pTop + 17 * s, 2 * s, 2 * s);
        }
    }

    // 문 바깥 후광
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(cx, gateY, gRx * 0.6, cx, gateY, gRy * 1.5);
    halo.addColorStop(0, rgba(rgb, 0.45 * pulse));
    halo.addColorStop(1, rgba(rgb, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.ellipse(cx, gateY, gRx * 1.9, gRy * 1.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    // 문 안쪽: 어두운 중심 → 색 → 밝은 가장자리
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, gateY, gRx, gRy, 0, 0, Math.PI * 2);
    ctx.clip();
    const core = ctx.createRadialGradient(cx, gateY, 1, cx, gateY, gRy);
    core.addColorStop(0, '#0b1020');
    core.addColorStop(0.45, rgba(rgb, 0.85));
    core.addColorStop(1, rgba(light, 0.95));
    ctx.fillStyle = core;
    ctx.fillRect(cx - gRx, gateY - gRy, gRx * 2, gRy * 2);
    // 소용돌이 나선 3가닥
    ctx.translate(cx, gateY);
    ctx.scale(gRx / gRy, 1);
    ctx.globalCompositeOperation = 'lighter';
    for (let arm = 0; arm < 3; arm++) {
        const base = t * 2.2 + (Math.PI * 2 * arm) / 3;
        ctx.strokeStyle = rgba(light, 0.55);
        ctx.lineWidth = 2.2 * s;
        ctx.beginPath();
        for (let k = 0; k <= 22; k++) {
            const f = k / 22;
            const ang = base + f * 4.2;
            const r = gRy * (0.08 + f * 0.92);
            const x = Math.cos(ang) * r;
            const y = Math.sin(ang) * r;
            if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
    }
    // 중심 반짝임
    const spark = ctx.createRadialGradient(0, 0, 0, 0, 0, gRy * 0.35);
    spark.addColorStop(0, `rgba(255,255,255,${0.55 * pulse})`);
    spark.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = spark;
    ctx.beginPath();
    ctx.arc(0, 0, gRy * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 문 테두리 (빛나는 고리)
    ctx.save();
    ctx.shadowColor = rgba(rgb, 0.9);
    ctx.shadowBlur = 10 * s * pulse;
    ctx.strokeStyle = rgba(light, 0.95);
    ctx.lineWidth = 2.6 * s;
    ctx.beginPath();
    ctx.ellipse(cx, gateY, gRx, gRy, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1 * s;
    ctx.beginPath();
    ctx.ellipse(cx, gateY, gRx - 1.5 * s, gRy - 1.5 * s, 0, Math.PI * 1.1, Math.PI * 1.55);
    ctx.stroke();

    // 떠오르는 빛 알갱이
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
        const period = 2.2 + (i % 3) * 0.5;
        const ph = ((t + i * 0.73) % period) / period;
        const ox = Math.sin(i * 2.3 + seed) * 18 * s + Math.sin(t * 1.5 + i) * 2 * s;
        const x = cx + ox;
        const y = baseY - ph * 52 * s;
        const a = Math.sin(ph * Math.PI) * 0.9;
        ctx.fillStyle = rgba(light, a);
        ctx.beginPath();
        ctx.arc(x, y, (1.1 + (i % 2) * 0.6) * s, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
};
