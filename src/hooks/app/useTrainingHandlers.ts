/**
 * 기지 훈련(스탯·무기 숙련도·경험치)과 전투 계열 지정·승급 핸들러 (App.tsx에서 옮김).
 * 본문은 옮기기 전과 같고, 필요한 상태와 함수는 인자로 받는다.
 */
import React from 'react';
import { Character, Companion, Stats, WeaponType, CombatStyle, TrainerBranch } from '../../types';
import { COMBAT_STYLE_CONFIG } from '../../constants';
import { addMasteryExp, calculateTotalTrainingLevel, getFacilityTrainingLimit, getTrainerBranchMultiplier, addTrainerExpToAssignedTrainers } from '../../utils';
import { getTrainingRates, executeBatchTrainingRolls, buildTrainingResultSummary } from '../../services/trainingService';
import { advanceGameTime } from '../../services/gameTimeService';

interface Params {
  character: Character;
  setCharacter: (update: React.SetStateAction<Character>) => void;
  handleUpdateCharacter: (newChar: Character, logMsg?: string | string[], dailyReport?: any) => void;
  setResultModalData: (data: any) => void;
  setTrainingReportData: (data: any) => void;
  setResultActionContext: (ctx: { type: string, args: any[] } | null) => void;
  addToLog: (text: string) => void;
}

export const useTrainingHandlers = ({ character, setCharacter, handleUpdateCharacter, setResultModalData, setTrainingReportData, setResultActionContext, addToLog }: Params) => {
  const handleStatTraining = (statKey: string, targetId: string, amount: number = 1) => {
      const trainLevel = calculateTotalTrainingLevel(character.base, 'training_stat');
      const limit = getFacilityTrainingLimit(character, 'training_stat');
      const todayCount = character.base?.dailyCounts?.['training_stat'] || 0;
      if (todayCount + amount > limit && character.base?.lastDailyReset === character.currentDate) { setResultModalData({ type: 'failure', title: '훈련 제한 (일일)', message: `오늘의 훈련 횟수를 모두 소진했습니다. (총 ${limit}회)`, items: [ { label: '가능 시기', after: '내일' } ] }); return; }
      const costGold = Math.floor(Math.max(1000, 50000 - trainLevel * 5000) * amount); const costFood = 1 * amount; 
      const missing = []; if ((character.money || 0) < costGold) missing.push(`골드 ${(costGold - (character.money || 0)).toLocaleString()}G`); if ((character.base?.resources.food || 0) < costFood) missing.push(`식량 ${costFood - (character.base?.resources.food || 0)}`);
      if (missing.length > 0) { setResultModalData({ type: 'warning', title: '자원 부족', message: '훈련에 필요한 자원이 부족합니다.', items: missing.map(m => ({ label: '부족', after: m })) }); return; }
      let targetEntity: Character | Companion | undefined; let isPlayer = false; let compIndex = -1; let isInactive = false;
      if (targetId === 'player') { targetEntity = character; isPlayer = true; } 
      else { compIndex = character.companions.findIndex(c => c.id === targetId); if (compIndex >= 0) { targetEntity = character.companions[compIndex]; } else { compIndex = character.inactiveCompanions?.findIndex(c => c.id === targetId) ?? -1; if (compIndex >= 0) { targetEntity = character.inactiveCompanions![compIndex]; isInactive = true; } } }
      if (!targetEntity) return;

      const rates = getTrainingRates(character, 'training_stat');
      const rollRes = executeBatchTrainingRolls(amount, rates);

      const isHpMp = (statKey === 'maxHp' || statKey === 'maxMp');
      const greatGainUnit = isHpMp ? 20 : 2;
      const successGainUnit = isHpMp ? 10 : 1;
      const baseGainTotal = (rollRes.greatSuccessCount * greatGainUnit) + (rollRes.successCount * successGainUnit);
      const statMult = getTrainerBranchMultiplier(character, TrainerBranch.STAT);
      const totalGain = Math.round(baseGainTotal * statMult);

      const summary = buildTrainingResultSummary(rollRes, amount, statMult, '스탯 분과');

      let newChar = { ...character };
      if (!newChar.base!.dailyCounts) newChar.base!.dailyCounts = {};
      if (newChar.base!.lastDailyReset !== character.currentDate) { newChar.base!.dailyCounts = { 'training_stat': amount }; newChar.base!.lastDailyReset = character.currentDate; } 
      else { newChar.base!.dailyCounts['training_stat'] = (newChar.base!.dailyCounts['training_stat'] || 0) + amount; }
      newChar.base = { ...newChar.base!, resources: { ...newChar.base!.resources, food: newChar.base!.resources.food - costFood } };
      newChar.money -= costGold;
      
      const updateEntityStats = (entity: Character | Companion) => { 
          if (statKey === 'maxHp') {
              return { ...entity, stats: { ...entity.stats, maxHp: (entity.stats.maxHp || 0) + totalGain } };
          } else if (statKey === 'maxMp') {
              return { ...entity, stats: { ...entity.stats, maxMp: (entity.stats.maxMp || 0) + totalGain } };
          } else {
              const currentVal = entity.stats[statKey as keyof Stats] || 0; 
              return { ...entity, stats: { ...entity.stats, [statKey]: currentVal + totalGain } }; 
          }
      };

      if (totalGain > 0) {
          if (isPlayer) { const updated = updateEntityStats(newChar); newChar.stats = updated.stats; } 
          else if (isInactive) { const newInactive = [...(newChar.inactiveCompanions || [])]; newInactive[compIndex] = updateEntityStats(newInactive[compIndex]) as Companion; newChar.inactiveCompanions = newInactive; } 
          else { const newComps = [...newChar.companions]; newComps[compIndex] = updateEntityStats(newComps[compIndex]) as Companion; newChar.companions = newComps; }
      }
      
      newChar = addTrainerExpToAssignedTrainers(newChar, 'training_stat', amount);

      const statMinutesToAdvance = Math.max(1, Math.round((amount / Math.max(1, limit)) * 60));
      const timeRes = advanceGameTime(newChar, statMinutesToAdvance, { activityName: "스탯 훈련" });
      newChar = timeRes.updatedCharacter;

      const gainText = `+${totalGain}`;
      const remaining = limit - newChar.base!.dailyCounts['training_stat'];
      const logSummary = amount > 1 ? `${summary.title} (대성공 ${rollRes.greatSuccessCount}회, 성공 ${rollRes.successCount}회, 실패 ${rollRes.failCount}회, ${statKey.toUpperCase()} ${gainText}, 소모: ${costGold.toLocaleString()}G, 식량 ${costFood}개). 남은 횟수: ${remaining}` : `${summary.title} (${statKey.toUpperCase()} ${gainText}, 소모: ${costGold.toLocaleString()}G, 식량 ${costFood}개). 남은 횟수: ${remaining}`;
      handleUpdateCharacter(newChar, `[시스템] ${targetEntity.name}의 ${statKey.toUpperCase()} 스탯 훈련 결과: ${logSummary}`, timeRes.dailyReport);
      
      setTrainingReportData({
          type: 'stat',
          targetId,
          statKey,
          rolls: { great: rollRes.greatSuccessCount, success: rollRes.successCount, fail: rollRes.failCount },
          trainerName: rates.trainerName,
          targetName: targetEntity.name,
          trainingCount: amount,
          baseGain: `+${baseGainTotal} ${statKey.toUpperCase()}`,
          trainerMultiplier: statMult,
          hasTrainerBonus: statMult > 1,
          trainerBranchName: '스탯 분과',
          finalGainText: `${statKey.toUpperCase()} +${totalGain}`,
          details: [
              { label: '소모 시간', value: statMinutesToAdvance >= 60 ? `+${Math.floor(statMinutesToAdvance / 60)}시간${statMinutesToAdvance % 60 > 0 ? ` ${statMinutesToAdvance % 60}분` : ''}` : `+${statMinutesToAdvance}분`, color: 'text-indigo-400 font-bold' },
              { label: '훈련 스탯 항목', value: statKey.toUpperCase(), color: 'text-amber-300' },
              { label: '담당 트레이너', value: `${rates.trainerLabel}${rates.trainerName !== '미배치' ? ` (${rates.trainerName})` : ''}`, color: rates.trainerRank ? 'text-emerald-400' : 'text-slate-400' },
              { label: '훈련 판정 결과', value: amount > 1 ? `대성공 ${rollRes.greatSuccessCount}회 / 성공 ${rollRes.successCount}회 / 실패 ${rollRes.failCount}회` : summary.title, color: (rollRes.totalSuccesses > 0) ? (rollRes.greatSuccessCount > 0 ? 'text-emerald-400' : 'text-amber-400') : 'text-slate-400' },
              { label: '기본 훈련 획득량', value: `+${baseGainTotal}` },
              { label: '트레이너 배율 보너스', value: statMult > 1 ? `×${statMult}배 (적용됨)` : '×1배 (미적용)', color: statMult > 1 ? 'text-emerald-400' : 'text-slate-400' },
              { label: '최종 스탯 상승량', value: `+${totalGain}`, color: 'text-amber-400 font-bold' }
          ],
          resourcesSpent: [
              { name: '골드', amount: `${costGold.toLocaleString()}G` },
              { name: '식량', amount: `${costFood}개` }
          ],
          remainingCount: remaining
      });
      setResultActionContext(null); 
  };

  const handleWeaponTraining = (weaponType: WeaponType, targetId: string, amount: number = 1) => {
      const trainLevel = calculateTotalTrainingLevel(character.base, 'training_mastery');
      const limit = getFacilityTrainingLimit(character, 'training_mastery');
      const todayCount = character.base?.dailyCounts?.['training_mastery'] || 0;
      if (todayCount + amount > limit && character.base?.lastDailyReset === character.currentDate) { setResultModalData({ type: 'failure', title: '훈련 제한 (일일)', message: '오늘의 훈련 횟수를 모두 소진했습니다.', items: [ { label: '가능 시기', after: '내일' } ] }); return; }
      const costGold = Math.floor(Math.max(1000, 10000 - trainLevel * 1000) * amount);
      const costFood = 1 * amount;
      const costIron = 1 * amount;
      const missing = [];
      if ((character.money || 0) < costGold) missing.push(`골드 ${(costGold - (character.money || 0)).toLocaleString()}G`);
      if ((character.base?.resources.food || 0) < costFood) missing.push(`식량 ${costFood - (character.base?.resources.food || 0)}`);
      if ((character.base?.resources.iron || 0) < costIron) missing.push(`철광석 ${costIron - (character.base?.resources.iron || 0)}`);
      if (missing.length > 0) { setResultModalData({ type: 'warning', title: '자원 부족', message: '훈련에 필요한 자원이 부족합니다.', items: missing.map(m => ({ label: '부족', after: m })) }); return; }
      let targetEntity: Character | Companion | undefined; let isPlayer = false; let compIndex = -1; let isInactive = false;
      if (targetId === 'player') { targetEntity = character; isPlayer = true; } 
      else { compIndex = character.companions.findIndex(c => c.id === targetId); if (compIndex >= 0) { targetEntity = character.companions[compIndex]; } else { compIndex = character.inactiveCompanions?.findIndex(c => c.id === targetId) ?? -1; if (compIndex >= 0) { targetEntity = character.inactiveCompanions![compIndex]; isInactive = true; } } }
      if (!targetEntity) return;

      const rates = getTrainingRates(character, 'training_mastery');
      const rollRes = executeBatchTrainingRolls(amount, rates);

      const baseExpGain = (rollRes.greatSuccessCount * 10) + (rollRes.successCount * 5);
      const masteryMult = getTrainerBranchMultiplier(character, TrainerBranch.WEAPON_MASTERY);
      const expGain = Math.round(baseExpGain * masteryMult);

      const summary = buildTrainingResultSummary(rollRes, amount, masteryMult, '무기숙련도 분과');

      let newChar = { ...character };
      if (!newChar.base!.dailyCounts) newChar.base!.dailyCounts = {};
      if (newChar.base!.lastDailyReset !== character.currentDate) { newChar.base!.dailyCounts = { 'training_mastery': amount }; newChar.base!.lastDailyReset = character.currentDate; } 
      else { newChar.base!.dailyCounts['training_mastery'] = (newChar.base!.dailyCounts['training_mastery'] || 0) + amount; }
      newChar.base = { ...newChar.base!, resources: { ...newChar.base!.resources, food: newChar.base!.resources.food - costFood, iron: newChar.base!.resources.iron - costIron } };
      newChar.money -= costGold;
      let masteryRes: { leveledUp: boolean; oldLevel: number; newLevel: number } | null = null;
      if (expGain > 0) {
          const res = addMasteryExp(targetEntity, weaponType, expGain);
          masteryRes = res;
          const updatedEntity = res.char as any;
          if (isPlayer) { newChar.weaponMastery = updatedEntity.weaponMastery; } 
          else if (isInactive) { const newInactive = [...(newChar.inactiveCompanions || [])]; newInactive[compIndex] = { ...newInactive[compIndex], weaponMastery: updatedEntity.weaponMastery }; newChar.inactiveCompanions = newInactive; } 
          else { const newComps = [...newChar.companions]; newComps[compIndex] = { ...newComps[compIndex], weaponMastery: updatedEntity.weaponMastery }; newChar.companions = newComps; }
      }
      newChar = addTrainerExpToAssignedTrainers(newChar, 'training_mastery', amount);
      const trainMinutesW = Math.max(1, Math.round((amount / Math.max(1, limit)) * 60));
      const timeResW = advanceGameTime(newChar, trainMinutesW, { activityName: "무기 숙련도 훈련" });
      newChar = timeResW.updatedCharacter;

      const remaining = limit - newChar.base!.dailyCounts['training_mastery'];
      const levelUpSuffix = masteryRes?.leveledUp ? ` [숙련도 Lv.${masteryRes.oldLevel} ➔ Lv.${masteryRes.newLevel} 레벨업!]` : (masteryRes ? ` (현재: Lv.${masteryRes.newLevel})` : '');
      const logSummary = amount > 1 ? `${summary.title} (대성공 ${rollRes.greatSuccessCount}회, 성공 ${rollRes.successCount}회, 실패 ${rollRes.failCount}회, EXP +${expGain}, 소모: ${costGold.toLocaleString()}G, 식량 ${costFood}개, 철광석 ${costIron}개).${levelUpSuffix} 남은 횟수: ${remaining}` : `${summary.title} (EXP +${expGain}, 소모: ${costGold.toLocaleString()}G, 식량 ${costFood}개, 철광석 ${costIron}개).${levelUpSuffix} 남은 횟수: ${remaining}`;
      handleUpdateCharacter(newChar, `[시스템] ${targetEntity.name}의 ${weaponType} 무기 훈련 결과: ${logSummary}`, timeResW.dailyReport);
      
      setTrainingReportData({
          type: 'mastery',
          targetId,
          weaponType,
          rolls: { great: rollRes.greatSuccessCount, success: rollRes.successCount, fail: rollRes.failCount },
          trainerName: rates.trainerName,
          targetName: targetEntity.name,
          trainingCount: amount,
          baseGain: `+${baseExpGain} EXP`,
          trainerMultiplier: masteryMult,
          hasTrainerBonus: masteryMult > 1,
          trainerBranchName: '무기숙련도 분과',
          finalGainText: masteryRes?.leveledUp 
              ? `${weaponType} 숙련도 +${expGain} EXP (Lv.${masteryRes.oldLevel} ➔ Lv.${masteryRes.newLevel} 레벨업!)` 
              : `${weaponType} 숙련도 +${expGain} EXP${masteryRes ? ` (현재: Lv.${masteryRes.newLevel})` : ''}`,
          details: [
              { label: '소모 시간', value: trainMinutesW >= 60 ? `+${Math.floor(trainMinutesW / 60)}시간${trainMinutesW % 60 > 0 ? ` ${trainMinutesW % 60}분` : ''}` : `+${trainMinutesW}분`, color: 'text-indigo-400 font-bold' },
              { label: '훈련 무기 종류', value: weaponType, color: 'text-red-300' },
              { label: '담당 트레이너', value: `${rates.trainerLabel}${rates.trainerName !== '미배치' ? ` (${rates.trainerName})` : ''}`, color: rates.trainerRank ? 'text-emerald-400' : 'text-slate-400' },
              { label: '훈련 판정 결과', value: amount > 1 ? `대성공 ${rollRes.greatSuccessCount}회 / 성공 ${rollRes.successCount}회 / 실패 ${rollRes.failCount}회` : summary.title, color: (rollRes.totalSuccesses > 0) ? (rollRes.greatSuccessCount > 0 ? 'text-emerald-400' : 'text-blue-400') : 'text-slate-400' },
              { label: '기본 획득 경험치', value: `+${baseExpGain} EXP` },
              { label: '트레이너 배율 보너스', value: masteryMult > 1 ? `×${masteryMult}배 (적용됨)` : '×1배 (미적용)', color: masteryMult > 1 ? 'text-emerald-400' : 'text-slate-400' },
              { label: '최종 숙련도 획득', value: `+${expGain} EXP`, color: 'text-red-400 font-bold' }
          ],
          resourcesSpent: [
              { name: '골드', amount: `${costGold.toLocaleString()}G` },
              { name: '식량', amount: `${costFood}개` },
              { name: '철광석', amount: `${costIron}개` }
          ],
          remainingCount: remaining
      });
      setResultActionContext(null); 
  };

  const handleExpTraining = (amount: number = 1, targetId?: string) => {
      const trainLevel = calculateTotalTrainingLevel(character.base, 'training_exp');
      const limit = getFacilityTrainingLimit(character, 'training_exp');
      const todayCount = character.base?.dailyCounts?.['training_exp'] || 0;
      if (todayCount + amount > limit && character.base?.lastDailyReset === character.currentDate) { setResultModalData({ type: 'failure', title: '훈련 제한 (일일)', message: '오늘의 훈련 횟수를 모두 소진했습니다.', items: [ { label: '가능 시기', after: '내일' } ] }); return; }
      const costGold = Math.floor(Math.max(1000, 10000 - trainLevel * 1000) * amount);
      const foodCost = 1 * amount;
      const missing = [];
      if ((character.money || 0) < costGold) missing.push(`골드 ${(costGold - (character.money || 0)).toLocaleString()}G`);
      if ((character.base?.resources.food || 0) < foodCost) missing.push(`식량 ${foodCost - (character.base?.resources.food || 0)}`);
      if (missing.length > 0) { setResultModalData({ type: 'warning', title: '자원 부족', message: '훈련에 필요한 자원이 부족합니다.', items: missing.map(m => ({ label: '부족', after: m })) }); return; }
      
      const rates = getTrainingRates(character, 'training_exp');
      const rollRes = executeBatchTrainingRolls(amount, rates);

      const baseExpUnit = (character.level * 10) + 200;
      const trainBonusUnit = trainLevel * 500;
      const fullUnitExp = baseExpUnit + trainBonusUnit;

      const greatGainUnit = Math.floor(fullUnitExp * 1.5);
      const successGainUnit = fullUnitExp;
      const baseExpGain = (rollRes.greatSuccessCount * greatGainUnit) + (rollRes.successCount * successGainUnit);

      const expMult = getTrainerBranchMultiplier(character, TrainerBranch.EXP);
      const totalExp = Math.round(baseExpGain * expMult);

      const summary = buildTrainingResultSummary(rollRes, amount, expMult, '경험치 분과');

      let newChar = { ...character };
      if (!newChar.base!.dailyCounts) newChar.base!.dailyCounts = {};
      if (newChar.base!.lastDailyReset !== character.currentDate) { newChar.base!.dailyCounts = { 'training_exp': amount }; newChar.base!.lastDailyReset = character.currentDate; } 
      else { newChar.base!.dailyCounts['training_exp'] = (newChar.base!.dailyCounts['training_exp'] || 0) + amount; }
      
      let targetName = newChar.name;
      const effectiveTargetId = targetId || 'player';
      if (totalExp > 0) {
          if (effectiveTargetId === 'player' || effectiveTargetId === newChar.name) {
              newChar.currentExp += totalExp;
              targetName = newChar.name;
          } else {
              const compIdx = newChar.companions.findIndex(c => c.id === effectiveTargetId);
              if (compIdx !== -1) {
                  newChar.companions = [...newChar.companions];
                  newChar.companions[compIdx] = { ...newChar.companions[compIdx], currentExp: newChar.companions[compIdx].currentExp + totalExp };
                  targetName = newChar.companions[compIdx].name;
              } else if (newChar.inactiveCompanions) {
                  const inactIdx = newChar.inactiveCompanions.findIndex(c => c.id === effectiveTargetId);
                  if (inactIdx !== -1) {
                      newChar.inactiveCompanions = [...newChar.inactiveCompanions];
                      newChar.inactiveCompanions[inactIdx] = { ...newChar.inactiveCompanions[inactIdx], currentExp: newChar.inactiveCompanions[inactIdx].currentExp + totalExp };
                      targetName = newChar.inactiveCompanions[inactIdx].name;
                  }
              }
          }
      } else {
          if (effectiveTargetId !== 'player' && effectiveTargetId !== newChar.name) {
              const comp = newChar.companions.find(c => c.id === effectiveTargetId) || newChar.inactiveCompanions?.find(c => c.id === effectiveTargetId);
              if (comp) targetName = comp.name;
          }
      }

      newChar.base = { ...newChar.base!, resources: { ...newChar.base!.resources, food: newChar.base!.resources.food - foodCost } };
      newChar.money -= costGold;
      newChar = addTrainerExpToAssignedTrainers(newChar, 'training_exp', amount);

      const expMinutesToAdvance = Math.max(1, Math.round((amount / Math.max(1, limit)) * 60));
      const expTimeRes = advanceGameTime(newChar, expMinutesToAdvance, { activityName: "경험치 훈련" });
      newChar = expTimeRes.updatedCharacter;

      const remaining = limit - newChar.base!.dailyCounts['training_exp'];
      const logSummary = amount > 1 ? `${summary.title} (대성공 ${rollRes.greatSuccessCount}회, 성공 ${rollRes.successCount}회, 실패 ${rollRes.failCount}회, EXP +${totalExp}, 소모: ${costGold.toLocaleString()}G, 식량 -${foodCost}개). 남은 횟수: ${remaining}` : `${summary.title} (EXP +${totalExp}, 소모: ${costGold.toLocaleString()}G, 식량 -${foodCost}개). 남은 횟수: ${remaining}`;
      handleUpdateCharacter(newChar, `[시스템: ${targetName}] 경험치 훈련 결과: ${logSummary}`, expTimeRes.dailyReport);
      
      setTrainingReportData({
          type: 'exp',
          targetId: effectiveTargetId,
          rolls: { great: rollRes.greatSuccessCount, success: rollRes.successCount, fail: rollRes.failCount },
          trainerName: rates.trainerName,
          targetName: targetName,
          trainingCount: amount,
          baseGain: `+${baseExpGain.toLocaleString()} EXP`,
          trainerMultiplier: expMult,
          hasTrainerBonus: expMult > 1,
          trainerBranchName: '경험치 분과',
          finalGainText: `+${totalExp.toLocaleString()} EXP`,
          details: [
              { label: '소모 시간', value: expMinutesToAdvance >= 60 ? `+${Math.floor(expMinutesToAdvance / 60)}시간${expMinutesToAdvance % 60 > 0 ? ` ${expMinutesToAdvance % 60}분` : ''}` : `+${expMinutesToAdvance}분`, color: 'text-indigo-400 font-bold' },
              { label: '훈련 대상', value: targetName },
              { label: '담당 트레이너', value: `${rates.trainerLabel}${rates.trainerName !== '미배치' ? ` (${rates.trainerName})` : ''}`, color: rates.trainerRank ? 'text-emerald-400' : 'text-slate-400' },
              { label: '훈련 판정 결과', value: amount > 1 ? `대성공 ${rollRes.greatSuccessCount}회 / 성공 ${rollRes.successCount}회 / 실패 ${rollRes.failCount}회` : summary.title, color: (rollRes.totalSuccesses > 0) ? (rollRes.greatSuccessCount > 0 ? 'text-emerald-400' : 'text-indigo-400') : 'text-slate-400' },
              { label: '기본 획득 경험치', value: `+${baseExpGain.toLocaleString()} EXP` },
              { label: '트레이너 배율 보너스', value: expMult > 1 ? `×${expMult}배 (적용됨)` : '×1배 (미적용)', color: expMult > 1 ? 'text-emerald-400' : 'text-slate-400' },
              { label: '최종 획득 경험치', value: `+${totalExp.toLocaleString()} EXP`, color: 'text-indigo-400 font-bold' }
          ],
          resourcesSpent: [
              { name: '골드', amount: `${costGold.toLocaleString()}G` },
              { name: '식량', amount: `${foodCost}개` }
          ],
          remainingCount: remaining
      });
      setResultActionContext(null);
  };

  const handleUpdateCombatStyle = (targetId: string, newStyle: CombatStyle) => {
      const isPlayer = targetId === 'player';
      const isInactive = (character.inactiveCompanions || []).some(c => c.id === targetId);
      const compIndex = isPlayer ? -1 : isInactive ? character.inactiveCompanions!.findIndex(c => c.id === targetId) : character.companions.findIndex(c => c.id === targetId);
      const targetEntity = isPlayer ? character : isInactive ? character.inactiveCompanions![compIndex] : character.companions[compIndex];
      
      if (!targetEntity) return;
      if (!isPlayer && !(targetEntity as Companion).isCustom) {
          setResultModalData({ type: 'warning', title: '변경 불가', message: '일반 동료는 고유 전투 계열을 유지하여 변경할 수 없습니다.', items: [] });
          return;
      }

      const styleConfig = COMBAT_STYLE_CONFIG[newStyle];
      let newChar = { ...character };
      if (isPlayer) {
          newChar.targetCombatStyle = newStyle;
      } else if (isInactive) {
          const newInactive = [...(newChar.inactiveCompanions || [])];
          newInactive[compIndex] = { ...newInactive[compIndex], targetCombatStyle: newStyle };
          newChar.inactiveCompanions = newInactive;
      } else {
          const newComps = [...newChar.companions];
          newComps[compIndex] = { ...newComps[compIndex], targetCombatStyle: newStyle };
          newChar.companions = newComps;
      }
      setCharacter(newChar);
      addToLog(`[시스템] ${targetEntity.name}의 전투 계열 수련 목표가 '${styleConfig?.label || newStyle}'(으)로 지정되었습니다.`);
  };

  const handlePromoteCombatStyle = (targetId: string, newStyle: CombatStyle) => {
      const isPlayer = targetId === 'player';
      const isInactive = (character.inactiveCompanions || []).some(c => c.id === targetId);
      const compIndex = isPlayer ? -1 : isInactive ? character.inactiveCompanions!.findIndex(c => c.id === targetId) : character.companions.findIndex(c => c.id === targetId);
      const targetEntity = isPlayer ? character : isInactive ? character.inactiveCompanions![compIndex] : character.companions[compIndex];
      
      if (!targetEntity) return;

      const styleConfig = COMBAT_STYLE_CONFIG[newStyle];
      let newChar = { ...character };
      
      const updateEntity = (e: any) => {
          if (!e.unlockedCombatStyles) e.unlockedCombatStyles = [];
          if (!e.unlockedCombatStyles.includes(newStyle)) {
              e.unlockedCombatStyles.push(newStyle);
          }
          // 상위로 승급하면서 루트, 부모도 자동 해금됨
          let cur = styleConfig;
          while(cur && cur.parentStyle) {
              if (!e.unlockedCombatStyles.includes(cur.parentStyle)) e.unlockedCombatStyles.push(cur.parentStyle);
              cur = COMBAT_STYLE_CONFIG[cur.parentStyle];
          }
          if (cur && cur.rootStyle && !e.unlockedCombatStyles.includes(cur.rootStyle)) {
              e.unlockedCombatStyles.push(cur.rootStyle);
          }
          e.combatStyle = newStyle;
          // 승급 시 진행도는 초기화
          if (e.combatStyleProgress && e.combatStyleProgress[newStyle]) {
              e.combatStyleProgress[newStyle] = { exp: 0, monsterKills: 0, bossKills: 0 };
          }
          e.targetCombatStyle = undefined;
          return e;
      };

      if (isPlayer) {
          newChar = updateEntity(newChar);
      } else if (isInactive) {
          const newInactive = [...(newChar.inactiveCompanions || [])];
          newInactive[compIndex] = updateEntity({ ...newInactive[compIndex] });
          newChar.inactiveCompanions = newInactive;
      } else {
          const newComps = [...newChar.companions];
          newComps[compIndex] = updateEntity({ ...newComps[compIndex] });
          newChar.companions = newComps;
      }
      setCharacter(newChar);
      addToLog(`[시스템] 🎉 ${targetEntity.name}이(가) 전투 계열 '${styleConfig?.label || newStyle}'(으)로 승급 및 장착 완료했습니다!`);
      setResultModalData({
          type: 'info',
          title: '전투 계열 승급/변경 완료',
          message: `${targetEntity.name}이(가) 전투 계열을 변경하였습니다.`,
          items: [
              { label: '대상', after: targetEntity.name },
              { label: '전투 계열', after: styleConfig?.label || newStyle },
              { label: '특화 무기', after: styleConfig?.specialtyText || '-' }
          ]
      });
  };

  return { handleStatTraining, handleWeaponTraining, handleExpTraining, handleUpdateCombatStyle, handlePromoteCombatStyle };
};
