/**
 * 기지 연구소 실험 장면. 연구원들이 장치를 돌리는 동안 스킬 주인이 마법진에서 기술을 다듬고,
 * 끝나면 성공·실패가 장치의 반응으로 드러난다.
 */
import React, { useMemo, useRef } from 'react';
import { Character, Companion } from '../../types';
import { getRpgSpriteUrlByKey, resolveEntityRpgSprite } from '../../services/rpgSpriteManifest';
import { clamp01, drawDust, drawGlow, drawStageBackdrop, drawStageBubble, drawStageGlow, drawStageMonster, drawStagePerson, drawStageText, easeOut, getStageArt, useStageLoop } from '../../utils/stageCanvasKit';

export interface LabOutcome {
    good: boolean;
    text: string;
}

interface Props {
    character: Character;
    target: any;
    researchers: Companion[];
    skillName: string;
    progress: number;
    outcome: LabOutcome | null;
}

const PROP = 'city_tiles/interior_props/';
const SPOTS: Array<[number, number, 'left' | 'right']> = [[-250, 628, 'left'], [262, 628, 'right'], [-190, 694, 'right'], [200, 696, 'left']];

const ResearchLabStage: React.FC<Props> = ({ character, target, researchers, skillName, progress, outcome }) => {
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const endRef = useRef(0);
    const power = useRef(0);
    const loc = character.currentLocation;
    const look = (e: any) => resolveEntityRpgSprite(e, loc?.region, loc?.nation).url;
    const targetUrl = useMemo(() => look(target), [target, loc?.region, loc?.nation]);
    const crew = useMemo(
        () => researchers.length
            ? researchers.slice(0, 4).map(r => ({ name: r.name, url: look(r) }))
            : [{ name: '연구 조수', url: getRpgSpriteUrlByKey('job_alchemist_female') }],
        [researchers, loc?.region, loc?.nation]
    );

    useStageLoop(boxRef, canvasRef, (ctx, view, now) => {
        if (outcome && !endRef.current) endRef.current = now;
        if (!outcome) endRef.current = 0;
        const after = endRef.current ? now - endRef.current : -1;
        power.current += (progress / 100 - power.current) * 0.1;
        const p = power.current;
        const s = Math.min(1, view.hw / 520);
        const good = !!outcome?.good;
        const color = after >= 0 ? (good ? '255, 222, 120' : '150, 150, 160') : '140, 175, 255';

        ctx.save();
        if (after >= 0 && !good && after < 450) ctx.translate(Math.sin(now * 0.1) * 8 * (1 - after / 450), 0);
        drawStageBackdrop(ctx, view, 'scene_lab.webp');
        [[9, 34, 150], [37, 36, 110], [63, 36, 110], [91, 34, 150]].forEach(([x, y, r]) => drawStageGlow(ctx, view, x, y, r, now, 0.8));

        const items: Array<{ y: number; paint: () => void }> = [];
        const prop = (name: string, x: number, y: number, w: number, glow?: string) => {
            const art = getStageArt(`${PROP}${name}.png`);
            if (!art) return;
            const k = Math.max(0.75, s);
            items.push({ y, paint: () => {
                const h = (art.height / art.width) * w * k;
                if (glow) drawGlow(ctx, x * s, y - h * 0.55, w * 0.95, now, 0.5 + p, glow);
                ctx.drawImage(art, x * s - (w * k) / 2, y - h, w * k, h);
            } });
        };
        prop('alchemy_distiller', -350, 618, 178, '120, 190, 255');
        prop('arcane_core', 362, 618, 150, '110, 240, 230');
        prop('alchemy_cauldron', -318, 706, 140, '200, 110, 255');
        prop('scroll_pedestal', 320, 706, 100);

        crew.forEach((c, i) => {
            const [x, y, dir] = SPOTS[i];
            const busy = after < 0 ? Math.sin(now * 0.008 + i * 2) : 0;
            items.push({ y: y + 1, paint: () => drawStagePerson(ctx, c.url, (x + busy * 5) * s, y, after >= 0 ? 'down' : dir, false, now, { size: 162, rot: busy * 0.05, lift: good && after > 0 ? Math.abs(Math.sin(after * 0.008 + i)) * 16 * clamp01(2 - after / 900) : 0 }) });
        });

        // 가운데 마법진과 스킬 주인
        items.push({ y: 1, paint: () => {
            ctx.save();
            ctx.translate(0, 650);
            ctx.scale(1, 0.32);
            ctx.rotate(now * (0.0005 + p * 0.0015));
            ctx.strokeStyle = `rgba(${color}, ${0.5 + p * 0.5})`;
            ctx.lineWidth = 5;
            [128, 104].forEach(r => { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke(); });
            [0, Math.PI].forEach(o => {
                ctx.beginPath();
                for (let i = 0; i < 3; i++) {
                    const a = o + (i / 3) * Math.PI * 2;
                    ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 104, Math.sin(a) * 104);
                }
                ctx.closePath();
                ctx.stroke();
            });
            ctx.restore();
            drawGlow(ctx, 0, 600, 130 + p * 130, now, 0.4 + p * 1.1, color);
        } });
        const lift = after >= 0 ? (good ? 26 * clamp01(1 - after / 1500) : 0) : 8 + p * 24 + Math.sin(now * 0.004) * 5;
        items.push({ y: 652, paint: () => {
            const o = { size: 186, lift };
            if (target?.isMonster || target?.monsterData) drawStageMonster(ctx, target.visualUrl || target.monsterData?.visualUrl, '🐾', 0, 655, true, o);
            else drawStagePerson(ctx, targetUrl, 0, 655, 'down', false, now, o);
        } });
        // 장치에서 흘러드는 마력
        if (after < 0) items.push({ y: 900, paint: () => {
            ctx.save();
            [[-350, 520, '150, 200, 255'], [362, 530, '130, 245, 235'], [-318, 640, '215, 140, 255']].forEach(([x, y, c], n) => {
                ctx.fillStyle = `rgb(${c})`;
                for (let i = 0; i < 10; i++) {
                    const q = (now * 0.0006 + i / 10 + n * 0.3) % 1;
                    ctx.globalAlpha = Math.sin(q * Math.PI) * (0.35 + p * 0.65);
                    ctx.fillRect((x as number) * s * (1 - q), (y as number) + (565 - (y as number)) * q - Math.sin(q * Math.PI) * 50, 6, 6);
                }
            });
            ctx.restore();
        } });
        items.sort((a, b) => a.y - b.y).forEach(i => i.paint());

        if (after >= 0) {
            if (good) drawGlow(ctx, 0, 560, 420 * easeOut(clamp01(after / 400)), now, 2.4 * (1 - clamp01(after / 1300)), '255, 226, 140');
            else {
                drawDust(ctx, 0, 655, 210, after / 1100);
                ctx.fillStyle = `rgba(60, 58, 66, ${0.4 * (1 - clamp01(after / 1200))})`;
                ctx.fillRect(-view.hw, view.top, view.hw * 2, 720 - view.top);
            }
            const q = easeOut(clamp01(after / 320));
            drawStageText(ctx, 0, 330 + (1 - q) * 24, outcome!.text, { size: Math.min(58, (view.hw * 1.7) / Math.max(5, outcome!.text.length * 0.85)), color: good ? '#ffe27a' : '#e4dacb', alpha: q });
            drawStageBubble(ctx, view, SPOTS[0][0] * s, 452, good ? '해냈어요! 반응이 안정됐습니다!' : '앗… 공식이 흐트러졌어요.', 22);
        } else {
            drawStageText(ctx, 0, 705, skillName, { size: 23, color: '#cfe5ff' });
            drawStageBubble(ctx, view, SPOTS[0][0] * s, 452, p < 0.4 ? '마력 공급을 시작합니다!' : p < 0.75 ? '공식을 조금 더 다듬을게요.' : '거의 다 됐어요, 버텨 주세요!', 22);
        }
        ctx.restore();
    });

    return (
        <div ref={boxRef} className="absolute inset-0">
            <canvas ref={canvasRef} className="block w-full h-full" aria-label="연구소 실험 장면" />
        </div>
    );
};

export default ResearchLabStage;
