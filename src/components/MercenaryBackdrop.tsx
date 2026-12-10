/**
 * 용병 장면 전용 배경 — 주점 · 용병단 본부 · 연무장 · 거리 · 뒷골목 · 가도.
 * 그림은 모두 16:9이고 아래 약 26%가 빈 바닥이다. 화면을 덮되 아래쪽에 맞춰 붙여서
 * 인물의 발(화면 아래에서 약 165px)이 늘 바닥 위에 놓이게 한다.
 */
import React from 'react';

export type MercBackdropVariant = 'merc_tavern' | 'merc_hq' | 'merc_yard' | 'merc_street' | 'merc_alley' | 'merc_road';

const rawBase = (import.meta as any).env?.BASE_URL || './';
const VISUALS = `${rawBase.endsWith('/') ? rawBase : `${rawBase}/`}assets/visuals/`;

/** 불빛이 일렁이는 자리 (그림 기준 %, 크기는 그림 너비 기준 %) */
const GLOWS: Record<MercBackdropVariant, { x: number; y: number; size: number }[]> = {
    merc_tavern: [{ x: 14, y: 63, size: 22 }, { x: 26, y: 23, size: 14 }, { x: 74, y: 23, size: 14 }],
    merc_hq: [{ x: 5, y: 35, size: 13 }, { x: 39, y: 39, size: 11 }, { x: 61, y: 39, size: 11 }, { x: 95, y: 35, size: 13 }],
    merc_yard: [],
    merc_street: [{ x: 43.5, y: 59, size: 11 }, { x: 56.5, y: 59, size: 11 }],
    merc_alley: [{ x: 36, y: 41, size: 16 }, { x: 95, y: 47, size: 14 }],
    merc_road: [{ x: 38.5, y: 47, size: 9 }, { x: 61, y: 46, size: 9 }],
};

const MercenaryBackdrop: React.FC<{ variant: MercBackdropVariant }> = ({ variant }) => (
    <div className="absolute inset-0 overflow-hidden pointer-events-none select-none bg-[#0b0d14]">
        {/* 화면을 덮는 16:9 판: 가로가 모자라면 양옆을, 세로가 모자라면 위쪽을 잘라 낸다 */}
        <div
            className="absolute bottom-0 left-1/2 -translate-x-1/2"
            style={{ width: 'max(100%, 177.78vh)', aspectRatio: '16 / 9' }}
        >
            <img src={`${VISUALS}scene_${variant}.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full" />
            {GLOWS[variant].map((g, i) => (
                <div
                    key={i}
                    className="absolute aspect-square -translate-x-1/2 -translate-y-1/2 animate-pulse"
                    style={{
                        left: `${g.x}%`,
                        top: `${g.y}%`,
                        width: `${g.size}%`,
                        background: 'radial-gradient(circle, rgba(255,180,90,0.34), rgba(255,150,60,0) 68%)',
                        animationDelay: `${i * 0.45}s`,
                    }}
                />
            ))}
        </div>
        {/* 대사창 뒤를 살짝 눌러 인물과 글이 도드라지게 */}
        <div className="absolute inset-x-0 bottom-0 h-[170px] bg-gradient-to-t from-black/55 to-transparent" />
    </div>
);

export default MercenaryBackdrop;
