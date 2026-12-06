/**
 * 토너먼트 우승 보상 경험치 지급 (useGame.ts에서 옮김).
 * 전투·결과 창이 모두 닫힌 평상시에 대기 중인 보상을 지급하고 결과 창을 띄운다. 동작은 옮기기 전과 같다.
 */
import React, { useEffect } from 'react';
import { Character } from '../../types';
import { calculateFinalStats, getRequiredExp, getStatPointsPerLevel, getCharacterMaxLevel } from '../../utils';
import type { ResultData } from '../../components/ActionResultModal';

export interface PendingTournamentReward {
  tournamentName: string;
  exp: number;
  gold: number;
}

interface Params {
  pendingTournamentReward: PendingTournamentReward | null;
  setPendingTournamentReward: (v: PendingTournamentReward | null) => void;
  combatResultData: any;
  resultModalData: ResultData | null;
  sceneType: string;
  setCharacter: React.Dispatch<React.SetStateAction<Character>>;
  setResultModalData: (v: ResultData | null) => void;
  addToLog: (text: string) => void;
}

export const useTournamentReward = ({
  pendingTournamentReward,
  setPendingTournamentReward,
  combatResultData,
  resultModalData,
  sceneType,
  setCharacter,
  setResultModalData,
  addToLog,
}: Params) => {
  useEffect(() => {
    if (pendingTournamentReward && !combatResultData && !resultModalData && sceneType === 'normal') {
      const reward = pendingTournamentReward;
      setPendingTournamentReward(null);

      let initialLevel = 1;
      let finalLevel = 1;
      let leveledUp = false;
      let finalCurrentExp = 0;
      let finalMaxExp = 0;

      setCharacter(prev => {
        const updatedChar = { ...prev, stats: { ...prev.stats } };
        initialLevel = updatedChar.level;

        updatedChar.currentExp += reward.exp;
        
        if (!updatedChar.maxExp) updatedChar.maxExp = getRequiredExp(updatedChar.level);

        const maxLv = Math.max(updatedChar.level || 1, getCharacterMaxLevel(updatedChar, updatedChar.base));
        while (updatedChar.currentExp >= updatedChar.maxExp && updatedChar.level < maxLv) {
          leveledUp = true;
          updatedChar.currentExp -= updatedChar.maxExp;
          updatedChar.level += 1;
          updatedChar.maxExp = getRequiredExp(updatedChar.level);
          updatedChar.statPoints += getStatPointsPerLevel(updatedChar);
          if (!updatedChar.stats.maxHp) updatedChar.stats.maxHp = updatedChar.level * 20;
          if (!updatedChar.stats.maxMp) updatedChar.stats.maxMp = updatedChar.level * 20;
          updatedChar.stats.maxHp += 20;
          updatedChar.stats.maxMp += 20;
          
          const { finalStats } = calculateFinalStats(updatedChar);
          updatedChar.stats.hp = finalStats.maxHp;
          updatedChar.stats.mp = finalStats.maxMp;
        }

        finalLevel = updatedChar.level;
        finalCurrentExp = updatedChar.currentExp;
        finalMaxExp = updatedChar.maxExp;

        return updatedChar;
      });

      // [부수효과 분리] 상태 업데이터 내부에서 setTimeout/setResultModalData를 부르지 않고, useEffect 레벨에서 안전하게 동기 호출
      setResultModalData({
        type: leveledUp ? 'levelup' : 'success',
        title: '🏆 토너먼트 우승 보상 경험치 지급!',
        message: `'${reward.tournamentName}' 최종 우승 보상 경험치가 지급되었습니다.`,
        items: [
          { label: '우승 획득 경험치', after: `+${reward.exp.toLocaleString()} EXP` },
          { label: '현재 경험치', after: `${finalCurrentExp.toLocaleString()} / ${finalMaxExp.toLocaleString()} EXP` },
          ...(leveledUp ? [{ label: '레벨 업!', after: `Lv.${initialLevel} → Lv.${finalLevel}` }] : [])
        ]
      });
      addToLog(`[시스템] ${reward.tournamentName} 우승 보상 경험치 +${reward.exp.toLocaleString()} EXP를 획득했습니다.`);
    }
  }, [pendingTournamentReward, combatResultData, resultModalData, sceneType]);
};
