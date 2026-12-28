import React, { useEffect, useRef, useState } from 'react';

export interface HuntMapMark { x: number; y: number; color: string; kind: 'portal' | 'exit' | 'monster' }
export interface HuntMapState {
    worldW: number;
    worldH: number;
    ground: CanvasImageSource | null;
    /** 지금 화면에 보이는 범위 (월드 좌표) */
    view: { x: number; y: number; w: number; h: number };
    player: { x: number; y: number };
    marks: HuntMapMark[];
}

/** 확대된 사냥터에서 화면 밖 포탈·출구·몬스터를 찾는 작은 지도. 누르면 그 자리를 onPick으로 알린다. */
export const HuntMinimap: React.FC<{ read: () => HuntMapState; onPick?: (x: number, y: number) => void }> = ({ read, onPick }) => {
    const ref = useRef<HTMLCanvasElement | null>(null);
    const readRef = useRef(read);
    readRef.current = read;
    const [open, setOpen] = useState(true);

    useEffect(() => {
        if (!open) return;
        const draw = () => {
            const canvas = ref.current, ctx = canvas?.getContext('2d');
            if (!canvas || !ctx) return;
            const s = readRef.current();
            const w = 300, h = Math.round((300 * s.worldH) / s.worldW), k = w / s.worldW;
            if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
            ctx.fillStyle = '#1b2a1c';
            ctx.fillRect(0, 0, w, h);
            if (s.ground) ctx.drawImage(s.ground, 0, 0, w, h);
            ctx.fillStyle = 'rgba(7, 11, 22, 0.35)';
            ctx.fillRect(0, 0, w, h);
            const dot = (x: number, y: number, r: number, color: string) => {
                ctx.beginPath();
                ctx.arc(x * k, y * k, r, 0, Math.PI * 2);
                ctx.fillStyle = color;
                ctx.fill();
                ctx.lineWidth = 2;
                ctx.strokeStyle = 'rgba(7, 11, 22, 0.9)';
                ctx.stroke();
            };
            for (const m of s.marks) {
                if (m.kind !== 'exit') { dot(m.x, m.y, m.kind === 'portal' ? 8 : 4.5, m.color); continue; }
                ctx.fillStyle = m.color;
                ctx.fillRect(m.x * k - 14, Math.min(h - 9, m.y * k - 4), 28, 7);
            }
            ctx.lineWidth = 2;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
            ctx.strokeRect(s.view.x * k + 1, s.view.y * k + 1, s.view.w * k - 2, s.view.h * k - 2);
            dot(s.player.x, s.player.y, 7, '#fde047');
        };
        draw();
        const id = window.setInterval(draw, 150);
        return () => window.clearInterval(id);
    }, [open]);

    return (
        <div className="absolute bottom-3 right-3 z-20 flex flex-col items-end gap-1" data-hunt-minimap>
            <button type="button" onClick={() => setOpen(v => !v)} className="px-2 py-1 rounded-lg bg-[#070b16]/90 border border-amber-400/40 text-amber-200 text-[11px] font-bold">
                {open ? '지도 접기' : '지도'}
            </button>
            {open && (
                <canvas
                    ref={ref}
                    className="block w-[120px] sm:w-[170px] h-auto rounded-lg border border-amber-400/40 shadow-xl cursor-pointer"
                    onClick={e => {
                        const box = e.currentTarget.getBoundingClientRect(), s = readRef.current();
                        onPick?.(((e.clientX - box.left) / box.width) * s.worldW, ((e.clientY - box.top) / box.height) * s.worldH);
                    }}
                />
            )}
        </div>
    );
};
