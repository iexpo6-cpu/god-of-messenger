import React, { useEffect, useRef, useState } from 'react';
import { DIRECTION_ROW_MAP, loadRpgSpriteImage, SpriteDirection } from '../../services/rpgSpriteManifest';

interface Props {
    url: string;
    size?: number;
    /** 방향 버튼 표시 여부 */
    showDirections?: boolean;
}

/** 3x4 스프라이트 시트를 걷는 모습으로 미리 보여 주는 작은 캔버스 (색 교체·LPC 합성 주소도 지원) */
const SpriteSheetPreview: React.FC<Props> = ({ url, size = 96, showDirections = true }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [img, setImg] = useState<HTMLImageElement | null>(null);
    const [dir, setDir] = useState<SpriteDirection>('down');

    useEffect(() => {
        let alive = true;
        if (!url) {
            setImg(null);
            return;
        }
        loadRpgSpriteImage(url).then(i => {
            if (alive) setImg(i);
        });
        return () => {
            alive = false;
        };
    }, [url]);

    useEffect(() => {
        let raf = 0;
        const frames = [0, 1, 2, 1];
        const loop = (now: number) => {
            const canvas = canvasRef.current;
            const ctx = canvas?.getContext('2d');
            if (canvas && ctx) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                ctx.imageSmoothingEnabled = false;
                if (img && img.complete && img.naturalWidth > 0) {
                    const fw = img.naturalWidth / 3;
                    const fh = img.naturalHeight / 4;
                    const col = frames[Math.floor(now / 220) % frames.length];
                    const row = DIRECTION_ROW_MAP[dir] ?? 0;
                    ctx.drawImage(img, col * fw, row * fh, fw, fh, 0, 0, canvas.width, canvas.height);
                }
            }
            raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(raf);
    }, [img, dir]);

    return (
        <div className="flex flex-col items-center gap-1">
            <canvas
                ref={canvasRef}
                width={size}
                height={size}
                style={{ width: size, height: size, imageRendering: 'pixelated' }}
                className="rounded-xl bg-[#0c1324] border border-amber-200/15"
            />
            {showDirections && (
                <div className="flex items-center gap-1">
                    {(['down', 'left', 'right', 'up'] as SpriteDirection[]).map(d => (
                        <button
                            key={d}
                            type="button"
                            onClick={() => setDir(d)}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                                dir === d ? 'bg-purple-600 border-purple-400 text-white' : 'bg-[#0c1324] border-amber-200/15 text-slate-400'
                            }`}
                        >
                            {d === 'down' ? '앞' : d === 'left' ? '좌' : d === 'right' ? '우' : '뒤'}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

export default SpriteSheetPreview;
