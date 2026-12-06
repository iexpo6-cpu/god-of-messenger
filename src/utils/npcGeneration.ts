/**
 * NPC 이름·레벨·급우·토너먼트 대진 생성 (같은 구간에 있던 세이브 슬롯 키·날짜 차이 함수 포함).
 * utils.ts에서 그대로 옮긴 코드다. 기존 import 경로(utils)는 utils.ts가 다시 내보내서 그대로 쓸 수 있다.
 */
import { NATION_DATA, WORLD_GEOGRAPHY } from '../constants';
import { MilitaryRank, MercenaryRank, ClassTier, SchoolTier, SimpleStudent, JobType, TournamentMatch } from '../types';
import { generateCompanionStats, generateDefaultVisualUrl } from './enemyGeneration';
import { assignRandomCombatStyle } from './combatStyleUtils';

const MBTI_POOL = ["INTJ", "INFJ", "ENTJ", "ENFJ", "ISTJ", "ISFJ", "ESTJ", "ESFJ", "ISTP", "ISFP", "ESTP", "ESFP", "INTP", "INFP", "ENTP", "ENFP"];

const APPEARANCE_POOL = {
    M: [
        "안경을 쓴 지적인 분위기의 학생", 
        "운동으로 다져진 탄탄한 체격의 소년", 
        "장난기 가득한 개구쟁이 얼굴의 남학생", 
        "깔끔하고 단정한 모범생 스타일", 
        "조금은 거친 반항아적 매력의 학생",
        "차분하고 명상적인 분위기의 소년",
        "항상 책을 들고 다니는 학구적인 모습"
    ],
    F: [
        "긴 생머리에 청순한 인상의 학생", 
        "숏컷이 잘 어울리는 활기찬 소녀", 
        "섬세하고 우아한 분위기의 여학생", 
        "발랄한 장식이 돋보이는 외모의 소녀", 
        "안경 뒤로 날카로운 눈매의 수재",
        "조용하지만 단단한 의지가 느껴지는 인상",
        "예술가적인 감수성이 엿보이는 신비로운 모습"
    ]
};

export const getDaysDiff = (d1: string, d2: string): number => {
    try {
        const date1 = new Date(d1);
        const date2 = new Date(d2);
        const diffTime = date2.getTime() - date1.getTime();
        return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    } catch {
        return 0;
    }
};

export const getRaceByNation = (nation: string): string => {
    if (nation === "미르탈 숲연합") return "엘프";
    if (nation === "레오니스 투기국") return "수인";
    if (nation === "네크로디움 제국" || nation === "임페리얼 제국") return "마인";
    return "인간";
};

export const getSavePrefix = (): string => {
    const key = process.env.API_KEY || 'default';
    const suffix = key.length > 8 ? key.substring(key.length - 8) : 'anon';
    return `shinryoku_${suffix}`;
};

export const getSaveSlotKey = (slot: number): string => {
    return `${getSavePrefix()}_save_${slot}`;
};

export const extractSurname = (fullName: string, nation: string): string => {
    const nationData = NATION_DATA[nation] || NATION_DATA["대한민국"];
    const order = nationData.order;
    const surnames = nationData.surnames;
    
    if (order === 'SN') {
        const sortedSurnames = [...surnames].sort((a, b) => b.length - a.length);
        for (const s of sortedSurnames) {
            if (fullName.startsWith(s)) return s;
        }
        return fullName[0] || ""; 
    } else {
        const parts = fullName.trim().split(/\s+/);
        return parts[parts.length - 1] || "";
    }
};

export const generateNameWithSurname = (surname: string, nation: string, gender?: 'male' | 'female' | 'neutral'): string => {
    const nationData = NATION_DATA[nation] || NATION_DATA["대한민국"];
    const namesObj = nationData.names;
    const order = nationData.order;
    
    let pool: string[] = [];
    if (gender && namesObj[gender] && namesObj[gender].length > 0) {
        pool = namesObj[gender];
    } else {
        pool = [...namesObj.male, ...namesObj.female, ...namesObj.neutral];
    }
    
    const n = pool[Math.floor(Math.random() * pool.length)];
    return order === 'SN' ? `${surname}${n}` : `${n} ${surname}`;
};

export const generateMilitaryLevelByRank = (rank: MilitaryRank): number => {
    let min = 1, max = 30;
    switch (rank) {
        case MilitaryRank.PVT: case MilitaryRank.PFC: min = 1; max = 30; break;
        case MilitaryRank.CPL: case MilitaryRank.SGT: min = 30; max = 50; break;
        case MilitaryRank.SSG: min = 51; max = 70; break;
        case MilitaryRank.SFC: min = 71; max = 90; break;
        case MilitaryRank.MSG: min = 91; max = 110; break;
        case MilitaryRank.WSG: min = 111; max = 140; break;
        case MilitaryRank.SLT: case MilitaryRank.FLT: min = 141; max = 180; break;
        case MilitaryRank.CPT: min = 181; max = 220; break;
        case MilitaryRank.MAJ: min = 221; max = 260; break;
        case MilitaryRank.LTC: min = 261; max = 300; break;
        case MilitaryRank.COL: min = 301; max = 350; break;
        case MilitaryRank.BG: min = 351; max = 400; break;
        case MilitaryRank.MG: min = 401; max = 450; break;
        case MilitaryRank.LG: min = 451; max = 500; break;
        case MilitaryRank.GEN: min = 501; max = 800; break;
        default: min = 1; max = 30;
    }
    return Math.floor(Math.random() * (max - min + 1)) + min;
};

export const generateLevelByRank = (rank: MercenaryRank): number => {
    let min = 1, max = 30;
    switch (rank) {
        case MercenaryRank.F: case MercenaryRank.E: case MercenaryRank.D: min = 1; max = 30; break;
        case MercenaryRank.C: min = 31; max = 60; break;
        case MercenaryRank.B: min = 61; max = 100; break;
        case MercenaryRank.A: min = 101; max = 200; break;
        case MercenaryRank.S: min = 201; max = 300; break;
        case MercenaryRank.SS: min = 301; max = 500; break;
        case MercenaryRank.SSS: min = 501; max = 700; break;
        default: min = 1; max = 30;
    }
    return Math.floor(Math.random() * (max - min + 1)) + min;
};

export const getTierByLevel = (level: number): ClassTier => {
    if (level >= 1000) return ClassTier.FINAL;
    if (level >= 300) return ClassTier.LAST;
    if (level >= 100) return ClassTier.SECOND;
    if (level >= 30) return ClassTier.FIRST;
    return ClassTier.NONE;
};

export const getStatPointsPerLevel = (entity: { level: number; classTier?: ClassTier; firstClassName?: string; secondClassName?: string; lastClassName?: string; finalClassName?: string }): number => {
    if (entity.level < 30) return 5;
    const tier = entity.classTier || getTierByLevel(entity.level);
    if (tier === ClassTier.FINAL || !!entity.finalClassName || entity.level >= 1000) return 50;
    if (tier === ClassTier.LAST || !!entity.lastClassName || entity.level >= 300) return 30;
    if (tier === ClassTier.SECOND || !!entity.secondClassName || entity.level >= 100) return 20;
    if (tier === ClassTier.FIRST || !!entity.firstClassName || entity.level >= 30) return 10;
    return 5;
};

export const generateName = (nation: string, gender?: 'male' | 'female' | 'neutral'): string => {
    const nationData = NATION_DATA[nation] || NATION_DATA["대한민국"];
    const surnames = nationData.surnames;
    const namesObj = nationData.names;
    const order = nationData.order;
    
    let pool: string[] = [];
    if (gender && namesObj[gender] && namesObj[gender].length > 0) {
        pool = namesObj[gender];
    } else {
        pool = [...namesObj.male, ...namesObj.female, ...namesObj.neutral];
    }
    
    const s = surnames[Math.floor(Math.random() * surnames.length)];
    const n = pool[Math.floor(Math.random() * pool.length)];
    return order === 'SN' ? `${s}${n}` : `${n} ${s}`;
};
export const generateClassmates = (
    schoolNation: string, 
    totalCount: number, 
    tier?: SchoolTier, 
    grade?: number, 
    persistedStudents: SimpleStudent[] = [], 
    playerClassNumber: number = 1,
    existingRival?: any,
    noRival: boolean = false,
    currentYear: number = 2000
): SimpleStudent[] => {
    const students: SimpleStudent[] = [];
    const allNations = Object.keys(NATION_DATA);

    const updatedPersisted = persistedStudents.map(student => {
        const nextStudent = { ...student };
        nextStudent.level += 1;
        
        // birthYear 기반 나이 계산
        if (nextStudent.birthYear) {
            nextStudent.age = (currentYear - nextStudent.birthYear) + "세";
        } else {
            const ageNum = parseInt(nextStudent.age.replace(/[^0-9]/g, '')) + 1;
            nextStudent.age = ageNum + "세";
            nextStudent.birthYear = currentYear - ageNum;
        }

        if (nextStudent.stats) {
            nextStudent.stats.str = (nextStudent.stats.str || 0) + 5;
            nextStudent.stats.int = (nextStudent.stats.int || 0) + 5;
            nextStudent.stats.def = (nextStudent.stats.def || 0) + 5;
            nextStudent.stats.agi = (nextStudent.stats.agi || 0) + 5;
            nextStudent.stats.hp = (nextStudent.stats.hp || 100) + 100;
        }

        const staysInSameClass = Math.random() < 0.3;
        nextStudent.classNumber = staysInSameClass 
            ? playerClassNumber 
            : Math.floor(Math.random() * 5) + 1;

        return nextStudent;
    });

    students.push(...updatedPersisted);

    let baseStatMin = 5;
    let baseStatMax = 10;
    let baseAgeNum = 11;
    
    if (tier === 'Elementary' || tier === '초급') { baseStatMin = 1; baseStatMax = 5; baseAgeNum = 11; }
    else if (tier === 'Middle' || tier === '중급') { baseStatMin = 10; baseStatMax = 20; baseAgeNum = 14; }
    else if (tier === 'High' || tier === '고급') { baseStatMin = 30; baseStatMax = 40; baseAgeNum = 17; }
    else if (tier === 'University') { baseStatMin = 50; baseStatMax = 120; baseAgeNum = 20; }

    const gradeBonus = (grade || 1) * 5;
    baseStatMin += gradeBonus;
    baseStatMax += gradeBonus;

    const rivalIndex = (existingRival || noRival) ? -1 : Math.floor(Math.random() * totalCount);

    const remainingCount = Math.max(0, totalCount - updatedPersisted.length);

    for(let i = 0; i < remainingCount; i++) {
        let studentNation = schoolNation;
        if (Math.random() < 0.2) {
            studentNation = allNations[Math.floor(Math.random() * allNations.length)];
        }

        let level = 1;
        const jitter = Math.floor(Math.random() * 5) - 2;
        const isProdigy = Math.random() < 0.15;

        if (tier === 'Elementary' || tier === '초급') {
            const base = grade === 1 ? 3 : grade === 2 ? 8 : 13;
            level = base + jitter + (isProdigy ? 3 : 0);
            level = Math.max(1, Math.min(isProdigy ? 18 : 15, level));
        } else if (tier === 'Middle' || tier === '중급') {
            const base = grade === 1 ? 18 : grade === 2 ? 23 : 28;
            level = base + jitter + (isProdigy ? 4 : 0);
            level = Math.max(16, Math.min(isProdigy ? 34 : 30, level));
        } else if (tier === 'High' || tier === '고급') {
            const base = grade === 1 ? 34 : grade === 2 ? 41 : 47;
            level = base + jitter + (isProdigy ? 6 : 0);
            level = Math.max(31, Math.min(isProdigy ? 56 : 50, level));
        } else if (tier === 'University') {
            level = 52 + Math.floor(Math.random() * 18) + jitter;
        }
        level = Math.max(1, level);

        const ageNum = baseAgeNum + (grade ? grade - 1 : Math.floor(Math.random() * 3));
        const finalAge = ageNum + "세";
        const finalBirthYear = currentYear - ageNum;
        
        const isRival = i === rivalIndex;
        
        const gender = Math.random() > 0.5 ? '남성' : '여성';
        const genderKey = gender === '남성' ? 'M' : 'F';
        const genderParam = gender === '남성' ? 'male' : 'female';
        
        const fullName = generateName(studentNation, genderParam);
        
        const personality = MBTI_POOL[Math.floor(Math.random() * MBTI_POOL.length)];
        const appearance = APPEARANCE_POOL[genderKey][Math.floor(Math.random() * APPEARANCE_POOL[genderKey].length)];
        const race = getRaceByNation(studentNation);

        // generateCompanionStats 기반 스탯 생성
        const companionBaseStats = generateCompanionStats(level);
        if (isRival) {
            companionBaseStats.str += 10;
            companionBaseStats.int += 10;
            companionBaseStats.def += 10;
            companionBaseStats.agi += 10;
            companionBaseStats.wis = (companionBaseStats.wis || 10) + 10;
            companionBaseStats.ctrl = (companionBaseStats.ctrl || 10) + 10;
            companionBaseStats.hp += 100;
            companionBaseStats.maxHp = (companionBaseStats.maxHp || companionBaseStats.hp) + 100;
            companionBaseStats.mp += 50;
            companionBaseStats.maxMp = (companionBaseStats.maxMp || companionBaseStats.mp) + 50;
        }

        students.push(assignRandomCombatStyle({
            id: `student_${Date.now()}_new_${i}_${Math.floor(Math.random()*1000)}`,
            name: fullName,
            age: finalAge,
            birthYear: finalBirthYear,
            gender: gender,
            nation: studentNation,
            level: level,
            classType:"학생",
            job:JobType.STUDENT,
            personality: personality,
            appearance: appearance,
            stats: companionBaseStats,
            affection: 0,
            respect: isRival ? 10 : undefined,
            tension: isRival ? 50 : undefined,
            isRival: isRival,
            // @ts-ignore
            race: race,
            visualUrl: generateDefaultVisualUrl(fullName, studentNation, race, gender),
            classNumber: playerClassNumber 
        }, true) as any);
    }
    if (existingRival) {
        students.push({ ...existingRival, isRival: true });
    }
    return students;
};

export const generateTournamentBracket = (currentNation: string, totalParticipants: number, playerName: string, scope: 'School' | 'National' | 'World' = 'School'): { matches: TournamentMatch[], opponentName: string } => {
    const matches: TournamentMatch[] = [];
    const startRound = totalParticipants;
    const targetNation = currentNation && NATION_DATA[currentNation] ? currentNation : "대한민국";
    
    const getOpp = (): string => {
        if (scope === 'World') {
            const nations = Object.keys(NATION_DATA);
            const rndNation = nations[Math.floor(Math.random() * nations.length)];
            const gender = Math.random() < 0.5 ? 'male' : 'female';
            const name = generateName(rndNation, gender);
            return `${name} [${rndNation} 대표]`;
        } else if (scope === 'National') {
            let cities: string[] = [];
            for (const region in WORLD_GEOGRAPHY) {
                if (WORLD_GEOGRAPHY[region][targetNation]) {
                    cities = WORLD_GEOGRAPHY[region][targetNation].cities;
                    break;
                }
            }
            if (cities.length === 0) cities = ['수도', '동부', '서부', '남부', '북부'];
            const rndCity = cities[Math.floor(Math.random() * cities.length)];
            const gender = Math.random() < 0.5 ? 'male' : 'female';
            const name = generateName(targetNation, gender);
            return `${name} [${rndCity} 대표]`;
        } else {
            const gender = Math.random() < 0.5 ? 'male' : 'female';
            return generateName(targetNation, gender);
        }
    };

    if (startRound >= 64) {
        matches.push({ id: 100, round: 64, p1: playerName, p2: getOpp() });
        for (let i = 101; i <= 131; i++) matches.push({ id: i, round: 64, p1: getOpp(), p2: getOpp() });
    }
    if (startRound >= 32) {
        matches.push({ id: 1, round: 32, p1: startRound >= 64 ? 'Winner 100' : playerName, p2: getOpp() });
        for (let i = 2; i <= 16; i++) matches.push({ id: i, round: 32, p1: getOpp(), p2: getOpp() });
    }
    if (startRound >= 16) {
        matches.push({ id: 17, round: 16, p1: startRound >= 32 ? 'Winner 1' : playerName, p2: getOpp() });
        for (let i = 18; i <= 24; i++) matches.push({ id: i, round: 16, p1: getOpp(), p2: getOpp() });
    }
    if (startRound >= 8) {
        matches.push({ id: 25, round: 8, p1: startRound >= 16 ? 'Winner 17' : playerName, p2: getOpp() });
        for (let i = 26; i <= 28; i++) matches.push({ id: i, round: 8, p1: getOpp(), p2: getOpp() });
    }
    if (startRound >= 4) {
        matches.push({ id: 29, round: 4, p1: startRound >= 8 ? 'Winner 25' : playerName, p2: getOpp() });
        matches.push({ id: 30, round: 4, p1: getOpp(), p2: getOpp() });
    }
    matches.push({ id: 31, round: 2, p1: startRound >= 4 ? 'Winner 29' : playerName, p2: getOpp() });

    let opponentName = "무명";
    if (startRound === 64) opponentName = matches.find(m => m.round === 64 && (m.p1 === playerName || m.id === 100))?.p2 || getOpp();
    else if (startRound === 32) opponentName = matches.find(m => m.round === 32 && (m.p1 === playerName || m.p1 === 'Winner 100' || m.id === 1))?.p2 || getOpp();
    else if (startRound === 16) opponentName = matches.find(m => m.round === 16 && (m.p1 === playerName || m.p1.includes('Winner')))?.p2 || getOpp();
    else if (startRound === 8) opponentName = matches.find(m => m.round === 8 && (m.p1 === playerName || m.p1.includes('Winner')))?.p2 || getOpp();
    else if (startRound === 4) opponentName = matches.find(m => m.round === 4 && (m.p1 === playerName || m.p1.includes('Winner')))?.p2 || getOpp();
    else if (startRound === 2) opponentName = matches.find(m => m.round === 2)?.p2 || getOpp();

    return { matches, opponentName };
};
