/** 도감용: 싸우면서 본 보스 해방 단계를 보스 그림 코드별로 모은다 */
import type { Bg3Unit } from './bg3ArenaEngine';
import { bossArtCodeOf } from './bossSheets';

export type SeenBossForms = Record<string, number>;

export const bossFormsSeen = (units: Bg3Unit[]): SeenBossForms => {
    const seen: SeenBossForms = {};
    units.forEach(u => {
        const code = u.team === 'enemy' && (u.bossPhase || 1) > 1 ? bossArtCodeOf(u.visualUrl) : undefined;
        if (code) seen[code] = Math.max(seen[code] || 1, u.bossPhase!);
    });
    return seen;
};

export const mergeSeenBossForms = (before: SeenBossForms | undefined, add: SeenBossForms | undefined): SeenBossForms | undefined => {
    if (!add || Object.keys(add).length === 0) return before;
    const next = { ...(before || {}) };
    Object.entries(add).forEach(([code, phase]) => { next[code] = Math.max(next[code] || 1, phase); });
    return next;
};
