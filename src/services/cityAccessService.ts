import { Character, DiplomaticStatus, NationRelation } from '../types';

/**
 * 도시 출입 판정 — 도시 캔버스·구역 캔버스·도보 탐험 필드가 모두 이 함수 하나로 전쟁/속국 상태를 확인한다.
 * (예전 CityInterface 성문 화면에서만 하던 판정을 캔버스 시대에 맞게 한 곳으로 모음)
 *
 * - open: 평소처럼 출입 가능
 * - war_closed: 우리와 전쟁 중인 나라의 도시 → 성문이 닫혀 구역 출입 불가, 거점 습격·전선 상황실만 가능
 * - vassal_subject: 우리가 그 나라의 속국 → 출입은 되지만 감시·조공 대상
 * - vassal_owner: 우리가 그 나라의 종주국 → 출입 가능, 속국 통치 메뉴 연결
 */
export type CityAccessStatus = 'open' | 'war_closed' | 'vassal_subject' | 'vassal_owner';

export interface CityAccessState {
    status: CityAccessStatus;
    relation?: NationRelation;
    occupation: number;
}

export const getNationRelation = (character: Character, nation: string | undefined): NationRelation | undefined =>
    nation ? character.militaryData?.diplomacy?.[nation] : undefined;

export const isNationAtWarWith = (character: Character, nation: string | undefined): boolean =>
    getNationRelation(character, nation)?.status === DiplomaticStatus.WAR;

export const getCityAccessState = (character: Character, nation: string | undefined): CityAccessState => {
    const relation = getNationRelation(character, nation);
    const occupation = relation?.occupation || 0;
    if (!relation) return { status: 'open', occupation };
    if (relation.status === DiplomaticStatus.WAR) return { status: 'war_closed', relation, occupation };
    if (relation.status === DiplomaticStatus.VASSAL_SUBJECT) return { status: 'vassal_subject', relation, occupation };
    if (relation.status === DiplomaticStatus.VASSAL_OWNER) return { status: 'vassal_owner', relation, occupation };
    return { status: 'open', relation, occupation };
};

/** 현재 교전 중인 나라 목록 (점유율 포함) */
export const getActiveWarFronts = (character: Character): Array<{ nation: string; occupation: number }> =>
    Object.entries(character.militaryData?.diplomacy || {})
        .filter(([, rel]) => rel?.status === DiplomaticStatus.WAR)
        .map(([nation, rel]) => ({ nation, occupation: rel.occupation || 0 }));

/** 속국 관계(종주국·속국)에 있는 나라 목록 */
export const getVassalRelations = (character: Character): Array<{ nation: string; status: DiplomaticStatus }> =>
    Object.entries(character.militaryData?.diplomacy || {})
        .filter(([, rel]) => rel?.status === DiplomaticStatus.VASSAL_OWNER || rel?.status === DiplomaticStatus.VASSAL_SUBJECT)
        .map(([nation, rel]) => ({ nation, status: rel.status }));
