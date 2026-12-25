/** 🍖 한정 특식 쟁탈전: 0 = 전력 질주(연타), 1 = 학우에게 양보 */
import { clamp01, drawDust, drawStagePerson, drawStageText, easeOut, STAGE_FONT } from '../../../utils/stageCanvasKit';
import type { IncidentScript } from './types';

const START = -250;
const COUNTER = 205;
/** 달리는 줄의 발 높이: 플레이어, 학우, 다른 학생들 */
const LANES = [560, 520, 600, 485];
/** 경쟁자가 배식대까지 걸리는 비율 (1이면 제한 시간을 꽉 채운다) */
const RIVAL_PACE = [1.08, 1.02, 1.25];

const emoji = (ctx: CanvasRenderingContext2D, icon: string, x: number, y: number, size: number) => {
    ctx.save();
    ctx.font = `${size}px ${STAGE_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.fillText(icon, x, y);
    ctx.restore();
};

export const cafeteriaRush: IncidentScript = {
    backdrop: 'scene_merc_tavern.webp',
    outcomeMs: 3200,
    intro: a => [
        { text: '점심 종이 울린다. 오늘 학식은 한정 50인분, 마수 고기 스튜!' },
        { speaker: a.mate.name, text: `${a.player.name}! 50인분밖에 없대. 빨리 가자!` },
    ],
    games: {
        0: { kind: 'mash', title: '배식대까지 달려라!', button: '달리기', ms: 6000, goal: chance => Math.round(33 - 14 * chance) },
    },
    draw: (ctx, view, s) => {
        const squeeze = Math.min(1, (view.hw - 40) / 320);
        const X = (x: number) => x * squeeze;
        const { player, mate, others } = s.actors;
        const figures: { y: number; paint: () => void }[] = [];
        const person = (url: string, x: number, y: number, dir: 'left' | 'right' | 'down', walking: boolean, extra: { lift?: number; rot?: number } = {}) =>
            figures.push({ y, paint: () => drawStagePerson(ctx, url, x, y, dir, walking, s.now, { size: 130, ...extra }) });
        const hop = (i: number) => Math.abs(Math.sin(s.now / 90 + i)) * 7;
        /** 이름표는 플레이어를 따라간다 */
        let nameX = X(START);

        // 배식대와 남은 그릇 수
        const stewGone = s.phase === 'outcome' && s.option === 0 && !s.passed && s.t > 900;
        figures.push({
            y: 540,
            paint: () => {
                ctx.fillStyle = '#6b4326';
                ctx.strokeStyle = '#2a1a0e';
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.roundRect(X(COUNTER) - 8, 478, 92, 62, 8);
                ctx.fill();
                ctx.stroke();
                emoji(ctx, stewGone ? '🫙' : '🍲', X(COUNTER) + 38, 462 + Math.sin(s.now / 300) * 2, 46);
                drawStageText(ctx, X(COUNTER) + 38, 420, stewGone ? '품절!' : '한정 스튜', { size: 20, color: stewGone ? '#ffb4a8' : '#ffe9c4' });
            },
        });

        if (s.phase === 'intro' || s.phase === 'choice') {
            // 학우가 옆에서 발을 구르고, 다른 학생들은 벌써 뛰어간다
            person(player.url, X(START), LANES[0], 'right', false);
            person(mate.url, X(START + 90), LANES[1], 'left', false, { lift: hop(1) });
            others.slice(0, 2).forEach((o, i) => {
                const x = X(START - 120) + ((s.t / (7 - i) + i * 260) % (X(COUNTER) - X(START - 120)));
                person(o.url, x, LANES[2 + i], 'right', true);
            });
        } else if (s.option === 1) {
            // 양보: 학우가 먼저 달려가 스튜를 받고 돌아와 둘이 나눠 먹는다
            const go = clamp01(s.t / 900);
            const back = clamp01((s.t - 1100) / 900);
            const mx = X(START + 90) + (X(COUNTER - 30) - X(START + 90)) * go - (X(COUNTER - 30) - X(START + 90)) * back;
            person(player.url, X(START), LANES[0], 'right', false);
            person(mate.url, mx, LANES[0] - 6, go < 1 ? 'right' : 'left', go < 1 || (back > 0 && back < 1));
            if (s.t > 1100) figures.push({ y: 700, paint: () => emoji(ctx, '🍲', back < 1 ? mx - 30 : X(START + 45), 490, 34) });
            if (back >= 1) figures.push({ y: 701, paint: () => emoji(ctx, '💕', X(START + 45), 400 - Math.sin(s.now / 250) * 6, 30) });
        } else {
            // 질주: 조작 중에는 누른 만큼 나아간다
            const done = s.phase === 'outcome';
            const k = done ? easeOut(clamp01(s.t / 900)) : 0;
            const reach = done ? (s.passed ? s.progress + (1 - s.progress) * k : s.progress) : s.progress;
            const px = X(START + (COUNTER - 40 - START) * reach);
            nameX = px;
            const fell = done && !s.passed && s.t > 350;
            person(player.url, px, LANES[0], 'right', !done || (s.passed && k < 1) || (!s.passed && s.t <= 350), fell ? { rot: Math.PI / 2 * 0.92 } : {});
            if (fell) {
                figures.push({ y: 702, paint: () => { drawDust(ctx, px + 40, LANES[0], 60, (s.t - 350) / 700); emoji(ctx, '💫', px + 55, 500, 30); } });
            }
            const clock = done ? 1 + s.t / 6000 : s.t / 6000;
            [mate, ...others.slice(0, 2)].forEach((r, i) => {
                const q = clamp01(clock / RIVAL_PACE[i]);
                // 이기면 경쟁자는 플레이어 뒤에서 멈추고, 지면 끝까지 들어간다
                const stop = done && s.passed ? COUNTER - 120 - i * 55 : COUNTER - 30 - i * 40;
                person(r.url, X(Math.min(stop, START + (COUNTER - 30 - START) * q)), LANES[1 + i], 'right', q < 1);
            });
            if (done && s.passed && k >= 1) figures.push({ y: 703, paint: () => emoji(ctx, '✨', px, 400 - Math.sin(s.now / 180) * 8, 34) });
        }

        figures.sort((a, b) => a.y - b.y).forEach(f => f.paint());
        drawStageText(ctx, nameX, LANES[0] + 26, player.name, { size: 15, color: '#cfe5ff' });
    },
};
