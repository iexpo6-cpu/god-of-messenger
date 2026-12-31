import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, SkipForward, X } from 'lucide-react';
import { Character, TournamentEntrant } from '../types';
import { DIRECTION_ROW_MAP, SpriteDirection, getCachedRpgSpriteImage, loadRpgSpriteImage } from '../services/rpgSpriteManifest';
import {
    STAGE_FLOOR_Y,
    STAGE_H,
    STAGE_W,
    buildTournamentCrowdCast,
    buildTournamentStageSeats,
    drawCrowd,
    drawTournamentStageBackdrop
} from '../utils/tournamentArenaView';

export interface SpectateMatch {
    label: string;
    winner: TournamentEntrant;
    loser: TournamentEntrant;
    winnerUrl: string;
    loserUrl: string;
}

interface Props {
    character: Character;
    match: SpectateMatch;
    tournamentKey?: string;
    onClose: () => void;
}

const INTRO_MS = 1100;
const HIT_MS = 620;

interface Hit {
    /** 맞는 쪽 (0: 왼쪽, 1: 오른쪽) */
    target: 0 | 1;
    /** 맞은 뒤 남는 체력 (0~1) */
    hp: number;
    damage: number;
}

/**
 * 결과는 대진표에 이미 정해져 있으므로, 그 결과에 맞는 공방을 만든다.
 * 전투력이 앞설수록 이긴 쪽 체력이 많이 남고, 뒤진 쪽이 이기면 간신히 버틴다.
 */
const buildHits = (winnerSide: 0 | 1, ratio: number): Hit[] => {
    const loserSide: 0 | 1 = winnerSide === 0 ? 1 : 0;
    const remain = Math.max(0.08, Math.min(0.75, 0.35 + (ratio - 1) * 1.2));
    const split = (total: number, n: number) => {
        const weights = Array.from({ length: n }, () => 0.7 + Math.random() * 0.6);
        const sum = weights.reduce((a, b) => a + b, 0);
        return weights.map(w => (total * w) / sum);
    };
    const toLoser = split(1, 5);
    const toWinner = split(1 - remain, 4);
    const hp = [1, 1];
    const hits: Hit[] = [];
    const push = (target: 0 | 1, amount: number) => {
        hp[target] = Math.max(0, hp[target] - amount);
        hits.push({ target, hp: hp[target], damage: Math.max(1, Math.round(amount * 100)) });
    };
    toLoser.forEach((amount, i) => {
        push(loserSide, i === toLoser.length - 1 ? 1 : amount);
        if (i < toWinner.length) push(winnerSide, toWinner[i]);
    });
    return hits;
};

/** 다른 선수끼리의 경기를 경기장에서 지켜보는 화면 */
const TournamentSpectate: React.FC<Props> = ({ character, match, tournamentKey, onClose }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [run, setRun] = useState(0);
    const [done, setDone] = useState(false);
    const skipRef = useRef(false);

    // 이긴 선수가 항상 왼쪽이면 결과가 뻔하므로 자리를 섞는다
    const winnerSide: 0 | 1 = useMemo(() => (Math.random() < 0.5 ? 0 : 1), [match, run]);
    const fighters = winnerSide === 0 ? [match.winner, match.loser] : [match.loser, match.winner];
    const urls = winnerSide === 0 ? [match.winnerUrl, match.loserUrl] : [match.loserUrl, match.winnerUrl];
    const ratio = Math.max(1, match.winner.power) / Math.max(1, match.loser.power);
    const hits = useMemo(() => buildHits(winnerSide, ratio), [winnerSide, ratio, run]);
    const cast = useMemo(() => buildTournamentCrowdCast(character, tournamentKey), [character, tournamentKey]);
    const seats = useMemo(() => buildTournamentStageSeats(cast, tournamentKey), [cast, tournamentKey]);

    useEffect(() => {
        const ctx = canvasRef.current?.getContext('2d');
        if (!ctx) return;
        [...urls, ...cast.friends, ...cast.others].forEach(u => loadRpgSpriteImage(u));
        skipRef.current = false;
        setDone(false);
        const start = performance.now();
        const fightEnd = INTRO_MS + hits.length * HIT_MS;
        let raf = 0;
        let finished = false;

        const drawFighter = (side: 0 | 1, x: number, dir: SpriteDirection, walking: boolean, fallen: number, flash: boolean) => {
            const img = getCachedRpgSpriteImage(urls[side]);
            if (!img) return;
            const size = 220;
            const col = walking ? [0, 1, 2, 1][Math.floor(performance.now() / 140) % 4] : 1;
            const fw = img.width / 3;
            const fh = img.height / 4;
            ctx.save();
            ctx.translate(x, STAGE_FLOOR_Y);
            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            ctx.beginPath();
            ctx.ellipse(0, -6, 56, 14, 0, 0, Math.PI * 2);
            ctx.fill();
            // 쓰러지는 선수는 발을 축으로 뒤로 눕는다
            ctx.rotate((side === 0 ? -1 : 1) * fallen * (Math.PI / 2.1));
            ctx.imageSmoothingEnabled = false;
            if (flash) ctx.filter = 'brightness(2.2)';
            ctx.drawImage(img, col * fw, DIRECTION_ROW_MAP[dir] * fh, fw, fh, -size / 2, -size * 0.9, size, size);
            ctx.restore();
        };

        const drawBar = (side: 0 | 1, hp: number) => {
            const w = 440;
            const x = side === 0 ? 60 : STAGE_W - 60 - w;
            ctx.fillStyle = 'rgba(12, 19, 36, 0.86)';
            ctx.beginPath();
            ctx.roundRect(x - 14, 22, w + 28, 108, 14);
            ctx.fill();
            ctx.textBaseline = 'alphabetic';
            ctx.textAlign = side === 0 ? 'left' : 'right';
            const tx = side === 0 ? x : x + w;
            ctx.fillStyle = '#fde68a';
            ctx.font = '900 30px sans-serif';
            ctx.fillText(fighters[side].name, tx, 60, w);
            ctx.fillStyle = '#94a3b8';
            ctx.font = '700 19px sans-serif';
            const rep = fighters[side].rep ? `${fighters[side].rep} · ` : '';
            ctx.fillText(`${rep}전투력 ${Math.round(fighters[side].power).toLocaleString()}`, tx, 88, w);
            ctx.fillStyle = '#334155';
            ctx.fillRect(x, 100, w, 16);
            ctx.fillStyle = hp > 0.35 ? '#34d399' : '#f87171';
            const fill = w * hp;
            ctx.fillRect(side === 0 ? x : x + w - fill, 100, fill, 16);
        };

        const draw = (now: number) => {
            const t = skipRef.current ? fightEnd + 900 : now - start;
            drawTournamentStageBackdrop(ctx, tournamentKey);
            drawCrowd(ctx, seats, now, t >= fightEnd ? 1 : 0.15);

            const intro = Math.min(1, t / INTRO_MS);
            const idx = Math.floor((t - INTRO_MS) / HIT_MS);
            const phase = ((t - INTRO_MS) % HIT_MS) / HIT_MS;
            const attacking = t >= INTRO_MS && idx < hits.length ? hits[idx] : undefined;

            const hp = [1, 1];
            hits.forEach((h, i) => {
                if (t >= INTRO_MS + (i + 0.45) * HIT_MS) hp[h.target] = h.hp;
            });

            ([0, 1] as const).forEach(side => {
                const sign = side === 0 ? 1 : -1;
                const home = STAGE_W / 2 - sign * 170;
                let x = home - sign * 260 * (1 - intro);
                if (attacking && attacking.target !== side) x += sign * 170 * Math.sin(Math.PI * phase);
                const struck = attacking?.target === side && phase > 0.45 && phase < 0.7;
                if (struck) x -= sign * 18;
                const fallen = hp[side] <= 0 ? Math.min(1, (t - (fightEnd - HIT_MS * 0.55)) / 380) : 0;
                const dir: SpriteDirection = side === 0 ? 'right' : 'left';
                drawFighter(side, x, dir, intro < 1 || attacking?.target === (side === 0 ? 1 : 0), Math.max(0, fallen), Boolean(struck));
                if (struck) {
                    ctx.textAlign = 'center';
                    ctx.font = '900 44px sans-serif';
                    ctx.lineWidth = 6;
                    ctx.strokeStyle = '#1e1b22';
                    ctx.fillStyle = '#fca5a5';
                    const y = STAGE_FLOOR_Y - 210 - (phase - 0.45) * 120;
                    ctx.strokeText(`-${attacking!.damage}`, home, y);
                    ctx.fillText(`-${attacking!.damage}`, home, y);
                }
            });

            drawBar(0, hp[0]);
            drawBar(1, hp[1]);

            if (t >= fightEnd) {
                ctx.textAlign = 'center';
                ctx.font = '900 62px sans-serif';
                ctx.lineWidth = 10;
                ctx.strokeStyle = '#3a2a16';
                ctx.fillStyle = '#fde68a';
                const text = `${match.winner.name} 승리!`;
                ctx.strokeText(text, STAGE_W / 2, 230, STAGE_W - 80);
                ctx.fillText(text, STAGE_W / 2, 230, STAGE_W - 80);
                if (ratio < 0.95) {
                    ctx.font = '900 34px sans-serif';
                    ctx.strokeText('이변이 일어났습니다!', STAGE_W / 2, 286);
                    ctx.fillText('이변이 일어났습니다!', STAGE_W / 2, 286);
                }
                if (!finished) {
                    finished = true;
                    setDone(true);
                }
            }
            raf = requestAnimationFrame(draw);
        };
        raf = requestAnimationFrame(draw);
        return () => cancelAnimationFrame(raf);
    }, [hits, seats]);

    return (
        <div className="game-overlay fixed inset-0 z-[180] flex items-center justify-center bg-black/90 p-2 sm:p-4" role="dialog" aria-label="경기 관전">
            <div className="w-full max-w-[1100px] flex flex-col rounded-lg border-[6px] border-[#5b3f22] bg-[#0c1324] overflow-hidden">
                <div className="flex items-center gap-2 px-4 py-2 bg-[#5b3f22] text-[#fbeecf]">
                    <div className="min-w-0 flex-1 text-sm sm:text-base font-black truncate">관전 · {match.label}</div>
                    <button
                        type="button"
                        onClick={() => {
                            if (done) setRun(r => r + 1);
                            else skipRef.current = true;
                        }}
                        className="px-3 py-1.5 rounded-md bg-[#7a5730] hover:bg-[#8d6739] text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                        {done ? <RotateCcw size={14} /> : <SkipForward size={14} />}
                        {done ? '다시 보기' : '건너뛰기'}
                    </button>
                    <button type="button" onClick={onClose} aria-label="관전 닫기" className="p-1.5 rounded-md hover:bg-[#7a5730] cursor-pointer">
                        <X size={20} />
                    </button>
                </div>
                <canvas ref={canvasRef} width={STAGE_W} height={STAGE_H} className="w-full h-auto block" />
            </div>
        </div>
    );
};

export default TournamentSpectate;
