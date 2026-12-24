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

/** 파티 동료는 최대 5명(MAX_PARTY_SIZE) → 플레이어까지 6명이 줄줄이 따라온다 */
export const MAX_PARTY_FOLLOWERS = 5;

export interface PartyFollower {
    id: string;
    name: string;
    spriteUrl: string;
    regionKey: RpgSpriteRegionKey;
    genderKey: RpgSpriteGenderKey;
}

type CompanionLike = { id?: string; name: string } & Record<string, any>;

export const buildPartyFollowers = (companions: CompanionLike[] | undefined, region?: string, nation?: string): PartyFollower[] =>
    (companions || []).slice(0, MAX_PARTY_FOLLOWERS).map((c, idx) => {
        const resolved = resolveEntityRpgSprite(c as any, region, nation);
        return {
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

    reset(x: number, y: number, dir: SpriteDirection = 'down') {
        this.points = Array.from({ length: 64 }, () => ({ x, y, dir }));
    }

    update(x: number, y: number, dir: SpriteDirection) {
        const head = this.points[0];
        if (!head || Math.hypot(head.x - x, head.y - y) > 80) {
            this.reset(x, y, dir);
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

    pointFor(index: number): TrailPoint | undefined {
        if (this.points.length === 0) return undefined;
        return this.points[Math.min(this.points.length - 1, (index + 1) * this.spacing)];
    }
}

export interface FollowerDrawSpec {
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
    const moving = trail.moving;
    const frame = moving ? [0, 1, 2, 1][Math.floor(performance.now() / 150) % 4] : 1;
    for (let i = followers.length - 1; i >= 0; i--) {
        const f = followers[i];
        const pt = trail.pointFor(i);
        if (!pt) continue;
        const x = Math.round(pt.x);
        const y = Math.round(pt.y);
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
    }
};
