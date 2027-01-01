/**
 * 보스 전용 동작 띠. 일반 몬스터 띠(monsterSheets)보다 크고 스킬 동작이 더 있다. 모두 오른쪽을 보는 그림이며 칸은 정사각형이다.
 * - boss_motion/<id>.webp     : 0~3 이동 · 4~7 공격 · 8~11 피격 · 12~ 스킬(4칸씩, 데이터의 스킬 순서)
 * - mythic_motion/<id>_a.webp : 0~3 대기 · 4~7 이동 · 8~11 공격 · 12~15 연속 강공격 · 16~19 피격 · 20~23 쓰러짐
 * - mythic_motion/<id>_b.webp : 0~3 등장 · (스킬이 5개 미만이면) 4~7 각성 · 이어서 스킬(4칸씩)
 */
import { monsterFrameOf } from './monsterSheets';
import { ATTACK_MS, HURT_MS, type AttackMotion } from './unitMotion';
import { BOSS_SHEET_IDS, MYTHIC_SHEET_IDS } from './bossSheetList';
import { BOSS_FORM_ART, BOSS_FORM_SHEETS } from './bossFormList';
import { getStageArt } from '../utils/stageCanvasKit';
import { harmonizeMonsterStrip } from './monsterHarmonize';

const BOSS = new Set(BOSS_SHEET_IDS);
const MYTHIC = new Set(MYTHIC_SHEET_IDS);
export const BOSS_CAST_MS = 900;
export const BOSS_INTRO_MS = 1600;

export interface BossSheet { mythic: boolean; a: string; b?: string; }

export const bossSheetOf = (imageUrl?: string): BossSheet | undefined => {
    const id = imageUrl?.match(/^https?:\/\/i\.ibb\.co\/([^\/]+)\//)?.[1];
    if (!id) return undefined;
    const base = (((import.meta as any).env?.BASE_URL as string) || '/').replace(/\/?$/, '/') + 'assets/visuals/';
    if (MYTHIC.has(id)) return { mythic: true, a: `${base}mythic_motion/${id}_a.webp`, b: `${base}mythic_motion/${id}_b.webp` };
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
    if (s) { getStageArt(s.a); if (s.b) getStageArt(s.b); }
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

/** 스킬 4칸이 넘어가는 시점. 예비 동작은 길게 잡고 타격은 빠르게 넘긴다 */
const CAST_CUTS = [0.26, 0.5, 0.68];

type Strip = NonNullable<ReturnType<typeof stripOf>>;
export interface BossDraw {
    art: HTMLImageElement | HTMLCanvasElement; frames: number; frame: number; flip: boolean;
    /** 방금 지나간 칸. 먼저 옅게 깔면 칸이 툭 바뀌지 않는다 (신화 보스만) */
    ghost?: { frame: number; alpha: number };
}

/** 그 시각의 띠와 칸 */
const selectFrame = (sheet: BossSheet, main: Strip, p: BossPose): BossDraw => {
    const step = (t: number) => Math.min(3, Math.max(0, Math.floor(t * 4)));
    const pick = (strip: Strip, frame: number, flip = p.faceLeft): BossDraw =>
        ({ ...strip, frame: Math.min(strip.frames - 1, frame), flip });

    if (p.dying >= 0) return pick(main, sheet.mythic ? 20 + step(p.dying * 1.4) : 8 + step(p.dying));

    const move = monsterFrameOf(p.now, p.attack, p.hurt, p.walk, p.faceLeft);
    const hurting = !!move && move.frame >= 8;
    const castT = p.cast ? (p.now - p.cast.start) / BOSS_CAST_MS : -1;
    if (!hurting && castT >= 0 && castT < 1) {
        const c = Math.cos(p.cast!.angle);
        const flip = Math.abs(c) < 0.15 ? p.faceLeft : c < 0;
        const cell = sheet.mythic ? CAST_CUTS.filter(cut => castT >= cut).length : step(castT);
        if (sheet.mythic) {
            const b = sheet.b ? stripOf(sheet.b, p.drawn) : null;
            const row = (p.cast!.count >= 5 ? 1 : 2) + p.cast!.index;
            if (b && row * 4 < b.frames) return pick(b, row * 4 + cell, flip);
        } else {
            const row = 3 + p.cast!.index;
            if (row * 4 < main.frames) return pick(main, row * 4 + cell, flip);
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

/** 지금 그릴 띠와 칸. 아직 그림을 못 받았으면 null */
export const bossFrame = (sheet: BossSheet, p: BossPose): BossDraw | null => {
    const main = stripOf(sheet.a, p.drawn);
    if (!main) return null;
    const now = selectFrame(sheet, main, p);
    if (!sheet.mythic) return now;
    // 조금 전의 칸이 지금과 다르면 막 바뀐 것이다
    for (const [ago, alpha] of [[40, 0.5], [80, 0.25]]) {
        const before = selectFrame(sheet, main, { ...p, now: p.now - ago, dying: p.dying >= 0 ? Math.max(0, p.dying - ago / 1000) : p.dying });
        if (before.art === now.art && before.flip === now.flip && before.frame !== now.frame) return { ...now, ghost: { frame: before.frame, alpha } };
    }
    return now;
};

const smooth = (t: number) => t * t * (3 - 2 * t);
/** from~to 구간에서 0→1 */
const span = (t: number, from: number, to: number) => smooth(Math.min(1, Math.max(0, (t - from) / (to - from))));

/**
 * 신화 보스의 4칸 사이를 메우는 몸 전체 움직임. 거리는 덩치에 비례한다. (x, foot)은 발밑.
 * 호출한 쪽에서 save/restore 한다.
 */
export const applyBossMotion = (ctx: CanvasRenderingContext2D, x: number, foot: number, p: BossPose) => {
    if (p.dying >= 0) return;
    const size = p.drawn;
    let dx = 0, dy = 0, sx = 1, sy = 1, rot = 0;
    const attackT = p.attack ? (p.now - p.attack.start) / (p.attack.ms || ATTACK_MS) : -1;
    const hurtT = p.hurt ? (p.now - p.hurt.start) / HURT_MS : -1;
    const castT = p.cast ? (p.now - p.cast.start) / BOSS_CAST_MS : -1;
    const introT = p.bornAt != null ? (p.now - p.bornAt) / BOSS_INTRO_MS : 1;
    const busy = (t: number) => t >= 0 && t < 1;

    if (busy(castT)) {
        // 웅크렸다가 솟구치고, 타격 칸에서 앞으로 내려찍은 뒤 돌아온다
        const c = Math.cos(p.cast!.angle);
        const crouch = span(castT, 0, 0.22) * (1 - span(castT, 0.22, 0.4));
        const rise = span(castT, 0.22, 0.48) * (1 - span(castT, 0.48, 0.58));
        const strike = span(castT, 0.48, 0.58) * (1 - span(castT, 0.72, 1));
        dx = c * size * (0.13 * strike - 0.04 * crouch);
        dy = -size * 0.07 * rise;
        sx = 1 + 0.05 * crouch - 0.03 * rise + 0.04 * strike;
        sy = 1 - 0.06 * crouch + 0.05 * rise - 0.03 * strike;
        rot = c * 0.05 * strike;
    } else if (busy(attackT)) {
        // 뒤로 뺐다가(예비) 덤벼들고(타격) 제자리로. 쏘는 공격은 반동으로 밀린다
        const c = Math.cos(p.attack!.angle), s = Math.sin(p.attack!.angle);
        const back = span(attackT, 0, 0.3) * (1 - span(attackT, 0.3, 0.44));
        const hit = span(attackT, 0.3, 0.44) * (1 - span(attackT, 0.62, 1));
        const reach = p.attack!.ranged ? -0.06 : 0.16;
        dx = c * size * (reach * hit - 0.07 * back);
        dy = s * size * (reach * hit - 0.07 * back) * 0.4;
        sx = 1 + 0.05 * back - 0.02 * hit;
        sy = 1 - 0.05 * back + 0.03 * hit;
        rot = c * (0.06 * hit - 0.04 * back);
    } else if (p.walk) {
        const lift = Math.abs(Math.sin(p.now * Math.PI / 240));
        dy = -size * 0.022 * lift;
        sy = 1 + 0.012 * (lift - 0.5);
        rot = Math.sin(p.now * Math.PI / 480) * 0.018;
    } else if (introT < 1) {
        // 위에서 내려앉으며 한 번 눌린다
        dy = -size * 0.22 * (1 - span(introT, 0, 0.35));
        const land = span(introT, 0.33, 0.4) * (1 - span(introT, 0.4, 0.6));
        sx = 1 + 0.08 * land; sy = 1 - 0.09 * land;
    } else {
        const breath = Math.sin(p.now / 520) * 0.014;
        sx = 1 - breath * 0.5; sy = 1 + breath;
    }
    if (busy(hurtT)) {
        // 때린 쪽 반대로 밀렸다가 돌아온다 (하던 동작 위에 더한다)
        const c = Math.cos(p.hurt!.angle);
        const push = Math.sin(Math.min(1, hurtT * 1.7) * Math.PI) * (1 - hurtT * 0.4);
        dx += c * size * 0.06 * push + Math.sin(hurtT * 40) * size * 0.008 * (1 - hurtT);
        sx *= 1 + 0.04 * push; sy *= 1 - 0.05 * push;
        rot += c * 0.04 * push;
    }
    ctx.translate(x + dx, foot + dy);
    ctx.rotate(rot);
    ctx.scale(sx, sy);
    ctx.translate(-x, -foot);
};
