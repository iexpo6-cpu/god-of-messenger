/**
 * handleAction의 날짜 경과 처리: 나이 증가, 파견 귀환, 성전 방어 이벤트, 동료 관계, 학교 생활, 포획 몬스터 성장. 갱신된 캐릭터를 돌려준다.
 * useGame.ts의 handleAction에서 본문을 그대로 옮긴 함수다. 바깥 변수는 같은 이름으로 ctx에서 받는다.
 */
import { teamBattlePassedForGrade } from '../../services/highSchoolBattleService';
import { calculateFinalStats, generateClassmates, getYear, updateSocialNetworkGrowth } from '../../utils';
import { ActiveStatus, type Character, type DailyReportData, DivineDiplomacyStatus, JobType, type WorldNewsItem } from '../../types';
import { SHINRYOKU_BREAK_STATUS_NAME } from '../../services/shinryokuBreakService';
import { syncAllCharacterNpcAges } from '../../services/ageSyncService';
import { processCompanionRelationships, tombstoneCompanion } from './companionLifecycle';
import { condenseSystemLogs, processTimeSkip } from '../../services/timeEngine';
import { processInterCompanionEvents } from '../../services/relationService';
import { updateNationalDiplomacy } from '../../services/diplomacyService';
import { triggerTempleDefense } from '../../templedefensesystem';
import { NATION_LIST } from '../../nationalDiplomacy';
import React from 'react';
import { type ResultData } from '../../components/ActionResultModal';
import type { Message } from '../useGame';

export interface RunTimePassageContext {
  setMessages: (action: React.SetStateAction<Message[]>) => void;
  character: Character;
  setResultModalData: React.Dispatch<React.SetStateAction<ResultData>>;
  setDailyReport: React.Dispatch<React.SetStateAction<DailyReportData>>;
  setWorldNewsList: React.Dispatch<React.SetStateAction<WorldNewsItem[]>>;
  sceneType: "normal" | "combat" | "creation" | "levelup";
  addToLog: (text: string) => void;
  daysPassed: number;
  isRestAction: boolean;
  prevDate: string;
  newDate: string;
  prevYear: number;
  nYear: number;
  updateAgeForEntity: (entity: any, targetYear: number, baseYear: number) => any;
  timeAdvancedChar: Character;
  isMessengerJob: (job?: JobType) => boolean;
}

export function runTimePassage(ctx: RunTimePassageContext): Character {
  const {
    setMessages, character, setResultModalData, setDailyReport, setWorldNewsList, sceneType,
    addToLog, daysPassed, isRestAction, prevDate, newDate, prevYear,
    nYear, updateAgeForEntity, isMessengerJob,
  } = ctx;
  let timeAdvancedChar = ctx.timeAdvancedChar;
    
    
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
            const canAdvance = school.midtermPassed && school.finalPassed && teamBattlePassedForGrade(school);
            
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
  return timeAdvancedChar;
}
