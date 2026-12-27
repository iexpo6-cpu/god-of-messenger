/** 순간이동으로 뒤처진 동료가 벽을 돌아 걸어오는 길 (격자 A*). 길을 못 찾으면 빈 배열. */
const CELL = 16;
const LIMIT = 3000;
const STEPS: [number, number, number][] = [
    [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
    [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]
];

type Point = { x: number; y: number };
type Node = { cx: number; cy: number; g: number; f: number; prev: Node | null };

export const findWalkPath = (from: Point, to: Point, blocked: (x: number, y: number) => boolean): Point[] => {
    const goalX = Math.round((to.x - from.x) / CELL);
    const goalY = Math.round((to.y - from.y) / CELL);
    const open = (cx: number, cy: number) => !blocked(from.x + cx * CELL, from.y + cy * CELL);
    const h = (cx: number, cy: number) => Math.hypot(goalX - cx, goalY - cy);
    const start: Node = { cx: 0, cy: 0, g: 0, f: h(0, 0), prev: null };
    const queue: Node[] = [start];
    const best = new Map<string, number>([['0,0', 0]]);

    for (let visited = 0; queue.length && visited < LIMIT; visited++) {
        let at = 0;
        for (let i = 1; i < queue.length; i++) if (queue[i].f < queue[at].f) at = i;
        const node = queue.splice(at, 1)[0];
        if (Math.abs(node.cx - goalX) <= 1 && Math.abs(node.cy - goalY) <= 1) {
            const path: Point[] = [{ x: to.x, y: to.y }];
            for (let n: Node | null = node; n && n.prev; n = n.prev) {
                path.unshift({ x: from.x + n.cx * CELL, y: from.y + n.cy * CELL });
            }
            return path;
        }
        for (const [dx, dy, cost] of STEPS) {
            const cx = node.cx + dx, cy = node.cy + dy;
            // 대각선은 모서리를 뚫지 않을 때만
            if (dx && dy && (!open(node.cx + dx, node.cy) || !open(node.cx, node.cy + dy))) continue;
            if (!open(cx, cy)) continue;
            const g = node.g + cost;
            const key = `${cx},${cy}`;
            if (g >= (best.get(key) ?? Infinity)) continue;
            best.set(key, g);
            queue.push({ cx, cy, g, f: g + h(cx, cy), prev: node });
        }
    }
    return [];
};
