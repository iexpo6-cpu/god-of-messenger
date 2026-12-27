import React from 'react';
import { Item } from '../types';
import { MaterialSlot, candidatesFor, materialBonus, planMaterials, regionsOf, slotLabel } from '../services/craftMaterials';

interface Props {
    inventory: Item[];
    slots: MaterialSlot[];
    /** 사용자가 직접 고른 인벤토리 위치 */
    chosen?: (number | null)[];
    /** 주면 칸마다 재료를 바꿀 수 있고, 제작 효과도 보여 준다 */
    onChoose?: (next: (number | null)[]) => void;
    note?: string;
}

const HINT: Record<MaterialSlot['kind'], string> = {
    region: '아시아·유럽·아메리카·아프리카·마계·신계 등 사냥터에서 얻습니다',
    boss: '각 나라의 도시 보스를 토벌하면 얻습니다',
    mythic: '계절마다 나타나는 신화 보스를 토벌하면 얻습니다'
};

export const CraftMaterialSlots: React.FC<Props> = ({ inventory, slots, chosen = [], onChoose, note }) => {
    if (!slots.length) return null;
    const { picks } = planMaterials(inventory, slots, chosen);
    const describe = (i: number, kind: MaterialSlot['kind']) => {
        const item = inventory[i];
        const where = kind === 'region' ? ` · ${regionsOf(item.name).join('/')}` : '';
        return `${item.name}${(item.quantity || 1) > 1 ? ` ×${item.quantity}` : ''} · ${item.rarity}${where}`;
    };
    const materials = picks.flatMap((i, s) => i == null ? [] : [{ item: inventory[i], slot: slots[s] }]);
    const bonus = materialBonus(materials.map(m => m.item), materials.map(m => m.slot));

    return (
        <div className="mt-4 p-3 rounded-lg border border-amber-500/20 bg-black/20 space-y-2" data-craft-materials>
            <h5 className="text-xs font-bold text-amber-500">전리품 재료</h5>
            {slots.map((slot, s) => {
                const current = picks[s];
                return (
                    <div key={s} className="text-xs">
                        <div className={current == null ? 'text-red-400' : 'text-slate-400'}>
                            {slotLabel(slot)}{slot.kind === 'region' ? ' (대륙이 겹치지 않게)' : ''}
                        </div>
                        {current == null ? (
                            <div className="text-slate-500">없음: {HINT[slot.kind]}</div>
                        ) : onChoose ? (
                            <select
                                className="w-full mt-0.5 bg-[#0d1426] border border-white/10 rounded px-2 py-1.5 text-slate-200"
                                value={current}
                                onChange={e => {
                                    const next = slots.map((_, k) => picks[k]);
                                    const value = Number(e.target.value);
                                    next.forEach((v, k) => { if (k !== s && v === value && (inventory[value].quantity || 1) < 2) next[k] = null; });
                                    next[s] = value;
                                    onChoose(next);
                                }}
                            >
                                {candidatesFor(inventory, slot).map(i => <option key={i} value={i}>{describe(i, slot.kind)}</option>)}
                            </select>
                        ) : (
                            <div className="text-slate-200">{describe(current, slot.kind)}</div>
                        )}
                    </div>
                );
            })}
            {onChoose && materials.length > 0 && (
                <div className="text-xs text-emerald-400 pt-1 border-t border-white/10">
                    재료 효과: 능력치 +{bonus.power.toLocaleString()}
                    {bonus.options.length > 0 && <> · 보스 옵션 {bonus.options.length}개 계승</>}
                </div>
            )}
            {note && <div className="text-[11px] text-slate-500">{note}</div>}
        </div>
    );
};

export default CraftMaterialSlots;
