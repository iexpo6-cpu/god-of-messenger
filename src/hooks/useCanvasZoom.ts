import { useMemo, useRef } from 'react';

/**
 * 캔버스 기본 확대 배율. 사용자가 조절하는 줌 버튼·두 손가락 확대는 없앴다.
 * 그림 맵은 화면에 맞춰 자동으로 채워지므로, 캔버스들은 이 값을 "최소 배율"로만 쓴다 (모바일은 조금 작게).
 */
const defaultZoom = (): number => (typeof window !== 'undefined' && window.innerWidth < 640 ? 0.85 : 1.0);

export const useCanvasZoom = () => {
    const zoom = useMemo(defaultZoom, []);
    const zoomRef = useRef<number>(zoom);
    zoomRef.current = zoom;
    return { zoom, zoomRef };
};
