/**
 * 전투 카메라 연출. 평소 카메라 위에 '장면'을 잠깐 얹었다가 부드럽게 돌려놓는다.
 * 좌표는 전장 좌표, zoom 은 평소 배율에 곱하는 값이다.
 */
export interface CineShot { x: number; y: number; zoom: number; until: number }
export interface CineState { shot: CineShot | null; x: number; y: number; zoom: number; w: number; at: number }

export const newCine = (): CineState => ({ shot: null, x: 0, y: 0, zoom: 1, w: 0, at: 0 });

/** 한 프레임 진행. 새 장면이 끼어들어도 지금 자리에서 이어서 움직인다 */
export const stepCine = (c: CineState, now: number) => {
    const dt = Math.min(100, Math.max(0, now - c.at));
    c.at = now;
    if (c.shot && now >= c.shot.until) c.shot = null;
    if (c.shot) {
        const s = c.shot;
        const k = 1 - Math.exp(-dt / 95);
        if (c.w < 0.02) { c.x = s.x; c.y = s.y; c.zoom = s.zoom; }
        c.x += (s.x - c.x) * k;
        c.y += (s.y - c.y) * k;
        c.zoom += (s.zoom - c.zoom) * k;
        c.w = c.w > 0.995 ? 1 : c.w + (1 - c.w) * k;
    } else if (c.w > 0) {
        c.w *= Math.exp(-dt / 210);
        if (c.w < 0.004) c.w = 0;
    }
};

export const applyCine = (c: CineState, x: number, y: number, scale: number, settled = false) => {
    if (settled && c.shot) return { x: c.shot.x, y: c.shot.y, scale: scale * c.shot.zoom };
    if (c.w <= 0) return { x, y, scale };
    return { x: x + (c.x - x) * c.w, y: y + (c.y - y) * c.w, scale: scale * Math.pow(c.zoom, c.w) };
};

/** 두 자리가 함께 들어오는 배율. 멀리 떨어져 있으면 1보다 작아져 물러난다 */
export const fitPairZoom = (dx: number, dy: number, viewW: number, viewH: number, want: number) =>
    Math.max(0.6, Math.min(want, (viewW * 0.66) / Math.max(1, Math.abs(dx)), (viewH * 0.5) / Math.max(1, Math.abs(dy))));

const KEY = 'bg3_cinematic';
export const loadCinematic = () => {
    try {
        const v = localStorage.getItem(KEY);
        return v ? v === '1' : !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    } catch { return true; }
};
export const saveCinematic = (on: boolean) => { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* 이번 전투에는 적용된다 */ } };
