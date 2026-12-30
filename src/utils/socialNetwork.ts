/**
 * 국가별 지역 판별과 인맥(소셜 네트워크) 인물의 성장 처리.
 * utils.ts에서 그대로 옮긴 코드다. 기존 import 경로(utils)는 utils.ts가 다시 내보내서 그대로 쓸 수 있다.
 */
import { WORLD_GEOGRAPHY, SHINRYOKU_TYPES_LIST, getHumanoidClassByTier, MILITARY_RANK_ORDER, MILITARY_RANK_THRESHOLD } from '../constants';
import { SimpleStudent, MercenaryRank, JobType, BlacksmithRank, MilitaryRank, ClassTier } from '../types';
import { assignRandomCombatStyle } from './combatStyleUtils';
import { calculateCombatPower } from './combatPower';
import { ensureLiberationPotential, checkAndInitializeLiberationEligibility } from '../services/companionGrowthService';
import { generateNpcSkills } from './itemOptionsAndLocalGen';
import { MERCENARY_RANK_THRESHOLD } from '../mercenaryRankUp';

export const getRegionByNation = (nation: string): string => {
    for (const [region, nations] of Object.entries(WORLD_GEOGRAPHY)) {
        if (nations[nation]) return region;
    }
    return "기타";
};

export const updateSocialNetworkGrowth = (network: SimpleStudent[], days: number, currentYear: number): { updatedNetwork: SimpleStudent[], growthLogs: string[] } => {
    if (!network || !Array.isArray(network) || network.length === 0 || days <= 0) return { updatedNetwork: Array.isArray(network) ? network : [], growthLogs: [] };

    const growthLogs: string[] = [];
    const M_RANK_ORDER = [
        MercenaryRank.F, MercenaryRank.E, MercenaryRank.D, MercenaryRank.C,
        MercenaryRank.B, MercenaryRank.A, MercenaryRank.S, MercenaryRank.SS, MercenaryRank.SSS
    ];

    const updatedNetwork = network.map(person => {
        const updated = { ...person } as any;

        // 1. 나이 업데이트 (birthYear 기준)
        if (updated.birthYear) {
            updated.age = (currentYear - updated.birthYear) + "세";
        }

        // 2. 레벨 및 스탯 성장 로직
        const growthChance = (days / 30) * 0.3;
        if (Math.random() < growthChance) {
            const levelGain = Math.floor(Math.random() * 1) + 1;
            updated.level += levelGain;

            // 전투계열 및 무기 숙련도 성장
            assignRandomCombatStyle(updated);

            const statGain = 2 * levelGain;
            if (updated.stats) {
                const style = updated.combatStyle || '';
                const isMage = /(마법|아크메이지|원소|위저드|성직|사제)/.test(style);
                const isRogue = /(궁수|도적|거너|암살자|건슬링어|닌자)/.test(style);

                updated.stats = {
                    ...updated.stats,
                    str: (updated.stats.str || 10) + (isMage ? 0 : isRogue ? 1 : statGain),
                    int: (updated.stats.int || 10) + (isMage ? statGain : 0),
                    def: (updated.stats.def || 10) + (isMage ? 1 : 1),
                    agi: (updated.stats.agi || 10) + (isRogue ? statGain : 1),
                    hp: (updated.stats.hp || 100) + (levelGain * 20)
                };
            }
        }
  // [NEW] 3. 사회 진출 및 직업 획득 로직
        if (updated.job === JobType.UNEMPLOYED || !updated.job) {
            const jobAcquireChance = (days / 30) * 0.05; // 매달 5% 확률로 취업 시도
            if (Math.random() < jobAcquireChance && (currentYear-updated.birthYear) >=20 ) {
                const s = updated.stats;
                const combatPotential = (s.str || 0) + (s.int || 0) + (s.def || 0) + (s.agi || 0);

                if (combatPotential < 150) {
                    // 전투 능력이 낮으면 기술직(대장장이)으로 전향
                    updated.job = JobType.BLACKSMITH;
                    updated.blacksmithRank = BlacksmithRank.BEGINNER;
                    updated.blacksmithMastery = 0;
                    growthLogs.push(`[소식] 과거의 인연 [${updated.name}]이(가) 뛰어난 손재주를 인정받아 대장장이 수습생으로 취업했다는 전갈이 왔습니다.`);
                } else {
                    // 전투 능력이 높으면 군인 혹은 용병으로 진출
                    const roll = Math.random();
                    if (roll < 0.5) {
                        updated.job = JobType.SOLDIER;
                        updated.militaryRank = MilitaryRank.PVT;
                        updated.merit = 0;
                        growthLogs.push(`[소식] 옛 인연 [${updated.name}]이(가) [${updated.nation}] 국방군에 자원입대하여 이등병으로 군 복무를 시작했습니다.`);
                    } else {
                        updated.job = JobType.MERCENARY;
                        updated.mercenaryRank = MercenaryRank.F;
                        updated.reputation = 0;
                        growthLogs.push(`[소식] [${updated.name}]이(가) 자신의 무력을 믿고 용병 길드에 등록하여 정식 용병으로서의 삶을 선택했습니다.`);
                    }
                }
                updated.isStaticRank = false; // 직업을 가졌으므로 이제 계급 변동 시뮬레이션 대상이 됨
            }
        }
        // 2-1. 신력 각성 및 클래스 해방 자동화
        // 관계망 인물들도 동료와 동일하게 레벨별 잠재력 판별 및 전투력 기반 일일 확률을 거쳐 각성합니다.
        const SHINRYOKU_MAP: Record<string, string> = {
            '태양': '광휘계',
            '화염': '화염계',
            '광휘': '광휘계',
            '월광': '암흑계',
            '전격': '전격계',
            '지령': '대지계',
            '질풍': '질풍계',
            '빙결': '빙결계',
            '해수': '해수계',
            '강철': '대지계',
            '암연': '암흑계',
            '초화': '초화계',
            '무': '일반'
        };

        // 기존에 이미 클래스 해방(FIRST 이상) 상태이나 신력계통이 누락된 과거인연 보정
        if (updated.classTier && updated.classTier !== ClassTier.NONE) {
            const isValidCurrentShinryoku = updated.shinryokuType &&
                updated.shinryokuType !== '미개방' &&
                updated.shinryokuType !== '무속성' &&
                updated.shinryokuType !== '없음' &&
                updated.shinryokuType !== 'None' &&
                updated.shinryokuType !== '일반' &&
                updated.shinryokuType !== '무' &&
                SHINRYOKU_TYPES_LIST.includes(updated.shinryokuType);
            
            if (!isValidCurrentShinryoku) {
                updated.shinryokuType = SHINRYOKU_TYPES_LIST[Math.floor(Math.random() * SHINRYOKU_TYPES_LIST.length)];
                const appropriateClass = getHumanoidClassByTier(updated.shinryokuType, updated.classTier, updated.combatStyle);
                updated.classType = appropriateClass;
                if (!updated.firstClassName) updated.firstClassName = getHumanoidClassByTier(updated.shinryokuType, ClassTier.FIRST, updated.combatStyle);
                if (updated.classTier === ClassTier.SECOND && !updated.secondClassName) updated.secondClassName = appropriateClass;
                if (updated.classTier === ClassTier.LAST && !updated.lastClassName) updated.lastClassName = appropriateClass;
                if (updated.classTier === ClassTier.FINAL && !updated.finalClassName) updated.finalClassName = appropriateClass;
            }
        }

        for (let d = 0; d < days; d++) {
            const currentTier = updated.classTier || ClassTier.NONE;
            if (currentTier === ClassTier.FINAL) break;

            const level = updated.level || 1;

            // 1. 전투력 계산
            const cp = calculateCombatPower(updated);

            // 2. 포텐셜 보장 및 자질 체크
            ensureLiberationPotential(updated);
            checkAndInitializeLiberationEligibility(updated, cp);

            // 0.001% (0.00001) 확률로 기존 포텐 한 단계 업그레이드!
            if (updated.liberationPotential !== ClassTier.FINAL && Math.random() < 0.00001) {
                const prevPot = updated.liberationPotential || ClassTier.NONE;
                let nextPot = ClassTier.NONE;
                if (prevPot === ClassTier.NONE) nextPot = ClassTier.FIRST;
                else if (prevPot === ClassTier.FIRST) nextPot = ClassTier.SECOND;
                else if (prevPot === ClassTier.SECOND) nextPot = ClassTier.LAST;
                else if (prevPot === ClassTier.LAST) nextPot = ClassTier.FINAL;

                updated.liberationPotential = nextPot;
                checkAndInitializeLiberationEligibility(updated, cp);
                growthLogs.push(`[소식] 옛 인연 [${updated.name}]이(가) 숨겨진 재능의 그릇을 한 단계 한계 돌파하여 새로운 잠재력(${nextPot})을 개화했다는 기분 좋은 소문이 들립니다!`);
            }

            const eligibility = updated.liberationEligibility || {};

            let nextTier: ClassTier | null = null;
            let baseChance = 0;
            let isEligible = false;
            let reqCp = 5000;

            if (currentTier === ClassTier.NONE && level >= 30 && cp >= 5000) {
                nextTier = ClassTier.FIRST;
                isEligible = eligibility.first === true;
                baseChance = 0.01; // 1%
                reqCp = 5000;
            } else if (currentTier === ClassTier.FIRST && level >= 100 && cp >= 25000) {
                nextTier = ClassTier.SECOND;
                isEligible = eligibility.second === true;
                baseChance = 0.004; // 0.4%
                reqCp = 25000;
            } else if (currentTier === ClassTier.SECOND && level >= 500 && cp >= 70000) {
                nextTier = ClassTier.LAST;
                isEligible = eligibility.last === true;
                baseChance = 0.001; // 0.1%
                reqCp = 70000;
            } else if (currentTier === ClassTier.LAST && level >= 1000 && cp >= 200000) {
                nextTier = ClassTier.FINAL;
                isEligible = eligibility.final === true;
                baseChance = 0.0001; // 0.01%
                reqCp = 200000;
            }

            if (nextTier && isEligible) {
                // 전투력 보너스 반영
                const refCp = reqCp;
                const cpBonusMultiplier = 1.0 + Math.min(1.5, cp / refCp);
                const finalChance = baseChance * cpBonusMultiplier;

                if (Math.random() < finalChance) {
                    // 신력 속성 배정: 없거나 '미개방', '무속성', '없음', 'None', '일반', '무' 등 유효하지 않은 모든 경우 랜덤 설정
                    const isValidShinryoku = updated.shinryokuType && 
                        updated.shinryokuType !== '미개방' && 
                        updated.shinryokuType !== '무속성' && 
                        updated.shinryokuType !== '없음' && 
                        updated.shinryokuType !== 'None' && 
                        updated.shinryokuType !== '일반' && 
                        updated.shinryokuType !== '무' &&
                        SHINRYOKU_TYPES_LIST.includes(updated.shinryokuType);

                    if (!isValidShinryoku) {
                        updated.shinryokuType = SHINRYOKU_TYPES_LIST[Math.floor(Math.random() * SHINRYOKU_TYPES_LIST.length)];
                    }

                    const shinryoku = updated.shinryokuType;
                    // 티어, 전투 계열, 신력 계통에 맞추어 정확한 클래스명 결정
                    const chosenClassName = getHumanoidClassByTier(shinryoku, nextTier, updated.combatStyle);

                    updated.classTier = nextTier;
                    updated.classType = chosenClassName;
                    if (nextTier === ClassTier.FIRST) {
                        updated.firstClassName = chosenClassName;
                        updated.firstClassDescription = `${shinryoku} 계통의 1차 클래스 각성`;
                    } else if (nextTier === ClassTier.SECOND) {
                        if (!updated.firstClassName) {
                            updated.firstClassName = getHumanoidClassByTier(shinryoku, ClassTier.FIRST, updated.combatStyle);
                            updated.firstClassDescription = `${shinryoku} 계통의 1차 클래스 각성`;
                        }
                        updated.secondClassName = chosenClassName;
                        updated.secondClassDescription = `${shinryoku} 계통의 2차 클래스 심화`;
                    } else if (nextTier === ClassTier.LAST) {
                        if (!updated.firstClassName) {
                            updated.firstClassName = getHumanoidClassByTier(shinryoku, ClassTier.FIRST, updated.combatStyle);
                            updated.firstClassDescription = `${shinryoku} 계통의 1차 클래스 각성`;
                        }
                        if (!updated.secondClassName) {
                            updated.secondClassName = getHumanoidClassByTier(shinryoku, ClassTier.SECOND, updated.combatStyle);
                            updated.secondClassDescription = `${shinryoku} 계통의 2차 클래스 심화`;
                        }
                        updated.lastClassName = chosenClassName;
                        updated.lastClassDescription = `${shinryoku} 계통의 3차 클래스 극의`;
                    } else if (nextTier === ClassTier.FINAL) {
                        if (!updated.firstClassName) {
                            updated.firstClassName = getHumanoidClassByTier(shinryoku, ClassTier.FIRST, updated.combatStyle);
                            updated.firstClassDescription = `${shinryoku} 계통의 1차 클래스 각성`;
                        }
                        if (!updated.secondClassName) {
                            updated.secondClassName = getHumanoidClassByTier(shinryoku, ClassTier.SECOND, updated.combatStyle);
                            updated.secondClassDescription = `${shinryoku} 계통의 2차 클래스 심화`;
                        }
                        if (!updated.lastClassName) {
                            updated.lastClassName = getHumanoidClassByTier(shinryoku, ClassTier.LAST, updated.combatStyle);
                            updated.lastClassDescription = `${shinryoku} 계통의 3차 클래스 극의`;
                        }
                        updated.finalClassName = chosenClassName;
                        updated.finalClassDescription = `${shinryoku} 계통의 궁극 클래스 도달`;
                    }
                    updated.skills = generateNpcSkills(updated.level, updated.shinryokuType, nextTier, updated.combatStyle);

                    growthLogs.push(`[소식] 옛 인연 [${updated.name}]이(가) 스스로 ${shinryoku}의 신력을 각성하고 ${nextTier} 클래스 '${chosenClassName}'(으)로 승급했다는 소문이 들려옵니다! (전투력: ${cp.toLocaleString()})`);
                    break; // 승급 성공했으므로 루프 중지
                }
            }
        }

   // 3. 직업별 특수 성장 (군인/용병) 및 입신양명 로그 생성
        // [MODIFIED] isStaticRank가 true인 경우 계급 자동 변동 시뮬레이션 스킵
        if (!updated.isStaticRank) {
            if (updated.job === JobType.SOLDIER) {
                const prevRank = updated.militaryRank || MilitaryRank.PVT;
                const meritGain = Math.floor(days * (Math.random()));
                updated.merit = (updated.merit || 0) + meritGain;
                
                let nextRank = prevRank;
                for (const r of MILITARY_RANK_ORDER) {
                    if (updated.merit >= MILITARY_RANK_THRESHOLD[r]) {
                        nextRank = r;
                    } else {
                        break;
                    }
                }
                
                // [MODIFIED] 계급 강등 방지: 새로 계산된 계급이 기존보다 높을 때만 업데이트
                if (MILITARY_RANK_ORDER.indexOf(nextRank) > MILITARY_RANK_ORDER.indexOf(prevRank)) {
                    updated.militaryRank = nextRank;
                    const baseClass = updated.classType?.split(' (')[0] || "군인";
                    updated.classType = `${baseClass} (${nextRank})`;
                    growthLogs.push(`[입신양명] 예전에 알고 지내던 [${updated.name}]이(가) [${updated.nation}]의 ${nextRank}(으)로 임관했다는 소식이 들립니다.`);
                }
            }

            if (updated.job === JobType.MERCENARY) {
                const prevRank = updated.mercenaryRank || MercenaryRank.F;
                const repGain = Math.floor((days*2) * (Math.random()));
                updated.reputation = (updated.reputation || 0) + repGain;
                
                let nextRank = prevRank;
                for (const r of M_RANK_ORDER) {
                    if (updated.reputation >= MERCENARY_RANK_THRESHOLD[r]) {
                        nextRank = r;
                    } else {
                        break;
                    }
                }
                
                // [MODIFIED] 계급 강등 방지: 새로 계산된 계급이 기존보다 높을 때만 업데이트
                if (M_RANK_ORDER.indexOf(nextRank) > M_RANK_ORDER.indexOf(prevRank)) {
                    updated.mercenaryRank = nextRank;
                    growthLogs.push(`[입신양명] 명성을 쌓던 옛 친구 [${updated.name}]이(가) [${nextRank}]급 용병으로 승급하며 전 세계에 이름을 떨치고 있습니다.`);
                }
            }
        }

        return updated as SimpleStudent;
    });

    return { updatedNetwork, growthLogs };
};
