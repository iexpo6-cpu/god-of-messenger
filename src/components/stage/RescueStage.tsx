/**
 * 던전 실종자 구출 장면. 어두운 복도 끝에 홀로 남은 실종자를 일행이 찾아내고, 실종자가 달려 나와 인사한다.
 */
import React, { useMemo, useRef } from 'react';
import { Character } from '../../types';
import { resolveEntityRpgSprite } from '../../services/rpgSpriteManifest';
import { clamp01, drawGlow, drawStageBackdrop, drawStageBubble, drawStageGlow, drawStageMonster, drawStagePerson, drawStageText, easeOut, getStageArt, useStageLoop } from '../../utils/stageCanvasKit';

interface Props {
    character: Character;
    person: any;
    name: string;
    /** 바로 만난 모습부터 보여 준다 */
    skipped?: boolean;
}

const FOUND_AT = 2300;
const MET_AT = 3700;

const RescueStage: React.FC<Props> = ({ character, person, name, skipped }) => {
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const startRef = useRef(0);
    const loc = character.currentLocation;
    const playerUrl = useMemo(() => resolveEntityRpgSprite(character as any, loc?.region, loc?.nation).url, [character, loc?.region, loc?.nation]);
    const personUrl = useMemo(() => resolveEntityRpgSprite(person, loc?.region, loc?.nation).url, [person, loc?.region, loc?.nation]);
    const party = useMemo(() => (character.companions || []).filter(c => c && !(c as any).isDead).slice(0, 3).map(c => ({
        monster: !!(c as any).isMonster,
        image: (c as any).visualUrl as string | undefined,
        url: (c as any).isMonster ? '' : resolveEntityRpgSprite(c as any, loc?.region, loc?.nation).url
    })), [character.companions, loc?.region, loc?.nation]);

    useStageLoop(boxRef, canvasRef, (ctx, view, now) => {
        if (!startRef.current) startRef.current = now;
        const t = now - startRef.current + (skipped ? MET_AT : 0);
        const s = Math.min(1, view.hw / 560);
        const walk = easeOut(clamp01(t / FOUND_AT));
        const run = clamp01((t - FOUND_AT - 250) / (MET_AT - FOUND_AT - 250));
        const met = t >= MET_AT;

        drawStageBackdrop(ctx, view, 'scene_dungeon_hall.webp');
        [[7, 37, 190], [34.5, 24, 160], [65.5, 24, 160], [93, 37, 190]].forEach(([x, y, r]) => drawStageGlow(ctx, view, x, y, r, now, 1.1));

        const heroX = (-560 + walk * 440) * s;
        const items: Array<{ y: number; paint: () => void }> = [];
        const bones = getStageArt('dungeon/skeleton_bones.png');
        if (bones) items.push({ y: 560, paint: () => ctx.drawImage(bones, 330 * s, 520, 92, 92 * (bones.height / bones.width)) });

        const spots: Array<[number, number]> = [[-122, 598], [-158, 692], [-250, 616]];
        party.forEach((c, i) => {
            const x = heroX + spots[i][0] * s;
            const y = spots[i][1];
            items.push({
                y,
                paint: () => c.monster
                    ? drawStageMonster(ctx, c.image, '🐾', x, y, true, { size: 150 })
                    : drawStagePerson(ctx, c.url, x, y, 'right', walk < 1, now + i * 110, { size: 158 })
            });
        });
        // 일행이 든 횃불
        items.push({
            y: 646,
            paint: () => {
                drawGlow(ctx, heroX + 30, 540, 250, now, 1.2);
                drawStagePerson(ctx, playerUrl, heroX, 646, 'right', walk < 1, now, { size: 196 });
            }
        });

        // 실종자: 구석에 웅크려 있다가 달려온다
        const px = (330 - easeOut(run) * 262) * s;
        const py = 600 + easeOut(run) * 46;
        const shiver = t < FOUND_AT ? Math.sin(now * 0.05) * 1.6 : 0;
        const bow = met ? Math.max(0, Math.sin(Math.min(Math.PI, (t - MET_AT - 300) / 420))) * -0.2 : 0;
        items.push({
            y: py,
            paint: () => {
                if (t < FOUND_AT) {
                    // 쪼그려 앉은 모습: 세로로 눌러 그린다
                    ctx.save();
                    ctx.translate(px + shiver, py);
                    ctx.scale(1, 0.74);
                    drawStagePerson(ctx, personUrl, 0, 0, 'down', false, now, { size: 172 });
                    ctx.restore();
                } else {
                    const hop = run <= 0 ? Math.sin(clamp01((t - FOUND_AT) / 250) * Math.PI) * 24 : 0;
                    drawStagePerson(ctx, personUrl, px, py, 'left', run > 0 && run < 1, now, { size: 186, lift: hop, rot: bow });
                }
            }
        });
        items.sort((a, b) => a.y - b.y).forEach(i => i.paint());

        // 주변은 어둡고 일행이 다가올수록 밝아진다
        const gloom = 0.62 * (1 - walk) + 0.12;
        const g = ctx.createRadialGradient(heroX + 60, 560, 120, heroX + 60, 560, view.hw * 1.5);
        g.addColorStop(0, 'rgba(4, 6, 14, 0)');
        g.addColorStop(1, `rgba(4, 6, 14, ${gloom})`);
        ctx.fillStyle = g;
        ctx.fillRect(-view.hw, view.top, view.hw * 2, 720 - view.top);

        if (met) {
            drawStageText(ctx, heroX, 676, character.name, { size: 20, color: '#cfe5ff' });
            drawStageText(ctx, px, 676, name, { size: 20, color: '#ffe27a' });
        }
        if (t > 350 && t < FOUND_AT - 200) drawStageBubble(ctx, view, px, 455, '거기… 누구 있어요?', 22);
        else if (t >= FOUND_AT && t < MET_AT - 100) drawStageBubble(ctx, view, heroX, 440, '찾았다! 이제 괜찮습니다.', 22);
        else if (met) drawStageBubble(ctx, view, px, 440, '정말… 정말 고맙습니다!', 24);
    });

    return (
        <div ref={boxRef} className="absolute inset-0">
            <canvas ref={canvasRef} className="block w-full h-full" aria-label="실종자를 구출하는 장면" />
        </div>
    );
};

export default RescueStage;
