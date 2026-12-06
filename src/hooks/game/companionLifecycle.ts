/**
 * useGame.ts에서 옮겨 온 동료 생애 관련 순수 함수
 * (전사·이탈 시 인물 관계망으로 옮기기, 동료끼리의 연애·결혼·출산 처리).
 * 상태를 직접 바꾸지 않고 넘겨받은 캐릭터 객체만 다룬다. 동작은 옮기기 전과 같다.
 */
import { Character, ClassTier, Companion, SimpleStudent } from '../../types';
import { calculateAgeFromYear, extractSurname, generateNameWithSurname, getYear } from '../../utils';
import { safeAddMemory } from '../../services/combatPerformanceService';
import type { ResultData } from '../../components/ActionResultModal';

/** useGame 안의 addMemory와 같은 동작 */
const addMemory = (char: Character, text: string, targets: string[] = ['player']) => {
    safeAddMemory(char, text, targets);
};

/**
 * [NEW] 묘비명 패턴 (Tombstone Pattern) 구현
 * 동료가 전사하거나 영구 삭제될 때, 인물 관계망으로 데이터를 마이그레이션합니다.
 */
export const tombstoneCompanion = (char: Character, compId: string, reason: string): Character => {
  const allComps = [...char.companions, ...(char.inactiveCompanions || [])];
  const target = allComps.find(c => c.id === compId);
  if (!target) return char;

  const isPastConnection = reason === '실망하여 이탈' || reason === '호감도 하락' || reason === '아름다운 이별';

  const tombstone: SimpleStudent = {
    id: target.id,
    name: target.name,
    age: target.age,
    birthYear: target.birthYear,
    gender: target.gender,
    nation: target.nation || "Unknown",
    level: target.level,
    classType: target.classType,
    race: target.race,
    personality: target.personality || "평범함",
    appearance: target.appearance,
    stats: { ...target.stats }, // 최후의 스탯 보존
    affection: Math.max(-100, Math.min(100, target.affection ?? -1)),
    isPurged: isPastConnection ? false : true,
    purgedReason: isPastConnection ? undefined : reason,
    isPastConnection: isPastConnection ? true : undefined,
    origin: target.job || 'Companion',
    originName: isPastConnection ? '과거의 인연 (호감도 하락)' : (reason === '전사' || reason === '임무 중 전사' ? 'K.I.A (전투 중 전사)' : 'Dismissed (은퇴/해고)'),
    memories: target.memories || [],
    job: target.job,
    mercenaryRank: target.mercenaryRank,
    militaryRank: target.militaryRank,
    classTier: target.classTier,
    visualUrl: target.visualUrl
  };
  if (!char.socialNetwork) char.socialNetwork = [];
  const existingIdx = char.socialNetwork.findIndex(sn => sn.id === target.id);
  if (existingIdx !== -1) char.socialNetwork[existingIdx] = tombstone;
  else char.socialNetwork.push(tombstone);

  char.companions = (char.companions || []).filter(c => c && c.id !== compId);
  if (char.inactiveCompanions) {
     char.inactiveCompanions = (char.inactiveCompanions || []).filter(c => c && c.id !== compId);
  }

  if (reason === '전사' || reason === '임무 중 전사') {
      if (char.mercenaryData) {
          char.mercenaryData.lastDeathDate = char.currentDate;
          char.mercenaryData.lastCasualtyName = target.name;
          char.mercenaryData.lastCasualtyNation = target.nation || char.nation;
          char.mercenaryData.lastCasualtySurname = extractSurname(target.name, target.nation || char.nation);
      }
  }

  return char;
};

export const getMonthsDiff = (d1: string, d2: string) => {
    const date1 = new Date(d1);
    const date2 = new Date(d2);
    return (date2.getFullYear() - date1.getFullYear()) * 12 + (date2.getMonth() - date1.getMonth());
};

export const isFemale = (g: string) => {
    if (!g) return false;
    const lower = g.trim().toLowerCase();
    return ['여성', '여자', 'female', 'woman', 'f', 'girl'].some(k => lower === k || lower.includes(k));
};

export const isMale = (g: string) => {
    if (!g) return false;
    const lower = g.trim().toLowerCase();
    return ['남성', '남자', 'male', 'm', 'boy'].some(k => lower === k || lower.includes(k));
};

export const processCompanionRelationships = (char: Character, newDate: string): { updatedChar: Character, eventResult: ResultData | null } => {
    let updatedChar = { ...char };
    let eventResult: ResultData | null = null;
    
    const allComps = [...updatedChar.companions, ...(updatedChar.inactiveCompanions || [])];
    const processedIds = new Set<string>();
    const currentYear = getYear(newDate);

    for (const comp of allComps) {
        if (processedIds.has(comp.id)) continue;
        
        if (comp.isSpouse && comp.partnerId && comp.partnerId !== 'player') {
            const partner = allCompanionsFind(updatedChar, comp.partnerId);
            if (partner && !processedIds.has(partner.id)) {
                const ageNum = calculateAgeFromYear(comp.birthYear || 2000, currentYear);
                const actualAge = parseInt(ageNum.replace(/[^0-9]/g, '')) || 0;
                
                if (actualAge >= 20 && actualAge <= 40 && Math.random() < 0.02) {
                    processedIds.add(comp.id);
                    processedIds.add(partner.id);

                    const childGender = Math.random() < 0.5 ? '남성' : '여성';
                    const father = isMale(comp.gender) ? comp : partner;
                    const fatherNation = father.nation || char.nation;
                    const fatherSurname = extractSurname(father.name, fatherNation);
                    const childGenderParam = childGender === '남성' ? 'male' : 'female';
                    const childName = generateNameWithSurname(fatherSurname, fatherNation, childGenderParam);
                    
                    const child: Companion = {
                        id: `child_${Math.random().toString(36).substring(7)}`,
                        name: childName,
                        age: "0세",
                        birthYear: currentYear,
                        gender: childGender,
                        race: comp.race,
                        nation: comp.nation || char.nation,
                        classType: "자녀 (Child)",
                        level: 1, currentExp: 0, maxExp: 100, statPoints: 0,
                        classTier: ClassTier.NONE,
                        stats: { hp: 50, maxHp: 50, mp: 20, maxMp: 20, str: 5, int: 5, def: 5, agi: 5, wis: 5, ctrl: 5 },
                        skills: [], equipment: {}, inventory: [], affection: 50, loyalty: 50,
                        appearance: "갓 태어난 사랑스러운 아기입니다.", personality: "순수함",
                        childData: { parentNames: [comp.name, partner.name] }
                    };
                    if (!updatedChar.inactiveCompanions) updatedChar.inactiveCompanions = [];
                    updatedChar.inactiveCompanions.push(child);
                    
                    addMemory(updatedChar, `${comp.name}와 ${partner.name} 사이에서 아이 ${childName} 탄생`);
                    
                    eventResult = {
                        type: 'levelup',
                        title: '새로운 생명의 탄생!',
                        message: `축하합니다! 동료 ${comp.name}와(과) ${partner.name} 사이에서 건강한 아이가 태어났습니다.`,
                        items: [{ label: '이름', after: childName }, { label: '성별', after: childGender }, { label: '가족', after: '자녀 추가' }]
                    };
                    break; 
                }
            }
        }

        if (comp.isLover && comp.partnerId && comp.partnerId !== 'player' && !comp.isSpouse) {
            const partner = allCompanionsFind(updatedChar, comp.partnerId);
            if (!partner) continue;

            processedIds.add(comp.id);
            processedIds.add(partner.id);

            const months = getMonthsDiff(comp.loverStartDate || '2000-01-01', newDate);
            const roll = Math.random() * 100;

            if (roll < 1.0) {
                updateRelationship(updatedChar, comp.id, partner.id, false, false);
                addMemory(updatedChar, `${comp.name}와 ${partner.name} 결별`);
                eventResult = {
                    type: 'failure',
                    title: '동료 간 결별 소식',
                    message: `${comp.name}와(과) ${partner.name}이(가) 서로의 길을 걷기로 하며 헤어졌다는 소식이 들려옵니다.`,
                    items: [{ label: '관계', before: '연인', after: '동료' }]
                };
                break; 
            } 
            else if (months >= 12 && roll < 6.0) { 
                updateRelationship(updatedChar, comp.id, partner.id, true, true);
                addMemory(updatedChar, `${comp.name}와 ${partner.name} 결혼`);
                eventResult = {
                    type: 'levelup',
                    title: '동료 간 결혼 축보!',
                    message: `교제한 지 ${Math.floor(months/12)}년이 된 ${comp.name}와(과) ${partner.name}이(가) 정식으로 부부의 연을 맺었습니다.`,
                    items: [{ label: '관계', before: '연인', after: '부부' }]
                };
                break;
            }
        }
    }

    return { updatedChar, eventResult };
};

export const allCompanionsFind = (char: Character, id: string) => {
    return [...char.companions, ...(char.inactiveCompanions || [])].find(c => c.id === id);
};

export const updateRelationship = (char: Character, id1: string, id2: string, isLover: boolean, isSpouse: boolean) => {
    const update = (c: Companion) => {
        if (c.id === id1 || c.id === id2) {
            return { 
                ...c, 
                isLover, 
                isSpouse, 
                partnerId: isLover ? c.partnerId : undefined,
                partnerName: isLover ? c.partnerName : undefined,
                classType: isSpouse ? c.classType.includes('배우자') ? c.classType : `배우자 (${c.classType})` : c.classType.replace(/배우자\s*\(?|\)?\s*\(Spouse\)/g, '').trim() || "동료"
            };
        }
        return c;
    };
    char.companions = char.companions.map(update);
    if (char.inactiveCompanions) char.inactiveCompanions = char.inactiveCompanions.map(update);
};
