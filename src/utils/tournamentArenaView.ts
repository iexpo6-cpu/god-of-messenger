import { Character, TournamentEntrant } from '../types';
import { findEntrantCompanion, findTournamentEntrant, stripEntrantName } from '../services/tournamentBracketService';
import {
    DIRECTION_ROW_MAP,
    RPG_SPRITE_CATALOG,
    SpriteDirection,
    getCachedRpgSpriteImage,
    getRpgSpriteUrlByKey,
    mapRegionToSpriteKey,
    resolveEntityRpgSprite
} from '../services/rpgSpriteManifest';

/**
 * 토너먼트 경기장 공용 그리기
 * - 전투장(위에서 내려다본 그림)과 입장 화면(정면 그림)의 배경을 불러오고,
 *   관중석을 실제 RPG 캐릭터 시트(반 친구·담임 선생님·주민)로 채운다.
 * - 그림 파일이 없으면 단순한 돌계단 관중석으로 대신 그린다.
 */

const visualUrl = (path: string) => {
    const base = (import.meta as any).env?.BASE_URL || './';
    return `${base.endsWith('/') ? base : `${base}/`}assets/visuals/${path}`;
};

const artCache = new Map<string, HTMLImageElement | null>();
const getArt = (path: string): HTMLImageElement | null => {
    if (artCache.has(path)) return artCache.get(path) || null;
    artCache.set(path, null);
    const img = new Image();
    img.onload = () => artCache.set(path, img);
    img.src = visualUrl(path);
    return null;
};

export const GRAND_ARENA_KEY = 'grand_arena';
export const TRANSCENDENT_ARENA_KEY = 'transcendent_arena';

/**
 * 대회 규모별 관중석 단수. 교내 대회는 한 겹, 큰 대회일수록 바깥으로 관중석이 더 쌓인다.
 * 그림 파일도 단수마다 따로 있다 (<이름>_<top|stage>_<단수>.webp)
 */
export const getArenaDecks = (tournamentKey?: string): number => {
    if (tournamentKey === TRANSCENDENT_ARENA_KEY) return 4;
    if (tournamentKey === GRAND_ARENA_KEY || tournamentKey === 'high_world') return 3;
    return tournamentKey === 'high_national' ? 2 : 1;
};

/** 대회별 경기장 그림. top은 위에서 내려다본 전투장, stage는 정면에서 본 입장 화면 */
const arenaArt = (tournamentKey: string | undefined, view: 'top' | 'stage', decks: number): HTMLImageElement | null => {
    const name = tournamentKey === GRAND_ARENA_KEY || tournamentKey === TRANSCENDENT_ARENA_KEY ? tournamentKey : 'tournament_arena';
    return getArt(`backgrounds/${name}_${view}${decks > 1 ? `_${decks}` : ''}.webp`);
};

const hashText = (str: string): number => {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return (h >>> 0) % 2147483647;
};

const makeRandom = (seed: number) => {
    let s = seed || 1;
    return () => {
        s = (s * 48271) % 2147483647;
        return s / 2147483647;
    };
};

/**
 * 대진표의 상대는 이름만 있으므로 이름으로 외형을 정한다.
 * 입장 화면과 전투장이 같은 함수를 써서 같은 사람으로 보인다.
 */
export const guessTournamentGender = (opponentName: string): 'male' | 'female' =>
    hashText(opponentName.replace(/\[.*?\]/g, '').trim()) % 2 ? 'female' : 'male';

/** 대진표 명단에 있는 선수의 외형. 동료·반 친구는 평소 모습 그대로 나온다 */
const companionSpriteCache = new WeakMap<object, string>();
export const resolveEntrantSprite = (entrant: TournamentEntrant, character?: Character): string => {
    const loc = character?.currentLocation;
    if (entrant.kind === 'clone' && character) return resolveEntityRpgSprite(character as any).url;
    const companion = findEntrantCompanion(character, entrant);
    if (companion) {
        let url = companionSpriteCache.get(companion);
        if (!url) {
            url = resolveEntityRpgSprite(companion as any, loc?.region, loc?.nation).url;
            companionSpriteCache.set(companion, url);
        }
        return url;
    }
    if (entrant.kind === 'classmate' || entrant.kind === 'rival') {
        return resolveEntityRpgSprite({ id: entrant.refId, name: entrant.name, gender: entrant.gender }, loc?.region, loc?.nation || character?.nation).url;
    }
    const isHome = entrant.nation && entrant.nation === loc?.nation;
    return resolveEntityRpgSprite({
        id: `tournament_${entrant.name}`,
        name: entrant.name,
        gender: entrant.gender,
        region: isHome ? loc?.region : undefined,
        nation: entrant.nation
    }).url;
};

/** 대진표에 있으면 그 성별을, 없으면 이름으로 정한 성별을 쓴다 */
export const getTournamentOpponentGender = (opponentName: string, character?: Character): 'male' | 'female' => {
    const entrant = findTournamentEntrant(character, opponentName);
    return entrant ? (entrant.gender === '남성' ? 'male' : 'female') : guessTournamentGender(opponentName);
};

const opponentSpriteCache = new Map<string, string>();
export const resolveTournamentOpponentSprite = (opponentName: string, character?: Character): string => {
    const entrant = findTournamentEntrant(character, opponentName);
    if (entrant) return resolveEntrantSprite(entrant, character);
    const loc = character?.currentLocation;
    const cacheKey = `${opponentName}|${character?.schoolData?.currentTournament?.key || ''}|${loc?.region || ''}|${loc?.nation || ''}`;
    const cached = opponentSpriteCache.get(cacheKey); // 전투장이 매 프레임 부르므로 기억해 둔다
    if (cached) return cached;
    const rep = opponentName.match(/\[(.+?) 대표\]/)?.[1];
    const name = stripEntrantName(opponentName);
    const isWorld = character?.schoolData?.currentTournament?.key === 'high_world';
    const nation = (isWorld && rep) || character?.currentLocation?.nation || character?.nation;
    const region = isWorld && rep ? undefined : character?.currentLocation?.region;
    const url = resolveEntityRpgSprite({
        id: `tournament_${name}`,
        name,
        gender: guessTournamentGender(name),
        region,
        nation
    }).url;
    opponentSpriteCache.set(cacheKey, url);
    return url;
};

export interface TournamentCrowdCast {
    /** 앞줄에 앉는 아는 얼굴 (반 친구·담임 선생님) */
    friends: string[];
    others: string[];
}

/** 관중으로 앉을 캐릭터 시트 주소 모음 */
export const buildTournamentCrowdCast = (character?: Character, tournamentKey?: string): TournamentCrowdCast => {
    const isTranscendent = tournamentKey === TRANSCENDENT_ARENA_KEY;
    const isArena = tournamentKey === GRAND_ARENA_KEY || isTranscendent;
    const school = isArena ? undefined : character?.schoolData;
    const region = character?.currentLocation?.region;
    const nation = character?.currentLocation?.nation || character?.nation;
    const known = [school?.homeroomTeacher, ...(school?.classmates || [])].filter(Boolean).slice(0, 24);
    // 교정 캔버스와 같은 방식(id·이름·성별)으로 골라 반 친구가 같은 모습으로 보이게 한다
    const friends = known.map((s: any) => resolveEntityRpgSprite({ id: s.id, name: s.name, gender: s.gender }, region, nation).url);
    // 두 아레나는 동료들이 앞줄에서 응원한다
    if (isArena) (character?.companions || []).filter(c => c && !c.isMonster && !c.isDead).forEach(c => friends.push(resolveEntityRpgSprite(c as any, region, nation).url));

    const isWorld = tournamentKey === 'high_world' || isArena;
    const regionKey = mapRegionToSpriteKey(region, nation);
    const pool = RPG_SPRITE_CATALOG.filter(item => {
        // 만신전에는 신계·마계·이종족의 초월자들이 모인다
        if (isTranscendent) return item.tag === 'NPC' ? /royal|noble/.test(item.key) : item.tag !== '인간계';
        if (item.tag === 'NPC') return (isArena ? /civil|elder|merchant|guard/ : /child|civil|teacher|student|streetkid|elder/).test(item.key) || (isWorld && /royal|noble/.test(item.key));
        return isWorld || item.tag === '인간계' || item.regionKey === regionKey;
    });
    const rnd = makeRandom(hashText(`${tournamentKey || 'school'}|${nation || ''}`));
    const shuffled = pool
        .map(item => ({ item, w: rnd() - ((isTranscendent ? item.tag === '신계' : !isWorld && item.regionKey === regionKey) ? 0.45 : 0) }))
        .sort((a, b) => a.w - b.w)
        .slice(0, 40);
    return { friends: Array.from(new Set(friends)), others: shuffled.map(({ item }) => getRpgSpriteUrlByKey(item.key)) };
};

export interface CrowdSeat {
    x: number;
    y: number;
    size: number;
    dir: SpriteDirection;
    url: string;
    phase: number;
    /** 파도타기 순서 (0~1) */
    wave: number;
    /** 몸을 자주 흔드는 정도 (0~1) */
    energy: number;
}

const castPicker = (cast: TournamentCrowdCast, rnd: () => number) => {
    let friendIdx = 0;
    return (nearRing: boolean): string => {
        if (nearRing && friendIdx < cast.friends.length && rnd() < 0.5) return cast.friends[friendIdx++];
        const list = cast.others.length > 0 ? cast.others : cast.friends;
        return list[Math.floor(rnd() * list.length)] || '';
    };
};

// ── 전투장(위에서 내려다본 모습) ─────────────────────────────────────

/** 그림 크기와 그림 속 바닥 영역 (px). 바닥이 전투장 전체에 맞도록 그림을 늘려 깐다 */
const TOP_ART = { w: 2000, h: 1475, x0: 345, x1: 1657, y0: 328, y1: 1188 };

const topScale = (arenaW: number, arenaH: number) => ({
    sx: arenaW / (TOP_ART.x1 - TOP_ART.x0),
    sy: arenaH / (TOP_ART.y1 - TOP_ART.y0)
});

/**
 * 바깥 단은 첫 단의 계단·의자 구간을 이어 붙여 만든 것이라, 한 단 나갈 때마다 좌우·위아래로 이만큼 커진다 (그림 px).
 * EDGE는 여러 단 그림의 가장자리에서 잘라 낸 폭이다.
 */
const DECK = { x: 356, y: 400 * (TOP_ART.h / 1547) };
const EDGE = { x: 26, y: 8 * (TOP_ART.h / 1547) };

/** 관중석까지 포함한 경기장 그림이 차지하는 범위 (전투장 좌표) */
export const getTournamentTopRect = (arenaW: number, arenaH: number, tournamentKey?: string) => {
    const { sx, sy } = topScale(arenaW, arenaH);
    const n = getArenaDecks(tournamentKey) - 1;
    const ex = n > 0 ? EDGE.x : 0;
    const ey = n > 0 ? EDGE.y : 0;
    return {
        x: (ex - DECK.x * n - TOP_ART.x0) * sx,
        y: (ey - DECK.y * n - TOP_ART.y0) * sy,
        w: (TOP_ART.w + DECK.x * 2 * n - ex * 2) * sx,
        h: (TOP_ART.h + DECK.y * 2 * n - ey) * sy
    };
};

/** 그림 속 긴 의자 위치 (그림 px): 위·아래는 [발끝 y, 바깥쪽 끝 x], 옆은 [x, 위 y, 아래 y] */
const TOP_BENCHES: Array<[number, number]> = [[166, 262], [195, 287], [224, 312]];
const BOTTOM_BENCHES: Array<[number, number]> = [[1286, 312], [1312, 284], [1338, 260]];
const SIDE_BENCHES: Array<[number, number, number]> = [[258, 300, 1225], [228, 284, 1240], [198, 264, 1250], [167, 248, 1262]];

export const buildTournamentTopSeats = (arenaW: number, arenaH: number, cast: TournamentCrowdCast, tournamentKey?: string): CrowdSeat[] => {
    const rnd = makeRandom(hashText(`${arenaW}x${arenaH}`));
    const pick = castPicker(cast, rnd);
    const { sx, sy } = topScale(arenaW, arenaH);
    const seats: CrowdSeat[] = [];
    let deck = 0;
    // ax, ay는 그 단의 그림 px (안쪽 단일수록 가운데에 놓인다)
    const add = (ax: number, ay: number, dir: SpriteDirection, nearRing: boolean) => {
        if (rnd() < 0.08) return; // 빈자리
        const x = (ax - DECK.x * deck + (rnd() - 0.5) * 8 - TOP_ART.x0) * sx;
        const y = (ay - DECK.y * deck - TOP_ART.y0) * sy;
        const ang = Math.atan2((y - arenaH / 2) / arenaH, (x - arenaW / 2) / arenaW);
        seats.push({ x, y, size: 58, dir, url: pick(nearRing), phase: rnd() * Math.PI * 2, wave: (ang + Math.PI) / (Math.PI * 2), energy: rnd() });
    };
    const row = (y: number, outerX: number, dir: SpriteDirection, near: boolean) => {
        // 가운데 출입구와 계단은 비워 둔다
        const spans = [[outerX, 534]];
        for (let k = 0; k <= deck; k++) spans.push([632 + DECK.x * k, 889 + DECK.x * k]);
        for (const [a, b] of spans) {
            for (let x = a + 14; x <= b - 10; x += 34) {
                add(x, y, dir, near);
                add(TOP_ART.w + DECK.x * 2 * deck - x, y, dir, near);
            }
        }
    };
    for (deck = 0; deck < getArenaDecks(tournamentKey); deck++) {
        const first = deck === 0;
        const grow = DECK.y * 2 * deck;
        TOP_BENCHES.forEach(([y, x], i) => row(y, x, 'down', first && i === 2));
        BOTTOM_BENCHES.forEach(([y, x], i) => row(y + grow, x, 'up', first && i === 0));
        SIDE_BENCHES.forEach(([x, y0, y1], i) => {
            for (let y = y0 + (i % 2) * 18; y <= y1 + grow; y += 37) {
                // 옆 계단은 한 단마다 두 개씩 늘어난다
                const k = Math.max(0, Math.min(deck * 2, Math.round((y - 747) / DECK.y)));
                if (Math.abs(y - 747 - DECK.y * k) < 79) continue;
                add(x, y, 'right', first && i === 0);
                add(TOP_ART.w + DECK.x * 2 * deck - x, y, 'left', first && i === 0);
            }
        });
    }
    return seats.sort((a, b) => a.y - b.y);
};

const drawTopFallback = (ctx: CanvasRenderingContext2D, arenaW: number, arenaH: number, tournamentKey?: string) => {
    const r = getTournamentTopRect(arenaW, arenaH, tournamentKey);
    const padX = -r.x;
    const padY = -r.y;
    const tiers = ['#2b2a33', '#383641', '#46434f', '#55515d'];
    tiers.forEach((color, i) => {
        const k = 1 - i / tiers.length;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(-padX * k, -padY * k, arenaW + padX * 2 * k, arenaH + padY * 2 * k, 40 - i * 6);
        ctx.fill();
    });
};

/** 전투장 바닥까지 포함한 경기장 그림. 그림이 아직 없으면 false (호출한 쪽이 기존 바닥을 그린다) */
export const drawTournamentTopBackdrop = (ctx: CanvasRenderingContext2D, arenaW: number, arenaH: number, tournamentKey?: string): boolean => {
    const decks = getArenaDecks(tournamentKey);
    const art = arenaArt(tournamentKey, 'top', decks);
    const core = decks > 1 ? arenaArt(tournamentKey, 'top', 1) : null;
    if (!art) {
        drawTopFallback(ctx, arenaW, arenaH, tournamentKey);
        return false;
    }
    const r = getTournamentTopRect(arenaW, arenaH, tournamentKey);
    ctx.drawImage(art, r.x, r.y, r.w, r.h);
    if (core) {
        // 여러 단 그림은 크게 줄여 둔 것이라, 싸움이 벌어지는 가운데는 선명한 그림을 덧그린다
        const { sx, sy } = topScale(arenaW, arenaH);
        const [cx, cy, cw, ch] = [105, 82, 1790, 1352];
        const fx = core.width / TOP_ART.w;
        const fy = core.height / TOP_ART.h;
        ctx.drawImage(core, cx * fx, cy * fy, cw * fx, ch * fy, (cx - TOP_ART.x0) * sx, (cy - TOP_ART.y0) * sy, cw * sx, ch * sy);
    }
    return true;
};

// ── 관중 움직임 (두 화면 공용) ───────────────────────────────────────

const WAVE_MS = 9000;

/** 관중이 수천 명이면 큰 시트를 매번 줄여 그리는 값이 크다. 화면 크기에 맞춰 미리 줄여 둔 시트를 쓴다 */
const smallSheets = new WeakMap<HTMLImageElement, Map<number, HTMLCanvasElement>>();
const getCrowdSheet = (img: HTMLImageElement, pixelSize: number): HTMLImageElement | HTMLCanvasElement => {
    let frame = 16;
    while (frame < pixelSize) frame *= 2;
    if (frame >= img.width / 3) return img;
    let sizes = smallSheets.get(img);
    if (!sizes) {
        sizes = new Map();
        smallSheets.set(img, sizes);
    }
    let sheet = sizes.get(frame);
    if (!sheet) {
        sheet = document.createElement('canvas');
        sheet.width = frame * 3;
        sheet.height = Math.round((img.height / img.width) * frame * 3);
        const c = sheet.getContext('2d');
        if (!c) return img;
        c.imageSmoothingQuality = 'high';
        c.drawImage(img, 0, 0, sheet.width, sheet.height);
        sizes.set(frame, sheet);
    }
    return sheet;
};

/**
 * 관중 그리기. 평소엔 몸을 조금씩 흔들고, 주기적으로 파도타기가 한 바퀴 돈다.
 * excite(0~1)가 크면 모두 뛰며 환호한다.
 */
export const drawCrowd = (
    ctx: CanvasRenderingContext2D,
    seats: CrowdSeat[],
    now: number,
    excite = 0,
    view?: { x0: number; y0: number; x1: number; y1: number },
    /** 바닥이 눕혀 그려지는 화면에서는 그 비율을 주면 관중은 눌리지 않게 세운다 */
    squash = 1
) => {
    const wavePos = (now % WAVE_MS) / WAVE_MS;
    const pixelScale = ctx.getTransform().a;
    for (const s of seats) {
        if (view && (s.x < view.x0 - s.size || s.x > view.x1 + s.size || s.y < view.y0 - s.size || s.y > view.y1 + s.size)) continue;
        const source = getCachedRpgSpriteImage(s.url);
        if (!source) continue;
        const img = getCrowdSheet(source, s.size * pixelScale);
        let gap = Math.abs(s.wave - wavePos);
        gap = Math.min(gap, 1 - gap);
        const waveLift = gap < 0.05 ? 1 - gap / 0.05 : 0;
        const hop = Math.abs(Math.sin(now * 0.009 + s.phase)) * Math.max(excite, s.energy > 0.72 ? 0.45 : 0);
        const lift = Math.max(waveLift, hop);
        const moving = lift > 0.12;
        const col = moving ? (Math.floor(now / 170 + s.phase * 3) % 2 === 0 ? 0 : 2) : 1;
        const fw = img.width / 3;
        const fh = img.height / 4;
        ctx.drawImage(
            img,
            col * fw,
            DIRECTION_ROW_MAP[s.dir] * fh,
            fw,
            fh,
            s.x - s.size / 2,
            s.y - (s.size * 0.86 + lift * s.size * 0.2) / squash,
            s.size,
            s.size / squash
        );
    }
};

// ── 입장 화면(정면에서 본 모습, 1280×720 기준) ────────────────────────

export const STAGE_W = 1280;
export const STAGE_H = 720;
/** 선수가 서는 바닥 높이 (발끝 기준) */
export const STAGE_FLOOR_Y = 612;

/**
 * 관중석 줄(뒷줄 → 앞줄). y는 나무 의자 높이, x0은 가운데 구역의 왼쪽 끝, side는 통로 바깥쪽 자투리 의자의 끝 (좌우 대칭).
 * 값은 1280×720 기준이며 그림의 의자 위치와 짝을 이룬다.
 */
const STAGE_ROWS: Array<{ y: number; x0: number; side: number; size: number; step: number }> = [
    { y: 230, x0: 64, side: 10, size: 56, step: 39 },
    { y: 263, x0: 82, side: 24, size: 60, step: 42 },
    { y: 299, x0: 102, side: 40, size: 64, step: 45 },
    { y: 338, x0: 124, side: 58, size: 69, step: 48 },
    { y: 381, x0: 146, side: 78, size: 74, step: 52 }
];
/** 여러 단 경기장: 한 단의 원본 크기(1280 기준)와 위 단으로 갈수록 작아지는 비율 */
const STAGE_DECK = { benchTop: 224.8, wallTop: 493.6, wallBottom: 524, baseY: 516, shrink: 0.9 };

/** 아래 단부터 [확대율, 그림 위쪽 끝 y]. 배경 그림도 같은 식으로 쌓았다 */
const stageDeckLayout = (decks: number): Array<{ k: number; top: number }> => {
    if (decks <= 1) return [{ k: 1, top: 0 }];
    const { benchTop, wallTop, wallBottom, baseY, shrink } = STAGE_DECK;
    let total = wallBottom - benchTop + benchTop * shrink ** (decks - 1);
    for (let d = 1; d < decks; d++) total += (wallTop - benchTop) * shrink ** d;
    const out: Array<{ k: number; top: number }> = [];
    let y = baseY;
    for (let d = 0; d < decks; d++) {
        const k = (baseY / total) * shrink ** d;
        const top = y - (d === 0 ? wallBottom : wallTop) * k;
        out.push({ k, top });
        y = top + benchTop * k;
    }
    return out;
};

const STAGE_BENDS = 300; // 이 안쪽은 의자가 곧고, 바깥쪽은 살짝 올라간다

export const buildTournamentStageSeats = (cast: TournamentCrowdCast, tournamentKey?: string): CrowdSeat[] => {
    const rnd = makeRandom(hashText('tournament_stage'));
    const pick = castPicker(cast, rnd);
    const seats: CrowdSeat[] = [];
    const decks = stageDeckLayout(getArenaDecks(tournamentKey));
    // 뒤(위 단)부터 앞으로 그리도록 위 단을 먼저 넣는다
    for (let d = decks.length - 1; d >= 0; d--) {
        const { k, top } = decks[d];
        const width = STAGE_W / k; // 작게 보이는 만큼 한 줄이 길다
        STAGE_ROWS.forEach((row, i) => {
            const add = (x: number) => {
                if (rnd() < 0.06) return;
                const edge = Math.min(x, width - x);
                seats.push({
                    x: (x + (rnd() - 0.5) * 8) * k,
                    y: top + (row.y + 5 - Math.max(0, (STAGE_BENDS - edge) / STAGE_BENDS) * 9) * k,
                    size: row.size * k,
                    dir: 'down',
                    url: pick(d === 0 && i >= STAGE_ROWS.length - 2),
                    phase: rnd() * Math.PI * 2,
                    wave: x / width,
                    energy: rnd()
                });
            };
            for (let x = row.x0 + row.step * 0.45; x <= width - row.x0 - row.step * 0.35; x += row.step) add(x);
            for (let x = row.side - row.step * 0.4; x > -row.step * 0.3; x -= row.step) {
                add(x);
                add(width - x);
            }
        });
    }
    return seats;
};

export const drawTournamentStageBackdrop = (ctx: CanvasRenderingContext2D, tournamentKey?: string) => {
    const art = arenaArt(tournamentKey, 'stage', getArenaDecks(tournamentKey));
    if (art) {
        ctx.drawImage(art, 0, 0, STAGE_W, STAGE_H);
        // 곧 들어갈 전투장 그림을 미리 받아 둔다
        arenaArt(tournamentKey, 'top', getArenaDecks(tournamentKey));
        arenaArt(tournamentKey, 'top', 1);
        return;
    }
    const sky = ctx.createLinearGradient(0, 0, 0, 140);
    sky.addColorStop(0, '#5f86a8');
    sky.addColorStop(1, '#b9c6c9');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    STAGE_ROWS.forEach((row, i) => {
        ctx.fillStyle = ['#6d6a72', '#77737a', '#817c82', '#8b868a', '#959092'][i];
        ctx.fillRect(0, row.y - row.size * 0.55, STAGE_W, STAGE_H);
        ctx.fillStyle = 'rgba(30, 27, 34, 0.28)';
        ctx.fillRect(0, row.y + 2, STAGE_W, 10);
    });
    ctx.fillStyle = '#5b5560';
    ctx.fillRect(0, 410, STAGE_W, 62);
    ctx.fillStyle = '#b8a27c';
    ctx.fillRect(0, 472, STAGE_W, STAGE_H - 472);
    ctx.fillStyle = 'rgba(60, 44, 24, 0.25)';
    ctx.fillRect(0, 472, STAGE_W, 14);
};
