/**
 * 성전 침공·신에 대한 반역·계승 시련을 선포하는 장면.
 * 그 성전의 풍경 앞에 우리 군과 상대가 마주 서서 말을 주고받고, 끝나면 onDone으로 전투를 시작한다.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Character, Enemy } from '../../types';
import { getCityBackgroundUrl } from '../../services/cityBackgroundManifest';
import { getRpgSpriteUrlByKey, resolveEntityRpgSprite } from '../../services/rpgSpriteManifest';
import { getScenePrefs } from '../../services/scenePreferences';
import { getFieldMonsterSprite } from '../../services/fieldMonsterSprite';
import { clamp01, drawGlow, drawStageBubble, drawStageMonster, drawStagePerson, drawStageText, easeOut, getStageArt, useStageLoop } from '../../utils/stageCanvasKit';

export type DivineWarSide = 'magye' | 'human' | 'trial';

interface Props {
    character: Character;
    /** 성전 이름 또는 '신의 거처' */
    place: string;
    isGod: boolean;
    side: DivineWarSide;
    enemies: Enemy[];
    onDone: () => void;
}

type Speaker = 'player' | 'ally' | 'boss' | 'none';
const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
const cleanName = (n: string) => n.replace(/^\[[^\]]*\]\s*/, '').trim();

const ANGELS = ['shingye_male', 'shingye_male_2', 'shingye_male_g1'];
export const bossSprite = (place: string, isGod: boolean) => {
    if (isGod) return 'shingye_female_g1';
    if (place.includes('광휘')) return 'shingye_female_2';
    if (place.includes('암연')) return 'abyssalon_male_2';
    if (place.includes('빙결')) return 'shingye_male_g2';
    let h = 0;
    for (const ch of place) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return ANGELS[h % ANGELS.length];
};

const buildTalk = (p: Props, bossName: string, ally?: string): Array<{ who: Speaker; text: string }> => {
    const me = p.character.name;
    if (p.side === 'trial') {
        return [
            { who: 'boss', text: `${me}. 여기까지 온 걸음을 모두 지켜보았단다.` },
            { who: 'boss', text: '이 자리를 이으려면 나를 넘어야 한다. 두려워 말고 전력으로 오렴.' },
            { who: 'player', text: pick(['그 뜻, 이 한 몸으로 증명하겠습니다.', '배운 것을 전부 보여 드리겠습니다.']) }
        ];
    }
    const lines: Array<{ who: Speaker; text: string }> = [];
    if (p.side === 'magye') {
        lines.push({ who: 'player', text: p.isGod ? '절대신 엘라! 오늘로 신좌의 주인이 바뀐다.' : `${p.place}에 고한다. 이 땅은 이제 제국의 것이다!` });
    } else {
        lines.push({ who: 'player', text: p.isGod ? '엘라. 더는 당신의 뜻대로 살지 않겠습니다.' : `${p.place}에 전쟁을 선포한다. 문을 열어라!` });
    }
    lines.push({
        who: 'boss',
        text: p.isGod
            ? pick(['가엾은 아이야. 끝내 그 길을 택했구나.', '내가 빚은 세상에서 나를 베겠다는 것이냐.'])
            : pick([`감히 성역을 더럽히다니. ${bossName}의 이름으로 용서치 않겠다.`, '신의 이름으로 심판하겠다. 한 발짝도 들이지 마라!'])
    });
    if (ally) lines.push({ who: 'ally', text: p.side === 'magye' ? pick(['전군, 돌격 준비 끝났습니다!', '명령만 내리십시오.']) : pick(['끝까지 함께할게.', '이제 돌아갈 길은 없어. 가자!']) });
    lines.push({ who: 'boss', text: p.isGod ? '좋다. 전력으로 막아 주마.' : '수호수여, 깨어나라! 성역을 지켜라!' });
    lines.push({ who: 'player', text: p.side === 'magye' ? '전군, 진격하라!' : '간다!' });
    return lines;
};

const LINE_MS = 2300;

const DivineWarScene: React.FC<Props> = props => {
    const { character, place, isGod, side, enemies, onDone } = props;
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const startRef = useRef(0);
    const lineAt = useRef(0);
    const chargeAt = useRef(0);
    const doneRef = useRef(false);
    const onDoneRef = useRef(onDone);
    onDoneRef.current = onDone;
    const [prefs] = useState(() => getScenePrefs());
    const [idx, setIdx] = useState(-1);
    const [charging, setCharging] = useState(false);

    // 장면이 도는 동안 바뀌지 않게 처음 값으로 고정한다
    const [cast] = useState(() => {
        const loc = character.currentLocation;
        const boss = enemies[0];
        const bossName = isGod ? '절대신 엘라' : cleanName(boss?.name || '성전의 사자');
        const allies = (character.companions || []).filter(c => c && !(c as any).isDead).slice(0, 4).map(c => ({
            name: c.name,
            monster: !!(c as any).isMonster,
            image: (c as any).visualUrl as string | undefined,
            url: (c as any).isMonster ? '' : resolveEntityRpgSprite(c as any, loc?.region, loc?.nation).url
        }));
        const speaker = allies.find(a => !a.monster);
        return {
            bossName,
            bossUrl: getRpgSpriteUrlByKey(bossSprite(place, isGod)),
            guardian: enemies.find(e => e.name.startsWith('[성역 수호수]')),
            playerUrl: resolveEntityRpgSprite(character as any, loc?.region, loc?.nation).url,
            allies,
            allyIdx: speaker ? allies.indexOf(speaker) : -1,
            soldierUrl: side === 'magye' ? getRpgSpriteUrlByKey('npc_soldier_magye') : '',
            guardianUrl: getRpgSpriteUrlByKey('shingye_male_g1'),
            guardUrls: ['shingye_female_g2', 'shingye_male'].map(getRpgSpriteUrlByKey),
            talk: buildTalk(props, bossName, speaker?.name),
            bg: getCityBackgroundUrl('신계', '', place).replace(/^\.?\/?assets\/visuals\//, '')
        };
    });
    const last = cast.talk.length - 1;

    const end = useCallback(() => {
        if (doneRef.current) return;
        doneRef.current = true;
        onDoneRef.current();
    }, []);
    const charge = useCallback(() => {
        if (chargeAt.current) return end();
        chargeAt.current = performance.now();
        setCharging(true);
        window.setTimeout(end, 850);
    }, [end]);
    const next = useCallback(() => {
        if (idx >= last) charge();
        else setIdx(idx + 1);
    }, [idx, last, charge]);

    useEffect(() => {
        if (!prefs.enabled) end();
    }, [prefs.enabled, end]);
    useEffect(() => {
        lineAt.current = performance.now();
        if (charging || !prefs.enabled || idx >= last) return;
        const t = window.setTimeout(next, idx < 0 ? 1400 : prefs.fast ? 1200 : LINE_MS);
        return () => window.clearTimeout(t);
    }, [idx, last, charging, next, prefs]);
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (![' ', 'Enter', 'Escape'].includes(e.key)) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            if (e.repeat) return;
            if (e.key === 'Escape') end();
            else next();
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [next, end]);

    const title = useMemo(() => (side === 'trial' ? '계승 시련' : isGod ? (side === 'magye' ? '신 토벌 선포' : '신에 대한 반역') : '성전 침공 선포'), [side, isGod]);

    useStageLoop(boxRef, canvasRef, (ctx, view, now) => {
        if (!startRef.current) startRef.current = now;
        const t = now - startRef.current;
        const W = view.hw * 2;

        // 성전 풍경은 바닥 윗선까지만 채우고, 그 아래에 돌바닥을 깐다
        const art = getStageArt(cast.bg);
        // 세로 화면에서는 아래 버튼에 가리지 않게 인물과 바닥을 위로 올린다
        const up = view.top < -150 ? 105 : 0;
        const horizon = 560 - up;
        if (art) {
            const h = horizon - view.top + 30;
            const k = Math.max(W / art.width, h / art.height) * (1.03 + Math.sin(now * 0.00012) * 0.02);
            ctx.save();
            ctx.beginPath();
            ctx.rect(-view.hw, view.top, W, h);
            ctx.clip();
            ctx.drawImage(art, -(art.width * k) / 2, view.top + (h - art.height * k) * 0.5, art.width * k, art.height * k);
            ctx.restore();
        }
        const ground = getStageArt('scene_war_ground.webp');
        if (ground) {
            const gw = Math.max(1280, W);
            const gh = (ground.height / ground.width) * gw;
            ctx.drawImage(ground, -gw / 2, 720 - Math.max(gh, 196 + up), gw, Math.max(gh, 196 + up));
        }
        const tone = side === 'magye' ? '160, 24, 24' : side === 'trial' ? '255, 210, 110' : '40, 60, 120';
        const shade = ctx.createLinearGradient(-view.hw, 0, view.hw * 0.3, 0);
        shade.addColorStop(0, `rgba(${tone}, 0.42)`);
        shade.addColorStop(1, `rgba(${tone}, 0)`);
        ctx.fillStyle = shade;
        ctx.fillRect(-view.hw, view.top, W, 720 - view.top);

        const s = Math.min(1, view.hw / 600);
        const enter = easeOut(clamp01(t / 1000));
        const rush = chargeAt.current ? clamp01((now - chargeAt.current) / 800) : 0;
        const ours = (x: number) => (x - 240 * (1 - enter) + rush * rush * 190) * s;
        const theirs = (x: number) => (x + 240 * (1 - enter) - rush * rush * 190) * s;
        const walking = enter < 1 || rush > 0;
        const line = idx >= 0 && !chargeAt.current ? cast.talk[idx] : null;
        const bob = (who: Speaker) => (line?.who === who ? Math.abs(Math.sin((now - lineAt.current) * 0.007)) * 9 : 0);
        const items: Array<{ y: number; paint: () => void }> = [];

        // 우리 편: 병사 대열 → 동료 → 플레이어
        if (cast.soldierUrl) {
            for (let i = 0; i < 10; i++) {
                const row = i % 2;
                const x = -440 - Math.floor(i / 2) * 62 - row * 30;
                const y = 582 + row * 92;
                items.push({ y, paint: () => drawStagePerson(ctx, cast.soldierUrl, ours(x), y, 'right', walking, now + i * 90, { size: 124 + row * 14 }) });
            }
        }
        const allySpots: Array<[number, number]> = [[-262, 600], [-300, 690], [-376, 614], [-186, 566]];
        cast.allies.forEach((a, i) => {
            const [x, y] = allySpots[i];
            items.push({
                y,
                paint: () => a.monster
                    ? drawStageMonster(ctx, a.image, '🐾', ours(x), y, true, { size: 150 })
                    : drawStagePerson(ctx, a.url, ours(x), y, 'right', walking, now, { size: 150, lift: i === cast.allyIdx ? bob('ally') : 0 })
            });
        });
        items.push({ y: 655, paint: () => drawStagePerson(ctx, cast.playerUrl, ours(-150), 655, 'right', walking, now, { size: 196, lift: bob('player') }) });

        // 상대 편
        const bossY = isGod ? 640 : 648;
        const float = isGod ? 22 + Math.sin(now * 0.0017) * 8 : 0;
        if (!isGod) {
            if (cast.guardian) {
                const awake = idx >= last - 1 || rush > 0 ? 1 : 0.86;
                items.push({ y: 590, paint: () => {
                    // 그림을 못 불러오면 이모지 대신 수호 천사가 자리를 지킨다
                    if (getFieldMonsterSprite(cast.guardian!.visualUrl, 420)) drawStageMonster(ctx, cast.guardian!.visualUrl, '', theirs(325), 596, false, { size: 250 * awake });
                    else drawStagePerson(ctx, cast.guardianUrl, theirs(325), 596, 'left', walking, now, { size: 190 * awake });
                } });
            }
            cast.guardUrls.forEach((u, i) => {
                const y = 622 + i * 62;
                items.push({ y, paint: () => drawStagePerson(ctx, u, theirs(258 + i * 96), y, 'left', walking, now + i * 120, { size: 150 }) });
            });
        }
        items.push({
            y: bossY,
            paint: () => {
                drawGlow(ctx, theirs(150), bossY - 100 - float, isGod ? 300 : 200, now, isGod ? 1.6 : 0.9, '255, 226, 150');
                drawStagePerson(ctx, cast.bossUrl, theirs(150), bossY, 'left', walking && !isGod, now, { size: isGod ? 235 : 205, lift: float + bob('boss') });
            }
        });
        ctx.save();
        ctx.translate(0, -up);
        items.sort((a, b) => a.y - b.y).forEach(i => i.paint());

        const shown = enter >= 1 && !rush;
        if (shown) {
            drawStageText(ctx, ours(-150), 686, character.name, { size: 20, color: '#cfe5ff' });
            drawStageText(ctx, theirs(150), 686, cast.bossName, { size: 20, color: '#ffe27a' });
        }
        if (line) {
            const [bx, by] = line.who === 'player' ? [ours(-150), 448] : line.who === 'ally' ? [ours(allySpots[cast.allyIdx][0]), allySpots[cast.allyIdx][1] - 160] : [theirs(150), isGod ? 388 : 438];
            drawStageBubble(ctx, view, bx, by, line.text, 24);
        }
        ctx.restore();

        // 제목
        const q = clamp01(t / 500);
        const size = Math.min(60, (view.hw * 1.7) / (title.length * 0.95));
        drawStageText(ctx, 0, view.top + (up ? 150 : 92), title, { size, color: '#ffffff', alpha: q });
        drawStageText(ctx, 0, view.top + (up ? 190 : 132), side === 'trial' ? '신의 거처' : place, { size: 25, color: '#ffe9c4', alpha: q });

        if (rush > 0) {
            ctx.fillStyle = `rgba(255, 246, 225, ${clamp01(rush * 1.5 - 0.5)})`;
            ctx.fillRect(-view.hw, view.top, W, 720 - view.top);
        }
    });

    if (!prefs.enabled) return null;
    return (
        <div className="fixed inset-0 z-[1000] bg-black select-none cursor-pointer animate-in fade-in" onClick={next} role="dialog" aria-label={title}>
            <div ref={boxRef} className="absolute inset-0">
                <canvas ref={canvasRef} className="block w-full h-full" />
            </div>
            <button
                type="button"
                onClick={e => { e.stopPropagation(); end(); }}
                className="absolute top-3 right-3 px-4 py-2 rounded-md bg-black/60 hover:bg-black/85 text-white text-sm font-bold"
            >
                건너뛰기
            </button>
            {idx >= last && !charging && (
                <button
                    type="button"
                    onClick={e => { e.stopPropagation(); charge(); }}
                    className="absolute bottom-4 left-1/2 -translate-x-1/2 px-10 py-3 rounded-md bg-[#b23a2b] hover:bg-[#c94636] text-white text-lg font-black shadow-xl"
                >
                    전투 시작
                </button>
            )}
        </div>
    );
};

export default DivineWarScene;
