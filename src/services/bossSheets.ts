/**
 * 보스 전용 동작 띠. 일반 몬스터 띠(monsterSheets)보다 크고 스킬 동작이 더 있다. 모두 오른쪽을 보는 그림이며 칸은 정사각형이다.
 * - boss_motion/<id>.webp     : 0~3 이동 · 4~7 공격 · 8~11 피격 · 12~ 스킬(4칸씩, 데이터의 스킬 순서)
 * - mythic_motion/<id>_a.webp : 0~3 대기 · 4~7 이동 · 8~11 공격 · 12~15 연속 강공격 · 16~19 피격 · 20~23 쓰러짐
 * - mythic_motion/<id>_b.webp : 0~3 등장 · (스킬이 5개 미만이면) 4~7 각성 · 이어서 스킬(4칸씩)
 */
import { monsterFrameOf } from './monsterSheets';
import type { AttackMotion } from './unitMotion';
import { BOSS_SHEET_IDS, MYTHIC_HD, MYTHIC_SHEET_IDS } from './bossSheetList';
import { ATTACK_MS, HURT_MS } from './unitMotion';
import { BOSS_FORM_ART, BOSS_FORM_SHEETS } from './bossFormList';
import { getStageArt } from '../utils/stageCanvasKit';
import { harmonizeMonsterStrip } from './monsterHarmonize';

const BOSS = new Set(BOSS_SHEET_IDS);
const MYTHIC = new Set(MYTHIC_SHEET_IDS);
export const BOSS_CAST_MS = 900;
export const BOSS_INTRO_MS = 1600;

export interface BossSheet { mythic: boolean; a: string; b?: string; /** 동작 이름 -> 12칸 띠 */ hd?: Record<string, string>; }

export const bossSheetOf = (imageUrl?: string): BossSheet | undefined => {
    const id = imageUrl?.match(/^https?:\/\/i\.ibb\.co\/([^\/]+)\//)?.[1];
    if (!id) return undefined;
    const base = (((import.meta as any).env?.BASE_URL as string) || '/').replace(/\/?$/, '/') + 'assets/visuals/';
    if (MYTHIC.has(id)) return { mythic: true, a: `${base}mythic_motion/${id}_a.webp`, b: `${base}mythic_motion/${id}_b.webp`, hd: MYTHIC_HD[id] && Object.fromEntries(MYTHIC_HD[id].map(k => [k, `${base}mythic_motion/hd/${id}_${k}.webp`])) };
    return BOSS.has(id) ? { mythic: false, a: `${base}boss_motion/${id}.webp` } : undefined;
};

const imageCode = (imageUrl?: string) => imageUrl?.match(/^https?:\/\/i\.ibb\.co\/([^\/]+)\//)?.[1];
const visualBase = () => (((import.meta as any).env?.BASE_URL as string) || '/').replace(/\/?$/, '/') + 'assets/visuals/';

export const bossArtCodeOf = imageCode;

/** 이 보스에게 그림이 있는 해방 단계들 (없으면 빈 목록) */
export const bossFormPhasesOf = (imageUrl: string | undefined): number[] => [2, 3].filter(p => !!bossFormArtOf(imageUrl, p));

/** 해방 단계의 그림. 그 단계 그림이 없으면 undefined (원래 그림을 쓴다) */
export const bossFormArtOf = (imageUrl: string | undefined, phase = 1): string | undefined => {
    const id = imageCode(imageUrl);
    return id && phase > 1 && BOSS_FORM_ART.includes(`${id}_${phase}`) ? `${visualBase()}boss_forms/${id}_${phase}.webp` : undefined;
};

/** 해방 단계의 동작 띠 (대기·이동·공격·연속 강공격·피격·쓰러짐). 스킬 띠는 따로 없어 공격 동작을 쓴다 */
export const bossFormSheetOf = (imageUrl: string | undefined, phase = 1): BossSheet | undefined => {
    const id = imageCode(imageUrl);
    return id && phase > 1 && BOSS_FORM_SHEETS.includes(`${id}_p${phase}`) ? { mythic: true, a: `${visualBase()}mythic_motion/${id}_p${phase}.webp` } : undefined;
};

const defringed = new WeakMap<HTMLImageElement, HTMLImageElement | HTMLCanvasElement>();

/** 보스 띠 가장자리에 남은 배경색(자홍) 테두리를 바깥에서부터 벗겨 낸다. 그림마다 한 번만 한다 */
const defringe = (img: HTMLImageElement) => {
    const done = defringed.get(img);
    if (done) return done;
    let result: HTMLImageElement | HTMLCanvasElement = img;
    try {
        const c = document.createElement('canvas');
        const w = c.width = img.width;
        const h = c.height = img.height;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, w, h);
        const d = data.data;
        const clear = (i: number) => d[i * 4 + 3] <= 40;
        const magenta = (i: number) => {
            const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
            return Math.min(r, b) - g > 45 && Math.abs(r - b) < 90;
        };
        // 처음에는 그림의 모든 자홍 칸이 후보이고, 투명에 닿은 것만 한 겹씩 지운다
        let rest: number[] = [];
        for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 0 && magenta(i)) rest.push(i);
        for (let pass = 0; pass < 6 && rest.length; pass++) {
            const edge: number[] = [], inner: number[] = [];
            for (const i of rest) {
                const x = i % w;
                const open = (x > 0 && clear(i - 1)) || (x < w - 1 && clear(i + 1)) || (i >= w && clear(i - w)) || (i < w * (h - 1) && clear(i + w));
                (open ? edge : inner).push(i);
            }
            edge.forEach(i => { d[i * 4 + 3] = 0; });
            rest = inner;
        }
        ctx.putImageData(data, 0, 0);
        result = c;
    } catch { /* 픽셀을 읽을 수 없으면 원래 그림 */ }
    defringed.set(img, result);
    return result;
};

const stripOf = (url: string, drawn?: number) => {
    const img = getStageArt(url);
    if (!img) return null;
    const frames = Math.max(1, Math.round(img.width / img.height));
    return { art: harmonizeMonsterStrip(url.includes('/boss_motion/') ? defringe(img) : img, frames, drawn), frames };
};

/** 미리 받아 둔다 */
export const preloadBossSheet = (imageUrl?: string) => {
    const s = bossSheetOf(imageUrl);
    if (s) { getStageArt(s.a); if (s.b) getStageArt(s.b); Object.values(s.hd || {}).forEach(getStageArt); }
    [2, 3].forEach(phase => { const f = bossFormSheetOf(imageUrl, phase); if (f) getStageArt(f.a); });
};

export interface BossPose {
    now: number;
    faceLeft: boolean;
    attack?: AttackMotion;
    hurt?: { start: number; angle: number };
    walk?: { dx: number };
    /** 지금 쓰는 스킬: 데이터 스킬 목록에서의 순번과 전체 개수 */
    cast?: { start: number; index: number; count: number; angle: number };
    /** 처음 화면에 나온 시각 */
    bornAt?: number;
    /** 화면에 그릴 크기 (외곽선 두께를 정한다) */
    drawn: number;
    /** 쓰러지는 정도 0~1. 살아 있으면 음수 */
    dying: number;
}

/** 12칸 띠가 있는 동작이면 그 칸. 칸은 600x500 이라 가로 1.5배, 위로 1.25배 크게 그린다 */
const hdFrame = (sheet: BossSheet, p: BossPose): BossDraw | null => {
    if (!sheet.hd || p.dying >= 0) return null;
    const within = (start: number | undefined, ms: number) => {
        const t = start == null ? -1 : (p.now - start) / ms;
        return t >= 0 && t < 1 ? t : -1;
    };
    const facing = (angle: number, away = false) => {
        const c = Math.cos(angle);
        return Math.abs(c) < 0.15 ? p.faceLeft : away ? c > 0 : c < 0;
    };
    const hurt = within(p.hurt?.start, HURT_MS);
    const cast = within(p.cast?.start, BOSS_CAST_MS);
    const attack = within(p.attack?.start, p.attack?.ms || ATTACK_MS);
    let key: string, t: number, flip = p.faceLeft;
    if (hurt >= 0) { key = 'hit'; t = hurt; flip = facing(p.hurt!.angle, true); }
    else if (cast >= 0) { key = `cast${p.cast!.index}`; t = cast; flip = facing(p.cast!.angle); }
    else if (attack >= 0) { key = 'attack'; t = attack; flip = facing(p.attack!.angle); }
    else if (p.walk) { key = 'walk'; t = (p.now % 960) / 960; flip = p.walk.dx === 0 ? p.faceLeft : p.walk.dx < 0; }
    else if (p.bornAt != null && p.now - p.bornAt < BOSS_INTRO_MS) return null;
    else { key = 'idle'; t = (p.now % 1440) / 1440; }
    const url = sheet.hd[key];
    const img = url ? getStageArt(url) : null;
    if (!img) return null;
    return { art: harmonizeMonsterStrip(img, 12, p.drawn), frames: 12, frame: Math.min(11, Math.floor(t * 12)), flip, wide: 1.5, tall: 1.25 };
};

export interface BossDraw { art: HTMLImageElement | HTMLCanvasElement; frames: number; frame: number; flip: boolean; /** 기존 400x400 칸에 대한 가로·세로 배수 (기본 1). 세로는 발을 맞추고 위로 늘어난다 */ wide?: number; tall?: number; }

/** 지금 그릴 띠와 칸. 아직 그림을 못 받았으면 null */
export const bossFrame = (sheet: BossSheet, p: BossPose): BossDraw | null => {
    const hd = hdFrame(sheet, p);
    if (hd) return hd;
    const main = stripOf(sheet.a, p.drawn);
    if (!main) return null;
    const step = (t: number) => Math.min(3, Math.max(0, Math.floor(t * 4)));
    const pick = (strip: NonNullable<ReturnType<typeof stripOf>>, frame: number, flip = p.faceLeft) =>
        ({ ...strip, frame: Math.min(strip.frames - 1, frame), flip });

    if (p.dying >= 0) return pick(main, sheet.mythic ? 20 + step(p.dying * 1.4) : 8 + step(p.dying));

    const move = monsterFrameOf(p.now, p.attack, p.hurt, p.walk, p.faceLeft);
    const hurting = !!move && move.frame >= 8;
    const castT = p.cast ? (p.now - p.cast.start) / BOSS_CAST_MS : -1;
    if (!hurting && castT >= 0 && castT < 1) {
        const c = Math.cos(p.cast!.angle);
        const flip = Math.abs(c) < 0.15 ? p.faceLeft : c < 0;
        if (sheet.mythic) {
            const b = sheet.b ? stripOf(sheet.b, p.drawn) : null;
            const row = (p.cast!.count >= 5 ? 1 : 2) + p.cast!.index;
            if (b && row * 4 < b.frames) return pick(b, row * 4 + step(castT), flip);
        } else {
            const row = 3 + p.cast!.index;
            if (row * 4 < main.frames) return pick(main, row * 4 + step(castT), flip);
        }
    }
    if (move) {
        // 신화 띠는 앞에 대기 줄이 있고 피격 앞에 연속 강공격 줄이 있다
        const shift = !sheet.mythic ? 0 : hurting ? 8 : 4;
        return pick(main, move.frame + shift, move.flip);
    }
    if (sheet.mythic) {
        const introT = p.bornAt != null ? (p.now - p.bornAt) / BOSS_INTRO_MS : 1;
        const b = introT < 1 && sheet.b ? stripOf(sheet.b, p.drawn) : null;
        if (b) return pick(b, step(introT));
        return pick(main, Math.floor(p.now / 260) % 4);
    }
    return pick(main, 0);
};
