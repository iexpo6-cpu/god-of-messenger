import React, { useState } from 'react';
import { X } from 'lucide-react';
import { Bg3MetalStyle } from '../bg3/Bg3Hud';
import type { HuntZoneInfo } from '../../monsterfield';
import { monsterSheetUrl } from '../../services/monsterSheets';

export interface HuntBoardEntry {
    zone: HuntZoneInfo;
    color: string;
    monsters: Array<{ name: string; visualUrl?: string; element: string }>;
}

/** 사냥터 게시판: 구역별 레벨·난이도와 나오는 몬스터를 보여 준다 */
export const HuntBoard: React.FC<{
    entries: HuntBoardEntry[];
    level: number;
    currentId?: string;
    onEnter?: (zoneId: string) => void;
    onClose: () => void;
}> = ({ entries, level, currentId, onEnter, onClose }) => {
    const fitId = (entries.find(e => level <= e.zone.levelRange[1]) || entries[entries.length - 1])?.zone.id;
    const [picked, setPicked] = useState(currentId || fitId);
    const entry = entries.find(e => e.zone.id === picked) || entries[0];
    if (!entry) return null;
    const [low, high] = entry.zone.levelRange;
    return (
        <div className="game-overlay absolute inset-0 z-40 flex items-center justify-center bg-black/60 p-3" onClick={onClose} data-hunt-board>
            <Bg3MetalStyle />
            <div className="bg3-panel w-full max-w-2xl max-h-full flex flex-col p-4 text-slate-200" onClick={e => e.stopPropagation()}>
                <div className="flex items-center justify-between gap-2">
                    <h3 className="bg3-title text-lg font-black">사냥터 게시판</h3>
                    <button type="button" onClick={onClose} aria-label="닫기" className="p-2 text-slate-300 hover:text-white"><X size={18} /></button>
                </div>
                <div className="bg3-rule my-2" />
                <div className="flex flex-col sm:flex-row gap-3 min-h-0">
                    <div className="flex sm:flex-col gap-1.5 overflow-auto custom-scrollbar sm:w-48 shrink-0 pb-1">
                        {entries.map(e => (
                            <button
                                key={e.zone.id}
                                type="button"
                                data-on={e.zone.id === entry.zone.id}
                                onClick={() => setPicked(e.zone.id)}
                                className="bg3m bg3m-sm shrink-0 flex items-center gap-2 px-3 py-2 text-left text-xs font-bold"
                            >
                                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: e.color }} />
                                <span className="whitespace-nowrap">{e.zone.name}</span>
                                {e.zone.id === fitId && <span className="text-[10px] ml-auto whitespace-nowrap">추천</span>}
                            </button>
                        ))}
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col gap-2 overflow-auto custom-scrollbar">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                            <b className="text-base text-white">{entry.zone.name}</b>
                            <span className="text-amber-300 font-bold">Lv.{low}~{high}</span>
                            <span className="text-slate-300">난이도 {entry.zone.difficulty}</span>
                            {level < low && <span className="text-rose-300 font-bold">내 레벨보다 {low - level} 높음</span>}
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed break-keep">{entry.zone.description}</p>
                        <div className="text-xs font-bold text-amber-200">나오는 몬스터 {entry.monsters.length}종</div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                            {entry.monsters.map(m => (
                                <div key={m.name} className="bg3-cell flex items-center gap-2 p-1.5 min-w-0">
                                    {monsterSheetUrl(m.visualUrl) ? (
                                        <span className="w-10 h-10 shrink-0 bg-no-repeat" style={{ backgroundImage: `url("${monsterSheetUrl(m.visualUrl)}")`, backgroundSize: '1200% 100%' }} />
                                    ) : m.visualUrl && <img src={m.visualUrl} alt="" loading="lazy" className="w-10 h-10 object-cover rounded shrink-0" />}
                                    <span className="min-w-0 leading-tight">
                                        <span className="block text-xs text-white break-keep">{m.name}</span>
                                        <span className="block text-[11px] text-slate-400">{m.element}</span>
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
                {onEnter && (
                    <button type="button" onClick={() => onEnter(entry.zone.id)} className="bg3m mt-3 py-2.5 text-sm font-black" data-on="true">
                        {entry.zone.name}(으)로 입장
                    </button>
                )}
            </div>
        </div>
    );
};
