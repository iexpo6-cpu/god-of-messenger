import React from 'react';

interface Props {
    variant: 'sports_field' | 'auditorium_stage';
    compact?: boolean;
}

const FLAG_COLORS = ['#ef4444', '#38bdf8', '#facc15', '#f8fafc', '#22c55e', '#a855f7'];

/**
 * 초급학교 시즌 이벤트 전용 배경:
 * - sports_field: 가을 하늘 + 만국기 + 청/백 본부 천막 + 학교 운동장 육상 트랙
 * - auditorium_stage: 붉은 벨벳 커튼 + 스포트라이트 + 원목 무대 마루 + 객석 실루엣
 */
const ElementaryBackdrop: React.FC<Props> = ({ variant, compact = false }) => {
    if (variant === 'sports_field') {
        return (
            <div className="absolute inset-0 overflow-hidden pointer-events-none select-none">
                {/* 맑은 가을 하늘 */}
                <div
                    className="absolute inset-0"
                    style={{
                        background: 'linear-gradient(180deg, #1e3a8a 0%, #3b82f6 32%, #93c5fd 52%, #15803d 52%, #166534 62%, #b45309 62%, #92400e 100%)'
                    }}
                />
                {/* 구름 & 멀리 보이는 교사 */}
                <div className="absolute top-[10%] left-[12%] w-24 h-6 rounded-full bg-white/35 blur-[2px]" />
                <div className="absolute top-[14%] right-[16%] w-32 h-7 rounded-full bg-white/30 blur-[2px]" />
                <div className="absolute top-[41%] left-1/2 -translate-x-1/2 w-[56%] h-[12%] bg-slate-200/80 border-t-4 border-rose-700/80 rounded-t-sm shadow-sm flex items-center justify-around px-4">
                    {Array.from({ length: 8 }).map((_, i) => (
                        <div key={i} className="w-2.5 h-3.5 bg-sky-900/60 rounded-[1px]" />
                    ))}
                </div>

                {/* 만국기 가랜드 */}
                <div className="absolute top-2 left-0 right-0 flex justify-around items-start px-2">
                    {Array.from({ length: compact ? 12 : 20 }).map((_, i) => (
                        <div
                            key={i}
                            className="w-0 h-0 border-l-[7px] border-r-[7px] border-t-[13px] border-l-transparent border-r-transparent drop-shadow"
                            style={{ borderTopColor: FLAG_COLORS[i % FLAG_COLORS.length], transform: `rotate(${(i % 3) * 4 - 4}deg)` }}
                        />
                    ))}
                </div>

                {/* 청군 / 백군 본부 천막 */}
                <div className="absolute top-[47%] left-[4%] w-16 sm:w-24 h-9 bg-sky-600/90 border-t-4 border-sky-200 rounded-t-md shadow-md flex items-center justify-center text-[9px] font-black text-white">
                    🔵 청군
                </div>
                <div className="absolute top-[47%] right-[4%] w-16 sm:w-24 h-9 bg-slate-100/90 border-t-4 border-slate-400 rounded-t-md shadow-md flex items-center justify-center text-[9px] font-black text-slate-800">
                    ⚪ 백군
                </div>

                {/* 운동장 모래 트랙 & 흰색 레인 라인 */}
                <div className="absolute top-[66%] left-[5%] right-[5%] h-[2px] bg-white/60" />
                <div className="absolute top-[74%] left-[3%] right-[3%] h-[2px] bg-white/50" />
                <div className="absolute top-[82%] left-[2%] right-[2%] h-[2px] bg-white/45" />
                <div className="absolute top-[62%] bottom-0 left-1/2 -translate-x-1/2 w-[3px] bg-white/50" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/25" />
            </div>
        );
    }

    return (
        <div className="absolute inset-0 overflow-hidden pointer-events-none select-none">
            {/* 어두운 강당 배경 */}
            <div
                className="absolute inset-0"
                style={{
                    background: 'linear-gradient(180deg, #090612 0%, #1e102f 58%, #451a03 60%, #78350f 86%, #0f172a 87%, #020617 100%)'
                }}
            />

            {/* 스포트라이트 원뿔 조명 */}
            <div
                className="absolute top-0 left-[30%] -translate-x-1/2 w-[45%] h-[76%] opacity-35"
                style={{
                    background: 'linear-gradient(180deg, rgba(254, 240, 138, 0.85) 0%, rgba(254, 240, 138, 0.05) 100%)',
                    clipPath: 'polygon(42% 0%, 58% 0%, 100% 100%, 0% 100%)'
                }}
            />
            <div
                className="absolute top-0 left-[68%] -translate-x-1/2 w-[45%] h-[76%] opacity-35"
                style={{
                    background: 'linear-gradient(180deg, rgba(233, 213, 255, 0.85) 0%, rgba(233, 213, 255, 0.05) 100%)',
                    clipPath: 'polygon(42% 0%, 58% 0%, 100% 100%, 0% 100%)'
                }}
            />

            {/* 좌/우 붉은 벨벳 커튼 */}
            <div
                className="absolute top-0 bottom-[14%] left-0 w-[14%] sm:w-[16%] shadow-2xl border-r-2 border-amber-400/40"
                style={{
                    background: 'repeating-linear-gradient(90deg, #7f1d1d 0px, #991b1b 10px, #450a0a 20px)'
                }}
            />
            <div
                className="absolute top-0 bottom-[14%] right-0 w-[14%] sm:w-[16%] shadow-2xl border-l-2 border-amber-400/40"
                style={{
                    background: 'repeating-linear-gradient(90deg, #450a0a 0px, #991b1b 10px, #7f1d1d 20px)'
                }}
            />
            {/* 상단 발란스(커튼 머리) */}
            <div
                className="absolute top-0 left-0 right-0 h-7 sm:h-9 border-b-2 border-amber-400/50 shadow-lg"
                style={{
                    background: 'repeating-linear-gradient(90deg, #7f1d1d 0px, #991b1b 18px, #450a0a 36px)'
                }}
            />

            {/* 원목 무대 마루 라인 + 풋라이트 */}
            <div className="absolute top-[60%] left-0 right-0 h-[1px] bg-amber-300/30" />
            <div className="absolute top-[70%] left-0 right-0 h-[1px] bg-black/30" />
            <div className="absolute top-[78%] left-0 right-0 h-[1px] bg-black/30" />
            <div className="absolute top-[85.5%] left-[12%] right-[12%] flex justify-between">
                {Array.from({ length: compact ? 6 : 10 }).map((_, i) => (
                    <div key={i} className="w-2 h-1.5 rounded-full bg-amber-300/80 shadow-[0_0_8px_#fcd34d]" />
                ))}
            </div>
        </div>
    );
};

export default ElementaryBackdrop;
