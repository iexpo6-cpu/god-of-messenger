/**
 * 도보 탐험 필드 등 도시 밖에서 "야외 사냥터 입장"을 요청할 때 쓰는 이벤트.
 * 메인 화면의 CityMapBoard가 받아서 야외 사냥터 캔버스(OutskirtsRpgCanvas)를 바로 연다.
 */
export const OPEN_OUTSKIRTS_CANVAS_EVENT = 'shinryoku:open-outskirts-canvas';

export const requestOpenOutskirtsCanvas = () => {
    window.dispatchEvent(new CustomEvent(OPEN_OUTSKIRTS_CANVAS_EVENT));
};
