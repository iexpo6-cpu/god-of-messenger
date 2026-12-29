/**
 * 맵 캔버스를 뒤로 살짝 눕혀 2.5D처럼 보이게 한다.
 *
 * 맵 그림에는 건물이 이미 비스듬히 그려져 있어 세로로 누르면 찌그러진다. 그래서 다 그린 화면을
 * 원근으로 눕힌다. 기준점은 늘 화면 가운데라 걸어도 배경이 밀리지 않는다.
 * 눕히면 아래쪽 양옆이 조금 잘리므로, 주인공이 그 가장자리에 들어갈 때만 카메라처럼 옆으로 따라간다.
 */
const TILT_ON: boolean = false;
const DEGREES = 14;
const ANGLE = (DEGREES * Math.PI) / 180;
/** 보는 거리: 화면 높이의 몇 배에서 보는가. 작을수록 원근이 세다 */
const DISTANCE = 2.6;
const COS = Math.cos(ANGLE), SIN = Math.sin(ANGLE);
/** 눕힌 윗변이 화면 위 끝에 딱 닿는 배율 */
const SCALE = DISTANCE / (DISTANCE * COS - SIN);
/** 주인공이 화면 옆 끝에서 떨어져 있어야 하는 거리(px) */
const EDGE = 36;

interface Tilt { ox: number; w: number; h: number }
const tilts = new WeakMap<HTMLElement, Tilt>();

/** 그릴 때마다 부른다. focusX는 주인공의 화면 가로 위치(캔버스 px), 없으면 가운데 */
export const tiltMap = (canvas: HTMLCanvasElement | null, focusX?: number) => {
    // 눕힘은 모든 맵에서 끈다 (그림이 이미 비스듬히 그려져 있어 눕히면 어색하다)
    if (!canvas || !TILT_ON) return;
    const w = canvas.offsetWidth, h = canvas.offsetHeight;
    if (!w || !h) return;
    let ox = w / 2;
    if (focusX !== undefined && Number.isFinite(focusX)) {
        // 가운데를 기준으로 눕혔을 때 주인공이 옆 끝을 넘으면, 넘는 만큼만 기준점을 옮긴다
        const x = (focusX * w) / Math.max(1, canvas.width);
        const most = (x * SCALE - EDGE) / (SCALE - 1), least = (x * SCALE - w + EDGE) / (SCALE - 1);
        ox = Math.max(0, Math.min(w, Math.max(least, Math.min(most, ox))));
    }
    ox = Math.round(ox);
    const last = tilts.get(canvas);
    if (last && last.ox === ox && last.w === w && last.h === h) return;
    if (!last) {
        const box = canvas.parentElement;
        // 눕힌 아랫변이 메뉴나 옆 화면으로 삐져나오지 않게 한다
        if (box && getComputedStyle(box).overflowX === 'visible') box.style.overflow = 'hidden';
    }
    tilts.set(canvas, { ox, w, h });
    canvas.style.transformOrigin = `${ox}px 100%`;
    canvas.style.transform = `perspective(${Math.round(h * DISTANCE)}px) rotateX(${DEGREES}deg) scale(${SCALE.toFixed(4)})`;
};

/**
 * 누른 자리를 눕히기 전 좌표로 되돌리는 getBoundingClientRect.
 * clientX - left, clientY - top 이 캔버스에 그린 좌표가 된다.
 */
export const mapRect = (canvas: HTMLCanvasElement, at: { clientX: number; clientY: number }) => {
    const tilt = tilts.get(canvas), box = canvas.offsetParent as HTMLElement | null;
    if (!tilt || !box) return canvas.getBoundingClientRect();
    const { ox, w, h } = tilt, d = Math.round(h * DISTANCE);
    const outer = box.getBoundingClientRect();
    // 기준점(주인공 아래 화면 밑변)에서 잰 거리
    const x = at.clientX - (outer.left + box.clientLeft + canvas.offsetLeft + ox);
    const y = at.clientY - (outer.top + box.clientTop + canvas.offsetTop + h);
    const deep = (y * d) / (d * COS + y * SIN);
    const near = d / (d - deep * SIN);
    const localX = ox + x / (SCALE * near), localY = h + deep / SCALE;
    return { left: at.clientX - localX, top: at.clientY - localY, width: w, height: h };
};

/** 눕힘을 푼다 (벨트스크롤 시점으로 그리는 화면에서) */
export const untiltMap = (canvas: HTMLCanvasElement | null) => {
    if (!canvas || !tilts.has(canvas)) return;
    tilts.delete(canvas);
    canvas.style.transform = '';
    canvas.style.transformOrigin = '';
};
