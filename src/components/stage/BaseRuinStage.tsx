/**
 * 습격이 휩쓸고 간 기지. 실제로 파손된 시설 그림이 연기 속에 서 있고 주민들이 다친 사람을 돌본다.
 * 복구하면 불이 꺼지고 시설이 원래 모습으로 돌아온다.
 */
import React, { useMemo, useRef } from 'react';
import { BaseDefenseReportData, Character } from '../../types';
import { getBaseFacilityLevelSpriteUrl, getConstructionSpriteUrl } from '../../services/cityAssetManifest';
import { getRpgSpriteUrlByKey, resolveEntityRpgSprite } from '../../services/rpgSpriteManifest';
import { clamp01, drawDust, drawGlow, drawStageBackdrop, drawStageBubble, drawStagePerson, drawStageText, getStageArt, useStageLoop } from '../../utils/stageCanvasKit';

interface Props {
    report: BaseDefenseReportData;
    character: Character;
}

const SAD = ['부상자부터 옮겨!', '물 더 가져와! 불이 안 꺼져!', '괜찮아, 이제 괜찮아…', '다 부서졌어… 어디부터 손대지?'];
const GLAD = ['기둥 세웠다! 다음!', '전보다 더 튼튼하게 지었어.', '이제 좀 집 같네.', '다시는 못 넘어올걸!'];

/** 타오르는 불길과 검은 연기 */
const blaze = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number, seed: number, now: number, power: number) => {
    if (power <= 0.02) return;
    ctx.save();
    for (let k = 0; k < 10; k++) {
        const p = (now * 0.00016 + k / 10 + seed * 0.13) % 1;
        ctx.fillStyle = `rgba(34, 28, 30, ${0.42 * power * Math.sin(p * Math.PI)})`;
        ctx.beginPath();
        ctx.arc(x + Math.sin(k * 2.1 + p * 3) * 26 + p * 70, y - 60 - p * 330, (20 + p * 60) * size, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
    drawGlow(ctx, x, y - 30, 150 * size, now + seed * 300, 1.9 * power, '255, 110, 45');
    ctx.save();
    for (let k = 0; k < 26; k++) {
        const p = (now * 0.0011 + k * 0.618 + seed * 0.3) % 1;
        const r = (16 - p * 12) * size;
        ctx.globalAlpha = power * (1 - p);
        ctx.fillStyle = p < 0.3 ? '#fff0b0' : p < 0.6 ? '#ffa63c' : '#e8481e';
        ctx.fillRect(x + Math.sin(k * 12.9) * 42 * size * (1 - p * 0.6) - r / 2, y - p * 120 * size - r / 2, r, r);
    }
    ctx.restore();
};

const BaseRuinStage: React.FC<Props> = ({ report, character }) => {
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const fixedAt = useRef(0);
    const firstFrame = useRef(true);
    const loc = character.base?.location || character.currentLocation;

    const { me, crew } = useMemo(() => {
        const list = (character.inactiveCompanions || [])
            .filter(v => v && !(v as any).isMonster && !(v as any).isDead)
            .slice(0, 5)
            .map(v => ({ name: v.name, url: resolveEntityRpgSprite(v as any, loc?.region, loc?.nation).url }));
        const spare = ['npc_guard_male', 'npc_farmer_female', 'npc_guard_female', 'npc_farmer_male'];
        for (let i = 0; list.length < 4; i++) list.push({ name: '', url: getRpgSpriteUrlByKey(spare[i]) });
        return { me: resolveEntityRpgSprite(character as any, loc?.region, loc?.nation).url, crew: list };
        // 창을 연 순간의 주민으로 고정한다
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const sites = useMemo(() => {
        const list = (report.facilityDamages || []).map(d => ({ name: d.facilityName, type: d.facilityType, broken: d.newLevel, whole: d.oldLevel }));
        return list.slice(0, 4);
    }, [report.facilityDamages]);

    useStageLoop(boxRef, canvasRef, (ctx, view, now) => {
        const done = !!report.restored;
        if (done && !fixedAt.current) fixedAt.current = firstFrame.current ? now - 5000 : now;
        firstFrame.current = false;
        const fix = done ? now - fixedAt.current : 0;
        const working = done && fix < 2600;
        const ruin = done ? 1 - clamp01(fix / 2200) : 1;
        const shown = sites.slice(0, Math.max(1, Math.min(4, Math.floor((view.hw * 2) / 290))));

        drawStageBackdrop(ctx, view, 'scene_mil_wall.webp');
        ctx.fillStyle = `rgba(36, 10, 10, ${0.3 * ruin})`;
        ctx.fillRect(-view.hw, view.top, view.hw * 2, 720 - view.top);

        // 시설이 멀쩡해도 성벽 곳곳이 타고 있다
        [-0.97, -0.34, 0.36, 0.95].forEach((q, i) => blaze(ctx, q * view.hw, 560, 0.8, i + 5, now, ruin));

        const step = (view.hw * 2 - 40) / Math.max(1, shown.length);
        const w = Math.min(370, step * 1.02);
        shown.forEach((f, i) => {
            const x = (i - (shown.length - 1) / 2) * step;
            const y = 612;
            const img = getStageArt(getBaseFacilityLevelSpriteUrl(f.type, ruin > 0.15 ? f.broken : f.whole)) || getStageArt(getConstructionSpriteUrl('medium'));
            if (img) {
                const h = Math.min(370, (img.height / img.width) * w);
                const iw = (img.width / img.height) * h;
                ctx.save();
                ctx.translate(x, y);
                ctx.rotate((i % 2 ? 0.11 : -0.1) * ruin);
                if (ruin > 0.05) ctx.filter = `brightness(${(1 - 0.3 * ruin).toFixed(2)}) saturate(${(1 - 0.45 * ruin).toFixed(2)})`;
                ctx.drawImage(img, -iw / 2, -h + 16 * ruin, iw, h);
                ctx.restore();
            }
            blaze(ctx, x - w * 0.2, y - 40, 1, i, now, ruin);
            if (working) drawDust(ctx, x, y, 130, ((fix + i * 200) % 640) / 640);
            drawStageText(ctx, x, y - Math.min(370, w) - 4, f.name, { size: 24, color: done ? '#d9f2c4' : '#ffc4b4' });
        });

        // 물통을 들고 오가는 주인공
        const span = view.hw * 0.75;
        const run = now * 0.16;
        const lap = run % (span * 4);
        const mx = done && !working ? 0 : lap < span * 2 ? lap - span : span * 3 - lap;
        drawStagePerson(ctx, me, mx, 640, done && !working ? 'down' : lap < span * 2 ? 'right' : 'left', !(done && !working), now, { size: 158 });

        // 앞줄: 다친 사람과 돌보는 사람, 복구가 끝나면 일꾼과 환호
        const n = Math.max(3, Math.min(crew.length, Math.floor((view.hw * 2) / 190)));
        crew.slice(0, n).forEach((c, i) => {
            const x = (i - (n - 1) / 2) * ((view.hw * 2 - 120) / n);
            const hurt = i % 2 === 1 && !done;
            const y = 690;
            const size = 168;
            ctx.save();
            ctx.translate(x, y);
            if (hurt) ctx.scale(1, 0.74);
            const swing = working ? Math.sin(fix * 0.012 + i) : 0;
            drawStagePerson(ctx, c.url, 0, 0, hurt ? 'down' : done && !working ? 'down' : i % 2 ? 'left' : 'right', false, now, {
                size,
                rot: swing * 0.12,
                lift: done && !working ? Math.abs(Math.sin(now * 0.006 + i)) * 12 : hurt ? Math.abs(Math.sin(now * 0.004 + i)) * 3 : 0
            });
            ctx.restore();
            const lines = done ? GLAD : SAD;
            if (Math.floor(now / 2600) % n === i && now % 2600 < 2200) drawStageBubble(ctx, view, x, y - (hurt ? 130 : 172), lines[Math.floor(now / 2600) % lines.length], 25);
        });
    });

    return (
        <div ref={boxRef} className="relative w-full aspect-[4/3] sm:aspect-[16/8] shrink-0 overflow-hidden rounded-lg border border-[#6b5a3c]">
            <canvas ref={canvasRef} className="block w-full h-full" />
        </div>
    );
};

export default BaseRuinStage;
