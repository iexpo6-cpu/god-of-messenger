/**
 * 소모품 사용 효과, 몬스터 알 부화, 동료 이탈 판정.
 * utils.ts에서 그대로 옮긴 코드다. 기존 import 경로(utils)는 utils.ts가 다시 내보내서 그대로 쓸 수 있다.
 */
import { Character, Companion, Item, Enemy, ActiveStatus, CapturedMonster, Stats, JobType, ItemRarity } from '../types';
import { getMonsterStageByLevel } from './levelAndGrowth';
import { STATUS_AILMENTS_LIST, STATUS_AILMENTS_DATA } from '../constants';
import { calculateStatusChance } from './damageCalculation';
import { calculateDotDamage } from '../services/dotDamageService';
import { calculateFinalStats } from './statCalculation';
import { handleCookedFoodConsumption } from '../recipes';
import { generateProceduralEnemy } from './enemyGeneration';
import { getYear } from './dateFormat';

export const applyConsumableEffect = (char: Character | Companion, item: Item, targetEnemy?: Enemy, allCompanions?: Companion[]): { 
    hpGain: number, 
    mpGain: number, 
    fatigueReduction?: number,
    newStatusEffects: ActiveStatus[], 
    removeStatus: string[], 
    logMessages: string[], 
    isCaptured?: boolean, 
    capturedMonster?: CapturedMonster, 
    lvlGain: number, 
    permStatGains: Partial<Stats>,
    isResetFirstSkills?: boolean,
    isResetSecondSkills?: boolean,
    isResetLastSkills?: boolean,
    isResetFinalSkills?: boolean,
    isResetAllSkills?: boolean,
    isResetStats?: boolean,
    isChangeClassName?: boolean,
    isChangeName?: boolean
} => {
    const combinedText = (item.name || "") + " " + (item.description || "") + " " + (item.secondaryOptions || []).join(" ");
    const resurrectionKeywords = ["부활", "되살리기", "재생생명", "Resurrection", "피닉스", "소생", "부활약"];
    const isResurrectionItem = resurrectionKeywords.some(k => combinedText.includes(k));

    if (char.stats.hp <= 0 && !isResurrectionItem) {
        return {
            hpGain: 0,
            mpGain: 0,
            newStatusEffects: [],
            removeStatus: [],
            lvlGain: 0,
            permStatGains: {},
            logMessages: ["전투 불능 상태인 대상에게는 사용할 수 없는 아이템입니다."]
        };
    }

    let hpGain = 0;
    let mpGain = 0;
    let lvlGain = 0;
    const permStatGains: Partial<Stats> = {};
    const newStatusEffects: ActiveStatus[] = [];
    const removeStatus: string[] = [];
    const logMessages: string[] = [];

    // [NEW] 특수 주문서 효과 감지
    let isResetFirstSkills = false;
    let isResetSecondSkills = false;
    let isResetLastSkills = false;
    let isResetFinalSkills = false;
    let isResetAllSkills = false;
    let isResetStats = false;
    let isChangeClassName = false;
    let isChangeName = false;

    if (item.secondaryOptions?.some(opt => opt.includes('[이름 변경]'))) {
        isChangeName = true;
        logMessages.push("이름 변경 주문서 사용");
    }
    if (item.secondaryOptions?.some(opt => opt.includes('[클래스명 변경 주문서]'))) {
        isChangeClassName = true;
        logMessages.push("클래스명 변경 주문서 사용");
    }
    if (item.secondaryOptions?.some(opt => opt.includes('[퍼스트 클래스 스킬 초기화]'))) {
        isResetFirstSkills = true;
        logMessages.push("퍼스트 클래스 스킬 초기화");
    }
    if (item.secondaryOptions?.some(opt => opt.includes('[세컨드 클래스 스킬 초기화]'))) {
        isResetSecondSkills = true;
        logMessages.push("세컨드 클래스 스킬 초기화");
    }
    if (item.secondaryOptions?.some(opt => opt.includes('[라스트 클래스 스킬 초기화]'))) {
        isResetLastSkills = true;
        logMessages.push("라스트 클래스 스킬 초기화");
    }
    if (item.secondaryOptions?.some(opt => opt.includes('[파이널 클래스 스킬 초기화]'))) {
        isResetFinalSkills = true;
        logMessages.push("파이널 클래스 스킬 초기화");
    }
    if (item.secondaryOptions?.some(opt => opt.includes('[각 클래스 별 스킬 초기화]'))) {
        isResetAllSkills = true;
        logMessages.push("모든 클래스 스킬 초기화");
    }
    if (item.secondaryOptions?.some(opt => opt.includes('[스탯 포인트 초기화]'))) {
        isResetStats = true;
        logMessages.push("스탯 포인트 초기화");
    }

    // [NEW] 레벨 상승 및 영구 능력치 상승 감지
    const lvlMatch = combinedText.match(/레벨\s*[+]\s*(\d+)/);
    if (lvlMatch) {
        lvlGain = parseInt(lvlMatch[1]);
        logMessages.push(`레벨 +${lvlGain} 상승`);
    }

    const statNameMap: Record<string, keyof Stats> = {
        '힘': 'str', 'STR': 'str',
        '지력': 'int', 'INT': 'int',
        '지능': 'wis', 'WIS': 'wis',
        '방어': 'def', 'DEF': 'def',
        '민첩': 'agi', 'AGI': 'agi',
        '제어': 'ctrl', 'CTRL': 'ctrl',
        'MaxHP': 'maxHp', '체력': 'maxHp',
        'MaxMP': 'maxMp', '마나': 'maxMp'
    };

    Object.entries(statNameMap).forEach(([name, key]) => {
        const regex = new RegExp(`(${name})\\s*[+]\\s*(\\d+)\\s*\\(영구\\)`, 'i');
        const match = combinedText.match(regex);
        if (match) {
            const val = parseInt(match[2]);
            permStatGains[key] = (permStatGains[key] || 0) + val;
            logMessages.push(`${name} +${val} (영구 상승)`);
        }
    });

    // [NEW] 몬스터 포획 로직
    const captureOption = item.secondaryOptions?.find(opt => opt.includes('몬스터 포획'));
    if (captureOption && targetEnemy) {
        const maxLvlMatch = captureOption.match(/\((\d+)\)/);
        const maxLvl = maxLvlMatch ? parseInt(maxLvlMatch[1]) : 0;
        
        // 사육소 보유 여부 확인 (기지 데이터가 있는 Character만 가능)
        const base = (char as any).base;
        const hasFarm = base?.facilities?.includes('monster_farm') || (base?.facilityLevels && base.facilityLevels['monster_farm'] > 0);
        
        if (!hasFarm) {
            return { hpGain: 0, mpGain: 0, newStatusEffects: [], removeStatus: [], lvlGain: 0, permStatGains: {}, logMessages: ["몬스터 포획에 실패했습니다. 기지에 몬스터 사육소가 필요합니다."] };
        }
        
        if (targetEnemy.level > maxLvl) {
            return { hpGain: 0, mpGain: 0, newStatusEffects: [], removeStatus: [], lvlGain: 0, permStatGains: {}, logMessages: [`포획 실패! ${targetEnemy.name}의 레벨이 그물의 한계를 넘습니다.`] };
        }
        
        // [사용자 요청] 포획 가능 HP 임계값 계산: (10% + (플레이어 레벨 - 몬스터 레벨) * 0.1%), 최소 10%
        const hpThresholdPercent = Math.max(0.1, 0.1 + (char.level - targetEnemy.level) * 0.001);
        if (targetEnemy.hp > targetEnemy.maxHp * hpThresholdPercent) {
            const thresholdDisplay = (hpThresholdPercent * 100).toFixed(1);
            return { hpGain: 0, mpGain: 0, newStatusEffects: [], removeStatus: [], lvlGain: 0, permStatGains: {}, logMessages: [`포획 실패! ${targetEnemy.name}의 기운이 너무 강합니다. (체력 ${thresholdDisplay}% 이하일 때 가능)`] };
        }

        // [사용자 요청] 포획 성공률 계산: (포획그물 제한 레벨 - 몬스터 레벨)%, 최대 100%
        // [NEW] 테이밍 숙련도 보너스: 레벨당 1% 추가
        const tamingLevel = (char as any).professions?.taming?.level || 1;
        const tamingBonus = tamingLevel; 
        
        // [NEW] 사육사(Breeder) 보너스 추가: 활성 동료 사육사들의 숙련 레벨 합산
        let breederBonus = 0;
        const activeCompanions = allCompanions || (char as any).companions || [];
        if (Array.isArray(activeCompanions)) {
            const breeders = activeCompanions.filter(c => c.job === JobType.BREEDER);
            breederBonus = breeders.reduce((sum, b) => sum + (b.professions?.breeding?.level || 1), 0);
            
            // 만약 사용자가 플레이어(Character) 본인이고 사육사라면, 
            // 플레이어는 companions 리스트에 없으므로 따로 추가
            const isCompanion = (char as any).id && activeCompanions.some(c => c.id === (char as any).id);
            if (!isCompanion && (char as any).job === JobType.BREEDER) {
                breederBonus += (char as any).professions?.breeding?.level || 1;
            }
        }

        const successRate = Math.min(100, (maxLvl - targetEnemy.level) + tamingBonus + breederBonus);
        const roll = Math.random() * 100;
        
        if (roll > successRate) {
            const breederBonusStr = breederBonus > 0 ? ` (사육사 보너스 +${breederBonus}%)` : '';
            return { hpGain: 0, mpGain: 0, newStatusEffects: [], removeStatus: [], lvlGain: 0, permStatGains: {}, logMessages: [`포획 실패! ${targetEnemy.name}이(가) 그물을 빠져나갔습니다. (성공률: ${successRate.toFixed(1)}%${breederBonusStr})`] };
        }
        
        // 성공! CapturedMonster 객체 생성
        const capturedMaxHp = Math.max(1, Math.floor(targetEnemy.maxHp / 10));
        const capturedStats = targetEnemy.stats ? {
            hp: capturedMaxHp,
            maxHp: capturedMaxHp,
            mp: Math.max(1, Math.floor((targetEnemy.stats.mp || 10))),
            maxMp: Math.max(1, Math.floor((targetEnemy.stats.maxMp || 10))),
            str: Math.max(1, Math.floor((targetEnemy.stats.str || 1))),
            int: Math.max(1, Math.floor((targetEnemy.stats.int || 1))),
            def: Math.max(1, Math.floor((targetEnemy.stats.def || 1))),
            wis: Math.max(1, Math.floor((targetEnemy.stats.wis || 1))),
            agi: Math.max(1, Math.floor((targetEnemy.stats.agi || 1))),
            ctrl: Math.max(1, Math.floor((targetEnemy.stats.ctrl || 1)))
        } : undefined;

        const captured: CapturedMonster = {
            ...targetEnemy,
            id: `captured_${Date.now()}_${Math.random().toString(36).substring(7)}`,
            hp: capturedMaxHp,
            maxHp: capturedMaxHp,
            stats: capturedStats,
            rank: 'C',
            affection: 10,
            isTamed: false,
            capturedDate: (char as any).currentDate || 'Unknown',
            stage: getMonsterStageByLevel(targetEnemy.level),
            hunger: 50,
            cleanliness: 50,
            trainingLog: { str: 0, int: 0, def: 0, agi: 0, magic: 0 },
            currentExp: 0,
            maxExp: (targetEnemy.level || 1) * 100,
            statPoints: 0
        };
        
        return { 
            hpGain: 0, mpGain: 0, newStatusEffects: [], removeStatus: [], lvlGain: 0, permStatGains: {},
            logMessages: [`포획 성공! ${targetEnemy.name}을(를) 사육소로 전송했습니다.`],
            isCaptured: true,
            capturedMonster: captured,
            isResetFirstSkills,
            isResetSecondSkills,
            isResetLastSkills,
            isResetFinalSkills,
            isResetAllSkills,
            isResetStats,
            isChangeClassName
        };
    }
    
    // [NEW] 적에게 상태이상 부여 로직 추가 (사용자 요청 사항)
    if (targetEnemy) {
        item.secondaryOptions?.forEach(opt => {
            // 패턴 예: "감전 상태이상 부여(50%)"
            const statusGrantMatch = opt.match(/(.+?)\s*상태이상\s*부여\s*\((\d+)%\)/);
            if (statusGrantMatch) {
                const ailmentName = statusGrantMatch[1].trim();
                const baseChance = parseInt(statusGrantMatch[2]);
                
                if (STATUS_AILMENTS_LIST.includes(ailmentName)) {
                    // 적의 저항력 고려
                    const finalChance = calculateStatusChance(baseChance, targetEnemy.stats || { ctrl: 10 } as Stats);
                    const roll = Math.random() * 100;
                    
                    if (roll < finalChance) {
                        const ailmentData = STATUS_AILMENTS_DATA[ailmentName];
                        let duration = 3;
                        if (["빙결", "속박", "소멸", "혼란", "감전", "중독"].includes(ailmentName)) duration = 2;
                        
                        let val = calculateDotDamage(ailmentName, targetEnemy.maxHp, targetEnemy.stats, char.stats);

                        targetEnemy.statusEffects.push({
                            name: ailmentName,
                            duration,
                            effect: ailmentData.desc,
                            val
                        });
                        logMessages.push(`${targetEnemy.name}에게 ${ailmentName} 상태이상을 부여했습니다!`);
                    } else {
                        logMessages.push(`${targetEnemy.name}이(가) ${ailmentName}에 저항했습니다.`);
                    }
                }
            }
        });
    }

    const targetFinalStats = calculateFinalStats(char).finalStats;
    const finalMaxHp = Math.max(1, targetFinalStats?.maxHp || char.stats?.maxHp || 100);
    const finalMaxMp = Math.max(1, targetFinalStats?.maxMp || char.stats?.maxMp || 100);

    const hpMpFullMatch = combinedText.match(/HP\s*\/\s*MP\s*(완전|100%)\s*회복/i);
    if (hpMpFullMatch) {
        hpGain = finalMaxHp;
        mpGain = finalMaxMp;
    } else {
        const hpMpPercentMatch = combinedText.match(/HP\s*\/\s*MP\s*(\d+)%\s*회복/i);
        if (hpMpPercentMatch) {
            const percent = parseInt(hpMpPercentMatch[1]);
            hpGain += Math.floor(finalMaxHp * (percent / 100));
            mpGain += Math.floor(finalMaxMp * (percent / 100));
        }
    }

    const hpFullMatch = combinedText.match(/HP\s*(완전|100%)\s*회복/i);
    if (hpFullMatch) {
        hpGain = finalMaxHp;
    } else if (!hpMpFullMatch) {
        const hpPercentMatch = combinedText.match(/(?:^|[^/])HP\s*(\d+)%\s*회복/i);
        if (hpPercentMatch) {
            const percent = parseInt(hpPercentMatch[1]);
            hpGain += Math.floor(finalMaxHp * (percent / 100));
        }
        const hpFlatMatch = combinedText.match(/HP\s*(\d+)\s*회복/i);
        if (hpFlatMatch) hpGain += parseInt(hpFlatMatch[1]);
    }

    const mpFullMatch = combinedText.match(/MP\s*(완전|100%)\s*회복/i);
    if (mpFullMatch) {
        mpGain = finalMaxMp;
    } else if (!hpMpFullMatch) {
        const mpPercentMatch = combinedText.match(/(?:^|[^/])MP\s*(\d+)%\s*회복/i);
        if (mpPercentMatch) {
            const percent = parseInt(mpPercentMatch[1]);
            mpGain += Math.floor(finalMaxMp * (percent / 100));
        }
        const mpFlatMatch = combinedText.match(/MP\s*(\d+)\s*회복/i);
        if (mpFlatMatch) mpGain += parseInt(mpFlatMatch[1]);
    }

    const itemName = item.name || '';

    // [NEW] 피로도 회복(감소) 효과 처리
    let fatigueReduction = 0;
    const fatigueMatch = combinedText.match(/피로도\s*(-?\d+)\s*(?:감소|회복)/);
    if (fatigueMatch) {
        fatigueReduction = Math.abs(parseInt(fatigueMatch[1]));
        logMessages.push(`피로도 -${fatigueReduction} 감소`);
    } else if (itemName.includes('피로회복제') || itemName.includes('피로 회복제') || itemName.includes('피로 포션')) {
        if (itemName.includes('궁극') || itemName.includes('신화') || itemName.includes('최상급')) {
            fatigueReduction = 100;
        } else if (itemName.includes('특급') || itemName.includes('유니크')) {
            fatigueReduction = 85;
        } else if (itemName.includes('상급') || itemName.includes('에픽')) {
            fatigueReduction = 70;
        } else if (itemName.includes('강력한') || itemName.includes('중급') || itemName.includes('레어')) {
            fatigueReduction = 50;
        } else if (itemName.includes('하급') || itemName.includes('매직')) {
            fatigueReduction = 35;
        } else {
            fatigueReduction = 20;
        }
        logMessages.push(`피로도 -${fatigueReduction} 감소`);
    }

    if (itemName.includes('엘릭서') && !itemName.includes('파워') && hpGain === 0 && mpGain === 0) { hpGain = Math.floor(finalMaxHp * 0.5); mpGain = Math.floor(finalMaxMp * 0.5); } 
    if (itemName.includes('파워 엘릭서')) { hpGain = finalMaxHp; mpGain = finalMaxMp; } 
    if (itemName.includes('신의 약')) { hpGain = finalMaxHp; mpGain = finalMaxMp; removeStatus.push('ALL'); }
    if (itemName.includes('만병통치약')) { removeStatus.push('ALL'); }

    if (hpGain === 0 && mpGain === 0 && (itemName.includes('포션') || itemName.includes('체력') || itemName.includes('마나'))) {
        if (itemName.includes('체력') || itemName.includes('HP') || itemName.includes('포션')) hpGain = Math.floor(finalMaxHp * 0.3) + 50;
        if (itemName.includes('마나') || itemName.includes('MP')) mpGain = Math.floor(finalMaxMp * 0.3) + 30;
    }
       // [NEW] 중독 상태일 때 회복 효율 감소 적용
    const isPoisoned = char.statusEffects?.some(s => s.name === "중독");
    if (isPoisoned && hpGain > 0) {
        hpGain = Math.floor(hpGain * 0.5);
        logMessages.push("(중독 상태로 인해 회복 효율 감소)");
    }

 // "해독제" 특수 처리 및 중독 우선 제거
    if (item.name.includes("해독제")) {
        removeStatus.push("중독");
    }
    const cureMatch = combinedText.match(/상태이상 해제\s*\((.+?)\)/);
    if (cureMatch) {
        const targets = cureMatch[1].split(',').map(s => s.trim());
        targets.forEach(t => removeStatus.push(t));
    }
    if (combinedText.includes('모든 상태이상 해제')) removeStatus.push('ALL');

    // 버프 옵션 매핑 정의 (공백이 있거나 없어도 매칭되도록 유연한 정규식 패턴과 대응 표준 코드)
    const buffOptionDefinitions: { pattern: RegExp, code: string, korName: string, isAllStats?: boolean }[] = [
        { pattern: /(?:물리\s*공격력|P\.Atk)\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'P.Atk', korName: '물리 공격력' },
        { pattern: /(?:마법\s*공격력|M\.Atk)\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'M.Atk', korName: '마법 공격력' },
        { pattern: /(?:물리\s*방어력|P\.Def)\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'P.Def', korName: '물리 방어력' },
        { pattern: /(?:마법\s*방어력|M\.Def)\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'M.Def', korName: '마법 방어력' },
        { pattern: /(?:치명타율|치명타|CritChance)\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'CritChance', korName: '치명타율' },
        { pattern: /(?:상태이상\s*저항률|상태이상\s*저항|StatusResist)\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'StatusResist', korName: '상태이상 저항' },
        { pattern: /(?:물리\s*명중률|물리\s*명중|P\.Acc|Acc)\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'Acc', korName: '물리 명중' },
        { pattern: /(?:마법\s*명중률|마법\s*명중|M\.Acc|MAcc)\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'MAcc', korName: '마법 명중' },
        { pattern: /(?:물리\s*회피율|물리\s*회피|P\.Eva|Eva)\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'Eva', korName: '물리 회피' },
        { pattern: /(?:마법\s*회피율|마법\s*회피|M\.Eva|MEva)\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'MEva', korName: '마법 회피' },
        { pattern: /(?:모든\s*스탯|전체\s*스탯|전\s*스탯)\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'ALL_STATS', korName: '모든 스탯', isAllStats: true },
        { pattern: /\bSTR\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'STR', korName: 'STR' },
        { pattern: /\bINT\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'INT', korName: 'INT' },
        { pattern: /\bWIS\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'WIS', korName: 'WIS' },
        { pattern: /\bDEF\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'DEF', korName: 'DEF' },
        { pattern: /\bAGI\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'AGI', korName: 'AGI' },
        { pattern: /\bCTRL\s*([+-]?\d+(?:\.\d+)?)\s*%/i, code: 'CTRL', korName: 'CTRL' }
    ];

    const buffMap = new Map<string, { val: number, korName: string }>();
    const textsToScan = [
        ...(item.secondaryOptions || []),
        item.description || "",
        item.name || ""
    ];

    textsToScan.forEach(text => {
        buffOptionDefinitions.forEach(def => {
            const match = text.match(def.pattern);
            if (match) {
                const val = parseFloat(match[1]);
                if (def.isAllStats) {
                    const allStatsList: { code: string, kor: string }[] = [
                        { code: 'STR', kor: 'STR' },
                        { code: 'INT', kor: 'INT' },
                        { code: 'WIS', kor: 'WIS' },
                        { code: 'DEF', kor: 'DEF' },
                        { code: 'AGI', kor: 'AGI' },
                        { code: 'CTRL', kor: 'CTRL' }
                    ];
                    allStatsList.forEach(st => {
                        buffMap.set(st.code, { val, korName: st.kor });
                    });
                } else {
                    buffMap.set(def.code, { val, korName: def.korName });
                }
            }
        });
    });

    if (buffMap.size > 0) {
        const effectParts: string[] = [];
        const korParts: string[] = [];
        buffMap.forEach(({ val, korName }, code) => {
            effectParts.push(`${code} +${val}%`);
            korParts.push(`${korName} +${val}%`);
        });

        const duration = (item.duration && item.duration <= 50) ? item.duration : (combinedText.includes("15턴") ? 15 : combinedText.includes("5턴") ? 5 : 10);
        newStatusEffects.push({
            name: item.name,
            duration,
            effect: effectParts.join(', ')
        });
        logMessages.push(`${item.name} 효과 적용: ${korParts.join(', ')} (${duration}턴)`);
    }

    // [NEW] 속성 저항 / 방어 소모품(포션/주문서) 효과 처리
    const eleResMatch = combinedText.match(/((?:화염|빙결|전격|대지|광휘|암흑|해수|질풍|강철|태양|월광|초화|모든\s*속성|전체\s*속성)\s*(?:속성\s*)?(?:저항|내성|방어))\s*\+?(\d+)%/i);
    if (eleResMatch && buffMap.size === 0) {
        const textLabel = eleResMatch[1].trim();
        const val = parseInt(eleResMatch[2]);
        const duration = (item.duration && item.duration <= 50) ? item.duration : (combinedText.includes("15턴") ? 15 : combinedText.includes("5턴") ? 5 : 10);
        newStatusEffects.push({
            name: item.name,
            duration,
            effect: `${textLabel} +${val}%`
        });
        logMessages.push(`${item.name} 효과 적용: ${textLabel} +${val}% (${duration}턴)`);
    }

    let elixirDuration = (item.duration && item.duration >= 60) ? item.duration : 600;
    if (!item.duration || item.duration < 60) {
        if (combinedText.includes("1시간") || combinedText.includes("60분") || combinedText.includes("3600초")) {
            elixirDuration = 3600;
        } else if (combinedText.includes("30분") || combinedText.includes("3600초" /* fallback */) || combinedText.includes("1800초")) {
            elixirDuration = 1800;
        }
    }
    const elixirDurLabel = elixirDuration >= 3600 ? `${Math.floor(elixirDuration / 3600)}시간` : `${Math.floor(elixirDuration / 60)}분`;

    const expPotionMultMap: Record<string, number> = {
        'Normal': 1.2, 'Magic': 1.4, 'Rare': 1.5, 'Epic': 1.8, 'Unique': 2.0, 'Legendary': 3.0, 'Mythic': 5.0,
        [ItemRarity.NORMAL]: 1.2, [ItemRarity.MAGIC]: 1.4, [ItemRarity.RARE]: 1.5, [ItemRarity.EPIC]: 1.8, [ItemRarity.UNIQUE]: 2.0, [ItemRarity.LEGENDARY]: 3.0, [ItemRarity.MYTHTIC]: 5.0
    };
    
    let expVal = 0;
    const isExpPotion = (combinedText.includes("경험치") || combinedText.toUpperCase().includes("EXP")) && 
                        !combinedText.includes("드롭") && !combinedText.includes("Drop") && 
                        !combinedText.includes("무기숙련") && !combinedText.includes("WeaponMastery") && 
                        !combinedText.includes("스킬숙련") && !combinedText.includes("SkillMastery");
    
    if (isExpPotion) {
        const multMatch = combinedText.match(/(\d+(?:\.\d+)?)\s*배/) || combinedText.match(/(?:EXP|exp)\s*x?\s*(\d+(?:\.\d+)?)/i);
        if (multMatch) {
            expVal = parseFloat(multMatch[1]);
        } else {
            expVal = expPotionMultMap[item.rarity] || 1.5;
        }
    }

    if (expVal > 1) {
        newStatusEffects.push({
            name: "경험치 비약",
            duration: elixirDuration,
            effect: `EXP x${expVal}`
        });
        logMessages.push(`${item.name} 효과 적용: 경험치 획득량 ${expVal}배 (${elixirDurLabel})`);
    }

    // 골드 비약 감지
    let goldVal = 0;
    const isGoldPotion = (combinedText.includes("골드") || combinedText.toUpperCase().includes("GOLD")) && 
                        !combinedText.includes("드롭") && !combinedText.includes("Drop") && 
                        !combinedText.includes("무기숙련") && !combinedText.includes("WeaponMastery") && 
                        !combinedText.includes("스킬숙련") && !combinedText.includes("SkillMastery");
    
    if (isGoldPotion) {
        const multMatch = combinedText.match(/(\d+(?:\.\d+)?)\s*배/) || combinedText.match(/(?:GOLD|gold)\s*x?\s*(\d+(?:\.\d+)?)/i);
        if (multMatch) {
            goldVal = parseFloat(multMatch[1]);
        } else {
            goldVal = expPotionMultMap[item.rarity] || 1.5;
        }
    }

    if (goldVal > 1) {
        newStatusEffects.push({
            name: "골드 비약",
            duration: elixirDuration,
            effect: `GOLD x${goldVal}`
        });
        logMessages.push(`${item.name} 효과 적용: 골드 획득량 ${goldVal}배 (${elixirDurLabel})`);
    }

    // 드롭률 비약 감지
    let dropVal = 0;
    const dropMatch = combinedText.match(/드롭률\s*(\d+(?:\.\d+)?)\s*배/) || combinedText.match(/(?:Drop|drop)\s*x?\s*(\d+(?:\.\d+)?)/i);
    if (dropMatch) {
        dropVal = parseFloat(dropMatch[1]);
    } else if (item.name && item.name.includes("드롭률")) {
        const dropRarityMult: Record<string, number> = {
            'Normal': 1.2, 'Magic': 1.5, 'Rare': 2.0, 'Unique': 3.0, 'Epic': 4.0, 'Legendary': 5.0, 'Mythic': 5.0,
            [ItemRarity.NORMAL]: 1.2, [ItemRarity.MAGIC]: 1.5, [ItemRarity.RARE]: 2.0, [ItemRarity.UNIQUE]: 3.0, [ItemRarity.EPIC]: 4.0, [ItemRarity.LEGENDARY]: 5.0, [ItemRarity.MYTHTIC]: 5.0
        };
        dropVal = dropRarityMult[item.rarity] || 1.5;
    }
    if (dropVal > 1) {
        newStatusEffects.push({
            name: "드롭률 비약",
            duration: elixirDuration,
            effect: `Drop x${dropVal}`
        });
        logMessages.push(`${item.name} 효과 적용: 전리품 드롭률 ${dropVal}배 (${elixirDurLabel})`);
    }

    // 무기숙련도 비약 감지
    let weaponVal = 0;
    const weaponMatch = combinedText.match(/무기숙련도\s*(\d+(?:\.\d+)?)\s*배/) || combinedText.match(/(?:WeaponMastery|weapon_mastery)\s*x?\s*(\d+(?:\.\d+)?)/i);
    if (weaponMatch) {
        weaponVal = parseFloat(weaponMatch[1]);
    } else if (item.name && item.name.includes("무기숙련도")) {
        const weaponRarityMult: Record<string, number> = {
            'Normal': 1.0, 'Magic': 1.0, 'Rare': 2.0, 'Epic': 3.0, 'Unique': 4.0, 'Legendary': 5.0, 'Mythic': 5.0,
            [ItemRarity.NORMAL]: 1.0, [ItemRarity.MAGIC]: 1.0, [ItemRarity.RARE]: 2.0, [ItemRarity.EPIC]: 3.0, [ItemRarity.UNIQUE]: 4.0, [ItemRarity.LEGENDARY]: 5.0, [ItemRarity.MYTHTIC]: 5.0
        };
        weaponVal = weaponRarityMult[item.rarity] || 1.0;
    }
    if (weaponVal > 1) {
        newStatusEffects.push({
            name: "무기숙련도 비약",
            duration: elixirDuration,
            effect: `WeaponMastery x${weaponVal}`
        });
        logMessages.push(`${item.name} 효과 적용: 전투 시 획득 무기숙련도 ${weaponVal}배 (${elixirDurLabel})`);
    }

    // 스킬숙련도 비약 감지
    let skillVal = 0;
    const skillMatch = combinedText.match(/스킬숙련도\s*(\d+(?:\.\d+)?)\s*배/) || combinedText.match(/(?:SkillMastery|skill_mastery)\s*x?\s*(\d+(?:\.\d+)?)/i);
    if (skillMatch) {
        skillVal = parseFloat(skillMatch[1]);
    } else if (item.name && item.name.includes("스킬숙련도")) {
        const skillRarityMult: Record<string, number> = {
            'Normal': 1.0, 'Magic': 1.0, 'Rare': 2.0, 'Epic': 3.0, 'Unique': 4.0, 'Legendary': 5.0, 'Mythic': 5.0,
            [ItemRarity.NORMAL]: 1.0, [ItemRarity.MAGIC]: 1.0, [ItemRarity.RARE]: 2.0, [ItemRarity.EPIC]: 3.0, [ItemRarity.UNIQUE]: 4.0, [ItemRarity.LEGENDARY]: 5.0, [ItemRarity.MYTHTIC]: 5.0
        };
        skillVal = skillRarityMult[item.rarity] || 1.0;
    }
    if (skillVal > 1) {
        newStatusEffects.push({
            name: "스킬숙련도 비약",
            duration: elixirDuration,
            effect: `SkillMastery x${skillVal}`
        });
        logMessages.push(`${item.name} 효과 적용: 전투 시 획득 스킬숙련도 ${skillVal}배 (${elixirDurLabel})`);
    }

    if (isResurrectionItem && char.isDead) {
        char.isDead = false;
        logMessages.push(`${char.name}이(가) 기적처럼 부활했습니다!`);
    }

    if (hpGain > 0) logMessages.push(`HP +${hpGain} 회복`);
    if (mpGain > 0) logMessages.push(`MP +${mpGain} 회복`);
    if (removeStatus.length > 0) {
        const displayStatus = removeStatus.map(s => s === 'ALL' ? '모든 상태이상' : s);
        logMessages.push(`상태이상 해제: ${displayStatus.join(', ')}`);
    }

    // 요리(음식) 아이템 섭취 처리 (모든 요리의 스탯 증가는 일시적 버프)
    const foodResult = handleCookedFoodConsumption(item);
    if (foodResult.isFood) {
        hpGain += foodResult.hpGain;
        mpGain += foodResult.mpGain;
        newStatusEffects.push(...foodResult.newStatusEffects);
        logMessages.push(...foodResult.logMessages);
    }

    return { 
        hpGain, 
        mpGain, 
        fatigueReduction,
        newStatusEffects, 
        removeStatus, 
        lvlGain, 
        permStatGains, 
        logMessages,
        isResetFirstSkills,
        isResetSecondSkills,
        isResetLastSkills,
        isResetFinalSkills,
        isResetAllSkills,
        isResetStats,
        isChangeClassName,
        isChangeName
    };
};

export const generateHatchedMonster = (rank: 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS', currentDate: string, facilityLevel: number): CapturedMonster => {
    const monster = generateProceduralEnemy(10);
    
    const rankMult = { 'C': 1, 'B': 1.2, 'A': 1.5, 'S': 2, 'SS': 3, 'SSS': 5 }[rank];
    monster.maxHp = Math.max(1, Math.floor((monster.maxHp * rankMult) / 10));
    monster.hp = monster.maxHp;
    if (monster.stats) {
        monster.stats.maxHp = monster.maxHp;
        monster.stats.hp = monster.hp;
        monster.stats.mp = Math.max(1, Math.floor((monster.stats.mp * rankMult)));
        monster.stats.maxMp = Math.max(1, Math.floor((monster.stats.maxMp * rankMult)));
        monster.stats.str = Math.max(1, Math.floor((monster.stats.str * rankMult)));
        monster.stats.int = Math.max(1, Math.floor((monster.stats.int * rankMult)));
        monster.stats.def = Math.max(1, Math.floor((monster.stats.def * rankMult)));
        monster.stats.agi = Math.max(1, Math.floor((monster.stats.agi * rankMult)));
        monster.stats.ctrl = Math.max(1, Math.floor((monster.stats.ctrl * rankMult)));
        monster.stats.wis = Math.max(1, Math.floor((monster.stats.wis * rankMult)));
    }

    const baseHeight = Math.floor(Math.random() * 200) + 50; 
    const height = Math.floor(baseHeight * rankMult);
    const baseWeight = Math.floor(Math.random() * 100) + 5;
    const weight = Math.floor(baseWeight * rankMult * (height / 100));

    const dispositions: ('온순' | '중립' | '공격적')[] = ['온순', '중립', '공격적'];
    const disposition = dispositions[Math.floor(Math.random() * dispositions.length)];

    const productions = [
        "마력의 구슬", "고급 가죽", "신선한 우유", "황금 깃털", "약초 잎사귀", "속성 파편"
    ];
    let production = productions[Math.floor(Math.random() * productions.length)];
    if (monster.shinryokuType === '초화계' && Math.random() < 0.5) production = "약초 잎사귀";
    if (monster.shinryokuType === '전격계' && Math.random() < 0.5) production = "마력의 구슬";
    
    return {
        ...monster,
        id: Math.random().toString(36).substring(7),
        rank: rank,
        affection: 20,
        isTamed: true,
        capturedDate: currentDate,
        disposition: disposition,
        production: production,
        stage: getMonsterStageByLevel(monster.level),
        hunger: 100,
        cleanliness: 100,
        trainingLog: { str: 0, int: 0, def: 0, agi: 0, magic: 0 },
        evolutionReady: false,
        currentExp: 0,
        maxExp: 100 * 10,
        height: height,
        weight: weight,
        isCustomMonster: false
    };
};

export const checkAndApplyDeparture = (char: Character): { newChar: Character, leftNames: string[] } => {
    let newChar = { ...char };
    const leftNames: string[] = [];
    const departedComps: Companion[] = [];
    
    const remainingCompanions = [];
    for (const comp of newChar.companions) {
        if ((comp.affection !== undefined && comp.affection < 0) || ((comp.affection || 0) + (comp.loyalty || 0)) <= -100) {
            leftNames.push(comp.name);
            departedComps.push(comp);
        } else {
            remainingCompanions.push(comp);
        }
    }
    
    const remainingInactive = [];
    if (newChar.inactiveCompanions) {
        for (const comp of newChar.inactiveCompanions) {
            if ((comp.affection !== undefined && comp.affection < 0) || ((comp.affection || 0) + (comp.loyalty || 0)) <= -100) {
                leftNames.push(comp.name);
                departedComps.push(comp);
            } else {
                remainingInactive.push(comp);
            }
        }
    }
    
    if (leftNames.length > 0) {
        if (!newChar.socialNetwork) newChar.socialNetwork = [];
        const currentYear = getYear(newChar.currentDate || '2000-01-01');
        departedComps.forEach(comp => {
            const socialEntry: any = {
                ...comp,
                origin: comp.job || 'Companion',
                originName: '과거의 인연 (호감도 하락)',
                isPastConnection: true,
                isPurged: false,
                affection: Math.max(-100, Math.min(100, comp.affection ?? -1)),
            };
            if (socialEntry.birthYear) {
                socialEntry.age = `${currentYear - socialEntry.birthYear}세`;
            }
            const existingIdx = newChar.socialNetwork!.findIndex(n => n.id === comp.id);
            if (existingIdx !== -1) {
                newChar.socialNetwork![existingIdx] = {
                    ...newChar.socialNetwork![existingIdx],
                    ...socialEntry,
                };
            } else {
                newChar.socialNetwork!.push(socialEntry);
            }
        });

        newChar = {
            ...newChar,
            companions: remainingCompanions,
            inactiveCompanions: remainingInactive
        };
    }
    
    return { newChar, leftNames };
};
