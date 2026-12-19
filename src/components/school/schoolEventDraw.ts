/**
 * 학교 행사 캔버스(운동회·학예회) 공용 그리기 도우미
 */
import { DIRECTION_ROW_MAP, getCachedRpgSpriteImage, SpriteDirection } from '../../services/rpgSpriteManifest';

export const drawChar = (
    ctx: CanvasRenderingContext2D,
    url: string,
    x: number,
    y: number,
    dir: SpriteDirection,
    frame: number,
    opts: { scale?: number; band?: string; alpha?: number; lift?: number; shadow?: boolean; flash?: boolean } = {}
) => {
    const s = opts.scale ?? 1;
    const lift = opts.lift ?? 0;
    ctx.save();
    if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
    if (opts.shadow !== false) {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(x, y, 13 * s, 5 * s, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    const top = y - 44 * s - lift;
    const img = url ? getCachedRpgSpriteImage(url) : null;
    if (img && img.naturalWidth > 0) {
        const fw = Math.floor(img.naturalWidth / 3);
        const fh = Math.floor(img.naturalHeight / 4);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, frame * fw, (DIRECTION_ROW_MAP[dir] ?? 0) * fh, fw, fh, x - 20 * s, top, 40 * s, 44 * s);
    } else {
        ctx.fillStyle = '#fcd34d';
        ctx.beginPath();
        ctx.arc(x, top + 26 * s, 11 * s, 0, Math.PI * 2);
        ctx.fill();
    }
    if (opts.flash) {
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = 'rgba(239,68,68,0.45)';
        ctx.fillRect(x - 20 * s, top, 40 * s, 44 * s);
        ctx.globalCompositeOperation = 'source-over';
    }
    if (opts.band) {
        // 머리띠 + 뒤로 날리는 끈
        const by = top + 10 * s;
        ctx.fillStyle = opts.band;
        ctx.strokeStyle = 'rgba(15,23,42,0.55)';
        ctx.lineWidth = 1;
        ctx.fillRect(x - 9 * s, by, 18 * s, 3.5 * s);
        ctx.strokeRect(x - 9 * s, by, 18 * s, 3.5 * s);
        const tail = dir === 'left' ? 1 : -1;
        const wave = Math.sin(performance.now() * 0.012 + x) * 2 * s;
        ctx.beginPath();
        ctx.moveTo(x + tail * 8 * s, by + 1 * s);
        ctx.lineTo(x + tail * 17 * s, by + 3 * s + wave);
        ctx.lineTo(x + tail * 15 * s, by + 6 * s + wave);
        ctx.closePath();
        ctx.fill();
    }
    ctx.restore();
};

export const walkFrame = (moving: boolean, t: number) => (moving ? [0, 1, 2, 1][Math.floor(t * 8) % 4] : 1);

export const drawLabel = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, bg: string, fg = '#fff') => {
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(text).width + 10;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 11, w, 15, 4);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.fillText(text, x, y);
};

export type Particle = { x: number; y: number; vx: number; vy: number; c: string; life: number; size: number; gravity?: number };
export type Popup = { x: number; y: number; text: string; c: string; life: number; size?: number };

export const spawnBurst = (list: Particle[], x: number, y: number, n: number, colors: string[], power = 1) => {
    for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (80 + Math.random() * 180) * power;
        list.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120 * power, c: colors[i % colors.length], life: 1 + Math.random() * 0.8, size: 2.5 + Math.random() * 2.5 });
    }
};

/** 색종이·글자 갱신 + 그리기 */
export const stepEffects = (ctx: CanvasRenderingContext2D, ps: Particle[], pp: Popup[], dt: number) => {
    for (let i = ps.length - 1; i >= 0; i--) {
        const q = ps[i];
        q.life -= dt;
        if (q.life <= 0) { ps.splice(i, 1); continue; }
        q.vy += (q.gravity ?? 320) * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        ctx.globalAlpha = Math.min(1, q.life);
        ctx.fillStyle = q.c;
        ctx.fillRect(q.x, q.y, q.size, q.size * 0.6);
    }
    ctx.globalAlpha = 1;
    for (let i = pp.length - 1; i >= 0; i--) {
        const q = pp[i];
        q.life -= dt;
        if (q.life <= 0) { pp.splice(i, 1); continue; }
        q.y -= 26 * dt;
        ctx.globalAlpha = Math.min(1, q.life * 1.5);
        ctx.font = `bold ${q.size ?? 14}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(15,23,42,0.9)';
        ctx.strokeText(q.text, q.x, q.y);
        ctx.fillStyle = q.c;
        ctx.fillText(q.text, q.x, q.y);
    }
    ctx.globalAlpha = 1;
};

const schoolBgCache = new Map<string, HTMLImageElement | 'loading' | 'error'>();

/** 학교 이벤트 에셋 이미지를 로드·캐싱해 반환한다. 준비 전이면 null */
export const getSchoolEventAsset = (fileName: string): HTMLImageElement | null => {
    const base = (import.meta as any).env?.BASE_URL || './';
    const url = `${base.endsWith('/') ? base : `${base}/`}assets/visuals/school_events/${fileName}`;
    let entry = schoolBgCache.get(url);
    if (!entry) {
        schoolBgCache.set(url, 'loading');
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => schoolBgCache.set(url, img);
        img.onerror = () => schoolBgCache.set(url, 'error');
        img.src = url;
        return null;
    }
    if (entry === 'loading' || entry === 'error' || !entry.complete || entry.naturalWidth === 0) {
        return null;
    }
    return entry;
};

/** 학교 이벤트 2.5D 배경 일러스트를 로드하고 cover 스케일로 그린다. 준비 전이면 false 반환 */
export const drawSchoolEventBg = (
    ctx: CanvasRenderingContext2D,
    fileName: string,
    w: number,
    h: number
): boolean => {
    const img = getSchoolEventAsset(fileName);
    if (!img) return false;
    const cover = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * cover;
    const dh = img.naturalHeight * cover;
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    return true;
};
