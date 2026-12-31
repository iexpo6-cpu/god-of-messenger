import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Sword } from 'lucide-react';
import { Character, TournamentState } from '../types';
import { DIRECTION_ROW_MAP, SpriteDirection, getCachedRpgSpriteImage, resolveEntityRpgSprite } from '../services/rpgSpriteManifest';
import {
    GRAND_ARENA_KEY,
    TRANSCENDENT_ARENA_KEY,
    STAGE_FLOOR_Y,
    STAGE_H,
    STAGE_W,
    buildTournamentCrowdCast,
    buildTournamentStageSeats,
    drawCrowd,
    drawTournamentStageBackdrop,
    getArenaDecks,
    resolveTournamentOpponentSprite
} from '../utils/tournamentArenaView';

interface Props {
    tournament: TournamentState;
    character?: Character;
    onEnterBattle: () => void;
    onBack: () => void;
    zIndexClassName?: string;
}

const CHEERS = ['와아아!', '힘내라!', '우승 가자!', '화이팅!!', '가즈아아!', '멋지다!!', '이겨라!', '최고다!'];

const getRoundName = (round: number): string => {
    if (round === 1 || round === 2) return '결승전';
    if (round === 4) return '4강 준결승';
    return `${round}강`;
};

/** 선수 두 명이 양쪽에서 걸어 들어오는 시간 */
const WALK_IN_MS = 2400;
const FIGHTER_SIZE = 168;

const drawFighter = (ctx: CanvasRenderingContext2D, url: string, x: number, dir: SpriteDirection, walking: boolean, now: number) => {
    ctx.fillStyle = 'rgba(20, 14, 8, 0.38)';
    ctx.beginPath();
    ctx.ellipse(x, STAGE_FLOOR_Y, FIGHTER_SIZE * 0.3, FIGHTER_SIZE * 0.085, 0, 0, Math.PI * 2);
    ctx.fill();
    const img = getCachedRpgSpriteImage(url);
    if (!img) return;
    const col = walking ? [0, 1, 2, 1][Math.floor(now / 140) % 4] : 1;
    const breathe = walking ? 0 : Math.sin(now * 0.004 + x) * 1.6;
    const fw = img.width / 3;
    const fh = img.height / 4;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, col * fw, DIRECTION_ROW_MAP[dir] * fh, fw, fh, x - FIGHTER_SIZE / 2, STAGE_FLOOR_Y - FIGHTER_SIZE * 0.94 + breathe, FIGHTER_SIZE, FIGHTER_SIZE);
    ctx.imageSmoothingEnabled = true;
};

const drawCheerBubble = (ctx: CanvasRenderingContext2D, x: number, y: number, text: string, alpha: number) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '700 22px "Pretendard", "Noto Sans KR", sans-serif';
    const w = ctx.measureText(text).width + 26;
    const left = Math.max(8, Math.min(STAGE_W - w - 8, x - w / 2));
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#2a2430';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(left, y - 38, w, 36, 10);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 7, y - 3.5);
    ctx.lineTo(x, y + 8);
    ctx.lineTo(x + 7, y - 3.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2a2430';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, left + 13, y - 19);
    ctx.restore();
};

/** 관중이 찬 경기장 정면. solo면 상대 없이 혼자 가운데로 걸어 나온다 */
const ArenaStage: React.FC<{ character?: Character; tournament: Pick<TournamentState, 'key' | 'opponentName'>; onArrived: () => void; solo?: boolean }> = ({ character, tournament, onArrived, solo = false }) => {
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const arrivedRef = useRef(onArrived);
    arrivedRef.current = onArrived;

    const seats = useMemo(
        () => buildTournamentStageSeats(buildTournamentCrowdCast(character, tournament.key), tournament.key),
        [character, tournament.key]
    );
    const playerUrl = useMemo(() => (character ? resolveEntityRpgSprite(character as any).url : ''), [character]);
    const opponentUrl = useMemo(
        () => resolveTournamentOpponentSprite(tournament.opponentName || '상대 선수', character),
        [tournament.opponentName, character]
    );

    useEffect(() => {
        let raf = 0;
        let arrived = false;
        const crowdLayer = document.createElement('canvas');
        let crowdDrawnAt = -Infinity;
        const start = performance.now();
        const render = (now: number) => {
            raf = requestAnimationFrame(render);
            const canvas = canvasRef.current;
            const box = boxRef.current;
            const ctx = canvas?.getContext('2d');
            if (!canvas || !box || !ctx) return;
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            const w = Math.round(box.clientWidth * dpr);
            const h = Math.round(box.clientHeight * dpr);
            if (w < 2 || h < 2) return;
            if (canvas.width !== w || canvas.height !== h) {
                canvas.width = w;
                canvas.height = h;
            }
            // 화면 비율이 달라도 가운데를 기준으로 꽉 채운다 (좁은 화면은 좌우가 잘린다)
            const scale = Math.max(w / STAGE_W, h / STAGE_H);
            const ox = (w - STAGE_W * scale) / 2;
            const oy = h - STAGE_H * scale;
            ctx.setTransform(scale, 0, 0, scale, ox, oy);

            const t = now - start;
            const p = Math.min(1, t / WALK_IN_MS);
            if (p >= 1 && !arrived) {
                arrived = true;
                arrivedRef.current();
            }
            const viewHalf = w / scale / 2;
            const visible = { x0: STAGE_W / 2 - viewHalf, x1: STAGE_W / 2 + viewHalf, y0: 0, y1: STAGE_H };

            // 큰 경기장은 관중이 천 명을 넘으므로 배경과 관중을 따로 그려 두고 잠깐씩만 새로 그린다
            const excite = t < WALK_IN_MS + 900 ? 0.85 : 0;
            const resized = crowdLayer.width !== w || crowdLayer.height !== h;
            if (resized || seats.length < 300 || now - crowdDrawnAt > 80) {
                if (resized) {
                    crowdLayer.width = w;
                    crowdLayer.height = h;
                }
                const layerCtx = crowdLayer.getContext('2d');
                if (layerCtx) {
                    layerCtx.setTransform(scale, 0, 0, scale, ox, oy);
                    drawTournamentStageBackdrop(layerCtx, tournament.key);
                    drawCrowd(layerCtx, seats, now, excite, visible);
                }
                crowdDrawnAt = now;
            }
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.drawImage(crowdLayer, 0, 0);
            ctx.setTransform(scale, 0, 0, scale, ox, oy);

            // 환호 말풍선: 2.2초마다 다른 자리에서 (경기장이 클수록 더 여러 곳)
            const cheerCount = getArenaDecks(tournament.key) + 1;
            const beat = Math.floor(t / 2200);
            const beatT = (t % 2200) / 2200;
            const alpha = Math.min(1, beatT * 8, (1 - beatT) * 6);
            const inView = seats.filter(s => s.x > visible.x0 + 70 && s.x < visible.x1 - 70 && s.y > 225);
            for (let i = 0; i < cheerCount && inView.length > 0; i++) {
                const half = inView.filter(s => (i % 2 === 0 ? s.x < STAGE_W / 2 - 60 : s.x > STAGE_W / 2 + 60));
                const seat = half[(beat * 37 + i * 53) % Math.max(1, half.length)];
                if (seat) drawCheerBubble(ctx, seat.x, seat.y - seat.size - 6, CHEERS[(beat * 3 + i * 5) % CHEERS.length], alpha);
            }

            const ease = 1 - Math.pow(1 - p, 2);
            const fromEdge = viewHalf + 90;
            const gap = solo ? 0 : 150;
            const px = STAGE_W / 2 - (fromEdge + (gap - fromEdge) * ease);
            const ox2 = STAGE_W / 2 + (fromEdge + (gap - fromEdge) * ease);
            if (playerUrl) drawFighter(ctx, playerUrl, px, solo && p >= 1 ? 'down' : 'right', p < 1, now);
            if (!solo) drawFighter(ctx, opponentUrl, ox2, 'left', p < 1, now);
        };
        raf = requestAnimationFrame(render);
        return () => cancelAnimationFrame(raf);
    }, [seats, playerUrl, opponentUrl, solo, tournament.key]);

    return (
        <div ref={boxRef} className="absolute inset-0">
            <canvas ref={canvasRef} className="block w-full h-full" />
        </div>
    );
};

const noop = () => undefined;

/** 아레나 참가 신청 화면: 관중이 찬 경기장에 혼자 걸어 나온 뒤 신청한다 */
export const ArenaApplyScreen: React.FC<{
    character: Character;
    arenaKey: string;
    title: string;
    subtitle: string;
    description: string;
    /** 참가할 수 없으면 신청 버튼을 막는다 */
    canApply?: boolean;
    onApply: () => void;
    onClose: () => void;
}> = ({ character, arenaKey, title, subtitle, description, canApply = true, onApply, onClose }) => {
    const stage = useMemo(() => ({ key: arenaKey }), [arenaKey]);
    return (
        <div className="game-overlay fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-2 sm:p-4 animate-in fade-in">
            <div className="w-full max-w-5xl max-h-[96vh] flex flex-col overflow-hidden rounded-lg border border-[#6b5a3c] bg-[#1b1714]">
                <div className="relative w-full aspect-[4/3] sm:aspect-video min-h-0 shrink overflow-hidden bg-[#2a2430]">
                    <ArenaStage character={character} tournament={stage} onArrived={noop} solo />
                    <div className="absolute inset-x-0 top-0 pt-3 pb-8 text-center pointer-events-none bg-gradient-to-b from-black/70 to-transparent">
                        <div className="text-xs sm:text-sm font-medium text-[#e9dcc0]">{subtitle}</div>
                        <div className="text-2xl sm:text-4xl font-black text-white leading-tight">{title}</div>
                    </div>
                    <div className="absolute inset-x-0 bottom-0 px-4 pb-3 pt-10 text-center pointer-events-none bg-gradient-to-t from-black/75 to-transparent text-sm sm:text-lg font-bold text-white break-keep">
                        {description}
                    </div>
                </div>
                <div className="flex gap-2 p-3 sm:p-4 shrink-0">
                    <button type="button" onClick={onClose} className="px-4 py-3 rounded-md bg-[#332c26] hover:bg-[#42392f] text-[#e9dcc0] text-sm font-bold whitespace-nowrap">
                        돌아가기
                    </button>
                    <button
                        type="button"
                        onClick={onApply}
                        disabled={!canApply}
                        className="flex-1 py-3 rounded-md bg-[#b23a2b] hover:bg-[#c94636] disabled:bg-[#3d3630] disabled:text-[#8d8171] text-white text-base sm:text-lg font-black"
                    >
                        {canApply ? '참가 신청' : '참가 자격이 부족합니다'}
                    </button>
                </div>
            </div>
        </div>
    );
};

const TournamentArenaEntryModal: React.FC<Props> = ({ tournament, character, onEnterBattle, onBack, zIndexClassName = 'z-[85]' }) => {
    const [arrived, setArrived] = useState(false);
    const roundLabel = getRoundName(tournament.currentRound);
    const opponentFull = tournament.opponentName || '상대 선수';
    const opponentRep = opponentFull.match(/\[(.+?)\]/)?.[1];
    const opponentName = opponentFull.replace(/\[.*?\]/g, '').trim();
    const playerName = character?.name || '나';
    const affiliation =
        tournament.key === GRAND_ARENA_KEY
            ? `${character?.mercenaryData?.rank || 'F'}급 용병`
            : tournament.key === TRANSCENDENT_ARENA_KEY
              ? `Lv.${(character?.level || 1).toLocaleString()}`
              : character?.schoolData?.schoolName;

    return (
        <div className={`fixed inset-0 ${zIndexClassName} flex items-center justify-center bg-black/90 p-2 sm:p-4 animate-in fade-in`}>
            <div className="w-full max-w-5xl max-h-[96vh] flex flex-col overflow-hidden rounded-lg border border-[#6b5a3c] bg-[#1b1714]">
                <div className="relative w-full aspect-[4/3] sm:aspect-video min-h-0 shrink overflow-hidden bg-[#2a2430]">
                    <ArenaStage character={character} tournament={tournament} onArrived={() => setArrived(true)} />
                    <div className="absolute inset-x-0 top-0 pt-3 pb-8 text-center pointer-events-none bg-gradient-to-b from-black/70 to-transparent">
                        <div className="text-xs sm:text-sm font-medium text-[#e9dcc0]">{tournament.name}</div>
                        <div className="text-2xl sm:text-4xl font-black text-white leading-tight">{roundLabel}</div>
                    </div>
                    <div
                        className={`absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 px-3 sm:px-8 pb-3 pt-10 pointer-events-none bg-gradient-to-t from-black/75 to-transparent transition-opacity duration-500 ${arrived ? 'opacity-100' : 'opacity-0'}`}
                    >
                        <div className="min-w-0 flex-1 text-left">
                            {affiliation && <div className="text-[11px] sm:text-sm text-[#9cc4ff] truncate">{affiliation}</div>}
                            <div className="text-lg sm:text-3xl font-black text-white truncate">{playerName}</div>
                        </div>
                        <div className="shrink-0 text-3xl sm:text-5xl font-black italic text-[#ffcf5a]">VS</div>
                        <div className="min-w-0 flex-1 text-right">
                            {opponentRep && <div className="text-[11px] sm:text-sm text-[#ffaba0] truncate">{opponentRep}</div>}
                            <div className="text-lg sm:text-3xl font-black text-white truncate">{opponentName}</div>
                        </div>
                    </div>
                </div>

                <div className="flex gap-2 p-3 sm:p-4 shrink-0">
                    <button
                        type="button"
                        onClick={onBack}
                        className="px-4 py-3 rounded-md bg-[#332c26] hover:bg-[#42392f] text-[#e9dcc0] text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                        <ArrowLeft size={16} />
                        대진표
                    </button>
                    <button
                        type="button"
                        onClick={onEnterBattle}
                        className="flex-1 py-3 rounded-md bg-[#b23a2b] hover:bg-[#c94636] text-white text-base sm:text-lg font-black flex items-center justify-center gap-2"
                    >
                        <Sword size={18} />
                        대결 시작
                    </button>
                </div>
            </div>
        </div>
    );
};

export default TournamentArenaEntryModal;
