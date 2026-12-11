/**
 * 기지 전투 훈련소 마당. 등록된 훈련생이 각자 고른 목표(무기·능력치·스킬)에 맞는 기구 앞에서 계속 훈련한다.
 * 훈련 시간(06~22시)이 아니면 불 꺼진 마당을 보여 준다.
 */
import React, { useMemo, useRef } from 'react';
import { Character, WeaponType } from '../../types';
import { WEAPON_TYPE_KOREAN } from '../../constants';
import { getRpgSpriteUrlByKey, resolveEntityRpgSprite } from '../../services/rpgSpriteManifest';
import { clamp01, drawDust, drawGlow, drawSlash, drawStageBackdrop, drawStageBubble, drawStagePerson, drawStageText, easeOut, getStageArt, useStageLoop } from '../../utils/stageCanvasKit';
import { DRILL_ART, drillOf } from './TrainingStage';

interface Trainee {
    companionId: string;
    targetStat: string;
    targetWeaponType?: string;
    targetSkillName?: string;
    companion: any;
}

interface Props {
    character: Character;
    trainees: Trainee[];
    manager?: any;
}

const STAT_LABEL: Record<string, string> = { exp: '실전 경험', str: '힘', int: '지능', agi: '민첩', wis: '지혜', def: '방어', ctrl: '통제', maxHp: '체력', maxMp: '마력' };

const CombatYardStage: React.FC<Props> = ({ character, trainees, manager }) => {
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const loc = character.base?.location || character.currentLocation;
    const hour = parseInt(`${character.currentTime || '12:00'}`.split(':')[0], 10) || 0;
    const open = hour >= 6 && hour < 22;
    const key = trainees.map(t => `${t.companionId}:${t.targetStat}:${t.targetWeaponType || ''}:${t.targetSkillName || ''}`).join('|');
    const crew = useMemo(() => trainees.filter(t => t?.companion).map(t => ({
        name: t.companion.name as string,
        url: resolveEntityRpgSprite(t.companion, loc?.region, loc?.nation).url,
        drill: t.targetStat === 'skill' ? 'study' as const
            : t.targetStat === 'weapon' ? drillOf('mastery', undefined, t.targetWeaponType)
                : t.targetStat === 'exp' ? 'melee' as const : drillOf('stat', t.targetStat),
        label: t.targetStat === 'weapon' ? `${WEAPON_TYPE_KOREAN[t.targetWeaponType as WeaponType] || '무기'} 숙련`
            : t.targetStat === 'skill' ? (t.targetSkillName || '스킬') : STAT_LABEL[t.targetStat] || '기초'
    // eslint-disable-next-line react-hooks/exhaustive-deps
    })), [key, loc?.region, loc?.nation]);
    const coach = useMemo(() => ({
        name: manager?.name as string | undefined,
        url: manager ? resolveEntityRpgSprite(manager, loc?.region, loc?.nation).url : getRpgSpriteUrlByKey('npc_elder_general')
    }), [manager, loc?.region, loc?.nation]);

    useStageLoop(boxRef, canvasRef, (ctx, view, now) => {
        drawStageBackdrop(ctx, view, 'scene_merc_yard.webp');
        const items: Array<{ y: number; paint: () => void }> = [];
        const cols = Math.max(3, Math.min(8, Math.floor((view.hw * 2 - 60) / 245)));
        const step = Math.min(270, (view.hw * 2 - 60) / (cols + 0.3));
        const shown = open ? crew.slice(0, cols * 2) : [];
        const front = Math.min(cols, Math.ceil(shown.length / 2) + (shown.length <= cols ? Math.floor(shown.length / 2) : 0));
        const k = Math.min(1, step / 235);

        shown.forEach((c, i) => {
            const row = i < front ? 0 : 1;
            const n = row ? shown.length - front : front;
            const col = row ? i - front : i;
            const x = (col - (n - 1) / 2) * step - (row && n === front ? step * 0.3 : 0);
            const y = row ? 552 : 686;
            const size = (row ? 150 : 190) * k;
            const art = getStageArt(`city_tiles/interior_props/${DRILL_ART[c.drill].path}.png`);
            const far = c.drill === 'ranged';
            const w = DRILL_ART[c.drill].w * (row ? 0.78 : 1) * k * (far ? 0.8 : 1);
            const px = x + (far ? 84 : 60) * k;
            const hx = x - (far ? 78 : 56) * k;
            // 사람마다 박자가 조금씩 다르다
            const t = (now / (1050 + (i % 4) * 130) + i * 0.37) % 1;
            const hit = t > 0.42;
            const after = hit ? (t - 0.42) / 0.58 : -1;
            const big = Math.floor(now / (1050 + (i % 4) * 130) + i * 0.37) % 4 === 3;
            if (art) items.push({ y: y - 1, paint: () => {
                const h = (art.height / art.width) * w;
                const jolt = hit && c.drill !== 'study' ? Math.sin(after * 18) * (1 - after) * (big ? 0.15 : 0.07) : 0;
                ctx.save();
                ctx.fillStyle = 'rgba(40, 26, 10, 0.32)';
                ctx.beginPath();
                ctx.ellipse(px, y, w * 0.48, w * 0.13, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.translate(px, y + 5);
                ctx.rotate(jolt);
                if (c.drill === 'guard') ctx.scale(-1, 1);
                ctx.drawImage(art, -w / 2, -h, w, h);
                ctx.restore();
            } });
            items.push({ y, paint: () => {
                const melee = c.drill === 'melee' || c.drill === 'guard';
                const go = !melee ? 0 : t < 0.42 ? easeOut(clamp01((t - 0.12) / 0.3)) : 1 - easeOut(clamp01(after));
                const lift = c.drill === 'study' ? Math.sin(t * Math.PI) * 12 : big && t < 0.42 ? Math.sin((t / 0.42) * Math.PI) * 30 * k : 0;
                if (c.drill === 'study') drawGlow(ctx, hx, y - size * 0.45, size * 0.75, now, 0.5 + Math.sin(t * Math.PI) * 0.7, '150, 196, 255');
                drawStagePerson(ctx, c.url, hx + go * 34 * k - (far && hit ? Math.sin(after * Math.PI) * 5 : 0), y, 'right', melee && t > 0.12 && t < 0.42, now, { size, lift, rot: go * 0.12 });
                if (far && t > 0.2 && after < 0.6) {
                    const q = clamp01((t - 0.2) / 0.22);
                    const ax = hx + 34 * k + (px - hx - 40 * k) * q;
                    const ay = y - size * 0.52 - Math.sin(q * Math.PI) * 7;
                    ctx.strokeStyle = '#4a2f17';
                    ctx.lineWidth = 4;
                    ctx.beginPath();
                    ctx.moveTo(ax - 26 * k, ay);
                    ctx.lineTo(ax, ay);
                    ctx.stroke();
                }
                if (hit && melee) drawSlash(ctx, px - 8, y - size * 0.55, size * (big ? 0.85 : 0.55), after * 1.6, i % 2 === 1, big ? '#ffe27a' : '#fff3d6');
                if (hit && big) drawDust(ctx, px, y, size * 0.45, after);
            } });
        });

        // 교관이 뒤쪽을 오가며 지켜본다
        const turn = (now * 0.00004) % 1;
        const span = Math.min(view.hw - 70, 560);
        const cx = turn < 0.5 ? -span + turn * 4 * span : span - (turn - 0.5) * 4 * span;
        if (open) items.push({ y: 470, paint: () => drawStagePerson(ctx, coach.url, cx, 470, turn < 0.5 ? 'right' : 'left', true, now, { size: 132 }) });
        items.sort((a, b) => a.y - b.y).forEach(i => i.paint());

        shown.forEach((c, i) => {
            const row = i < front ? 0 : 1;
            const n = row ? shown.length - front : front;
            const x = ((row ? i - front : i) - (n - 1) / 2) * step - (row && n === front ? step * 0.3 : 0);
            const y = row ? 552 : 686;
            drawStageText(ctx, x, y + 25, `${c.name} · ${c.label}`, { size: row ? 19 : 23, color: '#fff2d0' });
        });

        if (!open) {
            ctx.fillStyle = 'rgba(8, 12, 40, 0.62)';
            ctx.fillRect(-view.hw, view.top, view.hw * 2, 720 - view.top);
            const fire = getStageArt('city_tiles/interior_props/royal_brazier.png');
            [-300, 300].forEach(x => {
                const bx = x * Math.min(1, view.hw / 500);
                if (fire) ctx.drawImage(fire, bx - 34, 660 - 157, 68, 157);
                drawGlow(ctx, bx, 530, 230, now, 1.4);
            });
            drawStageText(ctx, 0, 350, '지금은 쉬는 시간', { size: 42 });
            drawStageText(ctx, 0, 398, '훈련은 오전 6시에 다시 시작합니다', { size: 24, color: '#ffe9c4' });
        } else if (!shown.length) {
            drawStageText(ctx, 0, 350, '마당이 비어 있다', { size: 42 });
            drawStageText(ctx, 0, 398, '아래에서 훈련생을 등록하면 여기서 훈련합니다', { size: 24, color: '#ffe9c4' });
        } else {
            const say = Math.floor(now / 3600);
            const who = shown[say % shown.length];
            if ((now % 3600) < 2500) drawStageBubble(ctx, view, cx, 334, [`${who.name}, 자세가 좋아졌군!`, `${who.name}! 호흡을 잊지 마라.`, '멈추지 마라! 몸이 기억할 때까지!'][say % 3], 22);
            if (crew.length > shown.length) drawStageText(ctx, view.hw - 24, 50, `외 ${crew.length - shown.length}명 훈련 중`, { size: 24, align: 'right', color: '#ffe27a' });
        }
        if (coach.name && open) drawStageText(ctx, cx, 488, coach.name, { size: 17, color: '#ffe27a' });
    });

    return (
        <div ref={boxRef} className="relative w-full aspect-[4/3] sm:aspect-[16/9] max-h-[60vh] overflow-hidden rounded-xl border-2 border-[#6b5a3c]">
            <canvas ref={canvasRef} className="absolute inset-0 block w-full h-full" aria-label="전투 훈련소 훈련 모습" />
        </div>
    );
};

export default CombatYardStage;
