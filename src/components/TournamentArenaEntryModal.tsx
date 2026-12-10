import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Megaphone, Sparkles, Sword, Trophy, Users, Volume2 } from 'lucide-react';
import { Character, TournamentState } from '../types';
import { resolveEntityRpgSprite } from '../services/rpgSpriteManifest';
import SpriteSheetPreview from './sprite/SpriteSheetPreview';

interface Props {
    tournament: TournamentState;
    character?: Character;
    onEnterBattle: () => void;
    onBack: () => void;
}

interface CheerBubble {
    id: number;
    text: string;
    side: 'top-left' | 'top-right' | 'mid-left' | 'mid-right' | 'bottom-left' | 'bottom-right';
    colorClass: string;
    delayMs: number;
}

const CHEER_POOL = [
    '와아아!',
    '우승 가자!',
    '힘내라!',
    '최고의 명승부!',
    '화이팅!!',
    '가즈아아!',
    '멋지다!!',
    '승리는 우리 것!',
];

const BUBBLE_POSITIONS: Record<CheerBubble['side'], string> = {
    'top-left': 'top-3 left-3 sm:top-4 sm:left-6',
    'top-right': 'top-3 right-3 sm:top-4 sm:right-6',
    'mid-left': 'top-1/2 -translate-y-1/2 left-2 sm:left-4',
    'mid-right': 'top-1/2 -translate-y-1/2 right-2 sm:right-4',
    'bottom-left': 'bottom-3 left-4 sm:bottom-4 sm:left-8',
    'bottom-right': 'bottom-3 right-4 sm:bottom-4 sm:right-8',
};

const getRoundName = (round: number): string => {
    if (round === 1 || round === 2) return '결승전';
    if (round === 4) return '4강 준결승';
    if (round === 8) return '8강';
    return `${round}강`;
};

interface SpectatorDot {
    angle: number;
    ringOffset: number;
    color: string;
    phase: number;
    speed: number;
}

const SPECTATOR_COLORS = [
    '#60a5fa',
    '#f472b6',
    '#fbbf24',
    '#34d399',
    '#a78bfa',
    '#fb7185',
    '#38bdf8',
    '#e2e8f0',
];

const ArenaStageCanvas: React.FC = () => {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const spectators = useMemo<SpectatorDot[]>(() => {
        const list: SpectatorDot[] = [];
        const total = 68;
        for (let i = 0; i < total; i++) {
            const angle = (i / total) * Math.PI * 2;
            // 양쪽 출전 게이트(0, PI 부근)는 비워두어 관중이 통로를 막지 않도록 배치
            const nearRightGate = Math.abs(Math.sin(angle)) < 0.24 && Math.cos(angle) > 0;
            const nearLeftGate = Math.abs(Math.sin(angle)) < 0.24 && Math.cos(angle) < 0;
            if (nearRightGate || nearLeftGate) continue;

            list.push({
                angle,
                ringOffset: (i % 3) * 11,
                color: SPECTATOR_COLORS[i % SPECTATOR_COLORS.length],
                phase: i * 0.7,
                speed: 2.8 + (i % 5) * 0.45,
            });
        }
        return list;
    }, []);

    useEffect(() => {
        let raf = 0;
        const start = performance.now();

        const render = (now: number) => {
            const canvas = canvasRef.current;
            const ctx = canvas?.getContext('2d');
            if (!canvas || !ctx) {
                raf = requestAnimationFrame(render);
                return;
            }

            const w = canvas.width;
            const h = canvas.height;
            const cx = w / 2;
            const cy = h / 2;
            const t = (now - start) / 1000;

            ctx.clearRect(0, 0, w, h);

            // 배경 야간/실내 아레나 그라데이션
            const bgGrad = ctx.createRadialGradient(cx, cy, 20, cx, cy, w * 0.6);
            bgGrad.addColorStop(0, '#1e293b');
            bgGrad.addColorStop(0.55, '#0f172a');
            bgGrad.addColorStop(1, '#050811');
            ctx.fillStyle = bgGrad;
            ctx.fillRect(0, 0, w, h);

            // 관중석 계단식 타원 (외곽)
            const standRx = w * 0.44;
            const standRy = h * 0.42;
            for (let tier = 2; tier >= 0; tier--) {
                ctx.beginPath();
                ctx.ellipse(cx, cy, standRx - tier * 14, standRy - tier * 12, 0, 0, Math.PI * 2);
                ctx.fillStyle = tier === 2 ? '#111827' : tier === 1 ? '#172033' : '#1e293b';
                ctx.fill();
                ctx.strokeStyle = 'rgba(245, 158, 11, 0.16)';
                ctx.lineWidth = 1.2;
                ctx.stroke();
            }

            // 환호하는 관중들 (점프 애니메이션)
            spectators.forEach((s) => {
                const rx = standRx - 8 - s.ringOffset;
                const ry = standRy - 7 - s.ringOffset * 0.85;
                const jump = Math.abs(Math.sin(t * s.speed + s.phase)) * 4.5;
                const x = cx + Math.cos(s.angle) * rx;
                const y = cy + Math.sin(s.angle) * ry - jump;

                // 그림자
                ctx.beginPath();
                ctx.ellipse(x, y + jump + 3, 3.5, 1.5, 0, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(0,0,0,0.45)';
                ctx.fill();

                // 몸통/머리
                ctx.beginPath();
                ctx.arc(x, y, 3.6, 0, Math.PI * 2);
                ctx.fillStyle = s.color;
                ctx.fill();

                // 환호하는 팔 (교대로 흔들기)
                if (Math.sin(t * s.speed + s.phase) > 0.35) {
                    ctx.strokeStyle = s.color;
                    ctx.lineWidth = 1.4;
                    ctx.beginPath();
                    ctx.moveTo(x - 3, y);
                    ctx.lineTo(x - 5.5, y - 4);
                    ctx.moveTo(x + 3, y);
                    ctx.lineTo(x + 5.5, y - 4);
                    ctx.stroke();
                }
            });

            // 중앙 원형 경기장 링
            const arenaRx = w * 0.31;
            const arenaRy = h * 0.28;
            const ringGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, arenaRx);
            ringGrad.addColorStop(0, '#334155');
            ringGrad.addColorStop(0.7, '#1e293b');
            ringGrad.addColorStop(1, '#0f172a');

            ctx.beginPath();
            ctx.ellipse(cx, cy, arenaRx, arenaRy, 0, 0, Math.PI * 2);
            ctx.fillStyle = ringGrad;
            ctx.fill();

            // 황금 경기장 외곽 테두리
            ctx.lineWidth = 3.5;
            ctx.strokeStyle = 'rgba(245, 158, 11, 0.78)';
            ctx.stroke();

            // 내부 마법진 / 학교 문장 라인
            ctx.beginPath();
            ctx.ellipse(cx, cy, arenaRx * 0.68, arenaRy * 0.68, 0, 0, Math.PI * 2);
            ctx.lineWidth = 1.4;
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.28)';
            ctx.stroke();

            // 중앙 대치선
            ctx.beginPath();
            ctx.moveTo(cx, cy - arenaRy * 0.85);
            ctx.lineTo(cx, cy + arenaRy * 0.85);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
            ctx.setLineDash([4, 4]);
            ctx.stroke();
            ctx.setLineDash([]);

            // 왼쪽 출전 게이트 (청팀)
            const leftGateX = cx - arenaRx - 18;
            ctx.fillStyle = 'rgba(30, 58, 138, 0.85)';
            ctx.strokeStyle = '#60a5fa';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(leftGateX - 18, cy - 26, 32, 52, 6);
            ctx.fill();
            ctx.stroke();

            // 오른쪽 출전 게이트 (적팀)
            const rightGateX = cx + arenaRx - 14;
            ctx.fillStyle = 'rgba(127, 29, 29, 0.85)';
            ctx.strokeStyle = '#f87171';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(rightGateX, cy - 26, 32, 52, 6);
            ctx.fill();
            ctx.stroke();

            // 스포트라이트 빔 (좌우에서 중앙으로)
            const pulse = 0.08 + Math.sin(t * 2.2) * 0.03;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const leftBeam = ctx.createLinearGradient(0, 0, cx, cy);
            leftBeam.addColorStop(0, `rgba(96, 165, 250, ${pulse * 1.4})`);
            leftBeam.addColorStop(1, 'rgba(96, 165, 250, 0)');
            ctx.fillStyle = leftBeam;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(cx - 20, cy + 40);
            ctx.lineTo(cx + 40, cy - 30);
            ctx.closePath();
            ctx.fill();

            const rightBeam = ctx.createLinearGradient(w, 0, cx, cy);
            rightBeam.addColorStop(0, `rgba(248, 113, 113, ${pulse * 1.4})`);
            rightBeam.addColorStop(1, 'rgba(248, 113, 113, 0)');
            ctx.fillStyle = rightBeam;
            ctx.beginPath();
            ctx.moveTo(w, 0);
            ctx.lineTo(cx + 20, cy + 40);
            ctx.lineTo(cx - 40, cy - 30);
            ctx.closePath();
            ctx.fill();
            ctx.restore();

            raf = requestAnimationFrame(render);
        };

        raf = requestAnimationFrame(render);
        return () => cancelAnimationFrame(raf);
    }, [spectators]);

    return (
        <canvas
            ref={canvasRef}
            width={640}
            height={320}
            className="w-full h-full object-cover block"
        />
    );
};

const TournamentArenaEntryModal: React.FC<Props> = ({
    tournament,
    character,
    onEnterBattle,
    onBack,
}) => {
    const [cheerTick, setCheerTick] = useState(0);

    useEffect(() => {
        const timer = window.setInterval(() => {
            setCheerTick((prev) => prev + 1);
        }, 2600);
        return () => window.clearInterval(timer);
    }, []);

    const roundLabel = getRoundName(tournament.currentRound);
    const opponentName = tournament.opponentName || '미정';
    const playerName = character?.name || '나';

    const playerSpriteUrl = useMemo(() => {
        if (!character) return '';
        return resolveEntityRpgSprite(character).url;
    }, [character]);

    const cheerBubbles = useMemo<CheerBubble[]>(() => {
        const sides: CheerBubble['side'][] = [
            'top-left',
            'top-right',
            'mid-left',
            'mid-right',
            'bottom-left',
            'bottom-right',
        ];
        const colors = [
            'border-blue-400/60 text-blue-100 bg-blue-950/90',
            'border-amber-400/60 text-amber-100 bg-amber-950/90',
            'border-emerald-400/60 text-emerald-100 bg-emerald-950/90',
            'border-rose-400/60 text-rose-100 bg-rose-950/90',
            'border-violet-400/60 text-violet-100 bg-violet-950/90',
            'border-cyan-400/60 text-cyan-100 bg-cyan-950/90',
        ];
        return sides.map((side, idx) => ({
            id: idx,
            text: CHEER_POOL[(cheerTick + idx * 2) % CHEER_POOL.length],
            side,
            colorClass: colors[(idx + cheerTick) % colors.length],
            delayMs: idx * 140,
        }));
    }, [cheerTick]);

    return (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/95 backdrop-blur-md p-3 sm:p-4 animate-in fade-in zoom-in-95">
            <div className="bg-[#0b1120] border border-amber-500/80 w-full max-w-2xl rounded-2xl shadow-[0_0_60px_rgba(245,158,11,0.25)] overflow-hidden flex flex-col max-h-[92vh]">
                {/* 아나운서 배너 */}
                <div className="bg-gradient-to-r from-amber-950/80 via-[#161e35] to-red-950/70 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-amber-500/40 shrink-0">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 text-xs font-bold">
                            <Megaphone size={13} className="animate-pulse" />
                            <span>장내 아나운서</span>
                        </div>
                        <div className="inline-flex items-center gap-1.5 text-xs text-amber-200/80 font-medium">
                            <Trophy size={14} className="text-amber-400" />
                            <span>관중석 만석 · 환호성 고조</span>
                        </div>
                    </div>
                    <h2 className="text-base sm:text-xl font-extrabold text-white tracking-tight flex flex-wrap items-center gap-1.5">
                        <span className="text-amber-300">{tournament.name}</span>
                        <span className="text-slate-500">·</span>
                        <span className="text-rose-300">{roundLabel}</span>
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-300 mt-1 flex items-center gap-1.5">
                        <Volume2 size={14} className="text-amber-400 shrink-0" />
                        <span>
                            &ldquo;양 선수 게이트를 통과해 중앙 링으로 입장합니다! 승부를 겨룰{' '}
                            <strong className="text-blue-300">{playerName}</strong> 선수와{' '}
                            <strong className="text-red-300">{opponentName}</strong> 선수!&rdquo;
                        </span>
                    </p>
                </div>

                {/* 토너먼트장 스테이지 (원형 링 + 양쪽 게이트 + 관중 + 대치 연출) */}
                <div className="p-4 sm:p-5 space-y-4 overflow-y-auto custom-scrollbar flex-1">
                    <div className="relative w-full aspect-[2/1] min-h-[230px] rounded-xl overflow-hidden border border-amber-500/35 shadow-inner bg-[#050811]">
                        <ArenaStageCanvas />

                        {/* 관중 환호 말풍선 오버레이 */}
                        {cheerBubbles.map((bubble) => (
                            <div
                                key={`${bubble.id}-${cheerTick}`}
                                style={{ animationDelay: `${bubble.delayMs}ms` }}
                                className={`absolute ${BUBBLE_POSITIONS[bubble.side]} z-10 pointer-events-none px-2.5 py-1 rounded-full border text-[10px] sm:text-xs font-bold shadow-lg backdrop-blur-sm animate-bounce ${bubble.colorClass}`}
                            >
                                {bubble.text}
                            </div>
                        ))}

                        {/* 선수 입장 대치 오버레이 */}
                        <div className="absolute inset-0 z-20 flex items-center justify-between px-6 sm:px-14 pointer-events-none">
                            {/* 플레이어 (왼쪽 게이트 입장) */}
                            <div className="flex flex-col items-center animate-in slide-in-from-left-8 duration-700">
                                <div className="relative flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-blue-950/80 border-2 border-blue-400 shadow-[0_0_24px_rgba(59,130,246,0.55)] overflow-hidden">
                                    {playerSpriteUrl ? (
                                        <SpriteSheetPreview
                                            url={playerSpriteUrl}
                                            size={64}
                                            showDirections={false}
                                        />
                                    ) : (
                                        <Users className="text-blue-300" size={30} />
                                    )}
                                </div>
                                <div className="mt-2 px-2.5 py-0.5 rounded-md bg-blue-950/90 border border-blue-400/50 text-center">
                                    <span className="text-[10px] text-blue-300 block leading-none mb-0.5">
                                        BLUE GATE
                                    </span>
                                    <span className="text-xs sm:text-sm font-bold text-white truncate max-w-[100px] block">
                                        {playerName}
                                    </span>
                                </div>
                            </div>

                            {/* 중앙 VS 충돌 */}
                            <div className="flex flex-col items-center justify-center">
                                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br from-amber-500/30 to-red-600/30 border border-amber-400/70 flex items-center justify-center shadow-[0_0_25px_rgba(245,158,11,0.45)] animate-pulse">
                                    <Sword className="text-amber-300" size={26} />
                                </div>
                                <span className="mt-1 text-xs sm:text-sm font-black tracking-widest text-amber-300 drop-shadow">
                                    VS
                                </span>
                            </div>

                            {/* 상대 (오른쪽 게이트 입장) */}
                            <div className="flex flex-col items-center animate-in slide-in-from-right-8 duration-700">
                                <div className="relative flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-red-950/80 border-2 border-red-400 shadow-[0_0_24px_rgba(248,113,113,0.55)]">
                                    <Users className="text-red-300" size={30} />
                                    <Sparkles
                                        size={14}
                                        className="absolute -top-1 -right-1 text-red-300 animate-ping"
                                    />
                                </div>
                                <div className="mt-2 px-2.5 py-0.5 rounded-md bg-red-950/90 border border-red-400/50 text-center">
                                    <span className="text-[10px] text-red-300 block leading-none mb-0.5">
                                        RED GATE
                                    </span>
                                    <span className="text-xs sm:text-sm font-bold text-white truncate max-w-[105px] block">
                                        {opponentName}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* 경기장 안내 바 */}
                    <div className="bg-[#070b16] border border-white/10 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                        <span>
                            경기장: <strong className="text-amber-300">중앙 원형 토너먼트 링</strong>
                        </span>
                        <span>
                            라운드: <strong className="text-white">{roundLabel}</strong>
                        </span>
                        <span>
                            도전자: <strong className="text-red-300">{opponentName}</strong>
                        </span>
                    </div>

                    {/* 하단 버튼 */}
                    <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                        <button
                            type="button"
                            onClick={onBack}
                            className="sm:w-48 py-3 px-4 bg-[#16203a] hover:bg-slate-700 text-slate-200 font-bold rounded-xl border border-white/10 flex items-center justify-center gap-2 transition-colors text-sm"
                        >
                            <ArrowLeft size={16} />
                            <span>대진표로 돌아가기</span>
                        </button>
                        <button
                            type="button"
                            onClick={onEnterBattle}
                            className="flex-1 py-3.5 px-5 bg-gradient-to-r from-red-700 via-amber-600 to-red-700 hover:from-red-600 hover:via-amber-500 hover:to-red-600 text-white font-extrabold rounded-xl shadow-[0_0_24px_rgba(239,68,68,0.35)] flex items-center justify-center gap-2 transition-all transform active:scale-95 text-sm sm:text-base"
                        >
                            <span>⚔️ 경기장 입장 및 대결 시작!</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TournamentArenaEntryModal;
