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
    return out;
};

export const anchorOf = (anim?: Pick<SkillFrameAnimation, 'anchor'> | null): FxAnchor =>
    anim?.anchor === 'caster' || anim?.anchor === 'travel' || anim?.anchor === 'beam' ? anim.anchor : 'target';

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
}

const MAX_BOX = 920;

export const computeFxPlacement = (p: FxPlacementInput): FxPlacement => {
    const { anchor, caster, target, boxSize } = p;
    const facing = Number(p.facingDeg) || 0;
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
