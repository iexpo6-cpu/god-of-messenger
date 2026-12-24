/**
 * 보스 전용 동작 띠. 일반 몬스터 띠(monsterSheets)보다 크고 스킬 동작이 더 있다. 모두 오른쪽을 보는 그림이며 칸은 정사각형이다.
 * - boss_motion/<id>.webp     : 0~3 이동 · 4~7 공격 · 8~11 피격 · 12~ 스킬(4칸씩, 데이터의 스킬 순서)
 * - mythic_motion/<id>_a.webp : 0~3 대기 · 4~7 이동 · 8~11 공격 · 12~15 연속 강공격 · 16~19 피격 · 20~23 쓰러짐
 * - mythic_motion/<id>_b.webp : 0~3 등장 · (스킬이 5개 미만이면) 4~7 각성 · 이어서 스킬(4칸씩)
 */
import { monsterFrameOf } from './monsterSheets';
import type { AttackMotion } from './unitMotion';
import { BOSS_SHEET_IDS, MYTHIC_SHEET_IDS } from './bossSheetList';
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

const stripOf = (url: string) => {
    const img = getStageArt(url);
    if (!img) return null;
    const frames = Math.max(1, Math.round(img.width / img.height));
    return { art: harmonizeMonsterStrip(img, frames), frames };
};

/** 미리 받아 둔다 */
export const preloadBossSheet = (imageUrl?: string) => {
    const s = bossSheetOf(imageUrl);
    if (s) { getStageArt(s.a); if (s.b) getStageArt(s.b); }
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
    /** 쓰러지는 정도 0~1. 살아 있으면 음수 */
    dying: number;
}

/** 지금 그릴 띠와 칸. 아직 그림을 못 받았으면 null */
export const bossFrame = (sheet: BossSheet, p: BossPose): { art: HTMLImageElement | HTMLCanvasElement; frames: number; frame: number; flip: boolean } | null => {
    const main = stripOf(sheet.a);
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
            const b = stripOf(sheet.b!);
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
        const b = introT < 1 ? stripOf(sheet.b!) : null;
        if (b) return pick(b, step(introT));
        return pick(main, Math.floor(p.now / 260) % 4);
    }
    return pick(main, 0);
};
