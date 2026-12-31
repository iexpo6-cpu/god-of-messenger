import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Character, Companion, ItemRarity, MythicOptionType, ClassTier, Item, Stats, ActiveStatus, JobType, MilitaryRank, WantedRank, CombatStyle, WeaponType, BattleRole, SecondaryBattleRole } from '../types';
import { Shield, Sword, Zap, Brain, Activity, User, Users, Heart, BookOpen, Coins, Backpack, Info, Box, Trash2, DollarSign, UserMinus, UserPlus, Skull, Flame, Snowflake, Droplets, Mountain, Moon, Sun, Hammer, Wind, Eclipse, EyeOff, Link, Ghost, HelpCircle, MicOff, AlertCircle, Filter, LogOut, CheckCircle, BarChart2, Star, Target, Briefcase, GraduationCap, Medal, Award, Clock, X, Lock, Gavel, Award as TitleIcon, Play, Sparkles, ChevronRight, GitBranch, ArrowUpRight, Leaf, Scroll, HeartHandshake, Wrench, Edit2 } from 'lucide-react';
import { STAT_DESCRIPTIONS, SELL_PRICES, WEAPON_TYPE_KOREAN, SHINRYOKU_UI_CONFIG, INFAMY_CONFIG, MAX_PARTY_SIZE, COMBAT_STYLE_CONFIG } from '../constants';
import { calculateTotalStats, calculateItemPrice, getEnhancedStatValue, calculateFinalStats, calculateDerivedStats, getWeaponTypeFromItem, getYear, generateDefaultVisualUrl, calculateInventorySize, getBondBonus, getSpecialOptionDescription, getCombatStyleBonusPercent, getCombatStyleBonusDetails, calculateCombatPower, calculateItemCombatPowerContribution, getCharacterMaxLevel } from '../utils';
import { SECONDARY_ROLE_INFOS } from '../services/roleBonusService';
import { TITLES } from '../titles';
import DetailedStatsModal from './DetailedStatsModal';
import ConfirmModal from './ConfirmModal';
import { PromotionMasteryProgressBar } from './PromotionMasteryProgressBar';
import { getVisualUrlByJob } from '../services/visualManager';
import StatsModal from './StatsModal';
import EquipmentModal from './EquipmentModal';
import InventoryModal from './InventoryModal';
import CompanionModal from './CompanionModal';
import ShinryokuInfoModal from './ShinryokuInfoModal';
import RenameModal from './RenameModal';
import CombatPowerDetailModal from './CombatPowerDetailModal';
import { isRealTimeElixir } from '../services/elixirService';
import { useRealtimeElixirDuration } from '../hooks/useElixirTimer';
import { isMessengerJob } from '../messengerofgodvisual';
import { getCompanionPureCP } from '../services/companionGrowthService';
import { getFirstLiberationState } from './ClassLiberationPrompt';

interface Props {
  character: Character;
  onOpenSkillBook: () => void;
  onOpenWeaponMastery: () => void;
  onOpenProfessionMastery: () => void;
  onIncreaseStat: (statKey: string, label: string, amount: number) => void;
  onUseItem: (item: Item, index: number | number[]) => void;
  onUnequipItem: (slot: string) => void;
  onSellItem: (item: Item, index: number | number[], isAll?: boolean) => void; 
  onDiscardItem: (item: Item, index: number | number[]) => void;
  onSelectCompanion: (index: number) => void;
  inactiveCompanions?: Companion[];
  onRejoinCompanion?: (index: number) => void;
  onPermanentlyDismissCompanion?: (index: number) => void;
  onEquipItem?: (itemIndex: number) => void; 
  onToggleItemLock?: (itemIndex: number | number[]) => void;
  onToggleItemFavorite?: (itemIndex: number | number[]) => void;
  onAutoSellItems?: (maxRarity: ItemRarity, categories: string[]) => void;
  onToggleFavoriteCompanion?: (companionId: string) => void;
  onDismissCompanion?: (index: number) => void;
  onPartWaysCompanion?: (id: string, mode: 'temporary' | 'permanent') => void;
  onUpdateCharacter?: (character: Character) => void;
  onOpenSocial?: () => void;
  onOpenChronicles?: () => void;
  onStartClassTrial?: (tier: ClassTier) => void;
  onLiberateClass?: (tier: ClassTier) => void;
  requestedPanel?: { panel: 'stats' | 'equip' | 'inventory' | 'companion' | 'potential'; nonce: number } | null;
}

const RARITY_COLORS: Record<string, string> = {
  [ItemRarity.NORMAL]: 'text-[#5b6a82] border-[#c3cdda]',
  [ItemRarity.MAGIC]: 'text-blue-700 border-blue-500',
  [ItemRarity.RARE]: 'text-yellow-700 border-yellow-500',
  [ItemRarity.EPIC]: 'text-purple-700 border-purple-500',
  [ItemRarity.UNIQUE]: 'text-pink-700 border-pink-500',
  [ItemRarity.LEGENDARY]: 'text-amber-700 border-amber-500 shadow-amber-500/20',
  [ItemRarity.MYTHTIC]: 'text-red-700 border-red-700 shadow-red-700/20',
};

import { getItemImage as getRpgItemImage } from '../services/rpgIconService';

// [HELPER] Get Item Image with dynamic RPG artwork placeholder
export const getItemImage = (item: Item) => getRpgItemImage(item);

// Item Tooltip Component - Improved Visibility with Portal & Comparison
export const ItemTooltip: React.FC<{ item: Item; character?: Character }> = ({ item, character }) => {
  const [isVisible, setIsVisible] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const parent = ref.current?.parentElement;
    if (!parent) return;

    // Use closest card container if parent is an inner wrapper
    const targetElement = parent.closest('.group') || parent;

    const handleMouseEnter = () => {
      const rect = targetElement.getBoundingClientRect();
      let x = rect.left;
      let y = rect.bottom + 5;

      if (x + 310 > window.innerWidth) x = Math.max(10, window.innerWidth - 320);
      if (y + 420 > window.innerHeight) y = Math.max(10, rect.top - 425);
      if (x < 10) x = 10;
      if (y < 10) y = 10;

      setPosition({ x, y });
      setIsVisible(true);
    };

    const handleMouseLeave = () => setIsVisible(false);

    targetElement.addEventListener('mouseenter', handleMouseEnter);
    targetElement.addEventListener('mouseleave', handleMouseLeave);
    return () => {
      targetElement.removeEventListener('mouseenter', handleMouseEnter);
      targetElement.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [item]);

  if (!isVisible) return <div ref={ref} className="hidden" />;

  const price = calculateItemPrice(item);

  const getEquippedItemForSlot = (targetItem: Item, eq?: Record<string, Item | undefined>): Item | null => {
    if (!eq) return null;
    const type = targetItem.type;
    if (['무기', 'Weapon'].includes(type)) return eq.weapon || null;
    if (['보조무기', 'SubWeapon'].includes(type)) return eq.subWeapon || null;
    if (['머리', 'Head', '투구', '모자'].includes(type)) return eq.head || null;
    if (['상의/하의', 'Body', '갑옷', '상의', '하의'].includes(type)) return eq.body || null;
    if (['장갑', 'Hand'].includes(type)) return eq.hand || null;
    if (['신발', 'Feet'].includes(type)) return eq.feet || null;
    if (['장신구', 'Accessory', '반지', '목걸이'].includes(type)) return eq.accessory || null;
    return null;
  };

  const equippedItem = getEquippedItemForSlot(item, character?.equipment);
  const isEquippedSlot = ['Weapon', 'SubWeapon', 'Head', 'Body', 'Feet', 'Hand', 'Accessory', '무기', '보조무기', '투구', '모자', '갑옷', '상의', '하의', '장갑', '신발', '장신구', '반지', '목걸이'].includes(item.type);
  const isCurrentlyEquipped = equippedItem && (equippedItem === item || (equippedItem.name === item.name && equippedItem.enhancement === item.enhancement && equippedItem.rarity === item.rarity));

  const getAccurateImpact = (targetItem: Item) => {
    if (!character) return null;
    
    const getWeaponInfo = (eq: any) => {
      if (!eq.weapon) return undefined;
      const wType = getWeaponTypeFromItem(eq.weapon);
      if (!wType) return undefined;
      return { level: character.weaponMastery?.[wType]?.level || 0, type: wType };
    };

    const currentFinal = calculateFinalStats(character).finalStats;
    const currentDerived = calculateDerivedStats(
      currentFinal,
      character.statusEffects || [],
      getWeaponInfo(character.equipment),
      undefined,
      false,
      character.skills || [],
      character.equipment,
      character.shinryokuType,
      undefined,
      getBondBonus(character),
      character.base?.elementalDamageBoosts,
      character.base?.elementalResistanceBoosts
    );

    const type = targetItem.type;
    const newEquipment = { ...character.equipment };
    if (['무기', 'Weapon'].includes(type)) newEquipment.weapon = targetItem;
    else if (['보조무기', 'SubWeapon'].includes(type)) newEquipment.subWeapon = targetItem;
    else if (['머리', 'Head', '투구', '모자'].includes(type)) newEquipment.head = targetItem;
    else if (['상의/하의', 'Body', '갑옷', '상의', '하의'].includes(type)) newEquipment.body = targetItem;
    else if (['장갑', 'Hand'].includes(type)) newEquipment.hand = targetItem;
    else if (['신발', 'Feet'].includes(type)) newEquipment.feet = targetItem;
    else if (['장신구', 'Accessory', '반지', '목걸이'].includes(type)) newEquipment.accessory = targetItem;

    const newChar = { ...character, equipment: newEquipment };
    const newFinal = calculateFinalStats(newChar).finalStats;
    const newDerived = calculateDerivedStats(
      newFinal,
      character.statusEffects || [],
      getWeaponInfo(newEquipment),
      undefined,
      false,
      character.skills || [],
      newEquipment,
      character.shinryokuType,
      undefined,
      getBondBonus(character),
      character.base?.elementalDamageBoosts,
      character.base?.elementalResistanceBoosts
    );

    return {
      pAtk: newDerived.pAtk,
      mAtk: newDerived.mAtk,
      pDef: newDerived.pDef,
      mDef: newDerived.mDef,
      crit: newDerived.critChance,
      diffPAtk: newDerived.pAtk - currentDerived.pAtk,
      diffMAtk: newDerived.mAtk - currentDerived.mAtk,
      diffPDef: newDerived.pDef - currentDerived.pDef,
      diffMDef: newDerived.mDef - currentDerived.mDef,
      diffCrit: newDerived.critChance - currentDerived.critChance
    };
  };

  const accurateImpact = getAccurateImpact(item);

  const getStatsIncrease = (targetItem: Item) => {
    if (!targetItem.stats) return { pAtkInc: 0, mAtkInc: 0, pDefInc: 0, mDefInc: 0, critInc: 0 };
    let pAtkInc = 0;
    let mAtkInc = 0;
    let pDefInc = 0;
    let mDefInc = 0;
    let critInc = 0;

    Object.entries(targetItem.stats).forEach(([key, val]) => {
      const numVal = Number(val);
      const enhancedVal = getEnhancedStatValue(numVal, targetItem.enhancement, key);
      if (key === 'str') pAtkInc += enhancedVal * 1.0;
      if (key === 'agi') { pAtkInc += enhancedVal * 0.3; critInc += enhancedVal * 0.1; }
      if (key === 'int') mAtkInc += enhancedVal * 1.3;
      if (key === 'wis') { mAtkInc += enhancedVal * 0.2; mDefInc += enhancedVal * 0.4; }
      if (key === 'def') { pDefInc += enhancedVal * 0.8; mDefInc += enhancedVal * 0.4; }
      if (key === 'ctrl') critInc += enhancedVal * 0.1;
    });

    return { pAtkInc, mAtkInc, pDefInc, mDefInc, critInc };
  };

  const impact = accurateImpact ? {
    pAtkInc: accurateImpact.pAtk,
    mAtkInc: accurateImpact.mAtk,
    pDefInc: accurateImpact.pDef,
    mDefInc: accurateImpact.mDef,
    critInc: accurateImpact.crit
  } : getStatsIncrease(item);

  const diffPAtk = accurateImpact ? accurateImpact.diffPAtk : 0;
  const diffMAtk = accurateImpact ? accurateImpact.diffMAtk : 0;
  const diffPDef = accurateImpact ? accurateImpact.diffPDef : 0;
  const diffMDef = accurateImpact ? accurateImpact.diffMDef : 0;
  const diffCrit = accurateImpact ? accurateImpact.diffCrit : 0;

  const cpInfo = calculateItemCombatPowerContribution(item, character);

  const uiConfig = item.elementalType ? (SHINRYOKU_UI_CONFIG[item.elementalType] || SHINRYOKU_UI_CONFIG.default) : null;

  const tooltipContent = (
    <div 
      style={{ 
        position: 'fixed', 
        left: position.x, 
        top: position.y, 
        zIndex: 9999,
        pointerEvents: 'none' 
      }}
      className="w-72 bg-[#eef1f6] border border-[#c3cdda] rounded-xl p-3 shadow-2xl animate-in fade-in zoom-in-95 text-[#2b3648]"
    >
      <div className="flex gap-3 border-b border-[#c3cdda] pb-2 mb-2">
        <div className="w-12 h-12 rounded-lg bg-white border border-[#c3cdda] flex-shrink-0 overflow-hidden relative">
          <img src={getItemImage(item)} alt="" className="w-full h-full object-cover" />
          {isCurrentlyEquipped && (
            <div className="absolute top-0 right-0 bg-emerald-500 text-slate-950 text-[7px] font-black px-1 rounded-bl">
              착용중
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1">
            <span className={`font-bold text-xs sm:text-sm truncate block ${RARITY_COLORS[item.rarity] ? RARITY_COLORS[item.rarity].split(' ')[0] : 'text-[#5b6a82]'}`}>
              {item.name || (item as any).item || '알 수 없는 아이템'} {item.enhancement ? `+${item.enhancement}` : ''}
            </span>
          </div>
          <div className="text-[10px] text-[#5b6a82] mt-0.5 flex items-center gap-1 flex-wrap">
            <span className="font-mono">{item.rarity}</span>
            <span>|</span>
            <span>{item.type}</span>
            {item.weaponType && <span className="text-amber-700">({WEAPON_TYPE_KOREAN[item.weaponType] || item.weaponType})</span>}
          </div>
          {cpInfo.itemCP > 0 && (
            <div className="mt-1 flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-bold font-mono px-1.5 py-0.5 rounded bg-amber-100 border border-amber-400 text-amber-700 flex items-center gap-1 shadow-sm">
                <Zap size={10} className="fill-amber-400 text-amber-700" />
                {cpInfo.itemCP.toLocaleString()} CP
              </span>
              {cpInfo.isEquipped && cpInfo.contributionCP !== undefined && cpInfo.contributionCP > 0 && (
                <span className="text-[9px] font-bold text-emerald-700 font-mono">
                  (기여 +{cpInfo.contributionCP.toLocaleString()})
                </span>
              )}
            </div>
          )}
        </div>
        <div className="flex flex-col items-end gap-1">
          {item.elementalType && uiConfig && (
            <span className={`text-[10px] h-fit ${uiConfig.text} ${uiConfig.bg} px-1.5 py-0.5 rounded border ${uiConfig.border} font-bold shadow-sm ${uiConfig.glow}`}>
              {item.elementalType}
            </span>
          )}
          {item.divineLevel && item.divineLevel > 0 && (
            <div className="relative flex items-center justify-center">
              <Star size={24} className={`${uiConfig?.text || 'text-amber-700'} fill-current opacity-80`} />
              <span className="absolute text-[10px] font-bold text-slate-900 drop-shadow-sm">{item.divineLevel}</span>
            </div>
          )}
        </div>
      </div>
      
      {item.description && (
        <p className="text-xs text-[#3d4b61] italic mb-2.5 opacity-80 leading-relaxed">"{item.description}"</p>
      )}
      
      {item.stats && Object.keys(item.stats).length > 0 && (
        <div className="bg-white p-2 rounded-lg mb-2 border border-[#c3cdda]">
          <div className="text-[10px] text-[#5b6a82] font-bold mb-1 uppercase tracking-tight">아이템 부여 능력치</div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-1">
            {Object.entries(item.stats).map(([key, val]) => {
              const enhancedVal = getEnhancedStatValue(Number(val), item.enhancement, key);
              const bonus = enhancedVal - Number(val);
              return (
                <div key={key} className="text-xs text-[#3d4b61] flex justify-between items-center">
                  <span className="uppercase font-mono text-[11px] text-[#5b6a82]">{key}</span>
                  <div className="flex items-center">
                    <span className="font-bold font-mono">{enhancedVal}</span>
                    {bonus > 0 && <span className="text-[9px] text-green-700 ml-1 font-mono">(+{bonus})</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Equipment Comparison Block */}
      {isEquippedSlot && equippedItem && !isCurrentlyEquipped && (
        <div className="bg-white p-2.5 rounded-lg mb-2 border border-amber-400 shadow-md">
          <div className="text-[10px] text-amber-700 font-bold mb-1 uppercase flex items-center justify-between">
            <span className="flex items-center gap-1"><Shield size={11} className="text-amber-700" /> 착용 중인 장비 비교</span>
            <span className="text-[9px] text-[#5b6a82] font-mono">VS 현 장착</span>
          </div>
          
          <div className="flex items-center justify-between text-xs bg-[#eef1f6] px-2 py-1 rounded border border-[#c3cdda] mb-1.5">
            <span className="font-bold text-amber-700 truncate max-w-[170px]">
              {equippedItem.name} {equippedItem.enhancement ? `+${equippedItem.enhancement}` : ''}
            </span>
            <span className="text-[9px] font-mono text-[#5b6a82]">
              {equippedItem.rarity}
            </span>
          </div>

          {/* COMBAT POWER COMPARISON ROW */}
          {cpInfo.diffCP !== undefined && (
            <div className="flex items-center justify-between bg-[#eef1f6] px-2 py-1.5 rounded border border-amber-400 mb-2">
              <span className="text-[10px] font-bold text-amber-700 flex items-center gap-1">
                <Zap size={11} className="text-amber-700 fill-amber-400 animate-pulse" />
                전투력 변동
              </span>
              <span className={`font-mono font-bold text-[11px] ${cpInfo.diffCP > 0 ? 'text-emerald-700' : cpInfo.diffCP < 0 ? 'text-red-700' : 'text-[#5b6a82]'}`}>
                {cpInfo.diffCP > 0 ? `+${cpInfo.diffCP.toLocaleString()} CP ▲` : cpInfo.diffCP < 0 ? `${cpInfo.diffCP.toLocaleString()} CP ▼` : '0 CP (변동 없음)'}
              </span>
            </div>
          )}

          {accurateImpact && (
            <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10px]">
              <div className="flex justify-between items-center text-[#3d4b61]">
                <span>물리공격력</span>
                <span className={`font-mono font-bold ${diffPAtk > 0 ? 'text-emerald-700' : diffPAtk < 0 ? 'text-red-700' : 'text-[#5b6a82]'}`}>
                  {diffPAtk > 0 ? `+${diffPAtk.toFixed(1)} ▲` : diffPAtk < 0 ? `${diffPAtk.toFixed(1)} ▼` : '0'}
                </span>
              </div>
              <div className="flex justify-between items-center text-[#3d4b61]">
                <span>마법공격력</span>
                <span className={`font-mono font-bold ${diffMAtk > 0 ? 'text-emerald-700' : diffMAtk < 0 ? 'text-red-700' : 'text-[#5b6a82]'}`}>
                  {diffMAtk > 0 ? `+${diffMAtk.toFixed(1)} ▲` : diffMAtk < 0 ? `${diffMAtk.toFixed(1)} ▼` : '0'}
                </span>
              </div>
              <div className="flex justify-between items-center text-[#3d4b61]">
                <span>물리방어력</span>
                <span className={`font-mono font-bold ${diffPDef > 0 ? 'text-emerald-700' : diffPDef < 0 ? 'text-red-700' : 'text-[#5b6a82]'}`}>
                  {diffPDef > 0 ? `+${diffPDef.toFixed(1)} ▲` : diffPDef < 0 ? `${diffPDef.toFixed(1)} ▼` : '0'}
                </span>
              </div>
              <div className="flex justify-between items-center text-[#3d4b61]">
                <span>마법방어력</span>
                <span className={`font-mono font-bold ${diffMDef > 0 ? 'text-emerald-700' : diffMDef < 0 ? 'text-red-700' : 'text-[#5b6a82]'}`}>
                  {diffMDef > 0 ? `+${diffMDef.toFixed(1)} ▲` : diffMDef < 0 ? `${diffMDef.toFixed(1)} ▼` : '0'}
                </span>
              </div>
              <div className="flex justify-between items-center text-[#3d4b61] col-span-2">
                <span>치명타율</span>
                <span className={`font-mono font-bold ${diffCrit > 0 ? 'text-emerald-700' : diffCrit < 0 ? 'text-red-700' : 'text-[#5b6a82]'}`}>
                  {diffCrit > 0 ? `+${diffCrit.toFixed(1)}% ▲` : diffCrit < 0 ? `${diffCrit.toFixed(1)}% ▼` : '0%'}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Basic spec measurement if no comparative equipped item */}
      {(!equippedItem || isCurrentlyEquipped) && impact && (impact.pAtkInc > 0 || impact.mAtkInc > 0 || impact.pDefInc > 0 || (cpInfo.diffCP !== undefined && cpInfo.diffCP !== 0) || (cpInfo.contributionCP !== undefined && cpInfo.contributionCP > 0)) && (
        <div className="bg-white p-2 rounded-lg mb-2 border border-[#c3cdda]">
          <div className="text-[10px] text-[#5b6a82] font-bold mb-1 uppercase flex items-center"><Activity size={10} className="mr-1"/>스펙 측정</div>
          
          {/* Un-equipped item equipping CP boost */}
          {!equippedItem && isEquippedSlot && character && cpInfo.diffCP !== undefined && cpInfo.diffCP !== 0 && (
            <div className="flex justify-between items-center bg-[#eef1f6] px-2 py-1 rounded border border-emerald-400 mb-1.5">
              <span className="text-emerald-700 font-bold text-[10px] flex items-center gap-1">
                <Zap size={11} className="fill-emerald-400 text-emerald-700" /> 착용 시 전투력 상승
              </span>
              <span className="font-bold text-emerald-700 font-mono text-xs">+{cpInfo.diffCP.toLocaleString()} CP ▲</span>
            </div>
          )}

          {/* Currently equipped item contribution CP */}
          {isCurrentlyEquipped && cpInfo.contributionCP !== undefined && cpInfo.contributionCP > 0 && (
            <div className="flex justify-between items-center bg-[#eef1f6] px-2 py-1 rounded border border-indigo-400 mb-1.5">
              <span className="text-indigo-700 font-bold text-[10px] flex items-center gap-1">
                <Zap size={11} className="fill-indigo-400 text-indigo-700" /> 현재 장비 기여 전투력
              </span>
              <span className="font-bold text-indigo-700 font-mono text-xs">+{cpInfo.contributionCP.toLocaleString()} CP</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10px]">
            {accurateImpact ? (
              <>
                {diffPAtk !== 0 && (
                  <div className="flex justify-between text-red-700">
                    <span>물리공격력</span>
                    <span className={`font-bold ${diffPAtk > 0 ? 'text-green-700' : 'text-red-700'}`}>
                      {diffPAtk > 0 ? '+' : ''}{diffPAtk.toFixed(1)}
                    </span>
                  </div>
                )}
                {diffMAtk !== 0 && (
                  <div className="flex justify-between text-purple-700">
                    <span>마법공격력</span>
                    <span className={`font-bold ${diffMAtk > 0 ? 'text-green-700' : 'text-red-700'}`}>
                      {diffMAtk > 0 ? '+' : ''}{diffMAtk.toFixed(1)}
                    </span>
                  </div>
                )}
                {diffPDef !== 0 && (
                  <div className="flex justify-between text-[#3d4b61]">
                    <span>물리방어력</span>
                    <span className={`font-bold ${diffPDef > 0 ? 'text-green-700' : 'text-red-700'}`}>
                      {diffPDef > 0 ? '+' : ''}{diffPDef.toFixed(1)}
                    </span>
                  </div>
                )}
                {diffMDef !== 0 && (
                  <div className="flex justify-between text-blue-700">
                    <span>마법방어력</span>
                    <span className={`font-bold ${diffMDef > 0 ? 'text-green-700' : 'text-red-700'}`}>
                      {diffMDef > 0 ? '+' : ''}{diffMDef.toFixed(1)}
                    </span>
                  </div>
                )}
                {diffCrit !== 0 && (
                  <div className="flex justify-between text-yellow-700">
                    <span>치명타율</span>
                    <span className={`font-bold ${diffCrit > 0 ? 'text-green-700' : 'text-red-700'}`}>
                      {diffCrit > 0 ? '+' : ''}{diffCrit.toFixed(1)}%
                    </span>
                  </div>
                )}
              </>
            ) : (
              <>
                {impact.pAtkInc > 0 && (
                  <div className="flex justify-between text-red-700">
                    <span>물리공격력</span>
                    <span>+{impact.pAtkInc.toFixed(1)}</span>
                  </div>
                )}
                {impact.mAtkInc > 0 && (
                  <div className="flex justify-between text-purple-700">
                    <span>마법공격력</span>
                    <span>+{impact.mAtkInc.toFixed(1)}</span>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {item.mythicOption && (
        <div className="mt-2 p-2 bg-amber-100 border border-amber-400 rounded-lg">
          <div className="text-[10px] text-amber-700 font-black mb-1 uppercase flex items-center">
            <Star size={10} className="mr-1 fill-current"/> 신화 특별 옵션
          </div>
          <div className="text-xs text-amber-700 font-bold">{item.mythicOption}</div>
        </div>
      )}

      {item.secondaryOptions && item.secondaryOptions.length > 0 && (
        <div className="bg-indigo-100 p-2 rounded-lg mb-2 border border-indigo-400">
          <div className="text-[10px] text-indigo-700 font-bold mb-1 uppercase flex items-center"><Star size={10} className="mr-1"/>추가 옵션</div>
          <ul className="list-disc list-inside space-y-0.5">
            {item.secondaryOptions.map((opt, idx) => (
              <li key={idx} className="text-[10px] text-indigo-700">{opt}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex justify-end items-center text-[10px] text-[#6b7a90] border-t border-[#c3cdda] pt-1 mt-1">
        <span>판매가: {price.toLocaleString()} G</span>
      </div>
    </div>
  );

  return (
    <>
      <div ref={ref} className="hidden" />
      {createPortal(tooltipContent, document.body)}
    </>
  );
};

/**
 * 실시간 영약 남은 시간 전용 렌더링 컴포넌트
 * - StatusBadge 본체의 훅 개수와 완전 격리되어 훅 불일치 오류를 100% 방지합니다.
 * - 매초 독립적으로 실시간 남은 초를 구독하여 부드럽게 카운트다운을 표시합니다.
 */
export const ElixirDurationText: React.FC<{ status: ActiveStatus; entityId?: string }> = ({ status, entityId = 'player' }) => {
  const realtimeSecs = useRealtimeElixirDuration(entityId, status);
  if (realtimeSecs <= 0) return null;
  const mins = Math.floor(realtimeSecs / 60);
  const secs = realtimeSecs % 60;
  return <span>({mins}분{secs > 0 ? ` ${secs}초` : ''})</span>;
};

export const StatusBadge: React.FC<{ status: ActiveStatus }> = ({ status }) => {
  const [showDetail, setShowDetail] = useState(false);

  if (!status || !status.name || status.name === 'None') return null;

  // 시스템 내부의 단순 '휴식', '완전 회복', '수면', '잠' 상태만 숨기고, 여관 버프(일반 휴식, 상급 휴식, 귀빈 휴식 등)는 온전히 표시
  const isHiddenSystemRest = ['휴식', '완전 회복', '수면', '잠'].includes(status.name);
  if (isHiddenSystemRest) return null;

  const isDiminished = Boolean(
    status.isDiminished || 
    status.effect?.includes('반감') || 
    status.name?.includes('반감')
  );

  const isElixir = isRealTimeElixir(status);
  const durationDisplay = !isElixir && status.duration && status.duration > 0
    ? `(${status.duration}턴)`
    : '';

  return (
    <div className="relative inline-block mr-1 mb-1 z-30">
      <button 
        onClick={(e) => { e.stopPropagation(); setShowDetail(!showDetail); }}
        className={`text-[10px] border px-1.5 py-0.5 rounded cursor-pointer transition-colors flex items-center gap-1 ${
          isDiminished 
            ? 'text-amber-700 border-amber-400 bg-amber-100 hover:bg-amber-100' 
            : 'text-amber-700 border-amber-300 bg-amber-100 hover:bg-amber-100'
        }`}
      >
        <span>
          {status.name}
          {isElixir ? <ElixirDurationText status={status} entityId="player" /> : durationDisplay}
        </span>
        {isDiminished && (
          <span className="px-1 py-0.2 bg-amber-600 text-white text-[7px] rounded font-bold leading-none">
            반감
          </span>
        )}
      </button>

      {showDetail && (
        <div 
          className={`absolute top-full left-0 mt-1 w-48 p-2 bg-black/95 border ${isDiminished ? 'border-amber-500' : 'border-amber-400'} rounded text-[#2b3648] text-xs shadow-xl animate-in fade-in zoom-in-95 z-[100]`}
          onClick={(e) => { e.stopPropagation(); setShowDetail(false); }}
        >
          <div className="font-bold text-amber-700 mb-1 flex items-center justify-between gap-1">
            <span>{status.name}</span>
            {isDiminished ? (
              <span className="px-1 py-0.2 text-[8px] bg-amber-100 text-amber-700 border border-amber-400 rounded font-bold">
                {status.diminishedRate || 50}% 반감
              </span>
            ) : status.rank === 1 ? (
              <span className="px-1 py-0.2 text-[8px] bg-blue-100 text-blue-700 border border-blue-400 rounded font-bold">
                최고 수치
              </span>
            ) : null}
          </div>
          <div className="leading-tight">{status.effect}</div>
          {isDiminished ? (
            <div className="mt-1 text-[9px] text-amber-700 bg-amber-100 p-1 rounded border border-amber-400 font-medium">
              동일 스탯 중첩으로 {status.diminishedRate || 50}% 반감 적용 중 (가장 수치가 높은 버프가 100% 우선 적용)
            </div>
          ) : status.rank === 1 ? (
            <div className="mt-1 text-[9px] text-blue-700 bg-blue-100 p-1 rounded border border-blue-400 font-medium">
              동일 스탯 계열 중 최고 수치로 100% 온전 적용 중
            </div>
          ) : null}
          <div className="text-[9px] text-[#6b7a90] mt-1">클릭하여 닫기</div>
        </div>
      )}
    </div>
  );
};

export const HealthBar = ({ current, max, color = 'bg-red-600', shield = 0 }: { current: number, max: number, color?: string, shield?: number }) => {
  const safeMax = max > 0 ? max : 100;
  const safeCurrent = isNaN(current) ? 0 : Math.max(0, current);
  const percent = Math.max(0, Math.min(100, (safeCurrent / safeMax) * 100));
  const shieldPercent = Math.max(0, Math.min(100, (shield / safeMax) * 100));
  
  return (
    <div className="h-4 w-full bg-[#eef1f6] rounded-full overflow-hidden ring-1 ring-white/10 relative shadow-inner">
      <div className={`h-full ${color === 'bg-red-600' ? 'bg-gradient-to-r from-rose-700 to-red-400' : color === 'bg-blue-600' ? 'bg-gradient-to-r from-blue-700 to-sky-400' : color} shadow-[inset_0_1px_0_rgba(255,255,255,.35)] transition-all duration-300 ease-out`} style={{ width: `${percent}%` }}></div>
      {shield > 0 && (
        <div 
          className="h-full bg-slate-400 transition-all duration-300 ease-out absolute top-0 left-0 opacity-80 border-r border-slate-200" 
          style={{ width: `${shieldPercent}%` }}
        ></div>
      )}
      <span className="absolute inset-0 flex items-center justify-center text-[10px] font-black text-white drop-shadow-[0_1px_1px_rgba(0,0,0,1)] leading-none z-10">
        {Math.floor(safeCurrent).toLocaleString()} {shield > 0 ? `(+${Math.floor(shield).toLocaleString()})` : ''} / {safeMax.toLocaleString()}
      </span>
    </div>
  );
};

const CharacterSheet: React.FC<Props> = ({ 
  character, 
  onOpenSkillBook, 
  onOpenWeaponMastery, 
  onOpenProfessionMastery, 
  onIncreaseStat, 
  onUseItem, 
  onUnequipItem, 
  onSellItem, 
  onDiscardItem, 
  onSelectCompanion, 
  inactiveCompanions = [], 
  onRejoinCompanion, 
  onPermanentlyDismissCompanion, 
  onEquipItem,
  onToggleItemLock,
  onToggleItemFavorite,
  onAutoSellItems,
  onToggleFavoriteCompanion,
  onDismissCompanion,
  onPartWaysCompanion,
  onUpdateCharacter,
  onOpenSocial,
  onOpenChronicles,
  onStartClassTrial,
  onLiberateClass,
  requestedPanel
}) => {
  // Dedicated Modal State: 'stats' | 'equip' | 'inventory' | 'companion' | null
  const [activeModal, setActiveModal] = useState<'stats' | 'equip' | 'inventory' | 'companion' | null>(null);
  const [hubTab, setHubTab] = useState<'summary' | 'stats' | 'gear' | 'social' | 'skills'>('summary');

  // 독립 멀티 윈도우 모달 활성화 상태 (스탯, 장착장비, 인벤토리, 동료 관리)
  const [showStats, setShowStats] = useState(false);
  const [showEquip, setShowEquip] = useState(false);
  const [showInventory, setShowInventory] = useState(false);
  const [showCompanion, setShowCompanion] = useState(false);

  useEffect(() => {
    if (!requestedPanel) return;
    setShowStats(requestedPanel.panel === 'stats');
    setShowEquip(requestedPanel.panel === 'equip');
    setShowInventory(requestedPanel.panel === 'inventory');
    setShowCompanion(requestedPanel.panel === 'companion');
    if (requestedPanel.panel === 'potential') {
      setHubTab('stats');
      setShowPotentialModal(true);
    }
  }, [requestedPanel]);

  // 스탯·장비·가방·동료 창은 한 번에 하나만: 위쪽 탭으로 옮기면 보던 창은 닫힌다
  const switchPanel = (m: 'stats' | 'equip' | 'inventory' | 'companion') => {
    setShowStats(m === 'stats');
    setShowEquip(m === 'equip');
    setShowInventory(m === 'inventory');
    setShowCompanion(m === 'companion');
  };

  useEffect(() => {
    if (activeModal === 'stats') {
      switchPanel('stats');
      setActiveModal(null);
    } else if (activeModal === 'equip') {
      switchPanel('equip');
      setActiveModal(null);
    } else if (activeModal === 'inventory') {
      switchPanel('inventory');
      setActiveModal(null);
    } else if (activeModal === 'companion') {
      switchPanel('companion');
      setActiveModal(null);
    }
  }, [activeModal]);
  const [showCombatStyleModal, setShowCombatStyleModal] = useState(false);
  const [showShinryokuModal, setShowShinryokuModal] = useState(false);
  const [showPotentialModal, setShowPotentialModal] = useState(false);
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [showCpDetailModal, setShowCpDetailModal] = useState(false);
  const [zoomedImg, setZoomedImg] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{item: Item, indices: number[], type: 'sell' | 'discard', isAll?: boolean} | null>(null);

  const { finalStats, buffBonus, equipPercentBonus, mountBonus, combatStyleBonus } = useMemo(() => {
    return calculateFinalStats(character);
  }, [character]);

  const { bonus: equipBonus } = useMemo(() => {
    return calculateTotalStats(character);
  }, [character]);

  const combatPower = useMemo(() => {
    return calculateCombatPower(character);
  }, [character]);

  const displayedHp = character.stats.hp;
  const displayedMp = character.stats.mp;
  const currentYear = getYear(character.currentDate || '2000-01-01');
  const finalPlayerVisualUrl = character.visualUrl;

  // Shinryoku Color Theme & Styling Config based on SHINRYOKU_UI_CONFIG
  const getShinryokuTheme = (type: string = '미개방') => {
    const baseConfig = SHINRYOKU_UI_CONFIG[type] || SHINRYOKU_UI_CONFIG['default'];
    switch (type) {
      case '태양계':
        return {
          ...baseConfig,
          nameColor: 'text-amber-700',
          headerGrad: 'from-orange-50 via-slate-50 to-[#eef1f6]',
          topBar: 'from-amber-600 via-orange-500 to-amber-600',
          avatarBorder: 'border-orange-400 shadow-[0_0_15px_rgba(249,115,22,0.3)]',
          badgeBg: 'bg-gradient-to-r from-orange-50 to-amber-50 text-orange-700 border-orange-400 shadow-[0_0_10px_rgba(249,115,22,0.2)]',
          icon: Sun,
        };
      case '월광계':
        return {
          ...baseConfig,
          nameColor: 'text-indigo-700',
          headerGrad: 'from-indigo-50 via-slate-50 to-[#eef1f6]',
          topBar: 'from-indigo-600 via-purple-500 to-indigo-600',
          avatarBorder: 'border-indigo-400 shadow-[0_0_15px_rgba(99,102,241,0.3)]',
          badgeBg: 'bg-gradient-to-r from-indigo-50 to-purple-50 text-indigo-700 border-indigo-400 shadow-[0_0_10px_rgba(99,102,241,0.2)]',
          icon: Moon,
        };
      case '광휘계':
        return {
          ...baseConfig,
          nameColor: 'text-yellow-700',
          headerGrad: 'from-yellow-50 via-slate-50 to-[#eef1f6]',
          topBar: 'from-yellow-400 via-amber-300 to-yellow-400',
          avatarBorder: 'border-yellow-400 shadow-[0_0_15px_rgba(250,204,21,0.3)]',
          badgeBg: 'bg-gradient-to-r from-yellow-50 to-amber-50 text-yellow-700 border-yellow-400 shadow-[0_0_10px_rgba(250,204,21,0.2)]',
          icon: Sparkles,
        };
      case '화염계':
        return {
          ...baseConfig,
          nameColor: 'text-red-700',
          headerGrad: 'from-red-50 via-slate-50 to-[#eef1f6]',
          topBar: 'from-red-600 via-rose-500 to-red-600',
          avatarBorder: 'border-red-400 shadow-[0_0_15px_rgba(239,68,68,0.3)]',
          badgeBg: 'bg-gradient-to-r from-red-50 to-rose-50 text-red-700 border-red-400 shadow-[0_0_10px_rgba(239,68,68,0.2)]',
          icon: Flame,
        };
      case '빙결계':
        return {
          ...baseConfig,
          nameColor: 'text-cyan-700',
          headerGrad: 'from-cyan-50 via-slate-50 to-[#eef1f6]',
          topBar: 'from-cyan-500 via-sky-400 to-cyan-500',
          avatarBorder: 'border-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.3)]',
          badgeBg: 'bg-gradient-to-r from-cyan-50 to-sky-50 text-cyan-700 border-cyan-400 shadow-[0_0_10px_rgba(6,182,212,0.2)]',
          icon: Snowflake,
        };
      case '전격계':
        return {
          ...baseConfig,
          nameColor: 'text-yellow-700',
          headerGrad: 'from-yellow-50 via-slate-50 to-[#eef1f6]',
          topBar: 'from-yellow-500 via-amber-400 to-yellow-500',
          avatarBorder: 'border-yellow-400 shadow-[0_0_15px_rgba(234,179,8,0.3)]',
          badgeBg: 'bg-gradient-to-r from-yellow-50 to-amber-50 text-yellow-700 border-yellow-400 shadow-[0_0_10px_rgba(234,179,8,0.2)]',
          icon: Zap,
        };
      case '초화계':
        return {
          ...baseConfig,
          nameColor: 'text-lime-700',
          headerGrad: 'from-green-50 via-slate-50 to-[#eef1f6]',
          topBar: 'from-green-600 via-emerald-500 to-green-600',
          avatarBorder: 'border-green-400 shadow-[0_0_15px_rgba(34,197,94,0.3)]',
          badgeBg: 'bg-gradient-to-r from-green-50 to-emerald-50 text-green-700 border-green-400 shadow-[0_0_10px_rgba(34,197,94,0.2)]',
          icon: Leaf,
        };
      case '질풍계':
        return {
          ...baseConfig,
          nameColor: 'text-emerald-700',
          headerGrad: 'from-emerald-50 via-slate-50 to-[#eef1f6]',
          topBar: 'from-emerald-500 via-teal-400 to-emerald-500',
          avatarBorder: 'border-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.3)]',
          badgeBg: 'bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-700 border-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.2)]',
          icon: Wind,
        };
      case '대지계':
        return {
          ...baseConfig,
          nameColor: 'text-amber-700',
          headerGrad: 'from-amber-50 via-slate-50 to-[#eef1f6]',
          topBar: 'from-amber-700 via-yellow-600 to-amber-700',
          avatarBorder: 'border-amber-400 shadow-[0_0_15px_rgba(217,119,6,0.3)]',
          badgeBg: 'bg-gradient-to-r from-amber-50 to-stone-950/90 text-amber-700 border-amber-400 shadow-[0_0_10px_rgba(217,119,6,0.2)]',
          icon: Mountain,
        };
      case '암흑계':
        return {
          ...baseConfig,
          nameColor: 'text-purple-700',
          headerGrad: 'from-purple-50 via-slate-50 to-[#eef1f6]',
          topBar: 'from-purple-700 via-indigo-600 to-purple-700',
          avatarBorder: 'border-purple-400 shadow-[0_0_15px_rgba(168,85,247,0.3)]',
          badgeBg: 'bg-gradient-to-r from-purple-50 to-[#eef1f6] text-purple-700 border-purple-400 shadow-[0_0_10px_rgba(168,85,247,0.2)]',
          icon: Eclipse,
        };
      case '해수계':
        return {
          ...baseConfig,
          nameColor: 'text-blue-700',
          headerGrad: 'from-blue-50 via-slate-50 to-[#eef1f6]',
          topBar: 'from-blue-600 via-sky-500 to-blue-600',
          avatarBorder: 'border-blue-400 shadow-[0_0_15px_rgba(59,130,246,0.3)]',
          badgeBg: 'bg-gradient-to-r from-blue-50 to-sky-50 text-blue-700 border-blue-400 shadow-[0_0_10px_rgba(59,130,246,0.2)]',
          icon: Droplets,
        };
      case '무기강화계':
        return {
          ...baseConfig,
          nameColor: 'text-[#3d4b61]',
          headerGrad: 'from-white via-slate-50 to-[#eef1f6]',
          topBar: 'from-slate-600 via-slate-400 to-slate-600',
          avatarBorder: 'border-slate-400 shadow-[0_0_15px_rgba(148,163,184,0.2)]',
          badgeBg: 'bg-gradient-to-r from-white to-slate-800/90 text-[#2b3648] border-[#c3cdda] shadow-[0_0_10px_rgba(148,163,184,0.1)]',
          icon: Hammer,
        };
      case '신체강화계':
        return {
          ...baseConfig,
          nameColor: 'text-rose-700',
          headerGrad: 'from-rose-50 via-slate-50 to-[#eef1f6]',
          topBar: 'from-rose-600 via-red-500 to-rose-600',
          avatarBorder: 'border-rose-400 shadow-[0_0_15px_rgba(244,63,94,0.3)]',
          badgeBg: 'bg-gradient-to-r from-rose-50 to-red-50 text-rose-700 border-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.2)]',
          icon: Activity,
        };
      case '강철계':
        return {
          ...baseConfig,
          nameColor: 'text-zinc-300',
          headerGrad: 'from-zinc-900/40 via-slate-50 to-[#eef1f6]',
          topBar: 'from-zinc-500 via-slate-400 to-zinc-500',
          avatarBorder: 'border-zinc-500/60 shadow-[0_0_15px_rgba(161,161,170,0.2)]',
          badgeBg: 'bg-gradient-to-r from-zinc-900/90 to-stone-900/90 text-zinc-200 border-zinc-600/60 shadow-[0_0_10px_rgba(161,161,170,0.1)]',
          icon: Shield,
        };
      default:
        return {
          ...baseConfig,
          nameColor: 'text-amber-700',
          headerGrad: 'from-white via-slate-50 to-[#eef1f6]',
          topBar: 'from-amber-600 via-orange-500 to-amber-600',
          avatarBorder: 'border-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.2)]',
          badgeBg: 'bg-white text-[#5b6a82] border-[#c3cdda]',
          icon: HelpCircle,
        };
    }
  };

  const shinryokuTheme = getShinryokuTheme(character.shinryokuType);

  // Class title & color
  let currentClassLabel = "퍼스트 클래스";
  let currentClassName = character.firstClassName || character.classType || "모험가";
  let tierColor = "text-amber-700";
  let tierBadgeBg = "bg-amber-100 border-amber-400";

  if (character.classTier === ClassTier.FINAL) {
    currentClassLabel = "파이널 클래스";
    currentClassName = character.finalClassName || character.lastClassName || character.secondClassName || character.firstClassName || character.classType || "미정";
    tierColor = "text-rose-700";
    tierBadgeBg = "bg-rose-100 border-rose-400";
  } else if (character.classTier === ClassTier.LAST) {
    currentClassLabel = "라스트 클래스";
    currentClassName = character.lastClassName || character.secondClassName || character.firstClassName || character.classType || "미정";
    tierColor = "text-purple-700";
    tierBadgeBg = "bg-purple-100 border-purple-400";
  } else if (character.classTier === ClassTier.SECOND) {
    currentClassLabel = "세컨드 클래스";
    currentClassName = character.secondClassName || character.firstClassName || character.classType || "미정";
    tierColor = "text-cyan-700";
    tierBadgeBg = "bg-cyan-100 border-cyan-400";
  } else if (character.classTier === ClassTier.FIRST) {
    currentClassLabel = "퍼스트 클래스";
    currentClassName = character.firstClassName || character.classType || "모험가";
    tierColor = "text-amber-700";
    tierBadgeBg = "bg-amber-100 border-amber-400";
  } else {
    currentClassLabel = "미해방";
    currentClassName = character.firstClassName || character.classType || "모험가";
    tierColor = "text-[#5b6a82]";
    tierBadgeBg = "bg-white border-[#c3cdda]";
  }

  // Job Display Helper
  const getJobDisplayInfo = () => {
    if (character.job === JobType.STUDENT && character.schoolData) {
      return { label: `${character.schoolData.schoolName} (${character.schoolData.grade}학년)`, icon: GraduationCap, color: 'text-cyan-700' };
    }
    if (character.job === JobType.MERCENARY && character.mercenaryData) {
      return { label: `${character.mercenaryData.rank}급 용병`, icon: Sword, color: 'text-red-700' };
    }
    if (character.job === JobType.SOLDIER) {
      return { label: `${character.militaryRank || MilitaryRank.PVT} (군인)`, icon: Medal, color: 'text-[#3d4b61]' };
    }
    if (character.job === JobType.BLACKSMITH) {
      return { label: '대장장이', icon: Hammer, color: 'text-orange-700' };
    }
    if (character.job === JobType.SLAVE) {
      return { label: '노예', icon: Lock, color: 'text-red-700' };
    }
    return { label: character.job === JobType.UNEMPLOYED ? '무직' : character.job, icon: Briefcase, color: 'text-[#6b7a90]' };
  };

  const jobInfo = getJobDisplayInfo();

  // Infamy
  const getInfamyStage = (val: number = 0) => {
    const { STAGES } = INFAMY_CONFIG;
    if (val >= STAGES.CALAMITY.threshold) return STAGES.CALAMITY;
    if (val >= STAGES.DISASTER.threshold) return STAGES.DISASTER;
    if (val >= STAGES.WANTED.threshold) return STAGES.WANTED;
    if (val >= STAGES.CRIMINAL.threshold) return STAGES.CRIMINAL;
    if (val >= STAGES.SUSPECT.threshold) return STAGES.SUSPECT;
    return STAGES.NONE;
  };

  const infamyStage = getInfamyStage(character.infamy || 0);
  const isWanted = infamyStage.rank !== WantedRank.NONE;
  const equippedTitle = character.equippedTitleId ? TITLES[character.equippedTitleId] : null;

  // Derived stats for quick matrix overview
  const activeMasteryInfo = useMemo((): { level: number, type: WeaponType } | undefined => {
    if (character.equipment?.weapon) {
      const wType = getWeaponTypeFromItem(character.equipment.weapon);
      if (wType && character.weaponMastery?.[wType]) {
        return { level: character.weaponMastery[wType]!.level, type: wType };
      }
    }
    return undefined;
  }, [character.equipment?.weapon, character.weaponMastery]);

  const derived = useMemo(() => {
    return calculateDerivedStats(
      finalStats,
      character.statusEffects || [],
      activeMasteryInfo,
      undefined,
      false,
      character.skills || [],
      character.equipment,
      character.shinryokuType,
      undefined,
      getBondBonus(character),
      character.base?.elementalDamageBoosts,
      character.base?.elementalResistanceBoosts,
      undefined,
      character.combatStyle
    );
  }, [finalStats, character.statusEffects, character.equipment, character.skills, character.shinryokuType, character.companions, character.base?.elementalDamageBoosts, character.base?.elementalResistanceBoosts, character.combatStyle, activeMasteryInfo]);

  const equippedSlotsCount = Object.values(character.equipment || {}).filter(Boolean).length + (character.mountedMonsterId ? 1 : 0);
  const maxInventorySize = calculateInventorySize(character.stats);

  return (
    <div 
      className="h-full flex flex-col bg-gradient-to-b from-white to-[#eef1f6] text-[#2b3648] relative overflow-hidden"
      style={{ contain: 'layout paint' }}
    >
      
      {/* Zoom Overlay */}
      {zoomedImg && createPortal(
        <div 
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/95 backdrop-blur-sm p-4 animate-in fade-in duration-300"
          onClick={() => setZoomedImg(null)}
        >
          <div className="relative max-w-4xl max-h-full" onClick={(e) => e.stopPropagation()}>
            <img src={zoomedImg} alt="Zoomed" className="w-full h-auto max-h-[85vh] rounded-2xl border border-amber-400 shadow-[0_0_50px_rgba(245,158,11,0.4)] animate-in zoom-in duration-300" />
            <button 
              onClick={() => setZoomedImg(null)}
              className="absolute -top-4 -right-4 bg-[#e3e8ef] text-white p-2 rounded-full border border-[#c3cdda] hover:bg-[#e3e8ef] shadow-xl transition-all"
            >
              <X size={24} />
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* Item Action Confirmation Modal */}
      {confirmAction && (
        <ConfirmModal
          isOpen={!!confirmAction}
          title={confirmAction.type === 'sell' ? '아이템 판매' : '아이템 삭제'}
          message={confirmAction.type === 'sell' 
            ? `"${confirmAction.item.name}"${confirmAction.isAll ? ' (전체)' : ''}을(를) 판매하시겠습니까?`
            : `"${confirmAction.item.name}"을(를) 삭제하시겠습니까? 삭제된 아이템은 복구할 수 없습니다.`
          }
          onConfirm={() => {
            if (confirmAction.type === 'sell') {
              onSellItem(confirmAction.item, confirmAction.indices, confirmAction.isAll);
            } else {
              if (confirmAction.indices.length > 1) {
                onDiscardItem(confirmAction.item, confirmAction.indices);
              } else {
                onDiscardItem(confirmAction.item, confirmAction.indices[0] as any);
              }
            }
          }}
          onClose={() => setConfirmAction(null)}
          type={confirmAction.type}
        />
      )}

      {/* Dedicated Full Modals for 4 Major Panels (독립 멀티 윈도우 스타일) */}
      {showStats && (
        <StatsModal
          character={character}
          onClose={() => setShowStats(false)}
          onIncreaseStat={onIncreaseStat}
          onChangeModal={switchPanel}
        />
      )}

      {showEquip && (
        <EquipmentModal
          character={character}
          onClose={() => setShowEquip(false)}
          onUnequipItem={onUnequipItem}
          onChangeModal={switchPanel}
          onUpdateCharacter={onUpdateCharacter}
          onEquipTitle={(titleId) => onUpdateCharacter?.({ ...character, equippedTitleId: titleId })}
        />
      )}

      {showInventory && (
        <InventoryModal
          character={character}
          onClose={() => setShowInventory(false)}
          onUseItem={onUseItem}
          onEquipItem={onEquipItem}
          onSellClick={(item, indices, isAll) => setConfirmAction({ item, indices, type: 'sell', isAll })}
          onDiscardClick={(item, indices) => setConfirmAction({ item, indices, type: 'discard' })}
          onToggleLock={onToggleItemLock}
          onToggleFavorite={onToggleItemFavorite}
          onAutoSell={onAutoSellItems}
          onChangeModal={switchPanel}
          onUpdateCharacter={onUpdateCharacter}
        />
      )}

      {showCompanion && (
        <CompanionModal
          character={character}
          inactiveCompanions={inactiveCompanions}
          onClose={() => setShowCompanion(false)}
          onSelectCompanion={onSelectCompanion}
          onRejoinCompanion={onRejoinCompanion}
          onPermanentlyDismissCompanion={onPermanentlyDismissCompanion}
          onDismissCompanion={onDismissCompanion}
          onUpdateCharacter={onUpdateCharacter}
          onZoom={setZoomedImg}
          onToggleFavoriteCompanion={onToggleFavoriteCompanion}
          onChangeModal={switchPanel}
        />
      )}

      {showShinryokuModal && (
        <ShinryokuInfoModal
          currentType={character.shinryokuType || '미개방'}
          onClose={() => setShowShinryokuModal(false)}
        />
      )}

      <RenameModal
        isOpen={showRenameModal}
        currentName={character.name}
        onClose={() => setShowRenameModal(false)}
        onConfirm={(newName) => onUpdateCharacter?.({ ...character, name: newName })}
      />

      {showCpDetailModal && (
        <CombatPowerDetailModal
          entity={character}
          onClose={() => setShowCpDetailModal(false)}
        />
      )}

      {/* Combat Style Genealogy Fullscreen Modal */}
      {showCombatStyleModal && createPortal(
        <div className="game-overlay fixed inset-0 z-[150] flex flex-col bg-[#070b16]/95 backdrop-blur-md text-[#2b3648] animate-fadeIn overflow-y-auto custom-scrollbar">
          <div className="sticky top-0 z-20 bg-white backdrop-blur-md border-b border-amber-400 px-6 py-4 flex items-center justify-between shadow-lg">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-amber-100 text-amber-700 rounded-xl border border-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.3)]">
                <Sword size={24} />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-amber-700 flex items-center gap-2">
                  {character.name}의 전투 계열 & 전직 정보
                </h3>
                <p className="text-xs text-[#5b6a82]">
                  현재 전투 계열 고유 능력치 보너스 및 차세대 전직 계보도
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowCombatStyleModal(false)}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#3d4b61] hover:text-white bg-[#e3e8ef] hover:bg-[#e3e8ef] rounded-xl border border-[#c3cdda] transition-all shadow-md active:scale-95"
            >
              <X size={18} />
              <span>닫기 (Close)</span>
            </button>
          </div>

          <div className="max-w-5xl w-full mx-auto p-4 sm:p-6 space-y-6 my-auto">
            <PromotionMasteryProgressBar target={character} />
            {/* Style summary info */}
            {character.combatStyle && COMBAT_STYLE_CONFIG[character.combatStyle] ? (
              <div className="bg-white rounded-2xl p-5 border border-amber-300 shadow-xl space-y-4">
                <div className="flex items-center justify-between border-b border-[#c3cdda] pb-3">
                  <span className="text-xs sm:text-sm font-bold text-[#3d4b61] uppercase tracking-wider flex items-center gap-2">
                    <Sparkles size={16} className="text-amber-700" />
                    현재 장착 중인 전투 계열
                  </span>
                  <span className={`text-xs font-extrabold px-3 py-1 rounded-lg border ${COMBAT_STYLE_CONFIG[character.combatStyle].bgColor} ${COMBAT_STYLE_CONFIG[character.combatStyle].borderColor} ${COMBAT_STYLE_CONFIG[character.combatStyle].color}`}>
                    {COMBAT_STYLE_CONFIG[character.combatStyle].label} ({COMBAT_STYLE_CONFIG[character.combatStyle].tier}차 전직)
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#2b3648] leading-relaxed font-medium">
                  {COMBAT_STYLE_CONFIG[character.combatStyle].description}
                </p>
                <div className="text-xs sm:text-sm text-amber-700 font-semibold bg-amber-100 p-3 rounded-xl border border-amber-300 flex flex-wrap items-center justify-between gap-2">
                  <span>🎯 특화 무기: <strong className="text-amber-700">{COMBAT_STYLE_CONFIG[character.combatStyle].specialtyText}</strong></span>
                  <span className="text-xs font-bold text-amber-700 bg-amber-100 px-2.5 py-1 rounded border border-amber-400">
                    기본 공격력/마법력 +{getCombatStyleBonusPercent(COMBAT_STYLE_CONFIG[character.combatStyle].tier)}%
                  </span>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl p-5 border border-[#c3cdda] shadow-xl text-center space-y-2">
                <p className="text-sm font-bold text-[#3d4b61]">현재 지정된 전투 계열이 없습니다.</p>
                <p className="text-xs text-[#5b6a82] leading-relaxed">
                  영지 내 <strong className="text-amber-700">[전투 스타일 훈련소]</strong>에서 1차 전투 계열(검사, 창술사, 버서커, 권사, 궁수, 도적, 거너, 마법사, 에너지술사 등)을 수련하여 전직할 수 있습니다.
                </p>
              </div>
            )}
            <div className="text-center pt-2">
              <button
                onClick={() => setShowCombatStyleModal(false)}
                className="px-6 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl shadow-lg transition-all"
              >
                닫기
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Potential Detail Modal (플레이어 잠재력 확인 모달) */}
      {showPotentialModal && createPortal(
        <div className="game-overlay fixed inset-0 z-[160] flex items-center justify-center p-3 sm:p-4 bg-[#070b16]/85 backdrop-blur-sm text-[#2b3648] animate-fadeIn">
          <div className="w-full max-w-md bg-white border border-amber-400 rounded-2xl p-4 sm:p-5 shadow-2xl space-y-3.5 max-h-[90vh] overflow-y-auto custom-scrollbar">
            {/* Header */}
            <div className="flex items-center justify-between pb-2.5 border-b border-[#c3cdda]">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-amber-100 text-amber-700 border border-amber-400">
                  <Sparkles size={16} />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-amber-700">
                    플레이어 잠재력 현황
                  </h3>
                  <p className="text-[10px] text-[#5b6a82]">
                    영혼의 직관으로 자각한 잠재력 한계치입니다.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPotentialModal(false)}
                className="p-1.5 rounded-lg bg-[#e3e8ef] hover:bg-[#e3e8ef] text-[#5b6a82] hover:text-white transition"
              >
                <X size={16} />
              </button>
            </div>

            {/* Current Status Card */}
            <div className="bg-[#eef1f6] border border-amber-400 rounded-xl p-3 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-[#5b6a82] block font-medium">현재 잠재력 한계</span>
                <span className="text-base sm:text-lg font-black text-amber-700">
                  {character.liberationPotential || ClassTier.FIRST}
                </span>
                <span className="text-[10px] text-[#5b6a82] block mt-0.5">
                  현재 해방: {currentClassLabel} (Lv.{character.level})
                </span>
              </div>

              <div className="text-right">
                <span className="text-[10px] text-[#5b6a82] block">최후의 시련</span>
                <span className={`text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-md inline-block mt-0.5 ${
                  character.hasClearedFinalTrial || character.finalTrialCleared
                    ? 'bg-emerald-100 text-emerald-700 border border-emerald-400'
                    : 'bg-rose-100 text-rose-700 border border-rose-300'
                }`}>
                  {character.hasClearedFinalTrial || character.finalTrialCleared ? '통과 완료' : '미통과'}
                </span>
              </div>
            </div>

            {/* Potential Tiers List */}
            {(() => {
              const pureCP = getCompanionPureCP(character);
              const tierOrder = [ClassTier.NONE, ClassTier.FIRST, ClassTier.SECOND, ClassTier.LAST, ClassTier.FINAL];
              const curTierRank = tierOrder.indexOf(character.classTier || ClassTier.NONE);
              const potRank = tierOrder.indexOf((character.liberationPotential || ClassTier.FIRST) as ClassTier);

              const stageRows = [
                {
                  num: 1,
                  tier: ClassTier.FIRST,
                  name: '퍼스트 클래스',
                  reqLevel: 30,
                  reqCP: 5000,
                  badgeBg: 'bg-amber-100 text-amber-700 border-amber-400',
                  isPotCleared: true,
                  potLabel: '기본 부여',
                  isTrialCleared: Boolean(character.hasClearedFirstTrial || (character as any).firstTrialCleared),
                  isLiberated: curTierRank >= 1 || Boolean(character.firstClassName && character.firstClassName !== '미정'),
                  trialBtnLabel: '⚔️ 해방 시련'
                },
                {
                  num: 2,
                  tier: ClassTier.SECOND,
                  name: '세컨드 클래스',
                  reqLevel: 100,
                  reqCP: 25000,
                  badgeBg: 'bg-blue-100 text-blue-700 border-blue-400',
                  isPotCleared: potRank >= 2,
                  potLabel: potRank >= 2 ? '돌파 완료' : '돌파 필요',
                  isTrialCleared: Boolean(character.hasClearedSecondTrial || (character as any).secondTrialCleared),
                  isLiberated: curTierRank >= 2 || Boolean(character.secondClassName),
                  trialBtnLabel: '⚔️ 해방 시련'
                },
                {
                  num: 3,
                  tier: ClassTier.LAST,
                  name: '라스트 클래스',
                  reqLevel: 300,
                  reqCP: 100000,
                  badgeBg: 'bg-purple-100 text-purple-700 border-purple-400',
                  isPotCleared: potRank >= 3,
                  potLabel: potRank >= 3 ? '돌파 완료' : '돌파 필요',
                  isTrialCleared: Boolean(character.hasClearedLastTrial || (character as any).lastTrialCleared),
                  isLiberated: curTierRank >= 3 || Boolean(character.lastClassName),
                  trialBtnLabel: '⚔️ 해방 시련'
                },
                {
                  num: 4,
                  tier: ClassTier.FINAL,
                  name: '파이널 클래스',
                  reqLevel: 1000,
                  reqCP: 500000,
                  badgeBg: 'bg-rose-100 text-rose-700 border-rose-400',
                  isPotCleared: potRank >= 4,
                  potLabel: potRank >= 4 ? '돌파 완료' : '돌파 필요',
                  isTrialCleared: Boolean(character.hasClearedFinalTrial || character.finalTrialCleared),
                  isLiberated: curTierRank >= 4 || Boolean(character.finalClassName),
                  trialBtnLabel: '⚔️ 최후의 시련'
                }
              ];

              return (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#3d4b61]">단계별 돌파 & 클래스 해방 시련</span>
                    <span className="text-[10px] font-mono text-amber-700 font-bold">
                      순수 전투력: {pureCP.toLocaleString()} CP
                    </span>
                  </div>

                  {stageRows.map(row => {
                    const isLevelMet = (character.level || 1) >= row.reqLevel;
                    const isCpMet = pureCP >= row.reqCP;
                    const canChallenge = row.isPotCleared && isLevelMet && isCpMet && !row.isTrialCleared && !row.isLiberated;

                    return (
                      <div key={row.tier} className="bg-[#eef1f6] px-3 py-2 rounded-xl border border-[#c3cdda] flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`w-5 h-5 rounded-md text-[10px] font-bold flex items-center justify-center border shrink-0 ${row.badgeBg}`}>
                            {row.num}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-bold text-[#2b3648]">{row.name}</span>
                              <span className="text-[10px] text-[#5b6a82]">
                                Lv.{row.reqLevel} · {row.reqCP.toLocaleString()} CP
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                            row.isPotCleared
                              ? 'text-emerald-700 bg-emerald-100 border-emerald-400'
                              : 'text-[#6b7a90] bg-white border-[#c3cdda]'
                          }`}>
                            {row.potLabel}
                          </span>

                          {row.isLiberated ? (
                            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-400">
                              ✅ 해방 완료
                            </span>
                          ) : row.isTrialCleared ? (
                            <>
                              <span className="text-[10px] font-bold text-cyan-700 bg-cyan-100 px-2 py-0.5 rounded border border-cyan-400">
                                시련 통과
                              </span>
                              {onLiberateClass && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowPotentialModal(false);
                                    onLiberateClass(row.tier);
                                  }}
                                  className="text-[10px] font-bold px-2.5 py-1 rounded bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-slate-950 border border-amber-300 shadow cursor-pointer transition active:scale-95"
                                >
                                  🌟 해방
                                </button>
                              )}
                            </>
                          ) : row.isPotCleared ? (
                            canChallenge && onStartClassTrial ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setShowPotentialModal(false);
                                  onStartClassTrial(row.tier);
                                }}
                                className="text-[10px] font-bold px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white border border-rose-400 shadow cursor-pointer transition active:scale-95"
                              >
                                {row.trialBtnLabel}
                              </button>
                            ) : (
                              <span
                                className="text-[10px] font-bold px-2 py-0.5 rounded bg-white text-[#5b6a82] border border-[#c3cdda]"
                                title={!isLevelMet ? `레벨 ${row.reqLevel} 이상 필요` : `순수 전투력 ${row.reqCP.toLocaleString()} 이상 필요`}
                              >
                                🔒 {!isLevelMet ? `Lv.${row.reqLevel} 필요` : `CP 부족`}
                              </span>
                            )
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}

            {/* Guide Footer */}
            <div className="bg-[#eef1f6] p-2.5 rounded-xl border border-[#c3cdda] text-[10px] text-[#5b6a82] text-center leading-relaxed">
              잠재력 돌파 + 해방 조건(레벨 및 순수 전투력) 충족 시 즉시 [해방 시련]에 도전할 수 있으며, 시련 통과 시 [해방] 버튼으로 클래스를 각성할 수 있습니다.
            </div>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => setShowPotentialModal(false)}
                className="w-full py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl shadow transition-all active:scale-98"
              >
                확인
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Top Header */}
      <div className="p-3 bg-gradient-to-b from-white to-[#dfe6ef] border border-[#9fb0c6] rounded-t-lg relative shrink-0 overflow-hidden">
        {/* Top Shinryoku Accent Bar */}
        <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${shinryokuTheme.topBar}`} />



        <div className="flex justify-between items-start mb-2 relative z-10">
          <div className="flex items-start gap-3.5">
            {finalPlayerVisualUrl && (
              <div 
                onClick={() => setZoomedImg(finalPlayerVisualUrl)}
                className={`w-16 h-20 sm:w-20 sm:h-24 rounded-2xl border-2 ${shinryokuTheme.avatarBorder} overflow-hidden shrink-0 cursor-zoom-in hover:brightness-110 transition-all group shadow-[0_0_24px_rgba(251,191,36,.25)]`}
              >
                <img src={finalPlayerVisualUrl} className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform" alt="Avatar" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <h2 className="text-lg sm:text-2xl font-black text-[#1d2c44] tracking-wide flex items-center gap-1.5 flex-wrap min-w-0">
                  <span className="truncate max-w-[140px] sm:max-w-none">{character.name}</span>
                  <button
                    type="button"
                    onClick={() => setShowRenameModal(true)}
                    className="p-1 text-[#5b6a82] hover:text-amber-700 hover:bg-[#e3e8ef] rounded-lg transition-all border border-transparent hover:border-amber-400 shrink-0"
                    title="이름 변경"
                  >
                    <Edit2 size={13} />
                  </button>
                  <span className="inline-flex items-center whitespace-nowrap shrink-0 text-[10px] sm:text-xs font-sans bg-white text-[#3d4b61] px-1.5 sm:px-2 py-0.5 rounded border border-[#c3cdda] font-mono">
                    Lv.{character.level}/{getCharacterMaxLevel(character, character.base)}
                    {character.level >= getCharacterMaxLevel(character, character.base) && (
                      <span className="ml-1 text-[9px] sm:text-[10px] font-black text-amber-700">MAX</span>
                    )}
                  </span>
                </h2>
                {/* Class Name Badge */}
                <div className={`flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-lg border ${tierBadgeBg} ${tierColor} shadow-sm`}>
                  <Sparkles size={11} className="shrink-0" />
                  <span>{currentClassName}</span>
                  <span className="text-[10px] opacity-80 font-normal">[{currentClassLabel}]</span>
                </div>
              </div>
              <div className="flex space-x-2 text-xs text-[#6b7a90] mt-0.5">
                <span>{character.race} / {character.gender}</span>
                <span>{character.age}</span>
              </div>
              <div className="text-xs text-[#8d99ab] mt-0.5 flex items-center gap-1.5 flex-wrap">
                <span>{character.nation}</span>
                {equippedTitle && (
                  <span className={`font-bold ${RARITY_COLORS[equippedTitle.rarity]?.split(' ')[0] || 'text-amber-700'}`}>
                    [{equippedTitle.name}]
                  </span>
                )}
                {getBondBonus(character) > 0 && (
                  <span className="text-pink-700 font-bold flex items-center gap-1 bg-pink-100 px-1.5 rounded border border-pink-300">
                    <Heart size={10} className="fill-current"/> +{Math.round(getBondBonus(character) * 100)}%
                  </span>
                )}
              </div>
              
              {/* Job & Combat Style Badges */}
              <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                <div className={`flex items-center gap-1 text-[10px] font-bold ${jobInfo.color} bg-[#eef1f6] px-2 py-0.5 rounded border border-[#c3cdda]`}>
                  <jobInfo.icon size={11} />
                  {jobInfo.label}
                </div>
                {character.combatStyle && COMBAT_STYLE_CONFIG[character.combatStyle] ? (
                  <button 
                    type="button"
                    onClick={() => setShowCombatStyleModal(true)}
                    className={`flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border border-[#8796ab] bg-gradient-to-b from-white to-[#cdd5e0] text-[#2c4a73] hover:brightness-105 transition-all`} 
                  >
                    <Sword size={11} />
                    {COMBAT_STYLE_CONFIG[character.combatStyle].label}
                    <ChevronRight size={10} />
                  </button>
                ) : (
                  <button 
                    type="button"
                    onClick={() => setShowCombatStyleModal(true)}
                    className="flex items-center gap-1 text-[10px] font-bold text-[#5b6a82] bg-[#eef1f6] hover:bg-[#e3e8ef] px-2 py-0.5 rounded border border-[#c3cdda]" 
                  >
                    <Sword size={11} />
                    계열 미지정
                  </button>
                )}
                {/* 1차 전투역할 배지 */}
                {character.battleRole && character.battleRole !== BattleRole.NONE && (
                  <div 
                    className={`flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border ${
                      character.battleRole === BattleRole.ALLROUNDER
                        ? 'text-amber-700 bg-gradient-to-r from-purple-50 to-amber-50 border-amber-400 shadow-sm shadow-amber-500/20'
                        : character.battleRole === BattleRole.DEALER
                        ? 'text-rose-700 bg-rose-100 border-rose-300'
                        : character.battleRole === BattleRole.TANKER
                        ? 'text-sky-700 bg-sky-100 border-sky-300'
                        : 'text-emerald-700 bg-emerald-100 border-emerald-300'
                    }`}
                    title={`1차 전투역할: ${character.battleRole}`}
                  >
                    <Target size={11} />
                    <span>{character.battleRole}</span>
                  </div>
                )}
                {/* 2차 전투역할 배지 */}
                {character.secondaryBattleRole && character.secondaryBattleRole !== SecondaryBattleRole.NONE && SECONDARY_ROLE_INFOS[character.secondaryBattleRole] && (
                  <div 
                    className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border bg-purple-100 border-purple-400 text-purple-700 shadow-sm"
                    title={`2차 전투역할: ${SECONDARY_ROLE_INFOS[character.secondaryBattleRole].title}\n효과: ${SECONDARY_ROLE_INFOS[character.secondaryBattleRole].effects.join(', ')}`}
                  >
                    <Sparkles size={11} className="text-purple-700" />
                    <span>2차: {SECONDARY_ROLE_INFOS[character.secondaryBattleRole].title}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Wealth & Status Row */}
        <div className="mt-3 flex items-center justify-between text-xs bg-[#eef1f6] p-2 rounded-xl border border-[#c3cdda]">
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center text-amber-700 font-mono text-xs font-bold">
              <Coins size={12} className="mr-1.5 text-amber-700" />
              {character.money.toLocaleString()} G
            </div>
            <div className="flex items-center gap-3 text-[11px]">
              {character.job === JobType.SOLDIER ? (
                <div className="flex items-center text-blue-700 font-mono font-bold" title="군인 공적">
                  <Award size={11} className="mr-1 text-blue-700" />
                  공적 {(character.militaryData?.merit || 0).toLocaleString()}
                </div>
              ) : character.job === JobType.MERCENARY ? (
                <div className="flex items-center text-red-700 font-mono font-bold" title="용병 명성">
                  <Award size={11} className="mr-1 text-red-700" />
                  명성 {(character.mercenaryData?.reputation || character.fame || 0).toLocaleString()}
                </div>
              ) : (
                <div className="flex items-center text-amber-700 font-mono font-bold" title="명성">
                  <Award size={11} className="mr-1 text-amber-700" />
                  명성 {(character.fame || 0).toLocaleString()}
                </div>
              )}
              <div className={`flex items-center ${infamyStage.color} font-mono font-bold`}>
                <Gavel size={11} className="mr-1" />
                {character.infamy || 0} ({infamyStage.label})
              </div>
            </div>
          </div>
          {/* Shinryoku Type Badge as Interactive Button */}
          <button
            type="button"
            onClick={() => setShowShinryokuModal(true)}
            className={`flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg border ${shinryokuTheme.badgeBg} shadow-sm cursor-pointer hover:scale-[1.03] hover:brightness-110 active:scale-95 transition-all select-none`}
            title="신력 계통 정보 및 상성표 보기"
          >
            <shinryokuTheme.icon size={12} className="shrink-0 text-amber-700" />
            <span className="truncate">{character.shinryokuType !== "미개방" ? character.shinryokuType : "신력 미개방"}</span>
            <Info size={10} className="ml-0.5 text-[#3d4b61] opacity-70 shrink-0" />
          </button>
        </div>

        {character.statusEffects && character.statusEffects.length > 0 && (
          <div className="mt-2.5 flex flex-wrap relative z-20">
            {character.statusEffects.map((status, idx) => (<StatusBadge key={`${status.name}_${idx}`} status={status} />))}
          </div>
        )}

        {/* HP / MP / EXP Progress */}
        <div className="mt-3 space-y-1.5">
          <HealthBar 
            current={displayedHp} 
            max={finalStats.maxHp} 
            shield={character.statusEffects?.find(s => s.name === '마나 쉴드')?.val || 0}
          />
          <HealthBar 
            current={displayedMp} 
            max={finalStats.maxMp} 
            color="bg-blue-600"
          />
          <div className="h-1.5 bg-[#e3e8ef] rounded-full overflow-hidden mt-1">
            <div className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 shadow-[inset_0_1px_0_rgba(255,255,255,.35)]" style={{ width: `${Math.min(100, (character.currentExp / character.maxExp) * 100)}%` }}></div>
          </div>
          <div className="text-center text-[9px] text-[#6b7a90] font-mono">
            EXP {character.currentExp} / {character.maxExp} ({(character.currentExp / character.maxExp * 100).toFixed(1)}%)
          </div>

          {/* 피로도 (Fatigue) Progress Bar */}
          {(() => {
            const fatigue = Math.min(100, Math.max(0, character.fatigue || 0));
            const isOverworked = fatigue >= 100;
            const barColor = isOverworked 
              ? 'bg-gradient-to-r from-red-600 to-rose-500 animate-pulse' 
              : fatigue >= 80 
              ? 'bg-gradient-to-r from-amber-600 to-orange-500' 
              : fatigue >= 50 
              ? 'bg-gradient-to-r from-yellow-600 to-amber-500' 
              : 'bg-gradient-to-r from-emerald-600 to-teal-500';
            const penaltyPercent = fatigue >= 80 ? Math.round(((Math.min(100, fatigue) - 80) / 20) * 50) : 0;
            const statusLabel = isOverworked 
              ? '과로 (모든 능력치 50% 감소)' 
              : fatigue >= 80 
              ? `극심한 피로 (능력치 ${penaltyPercent}% 감소)` 
              : fatigue >= 50 
              ? '피로함' 
              : fatigue >= 20 
              ? '다소 피로' 
              : '상쾌함';
            const labelColor = isOverworked 
              ? 'text-red-700 font-bold animate-pulse' 
              : fatigue >= 80 
              ? 'text-orange-700' 
              : fatigue >= 50 
              ? 'text-yellow-700' 
              : 'text-emerald-700';

            return (
              <div className={`pt-1.5 pb-1 px-2 rounded-lg border ${isOverworked ? 'bg-red-100 border-red-300 shadow-[0_0_10px_rgba(239,68,68,0.2)]' : 'bg-[#eef1f6] border-[#c3cdda]'} space-y-1`}>
                <div className="flex items-center justify-between text-[10px]">
                  <span className="flex items-center gap-1 text-[#5b6a82] font-medium">
                    <Activity size={11} className={isOverworked ? 'text-red-700 animate-bounce' : 'text-[#5b6a82]'} />
                    피로도
                  </span>
                  <span className={`text-[10px] font-medium ${labelColor}`}>
                    {fatigue} / 100 ({statusLabel})
                  </span>
                </div>
                <div className="h-1.5 bg-[#e3e8ef] rounded-full overflow-hidden">
                  <div 
                    className={`h-full transition-all duration-300 ${barColor}`} 
                    style={{ width: `${fatigue}%` }}
                  />
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* 5대 카테고리 퀵 허브 탭 바 */}
      <div className="grid grid-cols-5 gap-1 shrink-0 px-1 py-1.5">
        {([
          { id: 'summary', label: '요약/신분' },
          { id: 'stats', label: '능력치' },
          { id: 'gear', label: '장비/가방' },
          { id: 'social', label: '동료/인맥' },
          { id: 'skills', label: '스킬/숙련' }
        ] as const).map(t => (
          <button
            key={t.id}
            type="button"
            onClick={() => setHubTab(t.id)}
            className={`rounded-md border px-1 py-1.5 text-[11px] sm:text-xs font-black truncate shadow-[inset_0_1px_0_rgba(255,255,255,.7),0_1px_0_rgba(0,0,0,.2)] active:translate-y-px cursor-pointer ${
              hubTab === t.id
                ? 'border-[#a4560c] bg-gradient-to-b from-[#ffd27a] to-[#f08c1d] text-[#4a2400]'
                : 'border-[#8796ab] bg-gradient-to-b from-white to-[#cdd5e0] text-[#3d4b61] hover:brightness-105'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 퍼스트 클래스 해방이 가능하면 어느 탭에서든 바로 갈 수 있게 알려 준다 */}
      {getFirstLiberationState(character) && (
        <button
          type="button"
          onClick={() => setShowPotentialModal(true)}
          className="shrink-0 w-full px-3 py-2 bg-purple-100 hover:bg-purple-100 border-b border-purple-400 text-xs font-black text-amber-700 text-left cursor-pointer"
        >
          ✨ {getFirstLiberationState(character) === 'ready' ? '퍼스트 클래스 해방 시련에 도전할 수 있습니다' : '시련 통과! 퍼스트 클래스를 해방하세요'} · 잠재력 창 열기 ›
        </button>
      )}

      {/* Main Hub Body - Tabbed Mobile-First Layout */}
      <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 custom-scrollbar bg-transparent space-y-3.5">
        
        {/* Major Interactive Hub Tile Grid */}
        {hubTab !== 'summary' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
          
          {/* 1. 스탯 */}
          {hubTab === 'stats' && (
          <button
            type="button"
            onClick={() => setActiveModal('stats')}
            className="group relative p-2.5 sm:p-3 bg-[#eef1f6] hover:bg-[#eef1f6] border border-amber-400 hover:border-amber-400 rounded-xl sm:rounded-2xl transition-all shadow-md text-left flex flex-col justify-between active:scale-95 cursor-pointer min-h-[76px]"
          >
            <div className="flex items-center justify-between w-full">
              <div className="p-1.5 rounded-lg sm:rounded-xl bg-amber-100 text-amber-700 border border-amber-400 group-hover:scale-110 transition-transform">
                <BarChart2 size={16} />
              </div>
              <div className="flex items-center gap-1">
                {character.statPoints > 0 ? (
                  <span className="text-[9px] sm:text-[10px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded-md border border-amber-400 animate-pulse font-mono">
                    +{character.statPoints} P
                  </span>
                ) : (
                  <ArrowUpRight size={13} className="text-[#6b7a90] group-hover:text-amber-700 transition-colors" />
                )}
              </div>
            </div>
            <div className="mt-2 min-w-0">
              <div className="text-xs sm:text-sm font-bold text-[#2b3648] group-hover:text-amber-700 flex items-center gap-1 transition-colors">
                <span>스탯</span>
                {character.statPoints > 0 && (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
                )}
              </div>
              <div className="text-[10px] text-amber-700 font-mono mt-0.5 truncate flex items-center justify-between">
                <span>전투력 {combatPower.toLocaleString()}</span>
                <span
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowCpDetailModal(true);
                  }}
                  className="p-1 text-amber-700 hover:text-amber-700 bg-amber-100 hover:bg-amber-100 rounded border border-amber-400 text-[9px] font-sans font-bold flex items-center gap-0.5 cursor-pointer ml-1"
                  title="자세한 전투력 계산 및 순수 전투력 보기"
                >
                  <Info size={10} /> 상세
                </span>
              </div>
            </div>
          </button>
          )}

          {/* 2. 장비 */}
          {hubTab === 'gear' && (
          <>
          <button
            type="button"
            onClick={() => setActiveModal('equip')}
            className="group relative p-2.5 sm:p-3 bg-[#eef1f6] hover:bg-[#eef1f6] border border-cyan-400 hover:border-cyan-400 rounded-xl sm:rounded-2xl transition-all shadow-md text-left flex flex-col justify-between active:scale-95 cursor-pointer min-h-[76px]"
          >
            <div className="flex items-center justify-between w-full">
              <div className="p-1.5 rounded-lg sm:rounded-xl bg-cyan-100 text-cyan-700 border border-cyan-400 group-hover:scale-110 transition-transform">
                <Shield size={16} />
              </div>
              <ArrowUpRight size={13} className="text-[#6b7a90] group-hover:text-cyan-700 transition-colors" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="text-xs sm:text-sm font-bold text-[#2b3648] group-hover:text-cyan-700 transition-colors">
                장비
              </div>
              <div className="text-[10px] text-cyan-700 font-mono mt-0.5 truncate">
                {equippedSlotsCount} / 8 슬롯
              </div>
            </div>
          </button>

          {/* 3. 가방 */}
          <button
            type="button"
            onClick={() => setActiveModal('inventory')}
            className="group relative p-2.5 sm:p-3 bg-[#eef1f6] hover:bg-[#eef1f6] border border-emerald-400 hover:border-emerald-400 rounded-xl sm:rounded-2xl transition-all shadow-md text-left flex flex-col justify-between active:scale-95 cursor-pointer min-h-[76px]"
          >
            <div className="flex items-center justify-between w-full">
              <div className="p-1.5 rounded-lg sm:rounded-xl bg-emerald-100 text-emerald-700 border border-emerald-400 group-hover:scale-110 transition-transform">
                <Backpack size={16} />
              </div>
              <ArrowUpRight size={13} className="text-[#6b7a90] group-hover:text-emerald-700 transition-colors" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="text-xs sm:text-sm font-bold text-[#2b3648] group-hover:text-emerald-700 transition-colors">
                가방
              </div>
              <div className={`text-[10px] font-mono mt-0.5 truncate ${
                character.inventory.length >= maxInventorySize ? 'text-red-700 font-bold' : 'text-emerald-700'
              }`}>
                {character.inventory.length} / {maxInventorySize}
              </div>
            </div>
          </button>
          </>
          )}

          {/* 4. 동료 */}
          {hubTab === 'social' && (() => {
            const companionsWithPoints = character.companions.filter(c => (c.statPoints || 0) > 0);
            const totalCompanionPoints = companionsWithPoints.reduce((sum, c) => sum + (c.statPoints || 0), 0);
            return (
              <button
                type="button"
                onClick={() => setActiveModal('companion')}
                className="group relative p-2.5 sm:p-3 bg-[#eef1f6] hover:bg-[#eef1f6] border border-indigo-400 hover:border-indigo-400 rounded-xl sm:rounded-2xl transition-all shadow-md text-left flex flex-col justify-between active:scale-95 cursor-pointer min-h-[76px]"
              >
                <div className="flex items-center justify-between w-full">
                  <div className="p-1.5 rounded-lg sm:rounded-xl bg-indigo-100 text-indigo-700 border border-indigo-400 group-hover:scale-110 transition-transform">
                    <Users size={16} />
                  </div>
                  <div className="flex items-center gap-1">
                    {totalCompanionPoints > 0 ? (
                      <span className="text-[9px] sm:text-[10px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded-md border border-amber-400 animate-pulse font-mono">
                        +{totalCompanionPoints} P
                      </span>
                    ) : (
                      <ArrowUpRight size={13} className="text-[#6b7a90] group-hover:text-indigo-700 transition-colors" />
                    )}
                  </div>
                </div>
                <div className="mt-2 min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-[#2b3648] group-hover:text-indigo-700 flex items-center gap-1 transition-colors">
                    <span>동료</span>
                    {companionsWithPoints.length > 0 && (
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
                    )}
                  </div>
                  <div className="text-[10px] text-indigo-700 font-mono mt-0.5 truncate">
                    {character.companions.length} / {MAX_PARTY_SIZE}명
                  </div>
                </div>
              </button>
            );
          })()}

          {/* 5. 잠재력 */}
          {hubTab === 'stats' && (
          <button
            type="button"
            onClick={() => setShowPotentialModal(true)}
            className="group relative p-2.5 sm:p-3 bg-[#eef1f6] hover:bg-[#eef1f6] border border-purple-400 hover:border-purple-400 rounded-xl sm:rounded-2xl transition-all shadow-md text-left flex flex-col justify-between active:scale-95 cursor-pointer min-h-[76px]"
          >
            <div className="flex items-center justify-between w-full">
              <div className="p-1.5 rounded-lg sm:rounded-xl bg-purple-100 text-purple-700 border border-purple-400 group-hover:scale-110 transition-transform">
                <Sparkles size={16} className="text-purple-700" />
              </div>
              <ArrowUpRight size={13} className="text-[#6b7a90] group-hover:text-purple-700 transition-colors" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="text-xs sm:text-sm font-bold text-[#2b3648] group-hover:text-purple-700 transition-colors">
                잠재력
              </div>
              <div className="text-[10px] text-purple-700 font-mono mt-0.5 truncate">
                {character.liberationPotential || ClassTier.FIRST}
              </div>
            </div>
          </button>
          )}

          {/* 6. 관계망 */}
          {hubTab === 'social' && (
          <>
          <button
            type="button"
            onClick={onOpenSocial}
            disabled={!onOpenSocial}
            className="group relative p-2.5 sm:p-3 bg-[#eef1f6] hover:bg-[#eef1f6] border border-pink-400 hover:border-pink-400 rounded-xl sm:rounded-2xl transition-all shadow-md text-left flex flex-col justify-between active:scale-95 cursor-pointer min-h-[76px] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <div className="flex items-center justify-between w-full">
              <div className="p-1.5 rounded-lg sm:rounded-xl bg-pink-100 text-pink-700 border border-pink-400 group-hover:scale-110 transition-transform">
                <HeartHandshake size={16} />
              </div>
              <ArrowUpRight size={13} className="text-[#6b7a90] group-hover:text-pink-700 transition-colors" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="text-xs sm:text-sm font-bold text-[#2b3648] group-hover:text-pink-700 transition-colors">
                관계망
              </div>
              <div className="text-[10px] text-pink-700 font-mono mt-0.5 truncate">
                관계 도감
              </div>
            </div>
          </button>

          {/* 7. 가문연대기 */}
          <button
            type="button"
            onClick={onOpenChronicles}
            disabled={!onOpenChronicles}
            className="group relative p-2.5 sm:p-3 bg-[#eef1f6] hover:bg-[#eef1f6] border border-amber-400 hover:border-amber-400 rounded-xl sm:rounded-2xl transition-all shadow-md text-left flex flex-col justify-between active:scale-95 cursor-pointer min-h-[76px] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <div className="flex items-center justify-between w-full">
              <div className="p-1.5 rounded-lg sm:rounded-xl bg-amber-100 text-amber-700 border border-amber-400 group-hover:scale-110 transition-transform">
                <Scroll size={16} />
              </div>
              <ArrowUpRight size={13} className="text-[#6b7a90] group-hover:text-amber-700 transition-colors" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="text-xs sm:text-sm font-bold text-[#2b3648] group-hover:text-amber-700 transition-colors">
                가문연대기
              </div>
              <div className="text-[10px] text-amber-700 font-mono mt-0.5 truncate">
                연대기 기록
              </div>
            </div>
          </button>
          </>
          )}

          {/* 8. 스킬북 */}
          {hubTab === 'skills' && (
          <>
          <button
            type="button"
            onClick={onOpenSkillBook}
            className="group relative p-2.5 sm:p-3 bg-[#eef1f6] hover:bg-[#eef1f6] border border-yellow-400 hover:border-yellow-400 rounded-xl sm:rounded-2xl transition-all shadow-md text-left flex flex-col justify-between active:scale-95 cursor-pointer min-h-[76px]"
          >
            <div className="flex items-center justify-between w-full">
              <div className="p-1.5 rounded-lg sm:rounded-xl bg-yellow-100 text-yellow-700 border border-yellow-400 group-hover:scale-110 transition-transform">
                <BookOpen size={16} />
              </div>
              <ArrowUpRight size={13} className="text-[#6b7a90] group-hover:text-yellow-700 transition-colors" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="text-xs sm:text-sm font-bold text-[#2b3648] group-hover:text-yellow-700 transition-colors">
                스킬북
              </div>
              <div className="text-[10px] text-yellow-700 font-mono mt-0.5 truncate">
                {character.skills?.length || 0}개 습득
              </div>
            </div>
          </button>

          {/* 9. 무기숙련 */}
          <button
            type="button"
            onClick={onOpenWeaponMastery}
            className="group relative p-2.5 sm:p-3 bg-[#eef1f6] hover:bg-[#eef1f6] border border-sky-400 hover:border-sky-400 rounded-xl sm:rounded-2xl transition-all shadow-md text-left flex flex-col justify-between active:scale-95 cursor-pointer min-h-[76px]"
          >
            <div className="flex items-center justify-between w-full">
              <div className="p-1.5 rounded-lg sm:rounded-xl bg-sky-100 text-sky-700 border border-sky-400 group-hover:scale-110 transition-transform">
                <Target size={16} />
              </div>
              <ArrowUpRight size={13} className="text-[#6b7a90] group-hover:text-sky-700 transition-colors" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="text-xs sm:text-sm font-bold text-[#2b3648] group-hover:text-sky-700 transition-colors">
                무기숙련
              </div>
              <div className="text-[10px] text-sky-700 font-mono mt-0.5 truncate">
                {activeMasteryInfo ? `${WEAPON_TYPE_KOREAN[activeMasteryInfo.type] || activeMasteryInfo.type} Lv.${activeMasteryInfo.level}` : '숙련도 현황'}
              </div>
            </div>
          </button>

          {/* 10. 전문기술 */}
          <button
            type="button"
            onClick={onOpenProfessionMastery}
            className="group relative p-2.5 sm:p-3 bg-[#eef1f6] hover:bg-[#eef1f6] border border-teal-400 hover:border-teal-400 rounded-xl sm:rounded-2xl transition-all shadow-md text-left flex flex-col justify-between active:scale-95 cursor-pointer min-h-[76px]"
          >
            <div className="flex items-center justify-between w-full">
              <div className="p-1.5 rounded-lg sm:rounded-xl bg-teal-100 text-teal-700 border border-teal-400 group-hover:scale-110 transition-transform">
                <Award size={16} />
              </div>
              <ArrowUpRight size={13} className="text-[#6b7a90] group-hover:text-teal-700 transition-colors" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="text-xs sm:text-sm font-bold text-[#2b3648] group-hover:text-teal-700 transition-colors">
                전문기술
              </div>
              <div className="text-[10px] text-teal-700 font-mono mt-0.5 truncate">
                기술 숙련
              </div>
            </div>
          </button>
          </>
          )}

        </div>
        )}
        {hubTab === 'summary' && (
        <div className="bg-[#eef1f6] p-3.5 rounded-2xl border border-[#c3cdda] space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-[#5b6a82]">
            <span className="flex items-center gap-1.5 uppercase tracking-wider text-[11px]">
              <Activity size={13} className="text-amber-700" /> 핵심 전투 지표
            </span>
            <span className="text-[10px] text-[#6b7a90] font-mono">치명타 {derived.critChance.toFixed(1)}%</span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-center text-xs">
            <div className="bg-white p-1.5 rounded-xl border border-[#c3cdda]">
              <span className="text-[10px] text-red-700 block font-medium">STR</span>
              <span className="font-bold text-[#2b3648] font-mono">{finalStats.str}</span>
            </div>
            <div className="bg-white p-1.5 rounded-xl border border-[#c3cdda]">
              <span className="text-[10px] text-purple-700 block font-medium">INT</span>
              <span className="font-bold text-[#2b3648] font-mono">{finalStats.int}</span>
            </div>
            <div className="bg-white p-1.5 rounded-xl border border-[#c3cdda]">
              <span className="text-[10px] text-blue-700 block font-medium">WIS</span>
              <span className="font-bold text-[#2b3648] font-mono">{finalStats.wis}</span>
            </div>
            <div className="bg-white p-1.5 rounded-xl border border-[#c3cdda]">
              <span className="text-[10px] text-emerald-700 block font-medium">DEF</span>
              <span className="font-bold text-[#2b3648] font-mono">{finalStats.def}</span>
            </div>
            <div className="bg-white p-1.5 rounded-xl border border-[#c3cdda]">
              <span className="text-[10px] text-amber-700 block font-medium">AGI</span>
              <span className="font-bold text-[#2b3648] font-mono">{finalStats.agi}</span>
            </div>
            <div className="bg-white p-1.5 rounded-xl border border-[#c3cdda]">
              <span className="text-[10px] text-cyan-700 block font-medium">CTRL</span>
              <span className="font-bold text-[#2b3648] font-mono">{finalStats.ctrl}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-[11px] pt-1 border-t border-[#c3cdda]">
            <div className="flex justify-between items-center bg-white px-2 py-1 rounded-lg">
              <span className="text-red-700">P.ATK</span>
              <span className="font-bold font-mono text-[#2b3648]">{derived.pAtk.toFixed(1)}</span>
            </div>
            <div className="flex justify-between items-center bg-white px-2 py-1 rounded-lg">
              <span className="text-purple-700">M.ATK</span>
              <span className="font-bold font-mono text-[#2b3648]">{derived.mAtk.toFixed(1)}</span>
            </div>
            <div className="flex justify-between items-center bg-white px-2 py-1 rounded-lg">
              <span className="text-emerald-700">P.DEF</span>
              <span className="font-bold font-mono text-[#2b3648]">{derived.pDef.toFixed(1)}</span>
            </div>
            <div className="flex justify-between items-center bg-white px-2 py-1 rounded-lg">
              <span className="text-blue-700">M.DEF</span>
              <span className="font-bold font-mono text-[#2b3648]">{derived.mDef.toFixed(1)}</span>
            </div>
          </div>
        </div>
        )}

      </div>
    </div>
  );
};

export default React.memo(CharacterSheet);
