import React, { useState } from 'react';
import { Item, ItemRarity } from '../types';
import { applyBlacksmithMasteryToOptions } from '../services/workshopEnhanceService';
import { Material, ownedCount, sourceOf } from '../services/craftMaterials';
import { LootSourceList } from './LootSourceList';

interface Props {
    inventory: Item[];
    materials: Material[];
    title?: string;
    /** 제작하면 반드시 붙는 옵션 */
    options?: string[];
    note?: string;
    /** 주면 그 숙련도로 실제 붙을 옵션 수치를 보여 준다 */
    rarity?: ItemRarity;
    level?: number;
}

export const CraftMaterialSlots: React.FC<Props> = ({ inventory, materials, title = '필요한 전리품', options = [], note, rarity, level }) => {
    const [open, setOpen] = useState<string | null>(null);
    if (!materials.length) return null;
    const applied = rarity && level ? applyBlacksmithMasteryToOptions(options, rarity, level) : options;
    return (
        <div className="my-3 p-3 rounded-lg border border-amber-500/20 bg-black/20 space-y-2 text-left" data-craft-materials>
            {options.length > 0 && (
                <div className="text-xs">
                    <div className="font-bold text-emerald-400">보장 옵션 {level ? `(숙련도 ${level} 적용)` : ''}</div>
                    <div className="text-slate-200">{applied.join(' · ')}</div>
                </div>
            )}
            <h5 className="text-xs font-bold text-amber-500">{title} <span className="font-normal text-slate-500">· 이름을 누르면 획득처</span></h5>
            {materials.map(m => {
                const owned = ownedCount(inventory, m.name);
                return (
                    <div key={m.name} className="text-xs">
                        <button type="button" onClick={() => setOpen(open === m.name ? null : m.name)} className="w-full flex justify-between gap-2 text-left cursor-pointer">
                            <span className="text-slate-200 underline decoration-dotted underline-offset-2">{m.name}</span>
                            <span className={owned >= m.count ? 'text-emerald-400' : 'text-red-400'}>{owned} / {m.count}</span>
                        </button>
                        {open === m.name
                            ? <LootSourceList name={m.name} className="mt-1" />
                            : <div className="text-[11px] text-slate-500">{sourceOf(m.name)}</div>}
                    </div>
                );
            })}
            {note && <div className="text-[11px] text-slate-500">{note}</div>}
        </div>
    );
};

export default CraftMaterialSlots;
