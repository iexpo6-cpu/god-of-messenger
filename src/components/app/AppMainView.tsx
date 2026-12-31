/**
 * 게임 본 화면: 상시 퀘스트 트래커, 전투 화면 / 탐험(맵·도시·로그) 화면, 선택지 버튼.
 * App.tsx에서 JSX를 그대로 옮긴 컴포넌트다. 필요한 상태·함수는 같은 이름의 props로 받는다.
 */
import { mergeSeenBossForms } from '../../services/bossFormSeen';
import QuestTracker from '../QuestTracker';
import { retreatToOutskirtsHub } from '../../utils/outskirtsEvents';
import React, { Suspense } from 'react';
import SceneLoadingFallback from '../SceneLoadingFallback';
import { CityMapBoard, IsolatedCombatContainer } from '../modals/lazyModals';
import { createInitialParticipantStates } from '../../hooks/useGame';
import { BattleRole, Character, type CombatState, Companion, type Enemy, Item, type Location, Skill, Stats } from '../../types';
import { addMasteryExp, calculateFinalStats, calculateInventorySize, calculateRewardBonuses, capEarlyMonsterExp, generateLoot, getCharacterMaxLevel, getMonsterMaxLevel, getRequiredExp, getSkillMasteryMultiplier, getStatPointsPerLevel, getWeaponMasteryMultiplier, getWeaponTypeFromItem, processSkillLevelUp } from '../../utils';
import { processCombatStyleKillProgress } from '../../utils/combatStyleUtils';
import { processAutomaticGrowth } from '../../services/companionGrowthService';
import { updateBondSkillMastery } from '../../services/combatUtils';
import { tickPostCombatStatusEffects } from '../../services/bg3CombatSyncBridge';
import { MountCombatService } from '../../services/mountCombatService';
import { resolvePostCombatEvents } from '../../services/combatPostResolutionService';
import TranscendentArenaModal from '../TranscendentArenaModal';
import AbyssTowerModal from '../AbyssTowerModal';
import { motion } from 'framer-motion';
import { Mail, Trash2, X } from 'lucide-react';
import GameLog from '../GameLog';
import { type ResultData } from '../ActionResultModal';
import { type SuddenEventData } from '../../services/suddenEventService';
import type { TournamentPostMatchData } from '../../types';
import type { Message } from '../../hooks/useGame';

export interface AppMainViewProps {
  character: Character;
  handleToggleTrack: (questId: string) => void;
  sceneType: "creation" | "normal" | "combat" | "levelup";
  setGuideOracle: React.Dispatch<React.SetStateAction<{ dialogueId?: string; }>>;
  combatState: CombatState;
  handleActionWithTime: (actionText: string, ...rest: any[]) => Promise<any>;
  isLoading: boolean;
  messages: Message[];
  handleUpdateCharacter: (newChar: Character, logMsg?: string | string[], dailyReport?: any) => void;
  addToLog: (text: string) => void;
  setResultModalData: React.Dispatch<React.SetStateAction<ResultData>>;
  setPendingTempleConquest: React.Dispatch<any>;
  setPendingTournamentPostMatch: React.Dispatch<React.SetStateAction<TournamentPostMatchData>>;
  setPendingRelationResolution: React.Dispatch<React.SetStateAction<{ targetId: string; enemy: Enemy; }>>;
  setIsDungeonOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setCharacter: (update: React.SetStateAction<Character>) => void;
  setCombatState: (action: React.SetStateAction<CombatState>) => void;
  combatEndedAtRef: React.RefObject<number>;
  setIsMobileMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setRequestedCharPanel: React.Dispatch<React.SetStateAction<{ panel: "stats" | "equip" | "inventory" | "companion"; nonce: number; }>>;
  setIsInventoryModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsSkillBookOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setSceneType: React.Dispatch<React.SetStateAction<"creation" | "normal" | "combat" | "levelup">>;
  setCombatResultData: React.Dispatch<any>;
  isTranscendentArenaOpen: boolean;
  setIsTranscendentArenaOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleBattleTrigger: (enemy: Enemy | Enemy[], combatType?: CombatState["type"], defenseSource?: string, targetCity?: string, targetNation?: string, rebelRankIdx?: number) => void;
  isAbyssTowerOpen: boolean;
  setIsAbyssTowerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isDungeonOpen: boolean;
  isMapOpen: boolean;
  isCityOpen: boolean;
  combatResultData: any;
  resultModalData: ResultData;
  activeSuddenEvent: SuddenEventData;
  setCityInitialConfig: React.Dispatch<React.SetStateAction<{ district?: any; openHuntMap?: boolean; initialBandId?: string; openInstantDungeonId?: string; }>>;
  setIsCityOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setMapMode: React.Dispatch<React.SetStateAction<"travel" | "relocate">>;
  setIsMapOpen: React.Dispatch<React.SetStateAction<boolean>>;
  activeMapZone: "city" | "base";
  setActiveMapZone: React.Dispatch<React.SetStateAction<"city" | "base">>;
  setTrainingInitialTab: React.Dispatch<React.SetStateAction<"exp" | "stat" | "mastery" | "trainer">>;
  setIsTrainingModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsTrainingStyleOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsTacticalTrainingOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setBaseInitialSubModal: React.Dispatch<React.SetStateAction<{ type: string; instanceId?: string; }>>;
  setIsBaseModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsElfCityOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsDemonCityOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsBeastCityOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setSelectedCompanionId: React.Dispatch<React.SetStateAction<string>>;
  handleTravel: (destination: Location, cost: number, days: number, totalMinutes?: number, options?: { skipLoadingAndMonsterAmbush?: boolean; alreadyInAmbushBattle?: boolean; }) => void;
  isLogChatOpen: boolean;
  setIsMailboxOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleClearLogs: () => void;
  setIsLogChatOpen: React.Dispatch<React.SetStateAction<boolean>>;
  choices: string[];
  handleAction: (actionText: string, mpCost?: number, stateOverride?: Character) => Promise<any>;
}

const AppMainView: React.FC<AppMainViewProps> = (props) => {
  const {
    character, handleToggleTrack, sceneType, setGuideOracle, combatState, handleActionWithTime,
    isLoading, messages, handleUpdateCharacter, addToLog, setResultModalData, setPendingTempleConquest,
    setPendingTournamentPostMatch, setPendingRelationResolution, setIsDungeonOpen, setCharacter, setCombatState, combatEndedAtRef,
    setIsMobileMenuOpen, setRequestedCharPanel, setIsInventoryModalOpen, setIsSkillBookOpen, setSceneType, setCombatResultData,
    isTranscendentArenaOpen, setIsTranscendentArenaOpen, handleBattleTrigger, isAbyssTowerOpen, setIsAbyssTowerOpen, isDungeonOpen,
    isMapOpen, isCityOpen, combatResultData, resultModalData, activeSuddenEvent, setCityInitialConfig,
    setIsCityOpen, setMapMode, setIsMapOpen, activeMapZone, setActiveMapZone, setTrainingInitialTab,
    setIsTrainingModalOpen, setIsTrainingStyleOpen, setIsTacticalTrainingOpen, setBaseInitialSubModal, setIsBaseModalOpen, setIsElfCityOpen,
    setIsDemonCityOpen, setIsBeastCityOpen, setSelectedCompanionId, handleTravel, isLogChatOpen, setIsMailboxOpen,
    handleClearLogs, setIsLogChatOpen, choices, handleAction,
  } = props;
  return (
    <>
                    {/* [상시 퀘스트 트래커] 전투 중(combat)이나 도시 시설(CityInterface) 진입 시에도 최상단 플로팅으로 상시 표시 */}
                    <QuestTracker character={character} onToggleTrack={handleToggleTrack} isCombat={sceneType === 'combat'} onOpenOracle={() => setGuideOracle({})} />
                    {sceneType === 'combat' ? (
                        <Suspense fallback={<SceneLoadingFallback mode="combat" title="전투 전장 진입 중..." fullScreen={false} />}>
                            <IsolatedCombatContainer 
                                combatState={combatState} 
                                player={character} 
                                onAction={handleActionWithTime} 
                                isLoading={isLoading} 
                                narrative={messages[messages.length - 1]?.role === 'ai' ? messages[messages.length - 1].text : undefined} 
                                onUpdateCharacter={handleUpdateCharacter} 
                                onResolveSrpgCombat={(srpgResult) => {
                                    const defeated = combatState.enemies || [];
                                    const initialStates = createInitialParticipantStates(character);
                                    // 전투 중 마신 비약(경험치/골드 비약 등)까지 포함하여 배율(expMultiplier/goldMultiplier) 100% 반영!
                                    const charForRewardCalc: Character = {
                                        ...character,
                                        statusEffects: srpgResult.playerFinalStatusEffects ?? character.statusEffects
                                    };
                                    const rewardBonuses = calculateRewardBonuses(charForRewardCalc);
                                    const curRegion = character.currentLocation?.region || '';
                                    const isSpecialRealm = curRegion.includes('신계') || curRegion.includes('마계');
                                    const baseExpGain = srpgResult.isVictory
                                        ? defeated.reduce((acc, e) => {
                                              const lv = Math.max(1, e.level || 1);
                                              const isBossMob = Boolean((e as any).isBoss) || /\[BOSS\]|\[보스\]|\[신화\]/.test(e.name || '');
                                              const raw = (e as any).expReward || lv * (isBossMob ? 1800 : 180) * (isSpecialRealm ? 5 : 1);
                                              // 초반(100레벨 전)엔 한 마리로 여러 레벨이 오르지 않게 상한
                                              return acc + capEarlyMonsterExp(lv, Math.max(10, Math.round(raw)), isBossMob);
                                          }, 0)
                                        : 0;
                                    const baseGoldGain = srpgResult.isVictory
                                        ? defeated.reduce((acc, e) => {
                                              const lv = Math.max(1, e.level || 1);
                                              const isBossMob = Boolean((e as any).isBoss) || /\[BOSS\]|\[보스\]|\[신화\]/.test(e.name || '');
                                              // 몬스터 골드 보상은 기존(일반 레벨×320, 보스 레벨×3200, 최소 500)의 1/10
                                              const raw = (e as any).goldReward || lv * (isBossMob ? 320 : 32) * (isSpecialRealm ? 5 : 1);
                                              return acc + Math.max(50, Math.round(raw));
                                          }, 0)
                                        : 0;
                                    // BG3 전투 승리 경험치 배율 (기본 획득량의 1.2배)
                                    const BG3_VICTORY_EXP_RATE = 1.2;
                                    const suddenRewardMult = Math.max(1, Number((combatState as any).suddenRewardMultiplier || 1));
                                    const expGain = Math.round(
                                        baseExpGain *
                                            BG3_VICTORY_EXP_RATE *
                                            suddenRewardMult *
                                            (1 + (rewardBonuses?.expBonus || 0) / 100) *
                                            Math.max(1, rewardBonuses?.expMultiplier || 1)
                                    );
                                    const goldGain = Math.round(
                                        baseGoldGain *
                                            suddenRewardMult *
                                            (1 + (rewardBonuses?.goldBonus || 0) / 100) *
                                            Math.max(1, rewardBonuses?.goldMultiplier || 1)
                                    );
                                    // 처치 순간 전장에 수루룩 드롭 연출로 이미 굴려진 확정 전리품이 있으면 100% 그대로 지급 (가방 최대 용량 체크 포함!)
                                    const rawAccumulatedLoot: Item[] = srpgResult.isVictory
                                        ? Array.isArray(srpgResult.preRolledLoot) && srpgResult.preRolledLoot.length > 0
                                            ? srpgResult.preRolledLoot
                                            : defeated.flatMap(e => generateLoot(e, character.currentLocation?.nation, charForRewardCalc) || [])
                                        : [];
                                    const maxBagSize = calculateInventorySize(character.stats);
                                    const availableSlots = Math.max(0, maxBagSize - (character.inventory?.length || 0));
                                    const accumulatedLoot: Item[] = rawAccumulatedLoot.slice(0, availableSlots);

                                    const applyExpWithLevelUp = <T extends { level: number; currentExp: number; maxExp: number; stats: Stats; statPoints?: number }>(
                                        entity: T,
                                        gain: number,
                                        maxLevelCap: number
                                    ): { entity: T; leveledUp: boolean } => {
                                        if (gain <= 0) return { entity, leveledUp: false };
                                        let lvl = entity.level || 1;
                                        const effectiveMaxLv = Math.max(lvl, maxLevelCap || 100);
                                        let curExp = (entity.currentExp || 0) + gain;
                                        let reqExp = entity.maxExp || getRequiredExp(lvl);
                                        const nextStats = { ...entity.stats };
                                        let nextStatPoints = entity.statPoints || 0;
                                        let leveledUp = false;
                                        while (curExp >= reqExp && lvl < effectiveMaxLv) {
                                            curExp -= reqExp;
                                            lvl += 1;
                                            leveledUp = true;
                                            reqExp = getRequiredExp(lvl);
                                            nextStatPoints += getStatPointsPerLevel({ ...entity, level: lvl } as any);
                                            nextStats.maxHp = (nextStats.maxHp || 100) + 20;
                                            nextStats.maxMp = (nextStats.maxMp || 50) + 20;
                                        }
                                        if (lvl >= effectiveMaxLv) {
                                            curExp = Math.min(curExp, reqExp);
                                        }
                                        return {
                                            entity: { ...entity, level: lvl, currentExp: curExp, maxExp: reqExp, stats: nextStats, statPoints: nextStatPoints },
                                            leveledUp
                                        };
                                    };

                                    // SRPG(BG3) 전투 중 사용한 스킬 숙련도 & 장착 무기 숙련도 반영 (비약/장비 배율 + 인연 스킬 숙련도 포함)
                                    const applyCombatMastery = <T extends Character | Companion>(entity: T, actorKey: string): T => {
                                        let nextEntity: any = { ...entity };
                                        const usedSkillsMap = srpgResult.usedSkillsByUnit?.[actorKey] || {};
                                        const skillMult = Math.max(1, getSkillMasteryMultiplier(nextEntity));
                                        const wepMult = Math.max(1, getWeaponMasteryMultiplier(nextEntity));

                                        // 1. 스킬 숙련도 & 인연 스킬 숙련도 누적 (사용 1회당 +1 × 비약/장비 배율, 정규 processSkillLevelUp 적용)
                                        if (Object.keys(usedSkillsMap).length > 0) {
                                            const perUseGain = Math.max(1, Math.round((nextEntity.isPotentialLocked ? 2 : 1) * skillMult));
                                            if (Array.isArray(nextEntity.skills)) {
                                                nextEntity.skills = nextEntity.skills.map((sk: Skill) => {
                                                    const uses = usedSkillsMap[sk.name] || 0;
                                                    if (uses <= 0) return sk;
                                                    return { ...sk, currentMastery: (sk.currentMastery || 0) + uses * perUseGain };
                                                });
                                                processSkillLevelUp(nextEntity);
                                            }
                                            Object.entries(usedSkillsMap).forEach(([skName, uses]) => {
                                                for (let ui = 0; ui < uses; ui++) {
                                                    updateBondSkillMastery(nextEntity, skName);
                                                }
                                            });
                                        }

                                        // 2. 장착 무기 / 보조무기 숙련도 누적 (처치 적당 일반 +1 / 보스 +2 × 비약/장비 배율)
                                        if (srpgResult.isVictory && (nextEntity.stats?.hp || 0) > 0 && nextEntity.equipment) {
                                            const wepExpGain = defeated.reduce(
                                                (sum, en) => sum + ((en as any)?.isBoss ? 2 : 1),
                                                0
                                            );
                                            const finalWepGain = Math.max(1, Math.round(wepExpGain * wepMult));
                                            const mainWep = nextEntity.equipment.weapon || nextEntity.equipment.Weapon;
                                            const subWep = nextEntity.equipment.subWeapon || nextEntity.equipment.SubWeapon;
                                            if (mainWep) {
                                                const wType = getWeaponTypeFromItem(mainWep);
                                                if (wType) {
                                                    nextEntity = addMasteryExp(nextEntity, wType, finalWepGain).char;
                                                }
                                            }
                                            if (subWep) {
                                                const subType = getWeaponTypeFromItem(subWep);
                                                if (subType) {
                                                    nextEntity = addMasteryExp(nextEntity, subType, finalWepGain).char;
                                                }
                                            }
                                        }

                                        // 3. 역할 숙련도 실전 상승 (useGame.ts grantPartyRoleMastery 100% 동기화)
                                        const role = nextEntity.battleRole;
                                        if (role && role !== BattleRole.NONE && (nextEntity.stats?.hp || 0) > 0) {
                                            nextEntity.roleInactivityDays = { ...(nextEntity.roleInactivityDays || {}), [role]: 0 };
                                            if (srpgResult.isVictory) {
                                                const curProf = (nextEntity.roleProficiency || {})[role] || 0;
                                                if (curProf < 100) {
                                                    nextEntity.roleProficiency = {
                                                        ...(nextEntity.roleProficiency || {}),
                                                        [role]: Math.min(100, curProf + 1)
                                                    };
                                                }
                                            }
                                        }

                                        return nextEntity as T;
                                    };

                                    // [FIX] 기본 stats.maxHp가 아니라 calculateFinalStats()의 finalStats.maxHp/maxMp 기준으로 HP/MP 보존!
                                    const playerFinalCalc = calculateFinalStats(character).finalStats;
                                    const playerMaxHpFinal = Math.max(character.stats.maxHp || 100, playerFinalCalc.maxHp || 100);
                                    const playerMaxMpFinal = Math.max(character.stats.maxMp || 50, playerFinalCalc.maxMp || 50);

                                    const playerLvlRes = applyExpWithLevelUp(
                                        {
                                            ...character,
                                            money: (character.money || 0) + goldGain,
                                            inventory: [...(character.inventory || []), ...accumulatedLoot],
                                            statusEffects: tickPostCombatStatusEffects(
                                                srpgResult.playerFinalStatusEffects ?? character.statusEffects
                                            ),
                                            stats: {
                                                ...character.stats,
                                                hp: (!srpgResult.isVictory && !srpgResult.isRetreat)
                                                    ? 0
                                                    : Math.max(1, Math.min(playerMaxHpFinal, srpgResult.playerFinalHp)),
                                                mp: typeof srpgResult.playerFinalMp === 'number'
                                                    ? Math.max(0, Math.min(playerMaxMpFinal, srpgResult.playerFinalMp))
                                                    : character.stats.mp
                                            }
                                        },
                                        expGain,
                                        getCharacterMaxLevel(character, character.base)
                                    );
                                    let updatedPlayerBase = applyCombatMastery(playerLvlRes.entity, 'player');
                                    if (playerLvlRes.leveledUp) {
                                        const postLvlFinal = calculateFinalStats(updatedPlayerBase).finalStats;
                                        updatedPlayerBase = {
                                            ...updatedPlayerBase,
                                            stats: {
                                                ...updatedPlayerBase.stats,
                                                hp: Math.max(updatedPlayerBase.stats.hp, postLvlFinal.maxHp || updatedPlayerBase.stats.maxHp),
                                                mp: Math.max(updatedPlayerBase.stats.mp, postLvlFinal.maxMp || updatedPlayerBase.stats.maxMp)
                                            }
                                        };
                                    }

                                    let updatedChar: Character = {
                                        ...updatedPlayerBase,
                                        companions: (character.companions || []).map(c => {
                                            const cFinal = calculateFinalStats(c).finalStats;
                                            const cMaxHpFinal = Math.max(c.stats.maxHp || 100, cFinal.maxHp || 100);
                                            const cMaxMpFinal = Math.max(c.stats.maxMp || 50, cFinal.maxMp || 50);
                                            const finalHp = srpgResult.companionFinalHps[c.id];
                                            const finalMp = srpgResult.companionFinalMps?.[c.id];
                                            const withHp = {
                                                ...c,
                                                statusEffects: tickPostCombatStatusEffects(
                                                    srpgResult.companionFinalStatusEffects?.[c.id] ?? c.statusEffects
                                                ),
                                                stats: {
                                                    ...c.stats,
                                                    hp: typeof finalHp === 'number'
                                                        ? (srpgResult.isVictory || srpgResult.isRetreat)
                                                            ? Math.max(finalHp > 0 ? 1 : 0, Math.min(cMaxHpFinal, finalHp))
                                                            : Math.max(0, Math.min(cMaxHpFinal, finalHp))
                                                        : c.stats.hp,
                                                    mp: typeof finalMp === 'number' ? Math.max(0, Math.min(cMaxMpFinal, finalMp)) : c.stats.mp
                                                }
                                            };
                                            const compMaxLv = (c.isMonster || c.monsterData || c.race === '몬스터')
                                                ? getMonsterMaxLevel(c as any, character.base)
                                                : getCharacterMaxLevel(c, character.base);
                                            const cLvlRes = srpgResult.isVictory && (typeof finalHp !== 'number' || finalHp > 0)
                                                ? applyExpWithLevelUp(withHp, expGain, compMaxLv)
                                                : { entity: withHp, leveledUp: false };
                                            let nextComp = applyCombatMastery(cLvlRes.entity, c.id);
                                            if (cLvlRes.leveledUp) {
                                                const grownComp = processAutomaticGrowth(nextComp);
                                                nextComp = {
                                                    ...grownComp,
                                                    statusEffects: grownComp.statusEffects || nextComp.statusEffects || []
                                                };
                                                const postCompFinal = calculateFinalStats(nextComp).finalStats;
                                                nextComp = {
                                                    ...nextComp,
                                                    stats: {
                                                        ...nextComp.stats,
                                                        hp: Math.max(nextComp.stats.hp, postCompFinal.maxHp || nextComp.stats.maxHp),
                                                        mp: Math.max(nextComp.stats.mp, postCompFinal.maxMp || nextComp.stats.maxMp)
                                                    }
                                                };
                                            }
                                            return nextComp;
                                        })
                                    };

                                    // 4. 승리 시 도감(표준 스키마), 퀘스트/용병/군부 임무, 전투계열 숙련도, 탈것 경험치, 특수 컨텍스트 후속 훅 일괄 갱신
                                    let suddenEvent: any = null;
                                    if (srpgResult.isVictory) {
                                        // 4-1. 몬스터 도감 표준 스키마 등록 (encountered / defeatedCount)
                                        const nextBestiary: Record<string, any> = { ...(updatedChar.bestiary || {}) };
                                        defeated.forEach(en => {
                                            if (!en?.name) return;
                                            const cleanName = en.name
                                                .replace(/\[.*?\]/g, '')
                                                .replace(/\s+[A-Z]$/, '')
                                                .trim();
                                            const prevB = nextBestiary[cleanName] || {
                                                name: cleanName,
                                                encountered: true,
                                                defeatedCount: 0,
                                                killCount: 0,
                                                firstEncounteredDate: character.currentDate || '',
                                                visualUrl: en.visualUrl,
                                                level: en.level
                                            };
                                            nextBestiary[cleanName] = {
                                                ...prevB,
                                                encountered: true,
                                                defeatedCount: (prevB.defeatedCount || prevB.killCount || 0) + 1,
                                                killCount: (prevB.killCount || prevB.defeatedCount || 0) + 1,
                                                level: Math.max(prevB.level || 1, en.level || 1),
                                                visualUrl: en.visualUrl || prevB.visualUrl
                                            };
                                        });
                                        updatedChar.bestiary = nextBestiary;

                                        // 4-2. 전투계열 수련 진행도(processCombatStyleKillProgress) 상승
                                        if (defeated.length > 0 && updatedChar.targetCombatStyle) {
                                            const perEnemyExp = Math.max(1, Math.floor(expGain / defeated.length));
                                            defeated.forEach(en => {
                                                const styleRes = processCombatStyleKillProgress(updatedChar, en, perEnemyExp);
                                                updatedChar = styleRes.entity as Character;
                                                if (styleRes.promotedStyle) {
                                                    addToLog(`[전투계열 승급] '${styleRes.promotedStyle}' 계열을 습득했습니다!`);
                                                }
                                            });
                                        }

                                        // 4-3. 일반/용병/군부 퀘스트 처치 진행도 반영
                                        if (Array.isArray((updatedChar as any).quests) && (updatedChar as any).quests.length > 0 && defeated.length > 0) {
                                            (updatedChar as any).quests = (updatedChar as any).quests.map((q: any) => {
                                                if (q.status !== 'Active') return q;
                                                let added = 0;
                                                defeated.forEach(en => {
                                                    const tName = (q.targetMonster || q.targetName || '').toLowerCase();
                                                    const eName = (en.name || '').toLowerCase();
                                                    if ((tName && eName.includes(tName)) || q.type === 'Subjugation') added += 1;
                                                });
                                                if (added <= 0) return q;
                                                return { ...q, currentCount: Math.min(q.requiredCount || 1, (q.currentCount || 0) + added) };
                                            });
                                        }
                                        if (updatedChar.mercenaryData?.activeQuests?.length && defeated.length > 0) {
                                            updatedChar.mercenaryData = {
                                                ...updatedChar.mercenaryData,
                                                activeQuests: updatedChar.mercenaryData.activeQuests.map((mq: any) => {
                                                    let add = 0;
                                                    defeated.forEach(en => {
                                                        const t = String(mq.targetMonster || mq.targetName || '').toLowerCase();
                                                        if (!t || (en.name || '').toLowerCase().includes(t)) add += 1;
                                                    });
                                                    return add > 0 ? { ...mq, currentAmount: Math.min(mq.targetAmount || mq.requiredCount || 1, (mq.currentAmount || 0) + add) } : mq;
                                                })
                                            };
                                        }
                                        if ((updatedChar as any).militaryData?.activeMissions?.length && defeated.length > 0) {
                                            (updatedChar as any).militaryData = {
                                                ...(updatedChar as any).militaryData,
                                                activeMissions: (updatedChar as any).militaryData.activeMissions.map((mm: any) => ({
                                                    ...mm,
                                                    currentAmount: Math.min(mm.targetAmount || 1, (mm.currentAmount || 0) + defeated.length)
                                                }))
                                            };
                                        }

                                        // 4-4. 탑승 탈것 경험치 분배
                                        try {
                                            MountCombatService.distributeKillExpToMounts(updatedChar, expGain);
                                        } catch {
                                            // ignore
                                        }
                                    }

                                    // 5. useGame.ts 기준 모든 전투 승리/패배 특수 이벤트 통합 정산
                                    // (던전 패배, 토너먼트/그랜드아레나/초월아레나, 무한 심연의 탑, 신성정벌/성전침공·방어/신반란,
                                    //  마계 성전정벌·신살해, 전쟁 습격·방어, 현상수배/현상금, 학교 시험·대련·라이벌, 클래스 시련, 돌발 이벤트 등)
                                    const postRes = resolvePostCombatEvents({
                                        character: updatedChar,
                                        combatState,
                                        defeatedEnemies: defeated,
                                        isVictory: srpgResult.isVictory,
                                        expGain,
                                        goldGain,
                                        callbacks: {
                                            addToLog,
                                            setResultModalData,
                                            setPendingTempleConquest,
                                            setPendingTournamentPostMatch,
                                            setPendingRelationResolution,
                                            setIsDungeonOpen
                                        }
                                    });
                                    updatedChar = postRes.updatedChar;
                                    // 교내 돌발 사건 전투: 승패를 남겨 두면 학교 캔버스가 결과 장면을 이어 간다
                                    const fight = updatedChar.schoolData?.pendingIncidentFight;
                                    if (String(combatState.type) === 'school_incident' && fight) {
                                        updatedChar.schoolData = { ...updatedChar.schoolData!, pendingIncidentFight: { ...fight, won: srpgResult.isVictory } };
                                        updatedChar.stats = { ...updatedChar.stats, hp: Math.max(1, updatedChar.stats.hp) };
                                    }
                                    suddenEvent = postRes.suddenEvent;
                                    const totalExpGain = expGain + (postRes.bonusExp || 0);
                                    const totalGoldGain = goldGain + (postRes.bonusGold || 0);

                                    // 전투 종료 시 브레이크 게이지 초기화
                                    updatedChar.breakGauge = undefined;
                                    updatedChar.maxBreakGauge = undefined;
                                    if (Array.isArray(updatedChar.companions)) {
                                        updatedChar.companions = updatedChar.companions.map(c => ({
                                            ...c,
                                            breakGauge: undefined,
                                            maxBreakGauge: undefined
                                        }));
                                    }

                                    const finalStates = createInitialParticipantStates(updatedChar);
                                    updatedChar.seenBossForms = mergeSeenBossForms(updatedChar.seenBossForms, srpgResult.bossForms);
                                    handleUpdateCharacter(updatedChar);

                                    if (srpgResult.isVictory) {
                                        addToLog(`[전술 대승] ${srpgResult.turns}턴 만에 승리! (EXP +${totalExpGain.toLocaleString()} / 골드 +${totalGoldGain.toLocaleString()} G / 전리품 ${accumulatedLoot.length}개)`);
                                    } else {
                                        addToLog(`[전선 퇴각] 전열을 재정비하기 위해 안전 지대로 후퇴했습니다.`);
                                    }

                                    setCombatState(prev => ({
                                        ...prev,
                                        enemies: prev.enemies.map(e => ({
                                            ...e,
                                            hp: srpgResult.isVictory ? 0 : Math.max(1, e.hp)
                                        })),
                                        isEnded: true
                                    }));
                                    // 화면이 다시 열리기 전에 바꿔 둬야 사냥터 캔버스가 입구에서 시작한다
                                    if (!srpgResult.isVictory && String(combatState.type) === 'Hunt') retreatToOutskirtsHub();
                                    combatEndedAtRef.current = Date.now();
                                    setIsMobileMenuOpen(false);
                                    setRequestedCharPanel(null);
                                    setIsInventoryModalOpen(false);
                                    setIsSkillBookOpen(false);
                                    setSceneType('normal');
                                    setCombatResultData({
                                        initialStates,
                                        finalStates,
                                        accumulatedExp: totalExpGain,
                                        accumulatedGold: totalGoldGain,
                                        accumulatedLoot,
                                        isVictory: srpgResult.isVictory,
                                        combatType: combatState.type,
                                        dungeonId: (combatState as any).dungeonId || character.dungeonProgress?.dungeonId,
                                        lastEnemies: defeated,
                                        defenseSource: (combatState as any).defenseSource,
                                        targetCity: (combatState as any).targetCity || character.currentLocation?.city,
                                        targetNation: (combatState as any).targetNation || character.currentLocation?.nation,
                                        rebelRankIdx: (combatState as any).rebelRankIdx,
                                        huntingBandId: updatedChar.lastHuntingBandId,
                                        expMultiplier: rewardBonuses?.expMultiplier || 1,
                                        goldMultiplier: rewardBonuses?.goldMultiplier || 1,
                                        expBonus: rewardBonuses?.expBonus || 0,
                                        goldBonus: rewardBonuses?.goldBonus || 0,
                                        suddenEvent,
                                        suddenEventType: (combatState as any).suddenEventType,
                                        isSuddenEvent: Boolean((combatState as any).suddenEventType) || Boolean(suddenEvent) || defeated.some(e => e.name?.includes('[영원의 라이벌]') || e.name?.includes('[영원의 숙적]') || (e as any).isRivalEscort || (e as any).isRiftCrystal)
                                    } as any);
                                }}
                            />
                        </Suspense>
                    ) : (
                        <div className="flex-1 flex flex-col relative min-h-0 w-full overflow-hidden">
                            {isTranscendentArenaOpen ? (
                                <TranscendentArenaModal
                                    key="transcendent-arena-modal-main"
                                    character={character}
                                    onClose={() => setIsTranscendentArenaOpen(false)}
                                    onUpdateCharacter={handleUpdateCharacter}
                                    onBattle={(enemies, type) => handleBattleTrigger(enemies, (type || 'transcendent_arena') as any)}
                                />
                            ) : isAbyssTowerOpen ? (
                                <AbyssTowerModal
                                    key="abyss-tower-modal-main"
                                    embedded
                                    isOpen={true}
                                    character={character}
                                    onClose={() => setIsAbyssTowerOpen(false)}
                                    onUpdateCharacter={handleUpdateCharacter}
                                    onBattle={(enemies, type) => handleBattleTrigger(enemies, (type || 'abyss_tower_mob') as any)}
                                />
                            ) : (
                            /* City Map Board as the main visual viewport */
                            <CityMapBoard 
                                character={character}
                                suspendCanvas={isDungeonOpen || isMapOpen || isCityOpen}
                                pauseEncounters={Boolean(combatResultData || resultModalData || activeSuddenEvent)}
                                onAction={handleActionWithTime}
                                onOpenCharacterSheet={() => setIsMobileMenuOpen(true)}
                                onEnterCity={(district, openHuntMap) => {
                                    setCityInitialConfig({ district, openHuntMap });
                                    setIsCityOpen(true);
                                }}
                                onOpenDungeon={() => setIsDungeonOpen(true)}
                                onOpenMap={() => {
                                    setMapMode('travel');
                                    setIsMapOpen(true);
                                }}
                                activeMapZone={activeMapZone}
                                onChangeMapZone={setActiveMapZone}
                                onOpenBase={(initialSubModal?: string) => {
                                    if (initialSubModal === 'training_exp') {
                                        setTrainingInitialTab('exp');
                                        setIsTrainingModalOpen(true);
                                        return;
                                    }
                                    if (initialSubModal === 'training_stat') {
                                        setTrainingInitialTab('stat');
                                        setIsTrainingModalOpen(true);
                                        return;
                                    }
                                    if (initialSubModal === 'training_mastery') {
                                        setTrainingInitialTab('mastery');
                                        setIsTrainingModalOpen(true);
                                        return;
                                    }
                                    if (initialSubModal === 'training_style') {
                                        setIsTrainingStyleOpen(true);
                                        return;
                                    }
                                    if (initialSubModal === 'tactical_training') {
                                        setIsTacticalTrainingOpen(true);
                                        return;
                                    }
                                    setBaseInitialSubModal(initialSubModal ? { type: initialSubModal } : undefined);
                                    setIsBaseModalOpen(true);
                                }}
                                onOpenElfCity={() => setIsElfCityOpen(true)}
                                onOpenDemonCity={() => setIsDemonCityOpen(true)}
                                onOpenBeastCity={() => setIsBeastCityOpen(true)}
                                onOpenTranscendentArena={() => setIsTranscendentArenaOpen(true)}
                                onOpenAbyssTower={() => setIsAbyssTowerOpen(true)}
                                onInspectCompanion={(companionId) => setSelectedCompanionId(companionId)}
                                onTravel={handleTravel}
                                onUpdateCharacter={handleUpdateCharacter}
                                onStartBattle={(enemies, type, source) => handleBattleTrigger(enemies, type as any, source)}
                            />
                            )}

                             {/* Collapsible, Toggleable Floating Log Chat Overlay */}
                            <div className="absolute right-3 bottom-2.5 sm:right-4 sm:bottom-3 z-40 flex flex-col items-end gap-2">
                                {isLogChatOpen ? (
                                    <motion.div 
                                        drag
                                        dragMomentum={false}
                                        dragElastic={0.05}
                                        className="w-[92vw] xs:w-[340px] sm:w-[420px] h-[280px] sm:h-[380px] bg-[#f7f8fa]/95 border-2 border-[#2c4a73] rounded-xl shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.55)] flex flex-col overflow-hidden select-none cursor-grab active:cursor-grabbing"
                                    >
                                        {/* Header */}
                                        <div className="bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] border-b border-[#2c5488] px-3 py-2 flex items-center justify-between shrink-0">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                                <span className="w-2 h-2 bg-emerald-500 rounded-full shrink-0"></span>
                                                <span className="text-[11px] font-black text-[#2b3648] truncate [text-shadow:0_1px_0_#173a66]">실시간 로그</span>
                                                <span className="text-[8px] bg-[#e3e8ef] border border-[#c3cdda] text-[#5b6a82] px-1.5 py-0.5 rounded-full font-mono shrink-0">
                                                    {messages.length}건
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                {/* 서신함 버튼 */}
                                                <button 
                                                    onClick={() => setIsMailboxOpen(true)} 
                                                    className="px-2 py-0.5 bg-amber-100 hover:bg-amber-100 text-amber-700 hover:text-[#2b3648] border border-amber-300 rounded-md text-[9px] font-black transition-colors flex items-center gap-1 cursor-pointer"
                                                    title="서신함 열기"
                                                >
                                                    <Mail size={9} />
                                                    <span>서신함</span>
                                                </button>
                                                {/* 로그 삭제 버튼 */}
                                                <button 
                                                    onClick={handleClearLogs} 
                                                    className="px-2 py-0.5 bg-red-100 hover:bg-red-100 text-red-700 hover:text-[#2b3648] border border-red-300 rounded-md text-[9px] font-black transition-colors flex items-center gap-1 cursor-pointer"
                                                    title="로그 비우기"
                                                >
                                                    <Trash2 size={9} />
                                                    <span>로그삭제</span>
                                                </button>
                                                {/* 닫기 버튼 */}
                                                <button 
                                                    onClick={() => setIsLogChatOpen(false)} 
                                                    className="p-1 hover:bg-[#e3e8ef] text-[#5b6a82] hover:text-[#2b3648] rounded-lg transition-colors cursor-pointer"
                                                    title="로그 대화창 최소화"
                                                >
                                                    <X size={12} />
                                                </button>
                                            </div>
                                        </div>
                                        {/* Logs Area */}
                                        <div className="flex-1 flex flex-col overflow-hidden min-h-0 bg-[#eef1f6] cursor-default" onPointerDown={(e) => e.stopPropagation()}>
                                            <GameLog messages={messages} isLoading={isLoading} />
                                        </div>
                                    </motion.div>
                                ) : (
                                    <button 
                                        onClick={() => setIsLogChatOpen(true)}
                                        className="flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 bg-gradient-to-b from-white to-[#cdd5e0] hover:brightness-105 text-[#2b3648] font-bold text-[11px] sm:text-xs rounded-full shadow-lg transition-all active:scale-95 border border-amber-400 cursor-pointer select-none backdrop-blur-sm"
                                    >
                                        <span className="relative flex h-2 w-2">
                                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                                        </span>
                                        <span>실시간 로그</span>
                                        {messages.length > 0 && (
                                            <span className="bg-amber-100 text-amber-700 text-[9px] font-mono px-1.5 py-0.2 rounded-full border border-amber-300">
                                                {messages.length}
                                            </span>
                                        )}
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                    {sceneType !== 'combat' && choices.length > 0 && (
                        <div className="p-3 bg-white border-t border-[#c3cdda] shrink-0 z-20 flex flex-wrap gap-2 items-center justify-center">
                            {choices.map((choice, idx) => {
                                const safeChoice = typeof choice === 'object' && choice !== null && (choice as any).text 
                                    ? String((choice as any).text) 
                                    : (typeof choice === 'string' ? choice : String(choice || ""));
                                return (
                                    <button key={idx} onClick={() => handleAction(safeChoice)} disabled={isLoading} className="px-4 py-1.5 bg-gradient-to-b from-white to-[#cdd5e0] hover:brightness-105 text-[#2b3648] font-bold border border-[#8796ab] rounded-full text-xs transition-all shadow-sm active:scale-95 disabled:opacity-50">{safeChoice}</button>
                                );
                            })}
                        </div>
                    )}
    </>
  );
};

export default AppMainView;
