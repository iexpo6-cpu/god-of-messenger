/**
 * 기지 창의 '자원' 탭 화면.
 * BaseModal.tsx의 탭 영역 JSX를 그대로 옮긴 함수다. 바깥 변수는 같은 이름으로 ctx에서 받는다.
 */
import { Activity, Apple, Coins, Gem, Layers, Leaf, Mountain, Package, Sparkles, Store, Trees, Utensils, Zap } from 'lucide-react';
import { SHINRYOKU_TYPES_LIST } from '../../../constants';
import { type Character } from '../../../types';
import React from 'react';

export type ResourceSubTab = 'basic' | 'crops' | 'crystals' | 'shards';

const RESOURCE_SELL_PRICES: Record<string, number> = {
    wood: 100,
    stone: 100,
    herbs: 50,
    iron: 100,
    manaStone: 50,
    manaCrystal: 500,
    food: 100,
    normalCrystal: 100,
    magicCrystal: 500,
    rareCrystal: 1000,
    epicCrystal: 5000,
    uniqueCrystal: 15000,
    legendaryCrystal: 50000,
    shard: 1000, // 신력 조각 공통
    wheat: 30,
    corn: 60,
    potato: 90,
    mana_fruit: 300,
    rice: 40,
    sweet_potato: 100,
    onion: 50,
    garlic: 120,
    lettuce: 24,
    shinryoku_flower: 2000,
    carrot: 36,
    cabbage: 44,
    tomato: 76,
    strawberry: 120,
    grape: 180,
    watermelon: 240,
    ginseng: 600,
    mandrake: 1000,
    world_tree_branch: 5000,
    golden_apple: 3000,
    gold_ore: 2000,
    silver_ore: 800,
    diamond: 10000,
    ruby: 5000,
    sapphire: 5000,
    emerald: 5000
};
import { type ResultData } from '../../ActionResultModal';

export interface RenderResourcesTabContext {
  character: Character;
  safeNum: (val: number | undefined) => number;
  activeResourceTab: ResourceSubTab;
  setActiveResourceTab: React.Dispatch<React.SetStateAction<ResourceSubTab>>;
  setIsTradeExchangeOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setResultOverlay: React.Dispatch<React.SetStateAction<{ show: boolean; data: ResultData | null; onContinue?: () => void; }>>;
  ResourceSellRow: (props: any) => React.JSX.Element;
}

export function renderResourcesTab(ctx: RenderResourcesTabContext) {
  const {
    character, safeNum, activeResourceTab, setActiveResourceTab, setIsTradeExchangeOpen, setResultOverlay,
    ResourceSellRow,
  } = ctx;
  return (
                        <div className="space-y-6 animate-in fade-in">
                             {/* Trade Exchange Notice & Quick Action Banner */}
                             <div className="bg-gradient-to-r from-amber-950/40 via-slate-900 to-amber-950/20 border border-amber-500/30 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg">
                                 <div className="flex items-center gap-3">
                                     <div className="p-2.5 bg-amber-500/20 border border-amber-500/40 rounded-xl text-amber-400 shrink-0">
                                         <Store size={22} />
                                     </div>
                                     <div>
                                         <div className="text-sm font-bold text-amber-200 flex items-center gap-2">
                                             물자 교류소 거래
                                             <span className="text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full font-semibold border border-amber-500/30">
                                                 자원 판매 및 구매
                                             </span>
                                         </div>
                                         <p className="text-xs text-slate-400 mt-0.5">
                                             기지의 여분 자원을 판매하거나 필요한 자원을 골드로 구매할 수 있습니다.
                                         </p>
                                     </div>
                                 </div>
                                 <button
                                     onClick={() => {
                                         const hasTradeExchange = (character.base?.facilityLevels?.['trade_exchange'] || 0) > 0 || character.base?.layout?.some(inst => inst.type === 'trade_exchange');
                                         if (hasTradeExchange) {
                                             setIsTradeExchangeOpen(true);
                                         } else {
                                             setResultOverlay({
                                                 show: true,
                                                 data: {
                                                     type: 'warning',
                                                     title: '물자 교류소 필요',
                                                     message: '기지 자원의 판매 및 구매는 [물자 교류소] 시설을 건설해야 이용할 수 있습니다.\n기지 시설 배치에서 물자 교류소를 먼저 건설해 주세요.',
                                                     items: [{ label: '필요 시설', after: '물자 교류소 (고유 시설)' }]
                                                 }
                                             });
                                         }
                                     }}
                                     className="w-full sm:w-auto px-4 py-2 bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-md shadow-amber-950/50 transition-all active:scale-95 shrink-0"
                                 >
                                     <Store size={14} />
                                     <span>물자 교류소 열기</span>
                                 </button>
                             </div>

                             {/* Resource Sub-tabs */}
                             <div className="flex flex-wrap gap-2 p-1 bg-slate-950/50 rounded-xl border border-slate-800">
                                 <button 
                                     onClick={() => setActiveResourceTab('basic')}
                                     className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${activeResourceTab === 'basic' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900'}`}
                                 >
                                     <Package size={14} /> 기초 자원
                                 </button>
                                 <button 
                                     onClick={() => setActiveResourceTab('crops')}
                                     className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${activeResourceTab === 'crops' ? 'bg-amber-600 text-white shadow-lg shadow-amber-900/20' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900'}`}
                                 >
                                     <Utensils size={14} /> 수확한 작물
                                 </button>
                                 <button 
                                     onClick={() => setActiveResourceTab('crystals')}
                                     className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${activeResourceTab === 'crystals' ? 'bg-purple-600 text-white shadow-lg shadow-purple-900/20' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900'}`}
                                 >
                                     <Gem size={14} /> 결정 & 보석
                                 </button>
                                 <button 
                                     onClick={() => setActiveResourceTab('shards')}
                                     className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${activeResourceTab === 'shards' ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-900/20' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900'}`}
                                 >
                                     <Layers size={14} /> 신력 조각
                                 </button>
                             </div>

                             {activeResourceTab === 'basic' && (
                                 <section className="animate-in fade-in slide-in-from-left-2">
                                     <h3 className="text-sm font-bold text-slate-400 uppercase mb-4 flex items-center"><Package size={16} className="mr-2 text-indigo-400"/> 기초 자원 목록</h3>
                                     <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                                         <ResourceSellRow label="식량" keyStr="food" value={safeNum(character.base?.resources.food)} icon={Utensils} color="text-orange-400" price={RESOURCE_SELL_PRICES.food} />
                                         <ResourceSellRow label="목재" keyStr="wood" value={safeNum(character.base?.resources.wood)} icon={Package} color="text-green-600" price={RESOURCE_SELL_PRICES.wood} />
                                         <ResourceSellRow label="석재" keyStr="stone" value={safeNum(character.base?.resources.stone)} icon={Package} color="text-slate-400" price={RESOURCE_SELL_PRICES.stone} />
                                         <ResourceSellRow label="철광석" keyStr="iron" value={safeNum(character.base?.resources.iron)} icon={Package} color="text-blue-400" price={RESOURCE_SELL_PRICES.iron} />
                                         <ResourceSellRow label="마석" keyStr="manaStone" value={safeNum(character.base?.resources.manaStone)} icon={Mountain} color="text-indigo-400" price={RESOURCE_SELL_PRICES.manaStone} />
                                         <ResourceSellRow label="마정석" keyStr="manaCrystal" value={safeNum(character.base?.resources.manaCrystal)} icon={Zap} color="text-purple-400" price={RESOURCE_SELL_PRICES.manaCrystal} />
                                         <ResourceSellRow label="약초" keyStr="herbs" value={safeNum(character.base?.resources.herbs)} icon={Leaf} color="text-green-400" price={RESOURCE_SELL_PRICES.herbs} />
                                     </div>
                                 </section>
                             )}

                             {activeResourceTab === 'crops' && (
                                 <section className="animate-in fade-in slide-in-from-left-2">
                                     <h3 className="text-sm font-bold text-slate-400 uppercase mb-4 flex items-center"><Utensils size={16} className="mr-2 text-amber-400"/> 농장 수확물 창고</h3>
                                     <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                                         <ResourceSellRow label="밀" keyStr="wheat" value={safeNum(character.base?.resources.wheat)} icon={Utensils} color="text-yellow-400" price={RESOURCE_SELL_PRICES.wheat} />
                                         <ResourceSellRow label="쌀" keyStr="rice" value={safeNum(character.base?.resources.rice)} icon={Utensils} color="text-slate-200" price={RESOURCE_SELL_PRICES.rice} />
                                         <ResourceSellRow label="옥수수" keyStr="corn" value={safeNum(character.base?.resources.corn)} icon={Utensils} color="text-yellow-500" price={RESOURCE_SELL_PRICES.corn} />
                                         <ResourceSellRow label="감자" keyStr="potato" value={safeNum(character.base?.resources.potato)} icon={Utensils} color="text-amber-600" price={RESOURCE_SELL_PRICES.potato} />
                                         <ResourceSellRow label="고구마" keyStr="sweet_potato" value={safeNum(character.base?.resources.sweet_potato)} icon={Utensils} color="text-purple-600" price={RESOURCE_SELL_PRICES.sweet_potato} />
                                         <ResourceSellRow label="양파" keyStr="onion" value={safeNum(character.base?.resources.onion)} icon={Utensils} color="text-slate-100" price={RESOURCE_SELL_PRICES.onion} />
                                         <ResourceSellRow label="마늘" keyStr="garlic" value={safeNum(character.base?.resources.garlic)} icon={Utensils} color="text-slate-300" price={RESOURCE_SELL_PRICES.garlic} />
                                         <ResourceSellRow label="상추" keyStr="lettuce" value={safeNum(character.base?.resources.lettuce)} icon={Leaf} color="text-green-500" price={RESOURCE_SELL_PRICES.lettuce} />
                                         <ResourceSellRow label="당근" keyStr="carrot" value={safeNum(character.base?.resources.carrot)} icon={Utensils} color="text-orange-500" price={RESOURCE_SELL_PRICES.carrot} />
                                         <ResourceSellRow label="배추" keyStr="cabbage" value={safeNum(character.base?.resources.cabbage)} icon={Leaf} color="text-green-300" price={RESOURCE_SELL_PRICES.cabbage} />
                                         <ResourceSellRow label="토마토" keyStr="tomato" value={safeNum(character.base?.resources.tomato)} icon={Utensils} color="text-red-500" price={RESOURCE_SELL_PRICES.tomato} />
                                         <ResourceSellRow label="딸기" keyStr="strawberry" value={safeNum(character.base?.resources.strawberry)} icon={Utensils} color="text-rose-400" price={RESOURCE_SELL_PRICES.strawberry} />
                                         <ResourceSellRow label="포도" keyStr="grape" value={safeNum(character.base?.resources.grape)} icon={Utensils} color="text-purple-500" price={RESOURCE_SELL_PRICES.grape} />
                                         <ResourceSellRow label="수박" keyStr="watermelon" value={safeNum(character.base?.resources.watermelon)} icon={Utensils} color="text-green-600" price={RESOURCE_SELL_PRICES.watermelon} />
                                         <ResourceSellRow label="인삼" keyStr="ginseng" value={safeNum(character.base?.resources.ginseng)} icon={Leaf} color="text-amber-200" price={RESOURCE_SELL_PRICES.ginseng} />
                                         <ResourceSellRow label="마력 열매" keyStr="mana_fruit" value={safeNum(character.base?.resources.mana_fruit)} icon={Zap} color="text-purple-400" price={RESOURCE_SELL_PRICES.mana_fruit} />
                                         <ResourceSellRow label="신력 꽃" keyStr="shinryoku_flower" value={safeNum(character.base?.resources.shinryoku_flower)} icon={Sparkles} color="text-pink-400" price={RESOURCE_SELL_PRICES.shinryoku_flower} />
                                         <ResourceSellRow label="만드라고라" keyStr="mandrake" value={safeNum(character.base?.resources.mandrake)} icon={Activity} color="text-amber-400" price={RESOURCE_SELL_PRICES.mandrake} />
                                         <ResourceSellRow label="세계수의 가지" keyStr="world_tree_branch" value={safeNum(character.base?.resources.world_tree_branch)} icon={Trees} color="text-emerald-400" price={RESOURCE_SELL_PRICES.world_tree_branch} />
                                         <ResourceSellRow label="황금 사과" keyStr="golden_apple" value={safeNum(character.base?.resources.golden_apple)} icon={Apple} color="text-yellow-400" price={RESOURCE_SELL_PRICES.golden_apple} />
                                     </div>
                                 </section>
                             )}

                             {activeResourceTab === 'crystals' && (
                                 <section className="animate-in fade-in slide-in-from-left-2">
                                     <h3 className="text-sm font-bold text-slate-400 uppercase mb-4 flex items-center"><Gem size={16} className="mr-2 text-amber-500"/> 희귀 결정 및 보석</h3>
                                     <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                         <ResourceSellRow label="노말 결정" keyStr="normalCrystal" value={safeNum(character.base?.resources.normalCrystal)} icon={Gem} color="text-slate-300" price={RESOURCE_SELL_PRICES.normalCrystal} />
                                         <ResourceSellRow label="마법 결정" keyStr="magicCrystal" value={safeNum(character.base?.resources.magicCrystal)} icon={Gem} color="text-blue-500" price={RESOURCE_SELL_PRICES.magicCrystal} />
                                         <ResourceSellRow label="레어 결정" keyStr="rareCrystal" value={safeNum(character.base?.resources.rareCrystal)} icon={Gem} color="text-yellow-500" price={RESOURCE_SELL_PRICES.rareCrystal} />
                                         <ResourceSellRow label="에픽 결정" keyStr="epicCrystal" value={safeNum(character.base?.resources.epicCrystal)} icon={Gem} color="text-purple-500" price={RESOURCE_SELL_PRICES.epicCrystal} />
                                         <ResourceSellRow label="유니크 결정" keyStr="uniqueCrystal" value={safeNum(character.base?.resources.uniqueCrystal)} icon={Gem} color="text-pink-500" price={RESOURCE_SELL_PRICES.uniqueCrystal} />
                                         <ResourceSellRow label="전설 결정" keyStr="legendaryCrystal" value={safeNum(character.base?.resources.legendaryCrystal)} icon={Gem} color="text-amber-500" price={RESOURCE_SELL_PRICES.legendaryCrystal} />
                                         <ResourceSellRow label="금광석" keyStr="gold_ore" value={safeNum(character.base?.resources.gold_ore)} icon={Coins} color="text-yellow-500" price={RESOURCE_SELL_PRICES.gold_ore} />
                                         <ResourceSellRow label="은광석" keyStr="silver_ore" value={safeNum(character.base?.resources.silver_ore)} icon={Coins} color="text-slate-300" price={RESOURCE_SELL_PRICES.silver_ore} />
                                         <ResourceSellRow label="다이아몬드" keyStr="diamond" value={safeNum(character.base?.resources.diamond)} icon={Gem} color="text-cyan-300" price={RESOURCE_SELL_PRICES.diamond} />
                                         <ResourceSellRow label="루비" keyStr="ruby" value={safeNum(character.base?.resources.ruby)} icon={Gem} color="text-red-500" price={RESOURCE_SELL_PRICES.ruby} />
                                         <ResourceSellRow label="사파이어" keyStr="sapphire" value={safeNum(character.base?.resources.sapphire)} icon={Gem} color="text-blue-500" price={RESOURCE_SELL_PRICES.sapphire} />
                                         <ResourceSellRow label="에메랄드" keyStr="emerald" value={safeNum(character.base?.resources.emerald)} icon={Gem} color="text-green-500" price={RESOURCE_SELL_PRICES.emerald} />
                                     </div>
                                 </section>
                             )}

                             {activeResourceTab === 'shards' && (
                                 <section className="animate-in fade-in slide-in-from-left-2">
                                     <h3 className="text-sm font-bold text-slate-400 uppercase mb-4 flex items-center"><Layers size={16} className="mr-2 text-cyan-400"/> 신력 조각 보관함</h3>
                                     <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                                         {SHINRYOKU_TYPES_LIST.map(type => (
                                             <ResourceSellRow key={type} label={type} keyStr={type} value={safeNum(character.base?.elementalShards?.[type])} icon={Sparkles} color="text-cyan-400" price={RESOURCE_SELL_PRICES.shard} isShard={true} />
                                         ))}
                                     </div>
                                 </section>
                             )}
                        </div>
  );
}
