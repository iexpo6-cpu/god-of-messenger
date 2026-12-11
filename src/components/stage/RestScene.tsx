/**
 * 휴식 장면. 기지에서는 마당 모닥불에, 도시에서는 여관 벽난로 앞에 동료들과 둘러앉아
 * 쉬는 시간만큼 해가 지고 뜨는 모습을 보여 준다. 시간 계산은 끝난 뒤 App이 한다.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Character } from '../../types';
import { SpriteDirection, resolveEntityRpgSprite } from '../../services/rpgSpriteManifest';
import { getScenePrefs } from '../../services/scenePreferences';
import { clamp01, drawGlow, drawStageBackdrop, drawStageBubble, drawStageGlow, drawStageMonster, drawStagePerson, drawStageText, getStageArt, useStageLoop } from '../../utils/stageCanvasKit';

interface Props {
    character: Character;
    days: number;
    hours: number;
    /** 화면이 다 어두워진 뒤 한 번만 부른다 */
    onFinish: () => void;
}

/** 휴식 창이 열릴 때 미리 받아 둘 그림 */
export const REST_SCENE_ART = ['scene_mil_yard.webp', 'scene_merc_tavern.webp', 'city_tiles/interior_props/hunt_prop_camp.png', 'city_tiles/interior_props/interior_tavern_table.png'];

/** 동료들이 서는 자리 (가운데 불 기준): [x, y, 방향] */
const SPOTS: Array<[number, number, SpriteDirection]> = [
    [185, 628, 'left'], [-262, 600, 'right'], [275, 592, 'left'], [-92, 560, 'down'], [96, 558, 'down']
];
const DAY_TALK = ['오늘은 푹 쉬자.', '가끔은 이런 날도 있어야지.', '다음엔 어디로 갈까?', '차 한 잔 더 마실래?', '어깨가 다 풀리네.', '배고픈데 뭐 좀 먹을까?', '평화롭다…'];
const NIGHT_TALK = ['불이 참 따뜻하다.', '별이 많이 떴네.', '하암… 졸려.', '다들 잘 자.', '옛날이야기 하나 해 줄까?', '내일도 힘내자.'];

/** 어두운 정도 (0 낮 ~ 1 밤) */
const darkness = (hour: number) => {
    if (hour < 5 || hour >= 20) return 1;
    if (hour < 7) return 1 - (hour - 5) / 2;
    if (hour < 17) return 0;
    return (hour - 17) / 3;
};

const RestScene: React.FC<Props> = ({ character, days, hours, onFinish }) => {
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const startRef = useRef(0);
    const doneRef = useRef(false);
    const finishRef = useRef(onFinish);
    finishRef.current = onFinish;
    const [closing, setClosing] = useState(false);

    // 쉬는 동안 동료나 시각이 바뀌어도 장면은 그대로 이어지게 처음 값으로 고정한다
    const [scene] = useState(() => {
        const loc = character.currentLocation;
        const atBase = !!character.base?.location?.city && character.base.location.city === loc?.city;
        const [h, m] = (character.currentTime || '08:00').split(':').map(Number);
        const party = (character.companions || []).filter(c => c && !(c as any).isDead).slice(0, SPOTS.length);
        return {
            atBase,
            place: atBase ? '우리 기지' : `${loc?.city || ''} 여관`.trim(),
            startHour: (h || 0) + (m || 0) / 60,
            totalHours: days > 0 ? days * 24 : hours,
            ms: getScenePrefs().fast ? 1300 : days > 0 ? 4200 : 3600,
            playerUrl: resolveEntityRpgSprite(character as any, loc?.region, loc?.nation).url,
            party: party.map(c => ({
                name: c.name,
                monster: !!(c as any).isMonster,
                image: (c as any).visualUrl as string | undefined,
                url: (c as any).isMonster ? '' : resolveEntityRpgSprite(c as any, loc?.region, loc?.nation).url
            })),
            talkSeed: Math.floor(Math.random() * 60)
        };
    });
    const label = useMemo(() => (days > 0 ? `${days}일 휴식` : `${hours}시간 휴식`), [days, hours]);

    const end = useCallback(() => {
        if (doneRef.current) return;
        doneRef.current = true;
        setClosing(true);
        window.setTimeout(() => finishRef.current(), 260);
    }, []);
    useEffect(() => {
        const timer = window.setTimeout(end, scene.ms);
        const onKey = (e: KeyboardEvent) => {
            e.preventDefault();
            e.stopImmediatePropagation();
            if (!e.repeat && (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape')) end();
        };
        window.addEventListener('keydown', onKey, true);
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener('keydown', onKey, true);
        };
    }, [end, scene.ms]);

    useStageLoop(boxRef, canvasRef, (ctx, view, now) => {
        if (!startRef.current) startRef.current = now;
        const t = now - startRef.current;
        const p = clamp01(t / (scene.ms - 200));
        const passed = scene.totalHours * p;
        // 오래 쉬면 하늘이 너무 빨리 깜빡이지 않게 낮밤은 최대 세 번만 바뀐다
        const cycles = Math.min(scene.totalHours, 72);
        const hour = (scene.startHour + cycles * p) % 24;
        const dark = darkness(hour);
        const fx = 0;
        const fy = 648;

        drawStageBackdrop(ctx, view, scene.atBase ? 'scene_mil_yard.webp' : 'scene_merc_tavern.webp');
        if (dark > 0) {
            // 밤이 될수록 푸르게 가라앉힌다
            const floor = scene.atBase ? 0.3 : 0.5;
            const c = (v: number) => Math.round(255 * (1 - dark * (1 - floor * v)));
            ctx.save();
            ctx.globalCompositeOperation = 'multiply';
            ctx.fillStyle = `rgb(${c(0.82)}, ${c(0.92)}, ${c(scene.atBase ? 1.7 : 1.2)})`;
            ctx.fillRect(-view.hw, view.top, view.hw * 2, 720 - view.top);
            ctx.restore();
            const dusk = 1 - Math.abs(dark - 0.5) * 2;
            if (scene.atBase && dusk > 0) {
                const g = ctx.createLinearGradient(0, view.top, 0, 460);
                g.addColorStop(0, `rgba(255, 126, 60, ${0.34 * dusk})`);
                g.addColorStop(1, 'rgba(255, 126, 60, 0)');
                ctx.fillStyle = g;
                ctx.fillRect(-view.hw, view.top, view.hw * 2, 460 - view.top);
            }
        }
        if (!scene.atBase) {
            drawStageGlow(ctx, view, 14, 63, 300, now, 0.8 + dark * 0.6);
            drawStageGlow(ctx, view, 26, 23, 150, now, 0.5 + dark * 0.6);
            drawStageGlow(ctx, view, 74, 23, 150, now, 0.5 + dark * 0.6);
        }

        const squeeze = Math.min(1, (view.hw - 50) / 300);
        const items: Array<{ y: number; paint: () => void }> = [];
        const prop = getStageArt(`city_tiles/interior_props/${scene.atBase ? 'hunt_prop_camp' : 'interior_tavern_table'}.png`);
        if (prop) {
            const w = scene.atBase ? 250 : 235;
            const h = (prop.height / prop.width) * w;
            items.push({
                y: fy,
                paint: () => {
                    ctx.drawImage(prop, fx - w / 2, fy + 34 - h, w, h);
                    if (scene.atBase) drawGlow(ctx, fx, fy - 40, 330, now, 0.7 + dark * 0.9);
                }
            });
        }
        const sleepy = dark > 0.85;
        const breathe = (i: number) => Math.abs(Math.sin(now * (sleepy ? 0.0012 : 0.0022) + i * 1.7)) * 5;
        items.push({ y: 634, paint: () => drawStagePerson(ctx, scene.playerUrl, -170 * squeeze, 634, 'right', false, now, { size: 152, lift: breathe(9) }) });
        scene.party.forEach((c, i) => {
            const [sx, y, dir] = SPOTS[i];
            const x = sx * squeeze;
            items.push({
                y,
                paint: () =>
                    c.monster
                        ? drawStageMonster(ctx, c.image, '🐾', x, y, x < 0, { size: 140, lift: breathe(i) })
                        : drawStagePerson(ctx, c.url, x, y, dir, false, now, { size: 146, lift: breathe(i) })
            });
        });
        items.sort((a, b) => a.y - b.y).forEach(i => i.paint());

        drawStageText(ctx, -170 * squeeze, 660, character.name, { size: 17, color: '#cfe5ff' });
        scene.party.forEach((c, i) => drawStageText(ctx, SPOTS[i][0] * squeeze, SPOTS[i][1] + (SPOTS[i][1] < 580 ? -138 : 26), c.name, { size: 16 }));

        // 번갈아 한마디씩, 깊은 밤에는 잠든 숨소리
        const turn = Math.floor(t / 1300);
        const talk = dark > 0.5 ? NIGHT_TALK : DAY_TALK;
        const who = scene.party.length ? (turn + scene.talkSeed) % scene.party.length : -1;
        if (t % 1300 < 1120 && p < 0.96) {
            const line = talk[(turn + scene.talkSeed) % talk.length];
            if (who < 0) drawStageBubble(ctx, view, -170 * squeeze, 486, line);
            else drawStageBubble(ctx, view, SPOTS[who][0] * squeeze, SPOTS[who][1] - 166, line);
        }
        if (sleepy) {
            const z = (now % 1800) / 1800;
            drawStageText(ctx, -130 * squeeze + z * 26, 500 - z * 60, 'Z z', { size: 24 + z * 12, color: '#dfe8ff', alpha: 1 - z });
        }

        // 흐르는 시각
        const total = scene.startHour + passed;
        const clockH = Math.floor(total) % 24;
        const clockM = Math.floor((total % 1) * 6) * 10;
        const big = days > 1 ? `${Math.min(days, Math.floor(passed / 24) + 1)}일째` : `${String(clockH).padStart(2, '0')}:${String(clockM).padStart(2, '0')}`;
        drawStageText(ctx, 0, view.top + 50, `${scene.place} · ${label}`, { size: 24, color: '#ffe9c4' });
        drawStageText(ctx, 0, view.top + 122, big, { size: 68, color: '#ffffff' });
        // 해와 달이 지나가는 길
        const arcW = Math.min(230, view.hw - 60);
        const day = hour >= 6 && hour < 18;
        const q = day ? (hour - 6) / 12 : ((hour + 6) % 24) / 12;
        const ox = -arcW + arcW * 2 * q;
        const oy = view.top + 196 - Math.sin(q * Math.PI) * 34;
        ctx.save();
        ctx.fillStyle = day ? '#ffcf5a' : '#e6ecf7';
        ctx.strokeStyle = 'rgba(22, 15, 8, 0.8)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(ox, oy, 17, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fill();
        if (!day) {
            ctx.clip(); // 달 모양 안쪽만 그늘지게
            ctx.fillStyle = '#8d9bb8';
            ctx.beginPath();
            ctx.arc(ox + 8, oy - 4, 13, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    });

    return (
        <div className="fixed inset-0 z-[1000] bg-black select-none cursor-pointer animate-in fade-in" onClick={end} role="dialog" aria-label={label}>
            <div ref={boxRef} className="absolute inset-0">
                <canvas ref={canvasRef} className="block w-full h-full" />
            </div>
            <div className="absolute bottom-3 inset-x-0 text-center text-sm font-bold text-white/85 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] pointer-events-none">
                누르면 바로 넘어갑니다
            </div>
            <div className={`absolute inset-0 bg-black pointer-events-none transition-opacity duration-200 ${closing ? 'opacity-100' : 'opacity-0'}`} />
        </div>
    );
};

export default RestScene;
