
import React, { useState, useEffect, useRef } from 'react';
import { Character, CombatState, Enemy, DivineDiplomacyStatus, Companion, ClubType, ClassTier, SkillType,Item, ItemRarity, MythicOptionType, MagyeOptionType, Skill, SkillTarget, Stats, GameResponse, ActiveStatus, SimpleStudent, Location, MercenaryRank, JobType, MilitaryRank, DiplomaticStatus, RelationType, MonsterStage, BattleRole, SecondaryBattleRole, BattlePosition, TrainerBranch, WeaponType, DailyReportData, WorldNewsItem, TournamentPostMatchData } from '../types';
import { INITIAL_CHARACTER, START_DATE, MAGYE_LEADERS, BASE_LEVEL_CONFIG, INITIAL_BASE, FACILITIES_INFO, ENHANCEMENT_CAPS, PRESET_ENEMIES, SHINRYOKU_TYPES_LIST, STATUS_AILMENTS_DATA, STATUS_AILMENTS_LIST, WEAPON_TYPE_KOREAN, SCHOOL_CONFIG, MAX_PARTY_SIZE, MILITARY_RANK_ORDER, WORLD_GEOGRAPHY, TEMPLE_MESSENGER_MAP } from '../constants';
import { calculateInventorySize, calculateRewardBonuses, getTrainerBranchMultiplier, getDropRateMultiplier, getWeaponMasteryMultiplier, getSkillMasteryMultiplier, getRequiredExp, getStatPointsPerLevel, getCharacterMaxLevel } from '../utils';
import { calculateFinalStats, calculateTotalStats, calculateItemPrice, getYear, updateSocialNetworkGrowth, calculateBuffSuccessRate, calculateAgeFromYear, addDays, determineTimePassage, migrateCompanion, checkAndApplyLevelUp, getUnlockedSkillSlotsBreakdown, formatDate, generateProceduralEnemy, calculateDamage, calculateStatusChance, calculateDerivedStats, getActorDerivedStats, generateLoot, calculateDebuffSuccessRate, getWeaponTypeFromItem, applyConsumableEffect, generateEnemyStats, generateClassmates, generateName, generateTournamentBracket, checkAndApplyDeparture, getSaveSlotKey, optimizeSaveData, extractSurname, generateNameWithSurname, addMasteryExp, gainProfessionExp, getEffectiveBattleRole, getEffectiveSecondaryBattleRole, processCombatStyleKillProgress, getEntityAllCombatSkills, hasCombatStyleSpecialtyEquipped } from '../utils';
import { isAttackSkillWithBuff, isAttackSkillWithDebuff, extractAttackSkillBuffEffectsFromFormula } from '../utils/finalClassSkillHelper';
import { getTierBuffScale } from '../services/skillBuffScaleService';
import { applyGuideProgress } from '../services/guideService';
import { shouldDeferDemonGodToImperial, withMagyeTempleConquered } from '../services/guideEndingService';
import { isDevToolsAllowed } from '../utils/devAccess';
import { initializeGameWithCharacter, sendPlayerAction, resumeGame, chatWithCompanion } from '../services/geminiService';
import * as CombatUtils from '../services/combatUtils';
import { getTrainingMonster } from '../monsters';
import { ResultData } from '../components/ActionResultModal';
import { NATION_THEMES, HUNT_LEVEL_BANDS, getMonsterInfo, getMonsterPoolForBand } from '../monsterfield';
import { getBossByLocation } from '../bossMonsters';
import { rollSuddenPostCombatEvent, calculateRivalAmbushVictoryExp } from '../services/suddenEventService';
import { processInterCompanionEvents } from '../services/relationService'; 
import { updateNationalDiplomacy } from '../services/diplomacyService';
import { generateWarEnemies } from '../warbattlesystem';
import { VASSAL_DURATION_YEARS, checkVassalTransition } from '../vassalsystem';
import { triggerTempleDefense, calculateTempleMajesty, GET_CITY_BY_MESSENGER_JOB } from '../templedefensesystem'; 
import { NATION_RELICS, NATION_HEROES  } from '../nationLoreData';
import { NATION_LIST} from '../nationalDiplomacy';
import { handleSchoolPromoteAction } from '../schoolpromote'
import { processTimeSkip, condenseSystemLogs } from '../services/timeEngine';
import { purgeDeceasedCompanions } from '../services/deathTimeEngine';
import { generateInitialDiplomacy } from '../nationalDiplomacy';
import { DIVINE_WAR_CONSTANTS } from '../divineWarSystem';
import { updateVisualUrlByJob, updateCompanionVisualUrlByJob, getVisualUrlByJob } from '../services/visualManager';
import { isMessengerJob } from '../messengerofgodvisual';
import { getCompanionCP } from '../services/companionGrowthService';
import { syncAllCharacterNpcAges } from '../services/ageSyncService';
import { isRealTimeElixir } from '../services/elixirService';
import { calculateDotDamage } from '../services/dotDamageService';
import { elixirRealtimeService } from '../services/elixirRealtimeService';
import { GameStorage } from '@/storage';
import { CompanionTacticsService } from '../services/companionTacticsService';
import { MountCombatService } from '../services/mountCombatService';
import { applySparringManualCombatResult } from '../services/sparringCombatService';
import { executeBondSkillUtility, cleanUpBondSkillBuffIfBaseSkillUsed } from '../services/BondSkillService';
import { trimMainMessages, trimCombatLogs, trimCharacterMessages, safeAddMemory, cleanseCharacterMemories, applyBestiaryUpdateInPlace } from '../services/combatPerformanceService';
import { processEquipmentOnHit } from '../services/equipmentAilmentService';
import { applyBuffWithDiminishingPriority, refreshBuffDiminishingStatus, resolveSkillShinryokuType } from '../services/buffDiminishingManager';
import { getFocusFusionDamageMultiplier, getEchoAftershockDamage, isSkillAuraTranscend, isSkillAuraErosion, applyBuffMassCleanse, applyDebuffDefenseShatter } from '../services/aoeSkillEnhanceService';
import { CombatShieldService } from '../services/combatShieldService';
import { getAllyMaxBreakGauge, getEnemyMaxBreakGauge, isShinryokuWeaknessHit, applyShinryokuBreakHit, recoverAllyBreakGauge, SHINRYOKU_BREAK_STATUS_NAME } from '../services/shinryokuBreakService';
import { chooseEnemySkill, isEnemyAoeSkill, adjustEnemyDamageForAoe } from '../services/enemyCombatSkillService';

import { combatStateBridge } from '../services/combatStateBridge';
import { filterDebuffsForCleanse } from '../services/statusCleanseService';
import { triggerSaveAutoBackup } from '../services/googleDriveAutoBackupService';

import { TIER_PRIORITY, ALLOWED_STATUS_NAMES, findNationByCityLocal, calculateRequiredExp, createInitialParticipantStates } from './game/gameHelpers';
import { tombstoneCompanion, getMonthsDiff, isFemale, isMale, processCompanionRelationships, allCompanionsFind, updateRelationship } from './game/companionLifecycle';
import { useTournamentReward } from './game/useTournamentReward';
import { useAutoSaveSetting, useAutoSaveEffect } from './game/useAutoSave';
import { useSaveLoadActions } from './game/useSaveLoadActions';
import { runCombatAction } from './game/combatAction';
import { runBattleStartAction } from './game/battleStartAction';
import { runItemUseAction } from './game/itemUseAction';
import { runGeneralAction } from './game/generalAction';




export interface Message {
  role: 'ai' | 'user';
  text: string;
}

type ViewMode = 'normal' | 'combat' | 'creation' | 'levelup';
type ViewState = 'start' | 'creation' | 'game';




export const useGame = () => {
  const [view, setView] = useState<ViewState>('start');
  const [messages, setMessagesRaw] = useState<Message[]>([]);
  const setMessages = React.useCallback((action: React.SetStateAction<Message[]>) => {
    setMessagesRaw(prev => {
      const next = typeof action === 'function' ? action(prev) : action;
      return trimMainMessages(next, 100);
    });
  }, []);
  const [input, setInput] = useState('');
  const [choices, setChoices] = useState<string[]>([]);
  const [character, setCharacter] = useState<Character>(INITIAL_CHARACTER);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("정산 및 이벤트를 계산하고 있습니다...");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isReactionBoardOpen, setIsReactionBoardOpen] = useState(false); //
   const [isCheckingInterview, setIsCheckingInterview] = useState(false);
  // UI Modal States
  const [isSkillBookOpen, setIsSkillBookOpen] = useState(false);
  const [skillBookTarget, setSkillBookTarget] = useState<Character | Companion | null>(null);
  const [isDevModeOpen, setIsDevModeOpen] = useState(false);
    const [pendingTempleConquest,setPendingTempleConquest] = useState<any | null>(null);
  const [selectedCompanionIndex, setSelectedCompanionIndex] = useState<number | null>(null);
  const [selectedCompanionId, setSelectedCompanionId] = useState<string | null>(null);
  const [isSaveLoadOpen, setIsSaveLoadOpen] = useState(false);
  const [saveLoadMode, setSaveLoadMode] = useState<'save' | 'load'>('save');
  const [isBaseModalOpen, setIsBaseModalOpen] = useState(false);
  const [isTacticsOpen, setIsTacticsOpen] = useState(false);
  const [isDashboardOpen, setIsDashboardOpen] = useState(false); 
  const [resultModalData, setResultModalData] = useState<ResultData | null>(null);
  const [dailyReport, setDailyReport] = useState<DailyReportData | null>(null);
  const [worldNewsList, setWorldNewsList] = useState<WorldNewsItem[] | null>(null);
  const [isBlacksmithModalOpen, setIsBlacksmithModalOpen] = useState(false);
  const [isAlchemyModalOpen, setIsAlchemyModalOpen] = useState(false);
  const [pendingRelationResolution, setPendingRelationResolution] = useState<{ targetId: string, enemy: Enemy } | null>(null);
  
  // Evolution States
  const [pendingEvolutionTier, setPendingEvolutionTier] = useState<ClassTier | null>(null);
  const [evolvingCompanionIndex, setEvolvingCompanionIndex] = useState<number | null>(null);
  const [isBestiaryOpen, setIsBestiaryOpen] = useState(false);
  const [combatResultData, setCombatResultData] = useState<any | null>(null);
  const [pendingTournamentReward, setPendingTournamentReward] = useState<{ tournamentName: string; exp: number; gold: number } | null>(null);
  const [pendingTournamentPostMatch, setPendingTournamentPostMatch] = useState<TournamentPostMatchData | null>(null);
  const [sceneType, setSceneType] = useState<'normal' | 'combat' | 'creation' | 'levelup'>('normal');
  const [combatState, setCombatStateRaw] = useState<CombatState>({ enemies: [], turn: 0, log: [], isEnded: false });
  const setCombatState = React.useCallback((action: React.SetStateAction<CombatState>) => {
    setCombatStateRaw(prev => {
      const next = typeof action === 'function' ? action(prev) : action;
      if (next.log && next.log.length > 100) {
        return { ...next, log: trimCombatLogs(next.log, 100) };
      }
      return next;
    });
  }, []);

  const characterRef = useRef<Character>(character);
  const combatStateRef = useRef<CombatState>(combatState);
  const lastProcessedRoundTurnRef = useRef<number>(-1);
  const lastProcessedRoundTimestampRef = useRef<number>(0);

  useEffect(() => {
    characterRef.current = character;
  }, [character]);

  useEffect(() => {
    combatStateRef.current = combatState;
  }, [combatState]);

  // 토너먼트 우승 보상 지급 (addToLog는 아래에서 정의되므로 실행 시점에 찾도록 감쌈)
  useTournamentReward({
    pendingTournamentReward,
    setPendingTournamentReward,
    combatResultData,
    resultModalData,
    sceneType,
    setCharacter,
    setResultModalData,
    addToLog: (text: string) => addToLog(text),
  });

  const prevLevelRef = useRef<number>(character.level);
  const prevNationRef = useRef<string>(character.nation);
  const justLoadedRef = useRef<boolean>(false);
  const isAutoSavingRef = useRef<boolean>(false);

  const { autoSaveEnabled, handleAutoSaveEnabledChange } = useAutoSaveSetting();

  const addMemory = (char: Character, text: string, targets: string[] = ['player']) => {
      safeAddMemory(char, text, targets);
  };

 
  /**
   * [NEW] 국적 변경 감지 및 외교 관계 자동 재설정
   */
  useEffect(() => {
    if (view !== 'game') return;
    
    if (character.nation !== prevNationRef.current) {
        prevNationRef.current = character.nation;
        const newDiplomacy = generateInitialDiplomacy(character.nation);
        
        setCharacterSafe(prev => ({
            ...prev,
            militaryData: prev.militaryData ? {
                ...prev.militaryData,
                diplomacy: newDiplomacy
            } : {
                rank: prev.militaryRank || MilitaryRank.PVT,
                enlistedDate: prev.currentDate || START_DATE,
                merit: 0,
                completedMissions: 0,
                diplomacy: newDiplomacy
            }
        }));
        
        addToLog(`[시스템] 국적이 '${character.nation}'(으)로 변경됨에 따라 국가 외교 관계가 재설정되었습니다.`);
    }
  }, [character.nation, view]);

  /**
   * [NEW] 전투 시작 시 패시브 효과 (예: 마나 쉴드) 1회 적용
   */
  useEffect(() => {
      if (sceneType === 'combat' && combatState.turn === 1 && !combatState.passivesApplied && !combatState.isEnded) {
          const nextChar = { ...character };
          let totalLog = "";
          
          const resPlayer = CombatUtils.applyCombatStartPassives(nextChar);
          nextChar.statusEffects = resPlayer.activeEffects;
          if (resPlayer.log) totalLog += resPlayer.log;
          
          nextChar.companions = nextChar.companions.map(comp => {
              const resComp = CombatUtils.applyCombatStartPassives(comp);
              if (resComp.log) totalLog += resComp.log;
              return { ...comp, statusEffects: resComp.activeEffects };
          });
          
          if (totalLog) {
              setCombatState(prev => ({ ...prev, log: [...prev.log, totalLog].filter(Boolean), passivesApplied: true }));
          } else {
              setCombatState(prev => ({ ...prev, passivesApplied: true }));
          }
          setCharacter(nextChar);
      }
  }, [sceneType, combatState.turn]);
  useEffect(() => {
    if (view !== 'game') return;
    
    const isMagyeLeader = MAGYE_LEADERS.includes(character.job);
    
    // 마계 지배자나 군인인데 외교 데이터가 없는 경우 자동 초기화
    if ((isMagyeLeader || character.job === JobType.SOLDIER) && !character.militaryData?.diplomacy) {
        setCharacterSafe(prev => {
            const next = { ...prev };
            if (!next.militaryData) {
                // 군사 데이터 객체 생성
                next.militaryData = {
                    rank: next.militaryRank || (isMagyeLeader ? MilitaryRank.GEN : MilitaryRank.PVT),
                    enlistedDate: next.currentDate || START_DATE,
                    merit: 0,
                    completedMissions: 0,
                    availableMissions: [],
                    activeMissions: []
                };
            }
            // 전 세계 국가와의 관계 초기 생성
            next.militaryData.diplomacy = generateInitialDiplomacy(next.nation);
            return next;
        });
    }
  }, [view, character.job, character.nation]);
  const addToLog = (text: string) => {
      setMessages(prev => [...prev, { role: 'ai', text }]);
  };

  // [AUTO SAVE SYSTEM] (전투 진행 중에는 매 턴 저장을 건너뛰고 렉을 원천 차단)
  useAutoSaveEffect({ view, autoSaveEnabled, messages, choices, character, sceneType, combatState, justLoadedRef, isAutoSavingRef });

  useEffect(() => {
    if (view !== 'game' || !character.schoolData) return;

    if (character.level > prevLevelRef.current) {
        const levelDiff = character.level - prevLevelRef.current;
        prevLevelRef.current = character.level;

        const classmates = character.schoolData.classmates;
        const rivalIdx = classmates.findIndex(s => s.isRival);
       
      if (character.schoolData.isGraduated) return;   
        if (rivalIdx !== -1) {
            const rival = classmates[rivalIdx];
            const isRecruited = character.companions.some(c => c.id === rival.id) || 
                              (character.inactiveCompanions?.some(c => c.id === rival.id) || false);
           if (!isRecruited && Math.random() < 0.15) {
                const growthLevel = 1;
                const statBoost = growthLevel * 2;
                const updatedRival = {
                    ...rival,
                    level: rival.level + growthLevel,
                    stats: {
                        ...rival.stats,
                        str: (rival.stats.str || 10) + statBoost,
                        int: (rival.stats.int || 10) + statBoost,
                        def: (rival.stats.def || 10) + statBoost,
                        agi: (rival.stats.agi || 10) + statBoost,
                        hp: (rival.stats.hp || 100) + (growthLevel * 20)
                    }
                };

                const updatedClassmates = [...character.schoolData.classmates];
                updatedClassmates[rivalIdx] = updatedRival;
                const newChar = {
                    ...character,
                    schoolData: {
                        ...character.schoolData,
                        classmates: updatedClassmates
                    }
                };
                setCharacter(newChar);
                
                setTimeout(() => {
                    addToLog(`[시스템] **라이벌 ${updatedRival.name}**도 인근 지역에서 강력한 마물을 쓰러뜨려 **Lv.${updatedRival.level}**로 강해졌다는 소문이 들립니다!`);
                }, 1000);
            }
        }
    } else {
        prevLevelRef.current = character.level;
    }
  }, [character.level, view]);

  const filterUnknownStatus = (effects?: ActiveStatus[]): ActiveStatus[] => {
    if (!effects) return [];
    return effects.filter(s => {
        if (!s || !s.name) return false;
        const text = `${s.name} ${s.effect || ''} ${(s as any).description || ''}`.toUpperCase();
        const isElixirOrBuff = text.includes('비약') || text.includes('드롭') || text.includes('DROP') ||
                               text.includes('무기숙련') || text.includes('WEAPONMASTERY') ||
                               text.includes('스킬숙련') || text.includes('SKILLMASTERY') ||
                               text.includes('EXP') || text.includes('경험치') ||
                               text.includes('전리품') || text.includes('수련') || text.includes('축복') ||
                               text.includes('버프') || text.includes('보호') || text.includes('방어');
        const isDefined = ALLOWED_STATUS_NAMES.includes(s.name) || ALLOWED_STATUS_NAMES.some(n => s.name.includes(n));
        const hasStatChange = /[\+\-]\s*\d+/.test(s.effect || "");
        const hasDuration = typeof s.duration === 'number' && s.duration > 0;
        return isDefined || hasStatChange || isElixirOrBuff || hasDuration;
    });
  };
 const updateBestiary = (monsterName: string, isDefeated: boolean = false) => {
   // [MODIFIED] 보스나 정예 태그 제거 및 이름 뒤의 식별 알파벳(A, B, C...) 제거 로직 강화
      const cleanName = monsterName
          .replace(/\[.*?\]/g, '') // 모든 [대괄호] 태그 제거
          .replace(/\s+[A-Z]$/, '') // 이름 끝의 공백+대문자 한 글자(예: " A") 제거
          .trim();
      
      // 도감 갱신은 동료 마이그레이션/레벨업 검사가 불필요하므로 경량 setCharacter 사용 (이미 조우한 몬스터는 상태 변경 생략)
      setCharacter(prev => {
          const prevBestiary = prev.bestiary || {};
          const prevEntry = prevBestiary[cleanName];
          if (!isDefeated && prevEntry?.encountered) {
              return prev;
          }
          const nextEntry = prevEntry
              ? { ...prevEntry, encountered: true, defeatedCount: prevEntry.defeatedCount + (isDefeated ? 1 : 0) }
              : { encountered: true, defeatedCount: isDefeated ? 1 : 0 };
          return {
              ...prev,
              bestiary: {
                  ...prevBestiary,
                  [cleanName]: nextEntry
              }
          };
      });
  };

  /**
   * [NEW] 전투 계열 실전 수련 경험치 및 몬스터 처치 수 누적 처리
   */
  const applyCombatStyleExpForKill = (charState: Character, enemy: Enemy, styleExpGain?: number) => {
      const isBoss = enemy.isBoss === true || /\[BOSS\]|\[WANTED\]|\[정예\]|\[침략군\]|\[사자\]|\[군주\]|\[사신\]|\[신\]/i.test(enemy.name || '');
      const styleMult = getTrainerBranchMultiplier(charState, TrainerBranch.COMBAT_STYLE);
      const defaultExp = Math.max(50, Math.floor((enemy.level || 1) * 20 + (isBoss ? 500 : 80)));
      const gain = styleExpGain !== undefined ? styleExpGain : Math.floor(defaultExp * styleMult);
      
      // 플레이어 수련 진척도 처리
      const playerRes = processCombatStyleKillProgress(charState, enemy, gain);
      if (playerRes.justCompleted && playerRes.promotedStyle) {
          addToLog(`[전투 스타일 수련] 🌟 ${charState.name}의 '${playerRes.promotedStyle}' 전직 수련 조건이 모두 달성되었습니다! 전투 스타일 훈련소에서 전직하세요!`);
      }

      // 동료 수련 진척도 처리
      if (charState.companions) {
          charState.companions.forEach(c => {
              if (c.stats.hp > 0 && !c.isDead && c.targetCombatStyle) {
                  const compRes = processCombatStyleKillProgress(c, enemy, gain);
                  if (compRes.justCompleted && compRes.promotedStyle) {
                      addToLog(`[전투 스타일 수련] 🌟 동료 ${c.name}의 '${compRes.promotedStyle}' 전직 수련 조건이 모두 달성되었습니다!`);
                  }
              }
          });
      }
  };




  const setCharacterSafe = (update: React.SetStateAction<Character>) => {
      setCharacter(prev => {
          let next = typeof update === 'function' ? update(prev) : update;
          const isDuringCombat = combatStateRef.current && combatStateRef.current.turn > 0 && !combatStateRef.current.isEnded;
          if (isDuringCombat) {
              characterRef.current = next;
              combatStateBridge.saveLatestCombatCharacter(next);
              return next;
          }

          next = trimCharacterMessages(next);
          next = cleanseCharacterMemories(next);
          characterRef.current = next;
          combatStateBridge.saveLatestCombatCharacter(next);

          next.statusEffects = filterUnknownStatus(next.statusEffects);
          const currentYearVal = getYear(next.currentDate || '2000-01-01');
          next.companions = next.companions.map(c => {
              const migrated = migrateCompanion(c, undefined, undefined, currentYearVal);
              return {
                  ...migrated,
                  statusEffects: filterUnknownStatus(migrated.statusEffects)
              };
          });
          if (next.inactiveCompanions && !combatStateRef.current) {
              next.inactiveCompanions = next.inactiveCompanions.map(c => {
                  const migrated = migrateCompanion(c, undefined, undefined, currentYearVal);
                  return {
                      ...migrated,
                      statusEffects: filterUnknownStatus(migrated.statusEffects)
                  };
              });
          }

       
          const prevSlots = getUnlockedSkillSlotsBreakdown(prev);
          const { updatedChar: leveledChar, leveledUp, oldLevel, leveledUpCompanions } = checkAndApplyLevelUp(next);
          const nextSlots = getUnlockedSkillSlotsBreakdown(leveledChar);
          const tierKoreanNames: Record<string, string> = {
              [ClassTier.NONE]: '노비스',
              [ClassTier.FIRST]: '1차 클래스',
              [ClassTier.SECOND]: '2차 클래스',
              [ClassTier.LAST]: '라스트 클래스',
              [ClassTier.FINAL]: '파이널 클래스'
          };
          const unlockedSlotDetails: string[] = [];
          if (prev.level > 0) {
              Object.keys(nextSlots).forEach(tKey => {
                  const before = prevSlots[tKey] || 0;
                  const after = nextSlots[tKey] || 0;
                  if (after > before) {
                      unlockedSlotDetails.push(`${tierKoreanNames[tKey] || tKey} ${before}➔${after}칸`);
                  }
              });
          }
          if (unlockedSlotDetails.length > 0) {
              addToLog(`✨ [스킬 슬롯 해금!] ${unlockedSlotDetails.join(', ')} — 스킬북에서 새로운 스킬을 제작/강화할 수 있습니다!`);
          }
          if (leveledUp || leveledUpCompanions.length > 0 || unlockedSlotDetails.length > 0) {
            let message = "";
            if (leveledUp) message += `${leveledChar.name}이(가) 레벨 ${oldLevel} ➔ ${leveledChar.level} 달성! (스탯 포인트 지급 및 능력치 상승)\n`;
            if (unlockedSlotDetails.length > 0) message += `✨ 신규 스킬 슬롯 해금! (${unlockedSlotDetails.join(', ')})\n`;
            if (leveledUpCompanions.length > 0) message += `${leveledUpCompanions.map(c => `${c.companion.name}(Lv.${c.oldLevel} ➔ Lv.${c.companion.level})`).join(', ')} 동료 레벨업!`;
            setTimeout(() => {
                setResultModalData({
                    type: leveledUp || leveledUpCompanions.length > 0 ? 'levelup' : 'success',
                    title: leveledUp || leveledUpCompanions.length > 0 ? "레벨업 달성!" : "✨ 신규 스킬 슬롯 해금!",
                    message: message.trim(),
                    items: [
                        ...(leveledUp ? [
                            { label: '플레이어 레벨', after: `Lv.${oldLevel} ➔ Lv.${leveledChar.level}` },
                            { label: '보유 스탯 포인트', after: `${leveledChar.statPoints} P` },
                            { label: '현재 경험치', after: `${leveledChar.currentExp.toLocaleString()} / ${leveledChar.maxExp.toLocaleString()} EXP` }
                        ] : []),
                        ...(unlockedSlotDetails.length > 0 ? [
                            { label: '✨ 신규 스킬 슬롯', after: unlockedSlotDetails.join(' / ') }
                        ] : []),
                        ...leveledUpCompanions.map(c => ({
                            label: `동료 ${c.companion.name}`,
                            after: `Lv.${c.oldLevel} ➔ Lv.${c.companion.level}`
                        }))
                    ]
                });
            }, 50);
          }
          const { newChar: processedChar, leftNames } = checkAndApplyDeparture(leveledChar);
          const guideResult = applyGuideProgress(purgeDeceasedCompanions(processedChar));
          const newChar = guideResult.character;
          if (guideResult.logs.length > 0) {
              const guideLogs = guideResult.logs;
              setTimeout(() => guideLogs.forEach(l => addToLog(l)), 0);
          }

          if (leftNames.length > 0) {
              // 실망하여 떠난 동료도 묘비명 패턴 적용 (이탈 사유 기록)
              let finalChar = newChar;
              leftNames.forEach(name => {
                  const targetId = [...prev.companions, ...(prev.inactiveCompanions || [])].find(c => c.name === name)?.id;
                  if (targetId) {
                      finalChar = tombstoneCompanion(finalChar, targetId, '실망하여 이탈');
                  }
              });

              setTimeout(() => {
                   addToLog(`[시스템 알림] ${leftNames.join(', ')} 동료가 당신에게 실망하여 떠났습니다.`);
              }, 0);
              
              setResultModalData({ 
                    type: 'warning', 
                    title: '동료 이탈', 
                    message: `${leftNames.join(', ')} 이탈 및 인연 기록 보관`, 
                    items: [{ label: '동료', after: `${leftNames.join(', ')}` }] 
              });
              characterRef.current = finalChar;
              return finalChar;
          }
          
          characterRef.current = newChar;
          return newChar;
      });
  };


  useEffect(() => {
    if (view !== 'game') return;
    // 플레이어 초기 잠재력은 퍼스트 클래스 고정. 기지 잠재력 돌파소에서 돌파해야 상위 해방 모달 진입 가능
    const playerPotential: ClassTier = character.liberationPotential || (
        character.finalClassName ? ClassTier.FINAL :
        character.lastClassName ? ClassTier.LAST :
        character.secondClassName ? ClassTier.SECOND :
        ClassTier.FIRST
    );

    const TIER_ORDER: Record<ClassTier, number> = {
        [ClassTier.NONE]: 0,
        [ClassTier.F]: 0,
        [ClassTier.FIRST]: 1,
        [ClassTier.SECOND]: 2,
        [ClassTier.LAST]: 3,
        [ClassTier.FINAL]: 4,
        [ClassTier.BOND]: 5
    };

    const potRank = TIER_ORDER[playerPotential] ?? 1;

    let targetTier: ClassTier | null = null;
    if (character.level >= 30 && (!character.firstClassName || character.firstClassName === '미정')) {
        const hasTrial = Boolean(character.hasClearedFirstTrial || character.firstTrialCleared || (character.firstClassName && character.firstClassName !== '미정'));
        if (potRank >= TIER_ORDER[ClassTier.FIRST] && hasTrial) targetTier = ClassTier.FIRST;
    } else if (character.level >= 100 && character.firstClassName && (!character.secondClassName)) {
        const hasTrial = Boolean(character.hasClearedSecondTrial || character.secondTrialCleared || character.secondClassName);
        if (potRank >= TIER_ORDER[ClassTier.SECOND] && hasTrial) targetTier = ClassTier.SECOND;
    } else if (character.level >= 300 && character.secondClassName && (!character.lastClassName)) {
        const hasTrial = Boolean(character.hasClearedLastTrial || character.lastTrialCleared || character.lastClassName);
        if (potRank >= TIER_ORDER[ClassTier.LAST] && hasTrial) targetTier = ClassTier.LAST;
    } else if (character.level >= 1000 && character.lastClassName && (!character.finalClassName)) {
        const hasTrialClear = Boolean(character.hasClearedFinalTrial || character.finalTrialCleared || character.finalClassName);
        if (potRank >= TIER_ORDER[ClassTier.FINAL] && hasTrialClear) {
            targetTier = ClassTier.FINAL;
        }
    }

    if (targetTier && pendingEvolutionTier !== targetTier) setPendingEvolutionTier(targetTier);
  }, [character, view, pendingEvolutionTier]);

  useEffect(() => {
    setCharacter(prev => {
        let hasChanged = false;
        const updatedVisualUrl = getVisualUrlByJob(prev.job, prev.gender, prev.visualUrl);
        if (updatedVisualUrl !== prev.visualUrl) hasChanged = true;
        
        const updatedCompanions = prev.companions.map(c => {
            const newUrl = getVisualUrlByJob(c.job, c.gender, c.visualUrl);
            if (newUrl !== c.visualUrl) {
                hasChanged = true;
                return { ...c, visualUrl: newUrl };
            }
            return c;
        });
        
        const updatedInactive = prev.inactiveCompanions?.map(c => {
            const newUrl = getVisualUrlByJob(c.job, c.gender, c.visualUrl);
            if (newUrl !== c.visualUrl) {
                hasChanged = true;
                return { ...c, visualUrl: newUrl };
            }
            return c;
        });
        
        if (!hasChanged) return prev;
        
        return {
            ...prev,
            visualUrl: updatedVisualUrl,
            companions: updatedCompanions,
            inactiveCompanions: updatedInactive
        };
    });
  }, [character.job, character.companions.length, character.inactiveCompanions?.length]);

  // 이미 사망한 상태로 남아있는 동료를 이관하기 위한 처리
  useEffect(() => {
    const hasDeadCompanions = (character.companions && character.companions.some(c => c && c.isDead)) || 
                              (character.inactiveCompanions && character.inactiveCompanions.some(c => c && c.isDead));
    if (!hasDeadCompanions) return;

    setCharacter(prev => {
      const deadActive = (prev.companions || []).filter(c => c && c.isDead);
      const aliveActive = (prev.companions || []).filter(c => c && !c.isDead);
      const deadInactive = (prev.inactiveCompanions || []).filter(c => c && c.isDead);
      const aliveInactive = (prev.inactiveCompanions || []).filter(c => c && !c.isDead);

      const allNewDead = [...deadActive, ...deadInactive];
      if (allNewDead.length === 0) return prev;

      return {
        ...prev,
        companions: aliveActive,
        inactiveCompanions: aliveInactive,
        deceasedCompanions: [...(prev.deceasedCompanions || []), ...allNewDead]
      };
    });
  }, [character.companions, character.inactiveCompanions]);

  const handleAction = async (actionText: string, mpCost: number = 0, stateOverride?: Character) => {
    if (!actionText.trim()) return;
    if (actionText.trim() === '운영자 모드' && isDevToolsAllowed()) { setIsDevModeOpen(true) ; setInput(''); return; }

    // [방어 가드] 전투 종료 후 지연 도착한 전투 명령(동료 지시, 적 행동, 스킬 사용 등)이 채팅창/AI로 새어나가는 현상 원천 차단
    const isPureCombatCommand =
        actionText.startsWith('[적 ') ||
        actionText.startsWith('[동료 지시:') ||
        actionText.startsWith('[동료 행동:') ||
        actionText.startsWith('[동료 스킬:') ||
        actionText.startsWith('[스킬 사용') ||
        actionText.startsWith('[일반 공격]') ||
        actionText.startsWith('[방어]') ||
        actionText === '[라운드 종료]' ||
        actionText === '[턴 종료]' ||
        actionText.startsWith('[인연 스킬]') ||
        actionText.startsWith('[전투 아이템 사용') ||
        actionText.startsWith('[소환수 ') ||
        actionText.startsWith('[분신 ');

    if (isPureCombatCommand && (sceneType !== 'combat' || combatStateRef.current?.isEnded)) {
        console.warn('[Combat Guard] 전투 종료/비전투 상태에서 지연 도착한 전투 액션 차단:', actionText);
        return;
    }
    
    // [MODIFIED] 장기 휴식(3일 초과) 시 브라우저 렉 및 프리징을 완벽 차단하는 1번 분할 처리 기법(Chunking) 도입
    const isCombatActionPrefix = sceneType === 'combat' || actionText.startsWith('[적 ') || actionText.startsWith('[동료 ') || actionText.startsWith('[스킬 사용]') || actionText.startsWith('[일반 공격]') || actionText.startsWith('[방어]') || actionText.startsWith('[라운드 종료]') || actionText.startsWith('[턴 종료]') || actionText.startsWith('[인연 스킬]') || actionText.startsWith('[소환수 ') || actionText.startsWith('[분신 ');
    const checkSystemMessage = isCombatActionPrefix || actionText.startsWith('[시스템]') || actionText.startsWith('[FAST_RESPONSE]') || actionText.startsWith('[기지 활동]') || actionText.startsWith('[전투 아이템 사용]') || actionText.startsWith('[아이템 사용]') || actionText.startsWith('[동료 영입]') || actionText.startsWith('[학교 생활]') || actionText.startsWith('[토너먼트]') || actionText.startsWith('[전투 돌입]') || actionText.startsWith('[SYSTEM_PASS_DAY_SPLIT]');
    if (!checkSystemMessage) {
        const potentialDays = determineTimePassage(actionText);
        if (potentialDays > 3) {
            setIsLoading(true);
            setLoadingMessage("휴식을 취하고 있습니다... (0 / " + potentialDays + "일 계산 중)");
            addToLog(`[휴식 시작] ${potentialDays}일 동안의 장기 휴식을 비동기 분할 처리로 전환하여 안전하게 계산합니다...`);
            
            let currentStep = 0;
            let currentWorkingChar = stateOverride || characterRef.current || character;
            const originalUserText = actionText;
            
            const runSplitStep = async () => {
                if (currentStep >= potentialDays) {
                    setIsLoading(false);
                    addToLog(`[휴식 완료] 총 ${potentialDays}일 동안의 모든 일일 정산이 정합성 있게 완료되었습니다.`);
                    
                    const finalSummaryText = `[시스템] ${potentialDays}일 동안의 긴 휴식을 마치고 돌아왔습니다. 기지 자원 수집과 용병 유지비 정산, 국가 군사 동향이 반영되었습니다.`;
                    setMessages(prev => [
                        ...prev,
                        { role: 'user', text: originalUserText },
                        { role: 'ai', text: finalSummaryText }
                    ]);
                    return;
                }
                
                currentStep++;
                setLoadingMessage("휴식을 취하고 있습니다... (" + currentStep + " / " + potentialDays + "일 계산 중)");
                if (currentStep % 5 === 0 || currentStep === potentialDays) {
                    addToLog(`[휴식 진행 중] ${currentStep} / ${potentialDays}일째 정산 처리 중...`);
                }
                
                const splitStepText = `[SYSTEM_PASS_DAY_SPLIT] 하루 경과 처리 (${currentStep}/${potentialDays})`;
                const nextChar = await handleAction(splitStepText, 0, currentWorkingChar);
                if (nextChar) {
                    currentWorkingChar = nextChar;
                } else {
                    currentWorkingChar = characterRef.current || character;
                }
                
                setTimeout(runSplitStep, 10);
            };
            
            setTimeout(runSplitStep, 10);
            return;
        }
    }

    if (actionText.startsWith('[군사 작전]')) {
        const nationMatch = actionText.match(/\]\s*(.+?)\s*전선/);
        const nation = nationMatch ? nationMatch[1].trim() : (character.currentLocation?.nation || character.nation);
        
        const relation = character.militaryData?.diplomacy?.[nation];
        const occ = relation?.occupation || 0;
        
        const isRaid = occ < 100;
        const enemies = generateWarEnemies(nation, character.level, isRaid, occ);
        
        const newCombatState: CombatState = { 
            enemies, 
            turn: 1, 
            log: [isRaid ? `[전선 돌파] ${nation}의 방어선을 향해 진격합니다!` : `[최종 결전] ${nation}의 수도에 진입하여 지도자를 대면합니다!`], 
            isEnded: false, 
            type: isRaid ? 'war_raid' : 'dungeon' 
        };
        // [FIX] 전술적 목표 국가 명시
        (newCombatState as any).sourceId = nation;

        setCombatState(newCombatState); 
        setSceneType('combat');
        addToLog(`[작전 명령] ${nation} 전선 타격 작전을 시작합니다.`); 
        return;
    }

    if (actionText.startsWith('[전쟁 습격]')) {
        const nation = character.currentLocation?.nation || character.nation;
        const occ = character.militaryData?.diplomacy?.[nation]?.occupation || 0;
        const enemies = generateWarEnemies(nation, character.level, true, occ);
        const newCombatState: CombatState = { 
            enemies, 
            turn: 1, 
            log: [`[전선 습격] ${nation}의 방어 거점에 대한 기습 공격을 개시합니다!`], 
            isEnded: false, 
            type: 'war_raid' 
        };
        // [FIX] 전술적 목표 국가 명시
        (newCombatState as any).sourceId = nation;

        setCombatState(newCombatState); 
        setSceneType('combat');
        addToLog(`[작전 개시] ${nation} 전선을 타격합니다.`); 
        return;
    }

    if (actionText.startsWith('[전쟁 방어]')) {
        const targetNation = actionText.split(': ')[1]?.trim();
        const occ = character.militaryData?.diplomacy?.[targetNation]?.occupation || 0;
        const enemies = generateWarEnemies(targetNation, character.level, false, occ);
        const newCombatState: CombatState = { 
            enemies, 
            turn: 1, 
            log: [`[거점 방어] 침공해온 ${targetNation}의 군대를 맞이하여 방어전을 시작합니다!`], 
            isEnded: false, 
            type: 'war_defend' 
        };
        (newCombatState as any).defenseNation = targetNation;
        // [FIX] 전술적 목표 국가 명시
        (newCombatState as any).sourceId = targetNation;
        
        setCombatState(newCombatState); 
        setSceneType('combat');
        return;
    }

    if (actionText.startsWith('[학교 생활]')) {
 const { processed, logMsg } = handleSchoolPromoteAction(actionText, character, setCharacterSafe, addMemory);
        if (processed) {
            setMessages(prev => [...prev, { role: 'user', text: actionText }, { role: 'ai', text: logMsg }]);
            setIsLoading(false);
            return;
        }
        if (processed) {
            setMessages(prev => [...prev, { role: 'user', text: actionText }, { role: 'ai', text: logMsg }]);
            setIsLoading(false);
            return; 
        }
    }

    if (actionText.includes('전투 돌입') || actionText.includes('[시험]') || actionText.includes('[토너먼트]') || actionText.includes('사냥터 탐색') || actionText.includes('(대련)') || actionText.includes('(결투)') || actionText.includes('국가 토벌대') || actionText.includes('현상금 사냥꾼') || actionText.includes('[BOSS_START] 문지기 케르베로스]')) {
        // 전투 돌입 준비 (hooks/game/battleStartAction.ts) — 이 블록은 모든 경로에서 handleAction을 끝낸다
        return runBattleStartAction({
            setMessages, character, setCharacter, setSceneType, setCombatState, actionText,
        });
    }

    if (actionText.includes('[BOSS_START] 문지기 케르베로스')) {
        const cerberus: Enemy = {
            name: "문지기 케르베로스",
            level: 300, 
            hp: 3000000,
            maxHp: 3000000,
            stats: { hp: 3000000, maxHp: 3000000, mp: 5000, maxMp: 5000, str: 8000, int: 7000, def: 15000, agi: 8000, wis: 100, ctrl: 100 },
            shinryokuType: "암흑계",
            statusEffects: [],
            skills: [
                { name: "지옥의 불꽃", type: SkillType.MAGIC, tier: ClassTier.FINAL, mpCost: 50, level: 5, maxLevel: 10, currentMastery: 0, effectFormula: "INT*2.0", powerRatio: 200, targetType: 'aoe', description: "[부가 효과: 화상] 지옥의 불을 뿜는다." },
                { name: "삼중 물어뜯기", type: SkillType.PHYSICAL, tier: ClassTier.LAST, mpCost: 30, level: 5, maxLevel: 10, currentMastery: 0, effectFormula: "STR*1.5", powerRatio: 150, targetType: 'single', description: "[부가 효과: 출혈] 세 개의 머리로 연속 공격한다." },
                { name: "공포의 포효", type: SkillType.DEBUFF, tier: ClassTier.SECOND, mpCost: 40, level: 5, maxLevel: 10, currentMastery: 0, effectFormula: "ATK -20%", powerRatio: 0, targetType: 'aoe', description: "[부가 효과: 공포] 주변을 공포에 떨게 한다." }
            ]
        };
        const newCombatState: CombatState = { enemies: [cerberus], turn: 1, log: [`[전투 시작] 거대한 지옥의 파수꾼, 케르베로스가 앞을 막아섭니다!`], isEnded: false };
         updateBestiary(cerberus.name, false);
        setCombatState(newCombatState); setSceneType('combat'); setMessages(prev => [...prev, { role: 'ai', text: `[보스전] 강력한 몬스터 기운이 느껴집니다. 건투를 빕니다!` }]); return;
    }
    const inputLower = actionText.toLowerCase();
    const isSystemMessage = actionText.startsWith('[시스템]') || actionText.startsWith('[FAST_RESPONSE]') || actionText.startsWith('[기지 활동]') || actionText.startsWith('[전투 아이템 사용]') || actionText.startsWith('[아이템 사용]') || actionText.startsWith('[동료 영입]') || actionText.startsWith('[학교 생활]') || actionText.startsWith('[토너먼트]') || actionText.startsWith('[전투 돌입]') || actionText.startsWith('[SYSTEM_PASS_DAY_SPLIT]');
    let daysPassed = 0;
    if (actionText.startsWith('[SYSTEM_PASS_DAY_SPLIT]')) {
        daysPassed = 1;
    } else if (!isSystemMessage) {
        daysPassed = determineTimePassage(actionText);
    }
    if (sceneType === 'combat') { daysPassed = 0; }
    const isRestAction = (daysPassed > 0 || /휴식|잠|수면|회복|rest|sleep/i.test(inputLower)) && sceneType !== 'combat';
    
    let currentState = stateOverride || characterRef.current || character;
    const prevDate = currentState.currentDate || START_DATE;
    const newDate = addDays(prevDate, daysPassed);
    
    const prevYear = getYear(prevDate);
    const nYear = getYear(newDate);
    
   const updateAgeForEntity = (entity: any, targetYear: number, baseYear: number) => {
        let bYear = entity.birthYear;
        if (bYear === undefined && entity.age) {
            const ageNum = parseInt(entity.age.toString().replace(/[^0-9]/g, '')) || 0;
            bYear = baseYear - ageNum;
        }
        if (bYear !== undefined) {
             return { ...entity, birthYear: bYear, age: calculateAgeFromYear(bYear, targetYear) };
        }
        return entity;
    };

    let timeAdvancedChar = currentState;
    
    
    const accumTimePassageLogs: string[] = [];

    if (daysPassed > 0 && timeAdvancedChar.socialNetwork) {
        const { updatedNetwork, growthLogs } = updateSocialNetworkGrowth(timeAdvancedChar.socialNetwork, daysPassed, nYear);
        timeAdvancedChar.socialNetwork = updatedNetwork;
        growthLogs.forEach(log => accumTimePassageLogs.push(log));
    }
  
      if (isRestAction) { 
        const { finalStats: pFinal } = calculateFinalStats(timeAdvancedChar);
        const clearAilmentsOnly = (effects: ActiveStatus[] = []) => {
            const ailments = ['중독', '화상', '출혈', '빙결', '감전', '속박', '혼란', '기절', '마비', '침묵', '소멸', '흡정', '마나 쉴드', SHINRYOKU_BREAK_STATUS_NAME];
            return (effects || []).filter((e: any) => {
                if (e?.isPassive || e?.name === '마나 쉴드 (패시브)') return true;
                const isAilment = ailments.includes(e.name) || ailments.some(a => e.name?.includes(a));
                return !isAilment;
            });
        };
        timeAdvancedChar = { 
            ...timeAdvancedChar, 
            stats: { ...timeAdvancedChar.stats, hp: pFinal.maxHp, mp: pFinal.maxMp }, 
            statusEffects: clearAilmentsOnly(timeAdvancedChar.statusEffects), 
            companions: timeAdvancedChar.companions.map(c => {
                const { finalStats: cFinal } = calculateFinalStats(c);
                return { ...c, stats: { ...c.stats, hp: cFinal.maxHp, mp: cFinal.maxMp }, statusEffects: clearAilmentsOnly(c.statusEffects) };
            }), 
            inactiveCompanions: timeAdvancedChar.inactiveCompanions?.map(c => {
                const { finalStats: cFinal } = calculateFinalStats(c);
                return { ...c, stats: { ...c.stats, hp: cFinal.maxHp, mp: cFinal.maxMp }, statusEffects: clearAilmentsOnly(c.statusEffects) };
            }) 
        }; 
    }
    
    if (daysPassed > 0) {
        timeAdvancedChar = { 
            ...timeAdvancedChar, 
            currentDate: newDate, 
            ...(nYear > prevYear ? {
                ...updateAgeForEntity(timeAdvancedChar, nYear, prevYear), 
                companions: (timeAdvancedChar.companions || []).map(c => updateAgeForEntity(c, nYear, prevYear)),
                inactiveCompanions: timeAdvancedChar.inactiveCompanions?.map(c => updateAgeForEntity(c, nYear, prevYear))
            } : {})
        };
        if (nYear > prevYear) {
            syncAllCharacterNpcAges(timeAdvancedChar, nYear, prevYear);
        }
    }
    
    if (daysPassed > 0 && timeAdvancedChar.base?.dispatched && Array.isArray(timeAdvancedChar.base.dispatched)) {
        let hasDeath = false;
        const deadNames: string[] = [];
        const now = timeAdvancedChar.currentDate || character.currentDate || "2000-01-01";
        
        timeAdvancedChar.base.urgentAlarms = [];
        
        timeAdvancedChar.base.dispatched = (timeAdvancedChar.base.dispatched || []).filter(mission => {
            if (!mission) return false;
            if (mission.expectedReturnDate && now >= mission.expectedReturnDate) {
                if (mission.missionType === 'RecruitTravel') {
                    const comp = timeAdvancedChar.inactiveCompanions?.find(c => c.id === mission.companionId);
                    setTimeout(() => addToLog(`[시스템 알림] 먼 곳에서 온 인연 '${comp?.name || '동료'}'이(가) 기지에 도착했습니다.`), 100);
                    
                    if (timeAdvancedChar.base?.assignments) {
                        delete timeAdvancedChar.base.assignments[`dispatch_${mission.id}`];
                        Object.keys(timeAdvancedChar.base.assignments).forEach(key => {
                            if (key.includes(mission.id)) delete timeAdvancedChar.base!.assignments![key];
                        });
                    }
                    return false; 
                }
                return true; 
            }

            // 안전한 미션 판별 (기지 내부 제작/업무 및 비위험 이동은 완전 제외)
            const isSafeMission = 
                mission.companionId === 'PLAYER_SELF' ||
                mission.missionType === 'AlchemyCrafting' ||
                mission.missionType === 'Alchemy' ||
                mission.missionType === 'Blacksmithing' ||
                mission.missionType === 'RecruitTravel' ||
                mission.missionType === 'PersonalLeave' ||
                mission.missionType === 'TempleProtection' ||
                mission.missionType === 'patrol' ||
                mission.missionType === 'pacify' ||
                mission.missionType === 'festival' ||
                mission.missionType === 'invest' ||
                mission.id.startsWith('reg_miss_') ||
                mission.id.startsWith('alc_') ||
                mission.id.startsWith('bs_') ||
                mission.id.startsWith('temple_prot_');

            // 기지 내부 제작이나 안전한 업무는 항상 정상(Normal) 상태를 유지하도록 자동 보정
            if (isSafeMission) {
                mission.status = 'Normal';
                mission.dangerCounter = 0;
            }

            if (mission.status === 'Normal') { 
                if (!isSafeMission) {
                    // Check for each day if it becomes difficult
                    let becameDifficult = false;
                    for (let i = 0; i < daysPassed; i++) {
                        if (Math.random() < 0.1) {
                            becameDifficult = true;
                            break;
                        }
                    }
                    if (becameDifficult) mission.status = 'Difficult';
                }
            } 
            else {
                if (!isSafeMission) {
                    mission.dangerCounter += daysPassed;
                    if (mission.dangerCounter >= 5 && mission.status === 'Difficult') {
                        mission.status = 'Critical';
                    }
                    if (mission.dangerCounter >= 10) {
                        // Check death for each day past 10
                        let died = false;
                        const daysPast10 = Math.min(daysPassed, mission.dangerCounter - 9);
                        for (let i = 0; i < daysPast10; i++) {
                            if (Math.random() < 0.05) {
                                died = true;
                                break;
                            }
                        }
                        
                        if (died) {
                            const comp = timeAdvancedChar.inactiveCompanions?.find(c => c.id === mission.companionId);
                            if (comp) { 
                                deadNames.push(comp.name); hasDeath = true;
                                
                                const tombstonedChar = tombstoneCompanion(timeAdvancedChar, comp.id, '전사');
                                timeAdvancedChar.inactiveCompanions = tombstonedChar.inactiveCompanions;
                                timeAdvancedChar.socialNetwork = tombstonedChar.socialNetwork;

                                if (timeAdvancedChar.base?.assignments) delete timeAdvancedChar.base.assignments[`dispatch_${mission.id}`];
                                return false; 
                            }
                        }
                    }
                }
            }

            if (!isSafeMission && (mission.status === 'Difficult' || mission.status === 'Critical')) {
                const comp = [...timeAdvancedChar.companions, ...(timeAdvancedChar.inactiveCompanions || [])].find(c => c.id === mission.companionId);
                if (comp) {
                    const destCity = typeof mission.destination === 'string' ? mission.destination : (mission.destination?.city || '파견지');
                    const log = `[${now}] '${comp.name}' 대원의 미션(${destCity}) 상태가 '${mission.status}'입니다. 긴급 지원이 필요합니다.`;
                    timeAdvancedChar.base!.urgentAlarms!.push(log);
                    setTimeout(() => addToLog(`[긴급 경보] ${log}`), 150);
                }
            }

            return true;
        });
        if (hasDeath) setTimeout(() => addToLog(`[시스템 비보] 파견 중이던 ${deadNames.join(', ')} 동료가 사망했습니다...`), 200);
    }

    if (daysPassed > 0) {
        // [NEW] 일일 자원 수확 및 기지/성전 Critical 경보 시뮬레이션
        const timeSkipRes = processTimeSkip(timeAdvancedChar, daysPassed);
        timeAdvancedChar = timeSkipRes.updatedCharacter;
        if (timeSkipRes.dailyReport) {
            setDailyReport(timeSkipRes.dailyReport);
        }
        if (timeSkipRes.worldNews && timeSkipRes.worldNews.length > 0) {
            setWorldNewsList(timeSkipRes.worldNews);
        }
        if (timeSkipRes.systemLogs && timeSkipRes.systemLogs.length > 0) {
            timeSkipRes.systemLogs.forEach(sysLog => accumTimePassageLogs.push(sysLog));
        }

        const { updatedChar: companionUpdatedChar, eventLogs } = processInterCompanionEvents(timeAdvancedChar, daysPassed);
        timeAdvancedChar = companionUpdatedChar;
        eventLogs.forEach(log => accumTimePassageLogs.push(log));

        if ((timeAdvancedChar.job === JobType.SOLDIER && timeAdvancedChar.militaryData) || isMessengerJob(timeAdvancedChar.job)) {
            const { updatedChar: diplomacyUpdatedChar, events: diplomacyEvents } = updateNationalDiplomacy(timeAdvancedChar, daysPassed);
            timeAdvancedChar = diplomacyUpdatedChar;
            diplomacyEvents.forEach(evt => accumTimePassageLogs.push(evt));

            const prevMonthStr = prevDate.substring(0, 7);
            const nextMonthStr = newDate.substring(0, 7);
            if (prevMonthStr !== nextMonthStr && timeAdvancedChar.militaryData) {
                if (timeAdvancedChar.militaryData.pendingInvasions && timeAdvancedChar.militaryData.pendingInvasions.length > 0) {
                    timeAdvancedChar.militaryData.pendingInvasions.forEach(nation => {
                        if (timeAdvancedChar.militaryData?.diplomacy?.[nation]) {
                            const rel = timeAdvancedChar.militaryData.diplomacy[nation];
                            rel.occupation = Math.max(-100, (rel.occupation || 0) - 10);
                        }
                    });
                    accumTimePassageLogs.push(`[군사 패보] 지난 달 처리하지 못한 적군의 침공으로 인해 전선 점유율이 하락했습니다.`);
                    timeAdvancedChar.militaryData.pendingInvasions = [];
                }

                const diplomacy = timeAdvancedChar.militaryData.diplomacy;
                if (diplomacy) {
                }
            }
        }

        // 압축 요약 로그 일괄 출력
        const condensedLogs = condenseSystemLogs(accumTimePassageLogs, daysPassed);
        condensedLogs.forEach((sysLog, idx) => {
            setTimeout(() => addToLog(sysLog), idx * 100);
        });
    }    
        const isPartyMessenger = daysPassed > 0 && sceneType !== 'combat' && (isMessengerJob(timeAdvancedChar.job) || timeAdvancedChar.companions.some(c => isMessengerJob(c.job)) || (timeAdvancedChar.inactiveCompanions || []).some(c => isMessengerJob(c.job)));
        const lastDefenseYear = timeAdvancedChar.base?.lastTempleDefenseYear || 0;
        if (isPartyMessenger && nYear > lastDefenseYear && Math.random() < 0.1) {

            const defenseEvent = triggerTempleDefense(timeAdvancedChar);
if (defenseEvent) {

    if (!timeAdvancedChar.templeDiplomacy) {
        timeAdvancedChar.templeDiplomacy = {};
    }
    

    const sourceNation = defenseEvent.source; 
let actualNationKey = sourceNation;

const isNormalNation = NATION_LIST.includes(sourceNation);

if (sourceNation === '마계' || sourceNation === '마신') {
    actualNationKey = '임페리얼 제국';
}
    if (!timeAdvancedChar.templeDiplomacy[actualNationKey]) {
        timeAdvancedChar.templeDiplomacy[actualNationKey] = {
            status: DivineDiplomacyStatus.NEUTRAL,
            faithPoints: 0,
            influence: 0,
            tension: 0,
            tributeLevel: 0
        };
    }

    const divineRel = timeAdvancedChar.templeDiplomacy[actualNationKey];
if (isNormalNation) {
    divineRel.tension = Math.min(100, (divineRel.tension || 0) + 50);
    setTimeout(() => addToLog(`[성전 경보] ${sourceNation} 군대의 침공으로 성전 긴장도가 상승했습니다.`), 600);
}
    if (divineRel.tension >= 80 && divineRel.status !== DivineDiplomacyStatus.CORRUPTED) {
        divineRel.status = DivineDiplomacyStatus.CORRUPTED;
        setTimeout(() => addToLog(`[성전 경보] ${sourceNation}과의 관계가 극도로 악화되어 적대 상태에 돌입했습니다!`), 650);
    }

   if ((sourceNation === '마계' || sourceNation === '마신')) {
        divineRel.tension = Math.min(100, divineRel.tension + 50);
        if (divineRel.tension >= 80 && divineRel.status !== DivineDiplomacyStatus.CORRUPTED) {
            divineRel.status = DivineDiplomacyStatus.CORRUPTED;
            setTimeout(() => addToLog(`[외교 긴급] 마계의 노골적인 성전 침공으로 인해 임페리얼 제국과의 관계가 전쟁 상태로 악화되었습니다!`), 600);
        } else {
            setTimeout(() => addToLog(`[외교 보고] 성전을 노린 마계의 공세로 임페리얼 제국과의 긴장도가 상승했습니다.`), 600);
        }
    }
if (!timeAdvancedChar.divineRelations) {
    timeAdvancedChar.divineRelations = { 
        god: { affection: 0, status: '중립' }, 
        temples: {} 
    };
}

    // [MODIFIED] 성전 침공 시 관계도 하락 로직 (엘클, 절대신 엘라 대응)
    if (timeAdvancedChar.divineRelations) {
        if (sourceNation === '타 성전') {
            const bossName = defenseEvent.enemies[0].name.replace('[BOSS] ', ''); 
            const bossToCity: Record<string, string> = {
                "엘클": "태양의 사자의 성전",
                "줄리엣": "광휘의 사자의 성소",
                "라 페르난데스": "화염의 사자의 성화",
                "최원한": "월광의 사자의 성",
                "권율": "전격의 사자의 성전",
                "원지원": "지령의 사자의 궁궐",
                "블랙 스톰": "질풍의 사자의 질풍전",
                "이케 블리자더": "빙결의 사자의 빙궁",
                "오션 레이크": "해수의 사자의 성수전",
                "퍼스트 스틸스": "강철의 사자의 강성",
                "네오 다크 볼튼": "암연의 사자의 심연",
                "태스크 슈카인": "초화의 사자의 성초",
                "홍길동": "무의 궁궐"
            };

            const targetCityName = bossToCity[bossName];
            if (targetCityName) {
                const currentTemples = { ...timeAdvancedChar.divineRelations.temples };
                const targetRel = currentTemples[targetCityName] ? { ...currentTemples[targetCityName] } : { affection: 0, status: '중립' };
                
                targetRel.affection = Math.max(-100, targetRel.affection - 50);
                if (targetRel.affection <= -50) targetRel.status = '적대';

                timeAdvancedChar = {
                    ...timeAdvancedChar,
                    divineRelations: {
                        ...timeAdvancedChar.divineRelations,
                        temples: { ...currentTemples, [targetCityName]: targetRel }
                    }
                };
                setTimeout(() => addToLog(`[신성 외교] ${bossName} 사자의 침공으로 인해 해당 성전과의 친밀도가 급락했습니다. (친밀도 -50)`), 700);
            }
        } else if (sourceNation === '타락한 신성') {
            // [NEW] 타락한 신 침공 시 신과의 친밀도 하락
            const currentGodRel = { ...timeAdvancedChar.divineRelations.god };
            currentGodRel.affection = Math.max(-100, currentGodRel.affection - 50);
            if (currentGodRel.affection <= -80) currentGodRel.status = '적대';
            else if (currentGodRel.affection < 0) currentGodRel.status = '중립';

            timeAdvancedChar = {
                ...timeAdvancedChar,
                divineRelations: {
                    ...timeAdvancedChar.divineRelations,
                    god: currentGodRel
                }
            }; 
            setTimeout(() => addToLog(`[신성 파문] 타락한 절대신의 시련입니다. 신과의 유대가 약화되었습니다. (친밀도 -50)`), 700);
        }
    }

    if (timeAdvancedChar.base?.lastTempleDefenseYear !== nYear) {
        timeAdvancedChar.base = {
            ...timeAdvancedChar.base!,
            lastTempleDefenseYear: nYear
        };
        timeAdvancedChar.pendingDefenseEvent = defenseEvent;
        setTimeout(() => {
            addToLog(`[긴급] 성전 안보 시스템 가동: ${defenseEvent.log}`);
        }, 500);
    } else {
        timeAdvancedChar.pendingDefenseEvent = defenseEvent;
    }
}
}
    if (prevDate.substring(0, 7) !== newDate.substring(0, 7)) {
        const { updatedChar: companionUpdatedChar, eventResult } = processCompanionRelationships(timeAdvancedChar, newDate);
        timeAdvancedChar = companionUpdatedChar;
        if (eventResult) {
            setResultModalData(eventResult);
        }
    }

    if (timeAdvancedChar.schoolData && !timeAdvancedChar.schoolData.isGraduated) {
        const dateParts = prevDate.split('-');
        const prevYearValue = parseInt(dateParts[0]);
        const prevMonthValue = parseInt(dateParts[1]);
        
        const targetSchoolYear = (prevMonthValue < 3) ? prevYearValue : prevYearValue + 1;
        const nextMarch2 = `${targetSchoolYear}-03-02`;
        
        if (prevDate < nextMarch2 && newDate >= nextMarch2) {
            const school = timeAdvancedChar.schoolData;
            const canAdvance = school.midtermPassed && school.finalPassed;
            
            if (canAdvance) {
                if (school.grade < 3) {
                    school.grade += 1;
                    school.semester = 1;
                    school.midtermPassed = false;
                    school.finalPassed = false;
                    school.lastExamDate = undefined;
                    
                    timeAdvancedChar.level += 1;
                    timeAdvancedChar.statPoints += 10;
                    timeAdvancedChar.stats.str += 2; timeAdvancedChar.stats.int += 2; timeAdvancedChar.stats.def += 2; timeAdvancedChar.stats.agi += 2; timeAdvancedChar.stats.maxHp += 50; timeAdvancedChar.stats.hp = timeAdvancedChar.stats.maxHp;
                    
                    const schoolNation = timeAdvancedChar.currentLocation?.nation || timeAdvancedChar.nation;
                    school.classmates = generateClassmates(schoolNation, 14, school.tier, school.grade, [], 1, undefined, false, getYear(newDate));
                    
                    addToLog(`[시스템] 새 학기가 시작되었습니다. ${school.grade}학년으로 자동 진급했습니다! (Lv+1, SP+10)`);
                } else {
                    addToLog(`[시스템] 졸업 요건을 충족했습니다! 학교 행정실에서 졸업 및 진학 절차를 진행하세요.`);
                }
            } else {
                school.midtermPassed = false;
                school.finalPassed = false;
                school.lastExamDate = undefined;
                school.semester = 1;
                school.classNumber = Math.floor(Math.random() * 5) + 1;
                const schoolNation = timeAdvancedChar.currentLocation?.nation || timeAdvancedChar.nation;
                school.classmates = generateClassmates(schoolNation, 14, school.tier, school.grade, [], 1, undefined, false, getYear(newDate));

                addToLog(`[시스템] 유급 알림: 시험을 모두 통과하지 못하여 진급하지 못했습니다. 새로운 ${school.grade}학년 반에 배정됩니다.`);
                setResultModalData({ 
                    type: 'warning', 
                    title: '유급 (Retention)', 
                    message: `성적 미달로 인해 진급에 실패했습니다.\n새로운 친구들과 함께 ${school.grade}학년을 다시 시작합니다.`, 
                    items: [{ label: '현재 학년', after: `${school.grade}학년 (유급)` }] 
                });
            }
        }
    }
    
    if (daysPassed > 0 && timeAdvancedChar.base?.capturedMonsters) {
        let hungryLog = "";
        timeAdvancedChar.base.capturedMonsters = timeAdvancedChar.base.capturedMonsters.map(m => {
            let newAffection = m.affection;
            if ((m.hunger || 0) <= 0) {
                newAffection = Math.max(0, m.affection - 5);
                if (Math.random() < 0.3) hungryLog += `\n[시스템] ${m.name}이(가) 배고픔에 지쳐 호감도가 떨어졌습니다.`;
            }
            return { ...m, hunger: 0, affection: newAffection }; 
        });
        if (hungryLog) {
             setMessages(prev => [...prev, { role: 'ai', text: hungryLog }]);
        }
    }

    if (actionText.startsWith('[SYSTEM_PASS_DAY_SPLIT]')) {
        setCharacterSafe(timeAdvancedChar);
        return timeAdvancedChar as any;
    }

    if (actionText.startsWith('[전투 아이템 사용') || actionText.startsWith('[아이템 사용')) {
        // 아이템 사용 (hooks/game/itemUseAction.ts) — 처리했으면 true를 돌려주고 handleAction을 끝낸다
        if (runItemUseAction({
            setMessages, setIsLoading, sceneType, combatState, setCombatState, addToLog,
            setCharacterSafe, actionText, timeAdvancedChar,
        })) return;
    }

    const userMsg: Message = { role: 'user', text: actionText };
    const isTravel = actionText.includes('이동') || actionText.includes('출발') || actionText.includes('진입');
    if (isTravel) {
        setLoadingMessage("목적지로 이동 중이며 관련 이벤트를 계산하고 있습니다...");
    } else {
        setLoadingMessage("기지 활동 및 영지 정산 이벤트를 계산하고 있습니다...");
    }
    if (sceneType !== 'combat') {
        setMessages((prev) => [...prev, userMsg]); setInput(''); setChoices([]); setIsLoading(true);
    }
    let currentCombat = sceneType === 'combat' ? (combatStateRef.current || combatState) : undefined;
    let systemInjectedNarrative = "";
    const baseCharState = timeAdvancedChar;
    let nextCharState = { ...baseCharState, stats: { ...baseCharState.stats } };
    nextCharState.companions = baseCharState.companions.map(c => ({...c, stats: {...c.stats}, skills: [...c.skills]}));
    
    const charForReconcile: Character = sceneType === 'combat' ? baseCharState : JSON.parse(JSON.stringify(baseCharState));
    let simulationEnemies = currentCombat
        ? currentCombat.enemies.map(e => ({
            ...e,
            stats: e.stats ? { ...e.stats } : undefined,
            statusEffects: e.statusEffects ? e.statusEffects.map(s => ({ ...s })) : []
        }))
        : [];
    let enemiesForReconcile = (sceneType !== 'combat' && currentCombat) ? JSON.parse(JSON.stringify(currentCombat.enemies)) : [];

    if (sceneType === 'combat') {
        // 전투 턴 처리 (hooks/game/combatAction.ts) — 이 블록은 모든 경로에서 handleAction을 끝낸다
        return runCombatAction({
            setMessages, character, setIsLoading, setPendingTempleConquest, setResultModalData, setPendingRelationResolution,
            setCombatResultData, setPendingTournamentPostMatch, setSceneType, combatState, setCombatState, combatStateRef,
            lastProcessedRoundTurnRef, lastProcessedRoundTimestampRef, addMemory, addToLog, setCharacterSafe, actionText,
            mpCost, timeAdvancedChar, currentCombat, systemInjectedNarrative, nextCharState, simulationEnemies,
            getCommanderInfo, isMessengerJob,
        });
    }

    try {
        // 일반 행동 처리 (hooks/game/generalAction.ts)
        await runGeneralAction({
            setMessages, setChoices, character, setResultModalData, setPendingRelationResolution, sceneType,
            setSceneType, combatState, setCombatState, addMemory, addToLog, setCharacterSafe,
            actionText, daysPassed, isRestAction, prevDate, newDate, nYear,
            timeAdvancedChar, currentCombat, systemInjectedNarrative, nextCharState, charForReconcile, enemiesForReconcile,
            getCommanderInfo, isMessengerJob,
        });
    } catch (e) { console.error("Action Error", e); setMessages((prev) => [...prev, { role: 'ai', text: "시스템 오류가 발생했습니다. 잠시 후 다시 시도해주세요." }]); }
    setIsLoading(false);
  };

  const { handleCharacterSubmit, handleNewGame, handleSaveLoadSlotSelection, resetGameToTitle, handleSaveAndExit, handleExitGame } = useSaveLoadActions({
    character, messages, choices, sceneType, saveLoadMode, justLoadedRef,
    setCharacter, setCharacterSafe, setMessages, setChoices, setView, setIsLoading, setSceneType,
    setResultModalData, setIsSaveLoadOpen, setIsSkillBookOpen, setIsDevModeOpen,
    setSelectedCompanionIndex, setPendingEvolutionTier, setIsBaseModalOpen,
  });

  const getRoundName = (round: number) => {
      if (round === 0) return "CHAMPION";
      if (round === 1) return "FINAL";
      if (round === 2) return "SEMI-FINAL";
      return `${round}강`;
  };

  const getCommanderInfo = () => {
    const loc = character.currentLocation || { nation: '대한민국', city: '서울' };
    const eligiblePlayer = (character.job === JobType.SOLDIER && character.nation === loc.nation) ? {
        id: 'player',
        name: character.name,
        rank: character.militaryRank || MilitaryRank.PVT,
        rankIdx: MILITARY_RANK_ORDER.indexOf(character.militaryRank || MilitaryRank.PVT)
    } : null;

    const eligibleCompanions = [...character.companions, ...(character.inactiveCompanions || [])]
        .filter(c => c.job === JobType.SOLDIER && c.nation === loc.nation && c.militaryRank)
        .map(c => ({
            id: c.id,
            name: c.name,
            rank: c.militaryRank!,
            rankIdx: MILITARY_RANK_ORDER.indexOf(c.militaryRank!)
        }));

    const allSoldiers = [...(eligiblePlayer ? [eligiblePlayer] : []), ...eligibleCompanions];
    if (allSoldiers.length === 0) return null;

    return allSoldiers.sort((a, b) => b.rankIdx - a.rankIdx)[0];
  };

  const isMessengerJob = (job?: JobType) => {
    if (!job) return false;
    return [
        JobType.SOLAR_MESSENGER, JobType.FIRE_MESSENGER, JobType.RADIANT_MESSENGER,
        JobType.MOONLIGHT_MESSENGER, JobType.ELECTRIC_MESSENGER, JobType.EARTH_MESSENGER,
        JobType.GALE_MESSENGER, JobType.ICE_MESSENGER, JobType.SEA_MESSENGER,
        JobType.STEEL_MESSENGER, JobType.DARK_MESSENGER, JobType.NATURE_MESSENGER,
        JobType.VOID_MESSENGER
    ].includes(job);
  };

return {
    state: { view, messages, input, choices, character, isLoading, loadingMessage, isMobileMenuOpen, isSkillBookOpen, skillBookTarget, isDevModeOpen, selectedCompanionIndex, selectedCompanionId, isSaveLoadOpen, saveLoadMode, isBaseModalOpen, isTacticsOpen, pendingEvolutionTier, evolvingCompanionIndex, sceneType, combatState, isDashboardOpen, resultModalData, dailyReport, worldNewsList, isBlacksmithModalOpen, isAlchemyModalOpen, pendingRelationResolution, pendingTempleConquest, isReactionBoardOpen,isBestiaryOpen, combatResultData, autoSaveEnabled, pendingTournamentPostMatch },
    setters: { setInput, setIsLoading, setLoadingMessage, setIsMobileMenuOpen, setIsSkillBookOpen, setSkillBookTarget, setIsDevModeOpen, setSelectedCompanionIndex, setSelectedCompanionId, setIsSaveLoadOpen, setSaveLoadMode, setIsBaseModalOpen, setIsTacticsOpen, setEvolvingCompanionIndex, setCharacter: setCharacterSafe, setMessages, setPendingTempleConquest, setPendingEvolutionTier, addToLog, setIsDashboardOpen, setResultModalData, setDailyReport, setWorldNewsList, setIsBlacksmithModalOpen, setIsAlchemyModalOpen, setSceneType, setCombatState, setPendingRelationResolution,setIsReactionBoardOpen,setIsBestiaryOpen, setCombatResultData, setPendingTournamentPostMatch },
    actions: { handleAction, handleCharacterSubmit, handleNewGame, handleSaveLoadSlotSelection, handleExitGame, handleSaveAndExit, resetGameToTitle, getCommanderInfo, addMemory, handleAutoSaveEnabledChange }
  };
};
export { calculateRequiredExp, createInitialParticipantStates };
