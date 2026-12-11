/**
 * 시간이 걸리는 군 활동 장면: 순찰(걷기) · 첩보(잠입) · 전술 훈련(대열 훈련) · 방벽 공사.
 * 진행률(0~1)에 맞춰 일이 진척되는 모습을 보여 준다.
 */
import React, { useMemo, useRef } from 'react';
import { Character } from '../../types';
import { getRpgSpriteUrlByKey, resolveEntityRpgSprite } from '../../services/rpgSpriteManifest';
import { StageView, clamp01, drawDust, drawGlow, drawStageBackdrop, drawStageBubble, drawStageGlow, drawStagePerson, drawStageText, easeOut, getStageArt, useStageLoop } from '../../utils/stageCanvasKit';

export type ActivityKind = 'tactical' | 'espionage' | 'patrol' | 'general';

interface Props {
    character: Character;
    kind: ActivityKind;
    title: string;
    progress: number;
}

const PROP = 'city_tiles/interior_props/';

/** 옆으로 흐르는 배경. 좌우를 뒤집어 이어 붙여 이음매가 보이지 않는다 */
const drawScrolling = (ctx: CanvasRenderingContext2D, view: StageView, path: string, offset: number) => {
    const art = getStageArt(path);
    if (!art) return;
    const w = 1280 * view.cover;
    const h = 720 * view.cover;
    const first = Math.floor((offset - view.hw) / w);
    for (let i = first; i * w - offset < view.hw; i++) {
        ctx.save();
        ctx.translate(i * w - offset + w / 2, 0);
        if (i % 2) ctx.scale(-1, 1);
        ctx.drawImage(art, -w / 2 - 1, 720 - h, w + 2, h);
        ctx.restore();
    }
};

const ActivityStage: React.FC<Props> = ({ character, kind, title, progress }) => {
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const smooth = useRef(0);
    const loc = character.currentLocation;
    const cast = useMemo(() => {
        const look = (e: any) => resolveEntityRpgSprite(e, loc?.region, loc?.nation).url;
        const pals = (character.companions || []).filter(c => c && !(c as any).isDead && !(c as any).isMonster);
        const trainee: any = [...(character.companions || [])].find(c => c?.name && title.startsWith(c.name)) || character;
        const region = `${loc?.region || ''}`;
        const soldier = region.includes('마계') ? 'npc_soldier_magye' : region.includes('아시아') ? 'npc_soldier_asia' : region.includes('유럽') ? 'npc_soldier_europe' : 'npc_soldier_modern';
        return {
            me: look(character),
            pals: pals.slice(0, 3).map(c => ({ name: c.name, url: look(c) })),
            trainee: { name: trainee.name as string, url: look(trainee) },
            soldier: getRpgSpriteUrlByKey(soldier),
            officer: getRpgSpriteUrlByKey('npc_elder_general'),
            guard: getRpgSpriteUrlByKey('npc_guard_male'),
            smith: getRpgSpriteUrlByKey('npc_civil_smith')
        };
    }, [character, title, loc?.region, loc?.nation]);
    const night = /심야|암시장/.test(title);
    const raid = title.includes('암시장');

    useStageLoop(boxRef, canvasRef, (ctx, view, now) => {
        smooth.current += (progress - smooth.current) * 0.12;
        const p = smooth.current;
        const s = Math.min(1, view.hw / 560);
        const items: Array<{ y: number; paint: () => void }> = [];
        const person = (url: string, x: number, y: number, dir: 'left' | 'right' | 'up' | 'down', walking: boolean, size = 170, extra: { lift?: number; rot?: number; alpha?: number } = {}) =>
            items.push({ y, paint: () => drawStagePerson(ctx, url, x * s, y, dir, walking, now + x * 3, { size, ...extra }) });
        const prop = (name: string, x: number, y: number, w: number, after?: () => void) => {
            const art = getStageArt(name.includes('/') ? name : `${PROP}${name}.png`);
            if (art) items.push({ y, paint: () => { ctx.drawImage(art, x * s - w / 2, y - (art.height / art.width) * w, w, (art.height / art.width) * w); after?.(); } });
        };
        const shade = (c: string) => {
            ctx.fillStyle = c;
            ctx.fillRect(-view.hw, view.top, view.hw * 2, 720 - view.top);
        };

        if (kind === 'patrol') {
            drawScrolling(ctx, view, night ? 'scene_merc_alley.webp' : 'scene_merc_road.webp', p * 760);
            person(cast.me, -10, 650, 'right', p < 0.97, 196);
            (cast.pals.length ? cast.pals.slice(0, 2) : [{ url: cast.soldier }]).forEach((c, i) => person(c.url, -150 - i * 105, i ? 688 : 620, 'right', p < 0.97, 168));
            person(cast.soldier, -330, 640, 'right', p < 0.97, 164);
            if (night) drawGlow(ctx, 90 * s, 560, 330, now, 1.5);
            // 멀리서 움직이는 그림자를 살핀다
            const peek = clamp01((p - 0.35) / 0.2) * (1 - clamp01((p - 0.72) / 0.15));
            if (peek > 0.02) person(getRpgSpriteUrlByKey('npc_guard_female'), 430, 598, 'left', false, 140, { alpha: night ? peek * 0.5 : 0 });
        } else if (kind === 'espionage') {
            drawStageBackdrop(ctx, view, 'scene_mil_warroom.webp');
            [[7, 37, 190], [93, 37, 190], [34.5, 24, 150], [65.5, 24, 150]].forEach(([x, y, r]) => drawStageGlow(ctx, view, x, y, r, now, 0.9));
            // 상자 뒤에 숨었다가 경비가 돌아선 틈에 책상으로
            const hide = -320;
            const step = p < 0.3 ? 0 : easeOut(clamp01((p - 0.3) / 0.32));
            const back = easeOut(clamp01((p - 0.84) / 0.16));
            const x = hide + step * 300 - back * 470;
            const moving = (p > 0.3 && p < 0.6) || p > 0.85;
            const crouch = p < 0.3 || moving ? 0.8 : 0.94;
            items.push({ y: 632, paint: () => {
                ctx.save();
                ctx.translate(x * s, 632);
                ctx.scale(1, crouch);
                drawStagePerson(ctx, cast.me, 0, 0, back > 0 ? 'left' : step >= 1 ? 'up' : 'right', moving, now, { size: 186 });
                ctx.restore();
            } });
            prop('merc_supply_crate', -330, 694, 190);
            prop('merc_supply_crate', 400, 700, 170);
            const gx = 120 + Math.cos(clamp01(p / 0.95) * Math.PI * 2) * 170 + (step > 0.1 ? 150 : 0);
            const gdir = Math.sin(clamp01(p / 0.95) * Math.PI * 2) > 0 || p > 0.5 ? 'right' : 'left';
            person(cast.guard, gx, 668, gdir, p < 0.9, 180);
            shade('rgba(6, 10, 34, 0.46)');
            // 경비의 등불
            items.push({ y: 667, paint: () => drawGlow(ctx, (gx + (gdir === 'right' ? 60 : -60)) * s, 600, 190, now, 1.6) });
        } else if (kind === 'tactical') {
            drawStageBackdrop(ctx, view, 'scene_mil_yard.webp');
            prop('tactics_board', -330, 610, 150);
            person(cast.officer, -240, 630, 'right', false, 172);
            // 넷이 한 몸처럼: 전진 → 찌르기 → 물러서기
            const beat = (now * 0.00085) % 1;
            const go = beat < 0.35 ? easeOut(beat / 0.35) : beat < 0.5 ? 1 : 1 - easeOut((beat - 0.5) / 0.5);
            const jab = beat > 0.33 && beat < 0.48;
            [[180, 590], [-20, 598], [-130, 700]].forEach(([x, y]) => person(cast.soldier, x + go * 80, y, 'right', beat < 0.35 || beat > 0.55, 158, { rot: jab ? 0.12 : 0 }));
            person(cast.trainee.url, 70 + go * 96, 656, 'right', beat < 0.35 || beat > 0.55, 188, { rot: jab ? 0.16 : 0 });
            prop('training_dummy', 372, 590, 92);
            prop('training_dummy', 288, 664, 108);
            if (jab) items.push({ y: 800, paint: () => [[372, 590], [288, 664]].forEach(([x, y]) => drawDust(ctx, x * s, y, 70, (beat - 0.33) / 0.15)) });
        } else {
            drawStageBackdrop(ctx, view, 'scene_mil_wall.webp');
            [[10, 70, 130], [22, 70, 130], [62, 70, 130], [79, 70, 130]].forEach(([x, y, r]) => drawStageGlow(ctx, view, x, y, r, now, 0.8));
            // 자재를 나르고 망치질한다
            const hit = Math.abs(Math.sin(now * 0.006));
            person(cast.smith, 250, 606, 'up', false, 160, { rot: (hit - 0.5) * 0.12, lift: hit * 5 });
            person(cast.soldier, 360, 612, 'up', false, 158, { rot: (0.5 - hit) * 0.12 });
            person(cast.pals[0]?.url || cast.soldier, -300, 612, 'up', false, 160, { rot: (hit - 0.5) * 0.12, lift: hit * 5 });
            const run = (now * 0.00016) % 1;
            const cx = run < 0.5 ? -380 + run * 2 * 560 : 180 - (run - 0.5) * 2 * 560;
            person(cast.me, cx, 676, run < 0.5 ? 'right' : 'left', true, 190);
            if (run < 0.5) prop('merc_supply_crate', cx + 52, 677, 82);
            prop('merc_supply_crate', 180, 676, 130);
            if (hit > 0.93) items.push({ y: 607, paint: () => { drawGlow(ctx, 250 * s, 500, 70, now, 2); drawGlow(ctx, -300 * s, 500, 70, now, 2); } });
        }

        items.sort((a, b) => a.y - b.y).forEach(i => i.paint());

        if (kind === 'patrol') {
            const line = p < 0.32 ? (night ? '발소리 죽이고. 골목부터 본다.' : '국경 초소부터 돌아보자.') : p < 0.7 ? (raid ? '저쪽이다, 장물 냄새가 나는군.' : night ? '거기 누구냐!' : '숲 쪽에 발자국이 있다.') : '이쪽은 이상 없다.';
            drawStageBubble(ctx, view, -10 * s, 452, line, 24);
        } else if (kind === 'espionage') {
            if (p > 0.02 && p < 0.26) drawStageBubble(ctx, view, -320 * s, 470, '…아직이야. 돌아설 때까지.', 22);
            else if (p > 0.62 && p < 0.84) drawStageBubble(ctx, view, -20 * s, 450, '찾았다. 작전 문서다!', 24);
        } else if (kind === 'tactical') {
            drawStageText(ctx, 70 * s, 686, cast.trainee.name, { size: 20, color: '#cfe5ff' });
            drawStageBubble(ctx, view, -240 * s, 454, p < 0.35 ? '대열을 유지해라!' : p < 0.7 ? '지금이다, 찔러!' : '좋다, 한 번 더!', 23);
        } else {
            const line = p < 0.5 ? '돌 더 가져와!' : p < 0.9 ? '거의 다 됐다, 힘내자!' : '이 정도면 끄떡없겠군.';
            drawStageBubble(ctx, view, 250 * s, 440, line, 23);
        }
    });

    return (
        <div ref={boxRef} className="absolute inset-0">
            <canvas ref={canvasRef} className="block w-full h-full" aria-label={title} />
        </div>
    );
};

export default ActivityStage;
