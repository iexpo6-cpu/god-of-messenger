/**
 * 전장을 비스듬히 내려다보는 시점. 전투 규칙의 좌표는 그대로 두고 그릴 때만
 * 바닥을 세로로 누르고, 인물·나무·효과는 그 자리에 똑바로 세운다.
 */
/** 바닥의 세로 비율. 1 이면 위에서 똑바로 본 예전 시점 */
export const TILT = 0.62;
/** 카메라를 가장 눕혔을 때와 세웠을 때 */
export const TILT_MIN = 0.4;
export const TILT_MAX = 0.95;
/** 인물·일반 몬스터·장애물을 키우는 배율 (보스는 원래 크다) */
export const BODY_SCALE = 1.7;
export const MONSTER_SCALE = 1.35;
export const PROP_SCALE = 1.25;
/** 발끝은 좌표보다 이만큼 아래에 그려져 있다 */
export const FOOT = 14;
/** 맞는 효과를 바닥이 아니라 몸 높이로 올리는 양 */
export const FX_LIFT = 20;
export const TEXT_LIFT = 46;

/**
 * 바닥 좌표계(가로 1, 세로 tilt) 안에서 (x, y) 자리에 세워 그린다.
 * @param foot 좌표에서 발끝까지의 거리. 발끝이 제자리에 놓이게 한다
 * @param lift 화면 위로 올리는 양
 */
export const standAt = (ctx: CanvasRenderingContext2D, x: number, y: number, tilt: number, k: number, draw: () => void, foot = 0, lift = 0) => {
    ctx.save();
    enterStand(ctx, x, y, tilt, k, foot, lift);
    draw();
    ctx.restore();
};

export const enterStand = (ctx: CanvasRenderingContext2D, x: number, y: number, tilt: number, k: number, foot = 0, lift = 0) => {
    ctx.translate(x, y + foot * (tilt < 1 ? 0.5 : 1) - lift / tilt);
    ctx.scale(k, k / tilt);
    ctx.translate(-x, -(y + foot));
};

const KEY = 'bg3_tilt_view';
export const loadTilt = () => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } };
export const saveTilt = (on: boolean) => { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* 저장이 막혀도 이번 전투에는 적용된다 */ } };

const ANGLE_KEY = 'bg3_tilt_angle';
export const loadTiltAngle = () => { try { const v = Number(localStorage.getItem(ANGLE_KEY)); return v >= TILT_MIN && v <= TILT_MAX ? v : TILT; } catch { return TILT; } };
export const saveTiltAngle = (v: number) => { try { localStorage.setItem(ANGLE_KEY, v.toFixed(3)); } catch { /* 이번 전투에는 적용된다 */ } };

interface SlimBar { x: number; y: number; w: number; hp: number; mp?: number; shield: number; ally: boolean; boss: boolean; pips?: { left: number; max: number; broken: boolean } }

/** HP·보호막·MP·신력 실드를 가는 막대 하나로 */
export const drawSlimBar = (ctx: CanvasRenderingContext2D, b: SlimBar) => {
    const h = b.boss ? 7 : 5;
    const left = b.x - b.w / 2;
    const total = h + (b.mp === undefined ? 0 : 3);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.82)';
    ctx.beginPath();
    ctx.roundRect(left - 1.5, b.y - 1.5, b.w + 3, total + 3, 3);
    ctx.fill();
    ctx.fillStyle = b.ally ? '#22c55e' : b.boss ? '#e11d48' : '#ef4444';
    ctx.fillRect(left, b.y, b.w * b.hp, h);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(left, b.y, b.w * b.hp, h * 0.4);
    if (b.shield > 0) {
        ctx.fillStyle = 'rgba(125, 211, 252, 0.9)';
        ctx.fillRect(left, b.y, b.w * Math.min(1, b.shield), 1.8);
    }
    if (b.mp !== undefined) {
        ctx.fillStyle = '#3b82f6';
        ctx.fillRect(left, b.y + h + 1, b.w * b.mp, 2);
    }
    if (!b.pips || b.pips.max <= 0) return;
    // 신력 실드는 막대 아래의 작은 마름모. 많으면 한 줄에 들어가게 좁힌다
    const gap = Math.min(7, b.w / b.pips.max);
    const py = b.y + total + 6;
    for (let i = 0; i < b.pips.max; i++) {
        const px = b.x + (i - (b.pips.max - 1) / 2) * gap;
        const r = Math.min(2.6, gap * 0.4);
        ctx.fillStyle = b.pips.broken ? '#f87171' : i < b.pips.left ? (b.ally ? '#7dd3fc' : '#fbbf24') : 'rgba(15, 23, 42, 0.8)';
        ctx.beginPath();
        ctx.moveTo(px, py - r);
        ctx.lineTo(px + r, py);
        ctx.lineTo(px, py + r);
        ctx.lineTo(px - r, py);
        ctx.closePath();
        ctx.fill();
    }
};
