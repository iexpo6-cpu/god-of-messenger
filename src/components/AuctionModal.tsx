
import React, { useState, useEffect } from 'react';
import { Item, Character, ItemRarity, Stats } from '../types';
import { generateCraftingResults } from '../services/geminiService';
import { calculateItemPrice, getRandomMythicOption } from '../utils';
import { Gavel, X } from 'lucide-react';
import { ItemTooltip } from './CharacterSheet';
import { WEAPON_TYPES, ARMOR_TYPES, SUB_WEAPON_TYPES, ACCESSORY_TYPES, RARITY_CONFIG, getCrystalKey } from './WorkshopModal';
import ActionResultModal, { ResultData } from './ActionResultModal';
import TheaterFirst from './stage/TheaterFirst';
import { getItemImage } from '../services/rpgIconService';
import type { TheaterRequest } from '../services/theaterScripts';
import {SHINRYOKU_TYPES_LIST} from '../constants'
import AuctionStage, { AuctionCall, formatBid } from './stage/AuctionStage';

/** 액자 테두리 색 */
const RARITY_FRAME: Partial<Record<ItemRarity, string>> = {
    [ItemRarity.EPIC]: '#8e5bd0',
    [ItemRarity.UNIQUE]: '#d88a2c',
    [ItemRarity.LEGENDARY]: '#f0c24a',
    [ItemRarity.MYTHTIC]: '#e2483c'
};
/** 경쟁자가 답하기까지 걸리는 시간 */
const ANSWER_MS = 2000;

interface Props {
    character: Character;
    onClose: () => void;
    onUpdateCharacter: (newChar: Character, logMsg: string) => void;
}

// [NEW] 경매장 아이템 타입별 이미지 매핑
const AUCTION_IMAGE_MAP: Record<string, string> = {
    // 무기류
    'Sword': "https://i.ibb.co/ZpTVjmQZ/Gemini-Generated-Image-7k1m5e7k1m5e7k1m.png",
    'Spear': "https://i.ibb.co/Fk7H5stm/Gemini-Generated-Image-ae86k4ae86k4ae86.png",
    'Blunt': "https://i.ibb.co/8DXCnWkm/Gemini-Generated-Image-5ec4um5ec4um5ec4.png",
    'Axe': "https://i.ibb.co/TBZMCtZ0/Gemini-Generated-Image-yj99byyj99byyj99.png",
    'Knuckle': "https://i.ibb.co/bjRTVKNG/Gemini-Generated-Image-woql0twoql0twoql.png",
    'Bow': "https://i.ibb.co/p6jX1xSH/Gemini-Generated-Image-o3ydovo3ydovo3yd.png",
    'Firearm': "https://i.ibb.co/WvMLx2BH/Gemini-Generated-Image-u8551xu8551xu855.png",
    'Heavy':"https://i.ibb.co/Z1kgVZMX/Gemini-Generated-Image-21pxpd21pxpd21px.png",
    'Staff': "https://i.ibb.co/tMWDsVrp/Gemini-Generated-Image-ttuqehttuqehttuq.png",
    'Energy' :"https://i.ibb.co/k6mypzz8/Gemini-Generated-Image-h58bsbh58bsbh58b.png",
    'Grimoire': "https://i.ibb.co/Gf9XzNFk/Gemini-Generated-Image-lt9on5lt9on5lt9o.png",
    'Crossbow': "https://i.ibb.co/p6jX1xSH/Gemini-Generated-Image-o3ydovo3ydovo3yd.png",
    'Thrown': "https://i.ibb.co/8gc7BCs8/Gemini-Generated-Image-t0mu6tt0mu6tt0mu.png",
    // 보조무기류
    'Shield': "https://i.ibb.co/FbJMLnB4/Gemini-Generated-Image-p82pz0p82pz0p82p.png",
    'Orb': "https://i.ibb.co/rKpkMss3/Gemini-Generated-Image-yiviuvyiviuvyivi.png",
    'SubSword': "https://i.ibb.co/mVrHxJ1F/Gemini-Generated-Image-7e1jk47e1jk47e1j.png",
    // 방어구 및 기타 부위 기본값
    'Head': "https://i.ibb.co/Hyj5zP8/Gemini-Generated-Image-sz8rhrsz8rhrsz8r.png",
    'Body': "https://i.ibb.co/RGqxb6kx/Gemini-Generated-Image-n56nd8n56nd8n56n.png",
    'Feet': "https://i.ibb.co/bjfM6bkj/Gemini-Generated-Image-th4yqzth4yqzth4y.png",
    'Hand': "https://i.ibb.co/sv9KMmM6/Gemini-Generated-Image-wwlb0uwwlb0uwwlb.png",
    'Accessory': "https://i.ibb.co/1GCj1Rx4/Gemini-Generated-Image-zexal1zexal1zexa.png"
};

/**
 * 경매 물품 등급 확률. 레벨 100 이하는 신화 1% · 전설 9% · 유니크 35% · 에픽 55%(기존),
 * 레벨 1600 이상은 신화 8% · 전설 35% · 유니크 39% · 에픽 18%까지 서서히 올라간다.
 */
export const getAuctionRarityOdds = (level: number) => {
    const t = Math.min(1, Math.max(0, ((level || 1) - 100) / 1500));
    return {
        mythic: 0.01 + 0.07 * t,
        legendary: 0.09 + 0.26 * t,
        unique: 0.35 + 0.04 * t,
    };
};

const AuctionModal: React.FC<Props> = ({ character, onClose, onUpdateCharacter }) => {
    const [auctionItem, setAuctionItem] = useState<Item | null>(null);
    const [currentBid, setCurrentBid] = useState(0);
    const [highestBidder, setHighestBidder] = useState<string>('System');
    const [auctionStatus, setAuctionStatus] = useState<'generating' | 'active' | 'won' | 'lost'>('generating');
    const [call, setCall] = useState<AuctionCall | null>(null);
    const [customBidInput, setCustomBidInput] = useState<string>('');
    
    const [aiMaxBid, setAiMaxBid] = useState(0);
    const [aiName, setAiName] = useState("Unknown");

    const [showDetail, setShowDetail] = useState(false);
    const [resultData, setResultData] = useState<ResultData | null>(null);
    const [confirmAction, setConfirmAction] = useState<(() => void) | null>(null);

    const MIN_INCREMENT = 10000;

   useEffect(() => {
        generateAuctionItem();
    }, []);

    const announce = (kind: AuctionCall['kind'], price: number) => setCall(prev => ({ key: (prev?.key || 0) + 1, kind, price }));

    
    const getDetailedImageUrl = (type: string, name: string, weaponType?: string): string => {
        // 무기나 보조무기인 경우 weaponType이 있으면 해당 이미지를 우선 사용
        if ((type === 'Weapon' || type === 'SubWeapon') && weaponType) {
            if (AUCTION_IMAGE_MAP[weaponType]) return AUCTION_IMAGE_MAP[weaponType];
        }

        // 기본 타입별 폴백 (Head, Body, Feet, Hand, Accessory 등)
        return AUCTION_IMAGE_MAP[type] || "https://i.ibb.co/6RsrXBZW/image.png";
    };
const generateBaseStats = (category: string, subType: string, rarity: ItemRarity) => {
      const multiplier = RARITY_CONFIG[rarity].multiplier;
      const baseVal = Math.floor(2 * multiplier);
      const stats: Partial<Stats> = {};

      if (category === 'Weapon') {
          if (subType.includes('활') || subType.includes('단검') || subType.includes('총')) stats.agi = baseVal;
          else if (subType.includes('지팡이') || subType.includes('마법')) stats.int = baseVal;
          else stats.str = baseVal; 
      } else if (category === 'SubWeapon') {
          if (subType.includes('방패')) stats.def = baseVal;
          else if (subType.includes('보주')) { stats.int = Math.ceil(baseVal/2); stats.wis = Math.ceil(baseVal/2); }
          else stats.agi = baseVal;
      } else if (category === 'Body') {
        if (Math.random() < 0.25) stats.str = baseVal;
        else if (Math.random() < 0.25) stats.int = baseVal;
          else stats.def = baseVal;
            } else if (category === 'Feet') {
            if (Math.random() < 0.25) stats.def = baseVal;
        else if (Math.random() < 0.25) stats.wis = baseVal;
          else stats.agi = baseVal;}
          else if (category === 'Hand') {
            if (Math.random() < 0.25) stats.def = baseVal;
        else if (Math.random() < 0.25) stats.str = baseVal;
          else if (Math.random() < 0.25) stats.int = baseVal;
          else stats.def = baseVal;
            }else if (category === 'Head') {
             if (Math.random() < 0.25) stats.str = baseVal;
        else if (Math.random() < 0.25) stats.int = baseVal;
          else stats.def = baseVal;
      } else if (category === 'Accessory') {
          const roll = Math.random();
          if (roll < 0.25) stats.str = baseVal;
          else if (roll < 0.5) stats.int = baseVal;
          else if (roll < 0.75) stats.agi = baseVal;
          else stats.wis = baseVal;
      }
      return stats;
  };



    const generateAuctionItem = async () => {
        // 레벨이 오를수록 높은 등급이 나올 확률이 커진다 (레벨 100 이하는 기존과 같음)
        const odds = getAuctionRarityOdds(character.level);
        const roll = Math.random();
        let rarity = ItemRarity.EPIC;
        if (roll < odds.mythic) rarity = ItemRarity.MYTHTIC;
        else if (roll < odds.mythic + odds.legendary) rarity = ItemRarity.LEGENDARY;
        else if (roll < odds.mythic + odds.legendary + odds.unique) rarity = ItemRarity.UNIQUE;
        else rarity = ItemRarity.EPIC;

        const types = ['Weapon', 'SubWeapon', 'Head', 'Body', 'Feet', 'Hand', 'Accessory'];
        const type = types[Math.floor(Math.random() * types.length)];
        const subType = type === "Weapon" ? "무기" : type === "SubWeapon" ? "보조무기" : type === "Head" ? "투구" : type === "Body" ? "갑옷" : type === "Feet" ? "신발" : type === "Hand" ? "장갑" : type === "Accessory" ? "장신구" : "장비"; // Generic for generation context

        try {
            const result = await generateCraftingResults(type, subType, rarity, 3); // 3 options default
            
            const basePrice = rarity === ItemRarity.MYTHTIC ? 1000000000 : rarity ===ItemRarity.LEGENDARY ? 20000000 : rarity === ItemRarity.UNIQUE ? 2000000 : rarity === ItemRarity.EPIC ? 1000000 : 500000;
            const startPrice = Math.floor(basePrice * 0.5);
 let elementalType: string | undefined = undefined;
          result.options.forEach(opt => {
              if (opt.includes('속성 부여')) {
                  const type = SHINRYOKU_TYPES_LIST.find(t => opt.includes(t.replace('계', '')));
                  if (type) elementalType = type;
                      if (!type) {
                      if (opt.includes('화염')) elementalType = '화염계';
                      else if (opt.includes('빙결')) elementalType = '빙결계';
                      else if (opt.includes('전격')) elementalType = '전격계';
                      else if (opt.includes('암흑')) elementalType = '암흑계';
                      else if (opt.includes('광휘')) elementalType = '광휘계';
                      else if (opt.includes('대지')) elementalType = '대지계';
                      else if (opt.includes('질풍')) elementalType = '질풍계';
                      else if (opt.includes('해수')) elementalType = '해수계';
                      else if (opt.includes('태양')) elementalType = '태양계';
                      else if (opt.includes('월광')) elementalType = '월광계';
                      else if (opt.includes('무기강화')) elementalType = '무기강화계';
                      else if (opt.includes('신체강화')) elementalType = '신체강화계';
                      else if (opt.includes('강철')) elementalType = '강철계';
                      else if (opt.includes('초화')) elementalType = '초화계';
                  }
              }
          });
   const baseStats = generateBaseStats(type as any, result.weaponType, rarity);
            const newItem: Item = {
                name: result.name,
                description: result.description,
                type: type as any,
                rarity: rarity,
                secondaryOptions: result.options,
                enhancement: 0,
                optionLevels: new Array(result.options.length).fill(1),
                stats: baseStats,
                elementalType: elementalType,
                price: basePrice,
                 weaponType: result.weaponType, // AI가 제공한 무기 타입 할당
                // [MODIFIED] weaponType을 인자로 전달하여 이미지 판별
                imageUrl: getDetailedImageUrl(type, result.name, result.weaponType),
                mythicOption: rarity === ItemRarity.MYTHTIC ? getRandomMythicOption() : undefined
            };

            setAuctionItem(newItem);
            setCurrentBid(startPrice);
            
            // Setup AI Opponent
            const npcNames = ["부유한 상인", "귀족 수집가", "왕실 근위대장", "익명의 대부호", "타국의 사절"];
            setAiName(npcNames[Math.floor(Math.random() * npcNames.length)]);
            
            // AI willing to pay 1.2x to 3.0x of base value depending on rarity
            const aiMultiplier = 1.2 + Math.random() * (rarity === ItemRarity.LEGENDARY ? 2.5 : 1.5);
            setAiMaxBid(Math.floor(basePrice * aiMultiplier));
            
            setAuctionStatus('active');
            announce('start', startPrice);
            setCustomBidInput(String(startPrice + MIN_INCREMENT));

        } catch (e) {
            console.error(e);
            onClose();
        }
    };

    const handlePlayerBid = () => {
        if (auctionStatus !== 'active') return;
        
        const bidAmount = parseInt(customBidInput);
        if (isNaN(bidAmount) || bidAmount <= currentBid) {
            alert(`최소 입찰 금액은 ${(currentBid + 1).toLocaleString()}G 이상이어야 합니다.`);
            return;
        }

        if (character.money < bidAmount) {
            setResultData({
                type: 'warning',
                title: '입찰 불가',
                message: '입찰에 필요한 골드가 부족합니다.',
                items: [{ label: '필요 골드', after: `${bidAmount.toLocaleString()} G` }]
            });
            return;
        }

        setCurrentBid(bidAmount);
        setHighestBidder('Player');
        announce('player', bidAmount);

        setTimeout(() => {
            if (bidAmount < aiMaxBid) {
                const aiBid = bidAmount + MIN_INCREMENT;
                setCurrentBid(aiBid);
                setHighestBidder('NPC');
                announce('rival', aiBid);
                setCustomBidInput(String(aiBid + MIN_INCREMENT));
            } else {
                setAuctionStatus('won');
                announce('sold', bidAmount);
            }
        }, ANSWER_MS);
    };

    // 낙찰되는 순간 장면을 한 번 보여 준다
    const [soldScene, setSoldScene] = React.useState<TheaterRequest | null>(null);
    React.useEffect(() => {
        if (auctionStatus !== 'won' || !auctionItem) return;
        setSoldScene({ kind: 'auctionSold', item: auctionItem.name, image: getItemImage(auctionItem), price: `${currentBid.toLocaleString()} G` });
    }, [auctionStatus]);

    const handleClaim = () => {
        if (auctionStatus !== 'won' || !auctionItem) return;
        const newChar = { ...character };
        newChar.money -= currentBid;
        newChar.inventory.push(auctionItem);
        newChar.lastAuctionDate = character.currentDate?.substring(0, 7);
        onUpdateCharacter(newChar, `[경매장] ${auctionItem.name} 낙찰! (-${currentBid.toLocaleString()} G)`);
        onClose();
    };

    const applyCooldownAndClose = (logMsg: string) => {
        const newChar = { ...character };
        newChar.lastAuctionDate = character.currentDate?.substring(0, 7); 
        onUpdateCharacter(newChar, logMsg);
        onClose();
    };

    const handleForfeit = () => {
        setConfirmAction(() => () => applyCooldownAndClose("[경매장] 경매를 포기했습니다."));
        setResultData({
            type: 'warning',
            title: '경매 포기',
            message: '정말 경매를 포기하시겠습니까?\n이번 달은 더 이상 경매장을 이용할 수 없습니다.',
            items: []
        });
    };

    const handleCloseWrapper = () => {
        if (auctionStatus === 'won') {
             setConfirmAction(() => () => applyCooldownAndClose("[경매장] 낙찰된 아이템을 포기하고 나옵니다."));
             setResultData({
                 type: 'warning',
                 title: '아이템 포기',
                 message: '낙찰된 아이템을 수령하지 않고 나가시겠습니까?\n아이템은 사라지고 골드는 차감되지 않지만, 이번 달 경매 기회는 소진됩니다.',
                 items: []
             });
        } else {
             applyCooldownAndClose("[경매장] 경매장을 떠납니다.");
        }
    };

    const handleModalClose = () => {
        setResultData(null);
        setConfirmAction(null);
    };

    return (
        <div className="game-overlay fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-2 sm:p-4 animate-in fade-in">
            {soldScene && <TheaterFirst request={soldScene} onDone={() => setSoldScene(null)} />}
            {resultData && (
                <ActionResultModal 
                    data={resultData} 
                    onClose={handleModalClose} 
                    onContinue={confirmAction ? () => { confirmAction(); handleModalClose(); } : undefined} 
                />
            )}

            <div className="w-full max-w-5xl max-h-[96vh] flex flex-col overflow-hidden rounded-lg border border-[#6b5a3c] bg-[#1b1714]">
                <div className="relative w-full aspect-[4/3] sm:aspect-video min-h-0 shrink overflow-hidden bg-[#2a2430]">
                    <AuctionStage
                        character={character}
                        itemName={auctionItem?.name || ''}
                        itemImage={auctionItem?.imageUrl}
                        rarityColor={(auctionItem && RARITY_FRAME[auctionItem.rarity]) || '#b9964f'}
                        rivalName={aiName === 'Unknown' ? '' : aiName}
                        call={call}
                    />
                    <button
                        type="button"
                        onClick={handleCloseWrapper}
                        aria-label="나가기"
                        className="absolute top-2 right-2 p-2 rounded-md bg-black/50 hover:bg-black/80 text-white"
                    >
                        <X size={22} />
                    </button>
                    {auctionStatus === 'generating' && (
                        <div className="absolute inset-x-0 bottom-6 text-center text-lg font-black text-white animate-pulse drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                            경매 물품을 무대로 옮기고 있습니다…
                        </div>
                    )}
                </div>

                {auctionItem && auctionStatus !== 'generating' && (
                    <div className="p-3 sm:p-4 overflow-y-auto space-y-3">
                        <div className="flex items-end justify-between gap-3">
                            <button type="button" onClick={() => setShowDetail(v => !v)} className="min-w-0 text-left">
                                <span className="block text-xs sm:text-sm font-bold" style={{ color: RARITY_FRAME[auctionItem.rarity] }}>{auctionItem.rarity}</span>
                                <span className="block text-lg sm:text-2xl font-black text-white truncate">{auctionItem.name}</span>
                                <span className="text-xs text-[#cbbda0] underline">{showDetail ? '능력 접기' : '능력 보기'}</span>
                            </button>
                            <div className="text-right shrink-0">
                                <div className="text-xs sm:text-sm text-[#cbbda0]">
                                    {highestBidder === 'Player' ? `${character.name} 님의 입찰` : highestBidder === 'NPC' ? `${aiName}의 입찰` : '시작가'}
                                </div>
                                <div className={`text-xl sm:text-3xl font-black ${highestBidder === 'Player' ? 'text-[#9cc4ff]' : 'text-[#ffcf5a]'}`}>{formatBid(currentBid)}</div>
                            </div>
                        </div>

                        {showDetail && (
                            <div className="rounded-md bg-black p-2">
                                <ItemTooltip item={auctionItem} character={character} />
                            </div>
                        )}

                        {auctionStatus === 'active' && (
                            <>
                                <div className="flex flex-wrap items-center gap-2">
                                    <input
                                        type="number"
                                        value={customBidInput}
                                        onChange={(e) => setCustomBidInput(e.target.value)}
                                        min={currentBid + 1}
                                        aria-label="입찰 금액"
                                        className="flex-1 min-w-[90px] rounded-md bg-[#2a231d] border border-[#6b5a3c] px-3 py-2.5 text-lg font-black text-white"
                                    />
                                    {[5, 10, 25].map(pct => (
                                        <button
                                            key={pct}
                                            type="button"
                                            onClick={() => setCustomBidInput(String(Math.max(currentBid + MIN_INCREMENT, Math.ceil((currentBid * (1 + pct / 100)) / MIN_INCREMENT) * MIN_INCREMENT)))}
                                            className="px-2.5 sm:px-3 py-2.5 rounded-md bg-[#332c26] hover:bg-[#42392f] text-[#e9dcc0] text-sm font-bold"
                                        >
                                            +{pct}%
                                        </button>
                                    ))}
                                </div>
                                <div className="flex justify-between text-xs sm:text-sm text-[#cbbda0]">
                                    <span>가진 돈 {formatBid(character.money || 0)}</span>
                                    <span>{parseInt(customBidInput) > currentBid ? `부를 금액 ${formatBid(parseInt(customBidInput))}` : `${formatBid(currentBid)}보다 높게 불러야 합니다`}</span>
                                </div>
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={handleForfeit}
                                        className="px-5 py-3 rounded-md bg-[#332c26] hover:bg-[#42392f] text-[#e9dcc0] text-sm font-bold"
                                    >
                                        포기
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handlePlayerBid}
                                        disabled={highestBidder === 'Player'}
                                        className="flex-1 py-3 rounded-md bg-[#b23a2b] hover:bg-[#c94636] disabled:bg-[#332c26] disabled:text-[#8d8069] text-white text-base sm:text-lg font-black flex items-center justify-center gap-2"
                                    >
                                        <Gavel size={18} />
                                        {highestBidder === 'Player' ? '다른 손님을 기다리는 중…' : '번호판 들기'}
                                    </button>
                                </div>
                            </>
                        )}
                        {auctionStatus === 'won' && (
                            <button
                                type="button"
                                onClick={handleClaim}
                                className="w-full py-3 rounded-md bg-[#b23a2b] hover:bg-[#c94636] text-white text-base sm:text-lg font-black"
                            >
                                {formatBid(currentBid)} 내고 물건 받기
                            </button>
                        )}
                        {auctionStatus === 'lost' && (
                            <button type="button" onClick={handleCloseWrapper} className="w-full py-3 rounded-md bg-[#332c26] text-[#e9dcc0] font-bold">나가기</button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default AuctionModal;
