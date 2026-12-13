/**
 * TheaterScene 대본 모음 2: 적국 침공 · 용병단 훈련 · 성전 강화와 증축 · 외형 변환 · 고대 대장장이 · 학생 지도 · 연금술사 승급.
 * 이미 정해진 결과를 보여 주기만 하고, 게임 수치는 다루지 않는다.
 */
import type { Character, Item, SimpleStudent } from '../types';
import type { TheaterActor, TheaterPaint, TheaterScript } from '../components/stage/TheaterScene';
import { DRILL_ART, drillOf } from '../components/stage/TrainingStage';
import { WORLD_GEOGRAPHY } from '../constants';
import { getItemImage } from './rpgIconService';
import { getBaseBuildingSpriteUrl, getBaseFacilityLevelSpriteUrl, getConstructionSpriteUrl, resolveBuildingPackKey, resolveCityCultureKey } from './cityAssetManifest';
import { clamp01, drawDust, drawGlow, drawSlash, drawStagePerson, drawStageText, easeOut, getStageArt } from '../utils/stageCanvasKit';
import { beam, being, cityArt, friends, hero, key, motes, pick, spriteOf } from './theaterScripts';
import { type WorldTheaterRequest, buildWorldTheater } from './theaterScriptsWorld';
import { type DeedTheaterRequest, buildDeedTheater } from './theaterScriptsDeeds';

// theaterScripts와 서로 불러 쓰는 사이라, 모듈이 열릴 때 바로 쓰는 값은 여기에 따로 둔다
const INTERIOR = 'city_tiles/interior_props/';
/** 받침에 맞는 조사 */
export const josa = (word: string, withEnd: string, noEnd: string) => {
    const code = (word.charCodeAt(word.length - 1) || 0) - 0xac00;
    return `${word}${code >= 0 && code < 11172 && code % 28 ? withEnd : noEnd}`;
};

export type MercIntensity = 'Low' | 'Medium' | 'High';

export type MoreTheaterRequest =
    | { kind: 'invasion'; nation: string }
    | { kind: 'invasionRetreat'; nation: string; loss: number }
    | { kind: 'invasionRepelled'; nation: string }
    | { kind: 'mercTrain'; intensity: MercIntensity; stat: string; memberIds: string[]; successIds: string[] }
    | { kind: 'templeGift'; temple: string; mode: 'power' | 'damage' | 'resistance' | 'potential'; caption: string; messengerId?: string; targetId: string }
    | { kind: 'templeBuild'; region?: string; nation?: string; temple: string; facility: 'size' | 'altar' | 'lab'; name: string; from: number; to: number }
    | { kind: 'godForm'; name: string; job: string; demon: boolean; before: string; after: string; targetId: string }
    | { kind: 'ancientForge'; item: Item; ownerId: string; from: number; to: number }
    | { kind: 'ancientTeach'; targetId: string; label: string; weaponType?: string; from: number; to: number }
    | { kind: 'studentTalk'; student: SimpleStudent; mode: 'advice' | 'praise' | 'scold'; worry?: string; mine: string; reply: string; gains: string[] }
    | { kind: 'alchemist'; targetId: string; label: string }
    | DeedTheaterRequest
    | WorldTheaterRequest;

const people = (c: Character): any[] => [...(c.companions || []), ...(c.inactiveCompanions || [])];
export const findPerson = (c: Character, id?: string): any => (!id || id === 'player' || id === (c as any).id ? c : people(c).find(v => v.id === id) || c);

/** 내지르고 돌아오는 몸짓. dir: 1이면 오른쪽으로 */
export const jab = (t: number, ms: number, dir = 1, reach = 26) => {
    const p = (((t % ms) + ms) % ms) / ms;
    const k = p < 0.4 ? -0.3 * (p / 0.4) : p < 0.52 ? -0.3 + 1.3 * ((p - 0.4) / 0.12) : 1 - clamp01((p - 0.52) / 0.34);
    return { x: k * reach * dir, rot: k * 0.13 * dir };
};
export const cheer = (t: number, i = 0) => ({ lift: Math.abs(Math.sin(t * 0.008 + i)) * 26 });
/** 저마다 다르게 헐떡이는 몸짓 */
const pant = (t: number, i = 0) => ({ lift: Math.abs(Math.sin(t * 0.006 + i * 1.7)) * 4 });

/** 피어오르는 검은 연기 */
export const smoke = ({ ctx, now }: TheaterPaint, x: number, y: number, size: number, alpha: number) => {
    if (alpha <= 0.01) return;
    ctx.save();
    for (let i = 0; i < 9; i++) {
        const p = (now * 0.00016 + i / 9) % 1;
        ctx.fillStyle = `rgba(38, 32, 34, ${0.34 * alpha * Math.sin(p * Math.PI)})`;
        ctx.beginPath();
        ctx.arc(x + Math.sin(i * 2.1 + p * 3) * size * 0.35 + p * size * 0.8, y - p * size * 3.2, size * (0.25 + p * 0.6), 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
};
/** 왼쪽 성벽에서 오른쪽으로 쏟아지는 화살 */
const arrows = ({ ctx, view, s }: TheaterPaint, t: number, n: number) => {
    ctx.save();
    ctx.strokeStyle = '#2b1c10';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
        const p = ((t + i * 170) % 1100) / 1100;
        const sx = -view.hw * 0.8 + i * 40;
        const ex = (180 + ((i * 97) % 340)) * s;
        const at = (q: number) => [sx + (ex - sx) * q, 420 + (600 - 420) * q - Math.sin(q * Math.PI) * 190];
        const [x, y] = at(p);
        const [bx, by] = at(Math.max(0, p - 0.045));
        ctx.globalAlpha = p > 0.94 ? (1 - p) * 16 : 1;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(x, y);
        ctx.stroke();
    }
    ctx.restore();
};

// ───────────── 적국 침공 ─────────────
export const enemySoldier = (nation: string) => {
    const region = Object.keys(WORLD_GEOGRAPHY).find(r => WORLD_GEOGRAPHY[r][nation]) || '';
    if (region.includes('마계')) return key('npc_soldier_magye');
    if (region.includes('아시아')) return key('npc_soldier_asia');
    return key(region.includes('유럽') ? 'npc_soldier_europe' : 'npc_soldier_modern');
};
const WALL = 'scene_mil_wall.webp';
/** 화면 오른쪽 밖에 늘어선 적군 */
const invaders = (nation: string, n: number, x: number): TheaterActor[] =>
    Array.from({ length: n }, (_, i) => ({
        id: `e${i}`, url: enemySoldier(nation), size: 140 + (i % 3) * 14, x: x + Math.floor(i / 3) * 92 + (i % 3) * 28, y: 576 + (i % 3) * 58, dir: 'left' as const
    }));
const marchBy = (n: number, x: number, extra: Record<string, any> = {}) => {
    const m: Record<string, any> = { ...extra };
    for (let i = 0; i < n; i++) m[`e${i}`] = { x: x + Math.floor(i / 3) * 92 + (i % 3) * 28 };
    return m;
};

const invasion = (c: Character, nation: string): TheaterScript => ({
    title: '적국 침공',
    sub: `${nation} 군대`,
    bg: 'scene_merc_road.webp',
    tint: 'rgba(70, 14, 8, 0.2)',
    finishLabel: '작전 세우기',
    actors: [
        { id: 'boss', name: `${nation} 사령관`, url: key('npc_elder_general'), size: 196, nameColor: '#ffb7a8', x: 180, y: 655, dir: 'left' },
        ...invaders(nation, 9, 320),
        hero(c, { x: -900, y: 655, dir: 'right' }),
        { id: 'w1', name: '성벽 경비병', url: key('npc_guard_male'), size: 172, x: -900, y: 600, dir: 'right' },
        { id: 'w2', url: key('npc_guard_female'), size: 168, x: -980, y: 700, dir: 'right' },
        ...friends(c, [{ x: -960, y: 610, dir: 'right' }, { x: -1040, y: 690, dir: 'right' }])
    ],
    beats: [
        { who: 'boss', text: pick(['국경은 이미 무너졌다. 남은 건 저 성벽 하나뿐이다!', '오늘 해가 지기 전에 저 성문을 부순다!']), ms: 2700, shake: true },
        { who: 'boss', text: '전군, 진격하라!', ms: 1900, moveMs: 1900, move: marchBy(9, -560, { boss: { x: -420 } }) },
        { bg: WALL, who: 'w1', text: '적습! 적군이 몰려옵니다! 종을 울려라!', ms: 2600, shake: true, move: { ...marchBy(9, 760), boss: { x: 900, y: 655 }, w1: { x: -300 }, w2: { x: -360 } } },
        { ms: 2300, moveMs: 2100, move: marchBy(9, 190, { boss: { x: 330 }, me: { x: -110 }, ally0: { x: -220 }, ally1: { x: -290 }, w1: { x: -400 }, w2: { x: -430 } }) },
        { caption: `${josa(nation, '이', '가')} 쳐들어왔다!`, who: 'me', text: pick(['모두 자리를 지켜라. 한 발짝도 물러서지 않는다!', '겁먹지 마라. 성벽은 아직 우리 편이다!']) }
    ],
    paintBack: p => {
        if (p.beat >= 2) {
            [-0.7, 0.72].forEach((u, i) => {
                drawGlow(p.ctx, u * p.view.hw, 420, 210, p.now + i * 300, 1.1, '255, 110, 50');
                smoke(p, u * p.view.hw, 430, 70, 0.9);
            });
        }
    },
    paintFront: p => {
        if (p.beat === 1 || p.beat === 3) [0, 1, 2, 3].forEach(i => drawDust(p.ctx, p.pos(`e${i * 2}`).x, 690, 90, ((p.t + i * 170) % 700) / 700));
        if (p.beat === 3 || p.beat === 4) arrows(p, p.t, 7);
    }
});

const invasionRetreat = (c: Character, nation: string, loss: number): TheaterScript => {
    const away = { x: -980, dir: 'left' as const };
    return {
        title: '방어 포기',
        sub: `${nation} 전선`,
        bg: WALL,
        tint: 'rgba(40, 10, 14, 0.3)',
        actors: [
            { id: 'flag', art: `${INTERIOR}merc_banner.png`, size: 104, x: 40, y: 580 },
            hero(c, { x: -70, y: 655, dir: 'right' }),
            { id: 'w1', name: '성벽 경비병', url: key('npc_guard_male'), size: 172, x: -230, y: 606, dir: 'right' },
            { id: 'w2', url: key('npc_guard_female'), size: 168, x: -330, y: 690, dir: 'right' },
            ...friends(c, [{ x: -400, y: 610, dir: 'right' }]),
            ...invaders(nation, 9, 700)
        ],
        beats: [
            { who: 'w1', text: '지휘관님, 더는 못 버팁니다! 명령을 내려 주십시오!' },
            { who: 'me', text: pick(['…성벽을 버린다. 한 명도 남기지 말고 물러나라.', '사람이 먼저다. 전원 후퇴한다!']) },
            { ms: 2100, moveMs: 2000, move: { w1: away, w2: away, ally0: away, me: { x: -420, dir: 'left' } } },
            { ms: 1900, moveMs: 1700, shake: true, move: marchBy(9, -60, { flag: { alpha: 0 }, me: { x: -1000 } }) },
            { caption: '방어선을 내주었다', who: 'e0', text: `이제 이 성벽은 ${nation}의 것이다!` }
        ],
        paintBack: p => {
            const on = p.beat < 3 ? 0.6 : 1;
            [-0.66, 0.1, 0.7].forEach((u, i) => {
                if (p.beat < 3 && i === 1) return;
                drawGlow(p.ctx, u * p.view.hw, 430, 220, p.now + i * 300, 1.5 * on, '255, 96, 40');
                smoke(p, u * p.view.hw, 440, 80, on);
            });
        },
        paintFront: p => {
            if (p.beat === 3) drawDust(p.ctx, p.pos('flag').x, 580, 130, p.t / 1100);
            if (p.beat === 4 && loss > 0) drawStageText(p.ctx, 0, 350, `전선 점유율 −${loss}%`, { size: 34, color: '#ffc4b4', alpha: clamp01((p.t - 300) / 400) });
        }
    };
};

const invasionRepelled = (c: Character, nation: string): TheaterScript => {
    const allies = friends(c, [{ x: -220, y: 606, dir: 'right' }, { x: -300, y: 690, dir: 'right' }]);
    allies.forEach((a, i) => { a.act = (b, t) => (b >= 2 ? cheer(t, i) : null); });
    return {
        title: '방어 성공',
        sub: `${nation} 전선`,
        bg: WALL,
        actors: [
            hero(c, { x: -90, y: 655, dir: 'right' }),
            ...allies,
            { id: 'w1', name: '성벽 경비병', url: key('npc_guard_male'), size: 172, x: -410, y: 610, dir: 'right', act: (b, t) => (b >= 2 ? cheer(t, 2) : null) },
            ...invaders(nation, 9, 160),
        ],
        beats: [
            { who: 'e0', text: '사령관님이 쓰러지셨다! 도망쳐!', ms: 1700, shake: true },
            { ms: 1900, moveMs: 1800, move: Object.fromEntries(Object.keys(marchBy(9, 0)).map(k => [k, { x: 1100, dir: 'right' as const }])) },
            { caption: '성벽을 지켜냈다!', who: 'w1', text: '적이 물러간다! 우리가 이겼다!' }
        ],
        paintFront: p => {
            if (p.beat === 0) arrows(p, p.t, 5);
            if (p.beat === 1) [0, 1, 2, 3].forEach(i => drawDust(p.ctx, p.pos(`e${i * 2}`).x, 690, 90, ((p.t + i * 170) % 700) / 700));
        }
    };
};

// ───────────── 용병단 합동 훈련 ─────────────
const STAT_NAME: Record<string, string> = { str: '근력', int: '지력', def: '방어', agi: '민첩', wis: '지혜', ctrl: '제어' };
const mercTrain = (c: Character, r: Extract<MoreTheaterRequest, { kind: 'mercTrain' }>): TheaterScript => {
    const hard = r.intensity === 'High';
    const pace = { Low: 1100, Medium: 800, High: 540 }[r.intensity];
    const won = new Set(r.successIds);
    const all = people(c).filter(v => r.memberIds.includes(v.id));
    // 무대에는 여섯 명까지만. 성공한 단원이 빠지지 않게 먼저 세운다
    const shown = [...all].sort((a, b) => Number(won.has(b.id)) - Number(won.has(a.id))).slice(0, 6);
    const drill = drillOf('stat', r.stat);
    const tool = DRILL_ART[drill];
    const front = Math.ceil(shown.length / 2);
    const spots = shown.map((v, i) => {
        const back = i >= front;
        const n = back ? shown.length - front : front;
        return { v, x: ((back ? i - front : i) - (n - 1) / 2) * 270 + (back ? 110 : 60), y: back ? 576 : 694, ok: won.has(v.id), i };
    });
    const total = r.memberIds.length + 1;
    const mine = won.has('player');
    const firstOk = spots.find(s => s.ok);
    const firstBad = spots.find(s => !s.ok);
    const talker = firstOk || firstBad;
    return {
        title: '용병단 합동 훈련',
        sub: `${{ Low: '저강도', Medium: '중강도', High: '고강도' }[r.intensity]} · ${STAT_NAME[r.stat] || '체력'}`,
        bg: 'scene_merc_yard.webp',
        tint: hard ? 'rgba(120, 40, 10, 0.16)' : undefined,
        props: spots.map(s => ({ path: `${INTERIOR}${tool.path}.png`, x: s.x + 84, y: s.y - 4, w: tool.w * (s.y < 600 ? 0.74 : 0.9) })),
        actors: [
            hero(c, { x: shown.length ? -470 : 0, y: 640, dir: shown.length ? 'right' : 'down' }, 184),
            ...spots.map((s): TheaterActor => ({
                id: `m${s.i}`, name: s.v.name, url: spriteOf(c, s.v), size: s.y < 600 ? 148 : 172, nameColor: '#d9f2c4', x: s.x, y: s.y, dir: 'right',
                act: (b, t) => (b === 1 || b === 2 ? (drill === 'study' ? pant(t, s.i) : jab(t + s.i * 190, pace)) : b === 3 ? (s.ok ? cheer(t, s.i) : pant(t, s.i)) : null)
            }))
        ],
        beats: [
            { who: 'me', text: { Low: '몸풀기부터 하자. 다들 자세부터 잡아!', Medium: '어제보다 한 번 더! 호흡을 맞춰라!', High: '쓰러져도 다시 일어나! 전장은 봐주지 않는다!' }[r.intensity], ms: 1900 },
            { ms: 2000 },
            { ms: 1900, ...(hard && firstBad ? { who: `m${firstBad.i}`, text: '헉… 헉… 단장님, 이건 너무합니다…!' } : {}) },
            {
                caption: r.successIds.length ? `${total}명 중 ${r.successIds.length}명 성장!` : '이번엔 성과가 없었다',
                flash: r.successIds.length > 0,
                ...(talker ? { who: `m${talker.i}`, text: talker.ok ? pick(['됐다! 이제 감이 잡혀요!', '봤습니까, 단장님?']) : pick(['다음엔 꼭 해내겠습니다…', '아직 멀었네요….']) } : {}),
                move: Object.fromEntries([...spots.map(s => [`m${s.i}`, s.ok ? { dir: 'down' as const } : { kneel: 0.8, dir: 'down' as const }]), ['me', { dir: 'down' as const }]])
            }
        ],
        paintBack: p => {
            if (p.beat !== 3) return;
            spots.filter(s => s.ok).forEach(s => motes(p, s.x * p.s, s.y, 60, 190, 12, '#ffe9a0'));
            if (mine) motes(p, p.pos('me').x, 640, 60, 200, 12, '#ffe9a0');
        },
        paintFront: p => {
            if (p.beat !== 1 && p.beat !== 2) return;
            spots.forEach(s => {
                const q = ((p.t + s.i * 190) % pace) / pace;
                const x = (s.x + 78) * p.s;
                const y = s.y - 70;
                if (drill === 'study') drawGlow(p.ctx, x, y, 80, p.now + s.i * 200, 0.5 + q, '150, 190, 255');
                else if (q > 0.5) {
                    drawSlash(p.ctx, x, y, 92, (q - 0.5) / 0.42, s.i % 2 === 1);
                    if (hard) drawDust(p.ctx, x, s.y, 70, (q - 0.5) / 0.5);
                }
            });
        }
    };
};

// ───────────── 성전: 권능 전수 · 속성 강화 · 잠재력 돌파 ─────────────
type Fx = 'rise' | 'fall' | 'bolt' | 'swirl' | 'rock';
const TEMPLE_FX: Array<[RegExp, string, Fx]> = [
    [/태양/, '255, 190, 90', 'rise'],
    [/월광/, '180, 190, 255', 'fall'],
    [/화염/, '255, 110, 50', 'rise'],
    [/해수/, '80, 170, 255', 'swirl'],
    [/빙결/, '170, 235, 255', 'fall'],
    [/전격/, '255, 236, 110', 'bolt'],
    [/질풍/, '150, 245, 205', 'swirl'],
    [/지령/, '222, 160, 90', 'rock'],
    [/강철/, '205, 214, 226', 'rock'],
    [/암연/, '176, 96, 255', 'swirl'],
    [/초화|자연/, '140, 230, 110', 'rise'],
    [/광휘/, '255, 246, 190', 'fall'],
    [/무의/, '214, 220, 235', 'swirl']
];
export const fxOf = (temple: string) => TEMPLE_FX.find(([re]) => re.test(temple)) || (['', '255, 236, 170', 'rise'] as const);

/** 신전마다 다른 기운이 대상 주위에 모인다 */
export const elementFx = (p: TheaterPaint, x: number, y: number, color: string, fx: Fx, power: number) => {
    if (power <= 0.02) return;
    const { ctx, now, view } = p;
    const a = Math.min(1, power);
    drawGlow(ctx, x, y - 80, 190, now, power * 1.2, color);
    ctx.save();
    ctx.fillStyle = `rgb(${color})`;
    ctx.strokeStyle = `rgb(${color})`;
    if (fx === 'bolt') {
        const slot = Math.floor(now / 130);
        for (let k = 0; k < 3; k++) {
            const seed = (slot * 7 + k * 13) % 11;
            if (seed > 4 + power * 4) continue;
            let px = x + (seed - 5) * 34;
            let py = view.top;
            ctx.globalAlpha = a;
            ctx.lineWidth = 6 - k;
            ctx.beginPath();
            ctx.moveTo(px, py);
            for (let i = 1; i <= 8; i++) {
                const q = i / 8;
                px = x + (seed - 5) * 34 * (1 - q) + (i === 8 ? 0 : Math.sin(seed * 3 + i * 2.7 + slot) * 34);
                py = view.top + (y - view.top) * q;
                ctx.lineTo(px, py);
            }
            ctx.stroke();
        }
    } else {
        const n = fx === 'rock' ? 16 : 34;
        for (let i = 0; i < n; i++) {
            const q = (now * 0.0004 * (1 + (i % 4) * 0.2) + i * 0.618) % 1;
            ctx.globalAlpha = a * Math.sin(q * Math.PI);
            const r = 3 + (i % 4) * 1.6;
            if (fx === 'rise') {
                // 불씨처럼 위로 솟는다
                const w = 120 * (1 - q * 0.6);
                ctx.fillRect(x + Math.sin(i * 12.9 + q * 5) * w, y - q * 300, r, r * 2.2);
            } else if (fx === 'fall') {
                ctx.fillRect(x + Math.sin(i * 12.9) * 150 + Math.sin(q * 6 + i) * 16, y - 380 + q * 380, r, r);
            } else if (fx === 'swirl') {
                const ang = i * 2.4 + now * 0.004;
                const R = 130 * (1 - q * 0.5);
                ctx.fillRect(x + Math.cos(ang) * R, y - 20 - q * 210 + Math.sin(ang) * R * 0.28, r * 2.4, r);
            } else {
                // 땅에서 떠오르는 돌조각
                const g = r * 2.6;
                ctx.save();
                ctx.translate(x + Math.sin(i * 12.9) * 150, y - q * 190);
                ctx.rotate(q * 3 + i);
                ctx.fillRect(-g / 2, -g / 2, g, g);
                ctx.restore();
            }
        }
    }
    ctx.restore();
};

const templeGift = (c: Character, r: Extract<MoreTheaterRequest, { kind: 'templeGift' }>): TheaterScript => {
    const target = findPerson(c, r.targetId);
    const giver = findPerson(c, r.messengerId);
    const alone = giver === target;
    const [, color, fx] = fxOf(r.temple);
    const deep = r.mode === 'potential';
    const last = 2;
    return {
        title: { power: '권능 전수', damage: '속성 강화', resistance: '속성 저항 강화', potential: '잠재력 돌파' }[r.mode],
        sub: r.temple,
        bg: cityArt('신계', '', r.temple),
        ground: true,
        auto: !deep,
        props: [
            { path: `${INTERIOR}element_pillar.png`, x: -330, y: 580, w: 92, glow: color },
            { path: `${INTERIOR}element_pillar.png`, x: 330, y: 580, w: 92, glow: color }
        ],
        actors: [
            ...(alone ? [] : [{ id: 'giver', name: giver.name, url: spriteOf(c, giver), size: 184, nameColor: '#ffe27a', x: -190, y: 640, dir: 'right' as const }]),
            being(c, 'who', target, { x: alone ? 0 : 60, y: 655, dir: alone ? 'down' : 'left' }, 192),
            ...(giver === c || target === c ? [] : [hero(c, { x: 300, y: 690, dir: 'left' }, 168)])
        ],
        beats: [
            { who: alone ? 'who' : 'giver', text: deep ? '네 안의 벽이 보인다. 지금 부수겠다!' : r.mode === 'power' ? '성전에 깃든 힘을 나누어 주마.' : r.mode === 'damage' ? '이 힘을 네 칼끝에 담아라.' : '이 기운이 너를 감싸 지킬 것이다.', ms: 1700, move: { who: { kneel: alone ? 0 : 1 } } },
            { ms: deep ? 2300 : 1300, shake: deep },
            { caption: r.caption, flash: true, ms: 1500, move: { who: { kneel: 0, lift: 40, dir: 'down' } } }
        ],
        paintBack: p => {
            const a = p.pos('who');
            const on = p.beat === 0 ? clamp01(p.t / 1500) * 0.5 : p.beat < last ? 0.5 + clamp01(p.t / 1200) * 0.8 : 1.3;
            if (p.beat > 0) beam(p, a.x, 655, deep ? 190 : 120, on * 0.6, color);
            elementFx(p, a.x, 655, color, fx, on);
        },
        paintFront: p => {
            const a = p.pos('who');
            const { ctx } = p;
            if (r.mode === 'resistance' && p.beat >= 1) {
                // 몸을 감싸는 둥근 막
                const q = p.beat === 1 ? easeOut(clamp01(p.t / 1100)) : 1;
                ctx.save();
                ctx.globalAlpha = 0.75 * q;
                ctx.strokeStyle = `rgb(${color})`;
                ctx.lineWidth = 6;
                ctx.beginPath();
                ctx.ellipse(a.x, a.y - a.lift - 88, 112 * q, 128 * q, 0, 0, Math.PI * 2);
                ctx.stroke();
                ctx.globalAlpha = 0.16 * q;
                ctx.fillStyle = `rgb(${color})`;
                ctx.fill();
                ctx.restore();
            }
            if (deep && p.beat === 1) {
                // 몸을 가두던 벽에 금이 간다
                const n = 1 + Math.floor(clamp01(p.t / 2000) * 7);
                ctx.save();
                ctx.strokeStyle = '#fffdf0';
                ctx.lineWidth = 5;
                for (let i = 0; i < n; i++) {
                    const ang = i * 0.9 + 0.4;
                    let px = a.x;
                    let py = a.y - 90;
                    ctx.beginPath();
                    ctx.moveTo(px, py);
                    for (let k = 1; k <= 4; k++) {
                        px = a.x + Math.cos(ang + Math.sin(k * 5 + i) * 0.35) * k * 42;
                        py = a.y - 90 + Math.sin(ang + Math.sin(k * 5 + i) * 0.35) * k * 36;
                        ctx.lineTo(px, py);
                    }
                    ctx.stroke();
                }
                ctx.restore();
            }
        }
    };
};

// ───────────── 성전 증축 ─────────────
const templeBuild = (c: Character, r: Extract<MoreTheaterRequest, { kind: 'templeBuild' }>): TheaterScript => {
    const pack = resolveBuildingPackKey(resolveCityCultureKey(r.region || '신계', r.nation, r.temple));
    const art = (lv: number) => (r.facility === 'size' ? getBaseBuildingSpriteUrl(pack, lv) : getBaseFacilityLevelSpriteUrl(r.facility === 'altar' ? 'sanctuary' : 'lab', lv));
    const w = 300;
    const worker = (id: string, url: string, x: number, y: number, dir: 'left' | 'right', name?: string): TheaterActor => ({
        id, name, url: key(url), size: 160, x, y, dir, act: (b, t) => (b === 1 ? jab(t + x, 620, dir === 'right' ? 1 : -1, 20) : b === 2 ? cheer(t, x) : null)
    });
    return {
        title: '성전 증축',
        sub: r.name,
        bg: cityArt(r.region || '신계', r.nation, r.temple),
        ground: true,
        actors: [
            { id: 'old', art: art(r.from), size: w, x: 0, y: 610 },
            { id: 'site', art: getConstructionSpriteUrl('medium'), size: w, x: 0, y: 612, alpha: 0 },
            { id: 'new', art: art(r.to), size: w + 70, x: 0, y: 612, alpha: 0 },
            worker('b1', 'npc_civil_smith', -230, 640, 'right', '석공'),
            worker('b2', 'npc_farmer_male', 230, 650, 'left'),
            worker('b3', 'npc_monk_male', -150, 694, 'right'),
            hero(c, { x: 330, y: 694, dir: 'left' }, 180)
        ],
        beats: [
            { who: 'me', text: `${josa(r.name, '을', '를')} 더 크게 넓혀 주세요.`, ms: 1700 },
            { who: 'b1', text: '돌 올려라! 하나, 둘!', ms: 2900, moveMs: 500, shake: true, move: { old: { alpha: 0 }, site: { alpha: 1 } } },
            { caption: `${r.name} Lv.${r.to}`, flash: true, moveMs: 100, move: { site: { alpha: 0 }, new: { alpha: 1 }, b1: { dir: 'down' }, b2: { dir: 'down' }, b3: { dir: 'down' } } }
        ],
        paintBack: p => {
            if (p.beat !== 2) return;
            beam(p, 0, 612, 200, 0.7);
            motes(p, 0, 610, 230 * p.s, 360, 26, '#fff0bd');
        },
        paintFront: p => {
            if (p.beat !== 1) return;
            [-190, 190, -110].forEach((x, i) => drawDust(p.ctx, x * p.s, 600 + i * 30, 120, ((p.t + i * 210) % 620) / 620));
        }
    };
};

// ───────────── 외형 변환 ─────────────
const godForm = (c: Character, r: Extract<MoreTheaterRequest, { kind: 'godForm' }>): TheaterScript => {
    const color = r.demon ? '255, 70, 50' : '255, 232, 160';
    const body = spriteOf(c, findPerson(c, r.targetId));
    return {
        title: r.demon ? '마신의 현신' : '신의 사자로',
        sub: r.name,
        bg: r.demon ? cityArt('마계', '임페리얼 제국', '제도 카르마') : cityArt('신계', '', '신의 거처'),
        ground: true,
        finishLabel: '새로운 모습으로',
        captionY: 650,
        actors: [
            { id: 'n1', url: key(r.demon ? 'npc_soldier_magye' : 'npc_nun_female'), size: 158, x: -330, y: 670, dir: 'right', kneel: 1 },
            { id: 'n2', url: key(r.demon ? 'npc_soldier_magye' : 'npc_monk_male'), size: 162, x: 330, y: 670, dir: 'left', kneel: 1 },
            { id: 'n3', url: key(r.demon ? 'npc_soldier_magye' : 'shingye_female'), size: 166, x: -430, y: 700, dir: 'right', kneel: 1 },
            { id: 'n4', url: key(r.demon ? 'npc_soldier_magye' : 'shingye_male'), size: 166, x: 430, y: 700, dir: 'left', kneel: 1 }
        ],
        beats: [
            { who: 'n1', text: r.demon ? '검은 왕좌가… 주인을 알아보고 있습니다.' : '하늘이 새로운 사자를 부르고 있습니다.', ms: 2100 },
            { ms: 2400, shake: true },
            { caption: `${r.job} ${r.name}`, flash: true }
        ],
        paintBack: p => {
            beam(p, 0, 640, 230, p.beat === 0 ? 0.35 : p.beat === 1 ? 0.35 + clamp01(p.t / 2200) : 0.9, color);
            motes(p, 0, 640, 260 * p.s, 560, 34, `rgb(${color})`);
        },
        paintFront: p => {
            // 초상이 빛 속에서 바뀐다
            const { ctx } = p;
            const next = getStageArt(r.after);
            const img = p.beat < 2 ? getStageArt(r.before) : next;
            const H = 430;
            const W = H * 0.72;
            const grow = p.beat === 2 ? 1 + 0.07 * (1 - clamp01(p.t / 500)) : 1;
            const y = p.beat === 2 ? 574 : 574 + Math.sin(p.now * 0.002) * 5;
            ctx.save();
            ctx.translate(0, y - H / 2);
            ctx.scale(grow, grow);
            ctx.fillStyle = r.demon ? '#4c120e' : '#7a5a24';
            ctx.fillRect(-W / 2 - 12, -H / 2 - 12, W + 24, H + 24);
            ctx.fillStyle = `rgb(${color})`;
            ctx.fillRect(-W / 2 - 6, -H / 2 - 6, W + 12, H + 12);
            ctx.fillStyle = '#171310';
            ctx.fillRect(-W / 2, -H / 2, W, H);
            if (img) {
                ctx.beginPath();
                ctx.rect(-W / 2, -H / 2, W, H);
                ctx.clip();
                const k = Math.max(W / img.width, H / img.height);
                ctx.drawImage(img, (-img.width * k) / 2, -H / 2, img.width * k, img.height * k);
            } else {
                // 초상이 아직 내려오지 않았으면 캐릭터 모습으로 채운다
                drawGlow(ctx, 0, 20, 200, p.now, 1, color);
                drawStagePerson(ctx, body, 0, H / 2 - 40, 'down', false, p.now, { size: 330 });
            }
            if (p.beat === 1) {
                ctx.fillStyle = `rgba(${color}, ${easeOut(clamp01(p.t / 2200))})`;
                ctx.fillRect(-W / 2, -H / 2, W, H);
            }
            ctx.restore();
        }
    };
};

// ───────────── 떠돌이 고대 대장장이 ─────────────
const CAMP = 'scene_merc_road.webp';
const FORGE_PROPS = [
    { path: `${INTERIOR}forge_furnace.png`, x: -400, y: 620, w: 210, glow: '255, 130, 50' },
    { path: `${INTERIOR}anvil.png`, x: 0, y: 700, w: 190 }
];
const sparks = ({ ctx }: TheaterPaint, x: number, y: number, q: number, seed: number) => {
    if (q < 0 || q > 1) return;
    ctx.save();
    ctx.globalAlpha = 1 - q;
    for (let i = 0; i < 24; i++) {
        const a = -Math.PI * (0.06 + ((i * 0.618 + seed * 0.21) % 1) * 0.88);
        const v = 90 + ((i * 37) % 130);
        ctx.fillStyle = i % 3 ? '#ffc45a' : '#fff4cf';
        ctx.fillRect(x + Math.cos(a) * v * q * 1.5, y + Math.sin(a) * v * q * 1.3 + q * q * 120, 5, 5);
    }
    ctx.restore();
};

const ancientForge = (c: Character, r: Extract<MoreTheaterRequest, { kind: 'ancientForge' }>): TheaterScript => {
    const image = getItemImage(r.item);
    const gain = Math.max(1, r.to - r.from);
    const HIT = 640;
    const hitMs = HIT * (gain + 2);
    const owner = findPerson(c, r.ownerId);
    return {
        title: '고대의 불꽃',
        sub: r.item.name,
        bg: CAMP,
        tint: 'rgba(30, 12, 6, 0.42)',
        props: FORGE_PROPS,
        actors: [
            { id: 'smith', name: '고대 대장장이', url: key('npc_elder_grandpa'), size: 200, nameColor: '#ffcf8a', x: -165, y: 675, dir: 'right', act: (b, t) => (b === 1 ? jab(t, HIT, 1, 18) : null) },
            being(c, 'owner', owner, { x: 220, y: 675, dir: 'left' }, 188),
            ...(owner === c ? [] : [hero(c, { x: 350, y: 640, dir: 'left' }, 168)])
        ],
        beats: [
            { who: 'smith', text: pick(['좋은 쇠로군. 아직 잠든 힘이 남아 있어.', '이 무기가 자네 얘기를 들려주는구먼.']), ms: 2000 },
            { ms: hitMs },
            { caption: `+${r.from} → +${r.to}`, flash: true, who: 'smith', text: gain >= 3 ? '허허! 나도 오랜만에 신이 나는군!' : '됐네. 이제 제 이름값을 하겠지.', move: { smith: { x: -330, dir: 'down' } } }
        ],
        paintFront: p => {
            const { ctx, now, beat, t } = p;
            const q = beat === 1 ? (t % HIT) / HIT : 0;
            const n = Math.floor(t / HIT);
            const heat = beat === 0 ? 0.1 : beat === 1 ? clamp01(t / hitMs) : 0;
            const up = beat === 2 ? easeOut(clamp01(t / 700)) : 0;
            const y = 520 - up * 110 + (up === 1 ? Math.sin(now * 0.003) * 6 : 0);
            drawGlow(ctx, 0, y, 110 + heat * 90 + up * 130, now, 0.5 + heat * 1.6 + up * 1.3, '255, 180, 80');
            const img = getStageArt(image);
            if (img) {
                const k = (112 + up * 76) / Math.max(img.width, img.height);
                ctx.save();
                ctx.translate(0, y);
                if (heat > 0.15) ctx.filter = `brightness(${(1 + heat * 0.7).toFixed(2)}) sepia(${(heat * 0.6).toFixed(2)})`;
                ctx.drawImage(img, (-img.width * k) / 2, (-img.height * k) / 2, img.width * k, img.height * k);
                ctx.restore();
            }
            if (beat === 1 && q > 0.5) {
                sparks(p, 0, y, (q - 0.5) / 0.5, n);
                drawGlow(ctx, 0, y, 200, now, 2 * (1 - (q - 0.5) / 0.5), '255, 210, 120');
            }
        }
    };
};

const ancientTeach = (c: Character, r: Extract<MoreTheaterRequest, { kind: 'ancientTeach' }>): TheaterScript => {
    const target = findPerson(c, r.targetId);
    const drill = r.weaponType ? drillOf('mastery', undefined, r.weaponType) : 'melee';
    const tool = DRILL_ART[drill];
    const swing = (b: number, t: number, on: number) => (b === on ? jab(t, 720, 1, drill === 'ranged' ? 8 : 60) : null);
    return {
        title: '고대의 비전',
        sub: r.label,
        bg: CAMP,
        tint: 'rgba(30, 12, 6, 0.36)',
        props: [{ path: `${INTERIOR}forge_furnace.png`, x: -430, y: 600, w: 180, glow: '255, 130, 50' }, { path: `${INTERIOR}${tool.path}.png`, x: 215, y: 660, w: tool.w * 1.1 }],
        actors: [
            { id: 'smith', name: '고대 대장장이', url: key('npc_elder_grandpa'), size: 196, nameColor: '#ffcf8a', x: 70, y: 660, dir: 'right', act: (b, t) => swing(b, t, 1) },
            being(c, 'who', target, { x: -170, y: 668, dir: 'right', act: (b, t) => swing(b, t, 2) }, 190),
            ...(target === c ? [] : [hero(c, { x: -330, y: 700, dir: 'right' }, 168)])
        ],
        beats: [
            { who: 'smith', text: '눈 크게 뜨고 보게. 두 번은 안 보여 주네.', ms: 1900 },
            { ms: 1500 },
            { ms: 2200, moveMs: 600, move: { smith: { x: -60, y: 590, dir: 'down' }, who: { x: 80 } } },
            { caption: `${r.label} Lv.${r.to}`, flash: true, who: 'smith', text: pick(['허허, 한 번에 알아듣는군.', '그 감각을 잊지 말게.']), move: { who: { dir: 'down', lift: 26 } } }
        ],
        paintBack: p => {
            if (p.beat !== 3) return;
            const a = p.pos('who');
            drawGlow(p.ctx, a.x, a.y - 90, 190, p.now, 1.5, '255, 200, 110');
            motes(p, a.x, a.y, 110, 240, 20, '#ffe3a0');
        },
        paintFront: p => {
            if (p.beat !== 1 && p.beat !== 2) return;
            const q = (p.t % 720) / 720;
            if (q < 0.5 || (p.beat === 2 && p.t < 600)) return;
            drawSlash(p.ctx, 205 * p.s, 575, p.beat === 1 ? 190 : 150, (q - 0.5) / 0.42, p.beat === 2, p.beat === 1 ? '#ffc868' : '#fff3d6');
            drawDust(p.ctx, 205 * p.s, 658, 90, (q - 0.5) / 0.5);
        }
    };
};

// ───────────── 학생 지도 ─────────────
/** 말풍선에 들어갈 만큼만. 앞에서부터 문장 단위로 자른다 */
const brief = (text: string, max = 58) => {
    const plain = text.replace(/["“”]/g, '').replace(/\s+/g, ' ').trim();
    const parts = plain.match(/[^.!?…]+[.!?…]*/g) || [plain];
    let out = '';
    for (const s of parts) {
        if (out && (out + s).length > max) break;
        out += s;
    }
    return out.trim();
};
const studentTalk = (c: Character, r: Extract<MoreTheaterRequest, { kind: 'studentTalk' }>): TheaterScript => {
    const scold = r.mode === 'scold';
    // 반응 글은 「상황 설명」 다음 줄부터가 학생의 말이다
    const reply = brief(r.reply.split('\n\n').slice(1).join(' ') || r.reply);
    const good = r.mode !== 'scold';
    return {
        title: { advice: '맞춤 조언', praise: '칭찬과 격려', scold: '따끔한 훈계' }[r.mode],
        sub: r.student.name,
        bg: 'scene_village_school.webp',
        finishLabel: '지도 결과 보기',
        actors: [
            hero(c, { x: -150, y: 665, dir: 'right' }, 205),
            { ...being(c, 'kid', r.student, { x: 520, y: 665, dir: 'left' }, 188), act: (b, t) => (b >= 3 && good ? { lift: Math.abs(Math.sin(t * 0.007)) * 14 } : scold && b === 2 && t < 500 ? { x: Math.sin(t * 0.06) * 5 } : null) }
        ],
        beats: [
            { ms: 1200, moveMs: 1100, move: { kid: { x: 120 } } },
            r.mode === 'advice'
                ? { who: 'kid', text: brief(r.worry || '요즘 훈련이 마음대로 되지 않아요.'), move: { kid: { kneel: 0.15 } } }
                : r.mode === 'praise' ? { who: 'kid', text: '교관님, 부르셨어요?' } : { who: 'kid', text: '(꾸벅꾸벅…)', ms: 1500, move: { kid: { kneel: 0.3 } } },
            { who: 'me', text: brief(r.mine), shake: scold },
            { who: 'kid', text: reply, move: { kid: { kneel: 0 } } },
            { caption: r.gains.slice(0, 3).join('  ') }
        ],
        paintBack: p => {
            if (p.beat < 3 || !good) return;
            const a = p.pos('kid');
            drawGlow(p.ctx, a.x, a.y - 90, 170, p.now, 1, '255, 214, 130');
            motes(p, a.x, a.y, 90, 210, 14, '#ffe9b0');
        }
    };
};

// ───────────── 연금술사 승급 ─────────────
const alchemist = (c: Character, r: Extract<MoreTheaterRequest, { kind: 'alchemist' }>): TheaterScript => {
    const who = findPerson(c, r.targetId);
    const COLORS = ['120, 220, 140', '120, 170, 255', '255, 214, 110'];
    const colorAt = (p: TheaterPaint) => (p.beat < 2 ? COLORS[0] : p.beat === 2 ? COLORS[Math.min(2, Math.floor(p.t / 900))] : COLORS[2]);
    return {
        title: '연금술사 승급식',
        sub: r.label,
        bg: 'scene_lab.webp',
        props: [
            { path: `${INTERIOR}alchemy_cauldron.png`, x: 0, y: 690, w: 200 },
            { path: `${INTERIOR}alchemy_distiller.png`, x: -380, y: 620, w: 130 },
            { path: `${INTERIOR}potion_shelf.png`, x: 400, y: 610, w: 140 }
        ],
        actors: [
            being(c, 'who', who, { x: -165, y: 680, dir: 'right', act: (b, t) => (b === 2 ? jab(t, 900, 1, 16) : b === 3 ? cheer(t) : null) }, 194),
            { id: 'chief', name: '연금술 협회장', url: key('npc_teacher_alch'), size: 190, nameColor: '#e2c6ff', x: 190, y: 668, dir: 'left' },
            hero(c, { x: 340, y: 700, dir: 'left' }, 172)
        ],
        beats: [
            { who: 'chief', text: '마지막 시험이네. 세 가지 빛을 차례로 끌어내 보게.' },
            { who: 'who', text: '…불은 약하게, 약초는 세 번에 나눠서.' },
            { ms: 3000 },
            { caption: `${r.label} 승급!`, flash: true, who: 'chief', text: '훌륭해! 오늘부터 자네를 그 이름으로 부르겠네.', move: { who: { dir: 'down' } } }
        ],
        paintFront: p => {
            const { ctx, now } = p;
            const k = Math.max(0.72, p.s);
            const y = 690 - 200 * k * 0.72;
            const color = colorAt(p);
            const on = p.beat < 2 ? 0.7 : p.beat === 2 ? 1 + (p.t % 900) / 900 : 1.8;
            drawGlow(ctx, 0, y, 130 + on * 50, now, on, color);
            motes(p, 0, y + 10, 60 * k, p.beat >= 2 ? 330 : 170, p.beat >= 2 ? 30 : 12, `rgb(${color})`);
            if (p.beat === 2) {
                // 빛이 하나씩 떠올라 남는다
                COLORS.forEach((col, i) => {
                    const q = easeOut(clamp01((p.t - i * 900) / 700));
                    if (q <= 0) return;
                    const x = (i - 1) * 100 * k * q;
                    ctx.save();
                    ctx.fillStyle = `rgb(${col})`;
                    ctx.beginPath();
                    ctx.arc(x, y - 190 * q, 11, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                    drawGlow(ctx, x, y - 190 * q, 70, now, 2 * q, col);
                });
            }
        }
    };
};

export const buildMoreTheater = (c: Character, r: MoreTheaterRequest): TheaterScript => {
    switch (r.kind) {
        case 'invasion': return invasion(c, r.nation);
        case 'invasionRetreat': return invasionRetreat(c, r.nation, r.loss);
        case 'invasionRepelled': return invasionRepelled(c, r.nation);
        case 'mercTrain': return mercTrain(c, r);
        case 'templeGift': return templeGift(c, r);
        case 'templeBuild': return templeBuild(c, r);
        case 'godForm': return godForm(c, r);
        case 'ancientForge': return ancientForge(c, r);
        case 'ancientTeach': return ancientTeach(c, r);
        case 'studentTalk': return studentTalk(c, r);
        case 'alchemist': return alchemist(c, r);
        case 'confess':
        case 'construct':
        case 'freeSlave':
        case 'mediate':
        case 'offering':
        case 'abyssBeast':
        case 'abyssFacility':
        case 'acceptQuest':
        case 'armyOrder':
        case 'envoy':
        case 'tribute':
        case 'launder':
        case 'blackMarket':
        case 'tax':
        case 'withdraw':
        case 'appoint':
        case 'match':
        case 'auctionSold':
        case 'support':
        case 'slaughter':
        case 'breeder':
        case 'part':
        case 'repair':
        case 'classUp': return buildDeedTheater(c, r);
        default: return buildWorldTheater(c, r);
    }
};
