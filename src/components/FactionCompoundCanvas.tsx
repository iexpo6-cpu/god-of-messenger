import { installMarkIcons } from '../services/markIcons';
import { mapRect, tiltMap, untiltMap } from '../services/mapTilt';
import { beltCamera, beltLiftY, beltPick, drawBeltFront, drawBeltGround, flatCam, getBeltMap, standUp } from '../services/beltView';
import { blinkJump, dashBoost, dashInput, drawWithDash } from '../services/canvasDash';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Character, Companion, JobType, MilitaryRank } from '../types';
import { isCanvasCovered } from '../services/perfMode';
import { CanvasCharacterHud } from './CanvasCharacterHud';
import { MapLoadingOverlay, useMapAssetsReady } from './MapLoadingOverlay';
import { CanvasPlaceHint } from './CanvasPlaceHint';
import { MILITARY_RANK_ORDER } from '../constants';
import { generateName } from '../utils';
import { isCanvasTouchMoveEnabled } from '../utils/canvasTouchMove';
import { drawPartyFollowers, PartyTrail, usePartyFollowers } from '../utils/canvasPartyFollowers';
import { drawRugUnion, RUG_PALETTES } from '../utils/canvasRug';
import { drawIndoorExit } from './district/districtStreetDecor';
import { REGIONAL_MERCENARY_GROUPS, DEFAULT_MERCENARY_GROUPS } from '../worldguild.ts';
import {
    getCachedCityAssetImage,
    getInteriorPropSpriteUrl,
    loadCityAssetImage,
    resolveCityCultureKey
} from '../services/cityAssetManifest';
import { findIllustratedFactionMap, getIllustratedFactionUrl, isFactionPointBlocked } from '../services/illustratedFactionMaps';
import { drawSacredDepthOcclusion } from '../services/illustratedSacredMaps';
import {
    DIRECTION_ROW_MAP,
    getCachedRpgSpriteImage,
    loadRpgSpriteImage,
    resolveEntityRpgSprite,
    resolveNpcRpgSprite,
    SpriteDirection
} from '../services/rpgSpriteManifest';
import { CITY_TILE_SIZE } from '../services/cityTilemapEngine';
import { parseHour } from '../services/facilityOperatingService';
import MercenaryGuildModal from './MercenaryGuildModal';
import GuildMercenaryTalkModal from './GuildMercenaryTalkModal';
import MilitaryRecruitModal from './MilitaryRecruitModal';
import { getSummonStatus, getWaitingRecruits, sendBackRecruits, summonRecruits } from '../services/militaryRecruitService';
import { getGuildMercenaries, GUILD_SMALL_TALK, refreshGuildMercenaries } from '../services/guildMercenaryService';
import MercenaryTrainingModal from './MercenaryTrainingModal';
import MercenaryFactionModal from './MercenaryFactionModal';
import MercenaryGroupModal from './MercenaryGroupModal';
import MilitaryModal from './MilitaryModal';
import { hasMercenaryInParty as checkMercenaryInParty } from '../services/mercenaryAccess';
import { getActiveWarFronts } from '../services/cityAccessService';
import { requestOpenWarFront } from '../utils/warFrontEvents';
import MilitaryTrainingModal from './MilitaryTrainingModal';
import MilitaryFacilityModal from './MilitaryFacilityModal';
import { UnifiedCanvasDpad } from './UnifiedCanvasDpad';
import { useRandomEncounter } from './useRandomEncounter';
import { drawEncounterBadge } from '../utils/canvasEncounterNpc';
import { DoorOpen, MessageSquare, Shield, Sparkles, X } from 'lucide-react';

export type FactionCompoundKind = 'Mercenary' | 'Military';
type SubRoomKind = null | 'joined_faction' | 'own_group' | 'military_command';

type MercTab = 'register' | 'board' | 'blacklist' | 'recruit' | 'promotion' | 'group' | 'join';
type MilTab = 'enlist' | 'duty' | 'war' | 'promotion' | 'recruit' | 'command';

interface CompoundNpcNode {
    id: string;
    /** 우연히 마주친 인연 — 말을 걸면 만남 창이 열린다 */
    encounter?: boolean;
    name: string;
    role: string;
    dialogue: string;
    actionLabel: string;
    mercTab?: MercTab;
    milTab?: MilTab;
    openMercTraining?: boolean;
    openMilTraining?: boolean;
    openFactionModal?: boolean;
    openGroupModal?: boolean;
    openMilFacility?: boolean;
    enterSubRoom?: Exclude<SubRoomKind, null>;
    /** 충원관 — 군대 창을 열지 않고 대원들을 불러 세운다 */
    summonsRecruits?: boolean;
    requiresEnlisted?: boolean;
    requiresMilitaryCommand?: boolean;
    badgeColor: string;
    spriteUrl: string;
    px: number;
    py: number;
    dir: SpriteDirection;
}

/** 길드 안을 돌아다니는 용병 한 명의 화면상 상태 */
interface GuildRoamer {
    merc: Companion;
    spriteUrl: string;
    x: number;
    y: number;
    dir: SpriteDirection;
    walkFrame: number;
    animTimer: number;
    waitTimer: number;
    targetX: number | null;
    targetY: number | null;
    bubble: string | null;
    bubbleTimer: number;
    talkCooldown: number;
}

/** 소집되어 한 줄로 선 부대원 한 명의 화면상 상태 */
interface LineSoldier {
    soldier: Companion;
    spriteUrl: string;
    x: number;
    y: number;
    dir: SpriteDirection;
    walkFrame: number;
    animTimer: number;
    /** 앞으로 지나갈 지점들. 비어 있으면 자리에 서 있는 상태 */
    path: { x: number; y: number }[];
    delay: number;
    leaving: boolean;
    bubble: string | null;
    bubbleTimer: number;
}

interface CompoundPropNode {
    key: string;
    tx: number;
    ty: number;
    w: number;
    h: number;
    bg: string;
    border: string;
    icon: string;
    label?: string;
    enterSubRoom?: Exclude<SubRoomKind, null>;
    lockedReason?: string;
    /** 전선 작전 게시판 — 상호작용하면 교전국·속국 목록(전선 상황실)을 연다 */
    openWarFront?: boolean;
}

interface FactionCompoundCanvasProps {
    character: Character;
    kind: FactionCompoundKind;
    region: string;
    nation: string;
    city: string;
    onExitToCity: () => void;
    onUpdateCharacter: (updatedChar: Character, logMessage: string) => void;
    onAction?: (action: string) => void;
    onBattle?: (enemies: any[], battleType: string, sourceId?: string) => void;
}

/** 매달 온 용병들이 처음 서 있는 자리 (타일) */
const ROAMER_SPOTS: [number, number][] = [[4, 5.6], [8, 6.2], [15.5, 6.4], [8.6, 11], [15, 11.6], [17.5, 12.6]];
const ROAMER_SPEED = 46;
/** 우연히 마주친 인연이 설 수 있는 자리 (타일). 담당 NPC와 떨어진 첫 자리를 쓴다 */
const ENCOUNTER_SPOTS: [number, number][] = [[12, 11.5], [17.5, 12.4], [6, 12.8], [12, 6.5], [4, 12.8]];

/** 소집된 부대원이 서는 줄 — 입구에서 올라와 가로 카펫 위에 나란히 선다 */
const LINE_Y = 8.5 * CITY_TILE_SIZE;
const LINE_CENTER_X = 12 * CITY_TILE_SIZE;
const LINE_GAP = 2.4 * CITY_TILE_SIZE;
const GATE_Y = 15 * CITY_TILE_SIZE;
const SOLDIER_SPEED = 120;

const MAIN_COLS = 24;
const MAIN_ROWS = 16;
const SUB_COLS = 18;
const SUB_ROWS = 12;

const FactionCompoundCanvas: React.FC<FactionCompoundCanvasProps> = ({
    character,
    kind,
    region,
    nation,
    city,
    onExitToCity,
    onUpdateCharacter,
    onAction,
    onBattle
}) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [viewportSize, setViewportSize] = useState({ w: 960, h: 580 });

    const [subRoom, setSubRoom] = useState<SubRoomKind>(null);
    const [activeMercTab, setActiveMercTab] = useState<MercTab | null>(null);
    const [activeMilTab, setActiveMilTab] = useState<MilTab | null>(null);
    const [isMercTrainingOpen, setIsMercTrainingOpen] = useState(false);
    const [isMilTrainingOpen, setIsMilTrainingOpen] = useState(false);
    const [isFactionModalOpen, setIsFactionModalOpen] = useState(false);
    const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
    const [isMilFacilityOpen, setIsMilFacilityOpen] = useState(false);
    const [selectedNpc, setSelectedNpc] = useState<CompoundNpcNode | null>(null);
    const [lockedNotice, setLockedNotice] = useState<string | null>(null);
    const [nearbyLabel, setNearbyLabel] = useState<string | null>(null);

    const cols = subRoom ? SUB_COLS : MAIN_COLS;
    const rows = subRoom ? SUB_ROWS : MAIN_ROWS;
    // 문화권별 통짜 그림이 있으면 바닥·벽·가구를 그림으로 그린다 (걷기 막힘 칸은 그대로)
    const cultureKey = useMemo(() => resolveCityCultureKey(region, nation, city), [region, nation, city]);
    const illusDef = useMemo(() => findIllustratedFactionMap(cultureKey, kind, subRoom), [cultureKey, kind, subRoom]);
    const illusUrl = illusDef ? getIllustratedFactionUrl(illusDef) : null;
    const isMapImageReady = useMapAssetsReady(illusUrl ? [illusUrl] : []);

    const playerSpriteUrl = useMemo(
        () => resolveEntityRpgSprite(character as any, region, nation).url,
        [character, region, nation]
    );

    const allComps = useMemo(
        () => [...(character.companions || []), ...(character.inactiveCompanions || [])],
        [character.companions, character.inactiveCompanions]
    );
    const isEnlistedInParty = useMemo(
        () =>
            (character.job === JobType.SOLDIER && character.nation === nation) ||
            allComps.some(c => c.job === JobType.SOLDIER && c.nation === nation),
        [character.job, character.nation, nation, allComps]
    );
    // 용병 길드: 플레이어나 동료(파티·대기) 중 직업이 용병인 사람이 있어야 접수관 외의 기능을 쓸 수 있다
    const isPlayerMercenary = character.job === JobType.MERCENARY;
    const hasMercenaryInParty = checkMercenaryInParty(character);
    const effectiveCommander = useMemo(() => {
        if (character.job === JobType.SOLDIER && character.nation === nation) {
            const rank = character.militaryRank || MilitaryRank.PVT;
            return {
                id: 'player',
                name: character.name,
                rank,
                rankIdx: Math.max(0, MILITARY_RANK_ORDER.indexOf(rank))
            };
        }
        const comp = allComps.find(c => c.job === JobType.SOLDIER && c.nation === nation);
        if (comp) {
            const rank = comp.militaryRank || MilitaryRank.PVT;
            return {
                id: comp.id,
                name: comp.name,
                rank,
                rankIdx: Math.max(0, MILITARY_RANK_ORDER.indexOf(rank))
            };
        }
        return { id: 'player', name: character.name, rank: MilitaryRank.PVT, rankIdx: 0 };
    }, [character, nation, allComps]);

    const warFrontCount = getActiveWarFronts(character).length;

    const hasMilitaryCommand = useMemo(() => {
        if (!isEnlistedInParty) return false;
        const officerIdx = MILITARY_RANK_ORDER.indexOf(MilitaryRank.SLT);
        const isRegionalCmdr =
            character.militaryData?.regionalAppointments?.[city] === 'player' ||
            character.militaryData?.regionalViceAppointments?.[city] === 'player';
        return effectiveCommander.rankIdx >= officerIdx || isRegionalCmdr;
    }, [isEnlistedInParty, effectiveCommander.rankIdx, character.militaryData, city]);

    const joinedGroup = useMemo(() => {
        const joinedGroupId = character.mercenaryData?.joinedGroupId;
        if (!joinedGroupId) return null;
        for (const cityKey in REGIONAL_MERCENARY_GROUPS) {
            const found = REGIONAL_MERCENARY_GROUPS[cityKey].find(g => g.id === joinedGroupId);
            if (found) return found;
        }
        const cityFromId = joinedGroupId.split('_')[0];
        const defaultGroups = DEFAULT_MERCENARY_GROUPS(character.nation, cityFromId);
        return defaultGroups.find(g => g.id === joinedGroupId) || null;
    }, [character.mercenaryData?.joinedGroupId, character.nation]);

    const isGroupLeader = Boolean(character.mercenaryData?.isGroupLeader);
    const ownGroupName = character.mercenaryData?.groupName || `${character.name}의 용병단`;

    const npcNames = useMemo(
        () => ({
            n1: generateName(nation, 'female'),
            n2: generateName(nation, 'male'),
            n3: generateName(nation, 'male'),
            n4: generateName(nation, 'female'),
            n5: generateName(nation, 'male'),
            n6: generateName(nation, 'female'),
            n7: generateName(nation, 'male'),
            n8: generateName(nation, 'male')
        }),
        [nation]
    );

    const staffNpcsBase = useMemo<CompoundNpcNode[]>(() => {
        const make = (
            id: string,
            name: string,
            role: string,
            dialogue: string,
            actionLabel: string,
            tx: number,
            ty: number,
            gender: 'male' | 'female',
            extra: Partial<CompoundNpcNode>
        ): CompoundNpcNode => ({
            id,
            name,
            role,
            dialogue,
            actionLabel,
            badgeColor: extra.badgeColor || '#dc2626',
            spriteUrl: resolveNpcRpgSprite({ id, name, role, gender, appearance: '' }, region, nation).url,
            px: (tx + 0.5) * CITY_TILE_SIZE,
            py: (ty + 0.5) * CITY_TILE_SIZE,
            dir: 'down',
            ...extra
        });

        // Sub-rooms
        if (subRoom === 'joined_faction' && joinedGroup) {
            const capBond = character.socialNetwork?.find(n => n.id === `faction_core_${joinedGroup.id}_Captain`);
            const viceBond = character.socialNetwork?.find(n => n.id === `faction_core_${joinedGroup.id}_Vice`);
            const capName = capBond?.name || joinedGroup.captain || `단장 ${npcNames.n2}`;
            const viceName = viceBond?.name || joinedGroup.viceCaptain || `부단장 ${npcNames.n4}`;
            const factionBonds = (character.socialNetwork || []).filter(
                n =>
                    n.id !== `faction_core_${joinedGroup.id}_Captain` &&
                    n.id !== `faction_core_${joinedGroup.id}_Vice` &&
                    (n.factionId === joinedGroup.id || n.originName === joinedGroup.name)
            );
            const list: CompoundNpcNode[] = [
                make(
                    'jf_leader',
                    capName,
                    `${joinedGroup.name} 용병단장`,
                    `${joinedGroup.name} 본부에 오신 것을 환영하오! 단원으로서의 임무와 혜택을 확인해 보시오.`,
                    `${joinedGroup.name} 본부 관리`,
                    8.5,
                    3.2,
                    capBond?.gender === '여성' ? 'female' : 'male',
                    { openFactionModal: true, badgeColor: '#e11d48' }
                ),
                make(
                    'jf_vice',
                    viceName,
                    `${joinedGroup.name} 부단장`,
                    `${joinedGroup.name}의 실무와 보급을 총괄하고 있습니다. 필요한 게 있으면 말씀하세요.`,
                    '세력 현황 보기',
                    4.0,
                    5.8,
                    viceBond?.gender === '여성' ? 'female' : 'male',
                    { openFactionModal: true, badgeColor: '#4f46e5' }
                ),
                make(
                    'jf_trainer',
                    `교관 ${npcNames.n8}`,
                    '용병단 훈련 교관',
                    '우리 용병단의 명성에 걸맞게 실전 훈련으로 단련합시다!',
                    '용병단 훈련 시작',
                    13.8,
                    5.8,
                    'male',
                    { openMercTraining: true, badgeColor: '#ea580c' }
                )
            ];
            const memberSlots = [
                { tx: 4.5, ty: 8.2 },
                { tx: 6.2, ty: 8.8 },
                { tx: 12.6, ty: 8.2 }
            ];
            const fallbackMemberNames = [npcNames.n3, npcNames.n1, npcNames.n5];
            for (let i = 0; i < 3; i++) {
                const bond = factionBonds[i];
                const mName = bond?.name || fallbackMemberNames[i];
                const mGender: 'male' | 'female' = bond?.gender === '여성' ? 'female' : i === 1 ? 'female' : 'male';
                list.push(
                    make(
                        `jf_mem_${i}`,
                        mName,
                        `${joinedGroup.name} 단원`,
                        `${capName} 단장님과 ${viceName} 부단장님 아래에서 함께 싸우고 있습니다!`,
                        '세력 현황 보기',
                        memberSlots[i].tx,
                        memberSlots[i].ty,
                        mGender,
                        { openFactionModal: true, badgeColor: '#475569' }
                    )
                );
            }
            return list;
        }

        if (subRoom === 'own_group') {
            const memberIds = character.mercenaryData?.groupMembers || [];
            const actualGroupMembers = memberIds
                .map(id => allComps.find(c => c.id === id))
                .filter((c): c is NonNullable<typeof c> => Boolean(c));
            const viceMember = actualGroupMembers.find(c => c.isViceCaptain);

            const list: CompoundNpcNode[] = [
                make(
                    'og_staff',
                    viceMember ? viceMember.name : `참모 ${npcNames.n7}`,
                    viceMember ? `${ownGroupName} 부단장` : `${ownGroupName} 참모`,
                    `${character.name} 단장님! ${ownGroupName}의 단원 편성과 임무를 지휘하실 수 있습니다.`,
                    '용병단 지휘 / 관리',
                    8.5,
                    3.2,
                    viceMember?.gender === '여성' ? 'female' : 'male',
                    { openGroupModal: true, badgeColor: '#d97706' }
                ),
                make(
                    'og_trainer',
                    `교관 ${npcNames.n8}`,
                    '용병단 전담 교관',
                    `${ownGroupName} 단원들의 전투력을 끌어올릴 전담 훈련을 준비했습니다!`,
                    '용병단 훈련 시작',
                    13.8,
                    5.8,
                    'male',
                    { openMercTraining: true, badgeColor: '#ea580c' }
                )
            ];
            const memberSlots = [
                { tx: 4.0, ty: 5.8 },
                { tx: 4.5, ty: 8.2 },
                { tx: 6.2, ty: 8.8 },
                { tx: 12.6, ty: 8.2 },
                { tx: 13.8, ty: 8.8 }
            ];
            const displayMembers = actualGroupMembers.filter(m => m.id !== viceMember?.id).slice(0, 5);
            displayMembers.forEach((comp, idx) => {
                const slot = memberSlots[idx % memberSlots.length];
                list.push(
                    make(
                        `og_comp_${comp.id}`,
                        comp.name,
                        `${ownGroupName} 단원 (Lv.${comp.level})`,
                        `"${character.name} 단장님, 언제든 출격할 준비가 되어 있습니다!"`,
                        '용병단 현황 보기',
                        slot.tx,
                        slot.ty,
                        comp.gender === '여성' ? 'female' : 'male',
                        { openGroupModal: true, badgeColor: '#0284c7' }
                    )
                );
            });
            return list;
        }

        if (subRoom === 'military_command') {
            return [
                make(
                    'mc_cmd',
                    `참모총장 ${npcNames.n5}`,
                    '지휘 통제실 총괄',
                    `${effectiveCommander.name} (${effectiveCommander.rank}) 지휘관님, 지휘 통제 및 파견·지역 관리를 보좌하겠습니다.`,
                    '지휘 통제 열기',
                    8.5,
                    3.2,
                    'male',
                    { milTab: 'command', badgeColor: '#7c3aed' }
                ),
                make(
                    'mc_fac',
                    `시설관 ${npcNames.n4}`,
                    '군사 시설 · 파견 담당',
                    '부대 시설 운용과 일반·특수 군사 파견 명령을 집행합니다.',
                    '군사 시설 / 파견 열기',
                    4.2,
                    5.8,
                    'female',
                    { openMilFacility: true, badgeColor: '#0284c7' }
                ),
                make(
                    'mc_train',
                    `교관 ${npcNames.n8}`,
                    '지휘부 군사 훈련 교관',
                    '지휘관 직속 부대원들의 강도 높은 군사 훈련을 지시하십시오!',
                    '군사 훈련 시작',
                    13.8,
                    5.8,
                    'male',
                    { openMilTraining: true, badgeColor: '#ea580c' }
                )
            ];
        }

        // Main Compounds
        if (kind === 'Mercenary') {
            const isRegistered = isPlayerMercenary;
            return [
                make(
                    'merc_reg',
                    `접수관 ${npcNames.n1}`,
                    '용병길드 접수처',
                    isRegistered
                        ? `${character.name}님, ${city} 용병길드 지부에 오신 것을 환영합니다.`
                        : '모험가여, 용병 길드에 정식 등록하고 명성과 보상을 쌓아보시겠습니까?',
                    isRegistered ? '길드 현황 보기' : '용병 길드 등록하기',
                    11.5,
                    3.2,
                    'female',
                    { mercTab: isRegistered ? 'board' : 'register', badgeColor: '#ef4444' }
                ),
                make(
                    'merc_board',
                    `의뢰 중개인 ${npcNames.n2}`,
                    '의뢰 게시판 담당',
                    '토벌, 호위, 탐색까지 등급에 맞는 다양한 의뢰가 걸려 있습니다.',
                    '의뢰 게시판 열기',
                    15.5,
                    3.6,
                    'male',
                    { mercTab: 'board', badgeColor: '#dc2626' }
                ),
                make(
                    'merc_black',
                    `감시관 ${npcNames.n3}`,
                    '블랙리스트 관리',
                    '이 지역을 위협하는 악명 높은 현상수배범 명단을 관리하고 있습니다.',
                    '블랙리스트 확인',
                    7.5,
                    3.6,
                    'male',
                    { mercTab: 'blacklist', badgeColor: '#d97706' }
                ),
                make(
                    'merc_join',
                    `외교관 ${npcNames.n5}`,
                    '용병 세력 가입',
                    '대륙의 유력 용병 세력에 가담해 전용 혜택을 누려보세요.',
                    '세력 가입 보기',
                    4.0,
                    11.4,
                    'male',
                    { mercTab: 'join', badgeColor: '#be123c' }
                ),
                make(
                    'merc_promo',
                    `심사관 ${npcNames.n6}`,
                    '승급 심사관',
                    '충분한 명성과 실적을 쌓으셨다면 상위 용병 등급 심사를 보실 수 있습니다.',
                    '승급 심사 받기',
                    19.2,
                    5.2,
                    'female',
                    { mercTab: 'promotion', badgeColor: '#059669' }
                ),
                make(
                    'merc_group',
                    `참모 ${npcNames.n7}`,
                    '용병단 창설·관리',
                    '자신만의 용병단을 창설하거나 용병단 지휘 권한을 관리합니다.',
                    '용병단 창설/관리 열기',
                    19.2,
                    11.4,
                    'male',
                    { mercTab: 'group', badgeColor: '#b45309' }
                )
            ];
        }

        // Military Main Compound (Training Instructor moved to military_command!)
        return [
            make(
                'mil_enlist',
                `모병관 ${npcNames.n2}`,
                '국방군 모병처',
                isEnlistedInParty
                    ? `${nation} 국방군에 복무 중이시군요. 충성!`
                    : `${nation}을 수호할 용감한 인재를 모집하고 있습니다. 입대하시겠습니까?`,
                '입대 안내 / 병적 확인',
                8.2,
                11.8,
                'male',
                { milTab: 'enlist', badgeColor: '#0284c7' }
            ),
            make(
                'mil_duty',
                `작전 장교 ${npcNames.n1}`,
                '작전 게시판 담당',
                '국가 안보와 지역 치안을 위한 군사 작전 명령을 하달합니다.',
                '작전 게시판 열기',
                11.5,
                3.2,
                'female',
                { milTab: 'duty', requiresEnlisted: true, badgeColor: '#2563eb' }
            ),
            make(
                'mil_promo',
                `인사관 ${npcNames.n4}`,
                '인사 및 승급',
                '공적치를 바탕으로 장교 및 고위 계급 진급 심사를 진행합니다.',
                '인사 및 승급 열기',
                6.5,
                4.2,
                'female',
                { milTab: 'promotion', requiresEnlisted: true, badgeColor: '#0d9488' }
            ),
            make(
                'mil_war',
                `전선 정보관 ${npcNames.n3}`,
                '전선 상황실',
                '국경 전선 상황과 타국과의 전쟁·침공 현황을 브리핑합니다.',
                '전선 상황 보기',
                16.5,
                4.2,
                'male',
                { milTab: 'war', requiresEnlisted: true, badgeColor: '#e11d48' }
            ),
            make(
                'mil_recruit',
                `충원관 ${npcNames.n6}`,
                '부대원 충원 막사',
                '한 달에 한 번, 부대에 배속할 후보 대원들을 소집해 드립니다.',
                '부대원 소집하기',
                4.0,
                8.0,
                'female',
                { summonsRecruits: true, requiresEnlisted: true, badgeColor: '#4f46e5' }
            ),
            make(
                'mil_cmd_guard',
                `지휘실 위병 ${npcNames.n5}`,
                '지휘통제실 출입구',
                hasMilitaryCommand
                    ? `${effectiveCommander.name} 지휘관님, 별도의 지휘통제실로 안내해 드리겠습니다.`
                    : '소위 이상 장교 임관 또는 지역 지휘권을 보유해야 군사 지휘통제실(훈련·시설·파견)에 입장할 수 있습니다.',
                '지휘통제실 입장하기',
                19.2,
                7.6,
                'male',
                { enterSubRoom: 'military_command', requiresMilitaryCommand: true, badgeColor: '#7c3aed' }
            )
        ];
    }, [
        subRoom,
        joinedGroup,
        ownGroupName,
        kind,
        character.mercenaryData,
        character.name,
        character.companions,
        effectiveCommander,
        city,
        nation,
        region,
        npcNames,
        isEnlistedInParty,
        isPlayerMercenary,
        hasMilitaryCommand
    ]);

    // 우연한 만남: 용병 길드에는 용병인 지인이, 군대에는 군인인 지인이 들르는 날이 있다
    const encounter = useRandomEncounter({
        character,
        place: subRoom ? null : kind === 'Mercenary' ? 'guild' : 'military',
        region,
        nation,
        city,
        onUpdateCharacter,
        onBattle: onBattle ? (enemy, type, source) => onBattle(Array.isArray(enemy) ? enemy : [enemy], type, source) : undefined
    });
    const { npc: encounterNpc, spriteUrl: encounterSprite, open: openEncounter, openRef: encounterOpenRef } = encounter;
    const encounterId = encounterNpc?.id;
    const encounterName = encounterNpc?.name || '';
    const npcs = useMemo<CompoundNpcNode[]>(() => {
        // 그림 맵에서는 가구 위치에 맞춰 담당 NPC 자리를 옮긴다
        const staffNpcs = illusDef
            ? staffNpcsBase.map(n => {
                  const pos = illusDef.npcPos[n.id];
                  return pos ? { ...n, px: (pos[0] + 0.5) * CITY_TILE_SIZE, py: (pos[1] + 0.5) * CITY_TILE_SIZE } : n;
              })
            : staffNpcsBase;
        if (!encounterId) return staffNpcs;
        const spots = ENCOUNTER_SPOTS.map(([tx, ty]) => ({ px: tx * CITY_TILE_SIZE, py: ty * CITY_TILE_SIZE }));
        const spot = spots.find(s => staffNpcs.every(n => Math.hypot(n.px - s.px, n.py - s.py) > CITY_TILE_SIZE * 2.4)) || spots[0];
        const node: CompoundNpcNode = {
            id: `met_${encounterId}`,
            encounter: true,
            name: encounterName,
            role: encounterName,
            dialogue: '',
            actionLabel: '이야기하기',
            badgeColor: '#7e22ce',
            spriteUrl: encounterSprite,
            dir: 'down',
            ...spot
        };
        return [node, ...staffNpcs];
    }, [staffNpcsBase, illusDef, encounterId, encounterName, encounterSprite]);

    const propsList = useMemo<CompoundPropNode[]>(() => {
        if (subRoom === 'joined_faction' && joinedGroup) {
            return [
                { key: 'merc_reception_desk', tx: 7.0, ty: 2.2, w: 4.0, h: 1.6, bg: '#451a03', border: '#e11d48', icon: '👑', label: `${joinedGroup.name} 단장석` },
                { key: 'merc_banner', tx: 2.2, ty: 2.2, w: 2.0, h: 2.0, bg: '#4c0519', border: '#f43f5e', icon: '🚩' },
                { key: 'merc_supply_crate', tx: 2.0, ty: 5.0, w: 2.2, h: 1.8, bg: '#78350f', border: '#fbbf24', icon: '📦', label: '보급고' },
                { key: 'merc_training_dummy', tx: 13.6, ty: 5.0, w: 2.2, h: 1.8, bg: '#78350f', border: '#f97316', icon: '🥊', label: '훈련장' },
                { key: 'merc_brazier', tx: 13.6, ty: 2.2, w: 1.6, h: 1.6, bg: '#7c2d12', border: '#f59e0b', icon: '🔥' }
            ];
        }
        if (subRoom === 'own_group') {
            return [
                { key: 'merc_briefing_table', tx: 7.0, ty: 2.2, w: 4.0, h: 1.6, bg: '#451a03', border: '#f59e0b', icon: '👑', label: `${ownGroupName} 지휘탁` },
                { key: 'merc_banner', tx: 2.2, ty: 2.2, w: 2.0, h: 2.0, bg: '#78350f', border: '#fbbf24', icon: '🏴' },
                { key: 'merc_supply_crate', tx: 2.0, ty: 5.2, w: 2.2, h: 1.8, bg: '#78350f', border: '#fbbf24', icon: '📦' },
                { key: 'merc_training_dummy', tx: 13.6, ty: 5.0, w: 2.2, h: 1.8, bg: '#78350f', border: '#f97316', icon: '🥊', label: '단원 훈련장' },
                { key: 'merc_brazier', tx: 13.6, ty: 2.2, w: 1.6, h: 1.6, bg: '#7c2d12', border: '#f59e0b', icon: '🔥' }
            ];
        }
        if (subRoom === 'military_command') {
            return [
                { key: 'mil_command_podium', tx: 7.2, ty: 2.0, w: 3.6, h: 1.8, bg: '#3b0764', border: '#a855f7', icon: '👑', label: '지휘관 단상' },
                { key: 'mil_dispatch_desk', tx: 2.2, ty: 5.0, w: 2.4, h: 1.8, bg: '#0c4a6e', border: '#38bdf8', icon: '📡', label: '시설 · 파견실' },
                { key: 'mil_training_dummy', tx: 13.6, ty: 5.0, w: 2.2, h: 1.8, bg: '#78350f', border: '#f97316', icon: '⚔️', label: '지휘부 연병장' },
                { key: 'mil_brazier', tx: 2.4, ty: 2.2, w: 1.6, h: 1.6, bg: '#7c2d12', border: '#f59e0b', icon: '🔥' },
                { key: 'mil_brazier', tx: 13.8, ty: 2.2, w: 1.6, h: 1.6, bg: '#7c2d12', border: '#f59e0b', icon: '🔥' }
            ];
        }

        if (kind === 'Mercenary') {
            const list: CompoundPropNode[] = [
                { key: 'merc_reception_desk', tx: 9.8, ty: 2.2, w: 4.2, h: 1.6, bg: '#451a03', border: '#ef4444', icon: '📜', label: '접수처' },
                { key: 'merc_bounty_board', tx: 6.2, ty: 2.0, w: 2.8, h: 1.8, bg: '#1e293b', border: '#f59e0b', icon: '🎯', label: '블랙리스트' },
                { key: 'merc_quest_board', tx: 14.6, ty: 2.0, w: 2.8, h: 1.8, bg: '#1e293b', border: '#ef4444', icon: '📋', label: '의뢰 게시판' },
                { key: 'merc_briefing_table', tx: 5.0, ty: 8.6, w: 2.6, h: 1.8, bg: '#78350f', border: '#fbbf24', icon: '🍺' },
                { key: 'merc_brazier', tx: 16.4, ty: 8.6, w: 1.6, h: 1.6, bg: '#7c2d12', border: '#f59e0b', icon: '🔥' }
            ];
            if (joinedGroup) {
                list.push({
                    key: 'district_general_shop',
                    tx: 1.6,
                    ty: 7.0,
                    w: 3.0,
                    h: 2.2,
                    bg: '#4c0519',
                    border: '#f43f5e',
                    icon: '🏰',
                    label: `🏰 ${joinedGroup.name} 본부`,
                    enterSubRoom: 'joined_faction'
                });
            } else {
                list.push({ key: 'merc_banner', tx: 2.2, ty: 7.4, w: 2.0, h: 2.0, bg: '#312e81', border: '#6366f1', icon: '🚩' });
            }
            if (isGroupLeader) {
                list.push({
                    key: 'district_weapon_shop',
                    tx: 18.8,
                    ty: 7.0,
                    w: 3.0,
                    h: 2.2,
                    bg: '#78350f',
                    border: '#f59e0b',
                    icon: '👑',
                    label: `👑 ${ownGroupName} 본부`,
                    enterSubRoom: 'own_group'
                });
            } else {
                list.push({ key: 'merc_supply_crate', tx: 18.8, ty: 7.4, w: 2.4, h: 1.8, bg: '#451a03', border: '#f59e0b', icon: '📦' });
            }
            return list;
        }

        // Military Main Compound
        return [
            { key: 'mil_strategy_table', tx: 9.8, ty: 2.2, w: 4.2, h: 1.8, bg: '#1e3a8a', border: '#38bdf8', icon: '🗺️', label: '작전 본부' },
            {
                key: 'mil_war_board',
                tx: 15.2,
                ty: 2.0,
                w: 3.0,
                h: 1.8,
                bg: '#4c0519',
                border: '#fb7185',
                icon: '🔥',
                label: warFrontCount > 0 ? `⚔️ 전선 작전 게시판 (교전 ${warFrontCount}개국)` : '전선 현황판 (속국·전선 현황)',
                openWarFront: true
            },
            { key: 'mil_barracks_rack', tx: 2.2, ty: 6.4, w: 2.2, h: 2.0, bg: '#1e293b', border: '#60a5fa', icon: '🛡️' },
            { key: 'mil_recruit_desk', tx: 6.5, ty: 10.4, w: 2.4, h: 1.6, bg: '#0c4a6e', border: '#38bdf8', icon: '🪖', label: '모병처' },
            { key: 'mil_brazier', tx: 15.0, ty: 10.2, w: 1.6, h: 1.6, bg: '#7c2d12', border: '#f59e0b', icon: '🔥' },
            {
                key: 'mil_command_podium',
                tx: 18.2,
                ty: 4.4,
                w: 3.0,
                h: 2.2,
                bg: '#3b0764',
                border: hasMilitaryCommand ? '#a855f7' : '#64748b',
                icon: '👑',
                label: hasMilitaryCommand ? '🚪 지휘통제실 입장' : '🔒 지휘통제실 (장교 전용)',
                enterSubRoom: 'military_command',
                lockedReason: hasMilitaryCommand ? undefined : '소위 이상 장교 임관 또는 지역 지휘권을 보유해야 입장할 수 있습니다.'
            }
        ];
    }, [subRoom, joinedGroup, ownGroupName, isGroupLeader, kind, hasMilitaryCommand, warFrontCount]);

    const solidSet = useMemo(() => {
        const set = new Set<string>();
        const exitMin = subRoom ? 7 : 10;
        const exitMax = subRoom ? 10 : 13;
        for (let x = 0; x < cols; x++) {
            set.add(`${x},0`);
            set.add(`${x},1`);
            if (x < exitMin || x > exitMax) set.add(`${x},${rows - 1}`);
        }
        for (let y = 0; y < rows; y++) {
            set.add(`0,${y}`);
            set.add(`${cols - 1},${y}`);
        }
        propsList.forEach(pr => {
            for (let y = Math.floor(pr.ty); y < Math.ceil(pr.ty + pr.h - 0.3); y++) {
                for (let x = Math.floor(pr.tx); x < Math.ceil(pr.tx + pr.w - 0.3); x++) {
                    set.add(`${x},${y}`);
                }
            }
        });
        return set;
    }, [propsList, cols, rows, subRoom]);

    useEffect(() => {
        loadRpgSpriteImage(playerSpriteUrl);
        npcs.forEach(n => loadRpgSpriteImage(n.spriteUrl));
        [
            'interior_tile_slate',
            'interior_tile_wood',
            'interior_tile_stone_wall',
            'interior_tile_wood_wall',
            'merc_quest_board',
            'merc_bounty_board',
            'merc_reception_desk',
            'merc_training_dummy',
            'merc_banner',
            'merc_briefing_table',
            'merc_supply_crate',
            'merc_brazier',
            'mil_strategy_table',
            'mil_war_board',
            'mil_command_podium',
            'mil_recruit_desk',
            'mil_barracks_rack',
            'mil_training_dummy',
            'mil_dispatch_desk',
            'mil_brazier',
            'district_general_shop',
            'district_weapon_shop'
        ].forEach(k => loadCityAssetImage(getInteriorPropSpriteUrl(k)));
        if (illusUrl) loadCityAssetImage(illusUrl);
    }, [playerSpriteUrl, npcs, illusUrl]);

    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const ro = new ResizeObserver(entries => {
            for (const entry of entries) {
                const { width, height } = entry.contentRect;
                if (width > 80 && height > 80) {
                    setViewportSize({ w: Math.floor(width), h: Math.floor(height) });
                }
            }
        });
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    // 매달 바뀌는 길드 용병 — 명단은 저장 데이터에, 위치·걸음은 ref에 둔다
    const roamersRef = useRef<GuildRoamer[]>([]);
    const [talkMerc, setTalkMerc] = useState<Companion | null>(null);
    const talkMercRef = useRef<Companion | null>(null);
    talkMercRef.current = talkMerc;
    const month = character.currentDate?.substring(0, 7);
    const guildMercs = useMemo(
        () => (kind === 'Mercenary' ? getGuildMercenaries(character, nation, city) : []),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [kind, character.guildMercenaries, character.companions, character.inactiveCompanions, month, nation, city]
    );
    useEffect(() => {
        if (kind !== 'Mercenary') return;
        const refreshed = refreshGuildMercenaries(character, nation, city);
        if (refreshed) onUpdateCharacter(refreshed, '');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [kind, month, nation, city]);
    useEffect(() => {
        const prev = new Map(roamersRef.current.map(r => [r.merc.id, r]));
        roamersRef.current = guildMercs.map((merc, i) => {
            const old = prev.get(merc.id);
            if (old) return { ...old, merc };
            const spots = illusDef?.roamerSpots || ROAMER_SPOTS;
            const [tx, ty] = spots[i % spots.length];
            const spriteUrl = resolveEntityRpgSprite(merc as any, region, nation).url;
            loadRpgSpriteImage(spriteUrl);
            return {
                merc,
                spriteUrl,
                x: (tx + 0.5) * CITY_TILE_SIZE,
                y: (ty + 0.5) * CITY_TILE_SIZE,
                dir: 'down' as SpriteDirection,
                walkFrame: 1,
                animTimer: 0,
                waitTimer: 0.5 + Math.random() * 3,
                targetX: null,
                targetY: null,
                bubble: null,
                bubbleTimer: 0,
                talkCooldown: 3 + Math.random() * 6
            };
        });
    }, [guildMercs, region, nation]);

    /** 용병에게 말을 건다 — 서로 마주 본다 */
    const openRoamerTalk = useCallback((r: GuildRoamer) => {
        const p = playerRef.current;
        const dx = p.x - r.x;
        const dy = p.y - r.y;
        r.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
        r.targetX = null;
        r.targetY = null;
        r.walkFrame = 1;
        p.targetX = null;
        p.targetY = null;
        keysRef.current.clear();
        setSelectedNpc(null);
        setTalkMerc(r.merc);
    }, []);

    // 소집된 부대원 — 명단은 저장 데이터에, 줄 서고 걸어 나가는 움직임은 ref에 둔다
    const lineRef = useRef<LineSoldier[]>([]);
    const marchInRef = useRef(false);
    const [viewedRecruit, setViewedRecruit] = useState<Companion | null>(null);
    const viewedRecruitRef = useRef<Companion | null>(null);
    viewedRecruitRef.current = viewedRecruit;
    const recruits = useMemo(
        () => (kind === 'Military' ? getWaitingRecruits(character, nation, city) : []),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [kind, character.militaryData, character.companions, character.inactiveCompanions, nation, city]
    );
    const summonStatus = kind === 'Military' ? getSummonStatus(character, nation, city) : null;

    /** 지정한 부대원들이 경례하고 입구로 걸어 나간다 */
    const marchOut = useCallback((ids: string[]) => {
        let order = 0;
        lineRef.current.forEach(s => {
            if (s.leaving || !ids.includes(s.soldier.id)) return;
            s.leaving = true;
            s.delay = 0.7 + order * 0.35;
            s.path = [{ x: LINE_CENTER_X, y: LINE_Y }, { x: LINE_CENTER_X, y: GATE_Y }];
            s.bubble = '복귀하겠습니다!';
            s.bubbleTimer = 1.6;
            order += 1;
        });
    }, []);
    useEffect(() => {
        const marchIn = marchInRef.current;
        marchInRef.current = false;
        const ids = new Set(recruits.map(r => r.id));
        const prev = new Map(lineRef.current.map(s => [s.soldier.id, s]));
        const line = recruits.map((soldier, i): LineSoldier => {
            const old = prev.get(soldier.id);
            if (old) return old;
            const spriteUrl = resolveEntityRpgSprite(soldier as any, region, nation).url;
            loadRpgSpriteImage(spriteUrl);
            const slotX = LINE_CENTER_X + (i - (recruits.length - 1) / 2) * LINE_GAP;
            return {
                soldier,
                spriteUrl,
                x: marchIn ? LINE_CENTER_X : slotX,
                y: marchIn ? GATE_Y : LINE_Y,
                dir: marchIn ? 'up' : 'down',
                walkFrame: 1,
                animTimer: 0,
                path: marchIn ? [{ x: LINE_CENTER_X, y: LINE_Y }, { x: slotX, y: LINE_Y }] : [],
                delay: marchIn ? 0.3 + i * 0.6 : 0,
                leaving: false,
                bubble: null,
                bubbleTimer: 0
            };
        });
        lineRef.current = [...lineRef.current.filter(s => s.leaving && !ids.has(s.soldier.id)), ...line];
    }, [recruits, region, nation]);

    const handleSummon = () => {
        const next = summonRecruits(character, nation, city);
        if (!next) return;
        marchOut(recruits.map(r => r.id));
        marchInRef.current = true;
        setSelectedNpc(null);
        onUpdateCharacter(next, `[군대] ${city} 기지에 부대원 후보들을 소집했습니다.`);
    };
    const handleSendBackAll = () => {
        const ids = recruits.map(r => r.id);
        marchOut(ids);
        setSelectedNpc(null);
        onUpdateCharacter(sendBackRecruits(character, ids), `[군대] 소집한 부대원 ${ids.length}명을 모두 돌려보냈습니다.`);
    };
    const openRecruitInfo = useCallback((s: LineSoldier) => {
        playerRef.current.targetX = null;
        playerRef.current.targetY = null;
        keysRef.current.clear();
        setSelectedNpc(null);
        setViewedRecruit(s.soldier);
    }, []);

    const partyFollowers = usePartyFollowers(character.companions, region, nation);
    const partyFollowersRef = useRef(partyFollowers);
    partyFollowersRef.current = partyFollowers;
    const partyTrailRef = useRef(new PartyTrail());

    const playerRef = useRef({
        x: 11.5 * CITY_TILE_SIZE,
        y: 11.6 * CITY_TILE_SIZE,
        dir: 'up' as SpriteDirection,
        moving: false,
        walkFrame: 1,
        animTimer: 0,
        targetX: null as number | null,
        targetY: null as number | null
    });
    const savedMainPosRef = useRef<{ x: number; y: number } | null>(null);
    const keysRef = useRef<Set<string>>(new Set());
    const dpadRef = useRef<SpriteDirection | null>(null);
    const dpadVectorRef = useRef<{ vx: number; vy: number }>({ vx: 0, vy: 0 });
    const camRef = useRef(flatCam());
    const exitCooldownRef = useRef<number>(Date.now() + 700);

    const enterSubRoom = useCallback((room: Exclude<SubRoomKind, null>, lockedMsg?: string) => {
        if (lockedMsg) {
            setLockedNotice(lockedMsg);
            return;
        }
        setSelectedNpc(null);
        savedMainPosRef.current = { x: playerRef.current.x, y: playerRef.current.y };
        playerRef.current.x = 8.5 * CITY_TILE_SIZE;
        playerRef.current.y = 8.4 * CITY_TILE_SIZE;
        playerRef.current.dir = 'up';
        playerRef.current.targetX = null;
        playerRef.current.targetY = null;
        exitCooldownRef.current = Date.now() + 650;
        setSubRoom(room);
    }, []);

    const exitSubRoom = useCallback(() => {
        setSelectedNpc(null);
        setSubRoom(null);
        if (savedMainPosRef.current) {
            playerRef.current.x = savedMainPosRef.current.x;
            playerRef.current.y = savedMainPosRef.current.y + 10;
        } else {
            playerRef.current.x = 11.5 * CITY_TILE_SIZE;
            playerRef.current.y = 11.6 * CITY_TILE_SIZE;
        }
        playerRef.current.dir = 'down';
        playerRef.current.targetX = null;
        playerRef.current.targetY = null;
        exitCooldownRef.current = Date.now() + 650;
    }, []);

    /** 접수관(등록 창구)을 뺀 용병 길드의 모든 기능 NPC는 용병이 있어야 이용할 수 있다 */
    const isMercenaryLocked = useCallback(
        (npc: CompoundNpcNode) => kind === 'Mercenary' && npc.id !== 'merc_reg' && !hasMercenaryInParty,
        [kind, hasMercenaryInParty]
    );

    const openNpcFunction = useCallback(
        (npc: CompoundNpcNode) => {
            if (isMercenaryLocked(npc)) return;
            setSelectedNpc(null);
            if (npc.enterSubRoom) {
                if (npc.requiresMilitaryCommand && !hasMilitaryCommand) {
                    setLockedNotice('소위 이상 장교 임관 또는 지역 지휘권을 보유해야 군사 지휘통제실에 입장할 수 있습니다.');
                    return;
                }
                enterSubRoom(npc.enterSubRoom);
                return;
            }
            if (npc.mercTab) setActiveMercTab(npc.mercTab);
            else if (npc.milTab) setActiveMilTab(npc.milTab);
            else if (npc.openMercTraining) setIsMercTrainingOpen(true);
            else if (npc.openMilTraining) setIsMilTrainingOpen(true);
            else if (npc.openFactionModal) setIsFactionModalOpen(true);
            else if (npc.openGroupModal) setIsGroupModalOpen(true);
            else if (npc.openMilFacility) setIsMilFacilityOpen(true);
        },
        [hasMilitaryCommand, enterSubRoom, isMercenaryLocked]
    );

    const findNearestInteractable = useCallback(() => {
        const p = playerRef.current;
        let nearRoamer: GuildRoamer | null = null;
        let nearDist = CITY_TILE_SIZE * 1.5;
        if (!subRoom) {
            for (const r of roamersRef.current) {
                const d = Math.hypot(r.x - p.x, r.y - p.y);
                if (d <= nearDist) {
                    nearDist = d;
                    nearRoamer = r;
                }
            }
        }
        let nearSoldier: LineSoldier | null = null;
        if (!subRoom) {
            for (const s of lineRef.current) {
                if (s.leaving || s.path.length > 0) continue;
                const d = Math.hypot(s.x - p.x, s.y - p.y);
                if (d <= nearDist) {
                    nearDist = d;
                    nearSoldier = s;
                }
            }
        }
        if (nearSoldier) return { kind: 'soldier' as const, soldier: nearSoldier };
        for (const n of npcs) {
            const d = Math.hypot(n.px - p.x, n.py - p.y);
            if (d <= CITY_TILE_SIZE * 1.7 && (!nearRoamer || d <= nearDist)) {
                return { kind: 'npc' as const, npc: n };
            }
        }
        if (nearRoamer) return { kind: 'roamer' as const, roamer: nearRoamer };
        for (const pr of propsList) {
            if (!pr.enterSubRoom && !pr.openWarFront) continue;
            const at = illusDef?.interactAt[pr.key];
            const px = at ? at.x : (pr.tx + pr.w / 2) * CITY_TILE_SIZE;
            const py = at ? at.y : (pr.ty + pr.h) * CITY_TILE_SIZE;
            if (Math.hypot(px - p.x, py - p.y) <= CITY_TILE_SIZE * 1.9) {
                return { kind: 'portal' as const, prop: pr };
            }
        }
        return null;
    }, [npcs, propsList, subRoom, illusDef]);

    const handleInteract = useCallback(() => {
        const near = findNearestInteractable();
        if (!near) return;
        if (near.kind === 'npc' && near.npc.encounter) {
            setSelectedNpc(null);
            openEncounter();
        } else if (near.kind === 'npc') setSelectedNpc(near.npc);
        else if (near.kind === 'roamer') openRoamerTalk(near.roamer);
        else if (near.kind === 'soldier') openRecruitInfo(near.soldier);
        else if (near.kind === 'portal' && near.prop.openWarFront) {
            requestOpenWarFront({});
        } else if (near.kind === 'portal' && near.prop.enterSubRoom) {
            enterSubRoom(near.prop.enterSubRoom, near.prop.lockedReason);
        }
    }, [findNearestInteractable, enterSubRoom, openRoamerTalk, openRecruitInfo, openEncounter]);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (encounterOpenRef.current) {
                keysRef.current.clear();
                return;
            }
            const k = e.key.toLowerCase();
            if (talkMercRef.current || viewedRecruitRef.current) {
                if (k === 'escape') {
                    setTalkMerc(null);
                    setViewedRecruit(null);
                }
                return;
            }
            if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
                keysRef.current.add(k);
                playerRef.current.targetX = null;
                playerRef.current.targetY = null;
            } else if (k === ' ' || k === 'enter') {
                e.preventDefault();
                handleInteract();
            } else if (k === 'escape') {
                if (selectedNpc) setSelectedNpc(null);
                else if (subRoom) exitSubRoom();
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
    }, [handleInteract, onExitToCity, exitSubRoom, subRoom, selectedNpc]);

    const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = mapRect(canvas, e);
        const { wx, wy, gy, up } = beltPick(camRef.current, e.clientX - rect.left, e.clientY - rect.top, cols * CITY_TILE_SIZE);

        for (const n of npcs) {
            if (Math.hypot(wx - n.px, up(n.py + 12) + 26) <= 30) {
                if (n.encounter) {
                    setSelectedNpc(null);
                    openEncounter();
                } else setSelectedNpc(n);
                return;
            }
        }
        if (!subRoom) {
            const hit = roamersRef.current.find(r => Math.hypot(wx - r.x, up(r.y + 12) + 26) <= 26);
            if (hit) {
                openRoamerTalk(hit);
                return;
            }
            const soldier = lineRef.current.find(s => !s.leaving && s.path.length === 0 && Math.hypot(wx - s.x, up(s.y + 12) + 26) <= 26);
            if (soldier) {
                openRecruitInfo(soldier);
                return;
            }
        }
        for (const pr of propsList) {
            if (!pr.enterSubRoom && !pr.openWarFront) continue;
            const px = pr.tx * CITY_TILE_SIZE;
            const py = pr.ty * CITY_TILE_SIZE;
            if (wx >= px && wx <= px + pr.w * CITY_TILE_SIZE && wy >= py - 12 && wy <= py + pr.h * CITY_TILE_SIZE) {
                if (pr.openWarFront) requestOpenWarFront({});
                else if (pr.enterSubRoom) enterSubRoom(pr.enterSubRoom, pr.lockedReason);
                return;
            }
        }
        const exitMinX = (subRoom ? 7 : 10) * CITY_TILE_SIZE;
        const exitMaxX = (subRoom ? 11 : 14) * CITY_TILE_SIZE;
        if (wx >= exitMinX && wx <= exitMaxX && wy >= (rows - 1) * CITY_TILE_SIZE - 12) {
            if (subRoom) exitSubRoom();
            else onExitToCity();
            return;
        }
        setSelectedNpc(null);
        if (!isCanvasTouchMoveEnabled() || (typeof window !== 'undefined' && window.innerWidth < 768)) return;
        playerRef.current.targetX = wx;
        playerRef.current.targetY = gy;
    };

    useEffect(() => {
        let rafId = 0;
        let lastTs = performance.now();
        let labelTick = 0;

        const isBlocked = (px: number, py: number) => {
            if (illusDef) return isFactionPointBlocked(illusDef, CITY_TILE_SIZE, px, py);
            const tx = Math.floor(px / CITY_TILE_SIZE);
            const ty = Math.floor(py / CITY_TILE_SIZE);
            if (tx < 0 || ty < 0 || tx >= cols || ty >= rows) return true;
            return solidSet.has(`${tx},${ty}`);
        };

        // 용병이 서거나 지나가면 안 되는 곳: 벽·가구, 담당 NPC 바로 앞, 출구 쪽
        const isRoamerBlocked = (px: number, py: number) =>
            isBlocked(px, py) ||
            py > (rows - 2) * CITY_TILE_SIZE ||
            npcs.some(n => Math.hypot(n.px - px, n.py - py) < CITY_TILE_SIZE * 0.95);

        const updateRoamers = (dt: number) => {
            const list = roamersRef.current;
            for (const r of list) {
                if (r.bubbleTimer > 0) {
                    r.bubbleTimer -= dt;
                    if (r.bubbleTimer <= 0) r.bubble = null;
                }
                if (talkMercRef.current?.id === r.merc.id) continue;
                r.talkCooldown -= dt;
                if (r.targetX !== null && r.targetY !== null) {
                    const dx = r.targetX - r.x;
                    const dy = r.targetY - r.y;
                    const dist = Math.hypot(dx, dy);
                    const step = ROAMER_SPEED * dt;
                    const nx = r.x + (dx / (dist || 1)) * step;
                    const ny = r.y + (dy / (dist || 1)) * step;
                    if (dist <= 3 || isRoamerBlocked(nx, ny)) {
                        r.targetX = null;
                        r.targetY = null;
                        r.walkFrame = 1;
                        r.waitTimer = 1.5 + Math.random() * 4;
                        continue;
                    }
                    r.x = nx;
                    r.y = ny;
                    r.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
                    r.animTimer += dt;
                    if (r.animTimer >= 0.2) {
                        r.animTimer = 0;
                        r.walkFrame = (r.walkFrame + 1) % 3;
                    }
                    continue;
                }
                // 가까이 선 용병끼리 마주 보고 한마디씩 나눈다
                if (r.talkCooldown <= 0) {
                    r.talkCooldown = 2;
                    const mate = list.find(
                        o => o !== r && o.targetX === null && !o.bubble && talkMercRef.current?.id !== o.merc.id && Math.hypot(o.x - r.x, o.y - r.y) < CITY_TILE_SIZE * 2.6
                    );
                    if (mate && !r.bubble) {
                        const [a, b] = GUILD_SMALL_TALK[Math.floor(Math.random() * GUILD_SMALL_TALK.length)];
                        const dx = mate.x - r.x;
                        const dy = mate.y - r.y;
                        const sideways = Math.abs(dx) > Math.abs(dy);
                        r.dir = sideways ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
                        mate.dir = sideways ? (dx > 0 ? 'left' : 'right') : dy > 0 ? 'up' : 'down';
                        r.bubble = a;
                        mate.bubble = b;
                        r.bubbleTimer = mate.bubbleTimer = 3.2;
                        r.waitTimer = mate.waitTimer = 3.6;
                        r.talkCooldown = mate.talkCooldown = 9 + Math.random() * 9;
                        continue;
                    }
                }
                r.waitTimer -= dt;
                if (r.waitTimer <= 0) {
                    r.waitTimer = 1;
                    const a = Math.random() * Math.PI * 2;
                    const d = (1.5 + Math.random() * 4) * CITY_TILE_SIZE;
                    const tx = r.x + Math.cos(a) * d;
                    const ty = r.y + Math.sin(a) * d;
                    if (!isRoamerBlocked(tx, ty)) {
                        r.targetX = tx;
                        r.targetY = ty;
                    }
                }
            }
        };

        const updateLine = (dt: number) => {
            let arrived = false;
            lineRef.current.forEach(s => {
                if (s.bubbleTimer > 0) {
                    s.bubbleTimer -= dt;
                    if (s.bubbleTimer <= 0) s.bubble = null;
                }
                if (s.path.length === 0) return;
                if (s.delay > 0) {
                    s.delay -= dt;
                    return;
                }
                const next = s.path[0];
                const dx = next.x - s.x;
                const dy = next.y - s.y;
                const dist = Math.hypot(dx, dy);
                const step = SOLDIER_SPEED * dt;
                if (dist <= step) {
                    s.x = next.x;
                    s.y = next.y;
                    s.path = s.path.slice(1);
                    if (s.path.length === 0 && !s.leaving) {
                        s.dir = 'down';
                        s.walkFrame = 1;
                        arrived = true;
                    }
                    return;
                }
                s.x += (dx / dist) * step;
                s.y += (dy / dist) * step;
                s.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
                s.animTimer += dt;
                if (s.animTimer >= 0.14) {
                    s.animTimer = 0;
                    s.walkFrame = (s.walkFrame + 1) % 3;
                }
            });
            if (lineRef.current.some(s => s.leaving && s.path.length === 0)) {
                lineRef.current = lineRef.current.filter(s => !s.leaving || s.path.length > 0);
            }
            // 마지막 대원이 자리에 서면 다 함께 경례
            const standing = lineRef.current.filter(s => !s.leaving);
            if (arrived && standing.every(s => s.path.length === 0)) {
                standing.forEach(s => {
                    s.bubble = '충성!';
                    s.bubbleTimer = 2.4;
                });
            }
        };

        const loop = (now: number) => {
            // 창에 완전히 가려진 동안은 다시 그리지 않는다
            if (isCanvasCovered(canvasRef.current)) {
                rafId = requestAnimationFrame(loop);
                return;
            }
            const dt = Math.min(0.033, Math.max(0.001, (now - lastTs) / 1000));
            lastTs = now;

            const p = playerRef.current;
            let vx = 0;
            let vy = 0;
            const keys = keysRef.current;
            if (keys.has('arrowleft') || keys.has('a') || dpadRef.current === 'left') vx -= 1;
            if (keys.has('arrowright') || keys.has('d') || dpadRef.current === 'right') vx += 1;
            if (keys.has('arrowup') || keys.has('w') || dpadRef.current === 'up') vy -= 1;
            if (keys.has('arrowdown') || keys.has('s') || dpadRef.current === 'down') vy += 1;
            if (dpadVectorRef.current.vx !== 0 || dpadVectorRef.current.vy !== 0) {
                vx = dpadVectorRef.current.vx;
                vy = dpadVectorRef.current.vy;
            }
({ vx, vy } = dashInput(vx, vy, p.targetX !== null));
blinkJump(p, vx, vy, isBlocked);

            const speed = 200 * dashBoost();
            const maxStep = speed * dt;
            let isClickMoving = false;
            let clickStepDist = maxStep;
            if (vx === 0 && vy === 0 && p.targetX !== null && p.targetY !== null) {
                const dx = p.targetX - p.x;
                const dy = p.targetY - p.y;
                const dist = Math.hypot(dx, dy);
                if (dist <= Math.max(4, maxStep)) {
                    if (!isBlocked(p.targetX, p.targetY)) {
                        p.x = p.targetX;
                        p.y = p.targetY;
                    }
                    p.targetX = null;
                    p.targetY = null;
                } else {
                    vx = dx / dist;
                    vy = dy / dist;
                    isClickMoving = true;
                    clickStepDist = Math.min(maxStep, dist);
                }
            }

            if (vx !== 0 || vy !== 0) {
                const len = Math.hypot(vx, vy) || 1;
                const step = isClickMoving ? clickStepDist : maxStep;
                const nx = p.x + (vx / len) * step;
                const ny = p.y + (vy / len) * step;
                if (!isBlocked(nx, p.y)) p.x = nx;
                if (!isBlocked(p.x, ny)) p.y = ny;
                p.dir = Math.abs(vx) >= Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : vy > 0 ? 'down' : 'up';
                p.moving = true;
                p.animTimer += dt;
                if (p.animTimer >= 0.14) {
                    p.animTimer = 0;
                    p.walkFrame = (p.walkFrame + 1) % 3;
                }
            } else {
                p.moving = false;
                p.walkFrame = 1;
            }

            const ptx = Math.floor(p.x / CITY_TILE_SIZE);
            const pty = Math.floor(p.y / CITY_TILE_SIZE);
            const exitMin = subRoom ? 7 : 10;
            const exitMax = subRoom ? 10 : 13;
            const atExit = illusDef?.exitY !== undefined
                ? p.y >= illusDef.exitY && p.x >= exitMin * CITY_TILE_SIZE && p.x <= (exitMax + 1) * CITY_TILE_SIZE
                : pty >= rows - 1 && ptx >= exitMin && ptx <= exitMax;
            if (Date.now() > exitCooldownRef.current && atExit) {
                if (subRoom) exitSubRoom();
                else onExitToCity();
                return;
            }

            if (!subRoom) {
                updateRoamers(dt);
                updateLine(dt);
            }

            labelTick += dt;
            if (labelTick >= 0.2) {
                labelTick = 0;
                const near = findNearestInteractable();
                setNearbyLabel(
                    near
                        ? near.kind === 'npc'
                            ? near.npc.encounter
                                ? `✨ ${near.npc.name}와(과) 이야기하기`
                                : `${near.npc.name} (${near.npc.role})`
                            : near.kind === 'roamer'
                            ? `${near.roamer.merc.name}와(과) 대화 (${near.roamer.merc.mercenaryRank}급 용병)`
                            : near.kind === 'soldier'
                            ? `${near.soldier.soldier.militaryRank} ${near.soldier.soldier.name} 살펴보기`
                            : near.prop.label || '입장하기'
                        : null
                );
            }

            const mapW = cols * CITY_TILE_SIZE;
            const mapH = rows * CITY_TILE_SIZE;
            // 맵이 화면보다 작으면 화면을 꽉 채우도록 키우고 카메라가 따라간다
            const illusImg = illusUrl ? getCachedCityAssetImage(illusUrl) : null;
            const beltState = getBeltMap(illusImg, illusUrl ? illusDef?.occ : undefined);
            const belt = typeof beltState === 'string' ? null : beltState;
            const cam = beltCamera(belt, p.x, p.y, viewportSize.w, viewportSize.h, mapW, mapH, 'indoor');
            camRef.current = cam;

            const canvas = canvasRef.current;
            const ctx = canvas?.getContext('2d');
            if (ctx) installMarkIcons(ctx);
            if (belt) untiltMap(canvas);
            else tiltMap(canvas, (p.x - cam.x) * cam.fz);
            if (canvas && ctx) {
                ctx.clearRect(0, 0, viewportSize.w, viewportSize.h);
                ctx.save();
                ctx.scale(cam.fz, cam.fz * cam.flat);
                ctx.translate(-cam.x, -cam.y);
                const stand = (x: number, y: number, draw: () => void) => standUp(ctx, cam.flat, x, y, draw);

                const floorTile = getCachedCityAssetImage(
                    getInteriorPropSpriteUrl(kind === 'Mercenary' ? 'interior_tile_wood' : 'interior_tile_slate')
                );
                const wallTile = getCachedCityAssetImage(getInteriorPropSpriteUrl('interior_tile_stone_wall'));
                const useIllus = beltState === 'wait' || !!(illusImg && illusImg.complete && illusImg.naturalWidth > 0);
                if (belt) {
                    drawBeltGround(ctx, belt, mapW, 12, 'indoor');
                } else if (useIllus && beltState !== 'wait' && illusImg) {
                    ctx.imageSmoothingEnabled = true;
                    ctx.drawImage(illusImg, 0, 0, mapW, mapH);
                    ctx.imageSmoothingEnabled = false;
                }

                for (let r = 0; r < rows; r++) {
                    if (useIllus) break;
                    for (let c = 0; c < cols; c++) {
                        const x = c * CITY_TILE_SIZE;
                        const y = r * CITY_TILE_SIZE;
                        const isExit = r === rows - 1 && c >= exitMin && c <= exitMax;
                        const isWall = r <= 1 || c === 0 || c === cols - 1 || (r === rows - 1 && !isExit);
                        if (isWall) {
                            if (wallTile?.complete && wallTile.naturalWidth > 0) ctx.drawImage(wallTile, x, y, CITY_TILE_SIZE, CITY_TILE_SIZE);
                            else {
                                ctx.fillStyle = kind === 'Mercenary' ? '#451a03' : '#1e293b';
                                ctx.fillRect(x, y, CITY_TILE_SIZE, CITY_TILE_SIZE);
                            }
                            continue;
                        }
                        if (floorTile?.complete && floorTile.naturalWidth > 0) {
                            ctx.drawImage(floorTile, x, y, CITY_TILE_SIZE, CITY_TILE_SIZE);
                        } else {
                            ctx.fillStyle = (r + c) % 2 === 0 ? '#334155' : '#1e293b';
                            ctx.fillRect(x, y, CITY_TILE_SIZE, CITY_TILE_SIZE);
                        }
                    }
                }
                // 출구: 노란 칸 대신 빛이 들어오는 문틀
                if (!useIllus) drawIndoorExit(ctx, CITY_TILE_SIZE, rows, exitMin, exitMax, kind === 'Mercenary' ? '#4a3222' : '#334155');

                // Carpet paths (테두리·무늬가 있는 카펫)
                if (!useIllus) {
                    const T = CITY_TILE_SIZE;
                    const rugRects = subRoom
                        ? [{ x: 7.5 * T, y: 4 * T, w: 3 * T, h: 7 * T }]
                        : [
                              { x: 10 * T, y: 4 * T, w: 4 * T, h: 11 * T },
                              { x: 4 * T, y: 7.5 * T, w: 16 * T, h: 2 * T }
                          ];
                    drawRugUnion(ctx, rugRects, kind === 'Mercenary' ? RUG_PALETTES.crimson : RUG_PALETTES.navy, T);
                }

                // Props
                const ts = CITY_TILE_SIZE;
                propsList.forEach(pr => {
                    const px = pr.tx * ts;
                    const py = pr.ty * ts;
                    const pw = pr.w * ts;
                    const ph = pr.h * ts;
                    const img = useIllus ? null : getCachedCityAssetImage(getInteriorPropSpriteUrl(pr.key));
                    if (useIllus) {
                        // 그림 속 가구 위에는 이름표만 얹는다 (입구·게시판 표시)
                    } else if (img && img.complete && img.naturalWidth > 0) {
                        ctx.imageSmoothingEnabled = true;
                        ctx.imageSmoothingQuality = 'low';
                        const scale = Math.min(pw / img.naturalWidth, ph / img.naturalHeight);
                        const dw = img.naturalWidth * scale;
                        const dh = img.naturalHeight * scale;
                        ctx.drawImage(img, px + (pw - dw) / 2, py + ph - dh, dw, dh);
                    } else {
                        ctx.fillStyle = 'rgba(0,0,0,0.32)';
                        ctx.fillRect(px + 4, py + ph - 4, pw - 6, 8);
                        ctx.fillStyle = pr.bg;
                        ctx.fillRect(px + 3, py + 3, pw - 6, ph - 6);
                        ctx.strokeStyle = pr.border;
                        ctx.lineWidth = 1.8;
                        ctx.strokeRect(px + 3, py + 3, pw - 6, ph - 6);
                        ctx.font = '20px sans-serif';
                        ctx.textAlign = 'center';
                        ctx.fillText(pr.icon, px + pw / 2, py + ph / 2 + 6);
                    }
                    if (pr.label) {
                        ctx.font = 'bold 10px sans-serif';
                        ctx.textAlign = 'center';
                        const lw = Math.max(54, ctx.measureText(pr.label).width + 10);
                        ctx.fillStyle = pr.lockedReason ? 'rgba(69, 10, 10, 0.92)' : 'rgba(15, 23, 42, 0.92)';
                        const la = useIllus ? illusDef?.labelAt[pr.key] : undefined;
                        const lcx = la ? la.x : px + pw / 2;
                        const artY = la ? la.y : py;
                        const lby = belt ? beltLiftY(belt, mapW, lcx, artY) : artY;
                        stand(lcx, lby, () => {
                            ctx.fillRect(lcx - lw / 2, lby - 14, lw, 14);
                            ctx.fillStyle = pr.lockedReason ? '#fecaca' : '#fde68a';
                            ctx.fillText(pr.label, lcx, lby - 3);
                        });
                    }
                });

                // Exit label
                ctx.font = 'bold 11px sans-serif';
                ctx.textAlign = 'center';
                ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
                const exitCx = (subRoom ? 9 : 12) * ts;
                stand(exitCx, (rows - 1) * ts, () => {
                    ctx.fillRect(exitCx - 56, (rows - 1) * ts - 20, 112, 18);
                    ctx.fillStyle = '#fde047';
                    ctx.fillText(subRoom ? '🚪 본부 홀로 나가기' : '🚪 도시 광장 출구', exitCx, (rows - 1) * ts - 7);
                });

                // Sort & Draw Actors
                const roamers = subRoom ? [] : roamersRef.current;
                const soldiers = subRoom ? [] : lineRef.current.filter(s => s.y < GATE_Y - 2);
                const actors = [
                    ...npcs.map(n => ({ y: n.py, isPlayer: false, x: n.px, dir: n.dir, frame: 1, url: n.spriteUrl, label: n.role, roamer: false, met: Boolean(n.encounter) })),
                    ...roamers.map(r => ({ y: r.y, isPlayer: false, x: r.x, dir: r.dir, frame: r.walkFrame, url: r.spriteUrl, label: `${r.merc.name} ${r.merc.mercenaryRank}급`, roamer: true, met: false })),
                    ...soldiers.map(s => ({ y: s.y, isPlayer: false, x: s.x, dir: s.dir, frame: s.walkFrame, url: s.spriteUrl, label: `${s.soldier.militaryRank} ${s.soldier.name}`, roamer: true, met: false })),
                    { y: p.y, isPlayer: true, x: p.x, dir: p.dir, frame: p.walkFrame, url: playerSpriteUrl, label: character.name, roamer: false, met: false }
                ].sort((a, b) => a.y - b.y);

                actors.forEach(act => {
                    if (act.isPlayer) {
                        partyTrailRef.current.update(p.x, p.y, p.dir);
                        drawPartyFollowers(ctx, partyFollowersRef.current, partyTrailRef.current, { dx: -20, dy: -30, w: 40, h: 44, shadowDy: 12, nameDy: 16, stand });
                    }
                    const ax = Math.round(act.x);
                    const ay = Math.round(act.y);
                    const { dir, frame, label } = act;
                    const sheet = getCachedRpgSpriteImage(act.url);

                    stand(ax, ay + 12, () => {
                        ctx.fillStyle = 'rgba(0,0,0,0.32)';
                        ctx.beginPath();
                        ctx.ellipse(ax, ay + 12, 12, 5, 0, 0, Math.PI * 2);
                        ctx.fill();

                        if (sheet && sheet.complete && sheet.naturalWidth > 0) {
                            const fw = Math.floor(sheet.naturalWidth / 3);
                            const fh = Math.floor(sheet.naturalHeight / 4);
                            const row = DIRECTION_ROW_MAP[dir] ?? 0;
                            ctx.imageSmoothingEnabled = false;
                            drawWithDash(ctx, ax, ay + 12, () => ctx.drawImage(sheet, frame * fw, row * fh, fw, fh, ax - 20, ay - 30, 40, 44), act.isPlayer);
                        } else {
                            ctx.fillStyle = act.isPlayer ? '#facc15' : '#38bdf8';
                            ctx.beginPath();
                            ctx.arc(ax, ay - 6, 11, 0, Math.PI * 2);
                            ctx.fill();
                        }
                    });

                    if (belt) drawBeltFront(ctx, belt, mapW, [{ x: ax, y: ay + 14, ghost: act.isPlayer }]);
                    stand(ax, ay + 12, () => {
                        ctx.font = 'bold 10px sans-serif';
                        ctx.textAlign = 'center';
                        const nw = Math.max(48, ctx.measureText(label).width + 10);
                        ctx.fillStyle = act.isPlayer ? 'rgba(180, 83, 9, 0.92)' : act.met ? 'rgba(88, 28, 135, 0.92)' : act.roamer ? 'rgba(49, 46, 129, 0.92)' : 'rgba(15, 23, 42, 0.9)';
                        ctx.fillRect(ax - nw / 2, ay + 14, nw, 13);
                        ctx.fillStyle = act.isPlayer ? '#fef08a' : '#e2e8f0';
                        ctx.fillText(label, ax, ay + 24);
                        if (act.met) drawEncounterBadge(ctx, ax, ay - 50);
                    });
                });

                // 그림 맵: 출입구 문·앞쪽 난간 뒤로 지나갈 땐 그림을 다시 덮는다
                if (illusDef?.occ && illusUrl && !belt) {
                    const occImgF = getCachedCityAssetImage(illusUrl);
                    if (occImgF && occImgF.complete && occImgF.naturalWidth > 0) {
                        drawSacredDepthOcclusion(ctx, occImgF, illusDef.occ, CITY_TILE_SIZE, [{ x: p.x, y: p.y + 14 }], 56, { x: 0, y: 0, w: mapW, h: mapH });
                    }
                }

                // 용병끼리 나누는 말, 부대원의 경례 말풍선
                [...roamers, ...soldiers].forEach(r => {
                    if (!r.bubble) return;
                    ctx.font = 'bold 11px sans-serif';
                    ctx.textAlign = 'center';
                    const bw = ctx.measureText(r.bubble).width + 14;
                    const bx = Math.round(r.x);
                    const by = Math.round(r.y) - 54;
                    stand(r.x, r.y, () => {
                        ctx.globalAlpha = Math.min(1, r.bubbleTimer * 2);
                        ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
                        ctx.beginPath();
                        ctx.roundRect(bx - bw / 2, by, bw, 18, 6);
                        ctx.moveTo(bx - 4, by + 18);
                        ctx.lineTo(bx + 4, by + 18);
                        ctx.lineTo(bx, by + 23);
                        ctx.fill();
                        ctx.fillStyle = '#1e293b';
                        ctx.fillText(r.bubble, bx, by + 13);
                        ctx.globalAlpha = 1;
                    });
                });

                // Night / Sunset Darkness Overlay
                const h = parseHour(character.currentTime);
                if (h >= 20 || h < 5) {
                    ctx.fillStyle = 'rgba(10, 14, 42, 0.36)';
                    ctx.fillRect(0, Math.min(0, cam.y), mapW, mapH - Math.min(0, cam.y));
                    ctx.save();
                    ctx.globalCompositeOperation = 'lighter';
                    const grad = ctx.createRadialGradient(p.x, p.y - 6, 6, p.x, p.y - 6, 100);
                    grad.addColorStop(0, 'rgba(254, 243, 199, 0.24)');
                    grad.addColorStop(1, 'rgba(0,0,0,0)');
                    ctx.fillStyle = grad;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y - 6, 100, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                } else if (h >= 17 && h < 20) {
                    ctx.fillStyle = 'rgba(190, 60, 40, 0.12)';
                    ctx.fillRect(0, Math.min(0, cam.y), mapW, mapH - Math.min(0, cam.y));
                }

                ctx.restore();
            }

            rafId = requestAnimationFrame(loop);
        };

        rafId = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(rafId);
    }, [kind, subRoom, cols, rows, npcs, propsList, solidSet, viewportSize, playerSpriteUrl, character.name, character.currentTime, findNearestInteractable, onExitToCity, exitSubRoom, illusDef, illusUrl]);

    const blockedByEnlist = Boolean(selectedNpc?.requiresEnlisted && !isEnlistedInParty);
    const blockedByMercenary = Boolean(selectedNpc && isMercenaryLocked(selectedNpc));
    const blockedByCommand = Boolean(selectedNpc?.requiresMilitaryCommand && !hasMilitaryCommand);

    const headerTitle =
        subRoom === 'joined_faction' && joinedGroup
            ? `${joinedGroup.name} 본부`
            : subRoom === 'own_group'
                ? `${ownGroupName} 전용 본부`
                : subRoom === 'military_command'
                    ? `${nation} 군사 지휘통제실`
                    : kind === 'Mercenary'
                        ? `${city} · 용병 길드 복합 본부`
                        : `${city} · ${nation} 군사 사령부`;

    return (
        <div ref={containerRef} className="relative w-full h-full flex-1 min-h-0 bg-[#070b16] overflow-hidden select-none">
            <MapLoadingOverlay visible={!isMapImageReady} label="거점 맵 불러오는 중..." />
            <canvas
                ref={canvasRef}
                width={viewportSize.w}
                height={viewportSize.h}
                onClick={handleCanvasClick}
                className="block w-full h-full cursor-pointer"
            />

            <CanvasPlaceHint topClass="top-[88px]" text="각 구역 담당 NPC나 건물과 상호작용하세요 [Space]" />

            {/* Top HUD */}
            <div className="absolute top-2 left-2 right-2 z-20 flex flex-wrap items-start justify-between gap-2 pointer-events-none">
                <div className="flex flex-col gap-1.5 mt-[44px]">
                    <div className="pointer-events-auto flex items-center gap-2 bg-[#070b16]/95 border border-amber-500/40 rounded-xl px-2.5 py-1 shadow-xl w-fit">
                    {kind === 'Mercenary' ? (
                        <Sparkles size={15} className="text-red-400 shrink-0" />
                    ) : (
                        <Shield size={15} className="text-sky-400 shrink-0" />
                    )}
                    <div className="leading-tight">
                        <div className="text-xs sm:text-sm font-black text-amber-200">{headerTitle}</div>
                    </div>
                </div>
                {/* 나가기 버튼: 오른쪽 위는 앱 상단 버튼(☆·기능·메뉴)에 가려지므로 장소 표시 아래에 둔다 */}
                <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 w-fit">
                    {subRoom && (
                        <button
                            type="button"
                            onClick={exitSubRoom}
                            className="px-3 py-1.5 rounded-xl text-xs font-black bg-indigo-700/90 hover:bg-indigo-600 border border-indigo-400/50 text-white flex items-center gap-1.5 shadow-lg"
                        >
                            <DoorOpen size={13} /> 본부 홀로
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={onExitToCity}
                        className="px-3 py-1.5 rounded-xl text-xs font-black bg-amber-700/90 hover:bg-amber-600 border border-amber-400/50 text-white flex items-center gap-1.5 shadow-lg"
                    >
                        <DoorOpen size={13} /> 도시 광장으로
                    </button>
                </div>
                <CanvasCharacterHud character={character} defaultCollapsed />
                </div>
            </div>

            {nearbyLabel && !selectedNpc && (
                <div className="absolute bottom-[196px] sm:bottom-20 left-1/2 -translate-x-1/2 z-20">
                    <button
                        type="button"
                        onClick={handleInteract}
                        className="px-4 py-2 rounded-full bg-[#070b16]/95 border border-amber-400/70 text-amber-200 text-xs font-black shadow-2xl"
                    >
                        [Space / 터치] {nearbyLabel}
                    </button>
                </div>
            )}

            {/* 공통 D-Pad (8방향 드래그 + 확인 버튼) */}
            <UnifiedCanvasDpad dpadDirRef={dpadRef} dpadVectorRef={dpadVectorRef} onInteract={handleInteract} />

            {/* Locked Notice */}
            {lockedNotice && (
                <div className="game-overlay fixed inset-0 z-[100] bg-black/75 flex items-center justify-center p-4">
                    <div className="max-w-sm w-full bg-[#070b16] border border-amber-500/60 rounded-2xl p-5 text-center space-y-3 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)]">
                        <div className="text-sm font-black text-amber-300">출입 권한 필요</div>
                        <p className="text-xs text-slate-300 leading-relaxed">{lockedNotice}</p>
                        <button
                            type="button"
                            onClick={() => setLockedNotice(null)}
                            className="w-full py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-black"
                        >
                            확인
                        </button>
                    </div>
                </div>
            )}

            {/* NPC Dialogue Card */}
            {selectedNpc && (
                <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-md bg-[#070b16]/95 border border-indigo-500/60 rounded-2xl p-4 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)]">
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                            {(() => {
                                const sn = character.socialNetwork?.find(s => s.name === selectedNpc.name);
                                const cp = character.companions?.find(c => c.name === selectedNpc.name);
                                const vUrl = (selectedNpc as any).visualUrl || sn?.visualUrl || cp?.visualUrl;
                                return vUrl ? (
                                    <img src={vUrl} alt={selectedNpc.name} className="w-12 h-12 rounded-xl object-cover border border-indigo-400/60 bg-[#0c1324] shrink-0" />
                                ) : selectedNpc.spriteUrl ? (
                                    <div
                                        className="w-12 h-12 rounded-xl border border-indigo-400/60 bg-[#0c1324] shrink-0"
                                        style={{ backgroundImage: `url(${selectedNpc.spriteUrl})`, backgroundSize: '300% 400%', backgroundPosition: '50% 0%', imageRendering: 'pixelated' }}
                                    />
                                ) : null;
                            })()}
                            <div className="flex-1 min-w-0">
                                <div className="text-sm font-black text-white flex items-center gap-1.5">
                                    <MessageSquare size={14} className="text-indigo-400" />
                                    {selectedNpc.name}
                                    <span className="text-[11px] font-bold text-indigo-300 bg-indigo-950 px-2 py-0.5 rounded">
                                        {selectedNpc.role}
                                    </span>
                                </div>
                                <p className="text-xs text-slate-200 mt-2 bg-[#0c1324] px-3 py-2 rounded-lg border border-white/10 leading-relaxed">
                                    {blockedByEnlist
                                        ? `"이 업무는 ${nation} 국방군에 입대한 대원만 이용할 수 있습니다. 남쪽 위병소의 모병관을 통해 먼저 입대해 주십시오."`
                                        : blockedByMercenary
                                            ? '"이 업무는 용병만 이용할 수 있습니다. 본인이 용병으로 등록하거나, 용병인 동료와 함께 와 주십시오."'
                                            : selectedNpc.summonsRecruits && summonStatus
                                                ? `"${summonStatus.message}"`
                                                : `"${selectedNpc.dialogue}"`}
                                </p>
                            </div>
                        </div>
                        <button type="button" onClick={() => setSelectedNpc(null)} className="text-slate-400 hover:text-white p-1 shrink-0">
                            <X size={16} />
                        </button>
                    </div>
                    <div className="flex gap-2 mt-3">
                        {blockedByEnlist ? (
                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedNpc(null);
                                    setActiveMilTab('enlist');
                                }}
                                className="flex-1 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-black"
                            >
                                입대 안내 열기
                            </button>
                        ) : blockedByMercenary ? (
                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedNpc(null);
                                    setActiveMercTab('register');
                                }}
                                className="flex-1 py-2 rounded-lg bg-red-700 hover:bg-red-600 text-white text-xs font-black"
                            >
                                용병 등록 안내 열기
                            </button>
                        ) : selectedNpc.summonsRecruits ? (
                            <>
                                {summonStatus?.canSummon && (
                                    <button type="button" onClick={handleSummon} className="flex-1 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-black">
                                        {selectedNpc.actionLabel}
                                    </button>
                                )}
                                {recruits.length > 0 && (
                                    <button type="button" onClick={handleSendBackAll} className="flex-1 py-2 rounded-lg bg-[#16203a] hover:bg-slate-700 border border-white/10 text-slate-200 text-xs font-bold">
                                        모두 돌려보내기
                                    </button>
                                )}
                            </>
                        ) : blockedByCommand ? (
                            <button
                                type="button"
                                onClick={() => setSelectedNpc(null)}
                                className="flex-1 py-2 rounded-lg bg-slate-700 text-slate-300 text-xs font-bold"
                            >
                                장교 임관 / 지휘권 필요
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={() => openNpcFunction(selectedNpc)}
                                className="flex-1 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-black"
                            >
                                {selectedNpc.actionLabel}
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setSelectedNpc(null)}
                            className="px-4 py-2 rounded-lg bg-[#16203a] hover:bg-slate-700 text-slate-200 text-xs font-bold"
                        >
                            닫기
                        </button>
                    </div>
                </div>
            )}

            {talkMerc && (
                <GuildMercenaryTalkModal
                    character={character}
                    merc={talkMerc}
                    nation={nation}
                    city={city}
                    onClose={() => setTalkMerc(null)}
                    onUpdateCharacter={onUpdateCharacter}
                />
            )}

            {encounter.modal}

            {viewedRecruit && (
                <MilitaryRecruitModal
                    character={character}
                    recruit={viewedRecruit}
                    onClose={() => setViewedRecruit(null)}
                    onUpdateCharacter={onUpdateCharacter}
                    onSendBack={r => marchOut([r.id])}
                />
            )}

            {/* Split Single-Tab & Direct Modals */}
            {activeMercTab && (
                <MercenaryGuildModal
                    character={character}
                    initialTab={activeMercTab}
                    singleTabMode={true}
                    onClose={() => setActiveMercTab(null)}
                    onUpdateCharacter={onUpdateCharacter}
                    onAction={onAction || (() => {})}
                />
            )}
            {isMercTrainingOpen && (
                <MercenaryTrainingModal
                    character={character}
                    onClose={() => setIsMercTrainingOpen(false)}
                    onUpdateCharacter={onUpdateCharacter}
                />
            )}
            {isFactionModalOpen && (
                <MercenaryFactionModal
                    character={character}
                    onClose={() => setIsFactionModalOpen(false)}
                    onUpdateCharacter={onUpdateCharacter}
                />
            )}
            {isGroupModalOpen && (
                <MercenaryGroupModal
                    character={character}
                    onClose={() => setIsGroupModalOpen(false)}
                    onUpdateCharacter={onUpdateCharacter}
                />
            )}
            {activeMilTab && (
                <MilitaryModal
                    character={character}
                    initialTab={activeMilTab}
                    singleTabMode={true}
                    onClose={() => setActiveMilTab(null)}
                    onUpdateCharacter={onUpdateCharacter}
                    onAction={onAction || (() => {})}
                />
            )}
            {isMilTrainingOpen && (
                <MilitaryTrainingModal
                    character={character}
                    effectiveCommander={effectiveCommander}
                    onClose={() => setIsMilTrainingOpen(false)}
                    onUpdateCharacter={onUpdateCharacter}
                />
            )}
            {isMilFacilityOpen && (
                <MilitaryFacilityModal
                    character={character}
                    effectiveCommander={effectiveCommander}
                    onClose={() => setIsMilFacilityOpen(false)}
                    onUpdateCharacter={onUpdateCharacter}
                />
            )}
        </div>
    );
};

export default FactionCompoundCanvas;
