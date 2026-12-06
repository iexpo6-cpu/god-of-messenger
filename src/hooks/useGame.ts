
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
        let finalEnemies: Enemy[] = [];
        let battleMsg = "";
        let isPvP = false;
        let combatContextType: 'normal' | 'exam_mid' | 'exam_final' | 'tournament' | 'dungeon' | 'arena' | 'war_raid' | 'war_defend' | 'bounty_hunt' | 'temple_defense' | 'wanted_battle' | 'divine_invasion' | 'relation_battle' | 'temple_invasion' | 'god_rebellion' | 'school_demo' | 'instant_dungeon' | 'PVP_battle' | 'magye_revolt' | 'magye_divine_war' | 'magye_rebellion' | 'relation_ambush' | 'magye_temple_invasion' | 'magye_god_slaying' | 'regional_uprising' | 'Coup' | 'emergency_rescue' = 'normal';
        let rewards: { exp: number, gold: number } | undefined = undefined;
        let relationTargetId: string | undefined = undefined;

        if (actionText.includes('국가 토벌대') || actionText.includes('현상금 사냥꾼')) {
             combatContextType = 'wanted_battle';
             battleMsg = `[긴급 상황] 당신을 체포하기 위한 추격대가 앞을 가로막습니다!`;
        }

        let pendingHuntingBandId: string | undefined = undefined;
        if (actionText.includes('사냥터 탐색')) {
            const bandIdMatch = actionText.match(/지역:\s*(\w+)/);
            const lvlMatch = actionText.match(/권장레벨:\s*(\d+)/);
            const bandId = bandIdMatch ? bandIdMatch[1] : 'beginner';
            const targetLevel = lvlMatch ? parseInt(lvlMatch[1]) : character.level;
            pendingHuntingBandId = bandId;
            
            const nation = character.currentLocation?.nation || character.nation;
            const city = character.currentLocation?.city || "";
            
            const theme = NATION_THEMES[city] || NATION_THEMES[nation] || NATION_THEMES["default"];
            
            const monsterPool = getMonsterPoolForBand(theme, bandId);
            let tempEnemies: Enemy[] = [];
            const enemyCount = Math.floor(Math.random() * 4) + 1;
            for(let i=0; i<enemyCount; i++) {
                const baseEnemy = generateProceduralEnemy(targetLevel);
                const themedName = monsterPool[Math.floor(Math.random() * monsterPool.length)];
                const monsterInfo = getMonsterInfo(themedName);
                baseEnemy.name = monsterInfo.name;
                baseEnemy.visualUrl = monsterInfo.visualUrl;
                if (monsterInfo.shinryokuType) {
                    baseEnemy.shinryokuType = monsterInfo.shinryokuType;
                }
                tempEnemies.push(baseEnemy);
            }
            const nameCounts: Record<string, number> = {};
            tempEnemies.forEach(e => { nameCounts[e.name] = (nameCounts[e.name] || 0) + 1; });
            finalEnemies = tempEnemies.map((e, idx) => {
                if (nameCounts[e.name] > 1) {
                    const count = tempEnemies.slice(0, idx + 1).filter(n => n.name === e.name).length;
                    return { ...e, name: `${e.name} ${String.fromCharCode(64 + count)}` }; 
                }
                return e;
            });
            battleMsg = `[시스템] ${city || nation}의 ${theme.fieldSuffix}에서 적들과 조우했습니다!`;
        }
        else if (actionText.includes('(대련)') || actionText.includes('(결투)')) {
            isPvP = true;
            const nameMatch = actionText.match(/\[전투 돌입\]\s*(.+?)\s*\((?:대련|결투)\)/);
            let opponentName = nameMatch ? nameMatch[1].trim() : "";
            opponentName = opponentName.replace("라이벌 ", "");
            const student = character.schoolData?.classmates.find(s => s.name === opponentName);
            if (student) {
                if (student.isRival) {
                    combatContextType = 'relation_battle';
                    relationTargetId = student.id;
                }
                const pLevel = student.level;
                const growthFactor = Math.max(0, pLevel - 1) * 1.5; 
                const str = Math.floor((student.stats.str || 10) + growthFactor);
                const int = Math.floor((student.stats.int || 10) + growthFactor);
                const def = Math.floor((student.stats.def || 10) + growthFactor);
                const agi = Math.floor((student.stats.agi || 10) + growthFactor);
                const wis = Math.floor((student.stats.wis || 10) + growthFactor);
                const ctrl = Math.floor((student.stats.ctrl || 10) + growthFactor);
                const calculatedHp = (pLevel * 10) + (def * 3);
                finalEnemies = [{
                    name: student.name,
                    level: pLevel,
                    hp: calculatedHp,
                    maxHp: calculatedHp,
                    stats: { hp: calculatedHp, maxHp: calculatedHp, mp: 100 + (pLevel*10), maxMp: 100 + (pLevel*10), str, int, def, agi, wis, ctrl },
                    shinryokuType: "무속성", 
                    skills: [{ name: "강타", type: SkillType.PHYSICAL, tier: ClassTier.FIRST, mpCost: 10, level: 1, maxLevel: 1, currentMastery: 0, effectFormula: "STR*1.3", powerRatio: 130, description: "강하게 때립니다." }], 
                    statusEffects: [],
                    description: `당신의 학급 동료인 ${student.name}입니다.`
                }];
                battleMsg = `[전투 돌입] ${student.name}와(과)의 대련을 시작합니다!`;
            } 
            else {
                finalEnemies.push(generateProceduralEnemy(character.level));
                battleMsg = `[전투 돌입] 대련 상대를 찾지 못해 야생 몬스터가 난입했습니다!`;
            }
        }
        
        else if (actionText.includes('[시범 전투]')) {
            combatContextType = 'school_demo';
            const lvlMatch = actionText.match(/Lv\.(\d+)/);
            const targetLevel = lvlMatch ? parseInt(lvlMatch[1]) : 5;
            const stats = generateEnemyStats(targetLevel);
            finalEnemies = [{
                name: "훈련용 마물",
                level: targetLevel,
                hp: stats.hp,
                maxHp: stats.maxHp,
                stats: stats,
                shinryokuType: "강철계",
                statusEffects: [],
                skills: [],
                description: "강의 시범을 위해 소환된 훈련용 마물입니다."
            }];
            battleMsg = `[시스템] ${actionText} - 시범 전투를 시작합니다!`;
        }
        else if (actionText.includes('[토너먼트]')) {
            combatContextType = 'tournament';
            let tLevel = character.level;
            const isFinal = actionText.includes('결승') || actionText.includes('우승');
            const isSemiFinal = actionText.includes('준결승') || actionText.includes('4강');
            const roundMatch = actionText.match(/(\d+)강/);
            
            let currentRound = 32;
            if (isFinal) currentRound = 2;
            else if (isSemiFinal) currentRound = 4;
            else if (roundMatch) currentRound = parseInt(roundMatch[1]);
            else if (character.schoolData?.currentTournament?.currentRound) currentRound = character.schoolData.currentTournament.currentRound;

            if (currentRound === 2) tLevel += 5; 
            else if (currentRound <= 4) tLevel += 4;
            else if (currentRound <= 8) tLevel += 3; 

            const bracketOppName = character.schoolData?.currentTournament?.opponentName;
            const oppGender = Math.random() < 0.5 ? 'male' : 'female';
            let tName = bracketOppName || generateName(character.currentLocation?.nation || character.nation, oppGender);
            const stats = generateEnemyStats(tLevel);
            stats.str = Math.floor(stats.str * 1.2); stats.int = Math.floor(stats.int * 1.2); stats.def = Math.floor(stats.def * 1.2); stats.agi = Math.floor(stats.agi * 1.2); stats.wis = Math.floor(stats.wis * 1.2); stats.ctrl = Math.floor(stats.ctrl * 1.2);
            
            const roundDesc = currentRound === 2 ? '결승전 상대입니다.' : currentRound === 4 ? '4강 준결승 상대입니다.' : `${currentRound}강 상대입니다.`;
            finalEnemies = [{
                name: tName, level: tLevel, hp: stats.hp, maxHp: stats.maxHp, stats: stats,
                shinryokuType: SHINRYOKU_TYPES_LIST[Math.floor(Math.random() * SHINRYOKU_TYPES_LIST.length)],
                statusEffects: [], skills: [], description: roundDesc
            }];
            battleMsg = `[시스템] ${actionText} - ${tName} (Lv.${tLevel}) 등장!`;
            isPvP = true;
        }
  else if (actionText.includes('[시험]')) {
            if (actionText.includes('중간고사')) combatContextType = 'exam_mid';
            else if (actionText.includes('학말고사')) combatContextType = 'exam_final';
            else combatContextType = 'exam_mid'; 

            let targetLevel = character.level;
            let monsterName = "시험용 몬스터";

            if (actionText.includes('간단한')) { targetLevel = 5; monsterName = "훈련용 허수아비 MK-II"; }
            else if (actionText.includes('강화된')) { targetLevel = 15; monsterName = "강화 훈련 로봇"; }
            else if (actionText.includes('강력한')) { targetLevel = 25; monsterName = "전투 시뮬레이터 골렘"; }
            else if (actionText.includes('토너먼트')) {
                 targetLevel = Math.max(25, character.level);
                 monsterName = "강력한 전투용 로봇";
                 isPvP = true;
                 actionText += "\n[System Context: School Tournament Final. Non-lethal duel.]";
            }

            const stats = generateEnemyStats(targetLevel);
            finalEnemies = [{
                name: monsterName,
                level: targetLevel,
                hp: stats.hp,
                maxHp: stats.maxHp,
                stats: stats,
                shinryokuType: isPvP ? "무속성" : "강철계",
                statusEffects: [],
                skills: [],
                description: "시험 통과를 위해 격파해야 할 대상입니다."
            }];
            battleMsg = `[시스템] ${actionText} - ${monsterName} (Lv.${targetLevel}) 등장!`;
        }
        else {
            const lvlMatch = actionText.match(/\(Lv\.?\s*(\d+)\)/i) || actionText.match(/Lv\.?\s*(\d+)/i);
            const targetLevel = lvlMatch ? parseInt(lvlMatch[1]) : character.level;
            const enemyCount = Math.floor(Math.random() * 3) + 1;
            
            for(let i=0; i<enemyCount; i++) {
                finalEnemies.push(generateProceduralEnemy(targetLevel));
            }
            
            const nameCounts: Record<string, number> = {};
            finalEnemies.forEach(e => { nameCounts[e.name] = (nameCounts[e.name] || 0) + 1; });
            finalEnemies = finalEnemies.map((e, idx) => {
                if (nameCounts[e.name] > 1) {
                    const count = finalEnemies.slice(0, idx + 1).filter(n => n.name === e.name).length;
                    return { ...e, name: `${e.name} ${String.fromCharCode(64 + count)}` }; 
                }
                return e;
            });
            battleMsg = `[전투 돌입] 야생의 몬스터들이 앞을 가로막습니다!`;
        }

        const newCombatState: CombatState = { 
            enemies: finalEnemies, 
            turn: 1, 
            log: [`[전투 시작] ${finalEnemies.map(e => e.name).join(', ')} 등장!`], 
            isEnded: false,
            type: combatContextType,
            rewards: rewards
        };
        
        if (relationTargetId) {
            (newCombatState as any).sourceId = relationTargetId; 
        }

        // [NEW] 전투 진입 시 도감에 조우 기록 + 사냥터 ID 단일 배치 갱신 (이중 리렌더 방지)
        if (finalEnemies.length > 0 || pendingHuntingBandId) {
            const cleanNames = Array.from(new Set(
                finalEnemies.map(e => e.name.replace(/\[.*?\]/g, '').replace(/\s+[A-Z]$/, '').trim()).filter(Boolean)
            ));
            setCharacter(prev => {
                const prevBestiary = prev.bestiary || {};
                const missing = cleanNames.filter(name => !prevBestiary[name]?.encountered);
                const needsBandUpdate = Boolean(pendingHuntingBandId && prev.lastHuntingBandId !== pendingHuntingBandId);
                if (missing.length === 0 && !needsBandUpdate) return prev;
                const nextBestiary = missing.length > 0 ? { ...prevBestiary } : prevBestiary;
                missing.forEach(name => {
                    const existing = nextBestiary[name];
                    nextBestiary[name] = existing
                        ? { ...existing, encountered: true }
                        : { encountered: true, defeatedCount: 0 };
                });
                return {
                    ...prev,
                    ...(needsBandUpdate ? { lastHuntingBandId: pendingHuntingBandId } : {}),
                    bestiary: nextBestiary
                };
            });
        }
        setCombatState(newCombatState); 
        setSceneType('combat'); 
        setMessages(prev => [...prev, { role: 'ai', text: battleMsg }]); 
        return;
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
        let isCompanionUser = false;
        let userUnitName = "";
        const userMatch = actionText.match(/\[(?:전투\s*)?아이템\s*사용:\s*(.+?)\]/);
        if (userMatch) {
            userUnitName = userMatch[1].trim();
            isCompanionUser = true;
        }

        if (sceneType === 'combat') {
            if ((combatState as any).hasUsedItem) {
                addToLog("[시스템] 이미 이번 턴에 아이템을 사용했습니다. 한 턴에 한 번만 사용 가능합니다.");
                setIsLoading(false);
                return;
            }

            // [FIX] 행동불가는 아이템을 사용하는 당사자(시전자) 턴에서만 아이템 사용이 불가하도록 판정
            // 동료가 행동불가인 플레이어에게 상태이상 해제 아이템을 사용할 때 정상 작동하도록 보장
            let actingUserEntity: any = timeAdvancedChar;
            if (isCompanionUser && userUnitName) {
                const comp = timeAdvancedChar.companions.find(c => c.name === userUnitName);
                if (comp) actingUserEntity = comp;
            }

            const ccEffect = actingUserEntity.statusEffects?.find((eff: ActiveStatus) => 
                ["빙결", "기절", "마비", "수면", "소멸", "감전", "속박", "혼란"].includes(eff.name)
            );
            if (ccEffect) {
                addToLog(`[시스템] ${actingUserEntity.name}이(가) ${ccEffect.name} 상태이므로 행동할 수 없으며 아이템 사용이 불가능합니다.`);
                setIsLoading(false);
                return;
            }
        }

        let itemName = actionText
            .replace(/\[(?:전투\s*)?아이템\s*사용(?::\s*[^\]]+)?\]/, '')
            .trim();
        let quantity = 1;
        let targetName = "";
        
        const targetMatch = itemName.match(/\(대상:\s*(.+?)\)/);
        if (targetMatch) {
            targetName = targetMatch[1].trim();
            itemName = itemName.replace(targetMatch[0], '').trim();
        }

        const qtyMatch = itemName.match(/(.+) x(\d+)$/);
        if (qtyMatch) {
            itemName = qtyMatch[1].trim();
            quantity = parseInt(qtyMatch[2]);
        }

        const indices: number[] = [];
        timeAdvancedChar.inventory.forEach((item, idx) => {
            if (item.name === itemName && indices.length < quantity) {
                indices.push(idx);
            }
        });

        if (indices.length > 0) {
            const countToUse = indices.length;
            const item = timeAdvancedChar.inventory[indices[0]];
            const newInventory = timeAdvancedChar.inventory.filter((_, idx) => !indices.includes(idx));
            timeAdvancedChar.inventory = newInventory;

            let targetEntity: any = timeAdvancedChar;
            if (targetName && targetName !== timeAdvancedChar.name) {
                const compIdx = timeAdvancedChar.companions.findIndex(c => c.name === targetName);
                if (compIdx !== -1) {
                    targetEntity = timeAdvancedChar.companions[compIdx];
                }
            }

                 // [NEW] 포획 그물 사용 시 적군 타겟팅 대응
            let targetEnemy: Enemy | undefined;
            if (sceneType === 'combat') {
                targetEnemy = combatState.enemies.find(e => e.name === targetName || targetName.includes(e.name));
            }

            const { hpGain, mpGain, newStatusEffects, removeStatus, logMessages, isCaptured, capturedMonster} = applyConsumableEffect(targetEntity, item, targetEnemy, timeAdvancedChar.companions);
            
            // [NEW] 포획 성공 처리
            if (isCaptured && capturedMonster && sceneType === 'combat') {
                const eIdx = combatState.enemies.findIndex(e => e === targetEnemy);
                if (eIdx !== -1) {
                    const nextEnemies = [...combatState.enemies];
                    nextEnemies[eIdx] = { ...nextEnemies[eIdx], hp: 0 }; // 전장에서 제거 처리
                    
                    if (!timeAdvancedChar.base) timeAdvancedChar.base = { ...INITIAL_BASE };
                    if (!timeAdvancedChar.base.capturedMonsters) timeAdvancedChar.base.capturedMonsters = [];
                    timeAdvancedChar.base.capturedMonsters.push(capturedMonster);
                    
                    // [NEW] 테이밍 숙련도 획득
                    const { newChar: charWithExp, leveledUp } = gainProfessionExp(timeAdvancedChar, 'taming', 50);
                    const tamingLevel = timeAdvancedChar.professions?.taming?.level || 1;
                    
                    const logMsg = `[시스템: 포획] ${logMessages[0]} (테이밍 숙련도 +50)`;
                    let finalLogMsg = logMsg;
                    if (leveledUp) finalLogMsg += `\n[시스템] 테이밍 전문기술 레벨이 상승했습니다! (Lv.${tamingLevel} -> Lv.${tamingLevel + 1})`;
                    
                    setCombatState(prev => ({ ...prev, enemies: nextEnemies, log: [...prev.log, finalLogMsg], hasUsedItem: true }));
                    setCharacterSafe(charWithExp);
                    setMessages(prev => [...prev, { role: 'ai', text: finalLogMsg }]);
                    setIsLoading(false);
                    return;
                }
            }

            const totalHpGain = hpGain * countToUse;
            const totalMpGain = mpGain * countToUse;

            const targetFinalStats = calculateFinalStats(targetEntity).finalStats;

            if (totalHpGain > 0) targetEntity.stats.hp = Math.min(targetFinalStats.maxHp, targetEntity.stats.hp + totalHpGain);
            if (totalMpGain > 0) targetEntity.stats.mp = Math.min(targetFinalStats.maxMp, targetEntity.stats.mp + totalMpGain);
            
            if (newStatusEffects.length > 0) {
                if (!targetEntity.statusEffects) targetEntity.statusEffects = [];
                newStatusEffects.forEach(eff => {
                    const existingIdx = targetEntity.statusEffects!.findIndex((e: ActiveStatus) =>
                        e.name === eff.name ||
                        (e.name && eff.name && e.name.replace(/\s+/g, '').includes(eff.name.replace(/\s+/g, ''))) ||
                        (e.name && eff.name && eff.name.replace(/\s+/g, '').includes(e.name.replace(/\s+/g, '')))
                    );
                    if (existingIdx >= 0) targetEntity.statusEffects![existingIdx] = eff;
                    else targetEntity.statusEffects!.push(eff);
                });
            }

            if (removeStatus.length > 0 && targetEntity.statusEffects) {
                targetEntity.statusEffects = filterDebuffsForCleanse(targetEntity.statusEffects, removeStatus);
            }

            let extraLog = "";
            if (logMessages.length > 0) extraLog = ` (${logMessages.join(', ')})`;

            const logMsg = `[시스템: ${targetEntity.name}${extraLog}] (아이템 사용: ${item.name} x${countToUse})`;
            if (sceneType === 'combat') { 
                setCombatState(prev => ({ ...prev, log: [...prev.log, logMsg], hasUsedItem: true } as any)); 
            }
            setCharacterSafe(timeAdvancedChar); setMessages(prev => [...prev, { role: 'ai', text: logMsg }]); return;
        }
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
        const { updatedChar: preSendState, leveledUp, oldLevel, leveledUpCompanions } = checkAndApplyLevelUp(nextCharState);
        if (leveledUp || leveledUpCompanions.length > 0) {
            let message = "";
            if (leveledUp) message += `${preSendState.name}이(가) 레벨 ${oldLevel}->${preSendState.level}이(가) 되었습니다! `;
            if (leveledUpCompanions.length > 0) message += `${leveledUpCompanions.map(c => `${c.companion.name}(${c.oldLevel}->${c.companion.level})`).join(', ')}이(가) 레벨업했습니다!`;
            setResultModalData({
                type: 'levelup',
                title: "레벨업!",
                message: message,
                items: []
            });
        }
        const response = await sendPlayerAction(actionText, preSendState, currentCombat);
        let nextSceneType = response.sceneType || sceneType;
        let updatedCombatState = response.combatState || { enemies: [], turn: 0, log: [], isEnded: false };
        
        if ( nextSceneType === 'combat') {
            updatedCombatState.type = combatState.type;
            updatedCombatState.rewards = combatState.rewards;
            // [FIX] Preserve important metadata to prevent data loss (e.g. targetNation during Divine Invasion)
            (updatedCombatState as any).sourceId = (combatState as any).sourceId;
            (updatedCombatState as any).defenseSource = (combatState as any).defenseSource;
            (updatedCombatState as any).targetCity = (combatState as any).targetCity;
            (updatedCombatState as any).targetNation = (combatState as any).targetNation;
        }

        let playerUpdated = false; let goldUpdated = false; let modifiedCompanionIndices = new Set<number>();
        let updatedEnemies: Enemy[] = [];
        
        let updatedCompanions: Companion[] = timeAdvancedChar.companions.map((c, i) => ({ 
            ...c, 
            stats: { ...c.stats }, 
            skills: [...c.skills], 
            statusEffects: nextCharState.companions[i]?.statusEffects || c.statusEffects 
        }));
        
        let updatedChar: Character = { 
            ...nextCharState,
            stats: {
                ...nextCharState.stats,
                hp: charForReconcile.stats.hp,
                mp: charForReconcile.stats.mp
            },
            inventory: charForReconcile.inventory
        };
        
        updatedCompanions = nextCharState.companions.map((c, i) => {
            const original = charForReconcile.companions.find(orig => orig.id === c.id) || charForReconcile.companions.find(orig => orig.name === c.name) || charForReconcile.companions[i];
            if (!original) return c;
            return {
                ...c,
                name: original.name || c.name,
                stats: {
                    ...c.stats,
                    hp: original.stats?.hp !== undefined ? original.stats.hp : c.stats.hp,
                    mp: original.stats?.mp !== undefined ? original.stats.mp : c.stats.mp
                }
            };
        });
        
        if (nextSceneType === 'combat') { 
            const incomingEnemies = updatedCombatState.enemies || [];
            updatedEnemies = CombatUtils.reconcileEnemies(enemiesForReconcile, incomingEnemies, character.level); 
        } 
        else if (nextSceneType === 'normal' && combatState.enemies.length > 0) { updatedEnemies = combatState.enemies; }

        const localLogs = systemInjectedNarrative.split('\n').filter(l => l.trim().startsWith('['));
        const aiLogs = CombatUtils.extractLogsFromNarrative(response.narrative); 
        const uniqueAiLogs = aiLogs.filter(aiLog => {
            const normalizedAi = aiLog.trim();
            return !localLogs.some(local => local.trim() === normalizedAi);
        });

        const combinedLogsForParsing = [...uniqueAiLogs];
        
        if (combinedLogsForParsing.length > 0) { 
            const parsed = CombatUtils.parseCombatDamage(combinedLogsForParsing, updatedEnemies, updatedChar, updatedCompanions); 
            updatedEnemies = parsed.updatedEnemies; 
            updatedChar = parsed.updatedChar; 
            updatedCompanions = parsed.updatedCompanions; 
            playerUpdated = parsed.playerUpdated; 
            modifiedCompanionIndices = parsed.modifiedCompanionIndices; 
            goldUpdated = parsed.goldUpdated; 
        }

        const combinedLogs = [...localLogs, ...uniqueAiLogs];
        const previousLog = combatState.log || [];
        const newUniqueLogs = combinedLogs.filter(l => !previousLog.includes(l));
        updatedCombatState.log = [...previousLog, ...newUniqueLogs];

        let finalNarrative = response.narrative; 
        if (daysPassed > 1 || getYear(prevDate) !== nYear) { finalNarrative = `[${formatDate(newDate)}]\n${finalNarrative}`; } 
        if (isRestAction && !finalNarrative.includes('회복')) { finalNarrative += "\n(휴식으로 인해 HP/MP가 회복되고 모든 상태이상이 해제되었습니다.)"; }
        
        const totalEnemiesDead = updatedEnemies.length > 0 && updatedEnemies.every(e => e.hp <= 0);
        const narrativeVictory = finalNarrative.includes("승리") || finalNarrative.includes("처치") || finalNarrative.includes("쓰러뜨렸") || finalNarrative.includes("합격") || finalNarrative.includes("우승");

        if (totalEnemiesDead || (narrativeVictory && nextSceneType === 'normal')) {
             nextSceneType = 'normal';
             updatedCombatState.isEnded = true;

             // [NEW] AI 서사 기반으로 승리 시도 로컬 라이벌 판정 수행
             if (combatState.type === 'tournament' || combatState.type === 'normal') {
                const rivalEnemy = updatedEnemies.find(e => {
                    const cleanEName = e.name.replace(/\[.*?\]\s*/g, '').trim();
                    return character.schoolData?.classmates.some(s => s.isRival && (cleanEName.includes(s.name) || s.name.includes(cleanEName)));
                });

                if (rivalEnemy) {
                    const cleanREName = rivalEnemy.name.replace(/\[.*?\]\s*/g, '').trim();
                    const rival = character.schoolData?.classmates.find(s => s.isRival && (cleanREName.includes(s.name) || s.name.includes(cleanREName)));
                    if (rival) {
                        setPendingRelationResolution({ targetId: rival.id, enemy: rivalEnemy });
                    }
                }
             }

             if (combatState.type === 'wanted_battle') {
                updatedChar.wantedClearanceCity = character.currentLocation?.city;
             }

             if (combatState.type === 'temple_defense') {
                 const source = (updatedCombatState as any).defenseSource; 
                 const targetCity = (updatedCombatState as any).targetCity;
                 const targetNation = (updatedCombatState as any).targetNation || findNationByCityLocal(targetCity);
                 const templeKey = `${targetNation}_${targetCity}`;

                 let majestyGain = 100;
                 if (source === '마신' || source === '타락한 신성') majestyGain = 1000;
                 else if (source === '마계' || source === '타 성전') majestyGain = 500;

                 if (!updatedChar.base) updatedChar.base = { ...INITIAL_BASE };
                 if (!updatedChar.base.templePersonnel) updatedChar.base.templePersonnel = {};
                 if (!updatedChar.base.templePersonnel[templeKey]) {
                     updatedChar.base.templePersonnel[templeKey] = { knightIds: [], butlerIds: [], maidIds: [], majesty: 0 };
                 }

                 const tp = updatedChar.base.templePersonnel[templeKey];
                 tp.majesty = (tp.majesty || 0) + majestyGain;
                 
                 addToLog(`[성전 승보] 외적을 격퇴하여 '${targetCity}'의 위엄도가 ${majestyGain} 상승했습니다! (현재: ${tp.majesty})`);
                
             }

             if (combatState.type === 'divine_invasion') {
                const targetNationName = (updatedCombatState as any).sourceId || character.currentLocation?.nation;
                if (targetNationName) {
                    if (!updatedChar.templeDiplomacy) updatedChar.templeDiplomacy = {};
                    updatedChar.templeDiplomacy[targetNationName] = {
                        status: DivineDiplomacyStatus.SUBJUGATED,
                         faithPoints: 0,
                            tension: 0,
                            influence: 100,
                            subjugatedYears: 5,
                            subjugatedStartDate: character.currentDate,
                            subjugatedEndDate: addDays(character.currentDate || '2000-01-01', 1825),
                            tributeLevel: 1
                    };
                    
                    if (updatedChar.militaryData?.diplomacy?.[targetNationName]) {
                        const rel = updatedChar.militaryData.diplomacy[targetNationName];
                        rel.status = DiplomaticStatus.VASSAL_OWNER;
                        rel.occupation = 100;
                        rel.tension = 100;
                        rel.vassalYearsRemaining = VASSAL_DURATION_YEARS;
                        rel.vassalStartDate = character.currentDate; 
                        rel.vassalEndDate = addDays(character.currentDate || '2000-01-01', 1825);
                        rel.lastEvent = `사자의 위엄으로 ${targetNationName}의 지도자를 굴복시켰습니다.`;
                    }

                    // 약탈 보상
                    const rawGoldLoot = updatedChar.level * 10000;
                    const bonuses = calculateRewardBonuses(updatedChar);
                    const goldLoot = Math.floor(rawGoldLoot * (1 + bonuses.goldBonus / 100));
                    updatedChar.money += goldLoot;
                    
                    // 국보 강탈
                    const relicData = NATION_RELICS[targetNationName] || NATION_RELICS["대한민국"];
                    if (updatedChar.inventory.length < calculateInventorySize(updatedChar.stats)) {
                        updatedChar.inventory.push({ ...relicData, name: `${relicData.name}`, enhancement: 0 } as Item);
                    } else {
                        addToLog("[시스템] 가방이 가득 차 유물을 획득하지 못했습니다.");
                    }

                    addMemory(updatedChar, `${targetNationName} 신성 정벌 성공 및 속국화`);
                    
                    setResultModalData({
                        type: 'levelup',
                        title: '신성 정벌 성공',
                        message: `${targetNationName}을(를) 무력으로 완전히 굴복시켰습니다.\n이제 해당 국가는 5년간 당신의 지배 아래 조공을 바칠 것입니다.`,
                        items: [
                            { label: '외교 상태', after: '종주국 (Owner)' },
                            { label: '약탈 골드', after: `+${goldLoot.toLocaleString()} G` },
                            { label: '획득 유물', after: relicData.name }
                        ]
                    });
                    playerUpdated = true;
                }
             }

             if (combatState.type === 'Coup') {
                const targetNation = (updatedCombatState as any).sourceId;
                const kingDefeated = updatedEnemies.some(e => e.id?.includes('king_') && e.hp <= 0);
                
                if (kingDefeated) {
                    updatedChar.job = JobType.KING;
                    if (!updatedChar.availableTitles) updatedChar.availableTitles = [];
                    
                    // 외교 상태 변경
                    if (!updatedChar.militaryData) updatedChar.militaryData = { rank: MilitaryRank.PVT, enlistedDate: character.currentDate || '2026-01-01', merit: 0, completedMissions: 0 };
                    if (!updatedChar.militaryData.diplomacy) updatedChar.militaryData.diplomacy = {};
                    updatedChar.militaryData.diplomacy[targetNation] = {
                        status: DiplomaticStatus.ALLIANCE,
                        tension: 0,
                        occupation: 100,
                        lastEvent: '쿠데타 성공으로 새로운 국왕이 등극했습니다.'
                    };
            
                    addToLog(`[혁명 성공] ${targetNation}의 정권을 장악했습니다! 이제 당신이 이 나라의 새로운 국왕입니다.`);
                    addMemory(updatedChar, `${targetNation} 쿠데타 성공 및 국왕 등극`);
            
                    setResultModalData({
                        type: 'levelup',
                        title: '쿠데타 성공 - 왕의 등극',
                        message: `${targetNation}의 구체제를 무너뜨리고 새로운 왕조를 열었습니다.\n이제 나라의 모든 권력이 당신의 손안에 있습니다.`,
                        items: [
                            { label: '새로운 직업', after: '국왕 (King)' },
                            { label: '국가 상태', after: '완전 장악' }
                        ]
                    });
                    playerUpdated = true;
                }
             }

             const currentNation = updatedChar.currentLocation?.nation;
             if (currentNation && updatedChar.militaryData?.diplomacy?.[currentNation]?.status === DiplomaticStatus.WAR) {
                 const rel = updatedChar.militaryData.diplomacy[currentNation];
                 const leaderDefeated = updatedEnemies.some(e => e.name.includes('[국가 지도자]') && e.hp <= 0);

                 if (leaderDefeated) {
                     rel.status = DiplomaticStatus.VASSAL_OWNER;
                     rel.occupation = 100;
                     rel.tension = 0;
                     rel.vassalYearsRemaining = VASSAL_DURATION_YEARS;
                     rel.vassalStartDate = updatedChar.currentDate; 
                     rel.vassalEndDate = addDays(updatedChar.currentDate || '2000-01-01', 1825);
                     rel.lastEvent = `지도복. 우리 측의 완전한 승리로 기록됩니다.`;
                     
                     addToLog(`[긴급 타전] 대첩! ${currentNation}의 지도자가 패배를 인정하고 항복을 선언했습니다. 해당 국가는 이제 우리의 속국이 되었습니다.`);
                     addMemory(updatedChar, `${currentNation} 정벌 및 속국화 성공`);

                     setResultModalData({
                         type: 'levelup',
                         title: '국가 정벌 성공 (Vassalized)',
                         message: `${currentNation}의 지도자를 굴복시키고 전쟁에서 완전히 승리했습니다!\n이제 해당 국가는 5년간 우리의 지배를 받으며 조공을 바칠 것입니다.`,
                         items: [
                             { label: '대상 국가', after: currentNation },
                             { label: '외교 상태', before: '전쟁', after: '종주국 (Owner)' },
                             { label: '지배 기간', after: `${VASSAL_DURATION_YEARS}년` }
                         ]
                     });
                 } else {
                     let occGain = 1; 
                     const commanderInfo = getCommanderInfo();
                     if (commanderInfo) {
                         const rIdx = commanderInfo.rankIdx;
                         if (rIdx >= MILITARY_RANK_ORDER.indexOf(MilitaryRank.BG)) occGain = 10; 
                         else if (rIdx >= MILITARY_RANK_ORDER.indexOf(MilitaryRank.MAJ)) occGain = 5; 
                         else if (rIdx >= MILITARY_RANK_ORDER.indexOf(MilitaryRank.SLT)) occGain = 3; 
                         else if (rIdx >= MILITARY_RANK_ORDER.indexOf(MilitaryRank.SSG)) occGain = 2; 
                     }

                     rel.occupation = Math.min(100, (rel.occupation || 0) + occGain);
                     
                     // 즉시 속국 전환 체크 (승리 시)
                     const transitionedRel = checkVassalTransition(rel, updatedChar.currentDate);
                     updatedChar.militaryData!.diplomacy![currentNation] = transitionedRel;

                     // 전쟁 승전 시 공훈 및 명성 상승
                     const meritGain = 150;
                     const repGain = 100;
                     if (updatedChar.militaryData) {
                         updatedChar.militaryData.merit = (updatedChar.militaryData.merit || 0) + meritGain;
                     }
                     if (!updatedChar.mercenaryData) {
                         updatedChar.mercenaryData = { rank: MercenaryRank.F, registeredDate: updatedChar.currentDate || '2000-01-01', completedQuests: 0, reputation: 0, guildId: 'None', isGroupLeader: false, activeQuests: [], availableQuests: [] };
                     }
                     updatedChar.mercenaryData.reputation = (updatedChar.mercenaryData.reputation || 0) + repGain;

                     const updateWarComp = (c: Companion) => {
                         if (c.isDead) return c;
                         if (c.job === JobType.SOLDIER) return { ...c, merit: (c.merit || 0) + meritGain, currentExp: (c.currentExp || 0) + 500 };
                         return { ...c, reputation: (c.reputation || 0) + repGain, currentExp: (c.currentExp || 0) + 500 };
                     };
                     updatedChar.companions = updatedChar.companions.map(updateWarComp);
                     if (updatedChar.inactiveCompanions) {
                         updatedChar.inactiveCompanions = updatedChar.inactiveCompanions.map(updateWarComp);
                     }

                     addToLog(`[전보] 승전보! ${currentNation} 전선 점유율 ${occGain}% 상승! (공적 +${meritGain}, 명성 +${repGain})`);
                     
                     if (combatState.type === 'war_defend') {
                         const invadedNation = actionText.split(': ')[1]?.trim();
                         updatedChar.militaryData.pendingInvasions = updatedChar.militaryData.pendingInvasions?.filter(n => n !== invadedNation);
                     }
                 }
             }
        }

        if (updatedChar.stats.hp <= 0) { 
            nextSceneType = 'normal'; 
            updatedCombatState.isEnded = true; 

            if (combatState.type === 'divine_invasion') {
                const targetNationName = (updatedCombatState as any).sourceId;
                updatedChar.infamy = (updatedChar.infamy || 0) + 100;
                const templeKey = `${character.currentLocation?.nation}_${character.currentLocation?.city}`;
                if (updatedChar.base?.templePersonnel?.[templeKey]) {
                    updatedChar.base.templePersonnel[templeKey].majesty = Math.max(0, (updatedChar.base.templePersonnel[templeKey].majesty || 0) - 2000);
                }
                setResultModalData({
                    type: 'failure',
                    title: '침략 실패',
                    message: `신의 이름으로 감행한 ${targetNationName} 침략이 실패로 돌아갔습니다.\n성전의 위엄이 실추되고 당신의 악명만 높아졌습니다.`,
                    items: [
                        { label: '악명도', after: '+100' },
                        { label: '위엄도', after: '-2000' }
                    ]
                });
                playerUpdated = true;
            }

            if (combatState.type === 'wanted_battle') {
                const escapeRoll = Math.random();
                if (escapeRoll < 0.02) { 
                    updatedChar.stats.hp = 1;
                    updatedChar.statusEffects = [];
                    finalNarrative = `[시스템] 패배했지만, 대원들의 희생과 당신의 초인적인 생존 본능으로 적의 포위망을 뚫고 기적적으로 탈출했습니다!\n\n(체력 1로 복귀했습니다. 당분간 몸을 사리십시오.)`;
                    addMemory(updatedChar, `토벌대와의 전투 중 패배했으나 기적적으로 탈출함`);
                    setResultModalData({
                        type: 'success',
                        title: '기적적인 탈출!',
                        message: '압도적인 적의 공세 속에서 구사일생으로 도망쳤습니다.',
                        items: [{ label: '탈출 확률', after: '2% (기적)' }, { label: '상태', after: 'HP 1' }]
                    });
                } else {
                    const currentInfamy = character.infamy || 0;
                    const jailDays = currentInfamy * 40;
                    const years = Math.floor(jailDays / 365);
                    const months = Math.floor((jailDays % 365) / 30);
                    const remainingDays = jailDays % 30;

                    const releaseDate = addDays(character.currentDate || START_DATE, jailDays);
                    
                    updatedChar.currentDate = releaseDate;
                    updatedChar.infamy = 0; 
                    updatedChar.stats.hp = updatedChar.stats.maxHp;
                    updatedChar.stats.mp = updatedChar.stats.maxMp;
                    updatedChar.statusEffects = [];
                    
                    updatedCompanions = updatedCompanions.map(c => ({
                        ...c,
                        stats: { ...c.stats, hp: c.stats.maxHp, mp: c.stats.maxMp },
                        statusEffects: []
                    }));

                    finalNarrative = `[시스템] 패배 후 체포되었습니다. 당신의 악행에 대한 대가로 감옥에서 ${jailDays}일(${years}년 ${months}개월 ${remainingDays}일) 동안 복역했습니다.\n\n[출소] ${formatDate(releaseDate)}, 마침내 자유의 몸이 되었습니다. 세상은 당신을 잊었지만, 당신의 투지는 아직 살아있습니다.`;
                    addMemory(updatedChar, `${jailDays}일간의 투옥 생활 후 출소함`);

                    setResultModalData({
                        type: 'destroy',
                        title: '투옥 및 강제 노역',
                        message: `체포되어 장기간 감옥에 수감되었습니다.\n형기를 마치고 나오니 ${jailDays}일의 세월이 흘러 있었습니다.`,
                        items: [
                            { label: '수감 기간', after: `${years}년 ${months}개월 ${remainingDays}일` },
                            { label: '출소일', after: releaseDate },
                            { label: '악명도', before: currentInfamy, after: '0 (세탈됨)' }
                        ]
                    });
                }
            } else {
                if (!finalNarrative.includes("쓰러졌")) { 
                    finalNarrative += "\n\n(체력이 다하여 의식을 잃고 쓰러졌습니다... 전투 패배.)"; 
                }
                // [NEW] 일반/던전 전투 패배 시 결과 모달 표시
                if (combatState.type === 'normal' || combatState.type === 'dungeon') {
                    setResultModalData({
                        type: 'failure',
                        title: '전투 패배',
                        message: '체력이 모두 소진되어 전투에서 패배했습니다.\n의식을 잃고 쓰러진 당신을 누군가 안전한 곳으로 옮겨주었습니다.',
                        items: [
                            { label: '전투 결과', after: '패배' },
                            { label: '현재 상태', after: '의식 불명' }
                        ]
                    });
                }
            }

            if (combatState.type === 'Coup') {
                const jailDays = 3650; // 10년 투옥
                const releaseDate = addDays(character.currentDate || START_DATE, jailDays);
                
                updatedChar.currentDate = releaseDate;
                updatedChar.stats.hp = updatedChar.stats.maxHp;
                updatedChar.stats.mp = updatedChar.stats.maxMp;
                updatedChar.statusEffects = [];
                
                if (updatedChar.mercenaryData) updatedChar.mercenaryData.reputation = 0;
                if (updatedChar.militaryData) updatedChar.militaryData.merit = 0;
            
                setResultModalData({
                    type: 'destroy',
                    title: '쿠데타 실패 - 대역죄인',
                    message: `반란에 실패하여 대역죄인으로 몰렸습니다.\n지하 감옥에서 10년의 세월을 보낸 뒤에야 간신히 풀려날 수 있었습니다.`,
                    items: [
                        { label: '수감 기간', after: '10년' },
                        { label: '출소일', after: releaseDate },
                        { label: '명성/공적', after: '몰수 (0)' }
                    ]
                });
                playerUpdated = true;
            }

            if (combatState.type === 'temple_defense') {
                const targetCity = (updatedCombatState as any).targetCity;
                const targetNation = (updatedCombatState as any).targetNation || findNationByCityLocal(targetCity);
                const templeKey = `${targetNation}_${targetCity}`;
                
                if (!updatedChar.base) updatedChar.base = { ...INITIAL_BASE };
                if (!updatedChar.base.templePersonnel) updatedChar.base.templePersonnel = {};
                if (!updatedChar.base.templePersonnel[templeKey]) {
                    updatedChar.base.templePersonnel[templeKey] = { knightIds: [], butlerIds: [], maidIds: [], majesty: 0 };
                }

                const tp = updatedChar.base.templePersonnel[templeKey];
                tp.majesty = Math.max(0, (tp.majesty || 0) - 500);
                
                if (tp.majesty <= 0 && isMessengerJob(updatedChar.job)) {
                    addToLog(`[성전 함락] '${targetCity}'의 위엄이 바닥에 떨어졌습니다. 신께서 당신에게 부여한 사자의 직함을 거두셨습니다.`);
                    
                    const demote = (m: any) => {
                        const jobs = [
                            JobType.SOLAR_MESSENGER, JobType.FIRE_MESSENGER, JobType.RADIANT_MESSENGER,
                            JobType.MOONLIGHT_MESSENGER, JobType.ELECTRIC_MESSENGER, JobType.EARTH_MESSENGER,
                            JobType.GALE_MESSENGER, JobType.ICE_MESSENGER, JobType.SEA_MESSENGER,
                            JobType.STEEL_MESSENGER, JobType.DARK_MESSENGER, JobType.NATURE_MESSENGER,
                            JobType.VOID_MESSENGER
                        ];
                        if (m.job && jobs.includes(m.job)) {
                            m.job = JobType.UNEMPLOYED;
                            m.classTier = ClassTier.NONE;
                        }
                    };
                    
                    demote(updatedChar);
                    updatedCompanions.forEach(demote);
                    addMemory(updatedChar, `${targetCity} 성전 함락 및 사자 직위 박탈`);
                } else {
                    addToLog(`[성전 패전] 방어에 실패하여 '${targetCity}'의 위엄도가 500 하락했습니다. (현재: ${tp.majesty})`);
                }
            }

            if (combatState.type === 'tournament' && updatedChar.stats.hp <= 0 && updatedChar.schoolData?.currentTournament) {
                updatedChar.schoolData.currentTournament.isActive = false; 
                finalNarrative += "\n\n[시스템] 패배하여 토너먼트에서 탈락했습니다.";
                playerUpdated = true;
            }
            if (combatState.type === 'arena' && updatedChar.stats.hp <= 0 && updatedChar.mercenaryData?.arenaState) {
                updatedChar.mercenaryData.arenaState.isEliminated = true;
                finalNarrative += "\n\n[시스템] 패배하여 그랜드 아레나 토너먼트에서 탈락했습니다.";
                playerUpdated = true;
            }
            if (combatState.type === 'transcendent_arena' && updatedChar.stats.hp <= 0 && updatedChar.transcendentArenaState) {
                updatedChar.transcendentArenaState = {
                    ...updatedChar.transcendentArenaState,
                    isEliminated: true
                };
                finalNarrative += "\n\n[시스템] 패배하여 이번 달 초월 그랜드 아레나 시즌에서 탈락했습니다.";
                playerUpdated = true;
            }

            // [NEW] 전쟁(공격/방어) 패배 시 점유율 하락 및 속국 전환 판정
            const currentNationOnDefeat = updatedChar.currentLocation?.nation;
            if (currentNationOnDefeat && (combatState.type === 'war_raid' || combatState.type === 'war_defend')) {
                if (updatedChar.militaryData?.diplomacy?.[currentNationOnDefeat]) {
                    const rel = updatedChar.militaryData.diplomacy[currentNationOnDefeat];
                    rel.occupation = Math.max(-100, (rel.occupation || 0) - 10);
                    
                    // 즉시 속국 전환 체크
                    const transitionedRel = checkVassalTransition(rel, updatedChar.currentDate);
                    updatedChar.militaryData.diplomacy[currentNationOnDefeat] = transitionedRel;

                    if (transitionedRel.status === DiplomaticStatus.VASSAL_SUBJECT) {
                        setResultModalData({
                            type: 'destroy',
                            title: '패전 및 속국 전락',
                            message: `적군에게 완전히 패배하여 전선이 붕괴되었습니다.\n이제 조국은 ${currentNationOnDefeat}의 지배 아래 놓이게 되었습니다.`,
                            items: [
                                { label: '전선 점유율', after: '-100%' },
                                { label: '국가 상태', after: '속국 (Subject)' }
                            ]
                        });
                        playerUpdated = true;
                    }
                }
            }
        }
        

        if (nextSceneType === 'combat') { 
            const allEnemiesDeadCheck = updatedEnemies.length > 0 && updatedEnemies.every(e => e.hp <= 0); 
            if (allEnemiesDeadCheck) { 
                nextSceneType = 'normal'; 
                updatedCombatState.isEnded = true; 
            } else { 
                updatedCombatState = { ...updatedCombatState, enemies: updatedEnemies }; 
            } 
            setCombatState(updatedCombatState); 
            timeAdvancedChar = { ...updatedChar, companions: updatedCompanions }; 
        } 
        else if (nextSceneType === 'normal') { 
            // [FIX] 전투 종료 시 마나 쉴드 및 디버프 상태 효과 제거, 모든 비약/이로운 버프(경험치, 드롭률, 무기숙련도, 스킬숙련도 등)는 보존
            const clearCombatStatus = (entity: any) => {
                if (entity.statusEffects) {
                    // 보존 대상 버프 (지속시간이 남은 비약 및 이로운 버프 효과)
                    const isPreservedBuff = (e: any) => {
                        const effectText = `${e?.name || ''} ${e?.effect || ''} ${e?.description || ''}`.toUpperCase();
                        return effectText.includes('EXP') || effectText.includes('경험치') ||
                               effectText.includes('DROP') || effectText.includes('드롭') || effectText.includes('전리품') ||
                               effectText.includes('WEAPONMASTERY') || effectText.includes('무기숙련') ||
                               effectText.includes('SKILLMASTERY') || effectText.includes('스킬숙련') ||
                               effectText.includes('비약') ||
                               (typeof e.duration === 'number' && e.duration > 0 && !['마나 쉴드', '빙결', '감전', '속박', '혼란', '기절', '침묵', SHINRYOKU_BREAK_STATUS_NAME].includes(e.name));
                    };

                    // 전투 전용 상태 효과 (전투 종료 시 삭제 대상)
                    const isCombatOnly = (e: any) => {
                        return e.name === '마나 쉴드' || 
                               e.name === '마나 쉴드 (패시브)' ||
                                ['빙결', '감전', '속박', '혼란', '기절', '침묵', SHINRYOKU_BREAK_STATUS_NAME].includes(e.name);
                    };

                    entity.statusEffects = entity.statusEffects.filter((e: any) => {
                        if (isPreservedBuff(e)) return true; // 무조건 보존
                        if (isCombatOnly(e)) return false; // 삭제
                        return true; // 그 외 일반 버프 보존
                    });
                }
                if (entity) {
                    entity.breakGauge = undefined;
                    entity.maxBreakGauge = undefined;
                }
            };
            clearCombatStatus(updatedChar);
            updatedCompanions.forEach(clearCombatStatus);

            setCombatState({ enemies: [], turn: 0, log: [], isEnded: true }); 
            timeAdvancedChar = { ...updatedChar, companions: updatedCompanions }; 
        }
        
        setSceneType(nextSceneType); setMessages((prev) => [...prev, { role: 'ai', text: finalNarrative }]); setChoices(response.choices);
        
        if (response.characterUpdate) {
            setCharacterSafe(prev => {
                const update = response.characterUpdate || {};
                
                const finalNextDate = addDays(prev.currentDate || START_DATE, daysPassed);
                const nextYearForAge = getYear(finalNextDate);
                const finalAgeForState = calculateAgeFromYear(prev.birthYear || 2000, nextYearForAge);

                const isBuffEffect = (e: any) => {
                    const text = `${e?.name || ''} ${e?.effect || ''} ${e?.description || ''}`.toUpperCase();
                    return text.includes('비약') || text.includes('경험치') || text.includes('EXP') ||
                           text.includes('드롭') || text.includes('DROP') || text.includes('전리품') ||
                           text.includes('무기숙련') || text.includes('WEAPONMASTERY') ||
                           text.includes('스킬숙련') || text.includes('SKILLMASTERY') ||
                           text.includes('성장') || text.includes('수련') || text.includes('축복') || text.includes('버프') || text.includes('배') ||
                           (e?.duration !== undefined && e?.duration > 0 && !['마나 쉴드', '빙결', '감전', '속박', '혼란', '기절', '침묵', SHINRYOKU_BREAK_STATUS_NAME].includes(e?.name));
                };

                const activeBuffs = isRestAction ? [] : [
                    ...(prev.statusEffects || []),
                    ...(updatedChar.statusEffects || [])
                ].filter(isBuffEffect);

                let newStatusEffects = isRestAction ? [] : [...(updatedChar.statusEffects || prev.statusEffects || [])];
                
                if (!isRestAction && update.statusEffects) {
                    update.statusEffects.forEach((ue: any) => {
                        if (!newStatusEffects.some((m: any) => m.name === ue.name || m.effect === ue.effect)) {
                            newStatusEffects.push(ue);
                        }
                    });
                }
                
                if (!isRestAction) {
                    activeBuffs.forEach((eb: any) => {
                        if (!newStatusEffects.some((m: any) => m.name === eb.name || m.effect === eb.effect)) {
                            newStatusEffects.push(eb);
                        }
                    });
                }
                
                let newMoney = prev.money; 
                if (playerUpdated || goldUpdated) {
                    newMoney = updatedChar.money; 
                } else if (update.money !== undefined) {
                    newMoney = update.money;
                }
                
                const incomingStats = { ...prev.stats, ...(update.stats || {}) };
                if (playerUpdated || nextSceneType === 'combat') { 
                    incomingStats.hp = updatedChar.stats.hp; 
                    incomingStats.mp = updatedChar.stats.mp; 
                } else if (isRestAction) { 
                    const { finalStats: fStats } = calculateFinalStats(prev);
                    incomingStats.hp = fStats.maxHp; 
                    incomingStats.mp = fStats.maxMp; 
                }
                
                let newSkills = [...prev.skills]; 
                if (update.skills && update.skills.length > 0) { 
                    update.skills.forEach(newSkill => { 
                        const idx = newSkills.findIndex(s => s.name === newSkill.name); 
                        if (idx >= 0) { newSkills[idx] = { ...newSkills[idx], ...newSkill }; } 
                        else { newSkills.push(newSkill); } 
                    }); 
                } else if (playerUpdated || nextSceneType === 'combat') { 
                    newSkills = updatedChar.skills; 
                }
                
                // [IMPORTANT] Ensure companion names, inactive companion names, social network names, and player name are protected against AI hallucination
                const sanitizedCompanions = updatedCompanions.map(c => {
                    const originalComp = prev.companions.find(p => p.id === c.id);
                    const name = originalComp ? originalComp.name : c.name;
                    return {
                        ...c,
                        name,
                        statusEffects: isRestAction ? [] : (c.statusEffects || [])
                    };
                });

                const rawInactive = updatedChar.inactiveCompanions || prev.inactiveCompanions || [];
                const sanitizedInactiveCompanions = rawInactive.map(c => {
                    const originalComp = prev.inactiveCompanions?.find(p => p.id === c.id) || prev.companions.find(p => p.id === c.id);
                    if (originalComp) {
                        return { ...c, name: originalComp.name };
                    }
                    return c;
                });

                const rawSocial = updatedChar.socialNetwork || prev.socialNetwork || [];
                const sanitizedSocialNetwork = rawSocial.map(s => {
                    const originalSocial = prev.socialNetwork?.find(p => p.id === s.id);
                    if (originalSocial) {
                        return { ...s, name: originalSocial.name };
                    }
                    return s;
                });

                const preLevelUpChar: Character = { 
                    ...prev, 
                    ...update, 
                    name: prev.name,
                    money: newMoney, 
                    currentExp: playerUpdated ? updatedChar.currentExp : (update.currentExp !== undefined ? update.currentExp : prev.currentExp), 
                    currentDate: finalNextDate, 
                    age: finalAgeForState, 
                    stats: incomingStats, 
                    statusEffects: newStatusEffects, 
                    skills: newSkills, 
                    bondSkills: updatedChar.bondSkills || prev.bondSkills,
                    companions: sanitizedCompanions, 
                    inactiveCompanions: sanitizedInactiveCompanions,
                    socialNetwork: sanitizedSocialNetwork,
                    inventory: updatedChar.inventory,
                    weaponMastery: updatedChar.weaponMastery, 
                    infamy: updatedChar.infamy !== undefined ? updatedChar.infamy : (update.infamy !== undefined ? update.infamy : prev.infamy),
                    schoolData: updatedChar.schoolData, 
                    lastAuctionDate: updatedChar.lastAuctionDate,
                    mercenaryData: updatedChar.mercenaryData || prev.mercenaryData, 
                    job: updatedChar.job || prev.job, 
                    militaryRank: updatedChar.militaryRank || prev.militaryRank,
                    militaryData: updatedChar.militaryData || prev.militaryData, 
                    pendingDefenseEvent: preSendState.pendingDefenseEvent,
                    wantedClearanceCity: updatedChar.wantedClearanceCity,
                    
                    // [IMPORTANT] Use local state's divineRelations to prevent AI overwrite
                    divineRelations: timeAdvancedChar.divineRelations,
                    templeDiplomacy: updatedChar.templeDiplomacy,
                    dungeonProgress: updatedChar.dungeonProgress !== undefined
                        ? JSON.parse(JSON.stringify(updatedChar.dungeonProgress))
                        : (update.dungeonProgress || prev.dungeonProgress),
                    
                    memories: updatedChar.memories, 
                    base: (prev.base || update.base) ? {
                        ...INITIAL_BASE,
                        ...(prev.base || {}),
                        ...(update.base || {})
                    } : undefined
                };

                // [NEW] AI 응답 후 최종 상태 정밀 보정 (날짜 점프 대응)
                const { updatedChar: finalCalibratedChar, events: extraEvents } = updateNationalDiplomacy(preLevelUpChar, 0);
                
                if (extraEvents.length > 0) {
                    setTimeout(() => {
                        extraEvents.forEach(evt => addToLog(evt));
                    }, 500);
                }

                return finalCalibratedChar;
            });
        } else { 
             setCharacterSafe(prev => {
                const finalNextDate = addDays(prev.currentDate || START_DATE, daysPassed);
                const nextYearForAge = getYear(finalNextDate);
                const finalAgeForState = calculateAgeFromYear(prev.birthYear || 2000, nextYearForAge);
                
                const currentBaseStats = { ...prev.stats };
                if (isRestAction) {
                    const { finalStats: fStats } = calculateFinalStats(prev);
                    currentBaseStats.hp = fStats.maxHp;
                    currentBaseStats.mp = fStats.maxMp;
                }

                const postChar = { 
                    ...prev, 
                    currentDate: finalNextDate, 
                    age: finalAgeForState, 
                    companions: isRestAction
                        ? updatedCompanions.map(c => {
                            const { finalStats: cStats } = calculateFinalStats(c);
                            return { ...c, stats: { ...c.stats, hp: cStats.maxHp, mp: cStats.maxMp }, statusEffects: [] };
                          })
                        : updatedCompanions, 
                    stats: currentBaseStats,
                    weaponMastery: updatedChar.weaponMastery, 
                    currentExp: updatedChar.currentExp, 
                    money: updatedChar.money, 
                    skills: updatedChar.skills, 
                    bondSkills: updatedChar.bondSkills || prev.bondSkills,
                    inventory: updatedChar.inventory, 
                    statusEffects: isRestAction ? [] : (updatedChar.statusEffects && updatedChar.statusEffects.length > 0 ? updatedChar.statusEffects : (prev.statusEffects || [])), 
                    infamy: updatedChar.infamy, 
                    schoolData: updatedChar.schoolData, 
                    lastAuctionDate: updatedChar.lastAuctionDate, 
                    base: updatedChar.base, 
                    job: updatedChar.job, 
                    militaryRank: updatedChar.militaryRank, 
                    militaryData: updatedChar.militaryData, 
                    pendingDefenseEvent: preSendState.pendingDefenseEvent, 
                    wantedClearanceCity: updatedChar.wantedClearanceCity, 
                    memories: updatedChar.memories,
                    divineRelations: timeAdvancedChar.divineRelations,
                    templeDiplomacy: updatedChar.templeDiplomacy
                };

                // AI가 characterUpdate를 안 보냈더라도 날짜 변경에 따른 정산 수행
                const { updatedChar: finalCalibratedChar, events: extraEvents } = updateNationalDiplomacy(postChar, 0);
                if (extraEvents.length > 0) {
                    setTimeout(() => {
                        extraEvents.forEach(evt => addToLog(evt));
                    }, 500);
                }
                return finalCalibratedChar;
             });
        }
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
