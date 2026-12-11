/**
 * 몬스터 수련 투기장 경기 화면.
 * 기지 주민이 관중석을 채운 경기장에서 두 몬스터가 마주 서 있다가, match가 오면 이미 정해진 승패대로 싸운다.
 */
import React, { useEffect, useMemo, useRef } from 'react';
import { Character } from '../../types';
import { resolveEntityRpgSprite } from '../../services/rpgSpriteManifest';
import { GRAND_ARENA_KEY, buildTournamentCrowdCast, buildTournamentStageSeats, drawCrowd, drawTournamentStageBackdrop } from '../../utils/tournamentArenaView';
import {
    clamp01, drawDust, drawSlash, drawStageBar, drawStageBubble, drawStageMonster, drawStagePerson, drawStageText, easeOut, useStageLoop
} from '../../utils/stageCanvasKit';

export interface ArenaFighter {
    id: string;
    name: string;
    level: number;
    url?: string;
    /** 투기장이 만들어 낸 환영 */
    phantom?: boolean;
}

interface Blow {
    at: number;
    /** 공격하는 쪽 (0 왼쪽, 1 오른쪽) */
    from: 0 | 1;
    dodge: boolean;
    damage: number;
    last: boolean;
}

interface Props {
    character: Character;
    left: ArenaFighter;
    right: ArenaFighter;
    breeder: any | null;
    /** 승패가 정해진 경기. 없으면 마주 보고 기다린다 */
    match: { key: number; winner: 0 | 1 } | null;
    /** 결과 바로 보기: 경기를 끝 장면으로 넘긴다 */
    skipped?: boolean;
    onFinish: () => void;
}

const START_MS = 1300;
const BEAT_MS = 850;
const HIT_AT = 0.36;
const SIZE = 290;
const FEET = 655;

const planBlows = (winner: 0 | 1): Blow[] => {
    const loser = (1 - winner) as 0 | 1;
    const order: Array<0 | 1> = [loser, winner, loser, winner, Math.random() < 0.5 ? loser : winner];
    if (Math.random() < 0.5) order.unshift(winner);
    const hitsOn = (side: 0 | 1) => order.filter(f => f !== side).length;
    const winnerLoss = 0.45 + Math.random() * 0.3;
    const blows: Blow[] = order.map((from, i) => ({
        at: START_MS + i * BEAT_MS,
        from,
        dodge: false,
        damage: from === winner ? 0.72 / hitsOn(loser) : winnerLoss / hitsOn(winner),
        last: false
    }));
    const dodgeAt = 1 + Math.floor(Math.random() * (blows.length - 1));
    blows[dodgeAt].dodge = true;
    blows.push({ at: START_MS + order.length * BEAT_MS + 350, from: winner, dodge: false, damage: 1, last: true });
    return blows;
};

const MonsterArenaStage: React.FC<Props> = ({ character, left, right, breeder, match, skipped, onFinish }) => {
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const startRef = useRef(0);
    const finishRef = useRef(onFinish);
    finishRef.current = onFinish;

    const loc = character.currentLocation;
    const seats = useMemo(() => {
        const cast = buildTournamentCrowdCast(character, GRAND_ARENA_KEY);
        const residents = [...(character.inactiveCompanions || []), ...(character.companions || [])]
            .filter(c => c && !(c as any).isMonster && !(c as any).isDead && c.id !== breeder?.id)
            .slice(0, 40)
            .map(c => resolveEntityRpgSprite(c as any, loc?.region, loc?.nation).url);
        // 주민이 많을수록 관중석이 찬다
        const fill = Math.min(0.85, 0.35 + residents.length * 0.02);
        const others = residents.length > 3 ? [...residents, ...cast.others.slice(0, 12)] : cast.others;
        return buildTournamentStageSeats({ friends: residents, others }).filter((_, i) => ((i * 7919) % 100) / 100 < fill);
        // 여는 순간의 주민으로 고정한다
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const breederUrl = useMemo(() => (breeder ? resolveEntityRpgSprite(breeder, loc?.region, loc?.nation).url : ''), [breeder, loc?.region, loc?.nation]);

    const blows = useMemo(() => (match ? planBlows(match.winner) : []), [match]);
    const endAt = match ? blows[blows.length - 1].at + BEAT_MS : 0;
    useEffect(() => {
        if (!match) return;
        startRef.current = performance.now();
        const timer = window.setTimeout(() => finishRef.current(), endAt + 1500);
        return () => window.clearTimeout(timer);
    }, [match, endAt]);
    useEffect(() => {
        if (match && skipped) startRef.current = Math.min(startRef.current, performance.now() - endAt);
    }, [match, skipped, endAt]);

    useStageLoop(boxRef, canvasRef, (ctx, view, now) => {
        const t = match ? now - startRef.current : -1;
        const fighters = [left, right];
        const homeX = Math.min(255, view.hw * 0.52);
        const home = [-homeX, homeX];
        const x = [home[0], home[1]];
        const lift = [Math.abs(Math.sin(now * 0.003)) * 7, Math.abs(Math.sin(now * 0.0033 + 1)) * 7];
        const rot = [0, 0];
        const flash = [0, 0];
        const hp = [1, 1];
        let excite = 0;
        let shake = 0;
        let active: { blow: Blow; p: number } | null = null;

        for (const blow of blows) {
            const p = (t - blow.at) / BEAT_MS;
            if (p < 0) break;
            const target = (1 - blow.from) as 0 | 1;
            if (p >= HIT_AT && !blow.dodge) hp[target] = blow.last ? 0 : Math.max(0.1, hp[target] - blow.damage);
            if (p > 1) continue;
            active = { blow, p };
            const sign = blow.from === 0 ? 1 : -1;
            const reach = homeX * 2 - SIZE * 0.62;
            // 달려들어 부딪치고 제자리로 물러난다
            const rush = p < HIT_AT ? Math.pow(p / HIT_AT, 2) : 1 - easeOut(clamp01((p - HIT_AT - 0.08) / 0.5));
            x[blow.from] += sign * reach * rush;
            lift[blow.from] = Math.sin(clamp01(p / HIT_AT) * Math.PI) * (blow.last ? 130 : 46);
            rot[blow.from] = sign * 0.16 * rush;
            if (p >= HIT_AT) {
                const q = (p - HIT_AT) / (1 - HIT_AT);
                if (blow.dodge) {
                    x[target] += sign * Math.sin(q * Math.PI) * 70;
                    lift[target] = Math.sin(q * Math.PI) * 95;
                } else {
                    x[target] += sign * Math.sin(Math.min(1, q * 1.4) * Math.PI) * (blow.last ? 80 : 34);
                    flash[target] = 1 - clamp01(q * 3);
                    rot[target] = sign * 0.14 * (1 - q);
                    shake = (1 - clamp01(q * 2.5)) * (blow.last ? 13 : 6);
                    excite = blow.last ? 1 : 0.55 * (1 - q);
                }
            }
        }

        const over = !!match && t > endAt - BEAT_MS * (1 - HIT_AT);
        if (over && match) {
            const loser = (1 - match.winner) as 0 | 1;
            const q = clamp01((t - endAt + BEAT_MS * (1 - HIT_AT)) / 420);
            rot[loser] = (loser === 0 ? -1 : 1) * 1.35 * easeOut(q);
            lift[loser] = 0;
            if (t > endAt) lift[match.winner] = Math.abs(Math.sin((t - endAt) * 0.008)) * 46;
            excite = 1;
        }

        ctx.save();
        if (shake) ctx.translate(Math.sin(now * 0.09) * shake, Math.cos(now * 0.11) * shake * 0.6);
        ctx.save();
        ctx.translate(-640 * view.cover, 720 - 720 * view.cover);
        ctx.scale(view.cover, view.cover);
        drawTournamentStageBackdrop(ctx);
        drawCrowd(ctx, seats, now, excite);
        ctx.restore();

        if (breederUrl) {
            drawStagePerson(ctx, breederUrl, 0, 572, 'down', false, now, { size: 118, lift: over ? Math.abs(Math.sin(now * 0.009)) * 14 : 0 });
            if (!active?.blow.last || over) drawStageText(ctx, 0, 596, breeder?.name || '', { size: 17, color: '#ffe3a6' });
        }

        // 공격하는 쪽이 앞에 보이게
        const order: Array<0 | 1> = active?.blow.from === 0 ? [1, 0] : [0, 1];
        for (const side of order) {
            const f = fighters[side];
            const down = over && match && side !== match.winner;
            drawStageMonster(ctx, f.url, f.phantom ? '👻' : '🐺', x[side], FEET, side === 0, {
                size: SIZE,
                lift: lift[side],
                rot: rot[side],
                flash: flash[side],
                alpha: f.phantom ? (down ? 0.25 : 0.55 + Math.sin(now * 0.004) * 0.1) : 1
            });
        }
        if (active && !active.blow.dodge && active.p >= HIT_AT) {
            const target = 1 - active.blow.from;
            const p = (active.p - HIT_AT) / 0.5;
            drawSlash(ctx, x[target], FEET - SIZE * 0.5, active.blow.last ? 270 : 180, p, active.blow.from === 1, active.blow.last ? '#ffd45e' : '#fff3d6');
            drawDust(ctx, x[target], FEET, 130, p);
        }
        if (active?.blow.dodge && active.p >= HIT_AT) {
            drawStageText(ctx, x[1 - active.blow.from], FEET - SIZE * 1.1 - 90 * clamp01(active.p - HIT_AT), '회피!', { size: 34, color: '#bfe8ff', alpha: 1.5 - active.p });
        }
        ctx.restore();

        // 이름과 기세 막대
        for (const side of [0, 1] as const) {
            const f = fighters[side];
            const barW = Math.min(230, view.hw * 0.72);
            const bx = side === 0 ? -view.hw + barW / 2 + 22 : view.hw - barW / 2 - 22;
            if (match) {
                drawStageBar(ctx, bx, view.top + 66, barW, hp[side], side === 0 ? '#4d9be8' : '#e2574a');
                drawStageText(ctx, side === 0 ? bx - barW / 2 : bx + barW / 2, view.top + 52, f.name, { size: 24, align: side === 0 ? 'left' : 'right' });
            } else {
                drawStageText(ctx, home[side], FEET + 36, `${f.name}  Lv.${f.level.toLocaleString()}`, { size: 21, color: side === 0 ? '#cfe5ff' : '#ffd2c9' });
            }
        }

        if (match && t < START_MS) {
            const p = t / START_MS;
            if (breederUrl) drawStageBubble(ctx, view, 0, 445, p < 0.55 ? '준비…' : '시작!', 24);
            if (p > 0.55) drawStageText(ctx, 0, 360, '시작!', { size: 92 + 40 * (1 - clamp01((p - 0.55) * 5)), color: '#ffcf5a', alpha: clamp01((1 - p) * 4) });
        }
        if (over && match && t > endAt) {
            drawStageText(ctx, 0, 330, '승리!', { size: 60, color: '#ffcf5a' });
            drawStageText(ctx, 0, 390, fighters[match.winner].name, { size: 40 });
            if (breederUrl) drawStageBubble(ctx, view, 0, 452, '거기까지! 둘 다 잘했어!');
        }
    });

    return (
        <div ref={boxRef} className="absolute inset-0">
            <canvas ref={canvasRef} className="block w-full h-full" aria-label={`${left.name} 대 ${right.name} 모의 대전`} />
        </div>
    );
};

export default MonsterArenaStage;
