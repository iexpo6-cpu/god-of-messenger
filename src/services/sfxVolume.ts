/** 효과음 음량(0~100). 배경 음악과 따로 저장한다. */
const KEY = 'rpg_sfx_volume';
const DEFAULT = 60;

export const getStoredSfxVolume = (): number => {
    try {
        const parsed = parseInt(localStorage.getItem(KEY) ?? '', 10);
        return Number.isNaN(parsed) ? DEFAULT : Math.max(0, Math.min(100, parsed));
    } catch {
        return DEFAULT;
    }
};

export const setStoredSfxVolume = (volume: number): number => {
    const clamped = Math.max(0, Math.min(100, Math.round(volume)));
    try {
        localStorage.setItem(KEY, String(clamped));
    } catch {
        // 저장을 못 해도 이번 실행에는 영향 없다
    }
    return clamped;
};
