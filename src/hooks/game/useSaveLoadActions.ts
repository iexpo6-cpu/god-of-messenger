/**
 * 새 게임·캐릭터 생성·저장/불러오기·타이틀로 나가기 (useGame.ts에서 옮김).
 * 함수 본문은 옮기기 전과 같고, 필요한 상태와 setter를 인자로 받는다.
 */
import { clearSceneResume } from '../../utils/outskirtsEvents';
import React from 'react';
import { Character, ClassTier, CombatStyle, JobType, WeaponMastery, WeaponType } from '../../types';
import { COMBAT_STYLE_SPECIALTIES, INITIAL_CHARACTER, START_DATE } from '../../constants';
import { getSaveSlotKey, getYear, optimizeSaveData } from '../../utils';
import { resumeGame } from '../../services/geminiService';
import { purgeDeceasedCompanions } from '../../services/deathTimeEngine';
import { elixirRealtimeService } from '../../services/elixirRealtimeService';
import { triggerSaveAutoBackup } from '../../services/googleDriveAutoBackupService';
import { GameStorage } from '@/storage';
import type { ResultData } from '../../components/ActionResultModal';
import { calculateRequiredExp } from './gameHelpers';

type Setter<T> = React.Dispatch<React.SetStateAction<T>>;

interface SaveLoadParams {
  character: Character;
  messages: any[];
  choices: string[];
  sceneType: any;
  saveLoadMode: 'save' | 'load';
  justLoadedRef: React.MutableRefObject<boolean>;
  setCharacter: Setter<Character>;
  setCharacterSafe: (update: React.SetStateAction<Character>) => void;
  setMessages: (action: React.SetStateAction<any[]>) => void;
  setChoices: Setter<string[]>;
  setView: Setter<any>;
  setIsLoading: Setter<boolean>;
  setSceneType: Setter<any>;
  setResultModalData: Setter<ResultData | null>;
  setIsSaveLoadOpen: Setter<boolean>;
  setIsSkillBookOpen: Setter<boolean>;
  setIsDevModeOpen: Setter<boolean>;
  setSelectedCompanionIndex: Setter<number | null>;
  setPendingEvolutionTier: Setter<ClassTier | null>;
  setIsBaseModalOpen: Setter<boolean>;
}

export const useSaveLoadActions = (params: SaveLoadParams) => {
  const {
    character, messages, choices, sceneType, saveLoadMode: saveLoadModeState, justLoadedRef,
    setCharacter, setCharacterSafe, setMessages, setChoices, setView, setIsLoading, setSceneType,
    setResultModalData, setIsSaveLoadOpen, setIsSkillBookOpen, setIsDevModeOpen,
    setSelectedCompanionIndex, setPendingEvolutionTier, setIsBaseModalOpen,
  } = params;

  const handleCharacterSubmit = async (formData: any) => {
    setIsLoading(true);
    try {
      const level = formData.startingLevel || 1;
    const totalStatPoints = level * 10;
    const statsKeys = ['str', 'int', 'wis', 'def', 'agi', 'ctrl'];
    const distributedStats: any = { hp: 200, maxHp: 200, mp: 200, maxMp: 200 };
    statsKeys.forEach(key => distributedStats[key] = 0);
    let remaining = totalStatPoints;
    statsKeys.forEach(key => { distributedStats[key] = 1; remaining--; });
    while (remaining > 0) { const randomKey = statsKeys[Math.floor(Math.random() * statsKeys.length)]; distributedStats[randomKey]++; remaining--; }
    distributedStats.maxHp = level * 20; distributedStats.hp = level * 20; distributedStats.maxMp = level * 20; distributedStats.mp = level * 20;
    const ageNum = parseInt(formData.age.replace(/[^0-9]/g, '')) || 17;
    const currentYear = getYear(START_DATE);
    const birthYear = currentYear - ageNum;
    
    const initialJob = ageNum >= 20 ? JobType.UNEMPLOYED : JobType.STUDENT;

    // 성인은 1차 전투 계열을 고르고 시작하므로, 그 계열의 특화 무기를 숙련도 10으로 다룰 수 있다
    const startStyle = ageNum >= 20 ? (formData.combatStyle as CombatStyle | undefined) : undefined;
    const startingMastery: Partial<Record<WeaponType, WeaponMastery>> = {};
    (startStyle ? COMBAT_STYLE_SPECIALTIES[startStyle] || [] : []).forEach(w => { startingMastery[w] = { level: 10, currentExp: 0 }; });

    const initialData = { 
      ...formData, 
      level: level, 
      stats: distributedStats, 
      weaponMastery: startingMastery,
      currentExp: 0, 
      maxExp: calculateRequiredExp(level), 
      shinryokuType: "미개방", 
      firstClassName: "미정", 
      firstClassDescription: "", 
      statusEffects: [], 
      companions: [], 
      inactiveCompanions: [], 
      birthYear: birthYear, 
      currentDate: START_DATE, 
      job: initialJob, 
      memories: [`${START_DATE}: ${formData.nation}의 ${formData.currentLocation?.city || '어딘가'}에서 일대기를 시작함`], 
      liberationPotential: ClassTier.FIRST 
    };

    // AI API 호출을 완전히 생략하고 0초 만에 즉시 로컬 메모리에 동기화 세팅
    setCharacterSafe(prev => ({ 
        ...prev, 
        ...initialData,
        name: formData.name, 
        age: formData.age, 
        birthYear: birthYear, 
        currentDate: START_DATE, 
        gender: formData.gender, 
        race: formData.race, 
        nation: formData.nation, 
        appearance: formData.appearance, 
        personality: formData.personality, 
        level: level, 
        maxExp: calculateRequiredExp(level), 
        stats: distributedStats, 
        companions: [], 
        inactiveCompanions: [], 
        base: undefined,
        currentLocation: formData.currentLocation,
        schoolData: formData.schoolData,
        job: initialJob,
        memories: initialData.memories
    })); 

    const localNarrative = `${formData.name}님, 신의 사자 RPG에 오신 것을 정중히 환영합니다!\n\n당신은 신의 사자로서의 거룩한 소명을 부여받고, 새로운 운명을 당당히 개척하기 위해 이 땅에 강림하셨습니다. 출신지인 ${formData.nation}의 ${formData.currentLocation?.city || '지역'}에서, 영혼 깊숙이 잠재된 광활한 신력(神力)을 일깨울 위대한 서막이 지금 바로 펼쳐집니다.\n\n앞으로 마주하게 될 무수히 많은 인연들과 동료들과 동행하며, 세계를 구원할 당신만의 찬란한 전설을 아로새기십시오.`;

    setMessages([{ role: 'ai', text: localNarrative }]); 
    setChoices([]); 
    setView('game');
    } finally {
      setIsLoading(false);
    }
  };

  const handleNewGame = () => { 
    justLoadedRef.current = true;
    setView('creation'); setCharacter(INITIAL_CHARACTER); setMessages([]); setChoices([]); 
  };

  /** modeOverride: 시작 화면 '이어하기'처럼 저장/불러오기 창을 거치지 않고 바로 부를 때 */
  const handleSaveLoadSlotSelection = async (slotNum: number, modeOverride?: 'save' | 'load') => {
      const saveLoadMode = modeOverride ?? saveLoadModeState;
      if (slotNum === 0 && saveLoadMode === 'save') {
          setResultModalData({
              type: 'warning',
              title: '저장 불가',
              message: '자동 저장 슬롯에는 수동으로 저장할 수 없습니다.'
          });
          return;
      }
      const key = getSaveSlotKey(slotNum);
      if (saveLoadMode === 'save') { 
          const syncedChar = elixirRealtimeService.syncToCharacter(character);
          const rawSave = { timestamp: new Date().toISOString(), character: syncedChar, messages, choices, sceneType }; 
          const saveData = optimizeSaveData(rawSave);
          await GameStorage.set(key, saveData);
          // 완성된 세이브 데이터(messages/choices/sceneType 포함)로 계정 자동 백업 실행
          triggerSaveAutoBackup(slotNum, saveData);
          setIsSaveLoadOpen(false);
          setResultModalData({
              type: 'success',
              title: '저장 완료',
              message: `슬롯 ${slotNum}에 데이터가 성공적으로 저장되었습니다.`
          });
      } else { 
          setIsLoading(true); 
          try {
              // 가벼운 세이브는 이미지 참조(imgref)를 원래 이미지로 되살려서 불러온다
              const data = await GameStorage.getFull(key); 
              if (data && data.character) { 
                  justLoadedRef.current = true;
                  const loadedChar = purgeDeceasedCompanions(data.character);
                  elixirRealtimeService.reinitializeFromCharacter(loadedChar);
                  setCharacter(loadedChar); setMessages(data.messages || []); setChoices(data.choices || []); setSceneType(data.sceneType || 'normal');
                  await resumeGame(data.messages || [], loadedChar); 
                  setView('game'); setIsSaveLoadOpen(false); 
              } else {
                  setResultModalData({
                      type: 'warning',
                      title: '불러오기 실패',
                      message: '저장된 데이터가 없거나 손상되었습니다.'
                  });
              }
          } catch (err) {
              console.error('Failed to load save slot:', err);
              setResultModalData({
                  type: 'warning',
                  title: '불러오기 오류',
                  message: '저장 데이터를 불러오는 중 오류가 발생했습니다.'
              });
          } finally {
              setIsLoading(false); 
          }
      }
  };

  const resetGameToTitle = () => {
    clearSceneResume();
    setMessages([]);
    setChoices([]);
    setCharacter(INITIAL_CHARACTER);
    setView('start');
    setIsSkillBookOpen(false);
    setIsDevModeOpen(false);
    setSelectedCompanionIndex(null);
    setPendingEvolutionTier(null);
    setIsSaveLoadOpen(false);
    setIsBaseModalOpen(false);
    setSceneType('normal');
  };

  const handleSaveAndExit = async (slotNum: number) => {
    const key = getSaveSlotKey(slotNum);
    const syncedChar = elixirRealtimeService.syncToCharacter(character);
    const rawSave = { timestamp: new Date().toISOString(), character: syncedChar, messages, choices, sceneType }; 
    const saveData = optimizeSaveData(rawSave);
    await GameStorage.set(key, saveData);
    resetGameToTitle();
  };

  const handleExitGame = () => {
    resetGameToTitle();
  };

  return { handleCharacterSubmit, handleNewGame, handleSaveLoadSlotSelection, resetGameToTitle, handleSaveAndExit, handleExitGame };
};
