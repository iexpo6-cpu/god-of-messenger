import React, { useState, useMemo, memo } from 'react';
import { createPortal } from 'react-dom';
import { Character, Item, ItemRarity } from '../types';
import { calculateItemPrice, calculateInventorySize, getEntityAllCombatSkills } from '../utils';
import { SHINRYOKU_UI_CONFIG, WEAPON_TYPE_KOREAN } from '../constants';
import { ItemTooltip } from './CharacterSheet';
import { X, Backpack, Search, Box, Trash2, Coins, Shield, Sparkles, Filter, CheckCircle2, Lock, Unlock, Star, BarChart2, User, Zap, Sword, Info } from 'lucide-react';
import ConfirmModal from './ConfirmModal';
import ShortcutAssignModal from './ShortcutAssignModal';
import { LootSourceList } from './LootSourceList';

interface Props {
  character: Character;
  onClose: () => void;
  onUseItem: (item: Item, indices: number | number[]) => void;
  onEquipItem?: (itemIndex: number) => void;
  onSellClick: (item: Item, indices: number[], isAll?: boolean) => void;
  onDiscardClick: (item: Item, indices: number[]) => void;
  onToggleLock?: (itemIndex: number | number[]) => void;
  onToggleFavorite?: (itemIndex: number | number[]) => void;
  onAutoSell?: (maxRarity: ItemRarity, categories: string[]) => void;
  onChangeModal?: (modal: 'stats' | 'equip' | 'inventory' | 'companion') => void;
  onUpdateCharacter?: (character: Character) => void;
}

type InvTabType = 'all' | 'equip' | 'consumable' | 'etc' | 'favorite';

const RARITY_SLOTS: Record<string, string> = {
  [ItemRarity.NORMAL]: 'border-[#9aa3b1] bg-gradient-to-b from-[#e3e6ec] to-[#f6f7f9]',
  [ItemRarity.MAGIC]: 'border-[#2f7fe0] bg-gradient-to-b from-[#c4dcfa] to-[#eaf3ff]',
  [ItemRarity.RARE]: 'border-[#d9a300] bg-gradient-to-b from-[#fbe9a6] to-[#fff8dc]',
  [ItemRarity.EPIC]: 'border-[#8a46d6] bg-gradient-to-b from-[#dcc4f7] to-[#f3eaff]',
  [ItemRarity.UNIQUE]: 'border-[#e0479a] bg-gradient-to-b from-[#f9c4e0] to-[#ffecf6]',
  [ItemRarity.LEGENDARY]: 'border-[#ef7a00] bg-gradient-to-b from-[#ffd39a] to-[#fff0da]',
  [ItemRarity.MYTHTIC]: 'border-[#e0261b] bg-gradient-to-b from-[#ffb5ab] to-[#ffe6e2]',
};

// 볼록한 버튼 모양
const KEY = 'flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-black shadow-[inset_0_1px_0_rgba(255,255,255,.55),0_2px_0_rgba(0,0,0,.25)] active:translate-y-px cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
const KEY_ORANGE = 'border-[#a4560c] bg-gradient-to-b from-[#ffd27a] to-[#f08c1d] text-[#4a2400]';
const KEY_BLUE = 'border-[#1f4f8c] bg-gradient-to-b from-[#86bdf3] to-[#3575c2] text-white';
const KEY_GREY = 'border-[#8796ab] bg-gradient-to-b from-white to-[#cdd5e0] text-[#3d4b61]';
const KEY_RED = 'border-[#8c2318] bg-gradient-to-b from-[#ff9a86] to-[#d0432f] text-white';

import { getItemImage } from '../services/rpgIconService';
import { FastImage } from './common/FastImage';

interface GroupedItem {
  item: Item;
  count: number;
  indices: number[];
}

export const InventoryModal: React.FC<Props> = memo(({
  character,
  onClose,
  onUseItem,
  onEquipItem,
  onSellClick,
  onDiscardClick,
  onToggleLock,
  onToggleFavorite,
  onAutoSell,
  onChangeModal,
  onUpdateCharacter
}) => {
  const [activeTab, setActiveTab] = useState<InvTabType>('all');
  const [equipSlotFilter, setEquipSlotFilter] = useState<'all' | 'Weapon' | 'SubWeapon' | 'Body' | 'Accessory' | 'Feets' | 'Head' | 'Hand'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItemInfo, setSelectedItemInfo] = useState<{ item: Item; indices: number[]; count: number } | null>(null);
  const [useConfirmTarget, setUseConfirmTarget] = useState<{ item: Item; indices: number | number[] } | null>(null);

  const [isMobile, setIsMobile] = useState(false);

  React.useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 640);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const [position, setPosition] = useState(() => {
    if (typeof window !== 'undefined') {
      const x = Math.max(10, Math.floor((window.innerWidth - 440) / 2));
      const y = Math.max(10, Math.floor((window.innerHeight - 720) / 2));
      return { x, y };
    }
    return { x: 150, y: 100 };
  });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = React.useRef({ x: 0, y: 0 });
  const startPos = React.useRef({ x: 0, y: 0 });

  const [size, setSize] = useState(() => ({ width: 440, height: typeof window !== 'undefined' ? Math.max(480, Math.min(720, window.innerHeight - 20)) : 660 }));
  const [isResizing, setIsResizing] = useState(false);
  const resizeStart = React.useRef({ x: 0, y: 0 });
  const startSize = React.useRef({ width: 0, height: 0 });

  const handleResizeMouseDown = (e: React.MouseEvent) => {
    if (isMobile) return;
    e.stopPropagation();
    e.preventDefault();
    setIsResizing(true);
    resizeStart.current = { x: e.clientX, y: e.clientY };
    startSize.current = { ...size };
  };

  const handleResizeTouchStart = (e: React.TouchEvent) => {
    if (isMobile) return;
    e.stopPropagation();
    setIsResizing(true);
    const touch = e.touches[0];
    resizeStart.current = { x: touch.clientX, y: touch.clientY };
    startSize.current = { ...size };
  };

  React.useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      const dx = e.clientX - resizeStart.current.x;
      const dy = e.clientY - resizeStart.current.y;
      setSize({
        width: Math.max(340, Math.min(1000, startSize.current.width + dx)),
        height: Math.max(400, Math.min(900, startSize.current.height + dy))
      });
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isResizing) return;
      const touch = e.touches[0];
      const dx = touch.clientX - resizeStart.current.x;
      const dy = touch.clientY - resizeStart.current.y;
      setSize({
        width: Math.max(340, Math.min(1000, startSize.current.width + dx)),
        height: Math.max(400, Math.min(900, startSize.current.height + dy))
      });
    };

    const handleTouchEnd = () => {
      setIsResizing(false);
    };

    if (isResizing) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      window.addEventListener('touchmove', handleTouchMove);
      window.addEventListener('touchend', handleTouchEnd);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, [isResizing]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (isMobile) return;
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('input') || target.closest('select') || target.closest('a')) {
      return;
    }
    setIsDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY };
    startPos.current = { ...position };
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (isMobile) return;
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('input') || target.closest('select') || target.closest('a')) {
      return;
    }
    setIsDragging(true);
    const touch = e.touches[0];
    dragStart.current = { x: touch.clientX, y: touch.clientY };
    startPos.current = { ...position };
  };

  React.useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - dragStart.current.x;
      const dy = e.clientY - dragStart.current.y;
      setPosition({
        x: startPos.current.x + dx,
        y: startPos.current.y + dy
      });
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isDragging) return;
      const touch = e.touches[0];
      const dx = touch.clientX - dragStart.current.x;
      const dy = touch.clientY - dragStart.current.y;
      setPosition({
        x: startPos.current.x + dx,
        y: startPos.current.y + dy
      });
    };

    const handleTouchEnd = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      window.addEventListener('touchmove', handleTouchMove);
      window.addEventListener('touchend', handleTouchEnd);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, [isDragging]);

  // 숏컷 번호 지정 모달 상태
  const [shortcutTarget, setShortcutTarget] = useState<{
    name: string;
    displayName: string;
    type: 'skill' | 'item';
    icon?: string;
    imageUrl?: string;
  } | null>(null);

  const handleOpenItemShortcutModal = (item: Item) => {
    setShortcutTarget({
      name: `[ITEM] ${item.name}`,
      displayName: item.name,
      type: 'item',
      imageUrl: item.imageUrl
    });
  };

  const handleAssignSlot = (slotIndex: number) => {
    if (!shortcutTarget || !onUpdateCharacter) return;
    const current = Array.from({ length: 10 }, (_, i) => (character.skillShortcuts || [])[i] || '');
    
    // 이미 다른 슬롯에 등록되어 있다면 비우기 (포맷된 이름 및 일반 이름 검사)
    const prevIdx = current.findIndex(s => s === shortcutTarget.name || s === shortcutTarget.displayName);
    if (prevIdx !== -1) {
      current[prevIdx] = '';
    }
    
    // 선택한 번호 슬롯에 등록
    current[slotIndex] = shortcutTarget.name;
    
    onUpdateCharacter({
      ...character,
      skillShortcuts: current
    });
  };

  const handleRemoveShortcut = (nameToRemove?: string) => {
    if (!onUpdateCharacter) return;
    const target = nameToRemove || shortcutTarget?.name;
    if (!target) return;
    const rawTarget = target.replace(/^\[ITEM\]\s*/, '');
    
    const current = Array.from({ length: 10 }, (_, i) => (character.skillShortcuts || [])[i] || '');
    const prevIdx = current.findIndex(s => s === target || s === rawTarget);
    if (prevIdx !== -1) {
      current[prevIdx] = '';
    }
    
    onUpdateCharacter({
      ...character,
      skillShortcuts: current
    });
  };

  const handleToggleShortcut = (itemName: string) => {
    const foundItem = (character.inventory || []).find(i => i.name === itemName);
    if (foundItem) {
      handleOpenItemShortcutModal(foundItem);
    } else {
      setShortcutTarget({
        name: `[ITEM] ${itemName}`,
        displayName: itemName,
        type: 'item'
      });
    }
  };

  const handleRemoveShortcutAtIndex = (slotIdx: number) => {
    if (!onUpdateCharacter) return;
    const current = Array.from({ length: 10 }, (_, i) => (character.skillShortcuts || [])[i] || '');
    current[slotIdx] = '';
    onUpdateCharacter({
      ...character,
      skillShortcuts: current
    });
  };

  // Auto-sell states
  const [autoSellRarity, setAutoSellRarity] = useState<ItemRarity>(ItemRarity.NORMAL);
  const [autoSellCategories, setAutoSellCategories] = useState<string[]>(['equip', 'consumable', 'etc']);
  const [autoSellConfirmState, setAutoSellConfirmState] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    isAlert: boolean;
  } | null>(null);

  const handleAutoSellCategoryToggle = (category: string) => {
    setAutoSellCategories(prev => {
      if (prev.includes(category)) {
        return prev.filter(c => c !== category);
      } else {
        return [...prev, category];
      }
    });
  };

  const equipTypes = ['Weapon', 'SubWeapon', 'Head', 'Body', 'Feet', 'Hand', 'Accessory', '무기', '보조무기', '투구', '모자', '갑옷', '상의', '하의', '장갑', '신발', '장신구', '반지', '목걸이'];
  const consumTypes = ['Consumable', '소비', '물약', '음식', '소모품'];

  const handleAutoSellClick = () => {
    const rarityPriority: Record<ItemRarity, number> = {
      [ItemRarity.NORMAL]: 1,
      [ItemRarity.MAGIC]: 2,
      [ItemRarity.RARE]: 3,
      [ItemRarity.EPIC]: 4,
      [ItemRarity.UNIQUE]: 5,
      [ItemRarity.LEGENDARY]: 6,
      [ItemRarity.MYTHTIC]: 7,
    };

    const maxPriority = rarityPriority[autoSellRarity] || 1;

    let soldCount = 0;
    let totalEarned = 0;
    const indicesToSell: number[] = [];

    character.inventory.forEach((item, index) => {
      if (item.locked) return;

      const itemPriority = rarityPriority[item.rarity] || 1;
      if (itemPriority > maxPriority) return;

      let matchesCategory = false;
      if (autoSellCategories.includes('equip') && equipTypes.includes(item.type)) {
        matchesCategory = true;
      }
      if (autoSellCategories.includes('consumable') && consumTypes.includes(item.type)) {
        matchesCategory = true;
      }
      if (autoSellCategories.includes('etc') && !equipTypes.includes(item.type) && !consumTypes.includes(item.type)) {
        matchesCategory = true;
      }

      if (matchesCategory) {
        soldCount++;
        totalEarned += calculateItemPrice(item);
        indicesToSell.push(index);
      }
    });

    if (soldCount === 0) {
      setAutoSellConfirmState({
        isOpen: true,
        title: '자동 판매 알림',
        message: '설정한 조건에 부합하는 판매 대상 아이템이 인벤토리에 없습니다. (잠긴 아이템 제외)',
        onConfirm: () => setAutoSellConfirmState(null),
        isAlert: true,
      });
      return;
    }

    setAutoSellConfirmState({
      isOpen: true,
      title: '조건 자동 판매 확인',
      message: `설정한 조건(${autoSellRarity} 이하, 선택된 카테고리)에 해당하는 아이템 총 ${soldCount}개를 일괄 판매하시겠습니까?\n예상 획득 골드: ${totalEarned.toLocaleString()} G\n(※ 잠긴 아이템은 보호됩니다.)`,
      onConfirm: () => {
        if (onAutoSell) {
          onAutoSell(autoSellRarity, autoSellCategories);
        } else {
          indicesToSell.sort((a, b) => b - a).forEach(idx => {
            const it = character.inventory[idx];
            if (it) onSellClick(it, [idx], false);
          });
        }
        setAutoSellConfirmState(null);
      },
      isAlert: false,
    });
  };

  const groupedItems = useMemo((): GroupedItem[] => {
    const grouped: Record<string, GroupedItem> = {};

    (character.inventory || []).forEach((rawItem, originalIndex) => {
      const itemName = rawItem.name || (rawItem as any).item || '알 수 없는 아이템';
      const item: Item = rawItem.name ? rawItem : ({ ...rawItem, name: itemName } as Item);

      if (activeTab === 'equip') {
        if (!equipTypes.includes(item.type)) return;
        const t = (item.type || '').toLowerCase();
        if (equipSlotFilter === 'Weapon' && (t.includes('subweapon') || t.includes('보조무기') || !(t.includes('weapon') || t.includes('무기')))) return;
        if (equipSlotFilter === 'SubWeapon' && !(t.includes('subweapon') || t.includes('보조무기') || t.includes('방패'))) return;
        if (equipSlotFilter === 'Body' && !(t.includes('body') || t.includes('갑옷') || t.includes('상의') || t.includes('하의') || t.includes('의복'))) return;
        if (equipSlotFilter === 'Accessory' && !(t.includes('accessory') || t.includes('장신구') || t.includes('반지') || t.includes('목걸이') || t.includes('귀걸이'))) return;
        if (equipSlotFilter === 'Feets' && !(t.includes('feet') || t.includes('feets') || t.includes('신발') || t.includes('발'))) return;
        if (equipSlotFilter === 'Head' && !(t.includes('head') || t.includes('투구') || t.includes('모자') || t.includes('머리'))) return;
        if (equipSlotFilter === 'Hand' && !(t.includes('hand') || t.includes('장갑') || t.includes('손'))) return;
      }
      if (activeTab === 'consumable' && !consumTypes.includes(item.type)) return;
      if (activeTab === 'etc' && (equipTypes.includes(item.type) || consumTypes.includes(item.type))) return;
      if (activeTab === 'favorite' && !item.favorite) return;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = item.name.toLowerCase().includes(q);
        const matchesType = item.type.toLowerCase().includes(q);
        const matchesDesc = (item.description || '').toLowerCase().includes(q);
        if (!matchesName && !matchesType && !matchesDesc) return;
      }

      const isStackable = !equipTypes.includes(item.type);

      if (isStackable) {
        const groupKey = `${item.name}-${item.rarity}-${item.type}-${!!item.locked}-${!!item.favorite}`;
        if (grouped[groupKey]) {
          grouped[groupKey].count += 1;
          grouped[groupKey].indices.push(originalIndex);
        } else {
          grouped[groupKey] = {
            item,
            count: 1,
            indices: [originalIndex]
          };
        }
      } else {
        const uniqueKey = `${item.name}-${originalIndex}`;
        grouped[uniqueKey] = {
          item,
          count: 1,
          indices: [originalIndex]
        };
      }
    });

    return Object.values(grouped);
  }, [character.inventory, activeTab, searchQuery, equipSlotFilter]);

  const maxCapacity = useMemo(() => calculateInventorySize(character.stats), [character.stats]);
  const isFull = character.inventory.length >= maxCapacity;

  // 칸은 가득 찬 격자로 보이게: 최소 48칸, 넘치면 8칸 단위로 (가방 최대치까지)
  const emptyCount = Math.max(0, Math.min(maxCapacity, Math.max(48, Math.ceil(groupedItems.length / 8) * 8)) - groupedItems.length);

  return createPortal(
    <div className="fixed inset-0 z-[120] pointer-events-none animate-in fade-in duration-200">
      <div
        style={isMobile ? {
          position: 'fixed',
          left: '8px',
          top: 'max(env(safe-area-inset-top, 0px), 12px)',
          width: 'calc(100vw - 16px)',
          height: 'calc(100dvh - max(env(safe-area-inset-top, 0px), 12px) - 84px)'
        } : {
          position: 'fixed',
          left: `${position.x}px`,
          top: `${position.y}px`,
          width: `${size.width}px`,
          height: `${size.height}px`
        }}
        className="flex flex-col overflow-hidden pointer-events-auto select-none relative rounded-xl border-2 border-[#2c4a73] bg-[#cfd9e6] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)]"
      >
        {/* 제목줄 */}
        <div
          onMouseDown={handleMouseDown}
          onTouchStart={handleTouchStart}
          className="cursor-move shrink-0 flex items-center justify-between gap-2 rounded-t-lg border border-[#2c5488] bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] px-2 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,.55)]"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <Backpack size={15} className="text-white drop-shadow-[0_1px_0_#173a66] shrink-0" />
            <h2 className="text-[13px] font-black text-white tracking-wide truncate [text-shadow:0_1px_0_#173a66,0_0_3px_#173a66]">아이템 가방</h2>
            <span className={`shrink-0 rounded-full border px-1.5 text-[10px] font-black font-mono ${isFull ? 'bg-[#ffd9d4] text-[#b4231a] border-[#b4231a] animate-pulse' : 'bg-white/90 text-[#2c4a73] border-[#2c5488]'}`}>
              {character.inventory.length}/{maxCapacity}
            </span>
          </div>
          <button
            onClick={onClose}
            aria-label="가방 닫기"
            title="가방 닫기"
            className="shrink-0 w-7 h-6 flex items-center justify-center rounded-md border border-[#7a2417] bg-gradient-to-b from-[#ff9a7d] to-[#d9432a] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.55)] active:translate-y-px cursor-pointer"
          >
            <X size={14} className="stroke-[4]" />
          </button>
        </div>

        {/* 다른 창으로 이동 */}
        {onChangeModal && (
          <div className="shrink-0 flex items-center gap-1 overflow-x-auto no-scrollbar px-1.5 pt-1.5">
            {[
              { key: 'stats', label: '스탯', Icon: BarChart2 },
              { key: 'equip', label: '장비창', Icon: Shield },
              { key: 'inventory', label: '가방', Icon: Backpack },
              { key: 'companion', label: '동료', Icon: User },
            ].map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => onChangeModal(m.key as any)}
                className={`flex-1 shrink-0 flex items-center justify-center gap-1 rounded-md border px-2 py-1 text-[11px] font-black shadow-[inset_0_1px_0_rgba(255,255,255,.7),0_1px_0_rgba(0,0,0,.2)] active:translate-y-px cursor-pointer ${
                  m.key === 'inventory'
                    ? 'border-[#a4560c] bg-gradient-to-b from-[#ffd27a] to-[#f08c1d] text-[#4a2400]'
                    : 'border-[#8796ab] bg-gradient-to-b from-white to-[#cdd5e0] text-[#3d4b61] hover:brightness-105'
                }`}
              >
                <m.Icon size={11} />
                <span>{m.label}</span>
              </button>
            ))}
          </div>
        )}

        {/* 퀵 슬롯 */}
        {onUpdateCharacter && (
          <div className="shrink-0 mx-1.5 mt-1.5 flex items-center gap-1.5 rounded-lg border border-[#2d3440] bg-gradient-to-b from-[#6b7482] to-[#454d5a] px-1.5 py-1 shadow-[inset_0_1px_0_rgba(255,255,255,.25)]">
            <span className="shrink-0 flex items-center gap-0.5 text-[9px] font-black text-[#ffe08a]">
              <Zap size={10} className="fill-current" />퀵
            </span>
            <div className="flex items-center gap-[3px] overflow-x-auto no-scrollbar">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((slotIdx) => {
                const shortcutName = (character.skillShortcuts || [])[slotIdx];
                const allAvailableSkills = getEntityAllCombatSkills(character as any);
                const rawName = shortcutName ? shortcutName.replace(/^\[ITEM\]\s*/, '') : '';
                const isItem = shortcutName ? (shortcutName.startsWith('[ITEM]') || (character.inventory || []).some(i => i.name === shortcutName && !allAvailableSkills.some(s => s.name === shortcutName))) : false;
                const matchingSkill = !isItem && shortcutName
                  ? allAvailableSkills.find(s => s.name === shortcutName || s.id === shortcutName)
                  : null;
                const matchingItem = isItem
                  ? (character.inventory || []).find(i => i.name === rawName || i.name === shortcutName)
                  : null;

                const hasValue = matchingSkill || matchingItem;
                const displayName = matchingItem ? `[아이템] ${matchingItem.name}` : matchingSkill ? `[스킬] ${matchingSkill.name}` : '빈 슬롯';

                return (
                  <button
                    key={slotIdx}
                    type="button"
                    onClick={() => {
                      if (matchingItem) {
                        handleOpenItemShortcutModal(matchingItem);
                      } else if (matchingSkill) {
                        setShortcutTarget({
                          name: matchingSkill.name,
                          displayName: matchingSkill.name,
                          type: 'skill',
                          icon: matchingSkill.icon,
                          imageUrl: matchingSkill.imageUrl
                        });
                      }
                    }}
                    title={hasValue ? `${displayName} (클릭 시 번호 변경 및 해제)` : `빈 슬롯 #${slotIdx + 1}`}
                    className={`relative w-[26px] h-[26px] shrink-0 flex items-center justify-center overflow-hidden rounded border ${
                      hasValue ? 'border-[#ffd76a] bg-[#f4f1e8] cursor-pointer active:scale-95' : 'border-[#2d3440] bg-[#2f3643] shadow-[inset_0_2px_3px_rgba(0,0,0,.5)]'
                    }`}
                  >
                    {hasValue && (
                      isItem ? (
                        getItemImage(matchingItem) ? <FastImage src={getItemImage(matchingItem)} alt={matchingItem?.name} className="w-full h-full object-cover" /> : <Box size={11} className="text-emerald-600" />
                      ) : matchingSkill?.imageUrl ? (
                        <FastImage src={matchingSkill.imageUrl} alt={matchingSkill.name} className="w-full h-full object-cover" />
                      ) : (
                        <Sword size={11} className="text-indigo-600" />
                      )
                    )}
                    <span className="absolute top-0 left-0.5 text-[7px] font-black leading-tight text-white [text-shadow:0_0_2px_#000,0_0_2px_#000] pointer-events-none">{(slotIdx + 1) % 10}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 분류 탭 (폴더 모양) */}
        <div className="shrink-0 flex items-end gap-[2px] overflow-x-auto no-scrollbar px-1.5 pt-2">
          {([
            ['all', '전체'],
            ['equip', '장비'],
            ['consumable', '소비'],
            ['etc', '기타'],
            ['favorite', '즐겨찾기'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`flex-1 shrink-0 whitespace-nowrap rounded-t-lg border border-b-0 px-2 text-[11px] font-black cursor-pointer ${
                activeTab === key
                  ? 'py-1.5 border-[#a4560c] bg-gradient-to-b from-[#ffd27a] to-[#f59a2c] text-[#4a2400] shadow-[inset_0_1px_0_rgba(255,255,255,.7)]'
                  : 'py-1 border-[#8796ab] bg-gradient-to-b from-[#e3e8ef] to-[#aab6c8] text-[#46546a] hover:brightness-105'
              }`}
            >
              {key === 'favorite' && <Star size={9} className="inline -mt-0.5 mr-0.5 fill-current" />}
              {label}
            </button>
          ))}
        </div>

        {/* 아이템 격자 */}
        <div className="flex-1 min-h-[150px] mx-1.5 flex flex-col rounded-b-lg border-2 border-[#f59a2c] bg-[#f7f8fa] overflow-hidden">
          <div className="shrink-0 flex items-center gap-1.5 border-b border-[#d3dae4] bg-[#eef1f6] px-1.5 py-1">
            <div className="relative flex-1 min-w-0">
              <Search size={11} className="absolute left-2 top-1/2 -translate-y-1/2 text-[#7b889c]" />
              <input
                type="text"
                placeholder="아이템 이름/종류 검색..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-md border border-[#a9b5c6] bg-white py-0.5 pl-6 pr-2 text-[11px] text-[#2b3648] shadow-[inset_0_1px_2px_rgba(0,0,0,.15)] focus:outline-none focus:border-[#f59a2c]"
              />
            </div>
            {activeTab === 'equip' && (
              <select
                value={equipSlotFilter}
                onChange={(e) => setEquipSlotFilter(e.target.value as any)}
                title="부위 정렬"
                className="shrink-0 rounded-md border border-[#a9b5c6] bg-white py-0.5 px-1 text-[11px] font-bold text-[#2b3648] cursor-pointer"
              >
                {[['all', '모든 부위'], ['Weapon', '무기'], ['SubWeapon', '보조무기'], ['Body', '갑옷'], ['Accessory', '장신구'], ['Feets', '신발'], ['Head', '투구'], ['Hand', '장갑']].map(([k, l]) => (
                  <option key={k} value={k}>{l}</option>
                ))}
              </select>
            )}
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar p-1.5">
            <div className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-[3px]">
              {groupedItems.map((grouped, slotIdx) => {
                const { item, count, indices } = grouped;
                const isEquippable = equipTypes.includes(item.type);
                const isConsumable = consumTypes.includes(item.type);
                const primaryIndex = indices[0];
                const isSelected = selectedItemInfo && selectedItemInfo.item.name === item.name && selectedItemInfo.item.rarity === item.rarity;

                return (
                  <div
                    key={`item-${slotIdx}`}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (isEquippable && onEquipItem) {
                        onEquipItem(primaryIndex);
                        setSelectedItemInfo({ item, indices, count });
                      } else if (isConsumable) {
                        setUseConfirmTarget({ item, indices });
                      }
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedItemInfo({ item, indices, count });
                    }}
                    className={`aspect-square relative flex items-center justify-center rounded-[5px] border-2 p-0.5 cursor-pointer select-none group/slot shadow-[inset_0_2px_3px_rgba(0,0,0,.18)] ${
                      RARITY_SLOTS[item.rarity] || RARITY_SLOTS[ItemRarity.NORMAL]
                    } ${isSelected ? 'ring-2 ring-[#ff7a00] ring-offset-1 ring-offset-white' : 'hover:brightness-110'}`}
                  >
                    <FastImage src={getItemImage(item)} alt={item.name} className="w-full h-full object-contain rounded-[3px]" />

                    {(item.locked || item.favorite) && (
                      <span className={`absolute top-0 left-0 z-10 flex h-3.5 w-3.5 items-center justify-center rounded-br-md rounded-tl-[3px] text-white ${item.locked ? 'bg-[#c7362a]' : 'bg-[#f0a414]'}`}>
                        {item.locked ? <Lock size={8} /> : <Star size={8} fill="currentColor" />}
                      </span>
                    )}
                    {count > 1 && (
                      <span className="absolute bottom-0 left-0.5 z-10 text-[11px] font-black leading-none text-white [text-shadow:-1px_-1px_0_#000,1px_-1px_0_#000,-1px_1px_0_#000,1px_1px_0_#000]">{count}</span>
                    )}
                    {item.divineLevel && item.divineLevel > 0 && (
                      <span className="absolute top-0 right-0 z-10 rounded-bl-md bg-[#ffb81c] px-0.5 text-[8px] font-black leading-tight text-[#3b2300]">★{item.divineLevel}</span>
                    )}

                    <ItemTooltip item={item} character={character} />
                  </div>
                );
              })}
              {Array.from({ length: emptyCount }, (_, i) => (
                <div
                  key={`empty-${i}`}
                  className="aspect-square rounded-[5px] border-2 border-[#c3c9d3] bg-gradient-to-b from-[#dde1e8] to-[#eceff3] shadow-[inset_0_2px_3px_rgba(0,0,0,.14)]"
                />
              ))}
            </div>
          </div>
        </div>

        {/* 고른 아이템 */}
        <div className="shrink-0 max-h-[38%] overflow-y-auto custom-scrollbar mx-1.5 mt-1.5 rounded-lg border-2 border-[#8fa6c8] bg-[#16233f] px-2 py-1.5">
          {selectedItemInfo ? (() => {
            const { item, indices, count } = selectedItemInfo;
            const sellPrice = calculateItemPrice(item);
            const isEquippable = equipTypes.includes(item.type);
            const isConsumable = consumTypes.includes(item.type);
            const primaryIndex = indices[0];
            const uiConfig = item.elementalType ? (SHINRYOKU_UI_CONFIG[item.elementalType] || SHINRYOKU_UI_CONFIG.default) : null;

            const shortcutIdx = (character.skillShortcuts || []).findIndex(s => s === `[ITEM] ${item.name}` || s === item.name);
            const isShortcutEquipped = shortcutIdx !== -1;

            return (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <div className="w-11 h-11 shrink-0 rounded-md border-2 border-white/70 bg-[#e8ecf3] p-0.5">
                    <FastImage src={getItemImage(item)} className="w-full h-full object-contain" alt="" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-black text-white truncate">
                      {item.name || (item as any).item || '알 수 없는 아이템'} {item.enhancement ? `+${item.enhancement}` : ''}
                      {count > 1 && <span className="ml-1 text-[11px] text-slate-300">×{count}</span>}
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap text-[10px] text-slate-300">
                      <span className="font-bold text-[#ffd76a]">{item.rarity}</span>
                      <span>{item.type}</span>
                      {item.elementalType && uiConfig && (
                        <span className={`font-bold px-1 rounded border text-[9px] ${uiConfig.text} ${uiConfig.bg} ${uiConfig.border}`}>{item.elementalType}</span>
                      )}
                      <span className="font-mono text-[#ffe08a]">{sellPrice.toLocaleString()} G</span>
                    </div>
                    <LootSourceList key={item.name} name={item.name} compact />
                  </div>
                </div>

                <div className="flex items-center gap-1 flex-wrap">
                  {isConsumable && (
                    <button type="button" onClick={() => setUseConfirmTarget({ item, indices })} className={`${KEY} ${KEY_ORANGE}`}>사용하기</button>
                  )}
                  {isEquippable && onEquipItem && (
                    <button type="button" onClick={() => { onEquipItem(primaryIndex); setSelectedItemInfo(null); }} className={`${KEY} ${KEY_ORANGE}`}>장비장착</button>
                  )}
                  {onToggleLock && (
                    <button
                      type="button"
                      onClick={() => {
                        onToggleLock(indices);
                        setSelectedItemInfo({ item: { ...item, locked: !item.locked }, indices, count });
                      }}
                      className={`${KEY} ${item.locked ? KEY_RED : KEY_GREY}`}
                    >
                      {item.locked ? <Lock size={11} /> : <Unlock size={11} />}
                      {item.locked ? '잠금해제' : '잠금'}
                    </button>
                  )}
                  {onToggleFavorite && (
                    <button
                      type="button"
                      onClick={() => {
                        onToggleFavorite(indices);
                        setSelectedItemInfo({ item: { ...item, favorite: !item.favorite }, indices, count });
                      }}
                      className={`${KEY} ${item.favorite ? KEY_ORANGE : KEY_GREY}`}
                    >
                      <Star size={11} className={item.favorite ? 'fill-current' : ''} />
                      즐겨찾기
                    </button>
                  )}
                  {isConsumable && onUpdateCharacter && (
                    <button type="button" onClick={() => handleOpenItemShortcutModal(item)} className={`${KEY} ${isShortcutEquipped ? KEY_ORANGE : KEY_GREY}`}>
                      <Zap size={11} />
                      {isShortcutEquipped ? `퀵 #${shortcutIdx + 1}` : '퀵 등록'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => { if (item.locked) return; onSellClick(item, indices, false); setSelectedItemInfo(null); }}
                    disabled={!!item.locked}
                    className={`${KEY} ${KEY_BLUE}`}
                  >
                    판매
                  </button>
                  {count > 1 && (
                    <button
                      type="button"
                      onClick={() => { if (item.locked) return; onSellClick(item, indices, true); setSelectedItemInfo(null); }}
                      disabled={!!item.locked}
                      className={`${KEY} ${KEY_BLUE}`}
                    >
                      전체판매
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => { if (item.locked) return; onDiscardClick(item, indices); setSelectedItemInfo(null); }}
                    disabled={!!item.locked}
                    className={`${KEY} ${KEY_RED}`}
                  >
                    <Trash2 size={11} />
                    버리기
                  </button>
                </div>
              </div>
            );
          })() : (
            <div className="flex items-center justify-center gap-1.5 py-2 text-[11px] text-slate-300">
              <Info size={13} />
              <span>아이템을 누르면 설명이 나옵니다. (두 번 누르면 사용/장착)</span>
            </div>
          )}
        </div>

        {/* 자동 판매 + 돈 */}
        <div className="shrink-0 mx-1.5 my-1.5 flex flex-col gap-1">
          {onAutoSell && (
            <div className="flex flex-wrap items-center gap-1 text-[11px] font-bold text-[#3d4b61]">
              <select
                value={autoSellRarity}
                onChange={(e) => setAutoSellRarity(e.target.value as ItemRarity)}
                className="rounded-md border border-[#8796ab] bg-white px-1 py-0.5 text-[11px] font-bold text-[#2b3648] cursor-pointer"
              >
                <option value={ItemRarity.NORMAL}>일반 이하</option>
                <option value={ItemRarity.MAGIC}>매직 이하</option>
                <option value={ItemRarity.RARE}>희귀 이하</option>
                <option value={ItemRarity.EPIC}>에픽 이하</option>
                <option value={ItemRarity.UNIQUE}>유니크 이하</option>
              </select>
              {[{ key: 'equip', label: '장비' }, { key: 'consumable', label: '소비' }, { key: 'etc', label: '기타' }].map((cat) => (
                <label key={cat.key} className="flex items-center gap-0.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoSellCategories.includes(cat.key)}
                    onChange={() => handleAutoSellCategoryToggle(cat.key)}
                    className="w-3 h-3 accent-[#f08c1d]"
                  />
                  {cat.label}
                </label>
              ))}
              <button onClick={handleAutoSellClick} className={`${KEY} ${KEY_BLUE} ml-auto`}>
                <Coins size={11} /> 자동 판매
              </button>
            </div>
          )}
          <div className="flex items-center gap-1.5 rounded-lg border border-[#8796ab] bg-white px-2 py-1 shadow-[inset_0_1px_3px_rgba(0,0,0,.18)]">
            <span className="flex h-5 w-5 items-center justify-center rounded-full border border-[#a8740b] bg-gradient-to-b from-[#ffe27a] to-[#f0a414]">
              <Coins size={11} className="text-[#6b4600]" />
            </span>
            <span className="text-[11px] font-black text-[#6b7a90]">골드</span>
            <span className="ml-auto font-mono text-[13px] font-black text-[#2b3648]">{character.money.toLocaleString()}</span>
          </div>
        </div>

        {/* Auto Sell Confirmation Modal */}
        {autoSellConfirmState && autoSellConfirmState.isOpen && (
          <ConfirmModal
            isOpen={autoSellConfirmState.isOpen}
            title={autoSellConfirmState.title}
            message={autoSellConfirmState.message}
            onConfirm={autoSellConfirmState.onConfirm}
            onClose={() => setAutoSellConfirmState(null)}
            type="sell"
            isAlert={autoSellConfirmState.isAlert}
          />
        )}

        {/* 소비 아이템 사용 확인 모달 (갯수가 1개여도 사용 여부 재확인) */}
        {useConfirmTarget && (
          <ConfirmModal
            isOpen={Boolean(useConfirmTarget)}
            title="아이템 사용 확인"
            message={`정말 [${useConfirmTarget.item.name}] 아이템을 사용하시겠습니까?`}
            onConfirm={() => {
              onUseItem(useConfirmTarget.item, useConfirmTarget.indices);
              setUseConfirmTarget(null);
              setSelectedItemInfo(null);
            }}
            onClose={() => setUseConfirmTarget(null)}
            type="sell"
            isAlert={false}
          />
        )}

        {/* 숏컷 번호 지정 모달 */}
        {shortcutTarget && (
          <ShortcutAssignModal
            isOpen={Boolean(shortcutTarget)}
            onClose={() => setShortcutTarget(null)}
            targetName={shortcutTarget.name}
            targetDisplayName={shortcutTarget.displayName}
            targetType={shortcutTarget.type}
            targetIcon={shortcutTarget.icon}
            targetImageUrl={shortcutTarget.imageUrl}
            character={character}
            onAssignSlot={handleAssignSlot}
            onRemoveShortcut={() => handleRemoveShortcut(shortcutTarget.name)}
          />
        )}

        {/* 우측 하단 크기 조절 손잡이 */}
        {!isMobile && (
          <div 
            onMouseDown={handleResizeMouseDown}
            onTouchStart={handleResizeTouchStart}
            className="absolute bottom-0 right-0 w-4 h-4 cursor-se-resize z-50 flex items-end justify-end pointer-events-auto"
            title="드래그하여 크기 조절"
          >
            <svg width="10" height="10" viewBox="0 0 10 10" className="text-[#5b7aa8] fill-current m-0.5 pointer-events-none">
              <path d="M10,0 L0,10 L10,10 Z" />
            </svg>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
});

export default InventoryModal;
