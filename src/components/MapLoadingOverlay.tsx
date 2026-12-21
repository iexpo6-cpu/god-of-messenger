import React, { useEffect, useMemo, useState } from 'react';
import { Compass, Loader2 } from 'lucide-react';
import { isCityAssetSettled, loadCityAssetImage } from '../services/cityAssetManifest';

/**
 * 지정된 맵 이미지 URL들이 모두 로드(또는 에러 확정)될 때까지 false를 반환합니다.
 * - 불러올 이미지가 없거나 이미 캐시에 존재하면 첫 렌더부터 즉시 true를 반환하여 로딩창이 뜨지 않습니다.
 */
export function useMapAssetsReady(urls: Array<string | null | undefined>): boolean {
    const key = useMemo(
        () => urls.filter((u): u is string => Boolean(u)).join('|'),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [urls.join('|')]
    );

    const targetUrls = useMemo(() => (key ? key.split('|') : []), [key]);
    const settledNow = targetUrls.length === 0 || targetUrls.every(isCityAssetSettled);
    const [loadedKey, setLoadedKey] = useState<string>(() => (settledNow ? key : '__pending__'));

    useEffect(() => {
        if (targetUrls.length === 0 || targetUrls.every(isCityAssetSettled)) {
            setLoadedKey(key);
            return;
        }
        let cancelled = false;
        const safetyTimer = window.setTimeout(() => {
            if (!cancelled) setLoadedKey(key);
        }, 10000);

        Promise.all(targetUrls.map(url => loadCityAssetImage(url))).then(() => {
            if (!cancelled) {
                window.clearTimeout(safetyTimer);
                setLoadedKey(key);
            }
        });

        return () => {
            cancelled = true;
            window.clearTimeout(safetyTimer);
        };
    }, [key, targetUrls]);

    return settledNow || loadedKey === key;
}

interface MapLoadingOverlayProps {
    visible: boolean;
    label?: string;
}

export const MapLoadingOverlay: React.FC<MapLoadingOverlayProps> = ({
    visible,
    label = '맵 이미지 불러오는 중...'
}) => {
    if (!visible) return null;

    return (
        <div
            className="absolute inset-0 z-[80] bg-slate-950/95 backdrop-blur-sm flex flex-col items-center justify-center gap-3 select-none"
            aria-busy="true"
            aria-live="polite"
        >
            <div className="relative flex items-center justify-center w-14 h-14 rounded-full bg-slate-900/90 border border-amber-500/40 shadow-[0_0_24px_rgba(245,158,11,0.2)]">
                <Compass className="w-7 h-7 text-amber-400 animate-pulse" />
                <Loader2 className="w-12 h-12 text-amber-300/70 animate-spin absolute" />
            </div>
            <div className="flex flex-col items-center gap-1">
                <span className="text-amber-200 font-black text-sm tracking-widest">
                    {label}
                </span>
                <span className="text-slate-400 text-[11px] font-medium">
                    잠시만 기다려 주세요
                </span>
            </div>
        </div>
    );
};
