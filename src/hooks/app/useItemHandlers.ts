/**
 * 아이템 잠금·즐겨찾기·일괄 판매·장착·해제 핸들러 (App.tsx에서 옮김).
 * 본문은 옮기기 전과 같고, 필요한 상태와 함수는 인자로 받는다.
 */
import React from 'react';
import { Character, ClassTier, ItemRarity } from '../../types';
import { MAX_PARTY_SIZE } from '../../constants';
import { calculateItemPrice, calculateFinalStats, calculateInventorySize, checkWeaponMasteryEquipRequirement } from '../../utils';

interface Params {
  character: Character;
  setCharacter: (update: React.SetStateAction<Character>) => void;
  handleUpdateCharacter: (newChar: Character, logMsg?: string | string[], dailyReport?: any) => void;
  setResultModalData: (data: any) => void;
  addToLog: (text: string) => void;
}

export const useItemHandlers = ({ character, setCharacter, handleUpdateCharacter, setResultModalData, addToLog }: Params) => {
  const handleToggleItemLock = (itemIndex: number | number[]) => {
      const indices = Array.isArray(itemIndex) ? itemIndex : [itemIndex];
      setCharacter(prev => {
          const newInventory = [...prev.inventory];
          if (indices.length === 0) return prev;

          const primaryIdx = indices[0];
          const targetItem = newInventory[primaryIdx];
          if (!targetItem) return prev;

          const equipTypes = ['Weapon', 'SubWeapon', 'Head', 'Body', 'Feet', 'Hand', 'Accessory', '무기', '보조무기', '투구', '모자', '갑옷', '상의', '하의', '장갑', '신발', '장신구', '반지', '목걸이'];
          const isStackable = !equipTypes.includes(targetItem.type);

          let targetIndices = [...indices];
          if (isStackable) {
              targetIndices = newInventory
                  .map((it, idx) => (it.name === targetItem.name && it.rarity === targetItem.rarity && it.type === targetItem.type) ? idx : -1)
                  .filter(idx => idx !== -1);
          }

          const isLocked = !targetItem.locked;
          targetIndices.forEach(idx => {
              if (newInventory[idx]) {
                  newInventory[idx] = {
                      ...newInventory[idx],
                      locked: isLocked
                  };
              }
          });

          addToLog(`[시스템] ${targetItem.name}${targetIndices.length > 1 ? ` (${targetIndices.length}개)` : ''}을(를) ${isLocked ? '잠금' : '잠금 해제'} 처리했습니다.`);
          return { ...prev, inventory: newInventory };
      });
  };

  const handleToggleItemFavorite = (itemIndex: number | number[]) => {
      const indices = Array.isArray(itemIndex) ? itemIndex : [itemIndex];
      setCharacter(prev => {
          const newInventory = [...prev.inventory];
          if (indices.length === 0) return prev;

          const primaryIdx = indices[0];
          const targetItem = newInventory[primaryIdx];
          if (!targetItem) return prev;

          const equipTypes = ['Weapon', 'SubWeapon', 'Head', 'Body', 'Feet', 'Hand', 'Accessory', '무기', '보조무기', '투구', '모자', '갑옷', '상의', '하의', '장갑', '신발', '장신구', '반지', '목걸이'];
          const isStackable = !equipTypes.includes(targetItem.type);

          let targetIndices = [...indices];
          if (isStackable) {
              targetIndices = newInventory
                  .map((it, idx) => (it.name === targetItem.name && it.rarity === targetItem.rarity && it.type === targetItem.type) ? idx : -1)
                  .filter(idx => idx !== -1);
          }

          const isFav = !targetItem.favorite;
          targetIndices.forEach(idx => {
              if (newInventory[idx]) {
                  newInventory[idx] = {
                      ...newInventory[idx],
                      favorite: isFav
                  };
              }
          });

          addToLog(`[시스템] ${targetItem.name}${targetIndices.length > 1 ? ` (${targetIndices.length}개)` : ''}을(를) 즐겨찾기 ${isFav ? '등록' : '해제'}했습니다.`);
          return { ...prev, inventory: newInventory };
      });
  };

  const handleAutoSellItems = (maxRarity: ItemRarity, categories: string[]) => {
      const equipTypes = ['Weapon', 'SubWeapon', 'Head', 'Body', 'Feet', 'Hand', 'Accessory', '무기', '보조무기', '투구', '모자', '갑옷', '상의', '하의', '장갑', '신발', '장신구', '반지', '목걸이'];
      const consumTypes = ['Consumable', '소비', '물약', '음식', '소모품'];
      
      const rarityPriority: Record<ItemRarity, number> = {
          [ItemRarity.NORMAL]: 1,
          [ItemRarity.MAGIC]: 2,
          [ItemRarity.RARE]: 3,
          [ItemRarity.EPIC]: 4,
          [ItemRarity.UNIQUE]: 5,
          [ItemRarity.LEGENDARY]: 6,
          [ItemRarity.MYTHTIC]: 7,
      };

      const maxPriority = rarityPriority[maxRarity] || 1;

      let soldCount = 0;
      let totalEarned = 0;
      const indicesToSell: number[] = [];

      character.inventory.forEach((item, index) => {
          if (item.locked) return;

          const itemPriority = rarityPriority[item.rarity] || 1;
          if (itemPriority > maxPriority) return;

          let matchesCategory = false;
          if (categories.includes('equip') && equipTypes.includes(item.type)) {
              matchesCategory = true;
          }
          if (categories.includes('consumable') && consumTypes.includes(item.type)) {
              matchesCategory = true;
          }
          if (categories.includes('etc') && !equipTypes.includes(item.type) && !consumTypes.includes(item.type)) {
              matchesCategory = true;
          }

          if (matchesCategory) {
              indicesToSell.push(index);
              totalEarned += calculateItemPrice(item);
              soldCount++;
          }
      });

      if (indicesToSell.length === 0) {
          return;
      }

      const newInventory = character.inventory.filter((_, idx) => !indicesToSell.includes(idx));
      const newMoney = character.money + totalEarned;
      setCharacter(prev => ({ ...prev, inventory: newInventory, money: newMoney }));
      addToLog(`[시스템] 일괄 판매를 통해 아이템 ${soldCount}개를 판매했습니다. (+${totalEarned.toLocaleString()} G)`);
  };

  const handleEquipItem = (itemIndex: number) => {
      const item = character.inventory[itemIndex]; if (!item) return;

      const isMythicItem = item.rarity === ItemRarity.MYTHTIC || (item as any).isMythic || String(item.rarity || '').includes('신화');
      if (isMythicItem) {
          const isLevelMet = (character.level || 1) >= 1000;
          const isPotentialLocked = Boolean((character as any).isPotentialLocked);
          const isFinalMet = character.classTier === ClassTier.FINAL || character.hasClearedFinalTrial || character.finalTrialCleared;
          if (!isLevelMet || (!isFinalMet && !isPotentialLocked)) {
              setResultModalData({
                  type: 'warning',
                  title: '신화 장비 착용 불가',
                  message: '신화 등급 장비는 레벨 1000 이상이면서 파이널 클래스를 해방했거나, 잠재력 제한을 설정한 자만 착용할 수 있습니다.',
                  items: [
                      { label: '요구 레벨', after: `1000 이상 (현재 레벨 ${character.level || 1})` },
                      { label: '요구 자격', after: isPotentialLocked ? '잠재력 제한 완료 (착용 가능)' : `파이널 클래스 해방 또는 잠재력 제한 (현재 ${character.classTier || '미개방'})` }
                  ]
              });
              return;
          }
      }

      const masteryCheck = checkWeaponMasteryEquipRequirement(item, character);
      if (!masteryCheck.allowed) {
          setResultModalData({
              type: 'warning',
              title: '무기 숙련도 부족',
              message: `[${masteryCheck.weaponTypeLabel || '해당 무기'}] 숙련도가 부족하여 장착할 수 없습니다. (전설 무기: 숙련도 50 이상 / 신화 무기: 숙련도 100 이상 필요)`,
              items: [
                  { label: '무기 종류', after: masteryCheck.weaponTypeLabel || '무기' },
                  { label: '요구 숙련도', after: `Lv.${masteryCheck.required} 이상 (현재 Lv.${masteryCheck.current})` }
              ]
          });
          return;
      }

      const updatedChar = { ...character }; const newInventory = [...updatedChar.inventory]; const newEquipment = { ...updatedChar.equipment };
      let slotKey: 'weapon' | 'subWeapon' | 'head' | 'body' | 'feet' | 'hand' | 'accessory' | null = null;
      const t = item.type ? item.type.toLowerCase() : "";
      if (t.includes('sub') || t.includes('보조') || t.includes('방패')) slotKey = 'subWeapon';
      else if (t.includes('weapon') || t.includes('무기')) slotKey = 'weapon';
      else if (t.includes('head') || t.includes('머리') || t.includes('투구') || t.includes('모자')) slotKey = 'head';
      else if (t.includes('body') || t.includes('몸') || t.includes('갑옷') || t.includes('상의') || t.includes('하의') || t.includes('의복')) slotKey = 'body';
      else if (t.includes('hand') || t.includes('손') || t.includes('장갑')) slotKey = 'hand';
      else if (t.includes('feet') || t.includes('발') || t.includes('신발') || t.includes('부츠')) slotKey = 'feet';
      else if (t.includes('accessory') || t.includes('악세') || t.includes('장신구') || t.includes('반지') || t.includes('목걸이')) slotKey = 'accessory';
      
      if (slotKey) { 
          const currentEquip = newEquipment[slotKey]; 
          if (currentEquip) newInventory.push(currentEquip); 
          newEquipment[slotKey] = item; 
          newInventory.splice(itemIndex, 1); 
          updatedChar.inventory = newInventory; 
          updatedChar.equipment = newEquipment; 



          setCharacter(updatedChar); 
      } 
      else { alert("장착할 수 없는 아이템입니다."); }
  };

  const handleUnequipItem = (slot: string) => {
      const updatedChar = { ...character };
      
      // [NEW] Handle mount unequip
      if (slot === 'mount') {
          if (updatedChar.mountedMonster) {
              const monster = updatedChar.mountedMonster;
              
              monster.isMountedAsMount = false;
              updatedChar.mountedMonsterId = undefined;
              updatedChar.mountedMonster = undefined;
              
              if (updatedChar.companions.length >= MAX_PARTY_SIZE) {
                  if (!updatedChar.inactiveCompanions) updatedChar.inactiveCompanions = [];
                  updatedChar.inactiveCompanions.push(monster);
                  setResultModalData({
                      type: 'success',
                      title: '탈것 해제',
                      message: `${monster.name}을(를) 탈것에서 해제했습니다. 파티가 가득 차서 대기실로 이동했습니다.`,
                      items: [{ label: '상태', after: '대기실로 복귀' }]
                  });
              } else {
                  updatedChar.companions.push(monster);
                  setResultModalData({
                      type: 'success',
                      title: '탈것 해제',
                      message: `${monster.name}을(를) 탈것에서 해제했습니다.`,
                      items: [{ label: '상태', after: '동료 목록으로 복귀' }]
                  });
              }
              
              handleUpdateCharacter(updatedChar, `[탈것] ${monster.name}을(를) 장착 해제했습니다.`);
          }
          return;
      }

      if (updatedChar.inventory.length >= calculateInventorySize(updatedChar.stats)) { 
          setResultModalData({
              type: 'warning',
              title: '인벤토리 가득 참',
              message: '인벤토리가 가득 차서 장비를 해제할 수 없습니다.',
              items: []
          });
          return; 
      }
      
      // [MODIFIED] 해제 전 "Full HP/MP" 상태 체크
      const { finalStats: oldFinal } = calculateFinalStats(updatedChar);
      const wasFullHp = updatedChar.stats.hp >= oldFinal.maxHp;
      const wasFullMp = updatedChar.stats.mp >= oldFinal.maxMp;

      const newEquipment = { ...updatedChar.equipment };
      const item = newEquipment[slot as keyof typeof newEquipment];
      if (item) { 
          updatedChar.inventory = [...updatedChar.inventory, item]; 
          delete newEquipment[slot as keyof typeof newEquipment]; 
          updatedChar.equipment = newEquipment; 

            // [MODIFIED] 해제 후 현재 HP/MP가 새로운 최대치를 초과하지 않도록 보정 (Math.min 적용)
          const { finalStats: newFinal } = calculateFinalStats(updatedChar);
          updatedChar.stats.hp = Math.min(updatedChar.stats.hp, newFinal.maxHp);
          updatedChar.stats.mp = Math.min(updatedChar.stats.mp, newFinal.maxMp);

          setCharacter(updatedChar); 
          setResultModalData({
              type: 'success',
              title: '장비 해제',
              message: `${item.name}을(를) 해제했습니다.`,
              items: [{ label: '장착 부위', after: slot }]
          });
      }
  };

  return { handleToggleItemLock, handleToggleItemFavorite, handleAutoSellItems, handleEquipItem, handleUnequipItem };
};
