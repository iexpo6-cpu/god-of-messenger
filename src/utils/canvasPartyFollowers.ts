/**
 * 캔버스 공용 — 파티 동료가 플레이어 발자취를 따라 걷는다 (쯔꾸르식 줄줄이 따라오기).
 *
 * 사용법 (각 캔버스):
 *   const followers = usePartyFollowers(character.companions, region, nation);
 *   const trailRef = useRef(new PartyTrail());
 *   // 매 프레임 플레이어 이동 뒤
 *   trailRef.current.update(p.x, p.y, p.dir);
 *   // 플레이어를 그리기 직전 (플레이어와 같은 그리기 규격)
 *   drawPartyFollowers(ctx, followers, trailRef.current, { dx: -20, dy: -30, w: 40, h: 44, shadowDy: 12, nameDy: 14 });
 *
 * 장소가 바뀌어 플레이어가 순간 이동하면(한 번에 80px 이상) 발자취를 새로 깐다.
 * 순간이동 스킬로 건너뛴 경우에는 텔레포트를 배운 동료만 따라 건너뛰고, 나머지는 걸어온다.
 */
import { useEffect, useMemo } from 'react';
import {
    DIRECTION_ROW_MAP,
    drawFallbackChibiSprite,
    getCachedRpgSpriteImage,
    loadRpgSpriteImage,
    resolveEntityRpgSprite,
    RpgSpriteGenderKey,
    RpgSpriteRegionKey,
    SpriteDirection
} from '../services/rpgSpriteManifest';
import { drawBlinkFlash, getLastBlinkJump } from '../services/canvasDash';
import { getMoveSkillColor } from '../services/bg3ElementCombos';
import { isMoveSkill } from '../services/skillZoneService';
import { SkillType } from '../types';
import { findWalkPath } from './followPath';

/** 파티 동료는 최대 5명(MAX_PARTY_SIZE) → 플레이어까지 6명이 줄줄이 따라온다 */
export const MAX_PARTY_FOLLOWERS = 5;

export interface PartyFollower {
    id: string;
    name: string;
    spriteUrl: string;
    regionKey: RpgSpriteRegionKey;
    genderKey: RpgSpriteGenderKey;
    /** 텔레포트를 배웠는지와 그 효과 색 */
    canBlink: boolean;
    fxColor: string | null;
}

type CompanionLike = { id?: string; name: string } & Record<string, any>;

export const buildPartyFollowers = (companions: CompanionLike[] | undefined, region?: string, nation?: string): PartyFollower[] =>
    (companions || []).slice(0, MAX_PARTY_FOLLOWERS).map((c, idx) => {
        const resolved = resolveEntityRpgSprite(c as any, region, nation);
        const teleport = (c.skills || []).find((s: any) => s.type === SkillType.TELEPORT && !isMoveSkill(s));
        return {
            canBlink: !!teleport,
            fxColor: teleport ? getMoveSkillColor(teleport, c.shinryokuType) : null,
            id: c.id || `comp_${idx}`,
            name: c.name,
            spriteUrl: resolved.url,
            regionKey: resolved.regionKey,
            genderKey: resolved.genderKey
        };
    });

/** 동료 목록(최대 5명)과 스프라이트 미리 불러오기 */
export const usePartyFollowers = (companions: CompanionLike[] | undefined, region?: string, nation?: string): PartyFollower[] => {
    const followers = useMemo(() => buildPartyFollowers(companions, region, nation), [companions, region, nation]);
    useEffect(() => {
        followers.forEach(f => { loadRpgSpriteImage(f.spriteUrl); });
    }, [followers]);
    return followers;
};

interface TrailPoint { x: number; y: number; dir: SpriteDirection }

export class PartyTrail {
    points: TrailPoint[] = [];
    lastMoveAt = 0;
    /** 동료 사이 간격 (발자취 점 개수, 점 하나 ≈ 4px) */
    spacing = 10;
    /** 발자취를 새로 깐 횟수 (장소 이동 감지용) */
    resets = 0;
    /** 순간이동 뒤 동료별 현재 자리. 없으면 발자취를 그대로 따른다 */
    shown: ({ x: number; y: number; dir: SpriteDirection; mode: 'walk' | 'beside'; path?: { x: number; y: number }[] } | null)[] = [];
    drawn: TrailPoint[] = [];
    flashes: { x: number; y: number; kind: 0 | 1; at: number; color: string | null }[] = [];
    seenBlink = 0;
    frameAt = 0;

    reset(x: number, y: number, dir: SpriteDirection = 'down') {
        this.points = Array.from({ length: 64 }, () => ({ x, y, dir }));
    }

    update(x: number, y: number, dir: SpriteDirection) {
        const head = this.points[0];
        if (!head || Math.hypot(head.x - x, head.y - y) > 80) {
            this.reset(x, y, dir);
            this.resets += 1;
            this.shown = [];
            this.flashes = [];
            return;
        }
        if (Math.hypot(head.x - x, head.y - y) >= 4) {
            this.points.unshift({ x, y, dir });
            if (this.points.length > 80) this.points.pop();
            this.lastMoveAt = performance.now();
        }
    }

    get moving() {
        return performance.now() - this.lastMoveAt < 160;
    }

    /** 플레이어가 순간이동한 직후: 동료별로 걸어올지 건너뛸지 정한다 */
    applyBlink(followers: PartyFollower[]) {
        const jump = getLastBlinkJump();
        const head = this.points[0];
        if (!jump || !head || jump.seq === this.seenBlink) return;
        this.seenBlink = jump.seq;
        if (performance.now() - jump.at > 200 || Math.hypot(head.x - jump.toX, head.y - jump.toY) > 40) return;
        // 건너뛰기 직전에 서 있던 자리에서 출발한다
        const from = followers.map((_, i) => this.drawn[i] || { x: jump.fromX, y: jump.fromY, dir: head.dir });
        this.reset(jump.toX, jump.toY, head.dir);
        const now = performance.now();
        this.flashes = [];
        this.shown = followers.map((f, i) => {
            // 안 배운 동료는 벽을 돌아서 온다 (길이 없으면 곧장)
            if (!f.canBlink) return { ...from[i], mode: 'walk' as const, path: findWalkPath(from[i], { x: jump.toX, y: jump.toY }, jump.blocked) };
            const side = (i % 2 === 0 ? -1 : 1) * 26 * (Math.floor(i / 2) + 1);
            const to = { x: jump.toX + side, y: jump.toY + 2, dir: head.dir };
            this.flashes.push({ x: from[i].x, y: from[i].y, kind: 0, at: now, color: f.fxColor });
            this.flashes.push({ x: to.x, y: to.y, kind: 1, at: now + 170, color: f.fxColor });
            return { ...to, mode: 'beside' as const };
        });
    }

    /** 이번 프레임에 동료를 그릴 자리 */
    placeFor(index: number, dt: number): (TrailPoint & { walking: boolean }) | undefined {
        const goal = this.pointFor(index);
        if (!goal) return undefined;
        const s = this.shown[index];
        let place = { ...goal, walking: this.moving };
        if (s) {
            const head = this.points[0];
            // 곁에 나타난 동료는 플레이어가 다시 걸을 때까지 그 자리에 서 있는다
            if (s.mode === 'beside' && Math.hypot(goal.x - head.x, goal.y - head.y) < 1 && !this.moving) {
                place = { x: s.x, y: s.y, dir: s.dir, walking: false };
            } else {
                s.mode = 'walk';
                // 길이 남아 있으면 길의 다음 지점으로, 다 걸었으면 발자취로
                while (s.path?.length && Math.hypot(s.path[0].x - s.x, s.path[0].y - s.y) < 4) s.path.shift();
                const next = s.path?.[0] ?? goal;
                const dx = next.x - s.x, dy = next.y - s.y;
                const d = Math.hypot(dx, dy);
                const step = 230 * dt;
                if (!s.path?.length && d <= step + 2) this.shown[index] = null;
                else {
                    const move = Math.min(step, d);
                    s.x += (dx / (d || 1)) * move;
                    s.y += (dy / (d || 1)) * move;
                    s.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
                    place = { x: s.x, y: s.y, dir: s.dir, walking: true };
                }
            }
        }
        this.drawn[index] = { x: place.x, y: place.y, dir: place.dir };
        return place;
    }

    pointFor(index: number): TrailPoint | undefined {
        if (this.points.length === 0) return undefined;
        return this.points[Math.min(this.points.length - 1, (index + 1) * this.spacing)];
    }
}

export interface FollowerDrawSpec {
    /** 바닥만 눕힌 화면에서 (x, 발 y)를 붙잡고 인물을 세워 그린다 */
    stand?: (x: number, y: number, draw: () => void) => void;
    /** 스프라이트 사각형: (x + dx, y + dy, w, h) — 플레이어와 같은 값 */
    dx: number;
    dy: number;
    w: number;
    h: number;
    /** 그림자 타원 중심 y 오프셋 */
    shadowDy?: number;
    /** 이름표 위쪽 y 오프셋 (생략하면 이름표 없음) */
    nameDy?: number;
    /** 시트를 못 불러왔을 때 대체 치비의 발 위치 y 오프셋 */
    fallbackFootDy?: number;
}

/** 플레이어 이름표 — 모든 걷는 화면이 같은 모양을 쓴다 (발 아래 y 에 붙인다) */
export const drawPlayerNameTag = (ctx: CanvasRenderingContext2D, name: string, x: number, y: number) => {
    ctx.save();
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    const w = Math.max(36, ctx.measureText(name).width + 12);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(Math.round(x - w / 2), Math.round(y), w, 16);
    ctx.fillStyle = '#fde047';
    ctx.fillText(name, Math.round(x), Math.round(y) + 12);
    ctx.restore();
};

/** 뒤에 있는 동료부터 그린다 (플레이어를 그리기 직전에 호출) */
export const drawPartyFollowers = (
    ctx: CanvasRenderingContext2D,
    followers: PartyFollower[],
    trail: PartyTrail,
    spec: FollowerDrawSpec
) => {
    if (followers.length === 0) return;
    trail.applyBlink(followers);
    const now = performance.now();
    const dt = Math.min(0.05, (now - (trail.frameAt || now)) / 1000);
    trail.frameAt = now;
    const step = [0, 1, 2, 1][Math.floor(now / 150) % 4];
    for (let i = followers.length - 1; i >= 0; i--) {
        const f = followers[i];
        const pt = trail.placeFor(i, dt);
        if (!pt) continue;
        const frame = pt.walking ? step : 1;
        // 순간이동 중인 동료는 도착 섬광이 터질 때 나타난다
        if (f.canBlink && trail.shown[i]?.mode === 'beside' && trail.flashes.some(q => q.at > now)) continue;
        const x = Math.round(pt.x);
        const y = Math.round(pt.y);
        const paint = () => {
            ctx.save();
            ctx.fillStyle = 'rgba(0,0,0,0.28)';
            ctx.beginPath();
            ctx.ellipse(x, y + (spec.shadowDy ?? 0), 11, 4.5, 0, 0, Math.PI * 2);
            ctx.fill();
            const sheet = getCachedRpgSpriteImage(f.spriteUrl);
            if (sheet && sheet.complete && sheet.naturalWidth > 0) {
                const fw = sheet.naturalWidth / 3;
                const fh = sheet.naturalHeight / 4;
                ctx.imageSmoothingEnabled = false;
                ctx.drawImage(sheet, frame * fw, (DIRECTION_ROW_MAP[pt.dir] ?? 0) * fh, fw, fh, x + spec.dx, y + spec.dy, spec.w, spec.h);
            } else {
                drawFallbackChibiSprite(ctx, x, y + (spec.fallbackFootDy ?? spec.dy + spec.h), spec.w, pt.dir, frame, f.regionKey, f.genderKey);
            }
            if (spec.nameDy !== undefined) {
                ctx.font = 'bold 9px sans-serif';
                ctx.textAlign = 'center';
                const nw = Math.max(36, ctx.measureText(f.name).width + 10);
                ctx.fillStyle = 'rgba(6, 46, 38, 0.82)';
                ctx.beginPath();
                ctx.roundRect(x - nw / 2, y + spec.nameDy, nw, 13, 4);
                ctx.fill();
                ctx.fillStyle = '#a7f3d0';
                ctx.fillText(f.name, x, y + spec.nameDy + 10);
            }
            ctx.restore();
        };
        if (spec.stand) spec.stand(x, y + (spec.shadowDy ?? 0), paint);
        else paint();
    }
    trail.flashes = trail.flashes.filter(q => drawBlinkFlash(ctx, q.x, q.y, q.kind, q.color, q.at));
};
