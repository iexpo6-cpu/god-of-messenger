/**
 * 끼임·막힘 자동 점검 (개발 전용).
 *
 * 그림 지도(도시·상점/주거 지구·용병/군사·학교)마다
 *  1) 시작 자리가 막혀 있지 않은지 (끼임)
 *  2) 시작 자리에서 걸어서 갈 수 있는 땅이 충분히 넓은지 (좁은 틈에 갇힘)
 *  3) 문·출구·상호작용 자리까지 걸어서 닿는지
 *  4) NPC 자리가 막힘 안에 들어가 있지 않은지
 * 를 코드로 검사한다. 캔버스처럼 플레이어를 "점"으로 보고 5px 격자로 flood fill 한다 (도시만 몸 상자 4모서리).
 *
 * 시작 자리·출구 규칙은 각 캔버스에 박혀 있는 값을 그대로 옮긴 것이다 (아래 각 builder 주석 참고).
 * 캔버스의 시작 자리나 출구 조건을 바꾸면 이 파일도 같이 고쳐야 한다.
 *
 * 실행: 개발 서버에서 http://localhost:3010/?tester=walkcheck&illus=on 을 열거나
 *       scripts/walkcheck/run.mjs (ego-browser) 로 결과 요약을 출력한다.
 */
import {
    DISTRICT_ILLUS_CULTURES,
    findIllustratedDistrictMap,
    isDistrictPointBlocked,
    type DistrictIllusKind,
    type DistrictIllusSpot
} from '../services/illustratedDistrictMaps';
import {
    findIllustratedFactionMap,
    isFactionPointBlocked,
    type FactionIllusKind,
    type FactionIllusRoom
} from '../services/illustratedFactionMaps';
import { findIllustratedSchoolMap, isSchoolIllusPointBlocked, type SchoolIllusScene } from '../services/illustratedSchoolMaps';
import { buildCityTilemap, CITY_TILE_SIZE } from '../services/cityTilemapEngine';
import {
    ILLUSTRATED_CULTURES,
    applyIllustratedCityMap,
    findIllustratedCityMap,
    isMapPointBlocked
} from '../services/illustratedCityMaps';
import type { CityTier } from '../types';

export type WalkFamily = '도시' | '상점·주거 지구' | '용병·군사' | '학교';

interface Pt {
    label: string;
    x: number;
    y: number;
}
interface Target {
    label: string;
    x: number;
    y: number;
    /** 원: 반지름. 사각형: w·h */
    r?: number;
    w?: number;
    h?: number;
    /** true 면 못 닿아도 경고만 (게임 규칙을 확실히 모르는 상호작용 자리) */
    warn?: boolean;
}
export interface WalkScenario {
    id: string;
    family: WalkFamily;
    cols: number;
    rows: number;
    ts: number;
    blocked: (x: number, y: number) => boolean;
    starts: Pt[];
    targets: Target[];
    spots: Pt[];
}
export interface WalkIssue {
    scenario: string;
    family: WalkFamily;
    severity: 'error' | 'warn';
    kind: 'start_blocked' | 'pocket' | 'unreachable' | 'spot_blocked' | 'no_front';
    label: string;
    detail: string;
}
export interface WalkReport {
    /** 검사기 자체 시험 결과: false 면 아래 결과를 믿으면 안 된다 */
    selfTestOk: boolean;
    selfTest: string[];
    scenarios: number;
    errors: number;
    warnings: number;
    issues: WalkIssue[];
    byFamily: Record<string, { scenarios: number; errors: number; warnings: number }>;
}

const T = CITY_TILE_SIZE; // 40px
const CELL = 5;
/** 시작 자리에서 걸을 수 있는 땅이 이보다 좁으면 갇힌 것으로 본다 (약 19칸) */
const MIN_AREA = 30000;

const tileC = (t: number) => (t + 0.5) * T;

// ───────────────────────── 검사 엔진 ─────────────────────────

const flood = (s: WalkScenario, sx: number, sy: number) => {
    const W = Math.ceil((s.cols * s.ts) / CELL);
    const H = Math.ceil((s.rows * s.ts) / CELL);
    const seen = new Uint8Array(W * H);
    const q: number[] = [];
    const g0x = Math.min(W - 1, Math.max(0, Math.floor(sx / CELL)));
    const g0y = Math.min(H - 1, Math.max(0, Math.floor(sy / CELL)));
    seen[g0y * W + g0x] = 1;
    q.push(g0x, g0y);
    let n = 0;
    for (let i = 0; i < q.length; i += 2) {
        const gx = q[i];
        const gy = q[i + 1];
        n++;
        for (let d = 0; d < 4; d++) {
            const nx = gx + (d === 0 ? 1 : d === 1 ? -1 : 0);
            const ny = gy + (d === 2 ? 1 : d === 3 ? -1 : 0);
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            const k = ny * W + nx;
            if (seen[k]) continue;
            if (s.blocked((nx + 0.5) * CELL, (ny + 0.5) * CELL)) continue;
            seen[k] = 1;
            q.push(nx, ny);
        }
    }
    return { seen, W, H, area: n * CELL * CELL };
};

const targetReached = (t: Target, f: { seen: Uint8Array; W: number; H: number }) => {
    let x0: number, y0: number, x1: number, y1: number;
    if (t.r !== undefined) {
        x0 = t.x - t.r;
        y0 = t.y - t.r;
        x1 = t.x + t.r;
        y1 = t.y + t.r;
    } else {
        x0 = t.x;
        y0 = t.y;
        x1 = t.x + (t.w || 0);
        y1 = t.y + (t.h || 0);
    }
    const gx0 = Math.max(0, Math.floor(x0 / CELL));
    const gx1 = Math.min(f.W - 1, Math.floor(x1 / CELL));
    const gy0 = Math.max(0, Math.floor(y0 / CELL));
    const gy1 = Math.min(f.H - 1, Math.floor(y1 / CELL));
    for (let gy = gy0; gy <= gy1; gy++) {
        for (let gx = gx0; gx <= gx1; gx++) {
            if (!f.seen[gy * f.W + gx]) continue;
            if (t.r !== undefined) {
                const cx = (gx + 0.5) * CELL;
                const cy = (gy + 0.5) * CELL;
                if (Math.hypot(cx - t.x, cy - t.y) > t.r) continue;
            }
            return true;
        }
    }
    return false;
};

export const runScenario = (s: WalkScenario, note = ''): WalkIssue[] => {
    const issues: WalkIssue[] = [];
    const id = note ? `${s.id} (${note})` : s.id;
    const push = (severity: WalkIssue['severity'], kind: WalkIssue['kind'], label: string, detail: string) =>
        issues.push({ scenario: id, family: s.family, severity, kind, label, detail });

    for (const st of s.starts) {
        if (s.blocked(st.x, st.y)) {
            push('error', 'start_blocked', st.label, `시작 자리 (${Math.round(st.x)}, ${Math.round(st.y)})가 막힘 안에 있음`);
            continue;
        }
        const f = flood(s, st.x, st.y);
        if (f.area < MIN_AREA) {
            push('error', 'pocket', st.label, `시작 자리에서 걸을 수 있는 땅이 너무 좁음 (${Math.round(f.area / (T * T))}칸)`);
            continue;
        }
        for (const t of s.targets) {
            if (!targetReached(t, f)) {
                push(t.warn ? 'warn' : 'error', 'unreachable', `${st.label} → ${t.label}`, `걸어서 닿지 않음 (${Math.round(t.x)}, ${Math.round(t.y)})`);
            }
        }
    }
    for (const sp of s.spots) {
        if (s.blocked(sp.x, sp.y)) {
            push('warn', 'spot_blocked', sp.label, `NPC·소품 자리 (${Math.round(sp.x)}, ${Math.round(sp.y)})가 막힘 안에 있음 (카운터·단상 뒤처럼 의도된 자리일 수 있음)`);
        }
    }
    return issues;
};

// ───────────────────────── 문화권 중복 합치기 ─────────────────────────

interface Merged {
    scenario: WalkScenario;
    cultures: string[];
}
const sigOf = (...parts: unknown[]) => JSON.stringify(parts);
const addMerged = (map: Map<string, Merged>, sig: string, culture: string, make: () => WalkScenario) => {
    const hit = map.get(sig);
    if (hit) {
        hit.cultures.push(culture);
        return;
    }
    map.set(sig, { scenario: make(), cultures: [culture] });
};
const cultureNote = (cultures: string[]) => (cultures.length > 3 ? `${cultures.slice(0, 3).join('·')} 외 ${cultures.length - 3}` : cultures.join('·'));

const exitRect = (x0Tile: number, x1Tile: number, yTop: number, rows: number) => ({
    label: '출구',
    x: x0Tile * T,
    y: yTop,
    w: (x1Tile - x0Tile) * T,
    h: rows * T - yTop
});

// ───────────────────────── 상점·주거 지구 (DistrictRpgCanvas) ─────────────────────────
// 시작 자리: 거리 (12,11)칸, 알현실 (10.5,13.8)칸, 건물 안 (8.5,9.8)칸, 건물에서 나온 자리 = 입구 앞 + 12px
// 출구: 거리 x칸 10~13 / 건물 안 x칸 7~10 / 알현실 x칸 9~12 의 맨 아래 줄
// 상점 입구: 문 앞 (cx, frontY) 에서 약 76px 안
const buildDistrict = (): Merged[] => {
    const out = new Map<string, Merged>();
    const jobs: [DistrictIllusKind, DistrictIllusSpot][] = [
        ['Commercial', 'street'],
        ['Commercial', 'general_shop'],
        ['Commercial', 'weapon_shop'],
        ['Commercial', 'armor_shop'],
        ['Commercial', 'auction_house'],
        ['Residential', 'street'],
        ['Residential', 'inn'],
        ['Residential', 'back_alley'],
        ['Residential', 'prophet_savas'],
        ['Residential', 'memorial'],
        ['RoyalCourt', 'royal_court']
    ];
    for (const [kind, spot] of jobs) {
        for (const culture of DISTRICT_ILLUS_CULTURES) {
            const def = findIllustratedDistrictMap(culture, spot, kind);
            if (!def) continue;
            const sig = sigOf(kind, spot, def.cols, def.rows, def.blocks, def.walkable, def.shops, def.npcSpots);
            addMerged(out, sig, culture, () => {
                const rows = def.rows;
                const blocked = (x: number, y: number) => isDistrictPointBlocked(def, T, x, y);
                const spots: Pt[] = Object.entries(def.npcSpots || {}).map(([k, v]) => ({ label: `NPC ${k}`, x: tileC(v.tx), y: tileC(v.ty) }));
                const id = `${kind === 'RoyalCourt' ? '왕궁 알현실' : kind === 'Commercial' ? '상점 지구' : '주거 지구'} · ${spot}`;
                if (spot === 'street') {
                    const shops = Object.entries(def.shops || {});
                    return {
                        id, family: '상점·주거 지구', cols: def.cols, rows, ts: T, blocked,
                        // 건물에서 나올 때는 들어갈 때 서 있던 자리(문 근처 빈 땅)로 돌아오므로, 문 근처에 닿는지(targets)만 본다
                        starts: [
                            { label: '거리 진입', x: 12 * T, y: 11 * T },
                            { label: '건물에서 돌아옴 기본', x: 12 * T, y: 10 * T }
                        ],
                        targets: [
                            exitRect(10, 14, (rows - 1) * T, rows),
                            ...shops.map(([k, s]) => ({ label: `${k} 입구`, x: s.cx, y: s.frontY, r: 60 }))
                        ],
                        spots
                    };
                }
                if (kind === 'RoyalCourt') {
                    return {
                        id, family: '상점·주거 지구', cols: def.cols, rows, ts: T, blocked,
                        starts: [
                            { label: '알현실 진입', x: 10.5 * T, y: 13.8 * T },
                            { label: '건물 안 진입(공용)', x: 8.5 * T, y: 9.8 * T }
                        ],
                        targets: [exitRect(9, 13, (rows - 1) * T, rows)],
                        spots
                    };
                }
                return {
                    id, family: '상점·주거 지구', cols: def.cols, rows, ts: T, blocked,
                    starts: [{ label: '건물 안 진입', x: 8.5 * T, y: 9.8 * T }],
                    targets: [exitRect(7, 11, (rows - 1) * T, rows)],
                    spots
                };
            });
        }
    }
    return [...out.values()];
};

// ───────────────────────── 용병·군사 (FactionCompoundCanvas) ─────────────────────────
// 시작 자리: 홀 (11.5,11.6)칸, 방 안 (8.5,8.4)칸. 출구: 홀 x칸 10~13 / 방 x칸 7~10 에서 exitY(없으면 맨 아래 줄) 아래
const buildFaction = (): Merged[] => {
    const out = new Map<string, Merged>();
    const jobs: [FactionIllusKind, FactionIllusRoom][] = [
        ['Mercenary', null],
        ['Military', null],
        ['Mercenary', 'joined_faction'],
        ['Military', 'military_command']
    ];
    for (const [kind, room] of jobs) {
        for (const culture of DISTRICT_ILLUS_CULTURES) {
            const def = findIllustratedFactionMap(culture, kind, room);
            if (!def) continue;
            const sig = sigOf(kind, room, def.cols, def.rows, def.blocks, def.exitY, def.npcPos, def.interactAt, def.roamerSpots);
            addMerged(out, sig, culture, () => {
                const sub = !!room;
                const rows = def.rows;
                const yTop = def.exitY ?? (rows - 1) * T;
                const blocked = (x: number, y: number) => isFactionPointBlocked(def, T, x, y);
                const spots: Pt[] = [
                    ...Object.entries(def.npcPos).map(([k, v]) => ({ label: `NPC ${k}`, x: tileC(v[0]), y: tileC(v[1]) })),
                    ...(def.roamerSpots || []).map((v, i) => ({ label: `용병 자리 ${i + 1}`, x: tileC(v[0]), y: tileC(v[1]) }))
                ];
                return {
                    id: `${kind === 'Mercenary' ? '용병 길드' : '군사 본부'} · ${room ? '방 안' : '홀'}`,
                    family: '용병·군사', cols: def.cols, rows, ts: T, blocked,
                    starts: [sub ? { label: '방 진입', x: 8.5 * T, y: 8.4 * T } : { label: '홀 진입', x: 11.5 * T, y: 11.6 * T }],
                    targets: [
                        sub ? exitRect(7, 11, yTop, rows) : exitRect(10, 14, yTop, rows),
                        ...Object.entries(def.interactAt).map(([k, v]) => ({ label: `상호작용 ${k}`, x: v.x, y: v.y, r: 1.5 * T, warn: true }))
                    ],
                    spots
                };
            });
        }
    }
    return [...out.values()];
};

// ───────────────────────── 학교 (SchoolCampusCanvas) ─────────────────────────
// 광장 시작 (exitX 없으면 14, 15.0)칸, 교정 시작 (15, 18.1)칸, 방 시작 (exitX 없으면 9, 10.8)칸
// 건물 문 = 문 앞 자리(doorAnchors) 에서 0.72칸 안. 출구 = y ≥ 광장 16.4칸 / 그 외 (rows-1.25)칸 이고 |x - exitX| ≤ 1.8칸
// 방에서 나올 때: 교정 문 앞 + 1칸 아래, 교정에서 광장으로 나올 때: 광장 문 앞 + 0.6칸 아래
const SCHOOL_ROOMS: SchoolIllusScene[] = [
    'in_office', 'in_training', 'in_library', 'in_classroom_hall', 'in_classroom_martial', 'in_classroom_arcane', 'in_classroom_divine',
    'in_dorm_hall', 'in_dorm_room_m', 'in_dorm_room_f', 'in_club_hall', 'in_club_melee', 'in_club_ranged', 'in_club_magic', 'in_club_council', 'in_club_disc'
];
const buildSchool = (): Merged[] => {
    const out = new Map<string, Merged>();
    const scenes: SchoolIllusScene[] = ['plaza', 'campus_elementary', 'campus_middle', 'campus_high', ...SCHOOL_ROOMS];
    for (const scene of scenes) {
        for (const culture of DISTRICT_ILLUS_CULTURES) {
            const def = findIllustratedSchoolMap(culture, scene);
            if (!def) continue;
            const sig = sigOf(scene, def.cols, def.rows, def.blocks, def.doorAnchors, def.exitX, def.npcSpots, def.propCenters);
            addMerged(out, sig, culture, () => {
                const isPlaza = scene === 'plaza';
                const isCampus = scene.startsWith('campus_');
                const rows = def.rows;
                const exitX = def.exitX ?? Math.floor(def.cols / 2);
                const exitTop = isPlaza ? 16.4 * T : (rows - 1.25) * T;
                const blocked = (x: number, y: number) => isSchoolIllusPointBlocked(def, T, x, y);
                const anchors = Object.entries(def.doorAnchors || {});
                const starts: Pt[] = isPlaza
                    ? [
                          { label: '광장 진입', x: exitX * T, y: 15.0 * T },
                          ...anchors.map(([k, a]) => ({ label: `${k} 교정에서 나옴`, x: a[0] * T, y: (a[1] + 0.6) * T }))
                      ]
                    : isCampus
                      ? [
                            { label: '교정 진입', x: Math.floor(def.cols / 2) * T, y: (rows - 1.9) * T },
                            ...anchors.map(([k, a]) => ({ label: `${k} 에서 나옴`, x: a[0] * T, y: (a[1] + 1.0) * T }))
                        ]
                      : [
                            { label: '방 진입', x: exitX * T, y: (rows - 2.2) * T },
                            // 기숙사 복도는 호실에서 나올 때도 출구 칸(exitX)에서 시작하므로 위 시작 자리와 같다
                            ...(scene === 'in_dorm_hall'
                                ? []
                                : [{ label: '안쪽 방에서 나옴', x: Math.floor(def.cols / 2) * T, y: (rows - 2.2) * T }])
                        ];
                const targets: Target[] = [
                    { label: '출구', x: exitX * T - 1.8 * T, y: exitTop, w: 3.6 * T, h: rows * T - exitTop },
                    ...anchors.map(([k, a]) => ({ label: `${k} 문`, x: a[0] * T, y: a[1] * T, r: 0.72 * T })),
                    ...(def.propCenters || []).flatMap((p, i) =>
                        p ? [{ label: `가구 ${i + 1} 상호작용`, x: p[0] * T, y: p[1] * T, r: 1.9 * T, warn: true } as Target] : []
                    )
                ];
                return {
                    id: `학교 · ${scene}`,
                    family: '학교', cols: def.cols, rows, ts: T, blocked, starts, targets,
                    // 학교 NPC 자리는 칸 가운데 좌표라서 (칸 번호 + 0.5)가 아니라 그대로 곱한다 (캔버스 placeOnIllus 참고)
                    spots: def.npcSpots.map((p, i) => ({ label: `NPC 자리 ${i + 1}`, x: p[0] * T, y: p[1] * T }))
                };
            });
        }
    }
    return [...out.values()];
};

// ───────────────────────── 도시 (CityRpgCanvas) ─────────────────────────
// 시작 자리: spawnPos 칸의 가운데. 몸 상자(가로 20·세로 16)의 네 모서리가 모두 비어야 서 있을 수 있다.
// 시설 입구 앞: 문 아래쪽으로 가까운 서 있을 수 있는 칸
const CITY_SAMPLES: [string, string, string][] = [
    ['아시아', '대한민국', '서울'], ['아시아', '일본', '도쿄'], ['아시아', '중국', '베이징'], ['아시아', '태국', '방콕'],
    ['아시아', '인도', '델리'], ['아시아', '몽골', '울란바토르'], ['아시아', '사우디아라비아', '리야드'],
    ['아프리카', '이집트', '카이로'], ['아프리카', '나이지리아', '라고스'], ['아프리카', '남아공', '케이프타운'],
    ['유럽', '영국', '런던'], ['유럽', '이탈리아', '로마'], ['유럽', '스웨덴', '스톡홀름'], ['유럽', '러시아', '모스크바'],
    ['북아메리카', '미국', '뉴욕'], ['남아메리카', '브라질', '리우데자네이루'], ['오세아니아', '호주', '시드니'],
    ['실바나르', '미르탈 숲연합', '실바나르'], ['페랄디아', '레오니스 투기국', '페랄디아'], ['아비살론', '네크로디움 제국', '아비살론'],
    ['신계', '신계', '신의 거처'], ['마계', '마계', '마왕성']
];
const DOOR_FRONT_OFFSETS: [number, number][] = [
    [0, 1], [0, 2], [1, 1], [-1, 1], [1, 0], [-1, 0], [0, -1], [2, 1], [-2, 1], [0, 3], [1, 2], [-1, 2], [2, 0], [-2, 0], [0, 4],
    [2, 2], [-2, 2], [3, 1], [-3, 1], [1, 3], [-1, 3], [3, 0], [-3, 0], [0, -2], [4, 1], [-4, 1]
];
const BODY: [number, number][] = [[-10, -8], [10, -8], [-10, 8], [10, 8]];

const buildCity = (): { scenario: WalkScenario; note: string }[] => {
    const out: { scenario: WalkScenario; note: string }[] = [];
    const seen = new Set<string>();
    for (const [region, nation, city] of CITY_SAMPLES) {
        for (const tier of ['Village', 'Town', 'City', 'Capital'] as CityTier[]) {
            let base;
            try {
                base = buildCityTilemap({
                    region, nation, city, tier,
                    activeDistricts: ['Gate', 'Commercial', 'Residential', 'Mercenary', 'Military', 'Outskirts', 'Imperial', 'Academic', 'RoyalCourt'] as any,
                    hasBaseInCurrentLocation: false, isElfNation: false, isBeastNation: false, isDemonNation: false,
                    canOpenTranscendentArena: false, canOpenAbyssTower: false, timeLabel: '낮', isMythicBoss: false, bossName: '',
                    baseLevel: 1, playerAge: 20
                });
            } catch {
                continue;
            }
            if (!ILLUSTRATED_CULTURES.has(base.cultureKey)) continue;
            const key = `${base.cultureKey}|${tier}`;
            if (seen.has(key)) continue;
            seen.add(key);
            const def = findIllustratedCityMap(base.cultureKey, tier);
            if (!def) continue;
            const m = applyIllustratedCityMap(base, def);
            const blocked = (x: number, y: number) =>
                x < 0 || y < 0 || x >= m.cols * T || y >= m.rows * T || BODY.some(([dx, dy]) => isMapPointBlocked(m, x + dx, y + dy));
            // 몸 상자 기준으로 문 앞에 설 수 있는 칸 (S3 점검과 같은 탐색 순서)
            const targets: Target[] = [];
            const noFront: Pt[] = [];
            for (const p of m.portals) {
                let found: Pt | null = null;
                for (const [ox, oy] of DOOR_FRONT_OFFSETS) {
                    const tx = p.doorX + ox;
                    const ty = p.doorY + oy;
                    if (tx < 0 || ty < 0 || ty >= m.rows || tx >= m.cols) continue;
                    if (!m.solid[ty][tx] && !blocked(tx * T + T / 2, ty * T + T / 2)) {
                        found = { label: p.id, x: tx * T + T / 2, y: ty * T + T / 2 };
                        break;
                    }
                }
                if (!found) noFront.push({ label: `${p.id} 입구`, x: p.doorX * T + T / 2, y: p.doorY * T + T / 2 });
                else targets.push({ label: `${p.id} 입구 앞`, x: found.x, y: found.y, r: T / 2 });
            }
            out.push({
                note: `${base.cultureKey} · ${tier}`,
                scenario: {
                    id: `도시 · ${base.cultureKey} ${tier}`,
                    family: '도시', cols: m.cols, rows: m.rows, ts: T, blocked,
                    starts: [{ label: '도시 진입', x: m.spawnPos.x * T + T / 2, y: m.spawnPos.y * T + T / 2 }],
                    targets,
                    spots: noFront
                }
            });
        }
    }
    return out;
};

// ───────────────────────── 자체 시험 ─────────────────────────
// 일부러 나쁜 지도를 만들어 검사가 실제로 잡아내는지 확인한다 (검사기 자체가 고장 나면 "문제 없음"만 나오기 때문)
export const walkCheckSelfTest = (): { ok: boolean; detail: string[] } => {
    const rect = (x: number, y: number, w: number, h: number) => (px: number, py: number) => px >= x && px < x + w && py >= y && py < y + h;
    const mk = (blocked: (x: number, y: number) => boolean, starts: Pt[], targets: Target[], spots: Pt[] = []): WalkScenario => ({
        id: 'selftest', family: '학교', cols: 10, rows: 10, ts: T, blocked, starts, targets, spots
    });
    const wall = rect(0, 190, 400, 20); // 가로 벽으로 지도를 위아래로 가른다
    const inWall = (x: number, y: number) => x < 0 || y < 0 || x >= 400 || y >= 400 || wall(x, y);
    const cases: [string, WalkScenario, WalkIssue['kind'] | 'none'][] = [
        ['시작 자리가 벽 안', mk(inWall, [{ label: 's', x: 100, y: 200 }], []), 'start_blocked'],
        ['벽 너머 목표', mk(inWall, [{ label: 's', x: 100, y: 50 }], [{ label: 't', x: 100, y: 350, r: 20 }]), 'unreachable'],
        ['좁은 구멍에 갇힘', mk((x, y) => x < 0 || y < 0 || x >= 400 || y >= 400 || !(x >= 100 && x < 140 && y >= 100 && y < 140), [{ label: 's', x: 120, y: 120 }], []), 'pocket'],
        ['막힘 안 NPC 자리', mk(inWall, [{ label: 's', x: 100, y: 50 }], [], [{ label: 'n', x: 100, y: 200 }]), 'spot_blocked'],
        ['정상 지도', mk(inWall, [{ label: 's', x: 100, y: 50 }], [{ label: 't', x: 300, y: 100, r: 20 }]), 'none']
    ];
    const detail: string[] = [];
    let ok = true;
    for (const [name, sc, want] of cases) {
        const got = runScenario(sc).map(i => i.kind);
        const pass = want === 'none' ? got.length === 0 : got.includes(want);
        if (!pass) ok = false;
        detail.push(`${pass ? '통과' : '실패'} · ${name} (기대 ${want}, 결과 ${got.join(',') || '없음'})`);
    }
    return { ok, detail };
};

// ───────────────────────── 전체 실행 ─────────────────────────

export const runAllWalkChecks = (): WalkReport => {
    const issues: WalkIssue[] = [];
    const byFamily: WalkReport['byFamily'] = {};
    const tally = (family: string, list: WalkIssue[]) => {
        const f = (byFamily[family] = byFamily[family] || { scenarios: 0, errors: 0, warnings: 0 });
        f.scenarios++;
        f.errors += list.filter(i => i.severity === 'error').length;
        f.warnings += list.filter(i => i.severity === 'warn').length;
        issues.push(...list);
    };
    for (const list of [buildDistrict(), buildFaction(), buildSchool()]) {
        for (const m of list) tally(m.scenario.family, runScenario(m.scenario, cultureNote(m.cultures)));
    }
    for (const c of buildCity()) {
        const list = runScenario(c.scenario, c.note);
        // 도시는 문 앞에 설 칸이 없는 입구를 spots 로 넘겨 두었으므로 별도 종류로 바꿔 준다
        for (const i of list) if (i.kind === 'spot_blocked') (i as WalkIssue).kind = 'no_front';
        tally(c.scenario.family, list);
    }
    const errors = issues.filter(i => i.severity === 'error').length;
    const st = walkCheckSelfTest();
    return {
        selfTestOk: st.ok,
        selfTest: st.detail,
        scenarios: Object.values(byFamily).reduce((a, b) => a + b.scenarios, 0),
        errors,
        warnings: issues.length - errors,
        issues,
        byFamily
    };
};
