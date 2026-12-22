import React, { useMemo, useRef } from 'react';

/**
 * 캔버스 줌은 이제 쓰지 않는다. 그림 맵은 화면에 맞춰 자동으로 채워지므로 사용자가 따로 확대·축소할 필요가 없다.
 * 캔버스들이 이 훅의 반환 모양을 그대로 쓰고 있어서 모양만 유지하고, 줌은 기본값으로 고정한다.
 * (예전에 저장된 줌 값과 두 손가락 확대도 더는 반영하지 않는다)
 */
const defaultZoom = (): number => (typeof window !== 'undefined' && window.innerWidth < 640 ? 0.85 : 1.0);

const noop = () => {};

export const useCanvasZoom = () => {
    const zoom = useMemo(defaultZoom, []);
    const zoomRef = useRef<number>(zoom);
    zoomRef.current = zoom;
    return {
        zoom,
        zoomRef,
        zoomIn: noop,
        zoomOut: noop,
        resetZoom: noop,
        pinchHandlers: {
            onTouchStart: undefined as ((e: React.TouchEvent) => void) | undefined,
            onTouchMove: undefined as ((e: React.TouchEvent) => void) | undefined,
            onTouchEnd: undefined as (() => void) | undefined,
            onTouchCancel: undefined as (() => void) | undefined,
        },
    };
};

/** 줌 조절 버튼은 없앴다. 캔버스 쪽 호출은 그대로 두고 아무것도 그리지 않는다 */
export const CanvasZoomControls: React.FC<{
    zoom: number;
    onZoomIn: () => void;
    onZoomOut: () => void;
    onReset: () => void;
    className?: string;
}> = () => null;
