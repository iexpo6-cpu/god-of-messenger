import { Character } from '../types';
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

/** 위에서 내려다본 전투장 그림 · 정면에서 본 입장 화면 그림 */
export const TOURNAMENT_TOP_ART = 'backgrounds/tournament_arena_top.webp';
export const TOURNAMENT_STAGE_ART = 'backgrounds/tournament_arena_stage.webp';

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
const opponentSpriteCache = new Map<string, string>();
export const resolveTournamentOpponentSprite = (opponentName: string, character?: Character): string => {
    const loc = character?.currentLocation;
    const cacheKey = `${opponentName}|${character?.schoolData?.currentTournament?.key || ''}|${loc?.region || ''}|${loc?.nation || ''}`;
    const cached = opponentSpriteCache.get(cacheKey); // 전투장이 매 프레임 부르므로 기억해 둔다
    if (cached) return cached;
    const rep = opponentName.match(/\[(.+?) 대표\]/)?.[1];
    const name = opponentName.replace(/\[.*?\]/g, '').trim();
    const isWorld = character?.schoolData?.currentTournament?.key === 'high_world';
    const nation = (isWorld && rep) || character?.currentLocation?.nation || character?.nation;
    const region = isWorld && rep ? undefined : character?.currentLocation?.region;
    const url = resolveEntityRpgSprite({
        id: `tournament_${name}`,
        name,
        gender: hashText(name) % 2 ? 'female' : 'male',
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
    const school = character?.schoolData;
    const region = character?.currentLocation?.region;
    const nation = character?.currentLocation?.nation || character?.nation;
    const known = [school?.homeroomTeacher, ...(school?.classmates || [])].filter(Boolean).slice(0, 24);
    // 교정 캔버스와 같은 방식(id·이름·성별)으로 골라 반 친구가 같은 모습으로 보이게 한다
    const friends = known.map((s: any) => resolveEntityRpgSprite({ id: s.id, name: s.name, gender: s.gender }, region, nation).url);

    const isWorld = tournamentKey === 'high_world';
    const regionKey = mapRegionToSpriteKey(region, nation);
    const pool = RPG_SPRITE_CATALOG.filter(item => {
        if (item.tag === 'NPC') return /child|civil|teacher|student|streetkid|elder/.test(item.key) || (isWorld && /royal|noble/.test(item.key));
        return isWorld || item.tag === '인간계' || item.regionKey === regionKey;
    });
    const rnd = makeRandom(hashText(`${tournamentKey || 'school'}|${nation || ''}`));
    const shuffled = pool
        .map(item => ({ item, w: rnd() - (!isWorld && item.regionKey === regionKey ? 0.45 : 0) }))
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

/** 그림에서 경기장 바닥 바깥으로 나온 여백 (바닥 크기 대비). 그림 프롬프트의 바닥 비율과 짝을 이룬다 */
const TOP_PAD_X = 0.354;
const TOP_PAD_Y = 0.199;

export const getTournamentTopRect = (arenaW: number, arenaH: number) => {
    const padX = arenaW * TOP_PAD_X;
    const padY = arenaH * TOP_PAD_Y;
    return { x: -padX, y: -padY, w: arenaW + padX * 2, h: arenaH + padY * 2, padX, padY };
};

export const buildTournamentTopSeats = (arenaW: number, arenaH: number, cast: TournamentCrowdCast): CrowdSeat[] => {
    const rnd = makeRandom(hashText(`${arenaW}x${arenaH}`));
    const pick = castPicker(cast, rnd);
    const seats: CrowdSeat[] = [];
    const add = (x: number, y: number, dir: SpriteDirection, nearRing: boolean) => {
        if (rnd() < 0.05) return; // 빈자리
        const jx = (rnd() - 0.5) * 10;
        const jy = (rnd() - 0.5) * 6;
        const ang = Math.atan2((y - arenaH / 2) / arenaH, (x - arenaW / 2) / arenaW);
        seats.push({ x: x + jx, y: y + jy, size: 60, dir, url: pick(nearRing), phase: rnd() * Math.PI * 2, wave: (ang + Math.PI) / (Math.PI * 2), energy: rnd() });
    };
    const gateHalf = 92; // 위·아래 선수 출입구는 비워 둔다
    [172, 122, 72].forEach((d, i) => {
        for (let x = 12; x <= arenaW - 12; x += 48) {
            if (Math.abs(x - arenaW / 2) < gateHalf) continue;
            add(x + (i % 2) * 22, -d + 26, 'down', i === 2);
        }
    });
    for (let y = 30; y <= arenaH - 10; y += 50) {
        for (let col = 5; col >= 0; col--) {
            const d = 62 + col * 62;
            add(-d, y + (col % 2) * 24, 'right', col === 0);
            add(arenaW + d, y + (col % 2) * 24, 'left', col === 0);
        }
    }
    [64, 114, 164].forEach((d, i) => {
        for (let x = 12; x <= arenaW - 12; x += 48) {
            if (Math.abs(x - arenaW / 2) < gateHalf) continue;
            add(x + (i % 2) * 22, arenaH + d, 'up', i === 0);
        }
    });
    return seats.sort((a, b) => a.y - b.y);
};

const drawTopFallback = (ctx: CanvasRenderingContext2D, arenaW: number, arenaH: number) => {
    const { padX, padY } = getTournamentTopRect(arenaW, arenaH);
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
export const drawTournamentTopBackdrop = (ctx: CanvasRenderingContext2D, arenaW: number, arenaH: number): boolean => {
    const art = getArt(TOURNAMENT_TOP_ART);
    if (!art) {
        drawTopFallback(ctx, arenaW, arenaH);
        return false;
    }
    const r = getTournamentTopRect(arenaW, arenaH);
    ctx.drawImage(art, r.x, r.y, r.w, r.h);
    return true;
};

export const hasTournamentTopArt = () => Boolean(getArt(TOURNAMENT_TOP_ART));

// ── 관중 움직임 (두 화면 공용) ───────────────────────────────────────

const WAVE_MS = 9000;

/**
 * 관중 그리기. 평소엔 몸을 조금씩 흔들고, 주기적으로 파도타기가 한 바퀴 돈다.
 * excite(0~1)가 크면 모두 뛰며 환호한다.
 */
export const drawCrowd = (
    ctx: CanvasRenderingContext2D,
    seats: CrowdSeat[],
    now: number,
    excite = 0,
    view?: { x0: number; y0: number; x1: number; y1: number }
) => {
    const wavePos = (now % WAVE_MS) / WAVE_MS;
    for (const s of seats) {
        if (view && (s.x < view.x0 - s.size || s.x > view.x1 + s.size || s.y < view.y0 - s.size || s.y > view.y1 + s.size)) continue;
        const img = getCachedRpgSpriteImage(s.url);
        if (!img) continue;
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
            s.y - s.size * 0.86 - lift * s.size * 0.2,
            s.size,
            s.size
        );
    }
};

// ── 입장 화면(정면에서 본 모습, 1280×720 기준) ────────────────────────

export const STAGE_W = 1280;
export const STAGE_H = 720;
/** 선수가 서는 바닥 높이 (발끝 기준) */
export const STAGE_FLOOR_Y = 612;

/** 관중석 줄: 뒷줄부터 앞줄 순서. y는 발끝 높이. 그림의 계단 위치와 짝을 이룬다 */
const STAGE_ROWS: Array<{ y: number; size: number; step: number }> = [
    { y: 150, size: 62, step: 46 },
    { y: 204, size: 67, step: 50 },
    { y: 260, size: 72, step: 54 },
    { y: 320, size: 78, step: 58 },
    { y: 384, size: 84, step: 63 }
];

export const buildTournamentStageSeats = (cast: TournamentCrowdCast): CrowdSeat[] => {
    const rnd = makeRandom(hashText('tournament_stage'));
    const pick = castPicker(cast, rnd);
    const seats: CrowdSeat[] = [];
    STAGE_ROWS.forEach((row, i) => {
        for (let x = 10 + (i % 2) * row.step * 0.5; x < STAGE_W; x += row.step) {
            if (rnd() < 0.03) continue;
            seats.push({
                x: x + (rnd() - 0.5) * 10,
                y: row.y + (rnd() - 0.5) * 5,
                size: row.size,
                dir: 'down',
                url: pick(i >= STAGE_ROWS.length - 2),
                phase: rnd() * Math.PI * 2,
                wave: x / STAGE_W,
                energy: rnd()
            });
        }
    });
    return seats;
};

export const drawTournamentStageBackdrop = (ctx: CanvasRenderingContext2D) => {
    const art = getArt(TOURNAMENT_STAGE_ART);
    if (art) {
        ctx.drawImage(art, 0, 0, STAGE_W, STAGE_H);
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
    ctx.fillRect(0, 398, STAGE_W, 74);
    ctx.fillStyle = '#b8a27c';
    ctx.fillRect(0, 472, STAGE_W, STAGE_H - 472);
    ctx.fillStyle = 'rgba(60, 44, 24, 0.25)';
    ctx.fillRect(0, 472, STAGE_W, 14);
};
