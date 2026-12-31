import { installMarkIcons } from '../services/markIcons';
import { mapRect, tiltMap, untiltMap } from '../services/mapTilt';
import { beltCamera, beltPick, drawBeltFront, drawBeltGround, standUp } from '../services/beltView';
import { getBlendBelt } from '../services/blendCity';
import { blinkJump, dashBoost, dashInput, drawWithDash } from '../services/canvasDash';
import { UnifiedCanvasDpad } from './UnifiedCanvasDpad';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { coverZoom, followCamera } from '../utils/canvasFit';
import { BLEND_ELLA } from '../services/blendEllaData';
import { findIllustratedSacred, findEllaSanctumMap, drawSacredOcclusion, drawSacredDepthOcclusion, type SacredDepthOcc, getIllustratedSacredUrl, isSacredPointBlocked, placeSacredNpc, snapSacredFree } from '../services/illustratedSacredMaps';
import { stepStroll, haltStroll, faceToward } from '../services/npcStroll';
import { drawFieldMonsterSheet, monsterScale } from '../services/monsterSheets';
import { guardianScaleOf, guardianStageOf } from '../services/guardianGrowth';
import { Character, Enemy, JobType, TemplePersonnel } from '../types';
import { isCanvasCovered } from '../services/perfMode';
import { CanvasCharacterHud } from './CanvasCharacterHud';
import { MapLoadingOverlay, useMapAssetsReady } from './MapLoadingOverlay';
import { drawCanvasNightOverlay } from '../utils/canvasNightOverlay';
import { isCanvasTouchMoveEnabled } from '../utils/canvasTouchMove';
import { drawPartyFollowers, PartyTrail, usePartyFollowers } from '../utils/canvasPartyFollowers';
import { useStandingEncounter } from './useRandomEncounter';
import { TEMPLE_MESSENGER_MAP, MAGYE_LEADERS } from '../constants';
import { DIVINE_REALM_BOSSES, getBossByLocation } from '../bossMonsters';
import { BASE_TILE_SIZE, resolveDecorationSpriteUrl } from '../services/baseTilemapEngine';
import {
    BuildingSpriteKind,
    CityCultureKey,
    getBuildingSpriteUrl,
    getCachedCityAssetImage,
    getCultureAssetUrl,
    getTerrainTileUrl,
    loadCityAssetImage,
    resolveCityCultureKey,
    TerrainTilePart
} from '../services/cityAssetManifest';
import {
    DIRECTION_ROW_MAP,
    drawFallbackChibiSprite,
    getCachedRpgSpriteImage,
    loadRpgSpriteImage,
    resolveEntityRpgSprite,
    resolveNpcRpgSprite,
    RpgSpriteGenderKey,
    SpriteDirection
} from '../services/rpgSpriteManifest';
import { calculateTempleMajesty } from '../templedefensesystem';
import TempleManagementModal, { TempleTab } from './TempleManagementModal';
import TempleReceptionModal from './TempleReceptionModal';
import DivineAwakeningModal from './DivineAwakeningModal';
import TempleInteriorCanvas from './TempleInteriorCanvas';
import { TEMPLE_INTERIORS, hasTempleInterior, TempleAttendantRole } from '../data/templeInteriors';
import {
    Compass,
    Crown,
    DoorOpen,
    Lock,
    MessageSquare,
    Sparkles,
    X
} from 'lucide-react';

const LEGACY_COLS = 140;
const LEGACY_ROWS = 110;
// 신의 거처(절대 신 엘라의 신전) 안쪽 맵: 일반 신전(60x48칸)보다 조금만 더 크게 (예전 140x110칸 좌표를 이 비율로 줄여 쓴다)
const ELLA_COLS = 72;
const ELLA_ROWS = 58;
// 그림(1280x1024) 위에서 직접 잰 걸을 수 있는 바닥. 이 밖(기둥·난간·물·나무·돔·성벽)은 막힌다
/** 신의 거처 그림의 가림: 물체 모양 마스크 + 물체별 밑단 높이(깊이 지도) */
const ELLA_DEPTH_OCC: SacredDepthOcc = {
    image: 'maps/sacred/temple_ella_sanctum.webp',
    occluderMask: 'maps/sacred/occ/temple_ella_sanctum.png',
    depthMap: 'maps/sacred/occ/temple_ella_sanctum_depth.png',
    cols: ELLA_COLS,
    rows: ELLA_ROWS
};
const ELLA_IMG_W = 1280;
const ELLA_IMG_H = 1024;
const ELLA_SPAWN: [number, number] = [34, 42];
const ELLA_STAIRS: Array<[number, number]> = [[598, 455], [650, 372], [715, 332], [795, 335], [800, 430], [750, 480], [680, 500], [620, 492]];
const ellaInPoly = (x: number, y: number, poly: Array<[number, number]>): boolean => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i];
        const [xj, yj] = poly[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
};
const ellaPointBlocked = (sx: number, sy: number): boolean => {
    // 막힘 먼저: 돔 본체와 아랫단 난간, 중앙 광장 가장자리의 촛불 받침
    if (sx >= 826 && sx <= 1040 && sy < 392) return true;
    for (const [cx, cy, r] of [[267, 603, 28], [943, 603, 28], [627, 787, 28]] as const) {
        if (Math.hypot(sx - cx, sy - cy) < r) return true;
    }
    // 중앙 원형 광장
    const ex = (sx - 607) / 335;
    const ey = (sy - 627) / 175;
    if (ex * ex + ey * ey <= 1) return false;
    // 돔이 있는 윗단 바닥 (왼쪽 탑 기둥 아래부터 오른쪽 나무 앞까지)
    if (sx >= 615 && sx <= 1075 && sy >= 315 && sy <= 436) return false;
    // 광장에서 윗단으로 오르는 왼쪽 큰 계단 (대각선 띠)
    if (ellaInPoly(sx, sy, ELLA_STAIRS)) return false;
    return true;
};
const TILE = BASE_TILE_SIZE; // 48px -> 6720 x 5280 px

const MESSENGER_JOBS = new Set<JobType>([
    JobType.SOLAR_MESSENGER,
    JobType.MOONLIGHT_MESSENGER,
    JobType.FIRE_MESSENGER,
    JobType.SEA_MESSENGER,
    JobType.ICE_MESSENGER,
    JobType.ELECTRIC_MESSENGER,
    JobType.GALE_MESSENGER,
    JobType.EARTH_MESSENGER,
    JobType.VOID_MESSENGER,
    JobType.RADIANT_MESSENGER,
    JobType.STEEL_MESSENGER,
    JobType.DARK_MESSENGER,
    JobType.NATURE_MESSENGER
]);

type TempleActionKind =
    | { kind: 'temple_tab'; tab: TempleTab; fullManagement?: boolean }
    | { kind: 'awakening' };

interface TempleBuilding {
    id: string;
    name: string;
    subtitle: string;
    tx: number;
    ty: number;
    w: number;
    h: number;
    doorTx: number;
    doorTy: number;
    accent: string;
    iconLabel: string;
    spriteKind: BuildingSpriteKind;
    action: TempleActionKind;
    extraActions?: { label: string; action: TempleActionKind }[];
}

interface TempleDeco {
    tx: number;
    ty: number;
    pack: string;
    part: string;
    scale?: number;
}

interface TempleNpc {
    id: string;
    name: string;
    role: string;
    tx: number;
    ty: number;
    homeTx: number;
    homeTy: number;
    dir: SpriteDirection;
    gender: RpgSpriteGenderKey;
    spriteUrl: string;
    monsterVisualUrl?: string;
    growthScale?: number;
    goal?: { x: number; y: number } | null;
    rest?: number;
    faceLeft?: boolean;
    bubbleTone?: 'praise' | 'hostile' | 'neutral';
    patrolRadius: number;
    reverenceLine: string;
    dialogue: string;
    action?: TempleActionKind;
    isGuardian?: boolean;
    // 런타임 순찰 상태 (플레이어가 다가오면 멈췄다가 같은 자리에서 이어 걷기)
    patrolPhase?: number;
    engaged?: boolean;
    walkFrame?: number;
    animT?: number;
}

interface TempleRpgCanvasProps {
    character: Character;
    region: string;
    nation: string;
    city: string;
    onExitToCity: () => void;
    onUpdateCharacter: (newChar: Character, logMsg: string) => void;
    onAction: (action: string) => void;
    onBattle?: (enemy: Enemy | Enemy[], type: string, source: string, targetCity?: string, targetNation?: string) => void;
}

const ELEMENTAL_TEMPLE_NPC_NAMES: Record<
    string,
    { priest: string; steward: string; envoy: string; smith: string; researcher: string; acolytes: [string, string] }
> = {
    shingye_sun: { priest: '태양 대사제 헬리오스', steward: '여명 시종장 아우로라', envoy: '태양 외교관 솔라리스', smith: '홍염 대장장이 이그니스', researcher: '일광 연구관 라온', acolytes: ['여명의 성녀', '태양의 시녀'] },
    shingye_moon: { priest: '월광 대사제 녹티스', steward: '은월 시종장 셀레네', envoy: '월영 외교관 루나', smith: '성월 대장장이 아르테', researcher: '초승 연구관 미라', acolytes: ['은월의 성녀', '별빛의 시녀'] },
    shingye_flame: { priest: '화염 대사제 이프리트', steward: '작열 시종장 플라메아', envoy: '불꽃 외교관 피닉스', smith: '용광 대장장이 볼칸', researcher: '열화 연구관 블레이즈', acolytes: ['성화의 성녀', '불꽃의 시녀'] },
    shingye_ocean: { priest: '해수 대사제 포세이아', steward: '파도 시종장 네레이드', envoy: '심해 외교관 마린', smith: '산호 대장장이 트리톤', researcher: '유수 연구관 아쿠아', acolytes: ['해류의 성녀', '물결의 시녀'] },
    shingye_ice: { priest: '빙결 대사제 보레아', steward: '설원 시종장 글라시아', envoy: '서리 외교관 프로스트', smith: '빙정 대장장이 크리오', researcher: '만년설 연구관 스노우', acolytes: ['빙설의 성녀', '서리의 시녀'] },
    shingye_thunder: { priest: '전격 대사제 라이진', steward: '뇌광 시종장 에레나', envoy: '섬광 외교관 볼트', smith: '천둥 대장장이 토르', researcher: '자전 연구관 아크', acolytes: ['뇌명의 성녀', '전광의 시녀'] },
    shingye_wind: { priest: '질풍 대사제 제피르', steward: '미풍 시종장 실피아', envoy: '창공 외교관 아네모', smith: '돌풍 대장장이 가일', researcher: '기류 연구관 스카이', acolytes: ['산들 성녀', '질풍의 시녀'] },
    shingye_earth: { priest: '지령 대사제 테라', steward: '대지 시종장 가이아', envoy: '암반 외교관 그란', smith: '거석 대장장이 아틀라스', researcher: '지맥 연구관 페트라', acolytes: ['대지의 성녀', '옥토의 시녀'] },
    shingye_steel: { priest: '강철 대사제 페룸', steward: '백금 시종장 크롬', envoy: '철벽 외교관 아이기스', smith: '신철 대장장이 헤파이스', researcher: '합금 연구관 티탄', acolytes: ['강철의 성녀', '백금의 시녀'] },
    shingye_flora: { priest: '초화 대사제 실바', steward: '신록 시종장 플로라', envoy: '화원 외교관 드라이아드', smith: '목령 대장장이 로즈', researcher: '생명 연구관 블룸', acolytes: ['화원의 성녀', '신록의 시녀'] },
    shingye_light: { priest: '광휘 대사제 세라핌', steward: '성광 시종장 루미에', envoy: '천광 외교관 아우리엘', smith: '광명 대장장이 루멘', researcher: '섬광 연구관 글로리', acolytes: ['찬양의 성녀', '빛의 시녀'] },
    shingye_abyss: { priest: '암연 대사제 에레보스', steward: '칠흑 시종장 닉스', envoy: '심연 외교관 움브라', smith: '흑요 대장장이 카론', researcher: '암영 연구관 셰도우', acolytes: ['암연의 성녀', '그림자 시녀'] },
    shingye_void: { priest: '무의 대사제 니힐', steward: '공허 시종장 아스트라', envoy: '허무 외교관 보이드', smith: '무형 대장장이 제로', researcher: '성운 연구관 에테르', acolytes: ['공허의 성녀', '별무리의 시녀'] },
    default: { priest: '대사제 세라핌', steward: '접견 시종장 루미에', envoy: '신계 외교관 아우리엘', smith: '성물 대장장이 볼칸', researcher: '신력 연구관 에테르', acolytes: ['찬양의 성녀', '빛의 시녀'] }
};

const ELLA_SANCTUM_BUILDINGS: TempleBuilding[] = [
    {
        id: 'ella_awakening_altar',
        name: '절대 신 각성의 제단',
        subtitle: '절대 신 엘라의 성소 · 신의 사자 각성',
        // 그림 속 돔(별자리 천체의)이 곧 각성의 제단: 돔 본체 칸을 건물 사각형으로 삼고 문은 아랫단 앞에 둔다
        tx: 47,
        ty: 11,
        w: 11,
        h: 10,
        doorTx: 52,
        doorTy: 22,
        accent: '#fde047',
        iconLabel: '✨',
        spriteKind: 'landmark',
        action: { kind: 'awakening' }
    }
];

const TEMPLE_BUILDINGS: TempleBuilding[] = [
    {
        id: 'grand_altar',
        name: '대신전 본전 · 신탁의 제단',
        subtitle: '신탁 선포 / 신력 권능 / 잠재력 해방 / 신의 권능',
        tx: 65,
        ty: 27,
        w: 10,
        h: 7,
        doorTx: 70,
        doorTy: 35,
        accent: '#fbbf24',
        iconLabel: '🏛️',
        spriteKind: 'landmark',
        action: { kind: 'temple_tab', tab: 'oracle' },
        extraActions: [
            { label: '신탁 선포', action: { kind: 'temple_tab', tab: 'oracle' } },
            { label: '신력 권능 축복', action: { kind: 'temple_tab', tab: 'divine_power' } },
            { label: '잠재력 해방', action: { kind: 'temple_tab', tab: 'potential_liberation' } },
            { label: '신의 권능', action: { kind: 'temple_tab', tab: 'god_power' } }
        ]
    },
    {
        id: 'guardian_sanctum',
        name: '수호수 성소',
        subtitle: '수호수 훈련 · 교감 · 강화',
        tx: 28,
        ty: 31,
        w: 8,
        h: 6,
        doorTx: 32,
        doorTy: 38,
        accent: '#34d399',
        iconLabel: '🦁',
        spriteKind: 'special_dungeon',
        action: { kind: 'temple_tab', tab: 'guardian' }
    },
    {
        id: 'knight_barracks',
        name: '성전 기사단 병영 · 집무실',
        subtitle: '기사단/집사/메이드 임명 · 신전 시설 증축',
        tx: 104,
        ty: 31,
        w: 8,
        h: 6,
        doorTx: 108,
        doorTy: 38,
        accent: '#60a5fa',
        iconLabel: '⚔️',
        spriteKind: 'special_base',
        action: { kind: 'temple_tab', tab: 'personnel' },
        extraActions: [
            { label: '인사 관리 (기사단/집사/메이드)', action: { kind: 'temple_tab', tab: 'personnel' } },
            { label: '신전 시설 증축', action: { kind: 'temple_tab', tab: 'facility' } }
        ]
    },
    {
        id: 'reception_hall',
        name: '성전 대접견실',
        subtitle: '방문자 접견 · 신도 탄원',
        tx: 30,
        ty: 67,
        w: 8,
        h: 6,
        doorTx: 34,
        doorTy: 74,
        accent: '#f472b6',
        iconLabel: '🕊️',
        spriteKind: 'house',
        action: { kind: 'temple_tab', tab: 'reception' }
    },
    {
        id: 'foreign_pavilion',
        name: '신계 의전 · 외교관',
        subtitle: '외교 업무 · 신계 관계 관리',
        tx: 102,
        ty: 67,
        w: 8,
        h: 6,
        doorTx: 106,
        doorTy: 74,
        accent: '#38bdf8',
        iconLabel: '🌐',
        spriteKind: 'special_elf',
        action: { kind: 'temple_tab', tab: 'foreign_affairs' }
    },
    {
        id: 'divine_forge',
        name: '신성 대장간 · 보물고',
        subtitle: '신전 전용 성물 장비 제작·보급 (Lv.2+)',
        tx: 43,
        ty: 85,
        w: 7,
        h: 5,
        doorTx: 46,
        doorTy: 91,
        accent: '#fb923c',
        iconLabel: '⚒️',
        spriteKind: 'shop',
        action: { kind: 'temple_tab', tab: 'equipment' }
    },
    {
        id: 'elemental_shrine',
        name: '신력 속성 성소 · 각성 제단',
        subtitle: '신력 속성 강화 · 신의 사자 각성',
        tx: 90,
        ty: 85,
        w: 7,
        h: 5,
        doorTx: 93,
        doorTy: 91,
        accent: '#c084fc',
        iconLabel: '✨',
        spriteKind: 'landmark',
        action: { kind: 'temple_tab', tab: 'divine_elemental_enhancement' },
        extraActions: [
            { label: '신력 속성 강화', action: { kind: 'temple_tab', tab: 'divine_elemental_enhancement' } },
            { label: '신의 사자 각성', action: { kind: 'awakening' } }
        ]
    }
];

const buildTempleDecorations = (): TempleDeco[] => {
    const decos: TempleDeco[] = [
        { tx: 70, ty: 60, pack: 'culture', part: 'fountain', scale: 3.4 },
        { tx: 70, ty: 38, pack: 'fantasy', part: 'rune_pad', scale: 2.2 },
        { tx: 63, ty: 35, pack: 'fantasy', part: 'obelisk', scale: 1.7 },
        { tx: 77, ty: 35, pack: 'fantasy', part: 'obelisk', scale: 1.7 },
        { tx: 63, ty: 54, pack: 'fantasy', part: 'crystal', scale: 1.5 },
        { tx: 77, ty: 54, pack: 'fantasy', part: 'crystal', scale: 1.5 },
        { tx: 63, ty: 66, pack: 'fantasy', part: 'crystal', scale: 1.5 },
        { tx: 77, ty: 66, pack: 'fantasy', part: 'crystal', scale: 1.5 }
    ];
    // 참배길 가로등 + 신성수 + 깃발 열주
    for (let ty = 42; ty <= 98; ty += 7) {
        if (Math.abs(ty - 60) <= 5 || Math.abs(ty - 74) <= 3 || Math.abs(ty - 92) <= 3) continue;
        decos.push({ tx: 66, ty, pack: 'culture', part: 'lamp', scale: 1.3 });
        decos.push({ tx: 74, ty, pack: 'culture', part: 'lamp', scale: 1.3 });
        decos.push({ tx: 64, ty, pack: 'culture', part: 'tree', scale: 1.7 });
        decos.push({ tx: 76, ty, pack: 'culture', part: 'tree', scale: 1.7 });
        decos.push({ tx: 67, ty: ty + 3, pack: 'fantasy', part: 'banner', scale: 1.25 });
        decos.push({ tx: 73, ty: ty + 3, pack: 'fantasy', part: 'banner', scale: 1.25 });
    }
    // 정원 화단 & 신성수
    for (let tx = 14; tx <= 126; tx += 12) {
        if (Math.abs(tx - 70) < 10) continue;
        decos.push({ tx, ty: 22, pack: 'culture', part: 'tree', scale: 1.8 });
        decos.push({ tx, ty: 50, pack: 'nature', part: 'flowerbed', scale: 1.4 });
        decos.push({ tx, ty: 80, pack: 'nature', part: 'flowerbed', scale: 1.4 });
        decos.push({ tx, ty: 100, pack: 'culture', part: 'tree', scale: 1.8 });
    }
    return decos;
};

const TEMPLE_DECOS = buildTempleDecorations();
const EMPTY_TEMPLE_PERSONNEL: TemplePersonnel = { knightIds: [], butlerIds: [], maidIds: [] };
const EMPTY_TEMPLE_VISITORS: NonNullable<NonNullable<Character['base']>['templeVisitors']>[string] = [];

const TempleRpgCanvas: React.FC<TempleRpgCanvasProps> = ({
    character,
    region,
    nation,
    city,
    onExitToCity,
    onUpdateCharacter,
    onAction,
    onBattle
}) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const minimapRef = useRef<HTMLCanvasElement | null>(null);
    const scaledImgCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
    const minimapBgCacheRef = useRef<HTMLCanvasElement | null>(null);

    const [activeTempleTab, setActiveTempleTab] = useState<TempleTab | null>(null);
    const [templeModalFullMode, setTempleModalFullMode] = useState(false);
    const [isAwakeningOpen, setIsAwakeningOpen] = useState(false);
    // 건물 안쪽 맵이 열려 있으면 그 건물 id (대신전 본전·수호수 성소·병영 등)
    const [interiorId, setInteriorId] = useState<string | null>(null);
    const [isReceptionModalOpen, setIsReceptionModalOpen] = useState(false);
    const [selectedBuildingMenu, setSelectedBuildingMenu] = useState<TempleBuilding | null>(null);
    const [selectedNpc, setSelectedNpc] = useState<TempleNpc | null>(null);
    const [authAlert, setAuthAlert] = useState<string | null>(null);
    const [nearbyBuilding, setNearbyBuilding] = useState<TempleBuilding | null>(null);
    const [nearbyNpc, setNearbyNpc] = useState<TempleNpc | null>(null);
    const prevNearBIdRef = useRef<string | null>(null);
    const prevNearNIdRef = useRef<string | null>(null);

    const cultureKey: CityCultureKey = useMemo(
        () => resolveCityCultureKey(region, nation, city),
        [region, nation, city]
    );

    const templeKey = `${nation}_${city || 'Default'}`;
    const templeLevel = character.base?.facilityLevels?.[`temple_size_${templeKey}`] || 1;
    const majestyValue = useMemo(() => calculateTempleMajesty(character, templeKey), [character, templeKey]);

    const allComps = useMemo(
        () => [...character.companions, ...(character.inactiveCompanions || [])],
        [character.companions, character.inactiveCompanions]
    );
    const isEllaSanctum = city === '신의 거처';
    const templeNpcNames = ELEMENTAL_TEMPLE_NPC_NAMES[cultureKey] || ELEMENTAL_TEMPLE_NPC_NAMES.default;
    // 그림 맵(신계 도시별 신전 일러스트): 없으면 예전 타일 맵 그대로
    const illus = useMemo(() => (isEllaSanctum ? findEllaSanctumMap() : findIllustratedSacred('temple', cultureKey)), [isEllaSanctum, cultureKey]);
    const COLS = illus ? illus.cols : isEllaSanctum ? ELLA_COLS : LEGACY_COLS;
    const ROWS = illus ? illus.rows : isEllaSanctum ? ELLA_ROWS : LEGACY_ROWS;
    const illusUrl = useMemo(() => {
        if (!illus && !isEllaSanctum) return null;
        const base = (((import.meta as any).env?.BASE_URL as string) || '/').replace(/\/?$/, '/');
        return illus ? getIllustratedSacredUrl(illus) : `${base}maps/sacred/temple_ella_sanctum.webp`;
    }, [illus, isEllaSanctum]);
    const illusImgRef = useRef<HTMLImageElement | null>(null);
    useEffect(() => {
        illusImgRef.current = null;
        if (!illusUrl) return;
        let mounted = true;
        loadCityAssetImage(illusUrl).then(img => {
            if (mounted && img) illusImgRef.current = img;
        });
        return () => {
            mounted = false;
        };
    }, [illusUrl]);
    const beltBaseUrl = useMemo(() => {
        if (!illus?.belt) return null;
        const base = (((import.meta as any).env?.BASE_URL as string) || '/').replace(/\/?$/, '/');
        return `${base}${illus.belt.base}`;
    }, [illus]);
    useEffect(() => { if (beltBaseUrl) loadCityAssetImage(beltBaseUrl); }, [beltBaseUrl]);
    const isMapImageReady = useMapAssetsReady(illusUrl ? (beltBaseUrl ? [illusUrl, beltBaseUrl] : [illusUrl]) : []);
    /** 벨트 그림이 준비되면 그 정보와 카메라 (없으면 null → 평면 그림) */
    const beltViewOf = (canvas: HTMLCanvasElement) => {
        const belt = illus?.belt;
        if (!belt || !beltBaseUrl) return null;
        const map = getBlendBelt(illusImgRef.current, getCachedCityAssetImage(beltBaseUrl), belt.rise, COLS * TILE, ROWS * TILE);
        if (!map) return null;
        const p = playerRef.current;
        const zoom = belt.zoom * (canvas.width < 640 ? 0.62 : 1);
        // 성소는 거대한 동상이 보이도록 캐릭터를 화면 아래쪽에 두고 위를 더 본다
        const lift = isEllaSanctum ? (canvas.height / (zoom * 0.6)) * 0.2 : 0;
        return { map, cam: beltCamera(map, p.x, p.y - lift, canvas.width, canvas.height, COLS * TILE, ROWS * TILE, 'sky', zoom) };
    };
    const activeBuildings = useMemo(() => {
        const list = isEllaSanctum ? ELLA_SANCTUM_BUILDINGS : TEMPLE_BUILDINGS;
        if (!illus) return list;
        return list.map(b => {
            const sp = illus.buildings[b.id];
            return sp ? { ...b, tx: sp.tx, ty: sp.ty, w: sp.w, h: sp.h, doorTx: sp.doorTx, doorTy: sp.doorTy } : b;
        });
    }, [isEllaSanctum, illus]);
    const requiredMessengerJob = TEMPLE_MESSENGER_MAP[city || ''];
    const activeMessenger = useMemo(() => {
        if (!requiredMessengerJob) return null;
        if (character.job === requiredMessengerJob) return character;
        return allComps.find(c => c.job === requiredMessengerJob) || null;
    }, [character, allComps, requiredMessengerJob]);

    const hasTempleAuth = isEllaSanctum
        ? (MESSENGER_JOBS.has(character.job) || !!character.isGodDefeated)
        : !!activeMessenger;
    const isPlayerTempleOwner = isEllaSanctum
        ? MESSENGER_JOBS.has(character.job)
        : (!!requiredMessengerJob && character.job === requiredMessengerJob);
    const isMagyeEnemy = !isPlayerTempleOwner && !activeMessenger && (MAGYE_LEADERS.includes(character.job) || (character.race || '').includes('마족'));
    const praisedTarget = isPlayerTempleOwner
        ? `${character.name} 사자님`
        : activeMessenger
            ? `${activeMessenger.name} 사자님`
            : null;
    const bubbleTone: 'praise' | 'hostile' | 'neutral' = praisedTarget ? 'praise' : isMagyeEnemy ? 'hostile' : 'neutral';
    const honorificTitle = isPlayerTempleOwner ? `${character.name} 사자님` : `${character.name}님`;

    const divineBoss = DIVINE_REALM_BOSSES[nation]?.[city || '태양의 사자의 성전'];
    const guardianBoss = divineBoss || getBossByLocation(nation, city || '태양의 사자의 성전');

    const playerSprite = useMemo(
        () => resolveEntityRpgSprite(character, region, nation),
        [character, region, nation]
    );

    const partyFollowers = usePartyFollowers(character.companions, region, nation);
    const partyFollowersRef = useRef(partyFollowers);
    partyFollowersRef.current = partyFollowers;
    const partyTrailRef = useRef(new PartyTrail());

    // 데이터가 없을 때도 같은 객체를 쓴다 (매 렌더마다 새로 만들면 NPC 목록이 다시 만들어져 NPC가 처음 자리로 순간이동한다)
    const personnel: TemplePersonnel = character.base?.templePersonnel?.[templeKey] || EMPTY_TEMPLE_PERSONNEL;

    const visitors = character.base?.templeVisitors?.[templeKey] || EMPTY_TEMPLE_VISITORS;

    const npcs = useMemo<TempleNpc[]>(() => {
        const list: TempleNpc[] = [];
        const elemNames = ELEMENTAL_TEMPLE_NPC_NAMES[cultureKey] || ELEMENTAL_TEMPLE_NPC_NAMES.default;

        // 절대 신 엘라의 신전('신의 거처'): 통치권 얘기 없이 절대신 찬양 NPC만 배치 (신 처단 시 텅 빈 공간)
        if (isEllaSanctum) {
            if (character.isGodDefeated) return [];
            const ellaPraiseList: Array<[string, string, string, number, number, RpgSpriteGenderKey]> = [
                ['ella_priest_1', '엘라 대사제 아우렐리온', '절대 신전 수석 사제', 52, 23.5, 'male'],
                ['ella_priest_2', '엘라의 성녀 세레스티아', '영원의 성녀', 48.5, 23.5, 'female'],
                ['ella_priest_3', '성광의 대천사 가브리엘', '엘라 근위 천사', 57, 23.5, 'male'],
                ['ella_guard_1', '절대 신전 수호기사', '신전 근위 기사', 25, 43, 'male'],
                ['ella_guard_2', '절대 신전 수호기사', '신전 근위 기사', 44, 43, 'male'],
                ['ella_guard_3', '성역 수호천사', '신전 수호 천사', 23.5, 29.5, 'female'],
                ['ella_guard_4', '성역 수호천사', '신전 수호 천사', 45, 29.5, 'female'],
                ['ella_pilgrim_1', '찬양의 성녀', '엘라 찬양 성녀', 18.5, 36, 'female'],
                ['ella_pilgrim_2', '빛의 사제', '엘라 신전 사제', 49.5, 36, 'male'],
                ['ella_pilgrim_3', '신계의 순례자', '신계 순례자', 22.5, 40.5, 'male'],
                ['ella_pilgrim_4', '신계의 순례자', '신계 순례자', 46.5, 39.5, 'female'],
                ['ella_pilgrim_5', '찬양대원', '성가 찬양대원', 34, 39, 'female']
            ];
            ellaPraiseList.forEach(([id, name, role, tx, ty, g], idx) => {
                const spr = resolveNpcRpgSprite({ id, name, role, gender: g }, '신계', nation);
                const lines = [
                    '절대 신 엘라님의 무한한 은총이 온 세상에 깃들기를!',
                    '태초의 창조주 엘라님의 영원한 빛을 찬양합니다!',
                    '이 성스러운 땅은 오직 절대 신 엘라님의 성역입니다.'
                ];
                const [etx, ety] = illus ? BLEND_ELLA.npc[id] : [tx, ty];
                list.push({
                    id,
                    name,
                    role,
                    tx: etx,
                    ty: ety,
                    homeTx: etx,
                    homeTy: ety,
                    dir: 'down',
                    gender: g,
                    spriteUrl: spr.url,
                    bubbleTone: 'praise',
                    patrolRadius: 1,
                    reverenceLine: lines[idx % lines.length],
                    dialogue: '절대 신 엘라님의 뜻 아래 모든 차원이 조화를 이루고 있습니다. 각성의 제단에서 신의 축복을 마주하십시오.'
                });
            });
            return list;
        }

        const targetLabel = praisedTarget || `${requiredMessengerJob || '이 성전'}님`;
        const doorNear = (bid: string, dx: number, dy: number): [number, number] | null => {
            const sp = illus?.buildings[bid];
            return sp ? [sp.doorTx + dx, sp.doorTy + dy] : null;
        };
        // 새 맵 좌표로 직접 정한 자리 (없으면 예전 좌표를 비율로 옮김)
        const npcSpot: Record<string, [number, number] | null> = illus ? {
            temple_guardian_avatar: doorNear('guardian_sanctum', 2.5, 0.6),
            temple_reception_steward: doorNear('reception_hall', 2.8, 0.8),
            temple_foreign_envoy: doorNear('foreign_pavilion', -2.8, 0.8)
        } : {};
        const placeNpc = (id: string, tx: number, ty: number): [number, number] => {
            if (!illus) return [tx, ty];
            const own = npcSpot[id];
            return own ? snapSacredFree(illus, TILE, own[0], own[1]) : placeSacredNpc(illus, TILE, tx, ty);
        };
        const addUnit = (
            id: string,
            name: string,
            role: string,
            tx: number,
            ty: number,
            gender: RpgSpriteGenderKey,
            reverenceLine: string,
            dialogue: string,
            action?: TempleActionKind,
            isGuardian = false,
            monsterVisualUrl?: string,
            growthScale = 1
        ) => {
            const spr = resolveNpcRpgSprite({ id, name, role, gender }, '신계', nation);
            const finalLine =
                bubbleTone === 'hostile'
                    ? `⚔️ 감히 마계의 자가 신성한 성전에 발을 들이느냐!`
                    : bubbleTone === 'neutral'
                        ? `이곳은 ${requiredMessengerJob || '절대 신 엘라'}의 성역입니다.`
                        : reverenceLine;
            const finalDialogue =
                bubbleTone === 'hostile'
                    ? `당장 물러가라! ${isEllaSanctum ? '절대 신 엘라의 성전' : city}은 마계의 자가 발을 들일 곳이 아니다!`
                    : bubbleTone === 'neutral'
                        ? `이곳은 ${requiredMessengerJob || '절대 신 엘라'}의 성역입니다. 해당 직책을 지닌 분만 관리할 수 있습니다.`
                        : dialogue;
            const [ptx, pty] = placeNpc(id, tx, ty);
            list.push({
                id,
                name,
                role,
                tx: ptx,
                ty: pty,
                homeTx: ptx,
                homeTy: pty,
                dir: 'down',
                gender,
                spriteUrl: spr.url,
                monsterVisualUrl,
                growthScale,
                bubbleTone,
                patrolRadius: isGuardian ? 1.4 : 2.2,
                reverenceLine: finalLine,
                dialogue: finalDialogue,
                action,
                isGuardian
            });
        };

        addUnit(
            'temple_high_priest',
            elemNames.priest,
            '성전 총괄 대사제',
            70,
            39,
            'male',
            `위대하신 ${targetLabel}, 성전의 모든 권능이 기다립니다!`,
            `${targetLabel}, 오늘도 찬란한 성광이 성전을 감싸고 있습니다. 성전 관리 본부 전체 업무를 보시겠습니까?`,
            { kind: 'temple_tab', tab: 'guardian', fullManagement: true }
        );
        addUnit(
            'temple_guardian_avatar',
            guardianBoss.name,
            '성전 수호수',
            32,
            40,
            'male',
            `크르릉... ${targetLabel}께 경의를 표합니다.`,
            `${targetLabel}의 기운이 온 성역에 가득합니다. 수호수 성소에서 저를 단련하실 수 있습니다.`,
            { kind: 'temple_tab', tab: 'guardian' },
            true,
            guardianBoss.visualUrl,
            guardianScaleOf(guardianStageOf((character.base?.guardianData as any)?.[`_${nation}`]))
        );
        addUnit(
            'temple_reception_steward',
            elemNames.steward,
            '대접견실 총괄',
            34,
            76,
            'female',
            `${targetLabel}, 수많은 순례자가 알현을 청하고 있습니다!`,
            `${targetLabel}의 명성을 듣고 찾아온 방문객들을 접견실에서 맞이하시겠습니까?`,
            { kind: 'temple_tab', tab: 'reception' }
        );
        addUnit(
            'temple_foreign_envoy',
            elemNames.envoy,
            '대외 의전 총괄',
            106,
            76,
            'female',
            `${targetLabel}, 타 성전 및 국가의 사절이 대기 중입니다.`,
            `${targetLabel}의 외교적 결단에 신계의 판도가 움직입니다.`,
            { kind: 'temple_tab', tab: 'foreign_affairs' }
        );

        // 성전 접견실 명단 갱신 방문객 NPC 실제 배치
        visitors.slice(0, 8).forEach((v, idx) => {
            let vtx = 30 + (idx % 4) * 2.2;
            let vty = 77.5 + Math.floor(idx / 4) * 2.2;
            const rd = doorNear('reception_hall', -1.5 + (idx % 4) * 2.2, 2.4 + Math.floor(idx / 4) * 2.2);
            if (rd) npcSpot[`visitor_${v.id}`] = rd;
            addUnit(
                `visitor_${v.id}`,
                v.name,
                `접견객 (${v.classType || v.originName || '방문자'})`,
                vtx,
                vty,
                v.gender === '여성' ? 'female' : 'male',
                `${targetLabel}을(를) 뵙고자 먼 길을 찾아왔습니다!`,
                v.visitReason || `${targetLabel}께 청원할 일이 있어 접견실에 머물고 있습니다.`,
                { kind: 'temple_tab', tab: 'reception' }
            );
        });

        const knightSpawns = [
            [67, 52], [73, 52], [105, 41], [111, 41], [67, 74], [73, 74]
        ];
        personnel.knightIds.slice(0, 6).forEach((kid, idx) => {
            const comp = allComps.find(c => c.id === kid);
            if (!comp) return;
            const [sx, sy] = knightSpawns[idx % knightSpawns.length];
            addUnit(
                `knight_${comp.id}`,
                comp.name,
                '임명 성전기사',
                sx,
                sy,
                comp.gender === '여성' ? 'female' : 'male',
                `충성! ${honorificTitle}의 검이 되겠습니다!`,
                `${honorificTitle}, 성전 방어 및 순찰에 이상 없습니다!`,
                { kind: 'temple_tab', tab: 'personnel' }
            );
        });

        const staffSpawns = [
            [66, 62], [74, 62], [46, 93], [93, 93]
        ];
        [...personnel.butlerIds, ...personnel.maidIds].slice(0, 4).forEach((sid, idx) => {
            const comp = allComps.find(c => c.id === sid);
            if (!comp) return;
            const [sx, sy] = staffSpawns[idx % staffSpawns.length];
            addUnit(
                `staff_${comp.id}`,
                comp.name,
                personnel.butlerIds.includes(sid) ? '신전 집사' : '신전 메이드',
                sx,
                sy,
                comp.gender === '여성' ? 'female' : 'male',
                `${honorificTitle}, 정성을 다해 보필하겠습니다!`,
                `${honorificTitle}의 성전이 날로 번영하고 있습니다.`,
                { kind: 'temple_tab', tab: 'facility' }
            );
        });

        const defaultGuards: Array<[string, string, number, number, RpgSpriteGenderKey]> = [
            ['guard_1', '성전 근위기사', illus?.belt ? 66.6 : 66, 95, 'male'],
            ['guard_2', '성전 근위기사', illus?.belt ? 70.8 : 74, 95, 'male'],
            ['guard_3', '성전 수호병', 66, 44, 'male'],
            ['guard_4', '성전 수호병', 74, 44, 'male'],
            ['acolyte_1', elemNames.acolytes[0], 58, 56, 'female'],
            ['acolyte_2', elemNames.acolytes[1], 82, 56, 'female'],
            ['smith_npc', elemNames.smith, 46, 93, 'male'],
            ['element_npc', elemNames.researcher, 93, 93, 'female']
        ];
        defaultGuards.forEach(([id, role, gx, gy, g]) => {
            addUnit(
                id,
                role,
                '신전 소속',
                gx,
                gy,
                g,
                `${honorificTitle}의 위엄에 경배드립니다!`,
                `온 신계가 ${honorificTitle}의 성스러운 행보를 우러러보고 있습니다.`
            );
        });

        return list;
    }, [nation, city, cultureKey, isEllaSanctum, character.isGodDefeated, requiredMessengerJob, praisedTarget, bubbleTone, guardianBoss.name, guardianBoss.visualUrl, character.base?.guardianData, visitors, personnel.knightIds, personnel.butlerIds, personnel.maidIds, allComps, illus]);

    const npcRuntimeRef = useRef<TempleNpc[]>([]);
    const prevNpcTempleKeyRef = useRef<string>(templeKey);
    useEffect(() => {
        const sameTemple = prevNpcTempleKeyRef.current === templeKey;
        prevNpcTempleKeyRef.current = templeKey;
        const prevMap = sameTemple ? new Map(npcRuntimeRef.current.map(p => [p.id, p])) : new Map<string, TempleNpc>();

        npcRuntimeRef.current = npcs.map((n, idx) => {
            const prev = prevMap.get(n.id);
            if (prev && Math.hypot(prev.homeTx - n.homeTx, prev.homeTy - n.homeTy) < 0.5) {
                return {
                    ...prev,
                    ...n,
                    tx: prev.tx,
                    ty: prev.ty,
                    dir: prev.dir,
                    patrolPhase: prev.patrolPhase,
                    walkFrame: prev.walkFrame,
                    animT: prev.animT,
                    engaged: prev.engaged
                };
            }
            // 순찰 궤도의 시작점에 바로 세워서 첫 프레임에 튀지 않게
            return {
                ...n,
                tx: n.homeTx + Math.cos(idx * 1.7) * (n.patrolRadius * 0.45),
                ty: n.homeTy + Math.sin(idx * 1.7 * 0.7) * (n.patrolRadius * 0.35),
                patrolPhase: 0,
                walkFrame: 1,
                animT: 0,
                engaged: false
            };
        });
    }, [npcs, templeKey]);

    const playerRef = useRef({
        x: (illus ? illus.spawn[0] : isEllaSanctum ? ELLA_SPAWN[0] : 70) * TILE + TILE / 2,
        y: (illus ? illus.spawn[1] : isEllaSanctum ? ELLA_SPAWN[1] : 98) * TILE + TILE / 2,
        dir: 'up' as SpriteDirection,
        walkFrame: 1,
        animTimer: 0,
        targetX: null as number | null,
        targetY: null as number | null
    });
    const keysRef = useRef<Set<string>>(new Set());
    const dpadVectorRef = useRef({ vx: 0, vy: 0 });

    // 우연한 만남: 성전 뜰에 방문자·동창 같은 인연이 서 있는 날이 있다 (신의 거처는 제외)
    const encounterPos = useMemo(() => {
        if (!illus || isEllaSanctum) return null;
        const sx = illus.spawn[0] + 0.5;
        const sy = illus.spawn[1] + 0.5;
        for (const [dx, dy] of [[3, -2], [-3, -2], [4, 0], [-4, 0], [0, -4], [3, 2], [-3, 2]]) {
            const px = (sx + dx) * TILE;
            const py = (sy + dy) * TILE;
            if (!isSacredPointBlocked(illus, TILE, px, py)) return { x: px, y: py };
        }
        return null;
    }, [illus, isEllaSanctum]);
    const encounter = useStandingEncounter({
        character,
        place: encounterPos ? 'temple' : null,
        region,
        nation,
        city,
        onUpdateCharacter,
        onBattle: onBattle ? (enemy, type, source) => onBattle(enemy, type, source) : undefined,
        pos: encounterPos,
        reach: TILE * 1.7
    });
    const encounterRef = useRef(encounter);
    encounterRef.current = encounter;
    const [nearEncounter, setNearEncounter] = useState(false);

    const modalOpenRef = useRef(false);
    const hasOverlayOpen = !!(activeTempleTab || isAwakeningOpen || interiorId || isReceptionModalOpen || selectedBuildingMenu || selectedNpc || authAlert || encounter.modal);
    useEffect(() => {
        modalOpenRef.current = hasOverlayOpen;
        if (hasOverlayOpen) {
            keysRef.current.clear();
            playerRef.current.targetX = null;
            playerRef.current.targetY = null;
        }
    }, [hasOverlayOpen]);

    // 에셋 일괄 사전 로드 (스프라이트와 지형/건물/조경 분리 로드)
    useEffect(() => {
        if (playerSprite.url) loadRpgSpriteImage(playerSprite.url);
        npcs.forEach(n => {
            if (n.spriteUrl) loadRpgSpriteImage(n.spriteUrl);
        });
        const assetUrls = new Set<string>([
            ...(guardianBoss.visualUrl ? [guardianBoss.visualUrl] : []),
            ...(['ground', 'road', 'plaza', 'royal_road', 'wall', 'water'] as TerrainTilePart[]).map(p => getTerrainTileUrl(cultureKey, p)),
            ...TEMPLE_BUILDINGS.map(b => getBuildingSpriteUrl(cultureKey, b.spriteKind)),
            ...TEMPLE_DECOS.map(d => resolveDecorationSpriteUrl(cultureKey, d.pack, d.part))
        ]);
        assetUrls.forEach(u => {
            if (u) loadCityAssetImage(u);
        });
    }, [playerSprite.url, npcs, cultureKey]);

    const drawScaledImg = (
        ctx: CanvasRenderingContext2D,
        img: HTMLImageElement,
        cacheKey: string,
        dx: number,
        dy: number,
        dw: number,
        dh: number
    ) => {
        const w = Math.max(1, Math.round(dw));
        const h = Math.max(1, Math.round(dh));
        const key = `${cacheKey}|${w}x${h}`;
        let cached = scaledImgCacheRef.current.get(key);
        if (!cached) {
            cached = document.createElement('canvas');
            cached.width = w;
            cached.height = h;
            const cctx = cached.getContext('2d');
            if (cctx) {
                cctx.imageSmoothingEnabled = true;
                cctx.imageSmoothingQuality = 'medium';
                cctx.drawImage(img, 0, 0, w, h);
            }
            if (scaledImgCacheRef.current.size > 160) scaledImgCacheRef.current.clear();
            scaledImgCacheRef.current.set(key, cached);
        }
        ctx.drawImage(cached, Math.round(dx), Math.round(dy));
    };

    const getTempleActionLockReason = useCallback((action: TempleActionKind): string | null => {
        if (action.kind !== 'temple_tab') return null;
        if (action.tab === 'equipment' && templeLevel < 2) {
            return `성전 집무실 Lv.2 이상 업그레이드 후 이용할 수 있습니다. (현재 Lv.${templeLevel})`;
        }
        if (
            (action.tab === 'divine_power' ||
                action.tab === 'divine_elemental_enhancement' ||
                action.tab === 'potential_liberation') &&
            templeLevel < 3
        ) {
            return `성전 집무실 Lv.3 달성 후 이용할 수 있습니다. (현재 Lv.${templeLevel})`;
        }
        if (action.tab === 'god_power' && !character.isGodDefeated) {
            return '태초의 신을 처단한 후 해금되는 권능입니다.';
        }
        if (action.tab === 'oracle' && character.isGodDefeated) {
            return '태초의 신이 소멸하여 더 이상 신탁을 수령할 수 없습니다.';
        }
        return null;
    }, [templeLevel, character.isGodDefeated]);

    const triggerAction = useCallback((action: TempleActionKind) => {
        if (isEllaSanctum && action.kind === 'awakening') {
            setIsAwakeningOpen(true);
            return;
        }
        if (!hasTempleAuth) {
            setAuthAlert(
                `이 성전은 [신의 사자] 직업을 보유한 본인 또는 담당 동료가 있어야 관리할 수 있습니다.\n(현재: 관람 모드 — 건물과 경외 NPC만 둘러볼 수 있습니다.)`
            );
            return;
        }
        const lockReason = getTempleActionLockReason(action);
        if (lockReason) {
            setAuthAlert(lockReason);
            return;
        }
        if (action.kind === 'awakening') setIsAwakeningOpen(true);
        else if (action.tab === 'reception' && !action.fullManagement) setIsReceptionModalOpen(true);
        else {
            setTempleModalFullMode(Boolean(action.fullManagement));
            setActiveTempleTab(action.tab);
        }
    }, [isEllaSanctum, hasTempleAuth, getTempleActionLockReason]);

    // 건물에 들어간다: 안쪽 맵이 있는 건물은 그 방으로, 없으면 예전처럼 바로 관리 창으로
    const enterBuilding = useCallback((b: TempleBuilding) => {
        // 신의 거처(엘라 성소)를 뺀 모든 신전 시설은 해당 [신의 사자] 본인 또는 담당 동료만 들어갈 수 있다
        if (!isEllaSanctum && !hasTempleAuth) {
            setAuthAlert(
                `이 시설은 [${requiredMessengerJob || '신의 사자'}] 직업을 보유한 본인 또는 담당 동료만 들어갈 수 있습니다.\n(현재: 관람 모드 — 성전 안뜰과 경외 NPC만 둘러볼 수 있습니다.)`
            );
            return;
        }
        if (!isEllaSanctum && hasTempleInterior(b.id)) {
            setInteriorId(b.id);
            return;
        }
        if (b.extraActions && b.extraActions.length > 0) setSelectedBuildingMenu(b);
        else triggerAction(b.action);
    }, [isEllaSanctum, hasTempleAuth, requiredMessengerJob, triggerAction]);

    const interactNearest = useCallback(() => {
        const p = playerRef.current;
        if (encounterRef.current.isNear(p.x, p.y)) {
            encounterRef.current.open();
            return;
        }
        let bestB: TempleBuilding | null = null;
        let bestBD = TILE * 3.0;
        for (const b of activeBuildings) {
            const d = Math.hypot(p.x - (b.doorTx * TILE + TILE / 2), p.y - (b.doorTy * TILE + TILE / 2));
            if (d < bestBD) {
                bestBD = d;
                bestB = b;
            }
        }
        if (bestB) {
            enterBuilding(bestB);
            return;
        }
        let bestN: TempleNpc | null = null;
        let bestND = TILE * 2.2;
        for (const n of npcRuntimeRef.current) {
            const d = Math.hypot(p.x - (n.tx * TILE + TILE / 2), p.y - (n.ty * TILE + TILE / 2));
            if (d < bestND) {
                bestND = d;
                bestN = n;
            }
        }
        if (bestN) setSelectedNpc(bestN);
    }, [enterBuilding]);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (modalOpenRef.current) return;
            const k = e.key.toLowerCase();
            if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
                e.preventDefault();
                // 안쪽 방에서 누르고 있던 키가 나오자마자 이어서 걸어가지 않게, 이 화면에서 시작한 키 입력만 받는다
                if (e.repeat && !keysRef.current.has(k)) return;
                keysRef.current.add(k);
                playerRef.current.targetX = null;
                playerRef.current.targetY = null;
            } else if (k === ' ' || k === 'enter') {
                e.preventDefault();
                interactNearest();
            }
        };
        const onKeyUp = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
        };
    }, [interactNearest]);

    // 건물 문 앞에 서는 자리(px). 그림 맵은 측정한 문 앞 자리가 이미 바닥 위라서 그대로 쓰고, 막힌 칸이면 가까운 빈 칸으로 민다.
    // (예전 타일 맵만 문 한 칸 아래)
    const doorStandPoint = (b: TempleBuilding): [number, number] => {
        if (illus) {
            const [sx, sy] = snapSacredFree(illus, TILE, Math.floor(b.doorTx), Math.floor(b.doorTy));
            return [(sx + 0.5) * TILE, (sy + 0.5) * TILE];
        }
        return [b.doorTx * TILE + TILE / 2, (b.doorTy + 1) * TILE + TILE / 2];
    };

    const placePlayerAtDoor = (b: TempleBuilding) => {
        const [px, py] = doorStandPoint(b);
        const p = playerRef.current;
        p.x = px;
        p.y = py;
        p.dir = 'down';
        p.targetX = null;
        p.targetY = null;
        keysRef.current.clear();
    };

    const warpToZone = (b: TempleBuilding) => {
        placePlayerAtDoor(b);
        playerRef.current.dir = 'up';
    };

    const isBlocked = (wx: number, wy: number) => {
        if (illus) return isSacredPointBlocked(illus, TILE, wx, wy);
        const tx = Math.floor(wx / TILE);
        const ty = Math.floor(wy / TILE);
        if (tx < 3 || tx >= COLS - 3 || ty < 4 || ty >= ROWS - 3) return true;
        if (isEllaSanctum && !illus) {
            return ellaPointBlocked((wx / (COLS * TILE)) * ELLA_IMG_W, (wy / (ROWS * TILE)) * ELLA_IMG_H);
        }
        if (Math.hypot(tx - 70, ty - 60) < 2.2) return true;
        for (const b of activeBuildings) {
            if (tx >= b.tx && tx < b.tx + b.w && ty >= b.ty && ty < b.ty + b.h) return true;
        }
        return false;
    };

    useEffect(() => {
        let rafId = 0;
        let lastTs = performance.now();

        const particles = Array.from({ length: 48 }, (_, i) => ({
            x: ((i * 7919) % (COLS * TILE)),
            y: ((i * 4129) % (ROWS * TILE)),
            speed: 16 + (i % 5) * 5,
            r: 2 + (i % 2)
        }));

        const loop = (now: number) => {
            // 창에 완전히 가려진 동안은 다시 그리지 않는다
            if (isCanvasCovered(canvasRef.current)) {
                rafId = requestAnimationFrame(loop);
                return;
            }
            const dt = Math.min(0.05, (now - lastTs) / 1000);
            lastTs = now;

            const canvas = canvasRef.current;
            if (canvas) {
                if (canvas.width !== canvas.clientWidth || canvas.height !== canvas.clientHeight) {
                    canvas.width = canvas.clientWidth;
                    canvas.height = canvas.clientHeight;
                }
                const ctx = canvas.getContext('2d');
                if (ctx) installMarkIcons(ctx);
                if (ctx) {
                    const p = playerRef.current;
                    const isNearEnc = encounterRef.current.isNear(p.x, p.y);
                    setNearEncounter(prev => (prev === isNearEnc ? prev : isNearEnc));
                    const speed = (illus?.belt ? 210 : 340) * dashBoost();
                    let dx = 0;
                    let dy = 0;
                    if (!modalOpenRef.current) {
                        const ks = keysRef.current;
                        if (ks.has('w') || ks.has('arrowup')) dy -= 1;
                        if (ks.has('s') || ks.has('arrowdown')) dy += 1;
                        if (ks.has('a') || ks.has('arrowleft')) dx -= 1;
                        if (ks.has('d') || ks.has('arrowright')) dx += 1;
                        const pad = dpadVectorRef.current;
                        if (pad.vx !== 0 || pad.vy !== 0) {
                            dx = pad.vx;
                            dy = pad.vy;
                            p.targetX = null;
                            p.targetY = null;
                        }
                        ({ vx: dx, vy: dy } = dashInput(dx, dy, p.targetX !== null));
                        blinkJump(p, dx, dy, isBlocked);
                        if (dx === 0 && dy === 0 && p.targetX !== null && p.targetY !== null) {
                            const tdx = p.targetX - p.x;
                            const tdy = p.targetY - p.y;
                            const dist = Math.hypot(tdx, tdy);
                            if (dist < 10) {
                                p.targetX = null;
                                p.targetY = null;
                            } else {
                                dx = tdx / dist;
                                dy = tdy / dist;
                            }
                        }
                    }

                    if (dx !== 0 || dy !== 0) {
                        const len = Math.hypot(dx, dy);
                        dx /= len;
                        dy /= len;
                        // 어떤 이유로든 막힌 칸 안에 서 있으면 가까운 빈 칸으로 빼 준다 (끼임 방지)
                        if (illus && isBlocked(p.x, p.y)) {
                            const [fx, fy] = snapSacredFree(illus, TILE, Math.floor(p.x / TILE), Math.floor(p.y / TILE));
                            p.x = (fx + 0.5) * TILE;
                            p.y = (fy + 0.5) * TILE;
                        }
                        const nx = p.x + dx * speed * dt;
                        const ny = p.y + dy * speed * dt;
                        if (!isBlocked(nx, p.y)) p.x = nx;
                        if (!isBlocked(p.x, ny)) p.y = ny;
                        p.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
                        p.animTimer += dt;
                        if (p.animTimer > 0.14) {
                            p.animTimer = 0;
                            p.walkFrame = (p.walkFrame + 1) % 3;
                        }
                    } else {
                        p.walkFrame = 1;
                    }

                    let nearB: TempleBuilding | null = null;
                    let nearBD = TILE * 3.0;
                    for (const b of activeBuildings) {
                        const d = Math.hypot(p.x - (b.doorTx * TILE + TILE / 2), p.y - (b.doorTy * TILE + TILE / 2));
                        if (d < nearBD) {
                            nearBD = d;
                            nearB = b;
                        }
                    }
                    if (prevNearBIdRef.current !== (nearB?.id || null)) {
                        prevNearBIdRef.current = nearB?.id || null;
                        setNearbyBuilding(nearB);
                    }

                    let nearN: TempleNpc | null = null;
                    let nearND = TILE * 2.2;
                    npcRuntimeRef.current.forEach((n, idx) => {
                        const nx = n.tx * TILE + TILE / 2;
                        const ny = n.ty * TILE + TILE / 2;
                        const distToP = Math.hypot(p.x - nx, p.y - ny);
                        // 멈춤/재출발 거리를 다르게 둬서 경계에서 덜덜 떨지 않게
                        n.engaged = n.engaged ? distToP < TILE * 4.6 : distToP < TILE * 3.6;
                        if (n.engaged) {
                            haltStroll(n);
                            faceToward(n, p.x - nx, p.y - ny);
                        } else {
                            stepStroll(n, dt, (tx, ty) => isBlocked((tx + 0.5) * TILE, (ty + 0.5) * TILE));
                        }
                        if (distToP < nearND) {
                            nearND = distToP;
                            nearN = n;
                        }
                    });
                    if (prevNearNIdRef.current !== (nearN?.id || null)) {
                        prevNearNIdRef.current = nearN?.id || null;
                        setNearbyNpc(nearN);
                    }

                    // 화면 꽉 채우기: 맵이 화면보다 작으면 키운다
                    const view = beltViewOf(canvas);
                    const flat = view ? view.cam.flat : 1;
                    const fz = view ? view.cam.fz : coverZoom(canvas.width, canvas.height, COLS * TILE, ROWS * TILE);
                    const cam = view ? view.cam : followCamera(p.x, p.y, canvas.width, canvas.height, COLS * TILE, ROWS * TILE, fz);
                    if (view) untiltMap(canvas);
                    else tiltMap(canvas, (p.x - cam.x) * fz);
                    // 눕힌 바닥에서는 인물을 세워 그리고, 그림에 맞춰 조금 줄인다
                    const charScale = view ? 0.52 : 1;
                    const standChar = (x: number, footY: number, draw: () => void) => standUp(ctx, flat, x, footY, () => {
                        ctx.save();
                        ctx.translate(x, footY);
                        ctx.scale(charScale, charScale);
                        ctx.translate(-x, -footY);
                        draw();
                        ctx.restore();
                    });
                    const camX = cam.x;
                    const camY = cam.y;
                    const visW = cam.visW;
                    const visH = cam.visH;

                    ctx.clearRect(0, 0, canvas.width, canvas.height);
                    ctx.save();
                    ctx.scale(fz, fz * flat);
                    ctx.translate(-camX, -camY);

                    // 0. 그림 맵: 통짜 일러스트 한 장 (불러오는 동안은 어두운 바탕)
                    const illusImgNow = (illus || isEllaSanctum) ? illusImgRef.current : null;
                    if (view) {
                        drawBeltGround(ctx, view.map, COLS * TILE, parseInt((character.currentTime || '08:00').split(':')[0], 10) || 8);
                    } else if (illus || isEllaSanctum) {
                        ctx.fillStyle = '#070b16';
                        ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
                        if (illusImgNow) ctx.drawImage(illusImgNow, 0, 0, COLS * TILE, ROWS * TILE);
                    }

                    // 1. 기존 신계 지형 타일 텍스처로 고속 렌더링
                    const groundImg = getCachedCityAssetImage(getTerrainTileUrl(cultureKey, 'ground'));
                    const roadImg = getCachedCityAssetImage(getTerrainTileUrl(cultureKey, 'road'));
                    const plazaImg = getCachedCityAssetImage(getTerrainTileUrl(cultureKey, 'plaza'));
                    const royalImg = getCachedCityAssetImage(getTerrainTileUrl(cultureKey, 'royal_road'));
                    const wallImg = getCachedCityAssetImage(getTerrainTileUrl(cultureKey, 'wall'));
                    const waterImg = getCachedCityAssetImage(getTerrainTileUrl(cultureKey, 'water'));

                    const startTx = Math.max(0, Math.floor(camX / TILE) - 1);
                    const endTx = Math.min(COLS - 1, Math.ceil((camX + visW) / TILE) + 1);
                    const startTy = Math.max(0, Math.floor(camY / TILE) - 1);
                    const endTy = Math.min(ROWS - 1, Math.ceil((camY + visH) / TILE) + 1);

                    for (let ty = startTy; !illus && !illusImgNow && ty <= endTy; ty++) {
                        for (let tx = startTx; tx <= endTx; tx++) {
                            const x = tx * TILE;
                            const y = ty * TILE;
                            const isBorder = tx < 3 || tx >= COLS - 3 || ty < 4 || ty >= ROWS - 3;
                            // 중앙 대로: 가운데 한 줄만 카펫, 양옆은 돌길 (카펫 타일을 5줄 이어 깔면 줄무늬처럼 보임)
                            const isAvenue = tx >= 68 && tx <= 72 && ty >= 34 && ty <= 104;
                            const isRoyal = isAvenue && tx === 70;
                            const isCrossRoad =
                                isAvenue ||
                                (ty >= 36 && ty <= 40 && tx >= 32 && tx <= 108) ||
                                (ty >= 72 && ty <= 76 && tx >= 34 && tx <= 106) ||
                                (ty >= 90 && ty <= 94 && tx >= 46 && tx <= 94);
                            const isPlaza = Math.hypot(tx - 70, ty - 60) < 9 || Math.hypot(tx - 70, ty - 38) < 7;
                            const isWaterRing = Math.hypot(tx - 70, ty - 60) >= 9 && Math.hypot(tx - 70, ty - 60) < 11 && Math.abs(tx - 70) > 2 && Math.abs(ty - 60) > 2;

                            if (isBorder) {
                                if (wallImg && wallImg.complete && wallImg.naturalWidth > 0) drawScaledImg(ctx, wallImg, `wall_${cultureKey}`, x, y, TILE, TILE);
                                else { ctx.fillStyle = '#334155'; ctx.fillRect(x, y, TILE, TILE); }
                            } else if (isWaterRing) {
                                if (waterImg && waterImg.complete && waterImg.naturalWidth > 0) drawScaledImg(ctx, waterImg, `water_${cultureKey}`, x, y, TILE, TILE);
                                else { ctx.fillStyle = '#0284c7'; ctx.fillRect(x, y, TILE, TILE); }
                            } else if (isRoyal) {
                                if (royalImg && royalImg.complete && royalImg.naturalWidth > 0) drawScaledImg(ctx, royalImg, `royal_${cultureKey}`, x, y, TILE, TILE);
                                else { ctx.fillStyle = '#fde68a'; ctx.fillRect(x, y, TILE, TILE); }
                            } else if (isPlaza) {
                                if (plazaImg && plazaImg.complete && plazaImg.naturalWidth > 0) drawScaledImg(ctx, plazaImg, `plaza_${cultureKey}`, x, y, TILE, TILE);
                                else { ctx.fillStyle = '#fef3c7'; ctx.fillRect(x, y, TILE, TILE); }
                            } else if (isCrossRoad) {
                                if (roadImg && roadImg.complete && roadImg.naturalWidth > 0) drawScaledImg(ctx, roadImg, `road_${cultureKey}`, x, y, TILE, TILE);
                                else { ctx.fillStyle = '#e2e8f0'; ctx.fillRect(x, y, TILE, TILE); }
                            } else {
                                if (groundImg && groundImg.complete && groundImg.naturalWidth > 0) drawScaledImg(ctx, groundImg, `ground_${cultureKey}`, x, y, TILE, TILE);
                                else { ctx.fillStyle = '#14532d'; ctx.fillRect(x, y, TILE, TILE); }
                            }
                        }
                    }

                    // 2. 조경/성물 오브젝트 렌더링
                    (illus || isEllaSanctum ? [] as TempleDeco[] : TEMPLE_DECOS).forEach(d => {
                        const dx = d.tx * TILE;
                        const dy = d.ty * TILE;
                        if (dx < camX - 180 || dx > camX + visW + 180 || dy < camY - 180 || dy > camY + visH + 180) return;
                        const url = resolveDecorationSpriteUrl(cultureKey, d.pack, d.part);
                        const img = getCachedCityAssetImage(url);
                        const sc = d.scale || 1.2;
                        const dw = TILE * sc;
                        const dh = TILE * sc;
                        if (img && img.complete && img.naturalWidth > 0) {
                            drawScaledImg(ctx, img, `deco_${url}`, dx + TILE / 2 - dw / 2, dy + TILE - dh, dw, dh);
                        }
                    });

                    // 3. 웅장한 신전 건물 (절대 신 엘라의 신전은 각성의 제단만 배치)
                    activeBuildings.forEach(b => {
                        const bx = b.tx * TILE;
                        const by = b.ty * TILE;
                        const bw = b.w * TILE;
                        const bh = b.h * TILE;
                        if (bx + bw < camX - 120 || bx > camX + visW + 120 || by + bh < camY - 120 || by > camY + visH + 120) return;

                        if (!illus && !isEllaSanctum) {
                        // 대리석 기단
                        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
                        ctx.fillRect(bx + 8, by + bh - 14, bw - 16, 20);

                        const bUrl = getBuildingSpriteUrl(cultureKey, b.spriteKind);
                        const bImg = getCachedCityAssetImage(bUrl);
                        if (bImg && bImg.complete && bImg.naturalWidth > 0) {
                            drawScaledImg(ctx, bImg, `bld_${bUrl}`, bx - 12, by - 24, bw + 24, bh + 28);
                        } else {
                            ctx.fillStyle = '#f8fafc';
                            ctx.fillRect(bx, by, bw, bh);
                            ctx.strokeStyle = b.accent;
                            ctx.lineWidth = 3;
                            ctx.strokeRect(bx, by, bw, bh);
                        }
                        }

                        if (view) return;
                        ctx.font = 'bold 13px sans-serif';
                        const label = `${b.iconLabel} ${b.name}`;
                        const tw = ctx.measureText(label).width + 22;
                        // 그림 맵은 지붕 위쪽이 이미 하늘이라 이름표를 건물 사각형 안쪽 윗부분에 둔다
                        const labY = illus || isEllaSanctum ? by + bh * 0.62 : by - 36;
                        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
                        ctx.fillRect(bx + bw / 2 - tw / 2, labY, tw, 24);
                        ctx.strokeStyle = b.accent;
                        ctx.lineWidth = 1.6;
                        ctx.strokeRect(bx + bw / 2 - tw / 2, labY, tw, 24);
                        ctx.fillStyle = '#fef3c7';
                        ctx.textAlign = 'center';
                        ctx.fillText(label, bx + bw / 2, labY + 17);
                    });

                    // 벨트 그림에서는 이름표·말풍선이 앞 기둥에 잘리지 않게 가림을 그린 뒤에 그린다
                    const tagQueue: (() => void)[] = [];

                    // 4. NPC 및 경외 말풍선 (CityRpgCanvas 방식의 정확한 naturalWidth 체크)
                    npcRuntimeRef.current.forEach(n => {
                        const nx = n.tx * TILE + TILE / 2;
                        const ny = n.ty * TILE + TILE / 2;
                        if (nx < camX - 90 || nx > camX + visW + 90 || ny < camY - 90 || ny > camY + visH + 90) return;

                        const mImg = n.monsterVisualUrl ? getCachedCityAssetImage(n.monsterVisualUrl) : null;
                        // 수호수는 사람보다 훨씬 커야 하므로 기본 크기를 키우고 몸집(체급)을 곱한다
                        const growth = n.growthScale || 1;
                        const guardSize = Math.min(520, 150 * growth * monsterScale({ name: n.name, level: 100 }));
                        standChar(nx, ny + 18, () => {
                        if (n.monsterVisualUrl && drawFieldMonsterSheet(ctx, n.monsterVisualUrl, { name: n.name, level: 100 }, nx, ny, ny + 24, 150 * growth, !!n.faceLeft)) {
                            // 그림자는 띠 그림에 가려지지 않게 발밑에만 옅게
                            ctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
                            ctx.beginPath();
                            ctx.ellipse(nx, ny + 22, guardSize * 0.3, 11, 0, 0, Math.PI * 2);
                            ctx.fill();
                        } else if (mImg && mImg.complete && mImg.naturalWidth > 0) {
                            ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
                            ctx.beginPath();
                            ctx.ellipse(nx, ny + 22, 52, 14, 0, 0, Math.PI * 2);
                            ctx.fill();
                            drawScaledImg(ctx, mImg, `guardian_${n.monsterVisualUrl}`, nx - 72 * growth, ny - 24 - 96 * growth, 144 * growth, 144 * growth);
                        } else {
                            const spr = getCachedRpgSpriteImage(n.spriteUrl);
                            const drawSize = n.isGuardian ? 64 : 48;
                            if (spr && spr.complete && spr.naturalWidth > 0) {
                                ctx.fillStyle = 'rgba(0,0,0,0.32)';
                                ctx.beginPath();
                                ctx.ellipse(nx, ny + 18, 13, 5, 0, 0, Math.PI * 2);
                                ctx.fill();
                                const cellW = spr.naturalWidth / 3;
                                const cellH = spr.naturalHeight / 4;
                                const row = DIRECTION_ROW_MAP[n.dir] ?? 0;
                                const col = Math.max(0, Math.min(2, n.walkFrame ?? 1));
                                ctx.drawImage(spr, col * cellW, row * cellH, cellW, cellH, nx - drawSize / 2, ny - drawSize / 2 - 4, drawSize, drawSize);
                            } else {
                                drawFallbackChibiSprite(ctx, nx, ny + 18, drawSize, n.dir, 1, 'shingye', n.gender);
                            }
                        }

                        const tags = () => {
                        ctx.font = 'bold 11px sans-serif';
                        ctx.textAlign = 'center';
                        const ntw = ctx.measureText(n.name).width + 12;
                        ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
                        ctx.fillRect(nx - ntw / 2, ny + 22, ntw, 16);
                        ctx.fillStyle = n.isGuardian ? '#6ee7b7' : '#fde68a';
                        ctx.fillText(n.name, nx, ny + 34);

                        const distToP = Math.hypot(p.x - nx, p.y - ny);
                        if (distToP < TILE * 3.8) {
                            const prefix = n.bubbleTone === 'hostile' ? '⚔️ ' : n.bubbleTone === 'neutral' ? '💬 ' : '👑 ';
                            const bubble = `${prefix}${n.reverenceLine}`;
                            ctx.font = 'bold 11px sans-serif';
                            const btw = ctx.measureText(bubble).width + 18;
                            ctx.fillStyle = n.bubbleTone === 'hostile' ? 'rgba(127, 29, 29, 0.94)' : n.bubbleTone === 'neutral' ? 'rgba(15, 23, 42, 0.92)' : 'rgba(30, 27, 75, 0.94)';
                            const bubbleTop = n.monsterVisualUrl ? ny - Math.max(54, guardSize - 2) : ny - 54;
                            ctx.fillRect(nx - btw / 2, bubbleTop, btw, 22);
                            ctx.strokeStyle = n.bubbleTone === 'hostile' ? '#ef4444' : n.bubbleTone === 'neutral' ? '#64748b' : '#fbbf24';
                            ctx.lineWidth = 1.4;
                            ctx.strokeRect(nx - btw / 2, bubbleTop, btw, 22);
                            ctx.fillStyle = n.bubbleTone === 'hostile' ? '#fee2e2' : '#fef3c7';
                            ctx.fillText(bubble, nx, bubbleTop + 15);
                        }
                        };
                        if (view) tagQueue.push(() => standChar(nx, ny + 18, tags));
                        else tags();
                        });
                    });

                    if (view && encounterPos) standChar(encounterPos.x, encounterPos.y + 18, () => encounterRef.current.draw(ctx));
                    else encounterRef.current.draw(ctx);

                    // 5. 플레이어 렌더링 (동료는 뒤따라 걷는다)
                    partyTrailRef.current.update(p.x, p.y, p.dir);
                    drawPartyFollowers(ctx, partyFollowersRef.current, partyTrailRef.current, { dx: -24, dy: -28, w: 48, h: 48, shadowDy: 18, nameDy: 22, fallbackFootDy: 18, stand: standChar });
                    const pspr = getCachedRpgSpriteImage(playerSprite.url);
                    standChar(p.x, p.y + 18, () => {
                    if (pspr && pspr.complete && pspr.naturalWidth > 0) {
                        ctx.fillStyle = 'rgba(0,0,0,0.36)';
                        ctx.beginPath();
                        ctx.ellipse(p.x, p.y + 18, 13, 5, 0, 0, Math.PI * 2);
                        ctx.fill();
                        const cellW = pspr.naturalWidth / 3;
                        const cellH = pspr.naturalHeight / 4;
                        const row = DIRECTION_ROW_MAP[p.dir] ?? 0;
                        const col = Math.max(0, Math.min(2, p.walkFrame));
                        drawWithDash(ctx, p.x, p.y + 18, () => ctx.drawImage(pspr, col * cellW, row * cellH, cellW, cellH, p.x - 24, p.y - 28, 48, 48));
                    } else {
                        drawWithDash(ctx, p.x, p.y + 18, () => drawFallbackChibiSprite(ctx, p.x, p.y + 18, 46, p.dir, p.walkFrame, 'shingye', playerSprite.genderKey));
                    }
                    });

                    // 5-1. 건물·석상·기둥·나무 뒤로 지나가는 캐릭터는 그 부분을 그림으로 다시 덮어 가린다
                    if (view) {
                        const feet: { x: number; y: number; ghost?: boolean }[] = npcRuntimeRef.current.map(n => ({ x: n.tx * TILE + TILE / 2, y: n.ty * TILE + TILE / 2 + 18 }));
                        feet.push({ x: p.x, y: p.y + 18, ghost: true });
                        drawBeltFront(ctx, view.map, COLS * TILE, feet);
                    } else if (illus && illusImgNow) {
                        const feetList = [{ x: p.x, y: p.y + 18 }];
                        npcRuntimeRef.current.forEach(n => feetList.push({ x: n.tx * TILE + TILE / 2, y: n.ty * TILE + TILE / 2 + 18 }));
                        const hiddenNow = drawSacredOcclusion(ctx, illusImgNow, illus, TILE, feetList);
                        // 가려진 플레이어는 어디 있는지 알 수 있게 흐릿한 윤곽으로 다시 그린다 (도시 맵과 같은 방식)
                        if (hiddenNow && pspr && pspr.complete && pspr.naturalWidth > 0) {
                            ctx.save();
                            ctx.globalAlpha = 0.45;
                            ctx.drawImage(pspr, Math.max(0, Math.min(2, p.walkFrame)) * (pspr.naturalWidth / 3), (DIRECTION_ROW_MAP[p.dir] ?? 0) * (pspr.naturalHeight / 4), pspr.naturalWidth / 3, pspr.naturalHeight / 4, p.x - 24, p.y - 28, 48, 48);
                            ctx.restore();
                        }
                    }

                    // 5-2. 신의 거처: 물체마다 밑단 높이(깊이 지도)를 보고, 발보다 앞에 있는 난간·기둥·나무만 다시 덮는다
                    if (isEllaSanctum && !illus && illusImgNow) {
                        const feetList = [{ x: p.x, y: p.y + 18 }];
                        npcRuntimeRef.current.forEach(n => feetList.push({ x: n.tx * TILE + TILE / 2, y: n.ty * TILE + TILE / 2 + 18 }));
                        const hiddenNow = drawSacredDepthOcclusion(ctx, illusImgNow, ELLA_DEPTH_OCC, TILE, feetList);
                        if (hiddenNow && pspr && pspr.complete && pspr.naturalWidth > 0) {
                            ctx.save();
                            ctx.globalAlpha = 0.45;
                            ctx.drawImage(pspr, Math.max(0, Math.min(2, p.walkFrame)) * (pspr.naturalWidth / 3), (DIRECTION_ROW_MAP[p.dir] ?? 0) * (pspr.naturalHeight / 4), pspr.naturalWidth / 3, pspr.naturalHeight / 4, p.x - 24, p.y - 28, 48, 48);
                            ctx.restore();
                        }
                    }

                    standChar(p.x, p.y + 18, () => {
                        ctx.font = 'bold 12px sans-serif';
                        ctx.textAlign = 'center';
                        const ptw = ctx.measureText(character.name).width + 14;
                        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
                        ctx.fillRect(p.x - ptw / 2, p.y + 22, ptw, 17);
                        ctx.fillStyle = '#fde047';
                        ctx.fillText(character.name, p.x, p.y + 35);
                    });
                    tagQueue.forEach(draw => draw());
                    if (view) activeBuildings.forEach(b => {
                        const cx = (b.tx + b.w / 2) * TILE, foot = (b.ty + b.h) * TILE;
                        const ls = Math.min(1, 1.5 / fz), up = b.id === 'grand_altar' ? 64 : 44;
                        standUp(ctx, flat, cx, foot, () => {
                            ctx.save();
                            ctx.translate(cx, foot - up);
                            ctx.scale(ls, ls);
                            ctx.font = 'bold 13px sans-serif';
                            ctx.textAlign = 'center';
                            const label = `${b.iconLabel} ${b.name}`;
                            const tw = ctx.measureText(label).width + 22;
                            ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
                            ctx.fillRect(-tw / 2, 0, tw, 24);
                            ctx.strokeStyle = b.accent;
                            ctx.lineWidth = 1.6;
                            ctx.strokeRect(-tw / 2, 0, tw, 24);
                            ctx.fillStyle = '#fef3c7';
                            ctx.fillText(label, 0, 17);
                            ctx.restore();
                        });
                    });

                    // 6. 상승하는 금빛 성광 파티클
                    particles.forEach(pt => {
                        pt.y -= pt.speed * dt;
                        if (pt.y < 0) pt.y = ROWS * TILE;
                        if (pt.x >= camX && pt.x <= camX + visW && pt.y >= camY && pt.y <= camY + visH) {
                            ctx.fillStyle = 'rgba(253, 224, 71, 0.55)';
                            ctx.beginPath();
                            ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
                            ctx.fill();
                        }
                    });

                    drawCanvasNightOverlay(ctx, camX, camY, visW, visH, character.currentTime, {
                        playerLight: { x: p.x, y: p.y - 6, radius: 105 }
                    });
                    ctx.restore();

                    // 7. 우상단 미니맵 (배경 오프스크린 캐시로 무렉 처리)
                    const mm = minimapRef.current;
                    if (mm) {
                        const mctx = mm.getContext('2d');
                        if (mctx) {
                            if (!minimapBgCacheRef.current && (!illus || illusImgRef.current)) {
                                const bg = document.createElement('canvas');
                                bg.width = mm.width;
                                bg.height = mm.height;
                                const bctx = bg.getContext('2d');
                                if (bctx) {
                                    const sx = mm.width / COLS;
                                    const sy = mm.height / ROWS;
                                    bctx.fillStyle = '#0f172a';
                                    bctx.fillRect(0, 0, mm.width, mm.height);
                                    if (illus && illusImgRef.current) {
                                        bctx.drawImage(illusImgRef.current, 0, 0, mm.width, mm.height);
                                    } else {
                                        bctx.fillStyle = '#14532d';
                                        bctx.fillRect(3 * sx, 4 * sy, (COLS - 6) * sx, (ROWS - 7) * sy);
                                        bctx.fillStyle = '#fde68a';
                                        bctx.fillRect(68 * sx, 34 * sy, 5 * sx, 70 * sy);
                                        bctx.fillRect(32 * sx, 36 * sy, 76 * sx, 5 * sy);
                                        bctx.fillRect(34 * sx, 72 * sy, 72 * sx, 5 * sy);
                                        activeBuildings.forEach(b => {
                                            bctx.fillStyle = b.accent;
                                            bctx.fillRect(b.tx * sx, b.ty * sy, b.w * sx, b.h * sy);
                                        });
                                    }
                                }
                                minimapBgCacheRef.current = bg;
                            }
                            if (minimapBgCacheRef.current) mctx.drawImage(minimapBgCacheRef.current, 0, 0);
                            const sx = mm.width / COLS;
                            const sy = mm.height / ROWS;
                            mctx.fillStyle = '#ffffff';
                            mctx.beginPath();
                            const dotY = view ? ((p.y * view.cam.flat) / (COLS * TILE / view.map.w) + view.map.rise) / view.map.outH * mm.height : (p.y / TILE) * sy;
                            mctx.arc((p.x / TILE) * sx, dotY, 3.5, 0, Math.PI * 2);
                            mctx.fill();
                        }
                    }
                }
            }
            rafId = requestAnimationFrame(loop);
        };
        rafId = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(rafId);
    }, [playerSprite.url, honorificTitle, cultureKey, activeBuildings, illus]);

    const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (modalOpenRef.current) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = mapRect(canvas, e);
        const p = playerRef.current;
        const view = beltViewOf(canvas);
        const fz = view ? view.cam.fz : coverZoom(canvas.width, canvas.height, COLS * TILE, ROWS * TILE);
        const cam = view ? view.cam : followCamera(p.x, p.y, canvas.width, canvas.height, COLS * TILE, ROWS * TILE, fz);
        const pick = view ? beltPick(view.cam, e.clientX - rect.left, e.clientY - rect.top, COLS * TILE) : null;
        const wx = pick ? pick.wx : (e.clientX - rect.left) / fz + cam.x;
        const wy = pick ? pick.gy : (e.clientY - rect.top) / fz + cam.y;
        // 벨트 그림에서는 서 있는 건물의 벽·지붕을 눌러도 밑단으로 그 건물을 찾는다
        const hy = pick?.base != null ? pick.base - 4 : wy;

        for (const b of activeBuildings) {
            if (wx >= b.tx * TILE && wx <= (b.tx + b.w) * TILE && hy >= b.ty * TILE && hy <= (b.ty + b.h) * TILE) {
                const d = Math.hypot(p.x - (b.doorTx * TILE + TILE / 2), p.y - (b.doorTy * TILE + TILE / 2));
                if (d < TILE * 4.5) {
                    enterBuilding(b);
                    return;
                }
                if (!isCanvasTouchMoveEnabled()) return;
                p.targetX = b.doorTx * TILE + TILE / 2;
                p.targetY = (b.doorTy + 1) * TILE + TILE / 2;
                return;
            }
        }
        for (const n of npcRuntimeRef.current) {
            const nx = n.tx * TILE + TILE / 2;
            const ny = n.ty * TILE + TILE / 2;
            if (Math.hypot(wx - nx, wy - ny) < TILE * 0.9) {
                setSelectedNpc(n);
                return;
            }
        }
        if (!isCanvasTouchMoveEnabled()) return;
        p.targetX = wx;
        p.targetY = wy;
    };

    return (
        <div className="relative w-full h-full bg-[#070b16] overflow-hidden select-none">
            <MapLoadingOverlay visible={!isMapImageReady} label="신계 성역 불러오는 중..." />
            <canvas
                ref={canvasRef}
                onClick={handleCanvasClick}
                className="w-full h-full block cursor-pointer"
            />

            {nearEncounter && encounter.present && !hasOverlayOpen && (
                <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-30">
                    <button
                        type="button"
                        onClick={() => encounter.open()}
                        className="px-4 py-2 rounded-xl bg-purple-950/95 hover:bg-purple-900 text-purple-100 text-xs font-black border-2 border-purple-400 shadow-2xl cursor-pointer"
                    >
                        ✨ {encounter.name}와(과) 이야기하기 [Space]
                    </button>
                </div>
            )}

            {/* 상단 HUD */}
            <UnifiedCanvasDpad dpadVectorRef={dpadVectorRef} onInteract={interactNearest} />
            <div className="absolute top-[52px] left-3 z-20 flex flex-col gap-1.5 pointer-events-none">
                <CanvasCharacterHud character={character} />
                <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
                <div className="bg-[#070b16]/90 border border-amber-500/50 rounded-xl px-3.5 py-2 shadow-xl flex items-center gap-3">
                    <Crown size={18} className="text-amber-400" />
                    <div>
                        <div className="text-xs font-black text-amber-200">{isEllaSanctum ? '절대 신 엘라의 신전' : (city || '신의 사자의 성전')}</div>
                        {!isEllaSanctum && (
                            <div className="text-[10px] text-slate-400">
                                신전 Lv.{templeLevel} · 위엄도 {majestyValue.toLocaleString()} · {region}
                            </div>
                        )}
                    </div>
                    {!isEllaSanctum && (
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${hasTempleAuth ? 'bg-amber-950/80 border-amber-400 text-amber-300' : 'bg-[#0c1324] border-amber-200/25 text-slate-400'}`}>
                            {hasTempleAuth ? '👑 성전 통치권 보유' : '👁️ 관람 모드'}
                        </span>
                    )}
                </div>
                <button
                    onClick={onExitToCity}
                    className="bg-[#0c1324]/90 hover:bg-[#16203a] border border-amber-200/25 text-slate-200 text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1.5 shadow-lg"
                >
                    <DoorOpen size={14} /> 성전 밖으로
                </button>
                </div>
                {/* 좌측 빠른 워프 바 (상태창·헤더 아래에 이어 붙여 겹치지 않게) */}
                <div className="flex flex-col gap-1.5 max-h-[45vh] overflow-y-auto pointer-events-auto w-fit pr-1">
                    {activeBuildings.map(b => (
                        <button
                            key={b.id}
                            onClick={() => warpToZone(b)}
                            className="bg-[#070b16]/85 hover:bg-amber-950/80 border border-amber-500/35 hover:border-amber-400 text-left px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-amber-100 shadow flex items-center gap-1.5 transition-all"
                        >
                            <span>{b.iconLabel}</span>
                            <span className="truncate max-w-[140px]">{b.name}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* 우상단 미니맵 */}
            <div className="absolute bottom-16 right-3 z-20 bg-[#070b16]/90 border border-amber-500/40 rounded-xl p-2 shadow-xl">
                <div className="text-[10px] font-bold text-amber-300 mb-1 flex items-center justify-between">
                    <span>성역 미니맵 ({Math.round(COLS)}×{Math.round(ROWS)})</span>
                    <Compass size={11} />
                </div>
                <canvas ref={minimapRef} width={168} height={132} className="w-24 h-[75px] sm:w-[168px] sm:h-[132px] rounded border border-white/10 block" />
            </div>

            {/* 하단 상호작용 프롬프트 */}
            {(nearbyBuilding || nearbyNpc) && !hasOverlayOpen && (
                <div className="absolute bottom-[196px] sm:bottom-5 left-1/2 -translate-x-1/2 z-20">
                    <button
                        onClick={interactNearest}
                        className="bg-gradient-to-r from-amber-600 to-yellow-500 text-slate-950 font-black text-xs px-5 py-2.5 rounded-full shadow-[0_0_25px_rgba(251,191,36,0.5)] flex items-center gap-2 animate-bounce"
                    >
                        <Sparkles size={15} />
                        {nearbyBuilding
                            ? `${nearbyBuilding.iconLabel} ${nearbyBuilding.name} 입장 (Space)`
                            : `💬 ${nearbyNpc?.name} 대화하기 (Space)`}
                    </button>
                </div>
            )}

            {/* 복합 건물 기능 선택 팝업 */}
            {selectedBuildingMenu && (
                <div className="game-overlay fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
                    <div className="bg-[#0c1324] border-2 border-amber-500/60 rounded-2xl max-w-md w-full p-5 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)] space-y-3">
                        <div className="flex justify-between items-center border-b border-white/10 pb-3">
                            <div>
                                <h3 className="text-base font-black text-amber-300">{selectedBuildingMenu.iconLabel} {selectedBuildingMenu.name}</h3>
                                <p className="text-xs text-slate-400">{selectedBuildingMenu.subtitle}</p>
                            </div>
                            <button onClick={() => setSelectedBuildingMenu(null)} className="text-slate-400 hover:text-white"><X size={18} /></button>
                        </div>
                        <div className="grid grid-cols-1 gap-2">
                            {selectedBuildingMenu.extraActions?.map((act, idx) => {
                                const lockMsg = getTempleActionLockReason(act.action);
                                return (
                                    <button
                                        key={idx}
                                        onClick={() => {
                                            setSelectedBuildingMenu(null);
                                            triggerAction(act.action);
                                        }}
                                        className={`w-full text-left px-4 py-3 rounded-xl border text-sm font-bold flex items-center justify-between ${
                                            lockMsg
                                                ? 'bg-[#070b16]/60 border-white/10 text-slate-500 hover:border-rose-500/40'
                                                : 'bg-[#070b16] hover:bg-amber-950/60 border-amber-500/30 hover:border-amber-400 text-amber-100'
                                        }`}
                                    >
                                        <span>{act.label}</span>
                                        {lockMsg ? <Lock size={14} className="text-rose-400" /> : <Sparkles size={14} className="text-amber-400" />}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* NPC 대화 창 */}
            {selectedNpc && (
                <div className="game-overlay fixed inset-0 z-50 bg-black/65 flex items-end sm:items-center justify-center p-4">
                    <div className="bg-[#0c1324] border-2 border-amber-500/60 rounded-2xl max-w-lg w-full p-5 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)] space-y-4">
                        <div className="flex justify-between items-start">
                            <div>
                                <div className="text-xs text-amber-400 font-bold">{selectedNpc.role}</div>
                                <h3 className="text-lg font-black text-white flex items-center gap-2">
                                    <MessageSquare size={16} className="text-amber-400" />
                                    {selectedNpc.name}
                                </h3>
                            </div>
                            <button onClick={() => setSelectedNpc(null)} className="text-slate-400 hover:text-white"><X size={18} /></button>
                        </div>
                        <p className="text-sm text-slate-200 leading-relaxed bg-[#070b16]/70 p-3.5 rounded-xl border border-white/10">
                            "{selectedNpc.dialogue}"
                        </p>
                        <div className="flex justify-end gap-2">
                            {selectedNpc.action && (
                                <button
                                    onClick={() => {
                                        const act = selectedNpc.action!;
                                        setSelectedNpc(null);
                                        triggerAction(act);
                                    }}
                                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-slate-950 font-black text-xs"
                                >
                                    해당 성전 관리 열기
                                </button>
                            )}
                            <button
                                onClick={() => setSelectedNpc(null)}
                                className="px-4 py-2 rounded-xl bg-[#16203a] hover:bg-slate-700 text-slate-200 font-bold text-xs"
                            >
                                닫기
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* 권한 안내 팝업 */}
            {authAlert && (
                <div className="game-overlay fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
                    <div className="bg-[#0c1324] border-2 border-rose-500/60 rounded-2xl max-w-md w-full p-5 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)] space-y-4 text-center">
                        <Lock size={34} className="text-rose-400 mx-auto" />
                        <h3 className="text-base font-black text-white">관리 권한 필요</h3>
                        <p className="text-xs text-slate-300 whitespace-pre-line leading-relaxed">{authAlert}</p>
                        <button onClick={() => setAuthAlert(null)} className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs">
                            확인
                        </button>
                    </div>
                </div>
            )}

            {activeTempleTab && (
                <TempleManagementModal
                    character={character}
                    initialTab={activeTempleTab}
                    singleTabOnly={!templeModalFullMode}
                    onClose={() => {
                        setActiveTempleTab(null);
                        setTempleModalFullMode(false);
                    }}
                    onUpdateCharacter={onUpdateCharacter}
                    onAction={onAction}
                    onBattle={onBattle}
                />
            )}

            {isAwakeningOpen && (
                <DivineAwakeningModal
                    character={character}
                    onClose={() => setIsAwakeningOpen(false)}
                    onUpdateCharacter={onUpdateCharacter}
                />
            )}

            {/* 신전 건물 안쪽 맵: 건물에 들어가 작업대 앞에서 일을 본다 */}
            {interiorId && TEMPLE_INTERIORS[interiorId] && (
                <TempleInteriorCanvas
                    def={TEMPLE_INTERIORS[interiorId]}
                    character={character}
                    region={region}
                    nation={nation}
                    attendantNames={{
                        priest: templeNpcNames.priest,
                        steward: templeNpcNames.steward,
                        envoy: templeNpcNames.envoy,
                        smith: templeNpcNames.smith,
                        researcher: templeNpcNames.researcher,
                        acolyte: templeNpcNames.acolytes[0]
                    } as Record<TempleAttendantRole, string>}
                    getLockReason={getTempleActionLockReason}
                    paused={!!(activeTempleTab || isAwakeningOpen || isReceptionModalOpen || authAlert)}
                    onOpenAction={triggerAction}
                    onClose={() => {
                        // 나오면 그 건물 문 앞 바닥에 선다 (난간 바깥·막힌 칸에 끼지 않게)
                        const exited = activeBuildings.find(b => b.id === interiorId);
                        if (exited) placePlayerAtDoor(exited);
                        setInteriorId(null);
                    }}
                />
            )}

            {isReceptionModalOpen && (
                <TempleReceptionModal
                    character={character}
                    templeCity={city}
                    onClose={() => setIsReceptionModalOpen(false)}
                    onUpdateCharacter={onUpdateCharacter}
                    onAction={onAction}
                    onBattle={(enemy, type) => onBattle?.(enemy, type || 'normal', 'reception')}
                />
            )}

            {encounter.modal}
        </div>
    );
};

export default TempleRpgCanvas;
