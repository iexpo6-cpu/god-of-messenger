import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Character, ClassTier, ClubType, CombatStyle, Companion, JobType, SchoolTier, SimpleStudent, WeaponType } from '../types';
import { isCanvasCovered } from '../services/perfMode';
import { drawCanvasNightOverlay, isNightTime } from '../utils/canvasNightOverlay';
import { isCanvasTouchMoveEnabled } from '../utils/canvasTouchMove';
import { SchoolVisualEvent, parseSchooltimeLogsToVisualEvents, drawSchoolCutsceneBubble } from '../utils/schoolEventVisualizer';
import { CanvasCharacterHud } from './CanvasCharacterHud';
import { MapLoadingOverlay, useMapAssetsReady } from './MapLoadingOverlay';
import { CanvasPlaceHint } from './CanvasPlaceHint';
import { UnifiedCanvasDpad } from './UnifiedCanvasDpad';
import { useCanvasZoom } from '../hooks/useCanvasZoom';
import {
    findIllustratedSchoolMap,
    getIllustratedSchoolUrl,
    isSchoolIllusPointBlocked,
    WIDE_HALL_COLS,
    WIDE_HALL_ROWS,
    type SchoolIllusScene
} from '../services/illustratedSchoolMaps';
import { drawSacredDepthOcclusion } from '../services/illustratedSacredMaps';
import { MAX_PARTY_SIZE, SCHOOL_CONFIG, WEAPON_TYPE_KOREAN } from '../constants';
import { addMasteryExp, calculateFinalStats, generateClassmates, generateCompanionStats, generateDefaultVisualUrl, generateName, getRaceByNation, getWeaponTypeFromItem } from '../utils';
import { processTimeSkip } from '../services/timeEngine';
import { calculateLiveSchoolRank } from '../services/SchooltimeEngine';
import { ensureHomeroomTeacher } from '../services/schoolTeacherService';
import { chatWithStudent } from '../services/geminiService';
import { getMonthlyTasks, recordSchoolActivity, SchoolActivity } from '../services/schoolMonthlyTaskService';
import IncidentStage from './school/incident/IncidentStage';
import { INCIDENT_SCRIPTS } from './school/incident/scripts';
import { buildChoiceEventScene, CampusSceneScript, getIncidentCheckChance, resolveSchoolIncident, rollSchoolIncident, SchoolIncident, SchoolIncidentResult } from '../services/schoolIncidentService';
import { getHeldChoiceEventId, getHeldChoiceEventOwner, holdChoiceEvent, releaseChoiceEvent } from '../services/choiceEventGate';
import { buildSchoolEventScenes } from '../services/schoolEventScenes';
import { drawPartyFollowers, PartyTrail, usePartyFollowers } from '../utils/canvasPartyFollowers';
import {
    getBuildingSpriteUrl,
    getCachedCityAssetImage,
    getInteriorPropSpriteUrl,
    getTerrainTileUrl,
    loadCityAssetImage,
    resolveCityCultureKey
} from '../services/cityAssetManifest';
import {
    DIRECTION_ROW_MAP,
    drawFallbackChibiSprite,
    getCachedRpgSpriteImage,
    loadRpgSpriteImage,
    resolveEntityRpgSprite,
    RpgSpriteGenderKey,
    RpgSpriteRegionKey,
    SpriteDirection
} from '../services/rpgSpriteManifest';
import { SpriteWalker } from './EventSceneStage';
import { getCachedSpriteFacePortrait, isSpriteFacePortrait, makeSpriteFacePortrait } from '../services/spriteFacePortrait';
import { CITY_TILE_SIZE } from '../services/cityTilemapEngine';
import { drawTiledLayers, loadTiledMap, TiledMapRuntime } from '../services/tiledMapLoader';
import { drawStreetGate } from './district/districtStreetDecor';
import SchoolModal, { SchoolZone } from './SchoolModal';
import ClubModal from './ClubModal';
import ElementarySportsDayModal from './ElementarySportsDayModal';
import ElementaryFestivalModal from './ElementaryFestivalModal';
import { getElementarySeasonState } from '../services/elementaryEventService';
import MiddleSchoolEventModal from './MiddleSchoolEventModal';
import { getMiddleEventState } from '../services/middleSchoolEventService';
import SchoolTripModal from './SchoolTripModal';
import { getSchoolTripState } from '../services/highSchoolEventService';
import HighSchoolBattleModal from './HighSchoolBattleModal';
import { getHighBattleState } from '../services/highSchoolBattleService';
import { ArrowLeft, BookOpen, DoorOpen, GraduationCap, MessageCircle, Swords, UserPlus, X } from 'lucide-react';

const resolveAcademyTileCulture = (cultureKey: string): string => {
    if (cultureKey.startsWith('shingye')) return 'europe';
    if (cultureKey.startsWith('magye') || cultureKey === 'abyssalon') return 'northern_europe';
    if (cultureKey === 'sylvanar') return 'tropical';
    if (cultureKey === 'feraldia') return 'africa';
    if (cultureKey === 'japan') return 'japan';
    if (cultureKey === 'china') return 'china';
    if (cultureKey === 'korea' || cultureKey === 'asia') return 'east_asia';
    if (cultureKey === 'northern_europe') return 'northern_europe';
    if (cultureKey === 'middle_east' || cultureKey === 'north_africa' || cultureKey === 'central_asia') return 'desert';
    if (cultureKey === 'africa' || cultureKey === 'west_africa' || cultureKey === 'south_africa') return 'africa';
    if (cultureKey === 'south_america' || cultureKey === 'southeast_asia' || cultureKey === 'south_asia' || cultureKey === 'oceania') return 'tropical';
    return 'europe';
};

const resolveAcademyBuildingFolder = (cultureKey: string): string => {
    if (cultureKey.startsWith('shingye')) return 'shingye';
    if (cultureKey.startsWith('magye') || cultureKey === 'abyssalon') return 'magye';
    if (cultureKey === 'sylvanar') return 'sylvanar';
    if (cultureKey === 'feraldia') return 'feraldia';
    if (cultureKey === 'korea' || cultureKey === 'japan' || cultureKey === 'china' || cultureKey === 'asia') return 'east_asia';
    if (cultureKey === 'middle_east' || cultureKey === 'africa' || cultureKey === 'north_africa' || cultureKey === 'west_africa' || cultureKey === 'south_africa' || cultureKey === 'central_asia' || cultureKey === 'south_america' || cultureKey === 'southeast_asia' || cultureKey === 'south_asia' || cultureKey === 'oceania') return 'desert';
    return 'europe';
};

const getAcademyAssetUrl = (relPath: string): string => {
    const base = (((import.meta as any).env?.BASE_URL as string) || '/').replace(/\/?$/, '/');
    return `${base}assets/visuals/academy/${relPath}`;
};
const getEscapePortalAssetUrl = (): string => {
    const base = (((import.meta as any).env?.BASE_URL as string) || '/').replace(/\/?$/, '/');
    return `${base}assets/visuals/escape_portal.png`;
};

interface DivineBookDef {
    id: string;
    propKey: string;
    title: string;
    category: string;
    desc: string;
    ctrlGain: number;
    statKey: 'wis' | 'int' | 'str';
    statGain: number;
    expGain: number;
    hpCost?: number;
    daysElapsed: number;
}

const ACADEMY_DIVINE_BOOKS: DivineBookDef[] = [
    {
        id: 'book_magic_theory',
        propKey: 'bookshelf',
        title: '기초 마법 이론서',
        category: '정규 마법 이론',
        desc: '마력 회로의 구조와 정밀한 마법 제어를 위한 필수 이론서입니다. (3일 경과)',
        ctrlGain: 1,
        statKey: 'int',
        statGain: 2,
        expGain: 50,
        daysElapsed: 3,
    },
    {
        id: 'book_history',
        propKey: 'bookshelf',
        title: '대륙 및 신계 역사서',
        category: '역사 · 전략 연구',
        desc: '과거 신계와 인간 제국의 흥망성쇠를 기록한 고전 역사서입니다. (3일 경과)',
        ctrlGain: 1,
        statKey: 'wis',
        statGain: 2,
        expGain: 50,
        daysElapsed: 3,
    },
    {
        id: 'book_sun',
        propKey: 'book_sun',
        title: '태양과 광휘의 신력서',
        category: '신력 제어 · 광휘',
        desc: '태양신의 빛처럼 신력을 흔들림 없이 제어(CTRL)하는 원리를 담은 성전입니다. (3일 경과)',
        ctrlGain: 2,
        statKey: 'wis',
        statGain: 1,
        expGain: 55,
        daysElapsed: 3,
    },
    {
        id: 'book_element',
        propKey: 'book_element',
        title: '심해·성화의 신력 비전',
        category: '신력 제어 · 원소',
        desc: '물과 불의 상반된 기운을 정교하게 제어(CTRL)하는 비법이 기록되어 있습니다. (3일 경과)',
        ctrlGain: 2,
        statKey: 'str',
        statGain: 1,
        expGain: 55,
        daysElapsed: 3,
    },
    {
        id: 'book_abyss',
        propKey: 'book_abyss',
        title: '금서: 심연과 공허의 신력론',
        category: '금지된 서고',
        desc: '금기시된 공허의 신력을 다루는 위험한 고서. 체력이 소모되지만 제어력(CTRL)이 크게 상승합니다. (3일 경과)',
        ctrlGain: 4,
        statKey: 'int',
        statGain: 2,
        expGain: 90,
        hpCost: 15,
        daysElapsed: 3,
    },
];

type ClassroomSubjectType = 'Combat' | 'Magic' | 'Divine' | 'Strategy' | 'Physical' | 'Weapon';

const CLASSROOM_SUBJECT_ROOMS: Array<{
    type: ClassroomSubjectType;
    title: string;
    statLabel: string;
    mpCost: number;
    tx: number;
    ty: number;
}> = [
    { type: 'Combat', title: '전투학실', statLabel: 'STR / AGI', mpCost: 15, tx: 1.8, ty: 1.7 },
    { type: 'Magic', title: '마법학실', statLabel: 'INT', mpCost: 20, tx: 7.3, ty: 1.7 },
    { type: 'Divine', title: '신력학실', statLabel: 'CTRL', mpCost: 20, tx: 12.8, ty: 1.7 },
    { type: 'Strategy', title: '전략학실', statLabel: 'WIS', mpCost: 15, tx: 1.8, ty: 6.7 },
    { type: 'Physical', title: '체력학실', statLabel: 'DEF / HP', mpCost: 15, tx: 7.3, ty: 6.7 },
    { type: 'Weapon', title: '무기학실', statLabel: '무기 숙련', mpCost: 15, tx: 12.8, ty: 6.7 },
];

const DORM_ROOM_DOORS: Array<{
    id: string;
    gender: '남성' | '여성';
    grade: 1 | 2 | 3;
    label: string;
    tx: number;
    ty: number;
}> = [
    { id: 'dorm_m_1', gender: '남성', grade: 1, label: '남자 1학년실', tx: 2.1, ty: 2.0 },
    { id: 'dorm_m_2', gender: '남성', grade: 2, label: '남자 2학년실', tx: 7.6, ty: 2.0 },
    { id: 'dorm_m_3', gender: '남성', grade: 3, label: '남자 3학년실', tx: 13.1, ty: 2.0 },
    { id: 'dorm_f_1', gender: '여성', grade: 1, label: '여자 1학년실', tx: 2.1, ty: 6.8 },
    { id: 'dorm_f_2', gender: '여성', grade: 2, label: '여자 2학년실', tx: 7.6, ty: 6.8 },
    { id: 'dorm_f_3', gender: '여성', grade: 3, label: '여자 3학년실', tx: 13.1, ty: 6.8 },
];

const CLUB_DESK_SPECS: Array<{ club: ClubType; title: string; desc: string; benefits: string[]; tx: number; ty: number }> = [
    { club: ClubType.MELEE, title: '근접 무기부실', desc: '도검·창·대검 등 근접 무기의 극의를 연마하는 동아리입니다.', benefits: ['STR +1', '근접 무기 숙련 보너스'], tx: 2.0, ty: 1.8 },
    { club: ClubType.RANGED, title: '원거리 무기부실', desc: '활·석궁 등 정밀 사격과 민첩성을 단련하는 동아리입니다.', benefits: ['AGI +1', '원거리 무기 숙련 보너스'], tx: 7.5, ty: 1.8 },
    { club: ClubType.MAGIC_ENG, title: '마법 공학부실', desc: '마법 도구와 신력 증폭 장치를 연구하는 지성의 산실입니다.', benefits: ['INT +1', '마법 무기 숙련 보너스'], tx: 13.0, ty: 1.8 },
    { club: ClubType.COUNCIL, title: '학생회실', desc: '학원의 행정과 예산, 축제를 총괄하는 대표 기구입니다.', benefits: ['학교 평판 상승폭 증가', '학생회 물자 보급'], tx: 3.0, ty: 6.8 },
    { club: ClubType.DISCIPLINARY, title: '선도부실', desc: '교내 질서와 치안을 유지하고 불량배를 단속하는 수호대입니다.', benefits: ['평판 하락 방지', '순찰 전리품 수급'], tx: 12.2, ty: 6.8 },
];

const getInteriorPartitionType = (
    activeRoom: string | null,
    activeClubRoom: ClubType | null,
    activeDormRoom: { gender: '남성' | '여성'; grade: 1 | 2 | 3; label: string } | null,
    c: number,
    r: number
): 'wall' | 'doorway' | null => {
    if (c <= 0 || c >= 17 || r <= 0 || r >= 12) return null;

    if (activeRoom === 'Classroom' || (activeRoom === 'Dormitory' && !activeDormRoom)) {
        // 상단 3개 방 (c: 1..4, 6..10, 12..16 / r: 1..3, 전면 벽 r: 4)
        if ((c === 5 || c === 11) && r >= 1 && r <= 4) return 'wall';
        if (r === 4) {
            if (c === 3 || c === 8 || c === 9 || c === 14) return 'doorway';
            return 'wall';
        }
        // 하단 3개 방 (c: 1..4, 6..10, 12..16 / r: 7..8, 상단 벽 r: 6, 하단 벽 r: 9)
        if ((c === 5 || c === 11) && r >= 6 && r <= 9) return 'wall';
        if (r === 6 || r === 9) {
            if (c === 3 || c === 8 || c === 9 || c === 14) return 'doorway';
            return 'wall';
        }
    }

    if (activeRoom === 'Club' && !activeClubRoom) {
        // 상단 3개 동아리실
        if ((c === 5 || c === 11) && r >= 1 && r <= 4) return 'wall';
        if (r === 4) {
            if (c === 3 || c === 8 || c === 9 || c === 14) return 'doorway';
            return 'wall';
        }
        // 하단 2개 동아리실 (학생회실 c:1..6, 선도부실 c:11..16, 중앙 복도 c:8..9)
        if ((c === 7 || c === 10) && r >= 6 && r <= 9) return 'wall';
        if ((r === 6 || r === 9) && (c <= 7 || c >= 10)) {
            if (c === 4 || c === 13) return 'doorway';
            return 'wall';
        }
    }

    return null;
};

interface SchoolCampusCanvasProps {
    character: Character;
    region: string;
    nation: string;
    city: string;
    onExitToCity: () => void;
    onUpdateCharacter: (newChar: Character, logMsg?: string) => void;
    onAction?: (action: string, mpCost?: number, stateOverride?: Character) => void;
    onStartBattle?: (enemies: any, type?: string, source?: string, targetCity?: string, targetNation?: string) => void;
    /** 수학여행 견학: 고급학교만 둘러보고, 학교 활동으로 캐릭터가 바뀌지 않으며 교정 위치도 저장하지 않는다 */
    visitor?: boolean;
}

interface SchoolBuildingSlot {
    tier: SchoolTier;
    spriteKey: 'school_elementary' | 'school_middle' | 'school_high';
    label: string;
    ageLabel: string;
    accentColor: string;
    tx: number;
    ty: number;
    tw: number;
    th: number;
}

interface CampusBuildingGate {
    zone: SchoolZone;
    label: string;
    subLabel: string;
    icon: string;
    roofColor: string;
    accentColor: string;
    tx: number;
    ty: number;
    tw: number;
    th: number;
}

interface SchoolNpcActor {
    id: string;
    name: string;
    role: string;
    tx: number;
    ty: number;
    gender: RpgSpriteGenderKey;
    dialogue: string;
    opensZone?: SchoolZone;
    canBondAndSpar?: boolean;
    isTeacher?: boolean;
    npcLevel?: number;
    combatStyle?: CombatStyle;
}

interface RoomProp {
    key: string;
    tx: number;
    ty: number;
    w: number;
    h: number;
    interactKind?: 'attendance' | 'report' | 'divine_book' | 'club_desk' | 'club_activity' | 'subject_room' | 'enter_subject_room' | 'dorm_door';
    bookDef?: DivineBookDef;
    clubType?: ClubType;
    subjectType?: ClassroomSubjectType;
    dormDoor?: typeof DORM_ROOM_DOORS[number];
    label?: string;
}

const PLAZA_COLS = 28;
const PLAZA_ROWS = 20;
const ROOM_COLS = 18;
const ROOM_ROWS = 13;

/**
 * 학생 나이: 학부 기준 나이 + 학년 (초급 11~13세 · 중급 14~16세 · 고급 17~19세).
 * 반 친구를 만드는 generateClassmates(utils/npcGeneration)와 같은 기준이다.
 */
const SCHOOL_TIER_BASE_AGE: Record<'Elementary' | 'Middle' | 'High', number> = { Elementary: 10, Middle: 13, High: 16 };
const SCHOOL_TIER_LABEL: Record<'Elementary' | 'Middle' | 'High', string> = { Elementary: '초급', Middle: '중급', High: '고급' };
const schoolStudentAge = (tier: 'Elementary' | 'Middle' | 'High', grade: number) => SCHOOL_TIER_BASE_AGE[tier] + Math.max(1, Math.min(3, grade || 1));

/**
 * 교정에서 만난 인물의 나이.
 * 역할 문구에 "(15세)"가 있으면 그대로, 없으면 역할의 학부(초급·중급·고급)·학년으로,
 * 그것도 없으면 지금 있는 학부(광장이면 내 학부)와 내 학년으로 정한다. 교사는 32세.
 */
const resolveCampusNpcAge = (
    actor: { role?: string; isTeacher?: boolean },
    fallbackTier: string | null | undefined,
    fallbackGrade: number | undefined
): number => {
    if (actor.isTeacher) return 32;
    const role = actor.role || '';
    const explicit = role.match(/(\d{1,2})세/);
    if (explicit) return parseInt(explicit[1], 10);
    const tierOf = (s: string): 'Elementary' | 'Middle' | 'High' | null =>
        /초급|Elementary/.test(s) ? 'Elementary' : /중급|Middle/.test(s) ? 'Middle' : /고급|High|University/.test(s) ? 'High' : null;
    const tier = tierOf(role) || tierOf(String(fallbackTier || '')) || 'Elementary';
    const gradeInRole = role.match(/(\d)학년/);
    return schoolStudentAge(tier, gradeInRole ? parseInt(gradeInRole[1], 10) : fallbackGrade || 1);
};

type PlazaStudent = { ko: string; gender: 'male' | 'female'; tier: 'Elementary' | 'Middle' | 'High'; grade: number; title: string; level: number; line: string };

/** 광장에 돌아가며 나오는 일반 학생 명단 — 초급·중급·고급 학부별로 나이에 맞는 학생들 */
const PLAZA_STUDENTS_BY_TIER: Record<'Elementary' | 'Middle' | 'High', PlazaStudent[]> = {
    Elementary: [
        { ko: '한소희', gender: 'female', tier: 'Elementary', grade: 1, title: '', level: 4, line: '오늘 첫 실기 수업이라 엄청 떨려요! 기초 검술 자세부터 열심히 연습하고 있어요.' },
        { ko: '오하준', gender: 'male', tier: 'Elementary', grade: 1, title: '', level: 5, line: '형, 누나들 대련하는 거 보면 언젠가 저도 저렇게 될 수 있을까요?' },
        { ko: '정다온', gender: 'female', tier: 'Elementary', grade: 2, title: '', level: 8, line: '매점 빵이 오늘 일찍 다 팔렸대요… 내일은 더 빨리 가야지!' },
        { ko: '나은별', gender: 'female', tier: 'Elementary', grade: 2, title: '', level: 9, line: '쉬는 시간에 분수대에서 친구들이랑 술래잡기했어요! 선생님한테 들킬 뻔했어요.' },
        { ko: '김민준', gender: 'male', tier: 'Elementary', grade: 3, title: '', level: 13, line: '곧 중급부 진급 시험이 있어요! 도서관에서 기초 마법 이론을 더 보고 가려고요.' },
        { ko: '유도윤', gender: 'male', tier: 'Elementary', grade: 3, title: '달리기 대표', level: 12, line: '초급부 대표로 학교 대항 달리기에 나가요. 응원해 주실 거죠?' },
    ],
    Middle: [
        { ko: '서하람', gender: 'female', tier: 'Middle', grade: 1, title: '', level: 18, line: '중급부 올라오니까 과제가 확 늘었어요. 초급 때가 그립네요.' },
        { ko: '기태오', gender: 'male', tier: 'Middle', grade: 1, title: '', level: 19, line: '이번 학기부터 실전 대련 수업이 시작돼요. 긴장되지만 기대돼요!' },
        { ko: '최유진', gender: 'female', tier: 'Middle', grade: 2, title: '도서부원', level: 22, line: '요즘 레귤러스 대도서관에 고대 신력에 관한 희귀 서적이 새로 들어왔대요.' },
        { ko: '배윤서', gender: 'female', tier: 'Middle', grade: 2, title: '학생회 서기', level: 24, line: '다음 달 축제 준비 때문에 학생회가 정신이 없어요. 도와줄 사람 구해요!' },
        { ko: '류건', gender: 'male', tier: 'Middle', grade: 2, title: '마법학부', level: 25, line: '마력 순환 과제를 밤새 했더니 손끝이 아직도 찌릿찌릿해요.' },
        { ko: '박지훈', gender: 'male', tier: 'Middle', grade: 3, title: '검술부 에이스', level: 28, line: '중급부 연무장은 시설이 꽤 좋아요. 대련 상대가 필요하면 언제든 말 걸어주세요!' },
    ],
    High: [
        { ko: '위서진', gender: 'female', tier: 'High', grade: 1, title: '', level: 35, line: '고급부 첫 학기인데 벌써 기사단 견학 신청서를 냈어요.' },
        { ko: '남도하', gender: 'male', tier: 'High', grade: 1, title: '', level: 36, line: '졸업하면 용병 길드에 들어갈 생각이야. 지금부터 의뢰 경험을 쌓는 중이지.' },
        { ko: '문채아', gender: 'female', tier: 'High', grade: 2, title: '궁술 전공', level: 44, line: '졸업 전에 대륙 궁술 대회에 한 번은 꼭 나가 보고 싶어요.' },
        { ko: '송시우', gender: 'male', tier: 'High', grade: 3, title: '안내 위원', level: 46, line: '{city} 레귤러스 학교 지구에 오신 걸 환영합니다. 각 학부 건물은 재학생과 파견 교관만 출입할 수 있습니다.' },
        { ko: '진태민', gender: 'male', tier: 'High', grade: 3, title: '창술 전공', level: 49, line: '실전 과제로 근교 몬스터 토벌에 다녀왔어. 생각보다 만만치 않더라.' },
        { ko: '이서연', gender: 'female', tier: 'High', grade: 3, title: '수석', level: 52, line: '고급 레귤러스에서는 졸업 후 기사단이나 용병 길드로 바로 진출할 수 있는 실전 과정을 배웁니다.' },
    ],
};
const plazaStudentRole = (sp: PlazaStudent) =>
    `${SCHOOL_TIER_LABEL[sp.tier]} ${sp.grade}학년${sp.title ? ` ${sp.title}` : ''} (${schoolStudentAge(sp.tier, sp.grade)}세)`;

/** 기숙사 사생 명단 (성별별, 시간대마다 2명씩 — 야간엔 귀가 학생 2명 추가) */
const DORM_RESIDENT_POOL: Record<'male' | 'female', { ko: string; line: string; nightLine: string }[]> = {
    male: [
        { ko: '강민재', line: '기숙사 방이 조용해서 혼자 마력 명상하기 좋네.', nightLine: '야간 통금 시간이라 교정에서 방금 돌아왔어. 오늘 하루도 수고했어!' },
        { ko: '서준영', line: '필요하면 침대에서 바로 휴식해! 컨디션 회복이 최고야.', nightLine: '밤에는 다른 건물이 다 잠겨서 기숙사에서 내일을 준비하는 게 제일이야.' },
        { ko: '봉재희', line: '룸메이트가 코를 너무 골아서 어젯밤 한숨도 못 잤어…', nightLine: '도서관 문 닫을 때까지 버티다 왔어. 눈이 감긴다.' },
        { ko: '함승우', line: '침대 밑에 숨겨 둔 간식 하나 줄까? 사감님한텐 비밀이야.', nightLine: '야간 자율 훈련 끝! 씻고 바로 자야겠다.' },
        { ko: '황도겸', line: '창문 열어 두면 연무장 기합 소리가 여기까지 들려.', nightLine: '오늘 대련에서 졌어… 내일은 꼭 이긴다.' },
        { ko: '양시헌', line: '고향에서 편지가 왔어. 동생이 내년에 입학한대!', nightLine: '밤하늘 별자리 과제 하느라 늦었어. 너도 했어?' },
        { ko: '노은찬', line: '방 정리 안 하면 사감님한테 벌점 받으니까 조심해.', nightLine: '매점 문 닫기 직전에 겨우 빵 하나 건졌다!' },
        { ko: '전우석', line: '아침 점호 늦으면 큰일 나. 알람 꼭 맞춰 둬.', nightLine: '선배들 방에서 시험 족보 얻어 왔어. 같이 볼래?' }
    ],
    female: [
        { ko: '윤채원', line: '기숙사 방이 조용해서 혼자 마력 명상하기 좋네.', nightLine: '야간 통금 시간이라 교정에서 방금 돌아왔어. 오늘 하루도 수고했어!' },
        { ko: '한예지', line: '필요하면 침대에서 바로 휴식해! 컨디션 회복이 최고야.', nightLine: '밤에는 다른 건물이 다 잠겨서 기숙사에서 내일을 준비하는 게 제일이야.' },
        { ko: '예다인', line: '이불 새로 빨았더니 햇볕 냄새 나서 좋다~', nightLine: '도서관 문 닫을 때까지 버티다 왔어. 눈이 감긴다.' },
        { ko: '편슬기', line: '방에서 몰래 마법 연습하다 커튼 태울 뻔했어. 비밀이야!', nightLine: '야간 자율 학습 끝! 씻고 바로 자야겠다.' },
        { ko: '조아라', line: '고향에서 보내 준 과자 같이 먹을래?', nightLine: '오늘 실기 평가 망쳤어… 내일 다시 연습해야지.' },
        { ko: '설하린', line: '아침 점호 늦으면 큰일 나. 알람 꼭 맞춰 둬.', nightLine: '밤하늘 별자리 과제 하느라 늦었어. 너도 했어?' },
        { ko: '인서영', line: '방 정리 안 하면 사감님한테 벌점 받으니까 조심해.', nightLine: '매점 문 닫기 직전에 겨우 우유 하나 건졌어!' },
        { ko: '금나래', line: '창가 자리라 아침마다 햇살에 눈이 떠져. 최고야.', nightLine: '선배들 방에서 시험 족보 얻어 왔어. 같이 볼래?' }
    ]
};

/** 광장에 나온 같은 반 학우의 한마디 (학우마다·시간대마다 다르게) */
const CLASSMATE_CASUAL_LINES = [
    '{name}, 여기서 다 보네! 오늘 수업 어땠어?',
    '쉬는 시간엔 광장 바람 쐬는 게 최고야.',
    '이번 달 과제 다 했어? 난 아직 하나 남았어…',
    '방과 후에 연무장에서 같이 대련할래?',
    '매점 들렀다 가는 길이야. 너도 뭐 먹을래?',
    '담임 선생님이 아까 너 찾으시던데?',
    '다음 시험 범위 벌써 나왔대. 같이 공부하자!',
    '오늘따라 광장에 사람이 많네.'
];
const pickClassmateLine = (seed: string, slot: number, playerName: string | undefined): string => {
    let h = slot;
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
    return CLASSMATE_CASUAL_LINES[h % CLASSMATE_CASUAL_LINES.length].replace('{name}', playerName || '너');
};

/** 동아리실 부원 NPC의 한마디 — 성격에 맞춰 고르고, 같은 부원은 늘 같은 말을 한다 */
const CLUB_MEMBER_LINES: { match: RegExp; lines: string[] }[] = [
    { match: /활발|명랑|쾌활|외향/, lines: ['{name}! 왔구나, 오늘 활동 같이 하자!', '오늘 동아리실 분위기 최고지? 너만 오면 딱이었어!'] },
    { match: /냉정|차분|과묵|침착|무뚝뚝/, lines: ['…왔나. 오늘 할 일은 저 책상에 정리해 뒀다.', '조용히 연습 중이야. 필요한 거 있으면 말해.'] },
    { match: /성실|모범|진지|노력/, lines: ['이번 달 활동 일지는 제가 미리 써 뒀어요. 확인해 주세요, {name}.', '오늘 연습량 채우려면 아직 멀었어요. 같이 해요!'] },
    { match: /호전|거친|자신만만|오만|도전/, lines: ['어이 {name}, 오늘은 나랑 한 판 붙어 보자고.', '이 동아리에서 제일 센 건 나야. 증명해 볼래?'] },
    { match: /수줍|소심|내성/, lines: ['아, {name}… 안녕. 오늘도 와 줘서 다행이다.', '저, 저기… 연습 끝나고 조금만 도와줄 수 있어?'] },
];
const CLUB_MEMBER_DEFAULT_LINES = [
    '{name}, 왔어? 이번 달 동아리 활동 같이 준비하자.',
    '부장님이 다음 대회 준비하자고 하셨어. 너도 나가는 거지?',
    '동아리실에 오면 마음이 편해져. 너도 그렇지?',
];
/** 학생 성격은 보통 MBTI(예: ENFP)로 저장된다 → 외향·내향 × 사고·감정으로 대사 묶음을 고른다 */
const MBTI_TO_KEYWORD: Record<string, string> = { EF: '활발', ET: '도전', IF: '수줍', IT: '차분' };
const pickClubMemberLine = (seed: string, personality: string | undefined, playerName: string | undefined): string => {
    const mbti = (personality || '').trim().toUpperCase().match(/^([EI])[SN]([TF])[JP]$/);
    const keyword = mbti ? MBTI_TO_KEYWORD[mbti[1] + mbti[2]] : personality;
    const pool = CLUB_MEMBER_LINES.find(p => keyword && p.match.test(keyword))?.lines || CLUB_MEMBER_DEFAULT_LINES;
    let h = 0;
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
    return pool[h % pool.length].replace(/\{name\}/g, playerName || '너');
};

const STABLE_SCHOOL_NPC_NAMES = new Map<string, string>();
const resolveStableSchoolNpcName = (nation: string, key: string, koName: string, isKorean: boolean): string => {
    if (isKorean) return koName;
    const cacheKey = `${nation}::${key}`;
    const existing = STABLE_SCHOOL_NPC_NAMES.get(cacheKey);
    if (existing) return existing;
    const created = generateName(nation);
    STABLE_SCHOOL_NPC_NAMES.set(cacheKey, created);
    return created;
};

export const SchoolCampusCanvas: React.FC<SchoolCampusCanvasProps> = ({
    character,
    region,
    nation,
    city,
    onExitToCity,
    onUpdateCharacter: rawUpdateCharacter,
    onAction,
    onStartBattle,
    visitor = false
}) => {
    // 견학 중에는 어떤 학교 활동도 캐릭터를 바꾸지 않는다 (알림만)
    const onUpdateCharacter = (newChar: Character, logMsg?: string) => {
        if (!visitor) { rawUpdateCharacter(newChar, logMsg); return; }
        if (logMsg) {
            setCampusToast('견학 중이라 이 학교의 수업·활동에는 참여할 수 없어요.');
            window.setTimeout(() => setCampusToast(null), 2600);
        }
    };
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const npcOffsetsRef = useRef<Record<string, { dx: number; dy: number; vx: number; vy: number; timer: number; dir: SpriteDirection }>>({});
    const dpadRef = useRef<'up' | 'down' | 'left' | 'right' | null>(null);
    const dpadVectorRef = useRef<{ vx: number; vy: number }>({ vx: 0, vy: 0 });
    const { zoomRef } = useCanvasZoom();
    const savedCampusState = useMemo(() => {
        try {
            if (visitor) return null;
            const raw = sessionStorage.getItem('shinryoku_school_campus_state');
            if (!raw) return null;
            const p = JSON.parse(raw);
            return p?.charId === character.id ? p : null;
        } catch {
            return null;
        }
    }, [character.id]);
    const [viewport, setViewport] = useState({ w: 960, h: 580 });
    const [activeSchoolTier, setActiveSchoolTier] = useState<SchoolTier | null>(() => savedCampusState?.tier || null);
    const [activeRoom, setActiveRoom] = useState<SchoolZone | null>(() => savedCampusState?.room || null);
    const [activeDormRoom, setActiveDormRoom] = useState<{ gender: '남성' | '여성'; grade: 1 | 2 | 3; label: string } | null>(() => savedCampusState?.dormRoom || null);
    const [activeClubRoom, setActiveClubRoom] = useState<ClubType | null>(() => savedCampusState?.clubRoom || null);
    const [activeClassRoomSubject, setActiveClassRoomSubject] = useState<ClassroomSubjectType | null>(() => savedCampusState?.classRoomSubject || null);
    const [openElemModal, setOpenElemModal] = useState<'sports_day' | 'festival' | null>(null);
    const [openMiddleModal, setOpenMiddleModal] = useState<'field' | 'league' | null>(null);
    const [openTripModal, setOpenTripModal] = useState(false);
    const [openHighBattle, setOpenHighBattle] = useState<'dungeon' | 'team' | null>(null);
    // 행사·과제 창이 열리면 누르고 있던 이동키를 놓은 것으로 (교정 캐릭터가 뒤에서 계속 걷지 않게)
    useEffect(() => { if (openElemModal || openMiddleModal || openTripModal || openHighBattle) keysRef.current.clear(); }, [openElemModal, openMiddleModal, openTripModal, openHighBattle]);
    const elemSeason = useMemo(() => getElementarySeasonState(character), [character]);
    const middleState = useMemo(() => getMiddleEventState(character), [character]);
    const tripState = useMemo(() => getSchoolTripState(character), [character]);
    const highBattle = useMemo(() => getHighBattleState(character), [character]);
    useEffect(() => {
        if (visitor) return;
        try {
            sessionStorage.setItem(
                'shinryoku_school_campus_state',
                JSON.stringify({
                    charId: character.id,
                    tier: activeSchoolTier,
                    room: activeRoom,
                    dormRoom: activeDormRoom,
                    clubRoom: activeClubRoom,
                    classRoomSubject: activeClassRoomSubject
                })
            );
        } catch {}
    }, [character.id, activeSchoolTier, activeRoom, activeDormRoom, activeClubRoom, activeClassRoomSubject]);
    const [openModalZone, setOpenModalZone] = useState<SchoolZone | null>(null);
    const [nearbyLabel, setNearbyLabel] = useState<string | null>(null);
    const [accessDeniedMsg, setAccessDeniedMsg] = useState<string | null>(null);
    const [activeDialogue, setActiveDialogue] = useState<{
        id?: string;
        name: string;
        role: string;
        text: string;
        gender?: RpgSpriteGenderKey;
        zone?: SchoolZone;
        canBondAndSpar?: boolean;
        isTeacher?: boolean;
        npcLevel?: number;
        combatStyle?: CombatStyle;
    } | null>(null);
    const [showAttendanceDirect, setShowAttendanceDirect] = useState(false);
    const [showReportDirect, setShowReportDirect] = useState(false);
    const [activeDivineBook, setActiveDivineBook] = useState<DivineBookDef | null>(null);
    const [activeClubApply, setActiveClubApply] = useState<typeof CLUB_DESK_SPECS[number] | null>(null);
    const [showClubVisualModal, setShowClubVisualModal] = useState(false);
    const [activeSubjectRoom, setActiveSubjectRoom] = useState<typeof CLASSROOM_SUBJECT_ROOMS[number] | null>(null);
    const [selectedWeapon, setSelectedWeapon] = useState<WeaponType>('Sword');
    // 고급학교 전략학실: 일반 전략학(WIS) 또는 전투 역할 강의(역할 숙련도)
    const [selectedLecture, setSelectedLecture] = useState<'wis' | '딜러' | '탱커' | '서포터'>('wis');
    const [activityProgress, setActivityProgress] = useState<{ title: string; subtitle: string; progress: number } | null>(null);
    const activeCutsceneRef = useRef<SchoolVisualEvent | null>(null);
    const [activityEventReport, setActivityEventReport] = useState<{
        title: string;
        gainText: string;
        events: SchoolVisualEvent[];
        pendingChoice?: Character['pendingChoiceEvent'];
        pendingAmbush?: any;
    } | null>(null);
    const [campusToast, setCampusToast] = useState<string | null>(null);
    // 이번 달 과제 · 교내 돌발 사건
    const [showMonthlyTasks, setShowMonthlyTasks] = useState(false);
    const [pendingIncident, setPendingIncident] = useState<SchoolIncident | null>(null);
    const [incidentResult, setIncidentResult] = useState<SchoolIncidentResult | null>(null);
    /** 돌발 사건: 먼저 NPC 연출(scene), 끝나면 선택 창(choice) */
    const [incidentStage, setIncidentStage] = useState<'scene' | 'choice'>('scene');
    const monthlyTasks = useMemo(() => getMonthlyTasks(character), [character]);
    /** 학교 활동을 이번 달 과제에 반영하고, 활동 뒤 돌발 사건을 굴린다 */
    const applySchoolActivity = (c: Character, activity: SchoolActivity) => {
        const res = recordSchoolActivity(c, activity);
        if (res.logs.length > 0) {
            const last = res.logs[res.logs.length - 1];
            window.setTimeout(() => {
                setCampusToast(last);
                window.setTimeout(() => setCampusToast(null), 3200);
            }, 600);
        }
        if (activity.kind !== 'incident') {
            const inc = rollSchoolIncident(res.character);
            if (inc) setPendingIncident(inc);
        }
        return { char: res.character, suffix: res.logs.length > 0 ? `\n${res.logs.join('\n')}` : '' };
    };
    // 안내 문구는 제목 막대에 늘 두지 않고, 장소가 바뀔 때만 맵 위에 잠깐 띄운다
    const schoolHint = activeRoom
        ? '실내 담당 NPC에게 말을 걸어 학사 기능을 이용하세요 (Space).'
        : activeSchoolTier
            ? '각 건물(교무실·강의실·도서관·연무장·동아리동·기숙사) 입구로 들어가세요.'
            : '광장의 학생 NPC들과 대화하거나 초급·중급·고급 학교로 입장하세요.';

    // 내 동아리실에 들어왔는데 부원 명단이 아직 없으면(동아리 화면의 부원 탭을 안 열어 봄) 같은 방식으로 만들어 둔다
    // 다른 입장 처리(담임 배정 등)가 같은 순간 캐릭터를 갱신하면 덮어쓰지 않도록, 잠시 뒤 최신 캐릭터로 만든다
    const latestCharacterRef = useRef(character);
    latestCharacterRef.current = character;
    const clubMemberCount = character.clubData?.clubMembers?.length || 0;
    useEffect(() => {
        if (activeRoom !== 'Club' || !activeClubRoom || clubMemberCount > 0) return;
        const t = window.setTimeout(() => {
            const cur = latestCharacterRef.current;
            const club = cur.clubData;
            if (!club || club.joinedClub !== activeClubRoom || (club.clubMembers?.length || 0) > 0) return;
            const yearNum = parseInt((cur.currentDate || '2000').substring(0, 4), 10) || 2000;
            const members = generateClassmates(
                cur.currentLocation?.nation || cur.nation,
                8,
                cur.schoolData?.tier || 'Elementary',
                undefined, [], 1, undefined, true, yearNum
            );
            onUpdateCharacter({ ...cur, clubData: { ...club, clubMembers: members } }, '');
        }, 400);
        return () => window.clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeRoom, activeClubRoom, clubMemberCount]);
    const [aiChatMode, setAiChatMode] = useState(false);
    const [aiChatMessages, setAiChatMessages] = useState<{ role: 'user' | 'model'; text: string }[]>([]);
    const [aiChatInput, setAiChatInput] = useState('');
    const [isAiChatLoading, setIsAiChatLoading] = useState(false);

    useEffect(() => {
        setAiChatMode(false);
        setAiChatMessages([]);
        setAiChatInput('');
        setIsAiChatLoading(false);
    }, [activeDialogue?.id, activeDialogue?.name]);

    // 캠퍼스 진입 직후 담임 교사가 아직 미배정이면 교무실 열기 전에 선배정하여 NPC 교체 방지
    useEffect(() => {
        if (!character.schoolData || character.job !== JobType.STUDENT || character.schoolData.homeroomTeacher) return;
        const { updatedChar, createdTeacher } = ensureHomeroomTeacher(character);
        if (createdTeacher) {
            onUpdateCharacter(
                updatedChar,
                `[학교] ${character.schoolData.grade}학년 담임 교사 '${createdTeacher.name}' 선생님이 배정되었습니다.`
            );
        }
    }, [character.schoolData?.grade, character.schoolData?.homeroomTeacher, character.job]);

    const campusPeriodNotice = useMemo<{ kind: 'exam' | 'tournament'; badge: string; detail: string } | null>(() => {
        const sc = character.schoolData;
        if (!sc || visitor) return null;
        const dateStr = character.currentDate || '1026-01-01';
        const parts = dateStr.split('-');
        const currentMonth = parseInt(parts[1] || '1', 10) || 1;
        const currentYearMonth = `${parts[0] || '1026'}-${parts[1] || '01'}`;
        if (sc.tier === 'Elementary' && sc.grade === 3 && currentMonth === 11 && sc.lastTournamentDate !== currentYearMonth) {
            return { kind: 'tournament', badge: '⚔️ 초급부 학교 1:1 토너먼트 기간', detail: '교무실 또는 학교 메뉴에서 토너먼트에 참가하세요!' };
        }
        if (sc.tier === 'Middle' && sc.grade === 3 && currentMonth === 11 && sc.lastTournamentDate !== currentYearMonth) {
            return { kind: 'tournament', badge: '⚔️ 중급부 학교 1:1 토너먼트 기간', detail: '교무실 또는 학교 메뉴에서 토너먼트에 참가하세요!' };
        }
        if (sc.tier === 'High' && sc.grade === 3 && sc.lastTournamentDate !== currentYearMonth) {
            if (currentMonth === 5) return { kind: 'tournament', badge: '⚔️ 고급부 교내 토너먼트 기간', detail: '교무실에서 교내 토너먼트에 참가할 수 있습니다!' };
            if (currentMonth === 8) return { kind: 'tournament', badge: '🌏 고급부 국가 대항전 기간', detail: '고급부 3학년 국가 대항전 토너먼트가 열렸습니다!' };
            if (currentMonth === 12) return { kind: 'tournament', badge: '👑 세계 토너먼트 (월드컵) 기간', detail: '세계 토너먼트(월드컵)가 개막했습니다!' };
        }
        if (currentMonth === 6 && !sc.midtermPassed) {
            return { kind: 'exam', badge: '📝 중간고사 기간', detail: '교무실에서 중간고사에 응시하세요!' };
        }
        if (currentMonth === 12 && !sc.finalPassed) {
            return { kind: 'exam', badge: '🏆 기말·진급시험 기간', detail: '교무실에서 기말·진급시험에 응시하세요!' };
        }
        return null;
    }, [character.schoolData, character.currentDate, visitor]);

    /** 맵에서 이 학생을 그릴 때 쓰는 스프라이트 (초상화도 같은 스프라이트에서 얼굴을 딴다) */
    const resolveStudentSprite = useCallback(
        (id: string | undefined, name: string, gender: RpgSpriteGenderKey = 'female') =>
            resolveEntityRpgSprite({ id, name, gender } as any, region, nation),
        [region, nation]
    );

    const resolveNpcVisual = useCallback(
        (id: string | undefined, name: string, gender: RpgSpriteGenderKey = 'female', isTeacher?: boolean): string => {
            if (isTeacher && character.schoolData?.homeroomTeacher?.visualUrl) {
                return character.schoolData.homeroomTeacher.visualUrl;
            }
            const cm = character.schoolData?.classmates?.find(c => (id && c.id === id) || c.name === name);
            const sn = character.socialNetwork?.find(s => (id && s.id === id) || s.name === name);
            const cp = character.companions?.find(c => (id && c.id === id) || c.name === name);
            const stored = cm?.visualUrl || sn?.visualUrl || cp?.visualUrl;
            if (!isTeacher) {
                // 학생: 일반 초상화 묶음엔 나이 구분이 없어 노인 얼굴이 뽑히기도 하므로, 맵 스프라이트 얼굴을 쓴다
                if (isSpriteFacePortrait(stored)) return stored as string;
                const face = getCachedSpriteFacePortrait(resolveStudentSprite(id, name, gender).url);
                if (face) return face;
            }
            if (stored) return stored;
            return generateDefaultVisualUrl(name, nation, getRaceByNation(nation), gender === 'male' ? '남성' : '여성');
        },
        [character.schoolData?.homeroomTeacher, character.schoolData?.classmates, character.socialNetwork, character.companions, nation, resolveStudentSprite]
    );

    // 대화창을 연 학생의 얼굴 초상화를 미리 만들어 둔다 (교류·영입 때 바로 저장할 수 있게)
    useEffect(() => {
        if (!activeDialogue || activeDialogue.isTeacher) return;
        void makeSpriteFacePortrait(resolveStudentSprite(activeDialogue.id, activeDialogue.name, activeDialogue.gender || 'female').url);
    }, [activeDialogue, resolveStudentSprite]);

    // 예전에 일반 초상화(나이 구분 없음)로 저장된 학생들 — 반 친구·학교에서 사귄 인연·학교에서 영입한 동료 — 을
    // 맵 스프라이트 얼굴 초상화로 한 번 바꿔 둔다
    const latestCharRef = useRef(character);
    latestCharRef.current = character;
    const portraitMigratedRef = useRef<string | null>(null);
    useEffect(() => {
        if (portraitMigratedRef.current === character.id) return;
        portraitMigratedRef.current = character.id;
        const classmateIds = new Set((character.schoolData?.classmates || []).map(c => c.id).filter(Boolean));
        const SCHOOL_ID = /^(stu_plaza_|campus_stu_|plaza_mate_|campus_mate_|dorm_mate_|npc_stu|campus_)/;
        const isSchoolStudent = (p: { id?: string; classType?: string; job?: string }) =>
            Boolean(p.id) && (classmateIds.has(p.id as string) || (SCHOOL_ID.test(String(p.id)) && p.classType !== '교사'));
        const toGender = (g?: string): RpgSpriteGenderKey => (g === '남성' || g === '남' ? 'male' : 'female');

        type Job = { kind: 'cm' | 'sn' | 'cp'; id: string; spriteUrl: string };
        const jobs: Job[] = [];
        (character.schoolData?.classmates || []).forEach(c => {
            if (c.id && !isSpriteFacePortrait(c.visualUrl)) jobs.push({ kind: 'cm', id: c.id, spriteUrl: resolveStudentSprite(c.id, c.name, toGender(c.gender)).url });
        });
        (character.socialNetwork || []).forEach(s => {
            if (s.id && isSchoolStudent(s as any) && !isSpriteFacePortrait(s.visualUrl)) jobs.push({ kind: 'sn', id: s.id, spriteUrl: resolveStudentSprite(s.id, s.name, toGender(s.gender)).url });
        });
        (character.companions || []).forEach(c => {
            if (!c.id || c.customSpriteUrl || !isSchoolStudent(c as any) || isSpriteFacePortrait(c.visualUrl)) return;
            // 동료는 파티에서 보이는 자기 스프라이트 얼굴로
            jobs.push({ kind: 'cp', id: c.id, spriteUrl: resolveEntityRpgSprite(c as any, region, nation).url });
        });
        if (jobs.length === 0) return;

        let cancelled = false;
        Promise.all(jobs.map(j => makeSpriteFacePortrait(j.spriteUrl).then(url => ({ ...j, url })))).then(results => {
            if (cancelled) return;
            const done = results.filter(r => r.url);
            if (done.length === 0) return;
            const latest = latestCharRef.current;
            const pick = (kind: Job['kind'], id?: string) => done.find(r => r.kind === kind && r.id === id)?.url;
            const next: Character = {
                ...latest,
                schoolData: latest.schoolData
                    ? { ...latest.schoolData, classmates: (latest.schoolData.classmates || []).map(c => { const u = pick('cm', c.id); return u ? { ...c, visualUrl: u } : c; }) }
                    : latest.schoolData,
                socialNetwork: (latest.socialNetwork || []).map(s => { const u = pick('sn', s.id); return u ? { ...s, visualUrl: u } : s; }),
                companions: (latest.companions || []).map(c => { const u = pick('cp', c.id); return u ? { ...c, visualUrl: u } : c; }),
            };
            onUpdateCharacter(next);
        });
        return () => {
            cancelled = true;
            portraitMigratedRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [character.id]);

    const cultureKey = useMemo(() => resolveCityCultureKey(region, nation, city), [region, nation, city]);
    const academyTileCulture = useMemo(() => resolveAcademyTileCulture(cultureKey), [cultureKey]);
    const academyBuildingFolder = useMemo(() => resolveAcademyBuildingFolder(cultureKey), [cultureKey]);

    // 그림 맵(통짜 일러스트)이 준비된 문화권이면 광장·교정·건물 내부를 그림으로 그린다. 없으면 기존 타일 맵.
    const illusScene = useMemo<SchoolIllusScene>(() => {
        if (!activeSchoolTier) return 'plaza';
        if (!activeRoom) return `campus_${activeSchoolTier.toLowerCase()}` as SchoolIllusScene;
        switch (activeRoom) {
            case 'Office':
                return 'in_office';
            case 'Training':
                return 'in_training';
            case 'Library':
                return 'in_library';
            case 'Classroom': {
                if (!activeClassRoomSubject) return 'in_classroom_hall';
                const s = String(activeClassRoomSubject);
                if (s === 'Combat' || s === 'Physical' || s === 'Weapon') return 'in_classroom_martial';
                if (s === 'Magic' || s === 'Strategy') return 'in_classroom_arcane';
                return 'in_classroom_divine';
            }
            case 'Dormitory':
                return !activeDormRoom ? 'in_dorm_hall' : activeDormRoom.gender === '남성' ? 'in_dorm_room_m' : 'in_dorm_room_f';
            default: {
                // Club
                if (!activeClubRoom) return 'in_club_hall';
                if (activeClubRoom === ClubType.MELEE) return 'in_club_melee';
                if (activeClubRoom === ClubType.RANGED) return 'in_club_ranged';
                if (activeClubRoom === ClubType.MAGIC_ENG) return 'in_club_magic';
                if (activeClubRoom === ClubType.COUNCIL) return 'in_club_council';
                return 'in_club_disc';
            }
        }
    }, [activeSchoolTier, activeRoom, activeClassRoomSubject, activeDormRoom, activeClubRoom]);
    const illusDef = useMemo(() => findIllustratedSchoolMap(cultureKey, illusScene), [cultureKey, illusScene]);
    const illusUrl = illusDef ? getIllustratedSchoolUrl(illusDef) : null;
    const isMapImageReady = useMapAssetsReady(illusUrl ? [illusUrl] : []);
    /** 이 문화권의 교정 그림이 있으면 교정은 30x20으로 통일된다 */
    const hasIllusCampus = useMemo(() => !!findIllustratedSchoolMap(cultureKey, 'campus_elementary'), [cultureKey]);
    /** 그림 광장의 성문 윗면(발 y). 여기에 닿으면 바로 도시로 나간다 (지붕 밑을 지나는 모양이 어색해서) */
    const PLAZA_GATE_EXIT_Y = 16.4;
    /** 그림 광장에서 시작할 때 성문 바로 위(북쪽) 자리 */
    const PLAZA_ILLUS_SPAWN_Y = 15.0;
    /** 그림 맵이면 지도가 화면보다 작을 때 화면을 꽉 채우는 최소 배율 (게임 루프가 매 프레임 갱신) */
    const fitMinRef = useRef(0);
    useEffect(() => {
        if (illusUrl) loadCityAssetImage(illusUrl);
    }, [illusUrl]);
    const spriteInfo = useMemo(
        () => resolveEntityRpgSprite(character as any, region, nation),
        [character, region, nation]
    );
    const playerSpriteUrl = spriteInfo.url;

    const isElfNation = nation.includes('미르탈') || region === '실바나르';
    const isBeastNation = nation.includes('레오니스') || region === '페랄디아';
    const isDemonNation = nation.includes('네크로디움') || region === '아비살론' || region === '마계';

    const getSchoolDisplayName = useCallback(
        (tier: SchoolTier) => {
            if (tier === 'High') {
                if (isElfNation) return '세계수 서당 (고급)';
                if (isBeastNation) return '투사의 연무장 (고급)';
                if (isDemonNation) return '제국 흑마법 학술원 (고급)';
            }
            return `${city} ${SCHOOL_CONFIG[tier].name}`;
        },
        [city, isElfNation, isBeastNation, isDemonNation]
    );

    const enrolledTier: SchoolTier | null =
        character.job === JobType.STUDENT && !character.schoolData?.isGraduated
            ? character.schoolData?.tier || 'Elementary'
            : null;

    const instructorQuest = useMemo(() => {
        const allQuests = [
            ...(character.mercenaryData?.activeQuests || []),
            ...(character.militaryData?.activeMissions || [])
        ];
        return allQuests.find(
            q =>
                (q.type === 'MercenaryInstructor' ||
                    q.type === 'MilitaryInstructor' ||
                    q.title?.includes('교관')) &&
                ((q.schoolName && q.schoolName.includes(city)) ||
                    q.location?.city === city ||
                    q.targetCity === city ||
                    (!q.schoolName && !q.location?.city && !q.targetCity))
        );
    }, [character.mercenaryData?.activeQuests, character.militaryData?.activeMissions, city]);

    const baseBuildingSlots = useMemo<SchoolBuildingSlot[]>(
        () => [
            {
                tier: 'Elementary',
                spriteKey: 'school_elementary',
                label: getSchoolDisplayName('Elementary'),
                ageLabel: '11~13세 · 기초 학부',
                accentColor: '#4ade80',
                tx: 3,
                ty: 2.5,
                tw: 5,
                th: 5
            },
            {
                tier: 'Middle',
                spriteKey: 'school_middle',
                label: getSchoolDisplayName('Middle'),
                ageLabel: '14~16세 · 중등 학부',
                accentColor: '#38bdf8',
                tx: 11.5,
                ty: 2,
                tw: 5,
                th: 5
            },
            {
                tier: 'High',
                spriteKey: 'school_high',
                label: getSchoolDisplayName('High'),
                ageLabel: '17~19세 · 고급 아카데미',
                accentColor: '#fbbf24',
                tx: 20,
                ty: 2.5,
                tw: 5,
                th: 5
            }
        ],
        [getSchoolDisplayName]
    );
    // 그림 광장이면 학교 입구는 그림 속 문 앞 자리에 맞춘다 (문 자리 = tx+tw/2, ty+th+0.4)
    const buildingSlots = useMemo<SchoolBuildingSlot[]>(() => {
        if (!illusDef || activeSchoolTier || !illusDef.doorAnchors) return baseBuildingSlots;
        return baseBuildingSlots.map(b => {
            const a = illusDef.doorAnchors?.[b.tier];
            return a ? { ...b, tx: a[0] - 0.5, ty: a[1] - 1.4, tw: 1, th: 1 } : b;
        });
    }, [baseBuildingSlots, illusDef, activeSchoolTier]);

    const activeEternalRival = useMemo(
        () =>
            [...(character.socialNetwork || []), ...(character.schoolData?.classmates || [])].find(
                n => n && n.isEternalRival && !n.isPurged && !n.isDead
            ) || null,
        [character.socialNetwork, character.schoolData?.classmates]
    );
    const schoolClassRival = useMemo(
        () =>
            (character.schoolData?.classmates || []).find(
                n => n && n.isRival && !n.isEternalRival && !n.isPurged && !n.isDead
            ) || null,
        [character.schoolData?.classmates]
    );

    // ── 학생 로테이션 ──
    // 게임 시간 2시간마다 순번이 바뀌어, 광장·교정·강의실·기숙사에 매번 다른 학우(와 일반 학생)가 나온다.
    const rotationSlot = useMemo(() => {
        const [y, m, d] = (character.currentDate || '1000-01-01').split('-').map(n => parseInt(n, 10) || 0);
        const hour = parseInt((character.currentTime || '08:00').split(':')[0], 10) || 0;
        return (y * 372 + m * 31 + d) * 12 + Math.floor(hour / 2);
    }, [character.currentDate, character.currentTime]);
    // 로테이션에 쓸 학우 명단: 동료로 영입한 학생·라이벌(따로 등장)·사망/숙청자는 빼고, 순번만큼 돌린 순서
    const rosterClassmates = useMemo(() => {
        const recruited = new Set<string>();
        [...(character.companions || []), ...(character.inactiveCompanions || [])].forEach(c => {
            if (c?.id) recruited.add(c.id);
            if (c?.name) recruited.add(c.name);
        });
        const list = (character.schoolData?.classmates || []).filter(
            cm => cm && !cm.isDead && !cm.isPurged && !cm.isRival && !cm.isEternalRival && !(cm.id && recruited.has(cm.id)) && !recruited.has(cm.name)
        );
        if (list.length <= 1) return list;
        // 한 번에 교정 4명분씩 밀어서, 다음 시간대엔 다른 얼굴들이 나오게
        const off = (rotationSlot * 4) % list.length;
        return [...list.slice(off), ...list.slice(0, off)];
    }, [character.schoolData?.classmates, character.companions, character.inactiveCompanions, rotationSlot]);
    /** 일반 학생 명단에서 실제 학우와 이름이 같은 사람은 뺀다 (같은 이름이 두 사람으로 보이지 않게) */
    const classmateNameSet = useMemo(
        () => new Set((character.schoolData?.classmates || []).map(cm => cm?.name).filter(Boolean) as string[]),
        [character.schoolData?.classmates]
    );
    /** 명단에서 i번째 학우 (명단이 짧으면 앞으로 감아서, 없으면 undefined) */
    const rosterAt = useCallback(
        (i: number) => (rosterClassmates.length ? rosterClassmates[i % rosterClassmates.length] : undefined),
        [rosterClassmates]
    );

    // 라이벌은 한 시간대에 한 곳에만: 2시간마다 광장 ↔ 교정을 번갈아 가며 기다린다
    const rivalAtPlaza = rotationSlot % 2 === 0;

    // Diverse student NPCs outside in the School Plaza (distinct from interior room NPCs; at night students return to dorms)
    const isSchoolNight = isNightTime(character.currentTime);
    const rawPlazaStudents = useMemo<SchoolNpcActor[]>(() => {
        const isKorean = !nation || nation.includes('한국') || nation.includes('대한') || nation.includes('조선') || nation.includes('고려');
        const rivalPlazaActor: SchoolNpcActor[] = [];
        if (activeEternalRival && rivalAtPlaza) {
            rivalPlazaActor.push({
                id: activeEternalRival.id || 'school_eternal_rival',
                name: activeEternalRival.name,
                role: '🔥 영원의 라이벌',
                tx: 16.5,
                ty: 10.2,
                gender: activeEternalRival.gender === '남성' ? 'male' : 'female',
                dialogue: `네가 이 레귤러스 학교에서 수련 중이라길래 나도 실력을 겨루러 왔다, ${character.name}!`,
                canBondAndSpar: true,
                npcLevel: activeEternalRival.level || Math.max(5, character.level || 5),
                combatStyle: activeEternalRival.combatStyle || CombatStyle.SWORDSMAN
            });
        }
        if (schoolClassRival && rivalAtPlaza) {
            rivalPlazaActor.push({
                id: schoolClassRival.id || 'school_class_rival',
                name: schoolClassRival.name,
                role: '⚔️ 학교 라이벌',
                tx: 10.5,
                ty: 11.8,
                gender: schoolClassRival.gender === '남성' ? 'male' : 'female',
                dialogue: `${character.name}, 요즘 실력이 제법 올랐다면서? 언제든 대련으로 확인해주지!`,
                canBondAndSpar: true,
                npcLevel: schoolClassRival.level || Math.max(4, character.level || 5),
                combatStyle: schoolClassRival.combatStyle || CombatStyle.SWORDSMAN
            });
        }
        if (isSchoolNight) {
            return [
                {
                    id: 'stu_night_patrol',
                    name: resolveStableSchoolNpcName(nation, 'stu_night_patrol', '차예린', isKorean),
                    role: '선도부 야간 순찰원',
                    tx: 13.5,
                    ty: 12.2,
                    gender: 'female',
                    dialogue: '밤이 깊어 모든 학우들은 기숙사로 복귀했습니다. 교무실·강의실·대도서관·연무장·동아리동은 야간 폐쇄 중이며 기숙사만 이용할 수 있습니다.'
                },
                ...rivalPlazaActor
            ];
        }
        // 광장 일반 학생: 내 학부와 상관없이 초급·중급·고급이 3명씩 늘 나와 있고, 시간대마다 얼굴이 바뀐다
        const tierOrder: ('Elementary' | 'Middle' | 'High')[] = ['Elementary', 'Middle', 'High'];
        const plazaSpots = [
            { tx: 5.5, ty: 11.5 }, { tx: 12.2, ty: 10.5 }, { tx: 20.5, ty: 11.2 },
            { tx: 22.8, ty: 14.0 }, { tx: 3.5, ty: 14.0 }, { tx: 10.0, ty: 9.5 },
            { tx: 18.0, ty: 9.5 }, { tx: 14.0, ty: 14.8 }, { tx: 7.5, ty: 10.2 }
        ];
        const tierPicks = tierOrder.map(tier => {
            const pool = PLAZA_STUDENTS_BY_TIER[tier].filter(sp => !classmateNameSet.has(sp.ko));
            const start = pool.length ? (rotationSlot * 3) % pool.length : 0;
            return Array.from({ length: Math.min(3, pool.length) }, (_, i) => pool[(start + i) % pool.length]);
        });
        // 자리 순서대로 초급→중급→고급이 번갈아 서게 섞는다
        const genericActors: SchoolNpcActor[] = [0, 1, 2]
            .flatMap(i => tierPicks.map(picks => picks[i]))
            .filter((sp): sp is PlazaStudent => !!sp)
            .map((sp, idx) => ({
                id: `stu_plaza_${sp.ko}`,
                npcLevel: sp.level,
                name: resolveStableSchoolNpcName(nation, `plaza_${sp.ko}`, sp.ko, isKorean),
                role: plazaStudentRole(sp),
                tx: plazaSpots[idx].tx,
                ty: plazaSpots[idx].ty,
                gender: sp.gender,
                dialogue: sp.line.replace('{city}', city)
            }));
        // 내 반 학우도 2명 광장에 나와 있다 (교정 학우 4명 다음 순번)
        const mateSpots = [
            { tx: 8.5, ty: 13.5 },
            { tx: 16.5, ty: 12.8 }
        ];
        const mateActors: SchoolNpcActor[] = mateSpots
            .map((spot, idx) => {
                const cm = rosterClassmates.length > 4 + idx ? rosterClassmates[4 + idx] : undefined;
                if (!cm) return null;
                return {
                    id: cm.id || `plaza_mate_${idx}`,
                    name: cm.name,
                    role: `같은 반 학우${cm.age ? ` (${cm.age})` : ''}`,
                    tx: spot.tx,
                    ty: spot.ty,
                    gender: cm.gender === '여성' ? 'female' : 'male',
                    dialogue: pickClassmateLine(cm.id || cm.name, rotationSlot, character.name),
                    canBondAndSpar: true,
                    npcLevel: cm.level || Math.max(3, character.level || 5)
                } as SchoolNpcActor;
            })
            .filter((a): a is SchoolNpcActor => !!a);
        return [...rivalPlazaActor, ...genericActors, ...mateActors];
    }, [city, nation, isSchoolNight, activeEternalRival, schoolClassRival, character.name, character.level, rotationSlot, rosterClassmates, classmateNameSet, rivalAtPlaza]);

    const campusDims = useMemo(() => {
        if (illusDef) return { cols: illusDef.cols, rows: illusDef.rows };
        if (activeRoom) return { cols: ROOM_COLS, rows: ROOM_ROWS };
        if (!activeSchoolTier) return { cols: PLAZA_COLS, rows: PLAZA_ROWS };
        if (activeSchoolTier === 'Elementary') return { cols: 26, rows: 18 };
        if (activeSchoolTier === 'Middle') return { cols: 30, rows: 20 };
        return { cols: 34, rows: 22 };
    }, [activeSchoolTier, activeRoom, illusDef]);

    // 바닥·벽·조경 배경은 Tiled 맵으로 그린다 (scripts/tiled/build_school_maps.py).
    // 가구·NPC·문·칸막이 충돌은 기존 코드가 그대로 담당하고, 맵을 못 읽으면 기존 절차식 바닥으로 그린다.
    const roomMapKind: string | null = !activeRoom
        ? null
        : activeRoom === 'Classroom'
            ? (activeClassRoomSubject ? 'classroom' : 'classroom_hall')
            : activeRoom === 'Dormitory'
                ? (activeDormRoom ? 'dorm_room' : 'dorm_hall')
                : activeRoom === 'Club'
                    ? (activeClubRoom ? 'club_room' : 'club_hall')
                    : activeRoom.toLowerCase();
    const bgMapId = roomMapKind
        ? `school_room_${roomMapKind}`
        : !activeSchoolTier
            ? 'school_plaza'
            : `school_campus_${activeSchoolTier.toLowerCase()}`;
    // 게임 루프가 매 프레임 ref를 읽으므로 state는 필요 없다.
    // 지금 장면의 맵(id 일치)이 아니면 루프에서 무시하므로 방을 옮기는 순간에도 이전 방 배경이 섞이지 않는다.
    const bgMapRef = useRef<TiledMapRuntime | null>(null);
    const bgMapIdRef = useRef(bgMapId);
    bgMapIdRef.current = bgMapId;
    useEffect(() => {
        let cancelled = false;
        loadTiledMap(bgMapId, `${bgMapId}.tmj`)
            .then(rt => {
                if (!cancelled) bgMapRef.current = rt;
            })
            .catch(err => console.warn('[SchoolCampusCanvas] 학원 배경 맵을 못 읽어서 기존 바닥으로 그립니다:', err));
        return () => {
            cancelled = true;
        };
    }, [bgMapId]);

    const rawCampusStudents = useMemo<SchoolNpcActor[]>(() => {
        if (!activeSchoolTier || activeRoom) return [];
        const c = campusDims.cols;
        const r = campusDims.rows;
        const isKorean = !nation || nation.includes('한국') || nation.includes('대한') || nation.includes('조선') || nation.includes('고려');
        const tierLabel = activeSchoolTier === 'Elementary' ? '초급' : activeSchoolTier === 'Middle' ? '중급' : '고급';
        const classNum = character.schoolData?.classNumber || 1;
        const gradeNum = character.schoolData?.grade || 1;

        // 시간대마다 돌아가는 학우 명단의 앞 4명
        const classActors: SchoolNpcActor[] = rosterClassmates.slice(0, 4).map((cm, idx) => {
            const coords = [
                { tx: Math.floor(c * 0.25), ty: Math.floor(r * 0.45) },
                { tx: Math.floor(c * 0.75), ty: Math.floor(r * 0.45) },
                { tx: Math.floor(c * 0.35), ty: Math.floor(r * 0.85) },
                { tx: Math.floor(c * 0.65), ty: Math.floor(r * 0.85) }
            ][idx];
            return {
                id: cm.id || `campus_mate_${idx}`,
                name: cm.name,
                role: `${tierLabel} ${gradeNum}학년 ${classNum}반 학우${cm.age ? ` (${cm.age})` : ''}`,
                tx: coords.tx,
                ty: coords.ty,
                gender: cm.gender === '여성' ? 'female' : 'male',
                dialogue: pickClassmateLine(cm.id || cm.name, rotationSlot + 1, character.name),
                canBondAndSpar: true,
                npcLevel: cm.level || Math.max(3, (character.level || 5) + (idx % 2))
            };
        });

        // 다른 반·다른 학년 학생: 1·2·3학년에서 2명씩, 시간대마다 돌아가며 (같은 학년이면 '다른 반')
        const extraPool: { ko: string; gender: 'male' | 'female'; grade: number; title: string; line: string }[] = [
            { ko: '윤하늘', gender: 'female', grade: 1, title: '', line: '교무실 앞 산책로가 정말 예쁘지 않나요? 잠깐 쉬어가기 좋아요!' },
            { ko: '남궁린', gender: 'female', grade: 1, title: '전학생', line: '전학 온 지 얼마 안 돼서 아직 길이 헷갈려요. 강의실이 어느 쪽이죠?' },
            { ko: '마경태', gender: 'male', grade: 1, title: '', line: '점심 먹고 나니까 졸려요… 다음 수업 버틸 수 있을까.' },
            { ko: '엄지유', gender: 'female', grade: 1, title: '', line: '입학식 날 길을 잃어서 울 뻔했는데, 이제 교정은 다 외웠어요!' },
            { ko: '서준혁', gender: 'male', grade: 2, title: '검술부', line: '실전 연무장에서 다들 열심히 훈련하고 있어! 너도 참가해볼래?' },
            { ko: '박시우', gender: 'male', grade: 2, title: '학생회', line: '동아리동에서 신규 부원을 모집하고 있어요. 관심 있으면 들러보세요!' },
            { ko: '홍예나', gender: 'female', grade: 2, title: '마법부', line: '기숙사 창가에서 별 보면서 마력 명상하는 게 요즘 낙이에요.' },
            { ko: '허진욱', gender: 'male', grade: 2, title: '궁술부', line: '오늘 과녁 정중앙에 세 발 연속 꽂았어! 기분 최고야.' },
            { ko: '강민지', gender: 'female', grade: 3, title: '도서부', line: '대도서관에 신력 이론 서적이 많이 들어왔으니 꼭 들러보세요.' },
            { ko: '추동하', gender: 'male', grade: 3, title: '선도부', line: '복도에서 뛰지 마세요! …아, 농담이에요. 오늘은 봐줄게요.' },
            { ko: '탁소율', gender: 'female', grade: 3, title: '학생회', line: '이번 학기 행사 일정표 나왔어요. 게시판 꼭 확인하세요!' },
            { ko: '피승민', gender: 'male', grade: 3, title: '', line: '졸업 전에 후배들한테 연무장 비법 좀 전수해 주고 싶은데, 관심 있어?' }
        ];
        // 학년별 자리: 1학년 위쪽 양옆, 2학년 아래쪽 양옆, 3학년 아래 건물 사이
        const extraSpots: { tx: number; ty: number; grade: number }[] = [
            { tx: Math.floor(c * 0.16), ty: Math.floor(r * 0.46), grade: 1 },
            { tx: Math.floor(c * 0.84), ty: Math.floor(r * 0.46), grade: 1 },
            { tx: Math.floor(c * 0.18), ty: Math.floor(r * 0.86), grade: 2 },
            { tx: Math.floor(c * 0.82), ty: Math.floor(r * 0.86), grade: 2 },
            { tx: Math.floor(c * 0.36), ty: Math.floor(r * 0.66), grade: 3 },
            { tx: Math.floor(c * 0.64), ty: Math.floor(r * 0.66), grade: 3 }
        ];
        const extraActors: SchoolNpcActor[] = [];
        [1, 2, 3].forEach(g => {
            const pool = extraPool.filter(sp => sp.grade === g && !classmateNameSet.has(sp.ko));
            const spots = extraSpots.filter(s => s.grade === g);
            if (!pool.length) return;
            const start = ((rotationSlot + g) * spots.length) % pool.length;
            spots.slice(0, pool.length).forEach((spot, i) => {
                const sp = pool[(start + i) % pool.length];
                const sameGrade = g === gradeNum;
                const role = `${tierLabel} ${g}학년${sameGrade ? ' 다른 반' : ''}${sp.title ? ` ${sp.title}` : ''}`;
                extraActors.push({
                    id: `campus_stu_${activeSchoolTier}_${sp.ko}`,
                    name: resolveStableSchoolNpcName(nation, `plaza_${sp.ko}`, sp.ko, isKorean),
                    role: `${role} (${resolveCampusNpcAge({ role }, activeSchoolTier, g)}세)`,
                    tx: spot.tx,
                    ty: spot.ty,
                    gender: sp.gender,
                    dialogue: sp.line,
                    canBondAndSpar: true,
                    npcLevel: Math.max(3, (character.level || 5) + extraActors.length)
                });
            });
        });

        const campusRivals: SchoolNpcActor[] = [];
        if (activeEternalRival && !rivalAtPlaza && !classActors.some(ca => ca.name === activeEternalRival.name)) {
            campusRivals.push({
                id: activeEternalRival.id || 'campus_eternal_rival',
                name: activeEternalRival.name,
                role: '🔥 영원의 라이벌',
                tx: Math.floor(c * 0.56),
                ty: Math.floor(r * 0.62),
                gender: activeEternalRival.gender === '남성' ? 'male' : 'female',
                dialogue: `네가 이 레귤러스 교정에 있다길래 실력을 확인하러 왔다, ${character.name}!`,
                canBondAndSpar: true,
                npcLevel: activeEternalRival.level || Math.max(5, character.level || 5),
                combatStyle: activeEternalRival.combatStyle || CombatStyle.SWORDSMAN
            });
        }
        if (schoolClassRival && !rivalAtPlaza && !classActors.some(ca => ca.name === schoolClassRival.name)) {
            campusRivals.push({
                id: schoolClassRival.id || 'campus_class_rival',
                name: schoolClassRival.name,
                role: '⚔️ 학교 라이벌',
                tx: Math.floor(c * 0.44),
                ty: Math.floor(r * 0.62),
                gender: schoolClassRival.gender === '남성' ? 'male' : 'female',
                dialogue: `교정에서 마주쳤군, ${character.name}. 나보다 성적이 높다고 방심하지 마라!`,
                canBondAndSpar: true,
                npcLevel: schoolClassRival.level || Math.max(4, character.level || 5),
                combatStyle: schoolClassRival.combatStyle || CombatStyle.SWORDSMAN
            });
        }

        return [...classActors, ...extraActors, ...campusRivals];
    }, [activeSchoolTier, activeRoom, campusDims.cols, campusDims.rows, rosterClassmates, rotationSlot, classmateNameSet, rivalAtPlaza, character.schoolData?.classNumber, character.schoolData?.grade, character.level, character.name, nation, activeEternalRival, schoolClassRival]);

    // Level 2: 6 separate campus building gates
    const campusBuildings = useMemo<CampusBuildingGate[]>(() => {
        if (!activeSchoolTier || activeRoom) return [];
        const c = campusDims.cols;
        const r = campusDims.rows;
        const list: CampusBuildingGate[] = [
            { zone: 'Office', label: '교무실', subLabel: '담임 면담·시험·진급', icon: '📋', roofColor: '#4338ca', accentColor: '#818cf8', tx: 3, ty: 2.5, tw: 4.5, th: 3.5 },
            { zone: 'Classroom', label: '강의실', subLabel: '정규 수업·특강', icon: '🏫', roofColor: '#0369a1', accentColor: '#38bdf8', tx: Math.floor(c / 2) - 2, ty: 2.5, tw: 4.5, th: 3.5 },
            { zone: 'Library', label: '대도서관', subLabel: '고대 서적·지식 습득', icon: '📚', roofColor: '#6d28d9', accentColor: '#c084fc', tx: c - 7.5, ty: 2.5, tw: 4.5, th: 3.5 },
            { zone: 'Training', label: '실전 연무장', subLabel: '무예·마법 수련 및 대련', icon: '⚔️', roofColor: '#b91c1c', accentColor: '#f87171', tx: 3, ty: Math.floor(r * 0.56), tw: 4.5, th: 3.5 },
            { zone: 'Club', label: '동아리동', subLabel: '동아리 활동·학우 교류', icon: '🎭', roofColor: '#047857', accentColor: '#34d399', tx: Math.floor(c / 2) - 2, ty: Math.floor(r * 0.56), tw: 4.5, th: 3.5 },
            { zone: 'Dormitory', label: '학생 기숙사', subLabel: '기숙사 휴식·생활', icon: '🛏️', roofColor: '#b45309', accentColor: '#fbbf24', tx: c - 7.5, ty: Math.floor(r * 0.56), tw: 4.5, th: 3.5 }
        ];
        // 그림 교정이면 건물 문 자리를 그림 속 문 앞에 맞춘다 (문 자리 = tx+tw/2, ty+th+0.4)
        if (illusDef?.doorAnchors) {
            return list.map(b => {
                const a = illusDef.doorAnchors?.[b.zone];
                return a ? { ...b, tx: a[0] - 0.5, ty: a[1] - 1.4, tw: 1, th: 1 } : b;
            });
        }
        return list;
    }, [activeSchoolTier, activeRoom, campusDims, illusDef]);

    // Level 3: Room interior props & NPCs
    const rawRoomContent = useMemo<{ props: RoomProp[]; npcs: SchoolNpcActor[] }>(() => {
        if (!activeRoom) return { props: [], npcs: [] };
        const isKorean = !nation || nation.includes('한국') || nation.includes('대한') || nation.includes('조선') || nation.includes('고려');
        const teacherName = character.schoolData?.homeroomTeacher?.name || resolveStableSchoolNpcName(nation, 'npc_teacher', '김서연', isKorean);
        // 시간대마다 돌아가는 학우 명단 (교정 4명·광장 2명 다음 순번부터 방에 배치)
        const classmates = rosterClassmates;
        // 학우 한 명은 한 시간대에 한 곳에만 선다: 교정 0~3, 광장 4~5, 강의실 복도 6~7, 과목 교실 8번부터 2명씩.
        // 명단이 모자란 자리는 감아 쓰지 않고 다른 반 학생(대체 이름)으로 채운다.
        // 밤에는 내 반 학우가 기숙사로 돌아가 있으므로 강의실엔 다른 반 학생만
        const mate = (i: number) => (!isSchoolNight && i < classmates.length ? classmates[i] : undefined);
        /** 대체 이름이 실제 학우 이름과 같으면 쓰지 않는다 */
        const freeName = (ko: string) => (classmateNameSet.has(ko) ? resolveStableSchoolNpcName(nation, `free_${ko}`, ko, false) : ko);
        const c1Obj = mate(6);
        const c2Obj = mate(7);
        const c1 = c1Obj?.name || resolveStableSchoolNpcName(nation, 'room_c1', '이하은', isKorean);
        const c2 = c2Obj?.name || resolveStableSchoolNpcName(nation, 'room_c2', '박준혁', isKorean);
        const c1Gender: RpgSpriteGenderKey = c1Obj ? (c1Obj.gender === '남성' ? 'male' : 'female') : 'female';
        const c2Gender: RpgSpriteGenderKey = c2Obj ? (c2Obj.gender === '남성' ? 'male' : 'female') : 'male';
        const playerGrade = character.schoolData?.grade || 1;
        const curTier = activeSchoolTier || 'Elementary';
        const tierLabel = curTier === 'Elementary' ? '초급부' : curTier === 'Middle' ? '중급부' : '고급부';
        const baseAge = curTier === 'Elementary' ? 11 : curTier === 'Middle' ? 14 : 17;

        switch (activeRoom) {
            case 'Office':
                return {
                    props: [
                        { key: 'bookshelf', tx: 2, ty: 1.8, w: 2, h: 2 },
                        { key: 'bookshelf', tx: 14, ty: 1.8, w: 2, h: 2 },
                        { key: 'attendance_desk', tx: 4, ty: 4.8, w: 2, h: 1.8, interactKind: 'attendance', label: '📋 출석부 열람' },
                        { key: 'report_cabinet', tx: 12, ty: 4.8, w: 2, h: 1.8, interactKind: 'report', label: '📊 성적표 확인' },
                        { key: 'student_desk', tx: 8, ty: 3.2, w: 2, h: 1.8 }
                    ],
                    npcs: [
                        { id: 'npc_teacher', name: teacherName, role: '담임 교사', tx: 9, ty: 2.7, gender: 'female', dialogue: '학업 성적, 진로 상담, 승급 시험까지 무엇이든 편하게 이야기해보세요.', opensZone: 'Office', canBondAndSpar: true, isTeacher: true },
                        { id: 'npc_vice', name: resolveStableSchoolNpcName(nation, 'npc_vice', '정우성', isKorean), role: '교무처 학사 행정관', tx: 5.5, ty: 6.5, gender: 'male', dialogue: '양옆의 출석부 열람대와 성적표 보관함에서 바로 서류를 확인하실 수 있습니다.' }
                    ]
                };
            case 'Classroom': {
                if (activeClassRoomSubject) {
                    const subj = CLASSROOM_SUBJECT_ROOMS.find(s => s.type === activeClassRoomSubject) || CLASSROOM_SUBJECT_ROOMS[0];
                    const isMartial = subj.type === 'Combat' || subj.type === 'Physical' || subj.type === 'Weapon';
                    const isArcane = subj.type === 'Magic' || subj.type === 'Strategy';
                    const subjectInstructorMap: Record<string, { name: string; gender: 'male' | 'female' }> = {
                        Combat: { name: resolveStableSchoolNpcName(nation, 'inst_Combat', '이현석', isKorean), gender: 'male' },
                        Magic: { name: resolveStableSchoolNpcName(nation, 'inst_Magic', '박세은', isKorean), gender: 'female' },
                        // 신력학실(Divine) 담당 — 예전 키 이름(Control)이 맞지 않아 전투학 교관이 대신 서 있었다
                        Divine: { name: resolveStableSchoolNpcName(nation, 'inst_Divine', '조민재', isKorean), gender: 'male' },
                        Strategy: { name: resolveStableSchoolNpcName(nation, 'inst_Strategy', '최다혜', isKorean), gender: 'female' },
                        Physical: { name: resolveStableSchoolNpcName(nation, 'inst_Physical', '김도윤', isKorean), gender: 'male' },
                        Weapon: { name: resolveStableSchoolNpcName(nation, 'inst_Weapon', '윤정아', isKorean), gender: 'female' },
                    };
                    const subjInst = subjectInstructorMap[subj.type] || { name: resolveStableSchoolNpcName(nation, 'inst_Combat', '이현석', isKorean), gender: 'male' as const };
                    return {
                        props: [
                            { key: 'blackboard', tx: 7.8, ty: 1.4, w: 2.6, h: 1.8 },
                            {
                                key: 'lectern_podium',
                                tx: 8.1,
                                ty: 3.1,
                                w: 1.8,
                                h: 1.8,
                                interactKind: 'subject_room' as const,
                                subjectType: subj.type,
                                label: `🎓 ${subj.title} 수업 수강 (${subj.statLabel})`
                            },
                            ...(isMartial
                                ? [
                                      { key: 'weapon_rack', tx: 2.2, ty: 1.8, w: 2.0, h: 2.0 },
                                      { key: 'dummy_wood', tx: 13.6, ty: 2.0, w: 1.8, h: 1.8 }
                                  ]
                                : isArcane
                                  ? [
                                        { key: 'arcane_table', tx: 2.2, ty: 2.0, w: 2.0, h: 2.0 },
                                        { key: 'bookshelf', tx: 13.6, ty: 1.8, w: 2.0, h: 2.0 }
                                    ]
                                  : [
                                        { key: 'book_sun', tx: 2.2, ty: 2.0, w: 1.8, h: 1.8 },
                                        { key: 'arcane_table', tx: 13.6, ty: 2.0, w: 2.0, h: 2.0 }
                                    ]),
                            { key: 'student_desk', tx: 3.5, ty: 6.2, w: 1.6, h: 1.5 },
                            { key: 'student_desk', tx: 8.2, ty: 6.2, w: 1.6, h: 1.5 },
                            { key: 'student_desk', tx: 12.9, ty: 6.2, w: 1.6, h: 1.5 }
                        ],
                        npcs: (() => {
                            const subjIdx = Math.max(0, CLASSROOM_SUBJECT_ROOMS.findIndex(r => r.type === subj.type));
                            const fallbacks: [string, string][] = [
                                ['이도현', '박서윤'],
                                ['정민수', '김채원'],
                                ['오태양', '한유리'],
                                ['신지호', '배수아'],
                                ['류현성', '송지은'],
                                ['임건우', '문하은']
                            ];
                            // 교실 순서도 시간대마다 돌려서, 학우가 들어가는 교실과 다른 반 학생이 서는 교실이 바뀌게
                            const turn = (subjIdx + rotationSlot) % CLASSROOM_SUBJECT_ROOMS.length;
                            const [fb1, fb2] = fallbacks[(turn + rotationSlot) % fallbacks.length];
                            const s1Obj = mate(8 + turn * 2);
                            const s2Obj = mate(9 + turn * 2);
                            const s1Name = s1Obj?.name || resolveStableSchoolNpcName(nation, `subj_${subj.type}_1_${fb1}`, freeName(fb1), isKorean);
                            const s2Name = s2Obj?.name || resolveStableSchoolNpcName(nation, `subj_${subj.type}_2_${fb2}`, freeName(fb2), isKorean);
                            const s1Gender: RpgSpriteGenderKey = s1Obj?.gender === '남성' ? 'male' : s1Obj?.gender === '여성' ? 'female' : 'male';
                            const s2Gender: RpgSpriteGenderKey = s2Obj?.gender === '남성' ? 'male' : s2Obj?.gender === '여성' ? 'female' : 'female';
                            const tierFb = activeSchoolTier === 'Elementary' ? 8 : activeSchoolTier === 'Middle' ? 23 : 41;
                            return [
                                {
                                    id: `npc_subj_inst_${subj.type}`,
                                    name: subjInst.name,
                                    role: `${subj.title} 담당 교관`,
                                    tx: 6.4,
                                    ty: 3.3,
                                    gender: subjInst.gender,
                                    dialogue: `${subj.title}에 잘 왔어요! 앞의 교탁(${subj.statLabel})으로 다가가면 정규 수업을 수강할 수 있습니다.`,
                                    opensZone: 'Classroom' as SchoolZone
                                },
                                {
                                    id: s1Obj?.id || `npc_subj_${subj.type}_stu1`,
                                    name: s1Name,
                                    role: `${subj.title} 수강 학우`,
                                    tx: 4.5,
                                    ty: 8.2,
                                    gender: s1Gender,
                                    dialogue: `${subj.title} 수업은 ${subj.statLabel} 성장에 정말 도움이 많이 돼요!`,
                                    canBondAndSpar: true,
                                    npcLevel: s1Obj?.level || tierFb
                                },
                                {
                                    id: s2Obj?.id || `npc_subj_${subj.type}_stu2`,
                                    name: s2Name,
                                    role: `${subj.title} 수강 학우`,
                                    tx: 13.5,
                                    ty: 8.2,
                                    gender: s2Gender,
                                    dialogue: `${subj.title} 실기 평가 전에 잠깐 실력 테스트로 대련 한 판 어때?`,
                                    canBondAndSpar: true,
                                    npcLevel: s2Obj?.level || (tierFb + 2)
                                }
                            ];
                        })()
                    };
                }
                // 기숙사 복도 안내 교관은 교무실 담임과 겹치지 않는 전임 교관 배치
                return {
                    props: [
                        ...CLASSROOM_SUBJECT_ROOMS.map((sr, idx) => ({
                            key: 'hallway_door',
                            tx: idx % 3 === 0 ? 2.1 : idx % 3 === 1 ? 7.6 : 13.1,
                            ty: idx < 3 ? 2.6 : 7.4,
                            w: 1.8,
                            h: 1.8,
                            interactKind: 'enter_subject_room' as const,
                            subjectType: sr.type,
                            label: `🚪 ${sr.title} (${sr.statLabel})`
                        }))
                    ],
                    npcs: [
                        { id: 'npc_lect', name: resolveStableSchoolNpcName(nation, 'npc_lect', '강혜진', isKorean), role: '강의실 안내 교관', tx: 9, ty: 5.0, gender: 'female', dialogue: '각 과목 강의실 문을 통해 입장한 뒤 교탁에서 수업을 수강하세요!', opensZone: 'Classroom' },
                        { id: c1Obj?.id || 'npc_stu1', name: c1, role: '같은 반 학우', tx: 5.2, ty: 10.2, gender: c1Gender, dialogue: '어느 과목 강의실로 들어갈래요? 복도 문으로 들어가면 바로 수업할 수 있어요!', canBondAndSpar: true, npcLevel: c1Obj?.level || (activeSchoolTier === 'Elementary' ? 6 : activeSchoolTier === 'Middle' ? 21 : 38) },
                        { id: c2Obj?.id || 'npc_stu2', name: c2, role: '같은 반 학우', tx: 13.2, ty: 10.2, gender: c2Gender, dialogue: '강의실 복도가 깔끔하게 정리됐네. 난 전투학실부터 들어갈 거야!', canBondAndSpar: true, npcLevel: c2Obj?.level || (activeSchoolTier === 'Elementary' ? 8 : activeSchoolTier === 'Middle' ? 23 : 41) }
                    ]
                };
            }
            case 'Library': {
                const isSenior = playerGrade < 3;
                const readerGrade = isSenior ? Math.min(3, playerGrade + 1) : Math.max(1, playerGrade - 1);
                const readerAge = baseAge + readerGrade - 1;
                const relLabel = isSenior ? '선배' : '후배';
                const readerName = resolveStableSchoolNpcName(nation, isSenior ? 'npc_reader_sr' : 'npc_reader_jr', isSenior ? '서지민' : '모하율', isKorean);
                return {
                    props: [
                        { key: 'bookshelf', tx: 2.2, ty: 2.0, w: 2, h: 2, interactKind: 'divine_book', bookDef: ACADEMY_DIVINE_BOOKS[0], label: '📘 기초 마법 이론서 열람' },
                        { key: 'bookshelf', tx: 6.2, ty: 2.0, w: 2, h: 2, interactKind: 'divine_book', bookDef: ACADEMY_DIVINE_BOOKS[1], label: '📜 대륙 및 신계 역사서 열람' },
                        { key: 'bookshelf', tx: 10.2, ty: 2.0, w: 2, h: 2 },
                        { key: 'bookshelf', tx: 13.8, ty: 2.0, w: 2, h: 2 },
                        { key: 'book_sun', tx: 3.2, ty: 6.2, w: 1.8, h: 1.8, interactKind: 'divine_book', bookDef: ACADEMY_DIVINE_BOOKS[2], label: '☀️ 태양 신력서 열람' },
                        { key: 'book_element', tx: 8.2, ty: 6.2, w: 1.8, h: 1.8, interactKind: 'divine_book', bookDef: ACADEMY_DIVINE_BOOKS[3], label: '🔥 원소 신력 비전 열람' },
                        { key: 'book_abyss', tx: 13.2, ty: 6.2, w: 1.8, h: 1.8, interactKind: 'divine_book', bookDef: ACADEMY_DIVINE_BOOKS[4], label: '🔮 금서: 심연 신력론 열람' }
                    ],
                    npcs: [
                        { id: 'npc_lib', name: resolveStableSchoolNpcName(nation, 'npc_lib', '한수진', isKorean), role: '대도서관 수석 사서', tx: 9, ty: 4.2, gender: 'female', dialogue: '마법 이론·역사서부터 신력 제어 비전까지, 원하는 서적을 직접 정독해보세요. (1회 정독 시 3일 경과)' },
                        {
                            id: 'npc_reader',
                            name: readerName,
                            role: `${tierLabel} ${readerGrade}학년 ${relLabel} (${readerAge}세)`,
                            tx: 6,
                            ty: 8.4,
                            gender: isSenior ? 'male' : 'female',
                            dialogue: isSenior
                                ? `안녕 후배! ${tierLabel} 도서관 서적들은 신력 제어력(CTRL)을 기르는 데 정말 큰 도움이 돼.`
                                : `선배님 안녕하세요! 저도 ${tierLabel} 마법 이론서를 보면서 열심히 공부하고 있어요!`,
                            canBondAndSpar: true,
                            npcLevel: activeSchoolTier === 'Elementary' ? (isSenior ? 14 : 5) : activeSchoolTier === 'Middle' ? (isSenior ? 29 : 19) : (isSenior ? 49 : 36)
                        }
                    ]
                };
            }
            case 'Training':
                return {
                    props: [
                        { key: 'dummy_wood', tx: 4, ty: 3, w: 1.8, h: 1.8 },
                        { key: 'dummy_arcane', tx: 9, ty: 3, w: 1.8, h: 1.8 },
                        { key: 'dummy_wood', tx: 13, ty: 3, w: 1.8, h: 1.8 },
                        { key: 'dummy_arcane', tx: 4, ty: 7, w: 1.8, h: 1.8 },
                        { key: 'dummy_wood', tx: 13, ty: 7, w: 1.8, h: 1.8 }
                    ],
                    npcs: [
                        { id: 'npc_trainer', name: resolveStableSchoolNpcName(nation, 'npc_trainer', '백무진', isKorean), role: '수석 무술 교관', tx: 9, ty: 5.5, gender: 'male', dialogue: '실전 수련과 대련을 시작하려면 말을 걸어라!', opensZone: 'Training' },
                        { id: 'npc_spar', name: resolveStableSchoolNpcName(nation, 'npc_spar', '송아린', isKorean), role: '무술부 생도', tx: 5, ty: 6.5, gender: 'female', dialogue: '오늘도 기초 체력과 무기 숙련도를 100회씩 단련하는 중이에요!', canBondAndSpar: true, npcLevel: (activeSchoolTier === 'Elementary' ? 8 : activeSchoolTier === 'Middle' ? 23 : 41) }
                    ]
                };
            case 'Club': {
                const joinedClub = character.clubData?.joinedClub || ClubType.NONE;
                if (activeClubRoom) {
                    const clubSpec = CLUB_DESK_SPECS.find(c => c.club === activeClubRoom);
                    const clubNpcs: Record<string, SchoolNpcActor[]> = {
                        [ClubType.MELEE]: [
                            { id: 'npc_club_melee', name: resolveStableSchoolNpcName(nation, 'npc_club_melee', '강태오', isKorean), role: '근접 무기부 부장', tx: 4.5, ty: 4.5, gender: 'male', dialogue: '검과 창의 극의를 함께 수련하지 않을래? 대련도 언제든 환영이야!', canBondAndSpar: true, npcLevel: (activeSchoolTier === 'Elementary' ? 8 : activeSchoolTier === 'Middle' ? 23 : 41) + 3, combatStyle: CombatStyle.SWORDSMAN },
                            { id: 'npc_club_melee_2', name: resolveStableSchoolNpcName(nation, 'npc_club_melee_2', '임지훈', isKorean), role: '근접 무기부 부원', tx: 12.5, ty: 5.5, gender: 'male', dialogue: '오늘도 목검 휘두르기 500회 완료했어!', canBondAndSpar: true, npcLevel: (activeSchoolTier === 'Elementary' ? 8 : activeSchoolTier === 'Middle' ? 23 : 41), combatStyle: CombatStyle.SWORDSMAN },
                        ],
                        [ClubType.RANGED]: [
                            { id: 'npc_club_ranged', name: resolveStableSchoolNpcName(nation, 'npc_club_ranged', '신유나', isKorean), role: '원거리 무기부 부장', tx: 4.5, ty: 4.5, gender: 'female', dialogue: '백발백중의 정밀 사격을 배우고 싶다면 바람의 흐름을 읽어!', canBondAndSpar: true, npcLevel: (activeSchoolTier === 'Elementary' ? 8 : activeSchoolTier === 'Middle' ? 23 : 41) + 3, combatStyle: CombatStyle.ARCHER },
                            { id: 'npc_club_ranged_2', name: resolveStableSchoolNpcName(nation, 'npc_club_ranged_2', '한별', isKorean), role: '원거리 무기부 부원', tx: 12.5, ty: 5.5, gender: 'female', dialogue: '새로 맞춘 활 시위 탄성이 정말 좋네요.', canBondAndSpar: true, npcLevel: (activeSchoolTier === 'Elementary' ? 8 : activeSchoolTier === 'Middle' ? 23 : 41), combatStyle: CombatStyle.ARCHER },
                        ],
                        [ClubType.MAGIC_ENG]: [
                            { id: 'npc_club_magic', name: resolveStableSchoolNpcName(nation, 'npc_club_magic', '최민혁', isKorean), role: '마법 공학부 부장', tx: 4.5, ty: 4.5, gender: 'male', dialogue: '신력과 마도 공학의 결합은 무궁무진해. 한 번 겨뤄볼래?', canBondAndSpar: true, npcLevel: (activeSchoolTier === 'Elementary' ? 8 : activeSchoolTier === 'Middle' ? 23 : 41) + 5, combatStyle: CombatStyle.MAGE },
                            { id: 'npc_club_magic_2', name: resolveStableSchoolNpcName(nation, 'npc_club_magic_2', '윤서아', isKorean), role: '마법 공학부 연구원', tx: 12.5, ty: 5.5, gender: 'female', dialogue: '신력 증폭 회로 효율이 어제보다 12% 올랐어요!', canBondAndSpar: true, npcLevel: (activeSchoolTier === 'Elementary' ? 8 : activeSchoolTier === 'Middle' ? 23 : 41), combatStyle: CombatStyle.MAGE },
                        ],
                        [ClubType.COUNCIL]: [
                            { id: 'npc_club_council', name: resolveStableSchoolNpcName(nation, 'npc_club_council', '오서현', isKorean), role: '학생회장', tx: 4.5, ty: 4.5, gender: 'female', dialogue: '학교의 질서와 축제를 함께 기획할 유능한 학우가 와서 든든해.', canBondAndSpar: true, npcLevel: (activeSchoolTier === 'Elementary' ? 8 : activeSchoolTier === 'Middle' ? 23 : 41) + 7 },
                            { id: 'npc_club_council_2', name: resolveStableSchoolNpcName(nation, 'npc_club_council_2', '도진우', isKorean), role: '학생회 부회장', tx: 12.5, ty: 5.5, gender: 'male', dialogue: '예산안 결재와 동아리 지원금 정산 중이에요.', canBondAndSpar: true, npcLevel: (activeSchoolTier === 'Elementary' ? 8 : activeSchoolTier === 'Middle' ? 23 : 41) + 3 },
                        ],
                        [ClubType.DISCIPLINARY]: [
                            { id: 'npc_club_disc', name: resolveStableSchoolNpcName(nation, 'npc_club_disc', '장현우', isKorean), role: '선도부장', tx: 4.5, ty: 4.5, gender: 'male', dialogue: '교내 치안을 지키는 선도부다. 실력 검증 대련을 해볼 텐가?', canBondAndSpar: true, npcLevel: (activeSchoolTier === 'Elementary' ? 8 : activeSchoolTier === 'Middle' ? 23 : 41) + 7, combatStyle: CombatStyle.SPEARMAN },
                            { id: 'npc_club_disc_2', name: resolveStableSchoolNpcName(nation, 'npc_club_disc_2', '차예린', isKorean), role: '선도부원', tx: 12.5, ty: 5.5, gender: 'female', dialogue: '야간 순찰 준비 완료! 교칙 위반자는 용납하지 않아요.', canBondAndSpar: true, npcLevel: (activeSchoolTier === 'Elementary' ? 8 : activeSchoolTier === 'Middle' ? 23 : 41) + 3, combatStyle: CombatStyle.SPEARMAN },
                        ],
                    };
                    // 내가 가입한 동아리실이면 실제 동아리 부원 명단을 방 안에 세운다 (부장·부원 고정 NPC는 그대로)
                    const clubStyle = clubNpcs[activeClubRoom]?.[0]?.combatStyle;
                    const memberSpots = [
                        { tx: 6.6, ty: 6.0 }, { tx: 10.6, ty: 6.2 }, { tx: 15.2, ty: 4.8 },
                        { tx: 2.4, ty: 5.2 }, { tx: 6.2, ty: 9.4 }, { tx: 15.4, ty: 9.2 }
                    ];
                    const memberActors: SchoolNpcActor[] =
                        activeClubRoom === joinedClub
                            ? (character.clubData?.clubMembers || []).slice(0, memberSpots.length).map((m, idx) => ({
                                  id: m.id,
                                  name: m.name,
                                  role: `${activeClubRoom} 부원`,
                                  tx: memberSpots[idx].tx,
                                  ty: memberSpots[idx].ty,
                                  gender: m.gender === '여성' ? 'female' : 'male',
                                  dialogue: pickClubMemberLine(m.id || m.name, m.personality, character.name),
                                  canBondAndSpar: true,
                                  npcLevel: m.level || Math.max(3, character.level || 5),
                                  ...(clubStyle ? { combatStyle: clubStyle } : {})
                              }))
                            : [];
                    return {
                        props: [
                            { key: 'bookshelf', tx: 2.2, ty: 1.8, w: 2, h: 2 },
                            { key: 'bookshelf', tx: 13.8, ty: 1.8, w: 2, h: 2 },
                            { key: 'club_desk', tx: 8.0, ty: 2.6, w: 2.2, h: 1.8, interactKind: 'club_activity', label: `🎭 ${clubSpec?.title || activeClubRoom} 활동 (ClubModal)` },
                            { key: activeClubRoom === ClubType.MELEE || activeClubRoom === ClubType.DISCIPLINARY ? 'dummy_wood' : 'dummy_arcane', tx: 3.5, ty: 7.5, w: 1.8, h: 1.8 },
                            { key: 'student_desk', tx: 12.5, ty: 7.5, w: 1.8, h: 1.6 }
                        ],
                        npcs: [...(clubNpcs[activeClubRoom] || []), ...memberActors]
                    };
                }
                return {
                    props: [
                        ...CLUB_DESK_SPECS.map((spec, idx) => ({
                            key: 'hallway_door',
                            tx: idx === 0 ? 2.1 : idx === 1 ? 7.6 : idx === 2 ? 13.1 : idx === 3 ? 3.1 : 12.1,
                            ty: idx < 3 ? 2.6 : 7.4,
                            w: 1.8,
                            h: 1.8,
                            interactKind: 'club_desk' as const,
                            clubType: spec.club,
                            label: joinedClub === spec.club ? `🚪 ${spec.title} 입장` : `📌 ${spec.title} 가입 신청`
                        }))
                    ],
                    npcs: [
                        { id: 'npc_club_melee', name: resolveStableSchoolNpcName(nation, 'npc_club_melee', '강태오', isKorean), role: '근접 무기부', tx: 3.8, ty: 4.0, gender: 'male', dialogue: '검과 창의 극의를 함께 수련하지 않을래? 대련도 언제든 환영이야!', canBondAndSpar: true, npcLevel: (activeSchoolTier === 'Elementary' ? 8 : activeSchoolTier === 'Middle' ? 23 : 41) + 3, combatStyle: CombatStyle.SWORDSMAN },
                        { id: 'npc_club_ranged', name: resolveStableSchoolNpcName(nation, 'npc_club_ranged', '신유나', isKorean), role: '원거리 무기부', tx: 9.5, ty: 4.0, gender: 'female', dialogue: '백발백중의 정밀 사격을 배우고 싶다면 원거리 무기부로 들어와!', canBondAndSpar: true, npcLevel: (activeSchoolTier === 'Elementary' ? 8 : activeSchoolTier === 'Middle' ? 23 : 41) + 3, combatStyle: CombatStyle.ARCHER },
                        { id: 'npc_club_magic', name: resolveStableSchoolNpcName(nation, 'npc_club_magic', '최민혁', isKorean), role: '마법 공학부', tx: 15.0, ty: 4.0, gender: 'male', dialogue: '신력과 마도 공학의 결합은 무궁무진해. 한 번 겨뤄볼래?', canBondAndSpar: true, npcLevel: (activeSchoolTier === 'Elementary' ? 8 : activeSchoolTier === 'Middle' ? 23 : 41) + 5, combatStyle: CombatStyle.MAGE },
                        { id: 'npc_club_council', name: resolveStableSchoolNpcName(nation, 'npc_club_council', '오서현', isKorean), role: '학생회', tx: 5.5, ty: 8.6, gender: 'female', dialogue: '학교의 질서와 축제를 함께 기획할 유능한 학우를 찾고 있어.', canBondAndSpar: true, npcLevel: (activeSchoolTier === 'Elementary' ? 8 : activeSchoolTier === 'Middle' ? 23 : 41) + 7, opensZone: 'Club' },
                        { id: 'npc_club_disc', name: resolveStableSchoolNpcName(nation, 'npc_club_disc', '장현우', isKorean), role: '선도부', tx: 14.0, ty: 8.6, gender: 'male', dialogue: '교내 치안을 지키는 선도부다. 실력 검증 대련을 해볼 텐가?', canBondAndSpar: true, npcLevel: (activeSchoolTier === 'Elementary' ? 8 : activeSchoolTier === 'Middle' ? 23 : 41) + 7, combatStyle: CombatStyle.SPEARMAN }
                    ]
                };
            }
            case 'Dormitory': {
                if (!activeDormRoom) {
                    return {
                        props: [
                            ...DORM_ROOM_DOORS.map((door, idx) => ({
                                key: 'hallway_door',
                                tx: idx % 3 === 0 ? 2.1 : idx % 3 === 1 ? 7.6 : 13.1,
                                ty: idx < 3 ? 2.6 : 7.4,
                                w: 1.8,
                                h: 1.8,
                                interactKind: 'dorm_door' as const,
                                dormDoor: door,
                                label: `🚪 ${door.label}`
                            }))
                        ],
                        npcs: [
                            { id: 'npc_dorm', name: resolveStableSchoolNpcName(nation, 'npc_dorm', '박성호', isKorean), role: '기숙사 사감', tx: 9, ty: 5.0, gender: 'male', dialogue: '본인 성별과 학년에 맞는 기숙사 방으로만 입장할 수 있습니다. 타 호실 무단 출입 시 퇴실 조치됩니다.', opensZone: 'Dormitory' }
                        ]
                    };
                }
                const roomGenderKey: RpgSpriteGenderKey = activeDormRoom.gender === '남성' ? 'male' : 'female';
                // 낮에는 학우들이 교정·강의실에 나가 있으므로 기숙사엔 사생만.
                // 밤에는 교정에 남은 4명(0~3번)을 뺀 나머지 학우 중 같은 성별이 방에 돌아와 있다.
                const matchingClassmates = isSchoolNight
                    ? classmates.slice(4).filter(cm => (cm.gender === '남성' ? 'male' : 'female') === roomGenderKey)
                    : [];
                const roomClassmates = matchingClassmates.slice(0, 4).map((cm, idx) => ({
                    id: cm.id || `dorm_mate_${idx}`,
                    name: cm.name,
                    role: `${activeDormRoom.label} (${character.schoolData?.classNumber || 1}반) 동기`,
                    tx: 3.0 + (idx % 2) * 5.0,
                    ty: 4.8 + Math.floor(idx / 2) * 3.2,
                    gender: roomGenderKey,
                    dialogue: `기숙사 ${activeDormRoom.label}에서 쉬니까 컨디션이 확 살아나네! 친선 대련 한 판 어때?`,
                    canBondAndSpar: true,
                    npcLevel: cm.level || Math.max(3, character.level || 5)
                }));
                if (isSchoolNight && roomClassmates.length === 0) {
                    roomClassmates.push(
                        {
                            id: 'dorm_mate_default_1',
                            name: resolveStableSchoolNpcName(nation, `dorm_def_1_${roomGenderKey}`, roomGenderKey === 'male' ? '석주원' : '김채린', isKorean),
                            role: `${activeDormRoom.label} 동기`,
                            tx: 3.5,
                            ty: 5.0,
                            gender: roomGenderKey,
                            dialogue: '같은 학년 기숙사 동기끼리 친하게 지내자! 대련도 언제든 환영이야.',
                            canBondAndSpar: true,
                            npcLevel: Math.max(3, character.level || 5)
                        },
                        {
                            id: 'dorm_mate_default_2',
                            name: resolveStableSchoolNpcName(nation, `dorm_def_2_${roomGenderKey}`, roomGenderKey === 'male' ? '정태윤' : '송지아', isKorean),
                            role: `${activeDormRoom.label} 다른 반 동기`,
                            tx: 8.5,
                            ty: 5.0,
                            gender: roomGenderKey,
                            dialogue: '반은 달라도 같은 학년 기숙사잖아! 오늘 수업 어땠어?',
                            canBondAndSpar: true,
                            npcLevel: (activeSchoolTier === 'Elementary' ? 8 : activeSchoolTier === 'Middle' ? 23 : 41) + 3
                        }
                    );
                }
                // 기숙사 전용 사생들: 성별 명단에서 시간대마다 2명씩 돌아가며 (교정/강의실 NPC와 겹치지 않음)
                // 야간에는 그다음 순번 2명이 교정에서 귀가한 학생으로 더 나온다
                const tierLv = activeSchoolTier === 'Elementary' ? 8 : activeSchoolTier === 'Middle' ? 23 : 41;
                const residentPool = DORM_RESIDENT_POOL[roomGenderKey === 'male' ? 'male' : 'female'].filter(r => !classmateNameSet.has(r.ko));
                const resStart = (rotationSlot * 2) % residentPool.length;
                const resAt = (i: number) => residentPool[(resStart + i) % residentPool.length];
                const residentSpots = [
                    { tx: 13.0, ty: 4.8, role: `${activeDormRoom.label} 기숙사 사생` },
                    { tx: 13.0, ty: 8.0, role: `${activeDormRoom.label} 룸메이트` },
                    ...(isSchoolNight
                        ? [
                              { tx: 6.0, ty: 8.4, role: '야간 귀가 학우' },
                              { tx: 10.2, ty: 8.4, role: '야간 귀가 학우' }
                          ]
                        : [])
                ];
                const dormResidents: SchoolNpcActor[] = residentSpots.slice(0, residentPool.length).map((spot, i) => {
                    const res = resAt(i);
                    return {
                        id: `dorm_res_${res.ko}`,
                        name: resolveStableSchoolNpcName(nation, `dorm_res_${res.ko}`, res.ko, isKorean),
                        role: spot.role,
                        tx: spot.tx,
                        ty: spot.ty,
                        gender: roomGenderKey,
                        dialogue: i >= 2 ? res.nightLine : res.line,
                        canBondAndSpar: true,
                        npcLevel: tierLv + (i % 2) * 3
                    };
                });
                return {
                    props: [
                        { key: 'dorm_bed', tx: 2.5, ty: 2.0, w: 1.9, h: 1.9 },
                        { key: 'dorm_bed', tx: 7.5, ty: 2.0, w: 1.9, h: 1.9 },
                        { key: 'dorm_bed', tx: 13.0, ty: 2.0, w: 1.9, h: 1.9 },
                        { key: 'student_desk', tx: 8, ty: 6.5, w: 2.0, h: 1.7 }
                    ],
                    npcs: [
                        { id: 'npc_dorm_rest', name: resolveStableSchoolNpcName(nation, 'npc_dorm', '박성호', isKorean), role: '기숙사 사감', tx: 9, ty: 3.6, gender: 'male', dialogue: `${activeDormRoom.label}에서 충분히 휴식을 취하세요.`, opensZone: 'Dormitory' },
                        ...roomClassmates,
                        ...dormResidents
                    ]
                };
            }
        }
    }, [activeRoom, activeDormRoom, activeClubRoom, activeClassRoomSubject, activeSchoolTier, nation, character.schoolData?.homeroomTeacher?.name, rosterClassmates, rosterAt, rotationSlot, classmateNameSet, character.schoolData?.classNumber, character.schoolData?.grade, character.level, character.clubData?.joinedClub, character.clubData?.clubMembers, character.name, isSchoolNight]);

    // 이미 동료로 영입한(대기 명단 포함) 인물은 학교 NPC로 돌아다니지 않는다 — 파티 동료는 플레이어를 따라온다
    const recruitedKeys = useMemo(() => {
        const s = new Set<string>();
        [...(character.companions || []), ...(character.inactiveCompanions || [])].forEach(c => {
            if (c?.id) s.add(`id:${c.id}`);
            if (c?.name) s.add(`name:${c.name}`);
        });
        return s;
    }, [character.companions, character.inactiveCompanions]);
    const isRecruitedNpc = useCallback(
        (n: SchoolNpcActor) => recruitedKeys.has(`id:${n.id}`) || recruitedKeys.has(`name:${n.name}`),
        [recruitedKeys]
    );
    /** 그림 맵이면 NPC를 그림의 빈 바닥 자리로 옮긴다 (순서대로 하나씩) */
    const placeOnIllus = useCallback(
        (list: SchoolNpcActor[]): SchoolNpcActor[] => {
            const spots = illusDef?.npcSpots;
            if (!spots || !spots.length) return list;
            return list.map((n, i) => (i < spots.length ? { ...n, tx: spots[i][0] - 0.5, ty: spots[i][1] - 0.5 } : n));
        },
        [illusDef]
    );
    const plazaStudents = useMemo(
        () => placeOnIllus(rawPlazaStudents.filter(n => !isRecruitedNpc(n))),
        [rawPlazaStudents, isRecruitedNpc, placeOnIllus]
    );
    const campusStudents = useMemo(
        () => placeOnIllus(rawCampusStudents.filter(n => !isRecruitedNpc(n))),
        [rawCampusStudents, isRecruitedNpc, placeOnIllus]
    );
    const roomContent = useMemo(() => {
        const npcs = placeOnIllus(rawRoomContent.npcs.filter(n => !isRecruitedNpc(n)));
        const centers = illusDef?.propCenters;
        const props = centers
            ? rawRoomContent.props.map((pr, i) => {
                  const c = centers[i];
                  return c ? { ...pr, tx: c[0] - pr.w / 2, ty: c[1] - pr.h / 2 } : pr;
              })
            : rawRoomContent.props;
        return { props, npcs };
    }, [rawRoomContent, isRecruitedNpc, placeOnIllus, illusDef]);
    useEffect(() => {
        loadRpgSpriteImage(playerSpriteUrl);
        loadCityAssetImage(getTerrainTileUrl(cultureKey, 'ground'));
        loadCityAssetImage(getTerrainTileUrl(cultureKey, 'road'));
        loadCityAssetImage(getTerrainTileUrl(cultureKey, 'wall'));
        loadCityAssetImage(getBuildingSpriteUrl(cultureKey, 'school_elementary'));
        loadCityAssetImage(getBuildingSpriteUrl(cultureKey, 'school_middle'));
        loadCityAssetImage(getBuildingSpriteUrl(cultureKey, 'school_high'));
        // Preload newly extracted d1~d13 academy tiles, buildings, and props
        loadCityAssetImage(getEscapePortalAssetUrl());
        ['tile_ground', 'tile_road', 'tile_floor', 'tile_carpet', 'tile_wall', 'tile_door', 'prop_tree', 'prop_lamp'].forEach(
            part => loadCityAssetImage(getAcademyAssetUrl(`${academyTileCulture}/${part}.png`))
        );
        ['Elementary', 'Middle', 'High'].forEach(
            t => loadCityAssetImage(getAcademyAssetUrl(`${academyBuildingFolder}/ext_${t}.png`))
        );
        if (['shingye', 'magye', 'sylvanar', 'feraldia'].includes(academyBuildingFolder)) {
            loadCityAssetImage(getAcademyAssetUrl(`${academyBuildingFolder}/ext_campus.png`));
        } else {
            ['Office', 'Classroom', 'Library', 'Training', 'Club', 'Dormitory'].forEach(
                z => loadCityAssetImage(getAcademyAssetUrl(`${academyBuildingFolder}/ext_${z}.png`))
            );
        }
        [
            'attendance_desk', 'report_cabinet', 'blackboard', 'student_desk',
            'bookshelf', 'book_sun', 'book_abyss', 'book_element',
            'club_desk', 'dummy_wood', 'dummy_arcane', 'dorm_bed',
            'hallway_door', 'lectern_podium', 'weapon_rack', 'arcane_table',
            'partition_h', 'partition_v', 'partition_corner', 'partition_door'
        ].forEach(k => loadCityAssetImage(getAcademyAssetUrl(`props/${k}.png`)));
        ['desk', 'school_desk', 'bookshelf', 'training_dummy', 'table', 'bed', 'hunt_prop_tree', 'hunt_prop_spirit_tree'].forEach(
            k => loadCityAssetImage(getInteriorPropSpriteUrl(k))
        );
    }, [playerSpriteUrl, cultureKey, academyTileCulture, academyBuildingFolder]);

    // 전투·창 전환 뒤 다시 열릴 때는 저장된 장소(방/교정/광장)의 입구 자리에서 시작한다
    const initialSpawn = (() => {
        if (savedCampusState?.room === 'Classroom') return { x: Math.floor(WIDE_HALL_COLS / 2), y: WIDE_HALL_ROWS - 2.2 };
        if (savedCampusState?.room) return { x: Math.floor(ROOM_COLS / 2), y: ROOM_ROWS - 2.2 };
        const tier = savedCampusState?.tier as SchoolTier | undefined;
        if (tier) {
            const cols = hasIllusCampus ? 30 : tier === 'Elementary' ? 26 : tier === 'Middle' ? 30 : 34;
            const rows = hasIllusCampus ? 20 : tier === 'Elementary' ? 18 : tier === 'Middle' ? 20 : 22;
            return { x: Math.floor(cols / 2), y: rows - (hasIllusCampus ? 1.9 : 2.5) };
        }
        return { x: Math.floor(PLAZA_COLS / 2), y: hasIllusCampus ? PLAZA_ILLUS_SPAWN_Y : PLAZA_ROWS - 2.5 };
    })();
    const playerRef = useRef({
        x: initialSpawn.x * CITY_TILE_SIZE,
        y: initialSpawn.y * CITY_TILE_SIZE,
        dir: 'up' as SpriteDirection,
        frame: 1,
        animTimer: 0,
        targetX: null as number | null,
        targetY: null as number | null
    });
    const keysRef = useRef<Set<string>>(new Set());
    const cameraRef = useRef({ x: 0, y: 0 });
    const exitCooldownRef = useRef<number>(Date.now() + 600);
    // 파티 동료 따라오기
    const partyFollowers = usePartyFollowers(character.companions, region, nation);
    const partyFollowersRef = useRef(partyFollowers);
    partyFollowersRef.current = partyFollowers;
    const partyTrailRef = useRef(new PartyTrail());

    // ── 캔버스 사건 연출: NPC가 걸어와 말풍선·대화창으로 말을 건 뒤 onDone ──
    type SceneActorState = { key: string; name: string; gender: RpgSpriteGenderKey; x: number; y: number; tx: number; ty: number; dir: SpriteDirection };
    const sceneRef = useRef<{
        script: CampusSceneScript;
        actors: SceneActorState[];
        phase: 'walk' | 'talk';
        lineIdx: number;
        walkTime: number;
        onDone: () => void;
        /** 건너뛰기: 연달아 재생 중이면 남은 연출까지 모두 넘긴다 */
        onSkip?: () => void;
    } | null>(null);
    const [sceneLine, setSceneLine] = useState<{ name: string; text: string; idx: number; total: number } | null>(null);
    const [sceneActive, setSceneActive] = useState(false);

    const showSceneLine = (idx: number) => {
        const sc = sceneRef.current;
        if (!sc) return;
        const line = sc.script.lines[idx];
        const name =
            line.speaker === 'player'
                ? character.name
                : line.speaker === 'narrator'
                    ? ''
                    : sc.actors.find(a => a.key === line.speaker)?.name || '';
        setSceneLine({ name, text: line.text, idx, total: sc.script.lines.length });
    };
    const showSceneLineRef = useRef(showSceneLine);
    showSceneLineRef.current = showSceneLine;

    const startScene = (script: CampusSceneScript, onDone: () => void, onSkip?: () => void) => {
        const ts = CITY_TILE_SIZE;
        const p = playerRef.current;
        const minX = ts * 1.6;
        const maxX = (campusDims.cols - 1.6) * ts;
        const clampX = (x: number) => Math.max(minX, Math.min(maxX, x));
        // 첫 등장인물은 공간이 넓은 쪽에서, 둘째는 반대쪽에서 걸어온다
        const firstSide = p.x - minX > maxX - p.x ? -1 : 1;
        const actors: SceneActorState[] = script.actors.map((a, i) => {
            const side = i % 2 === 0 ? firstSide : -firstSide;
            return {
                key: a.key,
                name: a.name,
                gender: a.gender,
                x: clampX(p.x + side * ts * 4.5),
                y: p.y,
                tx: clampX(p.x + side * ts * 1.15),
                ty: p.y,
                dir: side < 0 ? 'right' : 'left'
            };
        });
        p.targetX = null;
        p.targetY = null;
        keysRef.current.clear();
        if (actors[0]) p.dir = actors[0].x < p.x ? 'left' : 'right';
        sceneRef.current = { script, actors, phase: actors.length > 0 ? 'walk' : 'talk', lineIdx: 0, walkTime: 0, onDone, onSkip };
        setSceneActive(true);
        if (actors.length === 0) showSceneLine(0);
        else setSceneLine(null);
    };

    const advanceScene = () => {
        const sc = sceneRef.current;
        if (!sc) return;
        if (sc.phase === 'walk') {
            sc.actors.forEach(a => { a.x = a.tx; a.y = a.ty; });
            sc.phase = 'talk';
            sc.lineIdx = 0;
            showSceneLine(0);
            return;
        }
        const next = sc.lineIdx + 1;
        if (next >= sc.script.lines.length) {
            sceneRef.current = null;
            setSceneActive(false);
            setSceneLine(null);
            sc.onDone();
            return;
        }
        sc.lineIdx = next;
        showSceneLine(next);
    };
    const advanceSceneRef = useRef(advanceScene);
    advanceSceneRef.current = advanceScene;

    const skipScene = () => {
        const sc = sceneRef.current;
        if (!sc) return;
        sceneRef.current = null;
        setSceneActive(false);
        setSceneLine(null);
        (sc.onSkip || sc.onDone)();
    };

    /** 연출 여러 개를 차례로 재생하고 끝나면(또는 건너뛰면) onAllDone */
    const playSceneQueue = (scripts: CampusSceneScript[], onAllDone: () => void) => {
        if (scripts.length === 0) {
            onAllDone();
            return;
        }
        const [first, ...rest] = scripts;
        startScene(first, () => playSceneQueue(rest, onAllDone), onAllDone);
    };

    /** 보류해 둔 선택형 이벤트가 있으면 NPC 연출을 먼저 보여 주고 선택 창을 연다 */
    const playHeldChoiceScene = (c: Character) => {
        const ev = c.pendingChoiceEvent;
        // 공용 연출(오버레이)이 이미 맡은 이벤트는 학교에서 다시 연출하지 않는다
        if (!ev || getHeldChoiceEventId() !== ev.id || getHeldChoiceEventOwner() === 'overlay') return false;
        startScene(buildChoiceEventScene(c, ev as any), () => releaseChoiceEvent());
        return true;
    };
    const closeActivityReport = () => {
        setActivityEventReport(null);
        playHeldChoiceScene(latestCharacterRef.current);
    };
    /** 활동 결과로 새 선택형 이벤트가 생겼으면 연출 전까지 선택 창을 보류한다 */
    const holdNewChoiceEvent = (before: Character, after: Character) => {
        const ev = after.pendingChoiceEvent;
        if (ev?.id && ev.id !== before.pendingChoiceEvent?.id) holdChoiceEvent(ev.id);
    };
    useEffect(() => () => {
        if (getHeldChoiceEventOwner() !== 'overlay') releaseChoiceEvent();
    }, []);

    // 돌발 사건: 다른 창이 모두 닫히면 연출 → 선택 창
    useEffect(() => {
        if (!pendingIncident || incidentStage !== 'scene' || sceneRef.current) return;
        if (activityProgress || activityEventReport || activeDialogue) return;
        // 장면이 만들어진 사건은 전용 무대에서 처음부터 보여 준다
        if (INCIDENT_SCRIPTS[pendingIncident.defId]) { setIncidentStage('choice'); return; }
        startScene(pendingIncident.scene, () => setIncidentStage('choice'));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pendingIncident, incidentStage, activityProgress, activityEventReport, activeDialogue, sceneActive]);

    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const update = () => {
            const rect = el.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                setViewport({ w: Math.floor(rect.width), h: Math.floor(rect.height) });
            }
        };
        update();
        const ro = new ResizeObserver(update);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    const canEnterTier = useCallback(
        (tier: SchoolTier): { allowed: boolean; reason?: string } => {
            if (visitor) return tier === 'High' ? { allowed: true } : { allowed: false, reason: '수학여행 견학은 이 도시의 고급학교만 둘러볼 수 있어요.' };
            const isStudent = character.job === JobType.STUDENT && !character.schoolData?.isGraduated;
            const isEnrolledCity =
                isStudent &&
                Boolean(
                    character.schoolData?.schoolName?.includes(city) ||
                    (character.schoolData?.schoolLocation as any)?.city === city ||
                    character.schoolData?.schoolName === getSchoolDisplayName(tier)
                );
            if (isEnrolledCity && enrolledTier === tier) {
                return { allowed: true };
            }
            if (instructorQuest) {
                const qTier =
                    instructorQuest.schoolTier === '초급'
                        ? 'Elementary'
                        : instructorQuest.schoolTier === '중급'
                            ? 'Middle'
                            : instructorQuest.schoolTier === '고급'
                                ? 'High'
                                : null;
                if (!qTier || qTier === tier) {
                    return { allowed: true };
                }
            }
            if (isStudent && character.schoolData?.schoolName) {
                return {
                    allowed: false,
                    reason: `소속 본교(${character.schoolData.schoolName}) 재학생만 출입할 수 있습니다.`
                };
            }
            return {
                allowed: false,
                reason: `${getSchoolDisplayName(tier)} 재학생이 아니므로 출입할 수 없습니다. (레귤러스 학교 파견 교관 퀘스트 진행 시 입장 가능)`
            };
        },
        [character.job, character.schoolData, city, enrolledTier, instructorQuest, getSchoolDisplayName, visitor]
    );

    const enterSchoolCampus = useCallback(
        (tier: SchoolTier) => {
            const check = canEnterTier(tier);
            if (!check.allowed) {
                setAccessDeniedMsg(check.reason || '출입 권한이 없습니다.');
                setTimeout(() => setAccessDeniedMsg(null), 3200);
                return;
            }
            setAccessDeniedMsg(null);
            setActiveDialogue(null);
            setActiveRoom(null);
            const nextCols = hasIllusCampus ? 30 : tier === 'Elementary' ? 26 : tier === 'Middle' ? 30 : 34;
            const nextRows = hasIllusCampus ? 20 : tier === 'Elementary' ? 18 : tier === 'Middle' ? 20 : 22;
            playerRef.current.x = Math.floor(nextCols / 2) * CITY_TILE_SIZE;
            // 그림 교정은 동아리동 문이 출구 바로 위라, 문 앞이 아니라 출구 안쪽 가까이에서 시작한다
            playerRef.current.y = (nextRows - (hasIllusCampus ? 1.9 : 2.5)) * CITY_TILE_SIZE;
            playerRef.current.dir = 'up';
            playerRef.current.targetX = null;
            playerRef.current.targetY = null;
            exitCooldownRef.current = Date.now() + 700;
            setActiveSchoolTier(tier);
        },
        [canEnterTier, hasIllusCampus]
    );

    /** 건물 안에서 복도로 나올 때 서는 x(타일). 그림 기숙사 복도는 출입구가 가운데가 아니다 */
    const hallExitTile = useCallback(
        (zone: SchoolZone | null) => {
            const d = zone === 'Dormitory' ? findIllustratedSchoolMap(cultureKey, 'in_dorm_hall') : undefined;
            if (zone === 'Classroom') return Math.floor(WIDE_HALL_COLS / 2);
            return d?.exitX ?? Math.floor(ROOM_COLS / 2);
        },
        [cultureKey]
    );

    const enterRoom = useCallback((zone: SchoolZone) => {
        if (visitor) {
            setActiveDialogue(null);
            setAccessDeniedMsg('🏫 견학 중에는 교무실·강의실·동아리동·실전 연무장·기숙사·도서관 같은 건물 안에는 들어갈 수 없어요. 교정만 둘러보세요.');
            window.setTimeout(() => setAccessDeniedMsg(null), 3200);
            return;
        }
        if (isSchoolNight && zone !== 'Dormitory') {
            setActiveDialogue(null);
            setAccessDeniedMsg('🌙 야간 시간대(20:00~06:00)에는 교무실·강의실·대도서관·연무장·동아리동이 폐쇄되어 학생 기숙사만 이용할 수 있습니다.');
            return;
        }
        setAccessDeniedMsg(null);
        setActiveDialogue(null);
        setActiveDormRoom(null);
        setActiveClubRoom(null);
        playerRef.current.x = hallExitTile(zone) * CITY_TILE_SIZE;
        playerRef.current.y = ((zone === 'Classroom' ? WIDE_HALL_ROWS : ROOM_ROWS) - 2.2) * CITY_TILE_SIZE;
        playerRef.current.dir = 'up';
        playerRef.current.targetX = null;
        playerRef.current.targetY = null;
        exitCooldownRef.current = Date.now() + 700;
        setActiveRoom(zone);
    }, [isSchoolNight, visitor, hallExitTile]);

    const exitRoomToCampus = useCallback(() => {
        if (activeRoom === 'Classroom' && activeClassRoomSubject) {
            setActiveDialogue(null);
            setActiveClassRoomSubject(null);
            playerRef.current.x = Math.floor(WIDE_HALL_COLS / 2) * CITY_TILE_SIZE;
            playerRef.current.y = (WIDE_HALL_ROWS - 2.2) * CITY_TILE_SIZE;
            playerRef.current.dir = 'up';
            exitCooldownRef.current = Date.now() + 700;
            return;
        }
        if (activeRoom === 'Dormitory' && activeDormRoom) {
            setActiveDialogue(null);
            setActiveDormRoom(null);
            playerRef.current.x = hallExitTile('Dormitory') * CITY_TILE_SIZE;
            playerRef.current.y = (ROOM_ROWS - 2.2) * CITY_TILE_SIZE;
            playerRef.current.dir = 'up';
            exitCooldownRef.current = Date.now() + 700;
            return;
        }
        if (activeRoom === 'Club' && activeClubRoom) {
            setActiveDialogue(null);
            setActiveClubRoom(null);
            playerRef.current.x = Math.floor(ROOM_COLS / 2) * CITY_TILE_SIZE;
            playerRef.current.y = (ROOM_ROWS - 2.2) * CITY_TILE_SIZE;
            playerRef.current.dir = 'up';
            exitCooldownRef.current = Date.now() + 700;
            return;
        }
        if (!activeSchoolTier) return;
        const nextCols = hasIllusCampus ? 30 : activeSchoolTier === 'Elementary' ? 26 : activeSchoolTier === 'Middle' ? 30 : 34;
        const nextRows = hasIllusCampus ? 20 : activeSchoolTier === 'Elementary' ? 18 : activeSchoolTier === 'Middle' ? 20 : 22;
        const illusAnchor =
            hasIllusCampus && activeRoom ? findIllustratedSchoolMap(cultureKey, 'campus_elementary')?.doorAnchors?.[activeRoom] : undefined;
        const exitBuildingCoords: Record<string, { tx: number; ty: number; tw: number; th: number }> = {
            Office: { tx: 3, ty: 2.5, tw: 4.5, th: 3.5 },
            Classroom: { tx: Math.floor(nextCols / 2) - 2, ty: 2.5, tw: 4.5, th: 3.5 },
            Library: { tx: nextCols - 7.5, ty: 2.5, tw: 4.5, th: 3.5 },
            Training: { tx: 3, ty: Math.floor(nextRows * 0.56), tw: 4.5, th: 3.5 },
            Club: { tx: Math.floor(nextCols / 2) - 2, ty: Math.floor(nextRows * 0.56), tw: 4.5, th: 3.5 },
            Dormitory: { tx: nextCols - 7.5, ty: Math.floor(nextRows * 0.56), tw: 4.5, th: 3.5 },
            Annex: { tx: Math.floor(nextCols / 2) - 2, ty: Math.floor(nextRows * 0.34), tw: 4, th: 3 }
        };
        const exitedBldg = activeRoom ? exitBuildingCoords[activeRoom] : undefined;
        setActiveDialogue(null);
        setActiveDormRoom(null);
        setActiveClubRoom(null);
        setActiveClassRoomSubject(null);
        setActiveRoom(null);
        playerRef.current.x = illusAnchor
            ? illusAnchor[0] * CITY_TILE_SIZE
            : exitedBldg ? (exitedBldg.tx + exitedBldg.tw / 2) * CITY_TILE_SIZE : Math.floor(nextCols / 2) * CITY_TILE_SIZE;
        playerRef.current.y = illusAnchor
            ? (illusAnchor[1] + 1.0) * CITY_TILE_SIZE
            : exitedBldg ? (exitedBldg.ty + exitedBldg.th + 1.35) * CITY_TILE_SIZE : (nextRows - 2.5) * CITY_TILE_SIZE;
        playerRef.current.dir = 'down';
        playerRef.current.targetX = null;
        playerRef.current.targetY = null;
        exitCooldownRef.current = Date.now() + 700;
        }, [activeSchoolTier, activeRoom, activeDormRoom, activeClubRoom, activeClassRoomSubject, hasIllusCampus, cultureKey, hallExitTile]);

    const exitCampusToPlaza = useCallback(() => {
        const plazaAnchor =
            hasIllusCampus && activeSchoolTier ? findIllustratedSchoolMap(cultureKey, 'plaza')?.doorAnchors?.[activeSchoolTier] : undefined;
        const exitedSchool = plazaAnchor
            ? { tx: plazaAnchor[0] - 0.5, ty: plazaAnchor[1] - 1.4, tw: 1, th: 1 }
            : buildingSlots.find(b => b.tier === activeSchoolTier);
        setActiveDialogue(null);
        setActiveDormRoom(null);
        setActiveClubRoom(null);
        setActiveClassRoomSubject(null);
        setActiveRoom(null);
        setActiveSchoolTier(null);
        playerRef.current.x = exitedSchool ? (exitedSchool.tx + exitedSchool.tw / 2) * CITY_TILE_SIZE : Math.floor(PLAZA_COLS / 2) * CITY_TILE_SIZE;
        playerRef.current.y = exitedSchool ? (exitedSchool.ty + exitedSchool.th + 1.0) * CITY_TILE_SIZE : (PLAZA_ROWS - 2.5) * CITY_TILE_SIZE;
        playerRef.current.dir = 'down';
        playerRef.current.targetX = null;
        playerRef.current.targetY = null;
        exitCooldownRef.current = Date.now() + 700;
    }, [activeSchoolTier, buildingSlots, hasIllusCampus, cultureKey]);

    const handleInteract = useCallback(() => {
        const p = playerRef.current;
        if (!activeSchoolTier) {
            // Check Plaza Students first
            for (const stu of plazaStudents) {
                const off = npcOffsetsRef.current[stu.id] || { dx: 0, dy: 0 };
                const sx = (stu.tx + 0.5) * CITY_TILE_SIZE + off.dx;
                const sy = (stu.ty + 0.5) * CITY_TILE_SIZE + off.dy;
                if (Math.hypot(sx - p.x, sy - p.y) <= CITY_TILE_SIZE * 1.6) {
                    setActiveDialogue({ id: stu.id, name: stu.name, role: stu.role, text: stu.dialogue, gender: stu.gender, canBondAndSpar: true });
                    return;
                }
            }
            for (const b of buildingSlots) {
                const doorX = (b.tx + b.tw / 2) * CITY_TILE_SIZE;
                const doorY = (b.ty + b.th + 0.4) * CITY_TILE_SIZE;
                if (Math.hypot(doorX - p.x, doorY - p.y) <= CITY_TILE_SIZE * 2.0) {
                    enterSchoolCampus(b.tier);
                    return;
                }
            }
            return;
        }
        if (!activeRoom) {
            for (const stu of campusStudents) {
                const off = npcOffsetsRef.current[stu.id] || { dx: 0, dy: 0 };
                const sx = (stu.tx + 0.5) * CITY_TILE_SIZE + off.dx;
                const sy = (stu.ty + 0.5) * CITY_TILE_SIZE + off.dy;
                if (Math.hypot(sx - p.x, sy - p.y) <= CITY_TILE_SIZE * 1.6) {
                    setActiveDialogue({
                        id: stu.id,
                        name: stu.name,
                        role: stu.role,
                        text: stu.dialogue,
                        gender: stu.gender,
                        canBondAndSpar: true,
                        npcLevel: stu.npcLevel,
                        combatStyle: stu.combatStyle
                    });
                    return;
                }
            }
            for (const b of campusBuildings) {
                const doorX = (b.tx + b.tw / 2) * CITY_TILE_SIZE;
                const doorY = (b.ty + b.th + 0.4) * CITY_TILE_SIZE;
                if (Math.hypot(doorX - p.x, doorY - p.y) <= CITY_TILE_SIZE * 2.0) {
                    enterRoom(b.zone);
                    return;
                }
            }
            return;
        }
        for (const pr of roomContent.props) {
            if (!pr.interactKind) continue;
            const px = (pr.tx + pr.w / 2) * CITY_TILE_SIZE;
            const py = (pr.ty + pr.h / 2) * CITY_TILE_SIZE;
            if (Math.hypot(px - p.x, py - p.y) <= CITY_TILE_SIZE * 1.9) {
                if (pr.interactKind === 'attendance') setShowAttendanceDirect(true);
                else if (pr.interactKind === 'report') setShowReportDirect(true);
                else if (pr.interactKind === 'divine_book' && pr.bookDef) setActiveDivineBook(pr.bookDef);
                else if (pr.interactKind === 'enter_subject_room' && pr.subjectType) {
                    const subj = CLASSROOM_SUBJECT_ROOMS.find(s => s.type === pr.subjectType);
                    setActiveClassRoomSubject(pr.subjectType);
                    playerRef.current.x = Math.floor(ROOM_COLS / 2) * CITY_TILE_SIZE;
                    playerRef.current.y = (ROOM_ROWS - 2.2) * CITY_TILE_SIZE;
                    playerRef.current.dir = 'up';
                    playerRef.current.targetX = null;
                    playerRef.current.targetY = null;
                    exitCooldownRef.current = Date.now() + 700;
                    if (subj) {
                        setCampusToast(`${subj.title}에 입장했습니다. 교탁에서 수업을 수강하세요!`);
                        setTimeout(() => setCampusToast(null), 2400);
                    }
                } else if (pr.interactKind === 'subject_room' && pr.subjectType) {
                    setActiveSubjectRoom(CLASSROOM_SUBJECT_ROOMS.find(s => s.type === pr.subjectType) || null);
                } else if (pr.interactKind === 'dorm_door' && pr.dormDoor) {
                    const myGender: '남성' | '여성' = character.gender === '남성' ? '남성' : '여성';
                    const myGrade = character.schoolData?.grade || 1;
                    if (pr.dormDoor.gender !== myGender || pr.dormDoor.grade !== myGrade) {
                        setActiveDormRoom(null);
                        setAccessDeniedMsg(`출입 금지! 본인(${myGender} ${myGrade}학년) 기숙사 방만 입장할 수 있어 퇴실 조치되었습니다.`);
                        setTimeout(() => setAccessDeniedMsg(null), 3200);
                    } else {
                        setActiveDormRoom(pr.dormDoor);
                        setCampusToast(`${pr.dormDoor.label}에 입장했습니다.`);
                        setTimeout(() => setCampusToast(null), 2200);
                    }
                } else if (pr.interactKind === 'club_desk' && pr.clubType) {
                    if (character.clubData?.joinedClub === pr.clubType) {
                        setActiveClubRoom(pr.clubType);
                        playerRef.current.x = Math.floor(ROOM_COLS / 2) * CITY_TILE_SIZE;
                        playerRef.current.y = (ROOM_ROWS - 2.2) * CITY_TILE_SIZE;
                        playerRef.current.dir = 'up';
                        setCampusToast(`${pr.clubType} 동아리실에 입장했습니다.`);
                        setTimeout(() => setCampusToast(null), 2200);
                    } else {
                        setActiveClubApply(CLUB_DESK_SPECS.find(c => c.club === pr.clubType) || null);
                    }
                } else if (pr.interactKind === 'club_activity') {
                    setShowClubVisualModal(true);
                }
                return;
            }
        }
        for (const npc of roomContent.npcs) {
            const off = npcOffsetsRef.current[npc.id] || { dx: 0, dy: 0 };
            const nx = (npc.tx + 0.5) * CITY_TILE_SIZE + off.dx;
            const ny = (npc.ty + 0.5) * CITY_TILE_SIZE + off.dy;
            if (Math.hypot(nx - p.x, ny - p.y) <= CITY_TILE_SIZE * 1.75) {
                if (npc.opensZone && !npc.canBondAndSpar) {
                    if (visitor) { setAccessDeniedMsg('🏫 견학 중에는 이 학교의 시설을 이용할 수 없어요.'); window.setTimeout(() => setAccessDeniedMsg(null), 2800); } else setOpenModalZone(npc.opensZone);
                } else {
                    setActiveDialogue({
                        id: npc.id,
                        name: npc.name,
                        role: npc.role,
                        text: npc.dialogue,
                        gender: npc.gender,
                        zone: npc.opensZone,
                        canBondAndSpar: npc.canBondAndSpar,
                        isTeacher: npc.isTeacher,
                        npcLevel: npc.npcLevel,
                        combatStyle: npc.combatStyle
                    });
                }
                return;
            }
        }
    }, [activeSchoolTier, activeRoom, plazaStudents, buildingSlots, campusBuildings, roomContent.npcs, roomContent.props, enterSchoolCampus, enterRoom, character.gender, character.schoolData?.grade, character.clubData?.joinedClub]);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            // 사건 연출 중에는 이동 대신 대사 넘기기만
            if (sceneRef.current) {
                const sk = e.key.toLowerCase();
                if (sk === ' ' || sk === 'enter' || sk === 'e') {
                    e.preventDefault();
                    advanceSceneRef.current();
                }
                return;
            }
            if (openModalZone || showAttendanceDirect || showReportDirect || activeDivineBook || activeClubApply || showClubVisualModal || activeSubjectRoom || activityProgress || openElemModal || openMiddleModal || openTripModal || openHighBattle) return;
            const k = e.key.toLowerCase();
            if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
                keysRef.current.add(k);
            } else if (k === ' ' || k === 'enter' || k === 'e') {
                e.preventDefault();
                if (activeDialogue) setActiveDialogue(null);
                else handleInteract();
            } else if (k === 'escape') {
                if (activeDialogue) setActiveDialogue(null);
                else if (activeRoom) exitRoomToCampus();
                else if (activeSchoolTier) exitCampusToPlaza();
                else onExitToCity();
            }
        };
        const onKeyUp = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
        };
    }, [openModalZone, showAttendanceDirect, showReportDirect, activeDivineBook, activeClubApply, showClubVisualModal, activeSubjectRoom, activityProgress, openElemModal, openMiddleModal, openTripModal, openHighBattle, activeDialogue, activeRoom, activeSchoolTier, handleInteract, exitRoomToCampus, exitCampusToPlaza, onExitToCity]);

    useEffect(() => {
        let rafId = 0;
        let last = performance.now();
        let uiTick = 0;

        const loop = (now: number) => {
            // 창에 완전히 가려진 동안은 다시 그리지 않는다
            if (isCanvasCovered(canvasRef.current)) {
                rafId = requestAnimationFrame(loop);
                return;
            }
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;
            const p = playerRef.current;
            const cols = campusDims.cols;
            const rows = campusDims.rows;
            const ts = CITY_TILE_SIZE;
            const loadedBg = bgMapRef.current;
            const tiledBg =
                !illusDef && loadedBg && loadedBg.id === bgMapIdRef.current && loadedBg.cols === cols && loadedBg.rows === rows ? loadedBg : null;

            const isBlockedByBuilding = (wx: number, wy: number) => {
                // 그림 맵: 막힘은 그림에 맞춰 따로 정의한 사각형만 쓴다 (타일·칸막이·건물 사각형은 쓰지 않음)
                if (illusDef) return isSchoolIllusPointBlocked(illusDef, ts, wx, wy);
                if (tiledBg) {
                    const tc = Math.floor(wx / ts);
                    const tr = Math.floor(wy / ts);
                    if (tc >= 0 && tr >= 0 && tc < cols && tr < rows && tiledBg.solid[tr * cols + tc]) return true;
                }
                if (activeRoom && !activeClassRoomSubject) {
                    const tc = Math.floor(wx / ts);
                    const tr = Math.floor(wy / ts);
                    if (getInteriorPartitionType(activeRoom, activeClubRoom, activeDormRoom, tc, tr) === 'wall') {
                        return true;
                    }
                }
                const list = !activeSchoolTier ? buildingSlots : !activeRoom ? campusBuildings : [];
                for (const b of list) {
                    const x0 = (b.tx + 0.2) * ts;
                    const x1 = (b.tx + b.tw - 0.2) * ts;
                    const y0 = (b.ty + 0.4) * ts;
                    const y1 = (b.ty + b.th - 0.1) * ts;
                    if (wx >= x0 && wx <= x1 && wy >= y0 && wy <= y1) return true;
                }
                return false;
            };

            // 벽·건물 안에 갇혔으면(전투 뒤 복귀 등으로 다른 장소 좌표가 남은 경우) 이 장소의 입구 자리로 옮긴다
            if (isBlockedByBuilding(p.x, p.y)) {
                p.x = (illusDef?.exitX ?? Math.floor(cols / 2)) * ts;
                p.y = illusDef && !activeRoom && !activeSchoolTier
                    ? PLAZA_ILLUS_SPAWN_Y * ts
                    : (rows - (activeRoom ? 2.2 : illusDef && activeSchoolTier ? 1.9 : 2.5)) * ts;
                p.targetX = null;
                p.targetY = null;
                exitCooldownRef.current = Date.now() + 700;
            }

            // 사건 연출: 등장인물이 플레이어 곁으로 걸어온다
            const scene = sceneRef.current;
            if (scene && scene.phase === 'walk') {
                scene.walkTime += dt;
                let arrived = true;
                scene.actors.forEach(a => {
                    const dx = a.tx - a.x;
                    const dy = a.ty - a.y;
                    const d = Math.hypot(dx, dy);
                    if (d > 3) {
                        arrived = false;
                        const step = Math.min(d, 150 * dt);
                        a.x += (dx / d) * step;
                        a.y += (dy / d) * step;
                        a.dir = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
                    }
                });
                if (arrived || scene.walkTime > 3.2) {
                    scene.actors.forEach(a => {
                        a.x = a.tx;
                        a.y = a.ty;
                        a.dir = a.x < p.x ? 'right' : 'left';
                    });
                    scene.phase = 'talk';
                    scene.lineIdx = 0;
                    showSceneLineRef.current(0);
                }
            }

            if (!openModalZone && !activeDialogue && !activityProgress && !scene) {
                let vx = 0;
                let vy = 0;
                const keys = keysRef.current;
                if (keys.has('arrowleft') || keys.has('a') || dpadRef.current === 'left') vx -= 1;
                if (keys.has('arrowright') || keys.has('d') || dpadRef.current === 'right') vx += 1;
                if (keys.has('arrowup') || keys.has('w') || dpadRef.current === 'up') vy -= 1;
                if (keys.has('arrowdown') || keys.has('s') || dpadRef.current === 'down') vy += 1;
                if (vx === 0 && vy === 0 && (dpadVectorRef.current.vx !== 0 || dpadVectorRef.current.vy !== 0)) {
                    vx = dpadVectorRef.current.vx;
                    vy = dpadVectorRef.current.vy;
                }

                let moving = false;
                let stepX = 0;
                let stepY = 0;
                if (vx !== 0 || vy !== 0) {
                    p.targetX = null;
                    p.targetY = null;
                    const len = Math.hypot(vx, vy);
                    stepX = (vx / len) * 200 * dt;
                    stepY = (vy / len) * 200 * dt;
                    moving = true;
                    if (Math.abs(vx) >= Math.abs(vy)) p.dir = vx < 0 ? 'left' : 'right';
                    else p.dir = vy < 0 ? 'up' : 'down';
                } else if (p.targetX !== null && p.targetY !== null) {
                    const dx = p.targetX - p.x;
                    const dy = p.targetY - p.y;
                    const d = Math.hypot(dx, dy);
                    if (d < 6) {
                        p.targetX = null;
                        p.targetY = null;
                    } else {
                        stepX = (dx / d) * 200 * dt;
                        stepY = (dy / d) * 200 * dt;
                        moving = true;
                        if (Math.abs(dx) >= Math.abs(dy)) p.dir = dx < 0 ? 'left' : 'right';
                        else p.dir = dy < 0 ? 'up' : 'down';
                    }
                }

                if (stepX !== 0 && !isBlockedByBuilding(p.x + stepX, p.y)) p.x += stepX;
                if (stepY !== 0 && !isBlockedByBuilding(p.x, p.y + stepY)) p.y += stepY;

                if (moving) {
                    p.animTimer += dt;
                    if (p.animTimer >= 0.14) {
                        p.animTimer = 0;
                        p.frame = (p.frame + 1) % 3;
                    }
                } else {
                    p.frame = 1;
                }

                p.x = Math.max(ts * 1.2, Math.min((cols - 1.2) * ts, p.x));
                p.y = Math.max(ts * 1.2, Math.min((rows - 0.8) * ts, p.y));

                const exitCx = (illusDef?.exitX ?? Math.floor(cols / 2)) * ts;
                const exitMinY = illusDef && !activeRoom && !activeSchoolTier ? PLAZA_GATE_EXIT_Y * ts : (rows - 1.25) * ts;
                if (Date.now() > exitCooldownRef.current && p.y >= exitMinY && Math.abs(p.x - exitCx) <= ts * 1.8) {
                    if (activeRoom) exitRoomToCampus();
                    else if (activeSchoolTier) exitCampusToPlaza();
                    else onExitToCity();
                } else if (Date.now() > exitCooldownRef.current) {
                    if (!activeSchoolTier) {
                        for (const b of buildingSlots) {
                            const doorX = (b.tx + b.tw / 2) * ts;
                            const doorY = (b.ty + b.th + 0.4) * ts;
                            if (Math.hypot(p.x - doorX, p.y - doorY) <= ts * 0.72) {
                                enterSchoolCampus(b.tier);
                                break;
                            }
                        }
                    } else if (!activeRoom) {
                        for (const b of campusBuildings) {
                            const doorX = (b.tx + b.tw / 2) * ts;
                            const doorY = (b.ty + b.th + 0.4) * ts;
                            if (Math.hypot(p.x - doorX, p.y - doorY) <= ts * 0.72) {
                                enterRoom(b.zone);
                                break;
                            }
                        }
                    }
                }

                uiTick += dt;
                if (uiTick >= 0.18) {
                    uiTick = 0;
                    let found: string | null = null;
                    if (!activeSchoolTier) {
                        for (const stu of plazaStudents) {
                            const sx = (stu.tx + 0.5) * ts;
                            const sy = (stu.ty + 0.5) * ts;
                            if (Math.hypot(sx - p.x, sy - p.y) <= ts * 1.6) {
                                found = `💬 ${stu.name} 대화 (Space)`;
                                break;
                            }
                        }
                        if (!found) {
                            for (const b of buildingSlots) {
                                const dx = (b.tx + b.tw / 2) * ts;
                                const dy = (b.ty + b.th + 0.4) * ts;
                                if (Math.hypot(dx - p.x, dy - p.y) <= ts * 2.0) {
                                    found = canEnterTier(b.tier).allowed
                                        ? `🎓 ${b.label} 입장 (Space)`
                                        : `🔒 ${b.label} 출입 제한`;
                                    break;
                                }
                            }
                        }
                    } else if (!activeRoom) {
                        for (const stu of campusStudents) {
                            const off = npcOffsetsRef.current[stu.id] || { dx: 0, dy: 0 };
                            const sx = (stu.tx + 0.5) * ts + off.dx;
                            const sy = (stu.ty + 0.5) * ts + off.dy;
                            if (Math.hypot(sx - p.x, sy - p.y) <= ts * 1.6) {
                                found = `💬 ${stu.name} 대화 (Space)`;
                                break;
                            }
                        }
                        if (!found) {
                            for (const b of campusBuildings) {
                                const dx = (b.tx + b.tw / 2) * ts;
                                const dy = (b.ty + b.th + 0.4) * ts;
                                if (Math.hypot(dx - p.x, dy - p.y) <= ts * 2.0) {
                                    found = `${b.icon} ${b.label} 입장 (Space)`;
                                    break;
                                }
                            }
                        }
                    } else {
                        for (const pr of roomContent.props) {
                            if (!pr.interactKind || !pr.label) continue;
                            const px = (pr.tx + pr.w / 2) * ts;
                            const py = (pr.ty + pr.h / 2) * ts;
                            if (Math.hypot(px - p.x, py - p.y) <= ts * 1.9) {
                                found = `${pr.label} (Space)`;
                                break;
                            }
                        }
                        if (!found) {
                            for (const npc of roomContent.npcs) {
                                const nx = (npc.tx + 0.5) * ts;
                                const ny = (npc.ty + 0.5) * ts;
                                if (Math.hypot(nx - p.x, ny - p.y) <= ts * 1.75) {
                                    found = npc.opensZone && !npc.canBondAndSpar ? `📋 ${npc.name} 이용하기 (Space)` : `💬 ${npc.name} 대화·대련 (Space)`;
                                    break;
                                }
                            }
                        }
                    }
                    setNearbyLabel(found);
                }
            }

            const mapW = cols * ts;
            const mapH = rows * ts;
            // 그림 맵은 화면보다 작게 보이지 않도록 꽉 채우는 배율 아래로는 줄이지 않는다
            fitMinRef.current = illusDef ? Math.max(viewport.w / mapW, viewport.h / mapH) : 0;
            const zoom = Math.max(zoomRef.current, fitMinRef.current);
            const scaledW = mapW * zoom;
            const scaledH = mapH * zoom;
            cameraRef.current.x = scaledW < viewport.w
                ? -Math.floor((viewport.w - scaledW) / 2)
                : Math.round(Math.max(0, Math.min(scaledW - viewport.w, p.x * zoom - viewport.w / 2)));
            cameraRef.current.y = scaledH < viewport.h
                ? -Math.floor((viewport.h - scaledH) / 2)
                : Math.round(Math.max(0, Math.min(scaledH - viewport.h, p.y * zoom - viewport.h / 2)));

            const canvas = canvasRef.current;
            const ctx = canvas?.getContext('2d');
            if (canvas && ctx) {
                ctx.clearRect(0, 0, viewport.w, viewport.h);
                ctx.save();
                ctx.translate(-cameraRef.current.x, -cameraRef.current.y);
                ctx.scale(zoom, zoom);

                const groundImg =
                    getCachedCityAssetImage(getAcademyAssetUrl(`${academyTileCulture}/tile_ground.png`)) ||
                    getCachedCityAssetImage(getTerrainTileUrl(cultureKey, 'ground'));
                const roadImg =
                    getCachedCityAssetImage(getAcademyAssetUrl(`${academyTileCulture}/tile_road.png`)) ||
                    getCachedCityAssetImage(getTerrainTileUrl(cultureKey, 'road'));
                const wallImg =
                    getCachedCityAssetImage(getAcademyAssetUrl(`${academyTileCulture}/tile_wall.png`)) ||
                    getCachedCityAssetImage(getTerrainTileUrl(cultureKey, 'wall'));
                const floorImg = getCachedCityAssetImage(getAcademyAssetUrl(`${academyTileCulture}/tile_floor.png`));
                const carpetImg = getCachedCityAssetImage(getAcademyAssetUrl(`${academyTileCulture}/tile_carpet.png`));
                const doorImg = getCachedCityAssetImage(getAcademyAssetUrl(`${academyTileCulture}/tile_door.png`));

                const exitMin = Math.floor(cols / 2) - 1;
                const exitMax = Math.floor(cols / 2) + 1;

                const illusImg = illusUrl ? getCachedCityAssetImage(illusUrl) : null;
                if (illusDef) {
                    // 통짜 그림 맵: 그림이 아직 안 읽혔으면 어두운 바닥만 (타일 맵이 잠깐 비치지 않게)
                    if (illusImg && illusImg.complete && illusImg.naturalWidth > 0) {
                        ctx.drawImage(illusImg, 0, 0, cols * ts, rows * ts);
                    } else {
                        ctx.fillStyle = '#14110d';
                        ctx.fillRect(0, 0, cols * ts, rows * ts);
                    }
                } else if (tiledBg) {
                    drawTiledLayers(ctx, tiledBg, false);
                    // 야외(광장·교정) 출구: 노란 칸 대신 돌 문턱 + 등 달린 문기둥. 실내는 바닥 타일만으로 충분
                    if (!activeRoom) {
                        drawStreetGate(ctx, ts, rows, exitMin, exitMax, null, isSchoolNight, now, false);
                    }
                } else for (let r = 0; r < rows; r++) {
                    for (let c = 0; c < cols; c++) {
                        const x = c * ts;
                        const y = r * ts;
                        const isGate = r === rows - 1 && c >= exitMin && c <= exitMax;
                        const partType =
                            activeRoom && !activeClassRoomSubject
                                ? getInteriorPartitionType(activeRoom, activeClubRoom, activeDormRoom, c, r)
                                : null;
                        if (partType === 'wall') {
                            const hasLeft = getInteriorPartitionType(activeRoom, activeClubRoom, activeDormRoom, c - 1, r) === 'wall';
                            const hasRight = getInteriorPartitionType(activeRoom, activeClubRoom, activeDormRoom, c + 1, r) === 'wall';
                            const hasUp = getInteriorPartitionType(activeRoom, activeClubRoom, activeDormRoom, c, r - 1) === 'wall';
                            const hasDown = getInteriorPartitionType(activeRoom, activeClubRoom, activeDormRoom, c, r + 1) === 'wall';
                            const isHoriz = hasLeft || hasRight;
                            const isVert = hasUp || hasDown;
                            const isCornerOrJunction = (isHoriz && isVert) || (!isHoriz && !isVert);

                            // 바닥 타일 먼저 깔고 그 위에 입체 격벽 렌더링
                            if (floorImg?.complete && floorImg.naturalWidth > 0) ctx.drawImage(floorImg, x, y, ts, ts);
                            else {
                                ctx.fillStyle = (c + r) % 2 === 0 ? '#8a5a36' : '#7c4f2e';
                                ctx.fillRect(x, y, ts, ts);
                            }

                            const partKey = isCornerOrJunction ? 'partition_corner' : isVert ? 'partition_v' : 'partition_h';
                            const partImg = getCachedCityAssetImage(getAcademyAssetUrl(`props/${partKey}.png`));
                            if (partImg?.complete && partImg.naturalWidth > 0) {
                                ctx.drawImage(partImg, x, y, ts, ts);
                            } else if (isCornerOrJunction) {
                                // 교차점/모서리 기둥 (윗면 목재 캡 + 전면 벽체)
                                ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
                                ctx.fillRect(x + 2, y + ts - 4, ts - 2, 7);
                                ctx.fillStyle = '#3b2618';
                                ctx.fillRect(x, y, ts, ts * 0.56);
                                ctx.fillStyle = '#6b4c35';
                                ctx.fillRect(x + 2, y + 2, ts - 4, ts * 0.48);
                                ctx.fillStyle = '#d6c3a5';
                                ctx.fillRect(x + 2, y + ts * 0.56, ts - 4, ts * 0.44);
                                ctx.fillStyle = '#4a3222';
                                ctx.fillRect(x, y + ts * 0.56, 4, ts * 0.44);
                                ctx.fillRect(x + ts - 4, y + ts * 0.56, 4, ts * 0.44);
                                ctx.fillRect(x, y + ts - 4, ts, 4);
                                ctx.strokeStyle = 'rgba(251, 191, 36, 0.25)';
                                ctx.lineWidth = 1;
                                ctx.strokeRect(x + 1.5, y + 1.5, ts - 3, ts * 0.52);
                            } else if (isVert) {
                                // 세로 방향 격벽 (측면 단면 + 얇은 목재 기둥)
                                const wallW = Math.round(ts * 0.42);
                                const wx = x + Math.round((ts - wallW) / 2);
                                ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
                                ctx.fillRect(wx + wallW, y + 2, 5, ts - 2);
                                ctx.fillStyle = '#3b2618';
                                ctx.fillRect(wx, y, wallW, ts);
                                ctx.fillStyle = '#6b4c35';
                                ctx.fillRect(wx + 3, y, wallW - 6, ts);
                                ctx.fillStyle = '#8b6548';
                                ctx.fillRect(wx + 4, y, 2, ts);
                                ctx.fillStyle = '#4a3222';
                                ctx.fillRect(wx + wallW - 4, y, 3, ts);
                            } else {
                                // 가로 방향 격벽 (상단 목재 들보 + 하단 회벽 + 바닥 그림자)
                                ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
                                ctx.fillRect(x, y + ts, ts, 6);
                                ctx.fillStyle = '#3b2618';
                                ctx.fillRect(x, y, ts, ts * 0.48);
                                ctx.fillStyle = '#6b4c35';
                                ctx.fillRect(x, y + 3, ts, ts * 0.4);
                                ctx.fillStyle = '#d6c3a5';
                                ctx.fillRect(x, y + ts * 0.48, ts, ts * 0.52);
                                ctx.fillStyle = '#c4ae8c';
                                ctx.fillRect(x, y + ts * 0.48, ts, 3);
                                ctx.fillStyle = '#4a3222';
                                ctx.fillRect(x, y + ts - 4, ts, 4);
                                // 세로 목재 프레임 라인
                                ctx.fillRect(x, y + ts * 0.48, 3, ts * 0.52);
                                ctx.fillRect(x + ts - 3, y + ts * 0.48, 3, ts * 0.52);
                            }
                            continue;
                        }
                        const isWall = r === 0 || c === 0 || c === cols - 1 || (r === rows - 1 && !isGate);
                        if (isWall) {
                            if (activeRoom) {
                                // 모든 학교 실내 캔버스 외벽에 가로벽/세로벽/모서리 기둥 타일 일괄 적용
                                if (floorImg?.complete && floorImg.naturalWidth > 0) ctx.drawImage(floorImg, x, y, ts, ts);
                                else {
                                    ctx.fillStyle = activeRoom === 'Training' ? '#44403c' : '#6b4c35';
                                    ctx.fillRect(x, y, ts, ts);
                                }
                                const isCornerTile = (r === 0 || r === rows - 1) && (c === 0 || c === cols - 1);
                                const isVertEdge = c === 0 || c === cols - 1;
                                const outerKey = isCornerTile ? 'partition_corner' : isVertEdge ? 'partition_v' : 'partition_h';
                                const outerImg = getCachedCityAssetImage(getAcademyAssetUrl(`props/${outerKey}.png`));
                                if (outerImg?.complete && outerImg.naturalWidth > 0) {
                                    ctx.drawImage(outerImg, x, y, ts, ts);
                                } else if (wallImg?.complete && wallImg.naturalWidth > 0) {
                                    ctx.drawImage(wallImg, x, y, ts, ts);
                                } else {
                                    ctx.fillStyle = '#475569';
                                    ctx.fillRect(x, y, ts, ts);
                                }
                            } else {
                                const isLeft = c === 0;
                                const isRight = c === cols - 1;
                                const isBottom = r === rows - 1;
                                if (r === 0 && !isLeft && !isRight) {
                                    if (wallImg?.complete && wallImg.naturalWidth > 0) ctx.drawImage(wallImg, x, y, ts, ts);
                                    else {
                                        ctx.fillStyle = activeSchoolTier === 'High' ? '#312e81' : '#334155';
                                        ctx.fillRect(x, y, ts, ts);
                                    }
                                    ctx.fillStyle = '#1c1917';
                                    ctx.fillRect(x, y, ts, 6);
                                    ctx.fillStyle = '#57534e';
                                    ctx.fillRect(x, y + 6, ts, 3);
                                } else {
                                    if (groundImg?.complete && groundImg.naturalWidth > 0) ctx.drawImage(groundImg, x, y, ts, ts);
                                    else {
                                        ctx.fillStyle = '#22543d';
                                        ctx.fillRect(x, y, ts, ts);
                                    }
                                    ctx.fillStyle = '#292524';
                                    if (isLeft) {
                                        ctx.fillRect(x, y, 22, ts);
                                        ctx.fillStyle = '#57534e';
                                        ctx.fillRect(x + 20, y, 4, ts);
                                        ctx.fillStyle = 'rgba(0,0,0,0.3)';
                                        ctx.fillRect(x + 24, y, 6, ts);
                                    }
                                    if (isRight) {
                                        ctx.fillRect(x + ts - 22, y, 22, ts);
                                        ctx.fillStyle = '#57534e';
                                        ctx.fillRect(x + ts - 24, y, 4, ts);
                                        ctx.fillStyle = 'rgba(0,0,0,0.3)';
                                        ctx.fillRect(x + ts - 30, y, 6, ts);
                                    }
                                    if (isBottom) {
                                        ctx.fillRect(x, y + ts - 22, ts, 22);
                                        ctx.fillStyle = '#57534e';
                                        ctx.fillRect(x, y + ts - 25, ts, 4);
                                        ctx.fillStyle = 'rgba(0,0,0,0.35)';
                                        ctx.fillRect(x, y + ts - 29, ts, 4);
                                    }
                                    if (r === 0 && (isLeft || isRight)) {
                                        ctx.fillStyle = '#292524';
                                        ctx.fillRect(x, y, ts, ts);
                                        ctx.fillStyle = '#57534e';
                                        ctx.fillRect(isLeft ? x + ts - 4 : x, y, 4, ts);
                                        ctx.fillRect(x, y + ts - 4, ts, 4);
                                    }
                                }
                            }
                            continue;
                        }
                        if (activeRoom) {
                            const isCarpet = c >= Math.floor(cols / 2) - 1 && c <= Math.floor(cols / 2);
                            const roomTile = isCarpet && carpetImg?.complete && carpetImg.naturalWidth > 0 ? carpetImg : floorImg;
                            if (roomTile?.complete && roomTile.naturalWidth > 0) {
                                ctx.drawImage(roomTile, x, y, ts, ts);
                            } else {
                                const isTraining = activeRoom === 'Training';
                                ctx.fillStyle = isTraining
                                    ? ((r + c) % 2 === 0 ? '#57534e' : '#44403c')
                                    : ((r + c) % 2 === 0 ? '#6b4c35' : '#5e422d');
                                ctx.fillRect(x, y, ts, ts);
                            }
                            if (partType === 'doorway') {
                                const partDoorImg = getCachedCityAssetImage(getAcademyAssetUrl('props/partition_door.png'));
                                if (partDoorImg?.complete && partDoorImg.naturalWidth > 0) {
                                    ctx.drawImage(partDoorImg, x, y, ts, ts);
                                } else {
                                    ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
                                    ctx.fillRect(x, y, ts, ts);
                                }
                            }
                            if (isGate) {
                                const partDoorImg = getCachedCityAssetImage(getAcademyAssetUrl('props/partition_door.png'));
                                if (c === Math.floor(cols / 2) && partDoorImg?.complete && partDoorImg.naturalWidth > 0) {
                                    ctx.drawImage(partDoorImg, x, y, ts, ts);
                                } else if (doorImg?.complete && doorImg.naturalWidth > 0) {
                                    ctx.drawImage(doorImg, x, y, ts, ts);
                                }
                            }
                            continue;
                        }
                        const isRoad = !activeSchoolTier
                            ? (c >= Math.floor(cols / 2) - 1 && c <= Math.floor(cols / 2) && r >= 8) ||
                              (r >= 8 && r <= 9 && c >= 4 && c <= 23)
                            : (c >= Math.floor(cols / 2) - 1 && c <= Math.floor(cols / 2)) ||
                              (r === Math.floor(rows * 0.48) && c >= 3 && c <= cols - 4);
                        const tile = isRoad ? roadImg : groundImg;
                        if (tile?.complete && tile.naturalWidth > 0) {
                            ctx.drawImage(tile, x, y, ts, ts);
                        } else {
                            ctx.fillStyle = isRoad ? '#64748b' : (r + c) % 2 === 0 ? '#22543d' : '#276749';
                            ctx.fillRect(x, y, ts, ts);
                        }
                    }
                }
                if (!tiledBg && !activeRoom && !illusDef) {
                    drawStreetGate(ctx, ts, rows, exitMin, exitMax, roadImg, isSchoolNight, now, true);
                }

                if (!activeRoom && !tiledBg && !illusDef) {
                    const treeImg = getCachedCityAssetImage(getAcademyAssetUrl(`${academyTileCulture}/prop_tree.png`));
                    const lampImg = getCachedCityAssetImage(getAcademyAssetUrl(`${academyTileCulture}/prop_lamp.png`));
                    const treeCoords = activeSchoolTier ? [{ tx: 1.3, ty: 1.3 }, { tx: cols - 2.6, ty: 1.3 }] : [{ tx: 1.5, ty: 12 }, { tx: cols - 3, ty: 12 }];
                    treeCoords.forEach(tc => {
                        if (treeImg?.complete && treeImg.naturalWidth > 0) {
                            ctx.drawImage(treeImg, tc.tx * ts, tc.ty * ts, ts * 1.5, ts * 1.5);
                        }
                    });
                    if (lampImg?.complete && lampImg.naturalWidth > 0) {
                        const lc = Math.floor(cols / 2);
                        ctx.drawImage(lampImg, (lc - 2) * ts, (rows - 3) * ts, ts * 0.9, ts * 1.3);
                        ctx.drawImage(lampImg, (lc + 1.1) * ts, (rows - 3) * ts, ts * 0.9, ts * 1.3);
                    }
                }

                const drawNpcActor = (npc: SchoolNpcActor) => {
                    const isFixedStaff = ['npc_teacher', 'npc_vice', 'npc_lib', 'npc_dorm', 'npc_dorm_rest', 'npc_trainer', 'npc_lect'].includes(npc.id);
                    let off = npcOffsetsRef.current[npc.id];
                    if (!off) {
                        off = { dx: 0, dy: 0, vx: 0, vy: 0, timer: Math.random() * 1.8, dir: 'down' };
                        npcOffsetsRef.current[npc.id] = off;
                    }
                    if (!isFixedStaff) {
                        off.timer -= dt;
                        if (off.timer <= 0) {
                            off.timer = 1.4 + Math.random() * 2.2;
                            if (Math.random() < 0.35) {
                                off.vx = 0;
                                off.vy = 0;
                            } else {
                                const ang = Math.random() * Math.PI * 2;
                                const spd = 24;
                                off.vx = Math.cos(ang) * spd;
                                off.vy = Math.sin(ang) * spd;
                            }
                        }
                        const maxR = ts * 1.15;
                        const ndx = off.dx + off.vx * dt;
                        const ndy = off.dy + off.vy * dt;
                        const candX = (npc.tx + 0.5) * ts + ndx;
                        const candY = (npc.ty + 0.5) * ts + ndy;
                        if (Math.hypot(ndx, ndy) > maxR || isBlockedByBuilding(candX, candY)) {
                            off.vx = -off.dx * 0.8;
                            off.vy = -off.dy * 0.8;
                        } else {
                            off.dx = ndx;
                            off.dy = ndy;
                        }
                        if (Math.abs(off.vx) > 2 || Math.abs(off.vy) > 2) {
                            off.dir = Math.abs(off.vx) >= Math.abs(off.vy) ? (off.vx < 0 ? 'left' : 'right') : (off.vy < 0 ? 'up' : 'down');
                        }
                    }
                    const nx = (npc.tx + 0.5) * ts + off.dx;
                    const ny = (npc.ty + 0.5) * ts + off.dy;
                    const npcSprite = resolveEntityRpgSprite({ id: npc.id, name: npc.name, gender: npc.gender } as any, region, nation);
                    loadRpgSpriteImage(npcSprite.url);
                    const nImg = getCachedRpgSpriteImage(npcSprite.url);
                    ctx.fillStyle = 'rgba(0,0,0,0.32)';
                    ctx.beginPath();
                    ctx.ellipse(nx, ny + 8, 11, 5, 0, 0, Math.PI * 2);
                    ctx.fill();
                    const isMoving = Math.abs(off.vx) > 2 || Math.abs(off.vy) > 2;
                    const frame = isMoving ? (Math.floor(Date.now() / 180) % 3) : 1;
                    const row = DIRECTION_ROW_MAP[off.dir];
                    if (nImg && nImg.complete && nImg.naturalWidth > 0) {
                        const cw = nImg.naturalWidth / 3;
                        const ch = nImg.naturalHeight / 4;
                        ctx.imageSmoothingEnabled = false;
                        ctx.drawImage(nImg, frame * cw, row * ch, cw, ch, Math.round(nx - 21), Math.round(ny - 34), 42, 42);
                    } else {
                        drawFallbackChibiSprite(ctx, nx, ny + 8, 44, off.dir, frame, region as RpgSpriteRegionKey, npc.gender);
                    }
                    ctx.font = 'bold 10px sans-serif';
                    const tw = Math.max(58, ctx.measureText(npc.name).width + 12);
                    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
                    ctx.beginPath();
                    ctx.roundRect(nx - tw / 2, ny - 48, tw, 17, 4);
                    ctx.fill();
                    ctx.fillStyle = npc.opensZone ? '#fde047' : '#e0f2fe';
                    ctx.textAlign = 'center';
                    ctx.fillText(npc.name, nx, ny - 36);
                };

                if (!activeSchoolTier) {
                    // 그림 맵은 건물이 그림에 이미 있으므로 학생을 먼저 그리고 입구 라벨을 그 위에 얹는다 (이름표가 라벨을 가리지 않게)
                    if (illusDef) plazaStudents.forEach(drawNpcActor);
                    buildingSlots.forEach(b => {
                        const bx = b.tx * ts;
                        const by = b.ty * ts;
                        const bw = b.tw * ts;
                        const bh = b.th * ts;
                        const isSpecialCulture = ['shingye', 'magye', 'sylvanar', 'feraldia'].includes(academyBuildingFolder);
                        const plazaLbl = illusDef?.labelAt?.[b.tier];
                        const lx = plazaLbl ? plazaLbl[0] * ts : bx + bw / 2;
                        const ly = plazaLbl ? plazaLbl[1] * ts : by;
                        const tierImg = getCachedCityAssetImage(getAcademyAssetUrl(`${academyBuildingFolder}/ext_${b.tier}.png`));
                        const img =
                            (tierImg && tierImg.complete && tierImg.naturalWidth > 0 ? tierImg : null) ||
                            (isSpecialCulture
                                ? getCachedCityAssetImage(getAcademyAssetUrl(`${academyBuildingFolder}/ext_campus.png`))
                                : getCachedCityAssetImage(getAcademyAssetUrl(`${academyBuildingFolder}/ext_Classroom.png`))) ||
                            getCachedCityAssetImage(getBuildingSpriteUrl(cultureKey, b.spriteKey));

                        if (!illusDef) {
                        ctx.fillStyle = 'rgba(0,0,0,0.38)';
                        ctx.beginPath();
                        ctx.ellipse(bx + bw / 2, by + bh - 8, bw * 0.42, 16, 0, 0, Math.PI * 2);
                        ctx.fill();

                        if (img && img.complete && img.naturalWidth > 0) {
                            const scale = Math.min(bw / img.naturalWidth, bh / img.naturalHeight);
                            const dw = img.naturalWidth * scale;
                            const dh = img.naturalHeight * scale;
                            ctx.drawImage(img, bx + (bw - dw) / 2, by + bh - dh, dw, dh);
                        } else {
                            ctx.fillStyle = '#1e293b';
                            ctx.fillRect(bx + 12, by + 16, bw - 24, bh - 24);
                            ctx.font = '38px sans-serif';
                            ctx.textAlign = 'center';
                            ctx.fillText('🏫', bx + bw / 2, by + bh / 2 + 12);
                        }

                        }

                        const doorX = bx + bw / 2;
                        const doorY = by + bh + 18;
                        ctx.fillStyle = `${b.accentColor}44`;
                        ctx.beginPath();
                        ctx.arc(doorX, doorY, 16, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.strokeStyle = b.accentColor;
                        ctx.lineWidth = 2;
                        ctx.stroke();

                        if (illusDef) {
                            ctx.font = 'bold 10px sans-serif';
                            const dtw = Math.max(66, ctx.measureText(b.label).width + 14);
                            ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
                            ctx.beginPath();
                            ctx.roundRect(doorX - dtw / 2, doorY + 20, dtw, 19, 5);
                            ctx.fill();
                            ctx.strokeStyle = b.accentColor;
                            ctx.lineWidth = 1.2;
                            ctx.stroke();
                            ctx.fillStyle = '#f8fafc';
                            ctx.textAlign = 'center';
                            ctx.fillText(b.label, doorX, doorY + 33);
                        }

                        const isEnrolled = enrolledTier === b.tier;
                        const canEnter = canEnterTier(b.tier).allowed;
                        const badge = isEnrolled ? ' [재학 중]' : canEnter ? ' [파견 교관]' : ' [출입 제한]';
                        const title = `${b.label}${badge}`;
                        ctx.font = 'bold 11px sans-serif';
                        const tw = Math.max(120, ctx.measureText(title).width + 18);
                        ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
                        ctx.beginPath();
                        ctx.roundRect(lx - tw / 2, ly - 30, tw, 28, 6);
                        ctx.fill();
                        ctx.strokeStyle = b.accentColor;
                        ctx.lineWidth = 1.4;
                        ctx.stroke();
                        ctx.fillStyle = '#f8fafc';
                        ctx.textAlign = 'center';
                        ctx.fillText(title, lx, ly - 16);
                        ctx.font = '9px sans-serif';
                        ctx.fillStyle = '#cbd5e1';
                        ctx.fillText(b.ageLabel, lx, ly - 6);
                    });

                    if (!illusDef) plazaStudents.forEach(drawNpcActor);
                } else if (!activeRoom) {
                    if (illusDef && !isSchoolNight) campusStudents.forEach(drawNpcActor);
                    campusBuildings.forEach(b => {
                        const bx = b.tx * ts;
                        const by = b.ty * ts;
                        const bw = b.tw * ts;
                        const bh = b.th * ts;
                        const isSpecialCulture = ['shingye', 'magye', 'sylvanar', 'feraldia'].includes(academyBuildingFolder);
                        const campusLbl = illusDef?.labelAt?.[b.zone];
                        const lx = campusLbl ? campusLbl[0] * ts : bx + bw / 2;
                        const ly = campusLbl ? campusLbl[1] * ts : by;
                        const bImg = isSpecialCulture
                            ? getCachedCityAssetImage(getAcademyAssetUrl(`${academyBuildingFolder}/ext_campus.png`))
                            : getCachedCityAssetImage(getAcademyAssetUrl(`${academyBuildingFolder}/ext_${b.zone}.png`));

                        if (!illusDef) {
                        ctx.fillStyle = 'rgba(0,0,0,0.35)';
                        ctx.beginPath();
                        ctx.ellipse(bx + bw / 2, by + bh - 6, bw * 0.42, 14, 0, 0, Math.PI * 2);
                        ctx.fill();

                        if (bImg && bImg.complete && bImg.naturalWidth > 0) {
                            const scale = Math.min((bw + 16) / bImg.naturalWidth, (bh + 16) / bImg.naturalHeight);
                            const dw = bImg.naturalWidth * scale;
                            const dh = bImg.naturalHeight * scale;
                            ctx.drawImage(bImg, bx + (bw - dw) / 2, by + bh - dh, dw, dh);
                        } else {
                            ctx.fillStyle = '#1e293b';
                            ctx.fillRect(bx, by + 22, bw, bh - 22);
                            ctx.fillStyle = b.roofColor;
                            ctx.beginPath();
                            ctx.moveTo(bx - 8, by + 24);
                            ctx.lineTo(bx + bw / 2, by - 4);
                            ctx.lineTo(bx + bw + 8, by + 24);
                            ctx.closePath();
                            ctx.fill();
                            ctx.strokeStyle = b.accentColor;
                            ctx.lineWidth = 2;
                            ctx.stroke();
                            ctx.fillStyle = '#0f172a';
                            ctx.fillRect(bx + bw / 2 - 14, by + bh - 34, 28, 34);
                            ctx.strokeStyle = b.accentColor;
                            ctx.strokeRect(bx + bw / 2 - 14, by + bh - 34, 28, 34);
                            ctx.font = '26px sans-serif';
                            ctx.textAlign = 'center';
                            ctx.fillText(b.icon, bx + bw / 2, by + 56);
                        }

                        }

                        const doorX = bx + bw / 2;
                        const doorY = by + bh + 0.4 * ts;
                        const portalImg = getCachedCityAssetImage(getEscapePortalAssetUrl());
                        if (portalImg && portalImg.complete && portalImg.naturalWidth > 0) {
                            const pw = ts * 0.95;
                            const ph = ts * 0.72;
                            ctx.drawImage(portalImg, doorX - pw / 2, doorY - ph / 2, pw, ph);
                        } else {
                            ctx.fillStyle = `${b.accentColor}44`;
                            ctx.beginPath();
                            ctx.arc(doorX, doorY, 16, 0, Math.PI * 2);
                            ctx.fill();
                            ctx.strokeStyle = b.accentColor;
                            ctx.lineWidth = 2;
                            ctx.stroke();
                        }

                        const title = `${b.icon} ${b.label}`;
                        ctx.font = 'bold 11px sans-serif';
                        const tw = Math.max(100, ctx.measureText(title).width + 16);
                        ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
                        ctx.beginPath();
                        ctx.roundRect(lx - tw / 2, ly - 26, tw, 24, 5);
                        ctx.fill();
                        ctx.strokeStyle = b.accentColor;
                        ctx.lineWidth = 1.2;
                        ctx.stroke();
                        ctx.fillStyle = '#f8fafc';
                        ctx.textAlign = 'center';
                        ctx.fillText(title, lx, ly - 10);
                        if (isSchoolNight && b.zone !== 'Dormitory') {
                            ctx.font = 'bold 9px sans-serif';
                            ctx.fillStyle = '#fca5a5';
                            ctx.fillText('🔒 야간 폐쇄 (기숙사만 이용 가능)', lx, ly - 26);
                        }
                    });
                    if (!illusDef && !isSchoolNight) {
                        campusStudents.forEach(drawNpcActor);
                    }
                } else {
                    roomContent.props.forEach(pr => {
                        const px = pr.tx * ts;
                        const py = pr.ty * ts;
                        const pw = pr.w * ts;
                        const ph = pr.h * ts;
                        if (illusDef) {
                            // 가구·문은 그림에 이미 그려져 있다 (이름표만 아래에서 얹는다)
                        } else if (pr.key === 'tile_door') {
                            if (doorImg && doorImg.complete && doorImg.naturalWidth > 0) {
                                ctx.drawImage(doorImg, px + pw * 0.1, py, pw * 0.8, ph);
                            } else {
                                ctx.fillStyle = '#78350f';
                                ctx.fillRect(px + pw * 0.15, py + 4, pw * 0.7, ph - 4);
                                ctx.strokeStyle = '#fbbf24';
                                ctx.lineWidth = 2;
                                ctx.strokeRect(px + pw * 0.15, py + 4, pw * 0.7, ph - 4);
                                ctx.fillStyle = '#fcd34d';
                                ctx.beginPath();
                                ctx.arc(px + pw * 0.72, py + ph * 0.55, 4, 0, Math.PI * 2);
                                ctx.fill();
                            }
                        } else {
                            const img =
                                getCachedCityAssetImage(getAcademyAssetUrl(`props/${pr.key}.png`)) ||
                                getCachedCityAssetImage(getInteriorPropSpriteUrl(pr.key));
                            if (img && img.complete && img.naturalWidth > 0) {
                                const scale = Math.min(pw / img.naturalWidth, ph / img.naturalHeight);
                                const dw = img.naturalWidth * scale;
                                const dh = img.naturalHeight * scale;
                                ctx.drawImage(img, px + (pw - dw) / 2, py + ph - dh, dw, dh);
                            }
                        }
                        if (pr.label && pr.interactKind) {
                            ctx.font = 'bold 9px sans-serif';
                            const lw = Math.max(76, ctx.measureText(pr.label).width + 10);
                            ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
                            ctx.beginPath();
                            ctx.roundRect(px + pw / 2 - lw / 2, py + ph + 2, lw, 15, 4);
                            ctx.fill();
                            ctx.fillStyle = '#7dd3fc';
                            ctx.textAlign = 'center';
                            ctx.fillText(pr.label, px + pw / 2, py + ph + 12);
                        }
                    });
                    roomContent.npcs.forEach(drawNpcActor);
                }

                // Exit Gate Label
                // 야외 출구는 3칸(가운데±1) 한가운데에 맞춤
                const exitCx = (Math.floor(cols / 2) + (activeRoom ? 0 : 0.5)) * ts;
                const exitText = activeRoom ? '🚪 학교 교정으로' : activeSchoolTier ? '🚪 학교 광장으로' : '🚪 도시로 복귀';
                ctx.font = 'bold 11px sans-serif';
                ctx.textAlign = 'center';
                const exitW = ctx.measureText(exitText).width + 16;
                ctx.fillStyle = 'rgba(7, 11, 22, 0.85)';
                ctx.beginPath();
                ctx.roundRect(exitCx - exitW / 2, (rows - 1) * ts - 22, exitW, 18, 6);
                ctx.fill();
                ctx.fillStyle = '#fde68a';
                ctx.fillText(exitText, exitCx, (rows - 1) * ts - 8);

                // 사건 연출 등장인물
                const sceneNow = sceneRef.current;
                if (sceneNow) {
                    sceneNow.actors.forEach(a => {
                        const spr = resolveEntityRpgSprite({ id: `scene_${a.key}_${a.name}`, name: a.name, gender: a.gender } as any, region, nation);
                        loadRpgSpriteImage(spr.url);
                        const aImg = getCachedRpgSpriteImage(spr.url);
                        ctx.fillStyle = 'rgba(0,0,0,0.32)';
                        ctx.beginPath();
                        ctx.ellipse(a.x, a.y - 2, 11, 5, 0, 0, Math.PI * 2);
                        ctx.fill();
                        const walking = sceneNow.phase === 'walk' && Math.hypot(a.tx - a.x, a.ty - a.y) > 3;
                        const fr = walking ? Math.floor(Date.now() / 150) % 3 : 1;
                        if (aImg && aImg.complete && aImg.naturalWidth > 0) {
                            const cw = aImg.naturalWidth / 3;
                            const ch = aImg.naturalHeight / 4;
                            ctx.imageSmoothingEnabled = false;
                            ctx.drawImage(aImg, fr * cw, DIRECTION_ROW_MAP[a.dir] * ch, cw, ch, Math.round(a.x - 23), Math.round(a.y - 42), 46, 46);
                        } else {
                            drawFallbackChibiSprite(ctx, a.x, a.y, 46, a.dir, fr, region as RpgSpriteRegionKey, a.gender);
                        }
                        ctx.font = 'bold 10px sans-serif';
                        const nw = Math.max(58, ctx.measureText(a.name).width + 12);
                        ctx.fillStyle = 'rgba(120, 53, 15, 0.92)';
                        ctx.beginPath();
                        ctx.roundRect(a.x - nw / 2, a.y + 4, nw, 16, 4);
                        ctx.fill();
                        ctx.fillStyle = '#fde68a';
                        ctx.textAlign = 'center';
                        ctx.fillText(a.name, a.x, a.y + 15);
                    });
                }

                // 파티 동료 (플레이어 발자취를 따라 걷기)
                partyTrailRef.current.update(p.x, p.y, p.dir);
                drawPartyFollowers(ctx, partyFollowersRef.current, partyTrailRef.current, { dx: -23, dy: -42, w: 46, h: 46, shadowDy: -2, nameDy: 4, fallbackFootDy: 0 });

                // Player Sprite (3x4 slicing matching CityRpgCanvas)
                const pImg = getCachedRpgSpriteImage(playerSpriteUrl);
                const drawSize = 46;
                ctx.fillStyle = 'rgba(0,0,0,0.32)';
                ctx.beginPath();
                ctx.ellipse(p.x, p.y - 2, 12, 5, 0, 0, Math.PI * 2);
                ctx.fill();
                if (pImg && pImg.complete && pImg.naturalWidth > 0) {
                    const cellW = pImg.naturalWidth / 3;
                    const cellH = pImg.naturalHeight / 4;
                    const row = DIRECTION_ROW_MAP[p.dir] ?? 0;
                    const col = Math.max(0, Math.min(2, p.frame));
                    ctx.imageSmoothingEnabled = false;
                    ctx.drawImage(
                        pImg,
                        col * cellW,
                        row * cellH,
                        cellW,
                        cellH,
                        Math.round(p.x - drawSize / 2),
                        Math.round(p.y - drawSize + 4),
                        drawSize,
                        drawSize
                    );
                } else {
                    drawFallbackChibiSprite(ctx, p.x, p.y, 46, p.dir, p.frame, spriteInfo.regionKey, spriteInfo.genderKey);
                }
                // 나무 윗부분·가로등 머리 등은 캐릭터 위에
                if (tiledBg) drawTiledLayers(ctx, tiledBg, true);
                // 그림 맵: 지붕·나무 윗부분은 뒤쪽을 걷는 캐릭터 위로 그림을 다시 덮는다
                let playerOccluded = false;
                if (illusDef?.occ && illusUrl) {
                    // 그림에서 따로 만든 마스크 + 밑단 깊이 지도: 발보다 앞에 있는 건물·나무 윗부분만 다시 덮는다
                    const occImg2 = getCachedCityAssetImage(illusUrl);
                    if (occImg2 && occImg2.complete && occImg2.naturalWidth > 0) {
                        playerOccluded = drawSacredDepthOcclusion(ctx, occImg2, illusDef.occ, ts, [{ x: p.x, y: p.y + 4 }], 56, { x: 0, y: 0, w: cols * ts, h: rows * ts });
                    }
                } else if (illusDef?.occluders && illusUrl) {
                    const occImg = getCachedCityAssetImage(illusUrl);
                    if (occImg && occImg.complete && occImg.naturalWidth > 0) {
                        const kx = occImg.naturalWidth / (cols * ts);
                        const ky = occImg.naturalHeight / (rows * ts);
                        for (const o of illusDef.occluders) {
                            if (p.y >= o.baseY || (o.fromY !== undefined && p.y < o.fromY)) continue;
                            // 캐릭터 몸(발 위 약 1.2칸)이 이 영역과 겹칠 때만 덮는다
                            if (p.x < o.x - 24 || p.x > o.x + o.w + 24 || p.y < o.y || p.y - 50 > o.y + o.h) continue;
                            ctx.save();
                            if (o.shape === 'ellipse') {
                                ctx.beginPath();
                                ctx.ellipse(o.x + o.w / 2, o.y + o.h / 2, o.w / 2, o.h / 2, 0, 0, Math.PI * 2);
                                ctx.clip();
                            } else {
                                ctx.beginPath();
                                ctx.rect(o.x, o.y, o.w, o.h);
                                ctx.clip();
                            }
                            ctx.drawImage(occImg, o.x * kx, o.y * ky, o.w * kx, o.h * ky, o.x, o.y, o.w, o.h);
                            ctx.restore();
                            playerOccluded = true;
                        }
                    }
                }
                // 지붕·나무 뒤로 들어갔을 땐 이름표도 함께 숨겨서, 이름만 벽 위에 떠 있지 않게 한다
                if (!playerOccluded) {
                    ctx.font = 'bold 10px sans-serif';
                    ctx.fillStyle = '#fde047';
                    ctx.textAlign = 'center';
                    ctx.fillText(character.name, p.x, p.y + 14);
                }

                // 10월 학교 축제 기간 야외 캔버스 꽃가루 연출
                const curMonthNum = parseInt((character.currentDate || '1026-03-02').split('-')[1] || '3', 10);
                if (curMonthNum === 10 && !activeRoom) {
                    const colors = ['#f472b6', '#fbbf24', '#38bdf8', '#a78bfa', '#34d399'];
                    const tSec = Date.now() / 1000;
                    for (let fi = 0; fi < 22; fi++) {
                        const fx = ((fi * 137 + tSec * (18 + (fi % 5) * 6)) % mapW);
                        const fy = ((fi * 97 + tSec * (26 + (fi % 4) * 7)) % mapH);
                        ctx.fillStyle = colors[fi % colors.length];
                        ctx.fillRect(fx, fy, 4, 4);
                    }
                }

                // 수업/학교 이벤트 컷신 말풍선 & 감정 이모티콘 오버레이
                const activeCs = activeCutsceneRef.current;
                if (activeCs && activeCs.bubbleText) {
                    const matchedActor =
                        [...roomContent.npcs, ...plazaStudents].find(
                            n => activeCs.actorName && n.name === activeCs.actorName
                        ) || roomContent.npcs[0];
                    const off = matchedActor ? npcOffsetsRef.current[matchedActor.id] : null;
                    const csX = matchedActor ? (matchedActor.tx + 0.5) * ts + (off?.dx || 0) : p.x;
                    const csY = matchedActor ? (matchedActor.ty + 0.5) * ts + (off?.dy || 0) : p.y;
                    drawSchoolCutsceneBubble(ctx, csX, csY, activeCs.emoji, activeCs.bubbleText, activeCs.tone);
                }

                // 사건 연출 말풍선: 걸어오는 중엔 "!", 대사 중엔 말하는 사람 머리 위에
                if (sceneNow) {
                    const sc = sceneNow.script;
                    if (sceneNow.phase === 'walk') {
                        const lead = sceneNow.actors[0];
                        if (lead) drawSchoolCutsceneBubble(ctx, lead.x, lead.y + 8, sc.emoji, '!', sc.tone);
                    } else {
                        const line = sc.lines[sceneNow.lineIdx];
                        if (line && line.speaker !== 'narrator') {
                            const who = line.speaker === 'player' ? { x: p.x, y: p.y } : sceneNow.actors.find(a => a.key === line.speaker);
                            if (who) {
                                const short = line.text.length > 22 ? `${line.text.slice(0, 21)}…` : line.text;
                                drawSchoolCutsceneBubble(ctx, who.x, who.y + 8, line.speaker === 'player' ? '💭' : sc.emoji, short, line.speaker === 'player' ? 'neutral' : sc.tone);
                            }
                        }
                    }
                }

                drawCanvasNightOverlay(ctx, 0, 0, mapW, mapH, character.currentTime, {
                    isIndoor: Boolean(activeRoom),
                    playerLight: { x: p.x, y: p.y - 6, radius: 110 }
                });

                ctx.restore();
            }

            rafId = requestAnimationFrame(loop);
        };
        rafId = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(rafId);
    }, [viewport, cultureKey, playerSpriteUrl, spriteInfo, activeSchoolTier, activeRoom, campusDims, buildingSlots, plazaStudents, campusBuildings, roomContent, enrolledTier, canEnterTier, openModalZone, activeDialogue, region, nation, character.name, character.currentTime, isSchoolNight, exitRoomToCampus, exitCampusToPlaza, onExitToCity, illusDef, illusUrl]);

    const roomTitleMap: Record<SchoolZone, string> = {
        Office: '교무실',
        Classroom: '강의실',
        Library: '대도서관',
        Training: '실전 연무장',
        Club: '동아리동',
        Dormitory: '학생 기숙사'
    };

    return (
        <div className="relative flex-1 flex flex-col w-full h-full bg-[#070b16] overflow-hidden pt-[46px] sm:pt-[62px]">
            {/* 학교 제목 막대 — 한 줄: [나가기] 제목 [학교 선택] */}
            <div className="relative px-3 py-1.5 md:pr-[215px] bg-[#0c1324]/95 border-y border-white/10 flex items-center gap-2 shrink-0 z-30 min-w-0">
                <button
                    onClick={activeRoom ? exitRoomToCampus : activeSchoolTier ? exitCampusToPlaza : onExitToCity}
                    className="shrink-0 px-2 py-1 rounded-lg bg-[#16203a] hover:bg-slate-700 text-[11px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
                    title={activeRoom ? '교정으로 나가기' : activeSchoolTier ? '학교 광장으로 나가기' : '도시로 나가기'}
                >
                    {activeSchoolTier ? <ArrowLeft size={13} /> : <DoorOpen size={13} />}
                    {activeRoom ? '교정' : activeSchoolTier ? '광장' : '도시'}
                </button>
                <GraduationCap size={16} className="text-cyan-400 shrink-0" />
                <span className="text-[13px] font-black text-cyan-200 truncate" title={schoolHint}>
                    {activeRoom && activeSchoolTier
                        ? `${getSchoolDisplayName(activeSchoolTier)} · ${roomTitleMap[activeRoom]}`
                        : activeSchoolTier
                            ? getSchoolDisplayName(activeSchoolTier)
                            : `${city} 레귤러스 학교 지구`}
                </span>
                {instructorQuest && (
                    <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-amber-950/90 border border-amber-400/50 text-amber-300" title="파견 교관 임무 진행 중">
                        📢 교관 임무
                    </span>
                )}
                <div className="ml-auto flex items-center gap-1.5 shrink-0">
                {!visitor && activeSchoolTier === 'Elementary' && elemSeason.visible && (
                    <>
                        <button
                            onClick={() => !elemSeason.sportsDayDone && setOpenElemModal('sports_day')}
                            disabled={elemSeason.sportsDayDone}
                            className={`px-2 py-1 rounded-lg border text-[11px] font-bold whitespace-nowrap ${
                                elemSeason.sportsDayDone
                                    ? 'bg-slate-900/70 border-white/10 text-slate-400 cursor-default'
                                    : 'bg-amber-950/80 border-amber-400/60 text-amber-200 hover:bg-amber-900/70 cursor-pointer'
                            }`}
                            title="초급학교 가을 운동회 (9~10월 학년당 1회)"
                        >
                            {elemSeason.sportsDayDone ? '✓ 운동회' : '🏃 운동회'}
                        </button>
                        <button
                            onClick={() => !elemSeason.festivalDone && setOpenElemModal('festival')}
                            disabled={elemSeason.festivalDone}
                            className={`px-2 py-1 rounded-lg border text-[11px] font-bold whitespace-nowrap ${
                                elemSeason.festivalDone
                                    ? 'bg-slate-900/70 border-white/10 text-slate-400 cursor-default'
                                    : 'bg-purple-950/80 border-purple-400/60 text-purple-200 hover:bg-purple-900/70 cursor-pointer'
                            }`}
                            title="초급학교 가을 학예회 (9~10월 학년당 1회)"
                        >
                            {elemSeason.festivalDone ? '✓ 학예회' : '🎭 학예회'}
                        </button>
                    </>
                )}
                {!visitor && activeSchoolTier === 'High' && highBattle.visible && (
                    <>
                        <button
                            onClick={() => setOpenHighBattle('dungeon')}
                            className={`px-2 py-1 rounded-lg border text-[11px] font-bold whitespace-nowrap cursor-pointer ${highBattle.dungeonDone ? 'bg-slate-900/70 border-white/10 text-slate-400' : 'bg-rose-950/80 border-rose-400/60 text-rose-200 hover:bg-rose-900/70'}`}
                            title="기말고사 과제: 합동 던전 토벌 (학기당 1회)"
                        >
                            {highBattle.dungeonDone ? '✓ 던전 토벌' : '🗝 던전 토벌'}
                        </button>
                        <button
                            onClick={() => setOpenHighBattle('team')}
                            className={`px-2 py-1 rounded-lg border text-[11px] font-bold whitespace-nowrap cursor-pointer ${highBattle.teamBattleDone ? 'bg-slate-900/70 border-white/10 text-slate-400' : 'bg-orange-950/80 border-orange-400/60 text-orange-200 hover:bg-orange-900/70'}`}
                            title="수행평가: 팀 전투 (진급 조건 · B등급 이상 합격할 때까지 재응시 가능, 교무실에서도 응시)"
                        >
                            {highBattle.teamBattleDone ? '✓ 팀 전투' : highBattle.teamBattleTried ? '⚔ 팀 전투 재응시' : '⚔ 팀 전투'}
                        </button>
                    </>
                )}
                {!visitor && activeSchoolTier === 'High' && tripState.visible && (
                    <button
                        onClick={() => setOpenTripModal(true)}
                        className={`px-2 py-1 rounded-lg border text-[11px] font-bold whitespace-nowrap cursor-pointer ${tripState.eligible ? 'bg-amber-950/80 border-amber-400/60 text-amber-200 hover:bg-amber-900/70' : 'bg-slate-900/70 border-white/10 text-slate-400'}`}
                        title="고급학교 수학여행 (2학년부터, 재학 중 1회)"
                    >
                        {tripState.done ? '✓ 수학여행' : '✈ 수학여행'}
                    </button>
                )}
                {!visitor && activeSchoolTier === 'Middle' && middleState.visible && (
                    <>
                        <button
                            onClick={() => setOpenMiddleModal('field')}
                            className={`px-2 py-1 rounded-lg border text-[11px] font-bold whitespace-nowrap cursor-pointer ${middleState.fieldPracticeDone ? 'bg-slate-900/70 border-white/10 text-slate-400' : 'bg-emerald-950/80 border-emerald-400/60 text-emerald-200 hover:bg-emerald-900/70'}`}
                            title="교외 현장 실습 (월 1회, 수업 1회 인정)"
                        >
                            {middleState.fieldPracticeDone ? '✓ 현장 실습' : '🌲 현장 실습'}
                        </button>
                        <button
                            onClick={() => setOpenMiddleModal('league')}
                            className={`px-2 py-1 rounded-lg border text-[11px] font-bold whitespace-nowrap cursor-pointer ${middleState.leagueDone ? 'bg-slate-900/70 border-white/10 text-slate-400' : 'bg-sky-950/80 border-sky-400/60 text-sky-200 hover:bg-sky-900/70'}`}
                            title="동아리 대항전 (학기당 1회)"
                        >
                            {middleState.leagueDone ? '✓ 대항전' : '🏆 대항전'}
                        </button>
                    </>
                )}
                {monthlyTasks && (
                    <button
                        onClick={() => setShowMonthlyTasks(v => !v)}
                        className={`px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                            monthlyTasks.tasks.every(t => t.progress >= t.target)
                                ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-300'
                                : 'bg-[#16203a] border-amber-200/15 text-amber-200 hover:border-amber-500'
                        }`}
                        title="담임이 내 준 이번 달 과제"
                    >
                        📋 과제 {monthlyTasks.tasks.filter(t => t.progress >= t.target).length}/{monthlyTasks.tasks.length}
                    </button>
                )}
                {!activeRoom && (
                    <select
                        value={activeSchoolTier || ''}
                        onChange={e => {
                            if (e.target.value) enterSchoolCampus(e.target.value as SchoolTier);
                        }}
                        className="shrink-0 px-2 py-1 rounded-lg bg-[#16203a] border border-amber-200/15 text-[11px] font-bold text-cyan-200 cursor-pointer focus:outline-none focus:border-cyan-500"
                        title="학교 선택"
                    >
                        {!activeSchoolTier && <option value="">학교 선택</option>}
                        <option value="Elementary">초급 학교</option>
                        <option value="Middle">중급 학교</option>
                        <option value="High">고급 학교</option>
                    </select>
                )}
                </div>
                {showMonthlyTasks && monthlyTasks && (
                    <div className="absolute right-3 md:right-[215px] top-full mt-1 w-72 max-w-[calc(100vw-24px)] bg-[#070b16]/95 border border-amber-600/50 rounded-xl shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)] p-3 z-40 space-y-2">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-amber-300">
                                📋 {parseInt(monthlyTasks.month.split('-')[1] || '1', 10)}월 과제
                                {character.schoolData?.homeroomTeacher?.name ? <span className="text-slate-400 font-bold"> · {character.schoolData.homeroomTeacher.name} 선생님</span> : null}
                            </span>
                            <button onClick={() => setShowMonthlyTasks(false)} className="text-slate-400 hover:text-white cursor-pointer"><X size={14} /></button>
                        </div>
                        {monthlyTasks.tasks.map(t => {
                            const done = t.progress >= t.target;
                            return (
                                <div key={t.id} className={`p-2 rounded-lg border ${done ? 'bg-emerald-950/40 border-emerald-700/50' : 'bg-[#0c1324] border-white/10'}`}>
                                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                                        <span className={done ? 'text-emerald-300 line-through decoration-emerald-700' : 'text-slate-100'}>{done ? '✅ ' : ''}{t.title}</span>
                                        <span className={done ? 'text-emerald-400' : 'text-amber-300'}>{Math.min(t.progress, t.target)}/{t.target}</span>
                                    </div>
                                    <div className="mt-1 h-1.5 bg-[#16203a] rounded-full overflow-hidden">
                                        <div className={`h-full ${done ? 'bg-emerald-500' : 'bg-amber-500'}`} style={{ width: `${Math.min(100, (t.progress / t.target) * 100)}%` }} />
                                    </div>
                                </div>
                            );
                        })}
                        <p className="text-[10px] text-slate-400 leading-relaxed">
                            과제 하나마다 골드·평판·담임 호감도, 3개를 모두 마치면 보너스를 받습니다. 다음 달이 되면 새 과제가 나옵니다.
                            {monthlyTasks.bonusClaimed ? ' (이번 달 보너스 수령 완료)' : ''}
                        </p>
                    </div>
                )}
            </div>

            {campusPeriodNotice && (
                <div className="w-full px-3 py-1.5 flex items-center justify-center gap-2 border-b border-amber-500/40 bg-gradient-to-r from-amber-950/90 via-rose-950/80 to-amber-950/90 text-xs z-20 shrink-0">
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/60 text-amber-300 font-black animate-pulse">
                        {campusPeriodNotice.badge}
                    </span>
                    <span className="text-amber-100 font-semibold">{campusPeriodNotice.detail}</span>
                </div>
            )}

            <div ref={containerRef} className="relative flex-1 w-full min-h-[360px]">
                <MapLoadingOverlay visible={!isMapImageReady} label="학원 맵 불러오는 중..." />
                <canvas
                    ref={canvasRef}
                    width={viewport.w}
                    height={viewport.h}
                    style={{ touchAction: 'none' }}
                    className="w-full h-full block cursor-pointer"
                    onClick={e => {
                        if (!isCanvasTouchMoveEnabled()) return;
                        const rect = e.currentTarget.getBoundingClientRect();
                        const zoom = Math.max(zoomRef.current, fitMinRef.current);
                        playerRef.current.targetX = (e.clientX - rect.left + cameraRef.current.x) / zoom;
                        playerRef.current.targetY = (e.clientY - rect.top + cameraRef.current.y) / zoom;
                    }}
                />

                <CanvasPlaceHint text={schoolHint} hidden={!!activeDialogue} />

                <div className="absolute top-2.5 left-2.5 z-20 pointer-events-none flex flex-col gap-1 max-w-[280px]">
                    {(() => {
                        const sd = character.schoolData;
                        const isActiveStudent = character.job === JobType.STUDENT && !!sd && !sd.isGraduated;
                        const tierShort = sd?.tier === 'Elementary' ? '초급' : sd?.tier === 'Middle' ? '중급' : '고급';
                        return (
                            <CanvasCharacterHud
                                character={character}
                                defaultCollapsed
                                collapsedExtra={isActiveStudent && sd ? (
                                    <span className="text-cyan-200 font-black whitespace-nowrap">{tierShort} {sd.grade}-{sd.classNumber}반</span>
                                ) : undefined}
                            >
                    {isActiveStudent && sd && (
                        <div className="space-y-0.5 sm:space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap text-[10px] sm:text-[11px] font-black text-cyan-200">
                                <span>
                                    {sd.tier === 'Elementary' ? '초급부' : sd.tier === 'Middle' ? '중급부' : '고급부'}{' '}
                                    {sd.grade}학년 {sd.classNumber}반
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[9px] sm:text-[10px]">
                                    {(() => {
                                        const r = calculateLiveSchoolRank(character);
                                        return `반 ${r.classRank}등 · 전교 ~${r.schoolEstimatedRank}등`;
                                    })()}
                                </span>
                            </div>
                            <div className="hidden sm:flex items-center gap-2 text-[10px] text-slate-300 font-semibold flex-wrap">
                                <span>⭐ 평판 <strong className="text-emerald-300">{sd.reputation ?? 0}</strong></span>
                                <span>·</span>
                                <span>
                                    📝 중간{' '}
                                    <strong className={sd.midtermPassed ? 'text-emerald-300' : 'text-amber-300'}>
                                        {sd.midtermPassed ? '합격' : '미응시'}
                                    </strong>
                                </span>
                                <span>
                                    / 기말{' '}
                                    <strong className={sd.finalPassed ? 'text-emerald-300' : 'text-amber-300'}>
                                        {sd.finalPassed ? '합격' : '미응시'}
                                    </strong>
                                </span>
                            </div>
                            {(() => {
                                const curMonthKey = (character.currentDate || '').slice(0, 7);
                                const isClubDone = sd.lastClubActivityDate === curMonthKey;
                                const isTrainingDone = sd.lastTrainingDate === curMonthKey;
                                return (
                                    <div className="flex items-center gap-2 text-[9px] sm:text-[10px] text-slate-300 font-semibold flex-wrap">
                                        <span>
                                            🎭 동아리{' '}
                                            <strong className={isClubDone ? 'text-emerald-300' : 'text-amber-300'}>
                                                {isClubDone ? '완료' : '미참여'}
                                            </strong>
                                        </span>
                                        <span>·</span>
                                        <span>
                                            ⚔️ 월간훈련{' '}
                                            <strong className={isTrainingDone ? 'text-emerald-300' : 'text-amber-300'}>
                                                {isTrainingDone ? '완료' : '미실시'}
                                            </strong>
                                        </span>
                                    </div>
                                );
                            })()}
                        </div>
                    )}
                            </CanvasCharacterHud>
                        );
                    })()}
                </div>

                {accessDeniedMsg && (
                    <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 px-4 py-2.5 rounded-xl bg-rose-950/95 border border-rose-500/70 text-rose-100 text-xs font-bold shadow-2xl">
                        🔒 {accessDeniedMsg}
                    </div>
                )}

                {nearbyLabel && !openModalZone && !activeDialogue && (
                    <div className="absolute bottom-[196px] sm:bottom-4 left-1/2 -translate-x-1/2 z-20">
                        <button
                            onClick={handleInteract}
                            className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs shadow-xl cursor-pointer flex items-center gap-2"
                        >
                            <BookOpen size={15} />
                            {nearbyLabel}
                        </button>
                    </div>
                )}

                {campusToast && (
                    <div className="absolute top-14 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl bg-amber-950/95 border border-amber-500/70 text-amber-200 text-xs font-bold shadow-2xl">
                        ✨ {campusToast}
                    </div>
                )}

                {activeDialogue && (
                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-[92%] max-w-lg z-30 bg-[#0c1324]/95 border border-cyan-500/50 rounded-2xl p-4 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)] space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                                {activeDialogue.isTeacher ? (
                                    <img
                                        src={resolveNpcVisual(activeDialogue.id, activeDialogue.name, activeDialogue.gender || 'female', activeDialogue.isTeacher)}
                                        alt={activeDialogue.name}
                                        className="w-12 h-12 rounded-xl object-cover border border-cyan-400/60 bg-[#16203a] shrink-0"
                                        onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                                    />
                                ) : (
                                    // 학생은 일반 초상화 묶음(나이 구분 없음)에서 노인 얼굴이 뽑히기도 해서,
                                    // 교정을 걸어 다니는 그 학생의 스프라이트 얼굴로 보여 준다
                                    <div className="relative w-12 h-12 rounded-xl overflow-hidden border border-cyan-400/60 bg-gradient-to-b from-sky-900/70 to-[#16203a] shrink-0" title={activeDialogue.name}>
                                        <div className="absolute" style={{ left: -24, top: -4 }}>
                                            <SpriteWalker
                                                url={resolveEntityRpgSprite({ id: activeDialogue.id, name: activeDialogue.name, gender: activeDialogue.gender || 'female' } as any, region, nation).url}
                                                dir="down"
                                                walking={false}
                                                size={96}
                                            />
                                        </div>
                                    </div>
                                )}
                                <div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <MessageCircle size={14} className="text-cyan-400" />
                                        <span className="text-xs font-black text-white">{activeDialogue.name}</span>
                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#16203a] text-cyan-300">{activeDialogue.role}</span>
                                        {(() => {
                                            const npcMatch =
                                                (activeDialogue.isTeacher && character.schoolData?.homeroomTeacher) ||
                                                character.schoolData?.classmates?.find(c => c.id === activeDialogue.id || c.name === activeDialogue.name) ||
                                                character.socialNetwork?.find(s => s.id === activeDialogue.id || s.name === activeDialogue.name) ||
                                                character.companions?.find(c => c.id === activeDialogue.id || c.name === activeDialogue.name) ||
                                                character.clubData?.clubMembers?.find(m => m.id === activeDialogue.id || m.name === activeDialogue.name);
                                            const aff = (npcMatch as any)?.affection;
                                            const lvl = (npcMatch as any)?.level || activeDialogue.npcLevel;
                                            return (
                                                <>
                                                    {typeof aff === 'number' && (
                                                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold border ${
                                                            aff >= 60
                                                                ? 'bg-pink-950/80 border-pink-400/50 text-pink-200'
                                                                : aff < 0
                                                                  ? 'bg-rose-950/80 border-rose-400/50 text-rose-200'
                                                                  : 'bg-[#16203a]/90 border-amber-200/25 text-emerald-300'
                                                        }`}>
                                                            ❤️ 호감도 {aff}
                                                        </span>
                                                    )}
                                                    {typeof lvl === 'number' && (
                                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#16203a]/90 text-amber-300 font-bold">
                                                            Lv.{lvl}
                                                        </span>
                                                    )}
                                                </>
                                            );
                                        })()}
                                    </div>
                                    <p className="text-xs text-slate-200 leading-relaxed mt-1">&ldquo;{activeDialogue.text}&rdquo;</p>
                                </div>
                            </div>
                            <button onClick={() => setActiveDialogue(null)} className="text-slate-400 hover:text-white cursor-pointer shrink-0">
                                <X size={15} />
                            </button>
                        </div>
                        {(activeDialogue.canBondAndSpar || activeDialogue.zone) && (
                            <div className="flex flex-wrap gap-2 pt-1">
                                {activeDialogue.canBondAndSpar && (
                                    <>
                                        <button
                                            onClick={() => {
                                                const npcId = activeDialogue.id || `campus_${activeDialogue.name}`;
                                                const curDate = character.currentDate || '0001-01-01';
                                                const prevDate = ((character.schoolData as any)?.weeklyBondDates || {})[npcId];
                                                if (prevDate) {
                                                    const diffDays = Math.floor((new Date(curDate).getTime() - new Date(prevDate).getTime()) / 86400000);
                                                    if (!Number.isNaN(diffDays) && diffDays < 7) {
                                                        setCampusToast(`일주일에 한 번만 교류할 수 있습니다! (${7 - diffDays}일 후 가능)`);
                                                        setTimeout(() => setCampusToast(null), 2600);
                                                        return;
                                                    }
                                                }
                                                const newChar = JSON.parse(JSON.stringify(character)) as Character;
                                                if (!newChar.socialNetwork) newChar.socialNetwork = [];
                                                let baseAff = 14;
                                                if (activeDialogue.isTeacher && newChar.schoolData?.homeroomTeacher) {
                                                    const ht = newChar.schoolData.homeroomTeacher;
                                                    baseAff = ht.affection || 0;
                                                    ht.affection = Math.min(100, baseAff + 5);
                                                }
                                                if (newChar.schoolData?.classmates) {
                                                    const cmIdx = newChar.schoolData.classmates.findIndex(c => c.id === npcId || c.name === activeDialogue.name);
                                                    if (cmIdx !== -1) {
                                                        baseAff = newChar.schoolData.classmates[cmIdx].affection || 0;
                                                        newChar.schoolData.classmates[cmIdx].affection = Math.min(100, baseAff + 5);
                                                    }
                                                }
                                                if (newChar.clubData?.clubMembers) {
                                                    const cbIdx = newChar.clubData.clubMembers.findIndex(m => m.id === npcId || m.name === activeDialogue.name);
                                                    if (cbIdx !== -1) {
                                                        baseAff = newChar.clubData.clubMembers[cbIdx].affection || 0;
                                                        newChar.clubData.clubMembers[cbIdx].affection = Math.min(100, baseAff + 5);
                                                    }
                                                }
                                                if (newChar.companions) {
                                                    const cpIdx = newChar.companions.findIndex(c => c.id === npcId || c.name === activeDialogue.name);
                                                    if (cpIdx !== -1) {
                                                        baseAff = (newChar.companions[cpIdx] as any).affection || baseAff;
                                                        (newChar.companions[cpIdx] as any).affection = Math.min(100, baseAff + 5);
                                                    }
                                                }
                                                const idx = newChar.socialNetwork.findIndex(n => n.id === npcId || n.name === activeDialogue.name);
                                                let finalAff = Math.min(100, baseAff + 5);
                                                const matchedCm =
                                                    newChar.schoolData?.classmates?.find(c => c.id === npcId || c.name === activeDialogue.name) ||
                                                    newChar.clubData?.clubMembers?.find(m => m.id === npcId || m.name === activeDialogue.name);
                                                const matchedHt = activeDialogue.isTeacher ? newChar.schoolData?.homeroomTeacher : undefined;
                                                const sourcePerson = matchedCm || matchedHt;
                                                // 역할 문구의 나이·학부·학년을 먼저 본다 (광장에서는 학부가 정해져 있지 않아 고급 나이로 잡히던 문제)
                                                const roleAge = resolveCampusNpcAge(
                                                    activeDialogue,
                                                    activeSchoolTier || newChar.schoolData?.tier,
                                                    activeDormRoom?.grade || newChar.schoolData?.grade || 1
                                                );
                                                const expectedAge = sourcePerson?.age || `${roleAge}세`;
                                                const curYearNum = parseInt((character.currentDate || '2000-01-01').split('-')[0], 10) || 2000;
                                                const parsedAgeNum = parseInt(String(expectedAge).replace(/[^0-9]/g, ''), 10) || roleAge;
                                                const expectedBirthYear = sourcePerson?.birthYear || (curYearNum - parsedAgeNum);
                                                const expectedGender = sourcePerson?.gender || (activeDialogue.gender === 'male' ? '남성' : '여성');
                                                const expectedClassType = sourcePerson?.classType || (activeDialogue.isTeacher ? '교사' : JobType.STUDENT);
                                                // 학생은 얼굴 초상화(맵 스프라이트) 우선, 선생님은 기존 초상화
                                                const expectedVisual = activeDialogue.isTeacher
                                                    ? sourcePerson?.visualUrl || resolveNpcVisual(npcId, activeDialogue.name, expectedGender === '남성' ? 'male' : 'female', true)
                                                    : resolveNpcVisual(npcId, activeDialogue.name, expectedGender === '남성' ? 'male' : 'female', activeDialogue.isTeacher);

                                                if (idx === -1) {
                                                    const newNpc: SimpleStudent = {
                                                        id: sourcePerson?.id || npcId,
                                                        name: activeDialogue.name,
                                                        age: expectedAge,
                                                        birthYear: expectedBirthYear,
                                                        gender: expectedGender,
                                                        race: sourcePerson?.race || character.race || '인간',
                                                        nation: sourcePerson?.nation || nation,
                                                        level: sourcePerson?.level || activeDialogue.npcLevel || Math.max(3, character.level || 5),
                                                        personality: sourcePerson?.personality || '성실함',
                                                        appearance: sourcePerson?.appearance || (activeDialogue.isTeacher ? '단정한 교사 복장' : '단정한 교복'),
                                                        visualUrl: expectedVisual,
                                                        stats: sourcePerson?.stats || { str: 18, int: 18, wis: 15, agi: 16, def: 18 },
                                                        affection: finalAff,
                                                        isPastConnection: true,
                                                        classType: expectedClassType,
                                                        combatStyle: sourcePerson?.combatStyle || activeDialogue.combatStyle || CombatStyle.SWORDSMAN,
                                                    };
                                                    newChar.socialNetwork.push(newNpc);
                                                } else {
                                                    const ex = { ...newChar.socialNetwork[idx] };
                                                    finalAff = Math.min(100, (ex.affection || 0) + 5);
                                                    ex.affection = finalAff;
                                                    ex.isPastConnection = true;
                                                    // 광장·교정의 일반 학생은 예전에 나이가 잘못 저장됐을 수 있어 역할 기준 나이로 바로잡는다
                                                    if (!ex.birthYear || (!sourcePerson && /^(stu_plaza_|campus_stu_)/.test(String(npcId)))) ex.birthYear = expectedBirthYear;
                                                    ex.age = ex.birthYear ? `${Math.max(0, curYearNum - ex.birthYear)}세` : expectedAge;
                                                    ex.gender = expectedGender;
                                                    ex.classType = expectedClassType;
                                                    ex.visualUrl = expectedVisual;
                                                    newChar.socialNetwork[idx] = ex;
                                                }
                                                if (newChar.schoolData) {
                                                    (newChar.schoolData as any).weeklyBondDates = {
                                                        ...((newChar.schoolData as any).weeklyBondDates || {}),
                                                        [npcId]: curDate
                                                    };
                                                }
                                                const bondTask = applySchoolActivity(newChar, { kind: 'bond' });
                                                onUpdateCharacter(bondTask.char, `[학원 교류] ${activeDialogue.name}(${activeDialogue.role})와(과) 교류했습니다. (호감도 ${finalAff})${bondTask.suffix}`);
                                                setCampusToast(`${activeDialogue.name}와(과) 교류 완료! (호감도 ${finalAff})`);
                                                setTimeout(() => setCampusToast(null), 2800);
                                            }}
                                            className="px-3 py-1.5 rounded-lg bg-cyan-900/70 hover:bg-cyan-800 border border-cyan-500/60 text-cyan-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                        >
                                            <UserPlus size={13} /> 교류
                                        </button>
                                        {!activeDialogue.isTeacher && (
                                            <button
                                                onClick={() => {
                                                    const lv = activeDialogue.npcLevel || Math.max(4, character.level || 5);
                                                    const maxHp = Math.max(140, lv * 45);
                                                    const npcGender: RpgSpriteGenderKey = activeDialogue.gender || 'female';
                                                    // 맵에서 보던 그 학생 모습 그대로 대련 상대로
                                                    const npcSprite = resolveStudentSprite(activeDialogue.id, activeDialogue.name, npcGender);
                                                    const npcVisual = resolveNpcVisual(activeDialogue.id, activeDialogue.name, npcGender, activeDialogue.isTeacher);
                                                    const enemy = {
                                                        id: `spar_${activeDialogue.id || activeDialogue.name}`,
                                                        name: `${activeDialogue.name} (${activeDialogue.role})`,
                                                        level: lv,
                                                        hp: maxHp,
                                                        maxHp,
                                                        atk: Math.max(20, lv * 6),
                                                        def: Math.max(10, lv * 3),
                                                        spd: Math.max(12, lv * 3),
                                                        stats: { str: Math.max(15, lv * 5), int: Math.max(15, lv * 5), def: Math.max(10, lv * 3), agi: Math.max(12, lv * 3), ctrl: 10, hp: maxHp, mp: 100 },
                                                        expReward: lv * 22,
                                                        goldReward: lv * 15,
                                                        combatStyle: activeDialogue.combatStyle || CombatStyle.SWORDSMAN,
                                                        gender: npcGender === 'male' ? '남성' : '여성',
                                                        race: '인간',
                                                        nation,
                                                        visualUrl: npcVisual,
                                                        spriteUrl: npcSprite.url,
                                                        isNpc: true,
                                                        isBoss: false,
                                                    };
                                                    setActiveDialogue(null);
                                                    onStartBattle?.(enemy, 'school_demo', `[학원 대련] ${activeDialogue.name}`);
                                                }}
                                                className="px-3 py-1.5 rounded-lg bg-rose-900/70 hover:bg-rose-800 border border-rose-500/60 text-rose-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                            >
                                                <Swords size={13} /> 친선 대련 신청
                                            </button>
                                        )}
                                        {(() => {
                                            if (activeDialogue.isTeacher) return null;
                                            const npcId = activeDialogue.id || `campus_${activeDialogue.name}`;
                                            const alreadyRecruited =
                                                character.companions.some(c => c.id === npcId || c.name === activeDialogue.name) ||
                                                (character.inactiveCompanions?.some(c => c.id === npcId || c.name === activeDialogue.name) ?? false);
                                            if (alreadyRecruited) return null;
                                            const snMatch = character.socialNetwork?.find(n => n.id === npcId || n.name === activeDialogue.name);
                                            const cmMatch = character.schoolData?.classmates?.find(c => c.id === npcId || c.name === activeDialogue.name);
                                            const curAff = Math.max(snMatch?.affection || 0, cmMatch?.affection || 0);
                                            if (curAff < 80) return null;
                                            const isRivalNpc = Boolean(cmMatch?.isEternalRival || snMatch?.isEternalRival);
                                            if (isRivalNpc) return null;
                                            return (
                                                <button
                                                    onClick={() => {
                                                        if (character.companions.length >= MAX_PARTY_SIZE) {
                                                            setCampusToast(`동료창이 가득 찼습니다! (최대 ${MAX_PARTY_SIZE}명)`);
                                                            setTimeout(() => setCampusToast(null), 2600);
                                                            return;
                                                        }
                                                        const acceptChance = Math.min(0.95, 0.55 + (curAff - 80) * 0.02);
                                                        if (Math.random() > acceptChance) {
                                                            setActiveDialogue(prev => prev ? { ...prev, text: `고마운 제안이지만... 지금은 아직 내 수련과 목표에 더 집중하고 싶어. 미안하지만 이번엔 정중히 거절할게.` } : null);
                                                            setCampusToast(`${activeDialogue.name}이(가) 동료 영입 제안을 정중히 거절했습니다.`);
                                                            setTimeout(() => setCampusToast(null), 2600);
                                                            return;
                                                        }
                                                        const newChar = JSON.parse(JSON.stringify(character)) as Character;
                                                        const src = snMatch || cmMatch;
                                                        const lv = src?.level || activeDialogue.npcLevel || Math.max(3, character.level || 5);
                                                        const compGender = src?.gender || (activeDialogue.gender === 'male' ? '남성' : '여성');
                                                        const compStats = src?.stats ? { ...src.stats, maxHp: (src.stats as any).maxHp || src.stats.hp || lv * 20, mp: (src.stats as any).mp || 50, maxMp: (src.stats as any).maxMp || 50 } : generateCompanionStats(lv);
                                                        const curYr = parseInt((character.currentDate || '2000-01-01').split('-')[0], 10) || 2000;
                                                        const roleAge = resolveCampusNpcAge(activeDialogue, activeSchoolTier || character.schoolData?.tier, character.schoolData?.grade || 1);
                                                        const parsedAge = parseInt(String(src?.age || roleAge).replace(/[^0-9]/g, ''), 10) || roleAge;
                                                        const newComp: Companion = {
                                                            id: src?.id || npcId,
                                                            name: activeDialogue.name,
                                                            age: `${parsedAge}세`,
                                                            birthYear: src?.birthYear || (curYr - parsedAge),
                                                            gender: compGender,
                                                            race: src?.race || character.race || '인간',
                                                            nation: src?.nation || nation,
                                                            job: JobType.STUDENT,
                                                            level: lv,
                                                            currentExp: 0,
                                                            maxExp: lv * 100,
                                                            personality: src?.personality || '성실함',
                                                            appearance: src?.appearance || '단정한 교복',
                                                            visualUrl: resolveNpcVisual(npcId, activeDialogue.name, compGender === '남성' ? 'male' : 'female'),
                                                            // 학교에서 보던 모습 그대로 파티에서도 보이게 스프라이트를 고정
                                                            rpgSpriteKey: (src as any)?.rpgSpriteKey || resolveStudentSprite(activeDialogue.id, activeDialogue.name, compGender === '남성' ? 'male' : 'female').key,
                                                            stats: compStats as any,
                                                            affection: curAff,
                                                            combatStyle: src?.combatStyle || activeDialogue.combatStyle || CombatStyle.SWORDSMAN,
                                                            skills: [],
                                                            equipment: { weapon: null, body: null, accessory: null },
                                                            // Companion 필수 필드 (예전엔 비어 있어 전직 단계·충성도 계산에서 undefined)
                                                            classType: src?.classType || '학생',
                                                            classTier: src?.classTier || ClassTier.NONE,
                                                            statPoints: 0,
                                                            loyalty: 50,
                                                        };
                                                        newChar.companions = [...(newChar.companions || []), newComp];
                                                        onUpdateCharacter(newChar, `[동료 영입] ${activeDialogue.name}이(가) 호감도(${curAff})를 바탕으로 당신의 동료로 합류했습니다!`);
                                                        setActiveDialogue(prev => prev ? { ...prev, text: `네 제안이라면 기꺼이 함께할게! 앞으로 잘 부탁해, ${character.name}!` } : null);
                                                        setCampusToast(`🎉 ${activeDialogue.name}이(가) 동료로 합류했습니다!`);
                                                        setTimeout(() => setCampusToast(null), 2800);
                                                    }}
                                                    className="px-3 py-1.5 rounded-lg bg-emerald-900/75 hover:bg-emerald-800 border border-emerald-400/60 text-emerald-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                                >
                                                    <UserPlus size={13} /> 동료 영입 제안 (호감도 {curAff})
                                                </button>
                                            );
                                        })()}
                                    </>
                                )}
                                {activeDialogue.isTeacher && (
                                    <>
                                        <button
                                            onClick={() => {
                                                const { classRank: rank, schoolEstimatedRank } = calculateLiveSchoolRank(character);
                                                const advice = rank <= 10
                                                    ? `현재 우리 반 석차 ${rank}위(전교 약 ${schoolEstimatedRank}위 권)로 최상위권이네요! 이 페이스를 유지하면 승급 시험도 무난히 통과할 수 있을 거예요.`
                                                    : rank <= 30
                                                        ? `현재 우리 반 석차 ${rank}위(전교 약 ${schoolEstimatedRank}위 권)입니다. 강의실에서 부족한 능력치 수업을 듣고 도서관에서 제어력(CTRL)을 보강해보세요.`
                                                        : `현재 우리 반 석차 ${rank}위(전교 약 ${schoolEstimatedRank}위 권)라 조금 더 분발이 필요해요. 강의실 수업과 도서관 독서를 병행하면 성적이 빠르게 오를 거예요!`;
                                                setActiveDialogue(prev => prev ? { ...prev, text: advice } : null);
                                            }}
                                            className="px-3 py-1.5 rounded-lg bg-indigo-900/70 hover:bg-indigo-800 border border-indigo-500/60 text-indigo-200 text-[11px] font-bold cursor-pointer"
                                        >
                                            💡 성적 조언 듣기
                                        </button>
                                        <button
                                            onClick={() => {
                                                const curMonth = (character.currentDate || '').slice(0, 7);
                                                if ((character.schoolData as any)?.lastCounselingMonth === curMonth) {
                                                    setCampusToast('담임 선생님과의 진로 상담은 한 달에 1번만 가능합니다!');
                                                    setTimeout(() => setCampusToast(null), 2600);
                                                    return;
                                                }
                                                const newChar = JSON.parse(JSON.stringify(character)) as Character;
                                                newChar.stats.wis = (newChar.stats.wis || 10) + 1;
                                                if (newChar.schoolData) {
                                                    (newChar.schoolData as any).lastCounselingMonth = curMonth;
                                                }
                                                onUpdateCharacter(newChar, `[교무실 상담] ${activeDialogue.name} 선생님과 진로·학업 상담을 진행했습니다. (WIS +1)`);
                                                setActiveDialogue(prev => prev ? { ...prev, text: '조급해하지 말고 자신의 신력과 적성에 맞는 길을 차근차근 걸어가세요. 언제든 응원하고 있습니다.' } : null);
                                                setCampusToast('담임 선생님과 진로 상담 완료! (WIS +1)');
                                                setTimeout(() => setCampusToast(null), 2500);
                                            }}
                                            className="px-3 py-1.5 rounded-lg bg-emerald-900/70 hover:bg-emerald-800 border border-emerald-500/60 text-emerald-200 text-[11px] font-bold cursor-pointer"
                                        >
                                            🗨️ 진로 상담 (월 1회)
                                        </button>
                                    </>
                                )}
                                {activeDialogue.zone && (
                                    <button
                                        onClick={() => {
                                            const z = activeDialogue.zone!;
                                            setActiveDialogue(null);
                                            if (visitor) { setAccessDeniedMsg('🏫 견학 중에는 이 학교의 시설을 이용할 수 없어요.'); window.setTimeout(() => setAccessDeniedMsg(null), 2800); } else setOpenModalZone(z);
                                        }}
                                        className="px-3 py-1.5 rounded-lg bg-amber-700/70 hover:bg-amber-600 text-white text-[11px] font-bold cursor-pointer"
                                    >
                                        {activeDialogue.isTeacher ? '📝 교무실 열기 (시험/행정)' : '📋 시설 메뉴 열기'}
                                    </button>
                                )}
                                <button
                                    onClick={() => setAiChatMode(v => !v)}
                                    className={`px-3 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${aiChatMode ? 'bg-fuchsia-700 border-fuchsia-400 text-white' : 'bg-fuchsia-950/70 hover:bg-fuchsia-900 border-fuchsia-500/60 text-fuchsia-200'}`}
                                >
                                    🤖 AI 대화
                                </button>
                            </div>
                        )}
                        {!activeDialogue.zone && !activeDialogue.canBondAndSpar && (
                            <div className="flex flex-wrap gap-2 pt-1">
                                <button
                                    onClick={() => setAiChatMode(v => !v)}
                                    className={`px-3 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${aiChatMode ? 'bg-fuchsia-700 border-fuchsia-400 text-white' : 'bg-fuchsia-950/70 hover:bg-fuchsia-900 border-fuchsia-500/60 text-fuchsia-200'}`}
                                >
                                    🤖 AI 대화
                                </button>
                            </div>
                        )}

                        {/* 일반 대화 주제 선택지 (교사/교직원 vs 학우 구분, 시험/토너먼트/일상) */}
                        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/10">
                            {((activeDialogue.isTeacher || /교사|교관|사감|사서/.test(activeDialogue.role || ''))
                                ? (campusPeriodNotice?.kind === 'exam'
                                    ? [
                                        { label: '📝 이번 시험 평가 기준이 궁금해요', reply: `필기(이론·제어)와 실전 대련 점수를 종합해 평가합니다. 기준 점수를 넘기면 다음 학년 또는 상급 과정으로 진급할 수 있어요.` },
                                        { label: '📚 시험 대비 수련 조언 부탁드려요', reply: `강의실에서 부족한 스탯 수업을 보강하고, 대도서관에서 신력 제어(CTRL)를 다듬어 두세요. 준비가 되면 교무실에서 응시하면 됩니다.` },
                                        { label: '🎓 열심히 준비해서 꼭 통과하겠습니다!', reply: `좋은 자세예요. 그동안 성실히 수련해 왔으니 본인의 실력을 믿고 차분히 시험에 임하세요.` }
                                    ]
                                    : campusPeriodNotice?.kind === 'tournament'
                                        ? [
                                            { label: '🏆 토너먼트 출전 전 조언 부탁드려요', reply: `토너먼트에서는 순간 판단과 신력 배분이 승패를 가릅니다. 무리하게 몰아붙이기보다 상대의 틈을 노리세요.` },
                                            { label: '⚔️ 실전 대비는 어떻게 할까요?', reply: `실전 연무장에서 무기 숙련도와 연계기를 점검하고, 기숙사에서 피로를 완전히 회복한 상태로 출전하는 것이 좋습니다.` },
                                            { label: '🔥 좋은 성적 내고 오겠습니다!', reply: `부상 없이 후회 없는 경기를 펼치고 오길 바랍니다. 교사로서 끝까지 응원하겠습니다.` }
                                        ]
                                        : [
                                            { label: '📚 어떤 수업을 우선 들으면 좋을까요?', reply: `본인의 전투 스타일에 맞춰 주력 스탯 강의부터 수강하되, 신력 제어(CTRL)와 체력(DEF/HP)도 균형 있게 챙기는 것을 권장합니다.` },
                                            { label: '🎓 학교 생활에서 신경 쓸 점이 있을까요?', reply: `수업과 연무장 수련도 중요하지만, 동아리 활동과 학우들과의 교류 역시 실전 감각과 명성을 키우는 좋은 밑거름이 됩니다.` },
                                            { label: '🙇 항상 지도해 주셔서 감사합니다!', reply: `별말씀을요. 궁금한 점이나 진로에 대한 고민이 생기면 언제든 편하게 찾아오세요.` }
                                        ])
                                : (campusPeriodNotice?.kind === 'exam'
                                    ? [
                                        { label: '📝 시험 준비 잘 돼가?', reply: `이번 시험은 실기랑 이론 비중이 다 높아서 긴장돼! 넌 어떻게 준비하고 있어? 교무실에서 언제든 응시할 수 있대.` },
                                        { label: '📚 시험 팁 좀 알려줘!', reply: `강의실에서 부족한 스탯 수업을 듣고, 도서관에서 신력 제어(CTRL)를 올려두면 시험 평가가 훨씬 수월할 거야!` },
                                        { label: '💪 같이 시험 통과하자!', reply: `응! 우리 둘 다 좋은 성적으로 꼭 통과해서 다음 학년으로 올라가자!` }
                                    ]
                                    : campusPeriodNotice?.kind === 'tournament'
                                        ? [
                                            { label: '⚔️ 토너먼트 우승 목표야?', reply: `당연하지! 이번 토너먼트 대진표가 꽤 쟁쟁하던데, 너랑 결승에서 만나면 정말 재밌겠다!` },
                                            { label: '🔥 컨디션은 어때?', reply: `최고조야! 연무장에서 감각을 끌어올리고 왔거든. 너도 기숙사에서 충분히 쉬고 출전해!` },
                                            { label: '🤝 서로 끝까지 힘내자!', reply: `고마워! 서로 부상 없이 최고의 경기를 치르자고!` }
                                        ]
                                        : [
                                            { label: '💬 요즘 학교 생활 어때?', reply: `매일 수업 듣고 친구들이랑 대련하다 보면 하루가 금방 가더라. 그래도 실력이 느는 게 느껴져서 뿌듯해!` },
                                            { label: '📖 추천할 만한 활동 있어?', reply: `시간 될 때 대도서관 신력 서적도 읽어보고, 동아리동에서 활동도 해봐. 의외로 보너스 효과가 쏠쏠해!` },
                                            { label: '✨ 오늘 컨디션 좋아 보이네!', reply: `하하, 고마워! 너도 얼굴빛이 좋아 보이는데, 오늘 하루도 화이팅하자!` }
                                        ])
                            ).map((choice, cIdx) => (
                                <button
                                    key={cIdx}
                                    onClick={() => setActiveDialogue(prev => prev ? { ...prev, text: choice.reply } : null)}
                                    className="px-2.5 py-1 rounded-lg bg-[#16203a]/90 hover:bg-slate-700 border border-amber-200/15 text-slate-200 text-[11px] font-medium cursor-pointer transition-colors"
                                >
                                    {choice.label}
                                </button>
                            ))}
                        </div>

                        {/* AI 자유 대화 패널 */}
                        {aiChatMode && (
                            <div className="mt-2 pt-2 border-t border-fuchsia-500/30 space-y-2">
                                <div className="max-h-32 overflow-y-auto space-y-1.5 pr-1 text-xs">
                                    {aiChatMessages.length === 0 && (
                                        <div className="text-[11px] text-slate-400 italic">
                                            {activeDialogue.name}에게 자유롭게 말을 걸어보세요. (AI가 성격과 현재 학사 상황을 반영해 답변합니다)
                                        </div>
                                    )}
                                    {aiChatMessages.map((m, idx) => (
                                        <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                            <div className={`max-w-[85%] px-2.5 py-1.5 rounded-xl text-[11px] leading-relaxed ${m.role === 'user' ? 'bg-indigo-600/80 text-white' : 'bg-[#16203a] text-slate-200 border border-amber-200/15'}`}>
                                                <span className="font-bold mr-1">{m.role === 'user' ? character.name : activeDialogue.name}:</span>
                                                {m.text}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                <form
                                    onSubmit={async (e) => {
                                        e.preventDefault();
                                        const msg = aiChatInput.trim();
                                        if (!msg || isAiChatLoading) return;
                                        setAiChatInput('');
                                        const nextHist = [...aiChatMessages, { role: 'user' as const, text: msg }];
                                        setAiChatMessages(nextHist);
                                        setIsAiChatLoading(true);
                                        try {
                                            const studentObj: SimpleStudent = {
                                                id: activeDialogue.id || `campus_${activeDialogue.name}`,
                                                name: activeDialogue.name,
                                                age:
                                                    (character.schoolData?.classmates?.find(c => c.id === activeDialogue.id || c.name === activeDialogue.name)?.age) ||
                                                    `${resolveCampusNpcAge(activeDialogue, activeSchoolTier || character.schoolData?.tier, character.schoolData?.grade || 1)}세`,
                                                gender: activeDialogue.gender === 'male' ? '남성' : '여성',
                                                race: '인간',
                                                nation,
                                                level: activeDialogue.npcLevel || Math.max(3, character.level || 5),
                                                personality: '성실함',
                                                appearance: activeDialogue.isTeacher ? '단정한 교사 복장' : '단정한 교복',
                                                stats: { str: 18, int: 18, wis: 15, agi: 16, def: 18 },
                                                affection: 30,
                                                classType: activeDialogue.role,
                                                chatHistory: nextHist,
                                            };
                                            const periodCtx = campusPeriodNotice ? ` [현재 학사 일정: ${campusPeriodNotice.badge}]` : '';
                                            const reply = await chatWithStudent(studentObj, msg + periodCtx, character);
                                            setAiChatMessages(prev => [...prev, { role: 'model', text: reply }]);
                                            setActiveDialogue(prev => prev ? { ...prev, text: reply } : null);
                                        } catch {
                                            setAiChatMessages(prev => [...prev, { role: 'model', text: '음, 잠시 생각이 딴 데로 샜네. 다시 한 번 말해줄래?' }]);
                                        } finally {
                                            setIsAiChatLoading(false);
                                        }
                                    }}
                                    className="flex gap-1.5"
                                >
                                    <input
                                        type="text"
                                        value={aiChatInput}
                                        onChange={e => setAiChatInput(e.target.value)}
                                        placeholder={`${activeDialogue.name}에게 할 말을 입력하세요...`}
                                        className="flex-1 bg-[#0c1324] border border-amber-200/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-fuchsia-400"
                                        disabled={isAiChatLoading}
                                    />
                                    <button
                                        type="submit"
                                        disabled={isAiChatLoading || !aiChatInput.trim()}
                                        className="px-3 py-1.5 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                                    >
                                        {isAiChatLoading ? '답변 중...' : '전송'}
                                    </button>
                                </form>
                            </div>
                        )}
                    </div>
                )}

                {showAttendanceDirect && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
                        <div className="bg-[#0c1324] border border-cyan-600/70 p-5 rounded-2xl max-w-md w-full space-y-3 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)]">
                            <div className="flex items-center justify-between border-b border-white/10 pb-2">
                                <h3 className="text-base font-bold text-cyan-300">📋 교무실 출석부 (직접 열람)</h3>
                                <button onClick={() => setShowAttendanceDirect(false)} className="text-slate-400 hover:text-white cursor-pointer"><X size={18} /></button>
                            </div>
                            <div className="space-y-2 text-xs">
                                <div className="flex justify-between p-2 bg-[#070b16] rounded-lg border border-white/10">
                                    <span className="text-slate-400">소속 학년/반</span>
                                    <span className="font-bold text-white">{character.schoolData?.grade || 1}학년 {character.schoolData?.classNumber || 1}반</span>
                                </div>
                                <div className="flex justify-between p-2 bg-[#070b16] rounded-lg border border-white/10">
                                    <span className="text-slate-400">재학 및 징계</span>
                                    <span className="font-bold text-emerald-400">{character.job} · 징계 {character.schoolData?.warnings || 0}/3</span>
                                </div>
                                <div className="flex justify-between p-2 bg-[#070b16] rounded-lg border border-white/10">
                                    <span className="text-slate-400">이번 달 훈련 출석</span>
                                    <span className="font-bold text-cyan-300">{character.schoolData?.lastTrainingDate === (character.currentDate || '').slice(0, 7) ? '✅ 출석 완료' : '⏳ 미완료'}</span>
                                </div>
                                <div className="flex justify-between p-2 bg-[#070b16] rounded-lg border border-white/10">
                                    <span className="text-slate-400">이번 달 동아리 출석</span>
                                    <span className="font-bold text-amber-300">{character.schoolData?.lastClubActivityDate === (character.currentDate || '').slice(0, 7) ? '✅ 활동 완료' : '⏳ 미완료'}</span>
                                </div>
                            </div>
                            <button onClick={() => setShowAttendanceDirect(false)} className="w-full py-2 bg-cyan-700 hover:bg-cyan-600 text-white rounded-xl text-xs font-bold cursor-pointer">확인</button>
                        </div>
                    </div>
                )}

                {showReportDirect && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
                        <div className="bg-[#0c1324] border border-amber-600/70 p-5 rounded-2xl max-w-md w-full space-y-3 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)]">
                            <div className="flex items-center justify-between border-b border-white/10 pb-2">
                                <h3 className="text-base font-bold text-amber-300">📊 교무실 성적표 (직접 열람)</h3>
                                <button onClick={() => setShowReportDirect(false)} className="text-slate-400 hover:text-white cursor-pointer"><X size={18} /></button>
                            </div>
                            <div className="space-y-2 text-xs">
                                {(() => {
                                    const r = calculateLiveSchoolRank(character);
                                    return (
                                        <div className="grid grid-cols-2 gap-2">
                                            <div className="flex justify-between p-2.5 bg-amber-950/30 rounded-xl border border-amber-800/50">
                                                <span className="text-slate-300 font-bold">우리 반 석차</span>
                                                <span className="font-black text-amber-300">{r.classRank}위 / {r.totalClassmates}명</span>
                                            </div>
                                            <div className="flex justify-between p-2.5 bg-amber-950/30 rounded-xl border border-amber-800/50">
                                                <span className="text-slate-300 font-bold">전교 예상 순위</span>
                                                <span className="font-black text-amber-300">#{r.schoolEstimatedRank}위 권</span>
                                            </div>
                                        </div>
                                    );
                                })()}
                                <div className="grid grid-cols-2 gap-2">
                                    <div className="p-2 bg-[#070b16] rounded-lg border border-white/10">
                                        <div className="text-slate-400">중간고사</div>
                                        <div className={`font-bold ${character.schoolData?.midtermPassed ? 'text-emerald-400' : 'text-slate-500'}`}>{character.schoolData?.midtermPassed ? 'PASS' : '미응시/F'}</div>
                                    </div>
                                    <div className="p-2 bg-[#070b16] rounded-lg border border-white/10">
                                        <div className="text-slate-400">기말고사</div>
                                        <div className={`font-bold ${character.schoolData?.finalPassed ? 'text-emerald-400' : 'text-slate-500'}`}>{character.schoolData?.finalPassed ? 'PASS' : '미응시/F'}</div>
                                    </div>
                                </div>
                                <div className="flex justify-between p-2 bg-[#070b16] rounded-lg border border-white/10">
                                    <span className="text-slate-400">학교 평판 / 동아리</span>
                                    <span className="font-bold text-indigo-300">{character.schoolData?.reputation || 0}점 · {character.clubData?.joinedClub || '없음'}</span>
                                </div>
                            </div>
                            <button onClick={() => setShowReportDirect(false)} className="w-full py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold cursor-pointer">확인</button>
                        </div>
                    </div>
                )}

                {activeDivineBook && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
                        <div className="bg-[#0c1324] border border-purple-600/70 p-5 rounded-2xl max-w-md w-full space-y-3 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)]">
                            <div className="flex items-center justify-between border-b border-white/10 pb-2">
                                <h3 className="text-base font-bold text-purple-300">📖 {activeDivineBook.title}</h3>
                                <button onClick={() => setActiveDivineBook(null)} className="text-slate-400 hover:text-white cursor-pointer"><X size={18} /></button>
                            </div>
                            <p className="text-xs text-slate-300 leading-relaxed">{activeDivineBook.desc}</p>
                            <div className="bg-[#070b16] p-3 rounded-xl border border-white/10 text-xs space-y-1">
                                <div className="flex justify-between"><span className="text-slate-400">분류</span><span className="text-white font-bold">{activeDivineBook.category}</span></div>
                                <div className="flex justify-between"><span className="text-slate-400">소요 시간</span><span className="text-cyan-300 font-bold">{activeDivineBook.daysElapsed || 3}일 경과</span></div>
                                <div className="flex justify-between"><span className="text-slate-400">획득 효과</span><span className="text-amber-300 font-bold">CTRL +{activeDivineBook.ctrlGain}, {activeDivineBook.statKey.toUpperCase()} +{activeDivineBook.statGain}, EXP +{activeDivineBook.expGain}</span></div>
                            </div>
                            <div className="flex gap-2">
                                <button onClick={() => setActiveDivineBook(null)} className="flex-1 py-2 bg-[#16203a] hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold cursor-pointer">닫기</button>
                                <button
                                    onClick={() => {
                                        const bookSnap = activeDivineBook;
                                        setActiveDivineBook(null);
                                        setActivityProgress({ title: `📖 ${bookSnap.title} 정독 중...`, subtitle: '서적의 원리와 신력 제어법을 체득하고 있습니다. (3일 경과)', progress: 15 });
                                        let pct = 15;
                                        const iv = setInterval(() => {
                                            pct += 25;
                                            if (pct < 100) {
                                                setActivityProgress({ title: `📖 ${bookSnap.title} 정독 중...`, subtitle: '서적의 원리와 신력 제어법을 체득하고 있습니다. (3일 경과)', progress: pct });
                                            } else {
                                                clearInterval(iv);
                                                const newChar = JSON.parse(JSON.stringify(character)) as Character;
                                                if (bookSnap.hpCost) {
                                                    if ((newChar.stats.hp || 0) <= bookSnap.hpCost) {
                                                        setActivityProgress(null);
                                                        setCampusToast('체력이 부족하여 금서를 읽을 수 없습니다.');
                                                        setTimeout(() => setCampusToast(null), 2500);
                                                        return;
                                                    }
                                                    newChar.stats.hp = Math.max(1, (newChar.stats.hp || 10) - bookSnap.hpCost);
                                                }
                                                newChar.stats.ctrl = (newChar.stats.ctrl || 10) + bookSnap.ctrlGain;
                                                newChar.stats[bookSnap.statKey] = (newChar.stats[bookSnap.statKey] || 10) + bookSnap.statGain;
                                                newChar.currentExp = (newChar.currentExp || 0) + bookSnap.expGain;
                                                const timeRes = processTimeSkip(newChar, bookSnap.daysElapsed || 3);
                                                const updatedLibChar = timeRes.updatedCharacter;
                                                const libFin = calculateFinalStats(updatedLibChar).finalStats;
                                                updatedLibChar.stats.hp = Math.max(updatedLibChar.stats.hp || 0, libFin.maxHp || updatedLibChar.stats.maxHp || 100);
                                                updatedLibChar.stats.mp = Math.max(updatedLibChar.stats.mp || 0, libFin.maxMp || updatedLibChar.stats.maxMp || 50);
                                                if (Array.isArray(updatedLibChar.companions)) {
                                                    updatedLibChar.companions = updatedLibChar.companions.map(c => {
                                                        const cf = calculateFinalStats(c as any).finalStats;
                                                        return { ...c, stats: { ...c.stats, hp: Math.max(c.stats?.hp || 0, cf.maxHp || c.stats?.maxHp || 100), mp: Math.max(c.stats?.mp || 0, cf.maxMp || c.stats?.maxMp || 50) } };
                                                    });
                                                }
                                                let forbiddenWarnMsg = '';
                                                if (bookSnap.hpCost && Math.random() < 0.3) {
                                                    if (updatedLibChar.schoolData) {
                                                        updatedLibChar.schoolData.warnings = (updatedLibChar.schoolData.warnings || 0) + 1;
                                                        if (updatedLibChar.schoolData.homeroomTeacher) {
                                                            updatedLibChar.schoolData.homeroomTeacher.affection = Math.max(-100, (updatedLibChar.schoolData.homeroomTeacher.affection || 0) - 10);
                                                        }
                                                    }
                                                    forbiddenWarnMsg = ' (⚠️ 금서 열람 적발: 경고 +1, 담임 호감도 -10)';
                                                }
                                                const libEvents = parseSchooltimeLogsToVisualEvents(timeRes.systemLogs || []);
                                                const libGain = `CTRL +${bookSnap.ctrlGain}, ${bookSnap.statKey.toUpperCase()} +${bookSnap.statGain}, EXP +${bookSnap.expGain}, HP/MP 회복${forbiddenWarnMsg}`;
                                                const libTask = applySchoolActivity(updatedLibChar, { kind: 'book' });
                                                holdNewChoiceEvent(character, libTask.char);
                                                onUpdateCharacter(libTask.char, `[도서관] '${bookSnap.title}' 정독 (${bookSnap.daysElapsed || 3}일 경과)! (${libGain})${libTask.suffix}`);
                                                setActivityProgress(null);
                                                if (libEvents.length > 0) {
                                                    playSceneQueue(buildSchoolEventScenes(libTask.char, libEvents), () =>
                                                        setActivityEventReport({
                                                            title: `📚 ${bookSnap.title} 정독 완료`,
                                                            gainText: libGain,
                                                            events: libEvents,
                                                            pendingChoice: timeRes.updatedCharacter.pendingChoiceEvent,
                                                            pendingAmbush: (timeRes.updatedCharacter as any).pendingAmbushes?.[0]
                                                        })
                                                    );
                                                } else {
                                                    setCampusToast(`${libGain} (${bookSnap.daysElapsed || 3}일 경과)`);
                                                    setTimeout(() => setCampusToast(null), 2800);
                                                    playHeldChoiceScene(libTask.char);
                                                }
                                            }
                                        }, 240);
                                    }}
                                    className="flex-1 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold cursor-pointer"
                                >
                                    정독하기 (3일 소요)
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {activeSubjectRoom && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
                        <div className="bg-[#0c1324] border border-sky-600/70 p-5 rounded-2xl max-w-md w-full space-y-3 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)]">
                            <div className="flex items-center justify-between border-b border-white/10 pb-2">
                                <h3 className="text-base font-bold text-sky-300">🏫 {activeSubjectRoom.title} 수강</h3>
                                <button onClick={() => setActiveSubjectRoom(null)} className="text-slate-400 hover:text-white cursor-pointer"><X size={18} /></button>
                            </div>
                            <p className="text-xs text-slate-300 leading-relaxed">
                                {activeSubjectRoom.title}에서 정규 강의를 수강합니다. 수강 시 {activeSubjectRoom.statLabel} 및 경험치(EXP +20)를 획득하며 7일이 경과합니다. (일행 전체 반영)
                            </p>
                            {activeSubjectRoom.type === 'Strategy' && (activeSchoolTier === 'High' || character.schoolData?.tier === 'High') && (
                                <div className="bg-[#070b16] p-3 rounded-xl border border-white/10 space-y-1.5">
                                    <div className="text-[11px] font-bold text-emerald-300">강의 선택 (고급 과정)</div>
                                    <div className="grid grid-cols-2 gap-1.5">
                                        {([
                                            { k: 'wis', t: '📘 일반 전략학', d: 'WIS 상승' },
                                            { k: '딜러', t: '⚔ 딜러 전술론', d: '화력 집중·마무리 순서' },
                                            { k: '탱커', t: '🛡 탱커 전술론', d: '전열 유지·적 시선 끌기' },
                                            { k: '서포터', t: '✚ 서포터 전술론', d: '치유 타이밍·후방 운용' }
                                        ] as const).map(l => (
                                            <button
                                                key={l.k}
                                                onClick={() => setSelectedLecture(l.k)}
                                                className={`p-2 rounded-lg text-left text-[11px] font-bold cursor-pointer border transition-all ${selectedLecture === l.k ? 'bg-emerald-600 text-white border-emerald-400' : 'bg-[#0c1324] text-slate-300 border-amber-200/15 hover:border-slate-500'}`}
                                            >
                                                <div>{l.t}</div>
                                                <div className="text-[10px] font-normal opacity-80">{l.d}</div>
                                            </button>
                                        ))}
                                    </div>
                                    {selectedLecture !== 'wis' && (
                                        <div className="text-[10px] text-slate-400">
                                            현재 {selectedLecture} 숙련도 {Math.round((character.roleProficiency as any)?.[selectedLecture] || 0)}/100 · 100이 되면 2차 세부 역할을 익힐 수 있습니다.
                                        </div>
                                    )}
                                </div>
                            )}
                            {activeSubjectRoom.type === 'Weapon' && (
                                <div className="bg-[#070b16] p-3 rounded-xl border border-white/10 space-y-1.5">
                                    <div className="text-[11px] font-bold text-emerald-300">훈련할 무기 종류 선택</div>
                                    <div className="flex flex-wrap gap-1.5">
                                        {(Object.keys(WEAPON_TYPE_KOREAN) as WeaponType[]).map(wt => (
                                            <button
                                                key={wt}
                                                onClick={() => setSelectedWeapon(wt)}
                                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border transition-all ${
                                                    selectedWeapon === wt
                                                        ? 'bg-emerald-600 text-white border-emerald-400'
                                                        : 'bg-[#0c1324] text-slate-300 border-amber-200/15 hover:border-slate-500'
                                                }`}
                                            >
                                                {WEAPON_TYPE_KOREAN[wt]}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                            <div className="bg-[#070b16] p-3 rounded-xl border border-white/10 text-xs space-y-1">
                                <div className="flex justify-between"><span className="text-slate-400">수강 비용</span><span className="text-emerald-300 font-bold">무료 (정규 수업)</span></div>
                                <div className="flex justify-between"><span className="text-slate-400">성장 분야</span><span className="text-amber-300 font-bold">{activeSubjectRoom.type === 'Weapon'
                                    ? `${WEAPON_TYPE_KOREAN[selectedWeapon]} 숙련도`
                                    : activeSubjectRoom.type === 'Strategy' && selectedLecture !== 'wis' && (activeSchoolTier === 'High' || character.schoolData?.tier === 'High')
                                        ? `${selectedLecture} 역할 숙련도`
                                        : activeSubjectRoom.statLabel} (+7일 경과)</span></div>
                            </div>
                            <div className="flex gap-2">
                                <button onClick={() => setActiveSubjectRoom(null)} className="flex-1 py-2 bg-[#16203a] hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold cursor-pointer">닫기</button>
                                <button
                                    onClick={() => {
                                        if (character.job !== JobType.STUDENT) {
                                            setCampusToast('학생 직업일 때만 정규 수업 수강이 가능합니다.');
                                            setTimeout(() => setCampusToast(null), 2600);
                                            return;
                                        }
                                        if ((character.schoolData?.warnings || 0) >= 3) {
                                            setCampusToast('정학 상태입니다. 교무실에서 징계가 풀릴 때까지 대기하세요.');
                                            setTimeout(() => setCampusToast(null), 2600);
                                            return;
                                        }
                                        const curMonth = parseInt((character.currentDate || '0001-03-01').split('-')[1] || '3', 10);
                                        if (curMonth === 1 || curMonth === 2) {
                                            setCampusToast('현재는 겨울 방학 기간입니다. (1~2월)');
                                            setTimeout(() => setCampusToast(null), 2600);
                                            return;
                                        }
                                        const subjSnap = activeSubjectRoom;
                                        const wepSnap = selectedWeapon;
                                        const lectureSnap = subjSnap.type === 'Strategy' && (activeSchoolTier === 'High' || character.schoolData?.tier === 'High') ? selectedLecture : 'wis';
                                        const lectureTitle = lectureSnap === 'wis' ? subjSnap.title : `${subjSnap.title} · ${lectureSnap} 전술론`;
                                        setActiveSubjectRoom(null);

                                        // 7일 수업 및 SchooltimeEngine 이벤트 사전 시뮬레이션 -> 캔버스 실시간 컷신 연출 후 최종 반영
                                        const { updatedCharacter, systemLogs } = processTimeSkip(character, 7);
                                        const newChar = JSON.parse(JSON.stringify(updatedCharacter)) as Character;
                                        let multiplier = 1;
                                        let expGain = 20;
                                        let eventMsg = '';
                                        const classExtraEvents: SchoolVisualEvent[] = [];
                                        const repBonus = (newChar.schoolData?.reputation || 0) >= 10 ? 1 : 0;
                                        if (repBonus > 0) eventMsg += ' (높은 평판으로 효율 증가)';
                                        if (newChar.schoolData?.homeroomTeacher && Math.random() < 0.3) {
                                            const teacher = newChar.schoolData.homeroomTeacher;
                                            teacher.affection = (teacher.affection || 0) + 1;
                                            if (newChar.socialNetwork) {
                                                const st = newChar.socialNetwork.find(n => n.id === teacher.id);
                                                if (st) st.affection = teacher.affection;
                                            }
                                            eventMsg += `\n(담임 교사 ${teacher.name}의 호감도가 상승했습니다.)`;
                                            classExtraEvents.push({
                                                id: `class_teacher_${Date.now()}`,
                                                kind: 'teacher_praise',
                                                badge: '담임 교사',
                                                emoji: '💖',
                                                title: `담임 교사 '${teacher.name}' 호감도 상승`,
                                                description: `성실한 수업 태도로 담임 교사 ${teacher.name}의 호감도가 +1 상승했습니다.`,
                                                actorName: teacher.name,
                                                bubbleText: '수업 태도가 아주 훌륭해요!',
                                                tone: 'positive'
                                            });
                                        }
                                        const roll = Math.random();
                                        if (roll < 0.1) {
                                            multiplier = 2;
                                            eventMsg += '\n(이벤트: 교관님께 칭찬을 들어 성취감이 2배가 되었습니다!)';
                                            if (newChar.schoolData) newChar.schoolData.reputation += 2;
                                            classExtraEvents.push({
                                                id: `class_praise_${Date.now()}`,
                                                kind: 'instructor_praise',
                                                badge: '수업 대성공',
                                                emoji: '🌟',
                                                title: '교관 칭찬 · 성취감 2배!',
                                                description: '수업 중 뛰어난 집중력을 보여 교관님께 칭찬을 들었습니다. (능력치 2배, 평판 +2)',
                                                bubbleText: '대단한 실력이군! 성취감 2배!',
                                                tone: 'special'
                                            });
                                        } else if (roll < 0.2) {
                                            multiplier = 0;
                                            expGain = 0;
                                            eventMsg += '\n(이벤트: 수업 중에 졸다가 걸려 혼났습니다... 능력치 변동 없음)';
                                            if (newChar.schoolData) newChar.schoolData.reputation -= 1;
                                            classExtraEvents.push({
                                                id: `class_sleep_${Date.now()}`,
                                                kind: 'sleep_scold',
                                                badge: '수업 주의',
                                                emoji: '💤',
                                                title: '수업 중 졸다 적발...',
                                                description: '피곤해서 수업 중에 졸다가 교관님께 혼났습니다. (능력치 변동 없음, 평판 -1)',
                                                bubbleText: '지금 수업 중에 조는 건가?!',
                                                tone: 'negative'
                                            });
                                        }
                                        const val = (multiplier === 2 ? 2 : 1) * multiplier + repBonus;
                                        const applyToEntity = (entity: any) => {
                                            if (expGain > 0) {
                                                entity.currentExp = (entity.currentExp || 0) + expGain;
                                                if (typeof entity.exp === 'number') entity.exp += expGain;
                                            }
                                            if (multiplier > 0) {
                                                if (subjSnap.type === 'Combat') { entity.stats.str += val; entity.stats.agi += val; }
                                                else if (subjSnap.type === 'Magic') { entity.stats.int += 2 * val; }
                                                else if (subjSnap.type === 'Divine') { entity.stats.ctrl = (entity.stats.ctrl || 10) + 2 * val; }
                                                else if (subjSnap.type === 'Strategy' && lectureSnap !== 'wis') {
                                                    // 전투 역할 강의: 역할 숙련도 (무기학 숙련과 같은 폭)
                                                    if (!entity.roleProficiency) entity.roleProficiency = {};
                                                    entity.roleProficiency[lectureSnap] = Math.min(100, (entity.roleProficiency[lectureSnap] || 0) + 5 * multiplier + repBonus);
                                                    if (entity.roleInactivityDays) entity.roleInactivityDays[lectureSnap] = 0;
                                                }
                                                else if (subjSnap.type === 'Strategy') { entity.stats.wis += 2 * val; }
                                                else if (subjSnap.type === 'Physical') {
                                                    const hpGain = 10 * val;
                                                    entity.stats.def += 2 * val;
                                                    entity.stats.maxHp = (entity.stats.maxHp || 100) + hpGain;
                                                    entity.stats.hp = (entity.stats.hp || 100) + hpGain;
                                                }
                                                else if (subjSnap.type === 'Weapon') {
                                                    const wt = ('id' in entity) ? (entity.equipment?.weapon ? getWeaponTypeFromItem(entity.equipment.weapon) : null) : wepSnap;
                                                    if (wt) {
                                                        const res = addMasteryExp(entity, wt as WeaponType, 5 * multiplier + repBonus);
                                                        entity.weaponMastery = (res.char as any).weaponMastery;
                                                    }
                                                }
                                            }
                                        };
                                        applyToEntity(newChar);
                                        const pFin = calculateFinalStats(newChar).finalStats;
                                        newChar.stats.hp = Math.max(newChar.stats.hp || 0, pFin.maxHp || newChar.stats.maxHp || 100);
                                        newChar.stats.mp = Math.max(newChar.stats.mp || 0, pFin.maxMp || newChar.stats.maxMp || 50);
                                        newChar.companions = (newChar.companions || []).map(c => {
                                            const nc = { ...c, stats: { ...c.stats }, weaponMastery: { ...(c.weaponMastery || {}) } };
                                            applyToEntity(nc);
                                            const cFin = calculateFinalStats(nc as any).finalStats;
                                            nc.stats.hp = Math.max(nc.stats.hp || 0, cFin.maxHp || nc.stats.maxHp || 100);
                                            nc.stats.mp = Math.max(nc.stats.mp || 0, cFin.maxMp || nc.stats.maxMp || 50);
                                            return nc;
                                        });
                                        if (newChar.inactiveCompanions) {
                                            newChar.inactiveCompanions = newChar.inactiveCompanions.map(c => {
                                                const nc = { ...c, stats: { ...c.stats }, weaponMastery: { ...(c.weaponMastery || {}) } };
                                                applyToEntity(nc);
                                                return nc;
                                            });
                                        }
                                        let gainText = '변동 없음';
                                        if (multiplier > 0) {
                                            if (subjSnap.type === 'Combat') gainText = `STR +${val}, AGI +${val}`;
                                            else if (subjSnap.type === 'Magic') gainText = `INT +${2 * val}`;
                                            else if (subjSnap.type === 'Divine') gainText = `CTRL +${2 * val}`;
                                            else if (subjSnap.type === 'Strategy' && lectureSnap !== 'wis') gainText = `${lectureSnap} 역할 숙련도 +${5 * multiplier + repBonus}`;
                                            else if (subjSnap.type === 'Strategy') gainText = `WIS +${2 * val}`;
                                            else if (subjSnap.type === 'Physical') gainText = `DEF +${2 * val}`;
                                            else if (subjSnap.type === 'Weapon') gainText = `${WEAPON_TYPE_KOREAN[wepSnap]} 숙련도 +${5 * multiplier + repBonus}`;
                                        }
                                        if (expGain > 0) gainText += `, EXP +${expGain}`;
                                        const sysMsg = systemLogs.length > 0 ? `\n[기간 중 소식]\n${systemLogs.slice(0, 3).join('\n')}` : '';
                                        const visualEvents = parseSchooltimeLogsToVisualEvents(systemLogs || [], classExtraEvents);

                                        if (visualEvents.length > 0) {
                                            activeCutsceneRef.current = visualEvents[0];
                                        }
                                        setActivityProgress({
                                            title: `🏫 ${lectureTitle} 수업 진행 중...`,
                                            subtitle: visualEvents[0]?.bubbleText || '이론 강의와 실전 수련을 진행하고 있습니다. (7일 경과)',
                                            progress: 15
                                        });
                                        let pct = 15;
                                        let evStep = 0;
                                        const iv = setInterval(() => {
                                            pct += 25;
                                            evStep += 1;
                                            if (pct < 100) {
                                                const nextEv = visualEvents[evStep % Math.max(1, visualEvents.length)];
                                                if (nextEv) activeCutsceneRef.current = nextEv;
                                                setActivityProgress({
                                                    title: `🏫 ${lectureTitle} 수업 진행 중...`,
                                                    subtitle: nextEv?.title || '이론 강의와 실전 수련을 진행하고 있습니다. (7일 경과)',
                                                    progress: pct
                                                });
                                            } else {
                                                clearInterval(iv);
                                                activeCutsceneRef.current = null;
                                                const classTask = applySchoolActivity(newChar, { kind: 'class', subject: subjSnap.type });
                                                holdNewChoiceEvent(character, classTask.char);
                                                onUpdateCharacter(classTask.char, `[학교 생활] ${lectureTitle} 수업 완료. (${gainText}) (일행 전체 반영됨) (1주일 경과)${eventMsg}${sysMsg}${classTask.suffix}`);
                                                setActivityProgress(null);
                                                // 기간 중 학교 소식은 NPC 연출로 먼저 보여 주고, 끝나면 결과 창
                                                playSceneQueue(buildSchoolEventScenes(classTask.char, visualEvents), () =>
                                                    setActivityEventReport({
                                                        title: `🏫 ${lectureTitle} 수업 완료`,
                                                        gainText,
                                                        events: visualEvents,
                                                        pendingChoice: newChar.pendingChoiceEvent,
                                                        pendingAmbush: (newChar as any).pendingAmbushes?.[0]
                                                    })
                                                );
                                            }
                                        }, 280);
                                    }}
                                    className="flex-1 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold cursor-pointer"
                                >
                                    수강하기 (7일 경과)
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {activityProgress && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
                        <div className="bg-[#0c1324] border border-cyan-500/70 p-5 rounded-2xl max-w-sm w-full space-y-3 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)]">
                            <div className="text-sm font-black text-cyan-300">{activityProgress.title}</div>
                            <p className="text-xs text-slate-300">{activityProgress.subtitle}</p>
                            <div className="w-full h-3 bg-[#070b16] rounded-full overflow-hidden border border-amber-200/15">
                                <div
                                    className="h-full bg-gradient-to-r from-cyan-500 to-sky-400 transition-all duration-200"
                                    style={{ width: `${Math.min(100, activityProgress.progress)}%` }}
                                />
                            </div>
                            <div className="text-right text-[11px] font-bold text-cyan-200">{Math.min(100, activityProgress.progress)}%</div>
                        </div>
                    </div>
                )}

                {activityEventReport && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                        <div className="bg-[#0c1324] border border-sky-500/70 p-5 rounded-2xl max-w-md w-full space-y-3.5 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)]">
                            <div className="flex items-center justify-between">
                                <h3 className="text-base font-black text-sky-300">{activityEventReport.title}</h3>
                                <button
                                    onClick={closeActivityReport}
                                    className="text-slate-400 hover:text-white cursor-pointer"
                                >
                                    <X size={18} />
                                </button>
                            </div>
                            <div className="px-3 py-2 rounded-xl bg-[#070b16]/90 border border-white/10 flex items-center justify-between text-xs">
                                <span className="text-slate-400 font-semibold">획득 성과 (일행 전체 반영)</span>
                                <span className="text-amber-300 font-black">{activityEventReport.gainText}</span>
                            </div>

                            {activityEventReport.events.length > 0 ? (
                                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                                    <div className="text-[11px] font-bold text-slate-400">📢 기간 중 발생한 학교 소식 & 이벤트</div>
                                    {activityEventReport.events.map(ev => (
                                        <div
                                            key={ev.id}
                                            className={`p-2.5 rounded-xl border text-xs space-y-1 ${
                                                ev.tone === 'positive'
                                                    ? 'bg-emerald-950/50 border-emerald-500/40'
                                                    : ev.tone === 'negative'
                                                      ? 'bg-rose-950/50 border-rose-500/40'
                                                      : ev.tone === 'warning'
                                                        ? 'bg-amber-950/50 border-amber-500/40'
                                                        : ev.tone === 'special'
                                                          ? 'bg-fuchsia-950/50 border-fuchsia-500/40'
                                                          : 'bg-[#070b16]/70 border-amber-200/15'
                                            }`}
                                        >
                                            <div className="flex items-center gap-1.5 font-bold text-white">
                                                <span>{ev.emoji}</span>
                                                <span className="px-1.5 py-0.5 rounded bg-black/40 text-[10px] text-slate-200">
                                                    {ev.badge}
                                                </span>
                                                <span className="truncate">{ev.title}</span>
                                            </div>
                                            <p className="text-[11px] text-slate-200 leading-relaxed">{ev.description}</p>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-xs text-slate-400 text-center py-2">
                                    평온한 일주일이 지나며 성실히 학업을 마쳤습니다.
                                </p>
                            )}

                            <div className="flex flex-wrap gap-2 pt-1">
                                {activityEventReport.pendingAmbush && onStartBattle && (
                                    <button
                                        onClick={() => {
                                            const amb = activityEventReport.pendingAmbush;
                                            setActivityEventReport(null);
                                            releaseChoiceEvent();
                                            const cleanedChar: any = {
                                                ...character,
                                                pendingAmbush: character.pendingAmbush?.sourceId === amb?.sourceId ? undefined : character.pendingAmbush,
                                                pendingAmbushes: Array.isArray((character as any).pendingAmbushes)
                                                    ? (character as any).pendingAmbushes.filter((a: any) => a?.sourceId !== amb?.sourceId)
                                                    : undefined,
                                                queuedAmbush: character.queuedAmbush?.sourceId === amb?.sourceId ? undefined : character.queuedAmbush,
                                                queuedAmbushes: Array.isArray(character.queuedAmbushes)
                                                    ? character.queuedAmbushes.filter((a: any) => a?.sourceId !== amb?.sourceId)
                                                    : undefined
                                            };
                                            onUpdateCharacter(cleanedChar);
                                            onStartBattle(amb.enemies, 'relation_battle', amb.sourceId);
                                        }}
                                        className="flex-1 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-black cursor-pointer"
                                    >
                                        ⚔️ 라이벌 결투 즉시 시작
                                    </button>
                                )}
                                <button
                                    onClick={closeActivityReport}
                                    className="flex-1 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold cursor-pointer"
                                >
                                    {activityEventReport.pendingChoice ? '⚡ 돌발 선택 이벤트 진행' : '확인'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* 사건 연출 대화창 — 탭/Space로 넘긴다 */}
                {sceneActive && (
                    <div className="absolute left-1/2 -translate-x-1/2 bottom-3 z-40 w-[min(560px,calc(100%-24px))]">
                    <button
                        type="button"
                        onClick={skipScene}
                        className="absolute -top-7 right-0 px-2 py-0.5 rounded-lg bg-[#0c1324]/90 border border-amber-200/25 text-[10px] font-bold text-slate-300 hover:text-white cursor-pointer"
                        title="연출 건너뛰기"
                    >
                        건너뛰기 ⏭
                    </button>
                    <button
                        type="button"
                        data-scene-box
                        onClick={() => advanceScene()}
                        className="w-full text-left bg-[#070b16]/95 border-2 border-amber-500/70 rounded-2xl px-4 py-3 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)] cursor-pointer"
                    >
                        {sceneLine ? (
                            <>
                                {sceneLine.name && (
                                    <div className="text-[11px] font-black text-amber-300 mb-0.5">{sceneLine.name}</div>
                                )}
                                <div className={`text-[13px] leading-relaxed ${sceneLine.name ? 'text-slate-100' : 'text-slate-300 italic'}`}>{sceneLine.text}</div>
                                <div className="text-right text-[10px] text-amber-400/80 mt-1 animate-pulse">
                                    ▼ {sceneLine.idx + 1 >= sceneLine.total ? '계속' : '다음'} (탭 / Space)
                                </div>
                            </>
                        ) : (
                            <div className="text-[12px] text-amber-200 font-bold">누군가 다가온다… <span className="text-[10px] text-amber-400/80">(탭하면 바로 대화)</span></div>
                        )}
                    </button>
                    </div>
                )}

                {/* 교내 돌발 사건 — 연출이 끝난 뒤 선택 창 */}
                {pendingIncident && INCIDENT_SCRIPTS[pendingIncident.defId] && incidentStage === 'choice' && !activityProgress && !activityEventReport && !activeDialogue && (
                    <IncidentStage
                        character={character}
                        incident={pendingIncident}
                        script={INCIDENT_SCRIPTS[pendingIncident.defId]}
                        onResolve={(idx, passed) => {
                            const res = resolveSchoolIncident(character, pendingIncident, idx, Math.random, passed);
                            const msg = `[교내 사건] ${pendingIncident.title} — ${res.resultText}${res.effectText ? ` (${res.effectText})` : ''}${res.taskLogs.length > 0 ? `\n${res.taskLogs.join('\n')}` : ''}`;
                            onUpdateCharacter(res.character, msg);
                            return res;
                        }}
                        onClose={() => { setPendingIncident(null); setIncidentStage('scene'); }}
                    />
                )}
                {pendingIncident && !INCIDENT_SCRIPTS[pendingIncident.defId] && incidentStage === 'choice' && !activityProgress && !activityEventReport && !activeDialogue && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                        <div className="bg-[#0c1324] border border-amber-500/70 p-5 rounded-2xl max-w-md w-full space-y-3 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)]">
                            <div className="flex items-center gap-2">
                                <span className="text-2xl">{pendingIncident.emoji}</span>
                                <div>
                                    <div className="text-[10px] font-black text-amber-400">⚡ 교내 돌발 사건</div>
                                    <h3 className="text-base font-black text-amber-200">{pendingIncident.title}</h3>
                                </div>
                            </div>
                            {!incidentResult ? (
                                <>
                                    <p className="text-xs text-slate-200 leading-relaxed">{pendingIncident.text}</p>
                                    <div className="space-y-1.5">
                                        {pendingIncident.options.map((opt, idx) => {
                                            const statKey = opt.tag?.match(/^(STR|INT|WIS|AGI|DEF) 판정$/)?.[1]?.toLowerCase();
                                            const chance = statKey ? Math.round(getIncidentCheckChance(character, statKey as any) * 100) : null;
                                            return (
                                                <button
                                                    key={idx}
                                                    onClick={() => {
                                                        const res = resolveSchoolIncident(character, pendingIncident, idx);
                                                        const msg = `[교내 사건] ${pendingIncident.title} — ${res.resultText}${res.effectText ? ` (${res.effectText})` : ''}${res.taskLogs.length > 0 ? `\n${res.taskLogs.join('\n')}` : ''}`;
                                                        onUpdateCharacter(res.character, msg);
                                                        setIncidentResult(res);
                                                    }}
                                                    className="w-full text-left px-3 py-2 rounded-xl bg-[#070b16] hover:bg-[#16203a] border border-amber-200/15 hover:border-amber-500 text-xs font-bold text-slate-100 cursor-pointer flex items-center justify-between gap-2"
                                                >
                                                    <span>{opt.label}</span>
                                                    {opt.tag && (
                                                        <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-black/40 text-amber-300">
                                                            {opt.tag}{chance !== null ? ` ${chance}%` : ''}
                                                        </span>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </>
                            ) : (
                                <>
                                    <p className="text-xs text-slate-200 leading-relaxed">{incidentResult.resultText}</p>
                                    {incidentResult.effectText && (
                                        <div className={`px-3 py-2 rounded-xl border text-xs font-bold ${
                                            incidentResult.tone === 'negative'
                                                ? 'bg-rose-950/50 border-rose-500/40 text-rose-200'
                                                : incidentResult.tone === 'positive'
                                                    ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                                                    : 'bg-[#070b16]/70 border-amber-200/15 text-slate-200'
                                        }`}>
                                            {incidentResult.effectText}
                                        </div>
                                    )}
                                    {incidentResult.taskLogs.map((l, i) => (
                                        <div key={i} className="text-[11px] font-bold text-amber-300">{l}</div>
                                    ))}
                                    <button
                                        onClick={() => { setIncidentResult(null); setPendingIncident(null); setIncidentStage('scene'); }}
                                        className="w-full py-2 bg-amber-600 hover:bg-amber-500 text-slate-950 rounded-xl text-xs font-black cursor-pointer"
                                    >
                                        확인
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                )}

                {/* 통합 D-Pad + 카메라 줌 컨트롤 */}
                {!sceneActive && (
                    <UnifiedCanvasDpad
                        dpadDirRef={dpadRef}
                        dpadVectorRef={dpadVectorRef}
                        onInteract={handleInteract}
                    />
                )}

                {showClubVisualModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85">
                        <div className="bg-[#0c1324] border border-emerald-600/70 rounded-2xl max-w-3xl w-full max-h-[88vh] overflow-y-auto p-4 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)] space-y-3">
                            <div className="flex items-center justify-between border-b border-white/10 pb-2">
                                <h3 className="text-base font-bold text-emerald-300">🎭 {character.clubData?.joinedClub} 동아리실</h3>
                                <button onClick={() => setShowClubVisualModal(false)} className="text-slate-400 hover:text-white cursor-pointer"><X size={18} /></button>
                            </div>
                            <ClubModal
                                character={character}
                                onUpdateCharacter={(newChar, log) => onUpdateCharacter(newChar, log)}
                            />
                        </div>
                    </div>
                )}

                {activeClubApply && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
                        <div className="bg-[#0c1324] border border-emerald-600/70 p-5 rounded-2xl max-w-md w-full space-y-3 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)]">
                            <div className="flex items-center justify-between border-b border-white/10 pb-2">
                                <h3 className="text-base font-bold text-emerald-300">🎭 {activeClubApply.title}</h3>
                                <button onClick={() => setActiveClubApply(null)} className="text-slate-400 hover:text-white cursor-pointer"><X size={18} /></button>
                            </div>
                            <p className="text-xs text-slate-300 leading-relaxed">{activeClubApply.desc}</p>
                            <div className="bg-[#070b16] p-3 rounded-xl border border-white/10 space-y-1 text-xs">
                                <div className="font-bold text-amber-400">동아리 혜택</div>
                                {activeClubApply.benefits.map((b, idx) => <div key={idx} className="text-slate-300">• {b}</div>)}
                            </div>
                            <div className="flex gap-2">
                                <button onClick={() => setActiveClubApply(null)} className="flex-1 py-2 bg-[#16203a] hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold cursor-pointer">닫기</button>
                                <button
                                    onClick={() => {
                                        const cur = character.clubData?.joinedClub || ClubType.NONE;
                                        if (cur === activeClubApply.club) {
                                            setCampusToast(`이미 ${activeClubApply.club} 소속입니다.`);
                                            setTimeout(() => setCampusToast(null), 2500);
                                            return;
                                        }
                                        if (cur !== ClubType.NONE && !window.confirm(`현재 '${cur}' 소속입니다. '${activeClubApply.club}'로 변경하시겠습니까?`)) return;
                                        const newChar = JSON.parse(JSON.stringify(character)) as Character;
                                        newChar.clubData = {
                                            joinedClub: activeClubApply.club,
                                            activityCount: 0,
                                            contribution: 0,
                                        };
                                        onUpdateCharacter(newChar, `[동아리동] '${activeClubApply.club}'에 정식 가입했습니다!`);
                                        setCampusToast(`'${activeClubApply.club}' 가입 완료!`);
                                        setTimeout(() => setCampusToast(null), 2800);
                                        setActiveClubApply(null);
                                    }}
                                    className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold cursor-pointer"
                                >
                                    {character.clubData?.joinedClub === activeClubApply.club ? '현재 소속 중' : `${activeClubApply.club} 가입 신청`}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {openHighBattle && (
                    <HighSchoolBattleModal mode={openHighBattle} character={character} onClose={() => setOpenHighBattle(null)} onUpdateCharacter={onUpdateCharacter} />
                )}
                {openTripModal && (
                    <SchoolTripModal character={character} onClose={() => setOpenTripModal(false)} onUpdateCharacter={onUpdateCharacter} />
                )}
                {openMiddleModal && (
                    <MiddleSchoolEventModal
                        mode={openMiddleModal}
                        character={character}
                        onClose={() => setOpenMiddleModal(null)}
                        onUpdateCharacter={onUpdateCharacter}
                    />
                )}
                {openElemModal === 'sports_day' && (
                    <ElementarySportsDayModal
                        character={character}
                        onClose={() => setOpenElemModal(null)}
                        onUpdateCharacter={(newChar, log) => onUpdateCharacter(newChar, log)}
                    />
                )}
                {openElemModal === 'festival' && (
                    <ElementaryFestivalModal
                        character={character}
                        onClose={() => setOpenElemModal(null)}
                        onUpdateCharacter={(newChar, log) => onUpdateCharacter(newChar, log)}
                    />
                )}
                {openModalZone && activeSchoolTier && (
                    <SchoolModal
                        character={character}
                        initialZone={openModalZone}
                        lockedZone={
                            openModalZone === 'Office' ||
                            openModalZone === 'Classroom' ||
                            openModalZone === 'Training' ||
                            openModalZone === 'Dormitory'
                                ? openModalZone
                                : undefined
                        }
                        targetSchoolTier={activeSchoolTier}
                        onClose={() => setOpenModalZone(null)}
                        onUpdateCharacter={(newChar, log) => onUpdateCharacter(newChar, log)}
                        onAction={(act, mp, override) => onAction?.(act, mp, override)}
                        onBattle={(enemy, type, source, targetCity, targetNation) => {
                            setOpenModalZone(null);
                            onStartBattle?.(enemy, type, source, targetCity, targetNation);
                        }}
                    />
                )}
            </div>
        </div>
    );
};

export default SchoolCampusCanvas;
