/**
 * 경매장 무대. 단상에는 경매사와 물건이, 앞쪽에는 손님들이 뒷모습으로 서서 번호판을 든다.
 * 입찰 금액·승패는 AuctionModal이 정하고, 여기서는 보여 주기만 한다.
 */
import React, { useMemo, useRef } from 'react';
import { Character } from '../../types';
import { getRpgSpriteUrlByKey, resolveEntityRpgSprite } from '../../services/rpgSpriteManifest';
import { GRAND_ARENA_KEY, buildTournamentCrowdCast } from '../../utils/tournamentArenaView';
import {
    clamp01, drawGlow, drawStageBackdrop, drawStageBubble, drawStageGlow, drawStagePerson, drawStageText, getStageArt, useStageLoop
} from '../../utils/stageCanvasKit';

export interface AuctionCall {
    key: number;
    /** start: 개시, player/rival: 입찰, sold: 낙찰 */
    kind: 'start' | 'player' | 'rival' | 'sold';
    price: number;
}

interface Props {
    character: Character;
    itemName: string;
    itemImage?: string;
    rarityColor: string;
    rivalName: string;
    call: AuctionCall | null;
}

interface Guest {
    url: string;
    /** 가운데 기준 위치 (-1 ~ 1) */
    u: number;
    y: number;
    size: number;
    phase: number;
    role: 'player' | 'rival' | 'guest';
    no: number;
}

/** 1억 2,300만 G처럼 읽기 쉽게 */
export const formatBid = (n: number): string => {
    if (n < 10000) return `${n.toLocaleString()} G`;
    const eok = Math.floor(n / 100000000);
    const man = Math.floor((n % 100000000) / 10000);
    const rest = n % 10000;
    return `${[eok && `${eok.toLocaleString()}억`, man && `${man.toLocaleString()}만`, rest && rest.toLocaleString()].filter(Boolean).join(' ')} G`;
};

/** 그림 좌표(가로 1600 기준)를 무대 좌표로 */
const artX = (x: number, k: number) => ((x / 1600) - 0.5) * 1280 * k;
const artY = (y: number, k: number) => 720 - (1 - y / 900) * 720 * k;

const RIVAL_SPRITE: Record<string, string> = {
    '부유한 상인': 'npc_civil_merchant',
    '귀족 수집가': 'npc_noble_male',
    '왕실 근위대장': 'npc_elder_general',
    '익명의 대부호': 'npc_quest_noble',
    '타국의 사절': 'npc_royal_prince'
};

const AuctionStage: React.FC<Props> = ({ character, itemName, itemImage, rarityColor, rivalName, call }) => {
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const callAt = useRef({ key: -1, at: 0 });

    const hostUrl = getRpgSpriteUrlByKey('npc_butler_male');
    const playerUrl = useMemo(() => resolveEntityRpgSprite(character as any).url, [character]);
    const guests = useMemo<Guest[]>(() => {
        const cast = buildTournamentCrowdCast(character, GRAND_ARENA_KEY).others;
        const pick = (i: number) => cast[(i * 5 + 3) % Math.max(1, cast.length)] || '';
        const out: Guest[] = [];
        const add = (u: number, y: number, size: number, role: Guest['role'] = 'guest') =>
            out.push({ url: pick(out.length), u, y, size, phase: out.length * 1.7, role, no: 11 + ((out.length * 37) % 80) });
        // 뒷줄(무대 쪽) → 앞줄. 가운데 길은 비운다
        const row = (from: number, step: number, count: number, y: number, size: number) => {
            for (let i = count - 1; i >= 0; i--) add(-(from + step * i), y, size);
            for (let i = 0; i < count; i++) add(from + step * i, y, size);
        };
        row(0.2, 0.135, 6, 612, 104);
        row(0.26, 0.15, 5, 656, 118);
        row(0.5, 0.17, 3, 706, 136);
        add(0.25, 700, 146, 'rival');
        add(-0.25, 700, 146, 'player');
        return out;
        // 여는 순간의 손님으로 고정한다
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useStageLoop(boxRef, canvasRef, (ctx, view, now) => {
        if (call && callAt.current.key !== call.key) callAt.current = { key: call.key, at: now };
        const t = call ? now - callAt.current.at : 0;
        const k = view.cover;
        const kind = call?.kind;
        const bidding = kind === 'player' || kind === 'rival';
        const bang = kind === 'sold' && t < 420;

        ctx.save();
        if (bang) ctx.translate(Math.sin(now * 0.1) * 7 * (1 - t / 420), Math.cos(now * 0.12) * 5 * (1 - t / 420));
        drawStageBackdrop(ctx, view, 'scene_auction_hall.webp');
        [[5, 35], [17, 39], [39, 40], [61, 40], [84, 38], [95, 35]].forEach(([x, y]) => drawStageGlow(ctx, view, x, y, 90, now));
        drawStageGlow(ctx, view, 27, 21, 130, now);
        drawStageGlow(ctx, view, 73.5, 21, 130, now);

        // 물건: 단상 책상 앞에 금테 액자로
        const ix = artX(800, k);
        const iy = artY(556, k);
        const frame = 168 * k;
        const pulse = kind === 'sold' ? 1.6 : 1;
        drawGlow(ctx, ix, iy - frame * 0.5, frame * 1.15, now, 1.3 * pulse, '255, 226, 150');
        ctx.fillStyle = 'rgba(20, 13, 6, 0.4)';
        ctx.beginPath();
        ctx.ellipse(ix, iy + 34 * k, 104 * k, 24 * k, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3b2413';
        ctx.fillRect(ix - frame * 0.57, iy - frame * 1.08, frame * 1.14, frame * 1.14);
        ctx.fillStyle = rarityColor;
        ctx.fillRect(ix - frame * 0.535, iy - frame * 1.045, frame * 1.07, frame * 1.07);
        ctx.fillStyle = '#efe4cd';
        ctx.fillRect(ix - frame * 0.5, iy - frame * 1.01, frame, frame);
        // 물건 그림을 받는 동안에는 보물 상자를 놓아 둔다
        const art = getStageArt(itemImage || '') || getStageArt('city_tiles/interior_props/treasure_chest.png');
        if (art) {
            const s = frame / Math.max(art.width, art.height);
            ctx.drawImage(art, ix - (art.width * s) / 2, iy - frame * 0.51 - (art.height * s) / 2, art.width * s, art.height * s);
        }
        // 이젤 다리
        ctx.strokeStyle = '#4a2d17';
        ctx.lineWidth = 8 * k;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ix - frame * 0.36, iy + frame * 0.08);
        ctx.lineTo(ix - frame * 0.46, iy + frame * 0.27);
        ctx.moveTo(ix + frame * 0.36, iy + frame * 0.08);
        ctx.lineTo(ix + frame * 0.46, iy + frame * 0.27);
        ctx.stroke();

        // 경매사와 발언대
        const hx = Math.max(-view.hw + 80, artX(600, k));
        const hy = artY(590, k);
        const hostTalk = kind === 'start' ? t < 3600 : kind === 'sold' ? true : bidding && t > 700;
        drawStagePerson(ctx, hostUrl, hx, hy, kind === 'start' && t < 3600 ? 'right' : 'down', false, now, {
            size: 138 * k,
            lift: bang ? Math.sin((t / 420) * Math.PI) * 22 : hostTalk ? Math.abs(Math.sin(now * 0.006)) * 4 : 0
        });
        const desk = getStageArt('city_tiles/interior_props/interior_auction_podium.png');
        if (desk) {
            const dh = 92 * k;
            const dw = (desk.width / desk.height) * dh;
            ctx.drawImage(desk, hx - dw / 2, hy - dh * 0.72, dw, dh);
        }
        ctx.restore();

        // 손님들
        const spread = Math.min(view.hw - 36, 600);
        const bidder = kind === 'player' ? 'player' : kind === 'rival' ? 'rival' : null;
        const bubbles: Array<() => void> = [];
        for (const g of guests) {
            const x = g.u * spread;
            const isBidder = g.role === bidder;
            const cheer = kind === 'sold';
            const sway = Math.sin(now * 0.0016 + g.phase) * 2;
            const lift = isBidder
                ? Math.sin(clamp01(t / 260) * Math.PI) * 24
                : cheer && g.role !== 'rival'
                    ? Math.abs(Math.sin(now * 0.009 + g.phase)) * 16
                    : 0;
            const turn = bidding && g.role === 'guest' && t > 250 && t < 1700;
            const dir = turn ? (x < (bidder === 'player' ? -0.25 : 0.25) * spread ? 'right' : 'left') : 'up';
            drawStagePerson(ctx, g.role === 'player' ? playerUrl : g.role === 'rival' && RIVAL_SPRITE[rivalName] ? getRpgSpriteUrlByKey(RIVAL_SPRITE[rivalName]) : g.url, x + sway, g.y, dir, false, now, { size: g.size, lift });
            // 번호판
            const show = isBidder || (kind === 'start' && g.role === 'guest' && Math.sin(now * 0.0011 + g.phase * 2.1) > 0.82);
            if (show) {
                const up = isBidder ? clamp01(t / 220) : 1;
                const px = x + g.size * 0.3;
                const py = g.y - lift - g.size * (0.62 + 0.5 * up);
                const pr = isBidder ? 31 : 21;
                ctx.fillStyle = '#6b4526';
                ctx.fillRect(px - 4, py, 8, g.size * 0.46);
                ctx.fillStyle = g.role === 'player' ? '#2f6db0' : g.role === 'rival' ? '#b23a2b' : '#efe4cd';
                ctx.strokeStyle = '#2b1a0d';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(px, py, pr, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.font = `900 ${Math.round(pr * 0.95)}px "Pretendard", "Noto Sans KR", sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = g.role === 'guest' ? '#2b1a0d' : '#fff';
                ctx.fillText(g.role === 'player' ? '7' : String(g.no), px, py + 1);
            }
            if (g.role !== 'guest') {
                const name = g.role === 'player' ? character.name : rivalName;
                bubbles.push(() => {
                    drawStageText(ctx, x, 712, name, { size: 18, color: g.role === 'player' ? '#cfe5ff' : '#ffd2c9' });
                    if (isBidder && call) drawStageBubble(ctx, view, x, g.y - g.size * 1.36, `${formatBid(call.price)}!`, 26);
                    if (kind === 'sold' && g.role === 'rival') drawStageBubble(ctx, view, x, g.y - g.size, '…졌군. 내 손을 떠났어.');
                });
            }
        }
        bubbles.forEach(b => b());

        // 경매사의 말
        const say =
            kind === 'start' && t < 3600 ? `다음 물건은 ${itemName}! ${formatBid(call!.price)}부터 시작합니다!`
                : kind === 'player' && t > 700 ? (t < 1100 ? '더 없으십니까?' : '하나… 둘…')
                    : kind === 'rival' && t > 700 ? `${formatBid(call!.price)} 나왔습니다! 더 부르실 분?`
                        : kind === 'sold' ? `낙찰! ${character.name} 님께 돌아갑니다!`
                            : kind === 'start' ? '자, 번호판을 들어 주십시오!' : '';
        if (say) drawStageBubble(ctx, view, hx, hy - 142 * k, say, 22);
        if (kind === 'sold') {
            const p = clamp01(t / 260);
            drawStageText(ctx, 0, 150, '낙찰!', { size: 110 + 70 * (1 - p), color: '#ffcf5a', alpha: p });
        }
    });

    return (
        <div ref={boxRef} className="absolute inset-0">
            <canvas ref={canvasRef} className="block w-full h-full" aria-label="경매장" />
        </div>
    );
};

export default AuctionStage;
