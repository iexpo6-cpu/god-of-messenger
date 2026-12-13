/** 전투 카드 초상 위에 겹치는 오라. 검은 바탕은 'screen'으로 사라진다 */
import React, { useEffect, useRef } from 'react';
import { AuraArt, getAuraImage } from '../../services/auraService';

const AuraOverlay: React.FC<{ art: AuraArt; color?: string }> = ({ art, color }) => {
    const ref = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        let timer = 0;
        const paint = () => {
            const image = getAuraImage(art, color);
            const canvas = ref.current;
            if (!canvas) return;
            if (!image) {
                timer = window.setTimeout(paint, 150);
                return;
            }
            canvas.width = 120;
            canvas.height = 180;
            canvas.getContext('2d')!.drawImage(image, 0, 0, 120, 180);
        };
        paint();
        return () => window.clearTimeout(timer);
    }, [art, color]);
    return <canvas ref={ref} aria-hidden className="absolute inset-0 w-full h-full object-cover object-bottom mix-blend-screen opacity-80 pointer-events-none animate-pulse" />;
};

export default AuraOverlay;