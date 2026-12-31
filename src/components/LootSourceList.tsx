import React, { useState } from 'react';
import { MapPin } from 'lucide-react';
import { lootSourcesOf } from '../services/lootSources';

const KIND = {
    monster: { label: '사냥터', style: 'text-emerald-300 border-emerald-700/60' },
    boss: { label: '보스', style: 'text-amber-300 border-amber-700/60' },
    mythic: { label: '신화 보스', style: 'text-rose-300 border-rose-700/60' }
};

/** 이 전리품을 누가 어디서 떨어뜨리는지. 전리품이 아니면 아무것도 그리지 않는다 */
export const LootSourceList: React.FC<{ name: string; className?: string; compact?: boolean }> = ({ name, className = '', compact }) => {
    const [all, setAll] = useState(false);
    const sources = lootSourcesOf(name);
    if (!sources.length) return null;
    const place = (s: (typeof sources)[number]) => (
        <>
            <span className={`shrink-0 text-[9px] font-bold border rounded px-1 ${KIND[s.kind].style}`}>{KIND[s.kind].label}</span>
            <span className="break-keep">
                {s.where && <span className="text-slate-500">{s.where} · </span>}
                {s.who}
                {s.minLvl && s.minLvl > 1 ? <span className="text-slate-500"> (적 Lv.{s.minLvl} 이상)</span> : null}
            </span>
        </>
    );
    // 가방처럼 좁은 곳: 한 곳만 한 줄로 보여 주고 누르면 나머지를 편다
    if (compact) {
        return (
            <button type="button" data-loot-sources onClick={e => { e.stopPropagation(); setAll(!all); }}
                className={`mt-1 flex flex-col gap-0.5 text-left text-[10px] text-slate-300 max-h-16 overflow-y-auto ${className}`}>
                {(all ? sources : sources.slice(0, 1)).map((s, i) => (
                    <span key={i} className="flex gap-1 items-start">
                        <MapPin size={11} className={`shrink-0 text-cyan-400 ${i ? 'invisible' : ''}`} />
                        {place(s)}
                        {!all && sources.length > 1 && <span className="shrink-0 text-cyan-400">외 {sources.length - 1}곳</span>}
                    </span>
                ))}
            </button>
        );
    }
    const shown = all ? sources : sources.slice(0, 3);
    return (
        <div data-loot-sources className={`bg-[#0c1324] border border-white/10 rounded-xl p-2 text-left ${className}`}>
            <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400 mb-1"><MapPin size={11} /> 획득처</div>
            <ul className="space-y-1 max-h-28 overflow-y-auto">
                {shown.map((s, i) => (
                    <li key={i} className="text-[11px] text-slate-300 flex gap-1.5 items-start">{place(s)}</li>
                ))}
            </ul>
            {sources.length > 3 && (
                <button type="button" onClick={e => { e.stopPropagation(); setAll(!all); }} className="mt-1 text-[10px] text-cyan-400 hover:text-cyan-300">
                    {all ? '접기' : `외 ${sources.length - 3}곳 더 보기`}
                </button>
            )}
        </div>
    );
};

export default LootSourceList;
