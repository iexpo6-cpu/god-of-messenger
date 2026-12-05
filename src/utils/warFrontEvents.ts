/**
 * 전선 상황실(FrontlineModal)·거점 습격 전술판(WarTacticsModal)을 어디서든 열 때 쓰는 이벤트.
 * 도시 성문·도보 탐험 필드의 아군 전선 진지·군사 구역 작전 게시판이 보내고, 화면에 하나만 있는 WarFrontHost가 받아서 띄운다.
 *
 * nation을 비우면 교전국·속국 목록에서 고르는 화면부터 연다.
 */
export const OPEN_WAR_FRONT_EVENT = 'shinryoku:open-war-front';

export type WarFrontView = 'frontline' | 'raid';

export interface WarFrontRequest {
    nation?: string;
    view?: WarFrontView;
}

export const requestOpenWarFront = (req: WarFrontRequest = {}) => {
    window.dispatchEvent(new CustomEvent<WarFrontRequest>(OPEN_WAR_FRONT_EVENT, { detail: req }));
};
