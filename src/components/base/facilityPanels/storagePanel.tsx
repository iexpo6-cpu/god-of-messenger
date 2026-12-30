/**
 * 기지 시설 상세 창의 '창고' 화면.
 * BaseModal.tsx의 renderFacilityOverlay에서 본문을 그대로 옮긴 함수다. 바깥 변수는 같은 이름으로 ctx에서 받는다.
 */
import { calculateInventorySize, calculateTotalStorageCapacity } from '../../../utils';
import { type Character, Item, ItemRarity } from '../../../types';
import { ArrowLeft, ArrowRight, Box, Coins, Package } from 'lucide-react';
import { getItemImage, ItemTooltip } from '../../CharacterSheet';
import React from 'react';

const STORAGE_RARITY_COLORS: Record<string, string> = {
  [ItemRarity.NORMAL]: 'text-[#3d4b61] border-[#c3cdda] bg-[#eef1f6]',
  [ItemRarity.MAGIC]: 'text-blue-700 border-blue-400 bg-blue-100',
  [ItemRarity.RARE]: 'text-yellow-700 border-yellow-400 bg-yellow-100',
  [ItemRarity.EPIC]: 'text-purple-700 border-purple-400 bg-purple-100',
  [ItemRarity.UNIQUE]: 'text-pink-700 border-pink-400 bg-pink-100',
  [ItemRarity.LEGENDARY]: 'text-amber-700 border-amber-400 bg-amber-100 shadow-[0_0_12px_rgba(245,158,11,0.15)]',
  [ItemRarity.MYTHTIC]: 'text-red-700 border-red-400 bg-red-100 shadow-[0_0_15px_rgba(239,68,68,0.2)]',
};

export interface RenderStoragePanelContext {
  character: Character;
  onStorageAction: (action: "deposit" | "withdraw", item: Item, indices: number[]) => void;
  setGoldTransferModal: React.Dispatch<React.SetStateAction<{ isOpen: boolean; mode: "deposit" | "withdraw"; amount: string; }>>;
  storageFilter: "all" | "equip" | "consumable" | "etc";
  setStorageFilter: React.Dispatch<React.SetStateAction<"all" | "equip" | "consumable" | "etc">>;
  inventoryFilter: "all" | "equip" | "consumable" | "etc";
  setInventoryFilter: React.Dispatch<React.SetStateAction<"all" | "equip" | "consumable" | "etc">>;
  renderHeader: () => React.JSX.Element;
  groupItems: (inventory: Item[], filter: (i: Item) => boolean) => { item: Item; count: number; indices: number[]; }[];
}

export function renderStoragePanel(ctx: RenderStoragePanelContext) {
  const {
    character, onStorageAction, setGoldTransferModal, storageFilter, setStorageFilter, inventoryFilter,
    setInventoryFilter, renderHeader, groupItems,
  } = ctx;
            const equipTypes = ['Weapon', 'SubWeapon', 'Head', 'Body', 'Feet', 'Hand', 'Accessory', '무기', '보조무기', '투구', '모자', '갑옷', '상의', '하의', '장갑', '신발', '장신구', '반지', '목걸이'];
            const consumTypes = ['Consumable', '소비', '물약', '음식', '소모품'];
            
            // [MODIFIED] Use total capacity calculation
            const maxStorage = calculateTotalStorageCapacity(character.base, character.inactiveCompanions || []);

            const getGroupedInventory = () => {
                return groupItems(character.inventory, (item) => {
                    if (inventoryFilter === 'all') return true;
                    if (inventoryFilter === 'equip') return equipTypes.some(t => item.type.includes(t));
                    if (inventoryFilter === 'consumable') return consumTypes.some(t => item.type.includes(t));
                    if (inventoryFilter === 'etc') return !equipTypes.some(t => item.type.includes(t)) && !consumTypes.some(t => item.type.includes(t));
                    return true;
                });
            };

            const getGroupedStorage = () => {
                const storage = character.base?.storage || [];
                const grouped: Record<string, { item: Item, count: number, indices: number[] }> = {};
                
                storage.forEach((item, originalIdx) => {
                    // Apply Filter
                    let matchesFilter = true;
                    if (storageFilter === 'equip') matchesFilter = equipTypes.some(t => item.type.includes(t));
                    else if (storageFilter === 'consumable') matchesFilter = consumTypes.some(t => item.type.includes(t));
                    else if (storageFilter === 'etc') matchesFilter = !equipTypes.some(t => item.type.includes(t)) && !consumTypes.some(t => item.type.includes(t));
                    
                    if (!matchesFilter) return;

                    const isStackable = ['Consumable', 'Etc', '소비', '물약', '음식', '소모품', '기타'].includes(item.type);
                    if (isStackable) {
                        const key = `${item.name}-${item.rarity}`;
                        if (!grouped[key]) grouped[key] = { item, count: 0, indices: [] };
                        grouped[key].count++;
                        grouped[key].indices.push(originalIdx);
                    } else {
                        const key = `${item.name}-${originalIdx}`;
                        grouped[key] = { item, count: 1, indices: [originalIdx] };
                    }
                });
                return Object.values(grouped);
            };

            const groupedInventory = getGroupedInventory();
            const groupedStorage = getGroupedStorage();

            const filterLabels: Record<string, string> = {
                all: '전체',
                equip: '장비',
                consumable: '소비',
                etc: '기타'
            };

            return (
                <div className="flex flex-col h-full">
                    {renderHeader()}
                    <div className="flex flex-wrap justify-between items-center text-xs text-[#5b6a82] mb-2 gap-2 bg-[#eef1f6] px-3 py-2 rounded-xl border border-[#c3cdda]">
                        <span className="flex items-center gap-1.5">
                            <Package size={14} className="text-amber-700" />
                            <span>내 가방: <strong className="text-amber-700">{character.inventory.length}</strong>/{calculateInventorySize(character.stats)}</span>
                        </span>
                        <span className="flex items-center gap-1.5">
                            <Box size={14} className="text-green-700" />
                            <span>기지 창고: <strong className="text-green-700">{character.base?.storage.length || 0}</strong>/{maxStorage}</span>
                        </span>
                    </div>

                    {/* 기지 창고 금고 (골드 보관 및 인출) */}
                    <div className="bg-gradient-to-r from-amber-50 via-white to-amber-50 border border-amber-400 rounded-xl p-3 mb-2 shadow-md shrink-0">
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-amber-100 rounded-xl border border-amber-400 text-amber-700 shrink-0">
                                    <Coins size={22} />
                                </div>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <h4 className="text-xs sm:text-sm font-bold text-amber-700">기지 창고 금고</h4>
                                        <span className="text-[10px] text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded border border-amber-300 font-medium">골드 보관소</span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs mt-1">
                                        <span className="text-[#3d4b61]">
                                            소지 골드: <strong className="text-amber-700 font-mono">{(character.money || 0).toLocaleString()}</strong> 골드
                                        </span>
                                        <span className="text-[#8d99ab] hidden sm:inline">|</span>
                                        <span className="text-emerald-700">
                                            창고 보관: <strong className="text-emerald-700 font-mono">{(character.base?.resources?.gold || 0).toLocaleString()}</strong> 골드
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                <button
                                    onClick={() => setGoldTransferModal({ isOpen: true, mode: 'deposit', amount: '' })}
                                    className="flex-1 sm:flex-none px-3.5 py-2 bg-amber-600 hover:bg-amber-500 active:scale-95 text-slate-950 font-bold rounded-lg text-xs transition-all flex items-center justify-center gap-1.5 shadow-sm min-h-[40px]"
                                >
                                    <ArrowRight size={14} />
                                    <span>골드 맡기기</span>
                                </button>
                                <button
                                    onClick={() => setGoldTransferModal({ isOpen: true, mode: 'withdraw', amount: '' })}
                                    className="flex-1 sm:flex-none px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-bold rounded-lg text-xs transition-all flex items-center justify-center gap-1.5 shadow-sm min-h-[40px]"
                                >
                                    <ArrowLeft size={14} />
                                    <span>골드 찾기</span>
                                </button>
                            </div>
                        </div>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1 overflow-hidden min-h-0">
                        {/* 내 가방 (보관함으로 입고) */}
                        <div className="bg-white border border-[#c3cdda] rounded-xl p-3 flex flex-col min-h-[280px] md:min-h-0 shadow-lg">
                            <div className="flex justify-between items-center mb-2.5 shrink-0 gap-2">
                                <h4 className="text-xs sm:text-sm font-bold text-amber-700 flex items-center gap-1.5">
                                    <Package size={15} className="text-amber-700" /> 내 가방
                                </h4>
                                <div className="flex gap-1">
                                    {(['all', 'equip', 'consumable', 'etc'] as const).map(f => (
                                        <button 
                                          key={f} 
                                          onClick={() => setInventoryFilter(f)} 
                                          className={`text-[10px] px-2 py-0.5 rounded-lg border font-bold transition-colors ${
                                              inventoryFilter === f 
                                                ? 'bg-amber-100 text-amber-700 border-amber-400 shadow-sm' 
                                                : 'bg-[#eef1f6] text-[#6b7a90] border-[#c3cdda] hover:text-[#3d4b61]'
                                          }`}
                                        >
                                            {filterLabels[f]}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="flex-1 overflow-y-auto custom-scrollbar space-y-2 pr-1">
                                 {groupedInventory.map((group, idx) => {
                                     const item = group.item;
                                     const rarityStyle = STORAGE_RARITY_COLORS[item.rarity] || 'text-[#3d4b61] border-[#c3cdda] bg-[#eef1f6]';
                                     return (
                                         <div 
                                           key={idx} 
                                           className="bg-[#eef1f6] p-2 rounded-xl border border-[#c3cdda] flex items-center justify-between gap-2.5 group hover:border-amber-400 hover:bg-white transition-all shadow-sm"
                                         >
                                             {/* 아이템 이미지 및 툴팁 */}
                                             <div className="relative group/tooltip shrink-0">
                                                 <div className={`w-11 h-11 sm:w-12 sm:h-12 rounded-lg border p-1 flex items-center justify-center relative select-none ${rarityStyle}`}>
                                                     <img 
                                                       src={getItemImage(item)} 
                                                       alt={item.name} 
                                                       className="w-full h-full object-contain" 
                                                       referrerPolicy="no-referrer"
                                                     />
                                                     {group.count > 1 && (
                                                         <span className="absolute bottom-0.5 right-0.5 bg-[#eef1f6] text-[#2b3648] text-[8px] font-mono font-bold px-1 rounded border border-[#c3cdda] leading-none">
                                                             {group.count}
                                                         </span>
                                                     )}
                                                     {item.enhancement !== undefined && item.enhancement > 0 && (
                                                         <span className="absolute top-0.5 left-0.5 bg-amber-500 text-slate-950 text-[7px] font-black px-0.5 rounded leading-none">
                                                             +{item.enhancement}
                                                         </span>
                                                     )}
                                                     {item.divineLevel !== undefined && item.divineLevel > 0 && (
                                                         <span className="absolute top-0.5 right-0.5 bg-purple-500 text-white text-[7px] font-black px-0.5 rounded leading-none">
                                                             ★{item.divineLevel}
                                                         </span>
                                                     )}
                                                 </div>
                                                 <ItemTooltip item={item} character={character} />
                                             </div>

                                             {/* 아이템 이름 & 정보 */}
                                             <div className="flex-1 min-w-0">
                                                 <div className="flex items-center gap-1">
                                                     <span className={`text-xs font-bold truncate block ${item.rarity === ItemRarity.MYTHTIC ? 'text-red-700' : item.rarity === ItemRarity.LEGENDARY ? 'text-amber-700' : item.rarity === ItemRarity.UNIQUE ? 'text-pink-700' : item.rarity === ItemRarity.EPIC ? 'text-purple-700' : item.rarity === ItemRarity.RARE ? 'text-yellow-700' : item.rarity === ItemRarity.MAGIC ? 'text-blue-700' : 'text-[#2b3648]'}`}>
                                                         {item.name}
                                                     </span>
                                                 </div>
                                                 <div className="flex items-center gap-2 text-[10px] text-[#6b7a90] mt-0.5">
                                                     <span>{item.rarity}</span>
                                                     <span>•</span>
                                                     <span>{item.type}</span>
                                                     {group.count > 1 && (
                                                         <span className="text-amber-700 font-bold">보유 {group.count}개</span>
                                                     )}
                                                 </div>
                                             </div>

                                             {/* 창고에 입고 버튼 */}
                                             <button 
                                               onClick={() => onStorageAction('deposit', group.item, group.indices)} 
                                               className="px-2.5 py-2 bg-[#e3e8ef] hover:bg-amber-600 text-amber-700 hover:text-white rounded-lg text-xs font-bold border border-amber-400 hover:border-amber-400 flex items-center gap-1 transition-all shrink-0 active:scale-95 shadow-sm"
                                               title="창고에 입고"
                                             >
                                                  <span className="hidden sm:inline">입고</span>
                                                  <ArrowRight size={13} />
                                             </button>
                                         </div>
                                     );
                                 })}
                                 {groupedInventory.length === 0 && (
                                     <div className="text-xs text-[#8d99ab] text-center py-10 flex flex-col items-center justify-center gap-1.5">
                                         <Package size={24} className="text-[#9aa6b8]" />
                                         <span>보관 가능한 아이템이 없습니다.</span>
                                     </div>
                                 )}
                            </div>
                        </div>

                        {/* 기지 창고 (가방으로 출고) */}
                        <div className="bg-white border border-[#c3cdda] rounded-xl p-3 flex flex-col min-h-[280px] md:min-h-0 shadow-lg">
                            <div className="flex justify-between items-center mb-2.5 shrink-0 gap-2">
                                <h4 className="text-xs sm:text-sm font-bold text-green-700 flex items-center gap-1.5">
                                    <Box size={15} className="text-green-700" /> 기지 창고
                                </h4>
                                <div className="flex gap-1">
                                    {(['all', 'equip', 'consumable', 'etc'] as const).map(f => (
                                        <button 
                                          key={f} 
                                          onClick={() => setStorageFilter(f)} 
                                          className={`text-[10px] px-2 py-0.5 rounded-lg border font-bold transition-colors ${
                                              storageFilter === f 
                                                ? 'bg-green-100 text-green-700 border-green-400 shadow-sm' 
                                                : 'bg-[#eef1f6] text-[#6b7a90] border-[#c3cdda] hover:text-[#3d4b61]'
                                          }`}
                                        >
                                            {filterLabels[f]}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="flex-1 overflow-y-auto custom-scrollbar space-y-2 pr-1">
                                 {groupedStorage.map((group, idx) => {
                                     const item = group.item;
                                     const rarityStyle = STORAGE_RARITY_COLORS[item.rarity] || 'text-[#3d4b61] border-[#c3cdda] bg-[#eef1f6]';
                                     return (
                                         <div 
                                           key={idx} 
                                           className="bg-[#eef1f6] p-2 rounded-xl border border-[#c3cdda] flex items-center justify-between gap-2.5 group hover:border-green-400 hover:bg-white transition-all shadow-sm"
                                         >
                                             {/* 창고에서 출고 버튼 */}
                                             <button 
                                               onClick={() => onStorageAction('withdraw', group.item, group.indices)} 
                                               className="px-2.5 py-2 bg-[#e3e8ef] hover:bg-green-600 text-green-700 hover:text-white rounded-lg text-xs font-bold border border-green-400 hover:border-green-400 flex items-center gap-1 transition-all shrink-0 active:scale-95 shadow-sm"
                                               title="가방으로 출고"
                                             >
                                                  <ArrowLeft size={13} />
                                                  <span className="hidden sm:inline">출고</span>
                                             </button>

                                             {/* 아이템 이름 & 정보 */}
                                             <div className="flex-1 min-w-0 text-right">
                                                 <div className="flex items-center justify-end gap-1">
                                                     <span className={`text-xs font-bold truncate block ${item.rarity === ItemRarity.MYTHTIC ? 'text-red-700' : item.rarity === ItemRarity.LEGENDARY ? 'text-amber-700' : item.rarity === ItemRarity.UNIQUE ? 'text-pink-700' : item.rarity === ItemRarity.EPIC ? 'text-purple-700' : item.rarity === ItemRarity.RARE ? 'text-yellow-700' : item.rarity === ItemRarity.MAGIC ? 'text-blue-700' : 'text-[#2b3648]'}`}>
                                                         {item.name}
                                                     </span>
                                                 </div>
                                                 <div className="flex items-center justify-end gap-2 text-[10px] text-[#6b7a90] mt-0.5">
                                                     {group.count > 1 && (
                                                         <span className="text-green-700 font-bold">보관 {group.count}개</span>
                                                     )}
                                                     <span>•</span>
                                                     <span>{item.rarity}</span>
                                                     <span>•</span>
                                                     <span>{item.type}</span>
                                                 </div>
                                             </div>

                                             {/* 아이템 이미지 및 툴팁 */}
                                             <div className="relative group/tooltip shrink-0">
                                                 <div className={`w-11 h-11 sm:w-12 sm:h-12 rounded-lg border p-1 flex items-center justify-center relative select-none ${rarityStyle}`}>
                                                     <img 
                                                       src={getItemImage(item)} 
                                                       alt={item.name} 
                                                       className="w-full h-full object-contain" 
                                                       referrerPolicy="no-referrer"
                                                     />
                                                     {group.count > 1 && (
                                                         <span className="absolute bottom-0.5 right-0.5 bg-[#eef1f6] text-[#2b3648] text-[8px] font-mono font-bold px-1 rounded border border-[#c3cdda] leading-none">
                                                             {group.count}
                                                         </span>
                                                     )}
                                                     {item.enhancement !== undefined && item.enhancement > 0 && (
                                                         <span className="absolute top-0.5 left-0.5 bg-amber-500 text-slate-950 text-[7px] font-black px-0.5 rounded leading-none">
                                                             +{item.enhancement}
                                                         </span>
                                                     )}
                                                     {item.divineLevel !== undefined && item.divineLevel > 0 && (
                                                         <span className="absolute top-0.5 right-0.5 bg-purple-500 text-white text-[7px] font-black px-0.5 rounded leading-none">
                                                             ★{item.divineLevel}
                                                         </span>
                                                     )}
                                                 </div>
                                                 <ItemTooltip item={item} character={character} />
                                             </div>
                                         </div>
                                     );
                                 })}
                                 {groupedStorage.length === 0 && (
                                     <div className="text-xs text-[#8d99ab] text-center py-10 flex flex-col items-center justify-center gap-1.5">
                                         <Box size={24} className="text-[#9aa6b8]" />
                                         <span>창고가 비어있습니다.</span>
                                     </div>
                                 )}
                            </div>
                        </div>
                    </div>
                </div>
            );
}
