/**
 * 용병 길드·군사 구역(세력 본부) 홀을 통짜 일러스트로 그리는 정의.
 *
 * - 길드 홀(Mercenary)·군사 본부 홀(Military) 24x16칸은 문화권 묶음별 그림 (거주 지구 거리와 같은 10묶음)
 * - 용병단 본부 방·군사 지휘통제실 18x12칸은 모든 문화권이 같은 그림 한 장
 * 걷기 막힘은 기존 칸 계산(벽·가구 칸)을 그대로 쓰고, 그림은 그 칸에 맞춰 만들었다.
 */
import { getPublicUrl, readIllusFlag } from './illustratedCityMaps';
import { DISTRICT_ILLUS_CULTURES, RESIDENTIAL_STREET_GROUP } from './illustratedDistrictMaps';

export type FactionIllusKind = 'Mercenary' | 'Military';
export type FactionIllusRoom = null | 'joined_faction' | 'own_group' | 'military_command';

export interface FactionIllusRect {
    x: number;
    y: number;
    w: number;
    h: number;
}

/** 가림 마스크가 만들어진 용병·군사 그림 (maps/faction/occ/<그림 이름>.png 와 _depth.png) */
export const FACTION_OCC_KEYS: ReadonlySet<string> = new Set<string>([
    'merc_abyssalon', 'merc_africa', 'merc_americas', 'merc_arid', 'merc_east_asia', 'merc_europe', 'merc_feraldia', 'merc_hq', 'merc_northern_europe', 'merc_southern_europe', 'merc_south_asia', 'merc_sylvanar', 'mil_abyssalon', 'mil_africa', 'mil_americas', 'mil_arid', 'mil_cmd', 'mil_east_asia', 'mil_europe', 'mil_feraldia', 'mil_northern_europe', 'mil_southern_europe', 'mil_south_asia', 'mil_sylvanar'
]);

const factionOcc = (image: string): IllustratedFactionDef['occ'] => {
    const stem = image.replace(/^maps\/faction\//, '').replace(/\.webp$/, '');
    return FACTION_OCC_KEYS.has(stem)
        ? { image, occluderMask: `maps/faction/occ/${stem}.png`, depthMap: `maps/faction/occ/${stem}_depth.png` }
        : undefined;
};

export interface IllustratedFactionDef {
    image: string;
    /** 그림에서 따로 만든 가림(물체 모양 마스크 + 밑단 깊이 지도). 앞쪽 문·난간 뒤를 지날 때 쓴다 */
    occ?: { image: string; occluderMask: string; depthMap: string };
    cols: number;
    rows: number;
    /** 걸을 수 없는 곳 (px). 벽·가구 밑부분 */
    blocks: FactionIllusRect[];
    /** 출구 가로대 앞에서 나가지는 선 (px). 가로대 자체는 막아 두고, 출구 폭 안에서 이 선 아래로 닿으면 나간다 */
    exitY?: number;
    /** NPC 번호 → 그림에 맞춘 자리 (타일) */
    npcPos: Record<string, [number, number]>;
    /** 가구 이름표를 얹을 자리 (px, 가운데·아래쪽 기준) */
    labelAt: Record<string, { x: number; y: number }>;
    /** 입구·게시판 상호작용이 되는 기준점 (px) */
    interactAt: Record<string, { x: number; y: number }>;
    /** 길드 용병이 처음 서는 자리 (타일) */
    roamerSpots?: [number, number][];
}

const B = (x: number, y: number, w: number, h: number): FactionIllusRect => ({ x, y, w, h });

/**
 * 그림의 좌우 벽은 위로 갈수록 안쪽으로 비스듬히 들어와 있어서 세로 직선 막힘으로는 위쪽에서 벽 위에 설 수 있다.
 * 벽 안쪽 경계(바닥이 시작되는 선)를 기울기대로 따라가는 40px 단위 계단 막힘을 만든다.
 * xl0·xr0: y0에서 왼쪽·오른쪽 벽 안쪽 경계의 x, kl·kr: 아래로 1px 내려갈 때 바깥쪽으로 벌어지는 양
 */
const slantWalls = (yTop: number, yBot: number, y0: number, xl0: number, kl: number, xr0: number, kr: number, W: number): FactionIllusRect[] => {
    const out: FactionIllusRect[] = [];
    for (let y = yTop; y < yBot; y += 40) {
        const h = Math.min(40, yBot - y);
        // 발이 벽 밑단에 딱 붙지 않게 안쪽으로 14px 여유를 둔다
        const xl = Math.round(Math.max(0, xl0 - kl * (y - y0))) + 14;
        const xr = Math.round(Math.min(W, xr0 + kr * (y - y0))) - 14;
        if (xl > 0) out.push(B(0, y, xl, h));
        if (xr < W) out.push(B(xr, y, W - xr, h));
    }
    return out;
};

/** 길드 홀 (24x16칸 = 960x640px) */
const MERC_MAIN = {
    blocks: [
        B(0, 0, 960, 175), B(388, 175, 185, 72), ...slantWalls(160, 555, 160, 149, 0.35, 827, 0.32, 960),
        B(0, 555, 400, 85), B(560, 555, 400, 85),
        // 출구 앞 가로대: 밟고 서지 못하게 막고, 닿으면 나간다 (exitY)
        B(400, 480, 160, 160),
        B(95, 370, 75, 28), B(770, 320, 110, 75), B(190, 430, 125, 95), B(675, 450, 85, 55)
    ],
    exitY: 472,
    npcPos: {
        merc_reg: [11.5, 5.3] as [number, number],
        merc_black: [6.2, 4.6] as [number, number],
        merc_board: [16.9, 4.6] as [number, number],
        merc_join: [3.0, 11.4] as [number, number]
    },
    labelAt: {
        merc_reception_desk: { x: 480, y: 162 },
        merc_bounty_board: { x: 238, y: 76 },
        merc_quest_board: { x: 722, y: 76 },
        district_general_shop: { x: 130, y: 268 },
        district_weapon_shop: { x: 822, y: 268 }
    },
    interactAt: {} as Record<string, { x: number; y: number }>,
    roamerSpots: [[4, 5.6], [8, 6.2], [15.5, 6.4], [8.6, 11], [15, 11.6], [17.5, 13]] as [number, number][]
};

/** 군사 본부 홀 (24x16칸) */
const MIL_MAIN = {
    blocks: [
        B(0, 0, 960, 135), B(425, 165, 135, 70), B(615, 120, 80, 50), ...slantWalls(135, 555, 135, 144, 0.37, 827, 0.36, 960),
        B(115, 300, 25, 50), B(225, 440, 100, 65), B(655, 445, 85, 45),
        B(0, 555, 400, 85), B(560, 555, 400, 85),
        B(400, 480, 160, 160)
    ],
    exitY: 472,
    npcPos: {
        mil_enlist: [8.6, 11.6] as [number, number],
        mil_duty: [11.5, 5.5] as [number, number],
        mil_cmd_guard: [20.4, 8.5] as [number, number]
    },
    labelAt: {
        mil_strategy_table: { x: 492, y: 150 },
        mil_war_board: { x: 655, y: 112 },
        mil_command_podium: { x: 905, y: 236 }
    },
    interactAt: { mil_command_podium: { x: 862, y: 340 } } as Record<string, { x: number; y: number }>
};

/** 용병단 본부 방 (18x12칸 = 720x480px) */
const MERC_HQ = {
    blocks: [
        B(0, 0, 720, 150), B(305, 175, 110, 45), B(280, 175, 25, 35), B(415, 175, 25, 35), B(560, 150, 60, 40),
        ...slantWalls(150, 400, 150, 77, 0.28, 656, 0.2, 720), B(45, 255, 100, 65), B(585, 260, 45, 30), B(630, 290, 40, 50),
        B(0, 400, 280, 80), B(440, 400, 280, 80),
        B(280, 362, 160, 118)
    ],
    exitY: 355,
    npcPos: {
        jf_leader: [8.5, 4.3] as [number, number],
        jf_trainer: [12.8, 6.2] as [number, number],
        og_staff: [8.5, 4.3] as [number, number],
        og_trainer: [12.8, 6.2] as [number, number]
    },
    labelAt: {
        merc_reception_desk: { x: 360, y: 150 },
        merc_briefing_table: { x: 360, y: 150 },
        merc_training_dummy: { x: 605, y: 212 }
    },
    interactAt: {} as Record<string, { x: number; y: number }>
};

/** 군사 지휘통제실 (18x12칸) */
const MIL_CMD = {
    blocks: [
        B(0, 0, 720, 125), B(280, 125, 160, 72), B(110, 140, 45, 35), B(565, 140, 45, 35),
        ...slantWalls(125, 400, 125, 84, 0.28, 651, 0.2, 720), B(55, 255, 105, 65), B(600, 260, 55, 60),
        B(0, 400, 280, 80), B(440, 400, 280, 80),
        B(280, 362, 160, 118)
    ],
    exitY: 355,
    npcPos: {
        mc_cmd: [8.5, 4.5] as [number, number]
    },
    labelAt: {
        mil_command_podium: { x: 360, y: 118 },
        mil_dispatch_desk: { x: 108, y: 248 },
        mil_training_dummy: { x: 628, y: 252 }
    },
    interactAt: {} as Record<string, { x: number; y: number }>
};

export const findIllustratedFactionMap = (
    cultureKey: string,
    kind: FactionIllusKind,
    room: FactionIllusRoom
): IllustratedFactionDef | undefined => {
    if (readIllusFlag() === 'off') return undefined;
    if (!DISTRICT_ILLUS_CULTURES.has(cultureKey)) return undefined;
    if (room === 'joined_faction' || room === 'own_group') {
        const image = 'maps/faction/merc_hq.webp';
        return { image, cols: 18, rows: 12, ...MERC_HQ, occ: factionOcc(image) };
    }
    if (room === 'military_command') {
        const image = 'maps/faction/mil_cmd.webp';
        return { image, cols: 18, rows: 12, ...MIL_CMD, occ: factionOcc(image) };
    }
    const group = RESIDENTIAL_STREET_GROUP[cultureKey];
    if (!group) return undefined;
    if (kind === 'Mercenary') {
        const image = `maps/faction/merc_${group}.webp`;
        return { image, cols: 24, rows: 16, ...MERC_MAIN, occ: factionOcc(image) };
    }
    const image = `maps/faction/mil_${group}.webp`;
    return { image, cols: 24, rows: 16, ...MIL_MAIN, occ: factionOcc(image) };
};

export const getIllustratedFactionUrl = (def: IllustratedFactionDef): string => getPublicUrl(def.image);

export const isFactionPointBlocked = (def: IllustratedFactionDef, tileSize: number, px: number, py: number): boolean => {
    if (px < 0 || py < 0 || px >= def.cols * tileSize || py >= def.rows * tileSize) return true;
    for (const r of def.blocks) {
        if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) return true;
    }
    return false;
};