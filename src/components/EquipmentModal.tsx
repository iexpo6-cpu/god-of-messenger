import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Character, Item, ItemRarity } from '../types';
import { calculateTotalStats, getEnhancedStatValue } from '../utils';
import { WEAPON_TYPE_KOREAN, SHINRYOKU_UI_CONFIG } from '../constants';
import { TITLES } from '../titles';
import { ItemTooltip } from './CharacterSheet';
import { X, Shield, Sword, Sparkles, Trash2, Play, Award, BarChart2, Backpack, User, Check, ChevronDown, ChevronUp } from 'lucide-react';
import { GAME_WINDOW, GameTitleBar, GameBadge, GameNav } from './common/gameWindow';

interface Props {
  character: Character;
  onClose: () => void;
  onUnequipItem: (slot: string) => void;
  onChangeModal?: (modal: 'stats' | 'equip' | 'inventory' | 'companion') => void;
  onEquipTitle?: (titleId: string | undefined) => void;
  onUpdateCharacter?: (character: Character) => void;
}

const RARITY_COLORS: Record<string, string> = {
  [ItemRarity.NORMAL]: 'text-[#5b6a82] border-[#c3cdda] bg-white',
  [ItemRarity.MAGIC]: 'text-blue-700 border-blue-400 bg-blue-100',
  [ItemRarity.RARE]: 'text-yellow-700 border-yellow-400 bg-yellow-100',
  [ItemRarity.EPIC]: 'text-purple-700 border-purple-400 bg-purple-100',
  [ItemRarity.UNIQUE]: 'text-pink-700 border-pink-400 bg-pink-100',
  [ItemRarity.LEGENDARY]: 'text-amber-700 border-amber-400 bg-amber-100 shadow-[0_0_10px_rgba(245,158,11,0.12)]',
  [ItemRarity.MYTHTIC]: 'text-red-700 border-red-400 bg-red-100 shadow-[0_0_10px_rgba(239,68,68,0.15)]',
};

import { getItemImage } from '../services/rpgIconService';

export const EquipmentModal: React.FC<Props> = ({ 
  character, 
  onClose, 
  onUnequipItem, 
  onChangeModal,
  onEquipTitle,
  onUpdateCharacter
}) => {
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
    return { x: 100, y: 100 };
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
  const [showTitlePicker, setShowTitlePicker] = useState(false);
  const { bonus: equipBonus } = calculateTotalStats(character);

  const equippedTitle = character.equippedTitleId ? TITLES[character.equippedTitleId] : null;

  const handleTitleChange = (titleId: string | undefined) => {
    if (onEquipTitle) {
      onEquipTitle(titleId);
    } else if (onUpdateCharacter) {
      onUpdateCharacter({
        ...character,
        equippedTitleId: titleId,
      });
    }
  };

  const availableTitlesList = Object.values(TITLES).filter(t => 
    character.availableTitles?.includes(t.id) || character.equippedTitleId === t.id
  );

  const slots = [
    { key: 'weapon', label: '주무기', item: character.equipment.weapon, icon: Sword },
    { key: 'subWeapon', label: '보조무기', item: character.equipment.subWeapon, icon: Shield },
    { key: 'head', label: '머리 / 투구', item: character.equipment.head, icon: Shield },
    { key: 'body', label: '갑옷 / 의복', item: character.equipment.body, icon: Shield },
    { key: 'hand', label: '장갑', item: character.equipment.hand, icon: Shield },
    { key: 'feet', label: '신발', item: character.equipment.feet, icon: Shield },
    { key: 'accessory', label: '장신구', item: character.equipment.accessory, icon: Sparkles },
  ];

  const equippedCount = slots.filter(s => !!s.item).length + (character.mountedMonsterId ? 1 : 0);

  return createPortal(
    <div className="fixed inset-0 z-[120] pointer-events-none animate-in fade-in duration-200">
      <div 
        style={isMobile ? {
          position: 'fixed',
          left: 0,
          top: 0,
          width: '100vw',
          height: '100vh',
        } : { 
          position: 'fixed', 
          left: `${position.x}px`, 
          top: `${position.y}px`,
          width: `${size.width}px`,
          height: `${size.height}px`
        }}
        className={GAME_WINDOW}
      >
        <GameTitleBar title="장착 장비" icon={<Shield size={15} />} onClose={onClose} onMouseDown={handleMouseDown} onTouchStart={handleTouchStart}>
          <GameBadge>{equippedCount}/8</GameBadge>
        </GameTitleBar>

        {onChangeModal && <GameNav active="equip" onChange={onChangeModal} />}

        {/* Bonus Summary Bar */}
        <div className="bg-[#eef1f6] px-3 sm:px-5 py-2 border-b border-[#c3cdda] flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-1.5 text-[#5b6a82]">
            <span className="font-bold text-cyan-700">🛡️ 장비 스탯:</span>
            {equipBonus.maxHp > 0 && <span className="text-red-700 font-mono font-bold">HP+{equipBonus.maxHp}</span>}
            {equipBonus.maxMp > 0 && <span className="text-blue-700 font-mono font-bold">MP+{equipBonus.maxMp}</span>}
            {equipBonus.str > 0 && <span className="text-red-700 font-mono font-bold">STR+{equipBonus.str}</span>}
            {equipBonus.int > 0 && <span className="text-purple-700 font-mono font-bold">INT+{equipBonus.int}</span>}
            {equipBonus.wis > 0 && <span className="text-blue-700 font-mono font-bold">WIS+{equipBonus.wis}</span>}
            {equipBonus.def > 0 && <span className="text-emerald-700 font-mono font-bold">DEF+{equipBonus.def}</span>}
            {equipBonus.agi > 0 && <span className="text-amber-700 font-mono font-bold">AGI+{equipBonus.agi}</span>}
            {equipBonus.ctrl > 0 && <span className="text-cyan-700 font-mono font-bold">CTRL+{equipBonus.ctrl}</span>}
          </div>

          {equippedTitle?.stats && Object.keys(equippedTitle.stats).length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[#5b6a82]">
              <span className="font-bold text-amber-700">🎖️ 칭호 스탯:</span>
              {Object.entries(equippedTitle.stats).map(([k, v]) => (
                <span key={k} className="text-amber-700 font-mono font-bold">
                  {k.toUpperCase()}+{v}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto mx-1.5 mb-1.5 rounded-b-lg border border-[#9fb0c6] bg-[#f7f8fa] p-2 custom-scrollbar space-y-2">
          
          {/* [NEW] Compact Title (칭호) Section */}
          <div className="bg-[#eef1f6] p-2.5 sm:p-3 rounded-xl border border-[#c3cdda] transition-all">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-1.5 bg-amber-100 text-amber-700 rounded-lg border border-amber-400 shrink-0">
                  <Award size={18} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold text-[#5b6a82] uppercase tracking-tight">장착 칭호 (Title)</span>
                    {equippedTitle && (
                      <span className={`text-[9px] font-black px-1.5 py-0.2 rounded border ${RARITY_COLORS[equippedTitle.rarity] || 'text-amber-700 border-amber-400'}`}>
                        {equippedTitle.rarity}
                      </span>
                    )}
                  </div>

                  {equippedTitle ? (
                    <div className="flex flex-wrap items-center gap-2 mt-0.5">
                      <span className="text-xs sm:text-sm font-bold text-amber-700 truncate">
                        [{equippedTitle.name}]
                      </span>
                      <span className="text-[10px] text-[#5b6a82] hidden sm:inline truncate">
                        "{equippedTitle.description}"
                      </span>
                    </div>
                  ) : (
                    <div className="text-xs text-[#6b7a90] italic mt-0.5">
                      장착된 칭호가 없습니다.
                    </div>
                  )}
                </div>
              </div>

              {/* Title Action Buttons */}
              <div className="flex items-center gap-1.5 shrink-0">
                {equippedTitle && (
                  <button
                    type="button"
                    onClick={() => handleTitleChange(undefined)}
                    className="px-2 py-1 bg-red-100 hover:bg-red-100 text-red-700 hover:text-[#2b3648] rounded-lg text-[11px] font-bold border border-red-300 transition-all flex items-center gap-1"
                    title="칭호 해제"
                  >
                    <Trash2 size={12} />
                    <span>해제</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowTitlePicker(!showTitlePicker)}
                  className="px-2.5 py-1 bg-amber-100 hover:bg-amber-100 text-amber-700 hover:text-amber-700 rounded-lg text-[11px] font-bold border border-amber-400 transition-all flex items-center gap-1"
                >
                  <Award size={12} />
                  <span>칭호 변경</span>
                  <span className="text-[10px] opacity-75 font-mono">({availableTitlesList.length})</span>
                  {showTitlePicker ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                </button>
              </div>
            </div>

            {/* Title Bonus Stats Preview */}
            {equippedTitle && (
              <div className="mt-2 pt-2 border-t border-[#c3cdda] flex flex-wrap items-center gap-1.5 text-[9px]">
                {equippedTitle.stats && Object.entries(equippedTitle.stats).map(([k, v]) => (
                  <span key={k} className="bg-white text-emerald-700 px-1.5 py-0.5 rounded border border-emerald-300 font-mono font-bold">
                    {k.toUpperCase()} +{v}
                  </span>
                ))}
                {equippedTitle.statMultipliers && Object.entries(equippedTitle.statMultipliers).map(([k, v]) => (
                  <span key={k} className="bg-white text-cyan-700 px-1.5 py-0.5 rounded border border-cyan-300 font-mono font-bold">
                    {k.toUpperCase()} +{Math.round(Number(v) * 100)}%
                  </span>
                ))}
                {equippedTitle.requirementText && (
                  <span className="text-[#6b7a90] ml-auto hidden md:inline">
                    달성 조건: {equippedTitle.requirementText}
                  </span>
                )}
              </div>
            )}

            {/* Collapsible Simple Title Selector */}
            {showTitlePicker && (
              <div className="mt-2.5 pt-2.5 border-t border-[#c3cdda] animate-in fade-in duration-150">
                <div className="text-[10px] font-bold text-[#5b6a82] mb-1.5 flex items-center justify-between">
                  <span>보유 중인 칭호 목록</span>
                  <span className="text-[9px] text-[#6b7a90] font-normal">원하는 칭호를 클릭하여 바로 장착하세요.</span>
                </div>

                {availableTitlesList.length === 0 ? (
                  <div className="p-3 text-center bg-white rounded-lg border border-[#c3cdda] text-xs text-[#6b7a90]">
                    보유 중인 칭호가 없습니다. (퀘스트, 토너먼트, 승급 과업 등을 달성하여 칭호를 획득할 수 있습니다)
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-1.5 max-h-48 overflow-y-auto custom-scrollbar p-1">
                    {availableTitlesList.map((t) => {
                      const isEquipped = character.equippedTitleId === t.id;
                      return (
                        <div
                          key={t.id}
                          className={`p-2 rounded-lg border text-left transition-all flex items-center justify-between gap-2 ${
                            isEquipped
                              ? 'bg-amber-100 border-amber-500 shadow-sm'
                              : 'bg-white border-[#c3cdda] hover:border-[#c3cdda]'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className={`text-[8px] font-bold px-1 py-0.2 rounded border ${RARITY_COLORS[t.rarity] || 'text-[#5b6a82] border-[#c3cdda]'}`}>
                                {t.rarity}
                              </span>
                              <span className={`text-xs font-bold truncate ${isEquipped ? 'text-amber-700' : 'text-[#2b3648]'}`}>
                                {t.name}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1 mt-1 text-[8px]">
                              {t.stats && Object.entries(t.stats).map(([k, v]) => (
                                <span key={k} className="text-emerald-700 font-mono">
                                  {k.toUpperCase()}+{v}
                                </span>
                              ))}
                              {t.statMultipliers && Object.entries(t.statMultipliers).map(([k, v]) => (
                                <span key={k} className="text-cyan-700 font-mono">
                                  {k.toUpperCase()}+{Math.round(Number(v) * 100)}%
                                </span>
                              ))}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleTitleChange(isEquipped ? undefined : t.id)}
                            className={`px-2 py-1 rounded text-[10px] font-bold transition-all shrink-0 ${
                              isEquipped
                                ? 'bg-[#e3e8ef] text-[#3d4b61] hover:bg-[#e3e8ef]'
                                : 'bg-amber-600 hover:bg-amber-500 text-white shadow'
                            }`}
                          >
                            {isEquipped ? '해제' : '장착'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* [MODIFIED] Equipment Slots: Compact 2-Column Grid */}
          <div className="grid grid-cols-2 gap-2">
            
            {/* Standard 7 Equipment Slots */}
            {slots.map(({ key, label, item, icon: Icon }) => {
              const uiConfig = item?.elementalType ? (SHINRYOKU_UI_CONFIG[item.elementalType] || SHINRYOKU_UI_CONFIG.default) : null;
              const rarityStyle = item ? (RARITY_COLORS[item.rarity] || 'text-[#3d4b61] border-[#c3cdda] bg-white') : '';

              return (
                <div 
                  key={key}
                  className={`p-2.5 sm:p-3 rounded-xl border transition-all relative group flex flex-col justify-between min-h-[96px] sm:min-h-[105px] ${
                    item ? `${rarityStyle} shadow-sm` : 'border-dashed border-[#c3cdda] bg-[#eef1f6]'
                  }`}
                >
                  {/* Top: Slot Label & Unequip */}
                  <div className="flex items-center justify-between gap-1 mb-1.5">
                    <span className="text-[9px] sm:text-[10px] font-bold text-[#5b6a82] uppercase tracking-tight truncate">
                      {label}
                    </span>
                    {item && (
                      <button
                        onClick={() => onUnequipItem(key)}
                        className="p-1 text-[#5b6a82] hover:text-red-700 hover:bg-red-100 rounded transition-colors"
                        title="장비 해제"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>

                  {/* Middle: Thumbnail & Title/Info */}
                  <div className="flex items-start gap-2 min-w-0">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg bg-[#eef1f6] border border-[#c3cdda] flex items-center justify-center shrink-0 overflow-hidden relative shadow-inner">
                      {item ? (
                        <img src={getItemImage(item)} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                      ) : (
                        <Icon size={18} className="text-[#9aa6b8] opacity-40" />
                      )}
                      {item && item.divineLevel && item.divineLevel > 0 && (
                        <div className="absolute top-0 right-0 bg-amber-500 text-slate-950 text-[8px] font-black px-0.5 rounded-bl leading-tight">
                          ★{item.divineLevel}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      {item ? (
                        <div>
                          <h4 className="text-[11px] sm:text-xs font-bold truncate text-[#2b3648] flex items-center gap-1">
                            <span className="truncate">{item.name}</span>
                            {item.enhancement ? <span className="text-amber-700 font-mono text-[10px] shrink-0">+{item.enhancement}</span> : null}
                          </h4>
                          <div className="flex items-center gap-1 text-[8px] sm:text-[9px] text-[#5b6a82] mt-1 flex-wrap">
                            <span className="bg-[#eef1f6] px-1 py-0.2 rounded border border-[#c3cdda] font-mono">
                              {item.rarity}
                            </span>
                            {item.weaponType && (
                              <span className="bg-[#eef1f6] px-1 py-0.2 rounded border border-[#c3cdda] text-[#3d4b61]">
                                {WEAPON_TYPE_KOREAN[item.weaponType] || item.weaponType}
                              </span>
                            )}
                            {item.elementalType && uiConfig && (
                              <span className={`font-bold px-1 py-0.2 rounded border ${uiConfig.text} ${uiConfig.bg} ${uiConfig.border}`}>
                                {item.elementalType}
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="text-[11px] text-[#8d99ab] italic py-1">
                          장착 없음
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Bottom: Stats & Tooltip */}
                  {item && (
                    <div className="mt-2 pt-1.5 border-t border-[#c3cdda] flex flex-wrap gap-1 text-[8px] sm:text-[9px]">
                      {item.stats && Object.entries(item.stats).slice(0, 3).map(([k, v]) => {
                        const enhancedVal = getEnhancedStatValue(Number(v), item.enhancement, k);
                        return (
                          <span key={k} className="bg-[#eef1f6] px-1.5 py-0.2 rounded border border-[#c3cdda] font-mono font-bold text-[#3d4b61]">
                            {k.toUpperCase()} +{enhancedVal}
                          </span>
                        );
                      })}
                      {item.mythicOption && (
                        <span className="bg-amber-100 text-amber-700 px-1.5 py-0.2 rounded border border-amber-400 font-bold">
                          ★ {item.mythicOption}
                        </span>
                      )}
                      <ItemTooltip item={item} character={character} />
                    </div>
                  )}
                </div>
              );
            })}

            {/* Mount Slot Card (8th slot in the grid) */}
            <div className={`p-2.5 sm:p-3 rounded-xl border transition-all relative group flex flex-col justify-between min-h-[96px] sm:min-h-[105px] ${
              character.mountedMonsterId 
                ? 'text-amber-700 border-amber-400 bg-amber-100 shadow-sm' 
                : 'border-dashed border-[#c3cdda] bg-[#eef1f6]'
            }`}>
              <div className="flex items-center justify-between gap-1 mb-1.5">
                <span className="text-[9px] sm:text-[10px] font-bold text-[#5b6a82] uppercase tracking-tight truncate">
                  탑승 탈것
                </span>
                {character.mountedMonsterId && (
                  <button
                    onClick={() => onUnequipItem('mount')}
                    className="p-1 text-[#5b6a82] hover:text-red-700 hover:bg-red-100 rounded transition-colors"
                    title="탈것 해제"
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>

              <div className="flex items-start gap-2 min-w-0">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg bg-[#eef1f6] border border-[#c3cdda] flex items-center justify-center shrink-0 overflow-hidden relative shadow-inner">
                  {character.mountedMonsterId && character.mountedMonster ? (
                    <img 
                      src={character.mountedMonster.monsterData?.visualUrl || character.mountedMonster.visualUrl || character.mountedMonster.appearance || ''} 
                      alt={character.mountedMonster.name} 
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform" 
                    />
                  ) : (
                    <Play size={18} className="text-[#9aa6b8] opacity-40" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  {character.mountedMonsterId && character.mountedMonster ? (
                    <div>
                      <h4 className="text-[11px] sm:text-xs font-bold truncate text-amber-700">
                        {character.mountedMonster.name}
                      </h4>
                      <div className="flex items-center gap-1 text-[8px] sm:text-[9px] text-[#5b6a82] mt-1">
                        <span className="bg-[#eef1f6] px-1 py-0.2 rounded border border-[#c3cdda] text-amber-700 font-mono font-bold">
                          Lv.{character.mountedMonster.level}
                        </span>
                        <span className="text-[#5b6a82] truncate">
                          {character.mountedMonster.race || '수호수'}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-[11px] text-[#8d99ab] italic py-1">
                      탑승 없음
                    </div>
                  )}
                </div>
              </div>

              {character.mountedMonsterId && character.mountedMonster && (
                <div className="mt-2 pt-1.5 border-t border-[#c3cdda] text-[8px] sm:text-[9px] text-amber-700 flex items-center gap-1 truncate">
                  <span>🐎 이동 및 전투 보너스 적용 중</span>
                </div>
              )}
            </div>

          </div>
        </div>

        {/* 우측 하단 크기 조절 손잡이 */}
        {!isMobile && (
          <div 
            onMouseDown={handleResizeMouseDown}
            onTouchStart={handleResizeTouchStart}
            className="absolute bottom-0 right-0 w-4 h-4 cursor-se-resize z-50 flex items-end justify-end pointer-events-auto"
            title="드래그하여 크기 조절"
          >
            <svg width="10" height="10" viewBox="0 0 10 10" className="text-cyan-700 fill-current m-0.5 pointer-events-none">
              <path d="M10,0 L0,10 L10,10 Z" />
            </svg>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

export default EquipmentModal;
