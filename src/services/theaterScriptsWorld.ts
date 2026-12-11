/**
 * TheaterScene 대본 모음 3: 몬스터 진화 · 파견 출발 · 몬스터 돌보기 · 성전 침입자 심판 · 의형제 결의 ·
 * 신의 비호와 신성 정벌 · 농장 수확 · 도서관과 기숙사 · 장비 분해와 외형 변환 · 지역 통치.
 * 이미 정해진 결과를 보여 주기만 하고, 게임 수치는 다루지 않는다.
 */
import type { Character, Companion } from '../types';
import type { TheaterActor, TheaterPaint, TheaterProp, TheaterScript } from '../components/stage/TheaterScene';
import { DRILL_ART, drillOf } from '../components/stage/TrainingStage';
import { WORLD_GEOGRAPHY } from '../constants';
import { getConstructionSpriteUrl } from './cityAssetManifest';
import { drawFieldMonsterSprite, getFieldMonsterSprite } from './fieldMonsterSprite';
import { clamp01, drawDust, drawGlow, drawSlash, drawStagePerson, drawStageText, easeOut, getStageArt } from '../utils/stageCanvasKit';
import { beam, being, cityArt, hereArt, hero, key, motes, pick, soldierKey, spriteOf, templeArt } from './theaterScripts';
import { cheer, elementFx, enemySoldier, findPerson, fxOf, jab, josa, smoke } from './theaterScriptsLife';

const INTERIOR = 'city_tiles/interior_props/';

/** 장면마다 쓰는 배경. 전용 그림이 생기면 여기만 바꾼다 */
type Scene = Pick<TheaterScript, 'bg' | 'ground' | 'tint'>;
const SET = {
    evolve: (): Scene => ({ bg: 'scene_dungeon_hall.webp', tint: 'rgba(20, 30, 80, 0.2)' }),
    gate: (): Scene => ({ bg: 'scene_merc_road.webp' }),
    ranch: (): Scene => ({ bg: 'scene_mil_village.webp' }),
    judge: (c: Character): Scene => ({ bg: templeArt(c), ground: true }),
    moon: (): Scene => ({ bg: 'scene_merc_road.webp', tint: 'rgba(14, 20, 70, 0.46)' }),
    sky: (): Scene => ({ bg: cityArt('신계', '', '신의 거처'), ground: true }),
    field: (): Scene => ({ bg: 'scene_mil_village.webp' }),
    library: (): Scene => ({ bg: 'scene_prophet_room.webp' }),
    dorm: (): Scene => ({ bg: 'scene_village_school.webp' }),
    craft: (): Scene => ({ bg: 'scene_lab.webp' }),
    fort: (): Scene => ({ bg: 'scene_mil_wall.webp' })
};

export type MonsterCareMode = 'feed' | 'clean' | 'train' | 'harvest' | 'release';

export type WorldTheaterRequest =
    | { kind: 'evolve'; name: string; nextName: string; image?: string; from: string; to: string; element?: string; skill?: string }
    | { kind: 'depart'; mode: 'solo' | 'team' | 'scout' | 'recon' | 'war'; ids: string[]; place: string }
    | { kind: 'monsterCare'; mode: MonsterCareMode; name: string; image?: string; gain: string; stat?: string }
    | { kind: 'judge'; mode: 'execute' | 'mercy' | 'refuse'; visitor: any }
    | { kind: 'sworn'; targetId: string; title: string; accepted: boolean }
    | { kind: 'protect'; nation: string; corrupt: boolean }
    | { kind: 'crusade'; nation: string }
    | { kind: 'farmHarvest'; crops: string[]; workerIds: string[]; gains: string[] }
    | { kind: 'library'; mode: 'normal' | 'forbidden' | 'caught' }
    | { kind: 'dormRest' }
    | { kind: 'dismantle'; place: 'workshop' | 'alchemy'; images: string[]; gains: string[] }
    | { kind: 'transmute'; name: string; before?: string; after?: string; isItem: boolean; ok: boolean; targetId?: string }
    | { kind: 'fort'; mode: 'start' | 'done'; city: string; label: string }
    | { kind: 'office'; mode: 'send' | 'report'; memberId: string; city: string; label: string; stat: string; gain?: string };

/** 그림 한 장을 가운데 맞춰 그린다 */
const drawArt = (ctx: CanvasRenderingContext2D, url: string | undefined, x: number, y: number, size: number, alpha = 1) => {
    const img = url ? getStageArt(url) : null;
    if (!img || alpha <= 0.01) return false;
    const k = size / Math.max(img.width, img.height);
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.drawImage(img, x - (img.width * k) / 2, y - (img.height * k) / 2, img.width * k, img.height * k);
    ctx.restore();
    return true;
};

// ───────────── 몬스터 진화 ─────────────
const STAGES = ['알', '유아기', '성장기', '성숙기', '완전체', '궁극체', '초궁극체'];
const sizeOfStage = (stage: string) => 170 + Math.max(0, STAGES.indexOf(stage)) * 56;

/** 몬스터 모양 그대로 하얗게 채운 그림 */
const whiteCache = new Map<string, HTMLCanvasElement>();
const whiteOf = (url?: string): HTMLCanvasElement | null => {
    if (!url) return null;
    const hit = whiteCache.get(url);
    if (hit) return hit;
    const sprite = getFieldMonsterSprite(url, 420);
    if (!sprite) return null;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 440;
    const g = cv.getContext('2d');
    if (!g) return null;
    drawFieldMonsterSprite(g, sprite, 220, 420, 400, true);
    // 배경을 다 지우지 못한 그림도 있어서, 윤곽이 조금 비치게 남긴다
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(255, 255, 255, 0.8)';
    g.fillRect(0, 0, 440, 440);
    whiteCache.set(url, cv);
    return cv;
};
/** 발끝 (x, y)에 몬스터를 세운다. white: 하얗게 빛나는 정도 */
const drawBeast = (ctx: CanvasRenderingContext2D, url: string | undefined, x: number, y: number, size: number, white = 0, alpha = 1) => {
    const sprite = url ? getFieldMonsterSprite(url, 420) : null;
    ctx.save();
    ctx.globalAlpha = alpha;
    if (sprite) {
        if (white < 1) drawFieldMonsterSprite(ctx, sprite, x, y, size, true);
        const w = white > 0 ? whiteOf(url) : null;
        if (w) {
            const k = size / 400;
            ctx.globalAlpha = alpha * white;
            ctx.drawImage(w, x - 220 * k, y - 420 * k, 440 * k, 440 * k);
        }
    } else {
        // 그림이 없는 몬스터는 빛의 형상으로
        const g = ctx.createRadialGradient(x, y - size * 0.45, 0, x, y - size * 0.45, size * 0.5);
        g.addColorStop(0, 'rgba(255, 255, 255, 1)');
        g.addColorStop(0.5, 'rgba(255, 240, 190, 0.7)');
        g.addColorStop(1, 'rgba(255, 240, 190, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - size, y - size, size * 2, size * 1.1);
    }
    ctx.restore();
};
/** 사방에서 몸으로 빨려 드는 빛줄기 */
const gather = ({ ctx, now }: TheaterPaint, x: number, y: number, color: string, power: number) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgb(${color})`;
    for (let i = 0; i < 30; i++) {
        const q = (now * 0.0009 * (1 + (i % 4) * 0.25) + i * 0.618) % 1;
        const a = i * 2.4;
        const r0 = 420 * (1 - q) + 40;
        const r1 = r0 + 60 * (1 - q) + 8;
        ctx.globalAlpha = power * Math.min(1, q * 2) * 0.85;
        ctx.lineWidth = 2 + (i % 3) * 1.5;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0 * 0.7);
        ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1 * 0.7);
        ctx.stroke();
    }
    ctx.restore();
};
/** 바닥을 따라 퍼지는 충격파 */
const shock = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, q: number, color: string) => {
    if (q <= 0 || q >= 1) return;
    ctx.save();
    ctx.globalAlpha = 1 - q;
    ctx.strokeStyle = `rgb(${color})`;
    ctx.lineWidth = 16 * (1 - q) + 2;
    ctx.beginPath();
    ctx.ellipse(x, y, r * easeOut(q), r * easeOut(q) * 0.24, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
};

const evolve = (c: Character, r: Extract<WorldTheaterRequest, { kind: 'evolve' }>): TheaterScript => {
    const [, color, fx] = fxOf((r.element || '').replace(/계$/, ''));
    const small0 = sizeOfStage(r.from);
    const big0 = Math.max(small0 + 56, sizeOfStage(r.to));
    const grand = STAGES.indexOf(r.to) >= 4;
    /** 좁은 화면에서는 몬스터가 화면 밖으로 넘치지 않게 줄인다 */
    const fit = (p: TheaterPaint) => Math.min(1, (p.view.hw * 1.35) / big0);
    const X = 110;
    const Y = 650;
    const FLOAT = 70;
    return {
        title: `${r.from} → ${r.to}`,
        sub: r.name,
        ...SET.evolve(),
        finishLabel: '진화 결과 보기',
        captionY: 190,
        actors: [hero(c, { x: -380, y: 676, dir: 'right' }, 200)],
        beats: [
            { who: 'me', text: pick(['때가 됐어. 네 안의 힘을 전부 깨워 봐!', '두려워하지 마. 내가 여기서 지켜볼게!']), ms: 2000 },
            { ms: 2300, shake: true },
            { ms: grand ? 3200 : 2600, shake: true },
            { caption: `${r.to} 진화!`, flash: true, ms: 2100, move: { me: { x: -430 } } },
            { ms: 1600, shake: true, ...(r.skill ? { caption: `「${r.skill}」` } : {}) }
        ],
        paintBack: p => {
            const { ctx, beat, t, now, view } = p;
            const small = small0 * fit(p);
            const big = big0 * fit(p);
            const x = X * p.s;
            const on = beat === 0 ? 0.15 : beat === 1 ? 0.15 + clamp01(t / 2300) * 0.75 : beat === 2 ? 1 : 0.75;
            if (beat >= 1) {
                beam(p, x, Y, beat === 2 ? 210 + (grand ? 70 : 0) : 150, on * 0.8, color);
                if (grand) [-1, 1].forEach(d => beam(p, x + d * 300 * p.s, Y - 30, 70, on * 0.5, color));
            }
            if (beat === 2) {
                // 어둠이 내려앉아 빛만 남는다
                ctx.fillStyle = `rgba(4, 6, 22, ${0.42 * clamp01(t / 400)})`;
                ctx.fillRect(-view.hw, view.top - 120, view.hw * 2, 960 - view.top);
            }
            elementFx(p, x, Y, color, fx, on);

            const breathe = Math.sin(now * 0.004) * 3;
            const lift = beat === 1 ? easeOut(clamp01(t / 1500)) * FLOAT : beat === 2 ? FLOAT + Math.sin(now * 0.006) * 5 : 0;
            if (beat === 1 || beat === 2) gather(p, x, Y - lift - small * 0.5, color, beat === 1 ? clamp01(t / 900) : 1);
            if (beat === 0) drawBeast(ctx, r.image, x, Y + breathe * 0.3, small + breathe);
            else if (beat === 1) {
                const jit = clamp01(t / 2000) * 4;
                drawBeast(ctx, r.image, x + Math.sin(now * 0.07) * jit, Y - lift, small, clamp01((t - 700) / 1300));
            } else if (beat === 2) {
                // 작은 모습과 큰 모습이 점점 빠르게 번갈아 나타난다
                const q = clamp01(t / (grand ? 3000 : 2400));
                const large = Math.sin(q * q * 60) > 0.2 - q * 0.5;
                const size = large ? small + (big - small) * (0.35 + q * 0.65) : small;
                drawGlow(ctx, x, Y - lift - size * 0.5, size * 1.2, now, 1.5 + q, color);
                drawBeast(ctx, r.image, x, Y - lift, size, 1);
            } else {
                const drop = beat === 3 ? FLOAT * (1 - clamp01(t / 380) ** 2) : 0;
                const roar = beat === 4 ? jab(t, 1200, 1, 46).x : 0;
                drawGlow(ctx, x, Y - drop - big * 0.5, big * 1.15, now, 1.2, color);
                drawBeast(ctx, r.image, x + roar * p.s, Y - drop + breathe * 0.3, big + breathe, beat === 3 ? 1 - clamp01((t - 250) / 700) : 0);
            }
        },
        paintFront: p => {
            const { ctx, beat, t } = p;
            const big = big0 * fit(p);
            const x = X * p.s;
            if (beat === 3 && t > 360) {
                shock(ctx, x, Y, 620, (t - 360) / 900, color);
                shock(ctx, x, Y, 430, (t - 520) / 800, '255, 250, 225');
                [-1, 1].forEach(d => drawDust(ctx, x + d * 130 * p.s, Y, 130, (t - 360) / 900));
            }
            if (beat === 4) {
                const q = (t - 560) / 620;
                drawSlash(ctx, x + big * 0.62, Y - big * 0.45, big * 0.9, q, false, `rgb(${color})`);
                shock(ctx, x + big * 0.5, Y, 340, q, color);
            }
        }
    };
};

// ───────────── 파견 · 원정 · 전쟁 파견 출발 ─────────────
const depart = (c: Character, r: Extract<WorldTheaterRequest, { kind: 'depart' }>): TheaterScript => {
    const war = r.mode === 'war';
    const team = r.ids.map(id => findPerson(c, id)).filter(v => v && v !== c).slice(0, 6);
    const n = team.length;
    const spots = team.map((v, i) => {
        const back = n > 3 && i >= 3;
        const row = back ? n - 3 : Math.min(3, n);
        const col = back ? i - 3 : i;
        return { v, id: `m${i}`, x: 30 + (col - (row - 1) / 2) * 165 + (back ? 60 : 0), y: back ? 604 : 680 };
    });
    const order = {
        solo: `${r.place}까지 먼 길이야. 몸조심하고 다녀와.`,
        team: `목표는 ${r.place}. 서로의 등을 지켜 줘!`,
        scout: `${r.place}에서 쓸 만한 인재를 찾아 줘. 네 눈을 믿는다.`,
        recon: `${r.place} 안쪽 지형을 살펴봐 줘. 싸우지 말고 돌아와.`,
        war: `목표는 ${r.place}다. 전원, 살아서 돌아와라!`
    }[r.mode];
    const answer = {
        solo: ['다녀오겠습니다!', '걱정 마세요. 금방 돌아올게요.'],
        team: ['맡겨만 주십시오!', '이번 사냥은 우리가 끝내겠습니다!'],
        scout: ['좋은 사람을 꼭 데려오겠습니다.'],
        recon: ['길 하나도 빠뜨리지 않고 그려 오겠습니다.'],
        war: ['명을 받듭니다!', '깃발을 저 성벽에 꽂고 오겠습니다!']
    }[r.mode];
    const gone = { y: 578, scale: 0.55, dir: 'up' as const };
    const sol = key(soldierKey(c));
    const troops: TheaterActor[] = war ? [-330, 390, -250, 470].map((x, i) => ({ id: `t${i}`, url: sol, size: 150, x, y: i < 2 ? 606 : 690, dir: 'up' as const })) : [];
    const leave: Record<string, { x: number; y: number; scale: number; dir: 'up' }> = Object.fromEntries([
        ...spots.map(s => [s.id, { ...gone, x: s.x * 0.34 }]),
        ...troops.map((t, i) => [t.id, { ...gone, x: (t.x || 0) * 0.3, y: 574 + (i % 2) * 6 }])
    ]);
    const away = Object.fromEntries(Object.entries(leave).map(([id, m]) => [id, { y: 566, scale: 0.46, alpha: 0, x: m.x * 0.8 }]));
    return {
        title: { solo: '파견 출발', team: '원정대 출진', scout: '인재를 찾아서', recon: '던전 정찰', war: '침공 부대 출정' }[r.mode],
        sub: r.place,
        ...SET.gate(),
        auto: !war,
        props: war
            ? [{ path: `${INTERIOR}merc_banner.png`, x: -440, y: 600, w: 96 }, { path: `${INTERIOR}merc_banner.png`, x: 440, y: 600, w: 96 }]
            : r.mode === 'team' ? [{ path: `${INTERIOR}overland_obj_wagon.png`, x: 350, y: 596, w: 170 }] : [],
        actors: [
            ...troops,
            ...spots.map((s): TheaterActor => being(c, s.id, s.v, { x: s.x, y: s.y, dir: 'left' }, s.y < 620 ? 154 : 172)),
            hero(c, { x: -300, y: 664, dir: 'right' }, 188),
            { id: 'w1', url: key('npc_farmer_female'), size: 156, x: -450, y: 694, dir: 'right', act: (b, t) => (b >= 2 ? cheer(t, 0) : null) },
            { id: 'w2', url: key('npc_child_boy'), size: 132, x: 400, y: 694, dir: 'left', act: (b, t) => (b >= 2 ? cheer(t, 1.3) : null) }
        ],
        beats: [
            { who: 'me', text: order, ms: 2200 },
            { ...(n ? { who: 'm0', text: pick(answer) } : {}), ms: 1500, shake: war },
            { ms: 2500, moveMs: 2500, move: { ...leave, me: { dir: 'up' }, w1: { dir: 'up' }, w2: { dir: 'up' } } },
            { caption: war ? '출정!' : '무사히 돌아오길', ms: 1700, moveMs: 1400, move: away }
        ],
        paintBack: p => {
            if (p.beat >= 2) drawGlow(p.ctx, 0, 500, 260, p.now, 0.9, '255, 220, 150');
        },
        paintFront: p => {
            if (p.beat !== 2 || p.t > 1900) return;
            spots.forEach((s, i) => drawDust(p.ctx, p.pos(s.id).x, p.pos(s.id).y, 60, ((p.t + i * 190) % 640) / 640));
        }
    };
};

// ───────────── 몬스터 돌보기 ─────────────
const monsterCare = (c: Character, r: Extract<WorldTheaterRequest, { kind: 'monsterCare' }>): TheaterScript => {
    const beast = (pose: Partial<TheaterActor>, size = 220): TheaterActor => ({ id: 'beast', name: r.name, monster: r.image, size, nameColor: '#ffe27a', x: 130, y: 660, dir: 'left', ...pose });
    const base = { sub: r.name, ...SET.ranch(), auto: true };
    if (r.mode === 'release') {
        return {
            ...base,
            title: '자연으로',
            auto: false,
            actors: [hero(c, { x: -170, y: 664, dir: 'right' }), beast({ x: 90 })],
            beats: [
                { who: 'me', text: '이제 네 갈 길을 가렴. 그동안 고마웠어.' },
                { ms: 2000, moveMs: 1900, move: { beast: { x: 260, y: 590, scale: 0.62, dir: 'right' }, me: { dir: 'right' } } },
                { ms: 1500, move: { beast: { dir: 'left' } } },
                { caption: '자유롭게 떠났다', moveMs: 2000, move: { beast: { x: 470, y: 566, scale: 0.35, alpha: 0, dir: 'right' } } }
            ]
        };
    }
    if (r.mode === 'feed') {
        return {
            ...base,
            title: '먹이 주기',
            props: [{ path: `${INTERIOR}feed_trough.png`, x: 30, y: 690, w: 160 }],
            actors: [
                hero(c, { x: -190, y: 664, dir: 'right' }, 188),
                beast({ x: 620, act: (b, t) => (b === 1 ? jab(t, 420, -1, 20) : b === 2 ? cheer(t) : null) })
            ],
            beats: [
                { who: 'me', text: pick(['밥 먹자! 천천히 먹어.', '배고팠지? 많이 먹어!']), ms: 1300, moveMs: 900, move: { beast: { x: 190 } } },
                { ms: 1500 },
                { caption: r.gain, ms: 1200 }
            ],
            paintFront: p => {
                if (p.beat !== 1) return;
                // 여물통에서 튀는 먹이
                const { ctx, t } = p;
                ctx.save();
                for (let i = 0; i < 14; i++) {
                    const q = ((t + i * 91) % 520) / 520;
                    ctx.globalAlpha = 1 - q;
                    ctx.fillStyle = i % 3 ? '#e8b255' : '#9fc04e';
                    ctx.fillRect((62 + Math.sin(i * 5) * 46) * p.s, 628 - Math.sin(q * Math.PI) * (40 + (i % 5) * 12), 7, 7);
                }
                ctx.restore();
            },
            paintBack: p => {
                if (p.beat === 2) motes(p, p.pos('beast').x, 650, 90, 230, 14, '#ffb3c4');
            }
        };
    }
    if (r.mode === 'clean') {
        return {
            ...base,
            title: '깨끗하게 씻기기',
            props: [{ path: `${INTERIOR}watering_well.png`, x: -400, y: 610, w: 150 }],
            actors: [
                hero(c, { x: -110, y: 668, dir: 'right', act: (b, t) => (b === 0 ? jab(t, 520, 1, 18) : null) }, 188),
                beast({ x: 120, act: (b, t) => (b === 1 ? { x: Math.sin(t * 0.06) * 9 } : b === 2 ? cheer(t) : null) })
            ],
            beats: [
                { who: 'me', text: pick(['가만히 있어, 금방 끝나!', '여기까지 흙투성이네!']), ms: 1900 },
                { ms: 900 },
                { caption: r.gain, ms: 1200 }
            ],
            paintFront: p => {
                const { ctx, t, beat } = p;
                const x = p.pos('beast').x;
                ctx.save();
                if (beat === 0) {
                    // 끼얹는 물과 떠오르는 비누 거품
                    for (let i = 0; i < 34; i++) {
                        const q = ((t + i * 61) % 560) / 560;
                        ctx.globalAlpha = 0.9 * (1 - q * 0.6);
                        ctx.fillStyle = i % 3 ? '#8fd0ff' : '#e6f7ff';
                        ctx.fillRect(x - 130 * p.s + q * 190 * p.s + Math.sin(i * 7) * 34, 470 + q * 170 - Math.sin(q * Math.PI) * 60 + (i % 5) * 10, 5, 11);
                    }
                    for (let i = 0; i < 16; i++) {
                        const q = (t * 0.0006 + i * 0.618) % 1;
                        ctx.globalAlpha = 0.85 * Math.sin(q * Math.PI);
                        ctx.fillStyle = '#ffffff';
                        ctx.beginPath();
                        ctx.arc(x + Math.sin(i * 9) * 80, 640 - q * 190, 6 + (i % 4) * 3, 0, Math.PI * 2);
                        ctx.fill();
                    }
                } else if (beat === 1) {
                    for (let i = 0; i < 30; i++) {
                        const q = ((t + i * 37) % 420) / 420;
                        const a = i * 2.4;
                        ctx.globalAlpha = 1 - q;
                        ctx.fillStyle = '#bfe6ff';
                        ctx.fillRect(x + Math.cos(a) * (50 + q * 150), 560 + Math.sin(a) * (40 + q * 100), 6, 6);
                    }
                }
                ctx.restore();
                if (beat === 2) motes(p, x, 650, 100, 220, 18, '#fffbe0');
            }
        };
    }
    if (r.mode === 'harvest') {
        return {
            ...base,
            title: '부산물 수확',
            props: [{ path: `${INTERIOR}merc_supply_crate.png`, x: -20, y: 694, w: 100, from: 2 }],
            actors: [
                hero(c, { x: -190, y: 664, dir: 'right', act: (b, t) => (b === 1 ? jab(t, 560, 1, 14) : null) }, 188),
                beast({ x: 120, act: (b, t) => (b === 1 ? { x: Math.sin(t * 0.02) * 4 } : b === 2 ? cheer(t) : null) })
            ],
            beats: [
                { who: 'me', text: '조금만 나눠 줄래? 고마워.', ms: 1400, move: { me: { x: -60 } } },
                { ms: 1200 },
                { caption: r.gain, ms: 1300 }
            ],
            paintBack: p => {
                if (p.beat === 2) motes(p, -20 * p.s, 680, 60, 170, 12, '#ffe9a0');
            }
        };
    }
    const stat = (r.stat || 'str').toLowerCase();
    const drill = drillOf('stat', stat);
    const tool = DRILL_ART[drill];
    return {
        ...base,
        title: '몬스터 훈련',
        props: [{ path: `${INTERIOR}${tool.path}.png`, x: 270, y: 664, w: tool.w * 1.15 }],
        actors: [
            beast({ x: 50, dir: 'right', act: (b, t) => (b === 1 ? (drill === 'study' ? { lift: Math.abs(Math.sin(t * 0.006)) * 14 } : jab(t, 560, 1, 62)) : b === 2 ? cheer(t) : null) }),
            hero(c, { x: -260, y: 690, dir: 'right' }, 184)
        ],
        beats: [
            { who: 'me', text: pick(['좋아, 그 표적을 향해 힘껏!', '한 번 더! 할 수 있어!']), ms: 1300 },
            { ms: 2000 },
            { caption: r.gain, flash: true, ms: 1300 }
        ],
        paintBack: p => {
            if (p.beat === 1 && drill === 'study') drawGlow(p.ctx, p.pos('beast').x, 560, 190, p.now, 1.4, '150, 190, 255');
            if (p.beat === 2) motes(p, p.pos('beast').x, 650, 100, 240, 18, '#ffe9a0');
        },
        paintFront: p => {
            const q = (p.t % 560) / 560;
            if (p.beat !== 1 || drill === 'study' || q < 0.5) return;
            drawSlash(p.ctx, 250 * p.s, 580, 150, (q - 0.5) / 0.42, Math.floor(p.t / 560) % 2 === 1);
            drawDust(p.ctx, 250 * p.s, 662, 80, (q - 0.5) / 0.5);
        }
    };
};

// ───────────── 성전 침입자 심판 ─────────────
const judge = (c: Character, r: Extract<WorldTheaterRequest, { kind: 'judge' }>): TheaterScript => {
    const out = r.mode === 'execute';
    const visitor = being(c, 'who', r.visitor, { x: 120, y: 660, dir: 'left', kneel: 1, nameColor: '#ffb7a8' }, 186);
    const guards: TheaterActor[] = [
        { id: 'g1', url: key('shingye_male_g1'), size: 168, x: 310, y: 620, dir: 'left' },
        { id: 'g2', url: key('shingye_female_g2'), size: 162, x: 350, y: 696, dir: 'left' }
    ];
    return {
        title: { execute: '성전의 심판', mercy: '자비', refuse: '엇갈린 길' }[r.mode],
        sub: r.visitor?.name,
        ...SET.judge(c),
        props: [
            { path: `${INTERIOR}royal_brazier.png`, x: -420, y: 596, w: 78, glow: '255, 170, 80' },
            { path: `${INTERIOR}royal_brazier.png`, x: 440, y: 596, w: 78, glow: '255, 170, 80' }
        ],
        actors: [hero(c, { x: -190, y: 660, dir: 'right' }), visitor, ...guards],
        beats: out
            ? [
                { who: 'me', text: '신성한 땅을 피로 더럽힌 죄, 빛 앞에서 묻겠다.' },
                { who: 'who', text: '…후회는 없다.', ms: 1700 },
                { ms: 2000, shake: true },
                { caption: '빛으로 정화하다', flash: true, moveMs: 1500, move: { who: { lift: 130, alpha: 0 } } }
            ]
            : r.mode === 'mercy'
                ? [
                    { who: 'who', text: '…졌습니다. 벌을 내려 주십시오.' },
                    { who: 'me', text: '일어나라. 이곳은 벌보다 용서가 먼저인 곳이다.', move: { me: { x: -10 } } },
                    { who: 'who', text: '이 은혜는 평생 잊지 않겠습니다!', move: { who: { kneel: 0 } } },
                    { caption: '새로운 인연', moveMs: 1800, move: { who: { x: 260, dir: 'left' }, g1: { x: 400 }, g2: { x: 430 } } }
                ]
                : [
                    { who: 'me', text: '네 실력이 아깝구나. 우리와 함께하지 않겠나?' },
                    { who: 'who', text: '사자님의 위엄은 인정합니다. 하지만 저는 제 길을 가야 합니다.', move: { who: { kneel: 0 } } },
                    { who: 'me', text: '그래, 문은 열려 있다. 잘 가거라.', ms: 1900 },
                    { caption: '제안을 거절했다', moveMs: 2200, move: { who: { x: 820, dir: 'right' } } }
                ],
        paintBack: p => {
            const a = p.pos('who');
            if (out && p.beat >= 2) {
                const on = p.beat === 2 ? clamp01(p.t / 1600) : 1.1 - clamp01((p.t - 1200) / 1400) * 0.7;
                beam(p, a.x, 660, 170, on);
                motes(p, a.x, 650, 110, 460, p.beat === 3 ? 44 : 16, '#fff0bd', on);
            }
            if (r.mode === 'mercy' && p.beat >= 2) {
                drawGlow(p.ctx, a.x, 560, 210, p.now, 1.2, '255, 232, 160');
                motes(p, a.x, 650, 100, 260, 14, '#fff0bd');
            }
        }
    };
};

// ───────────── 의형제 · 의자매 결의 ─────────────
const petals = ({ ctx, now, view }: TheaterPaint, n: number) => {
    ctx.save();
    ctx.fillStyle = '#ffc2d6';
    for (let i = 0; i < n; i++) {
        const q = (now * 0.00008 * (1 + (i % 4) * 0.3) + i * 0.618) % 1;
        const x = -view.hw + ((i * 0.377 + q * 0.4) % 1) * view.hw * 2;
        ctx.save();
        ctx.globalAlpha = 0.9 * Math.sin(q * Math.PI);
        ctx.translate(x + Math.sin(q * 12 + i) * 26, view.top + q * (760 - view.top));
        ctx.rotate(q * 9 + i);
        ctx.beginPath();
        ctx.ellipse(0, 0, 8, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    ctx.restore();
};
const sworn = (c: Character, r: Extract<WorldTheaterRequest, { kind: 'sworn' }>): TheaterScript => {
    const pal = findPerson(c, r.targetId);
    return {
        title: `${r.title} 결의`,
        sub: `${c.name} · ${pal.name}`,
        ...SET.moon(),
        props: [
            { path: `${INTERIOR}house_tea_table.png`, x: 0, y: 628, w: 150 },
            { path: `${INTERIOR}lantern_post.png`, x: -330, y: 610, w: 62, glow: '255, 190, 100' },
            { path: `${INTERIOR}lantern_post.png`, x: 330, y: 610, w: 62, glow: '255, 190, 100' }
        ],
        actors: [hero(c, { x: -150, y: 664, dir: 'right' }, 200), being(c, 'pal', pal, { x: 150, y: 664, dir: 'left', nameColor: '#d9f2c4' }, 196)],
        beats: [
            { who: 'me', text: `${pal.name}, 우리 오늘부터 ${josa(r.title, '이', '가')} 되자.` },
            ...(r.accepted
                ? [
                    { who: 'pal', text: '…그 말을 오래 기다렸습니다. 기꺼이요.' },
                    { who: 'me', text: '태어난 날은 달라도, 같은 길을 걷겠다.', move: { me: { x: -90, y: 680, kneel: 1, dir: 'up' as const }, pal: { x: 90, y: 680, kneel: 1, dir: 'up' as const } } },
                    { who: 'pal', text: '기쁨도 슬픔도 함께 나누겠습니다.' },
                    { caption: `${josa(r.title, '이', '가')} 되었다`, flash: true, move: { me: { kneel: 0, dir: 'right' as const }, pal: { kneel: 0, dir: 'left' as const } } }
                ]
                : [
                    { who: 'pal', text: '마음은 정말 고맙습니다. 하지만 가볍게 할 맹세가 아니에요.' },
                    { who: 'me', text: '…그래. 서두르지 않을게.', ms: 1900 },
                    { who: 'pal', text: '조금만 더 시간을 쌓아 가요.', caption: '아직은 때가 아니다' }
                ])
        ],
        paintBack: p => {
            if (!r.accepted || p.beat < 2) return;
            beam(p, 0, 690, 180, p.beat === 4 ? 0.8 : 0.4, '190, 214, 255');
            motes(p, 0, 680, 200 * p.s, 380, p.beat === 4 ? 34 : 16, '#e4eeff');
        },
        paintFront: p => petals(p, 26)
    };
};

// ───────────── 신의 비호 · 신성 정벌 ─────────────
const landArt = (nation: string) => {
    const region = Object.keys(WORLD_GEOGRAPHY).find(r => WORLD_GEOGRAPHY[r][nation]);
    return cityArt(region, nation, region ? WORLD_GEOGRAPHY[region][nation].capital : undefined);
};
/** 도시를 덮는 빛의 장막 */
const dome = ({ ctx, view, now }: TheaterPaint, q: number, color: string) => {
    if (q <= 0) return;
    const rx = Math.max(330, view.hw * 0.86);
    const ry = 470 * easeOut(q);
    const y = 606;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, y, ry * 0.3, 0, y, Math.max(rx, ry));
    g.addColorStop(0, `rgba(${color}, 0.03)`);
    g.addColorStop(0.75, `rgba(${color}, 0.14)`);
    g.addColorStop(1, `rgba(${color}, 0.34)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, y, rx, ry, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(${color}, 0.9)`;
    ctx.lineWidth = 7;
    ctx.stroke();
    // 장막을 타고 흐르는 빛
    for (let i = 0; i < 5; i++) {
        const a = Math.PI * (1 + ((now * 0.00012 + i / 5) % 1));
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.8 * q})`;
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.ellipse(0, y, rx, ry, 0, a, Math.min(Math.PI * 2, a + 0.14));
        ctx.stroke();
    }
    ctx.restore();
};
const protect = (c: Character, r: Extract<WorldTheaterRequest, { kind: 'protect' }>): TheaterScript => {
    const color = r.corrupt ? '214, 90, 150' : '255, 226, 140';
    const folk = ['npc_farmer_male', 'npc_elder_grandma', 'npc_child_girl', 'npc_civil_merchant', 'npc_farmer_female'];
    const spots: Array<[number, number]> = [[-330, 620], [-180, 690], [10, 640], [200, 694], [340, 622]];
    const sky = SET.sky();
    return {
        title: r.corrupt ? '불경한 비호' : '신의 비호',
        sub: r.nation,
        ...sky,
        actors: [
            hero(c, { x: 0, y: 650, dir: 'up', aura: color }, 204),
            { id: 'p1', url: key('npc_nun_female'), size: 160, x: -250, y: 676, dir: 'right', kneel: 1 },
            { id: 'p2', url: key('npc_monk_male'), size: 164, x: 250, y: 676, dir: 'left', kneel: 1 },
            ...folk.map((k, i): TheaterActor => ({ id: `f${i}`, url: key(k), size: i === 2 ? 130 : 156, x: spots[i][0], y: spots[i][1], dir: 'up', alpha: 0, act: (b, t) => (b === 3 && !r.corrupt ? cheer(t, i) : null) }))
        ],
        beats: [
            { who: 'me', text: `${josa(r.nation, '을', '를')} 나의 빛 아래 두겠다.` },
            { ms: 2000, shake: true },
            { bg: landArt(r.nation), ground: true, ms: 2700, shake: true, move: { me: { x: 0, y: 1400 }, p1: { y: 1400 }, p2: { y: 1400 }, ...Object.fromEntries(folk.map((_, i) => [`f${i}`, { alpha: 1 }])) } },
            {
                caption: r.corrupt ? '성전의 위엄이 흔들린다' : `${josa(r.nation, '이', '가')} 빛의 보호를 받는다`,
                who: 'f1',
                text: r.corrupt ? '저런 나라까지 감싸다니… 성전도 변했구먼.' : '오오… 신께서 우리를 지켜 주신다!',
                move: Object.fromEntries(folk.map((_, i) => [`f${i}`, { dir: 'down' as const, ...(r.corrupt ? {} : { kneel: i % 2 ? 0.8 : 0 }) }]))
            }
        ],
        paintBack: p => {
            if (p.beat < 2) {
                beam(p, 0, 650, 200, p.beat === 0 ? 0.3 : 0.3 + clamp01(p.t / 1600), color);
                motes(p, 0, 650, 240 * p.s, 460, 30, `rgb(${color})`);
            } else dome(p, p.beat === 2 ? clamp01((p.t - 300) / 1900) : 1, color);
        },
        paintFront: p => {
            if (p.beat >= 2) motes(p, 0, 700, p.view.hw * 0.8, 560, 30, `rgb(${color})`, 0.8);
        }
    };
};
const crusade = (c: Character, r: Extract<WorldTheaterRequest, { kind: 'crusade' }>): TheaterScript => {
    const host = ['shingye_male_g1', 'shingye_female_g2', 'shingye_male', 'shingye_female', 'shingye_male_g1', 'shingye_female_g2'];
    const enemies = [0, 1, 2, 3, 4].map((i): TheaterActor => ({ id: `e${i}`, url: enemySoldier(r.nation), size: 152, x: 230 + (i % 3) * 90, y: 600 + (i % 3) * 44, dir: 'left', alpha: 0 }));
    return {
        title: '신성 정벌',
        sub: r.nation,
        ...SET.sky(),
        finishLabel: '전투 시작',
        actors: [
            hero(c, { x: 0, y: 610, dir: 'down', aura: '255, 232, 160' }, 200),
            ...host.map((k, i): TheaterActor => ({ id: `h${i}`, url: key(k), size: 160, x: (i % 3 - 1) * 230 + (i > 2 ? 110 : 0) - 50, y: i > 2 ? 706 : 662, dir: 'up' })),
            ...enemies
        ],
        beats: [
            { who: 'me', text: `${r.nation}의 오만을 더는 두고 보지 않겠다!` },
            { who: 'h1', text: '전군, 빛의 문을 열어라!', ms: 1700, shake: true, flash: true },
            {
                bg: landArt(r.nation), ground: true, ms: 1900, shake: true,
                move: {
                    me: { x: -170, y: 656, lift: 620, dir: 'right' },
                    ...Object.fromEntries(host.map((_, i) => [`h${i}`, { x: -290 - (i % 3) * 80, y: 600 + (i % 3) * 46, lift: 640 + i * 40, dir: 'right' as const }])),
                    ...Object.fromEntries(enemies.map(e => [e.id, { alpha: 1 }]))
                },
                who: 'e0', text: '하늘에서 뭔가 내려온다!'
            },
            { ms: 1400, moveMs: 700, shake: true, move: { me: { lift: 0 }, ...Object.fromEntries(host.map((_, i) => [`h${i}`, { lift: 0 }])) } },
            { caption: `${r.nation} 정벌 개시!`, flash: true }
        ],
        paintBack: p => {
            if (p.beat === 1) beam(p, 0, 640, 320, clamp01(p.t / 1200));
            if (p.beat === 2 || p.beat === 3) [-170, -330, -470].forEach((x, i) => beam(p, x * p.s, 660, 80, (p.beat === 3 ? 1 : clamp01((p.t - 500 - i * 200) / 600)) * 0.8));
        },
        paintFront: p => {
            if (p.beat === 3 && p.t > 380) {
                shock(p.ctx, p.pos('me').x, 660, 420, (p.t - 380) / 800, '255, 240, 190');
                [-170, -330].forEach(x => drawDust(p.ctx, x * p.s, 664, 130, (p.t - 380) / 800));
            }
        }
    };
};

// ───────────── 농장 수확 ─────────────
const CROP_ART: Array<[RegExp, string]> = [
    [/밀|쌀|벼|wheat|rice/, 'wheat'],
    [/옥수수|corn/, 'corn'],
    [/감자|고구마|양파|마늘|당근|인삼|만드라|potato|onion|garlic|carrot|ginseng|mandrake/, 'potato'],
    [/약초|상추|양배추|herb|lettuce|cabbage/, 'herb'],
    [/딸기|토마토|수박|strawberry|tomato|watermelon/, 'strawberry'],
    [/포도|grape/, 'grape'],
    [/황금|세계수|golden|world_tree/, 'golden_apple']
];
const farmHarvest = (c: Character, r: Extract<WorldTheaterRequest, { kind: 'farmHarvest' }>): TheaterScript => {
    const wild = r.crops.length === 0;
    const artOf = (name: string) => `${INTERIOR}farm_ready_${CROP_ART.find(([re]) => re.test(name))?.[1] || 'magic'}.png`;
    const plots: Array<{ path: string; x: number; y: number; w: number }> = wild
        ? [['hunt_prop_tree', -330, 606, 190], ['overland_obj_herb', -60, 690, 92], ['hunt_prop_tree', 110, 598, 180], ['overland_obj_herb', 190, 694, 92]].map(([n, x, y, w]) => ({ path: `${INTERIOR}${n}.png`, x: x as number, y: y as number, w: w as number }))
        : Array.from({ length: 6 }, (_, i) => ({ path: artOf(r.crops[i % r.crops.length]), x: -330 + (i % 3) * 190 + (i > 2 ? 50 : 0), y: i > 2 ? 700 : 622, w: 116 }));
    const hired = r.workerIds.map(id => findPerson(c, id)).filter(v => v && v !== c).slice(0, 3);
    const place: Array<[number, number]> = [[-250, 660], [-40, 620], [60, 704]];
    const work = (i: number) => (b: number, t: number) => (b === 0 ? jab(t + i * 170, 600, 1, 18) : b === 2 ? cheer(t, i) : null);
    const hands: TheaterActor[] = hired.length
        ? hired.map((v, i) => being(c, `w${i}`, v, { x: place[i][0], y: place[i][1], dir: 'right', nameColor: '#d9f2c4', act: work(i) }, 166))
        : ['npc_farmer_male', 'npc_farmer_female'].map((k, i) => ({ id: `w${i}`, url: key(k), size: 164, x: place[i][0], y: place[i][1], dir: 'right' as const, act: work(i) }));
    const CART = { x: 400, y: 640 };
    return {
        title: wild ? '농장 주변 채집' : '수확의 시간',
        ...SET.field(),
        auto: true,
        props: [
            ...plots.map((p): TheaterProp => ({ ...p, to: wild ? 9 : 0 })),
            { path: `${INTERIOR}overland_obj_wagon.png`, x: CART.x, y: CART.y, w: 210 }
        ],
        actors: [...hands, hero(c, { x: 280, y: 690, dir: 'left', act: (b, t) => (b === 2 ? cheer(t, 2) : null) }, 180)],
        beats: [
            { ms: 1600 },
            { ms: 1000 },
            { caption: r.gains.slice(0, 3).join('  '), ms: 1500 }
        ],
        paintFront: p => {
            const { ctx, beat, t } = p;
            if (beat === 0) plots.forEach((q, i) => drawDust(ctx, q.x * p.s, q.y, 60, ((t + i * 150) % 600) / 600));
            if (beat === 1) {
                // 거둔 작물이 수레로 날아가 실린다
                plots.forEach((o, i) => {
                    const q = clamp01((t - i * 70) / 560);
                    if (q >= 1) return;
                    const x = (o.x + (CART.x - o.x) * q) * p.s;
                    drawArt(ctx, wild ? `${INTERIOR}overland_obj_herb.png` : o.path, x, o.y - 40 + (CART.y - 90 - o.y + 40) * q - Math.sin(q * Math.PI) * 190, 84 * (1 - q * 0.35));
                });
            }
            if (beat === 2) motes(p, CART.x * p.s, CART.y - 40, 90, 200, 16, '#ffe9a0');
        }
    };
};

// ───────────── 도서관 · 기숙사 ─────────────
const STAND = 'scroll_pedestal.png';
const library = (c: Character, r: Extract<WorldTheaterRequest, { kind: 'library' }>): TheaterScript => {
    const dark = r.mode !== 'normal';
    const caught = r.mode === 'caught';
    const purple = '176, 96, 255';
    return {
        title: dark ? '금서 구역' : '도서관의 일주일',
        ...SET.library(),
        ...(dark ? { tint: 'rgba(16, 8, 40, 0.5)' } : {}),
        props: [
            { path: `${INTERIOR}bookshelf.png`, x: -390, y: 606, w: 170 },
            { path: dark ? 'dungeon/arcane_bookshelf.png' : `${INTERIOR}bookshelf.png`, x: 400, y: 606, w: 170, ...(dark ? { glow: purple } : {}) },
            { path: `${INTERIOR}${STAND}`, x: 70, y: 660, w: 112 }
        ],
        actors: [
            hero(c, { x: dark ? -420 : -50, y: 668, dir: 'right' }),
            ...(caught ? [{ id: 'lib', name: '사서', url: key('npc_teacher_lib'), size: 190, nameColor: '#ffb7a8', x: 800, y: 650, dir: 'left' as const }] : [])
        ],
        beats: dark
            ? [
                { who: 'me', text: '(발소리 죽이고… 아무도 없지?)', ms: 2200, moveMs: 2000, move: { me: { x: -50 } } },
                { ms: 1900, shake: true },
                ...(caught
                    ? [
                        { who: 'lib', text: '거기 누구야! 당장 그 책 내려놔!', shake: true, moveMs: 600, move: { lib: { x: 230 }, me: { x: -150 } } },
                        { caption: '들켰다!', who: 'me', text: '죄, 죄송합니다…!', move: { me: { kneel: 0.8 } } }
                    ]
                    : [
                        { who: 'me', text: '글자가… 머릿속으로 흘러 들어와…!', ms: 2100 },
                        { caption: '금지된 지식을 얻었다', flash: true, move: { me: { dir: 'down' as const } } }
                    ])
            ]
            : [
                { who: 'me', text: '신력이 처음 갈라진 시대의 기록이라… 재밌겠는걸.', ms: 2200 },
                { ms: 3000 },
                { caption: '지력 +2   지혜 +2', who: 'me', text: '벌써 일주일이나 지났네!', move: { me: { dir: 'down' } } }
            ],
        paintBack: p => {
            const x = 70 * p.s;
            if (!dark) {
                drawGlow(p.ctx, x, 560, 190, p.now, 1.1, '255, 206, 130');
                return;
            }
            const on = p.beat === 0 ? 0.35 : p.beat === 1 ? 0.35 + clamp01(p.t / 1600) : caught ? 0.5 : 1.4;
            drawGlow(p.ctx, x, 560, 200, p.now, on, purple);
            if (p.beat >= 1 && !(caught && p.beat > 1)) elementFx(p, p.beat === 1 ? x : p.pos('me').x, 660, purple, 'swirl', on);
            if (p.beat >= 1) smoke(p, x, 560, 60, on * 0.8);
        },
        paintFront: p => {
            const { ctx, view, beat, t, now } = p;
            // 펼쳐진 책에서 떠오르는 책장
            if (beat >= 1) {
                ctx.save();
                for (let i = 0; i < 9; i++) {
                    const q = (now * 0.00025 + i / 9) % 1;
                    ctx.save();
                    ctx.globalAlpha = Math.sin(q * Math.PI) * 0.95;
                    ctx.translate(70 * p.s + Math.sin(i * 2.3 + q * 4) * 90, 540 - q * 210);
                    ctx.rotate(Math.sin(now * 0.002 + i) * 0.6);
                    ctx.fillStyle = dark ? '#cdb6e8' : '#f6ead0';
                    ctx.fillRect(-13, -17, 26, 34);
                    ctx.fillStyle = dark ? '#51307a' : '#8d7653';
                    [-9, -3, 3, 9].forEach(y => ctx.fillRect(-8, y, 16, 2));
                    ctx.restore();
                }
                ctx.restore();
            }
            if (!dark && beat === 1) {
                // 일주일 동안 낮과 밤이 바뀐다
                const day = Math.min(7, 1 + Math.floor((t / 3000) * 7));
                ctx.fillStyle = `rgba(8, 12, 44, ${0.16 + 0.34 * (0.5 + 0.5 * Math.sin((t / 3000) * Math.PI * 14))})`;
                ctx.fillRect(-view.hw, view.top - 120, view.hw * 2, 960 - view.top);
                drawStageText(ctx, 0, 210, `${day}일째`, { size: 52, color: '#ffe9c4' });
            }
        }
    };
};
const dormRest = (c: Character): TheaterScript => ({
    title: '기숙사의 밤',
    ...SET.dorm(),
    auto: true,
    props: [{ path: `${INTERIOR}house_bed_single.png`, x: 60, y: 640, w: 180 }],
    actors: [hero(c, { x: -160, y: 668, dir: 'right', act: (b, t) => (b === 2 ? cheer(t) : null) }, 188)],
    beats: [
        { who: 'me', text: '하암… 오늘은 푹 자야지.', ms: 1600, moveMs: 1200, move: { me: { x: -40 } } },
        { ms: 2400, moveMs: 350, move: { me: { x: 40, y: 630, alpha: 0 } } },
        { who: 'me', text: '개운하다! 새 아침이야!', caption: '체력과 마력 회복', ms: 1900, moveMs: 400, move: { me: { x: -120, y: 668, alpha: 1, dir: 'down' } } }
    ],
    paintFront: p => {
        const { ctx, view, beat, t, now } = p;
        const night = beat === 0 ? clamp01(t / 1600) * 0.3 : beat === 1 ? 0.6 : 0.6 * (1 - clamp01(t / 600));
        ctx.fillStyle = `rgba(8, 12, 46, ${night})`;
        ctx.fillRect(-view.hw, view.top - 120, view.hw * 2, 960 - view.top);
        if (beat === 1) {
            [0, 1, 2].forEach(i => {
                const q = (now * 0.0005 + i / 3) % 1;
                drawStageText(ctx, 100 * p.s + q * 70, 530 - q * 130, 'Z', { size: 30 + q * 26, color: '#dfe9ff', alpha: Math.sin(q * Math.PI) });
            });
        }
        if (beat === 2) motes(p, p.pos('me').x, 650, 80, 220, 16, '#c8ffd2');
    }
});

// ───────────── 장비 분해 · 외형 변환 ─────────────
/** 그림을 조각내어 흩뿌린다 (q: 0 멀쩡함 ~ 1 사라짐) */
const shatter = (ctx: CanvasRenderingContext2D, url: string, x: number, y: number, size: number, q: number) => {
    const img = getStageArt(url);
    if (!img) return;
    const k = size / Math.max(img.width, img.height);
    const N = 5;
    const sw = img.width / N;
    const sh = img.height / N;
    ctx.save();
    ctx.globalAlpha = 1 - clamp01((q - 0.55) / 0.45);
    for (let i = 0; i < N; i++) {
        for (let j = 0; j < N; j++) {
            const dx = i - (N - 1) / 2;
            const dy = j - (N - 1) / 2;
            const go = easeOut(q) * (60 + ((i * 7 + j * 13) % 5) * 22);
            ctx.save();
            ctx.translate(x + dx * sw * k + dx * go, y + dy * sh * k + dy * go * 0.7 - Math.sin(q * Math.PI) * 60 + q * q * 70);
            ctx.rotate(q * (i - j) * 1.1);
            ctx.drawImage(img, i * sw, j * sh, sw, sh, (-sw * k) / 2, (-sh * k) / 2, sw * k + 0.6, sh * k + 0.6);
            ctx.restore();
        }
    }
    ctx.restore();
};
const dismantle = (c: Character, r: Extract<WorldTheaterRequest, { kind: 'dismantle' }>): TheaterScript => {
    const forge = r.place === 'workshop';
    const list = r.images.slice(0, 5);
    const color = forge ? '255, 190, 90' : '150, 180, 255';
    const HIT = 620;
    const y = forge ? 520 : 470;
    const at = (i: number, s: number) => (i - (list.length - 1) / 2) * 112 * Math.max(0.7, s);
    return {
        title: forge ? '장비 분해' : '마력 환원',
        ...SET.craft(),
        auto: true,
        props: forge
            ? [{ path: `${INTERIOR}anvil.png`, x: 0, y: 690, w: 190 }, { path: `${INTERIOR}forge_furnace.png`, x: 390, y: 620, w: 190, glow: '255, 130, 50' }]
            : [{ path: `${INTERIOR}alchemy_cauldron.png`, x: 0, y: 696, w: 190 }, { path: `${INTERIOR}potion_shelf.png`, x: 400, y: 612, w: 140 }],
        actors: [hero(c, { x: -190, y: 676, dir: 'right', act: (b, t) => (b === 0 ? jab(t, HIT, 1, 18) : null) }, 194)],
        beats: [
            { ms: HIT * 2 },
            { ms: 1000, shake: true },
            { caption: r.gains.slice(0, 2).join('  ') || '분해 완료', ms: 1500 }
        ],
        paintFront: p => {
            const { ctx, beat, t, now } = p;
            const heat = beat === 0 ? clamp01(t / (HIT * 2)) : 1;
            if (beat < 2) drawGlow(ctx, 0, y, 170, now, 0.5 + heat * 1.3, color);
            list.forEach((url, i) => {
                const x = at(i, p.s);
                const bob = Math.sin(now * 0.004 + i) * 5 + (beat === 0 && t % HIT > HIT * 0.5 ? Math.sin(t * 0.09) * 5 * heat : 0);
                if (beat === 0) drawArt(ctx, url, x, y + bob, 104);
                else if (beat === 1) shatter(ctx, url, x, y, 104, clamp01(t / 950));
            });
            if (beat === 0 && forge && t % HIT > HIT * 0.5) drawGlow(ctx, 0, y + 50, 180, now, 2 * (1 - (t % HIT) / HIT), '255, 220, 140');
            if (beat === 2) {
                // 남은 결정이 떠오른다
                const q = easeOut(clamp01(t / 500));
                [-1, 0, 1].forEach(i => {
                    drawGlow(ctx, i * 92 * p.s, 520 - q * 40, 90, now + i * 200, q * 1.3, color);
                    drawArt(ctx, `${INTERIOR}${forge ? 'mine_rare_crystal' : 'mine_mana_stone'}.png`, i * 92 * p.s, 520 - q * 40 + Math.sin(now * 0.004 + i) * 6, 92, q);
                });
                motes(p, 0, 560, 170 * p.s, 220, 20, `rgb(${color})`);
            }
        }
    };
};
const transmute = (c: Character, r: Extract<WorldTheaterRequest, { kind: 'transmute' }>): TheaterScript => {
    const color = r.ok ? '170, 150, 255' : '150, 130, 150';
    const body = r.isItem || !r.targetId ? '' : spriteOf(c, findPerson(c, r.targetId));
    return {
        title: '외형 변환',
        sub: r.name,
        ...SET.craft(),
        captionY: 640,
        props: [{ path: 'dungeon/magic_circle.png', x: 0, y: 706, w: 380 }],
        actors: [
            hero(c, { x: -330, y: 690, dir: 'right' }, 186),
            { id: 'alch', name: '연금술사', url: key('npc_teacher_alch'), size: 182, nameColor: '#e2c6ff', x: 330, y: 690, dir: 'left', act: (b, t) => (b === 1 ? jab(t, 900, -1, 14) : null) }
        ],
        beats: [
            { who: 'alch', text: '마력이 자리를 잡을 때까지 눈을 떼지 마세요.', ms: 1900 },
            { ms: 2400, shake: true },
            r.ok ? { caption: '새로운 모습!', flash: true } : { caption: '변환 실패', who: 'alch', text: '마력이 엉켜 버렸어요… 모습은 그대로예요.', shake: true }
        ],
        paintBack: p => {
            const on = p.beat === 0 ? 0.35 : p.beat === 1 ? 0.35 + clamp01(p.t / 2000) : r.ok ? 1 : 0.15;
            beam(p, 0, 690, 180, on * 0.8, color);
            elementFx(p, 0, 690, color, 'swirl', on);
        },
        paintFront: p => {
            const { ctx, beat, t, now } = p;
            const done = beat === 2 && r.ok;
            const url = done ? r.after : r.before;
            const y = 410 + Math.sin(now * 0.002) * 6;
            const grow = done ? 1 + 0.1 * (1 - clamp01(t / 450)) : 1;
            ctx.save();
            ctx.translate(beat === 1 ? Math.sin(now * 0.06) * 4 * clamp01(t / 2000) : 0, y);
            ctx.scale(grow, grow);
            if (r.isItem) {
                drawGlow(ctx, 0, 0, 190, now, 1.2, color);
                drawArt(ctx, url, 0, 0, 220);
                if (beat === 1) drawGlow(ctx, 0, 0, 170, now, clamp01(t / 2200) * 3, '255, 255, 255');
            } else {
                const H = 310;
                const W = H * 0.76;
                ctx.fillStyle = '#3b2f52';
                ctx.fillRect(-W / 2 - 11, -H / 2 - 11, W + 22, H + 22);
                ctx.fillStyle = `rgb(${color})`;
                ctx.fillRect(-W / 2 - 5, -H / 2 - 5, W + 10, H + 10);
                ctx.fillStyle = '#171310';
                ctx.fillRect(-W / 2, -H / 2, W, H);
                ctx.beginPath();
                ctx.rect(-W / 2, -H / 2, W, H);
                ctx.clip();
                const img = url ? getStageArt(url) : null;
                if (img) {
                    const k = Math.max(W / img.width, H / img.height);
                    ctx.drawImage(img, (-img.width * k) / 2, -H / 2, img.width * k, img.height * k);
                } else if (body) drawStagePerson(ctx, body, 0, H / 2 - 24, 'down', false, now, { size: 250 });
                if (beat === 1) {
                    ctx.fillStyle = `rgba(255, 255, 255, ${easeOut(clamp01(t / 2300)) * (r.ok ? 1 : 0.6 + 0.4 * Math.sin(t * 0.03))})`;
                    ctx.fillRect(-W / 2, -H / 2, W, H);
                }
            }
            ctx.restore();
            if (beat === 2 && !r.ok) smoke(p, 0, 520, 110, 1.4 * (1 - clamp01((t - 900) / 2400)));
        }
    };
};

// ───────────── 지역 통치 ─────────────
const fort = (c: Character, r: Extract<WorldTheaterRequest, { kind: 'fort' }>): TheaterScript => {
    const start = r.mode === 'start';
    const sol = key(soldierKey(c));
    const worker = (id: string, url: string, x: number, y: number, dir: 'left' | 'right', name?: string): TheaterActor => ({
        id, name, url, size: 160, x, y, dir, act: (b, t) => (start && b >= 1 ? jab(t + Math.abs(x) * 3, 620, dir === 'right' ? 1 : -1, 20) : !start && b >= 1 ? cheer(t, x) : null)
    });
    return {
        title: start ? '방어 진지 착공' : '방어 진지 준공',
        sub: `${r.city} · ${r.label}`,
        ...SET.fort(),
        props: start
            ? [{ path: getConstructionSpriteUrl('medium'), x: 80, y: 622, w: 300, from: 1 }, { path: `${INTERIOR}merc_supply_crate.png`, x: -170, y: 606, w: 92 }]
            : [
                { path: `${INTERIOR}watchtower_ballista.png`, x: -190, y: 620, w: 190 },
                { path: `${INTERIOR}watchtower_ballista.png`, x: 250, y: 620, w: 190, flip: true },
                { path: `${INTERIOR}merc_banner.png`, x: 30, y: 600, w: 110 }
            ],
        actors: [
            hero(c, { x: -330, y: 676, dir: 'right' }),
            worker('b1', start ? key('npc_civil_smith') : sol, -70, 662, 'right', start ? '공사 감독' : '수비대장'),
            worker('b2', start ? key('npc_farmer_male') : sol, 250, 668, 'left'),
            worker('b3', sol, 130, 704, 'left'),
            worker('b4', sol, 380, 700, 'left')
        ],
        beats: start
            ? [
                { who: 'me', text: `이 자리에 ${josa(r.label, '을', '를')} 세운다. 서둘러 주게!` },
                { who: 'b1', text: '돌부터 날라라! 하나, 둘!', ms: 2500, shake: true, flash: true },
                { caption: '공사를 시작했다' }
            ]
            : [
                { who: 'b1', text: `${josa(r.label, '이', '가')} 완성됐습니다! 이제 쉽게 뚫리지 않을 겁니다.` },
                { caption: `${r.label} 완공!`, flash: true, who: 'me', text: '고생 많았다. 오늘은 모두 푹 쉬어라!' }
            ],
        paintBack: p => {
            if (!start && p.beat === 1) motes(p, 30 * p.s, 640, 330 * p.s, 420, 30, '#fff0bd');
        },
        paintFront: p => {
            if (start && p.beat >= 1) [-20, 200, 110].forEach((x, i) => drawDust(p.ctx, x * p.s, 640 + i * 24, 110, ((p.t + i * 210) % 620) / 620));
        }
    };
};
const office = (c: Character, r: Extract<WorldTheaterRequest, { kind: 'office' }>): TheaterScript => {
    const guard = r.stat === 'security';
    const m = findPerson(c, r.memberId);
    const folk = guard ? ['npc_civil_merchant', 'npc_farmer_female', 'npc_child_boy'] : ['npc_elder_grandma', 'npc_farmer_male', 'npc_child_girl'];
    const OFFICE = 'scene_mil_office.webp';
    if (r.mode === 'send') {
        return {
            title: '시정 임무',
            sub: `${r.city} · ${r.label}`,
            bg: OFFICE,
            auto: true,
            actors: [hero(c, { x: -150, y: 650, dir: 'right' }), being(c, 'who', m, { x: 160, y: 664, dir: 'left', nameColor: '#d9f2c4' }, 188)],
            beats: [
                { who: 'me', text: guard ? `${r.city}의 밤거리가 험하다고 들었어. 부탁할게.` : `${r.city} 사람들 얘기를 직접 듣고 와 줘.`, ms: 2200 },
                { who: 'who', text: guard ? '맡겨 주십시오. 골목까지 살피겠습니다.' : '네, 한 집 한 집 찾아가 보겠습니다.', ms: 2000 },
                { ms: 1500, moveMs: 1500, move: { who: { x: 820, dir: 'right' } } }
            ]
        };
    }
    return {
        title: '시정 임무 보고',
        sub: `${r.city} · ${r.label}`,
        bg: cityArt(c.currentLocation?.region, c.currentLocation?.nation, r.city) || hereArt(c),
        ground: true,
        actors: [
            being(c, 'who', m, { x: -60, y: 660, dir: 'right', nameColor: '#d9f2c4' }, 190),
            ...folk.map((k, i): TheaterActor => ({ id: `f${i}`, url: key(k), size: i === 2 ? 132 : 158, x: 130 + i * 120, y: 630 + (i % 2) * 60, dir: 'left', act: (b, t) => (b <= 1 ? cheer(t, i) : null) })),
            ...(guard ? [{ id: 'bad', name: '소매치기', url: key('npc_merc_red'), size: 168, nameColor: '#ffb7a8', x: -230, y: 660, dir: 'right' as const, kneel: 1 }] : []),
            hero(c, { x: -900, y: 650, dir: 'right' })
        ],
        props: guard ? [] : [{ path: `${INTERIOR}merc_supply_crate.png`, x: 30, y: 694, w: 100, to: 1 }],
        beats: [
            { who: 'who', text: guard ? '이제 안심하세요. 이 거리는 제가 지킵니다!' : '식량입니다. 어려운 일은 무엇이든 말씀하세요!' },
            { who: 'f0', text: guard ? '덕분에 밤에도 가게를 열 수 있겠어요!' : '아이고, 이렇게 직접 와 주시다니… 고맙수.' },
            {
                bg: OFFICE, who: 'who', text: '다녀왔습니다. 모두 잘 해결됐습니다!', caption: r.gain,
                move: { who: { x: 160, y: 664, dir: 'left' }, me: { x: -150 }, bad: { x: 1500 }, f0: { x: 1500 }, f1: { x: 1500 }, f2: { x: 1500 } }
            }
        ]
    };
};

export const buildWorldTheater = (c: Character, r: WorldTheaterRequest): TheaterScript => {
    switch (r.kind) {
        case 'evolve': return evolve(c, r);
        case 'depart': return depart(c, r);
        case 'monsterCare': return monsterCare(c, r);
        case 'judge': return judge(c, r);
        case 'sworn': return sworn(c, r);
        case 'protect': return protect(c, r);
        case 'crusade': return crusade(c, r);
        case 'farmHarvest': return farmHarvest(c, r);
        case 'library': return library(c, r);
        case 'dormRest': return dormRest(c);
        case 'dismantle': return dismantle(c, r);
        case 'transmute': return transmute(c, r);
        case 'fort': return fort(c, r);
        case 'office': return office(c, r);
    }
};
