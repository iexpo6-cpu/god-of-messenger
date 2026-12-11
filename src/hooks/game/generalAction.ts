/**
 * 전투 밖 일반 행동 처리: 레벨업 확인, 이동·휴식·대화 등 행동 결과 계산과 서사 메시지, 선택지 갱신.
 * useGame.ts의 handleAction에서 본문을 그대로 옮긴 함수다. 바깥 변수는 같은 이름으로 ctx에서 받는다.
 */
import { addDays, calculateAgeFromYear, calculateFinalStats, calculateInventorySize, calculateRewardBonuses, checkAndApplyLevelUp, formatDate, getYear } from '../../utils';
import { sendPlayerAction } from '../../services/geminiService';
import { type ActiveStatus, type BattlePosition, type BattleRole, Character, ClassTier, type CombatState, Companion, DiplomaticStatus, DivineDiplomacyStatus, Enemy, Item, JobType, type Location, MercenaryRank, MilitaryRank, type SecondaryBattleRole, type SimpleStudent, type Skill, type TrainerBranch, type WeaponType, type WorldNewsItem } from '../../types';
import * as CombatUtils from '../../services/combatUtils';
import { findNationByCityLocal } from './gameHelpers';
import { INITIAL_BASE, MILITARY_RANK_ORDER, START_DATE } from '../../constants';
import { checkVassalTransition, VASSAL_DURATION_YEARS } from '../../vassalsystem';
import { NATION_RELICS } from '../../nationLoreData';
import { SHINRYOKU_BREAK_STATUS_NAME } from '../../services/shinryokuBreakService';
import { updateNationalDiplomacy } from '../../services/diplomacyService';
import React from 'react';
import { type ResultData } from '../../components/ActionResultModal';
import type { Message } from '../useGame';

export interface RunGeneralActionContext {
  setMessages: (action: React.SetStateAction<Message[]>) => void;
  setChoices: React.Dispatch<React.SetStateAction<string[]>>;
  character: Character;
  setResultModalData: React.Dispatch<React.SetStateAction<ResultData>>;
  setPendingRelationResolution: React.Dispatch<React.SetStateAction<{ targetId: string; enemy: Enemy; }>>;
  sceneType: "normal" | "combat" | "creation" | "levelup";
  setSceneType: React.Dispatch<React.SetStateAction<"normal" | "combat" | "creation" | "levelup">>;
  combatState: CombatState;
  setCombatState: (action: React.SetStateAction<CombatState>) => void;
  addMemory: (char: Character, text: string, targets?: string[]) => void;
  addToLog: (text: string) => void;
  setCharacterSafe: (update: React.SetStateAction<Character>) => void;
  actionText: string;
  daysPassed: number;
  isRestAction: boolean;
  prevDate: string;
  newDate: string;
  nYear: number;
  timeAdvancedChar: Character;
  currentCombat: CombatState;
  systemInjectedNarrative: string;
  nextCharState: Character;
  charForReconcile: Character;
  enemiesForReconcile: any;
  getCommanderInfo: () => { id: string; name: string; rank: MilitaryRank; rankIdx: number; };
  isMessengerJob: (job?: JobType) => boolean;
}

export async function runGeneralAction(ctx: RunGeneralActionContext): Promise<void> {
  const {
    setMessages, setChoices, character, setResultModalData, setPendingRelationResolution, sceneType,
    setSceneType, combatState, setCombatState, addMemory, addToLog, setCharacterSafe,
    actionText, daysPassed, isRestAction, prevDate, newDate, nYear,
    currentCombat, systemInjectedNarrative, nextCharState, charForReconcile, enemiesForReconcile, getCommanderInfo,
    isMessengerJob,
  } = ctx;
  let timeAdvancedChar = ctx.timeAdvancedChar;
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
                         title: '국가 정벌 성공', theater: { kind: 'conquer', nation: currentNation },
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
                        title: '투옥 및 강제 노역', theater: { kind: 'jail', days: jailDays },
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
                            title: '패전 및 속국 전락', theater: { kind: 'subject', nation: currentNationOnDefeat },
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
}
