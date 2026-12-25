import { cafeteriaRush } from './cafeteriaRush';
import { forbiddenNote, hallwayFight, lostWallet, popQuiz, secretTraining, seniorBully, strayBeast, teacherErrand, worriedMate } from './scenes';
import type { IncidentScript } from './types';

/** 사건 id → 장면. schoolIncidentService의 사건 10개가 모두 있어야 한다 */
export const INCIDENT_SCRIPTS: Record<string, IncidentScript> = {
    hallway_fight: hallwayFight,
    lost_wallet: lostWallet,
    senior_bully: seniorBully,
    forbidden_note: forbiddenNote,
    pop_quiz: popQuiz,
    worried_mate: worriedMate,
    stray_beast: strayBeast,
    teacher_errand: teacherErrand,
    cafeteria_rush: cafeteriaRush,
    secret_training: secretTraining,
};
