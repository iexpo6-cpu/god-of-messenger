/**
 * 자동 저장 (useGame.ts에서 옮김). 동작은 옮기기 전과 같다.
 * - useAutoSaveSetting: 자동 저장 켜기/끄기 설정 (localStorage 'auto_save_enabled')
 * - useAutoSaveEffect: 대화가 늘면 5초 뒤 0번 슬롯에 저장 (전투 중엔 건너뜀)
 */
import React, { useEffect, useState } from 'react';
import { Character, CombatState } from '../../types';
import { getSaveSlotKey, optimizeSaveData } from '../../utils';
import { elixirRealtimeService } from '../../services/elixirRealtimeService';
import { GameStorage } from '@/storage';

export const useAutoSaveSetting = () => {
  const [autoSaveEnabled, setAutoSaveEnabled] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('auto_save_enabled') === 'true';
    }
    return false;
  });

  const handleAutoSaveEnabledChange = (val: boolean) => {
    setAutoSaveEnabled(val);
    if (typeof window !== 'undefined') {
      localStorage.setItem('auto_save_enabled', String(val));
    }
  };

  return { autoSaveEnabled, setAutoSaveEnabled, handleAutoSaveEnabledChange };
};

interface AutoSaveEffectParams {
  view: string;
  autoSaveEnabled: boolean;
  messages: any[];
  choices: string[];
  character: Character;
  sceneType: string;
  combatState: CombatState;
  justLoadedRef: React.MutableRefObject<boolean>;
  isAutoSavingRef: React.MutableRefObject<boolean>;
}

export const useAutoSaveEffect = ({ view, autoSaveEnabled, messages, choices, character, sceneType, combatState, justLoadedRef, isAutoSavingRef }: AutoSaveEffectParams) => {
  // [AUTO SAVE SYSTEM] (전투 진행 중에는 매 턴 저장을 건너뛰고 렉을 원천 차단)
  useEffect(() => {
    // 전투 진행 중(combatState 활성화 및 종료 전, 혹은 sceneType이 combat)일 때는 자동 저장을 유예
    const isActivelyInCombat = sceneType === 'combat' || (combatState && combatState.turn > 0 && !combatState.isEnded);
    if (view !== 'game' || !autoSaveEnabled || messages.length === 0 || isActivelyInCombat) {
      return;
    }

    if (justLoadedRef.current) {
      justLoadedRef.current = false;
      return;
    }

    const triggerAutoSave = async () => {
      if (isAutoSavingRef.current) return;
      try {
        isAutoSavingRef.current = true;
        const key = getSaveSlotKey(0); // Slot 0 is auto-save
        const syncedChar = elixirRealtimeService.syncToCharacter(character);
        const rawSave = { timestamp: new Date().toISOString(), character: syncedChar, messages, choices, sceneType };
        const saveData = optimizeSaveData(rawSave);
        await GameStorage.set(key, saveData);
        console.log("Auto-save completed to Slot 0");
      } catch (e) {
        console.error("Auto-save failed", e);
      } finally {
        isAutoSavingRef.current = false;
      }
    };

    // [최적화] 연속 전투 및 로그 누적 시 메인 스레드 I/O 블로킹 방지를 위해 디바운스를 5초로 최적화
    const timer = setTimeout(triggerAutoSave, 5000);
    return () => clearTimeout(timer);
  }, [messages, autoSaveEnabled, view, sceneType, combatState?.isEnded]);
};
