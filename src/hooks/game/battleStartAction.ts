/**
 * 전투 돌입 준비: 사냥·시험·토너먼트·대련·결투 등 행동 문구에 맞는 적 편성과 전투 상태 초기화.
 * useGame.ts의 handleAction에서 본문을 그대로 옮긴 함수다. 바깥 변수는 같은 이름으로 ctx에서 받는다.
 */
import { type Character, ClassTier, CombatState, Enemy, SkillType } from '../../types';
import { getMonsterInfo, getMonsterPoolForBand, NATION_THEMES } from '../../monsterfield';
import { generateEnemyStats, generateName, generateProceduralEnemy } from '../../utils';
import { SHINRYOKU_TYPES_LIST } from '../../constants';
import { trainingMonsterVisual } from '../../services/trainingMonsterArt';
import { findEntrantCompanion, findTournamentEntrant } from '../../services/tournamentBracketService';
import { createSparringEnemy } from '../../services/sparringCombatService';
import { npcLookOf } from '../../services/npcCombatScaling';
import React from 'react';
import type { Message } from '../useGame';

export interface RunBattleStartActionContext {
  setMessages: (action: React.SetStateAction<Message[]>) => void;
  character: Character;
  setCharacter: React.Dispatch<React.SetStateAction<Character>>;
  setSceneType: React.Dispatch<React.SetStateAction<"normal" | "combat" | "creation" | "levelup">>;
  setCombatState: (action: React.SetStateAction<CombatState>) => void;
  actionText: string;
}

export function runBattleStartAction(ctx: RunBattleStartActionContext): void {
  const {
    setMessages, character, setCharacter, setSceneType, setCombatState,
  } = ctx;
  let actionText = ctx.actionText;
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
                (finalEnemies[0] as any).npcLook = npcLookOf(student);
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
                visualUrl: trainingMonsterVisual("훈련용 마물"),
                description: "강의 시범을 위해 소환된 훈련용 마물입니다."
            }];
            battleMsg = `[시스템] ${actionText} - 시범 전투를 시작합니다!`;
        }
        else if (actionText.includes('[토너먼트]')) {
            combatContextType = 'tournament';
            const idMatch = actionText.match(/ID:\s*([a-zA-Z0-9_]+)/);
            const tKey = idMatch?.[1] || character.schoolData?.currentTournament?.key || '';
            const tier = character.schoolData?.tier;

            const isFinal = actionText.includes('결승') || actionText.includes('우승');
            const isSemiFinal = actionText.includes('준결승') || /(^|\D)4강/.test(actionText); // 64강이 4강으로 읽히지 않게
            const roundMatch = actionText.match(/(\d+)강/);

            let currentRound = 32;
            if (isFinal) currentRound = 2;
            else if (isSemiFinal) currentRound = 4;
            else if (roundMatch) currentRound = parseInt(roundMatch[1]);
            else if (character.schoolData?.currentTournament?.currentRound) currentRound = character.schoolData.currentTournament.currentRound;

            // 토너먼트 종류별 고정 기준 레벨 (플레이어 레벨과 무관하게 정해진 레벨 적용)
            let baseLevel = 14;
            if (tKey === 'high_world' || actionText.includes('세계 토너먼트') || actionText.includes('월드컵')) {
                baseLevel = 90;
            } else if (tKey === 'high_national' || actionText.includes('국가 대항전')) {
                baseLevel = 70;
            } else if (tKey === 'high_school' || tier === 'High' || tier === '고급') {
                baseLevel = 52;
            } else if (tKey === 'middle' || tier === 'Middle' || tier === '중급') {
                baseLevel = 34;
            } else if (tKey === 'elementary' || tier === 'Elementary' || tier === '초급') {
                baseLevel = 14;
            }

            const roundBonus =
                currentRound === 2 ? (baseLevel >= 70 ? 12 : baseLevel >= 50 ? 9 : 6)
                : currentRound <= 4 ? (baseLevel >= 70 ? 9 : baseLevel >= 50 ? 6 : 4)
                : currentRound <= 8 ? (baseLevel >= 70 ? 6 : baseLevel >= 50 ? 4 : 2)
                : currentRound <= 16 ? (baseLevel >= 70 ? 3 : baseLevel >= 50 ? 2 : 1)
                : 0;
            const tLevel = baseLevel + roundBonus;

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
            const entrant = findTournamentEntrant(character, tName);
            const companion = findEntrantCompanion(character, entrant);
            if (companion) {
                // 동료가 된 학생은 자기 실력(레벨·능력치·스킬) 그대로 나온다
                const { isSparringPartner, originalCompanionId, ...base } = createSparringEnemy(companion) as any;
                finalEnemies = [{ ...base, id: `tournament_${companion.id}`, name: tName, gender: companion.gender, race: companion.race, nation: companion.nation, description: roundDesc } as Enemy];
            } else if (entrant) {
                Object.assign(finalEnemies[0], { gender: entrant.gender, nation: entrant.nation });
            }
            battleMsg = `[시스템] ${actionText} - ${tName} (Lv.${finalEnemies[0].level}) 등장!`;
            isPvP = true;
        }
  else if (actionText.includes('[시험]')) {
            if (actionText.includes('중간고사')) combatContextType = 'exam_mid';
            else if (actionText.includes('학말고사')) combatContextType = 'exam_final';
            else combatContextType = 'exam_mid'; 

            const isFinalExam = combatContextType === 'exam_final';
            const schoolTier = character.schoolData?.tier || (
                actionText.includes('High') ? 'High' : actionText.includes('Middle') ? 'Middle' : 'Elementary'
            );
            const schoolGrade = Math.max(1, character.schoolData?.grade || 1);
            const playerLvl = Math.max(1, character.level || 1);

            let targetLevel = playerLvl;
            let monsterName = "시험용 몬스터";
            let statRank: 'elite' | 'boss' = 'elite';
            let statBonus = 1.0;
            let hpBonus = 1.3;

            if (schoolTier === 'Elementary') {
                targetLevel = isFinalExam
                    ? Math.max(12 + schoolGrade * 3, Math.floor(playerLvl * 1.0))
                    : Math.max(8 + schoolGrade * 2, Math.floor(playerLvl * 0.85));
                monsterName = isFinalExam ? "초등부 실전 평가 골렘" : "정예 훈련용 허수아비 MK-III";
                statRank = 'elite';
                statBonus = isFinalExam ? 1.2 : 1.0;
                hpBonus = isFinalExam ? 1.55 : 1.25;
            } else if (schoolTier === 'Middle') {
                targetLevel = isFinalExam
                    ? Math.max(28 + schoolGrade * 5, Math.floor(playerLvl * 1.15))
                    : Math.max(22 + schoolGrade * 4, Math.floor(playerLvl * 1.05));
                monsterName = isFinalExam ? "중등부 상급 평가 로봇" : "강화 전투 시뮬레이터";
                statRank = 'elite';
                statBonus = isFinalExam ? 1.35 : 1.15;
                hpBonus = isFinalExam ? 1.75 : 1.4;
            } else {
                // High (고등부)
                const isTournamentFinal = actionText.includes('토너먼트') || isFinalExam;
                targetLevel = isTournamentFinal
                    ? Math.max(48 + schoolGrade * 8, Math.floor(playerLvl * 1.25))
                    : Math.max(38 + schoolGrade * 6, Math.floor(playerLvl * 1.15));
                monsterName = isTournamentFinal ? "고등부 결승 수석 시뮬레이터" : "특급 전투 시뮬레이터 골렘";
                statRank = isTournamentFinal ? 'boss' : 'elite';
                statBonus = isTournamentFinal ? 1.15 : 1.35;
                hpBonus = isTournamentFinal ? 1.65 : 1.6;
                if (isTournamentFinal) {
                    isPvP = true;
                    actionText += "\n[System Context: School Tournament Final. Non-lethal duel.]";
                }
            }

            const stats = generateEnemyStats(targetLevel, statRank);
            stats.str = Math.floor(stats.str * statBonus);
            stats.int = Math.floor(stats.int * statBonus);
            stats.def = Math.floor(stats.def * statBonus);
            stats.agi = Math.floor(stats.agi * statBonus);
            stats.wis = Math.floor(stats.wis * statBonus);
            stats.ctrl = Math.floor(stats.ctrl * statBonus);
            stats.hp = Math.floor(stats.hp * hpBonus);
            stats.maxHp = stats.hp;

            const examSkills = [
                {
                    name: isFinalExam ? "실전 제압 강타" : "정밀 타격",
                    type: SkillType.PHYSICAL,
                    tier: isFinalExam ? ClassTier.SECOND : ClassTier.FIRST,
                    mpCost: 15,
                    level: Math.max(1, Math.floor(targetLevel / 5)),
                    maxLevel: 10,
                    currentMastery: 0,
                    effectFormula: isFinalExam ? "STR*1.65" : "STR*1.4",
                    powerRatio: isFinalExam ? 165 : 140,
                    targetType: 'single' as const,
                    description: "수험생의 방어 태세를 꿰뚫는 시험용 제압 공격입니다."
                },
                {
                    name: schoolTier === 'High' ? "고출력 신력 파동" : "충격 파동",
                    type: SkillType.MAGIC,
                    tier: schoolTier === 'High' && isFinalExam ? ClassTier.LAST : ClassTier.SECOND,
                    mpCost: 25,
                    level: Math.max(1, Math.floor(targetLevel / 5)),
                    maxLevel: 10,
                    currentMastery: 0,
                    effectFormula: isFinalExam ? "INT*1.7" : "INT*1.45",
                    powerRatio: isFinalExam ? 170 : 145,
                    targetType: 'aoe' as const,
                    description: "전장 전체를 압박하는 시험 평가용 파동 공격입니다."
                },
                ...(isFinalExam || schoolTier === 'High' ? [{
                    name: "시험관의 압박",
                    type: SkillType.DEBUFF,
                    tier: ClassTier.SECOND,
                    mpCost: 20,
                    level: Math.max(1, Math.floor(targetLevel / 6)),
                    maxLevel: 10,
                    currentMastery: 0,
                    effectFormula: "ATK -20%",
                    powerRatio: 0,
                    targetType: 'aoe' as const,
                    description: "[부가 효과: 위축] 상대의 집중력을 흔들어 공격력을 낮춥니다."
                }] : [])
            ];

            finalEnemies = [{
                name: monsterName,
                level: targetLevel,
                hp: stats.hp,
                maxHp: stats.maxHp,
                stats: stats,
                shinryokuType: isPvP ? "무속성" : "강철계",
                statusEffects: [],
                skills: examSkills,
                visualUrl: trainingMonsterVisual(monsterName),
                description: `${schoolTier === 'Elementary' ? '초등부' : schoolTier === 'Middle' ? '중등부' : '고등부'} ${schoolGrade}학년 ${isFinalExam ? '학말고사' : '중간고사'} 실기 평가 대상입니다.`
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
