import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, X, ZoomIn } from 'lucide-react';
import { Character, TournamentBracketTree, TournamentEntrant } from '../types';
import { DIRECTION_ROW_MAP, getCachedRpgSpriteImage, resolveEntityRpgSprite } from '../services/rpgSpriteManifest';
import { getBracketChampion, roundName } from '../services/tournamentBracketService';
import { GRAND_ARENA_KEY, TRANSCENDENT_ARENA_KEY, resolveEntrantSprite } from '../utils/tournamentArenaView';
import TournamentSpectate, { SpectateMatch } from './TournamentSpectate';

interface Props {
    character: Character;
    title: string;
    /** 제목 옆에 크게 보이는 지금 상황 (예: 8강, 최종 우승) */
    status: string;
    tree?: TournamentBracketTree;
    footer?: React.ReactNode;
    onClose: () => void;
    zIndexClassName?: string;
}

const FONT = '"Pretendard", "Noto Sans KR", sans-serif';
const PAD = 22;
const HEAD = 46;
const LEAF_W = 136;
const NODE_W = 104;
const NODE_H = 30;
const GAP = 22;
const CENTER_W = 190;
const INK = '#4a3418';
const SCROLLBAR: React.CSSProperties = { scrollbarColor: '#b8985c #ead9b0' };
const NAME_COLOR: Partial<Record<TournamentEntrant['kind'], string>> = { companion: '#2f6b57', rival: '#5a3f86', clone: '#31405f' };

const PLATE: Record<TournamentEntrant['kind'], { fill: string; text: string }> = {
    player: { fill: '#b23a2b', text: '#fff6e4' },
    companion: { fill: '#2f6b57', text: '#f1fbf2' },
    rival: { fill: '#5a3f86', text: '#f6efff' },
    classmate: { fill: '#f9efd5', text: '#3a2a16' },
    clone: { fill: '#31405f', text: '#eaf1ff' },
    other: { fill: '#e9d9b4', text: '#4a3a22' }
};
const LEGEND: Array<[TournamentEntrant['kind'], string]> = [['player', '나'], ['companion', '동료'], ['rival', '라이벌'], ['classmate', '반 친구'], ['clone', '지난 시즌의 나']];

const fitText = (ctx: CanvasRenderingContext2D, text: string, max: number): string => {
    if (ctx.measureText(text).width <= max) return text;
    let t = text;
    while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
    return `${t}…`;
};

/** 캐릭터 시트에서 정면 얼굴 부분만 그린다. 아직 못 불러왔으면 false */
const drawFace = (ctx: CanvasRenderingContext2D, url: string, x: number, y: number, size: number): boolean => {
    const img = getCachedRpgSpriteImage(url);
    if (!img) return false;
    const fw = img.width / 3;
    const fh = img.height / 4;
    ctx.drawImage(img, fw * 1.17, DIRECTION_ROW_MAP.down * fh + fh * 0.03, fw * 0.66, fh * 0.6, x, y, size, size * 0.91 * (fh / fw));
    return true;
};

const SpriteFigure: React.FC<{ url: string; size: number; faded?: boolean }> = ({ url, size, faded }) => {
    const ref = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        let timer = 0;
        const draw = () => {
            const ctx = ref.current?.getContext('2d');
            const img = getCachedRpgSpriteImage(url);
            if (!ctx) return;
            if (!img) {
                timer = window.setTimeout(draw, 120);
                return;
            }
            ctx.clearRect(0, 0, 96, 96);
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(img, img.width / 3, DIRECTION_ROW_MAP.down * (img.height / 4), img.width / 3, img.height / 4, 0, 0, 96, 96);
        };
        draw();
        return () => window.clearTimeout(timer);
    }, [url]);
    return <canvas ref={ref} width={96} height={96} style={{ width: size, height: size }} className={faded ? 'grayscale opacity-60' : ''} />;
};

interface NodePos {
    x: number;
    y: number;
    w: number;
}

/** 양쪽에서 가운데 결승으로 모이는 대진표의 칸 위치 */
const buildLayout = (size: number) => {
    const half = size / 2;
    const step = size >= 64 ? 33 : size >= 32 ? 38 : 46;
    const sideRounds = Math.log2(half) + 1;
    const sideW = LEAF_W + (sideRounds - 1) * (NODE_W + GAP);
    const width = PAD * 2 + sideW * 2 + CENTER_W;
    const height = HEAD + half * step + PAD;
    const pos: NodePos[][] = [];
    for (let r = 0; r < sideRounds; r++) {
        const perSide = half / 2 ** r;
        const w = r === 0 ? LEAF_W : NODE_W;
        const inset = r === 0 ? 0 : LEAF_W + GAP + (r - 1) * (NODE_W + GAP);
        pos.push(
            Array.from({ length: perSide * 2 }, (_, i) => {
                const right = i >= perSide;
                const row = right ? i - perSide : i;
                return {
                    x: right ? width - PAD - inset - w : PAD + inset,
                    y: HEAD + (row + 0.5) * step * 2 ** r,
                    w
                };
            })
        );
    }
    return { width, height, pos, sideRounds };
};

const drawBracket = (ctx: CanvasRenderingContext2D, tree: TournamentBracketTree, urls: string[], layout: ReturnType<typeof buildLayout>): boolean => {
    const { width, height, pos, sideRounds } = layout;
    const size = tree.rounds[0].length;
    let ready = true;
    ctx.clearRect(0, 0, width, height);
    ctx.textBaseline = 'middle';

    // 라운드 이름
    const live = tree.rounds.length - 1;
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'center';
    pos.forEach((list, r) => {
        const label = r === sideRounds - 1 ? '결승' : `${size / 2 ** r}강`;
        [list[0], list[list.length - 1]].forEach(p => {
            ctx.fillStyle = r === live ? '#b23a2b' : '#8b7449';
            ctx.fillText(label, p.x + p.w / 2, 22);
        });
    });

    // 이긴 선수가 올라간 길
    const link = (from: NodePos, to: { x: number; y: number }, right: boolean, won: boolean, mine: boolean) => {
        const x0 = right ? from.x : from.x + from.w;
        const mid = (x0 + to.x) / 2;
        ctx.strokeStyle = mine ? '#b23a2b' : won ? INK : 'rgba(74, 52, 24, 0.28)';
        ctx.lineWidth = mine ? 4 : won ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.moveTo(x0, from.y);
        ctx.lineTo(mid, from.y);
        ctx.lineTo(mid, to.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
    };
    const links: Array<{ z: number; run: () => void }> = [];
    for (let r = 0; r < sideRounds - 1; r++) {
        pos[r].forEach((p, i) => {
            const target = pos[r + 1][i >> 1];
            const right = i >= pos[r].length / 2;
            const id = tree.rounds[r]?.[i];
            const won = id !== undefined && tree.rounds[r + 1]?.[i >> 1] === id;
            const mine = won && tree.entrants[id].kind === 'player';
            links.push({ z: mine ? 2 : won ? 1 : 0, run: () => link(p, { x: right ? target.x + target.w : target.x, y: target.y }, right, won, mine) });
        });
    }
    links.sort((a, b) => a.z - b.z).forEach(l => l.run());

    // 선수 이름표
    pos.forEach((list, r) => {
        list.forEach((p, i) => {
            const id = tree.rounds[r]?.[i];
            const y = p.y - NODE_H / 2;
            ctx.beginPath();
            ctx.roundRect(p.x, y, p.w, NODE_H, 4);
            if (id === undefined) {
                ctx.fillStyle = 'rgba(120, 92, 48, 0.1)';
                ctx.fill();
                ctx.setLineDash([4, 4]);
                ctx.strokeStyle = 'rgba(74, 52, 24, 0.35)';
                ctx.lineWidth = 1.2;
                ctx.stroke();
                ctx.setLineDash([]);
                return;
            }
            const e = tree.entrants[id];
            const lost = tree.rounds[r + 1] !== undefined && tree.rounds[r + 1][i >> 1] !== id;
            ctx.save();
            if (lost) ctx.globalAlpha = 0.45;
            ctx.fillStyle = PLATE[e.kind].fill;
            ctx.fill();
            ctx.strokeStyle = INK;
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.save();
            ctx.beginPath();
            ctx.rect(p.x + 2, y - 5, 32, NODE_H + 4);
            ctx.clip();
            ready = drawFace(ctx, urls[id], p.x + 2, y - 4, 32) && ready;
            ctx.restore();
            ctx.font = `700 14px ${FONT}`;
            ctx.textAlign = 'left';
            ctx.fillStyle = PLATE[e.kind].text;
            ctx.fillText(fitText(ctx, e.name, p.w - 42), p.x + 36, p.y + 1);
            ctx.restore();
        });
    });

    // 가운데 우승 자리
    const cx = width / 2;
    const finalY = pos[sideRounds - 1][0].y;
    const champ = getBracketChampion(tree);
    const finals = pos[sideRounds - 1];
    const finalIds = tree.rounds[sideRounds - 1];
    const champId = tree.rounds[sideRounds]?.[0];
    finals.forEach((p, i) => {
        const won = champId !== undefined && finalIds?.[i] === champId;
        ctx.strokeStyle = won ? '#b23a2b' : 'rgba(74, 52, 24, 0.4)';
        ctx.lineWidth = won ? 4 : 2;
        ctx.beginPath();
        ctx.moveTo(i === 0 ? p.x + p.w : p.x, p.y);
        ctx.lineTo(cx + (i === 0 ? -58 : 58), p.y);
        ctx.stroke();
    });
    ctx.fillStyle = '#8a6a3a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx - 58, finalY - 10, 116, 34, 5);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3d6';
    ctx.font = `800 17px ${FONT}`;
    if (champ && champId !== undefined) {
        const img = getCachedRpgSpriteImage(urls[champId]);
        if (img) {
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(img, img.width / 3, DIRECTION_ROW_MAP.down * (img.height / 4), img.width / 3, img.height / 4, cx - 56, finalY - 114, 112, 112);
            ctx.imageSmoothingEnabled = true;
        } else ready = false;
        ctx.fillText(fitText(ctx, champ.name, 106), cx, finalY + 8);
        ctx.fillStyle = '#b23a2b';
        ctx.font = `900 26px ${FONT}`;
        ctx.fillText('우승', cx, finalY - 130);
    } else {
        ctx.fillText('우승자', cx, finalY + 8);
        ctx.fillStyle = 'rgba(74, 52, 24, 0.5)';
        ctx.font = `900 54px ${FONT}`;
        ctx.fillText('?', cx, finalY - 42);
    }
    return ready;
};

/** 선수가 지금 어디까지 올라갔는지 */
const progressOf = (tree: TournamentBracketTree, id: number): { label: string; out: boolean } => {
    let last = 0;
    tree.rounds.forEach((row, r) => {
        if (row.includes(id)) last = r;
    });
    const remain = tree.entrants.length / 2 ** last;
    if (last === tree.rounds.length - 1) return { label: remain === 1 ? '우승' : `${roundName(remain)} 진출`, out: false };
    return { label: remain === 2 ? '준우승' : `${remain}강 탈락`, out: true };
};

/** 대회 전체의 진행을 보여 주는 대진표 */
const TournamentBracketBoard: React.FC<Props> = ({ character, title, status, tree, footer, onClose, zIndexClassName = 'z-[80]' }) => {
    const scrollRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [box, setBox] = useState({ w: 0, h: 0 });
    const [viewChoice, setViewChoice] = useState<boolean | null>(null);
    // 128명 대회는 첫 라운드가 끝나면 남은 64명부터 그려 글자를 키운다
    const shown = useMemo(() => (tree && tree.rounds[0].length > 64 && tree.rounds.length > 1 ? { ...tree, rounds: tree.rounds.slice(1) } : tree), [tree]);
    const layout = useMemo(() => (shown ? buildLayout(shown.rounds[0].length) : null), [shown]);
    const urls = useMemo(
        () => (tree ? tree.entrants.map(e => (e.kind === 'player' ? resolveEntityRpgSprite(character as any).url : resolveEntrantSprite(e, character))) : []),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [tree]
    );

    useEffect(() => {
        const el = scrollRef.current;
        if (!el) return;
        const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    const fitScale = layout && box.w > 0 ? Math.min(1, box.w / layout.width, box.h / layout.height) : 1;
    const canZoom = fitScale < 0.95;
    // 처음엔 대회 전체를 보여 주되, 글자를 읽을 수 없을 만큼 작아지는 화면에서는 내 자리를 크게 보여 준다
    const wholeView = viewChoice ?? fitScale >= 0.5;
    const scale = wholeView || !canZoom ? fitScale : 1;

    useEffect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx || !shown || !layout) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(layout.width * scale * dpr);
        canvas.height = Math.round(layout.height * scale * dpr);
        let timer = 0;
        let tries = 0;
        const draw = () => {
            ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
            // 캐릭터 그림을 아직 불러오는 중이면 잠시 뒤 다시 그린다
            if (!drawBracket(ctx, shown, urls, layout) && tries++ < 80) timer = window.setTimeout(draw, 150);
        };
        draw();
        return () => window.clearTimeout(timer);
    }, [shown, urls, layout, scale]);

    // 확대해서 볼 때는 내 자리부터 보여 준다
    useEffect(() => {
        const el = scrollRef.current;
        if (!el || !shown || !layout || scale !== 1) return;
        let r = 0;
        shown.rounds.forEach((row, i) => {
            if (row[0] === 0 && i < layout.sideRounds) r = i;
        });
        const p = layout.pos[r][0];
        el.scrollTo({ left: p.x + p.w / 2 - el.clientWidth / 2, top: p.y - el.clientHeight / 2 });
    }, [shown, layout, scale]);

    const known = useMemo(() => {
        if (!tree) return [];
        const order: Record<string, number> = { clone: 0, companion: 0, rival: 1, classmate: 2 };
        return tree.entrants
            .map((e, id) => ({ e, id, ...progressOf(tree, id) }))
            .filter(k => k.e.kind in order)
            .sort((a, b) => Number(a.out) - Number(b.out) || order[a.e.kind] - order[b.e.kind] || b.e.power - a.e.power)
            .filter((k, i) => k.e.kind !== 'classmate' || i < 14);
    }, [tree]);
    const kinds = new Set(tree?.entrants.map(e => e.kind));
    const [watching, setWatching] = useState<SpectateMatch | null>(null);
    // 관전할 경기: 다른 선수끼리 치른 경기를 높은 라운드부터, 같은 라운드에서는 강한 선수가 낀 순서로
    const matches = useMemo(() => {
        if (!tree) return [];
        const out: SpectateMatch[] = [];
        for (let r = tree.rounds.length - 2; r >= 0 && out.length < 6; r--) {
            const row = tree.rounds[r];
            const next = tree.rounds[r + 1];
            const round: SpectateMatch[] = [];
            for (let i = 0; i + 1 < row.length; i += 2) {
                const a = row[i];
                const b = row[i + 1];
                const win = next[i >> 1];
                const lose = win === a ? b : a;
                if (tree.entrants[a].kind === 'player' || tree.entrants[b].kind === 'player') continue;
                round.push({ label: roundName(row.length), winner: tree.entrants[win], loser: tree.entrants[lose], winnerUrl: urls[win], loserUrl: urls[lose] });
            }
            round.sort((x, y) => y.winner.power + y.loser.power - (x.winner.power + x.loser.power));
            out.push(...round.slice(0, 6 - out.length));
        }
        return out;
    }, [tree, urls]);
    const arenaKey = /초월|만신전/.test(title) ? TRANSCENDENT_ARENA_KEY : /아레나/.test(title) ? GRAND_ARENA_KEY : character.schoolData?.currentTournament?.key;

    return (
        <div className={`fixed inset-0 ${zIndexClassName} flex items-center justify-center bg-black/85 p-2 sm:p-4 animate-in fade-in`}>
            <div className="w-full max-w-[1460px] h-full max-h-[900px] flex flex-col rounded-lg border-[6px] border-[#5b3f22] bg-[#f3e6c8] overflow-hidden">
                <div className="shrink-0 flex items-center gap-3 px-4 sm:px-6 py-3 bg-[#5b3f22] text-[#fbeecf]">
                    <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm text-[#e0c894] truncate">{title}</div>
                        <div className="text-xl sm:text-3xl font-black leading-tight truncate">{status}</div>
                    </div>
                    {canZoom && tree && (
                        <button
                            type="button"
                            onClick={() => setViewChoice(!wholeView)}
                            className="px-3 py-2 rounded-md bg-[#7a5730] hover:bg-[#8d6739] text-sm font-bold flex items-center gap-1.5 whitespace-nowrap"
                        >
                            {wholeView ? <ZoomIn size={16} /> : <Maximize2 size={16} />}
                            {wholeView ? '크게 보기' : '전체 보기'}
                        </button>
                    )}
                    <button type="button" onClick={onClose} aria-label="닫기" className="p-2 rounded-md hover:bg-[#7a5730]">
                        <X size={22} />
                    </button>
                </div>

                {known.length > 0 && (
                    <div className="shrink-0 flex gap-1 px-3 sm:px-5 pt-2 overflow-x-auto border-b-2 border-[#d9c493]" style={SCROLLBAR}>
                        {known.map(k => (
                            <div key={k.id} className="shrink-0 w-[84px] pb-2 flex flex-col items-center text-center">
                                <SpriteFigure url={urls[k.id]} size={52} faded={k.out} />
                                <div className="w-full truncate text-[13px] font-bold" style={{ color: NAME_COLOR[k.e.kind] || '#3a2a16' }}>{k.e.name}</div>
                                <div className={`text-xs font-bold ${k.out ? 'text-[#9b8a69]' : 'text-[#b23a2b]'}`}>{k.label}</div>
                            </div>
                        ))}
                    </div>
                )}

                <div ref={scrollRef} className="flex-1 min-h-0 overflow-auto flex" style={SCROLLBAR}>
                    {tree && layout ? (
                        <canvas ref={canvasRef} className="m-auto shrink-0 block" style={{ width: layout.width * scale, height: layout.height * scale }} />
                    ) : (
                        <p className="m-auto p-6 text-center text-[#6d5836]">이 대회는 대진표가 남아 있지 않습니다.</p>
                    )}
                </div>

                {matches.length > 0 && (
                    <div className="shrink-0 flex items-center gap-2 overflow-x-auto px-3 sm:px-5 py-1.5 border-t-2 border-[#d9c493]" style={SCROLLBAR}>
                        <span className="shrink-0 text-xs font-black text-[#5c4724]">경기 관전</span>
                        {matches.map(m => (
                            <button
                                key={`${m.label}-${m.winner.name}-${m.loser.name}`}
                                type="button"
                                onClick={() => setWatching(m)}
                                className="shrink-0 px-2.5 py-1 rounded-md bg-[#7a5730] hover:bg-[#8d6739] text-[#fbeecf] text-xs font-bold whitespace-nowrap cursor-pointer"
                            >
                                ▶ {m.label} {[m.winner.name, m.loser.name].sort().join(' vs ')}
                            </button>
                        ))}
                    </div>
                )}

                {tree && (
                    <div className="shrink-0 flex flex-wrap gap-x-4 gap-y-1 px-4 sm:px-6 py-1.5 text-xs font-bold text-[#5c4724]">
                        {LEGEND.filter(([kind]) => kinds.has(kind)).map(([kind, label]) => (
                            <span key={kind} className="flex items-center gap-1.5">
                                <span className="w-4 h-3 rounded-[2px] border border-[#4a3418]" style={{ background: PLATE[kind].fill }} />
                                {label}
                            </span>
                        ))}
                    </div>
                )}
                {watching && <TournamentSpectate character={character} match={watching} tournamentKey={arenaKey} onClose={() => setWatching(null)} />}
                {footer && <div className="shrink-0 px-3 sm:px-6 py-3 bg-[#e6d3a4] border-t-2 border-[#c9ad73]">{footer}</div>}
            </div>
        </div>
    );
};

export default TournamentBracketBoard;
