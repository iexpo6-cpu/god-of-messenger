import React from 'react';

interface CanvasPlaceHintProps {
    /** 안내 문구. 바뀔 때마다 다시 잠깐 보여 준다 */
    text: string;
    /** 보여 주는 시간 (ms) */
    durationMs?: number;
    /** 대화창 등이 떠 있으면 숨긴다 */
    hidden?: boolean;
    className?: string;
    /** 세로 위치 (맵이 화면 맨 위부터 시작하면 위치 카드 아래로) */
    topClass?: string;
}

/**
 * 맵 캔버스 위 가운데에 조작 안내를 잠깐 띄운다.
 * 제목 카드에 안내 문장을 늘 붙여 두면 위쪽이 복잡해지므로, 장소가 바뀔 때만 보여 준다.
 */
export const CanvasPlaceHint: React.FC<CanvasPlaceHintProps> = ({ text, durationMs = 4500, hidden = false, className = '', topClass = 'top-2.5' }) => {
    const [visible, setVisible] = React.useState(true);
    React.useEffect(() => {
        setVisible(true);
        const t = window.setTimeout(() => setVisible(false), durationMs);
        return () => window.clearTimeout(t);
    }, [text, durationMs]);
    if (!visible || hidden || !text) return null;
    return (
        <div
            className={`absolute bottom-[244px] sm:bottom-auto ${topClass.split(' ').map(c => `sm:${c}`).join(' ')} left-1/2 -translate-x-1/2 z-20 pointer-events-none max-w-[80%] px-3 py-1.5 rounded-xl bg-[#070b16]/85 border border-cyan-500/30 text-[11px] text-cyan-100 font-semibold shadow-lg animate-in fade-in duration-300 text-center ${className}`}
        >
            {text}
        </div>
    );
};

export default CanvasPlaceHint;
