/**
 * 신전 건물 안쪽 맵 정의. 건물에 들어가면 이 방이 열리고, 방 안 작업대(station)로 걸어가서 일을 본다.
 * 좌표는 모두 그림(1152x864) 픽셀 기준이다. 그림은 public/maps/area/temple_int_<id>.webp.
 */
import type { SpriteDirection } from '../services/rpgSpriteManifest';
import type { TempleTab } from '../components/TempleManagementModal';

export type TempleStationAction =
    | { kind: 'temple_tab'; tab: TempleTab; fullManagement?: boolean }
    | { kind: 'awakening' };

export type TempleAttendantRole = 'priest' | 'steward' | 'envoy' | 'smith' | 'researcher' | 'acolyte';

type Pt = [number, number];

export interface TempleStationDef {
    id: string;
    label: string;
    icon: string;
    /** 작업대 앞에 서는 자리(발 위치) */
    at: Pt;
    action: TempleStationAction;
    /** 가까이 갔을 때 보이는 한 줄 설명 */
    hint: string;
}

export interface TempleInteriorDef {
    /** 건물 id (TempleRpgCanvas의 TEMPLE_BUILDINGS와 같다) */
    id: string;
    mapUrl: string;
    title: string;
    icon: string;
    /** 걸을 수 있는 바닥 (다각형) */
    floor: Pt[];
    /** 걸을 수 없는 원형 물체(받침대·의자·상자 등): [중심x, 중심y, 반지름] */
    blocks?: Array<[number, number, number]>;
    spawn: Pt;
    /** 이 높이(그림 y) 아래로 내려가면 밖으로 나간다 */
    exitY: number;
    attendant: { role: TempleAttendantRole; at: Pt; dir: SpriteDirection; gender: 'male' | 'female'; title: string; line: string };
    stations: TempleStationDef[];
}

export const TEMPLE_INTERIORS: Record<string, TempleInteriorDef> = {
    grand_altar: {
        id: 'grand_altar',
        mapUrl: 'maps/area/temple_int_grand_altar.webp',
        title: '대신전 본전 · 신탁의 제단',
        icon: '🏛️',
        floor: [[430, 408], [722, 408], [840, 440], [905, 480], [960, 520], [1000, 600], [1000, 690], [740, 690], [670, 700], [660, 800], [490, 800], [480, 700], [410, 690], [150, 690], [130, 600], [170, 520], [235, 470], [320, 440]],
        blocks: [[372, 432, 50], [780, 432, 50], [932, 600, 32]],
        spawn: [577, 745],
        exitY: 796,
        attendant: { role: 'priest', at: [470, 478], dir: 'down', gender: 'male', title: '성전 총괄 대사제', line: '신탁의 제단에서 신의 뜻을 청하십시오. 권능의 받침대는 좌우에 있습니다.' },
        stations: [
            { id: 'oracle', label: '신탁 선포', icon: '📜', at: [576, 432], action: { kind: 'temple_tab', tab: 'oracle' }, hint: '제단에서 신탁을 받습니다' },
            { id: 'divine_power', label: '신력 권능 축복', icon: '✨', at: [372, 492], action: { kind: 'temple_tab', tab: 'divine_power' }, hint: '신력 권능을 축복합니다 (성전 Lv.3)' },
            { id: 'potential', label: '잠재력 해방', icon: '🔓', at: [780, 492], action: { kind: 'temple_tab', tab: 'potential_liberation' }, hint: '잠재력을 해방합니다 (성전 Lv.3)' },
            { id: 'god_power', label: '신의 권능', icon: '👑', at: [930, 646], action: { kind: 'temple_tab', tab: 'god_power' }, hint: '태초의 신 처단 후 열리는 권능' }
        ]
    },
    guardian_sanctum: {
        id: 'guardian_sanctum',
        mapUrl: 'maps/area/temple_int_guardian_sanctum.webp',
        title: '수호수 성소',
        icon: '🦁',
        floor: [[480, 398], [672, 398], [780, 410], [900, 445], [975, 500], [1010, 560], [950, 630], [860, 682], [760, 695], [680, 700], [660, 800], [500, 800], [480, 700], [390, 695], [300, 680], [190, 640], [130, 565], [160, 505], [240, 450], [370, 410]],
        spawn: [577, 745],
        exitY: 796,
        attendant: { role: 'acolyte', at: [440, 484], dir: 'down', gender: 'female', title: '성소 시녀', line: '수호수는 마법진 위에서 교감을 기다립니다. 제단 앞에 서 보세요.' },
        stations: [
            { id: 'guardian', label: '수호수 교감', icon: '🦁', at: [576, 428], action: { kind: 'temple_tab', tab: 'guardian' }, hint: '수호수를 훈련하고 강화합니다' }
        ]
    },
    knight_barracks: {
        id: 'knight_barracks',
        mapUrl: 'maps/area/temple_int_knight_barracks.webp',
        title: '성전 기사단 병영 · 집무실',
        icon: '⚔️',
        floor: [[420, 398], [735, 398], [770, 430], [1030, 440], [1060, 520], [1050, 640], [980, 690], [740, 695], [665, 700], [660, 800], [495, 800], [490, 700], [410, 695], [300, 700], [150, 640], [110, 560], [160, 470], [260, 430], [340, 400]],
        blocks: [[830, 490, 50], [895, 540, 55], [960, 590, 50], [165, 505, 32], [230, 600, 30], [240, 420, 28], [330, 640, 40]],
        spawn: [577, 745],
        exitY: 796,
        attendant: { role: 'steward', at: [440, 480], dir: 'down', gender: 'female', title: '집무실 시종장', line: '인사는 집무 책상에서, 증축은 오른쪽 설계 탁자에서 처리하십시오.' },
        stations: [
            { id: 'personnel', label: '인사 관리', icon: '🛡️', at: [576, 426], action: { kind: 'temple_tab', tab: 'personnel' }, hint: '기사단·집사·메이드를 임명합니다' },
            { id: 'facility', label: '시설 증축', icon: '🏗️', at: [756, 548], action: { kind: 'temple_tab', tab: 'facility' }, hint: '신전 시설을 증축합니다' }
        ]
    },
    reception_hall: {
        id: 'reception_hall',
        mapUrl: 'maps/area/temple_int_reception_hall.webp',
        title: '성전 대접견실',
        icon: '🕊️',
        floor: [[395, 408], [760, 408], [905, 440], [1000, 500], [1070, 560], [1040, 640], [960, 690], [740, 695], [670, 705], [660, 800], [490, 800], [480, 705], [400, 695], [200, 690], [110, 640], [80, 560], [160, 490], [270, 430]],
        blocks: [[200, 438, 34], [140, 520, 36], [950, 436, 34], [1015, 520, 36]],
        spawn: [577, 745],
        exitY: 796,
        attendant: { role: 'steward', at: [700, 470], dir: 'down', gender: 'female', title: '접견 총괄 시종장', line: '방문객 명단은 접수 책상에서 갱신하고 응대하십시오.' },
        stations: [
            { id: 'reception', label: '접견 명단', icon: '📋', at: [576, 430], action: { kind: 'temple_tab', tab: 'reception' }, hint: '방문객 명단을 갱신하고 응대합니다' }
        ]
    },
    foreign_pavilion: {
        id: 'foreign_pavilion',
        mapUrl: 'maps/area/temple_int_foreign_pavilion.webp',
        title: '신계 의전 · 외교 별궁',
        icon: '🌐',
        floor: [[470, 395], [690, 395], [790, 420], [900, 450], [990, 500], [1060, 545], [1050, 610], [990, 655], [880, 690], [750, 700], [670, 708], [660, 800], [500, 800], [490, 708], [400, 700], [290, 690], [170, 650], [100, 590], [90, 525], [160, 470], [260, 430], [360, 410]],
        blocks: [[197, 485, 38], [225, 430, 24], [150, 458, 24], [127, 498, 26], [175, 558, 26], [955, 490, 38], [925, 430, 24], [1000, 458, 24], [1022, 498, 26], [975, 558, 26]],
        spawn: [577, 745],
        exitY: 796,
        attendant: { role: 'envoy', at: [700, 456], dir: 'down', gender: 'female', title: '대외 의전 총괄', line: '세계 지도 탁자에서 외교 업무를 보시지요.' },
        stations: [
            { id: 'foreign', label: '외교 업무', icon: '🌐', at: [576, 428], action: { kind: 'temple_tab', tab: 'foreign_affairs' }, hint: '신계 관계를 관리합니다' }
        ]
    },
    divine_forge: {
        id: 'divine_forge',
        mapUrl: 'maps/area/temple_int_divine_forge.webp',
        title: '신성 대장간 · 보물고',
        icon: '⚒️',
        floor: [[460, 416], [735, 416], [850, 418], [960, 430], [1010, 480], [1030, 560], [1000, 620], [930, 665], [830, 690], [740, 700], [670, 708], [660, 800], [500, 800], [490, 708], [420, 700], [330, 690], [220, 650], [130, 590], [110, 520], [150, 460], [240, 425], [330, 418]],
        blocks: [[85, 520, 40], [125, 432, 34], [115, 610, 34], [1065, 525, 40], [1000, 432, 34], [1040, 605, 32]],
        spawn: [577, 745],
        exitY: 796,
        attendant: { role: 'smith', at: [700, 458], dir: 'down', gender: 'male', title: '성물 대장장이', line: '성물 장비는 화로 앞 모루에서 만듭니다.' },
        stations: [
            { id: 'forge', label: '성물 제작', icon: '⚒️', at: [576, 436], action: { kind: 'temple_tab', tab: 'equipment' }, hint: '신전 전용 성물 장비를 만들고 보급합니다 (성전 Lv.2)' }
        ]
    },
    elemental_shrine: {
        id: 'elemental_shrine',
        mapUrl: 'maps/area/temple_int_elemental_shrine.webp',
        title: '신력 속성 성소 · 각성 제단',
        icon: '✨',
        floor: [[490, 398], [665, 398], [760, 420], [900, 460], [1010, 500], [1075, 540], [1070, 610], [1010, 660], [900, 700], [760, 712], [670, 712], [660, 800], [500, 800], [490, 712], [400, 712], [270, 700], [150, 650], [85, 590], [90, 530], [170, 480], [280, 440], [400, 415]],
        blocks: [[205, 650, 48], [930, 645, 55]],
        spawn: [577, 745],
        exitY: 796,
        attendant: { role: 'researcher', at: [470, 450], dir: 'down', gender: 'female', title: '신력 연구관', line: '왼쪽은 속성 강화, 오른쪽은 신의 사자 각성의 제단입니다.' },
        stations: [
            { id: 'elemental', label: '신력 속성 강화', icon: '🌈', at: [282, 596], action: { kind: 'temple_tab', tab: 'divine_elemental_enhancement' }, hint: '신력 속성을 강화합니다 (성전 Lv.3)' },
            { id: 'awakening', label: '신의 사자 각성', icon: '🌟', at: [852, 598], action: { kind: 'awakening' }, hint: '각성의 제단에서 신의 사자로 각성합니다' }
        ]
    }
};

export const hasTempleInterior = (buildingId: string): boolean => !!TEMPLE_INTERIORS[buildingId];
