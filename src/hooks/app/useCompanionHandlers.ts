/**
 * 동료 선택·장비·탈것·선물·스탯·즐겨찾기 핸들러 (App.tsx에서 옮김).
 * 본문은 옮기기 전과 같고, 필요한 상태와 함수는 인자로 받는다.
 */
import React from 'react';
import { Character, Companion, ClassTier, ItemRarity } from '../../types';
import { MAX_PARTY_SIZE } from '../../constants';
import { buildGiftScene, isMonsterCompanion } from '../../services/companionStageScenes';
import { calculateInventorySize, checkWeaponMasteryEquipRequirement } from '../../utils';

interface Params {
  character: Character;
  setCharacter: (update: React.SetStateAction<Character>) => void;
  selectedCompanionId: string | null;
  setSelectedCompanionIndex: (v: number | null) => void;
  setSelectedCompanionId: (v: string | null) => void;
  handleUpdateCharacter: (newChar: Character, logMsg?: string | string[], dailyReport?: any) => void;
  setResultModalData: (data: any) => void;
  setIsMountTargetModalOpen: (v: boolean) => void;
  setMountMonsterId: (v: string | null) => void;
  addToLog: (text: string) => void;
}

export const useCompanionHandlers = ({
  character, setCharacter, selectedCompanionId, setSelectedCompanionIndex, setSelectedCompanionId,
  handleUpdateCharacter, setResultModalData, setIsMountTargetModalOpen, setMountMonsterId, addToLog,
}: Params) => {
  const findCompanionRef = (char: Character, id: string): Companion | null => {
    const direct = char.companions.find(c => c.id === id);
    if (direct) return direct;
    if (char.mountedMonster?.id === id) return char.mountedMonster;
    for (const c of char.companions) {
      if (c.mountedMonster?.id === id) return c.mountedMonster;
    }
    return null;
  };

  const handleSelectCompanion = (id: string | null) => {
    if (id === null) {
      setSelectedCompanionIndex(null);
      setSelectedCompanionId(null);
      return;
    }
    const index = character.companions.findIndex(c => c.id === id);
    if (index !== -1) {
      setSelectedCompanionIndex(index);
      setSelectedCompanionId(id);
    }
  };

  const handleSelectMountedMonster = (id: string) => {
    setSelectedCompanionIndex(null);
    setSelectedCompanionId(id);
  };

  const handleCompanionEquip = (itemIndex: number) => {
      if (!selectedCompanionId) return;
      const item = character.inventory[itemIndex]; if (!item) return;
      const updatedChar = { ...character }; 
      const comp = findCompanionRef(updatedChar, selectedCompanionId);
      if (!comp) return;

      const isMythicItem = item.rarity === ItemRarity.MYTHTIC || (item as any).isMythic || String(item.rarity || '').includes('신화');
      if (isMythicItem) {
          const isLevelMet = (comp.level || 1) >= 1000;
          const isPotentialLocked = Boolean((comp as any).isPotentialLocked);
          const isFinalMet = comp.classTier === ClassTier.FINAL || comp.hasClearedFinalTrial || comp.finalTrialCleared;
          if (!isLevelMet || (!isFinalMet && !isPotentialLocked)) {
              setResultModalData({
                  type: 'warning',
                  title: '신화 장비 착용 불가',
                  message: `${comp.name} 대원은 아직 신화 장비를 다룰 수 없습니다. 레벨 1000 이상이면서 파이널 클래스를 해방했거나, 잠재력 제한을 설정해야 합니다.`,
                  items: [
                      { label: '요구 레벨', after: `1000 이상 (현재 레벨 ${comp.level || 1})` },
                      { label: '요구 자격', after: isPotentialLocked ? '잠재력 제한 완료 (착용 가능)' : `파이널 클래스 해방 또는 잠재력 제한 (현재 ${comp.classTier || '미개방'})` }
                  ]
              });
              return;
          }
      }

      const masteryCheck = checkWeaponMasteryEquipRequirement(item, comp);
      if (!masteryCheck.allowed) {
          setResultModalData({
              type: 'warning',
              title: '무기 숙련도 부족',
              message: `${comp.name} 대원의 [${masteryCheck.weaponTypeLabel || '해당 무기'}] 숙련도가 부족하여 장착할 수 없습니다. (전설 무기: 숙련도 50 이상 / 신화 무기: 숙련도 100 이상 필요)`,
              items: [
                  { label: '무기 종류', after: masteryCheck.weaponTypeLabel || '무기' },
                  { label: '요구 숙련도', after: `Lv.${masteryCheck.required} 이상 (현재 Lv.${masteryCheck.current})` }
              ]
          });
          return;
      }

      const newInventory = [...updatedChar.inventory];
      const newEquipment = { ...comp.equipment };
      
      let slotKey: keyof typeof newEquipment | null = null;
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
          comp.equipment = newEquipment;

          handleUpdateCharacter(updatedChar, `[시스템] ${comp.name}에게 ${item.name}을(를) 장착시켰습니다.`);
          setResultModalData({ type: 'success', title: '장비 장착 완료', message: `${comp.name} 대원이 새로운 장비를 착용했습니다.`, items: [{ label: '장비명', after: item.name }] });
      } else { alert("동료가 착용할 수 없는 부위입니다."); }
  };

  const handleCompanionUnequip = (slot: string) => {
      if (!selectedCompanionId) return;
      const updatedChar = { ...character };
      const comp = findCompanionRef(updatedChar, selectedCompanionId);
      if (!comp) return;

      // [NEW] Handle dismounting monster
      if (slot === 'mount' && comp.mountedMonster) {
          const monster = comp.mountedMonster;
          monster.isMountedAsMount = false;
          comp.mountedMonster = undefined;
          comp.mountedMonsterId = undefined;
          
          if (updatedChar.companions.length < MAX_PARTY_SIZE) {
              updatedChar.companions = [...updatedChar.companions, monster];
              handleUpdateCharacter(updatedChar, `[탈것] ${monster.name}을(를) 동료 목록으로 복귀시켰습니다.`);
          } else {
              updatedChar.inactiveCompanions = [...(updatedChar.inactiveCompanions || []), monster];
              handleUpdateCharacter(updatedChar, `[탈것] 동료 칸이 가득 차 ${monster.name}을(를) 대기소로 보냈습니다.`);
          }
          return;
      }

      if (updatedChar.inventory.length >= calculateInventorySize(updatedChar.stats)) { return alert(`인벤토리가 가득 찼습니다.`); }
      
      const newEquipment = { ...comp.equipment };
      const item = newEquipment[slot as keyof typeof newEquipment];
      if (item) { 
          updatedChar.inventory = [...updatedChar.inventory, item]; 
          delete newEquipment[slot as keyof typeof newEquipment]; 
          comp.equipment = newEquipment;
          handleUpdateCharacter(updatedChar, `[시스템] ${comp.name}의 ${item.name} 장비를 해제했습니다.`);
      }
  };

  const handleMountMonster = (monsterId: string, targetId: string) => {
      const updatedChar = { ...character };
      const monster = updatedChar.companions.find(c => c.id === monsterId);
      if (!monster) return;

      if (targetId !== 'player') {
          const target = updatedChar.companions.find(c => c.id === targetId);
          if (target && target.isMonster) {
              alert("몬스터는 탈것을 장착할 수 없습니다.");
              return;
          }
      }

      // 1. Handle the previous mount of the target to prevent data loss
      let oldMount: Companion | undefined;
      if (targetId === 'player') {
          if (updatedChar.mountedMonster) {
              oldMount = { ...updatedChar.mountedMonster, isMountedAsMount: false };
              updatedChar.mountedMonster = undefined;
              updatedChar.mountedMonsterId = undefined;
          }
      } else {
          updatedChar.companions = updatedChar.companions.map(c => {
              if (c.id === targetId) {
                  if (c.mountedMonster) {
                      oldMount = { ...c.mountedMonster, isMountedAsMount: false };
                  }
                  return { ...c, mountedMonsterId: undefined, mountedMonster: undefined };
              }
              return c;
          });
      }

      // 2. Remove the NEW mount from active companions list
      updatedChar.companions = updatedChar.companions.filter(c => c.id !== monsterId);

      // 3. If there was an old mount, add it back to companions
      if (oldMount) {
          updatedChar.companions.push(oldMount);
      }

      // 4. Set the new mount
      const monsterToMount = { ...monster, isMountedAsMount: true };
      if (targetId === 'player') {
          updatedChar.mountedMonster = monsterToMount;
          updatedChar.mountedMonsterId = monsterId;
      } else {
          updatedChar.companions = updatedChar.companions.map(c => {
              if (c.id === targetId) {
                  return { ...c, mountedMonsterId: monsterId, mountedMonster: monsterToMount };
              }
              return c;
          });
      }

      // 5. Ensure party size limit after swapping
      if (updatedChar.companions.length > MAX_PARTY_SIZE) {
          const overflow = updatedChar.companions.pop();
          if (overflow) {
              if (!updatedChar.inactiveCompanions) updatedChar.inactiveCompanions = [];
              updatedChar.inactiveCompanions.push(overflow);
          }
      }

      handleUpdateCharacter(updatedChar, `[탈것] ${monster.name}을(를) ${targetId === 'player' ? '플레이어' : '동료'}의 탈것으로 장착했습니다.`);
      setIsMountTargetModalOpen(false);
      setMountMonsterId(null);
      
      setResultModalData({
          type: 'success',
          title: '탈것 장착',
          message: `${monster.name}을(를) ${targetId === 'player' ? '플레이어' : '동료'}의 탈것으로 장착했습니다.`,
          items: [{ label: '효과', after: '능력치 10% 증가' }]
      });
  };

  const handleCompanionGift = (itemIndex: number, amount: number = 1) => {
      if (!selectedCompanionId) return;
      const item = character.inventory[itemIndex]; if (!item) return;
      const updatedChar = { ...character }; 
      const comp = findCompanionRef(updatedChar, selectedCompanionId);
      if (!comp) return;
      
      const targetName = item.name;
      let removedCount = 0;

      const newInventory = [...updatedChar.inventory];
      
      for (let i = newInventory.length - 1; i >= 0; i--) {
          if (removedCount >= amount) break;
          if (newInventory[i].name === targetName) {
              const currentQty = newInventory[i].quantity || 1;
              const need = amount - removedCount;
              if (currentQty > need) {
                  newInventory[i] = {
                      ...newInventory[i],
                      quantity: currentQty - need
                  };
                  removedCount += need;
              } else {
                  removedCount += currentQty;
                  newInventory.splice(i, 1);
              }
          }
      }
      if (removedCount <= 0) return;

      updatedChar.inventory = newInventory;

      const rarityGains: Record<string, number> = { 
          [ItemRarity.NORMAL]: 1, 
          [ItemRarity.MAGIC]: 2, 
          [ItemRarity.RARE]: 5, 
          [ItemRarity.EPIC]: 10, 
          [ItemRarity.UNIQUE]: 20, 
          [ItemRarity.LEGENDARY]: 30, 
          [ItemRarity.MYTHTIC]: 50 
      };
      const gainPerItem = rarityGains[item.rarity] || 1;
      const totalGain = gainPerItem * removedCount;
      
      comp.affection = Math.min(100, comp.affection + totalGain);
      comp.loyalty = Math.min(100, comp.loyalty + Math.floor(totalGain / 2));

      handleUpdateCharacter(updatedChar, `[시스템] ${comp.name}에게 ${item.name} ${removedCount}개를 선물했습니다. (호감도 +${totalGain})`);
      setResultModalData({ 
          type: 'success', 
          title: '선물 성공!', 
          message: `${comp.name}: "세상에, 제게 ${removedCount > 1 ? `${removedCount}개나 ` : ''}주시는 건가요? 정말 감사합니다!"`, 
          items: [{ label: '선물', after: `${item.name} x${removedCount}` }, { label: '호감도', after: `+${totalGain}` }],
          // 받는 동료가 관계(형·누나·선후배 등)에 맞는 말투로 반응하는 장면 — 몬스터 동료는 제외
          stage: isMonsterCompanion(comp) ? null : buildGiftScene(updatedChar, comp, item.name, totalGain >= 20),
      });
  };

  const handleCompanionIncreaseStat = (statKey: string, amount: number) => {
    if (!selectedCompanionId) return;
    const updatedChar = { ...character };
    const comp = findCompanionRef(updatedChar, selectedCompanionId);
    if (!comp || comp.statPoints < amount) return;

    comp.statPoints -= amount;
    if (statKey === 'maxHp') {
      comp.stats.maxHp += amount * 10;
      comp.stats.hp += amount * 10;
    } else if (statKey === 'maxMp') {
      comp.stats.maxMp += amount * 10;
      comp.stats.mp += amount * 10;
    } else (comp.stats as any)[statKey] += amount;

    handleUpdateCharacter(updatedChar, `[시스템] ${comp.name}의 ${statKey} 스탯이 ${amount}만큼 상승했습니다.`);
  };

  const handleToggleFavoriteCompanion = (companionId: string) => {
      setCharacter(prev => {
          const isCompanion = prev.companions.some(c => c.id === companionId);
          if (isCompanion) {
              const updatedCompanions = prev.companions.map(c => {
                  if (c.id === companionId) {
                      const isFav = !c.favorite;
                      addToLog(`[시스템] 동료 ${c.name}을(를) 즐겨찾기 ${isFav ? '등록' : '해제'}했습니다.`);
                      return { ...c, favorite: isFav };
                  }
                  return c;
              });
              return { ...prev, companions: updatedCompanions };
          }
          const isInactive = (prev.inactiveCompanions || []).some(c => c.id === companionId);
          if (isInactive) {
              const updatedInactive = (prev.inactiveCompanions || []).map(c => {
                  if (c.id === companionId) {
                      const isFav = !c.favorite;
                      addToLog(`[시스템] 대기 중인 동료 ${c.name}을(를) 즐겨찾기 ${isFav ? '등록' : '해제'}했습니다.`);
                      return { ...c, favorite: isFav };
                  }
                  return c;
              });
              return { ...prev, inactiveCompanions: updatedInactive };
          }
          return prev;
      });
  };

  return {
    findCompanionRef, handleSelectCompanion, handleSelectMountedMonster, handleCompanionEquip, handleCompanionUnequip,
    handleMountMonster, handleCompanionGift, handleCompanionIncreaseStat, handleToggleFavoriteCompanion,
  };
};
