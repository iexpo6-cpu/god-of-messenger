/**
 * 캠퍼스 NPC의 산책: 잠깐 서 있다가 근처 한 곳을 골라 걸어가고 다시 쉰다.
 * 좌표는 타일 단위
 */
import type { SpriteDirection } from './rpgSpriteManifest';

export interface Stroller {
    tx: number;
    ty: number;
    homeTx: number;
    homeTy: number;
    patrolRadius: number;
    dir: SpriteDirection;
    walkFrame?: number;
    animT?: number;
    goal?: { x: number; y: number } | null;
    rest?: number;
    faceLeft?: boolean;
}

const SPEED = 1.1; // 타일/초
const STEP_S = 0.16;
const CYCLE = [0, 1, 2, 1]; // 1이 서 있는 칸

const stand = (n: Stroller) => {
    n.goal = null;
    n.walkFrame = 1;
    n.animT = 0;
};

/** 바라볼 방향. 대각선에서 좌우·상하가 번갈아 바뀌지 않게 지금 방향을 조금 우대한다 */
export const faceToward = (n: Stroller, dx: number, dy: number) => {
    const sideways = n.dir === 'left' || n.dir === 'right';
    const byX = Math.abs(dx) * (sideways ? 1.25 : 0.8) > Math.abs(dy);
    n.dir = byX ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    if (Math.abs(dx) > 0.05) n.faceLeft = dx < 0;
};

/** 멈춰 세운다 (말을 걸 만큼 가까울 때). 다시 걷기까지 잠깐 뜸을 들인다 */
export const haltStroll = (n: Stroller) => {
    stand(n);
    n.rest = Math.max(n.rest ?? 0, 0.8);
};

export const stepStroll = (n: Stroller, dt: number, blocked?: (tx: number, ty: number) => boolean) => {
    if (!n.goal) {
        n.walkFrame = 1;
        // 처음에는 제각각 출발한다
        n.rest = (n.rest ?? Math.random() * 3) - dt;
        if (n.rest > 0) return;
        const ang = Math.random() * Math.PI * 2;
        const far = n.patrolRadius * (0.35 + Math.random() * 0.65);
        const x = n.homeTx + Math.cos(ang) * far;
        const y = n.homeTy + Math.sin(ang) * far * 0.7;
        if (Math.hypot(x - n.tx, y - n.ty) < 0.5 || blocked?.(x, y)) {
            n.rest = 0.3;
            return;
        }
        n.goal = { x, y };
        faceToward(n, x - n.tx, y - n.ty);
    }
    const dx = n.goal.x - n.tx;
    const dy = n.goal.y - n.ty;
    const left = Math.hypot(dx, dy);
    const move = SPEED * dt;
    const nx = left <= move ? n.goal.x : n.tx + (dx / left) * move;
    const ny = left <= move ? n.goal.y : n.ty + (dy / left) * move;
    if (blocked?.(nx, ny)) {
        stand(n);
        n.rest = 1;
        return;
    }
    n.tx = nx;
    n.ty = ny;
    if (left <= move) {
        stand(n);
        n.rest = 1.5 + Math.random() * 3;
        return;
    }
    n.animT = (n.animT ?? 0) + dt;
    n.walkFrame = CYCLE[Math.floor(n.animT / STEP_S) % CYCLE.length];
};
