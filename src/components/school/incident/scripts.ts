import { cafeteriaRush } from './cafeteriaRush';
import type { IncidentScript } from './types';

/** 장면이 만들어진 사건. 여기 없는 사건은 기존 연출(걸어와 말하기 + 선택 창)을 쓴다 */
export const INCIDENT_SCRIPTS: Record<string, IncidentScript> = {
    cafeteria_rush: cafeteriaRush,
};
