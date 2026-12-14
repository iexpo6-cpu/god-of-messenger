/** 커스텀 개조실의 오라 탭: 인물별로 오라 모양·색을 바꾸거나 끄고, 무기 공격 효과 색과 손에 든 무기 그림을 고른다 */
import React, { useRef, useState } from 'react';
import { Character, Companion } from '../types';
import { AuraStyle, drawAura, getAuraChoices, getAuraImage, isAuraDisabled, pickAura } from '../services/auraService';
import { ARMED_ATTACK_MS, drawHandWeapon, drawHeldWeapon, drawWeaponFx, heldMotionOf, isRangedWeaponFx, weaponFxKind, weaponGradeOf } from '../services/weaponFxService';
import { poseFrameOf } from '../services/unitMotion';
import { handOf } from '../services/handAnchor';
import { getLpcActionPose } from '../services/lpcCompositeService';
import { getStageArt } from '../utils/stageCanvasKit';
import { WeaponArt } from '../services/weaponArtImport';
import WeaponArtEditor from './WeaponArtEditor';
import { resolveEntityRpgSprite } from '../services/rpgSpriteManifest';
import { drawStagePerson, useStageLoop } from '../utils/stageCanvasKit';

interface Props {
    character: Character;
    onUpdateCharacter: (newChar: Character, log?: string) => void;
}

/** 색상은 가로, 진하기는 세로. 그림의 밝기는 그대로라 색상·진하기만 고른다 */
const ColorPalette: React.FC<{ label: string; value?: string; onPreview: (color?: string) => void; onPick: (color?: string) => void }> = ({ label, value, onPreview, onPick }) => {
    const [mark, setMark] = useState<{ x: number; y: number; color: string } | null>(null);
    const dragging = useRef(false);
    const at = (e: React.PointerEvent<HTMLDivElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
        const y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
        const s = 1 - y;
        const channel = (n: number) => {
            const k = (n + x * 12) % 12;
            const v = 0.55 - s * 0.45 * Math.max(-1, Math.min(k - 3, 9 - k, 1));
            return Math.round(v * 255).toString(16).padStart(2, '0');
        };
        return { x, y, color: `#${channel(0)}${channel(8)}${channel(4)}` };
    };
    const move = (e: React.PointerEvent<HTMLDivElement>) => {
        const next = at(e);
        setMark(next);
        onPreview(next.color);
    };
    const shown = mark && mark.color === value ? mark : null;
    return (
        <div className="space-y-2">
            <div className="flex items-center gap-3">
                <span className="text-sm font-bold text-slate-200">{label}</span>
                <span className="w-6 h-6 rounded-md border border-white/30" style={{ background: value || 'linear-gradient(135deg,#f55,#5f5,#55f)' }} />
                <button
                    type="button"
                    onClick={() => { setMark(null); onPick(undefined); }}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold ${!value ? 'bg-amber-600 border-amber-300 text-slate-950' : 'bg-[#0c1324] border-white/15 text-slate-200'}`}
                >
                    원래 색
                </button>
            </div>
            <div
                role="application"
                aria-label={`${label} 팔레트`}
                className="relative h-28 w-full rounded-lg border border-white/20 cursor-crosshair touch-none"
                style={{ background: 'linear-gradient(to bottom, rgba(140,140,140,0), #8c8c8c), linear-gradient(to right, #ff2a2a, #ffff2a, #2aff2a, #2affff, #2a2aff, #ff2aff, #ff2a2a)' }}
                onPointerDown={e => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
                onPointerMove={e => { if (dragging.current) move(e); }}
                onPointerUp={e => { if (!dragging.current) return; dragging.current = false; const next = at(e); setMark(next); onPick(next.color); }}
                onPointerCancel={() => { dragging.current = false; onPreview(undefined); }}
            >
                {shown && <span className="absolute w-4 h-4 -ml-2 -mt-2 rounded-full border-2 border-white shadow pointer-events-none" style={{ left: `${shown.x * 100}%`, top: `${shown.y * 100}%` }} />}
            </div>
        </div>
    );
};

const AuraLabPanel: React.FC<Props> = ({ character, onUpdateCharacter }) => {
    /** 팔레트를 끄는 동안 저장 전에 미리 보여 줄 색 */
    const [draft, setDraft] = useState<{ part: 'aura' | 'fx'; color: string } | null>(null);
    const [targetId, setTargetId] = useState('player');
    /** 올리는 중인 무기 그림 (저장 전 미리보기) */
    const [artDraft, setArtDraft] = useState<WeaponArt | null>(null);
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const people: Array<{ id: string; entity: any }> = [
        { id: 'player', entity: character },
        ...[...(character.companions || []), ...(character.inactiveCompanions || [])]
            .filter(c => !(c as any).isMonster && !(c as any).monsterData)
            .map(c => ({ id: c.id, entity: c }))
    ];
    const target = (people.find(p => p.id === targetId) || people[0]).entity;
    const style: AuraStyle = target.auraStyle || {};
    const art = pickAura(target)?.id;
    const weapon = weaponFxKind(target);
    const savedArt: WeaponArt | undefined = weapon ? target.customWeaponArt?.[weapon] : undefined;
    const sprite = resolveEntityRpgSprite(target, character.currentLocation?.region, character.currentLocation?.nation).url;

    useStageLoop(boxRef, canvasRef, (ctx, view, now) => {
        ctx.fillStyle = '#090b16';
        ctx.fillRect(-view.hw, view.top, view.hw * 2, 720 - view.top);
        const image = art && !style.off ? getAuraImage(art, draft?.part === 'aura' ? draft.color : style.color) : null;
        if (image) drawAura(ctx, image, 0, 590, 540, now);
        if (!weapon) {
            drawStagePerson(ctx, sprite, 0, 590, 'down', false, now, { size: 230 });
            return;
        }
        // 전투 크기(인물 62)를 미리보기 크기(230)로 키워 공격 효과를 되풀이한다
        const t = now % 1400;
        const ranged = isRangedWeaponFx(weapon);
        ctx.save();
        ctx.translate(0, 590);
        ctx.scale(230 / 62, 230 / 62);
        const swing = { kind: weapon, grade: weaponGradeOf(target), art: artDraft || savedArt, start: now - t, angle: 0 };
        // 전투와 같이 공격 동작의 손에 쥐여 보여 준다. 쉬는 동안은 준비 자세로 들고 있는다
        const attacking = t < ARMED_ATTACK_MS;
        const pose = poseFrameOf(sprite, attacking ? now : 0, { start: attacking ? now - t : 0, angle: 0, ranged, style: heldMotionOf(weapon), ms: ARMED_ATTACK_MS },
            undefined, { ...getLpcActionPose(sprite), ...target.customPose });
        const poseImage = pose ? getStageArt(pose.url) : null;
        const hand = pose && poseImage ? handOf(poseImage, pose.url, pose.frame, pose.count, pose.step!) : null;
        if (pose && poseImage && hand) {
            const cell = poseImage.width / pose.count;
            ctx.drawImage(poseImage, pose.frame * cell, 0, cell, poseImage.height, -62, -59, 124, 62);
            drawHandWeapon(ctx, swing, { x: (hand.x - 0.5) * 124, y: -59 + hand.y * 62 }, false, attacking ? pose.progress! : 0, now);
        } else {
            drawStagePerson(ctx, sprite, 0, 0, 'right', false, now, { size: 62 });
            drawHeldWeapon(ctx, swing, 0, -19, now);
        }
        drawWeaponFx(ctx, { kind: weapon, start: now - t, flight: ranged ? 280 : 0, from: { x: 0, y: -12 }, to: { x: ranged ? 120 : 60, y: -12 }, color: draft?.part === 'fx' ? draft.color : target.weaponFxColor }, now);
        ctx.restore();
    });

    const apply = (change: { auraStyle?: AuraStyle; weaponFxColor?: string; customWeaponArt?: Record<string, WeaponArt> }, what: string) => {
        const patch = (c: Companion) => (c.id === target.id ? { ...c, ...change } : c);
        onUpdateCharacter(
            targetId === 'player'
                ? { ...character, ...change }
                : { ...character, companions: (character.companions || []).map(patch), inactiveCompanions: (character.inactiveCompanions || []).map(patch) },
            `[커스텀 개조실] ${target.name}의 ${what} 변경했습니다.`
        );
    };
    const save = (next: AuraStyle) => apply({ auraStyle: next }, '오라를');
    const saveFxColor = (color?: string) => apply({ weaponFxColor: color }, '공격 효과 색을');
    const saveArt = (art?: WeaponArt) => {
        if (!weapon) return;
        const next = { ...(target.customWeaponArt || {}) };
        if (art) next[weapon] = art;
        else delete next[weapon];
        setArtDraft(null);
        apply({ customWeaponArt: next }, '무기 그림을');
    };

    const chip = (on: boolean) => `px-3 py-2 rounded-lg border text-xs font-bold transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${on ? 'bg-amber-600 border-amber-300 text-slate-950' : 'bg-[#0c1324] border-white/15 text-slate-200 hover:bg-[#16203a]'}`;

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
                {people.map(p => (
                    <button key={p.id} type="button" className={chip(p.id === targetId)} onClick={() => { setArtDraft(null); setTargetId(p.id); }}>
                        {p.entity.name}
                    </button>
                ))}
            </div>

            <div ref={boxRef} className="relative w-full aspect-video rounded-xl overflow-hidden border border-white/10">
                <canvas ref={canvasRef} className="block w-full h-full" aria-label="오라 미리보기" />
            </div>

            {isAuraDisabled() && <p className="text-xs text-rose-300 font-bold">게임 설정에서 오라가 꺼져 있어 전투에서는 보이지 않습니다.</p>}
            {!art ? (
                <p className="text-sm text-slate-400">클래스를 해방하면 오라가 생깁니다.</p>
            ) : (
                <>
                    <div className="flex flex-wrap gap-2 items-center">
                        <button type="button" className={chip(!style.off)} onClick={() => save({ ...style, off: false })}>오라 켜기</button>
                        <button type="button" className={chip(!!style.off)} onClick={() => save({ ...style, off: true })}>오라 끄기</button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {getAuraChoices(target).map(a => (
                            <button key={a.id} type="button" disabled={a.locked} className={chip(a.id === art)} onClick={() => save({ ...style, off: false, art: a.id })}>
                                {a.label} <span className="opacity-70">({a.tier}{a.locked ? ' 해방 필요' : ''})</span>
                            </button>
                        ))}
                    </div>
                    <ColorPalette
                        key={`aura-${targetId}`}
                        label="오라 색"
                        value={style.color}
                        onPreview={color => setDraft(color ? { part: 'aura', color } : null)}
                        onPick={color => { setDraft(null); save({ ...style, off: false, color }); }}
                    />
                </>
            )}

            {weapon && (
                <WeaponArtEditor
                    key={`art-${targetId}-${weapon}`}
                    kind={weapon}
                    saved={savedArt}
                    onPreview={setArtDraft}
                    onSave={saveArt}
                />
            )}

            {weapon && (
                <div className="pt-3 border-t border-white/10">
                    <ColorPalette
                        key={`fx-${targetId}`}
                        label="공격 효과 색"
                        value={target.weaponFxColor}
                        onPreview={color => setDraft(color ? { part: 'fx', color } : null)}
                        onPick={color => { setDraft(null); saveFxColor(color); }}
                    />
                </div>
            )}
        </div>
    );
};

export default AuraLabPanel;
