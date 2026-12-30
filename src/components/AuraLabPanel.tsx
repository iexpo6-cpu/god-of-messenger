/** 커스텀 개조실의 무기 이펙트 · 오라 · 속성 이펙트 탭. 주인공과 커스텀 동료만 바꿀 수 있다 */
import React, { useRef, useState } from 'react';
import { Character, Companion } from '../types';
import { AuraStyle, drawAura, drawCustomAura, getAuraChoices, getAuraImage, isAuraDisabled, pickAura } from '../services/auraService';
import { FxArt, drawCustomHitFx } from '../services/customFx';
import FxArtEditor from './FxArtEditor';
import { drawElementFx, elementFxKindOf, makeElementFx } from './bg3/bg3HitFx';
import { ARMED_ATTACK_MS, SLASH_PIN_MS, attachMeleeFx, drawHandWeapon, drawHeldWeapon, drawWeaponFx, heldMotionOf, isRangedWeaponFx, weaponFxKind, weaponGradeOf, isWeaponFxOff , type WeaponFx } from '../services/weaponFxService';
import { poseFrameOf, applyUnitMotion } from '../services/unitMotion';
import { getMonsterArt, monsterLookSheetUrl, monsterFrameOf, MONSTER_SHEET_FRAMES } from '../services/monsterSheets';
import { drawAttackFx } from '../services/monsterFx';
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
                <span className="text-sm font-bold text-[#2b3648]">{label}</span>
                <span className="w-6 h-6 rounded-md border border-[#c3cdda]" style={{ background: value || 'linear-gradient(135deg,#f55,#5f5,#55f)' }} />
                <button
                    type="button"
                    onClick={() => { setMark(null); onPick(undefined); }}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold ${!value ? 'bg-amber-600 border-amber-300 text-slate-950' : 'bg-white border-[#c3cdda] text-[#2b3648]'}`}
                >
                    원래 색
                </button>
            </div>
            <div
                role="application"
                aria-label={`${label} 팔레트`}
                className="relative h-28 w-full rounded-lg border border-[#c3cdda] cursor-crosshair touch-none"
                style={{ background: 'linear-gradient(to bottom, rgba(140,140,140,0), #8c8c8c), linear-gradient(to right, #ff2a2a, #ffff2a, #2aff2a, #2affff, #2a2aff, #ff2aff, #ff2a2a)' }}
                onPointerDown={e => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
                onPointerMove={e => { if (dragging.current) move(e); }}
                onPointerUp={e => { if (!dragging.current) return; dragging.current = false; const next = at(e); setMark(next); onPick(next.color); }}
                onPointerCancel={() => { dragging.current = false; onPreview(undefined); }}
            >
                {shown && <span className="absolute w-4 h-4 -ml-2 -mt-2 rounded-full border-2 border-[#c3cdda] shadow pointer-events-none" style={{ left: `${shown.x * 100}%`, top: `${shown.y * 100}%` }} />}
            </div>
        </div>
    );
};

const AuraLabPanel: React.FC<Props & { section: 'weapon' | 'aura' | 'element' }> = ({ character, onUpdateCharacter, section }) => {
    /** 올리는 중인 이펙트 그림 (저장 전 미리보기) */
    const [fxDraft, setFxDraft] = useState<FxArt | null>(null);
    /** 팔레트를 끄는 동안 저장 전에 미리 보여 줄 색 */
    const [draft, setDraft] = useState<{ part: 'aura' | 'fx'; color: string } | null>(null);
    const [targetId, setTargetId] = useState('player');
    /** 올리는 중인 무기 그림 (저장 전 미리보기) */
    const [artDraft, setArtDraft] = useState<WeaponArt | null>(null);
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    /** 이번 공격에서 쏜 순간의 무기 끝 */
    const tipRef = useRef<{ start: number; tip?: { x: number; y: number } }>({ start: 0 });
    const strikeRef = useRef<{ key: number; held: { hand: { x: number; y: number }; tip: { x: number; y: number } } }>({ key: -1, held: { hand: { x: 0, y: 0 }, tip: { x: 0, y: 0 } } });

    const people: Array<{ id: string; entity: any }> = [
        { id: 'player', entity: character },
        ...[...(character.companions || []), ...(character.inactiveCompanions || [])]
            .filter(c => !(c as any).isMonster && !(c as any).monsterData)
            // 커스텀 동료만 개조할 수 있다
            .filter(c => (c as any).isCustom || (c as any).isCustomCompanion || (c as any).isCustomMonster)
            .map(c => ({ id: c.id, entity: c }))
    ];
    const target = (people.find(p => p.id === targetId) || people[0]).entity;
    const style: AuraStyle = target.auraStyle || {};
    const art = pickAura(target)?.id;
    const weapon = weaponFxKind(target);
    const savedArt: WeaponArt | undefined = weapon ? target.customWeaponArt?.[weapon] : undefined;
    const sprite = resolveEntityRpgSprite(target, character.currentLocation?.region, character.currentLocation?.nation).url;

    const savedWeaponFx: FxArt | undefined = weapon ? target.customWeaponFx?.[weapon] : undefined;

    useStageLoop(boxRef, canvasRef, (ctx, view, now) => {
        ctx.fillStyle = '#090b16';
        ctx.fillRect(-view.hw, view.top, view.hw * 2, 720 - view.top);

        if (section === 'aura') {
            const custom: FxArt | undefined = fxDraft || target.customAura;
            if (!style.off && custom) drawCustomAura(ctx, custom, 0, 590, 540, now);
            else if (!style.off && art) {
                const image = getAuraImage(art, draft?.part === 'aura' ? draft.color : style.color);
                if (image) drawAura(ctx, image, 0, 590, 540, now);
            }
            drawStagePerson(ctx, sprite, 0, 590, 'down', false, now, { size: 230 });
            return;
        }

        if (section === 'element') {
            // 왼쪽 인물이 오른쪽 자리를 맞히는 모습을 되풀이한다
            drawStagePerson(ctx, sprite, -170, 590, 'right', false, now, { size: 230 });
            const custom: FxArt | undefined = fxDraft || target.customElementFx;
            const start = now - (now % 1200);
            ctx.fillStyle = 'rgba(148,163,184,0.18)';
            ctx.beginPath();
            ctx.ellipse(170, 590, 90, 22, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.save();
            ctx.translate(170, 590);
            ctx.scale(230 / 62, 230 / 62);
            if (custom) drawCustomHitFx(ctx, { art: custom, x: 0, y: -16, start, size: 100 }, getStageArt(custom.url), now);
            else {
                const fx = { ...makeElementFx(elementFxKindOf(target.shinryokuType) || 'fire', 0, -6, start), seed: 7 };
                if (now - start < fx.duration) drawElementFx(ctx, fx, now);
            }
            ctx.restore();
            return;
        }

        // 몬스터 외형: 전투와 같이 몬스터 동작 띠와 몬스터의 공격 효과(기 모으기·먼지·폭발)를 보여 주고, 무기 효과도 얹는다
        const monUrl = monsterLookSheetUrl(sprite);
        if (monUrl) {
            const mt = now % 1400;
            const mRanged = weapon ? isRangedWeaponFx(weapon) : false;
            const attack = { start: now - mt, angle: 0, ranged: mRanged };
            const monArt = getMonsterArt(monUrl);
            const size = 62 * 1.3;
            ctx.save();
            ctx.translate(0, 590);
            ctx.scale(230 / 62, 230 / 62);
            if (monArt) {
                const mv = monsterFrameOf(now, attack, undefined, undefined, false);
                const fw = monArt.width / MONSTER_SHEET_FRAMES;
                ctx.save();
                applyUnitMotion(ctx, 0, 0, now, attack, undefined, 1.3, 0.7);
                if (mv?.flip) ctx.scale(-1, 1);
                ctx.drawImage(monArt, (mv?.frame ?? 0) * fw, 0, fw, monArt.height, -size / 2, -size * 0.97, size, size);
                ctx.restore();
            }
            drawAttackFx(ctx, 0, 4, size, now, attack);
            if (weapon) {
                const wfx: WeaponFx = {
                    kind: weapon, start: now - mt + (mRanged ? 160 : 170), flight: mRanged ? 210 : 0, from: { x: 0, y: -14 }, fromTip: false,
                    to: { x: mRanged ? 130 : 56, y: mRanged ? -14 : -12 }, art: fxDraft || savedWeaponFx,
                    color: draft?.part === 'fx' ? draft.color : target.weaponFxColor
                };
                drawWeaponFx(ctx, wfx, now);
            }
            ctx.restore();
            return;
        }
        if (!weapon) {
            drawStagePerson(ctx, sprite, 0, 590, 'down', false, now, { size: 230 });
            return;
        }
        // 전투 크기(인물 62)를 미리보기 크기(230)로 키워 공격을 되풀이한다
        const t = now % 1400;
        const ranged = isRangedWeaponFx(weapon);
        ctx.save();
        ctx.translate(0, 590);
        ctx.scale(230 / 62, 230 / 62);
        const swing = { kind: weapon, grade: weaponGradeOf(target), art: artDraft || savedArt, start: now - t, angle: 0 };
        // 전투와 같이 공격 동작의 손에 쥐여 보여 준다. 쉬는 동안은 준비 자세로 들고 있는다
        const attacking = t < ARMED_ATTACK_MS;
        const pose = poseFrameOf(sprite, attacking ? now : 0, { start: attacking ? now - t : 0, angle: 0, ranged, style: heldMotionOf(weapon), ms: ARMED_ATTACK_MS, weapon },
            undefined, { ...getLpcActionPose(sprite), ...target.customPose });
        const poseImage = pose ? getStageArt(pose.url) : null;
        const hand = pose && poseImage ? handOf(poseImage, pose.url, pose.frame, pose.count, pose.step!, pose.kind) : null;
        let from = { x: 0, y: -12 };
        let fromTip = false;
        let held: { hand: { x: number; y: number }; tip: { x: number; y: number } } | null = null;
        if (pose && poseImage && hand) {
            const cell = poseImage.width / pose.count;
            ctx.drawImage(poseImage, pose.frame * cell, 0, cell, poseImage.height, -62, -59, 124, 62);
            const at = { x: (hand.x - 0.5) * 124, y: -59 + hand.y * 62 };
            const tip = drawHandWeapon(ctx, swing, at, false, attacking ? pose.progress! : 0, now);
            if (tip) held = { hand: at, tip };
            if (tip && ranged) {
                // 쏘고 난 뒤에도 효과는 쏜 순간의 끝에서 나간다
                if (attacking && pose.progress! >= 0.3 && tipRef.current.start !== Math.round(now - t)) tipRef.current = { start: Math.round(now - t), tip };
                from = tipRef.current.tip || tip;
                fromTip = true;
            }
        } else {
            drawStagePerson(ctx, sprite, 0, 0, 'right', false, now, { size: 62 });
            const ends = {} as { hand: { x: number; y: number }; tip: { x: number; y: number } };
            drawHeldWeapon(ctx, swing, 0, -19, now, ends);
            if (ends.tip) held = ends;
        }
        const fx: WeaponFx = {
            kind: weapon, start: now - t + (ranged ? 160 : 170), flight: ranged ? 210 : 0, from, fromTip,
            to: { x: ranged ? 130 : 56, y: ranged ? from.y : -12 }, art: fxDraft || savedWeaponFx,
            color: draft?.part === 'fx' ? draft.color : target.weaponFxColor
        };
        if (!ranged && held) {
            // 베기는 맞는 순간(효과가 시작되는 때)의 칼 자리에 고정한다
            const key = Math.round(now - t);
            if (now >= fx.start + SLASH_PIN_MS && strikeRef.current.key !== key) strikeRef.current = { key, held };
            attachMeleeFx(fx, strikeRef.current.key === key ? strikeRef.current.held.hand : held.hand, strikeRef.current.key === key ? strikeRef.current.held.tip : held.tip, now);
        }
        drawWeaponFx(ctx, fx, now);
        ctx.restore();
    });

    const apply = (change: { auraStyle?: AuraStyle; weaponFxColor?: string; customWeaponArt?: Record<string, WeaponArt>; customWeaponFx?: Record<string, FxArt>; customAura?: FxArt; customElementFx?: FxArt }, what: string) => {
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

    const saveWeaponFx = (next?: FxArt) => {
        if (!weapon) return;
        const all = { ...(target.customWeaponFx || {}) };
        if (next) all[weapon] = next;
        else delete all[weapon];
        setFxDraft(null);
        apply({ customWeaponFx: all }, '무기 공격 효과를');
    };
    const ranged = weapon ? isRangedWeaponFx(weapon) : false;

    const chip = (on: boolean) => `px-3 py-2 rounded-lg border text-xs font-bold transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${on ? 'bg-amber-600 border-amber-300 text-slate-950' : 'bg-white border-[#c3cdda] text-[#2b3648] hover:bg-[#e3e8ef]'}`;

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
                {people.map(p => (
                    <button key={p.id} type="button" className={chip(p.id === targetId)} onClick={() => { setArtDraft(null); setFxDraft(null); setDraft(null); setTargetId(p.id); }}>
                        {p.entity.name}
                    </button>
                ))}
            </div>

            <div ref={boxRef} className="relative w-full aspect-video rounded-xl overflow-hidden border border-[#c3cdda]">
                <canvas ref={canvasRef} className="block w-full h-full" aria-label="이펙트 미리보기" />
            </div>

            {people.length === 1 && (
                <p className="text-xs text-[#5b6a82]">동료는 커스텀 동료만 바꿀 수 있습니다. ‘커스텀 개조’ 탭에서 승격하면 여기에 나옵니다.</p>
            )}

            {section === 'aura' && (
                <>
                    {isAuraDisabled() && <p className="text-xs text-rose-700 font-bold">게임 설정에서 오라가 꺼져 있어 전투에서는 보이지 않습니다.</p>}
                    {(art || target.customAura) && (
                        <div className="flex flex-wrap gap-2 items-center">
                            <button type="button" className={chip(!style.off)} onClick={() => save({ ...style, off: false })}>오라 켜기</button>
                            <button type="button" className={chip(!!style.off)} onClick={() => save({ ...style, off: true })}>오라 끄기</button>
                        </div>
                    )}
                    {!art ? (
                        <p className="text-sm text-[#5b6a82]">클래스를 해방하면 기본 오라가 생깁니다. 직접 올린 오라는 바로 쓸 수 있습니다.</p>
                    ) : !target.customAura && (
                        <>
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
                    <FxArtEditor
                        key={`aurafx-${targetId}`}
                        title="직접 만든 오라"
                        help="인물 뒤에 두를 그림입니다. 검은 바탕이면 빛만 남고, 여러 칸을 가로로 늘어놓으면 움직입니다."
                        prompt="2D 게임 캐릭터 뒤에 두르는 오라 스프라이트 시트. 같은 크기의 칸 4개를 가로로 나란히, 반복 재생되는 움직임. 아래에서 위로 솟는 기운과 발밑의 빛나는 마법진. 배경은 완전한 검정, 인물 없이 빛 효과만, 칸 구분선과 글자 없음, 가로세로 비율 4:1."
                        saved={target.customAura}
                        onPreview={setFxDraft}
                        onSave={next => { setFxDraft(null); apply({ customAura: next, auraStyle: { ...style, off: false } }, '오라를'); }}
                    />
                </>
            )}

            {section === 'weapon' && (!weapon ? (
                <p className="text-sm text-[#5b6a82]">지금 든 장비는 공격 연출이 없습니다. 무기를 바꾸면 여기에서 꾸밀 수 있습니다.</p>
            ) : (
                <>
                    {isWeaponFxOff() && <p className="text-xs text-rose-700 font-bold">게임 설정에서 무기 이펙트가 꺼져 있어 전투에서는 보이지 않습니다.</p>}
                    <WeaponArtEditor
                        key={`art-${targetId}-${weapon}`}
                        kind={weapon}
                        saved={savedArt}
                        equippedUrl={target.equipment?.weapon?.imageUrl}
                        onPreview={setArtDraft}
                        onSave={saveArt}
                    />
                    <FxArtEditor
                        key={`weaponfx-${targetId}-${weapon}`}
                        title="직접 만든 공격 효과"
                        help={ranged
                            ? '날아가서 맞는 효과입니다. 4칸이면 차례로 발사 · 비행 · 명중 · 사라짐으로 씁니다. 오른쪽을 향하게 그려 주세요.'
                            : '맞힌 자리에 나오는 베기·타격 효과입니다. 여러 칸을 가로로 늘어놓으면 차례로 재생합니다. 오른쪽을 향하게 그려 주세요.'}
                        prompt={ranged
                            ? '2D 게임 원거리 공격 효과 스프라이트 시트. 같은 크기의 칸 4개를 가로로 나란히: 발사 섬광, 오른쪽으로 날아가는 탄, 명중 폭발, 흩어지는 잔광. 배경은 완전한 검정, 무기와 인물 없이 빛 효과만, 칸 구분선과 글자 없음, 가로세로 비율 4:1.'
                            : '2D 게임 근접 공격 효과 스프라이트 시트. 같은 크기의 칸 4개를 가로로 나란히: 베기 시작, 커지는 궤적, 최대 크기, 흩어짐. 왼쪽에서 오른쪽으로 긋는 초승달 모양. 배경은 완전한 검정, 무기와 인물 없이 빛 효과만, 칸 구분선과 글자 없음, 가로세로 비율 4:1.'}
                        saved={savedWeaponFx}
                        onPreview={setFxDraft}
                        onSave={saveWeaponFx}
                    />
                    <div className="pt-3 border-t border-[#c3cdda]">
                        <ColorPalette
                            key={`fx-${targetId}`}
                            label="공격 효과 색"
                            value={target.weaponFxColor}
                            onPreview={color => setDraft(color ? { part: 'fx', color } : null)}
                            onPick={color => { setDraft(null); saveFxColor(color); }}
                        />
                    </div>
                </>
            ))}

            {section === 'element' && (
                <FxArtEditor
                    key={`element-${targetId}`}
                    title="속성 효과"
                    help="공격이 적을 맞힌 자리에 나옵니다. 올리면 기본 속성 효과(불길·번개 등) 대신 이 그림을 씁니다. 올리지 않으면 지금처럼 신력 계통에 맞춰 나옵니다."
                    prompt="2D 게임 속성 적중 효과 스프라이트 시트. 같은 크기의 칸 6개를 가로로 나란히: 번쩍임, 터짐, 솟구침, 최대 크기, 흩어짐, 사라지는 불씨. 원하는 속성(예: 푸른 화염)으로 통일. 배경은 완전한 검정, 인물 없이 효과만, 칸 구분선과 글자 없음, 가로세로 비율 6:1."
                    saved={target.customElementFx}
                    onPreview={setFxDraft}
                    onSave={next => { setFxDraft(null); apply({ customElementFx: next }, '속성 효과를'); }}
                />
            )}
        </div>
    );
};

export default AuraLabPanel;
