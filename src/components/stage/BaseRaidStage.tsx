/**
 * 기지 습격 화면. 성벽 앞에서 주민들이 몰려온 적을 막아선다.
 * battle이 없으면 대치만 하고, battle이 오면 이미 정해진 승패대로 싸움을 보여 준다.
 */
import React, { useEffect, useMemo, useRef } from 'react';
import { Character, Enemy } from '../../types';
import { getRpgSpriteUrlByKey, resolveEntityRpgSprite } from '../../services/rpgSpriteManifest';
import {
    clamp01, drawDust, drawGlow, drawSlash, drawStageBackdrop, drawStageBubble, drawStageGlow, drawStageMonster, drawStagePerson, drawStageText, easeOut, useStageLoop
} from '../../utils/stageCanvasKit';

interface Props {
    character: Character;
    enemies: Enemy[];
    battle: { won: boolean } | null;
    /** 결과 바로 보기 */
    skipped?: boolean;
    onFinish: () => void;
}

const FIGHT_MS = 6400;
const CRIES = ['여긴 못 지나간다!', '모두 자리를 지켜!', '활을 쏴라!', '우리 집은 우리가 지킨다!'];
const CHEERS = ['해냈다!', '우리가 이겼어!', '다신 오지 마라!'];

const BaseRaidStage: React.FC<Props> = ({ character, enemies, battle, skipped, onFinish }) => {
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const startRef = useRef(0);
    const openedRef = useRef(0);
    const finishRef = useRef(onFinish);
    finishRef.current = onFinish;

    const defenders = useMemo(() => {
        const loc = character.base?.location || character.currentLocation;
        const residents = (character.inactiveCompanions || [])
            .filter(c => c && !(c as any).isMonster && !(c as any).isDead && (parseInt(String((c as any).age || '20'), 10) || 20) >= 15)
            .sort((a, b) => (b.level || 0) - (a.level || 0))
            .slice(0, 6)
            .map(c => ({ name: c.name, url: resolveEntityRpgSprite(c as any, loc?.region, loc?.nation).url }));
        const guards = ['npc_guard_male', 'npc_guard_female', 'npc_soldier_europe', 'npc_guard_male'];
        for (let i = 0; residents.length < 4; i++) residents.push({ name: '기지 경비병', url: getRpgSpriteUrlByKey(guards[i]) });
        return residents;
        // 여는 순간의 주민으로 고정한다
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const foes = enemies.slice(0, 5);

    useEffect(() => {
        if (!battle) return;
        startRef.current = performance.now();
        const timer = window.setTimeout(() => finishRef.current(), FIGHT_MS + 1100);
        return () => window.clearTimeout(timer);
    }, [battle]);
    useEffect(() => {
        if (battle && skipped) startRef.current = Math.min(startRef.current, performance.now() - FIGHT_MS);
    }, [battle, skipped]);

    useStageLoop(boxRef, canvasRef, (ctx, view, now) => {
        if (!openedRef.current) openedRef.current = now;
        const opened = now - openedRef.current;
        const t = battle ? Math.max(0, now - startRef.current) : -1;
        const fighting = t >= 0 && t < FIGHT_MS;
        const over = t >= FIGHT_MS;
        const won = !!battle?.won;
        const span = Math.min(view.hw - 60, 520);
        const charge = battle ? easeOut(clamp01(t / 700)) : 0;

        ctx.save();
        if (fighting) {
            const beat = t % 760;
            if (beat < 160) ctx.translate(Math.sin(now * 0.1) * 5 * (1 - beat / 160), 0);
        }
        drawStageBackdrop(ctx, view, 'scene_mil_wall.webp');
        [[3.9, 62], [30, 62], [50, 42], [70, 62], [96.2, 62]].forEach(([x, y]) => drawStageGlow(ctx, view, x, y, 120, now, 1.2));
        const ruin = battle && !won ? clamp01((t - FIGHT_MS * 0.55) / 2000) : 0;
        if (ruin > 0) {
            // 방어선이 뚫려 성벽 안쪽에서 불길이 오른다
            [-0.62, -0.3, 0.06].forEach((u, i) => drawGlow(ctx, u * view.hw, 470 - i * 14, 190, now + i * 400, 2 * ruin, '255, 96, 40'));
            ctx.fillStyle = `rgba(60, 10, 4, ${0.28 * ruin})`;
            ctx.fillRect(-view.hw, view.top, view.hw * 2, 720 - view.top);
        }

        type Draw = { y: number; paint: () => void };
        const draws: Draw[] = [];
        const tops: Array<() => void> = [];

        defenders.forEach((d, i) => {
            const row = i % 2;
            const baseX = -span + (span * 0.72 * (i + 0.5)) / defenders.length;
            const y = 612 + row * 46;
            const frontX = -70 - (defenders.length - 1 - i) * Math.min(46, span * 0.09);
            const fleeAt = FIGHT_MS * (0.5 + (i / defenders.length) * 0.42);
            const fleeing = battle && !won && t > fleeAt;
            let x = baseX + (frontX - baseX) * charge;
            let lift = 0;
            let rot = 0;
            let walking = fighting && t < 700;
            let dir: 'right' | 'left' | 'down' = 'right';
            if (fighting && t > 700 && !fleeing) {
                const c = ((t + i * 310) % 760) / 760;
                const jab = c < 0.3 ? c / 0.3 : 1 - clamp01((c - 0.3) / 0.35);
                x += jab * 52;
                rot = jab * 0.14;
                lift = Math.sin(c * Math.PI) * 12;
            } else if (fleeing) {
                x -= (t - fleeAt) * 0.24;
                dir = 'left';
                walking = true;
            } else if (over && won) {
                lift = Math.abs(Math.sin(now * 0.009 + i)) * 24;
                dir = 'down';
            } else if (!battle) lift = Math.abs(Math.sin(now * 0.004 + i)) * 4;
            draws.push({ y, paint: () => drawStagePerson(ctx, d.url, x, y, dir, walking, now, { size: 136, lift, rot }) });
            if (!battle || (over && won)) tops.push(() => drawStageText(ctx, x, y + 22, d.name, { size: 15, color: '#d4e8ff' }));
            if (!battle && Math.floor(opened / 1900) % defenders.length === i && opened % 1900 < 1500) {
                tops.push(() => drawStageBubble(ctx, view, x, y - 138, CRIES[Math.floor(opened / 1900) % CRIES.length], 20));
            }
            if (over && won && i === 1) tops.push(() => drawStageBubble(ctx, view, x, y - 150, CHEERS[defenders.length % CHEERS.length], 22));
        });

        foes.forEach((e, i) => {
            const row = i % 2;
            const homeX = span * 0.34 + (span * 0.72 * (i + 0.5)) / foes.length;
            const y = 622 + row * 46;
            const arrive = easeOut(clamp01((opened - 200 - i * 180) / 900));
            const frontX = 96 + i * Math.min(88, (span * 0.8) / foes.length);
            const deathAt = FIGHT_MS * (0.38 + ((i + 1) / foes.length) * 0.56);
            const dead = battle && won && t > deathAt;
            let x = homeX + (1 - arrive) * 520;
            x += (frontX - x) * charge;
            let lift = Math.abs(Math.sin(now * 0.0045 + i * 1.3)) * 10;
            let rot = 0;
            let alpha = 1;
            let flash = 0;
            if (dead) {
                const q = clamp01((t - deathAt) / 900);
                rot = 1.3 * easeOut(clamp01(q * 2));
                x += 60 * easeOut(q);
                alpha = 1 - clamp01((q - 0.5) * 2);
                lift = 0;
            } else if (battle && t > 700) {
                const c = ((t + 380 + i * 270) % 760) / 760;
                const jab = c < 0.3 ? c / 0.3 : 1 - clamp01((c - 0.3) / 0.35);
                x -= jab * 58;
                rot = -jab * 0.14;
                flash = fighting && c > 0.55 && c < 0.75 ? 0.8 : 0;
                // 이기면 무너진 방어선 안으로 밀고 들어온다
                if (!won) x -= Math.max(0, t - FIGHT_MS * 0.6) * 0.1;
                if (over) x = Math.max(x, -span * 0.5 + i * 110);
            }
            if (alpha > 0) {
                draws.push({ y, paint: () => drawStageMonster(ctx, e.visualUrl, '👹', x, y, false, { size: 178, lift, rot, alpha, flash }) });
                if (!battle) tops.push(() => drawStageText(ctx, x, y + 24, e.name, { size: 16, color: '#ffc9bf' }));
            }
            if (fighting && t > 700 && !dead) {
                const c = ((t + i * 310) % 760) / 760;
                if (c > 0.3) tops.push(() => drawSlash(ctx, x - 20, y - 84, 130, (c - 0.3) / 0.45, i % 2 === 1));
                tops.push(() => drawDust(ctx, x - 50, y, 70, c));
            }
        });

        draws.sort((a, b) => a.y - b.y).forEach(d => d.paint());

        // 성벽에서 쏟아지는 화살
        if (fighting && !(battle && !won && t > FIGHT_MS * 0.6)) {
            ctx.lineCap = 'round';
            for (let i = 0; i < 7; i++) {
                const p = ((t + i * 230) % 1150) / 1150;
                const sx = -view.hw * 0.75 + i * 46;
                const ex = 60 + ((i * 97) % Math.max(60, span * 0.8));
                const at = (q: number): [number, number] => [sx + (ex - sx) * q, 400 + 210 * q - Math.sin(q * Math.PI) * 190];
                if (p > 0.85) continue;
                const [ax, ay] = at(p / 0.85);
                const [bx, by] = at(Math.max(0, p / 0.85 - 0.06));
                ctx.strokeStyle = '#3b2413';
                ctx.lineWidth = 5;
                ctx.beginPath();
                ctx.moveTo(bx, by);
                ctx.lineTo(ax, ay);
                ctx.stroke();
                ctx.strokeStyle = '#e8dcc4';
                ctx.lineWidth = 2;
                ctx.stroke();
            }
        }
        tops.forEach(p => p());
        ctx.restore();

        if (!battle && opened < 1500) {
            drawStageText(ctx, 0, 300, '습격이다!', { size: 84 + 50 * (1 - clamp01(opened / 220)), color: '#ff7a5c', alpha: clamp01((1500 - opened) / 350) });
        }
        if (over) {
            const p = clamp01((t - FIGHT_MS) / 260);
            drawStageText(ctx, 0, 300, won ? '방어 성공!' : '방어선이 뚫렸다…', { size: (won ? 84 : 64) + 46 * (1 - p), color: won ? '#ffcf5a' : '#ff8d78', alpha: p });
        }
    });

    return (
        <div ref={boxRef} className="absolute inset-0">
            <canvas ref={canvasRef} className="block w-full h-full" aria-label="기지 습격" />
        </div>
    );
};

export default BaseRaidStage;
