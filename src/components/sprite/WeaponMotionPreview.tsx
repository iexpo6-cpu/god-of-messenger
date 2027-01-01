import React, { useEffect, useRef, useState } from 'react';
import { Swords } from 'lucide-react';
import type { WeaponType } from '../../types';
import type { CustomPose } from '../../services/poseImport';
import { DIRECTION_ROW_MAP, getCachedRpgSpriteImage, loadRpgSpriteImage, resolveEntityRpgSprite } from '../../services/rpgSpriteManifest';
import { getLpcActionPose, lpcAttackHasWeapon, lpcHasWeapon } from '../../services/lpcCompositeService';
import { armedArtOf, drawArmed } from '../../services/armedSprites';
import { poseFrameOf, type AttackMotion } from '../../services/unitMotion';
import { handOf } from '../../services/handAnchor';
import {
    ARMED_ATTACK_MS, isUploadedSprite, drawHandWeapon, drawHeldWeapon, drawRestWeapon, heldMotionOf, isRangedWeaponFx,
    loadWeaponFx, restHandOf, weaponFxKind, weaponGradeOf, type WeaponSwing
} from '../../services/weaponFxService';
import { getStageArt } from '../../utils/stageCanvasKit';

const WEAPONS: { type: WeaponType; label: string }[] = [
    { type: 'Sword', label: '검' }, { type: 'Spear', label: '창' }, { type: 'Axe', label: '도끼' }, { type: 'Blunt', label: '둔기' },
    { type: 'Knuckle', label: '너클' }, { type: 'Bow', label: '활' }, { type: 'Crossbow', label: '석궁' }, { type: 'Thrown', label: '투척' },
    { type: 'Firearm', label: '총' }, { type: 'Heavy', label: '중화기' }, { type: 'Staff', label: '지팡이' }, { type: 'Energy', label: '에너지' },
    { type: 'Grimoire', label: '마도서' }
];

type Motion = 'idle' | 'walk' | 'attack' | 'hurt';
const MOTIONS: { id: Motion; label: string }[] = [
    { id: 'idle', label: '서기' }, { id: 'walk', label: '걷기' }, { id: 'attack', label: '공격' }, { id: 'hurt', label: '피격' }
];

/** 전투장에서 쓰는 인물 한 칸의 크기와, 보기 좋게 키우는 배율 */
const SIZE = 62;
const ZOOM = 3;
const VIEW_W = 150;
const VIEW_H = 100;
const CYCLE = 1200;

interface Props {
    /** 지금 고른 외형을 입힌 인물 */
    entity: any;
    region?: string;
    nation?: string;
    customPose?: CustomPose;
}

/** 고른 외형이 전투에서 무기를 들었을 때의 모습. 전투장이 그리는 순서를 그대로 따른다 */
const WeaponMotionPreview: React.FC<Props> = ({ entity, region, nation, customPose }) => {
    const equipped: WeaponType | undefined = entity?.equipment?.weapon?.weaponType;
    const [weapon, setWeapon] = useState<WeaponType>(WEAPONS.some(w => w.type === equipped) ? equipped! : 'Sword');
    const [motion, setMotion] = useState<Motion>('attack');
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const worn = entity?.equipment?.weapon?.weaponType === weapon ? entity.equipment.weapon : { id: 'preview_weapon', name: weapon, weaponType: weapon };
    const shown = { ...entity, equipment: { ...(entity?.equipment || {}), weapon: worn } };
    const url = resolveEntityRpgSprite(shown, region, nation).url;
    const kind = weaponFxKind(shown);
    const grade = weaponGradeOf(shown);
    const uploaded = isUploadedSprite(url);

    useEffect(() => {
        loadRpgSpriteImage(url);
        if (kind) loadWeaponFx(kind, grade, shown.customWeaponArt?.[kind]);
    }, [url, kind, grade]);

    useEffect(() => {
        let raf = 0;
        const started = performance.now();
        const loop = (now: number) => {
            raf = requestAnimationFrame(loop);
            const canvas = canvasRef.current;
            const ctx = canvas?.getContext('2d');
            if (!canvas || !ctx) return;
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.setTransform(ZOOM, 0, 0, ZOOM, 0, 0);
            ctx.imageSmoothingEnabled = false;

            const x = VIEW_W / 2;
            const y = VIEW_H * 0.66;
            const top = y - SIZE * 0.78;
            ctx.fillStyle = 'rgba(0,0,0,0.4)';
            ctx.beginPath();
            ctx.ellipse(x, y + 12, 17, 6, 0, 0, Math.PI * 2);
            ctx.fill();

            const sheet = getCachedRpgSpriteImage(url);
            if (!sheet) return;
            const start = started + Math.floor((now - started) / CYCLE) * CYCLE;
            const attack: AttackMotion | undefined = motion === 'attack'
                ? { start, angle: 0, ranged: !!kind && isRangedWeaponFx(kind), ms: ARMED_ATTACK_MS, ...(kind ? { weapon: kind, style: heldMotionOf(kind) } : {}) }
                : undefined;
            const hurt = motion === 'hurt' ? { start, angle: Math.PI } : undefined;
            const custom = { ...getLpcActionPose(url), ...customPose };
            const pose = poseFrameOf(url, now, attack, hurt, custom);
            const poseArt = pose ? getStageArt(pose.url) : null;
            const walkFrame = motion === 'walk' ? [0, 1, 2, 1][Math.floor(now / 180) % 4] : 1;
            const armed = armedArtOf(url, kind, kind ? shown.customWeaponArt?.[kind] : undefined);

            if (armed && !pose?.custom) {
                const state = pose?.step !== undefined && pose.progress !== undefined ? { kind: 'attack' as const, progress: pose.progress }
                    : motion === 'walk' ? { kind: 'walk' as const, step: Math.floor(now / 120) } : { kind: 'idle' as const };
                drawArmed(ctx, armed, state, x, top, SIZE, pose ? pose.flip : false);
                return;
            }
            if (pose && poseArt) {
                const pw = poseArt.width / pose.count;
                ctx.save();
                ctx.translate(x, 0);
                if (pose.flip) ctx.scale(-1, 1);
                ctx.drawImage(poseArt, pose.frame * pw, 0, pw, poseArt.height, -SIZE, top, SIZE * 2, SIZE);
                ctx.restore();
            } else {
                const fw = sheet.width / 3;
                const fh = sheet.height / 4;
                // 무기는 옆모습에서 보이므로 오른쪽을 본 모습으로 보여 준다
                ctx.drawImage(sheet, walkFrame * fw, (DIRECTION_ROW_MAP.right ?? 2) * fh, fw, fh, x - SIZE / 2, top, SIZE, SIZE);
            }

            if (!kind || uploaded) return;
            const art = shown.customWeaponArt?.[kind];
            if (!pose) {
                if (!lpcHasWeapon(url)) drawRestWeapon(ctx, kind, grade, art, restHandOf(x - SIZE / 2, top, SIZE, false), SIZE, false, now);
                return;
            }
            if (!attack || pose.step === undefined || pose.ownWeapon || lpcAttackHasWeapon(url)) return;
            const swing: WeaponSwing = { kind, grade, art, start, angle: 0 };
            const hand = poseArt ? handOf(poseArt, pose.url, pose.frame, pose.count, pose.step, pose.kind) : null;
            if (hand) {
                const at = { x: x + (pose.flip ? -1 : 1) * (hand.x - 0.5) * SIZE * 2, y: top + hand.y * SIZE };
                drawHandWeapon(ctx, swing, at, pose.flip, pose.progress!, now);
            } else {
                drawHeldWeapon(ctx, swing, x, y - SIZE * 0.3, now);
            }
        };
        raf = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(raf);
    }, [url, kind, grade, motion, customPose]);

    const chip = (active: boolean) =>
        `px-2 py-0.5 rounded-md text-[11px] font-bold border ${active ? 'bg-amber-600 border-amber-400 text-white' : 'bg-[#0c1324] border-amber-200/15 text-slate-300 hover:text-white'}`;

    return (
        <div className="bg-[#070b16]/75 border border-amber-500/30 rounded-2xl p-4 space-y-3">
            <span className="text-xs font-black text-slate-200 flex items-center gap-1.5">
                <Swords size={13} className="text-amber-400" /> 무기 동작 미리보기
            </span>
            <div className="flex flex-col sm:flex-row gap-3 items-center sm:items-start">
                <canvas
                    ref={canvasRef}
                    width={VIEW_W * ZOOM}
                    height={VIEW_H * ZOOM}
                    className="w-full max-w-[300px] rounded-xl bg-[#1c2538] border border-amber-200/15"
                />
                <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap gap-1">
                        {MOTIONS.map(m => (
                            <button key={m.id} type="button" className={chip(motion === m.id)} onClick={() => setMotion(m.id)}>{m.label}</button>
                        ))}
                    </div>
                    {(!uploaded || !!customPose?.weapons) && <div className="flex flex-wrap gap-1">
                        {WEAPONS.map(w => (
                            <button key={w.type} type="button" className={chip(weapon === w.type)} onClick={() => setWeapon(w.type)}>
                                {w.label}{equipped === w.type ? ' ●' : ''}
                            </button>
                        ))}
                    </div>}
                    <p className="text-[10px] text-slate-400">
                        {uploaded
                            ? '직접 올린 스프라이트는 올려 둔 그림의 동작만 나오고, 장착 무기 그림은 덧그리지 않습니다.'
                            : '전투에서 그려지는 모습과 같습니다. ●는 지금 장착한 무기이고, 여기서 무기를 골라도 장비는 바뀌지 않습니다.'}
                    </p>
                </div>
            </div>
        </div>
    );
};

export default WeaponMotionPreview;
