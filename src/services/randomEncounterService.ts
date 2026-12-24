import { Character, Companion, Location, GameLocation, JobType, ClassTier } from '../types';
import { generateDefaultVisualUrl, getPersonLocation } from '../utils';
import { SHINRYOKU_TYPES_LIST } from '../constants';

// 날짜, 도시, 인물 ID를 이용해 0~1 사이의 일관된 일일 난수 생성
function getDailySeedRandom(dateStr: string, cityStr: string, personId: string): number {
    const str = `${dateStr}_${cityStr}_${personId}_encounter`;
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = (hash << 5) - hash + str.charCodeAt(i);
        hash |= 0;
    }
    const x = Math.sin(hash) * 10000;
    return x - Math.floor(x);
}

/** 우연한 만남이 일어나는 장소 */
export type EncounterPlace = 'city' | 'commercial' | 'residential' | 'overland' | 'guild' | 'military' | 'gate' | 'outskirts' | 'temple';

export const ENCOUNTER_PLACE_INFO: Record<EncounterPlace, { label: string; strolling: string }> = {
    city: { label: '도심', strolling: '거리를 걷던 중' },
    commercial: { label: '상업지구', strolling: '상업지구를 둘러보던 중' },
    residential: { label: '거주지구', strolling: '거주지구를 거닐던 중' },
    overland: { label: '들길', strolling: '들길을 걷던 중' },
    guild: { label: '용병 길드', strolling: '용병 길드에 들른 참에' },
    military: { label: '군사 사령부', strolling: '군사 사령부를 지나던 중' },
    gate: { label: '성문 밖', strolling: '성문 밖 길목을 지나던 중' },
    outskirts: { label: '도시 외곽', strolling: '도시 외곽을 걷던 중' },
    temple: { label: '신전', strolling: '신전 뜰을 거닐던 중' },
};

/** 도시에서 하루에 우연한 만남이 생길 확률 (장소를 모두 합친 값) */
const CITY_ENCOUNTER_CHANCE = 0.08;
/** 도보 탐험 중 하루에 우연한 만남이 생길 확률 */
const OVERLAND_ENCOUNTER_CHANCE = 0.06;

const isMercenary = (p: any) => p.job === JobType.MERCENARY || Boolean(p.mercenaryRank);
const isSoldier = (p: any) => p.job === JobType.SOLDIER || Boolean(p.militaryRank);
/** 길에서 홀로 마주칠 리 없는 인물 (국왕·사자·마신 등) */
const isExaltedFigure = (p: any) => /국왕|마신|제너럴|의 사자$/.test(String(p.job || ''));

/**
 * 오늘 이 장소에서 우연히 마주칠 인연 한 명을 정한다.
 * 도시에서는 하루에 한 명이 한 장소에만 있으므로, 장소가 늘어도 전체 확률은 그대로다.
 */
export function getRandomEncounterAt(character: Character, currentLoc: Location | GameLocation, place: EncounterPlace): Companion | null {
    if (!currentLoc || !currentLoc.city || !currentLoc.nation) return null;
    const isOverland = place === 'overland';

    const partyIds = new Set([
        ...(character.companions || []).map(c => c.id),
        ...(character.inactiveCompanions || []).map(c => c.id)
    ]);
    const severedIds = new Set(character.severedRelations || []);

    const candidateMap = new Map<string, any>();

    // 1. 학창 시절 동창 (classmates)
    if (character.schoolData?.classmates) {
        character.schoolData.classmates.forEach(s => {
            if (!s.isDead && !partyIds.has(s.id) && !severedIds.has(s.id)) {
                if (!candidateMap.has(s.id)) candidateMap.set(s.id, s);
            }
        });
    }

    // 2. 동아리 부원 (clubMembers)
    if (character.clubData?.clubMembers) {
        character.clubData.clubMembers.forEach(m => {
            if (!m.isDead && !partyIds.has(m.id) && !severedIds.has(m.id)) {
                if (!candidateMap.has(m.id)) candidateMap.set(m.id, m);
            }
        });
    }

    // 3. 성전 접견실 방문자 (templeVisitors)
    if (character.base?.templeVisitors) {
        Object.values(character.base.templeVisitors).forEach((vList: any) => {
            if (Array.isArray(vList)) {
                vList.forEach(v => {
                    if (!v.isDead && !partyIds.has(v.id) && !severedIds.has(v.id)) {
                        if (!candidateMap.has(v.id)) candidateMap.set(v.id, v);
                    }
                });
            }
        });
    }

    // 4. 그 밖의 지인 (학교 밖 인연·군대·용병 인연 등)
    (character.socialNetwork || []).forEach((n: any) => {
        if (n?.id && !n.isDead && !n.isMonster && !partyIds.has(n.id) && !severedIds.has(n.id) && !candidateMap.has(n.id)) {
            candidateMap.set(n.id, n);
        }
    });

    const today = character.currentDate || '2000-01-01';
    const dismissed = (character as any).dismissedRandomEncounters;
    // 오늘 이미 한 명과 만나고 헤어졌으면 더는 나타나지 않는다
    if (dismissed?.date === today && dismissed.ids?.length > 0) return null;

    // 만남이 생기는 날인지 하루에 한 번만 정한다 (같은 날 다시 들어와도 결과가 같다)
    const area = isOverland ? `overland_${currentLoc.nation}` : currentLoc.city;
    if (getDailySeedRandom(today, area, '__global_gate__') >= (isOverland ? OVERLAND_ENCOUNTER_CHANCE : CITY_ENCOUNTER_CHANCE)) {
        return null;
    }

    const scoredCandidates: { person: Companion; score: number }[] = [];

    candidateMap.forEach((person) => {
        if (isExaltedFigure(person)) return;
        const personLoc = getPersonLocation(person, character);
        // 도시에서는 그 도시에 사는 사람, 들길에서는 그 나라에 사는 사람만 마주친다
        if (personLoc && personLoc.nation === currentLoc.nation && (isOverland || personLoc.city === currentLoc.city)) {
            const randVal = getDailySeedRandom(today, area, person.id);
            scoredCandidates.push({ person: person as Companion, score: randVal });
        }
    });

    if (scoredCandidates.length === 0) return null;
    // 하루 최대 1명만 우연한 만남으로 등장
    scoredCandidates.sort((a, b) => a.score - b.score);
    const person = scoredCandidates[0].person;
    if (isOverland) return person;

    // 그 사람이 오늘 있는 곳. 용병은 길드에, 군인은 사령부에 있을 때가 많다
    const places: EncounterPlace[] = ['city', 'commercial', 'residential', 'gate', 'outskirts'];
    if (isMercenary(person)) places.push('guild', 'guild');
    if (isSoldier(person)) places.push('military', 'military');
    // 성전 방문자는 신전 뜰에서 마주칠 때가 많다 (학교는 교정에 동창이 이미 서 있으므로 따로 두지 않는다)
    if (Object.values(character.base?.templeVisitors || {}).some((v: any) => Array.isArray(v) && v.some(x => x.id === person.id))) {
        places.push('temple', 'temple');
    }
    const spot = places[Math.floor(getDailySeedRandom(today, currentLoc.city, `${person.id}_place`) * places.length)];
    return spot === place ? person : null;
}

// 무작위 인연 생성용 성/이름 목록
const LAST_NAMES = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임', '한', '오', '서', '신', '권', '황', '안', '송', '류', '전'];
const MALE_NAMES = ['민준', '서준', '도윤', '예준', '시우', '하준', '주원', '지호', '지후', '준서', '준혁', '성민', '현우', '우진', '건우'];
const FEMALE_NAMES = ['서연', '서윤', '지우', '서현', '하은', '하윤', '민서', '지유', '윤서', '채원', '수아', '지아', '다은', '예은', '소율'];

const JOBS: JobType[] = [
    JobType.STUDENT, JobType.MERCENARY, JobType.TEACHER, JobType.BLACKSMITH, 
    JobType.ALCHEMIST, JobType.CHEF, JobType.TRAINER, JobType.RESEARCHER, JobType.UNEMPLOYED
];

/**
 * 인연 소개 시 새롭게 소개받는 지인 NPC 생성
 */
export function generateIntroducedFriend(introducer: Companion, currentLocation: Location | GameLocation): Companion {
    const isMale = Math.random() < 0.5;
    const gender = isMale ? '남성' : '여성';
    const lastName = LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)];
    const firstNameList = isMale ? MALE_NAMES : FEMALE_NAMES;
    const firstName = firstNameList[Math.floor(Math.random() * firstNameList.length)];
    const name = `${lastName}${firstName}`;

    const job = JOBS[Math.floor(Math.random() * JOBS.length)];
    const shinryokuType = SHINRYOKU_TYPES_LIST[Math.floor(Math.random() * SHINRYOKU_TYPES_LIST.length)];
    const level = Math.max(1, Math.min(30, (introducer.level || 10) + Math.floor(Math.random() * 7) - 3));

    const id = `introduced_${Date.now()}_${Math.floor(Math.random() * 10000)}`;

    const newFriend: Companion = {
        id,
        name,
        gender,
        age: `${17 + Math.floor(Math.random() * 10)}세`,
        race: introducer.race || '인간',
        nation: currentLocation.nation || '대한민국',
        appearance: `${introducer.name}님의 소개로 만난 정다운 인상`,
        // 초상화를 정해 두면 맵·전투 스프라이트가 같은 모습으로 나온다
        visualUrl: generateDefaultVisualUrl(name, currentLocation.nation || '대한민국', introducer.race || '인간', gender),
        personality: '친근함',
        job,
        classType: '전사',
        level,
        currentExp: 0,
        maxExp: level * 100,
        statPoints: 0,
        classTier: ClassTier.NONE,
        shinryokuType,
        stats: {
            str: 10 + Math.floor(Math.random() * 10),
            agi: 10 + Math.floor(Math.random() * 10),
            int: 10 + Math.floor(Math.random() * 10),
            wis: 10 + Math.floor(Math.random() * 10),
            def: 10 + Math.floor(Math.random() * 10),
            ctrl: 10 + Math.floor(Math.random() * 10),
            hp: 200 + level * 20,
            maxHp: 200 + level * 20,
            mp: 100 + level * 10,
            maxMp: 100 + level * 10,
        },
        skills: [],
        equipment: {},
        affection: 15, // 소개받았으므로 기본 호감도 15 부여
        loyalty: 50,
        ...({
            currentLocation: {
                region: currentLocation.region || '아시아',
                nation: currentLocation.nation || '대한민국',
                city: currentLocation.city || '서울'
            }
        } as any)
    };

    return newFriend;
}
