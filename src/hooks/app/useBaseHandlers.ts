/**
 * 기지 신축·증축·부지 확장·시설 증축 핸들러 (App.tsx에서 옮김).
 * 본문은 옮기기 전과 같고, 필요한 상태와 함수는 인자로 받는다.
 */
import React from 'react';
import { Character } from '../../types';
import { BASE_LEVEL_CONFIG, INITIAL_BASE, BASE_UPGRADE_COSTS, BASE_GRID_EXPANSION_COSTS, FACILITY_UPGRADE_CONFIG, FACILITIES_INFO } from '../../constants';
import { calculateCompletionDateTime, getBaseUpgradeDuration, getBaseGridExpansionDuration, getConstructionRemainingTime, getFacilityConstructionDuration } from '../../services/baseConstructionService';
import { validateFacilityLevelUpSpace } from '../../services/baseTilemapEngine';

interface Params {
  character: Character;
  setCharacter: (update: React.SetStateAction<Character>) => void;
  setResultModalData: (data: any) => void;
  addToLog: (text: string) => void;
}

export const useBaseHandlers = ({ character, setCharacter, setResultModalData, addToLog }: Params) => {
  const handleBasePurchase = () => {
      // [MODIFIED] Check age requirement (17+)
      const ageNum = parseInt(character.age.replace(/[^0-9]/g, '')) || 0;
      if (ageNum < 17) {
          alert("기지 건설은 만 17세 이상부터 가능합니다.");
          return;
      }
      
      const cost = BASE_LEVEL_CONFIG[0].cost;
      if (character.money < cost) return alert("골드가 부족합니다.");
      const startDate = character.currentDate || '2000-03-02';
      const startTime = character.currentTime || '08:00';
      const durationMinutes = 1440; // 최초 기지 신축: 24시간(1일)
      const { completionDate, completionTime } = calculateCompletionDateTime(startDate, startTime, durationMinutes);
      const newChar: Character = {
          ...character,
          money: character.money - cost,
          base: {
              ...INITIAL_BASE,
              location: character.currentLocation,
              level: 1,
              underConstruction: true,
              targetLevel: 1,
              constructionStartDate: startDate,
              constructionStartTime: startTime,
              constructionCompletionDate: completionDate,
              constructionCompletionTime: completionTime,
              totalConstructionMinutes: durationMinutes
          }
      };
      setCharacter(newChar);
      addToLog(`[기지 신축 착공] ${character.currentLocation?.city}에 기지 건설 공사를 시작했습니다! (완공 예정: ${completionDate} ${completionTime})`);
      setResultModalData({
          type: 'success',
          title: '기지 신축 공사 착공!',
          message: `${character.currentLocation?.city}에 기지 본부 신축 공사를 시작했습니다.\n완공 시점(${completionDate} ${completionTime})에 기지가 정식 완공됩니다.`,
          items: [
              { label: '공사 기간', after: '24시간 (1일)' },
              { label: '완공 예정', after: `${completionDate} ${completionTime}` }
          ]
      });
  };

  const handleBaseUpgrade = () => {
      if (!character.base) return;
      if (character.base.underConstruction) {
          return alert("이미 기지 본부 증축 공사가 진행 중입니다.");
      }
      const nextLevel = character.base.level + 1;
      const config = BASE_LEVEL_CONFIG[nextLevel];
      if (!config) return alert("더 이상 업그레이드할 수 없습니다.");
      
      const resCost = BASE_UPGRADE_COSTS[nextLevel];
      if (resCost) {
          const res = character.base.resources;
          if (res.food < resCost.food || res.wood < resCost.wood || res.stone < resCost.stone || res.iron < resCost.iron || res.manaCrystal < resCost.manaCrystal) {
              return alert("자원이 부족합니다.");
          }
      }

      if (character.money < config.cost) return alert("골드가 부족합니다.");
      if (character.level < config.requiredLevel) return alert("레벨이 부족합니다.");

      // 기지 본부(HQ)도 레벨업 시 타일 크기가 +1×+1 증가하므로 주변 공간 검증
      const hqSpaceCheck = validateFacilityLevelUpSpace(character, 'hq');
      if (!hqSpaceCheck.ok) {
          setResultModalData({
              type: 'warning',
              title: '주변 공간 부족 (증축 불가)',
              message: hqSpaceCheck.reason || '기지 본부 주변에 여유 공간이 부족하여 증축할 수 없습니다.',
              items: [
                  { label: '현재 타일 크기', after: `${hqSpaceCheck.curW}×${hqSpaceCheck.curH}` },
                  { label: '레벨업 시 크기 (+1×1)', after: `${hqSpaceCheck.nextW}×${hqSpaceCheck.nextH}` }
              ]
          });
          return;
      }

      const startDate = character.currentDate || '2000-03-02';
      const startTime = character.currentTime || '08:00';
      const durationMinutes = getBaseUpgradeDuration(character.base.level);
      const { completionDate, completionTime } = calculateCompletionDateTime(startDate, startTime, durationMinutes);
      
      setCharacter(prev => {
          if (!prev.base) return prev;
          const nextRes = { ...prev.base.resources };
          if (resCost) {
              nextRes.food -= resCost.food;
              nextRes.wood -= resCost.wood;
              nextRes.stone -= resCost.stone;
              nextRes.iron -= resCost.iron;
              nextRes.manaCrystal -= resCost.manaCrystal;
          }

          return {
              ...prev,
              money: prev.money - config.cost,
              base: {
                  ...prev.base,
                  gridSize: Math.max(prev.base.gridSize || 3, config.gridSize),
                  resources: nextRes,
                  underConstruction: true,
                  targetLevel: nextLevel,
                  constructionStartDate: startDate,
                  constructionStartTime: startTime,
                  constructionCompletionDate: completionDate,
                  constructionCompletionTime: completionTime,
                  totalConstructionMinutes: durationMinutes
              }
          };
      });
      addToLog(`[기지 증축 착공] 기지 Lv.${nextLevel} (${config.description}) 증축 공사를 시작했습니다! (완공 예정: ${completionDate} ${completionTime})`);
      setResultModalData({
          type: 'success',
          title: `기지 Lv.${nextLevel} 증축 착공!`,
          message: `기지 본부 증축 공사가 시작되었습니다.\n완공 예정 일시(${completionDate} ${completionTime})가 지나면 자동으로 완공됩니다.`,
          items: [
              { label: '목표 레벨', before: `Lv.${character.base.level}`, after: `Lv.${nextLevel}` },
              { label: '완공 예정', after: `${completionDate} ${completionTime}` }
          ]
      });
  };

  const handleExpandGrid = () => {
      if (!character.base || character.base.level < 5) return;
      
      const currentSize = character.base.gridSize || 3;
      
      // [NEW] Lv.5인데 부지가 7x7 미만인 경우 무료 복구 로직
      if (character.base.level === 5 && currentSize < 7) {
          setCharacter(prev => {
              if (!prev.base) return prev;
              return {
                  ...prev,
                  base: {
                      ...prev.base,
                      gridSize: 7
                  }
              };
          });
          addToLog("[시스템] 기지 부지 면적이 Lv.5 사양(7x7)으로 복구되었습니다.");
          return;
      }

      const nextSize = currentSize + 1;
      if (nextSize > 10) return alert("더 이상 부지를 확장할 수 없습니다.");
      
      const cost = BASE_GRID_EXPANSION_COSTS[nextSize];
      if (!cost) return;
      
      const res = character.base.resources;
      if (character.money < cost.gold ||
          res.food < cost.food ||
          res.wood < cost.wood ||
          res.stone < cost.stone ||
          res.iron < cost.iron ||
          res.manaCrystal < cost.manaCrystal) {
          return alert("자원이 부족합니다.");
      }
      
      const durationMinutes = getBaseGridExpansionDuration(nextSize);
      const { completionDate, completionTime } = calculateCompletionDateTime(
          character.currentDate || '2000-03-02',
          character.currentTime || '08:00',
          durationMinutes
      );

      setCharacter(prev => {
          if (!prev.base) return prev;
          const nextRes = { ...prev.base.resources };
          nextRes.food -= cost.food;
          nextRes.wood -= cost.wood;
          nextRes.stone -= cost.stone;
          nextRes.iron -= cost.iron;
          nextRes.manaCrystal -= cost.manaCrystal;

          return {
              ...prev,
              money: prev.money - cost.gold,
              base: {
                  ...prev.base,
                  resources: nextRes,
                  gridExpansionUnderConstruction: true,
                  targetGridSize: nextSize,
                  gridExpansionStartDate: prev.currentDate || '2000-03-02',
                  gridExpansionStartTime: prev.currentTime || '08:00',
                  gridExpansionCompletionDate: completionDate,
                  gridExpansionCompletionTime: completionTime,
                  gridExpansionTotalMinutes: durationMinutes
              }
          };
      });
      const rem = getConstructionRemainingTime(character.currentDate, character.currentTime, completionDate, completionTime);
      addToLog(`[기지] 부지 ${nextSize}x${nextSize} 확장 공사를 시작했습니다! (소요 시간: ${rem.text}, 완공 예정: ${completionDate} ${completionTime})`);
  };

  const handleFacilityUpgrade = (facilityOrInstanceId: string) => {
      if (!character.base) return;
      
      // Check if it's an instance ID or a facility type
      const instance = character.base.layout?.find(inst => inst.id === facilityOrInstanceId);
      const facilityId = instance ? instance.type : facilityOrInstanceId;
      
      const currentLevel = instance ? instance.level : (character.base.facilityLevels?.[facilityId] || 1);
      const nextLevel = currentLevel + 1;
      const config = FACILITY_UPGRADE_CONFIG[facilityId];
      if (!config) return;
      if (nextLevel > config.maxLevel) return alert("이미 최대 레벨입니다.");
      
      const woodCost = config.woodCost * currentLevel; 
      const stoneCost = config.stoneCost * currentLevel; 
      const goldCost = config.goldCost * currentLevel; 
      const foodCost = config.foodCost * currentLevel; 
      const manaCost = config.manaCost * currentLevel;
      
      const res = character.base.resources; 
      const missing = [];
      if (res.wood < woodCost) missing.push(`목재 ${woodCost - res.wood}`);
      if (res.stone < stoneCost) missing.push(`석재 ${stoneCost - res.stone}`);
      if (character.money < goldCost) missing.push(`골드 ${goldCost - character.money}`);
      if (res.food < foodCost) missing.push(`식량 ${foodCost - res.food}`);
      if (res.manaCrystal < manaCost) missing.push(`마정석 ${manaCost - res.manaCrystal}`);
      
      if (missing.length > 0) { 
          setResultModalData({ 
              type: 'warning', 
              title: '자원 부족', 
              message: '시설 업그레이드에 필요한 자원이 부족합니다.', 
              items: missing.map(m => ({ label: '부족', after: m })) 
          }); 
          return; 
      }
      
      // 이미 공사 중인 시설인지 확인
      if (instance?.underConstruction) {
          return alert("이미 해당 시설의 증축 공사가 진행 중입니다.");
      }

      // 시설 레벨업 시 타일 크기가 +1×+1 증가하므로 현재 위치 주변에 여유 공간이 있는지 검증!
      const spaceCheck = validateFacilityLevelUpSpace(character, facilityOrInstanceId);
      if (!spaceCheck.ok) {
          setResultModalData({
              type: 'warning',
              title: '주변 공간 부족 (증축 불가)',
              message: spaceCheck.reason || '시설 레벨업 시 타일 크기가 1×1 증가하므로 주변에 빈 공간이 필요합니다.',
              items: [
                  { label: '대상 시설', after: `${spaceCheck.facilityName} (Lv.${currentLevel} → Lv.${nextLevel})` },
                  { label: '현재 타일 크기', after: `${spaceCheck.curW}×${spaceCheck.curH}` },
                  { label: '레벨업 시 크기 (+1×1)', after: `${spaceCheck.nextW}×${spaceCheck.nextH}` }
              ]
          });
          return;
      }

      const startDate = character.currentDate || '2000-03-02';
      const startTime = character.currentTime || '08:00';
      const durationMinutes = getFacilityConstructionDuration(facilityId, true, currentLevel);
      const { completionDate, completionTime } = calculateCompletionDateTime(startDate, startTime, durationMinutes);

      const newChar = { ...character }; 
      const newBase = { ...newChar.base! }; 
      newBase.resources = { 
          ...newBase.resources, 
          wood: newBase.resources.wood - woodCost, 
          stone: newBase.resources.stone - stoneCost, 
          food: newBase.resources.food - foodCost, 
          manaCrystal: newBase.resources.manaCrystal - manaCost 
      }; 
      newChar.money -= goldCost;
      
      // Sync with layout instances -> 즉시 레벨업하지 않고 증축 공사 착공!
      if (newBase.layout) {
          newBase.layout = newBase.layout.map(inst => {
              const matched = instance ? inst.id === facilityOrInstanceId : inst.type === facilityId;
              if (!matched || inst.underConstruction) return inst;
              return {
                  ...inst,
                  underConstruction: true,
                  targetLevel: nextLevel,
                  constructionStartDate: startDate,
                  constructionStartTime: startTime,
                  constructionCompletionDate: completionDate,
                  constructionCompletionTime: completionTime,
                  totalConstructionMinutes: durationMinutes
              };
          });
      }

      newChar.base = newBase; 
      setCharacter(newChar);
      
      const facilityName = FACILITIES_INFO.find(f => f.id === facilityId)?.name || facilityId;
      addToLog(`[시설 증축 착공] ${facilityName} Lv.${nextLevel} 증축 공사를 시작했습니다! (완공 예정: ${completionDate} ${completionTime})`);
      setResultModalData({ 
          type: 'success', 
          title: '시설 증축 공사 착공!', 
          message: `${facilityName} Lv.${nextLevel} 증축 공사를 시작했습니다.\n완공 예정 일시(${completionDate} ${completionTime})에 자동으로 완공됩니다.`, 
          items: [
              { label: '목표 레벨', before: `Lv.${currentLevel}`, after: `Lv.${nextLevel}` },
              { label: '소요 시간', after: `${Math.round(durationMinutes / 60)}시간` },
              { label: '완공 예정', after: `${completionDate} ${completionTime}` }
          ] 
      });
  };

  return { handleBasePurchase, handleBaseUpgrade, handleExpandGrid, handleFacilityUpgrade };
};
