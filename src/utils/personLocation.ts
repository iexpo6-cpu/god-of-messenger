/**
 * 인물(동료·NPC)의 현재 위치 계산.
 * utils.ts에서 그대로 옮긴 코드다. 기존 import 경로(utils)는 utils.ts가 다시 내보내서 그대로 쓸 수 있다.
 */
import { Character, GameLocation } from '../types';
import { WORLD_GEOGRAPHY } from '../constants';

/**
 * [NEW] 인물(NPC / 동료 / 과거 인연 / 성전 방문자 등)의 현재 위치(Location) 조회/결정 함수
 */
export const getPersonLocation = (person: any, character: Character): GameLocation => {
    if (!person) {
        return character.currentLocation || { region: '아시아', nation: '대한민국', city: '서울' };
    }

    // 1. 파티에 포함된 활성 동료인 경우 -> 플레이어와 항상 동일한 위치
    const isActiveCompanion = (character.companions || []).some(c => c.id === person.id);
    if (isActiveCompanion && character.currentLocation) {
        return character.currentLocation;
    }

    // 1-5. 대기 중인 동료인 경우 -> 파견지 또는 기지 위치
    const isInactiveCompanion = (character.inactiveCompanions || []).some(c => c.id === person.id);
    if (isInactiveCompanion) {
        const dispatchMission = character.base?.dispatched?.find(d => d.companionId === person.id);
        if (dispatchMission && dispatchMission.destination) {
            return dispatchMission.destination;
        }
        if (character.base?.location) {
            return character.base.location;
        }
    }

    // 2. 과거 인연(isPastConnection) 또는 socialNetwork에 등록된 지인 여부 확인
    // 과거 인연이나 지인은 학교에 얽매이지 않고 자기 고유의 거주지/도시를 가짐
    const isInSocialNetwork = (character.socialNetwork || []).some(n => n.id === person.id);
    const isPast = Boolean(
        person.isPastConnection || 
        isInSocialNetwork ||
        !character.schoolData?.enrolled
    );

    // 3. 순수하게 현재 학교/동아리에 함께 재학 중인 동급생인 경우 -> 플레이어 학교/도시
    if ((person.origin === 'School' || person.origin === 'Club') && !isPast && character.schoolData?.enrolled) {
        const charNation = character.nation || '대한민국';
        const charCity = character.currentLocation?.city || '서울';
        return {
            region: character.currentLocation?.region || '아시아',
            nation: charNation,
            city: charCity
        };
    }

    // 4. 성전 출신 인물
    if (person.origin === 'Temple') {
        if (person.originName && person.originName.includes('양의 기운')) {
            return { region: '신계', nation: '양의 기운의 성전', city: '태양의 사자의 성전' };
        }
        if (person.originName && person.originName.includes('음의 기운')) {
            return { region: '신계', nation: '음의 기운의 성전', city: '월광의 사자의 성' };
        }
        return { region: '신계', nation: '신의 성소', city: '신의 거처' };
    }

    // 5. 결정론적 해시 계산 (ID/이름 기반) - 난수 고정으로 항상 일관된 위치 유지
    const seedStr = String(person.id || person.name || 'default');
    let hash = 0;
    for (let i = 0; i < seedStr.length; i++) {
        hash = (hash * 31 + seedStr.charCodeAt(i)) % 10000000;
    }
    hash = Math.abs(hash);

    // 6. 인물의 국적(nation) 정규화 및 결정
    let targetNation = person.nation || person.originNation;

    // 국적 별칭 정규화 (WORLD_GEOGRAPHY 키 매핑)
    const nationAliasMap: Record<string, string> = {
        '엘프국': '미르탈 숲연합',
        '수인국': '레오니스 투기국',
        '마족국': '네크로디움 제국',
        '남아프리카공화국': '남아공',
        '영국': '영국',
        '스코틀랜드': '스코틀랜드'
    };

    if (targetNation && nationAliasMap[targetNation]) {
        targetNation = nationAliasMap[targetNation];
    }

    // 국적이 없거나 '기타'인 경우 종족 및 해시 기반으로 현실적인 출신국 배정
    if (!targetNation || targetNation === '기타') {
        const race = person.race;
        if (race === 'Elf' || race === '엘프') targetNation = '미르탈 숲연합';
        else if (race === 'Beast' || race === '수인') targetNation = '레오니스 투기국';
        else if (race === 'Demon' || race === '마족') targetNation = '임페리얼 제국';
        else if (race === 'Celestial' || race === 'Angel') targetNation = '신의 성소';
        else if (person.currentLocation?.nation && person.currentLocation.nation !== '기타') {
            targetNation = person.currentLocation.nation;
        } else {
            // 다국적 인물 풀에서 고르게 분배
            const fallbackNations = ['대한민국', '일본', '미국', '영국', '독일', '프랑스', '중국', '호주', '캐나다', '스페인', '이탈리아', '러시아'];
            targetNation = fallbackNations[hash % fallbackNations.length];
        }
    }

    // 7. 일정 적은 확률 (15%)로 해외/타국 도시 체류 (유학, 방랑, 모험, 외교/파견 등)
    const isAbroad = (hash % 100) < 15;

    if (isAbroad) {
        const foreignLocations: GameLocation[] = [];
        for (const [regionName, nations] of Object.entries(WORLD_GEOGRAPHY)) {
            for (const [natName, natData] of Object.entries(nations)) {
                if (natName !== targetNation) {
                    const cities = natData.cities && natData.cities.length > 0 ? natData.cities : [natData.capital || '수도'];
                    cities.forEach(city => {
                        foreignLocations.push({
                            region: regionName,
                            nation: natName,
                            city: city
                        });
                    });
                }
            }
        }

        if (foreignLocations.length > 0) {
            const foreignIndex = Math.floor(hash / 100) % foreignLocations.length;
            return foreignLocations[foreignIndex];
        }
    }

    // 8. 기본 (85%): 본인 국적(targetNation)의 다양한 도시에 고르게 거주
    for (const [regionName, nations] of Object.entries(WORLD_GEOGRAPHY)) {
        if (nations[targetNation]) {
            const nationData = nations[targetNation];
            const cities = nationData.cities && nationData.cities.length > 0 
                ? nationData.cities 
                : [nationData.capital || '수도'];

            const cityIndex = Math.floor(hash / 7) % cities.length;
            const assignedCity = cities[cityIndex];

            return {
                region: regionName,
                nation: targetNation,
                city: assignedCity
            };
        }
    }

    // 9. 폴백
    return {
        region: character.currentLocation?.region || '아시아',
        nation: targetNation,
        city: '수도'
    };
};
