import React from 'react';
import { Item } from '../types';
import { Material, ownedCount, sourceOf } from '../services/craftMaterials';

interface Props {
    inventory: Item[];
    materials: Material[];
    title?: string;
    /** 제작하면 반드시 붙는 옵션 */
    options?: string[];
    note?: string;
}

export const CraftMaterialSlots: React.FC<Props> = ({ inventory, materials, title = '필요한 전리품', options = [], note }) => {
    if (!materials.length) return null;
    return (
        <div className="my-3 p-3 rounded-lg border border-amber-500/20 bg-black/20 space-y-2 text-left" data-craft-materials>
            {options.length > 0 && (
                <div className="text-xs">
                    <div className="font-bold text-emerald-400">보장 옵션 (대장장이 숙련도만큼 더 오름)</div>
                    <div className="text-slate-200">{options.join(' · ')}</div>
                </div>
            )}
            <h5 className="text-xs font-bold text-amber-500">{title}</h5>
            {materials.map(m => {
                const owned = ownedCount(inventory, m.name);
                return (
                    <div key={m.name} className="text-xs">
                        <div className="flex justify-between gap-2">
                            <span className="text-slate-200">{m.name}</span>
                            <span className={owned >= m.count ? 'text-emerald-400' : 'text-red-400'}>{owned} / {m.count}</span>
                        </div>
                        <div className="text-[11px] text-slate-500">{sourceOf(m.name)}</div>
                    </div>
                );
            })}
            {note && <div className="text-[11px] text-slate-500">{note}</div>}
        </div>
    );
};

export default CraftMaterialSlots;
