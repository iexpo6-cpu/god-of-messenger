/**
 * 고급학교 행사: 수학여행 (2학년부터, 재학 중 1회)
 * 같은 대륙의 이웃 나라 수도로 떠나 현지 학생과 교류하고, 특산품을 모으고, 랜드마크에서 기념사진을 찍는다.
 */
import { Character, Item, ItemRarity, SimpleStudent } from '../types';
import { WORLD_GEOGRAPHY } from '../constants';

export const isHighTier = (char: Character): boolean => {
    const sd = char.schoolData;
    if (!sd || sd.isGraduated) return false;
    return sd.tier === 'High' || sd.tier === '고급';
};

export const getSchoolTripState = (char: Character) => {
    const grade = char.schoolData?.grade || 1;
    const trip = char.schoolData?.highEvents?.schoolTrip;
    return {
        visible: isHighTier(char),
        eligible: isHighTier(char) && grade >= 2 && !trip,
        done: Boolean(trip),
        grade,
        trip
    };
};

export interface TripDestination {
    nation: string;
    city: string;
    region: string;
    landmark: string;
    specialties: Array<{ name: string; emoji: string; desc: string }>;
    greeting: string;
}

const SPECIALTY_BY_NATION: Record<string, Array<{ name: string; emoji: string; desc: string }>> = {
    대한민국: [{ name: '인삼 정과', emoji: '🍯', desc: '꿀에 졸인 인삼 과자' }, { name: '나전칠기 보석함', emoji: '📦', desc: '자개가 박힌 작은 함' }, { name: '한지 부채', emoji: '🪭', desc: '전통 한지로 만든 부채' }, { name: '호두과자', emoji: '🥮', desc: '고소한 호두가 든 과자' }],
    일본: [{ name: '말차 화과자', emoji: '🍡', desc: '말차 향이 나는 화과자' }, { name: '부적 오마모리', emoji: '🧧', desc: '신사에서 받은 작은 부적' }, { name: '유리 풍경', emoji: '🎐', desc: '바람에 우는 유리 풍경' }, { name: '목각 고양이', emoji: '🐈', desc: '손을 흔드는 목각 고양이' }],
    중국: [{ name: '월병', emoji: '🥮', desc: '달 모양의 전통 과자' }, { name: '비단 손수건', emoji: '🧣', desc: '수놓은 비단 손수건' }, { name: '찻잎 상자', emoji: '🍵', desc: '향 좋은 전통 찻잎' }, { name: '옥 장식', emoji: '💚', desc: '작은 옥 장신구' }]
};
const DEFAULT_SPECIALTIES = (nation: string) => [
    { name: `${nation} 전통 과자`, emoji: '🍪', desc: '현지 시장에서 산 전통 과자' },
    { name: `${nation} 수공예 장식`, emoji: '🧿', desc: '장인이 만든 작은 장식품' },
    { name: `${nation} 향신료 꾸러미`, emoji: '🌶', desc: '이국적인 향신료 묶음' },
    { name: `${nation} 엽서 세트`, emoji: '🖼', desc: '명소가 그려진 엽서' }
];
/** 특산품 그림 (assets/visuals/props). 나라 고유 특산품이 아니면 이름 끝말로 찾는다 */
const SPECIALTY_ART: Record<string, string> = {
    '인삼 정과': 'ginseng', '나전칠기 보석함': 'najeon_box', '한지 부채': 'hanji_fan', '호두과자': 'walnut_cake',
    '말차 화과자': 'wagashi', '부적 오마모리': 'omamori', '유리 풍경': 'wind_chime', '목각 고양이': 'lucky_cat',
    '월병': 'mooncake', '비단 손수건': 'silk_kerchief', '찻잎 상자': 'tea_box', '옥 장식': 'jade',
    '전통 과자': 'cookies', '수공예 장식': 'charm', '향신료 꾸러미': 'spices', '엽서 세트': 'postcards'
};
export const specialtyArt = (name: string) => {
    const key = Object.keys(SPECIALTY_ART).find(k => name === k || name.endsWith(` ${k}`));
    return key ? `${(import.meta as any).env?.BASE_URL || './'}assets/visuals/props/${SPECIALTY_ART[key]}.webp` : '';
};
const GREETING: Record<string, string> = { 일본: '곤니치와! 어디서 왔어요?', 중국: '니하오! 수학여행 왔구나?', 미국: 'Hey! Welcome to our city!', 영국: 'Hello there! Enjoying the trip?' };

/** 가까운 나라 (없으면 같은 대륙 아무 나라) */
const NEIGHBORS: Record<string, string[]> = {
    대한민국: ['일본', '중국'], 북한: ['중국', '대한민국'], 일본: ['대한민국', '중국'], 중국: ['대한민국', '일본', '베트남'],
    베트남: ['중국', '태국'], 태국: ['베트남', '말레이시아'], 말레이시아: ['싱가포르', '태국', '인도네시아'], 싱가포르: ['말레이시아', '인도네시아'],
    인도네시아: ['말레이시아', '싱가포르', '필리핀'], 필리핀: ['베트남', '인도네시아'], 인도: ['태국'], 사우디아라비아: ['UAE', '이스라엘'],
    UAE: ['사우디아라비아', '이란'], 이스라엘: ['사우디아라비아'], 이란: ['UAE'],
    영국: ['프랑스', '아일랜드', '스코틀랜드'], 스코틀랜드: ['영국', '아일랜드'], 아일랜드: ['영국', '스코틀랜드'], 프랑스: ['독일', '스페인', '이탈리아', '벨기에', '스위스'],
    독일: ['프랑스', '오스트리아', '네덜란드', '폴란드', '스위스', '체코'], 이탈리아: ['프랑스', '스위스', '오스트리아'], 스페인: ['포르투갈', '프랑스'], 포르투갈: ['스페인'],
    네덜란드: ['벨기에', '독일'], 벨기에: ['네덜란드', '프랑스'], 스위스: ['독일', '프랑스', '이탈리아', '오스트리아'], 오스트리아: ['독일', '스위스', '헝가리', '체코'],
    스웨덴: ['노르웨이', '핀란드', '덴마크'], 노르웨이: ['스웨덴'], 덴마크: ['스웨덴', '독일'], 핀란드: ['스웨덴', '러시아'], 폴란드: ['독일', '체코', '우크라이나'],
    우크라이나: ['폴란드', '루마니아'], 체코: ['독일', '오스트리아', '폴란드'], 헝가리: ['오스트리아', '루마니아'], 루마니아: ['헝가리', '우크라이나'], 그리스: ['터키', '이탈리아'],
    터키: ['그리스'], 러시아: ['핀란드', '우크라이나'], 미국: ['캐나다', '멕시코'], 캐나다: ['미국'], 멕시코: ['미국'], 브라질: ['아르헨티나'], 아르헨티나: ['브라질'],
    호주: ['뉴질랜드'], 뉴질랜드: ['호주'], 이집트: ['모로코'], 모로코: ['이집트'], 나이지리아: ['케냐'], 케냐: ['나이지리아', '남아공'], 남아공: ['케냐']
};

/** 이웃 나라 수도 (없으면 같은 나라 다른 도시) */
export const pickTripDestination = (char: Character): TripDestination => {
    const loc = char.currentLocation;
    const region = loc?.region || '아시아';
    const myNation = loc?.nation || (char as any).nation || '대한민국';
    const all = Object.keys(WORLD_GEOGRAPHY[region] || {}).filter(n => n !== myNation);
    const near = (NEIGHBORS[myNation] || []).filter(n => all.includes(n));
    const nations = near.length > 0 ? near : all;
    let nation = myNation;
    let city = '';
    if (nations.length > 0) {
        nation = nations[Math.floor(Math.random() * nations.length)];
        city = WORLD_GEOGRAPHY[region][nation].capital;
    } else {
        const cities = (WORLD_GEOGRAPHY[region]?.[myNation]?.cities || []).filter(c => c !== loc?.city);
        city = cities[0] || '수도';
    }
    return {
        nation,
        city,
        region,
        landmark: `${city} 대광장 기념탑`,
        specialties: SPECIALTY_BY_NATION[nation] || DEFAULT_SPECIALTIES(nation),
        greeting: GREETING[nation] || `안녕! ${city}에 온 걸 환영해!`
    };
};

export interface SchoolTripOutcome {
    dest: TripDestination;
    locals: number; // 0~3
    souvenirs: string[]; // 받은 특산품 이름
    photo: boolean;
    friend: SimpleStudent | null;
    /** 여행 중 직접 조작에 성공해 얻은 추가 평판 */
    bonusRep?: number;
}

export const applySchoolTripResult = (char: Character, o: SchoolTripOutcome): { nextChar: Character; summary: string; insight: number } => {
    const insight = o.locals + o.souvenirs.length + (o.photo ? 1 : 0); // 0~7
    const wis = 1 + Math.floor(insight / 3);
    const int = o.photo ? 1 : 0;
    const rep = 5 + insight * 2 + (o.bonusRep || 0);
    const prev = (char.stats || {}) as any;
    let next: Character = {
        ...char,
        stats: { ...prev, wis: (prev.wis || 10) + wis, ...(int ? { int: (prev.int || 10) + int } : {}) }
    };
    const items: Item[] = o.souvenirs.map((name, i) => {
        const sp = o.dest.specialties.find(s => s.name === name);
        return {
            id: `trip_${Date.now()}_${i}`,
            name: `${sp?.emoji || '🎁'} ${name}`,
            type: 'Etc',
            rarity: ItemRarity.MAGIC,
            description: `수학여행으로 간 ${o.dest.nation} ${o.dest.city}에서 받은 특산품. ${sp?.desc || ''}`,
            quantity: 1,
            price: 800,
            originNation: o.dest.nation,
            imageUrl: specialtyArt(name) || undefined
        };
    });
    next = { ...next, inventory: [...((next as any).inventory || []), ...items] } as Character;
    if (next.schoolData) {
        next = {
            ...next,
            schoolData: {
                ...next.schoolData,
                reputation: (next.schoolData.reputation || 0) + rep,
                highEvents: {
                    ...(next.schoolData.highEvents || {}),
                    schoolTrip: { grade: next.schoolData.grade || 2, nation: o.dest.nation, city: o.dest.city, date: char.currentDate || '', insight }
                }
            }
        };
    }
    let friendText = '';
    if (o.friend && !(next.socialNetwork || []).some(s => s.id === o.friend!.id)) {
        next = {
            ...next,
            socialNetwork: [...(next.socialNetwork || []), { ...o.friend, affection: 20, memories: [`${char.currentDate || ''} ${char.name}이(가) 수학여행으로 ${o.dest.city}에 왔을 때 친구가 되었다.`] }]
        };
        friendText = ` · ${o.dest.nation} 친구 ${o.friend.name}`;
    }
    const summary = `수학여행(${o.dest.nation} ${o.dest.city}) 견문 ${insight}/7 · WIS +${wis}${int ? `, INT +${int}` : ''} · 평판 +${rep}${items.length ? ` · 특산품 ${items.length}개` : ''}${friendText}`;
    return { nextChar: next, summary, insight };
};
