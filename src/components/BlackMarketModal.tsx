import React, { useRef, useState } from 'react';
import { Character, BlackMarketItem, ItemRarity, Item } from '../types';
import { X } from 'lucide-react';
import { calculateInventorySize } from '../utils';
import { ItemTooltip } from './CharacterSheet';
import { getItemDisplayImageUrl } from '../ItemData';
import BlackMarketStage from './stage/BlackMarketStage';

interface Props {
  character: Character;
  onClose: () => void;
  onUpdateCharacter: (newChar: Character, logMsg: string) => void;
}

const RARITY_COLOR: Record<string, string> = {
  [ItemRarity.NORMAL]: '#b9b2a6',
  [ItemRarity.MAGIC]: '#7fb0ff',
  [ItemRarity.RARE]: '#f2d24b',
  [ItemRarity.EPIC]: '#c48bff',
  [ItemRarity.UNIQUE]: '#ff8bc2',
  [ItemRarity.LEGENDARY]: '#ffb347',
  [ItemRarity.MYTHTIC]: '#ff6b5e',
};
const GREETING = ['쉿. 이쪽이오. 물건부터 보시오.', '소문 듣고 왔소? 운이 좋구려.', '낯선 얼굴인데… 돈은 있겠지?'];
const THANKS = ['거래 성사. 나는 당신을 본 적 없소.', '안목이 있구려. 조심히 가져가시오.', '좋은 거래였소. 금화 소리는 늘 듣기 좋지.'];

export const BlackMarketModal: React.FC<Props> = ({ character, onClose, onUpdateCharacter }) => {
  const blackMarket = character.activeBlackMarket;
  const [selectedItem, setSelectedItem] = useState<{ item: BlackMarketItem; index: number } | null>(null);
  const [buyCount, setBuyCount] = useState<number>(1);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const [talk, setTalk] = useState(() => ({ key: 0, text: GREETING[Math.floor(Math.random() * GREETING.length)] }));
  const panelRef = useRef<HTMLDivElement>(null);
  const say = (text: string) => setTalk(t => ({ key: t.key + 1, text }));

  if (!blackMarket) {
    return (
      <div className="game-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-3 sm:p-4">
        <div className="w-full max-w-md rounded-lg border border-[#6b5a3c] bg-[#1b1714] p-6 text-center">
          <h3 className="text-xl font-black text-white">골목이 텅 비어 있다</h3>
          <p className="mt-2 mb-5 text-sm text-[#cbbda0]">지금 이 지역에는 열린 특별상점이 없습니다.</p>
          <button type="button" onClick={onClose} className="w-full py-3 rounded-md bg-[#332c26] hover:bg-[#42392f] text-white font-black">
            닫기
          </button>
        </div>
      </div>
    );
  }

  const items = blackMarket.items || [];
  const maxInvSize = calculateInventorySize(character.stats);
  const currentInvSize = character.inventory ? character.inventory.length : 0;

  const handleOpenBuy = (item: BlackMarketItem, index: number) => {
    if (item.stock <= 0) return;
    setSelectedItem({ item, index });
    setBuyCount(1);
    setNoticeMessage(null);
    panelRef.current?.scrollTo({ top: 0 });
    say(item.stock === 1 ? '마지막 하나 남은 물건이오.' : `${item.name}. ${(item.price || 0).toLocaleString()}G에 드리지.`);
  };

  const handleConfirmPurchase = () => {
    if (!selectedItem) return;
    const { item, index } = selectedItem;
    const count = buyCount;

    if (count <= 0 || count > item.stock) {
      setNoticeMessage("구매 수량이 올바르지 않습니다.");
      return;
    }

    const totalPrice = (item.price || 0) * count;
    if (character.money < totalPrice) {
      setNoticeMessage("골드가 부족합니다.");
      return;
    }

    // 인벤토리 확인 (일반 아이템인 경우)
    if (!item.resourceGain) {
      if (currentInvSize + count > maxInvSize) {
        setNoticeMessage("인벤토리 공간이 부족합니다.");
        return;
      }
    }

    const newChar: Character = JSON.parse(JSON.stringify(character));
    newChar.money -= totalPrice;

    // 1. 자원 지급 또는 인벤토리 추가
    let purchaseLog = "";
    if (item.resourceGain) {
      const resType = item.resourceGain.resourceType;
      const totalGain = item.resourceGain.amount * count;

      if (!newChar.base) {
        newChar.base = {
          level: 1,
          gridSize: 5,
          layout: [],
          resources: {
            gold: 0, food: 0, wood: 0, stone: 0, iron: 0, manaStone: 0, manaCrystal: 0, herbs: 0,
            normalCrystal: 0, magicCrystal: 0, rareCrystal: 0, epicCrystal: 0, uniqueCrystal: 0, legendaryCrystal: 0
          },
          residents: [],
          facilities: [],
          assignments: {},
          storage: [],
          facilityLevels: {},
          dailyCounts: {},
          elementalShards: {},
          capturedMonsters: []
        };
      }
      if (!newChar.base.resources) {
        newChar.base.resources = {
          gold: 0, food: 0, wood: 0, stone: 0, iron: 0, manaStone: 0, manaCrystal: 0, herbs: 0,
          normalCrystal: 0, magicCrystal: 0, rareCrystal: 0, epicCrystal: 0, uniqueCrystal: 0, legendaryCrystal: 0
        };
      }

      if (resType === 'magicStone') {
        newChar.base.resources.manaStone = (newChar.base.resources.manaStone || 0) + totalGain;
        purchaseLog = `[특별상점 거래] ${item.name} ${count}개 구매 (${totalPrice.toLocaleString()}G) -> 마정석 +${totalGain} 획득!`;
      } else if (resType === 'manaCrystal') {
        newChar.base.resources.manaCrystal = (newChar.base.resources.manaCrystal || 0) + totalGain;
        purchaseLog = `[특별상점 거래] ${item.name} ${count}개 구매 (${totalPrice.toLocaleString()}G) -> 마석 +${totalGain} 획득!`;
      } else if (resType === 'shinryokuFlower') {
        newChar.base.resources.shinryoku_flower = (newChar.base.resources.shinryoku_flower || 0) + totalGain;
        purchaseLog = `[특별상점 거래] ${item.name} ${count}개 구매 (${totalPrice.toLocaleString()}G) -> 신력꽃 +${totalGain} 획득!`;
      } else if (resType === 'specialOre') {
        newChar.base.resources.iron = (newChar.base.resources.iron || 0) + totalGain;
        newChar.base.resources.rareCrystal = (newChar.base.resources.rareCrystal || 0) + totalGain;
        purchaseLog = `[특별상점 거래] ${item.name} ${count}개 구매 (${totalPrice.toLocaleString()}G) -> 특수 광석 +${totalGain} 획득!`;
      }
    } else {
      if (!newChar.inventory) newChar.inventory = [];
      for (let i = 0; i < count; i++) {
        const itemCopy: Item = {
          name: item.name,
          type: item.type,
          rarity: item.rarity,
          description: item.description,
          price: item.price,
          stats: item.stats ? { ...item.stats } : undefined,
          enhancement: item.enhancement || 0,
          imageUrl: item.imageUrl,
          weaponType: item.weaponType,
          elementalType: item.elementalType,
          secondaryOptions: item.secondaryOptions ? [...item.secondaryOptions] : undefined,
          mythicOption: item.mythicOption
        };
        newChar.inventory.push(itemCopy);
      }
      purchaseLog = `[특별상점 거래] ${item.name} ${count}개 구매 완료 (${totalPrice.toLocaleString()}G)`;
    }

    // 2. 암시장 재고 차감
    if (newChar.activeBlackMarket && newChar.activeBlackMarket.items[index]) {
      newChar.activeBlackMarket.items[index].stock -= count;
    }

    onUpdateCharacter(newChar, purchaseLog);
    setSelectedItem(null);
    say(THANKS[Math.floor(Math.random() * THANKS.length)]);
  };

  const imageOf = (item: BlackMarketItem) => item.imageUrl || getItemDisplayImageUrl(item);
  const picked = selectedItem?.item;
  const total = (picked?.price || 0) * buyCount;
  const money = character.money || 0;

  return (
    <div className="game-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-2 sm:p-4">
      <div className="w-full max-w-5xl max-h-[96vh] flex flex-col overflow-hidden rounded-lg border border-[#6b5a3c] bg-[#1b1714]">
        <div className="relative w-full aspect-[4/3] sm:aspect-video min-h-[220px] shrink overflow-hidden bg-[#0b0d14]">
          <BlackMarketStage
            character={character}
            goods={items.map((item, index) => ({ index, name: item.name, image: imageOf(item), soldOut: item.stock <= 0, color: RARITY_COLOR[item.rarity] || '#b9b2a6' }))}
            selected={selectedItem?.index ?? null}
            talk={talk}
            onPick={index => handleOpenBuy(items[index], index)}
          />
          <div className="absolute inset-x-0 top-0 pt-3 pb-8 px-12 text-center pointer-events-none bg-gradient-to-b from-black/80 to-transparent">
            <div className="text-xl sm:text-3xl font-black text-white leading-tight">비밀 특별상점</div>
            <div className="text-xs sm:text-sm text-[#e9dcc0]">{blackMarket.nation} {blackMarket.city} · 매달 1일 물건이 바뀝니다</div>
          </div>
          <button type="button" onClick={onClose} aria-label="닫기" className="absolute top-2 right-2 p-2 rounded-md bg-black/50 hover:bg-black/80 text-white">
            <X size={22} />
          </button>
        </div>

        <div ref={panelRef} className="p-3 sm:p-4 space-y-3 overflow-y-auto min-h-[190px]">
          <div className="flex justify-between text-sm font-bold">
            <span className="text-[#ffcf5a]">{money.toLocaleString()} G</span>
            <span className="text-[#cbbda0]">가방 {currentInvSize}/{maxInvSize}</span>
          </div>

          {picked && (
            <div className="rounded-md bg-[#2a231d] p-3 space-y-3">
              <div className="flex gap-3">
                <div className="relative group shrink-0">
                  <img src={imageOf(picked)} alt={picked.name} referrerPolicy="no-referrer" className="w-16 h-16 rounded object-contain bg-[#14100d]" />
                  {!picked.resourceGain && (
                    <div className="hidden group-hover:block absolute top-0 left-full ml-2 z-50 w-64 pointer-events-none">
                      <ItemTooltip item={picked} character={character} />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-base sm:text-lg font-black" style={{ color: RARITY_COLOR[picked.rarity] }}>{picked.name}</div>
                  <div className="text-xs text-[#cbbda0]">
                    {picked.rarity}{picked.originNation ? ` · ${picked.originNation}` : ''}{picked.resourceGain ? ' · 기지 자원' : ''} · 남은 수량 {picked.stock}개
                  </div>
                  <p className="mt-1 text-sm text-[#e9dcc0]">{picked.description}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1">
                  <button type="button" aria-label="하나 줄이기" onClick={() => setBuyCount(Math.max(1, buyCount - 1))} disabled={buyCount <= 1} className="w-11 h-11 rounded-md bg-[#3a3129] hover:bg-[#4a3f34] disabled:opacity-40 text-white text-xl font-black">−</button>
                  <span className="w-12 text-center text-lg font-black text-white">{buyCount}</span>
                  <button type="button" aria-label="하나 늘리기" onClick={() => setBuyCount(Math.min(picked.stock, buyCount + 1))} disabled={buyCount >= picked.stock} className="w-11 h-11 rounded-md bg-[#3a3129] hover:bg-[#4a3f34] disabled:opacity-40 text-white text-xl font-black">+</button>
                </div>
                <button type="button" onClick={() => setSelectedItem(null)} className="px-4 py-3 rounded-md bg-[#3a3129] hover:bg-[#4a3f34] text-[#e9dcc0] text-sm font-bold">취소</button>
                <button
                  type="button"
                  onClick={handleConfirmPurchase}
                  disabled={money < total}
                  className="flex-1 min-w-[170px] py-3 rounded-md bg-[#b23a2b] hover:bg-[#c94636] disabled:bg-[#332c26] disabled:text-[#8d8069] text-white text-base font-black"
                >
                  {money < total ? '골드가 부족합니다' : `${total.toLocaleString()} G에 사기`}
                </button>
              </div>
              {noticeMessage && <p className="text-sm font-bold text-[#ffb3a6]">{noticeMessage}</p>}
            </div>
          )}

          {items.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#cbbda0]">팔 물건이 모두 나갔습니다.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-1">
              {items.map((item, index) => {
                const out = item.stock <= 0;
                return (
                  <button
                    key={`${item.name}-${index}`}
                    type="button"
                    disabled={out}
                    onClick={() => handleOpenBuy(item, index)}
                    className={`flex items-center gap-2.5 p-1.5 rounded-md text-left ${selectedItem?.index === index ? 'bg-[#42392f]' : 'hover:bg-[#2a231d]'} ${out ? 'opacity-45' : ''}`}
                  >
                    <img src={imageOf(item)} alt="" loading="lazy" referrerPolicy="no-referrer" className="w-10 h-10 rounded object-contain bg-[#14100d] shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold" style={{ color: RARITY_COLOR[item.rarity] }}>{item.name}</span>
                      <span className="block text-xs text-[#cbbda0]">
                        <span className={money < (item.price || 0) ? 'text-[#ffb3a6]' : 'text-[#ffcf5a]'}>{(item.price || 0).toLocaleString()} G</span> · {out ? '품절' : `${item.stock}/${item.maxStock || item.stock}개`}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};