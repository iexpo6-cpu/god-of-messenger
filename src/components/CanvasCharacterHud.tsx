import React from 'react';
import { Character } from '../types';
import { calculateFinalStats } from '../utils';
import { STATUS_AILMENTS_LIST } from '../constants';
import { isRealTimeElixir } from '../services/elixirService';

interface CanvasCharacterHudProps {
    character: Character;
    className?: string;
    /** 한 번도 접기/펼치기를 누른 적 없을 때의 기본값 (학교 화면은 접힌 채로 시작) */
    defaultCollapsed?: boolean;
    /** 접혔을 때 Lv 옆에 붙는 한 줄 정보 */
    collapsedExtra?: React.ReactNode;
    /** 펼쳤을 때 아래에 붙는 화면별 정보 (예: 학급·평판) */
    children?: React.ReactNode;
}

// 접힘 상태는 모든 캔버스 화면에서 공유하고 새로고침 뒤에도 유지한다
const HUD_COLLAPSED_KEY = 'shinryoku_canvas_hud_collapsed';
const HUD_COLLAPSED_EVENT = 'shinryoku-canvas-hud-collapsed';

const readCollapsed = (defaultCollapsed = false): boolean => {
    try {
        const saved = localStorage.getItem(HUD_COLLAPSED_KEY);
        return saved === null ? defaultCollapsed : saved === '1';
    } catch {
        return defaultCollapsed;
    }
};

const useHudCollapsed = (defaultCollapsed = false): [boolean, () => void] => {
    const [collapsed, setCollapsed] = React.useState(() => readCollapsed(defaultCollapsed));
    React.useEffect(() => {
        const sync = () => setCollapsed(readCollapsed(defaultCollapsed));
        window.addEventListener(HUD_COLLAPSED_EVENT, sync);
        return () => window.removeEventListener(HUD_COLLAPSED_EVENT, sync);
    }, [defaultCollapsed]);
    const toggle = React.useCallback(() => {
        const next = !readCollapsed(defaultCollapsed);
        try {
            localStorage.setItem(HUD_COLLAPSED_KEY, next ? '1' : '0');
        } catch {
            /* 저장 실패해도 이번 화면에서는 접힘 */
        }
        setCollapsed(next);
        window.dispatchEvent(new Event(HUD_COLLAPSED_EVENT));
    }, [defaultCollapsed]);
    return [collapsed, toggle];
};

export const CanvasCharacterHud: React.FC<CanvasCharacterHudProps> = React.memo(({ character, className = '', defaultCollapsed = false, collapsedExtra, children }) => {
    const [collapsed, toggleCollapsed] = useHudCollapsed(defaultCollapsed);
    const { finalStats } = calculateFinalStats(character);
    const hp = Math.max(0, Math.round(character.stats.hp ?? 0));
    const maxHp = Math.max(1, Math.round(finalStats.maxHp || character.stats.maxHp || 100));
    const mp = Math.max(0, Math.round(character.stats.mp ?? 0));
    const maxMp = Math.max(1, Math.round(finalStats.maxMp || character.stats.maxMp || 50));
    const exp = Math.max(0, Math.round(character.currentExp ?? 0));
    const maxExp = Math.max(1, Math.round(character.maxExp || 100));
    const fatigue = Math.max(0, Math.min(100, Math.round(character.fatigue ?? 0)));
    const statusEffects = (character.statusEffects || []).filter((eff: any) => {
        if (!eff) return false;
        const name = eff.name || eff.type;
        if (!name || name === 'None') return false;
        if (['휴식', '완전 회복', '수면', '잠'].some(k => name.includes(k))) return false;
        return true;
    });

    // 남은 스탯 포인트 알림: 내 포인트 / 포인트가 남은 동료 수
    const myStatPoints = Math.max(0, Math.floor(character.statPoints || 0));
    const companionsWithPoints = [...(character.companions || []), ...(character.inactiveCompanions || [])].filter(
        c => (c?.statPoints || 0) > 0
    );
    const openShortcut = (id: 'stats' | 'companions') => (e: React.MouseEvent) => {
        e.stopPropagation();
        window.dispatchEvent(new CustomEvent('shinryoku-open-shortcut', { detail: id }));
    };
    const pointBadges = (myStatPoints > 0 || companionsWithPoints.length > 0) && (
        <span className="flex items-center gap-1 shrink-0">
            {myStatPoints > 0 && (
                <button
                    type="button"
                    onClick={openShortcut('stats')}
                    onPointerDown={e => e.stopPropagation()}
                    className="pointer-events-auto px-1.5 py-0.5 rounded-md bg-amber-500/90 hover:bg-amber-400 text-slate-950 font-black text-[9px] leading-none animate-pulse"
                    title={`남은 스탯 포인트 ${myStatPoints} — 눌러서 스탯 창 열기`}
                >
                    ⬆ 스탯 {myStatPoints}
                </button>
            )}
            {companionsWithPoints.length > 0 && (
                <button
                    type="button"
                    onClick={openShortcut('companions')}
                    onPointerDown={e => e.stopPropagation()}
                    className="pointer-events-auto px-1.5 py-0.5 rounded-md bg-cyan-500/90 hover:bg-cyan-400 text-slate-950 font-black text-[9px] leading-none animate-pulse"
                    title={`스탯 포인트가 남은 동료: ${companionsWithPoints.map(c => c.name).join(', ')} — 눌러서 동료 창 열기`}
                >
                    ⬆ 동료 {companionsWithPoints.length}
                </button>
            )}
        </span>
    );

    const hpPct = Math.min(100, (hp / maxHp) * 100);
    const mpPct = Math.min(100, (mp / maxMp) * 100);
    const expPct = Math.min(100, (exp / maxExp) * 100);

    const toggleButton = (
        <button
            type="button"
            onClick={e => {
                e.stopPropagation();
                toggleCollapsed();
            }}
            onPointerDown={e => e.stopPropagation()}
            className="pointer-events-auto shrink-0 w-5 h-5 flex items-center justify-center rounded-md bg-slate-800/90 border border-slate-600/80 text-slate-300 hover:text-white hover:bg-slate-700 text-[10px] leading-none"
            title={collapsed ? '상태창 펼치기' : '상태창 접기'}
            aria-label={collapsed ? '상태창 펼치기' : '상태창 접기'}
            aria-expanded={!collapsed}
        >
            {collapsed ? '▸' : '◂'}
        </button>
    );

    if (collapsed) {
        const debuffCount = statusEffects.filter((eff: any) => eff.isDebuff || STATUS_AILMENTS_LIST.includes(eff.name || eff.type || '')).length;
        return (
            <div
                className={`flex items-center gap-1.5 px-1.5 py-1 rounded-xl bg-slate-950/88 border border-slate-700/80 shadow-lg backdrop-blur-sm text-[10px] text-slate-200 pointer-events-none select-none w-fit ${className}`}
            >
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300 font-black">
                    Lv.{character.level}
                </span>
                <div className="flex flex-col gap-0.5 w-14" title={`HP ${hp}/${maxHp} · MP ${mp}/${maxMp}`}>
                    <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                        <div className="h-full bg-gradient-to-r from-rose-600 to-red-400" style={{ width: `${hpPct}%` }} />
                    </div>
                    <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                        <div className="h-full bg-gradient-to-r from-blue-600 to-sky-400" style={{ width: `${mpPct}%` }} />
                    </div>
                </div>
                {debuffCount > 0 && <span className="text-rose-300 font-bold">⚠{debuffCount}</span>}
                {pointBadges}
                {collapsedExtra}
                {toggleButton}
            </div>
        );
    }

    return (
        <div
            className={`px-2.5 py-2 rounded-xl bg-slate-950/88 border border-slate-700/80 shadow-lg backdrop-blur-sm text-[10px] text-slate-200 space-y-1.5 pointer-events-none select-none w-[268px] ${className}`}
        >
            <div className="flex items-center justify-between gap-1.5 font-black">
                <div className="flex items-center gap-1.5 min-w-0">
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300">
                        Lv.{character.level}
                    </span>
                    <span className="text-slate-300 font-bold truncate">{character.age || '?'}</span>
                    {pointBadges}
                </div>
                <div className="flex items-center gap-1.5 shrink-0 font-bold">
                    <span className="text-yellow-300">{(character.money || 0).toLocaleString()}G</span>
                    <span className={fatigue >= 80 ? 'text-rose-400' : fatigue >= 50 ? 'text-amber-300' : 'text-emerald-300'}>
                        피로 {fatigue}%
                    </span>
                    {toggleButton}
                </div>
            </div>

            <div className="space-y-1">
                <div className="flex items-center gap-1.5">
                    <span className="w-6 text-[9px] font-bold text-rose-300 shrink-0">HP</span>
                    <div className="flex-1 h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                        <div className="h-full bg-gradient-to-r from-rose-600 to-red-400" style={{ width: `${hpPct}%` }} />
                    </div>
                    <span className="text-[9px] font-mono tabular-nums text-slate-300 min-w-[78px] text-right shrink-0">
                        {hp}/{maxHp}
                    </span>
                </div>
                <div className="flex items-center gap-1.5">
                    <span className="w-6 text-[9px] font-bold text-sky-300 shrink-0">MP</span>
                    <div className="flex-1 h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                        <div className="h-full bg-gradient-to-r from-blue-600 to-sky-400" style={{ width: `${mpPct}%` }} />
                    </div>
                    <span className="text-[9px] font-mono tabular-nums text-slate-300 min-w-[78px] text-right shrink-0">
                        {mp}/{maxMp}
                    </span>
                </div>
                <div className="flex items-center gap-1.5">
                    <span className="w-6 text-[9px] font-bold text-emerald-300 shrink-0">EXP</span>
                    <div className="flex-1 h-1.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                        <div className="h-full bg-gradient-to-r from-emerald-600 to-lime-400" style={{ width: `${expPct}%` }} />
                    </div>
                    <span className="text-[9px] font-mono tabular-nums text-slate-400 min-w-[78px] text-right shrink-0">
                        {exp}/{maxExp}
                    </span>
                </div>
            </div>

            {statusEffects.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5 border-t border-slate-800/80">
                    {statusEffects.slice(0, 6).map((eff: any, idx: number) => {
                        const name = eff.name || eff.type || '';
                        const isDebuff = Boolean(eff.isDebuff) || STATUS_AILMENTS_LIST.includes(name);
                        const isDiminished = Boolean(
                            eff.isDiminished ||
                            eff.effect?.includes('반감') ||
                            name.includes('반감')
                        );
                        const isRegenBuff = !isDebuff && (
                            eff.effect?.includes('HP') ||
                            eff.effect?.includes('MP') ||
                            name.includes('재생') ||
                            name.includes('회복')
                        );
                        const isElixir = isRealTimeElixir(eff);
                        const durationLabel = eff.duration && eff.duration > 0
                            ? ` (${isElixir ? `${Math.ceil(Number(eff.duration) / 60)}m` : eff.duration})`
                            : '';

                        const badgeClass = isDebuff
                            ? (['빙결', '속박', '감전'].includes(name)
                                ? 'bg-purple-950/90 border-purple-500/50 text-purple-200'
                                : 'bg-rose-950/90 border-rose-500/50 text-rose-200')
                            : isDiminished
                                ? 'bg-amber-950/90 border-amber-500/50 text-amber-200'
                                : isRegenBuff
                                    ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200'
                                    : 'bg-sky-950/90 border-sky-500/50 text-sky-200';

                        const icon = isDebuff ? '⚠' : isRegenBuff ? '✚' : '▲';

                        return (
                            <span
                                key={eff.id || `${name}_${idx}`}
                                className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${badgeClass}`}
                            >
                                {icon} {name}
                                {durationLabel}
                            </span>
                        );
                    })}
                </div>
            )}

            {children && <div className="pt-1 border-t border-slate-800/80">{children}</div>}
        </div>
    );
});
