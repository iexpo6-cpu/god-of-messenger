/**
 * 장비 승급 장면. 대장장이가 모루 위의 실제 장비를 두드리고, 빛이 터지면 새 등급의 장비가 떠오른다.
 */
import React, { useEffect, useMemo, useRef } from 'react';
import { Character, Item } from '../../types';
import { getItemImage } from '../../services/rpgIconService';
import { getRpgSpriteUrlByKey, resolveEntityRpgSprite } from '../../services/rpgSpriteManifest';
import { clamp01, drawGlow, drawStageBackdrop, drawStageBubble, drawStagePerson, drawStageText, easeOut, getStageArt, useStageLoop } from '../../utils/stageCanvasKit';

interface Props {
    prevItem: Item;
    nextItem: Item;
    character?: Character;
    /** 새 등급 색 ('r, g, b') */
    prevColor: string;
    nextColor: string;
    finished: boolean;
    onFinish: () => void;
}

const HIT_MS = 620;
const HITS = 4;
const BURST_AT = 500 + HIT_MS * HITS;

const useImage = (src: string) => useMemo(() => {
    const img = new Image();
    img.src = src;
    return img;
}, [src]);

const ForgeStage: React.FC<Props> = ({ prevItem, nextItem, character, prevColor, nextColor, finished, onFinish }) => {
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const startRef = useRef(0);
    const doneRef = useRef(onFinish);
    doneRef.current = onFinish;
    const before = useImage(getItemImage(prevItem));
    const after = useImage(getItemImage(nextItem));
    const me = useMemo(() => (character ? resolveEntityRpgSprite(character as any, character.currentLocation?.region, character.currentLocation?.nation).url : ''), [character]);
    const smith = getRpgSpriteUrlByKey('npc_civil_smith');

    useEffect(() => {
        if (finished) return;
        const t = window.setTimeout(() => doneRef.current(), BURST_AT + 900);
        return () => window.clearTimeout(t);
    }, [finished]);

    useStageLoop(boxRef, canvasRef, (ctx, view, now) => {
        if (!startRef.current) startRef.current = now - (finished ? BURST_AT : 0);
        if (finished && now - startRef.current < BURST_AT) startRef.current = now - BURST_AT;
        const t = now - startRef.current;
        const s = Math.min(1, view.hw / 520);
        const burst = t - BURST_AT;
        const n = Math.floor((t - 500) / HIT_MS);
        const working = t > 500 && burst < 0;
        const p = working ? ((t - 500) % HIT_MS) / HIT_MS : 0;
        const spark = working && p > 0.5 ? (p - 0.5) / 0.5 : -1;

        ctx.save();
        if (spark >= 0 && spark < 0.3) ctx.translate(0, Math.sin(spark * 40) * 3);
        drawStageBackdrop(ctx, view, 'scene_merc_tavern.webp');
        ctx.fillStyle = 'rgba(24, 8, 4, 0.5)';
        ctx.fillRect(-view.hw, view.top, view.hw * 2, 720 - view.top);

        const furnace = getStageArt('city_tiles/interior_props/forge_furnace.png');
        ctx.imageSmoothingEnabled = false;
        if (furnace) ctx.drawImage(furnace, -330 * s - 130, 628 - 260, 260, 260);
        drawGlow(ctx, -330 * s, 560, 330, now, 1.8, '255, 130, 50');
        const anvil = getStageArt('city_tiles/interior_props/anvil.png');
        const ay = 694;
        if (anvil) {
            ctx.fillStyle = 'rgba(10, 5, 2, 0.5)';
            ctx.beginPath();
            ctx.ellipse(0, ay - 22, 92, 22, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.drawImage(anvil, -110, ay - 210, 220, 220);
        }
        ctx.imageSmoothingEnabled = true;

        const strike = working ? (p < 0.5 ? easeOut(p / 0.5) : 1 - easeOut((p - 0.5) / 0.5)) : 0;
        drawStagePerson(ctx, smith, -165 * s, 672, 'right', false, now, { size: 205, rot: working ? (p < 0.5 ? -0.1 * strike : 0.16 * strike) : 0, lift: working && p < 0.5 ? strike * 10 : 0 });
        if (me) drawStagePerson(ctx, me, 250 * s, 672, 'left', false, now, { size: 186, lift: burst > 0 ? Math.abs(Math.sin(burst * 0.007)) * 20 * clamp01(2 - burst / 900) : 0 });

        // 모루 위의 장비
        const up = burst > 0 ? easeOut(clamp01(burst / 700)) : 0;
        const img = burst > 0 ? after : before;
        const size = 118 + up * 96;
        const iy = ay - 196 - up * 150 + (burst > 700 ? Math.sin(now * 0.003) * 6 : 0);
        const color = burst > 0 ? nextColor : prevColor;
        const heat = working ? clamp01((n + p) / HITS) : 0;
        drawGlow(ctx, 0, iy, burst > 0 ? 250 : 120 + heat * 90, now, burst > 0 ? 1.8 : 0.5 + heat * 1.6, heat > 0.2 ? '255, 170, 80' : color);
        if (img.complete && img.naturalWidth > 0) {
            const k = size / Math.max(img.naturalWidth, img.naturalHeight);
            ctx.save();
            ctx.translate(0, iy + (spark >= 0 ? 4 * (1 - spark) : 0));
            if (heat > 0.05) ctx.filter = `brightness(${(1 + heat * 0.7).toFixed(2)}) sepia(${(heat * 0.6).toFixed(2)})`;
            ctx.drawImage(img, (-img.naturalWidth * k) / 2, (-img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
            ctx.restore();
        }
        // 불똥
        if (spark >= 0) {
            ctx.save();
            for (let i = 0; i < 26; i++) {
                const a = -Math.PI * (0.06 + ((i * 0.618 + n * 0.21) % 1) * 0.88);
                const v = 90 + ((i * 37) % 130);
                ctx.globalAlpha = 1 - spark;
                ctx.fillStyle = i % 3 ? '#ffc45a' : '#fff4cf';
                ctx.fillRect(Math.cos(a) * v * spark * 1.5, iy + Math.sin(a) * v * spark * 1.3 + spark * spark * 120, 5, 5);
            }
            ctx.restore();
            drawGlow(ctx, 0, iy, 200, now, 2 * (1 - spark), '255, 210, 120');
        }
        if (burst < 0) {
            drawStageBubble(ctx, view, -165 * s, 452, n < 1 ? '자, 불에 달군 김에 바로 간다!' : n < 3 ? '조금만 더… 결이 바뀌고 있어.' : '지금이다!', 23);
        } else {
            const q = easeOut(clamp01(burst / 400));
            drawStageText(ctx, 0, 128 + (1 - q) * 20, `${nextItem.rarity} 승급!`, { size: 62, color: `rgb(${nextColor})`, alpha: q });
            drawStageText(ctx, 0, 176, nextItem.name, { size: Math.min(32, (view.hw * 1.7) / Math.max(6, nextItem.name.length * 0.9)), color: '#fff2d0', alpha: q });
            if (burst < 600) {
                ctx.fillStyle = `rgba(255, 248, 226, ${1 - burst / 600})`;
                ctx.fillRect(-view.hw, view.top, view.hw * 2, 720 - view.top);
            }
        }
        ctx.restore();
    });

    return (
        <div ref={boxRef} className="absolute inset-0">
            <canvas ref={canvasRef} className="block w-full h-full" aria-label="장비 승급 장면" />
        </div>
    );
};

export default ForgeStage;
