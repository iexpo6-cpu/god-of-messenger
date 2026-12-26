import { dashBoost, dashInput, drawWithDash } from '../services/canvasDash';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GitBranch, LogOut } from 'lucide-react';
import { Character, TournamentPostMatchData } from '../types';
import { DIRECTION_ROW_MAP, SpriteDirection, getCachedRpgSpriteImage, resolveEntityRpgSprite } from '../services/rpgSpriteManifest';
import { buildAftermathFriends, getOpponentAftermathLines } from '../services/tournamentAftermathService';
import {
    GRAND_ARENA_KEY,
    TRANSCENDENT_ARENA_KEY,
    buildTournamentCrowdCast,
    buildTournamentTopSeats,
    drawCrowd,
    drawTournamentTopBackdrop,
    getTournamentTopRect,
    resolveTournamentOpponentSprite
} from '../utils/tournamentArenaView';
import TournamentBracketBoard from './TournamentBracketBoard';
import { UnifiedCanvasDpad } from './UnifiedCanvasDpad';
import SpriteSheetPreview from './sprite/SpriteSheetPreview';

interface Props {
    character: Character;
    data: TournamentPostMatchData;
    /** 상대와 이야기한다. 대사와 호감도 변화를 돌려준다 (한 번만 호출) */
    onTalkOpponent: () => { quote: string; result?: string };
    /** 원래 아는 상대라면 그 사람만의 말 */
    knownLines?: { shout: string; greet: string };
    onLeave: () => void;
}

interface Actor {
    key: string;
    name: string;
    title: string;
    url: string;
    shout: string;
    lines: string[];
    x: number;
    y: number;
    tx: number;
    ty: number;
    dir: SpriteDirection;
    delay: number;
    talked: boolean;
}

interface DialogState {
    actor: Actor;
    lines: string[];
    page: number;
    result?: string;
}

const W = 1536;
const H = 1056;
const CX = W / 2;
/** 경기가 끝난 자리: 위쪽 관중석이 함께 보이는 곳 */
const START_Y = 330;
const SIZE = 78;
const SPEED = 235;
const RUN_SPEED = 430;
const TALK_RANGE = 105;
/** 친구들이 둘러서는 자리 (플레이어 기준) */
const SPOTS: Array<[number, number]> = [[-120, 40], [120, 40], [-70, 125], [70, 125], [-205, -25], [205, -25], [0, 175], [-200, 120]];
const TOSS_MS = 3600;
const CONFETTI = ['#e5484d', '#f5b83d', '#3f8fd6', '#46a758', '#f2f0e9', '#c75bb0'];
const FONT = '"Pretendard", "Noto Sans KR", sans-serif';

const dirOf = (dx: number, dy: number): SpriteDirection =>
    Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';

const KEY_VECTOR: Record<string, [number, number]> = {
    ArrowUp: [0, -1], KeyW: [0, -1],
    ArrowDown: [0, 1], KeyS: [0, 1],
    ArrowLeft: [-1, 0], KeyA: [-1, 0],
    ArrowRight: [1, 0], KeyD: [1, 0]
};

const drawActor = (ctx: CanvasRenderingContext2D, url: string, x: number, y: number, dir: SpriteDirection, walking: boolean, now: number, lift = 0) => {
    ctx.fillStyle = `rgba(40, 26, 10, ${0.34 - Math.min(0.2, lift / 700)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, SIZE * 0.27, SIZE * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    const img = getCachedRpgSpriteImage(url);
    if (!img) return;
    const col = walking ? [0, 1, 2, 1][Math.floor(now / 130) % 4] : 1;
    const fw = img.width / 3;
    const fh = img.height / 4;
    ctx.drawImage(img, col * fw, DIRECTION_ROW_MAP[dir] * fh, fw, fh, x - SIZE / 2, y - SIZE * 0.93 - lift, SIZE, SIZE);
};

const drawBubble = (ctx: CanvasRenderingContext2D, x: number, y: number, text: string) => {
    ctx.font = `700 17px ${FONT}`;
    const w = ctx.measureText(text).width + 22;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#2a2430';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 32, w, 29, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2a2430';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y - 17);
};

const drawName = (ctx: CanvasRenderingContext2D, x: number, y: number, text: string, color: string) => {
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(25, 18, 10, 0.85)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
};

/** 경기 직후의 토너먼트장. 걸어 다니며 상대 선수와 달려온 친구들에게 말을 걸 수 있다 */
const TournamentAftermathCanvas: React.FC<Props> = ({ character, data, onTalkOpponent, knownLines, onLeave }) => {
    const outcome = data.outcome || 'win';
    const [tournamentKey, tree] =
        data.tournamentType === 'transcendent'
            ? [TRANSCENDENT_ARENA_KEY, character.transcendentArenaState?.tree]
            : data.tournamentType === 'arena'
              ? [GRAND_ARENA_KEY, character.mercenaryData?.arenaState?.tree]
              : [character.schoolData?.currentTournament?.key, character.schoolData?.currentTournament?.tree];
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const dpadDirRef = useRef<SpriteDirection | null>(null);
    const dpadVectorRef = useRef({ vx: 0, vy: 0 });
    const keysRef = useRef(new Set<string>());
    const viewRef = useRef({ scale: 1, ox: 0, oy: 0 });

    // 장면을 여는 순간의 캐릭터로 고정한다 (대사와 자리가 중간에 바뀌지 않게)
    const [scene] = useState(() => {
        const opp = knownLines || getOpponentAftermathLines(data);
        const oppX = outcome === 'champion' ? CX - 250 : CX; // 우승 때는 헹가래 자리를 비켜 선다
        const opponent: Actor = {
            key: 'opponent',
            name: data.opponent.name.replace(/\[.*?\]/g, '').trim(),
            title: `${data.roundLabel} 상대 · Lv.${data.opponent.level.toLocaleString()}`,
            url: resolveTournamentOpponentSprite(data.opponent.name, character),
            shout: opp.shout,
            lines: [opp.greet],
            x: oppX, y: START_Y - 135, tx: oppX, ty: START_Y - 135,
            dir: 'down', delay: 0, talked: false
        };
        const friends: Actor[] = buildAftermathFriends(character, data).slice(0, SPOTS.length).map((f, i) => ({
            key: f.key, name: f.name, title: f.title, url: f.spriteUrl, shout: f.shout, lines: f.lines,
            x: CX + (i % 2 ? 34 : -34), y: H + 190,
            tx: CX + SPOTS[i][0], ty: START_Y + SPOTS[i][1],
            dir: 'up', delay: 700 + i * 260, talked: false
        }));
        return {
            actors: [opponent, ...friends],
            player: { x: CX, y: START_Y, dir: 'up' as SpriteDirection, walking: false },
            playerUrl: resolveEntityRpgSprite(character as any).url,
            seats: buildTournamentTopSeats(W, H, buildTournamentCrowdCast(character, tournamentKey), tournamentKey),
            rect: getTournamentTopRect(W, H, tournamentKey),
            confetti: Array.from({ length: outcome === 'champion' ? 110 : 0 }, (_, i) => ({
                x: Math.random(),
                y: Math.random(),
                v: 0.07 + Math.random() * 0.09,
                s: 6 + Math.random() * 6,
                p: Math.random() * 6.28,
                c: CONFETTI[i % CONFETTI.length]
            }))
        };
    });

    const [near, setNear] = useState<string | null>(null);
    const [dialog, setDialog] = useState<DialogState | null>(null);
    const [introVisible, setIntroVisible] = useState(true);
    const nearRef = useRef<string | null>(null);
    const [boardOpen, setBoardOpen] = useState(false);
    const boardRef = useRef(boardOpen);
    boardRef.current = boardOpen;
    const dialogRef = useRef(dialog);
    dialogRef.current = dialog;
    const talkRef = useRef(onTalkOpponent);
    talkRef.current = onTalkOpponent;
    const leaveRef = useRef(onLeave);
    leaveRef.current = onLeave;

    useEffect(() => {
        const timer = window.setTimeout(() => setIntroVisible(false), outcome === 'champion' ? 5200 : 2600);
        return () => window.clearTimeout(timer);
    }, [outcome]);

    const talkTo = useCallback((key: string) => {
        const actor = scene.actors.find(a => a.key === key);
        if (!actor) return;
        actor.dir = dirOf(scene.player.x - actor.x, scene.player.y - actor.y);
        scene.player.dir = dirOf(actor.x - scene.player.x, actor.y - scene.player.y);
        if (key === 'opponent' && !actor.talked) {
            const res = talkRef.current();
            setDialog({ actor, lines: [...actor.lines, res.quote], page: 0, result: res.result });
            actor.lines = [res.quote]; // 다시 말을 걸면 마지막 말만 한다
        } else {
            setDialog({ actor, lines: actor.lines, page: 0 });
        }
        actor.talked = true;
    }, [scene]);

    const interact = useCallback(() => {
        const d = dialogRef.current;
        if (d) {
            setDialog(d.page + 1 < d.lines.length ? { ...d, page: d.page + 1 } : null);
        } else if (nearRef.current === 'exit') {
            leaveRef.current();
        } else if (nearRef.current) {
            talkTo(nearRef.current);
        }
    }, [talkTo]);

    // 키 입력은 이 장면이 먼저 받아서 뒤의 화면이 움직이지 않게 한다
    useEffect(() => {
        const down = (e: KeyboardEvent) => {
            const isMove = Boolean(KEY_VECTOR[e.code]);
            const isAct = e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE';
            if (!isMove && !isAct) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            if (boardRef.current) return;
            if (isMove) keysRef.current.add(e.code);
            else if (!e.repeat) interact();
        };
        const up = (e: KeyboardEvent) => {
            keysRef.current.delete(e.code);
        };
        const clear = () => keysRef.current.clear();
        window.addEventListener('keydown', down, true);
        window.addEventListener('keyup', up, true);
        window.addEventListener('blur', clear);
        return () => {
            window.removeEventListener('keydown', down, true);
            window.removeEventListener('keyup', up, true);
            window.removeEventListener('blur', clear);
        };
    }, [interact]);

    useEffect(() => {
        let raf = 0;
        let last = performance.now();
        const start = last;
        const { actors, player, rect } = scene;
        const hasFriends = actors.length > 1;
        const tossAt = start + Math.max(...actors.map(a => a.delay)) + 2300;

        const render = (now: number) => {
            raf = requestAnimationFrame(render);
            const canvas = canvasRef.current;
            const box = boxRef.current;
            const ctx = canvas?.getContext('2d');
            if (!canvas || !box || !ctx) return;
            const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
            last = now;
            const t = now - start;
            const talking = Boolean(dialogRef.current);

            // 우승하면 친구들이 모인 뒤 헹가래를 친다
            const tossT = outcome === 'champion' && hasFriends ? now - tossAt : -1;
            const tossing = tossT >= 0 && tossT < TOSS_MS;
            const waiting = outcome === 'champion' && hasFriends && now < tossAt + TOSS_MS;
            const lift = tossing ? Math.abs(Math.sin((tossT / TOSS_MS) * Math.PI * 3)) * 130 : 0;

            // 플레이어 이동
            let vx = 0;
            let vy = 0;
            if (!talking && !waiting) {
                keysRef.current.forEach(k => {
                    vx += KEY_VECTOR[k][0];
                    vy += KEY_VECTOR[k][1];
                });
                if (!vx && !vy) ({ vx, vy } = dpadVectorRef.current);
            }
            if (!talking && !waiting) ({ vx, vy } = dashInput(vx, vy));
            const len = Math.hypot(vx, vy);
            player.walking = len > 0.1;
            if (player.walking) {
                vx /= Math.max(1, len);
                vy /= Math.max(1, len);
                player.dir = dirOf(vx, vy);
                const free = (x: number, y: number) => {
                    const onFloor = x > 34 && x < W - 34 && y > 44 && y < H - 8;
                    const onGate = Math.abs(x - CX) < 62 && y >= H - 60 && y < H + 170;
                    if (!onFloor && !onGate) return false;
                    // 사람과 겹치지 않게 하되, 이미 겹쳤다면 멀어지는 쪽으로는 움직일 수 있다
                    return !actors.some(a => {
                        const d = Math.hypot(a.x - x, a.y - y);
                        return t >= a.delay && d < 58 && d < Math.hypot(a.x - player.x, a.y - player.y);
                    });
                };
                const nx = player.x + vx * SPEED * dashBoost() * dt;
                const ny = player.y + vy * SPEED * dashBoost() * dt;
                if (free(nx, player.y)) player.x = nx;
                if (free(player.x, ny)) player.y = ny;
            }

            // 친구들이 달려온다
            const moving = new Set<string>();
            actors.forEach(a => {
                if (t < a.delay) return;
                const dx = a.tx - a.x;
                const dy = a.ty - a.y;
                const dist = Math.hypot(dx, dy);
                if (dist === 0) return;
                const step = (outcome === 'defeat' ? SPEED * 1.2 : RUN_SPEED) * dt;
                if (step >= dist) {
                    a.x = a.tx;
                    a.y = a.ty;
                    a.dir = dirOf(player.x - a.x, player.y - a.y);
                    return;
                }
                a.x += (dx / dist) * step;
                a.y += (dy / dist) * step;
                a.dir = dirOf(dx, dy);
                moving.add(a.key);
            });

            // 말을 걸 수 있는 가장 가까운 사람
            let found: string | null = null;
            if (!waiting) {
                let best = TALK_RANGE;
                actors.forEach(a => {
                    const d = Math.hypot(a.x - player.x, a.y - player.y);
                    if (d < best && t >= a.delay && !moving.has(a.key)) {
                        best = d;
                        found = a.key;
                    }
                });
                if (!found && player.y > H + 70) found = 'exit';
            }
            if (found !== nearRef.current) {
                nearRef.current = found;
                setNear(found);
            }

            // 화면 크기와 카메라
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            const cw = box.clientWidth;
            const ch = box.clientHeight;
            if (cw < 2 || ch < 2) return;
            if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
                canvas.width = Math.round(cw * dpr);
                canvas.height = Math.round(ch * dpr);
            }
            const scale = Math.max(cw / rect.w, ch / rect.h, Math.min(1.25, Math.max(cw / 1450, ch / 900)));
            const halfW = cw / scale / 2;
            const halfH = ch / scale / 2;
            const camX = Math.max(rect.x + halfW, Math.min(rect.x + rect.w - halfW, player.x));
            const camY = Math.max(rect.y + halfH, Math.min(rect.y + rect.h - halfH, player.y - 75));
            const ox = cw / 2 - camX * scale;
            const oy = ch / 2 - camY * scale;
            viewRef.current = { scale, ox, oy };
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.fillStyle = '#2b2620';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.setTransform(scale * dpr, 0, 0, scale * dpr, ox * dpr, oy * dpr);

            if (!drawTournamentTopBackdrop(ctx, W, H, tournamentKey)) {
                ctx.fillStyle = '#c8ad80';
                ctx.fillRect(0, 0, W, H);
            }
            const excite = outcome === 'champion' ? 1 : outcome === 'win' ? Math.max(0.2, 1 - t / 6000) : 0;
            drawCrowd(ctx, scene.seats, now, excite, { x0: camX - halfW, x1: camX + halfW, y0: camY - halfH, y1: camY + halfH });

            const drawables: Array<{ y: number; draw: () => void }> = actors
                .filter(a => t >= a.delay)
                .map(a => ({
                    y: a.y,
                    draw: () => {
                        const run = moving.has(a.key);
                        const jumps = a.key !== 'opponent' && !run && outcome !== 'defeat' && !talking && (tossing || Math.sin(now * 0.0021 + a.tx) > 0.55);
                        const hop = jumps ? Math.abs(Math.sin(now * 0.011 + a.tx)) * 13 : 0;
                        drawActor(ctx, a.url, a.x, a.y, a.dir, run, now, hop);
                    }
                }));
            drawables.push({
                y: player.y,
                draw: () => drawWithDash(ctx, player.x, player.y, () => drawActor(ctx, scene.playerUrl, player.x, player.y, tossing ? 'down' : player.dir, player.walking, now, lift))
            });
            drawables.sort((a, b) => a.y - b.y).forEach(d => d.draw());

            const ready = actors.filter(a => t >= a.delay && !moving.has(a.key));
            ready.forEach(a => drawName(ctx, a.x, a.y + 20, a.name, a.key === 'opponent' ? '#ffb4a6' : '#ffffff'));

            if (!talking) {
                // 번갈아 외치는 말풍선
                if (tossing) {
                    ready.filter(a => a.key !== 'opponent').slice(0, 4).forEach(a => drawBubble(ctx, a.x, a.y - SIZE - 8, '만세!'));
                } else if (ready.length > 0 && now % 1900 < 1600) {
                    const beat = Math.floor(now / 1900);
                    const pair = new Set([ready[beat % ready.length], ready[(beat + Math.ceil(ready.length / 2)) % ready.length]]);
                    pair.forEach(a => drawBubble(ctx, a.x, a.y - SIZE - 8, a.shout));
                }
                const target = actors.find(a => a.key === nearRef.current);
                if (target) {
                    ctx.strokeStyle = '#ffcf5a';
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.ellipse(target.x, target.y, SIZE * 0.36, SIZE * 0.15, 0, 0, Math.PI * 2);
                    ctx.stroke();
                }
            }

            scene.confetti.forEach(c => {
                const y = ((c.y + (t / 1000) * c.v) % 1.08) * ch - 12;
                const x = c.x * cw + Math.sin(now * 0.0016 + c.p) * 22;
                const a = now * 0.003 + c.p;
                ctx.setTransform(Math.cos(a) * dpr, Math.sin(a) * dpr, -Math.sin(a) * dpr, Math.cos(a) * dpr, x * dpr, y * dpr);
                ctx.fillStyle = c.c;
                ctx.fillRect(-c.s / 2, -c.s * 0.3, c.s, c.s * 0.6 * Math.abs(Math.cos(now * 0.006 + c.p)) + 1);
            });
        };
        raf = requestAnimationFrame(render);
        return () => cancelAnimationFrame(raf);
    }, [scene, outcome, tournamentKey]);

    const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (dialog) {
            interact();
            return;
        }
        const box = e.currentTarget.getBoundingClientRect();
        const { scale, ox, oy } = viewRef.current;
        const x = (e.clientX - box.left - ox) / scale;
        const y = (e.clientY - box.top - oy) / scale;
        const hit = scene.actors.find(a => Math.abs(a.x - x) < 36 && y > a.y - SIZE && y < a.y + 24 && a.x === a.tx && a.y === a.ty);
        if (hit) talkTo(hit.key);
    };

    const nearActor = near && near !== 'exit' ? scene.actors.find(a => a.key === near) : undefined;
    const isLastPage = Boolean(dialog && dialog.page === dialog.lines.length - 1);
    const outline = (px: number): React.CSSProperties => ({ WebkitTextStroke: `${px}px #2a1d10`, paintOrder: 'stroke fill' });

    return (
        <div ref={boxRef} className="fixed inset-0 z-[160] overflow-hidden bg-[#2b2620] select-none animate-in fade-in duration-500">
            <canvas ref={canvasRef} onClick={handleCanvasClick} className="absolute inset-0 w-full h-full" />

            <div className="absolute top-3 left-3 px-3 py-2 rounded-md bg-[#1b1714]/85 pointer-events-none">
                <div className="text-[11px] sm:text-xs text-[#d8c9a8]">{data.tournamentName}</div>
                <div className={`text-base sm:text-lg font-black leading-tight ${outcome === 'defeat' ? 'text-[#c9d3df]' : 'text-[#ffcf5a]'}`}>
                    {outcome === 'champion' ? '최종 우승' : `${data.roundLabel} ${outcome === 'win' ? '승리' : '패배'}`}
                </div>
            </div>
            <div className="absolute top-3 right-3 flex gap-2">
                {tree && (
                    <button
                        type="button"
                        onClick={() => setBoardOpen(true)}
                        className="px-3 py-2.5 rounded-md bg-[#1b1714]/85 hover:bg-[#332c26] text-[#e9dcc0] text-sm font-bold flex items-center gap-1.5"
                    >
                        <GitBranch size={15} />
                        대진표
                    </button>
                )}
                <button
                    type="button"
                    onClick={onLeave}
                    className="px-3 py-2.5 rounded-md bg-[#1b1714]/85 hover:bg-[#332c26] text-[#e9dcc0] text-sm font-bold flex items-center gap-1.5"
                >
                    <LogOut size={15} />
                    나가기
                </button>
            </div>

            {introVisible && !dialog && (
                <div className="absolute inset-x-0 top-[5%] text-center pointer-events-none animate-in fade-in zoom-in-95 duration-500">
                    <div
                        className={`font-black leading-none ${outcome === 'champion' ? 'text-7xl sm:text-9xl text-[#ffcf5a]' : outcome === 'win' ? 'text-5xl sm:text-7xl text-white' : 'text-5xl sm:text-7xl text-[#c9d3df]'}`}
                        style={outline(8)}
                    >
                        {outcome === 'champion' ? '우승' : outcome === 'win' ? '승리' : '패배'}
                    </div>
                    {outcome === 'champion' && (
                        <div className="mt-3 text-lg sm:text-2xl font-bold text-white" style={outline(5)}>
                            {data.tournamentName} 우승자 {character.name}
                        </div>
                    )}
                </div>
            )}

            {!dialog && near && (
                <button
                    type="button"
                    onClick={interact}
                    className="absolute bottom-6 right-4 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 px-5 py-3 rounded-md bg-[#b23a2b] hover:bg-[#c94636] text-white text-sm sm:text-base font-bold"
                >
                    {nearActor ? `${nearActor.name}에게 말 걸기` : '경기장 나가기'}
                    <span className="hidden sm:inline ml-2 text-xs font-medium text-white/75">Space</span>
                </button>
            )}

            {!dialog && <UnifiedCanvasDpad dpadDirRef={dpadDirRef} dpadVectorRef={dpadVectorRef} onInteract={interact} />}

            {boardOpen && (
                <TournamentBracketBoard
                    character={character}
                    title={data.tournamentName}
                    status={outcome === 'champion' ? '최종 우승' : `${data.roundLabel} ${outcome === 'win' ? '승리' : '패배'}`}
                    tree={tree}
                    onClose={() => setBoardOpen(false)}
                    zIndexClassName="z-[170]"
                />
            )}

            {dialog && (
                <button
                    type="button"
                    onClick={interact}
                    className="absolute inset-x-2 sm:inset-x-6 lg:mx-auto lg:max-w-4xl bottom-3 sm:bottom-6 text-left rounded-lg border-2 border-[#8a7148] bg-[#f6ecd6] p-3 sm:p-5 flex gap-3 sm:gap-5"
                >
                    <span className="shrink-0 w-[84px] h-[84px] rounded-md bg-[#dcc9a0] flex items-center justify-center overflow-hidden">
                        <SpriteSheetPreview url={dialog.actor.url} size={80} showDirections={false} />
                    </span>
                    <span className="min-w-0 flex-1 block">
                        <span className="flex items-baseline gap-2 flex-wrap">
                            <span className="text-base sm:text-lg font-black text-[#3a2a16]">{dialog.actor.name}</span>
                            <span className="text-xs sm:text-sm text-[#7d6540]">{dialog.actor.title}</span>
                        </span>
                        <span className="block mt-1.5 text-sm sm:text-lg leading-relaxed text-[#2c2114] break-keep">{dialog.lines[dialog.page]}</span>
                        <span className="mt-2 flex items-center justify-between gap-3 text-xs sm:text-sm font-bold">
                            <span className="text-[#9a3b25]">{isLastPage ? dialog.result : ''}</span>
                            <span className="text-[#7d6540] shrink-0">{isLastPage ? '닫기' : '다음'}</span>
                        </span>
                    </span>
                </button>
            )}
        </div>
    );
};

export default TournamentAftermathCanvas;
