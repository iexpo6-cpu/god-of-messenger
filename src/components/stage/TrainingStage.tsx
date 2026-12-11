/**
 * 훈련 장면. 이미 정해진 판정(대성공·성공·실패 횟수)을 연무장에서 몇 번의 동작으로 보여 준다.
 * 훈련 종류에 따라 허수아비·과녁·방패벽·경전 앞에서 움직이고, 배치된 트레이너가 옆에서 지켜본다.
 */
import React, { useEffect, useMemo, useRef } from 'react';
import { Character } from '../../types';
import { resolveEntityRpgSprite } from '../../services/rpgSpriteManifest';
import { clamp01, drawDust, drawGlow, drawSlash, drawStageBackdrop, drawStageBubble, drawStageMonster, drawStagePerson, drawStageText, easeOut, getStageArt, useStageLoop } from '../../utils/stageCanvasKit';

export interface TrainingRolls {
    great: number;
    success: number;
    fail: number;
}

type Roll = 'great' | 'success' | 'fail';
export type Drill = 'melee' | 'ranged' | 'guard' | 'study';

interface Props {
    character: Character;
    trainee: any;
    trainer: any | null;
    type: 'exp' | 'stat' | 'mastery';
    statKey?: string;
    weaponType?: string;
    rolls: TrainingRolls;
    gainText: string;
    finished: boolean;
    onFinish: () => void;
}

const BEAT_MS = 640;
const LEAD_MS = 500;
const HIT = 0.45;
const MAX_BEATS = 6;

export const DRILL_ART: Record<Drill, { path: string; w: number }> = {
    melee: { path: 'training_dummy', w: 128 },
    ranged: { path: 'archery_target', w: 170 },
    guard: { path: 'shield_wall_dummy', w: 205 },
    study: { path: 'scroll_pedestal', w: 132 }
};

export const drillOf = (type: Props['type'], statKey?: string, weaponType?: string): Drill => {
    if (type === 'mastery') return /bow|gun|rifle|throw|pistol|launcher|firearm|heavy|활|총|석궁/i.test(weaponType || '') ? 'ranged' : /staff|orb|book|wand|grimoire|energy/i.test(weaponType || '') ? 'study' : /shield|방패/i.test(weaponType || '') ? 'guard' : 'melee';
    if (type === 'stat') {
        if (statKey === 'def' || statKey === 'maxHp') return 'guard';
        if (statKey === 'int' || statKey === 'wis' || statKey === 'maxMp' || statKey === 'ctrl') return 'study';
    }
    return 'melee';
};

/** 실제 횟수 비율대로 보여 줄 동작을 고른다. 나온 판정은 적어도 한 번씩 보인다 */
const pickBeats = (r: TrainingRolls): Roll[] => {
    const total = r.great + r.success + r.fail;
    const n = Math.min(MAX_BEATS, Math.max(1, total));
    const count = (v: number) => (v > 0 ? Math.max(1, Math.round((v / Math.max(1, total)) * n)) : 0);
    const great = count(r.great);
    const success = count(r.success);
    const fail = count(r.fail);
    const list: Roll[] = [];
    for (let i = 0; i < Math.max(great, success, fail); i++) {
        if (i < fail) list.push('fail');
        if (i < success) list.push('success');
        if (i < great) list.push('great');
    }
    return list;
};

const LABEL: Record<Roll, { text: string; color: string }> = {
    great: { text: '대성공!', color: '#ffe27a' },
    success: { text: '성공', color: '#d9f2c4' },
    fail: { text: '실패', color: '#d2c8bb' }
};

const TrainingStage: React.FC<Props> = ({ character, trainee, trainer, type, statKey, weaponType, rolls, gainText, finished, onFinish }) => {
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const startRef = useRef(0);
    const endRef = useRef(0);
    const finishRef = useRef(onFinish);
    finishRef.current = onFinish;
    const beats = useMemo(() => pickBeats(rolls), [rolls]);
    const drill = drillOf(type, statKey, weaponType);
    const loc = character.currentLocation;
    const traineeUrl = useMemo(() => resolveEntityRpgSprite(trainee, loc?.region, loc?.nation).url, [trainee, loc?.region, loc?.nation]);
    const trainerUrl = useMemo(() => (trainer ? resolveEntityRpgSprite(trainer, loc?.region, loc?.nation).url : ''), [trainer, loc?.region, loc?.nation]);
    const gained = rolls.great + rolls.success > 0;

    useEffect(() => {
        if (finished) return;
        const timer = window.setTimeout(() => finishRef.current(), LEAD_MS + beats.length * BEAT_MS + 250);
        return () => window.clearTimeout(timer);
    }, [finished, beats]);

    useStageLoop(boxRef, canvasRef, (ctx, view, now) => {
        if (!startRef.current) startRef.current = now;
        if (finished && !endRef.current) endRef.current = now;
        const t = now - startRef.current - LEAD_MS;
        const idx = finished ? -1 : Math.floor(t / BEAT_MS);
        const roll = idx >= 0 && idx < beats.length ? beats[idx] : null;
        const p = roll ? (t - idx * BEAT_MS) / BEAT_MS : 0;
        const after = roll && p > HIT ? (p - HIT) / (1 - HIT) : -1;

        drawStageBackdrop(ctx, view, 'scene_mil_yard.webp');
        const feet = 640;
        const far = drill === 'ranged';
        const propX = far ? Math.min(250, view.hw - 110) : 92;
        const homeX = far ? -90 : -78;

        // 표적
        const art = getStageArt(`city_tiles/interior_props/${DRILL_ART[drill].path}.png`);
        if (art) {
            const w = DRILL_ART[drill].w;
            const h = (art.height / art.width) * w;
            const hit = after >= 0 && roll !== 'fail' ? Math.sin(after * 18) * (1 - after) * (roll === 'great' ? 0.17 : 0.08) : 0;
            ctx.save();
            ctx.fillStyle = 'rgba(40, 26, 10, 0.35)';
            ctx.beginPath();
            ctx.ellipse(propX, feet + 2, w * 0.5, w * 0.13, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.translate(propX, feet + 8);
            if (drill !== 'study') ctx.rotate(hit);
            if (drill === 'guard' || drill === 'ranged') ctx.scale(drill === 'guard' ? -1 : 1, 1);
            ctx.drawImage(art, -w / 2, -h, w, h);
            ctx.restore();
        }

        if (trainerUrl) {
            drawStagePerson(ctx, trainerUrl, -Math.min(262, view.hw - 70), 612, 'right', false, now, { size: 158 });
            drawStageText(ctx, -Math.min(262, view.hw - 70), 636, trainer.name, { size: 17 });
        }

        // 훈련하는 사람
        let x = homeX;
        let lift = 0;
        let rot = 0;
        if (roll && (drill === 'melee' || drill === 'guard')) {
            const go = p < HIT ? easeOut(clamp01((p - 0.12) / (HIT - 0.12))) : 1 - easeOut(clamp01(after));
            x += go * (drill === 'guard' ? 62 : 58);
            rot = roll === 'fail' && after >= 0 ? Math.sin(after * Math.PI) * 0.3 : go * 0.12;
            lift = roll === 'great' && p < HIT ? Math.sin((p / HIT) * Math.PI) * 46 : 0;
        } else if (roll && drill === 'ranged') {
            x -= after >= 0 ? Math.sin(after * Math.PI) * 8 : 0;
        } else if (roll) {
            lift = Math.sin(p * Math.PI) * (roll === 'fail' ? 2 : 12);
        }
        if (finished) lift = gained ? Math.abs(Math.sin((now - endRef.current) * 0.006)) * 18 * Math.max(0, 1 - (now - endRef.current) / 2600) : 0;
        const dir = finished ? 'down' : 'right';
        if ((drill === 'study' && roll) || (finished && gained)) drawGlow(ctx, x, feet - 80, roll === 'great' || finished ? 190 : 130, now, roll === 'fail' ? 0.4 : 1.1, drill === 'study' ? '150, 196, 255' : '255, 214, 110');
        if (trainee?.isMonster) drawStageMonster(ctx, trainee.visualUrl, '🐾', x, feet, true, { size: 190, lift, rot });
        else drawStagePerson(ctx, traineeUrl, x, feet, dir, !!roll && drill === 'melee' && p < HIT, now, { size: 190, lift, rot });
        drawStageText(ctx, homeX, feet + 30, trainee?.name || '', { size: 20, color: '#cfe5ff' });

        // 화살
        if (roll && far && p > 0.18) {
            const q = clamp01((p - 0.18) / (HIT - 0.18));
            const ay = feet - 100 + (roll === 'fail' ? q * q * 92 : -Math.sin(q * Math.PI) * 14);
            const ax = homeX + 50 + (propX - homeX - 62) * q;
            ctx.save();
            ctx.strokeStyle = '#4a2f17';
            ctx.lineWidth = 5;
            ctx.lineCap = 'round';
            ctx.globalAlpha = 1 - clamp01(after * 1.6 - 0.6);
            ctx.beginPath();
            ctx.moveTo(ax - 44, ay);
            ctx.lineTo(ax, ay + (roll === 'fail' ? q * 12 : 0));
            ctx.stroke();
            ctx.restore();
        }

        if (after >= 0 && roll) {
            if (roll !== 'fail' && drill !== 'study') drawSlash(ctx, propX - 10, feet - 105, roll === 'great' ? 160 : 108, after, false, roll === 'great' ? '#ffe27a' : '#fff3d6');
            if (roll === 'fail' && drill !== 'study') drawDust(ctx, x + 30, feet, 90, after);
            if (roll === 'great') drawGlow(ctx, propX, feet - 100, 190 * easeOut(after), now, 1.5 * (1 - after), '255, 221, 120');
            const l = LABEL[roll];
            drawStageText(ctx, (x + propX) / 2, feet - 225 - easeOut(after) * 34, l.text, { size: roll === 'great' ? 46 : 32, color: l.color, alpha: 1 - clamp01(after * 2 - 1) });
        }

        if (finished) {
            const q = easeOut(clamp01((now - endRef.current) / 320));
            const size = Math.min(58, (view.hw * 1.75) / Math.max(6, gainText.length * 0.62));
            drawStageText(ctx, 0, 250 + (1 - q) * 30, gained ? gainText : '이번엔 성과가 없었다', { size: gained ? size : 38, color: gained ? '#ffe27a' : '#eee3d2', alpha: q });
            if (trainerUrl) drawStageBubble(ctx, view, -Math.min(262, view.hw - 70), 446, rolls.great > 0 ? '훌륭하다. 그 감각을 잊지 마라!' : gained ? '좋아, 오늘은 여기까지.' : '괜찮다. 내일 다시 하면 된다.');
        } else if (trainerUrl && t < 900) {
            drawStageBubble(ctx, view, -Math.min(262, view.hw - 70), 446, drill === 'study' ? '호흡을 가다듬고, 집중!' : drill === 'ranged' ? '끝까지 과녁을 봐라!' : '준비됐나? 시작!');
        }
    });

    return (
        <div ref={boxRef} className="absolute inset-0">
            <canvas ref={canvasRef} className="block w-full h-full" aria-label="훈련 장면" />
        </div>
    );
};

export default TrainingStage;
