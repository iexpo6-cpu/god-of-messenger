/**
 * 스킬 연출 공용 계산: 시전 동작(캐릭터 띠)과 프레임 이펙트를 어떻게 이어 붙일지.
 * BG3 전투 화면(CombatVFX)과 스킬 커스텀 연구소 미리보기 무대가 같은 함수를 불러서,
 * 연구소에서 본 모습이 전투에서도 똑같이 나오게 한다.
 */
import type { SkillFrameAnimation } from '../types';

export type FxAnchor = 'target' | 'caster' | 'travel' | 'beam';

export const FX_ANCHOR_OPTIONS: Array<{ id: FxAnchor; label: string; hint: string }> = [
    { id: 'target', label: '대상 위', hint: '타격 순간에 대상 위에서 터집니다 (기본)' },
    { id: 'caster', label: '시전자 위', hint: '시전자 몸 위에서 재생합니다 (차징·오라·버프)' },
    { id: 'travel', label: '날아감', hint: '시전자 손에서 대상까지 이동하며 재생합니다 (화살·마법탄)' },
    { id: 'beam', label: '뻗음', hint: '시전자에서 대상 방향으로 회전해 길게 놓입니다 (베기·빔·부채꼴)' }
];

export const FX_FACING_OPTIONS: Array<{ deg: number; label: string }> = [
    { deg: 0, label: '오른쪽' },
    { deg: 90, label: '아래' },
    { deg: 180, label: '왼쪽' },
    { deg: 270, label: '위' }
];

/** 시전 동작 한 번이 도는 시간 (weaponFxService의 ARMED_ATTACK_MS와 같은 값) */
export const CAST_MOTION_MS = 520;

/** 프레임 이펙트에서 연출 배치 설정만 골라낸다 (편집기가 저장하며 덮어써도 이어 붙이기 위해) */
export const pickFxPlacement = (anim?: Partial<SkillFrameAnimation> | null): Partial<SkillFrameAnimation> => {
    const out: Partial<SkillFrameAnimation> = {};
    if (!anim) return out;
    if (anim.anchor) out.anchor = anim.anchor;
    if (typeof anim.hitFrame === 'number') out.hitFrame = anim.hitFrame;
    if (typeof anim.hitOffsetMs === 'number') out.hitOffsetMs = anim.hitOffsetMs;
    if (typeof anim.facingDeg === 'number') out.facingDeg = anim.facingDeg;
    if (anim.damageTiming) out.damageTiming = anim.damageTiming;
    if (typeof anim.combined === 'boolean') out.combined = anim.combined;
    return out;
};

/** 통합 프레임: 그림 한 장에 시전자 동작과 이펙트가 같이 그려져 있는 방식 */
export const isCombined = (anim?: Pick<SkillFrameAnimation, 'combined'> | null): boolean => !!anim?.combined;

/** 통합 프레임에서 자동으로 정하는 타격 프레임 (1부터): 그림의 60% 지점 */
export const autoCombinedHitFrame = (frameCount: number): number => Math.max(1, Math.round(Math.max(1, frameCount) * 0.6));

/** 통합 프레임의 타격 프레임을 1~N 안으로 보정 */
export const resolveCombinedHitFrame = (anim: Pick<SkillFrameAnimation, 'hitFrame'> | null | undefined, frameCount: number): number => {
    const n = Math.max(1, Math.round(frameCount));
    const k = anim?.hitFrame;
    if (typeof k !== 'number' || !Number.isFinite(k)) return autoCombinedHitFrame(n);
    return Math.max(1, Math.min(n, Math.round(k)));
};

export type DamageTiming = 'auto' | 'instant' | 'hit' | 'arrive' | 'mid' | 'end';

export const DAMAGE_TIMING_OPTIONS: Array<{ id: DamageTiming; label: string; hint: string }> = [
    { id: 'auto', label: '자동', hint: '날아감은 도착했을 때, 나머지는 타격 순간에 들어갑니다 (기본)' },
    { id: 'hit', label: '타격 순간', hint: '이펙트가 시작되는 순간 바로 데미지가 들어갑니다' },
    { id: 'arrive', label: '도착 시', hint: '날아감은 대상에 닿았을 때, 뻗음은 끝에 닿을 즈음 들어갑니다' },
    { id: 'mid', label: '이펙트 중간', hint: '이펙트 재생 시간의 절반이 지났을 때 들어갑니다' },
    { id: 'end', label: '이펙트 끝', hint: '이펙트가 다 끝난 뒤에 들어갑니다' },
    { id: 'instant', label: '즉시', hint: '이펙트와 상관없이 시전 직후 들어갑니다 (예전 방식)' }
];

export const damageTimingOf = (anim?: Pick<SkillFrameAnimation, 'damageTiming'> | null): DamageTiming => {
    const t = anim?.damageTiming;
    return t === 'instant' || t === 'hit' || t === 'arrive' || t === 'mid' || t === 'end' ? t : 'auto';
};

/** 자동일 때 실제로 쓰는 방식 */
export const resolveDamageTiming = (anim: Pick<SkillFrameAnimation, 'damageTiming' | 'anchor'> | null | undefined): Exclude<DamageTiming, 'auto'> => {
    const t = damageTimingOf(anim);
    if (t !== 'auto') return t;
    return anchorOf(anim) === 'travel' ? 'arrive' : 'hit';
};

/**
 * 시전이 시작한 뒤 데미지(와 피격 연출)가 들어갈 때까지의 시간(ms).
 * @param startMs 이펙트가 시작하는 시점 (타격 칸 + 컷인 대기)
 * @param fxMs 이펙트 재생 시간
 */
export const planDamageDelayMs = (
    anim: Pick<SkillFrameAnimation, 'damageTiming' | 'anchor'> | null | undefined,
    startMs: number,
    fxMs: number
): number => {
    const start = Math.max(0, Math.round(startMs));
    const fx = Math.max(0, Math.round(fxMs));
    const anchor = anchorOf(anim);
    let after = 0;
    switch (resolveDamageTiming(anim)) {
        case 'instant':
            return 0;
        case 'hit':
            after = 0;
            break;
        case 'arrive':
            // 날아감은 이펙트가 재생되는 동안 대상까지 이동하므로 끝났을 때 도착한다. 뻗음은 앞쪽에서 닿는다
            after = anchor === 'travel' ? fx : anchor === 'beam' ? Math.round(fx * 0.3) : 0;
            break;
        case 'mid':
            after = Math.round(fx * 0.5);
            break;
        case 'end':
            after = fx;
            break;
    }
    return Math.min(4000, start + after);
};

/** 위치 방식. 통합 프레임은 따로 정하지 않으면 시전자 자리에서 재생한다 */
export const anchorOf = (anim?: Pick<SkillFrameAnimation, 'anchor' | 'combined'> | null): FxAnchor => {
    if (anim?.anchor === 'caster' || anim?.anchor === 'travel' || anim?.anchor === 'beam' || anim?.anchor === 'target') {
        // 'target'을 직접 고른 경우만 대상 위. 없으면 예전 스킬은 대상 위, 통합 프레임은 시전자 자리
        return anim.anchor;
    }
    return anim?.combined ? 'caster' : 'target';
};

/** 통합 프레임이 시전자 자리에서 재생되는지 (이때만 시전자 스프라이트를 숨긴다) */
export const isCombinedAtCaster = (anim?: Pick<SkillFrameAnimation, 'anchor' | 'combined'> | null): boolean =>
    !!anim?.combined && anchorOf(anim) === 'caster';

/** 시전 동작이 N칸일 때 자동으로 정하는 타격 칸 (1부터): 마지막 칸 직전 */
export const autoHitFrame = (poseFrames: number): number => Math.max(1, Math.round(poseFrames) - 1);

/** 사용자가 정한 타격 칸을 1~N 안으로 보정 (칸 수를 바꿔도 안전하게) */
export const resolveHitFrame = (anim: Pick<SkillFrameAnimation, 'hitFrame'> | null | undefined, poseFrames: number): number => {
    const n = Math.max(1, Math.round(poseFrames));
    const k = anim?.hitFrame;
    if (typeof k !== 'number' || !Number.isFinite(k)) return autoHitFrame(n);
    return Math.max(1, Math.min(n, Math.round(k)));
};

/**
 * 동작이 시작한 뒤 이펙트를 시작할 때까지의 시간(ms).
 * 시전 동작이 없으면(poseFrames가 0) 기다리지 않는다.
 */
export const planHitDelayMs = (
    anim: Pick<SkillFrameAnimation, 'hitFrame' | 'hitOffsetMs'> | null | undefined,
    poseFrames: number,
    motionMs: number = CAST_MOTION_MS
): number => {
    if (!poseFrames || poseFrames < 1) return 0;
    const n = Math.max(1, Math.round(poseFrames));
    const k = resolveHitFrame(anim, n);
    const offset = Math.max(-300, Math.min(300, Number(anim?.hitOffsetMs) || 0));
    return Math.max(0, Math.round(((k - 1) / n) * motionMs + offset));
};

export interface FxPlacementInput {
    anchor: FxAnchor;
    /** 시전자 위치 (화면 px, 손·가슴 높이) */
    caster?: { x: number; y: number } | null;
    /** 대상(또는 범위 중심) 위치 (화면 px) */
    target: { x: number; y: number };
    /** 이펙트 상자 한 변 (px) */
    boxSize: number;
    facingDeg?: number;
    /** 날아가는 데 걸리는 시간 (ms, 보통 이펙트 재생 시간) */
    travelMs?: number;
    /** 통합 프레임이면 위치 방식과 상관없이 시전자 자리에 놓고, 대상이 왼쪽이면 뒤집는다 */
    combined?: boolean;
}

export interface FxPlacement {
    /** 상자 중심 (화면 px) */
    x: number;
    y: number;
    size: number;
    rotateDeg: number;
    /** 날아가는 경우 출발점 (이 점에서 x,y까지 travelMs 동안 이동) */
    from?: { x: number; y: number };
    travelMs?: number;
    /** 통합 프레임: 대상이 왼쪽에 있으면 그림을 좌우로 뒤집는다 */
    flipX?: boolean;
}

const MAX_BOX = 920;

export const computeFxPlacement = (p: FxPlacementInput): FxPlacement => {
    const { anchor, caster, target, boxSize } = p;
    const facing = Number(p.facingDeg) || 0;
    if (p.combined && anchor === 'caster' && caster) {
        return { x: caster.x, y: caster.y, size: boxSize, rotateDeg: 0, flipX: target.x < caster.x - 4 };
    }
    // 시전자 좌표가 없거나 대상과 겹치면 대상 위로 되돌린다
    if (anchor === 'target' || !caster) return { x: target.x, y: target.y, size: boxSize, rotateDeg: 0 };
    const dx = target.x - caster.x;
    const dy = target.y - caster.y;
    const dist = Math.hypot(dx, dy);
    const aim = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (anchor === 'caster') return { x: caster.x, y: caster.y, size: boxSize, rotateDeg: 0 };
    if (dist < 8) return { x: target.x, y: target.y, size: boxSize, rotateDeg: 0 };
    const rotateDeg = aim - facing;
    if (anchor === 'travel') {
        return { x: target.x, y: target.y, size: boxSize, rotateDeg, from: { x: caster.x, y: caster.y }, travelMs: Math.max(160, p.travelMs || 420) };
    }
    // beam: 시전자와 대상의 한가운데에 놓고, 그림이 두 점 사이를 채우도록 거리만큼 키운다
    return {
        x: (caster.x + target.x) / 2,
        y: (caster.y + target.y) / 2,
        size: Math.round(Math.max(boxSize, Math.min(MAX_BOX, dist))),
        rotateDeg
    };
};
