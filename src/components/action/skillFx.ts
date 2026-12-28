/**
 * 실시간 전투의 스킬 연출: 게임 전투(BG3)에서 쓰는 이펙트를 그대로 부른다.
 * 스킬연구소에서 정한 모양·색·프레임 이펙트, 신력 속성 효과, 직접 올린 속성 효과가 여기로 나간다.
 */
import { getFrameAnimDurationMs, preloadSkillFrameAnimations, type CombatVFXData } from '../CombatVFX';
import { drawElementFx, elementFxKindOf, makeElementFx, type ElementFx } from '../bg3/bg3HitFx';
import { drawTierFx, tierFxOf, type TierFx } from '../../services/tierFxService';
import { drawCustomHitFx, type CustomHitFx } from '../../services/customFx';
import { getStageArt } from '../../utils/stageCanvasKit';
import { ClassTier, SkillType } from '../../types';
import type { Fighter, World } from '../../services/actionCombat';

export interface SkillFxState { element: ElementFx[]; tier: TierFx[]; custom: CustomHitFx[] }
export const newSkillFx = (): SkillFxState => ({ element: [], tier: [], custom: [] });

export const preloadFighterFx = (fighters: Fighter[]) => fighters.forEach(f => {
    Object.values(f.kit || {}).forEach(slot => { if (slot?.source?.skill) preloadSkillFrameAnimations(slot.source.skill); });
    if (f.fxOwner?.customElementFx) getStageArt(f.fxOwner.customElementFx.url);
});

/**
 * 스킬 타격이 나가는 순간 한 번 부른다.
 * @param screen 세상 좌표(x, 바닥 줄 y)를 화면 px 로 바꾸는 함수와 배율
 */
export const castSkillFx = (
    state: SkillFxState, w: World, f: Fighter, now: number,
    screen: { at: (x: number, y: number) => { x: number; y: number }; scale: number; floorTop: number },
    show: (vfx: CombatVFXData) => void
) => {
    const slot = f.act?.skill ? f.kit?.[f.act.skill] : undefined;
    const skill = slot?.source?.skill;
    if (!slot || !skill) return;
    const support = slot.form === 'heal' || slot.form === 'buff';
    const area = slot.form === 'spin' || slot.form === 'blast' || support;
    const foes = w.fighters.filter(t => t.team !== f.team && t.hp >= 0 && (t.diedAt === undefined || w.now - t.diedAt < 300));
    // 방금 맞은 적, 없으면 기술이 향한 자리
    const hit = foes.filter(t => t.hurtAt !== undefined && w.now - t.hurtAt < 120);
    const reach = slot.form === 'blast' ? 230 : slot.form === 'spin' ? 0 : 110;
    const aim = hit.length ? { x: hit.reduce((s, t) => s + t.x, 0) / hit.length, y: hit.reduce((s, t) => s + t.y - t.z, 0) / hit.length }
        : { x: f.x + (support ? 0 : f.face * reach), y: f.y - f.z };
    // 맞은 적이 없어도 기술이 닿는 자리에는 이펙트가 나간다
    const targets = support ? w.fighters.filter(t => t.team === f.team && t.hp > 0) : hit.length ? hit : [{ x: aim.x, y: aim.y, z: 0, size: 84 }];
    const ground = (p: { x: number; y: number; z: number }, up: number) => ({ x: p.x, y: screen.floorTop + p.y - p.z - up });

    const element = (skill as any).shinryokuType || f.fxOwner?.shinryokuType;
    const custom = !support ? f.fxOwner?.customElementFx : undefined;
    const tier = !custom ? tierFxOf(element, skill.tier, f.fxOwner?.classTier) : null;
    const kind = elementFxKindOf(element);
    for (const t of targets) {
        const foot = ground(t, 0);
        const chest = ground(t, t.size * 0.4);
        if (tier) state.tier.push({ ...tier, x: foot.x, y: foot.y, start: now, color: f.fxOwner?.weaponFxColor });
        if (custom) state.custom.push({ art: custom, x: chest.x, y: chest.y, start: now, size: area ? 160 : 130, flip: t.x < f.x });
        else if (kind && !support) state.element.push(makeElementFx(kind, chest.x, chest.y, now, area));
    }

    const frameAnimation = (skill as any).frameAnimation?.enabled ? (skill as any).frameAnimation : undefined;
    const tierRatio: Partial<Record<ClassTier, number>> = { [ClassTier.FIRST]: 0.6, [ClassTier.SECOND]: 0.73, [ClassTier.LAST]: 0.86, [ClassTier.FINAL]: 1 };
    let size = Math.round((slot.form === 'blast' ? 460 : slot.form === 'spin' ? 380 : 260) * screen.scale * (tierRatio[skill.tier] ?? 1));
    if (frameAnimation && frameAnimation.playMode !== 'fullscreen') size = Math.max(size, area ? 260 : 360);
    show({
        id: `action_vfx_${f.id}_${now}`,
        shinryokuType: element,
        tier: support ? 'BUFF' : skill.type === SkillType.DEBUFF ? 'DEBUFF' : skill.tier || ClassTier.FIRST,
        isAoe: area,
        attackerName: f.name,
        mirror: f.face < 0,
        quiet: f.role !== 'player',
        skillName: skill.name,
        // 실시간이라 게임 전투보다 짧게 보여 준다. 컷인은 흐름을 끊어 띄우지 않는다
        duration: frameAnimation ? getFrameAnimDurationMs(frameAnimation) + 100 : 650,
        vfxTheme: (skill as any).vfxTheme,
        vfxColor: skill.vfxColor,
        vfxShape: (skill as any).vfxShape,
        vfxScale: (skill as any).vfxScale,
        frameAnimation,
        targetScreenPos: screen.at(aim.x, screen.floorTop + aim.y - 40),
        casterScreenPos: screen.at(f.x, screen.floorTop + f.y - f.z - f.size * 0.45),
        vfxPixelSize: size
    });
};

/** 바닥·몸 위에 겹쳐 그리는 효과. 카메라를 옮긴 좌표에서 부른다 */
export const drawSkillFx = (ctx: CanvasRenderingContext2D, state: SkillFxState, now: number) => {
    state.tier = state.tier.filter(fx => drawTierFx(ctx, fx, now));
    state.custom = state.custom.filter(fx => drawCustomHitFx(ctx, fx, getStageArt(fx.art.url), now));
    state.element = state.element.filter(e => now - e.startTime < e.duration);
    state.element.forEach(e => drawElementFx(ctx, e, now));
};
