/**
 * TheaterScene 대본 모음 4: 내가 하는 고백 · 기지 공사 · 노예 해방 · 갈등 중재와 합동 훈련 · 성전 봉헌과 정제 ·
 * 마계 심연 강화 · 의뢰 수락 · 군 작전과 외교 사절 호위.
 * 이미 정해진 결과를 보여 주기만 하고, 게임 수치는 다루지 않는다.
 */
import { ClassTier, type Character } from '../types';
import type { TheaterActor, TheaterPaint, TheaterProp, TheaterScript } from '../components/stage/TheaterScene';
import { getBaseBuildingSpriteUrl, getBaseFacilityLevelSpriteUrl, getConstructionSpriteUrl, resolveBuildingPackKey, resolveCityCultureKey } from './cityAssetManifest';
import { STAGE_FONT, clamp01, drawDust, drawGlow, drawStageText, easeOut, getStageArt } from '../utils/stageCanvasKit';
import { beam, being, cityArt, hereArt, hero, key, motes, pick, soldierKey, spriteOf } from './theaterScripts';
import { cheer, elementFx, findPerson, fxOf, jab, josa, smoke } from './theaterScriptsLife';
import { drawArt, petals, shock } from './theaterScriptsWorld';

const INTERIOR = 'city_tiles/interior_props/';

/** 장면마다 쓰는 배경. 전용 그림이 생기면 여기만 바꾼다 */
type Scene = Pick<TheaterScript, 'bg' | 'ground' | 'tint'>;
const SET = {
    confess: (c: Character): Scene => ({ bg: hereArt(c), ground: true, tint: 'rgba(255, 120, 120, 0.15)' }),
    abyss: (c: Character): Scene => ({ bg: hereArt(c), ground: true, tint: 'rgba(50, 8, 60, 0.24)' }),
    guild: (): Scene => ({ bg: 'scene_merc_hq.webp' }),
    altar: (): Scene => ({ bg: 'scene_judge_hall.webp' })
};

export type BuildKind = 'hq' | 'facility' | 'house' | 'expand' | 'defense' | 'remodel';
export type OrderPlace = 'guild' | 'bounty' | 'demon' | 'elf' | 'beast';

export type DeedTheaterRequest =
    | { kind: 'confess'; targetId: string; ok: boolean }
    | { kind: 'construct'; mode: 'start' | 'done'; what: BuildKind; name: string; type?: string; level?: number; more?: number }
    | { kind: 'freeSlave'; targetId: string }
    | { kind: 'mediate'; mode: 'reconcile' | 'train'; aId: string; bId: string }
    | { kind: 'offering'; mode: 'gift' | 'refine'; element?: string; gains: string[]; image?: string }
    | { kind: 'abyssBeast'; name: string; image?: string; label: string }
    | { kind: 'abyssFacility'; facility: string; name: string; to: number }
    | { kind: 'acceptQuest'; place: OrderPlace; title: string; host?: string; image?: string; reward?: string }
    | { kind: 'armyOrder'; title: string }
    | { kind: 'envoy'; mode: 'start' | 'done'; nation?: string; city: string; gains?: string[] }
    | { kind: 'tribute'; mode: 'monthly' | 'annual'; nation: string; knight?: any; gains: string[] }
    | { kind: 'launder'; target: string }
    | { kind: 'blackMarket'; item: string; image?: string; price: string }
    | { kind: 'tax'; city: string; from: number; to: number; loss: number }
    | { kind: 'withdraw'; city: string; amount: string; loss: number }
    | { kind: 'appoint'; person: any; post: string; place?: string }
    | { kind: 'match'; aId: string; bId: string; ok: boolean }
    | { kind: 'auctionSold'; item: string; image?: string; price: string }
    | { kind: 'support'; mode: 'resource' | 'personnel'; helperId?: string; gain: string }
    | { kind: 'slaughter'; name: string; image?: string; product: string }
    | { kind: 'breeder'; name: string; image?: string; breederId: string; stat: string }
    | { kind: 'part'; mode: 'lover' | 'sibling'; targetId: string; title?: string }
    | { kind: 'repair'; level: number; count: number }
    | { kind: 'classUp'; tier: string; className: string; person?: any };

// ───────────── 고백 ─────────────
const heart = (ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.75, y - s * 1.1, x, y - s * 0.35);
    ctx.bezierCurveTo(x + s * 0.75, y - s * 1.1, x + s * 1.5, y - s * 0.1, x, y + s * 0.9);
    ctx.fill();
};
const confess = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'confess' }>): TheaterScript => {
    const pal = findPerson(c, r.targetId);
    return {
        title: '고백',
        sub: `${c.name} · ${pal.name}`,
        ...SET.confess(c),
        actors: [hero(c, { x: -330, y: 660, dir: 'right' }, 206), being(c, 'pal', pal, { x: 130, y: 660, dir: 'right', nameColor: '#ffd3df' }, 202)],
        beats: [
            { who: 'me', text: `${pal.name}, 잠깐 시간 괜찮아?`, moveMs: 1400, move: { me: { x: -120 } } },
            { who: 'pal', text: pick(['네? 무슨 일이에요?', '표정이 왜 그래요? 무슨 일 있어요?']), ms: 1800, move: { pal: { dir: 'left' } } },
            { who: 'me', text: pick(['오래 생각했어. 나, 너를 좋아해.', '이 말을 꼭 하고 싶었어. 좋아해.']), move: { me: { x: -90 } } },
            { ms: 1700 },
            ...(r.ok
                ? [
                    { who: 'pal', text: '저도… 당신을 좋아해요.', move: { pal: { x: 92 } } },
                    { caption: '연인이 되었다', flash: true, move: { me: { x: -58 }, pal: { x: 58 } } }
                ]
                : [
                    { who: 'pal', text: '미안해요… 아직은 준비가 안 됐어요.', move: { pal: { dir: 'down' as const } } },
                    { who: 'me', text: '…아니야. 말해 줘서 고마워.', ms: 2000, move: { me: { dir: 'down' as const } } },
                    { caption: '마음이 닿지 않았다', moveMs: 2400, move: { pal: { x: 820, dir: 'right' as const } } }
                ])
        ],
        paintBack: p => {
            if (p.beat === 3) {
                // 대답을 기다리는 두근거림
                const beat = Math.pow(Math.max(0, Math.sin(p.t * 0.009)), 6);
                drawGlow(p.ctx, 0, 570, 250 + beat * 70, p.now, 0.7 + beat, '255, 130, 160');
            }
            if (r.ok && p.beat >= 4) drawGlow(p.ctx, 0, 560, 320, p.now, p.beat === 5 ? 1.5 : 0.9, '255, 150, 180');
        },
        paintFront: p => {
            petals(p, r.ok || p.beat < 4 ? 30 : 10);
            if (!r.ok || p.beat < 4) return;
            p.ctx.save();
            for (let i = 0; i < (p.beat === 5 ? 14 : 6); i++) {
                const q = (p.now * 0.00028 + i * 0.618) % 1;
                p.ctx.globalAlpha = Math.sin(q * Math.PI);
                heart(p.ctx, Math.sin(i * 12.9 + q * 3) * 210 * p.s, 600 - q * 330, 11 + (i % 4) * 5, i % 3 ? '#ff7f9f' : '#ffc0cf');
            }
            p.ctx.restore();
        }
    };
};

// ───────────── 기지 공사 ─────────────
const buildingArt = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'construct' }>): string | null => {
    const l = c.currentLocation;
    if (r.what === 'hq' || r.what === 'remodel') {
        const pack = c.base?.customBuildingPack || resolveBuildingPackKey(resolveCityCultureKey(l?.region, l?.nation, l?.city));
        return getBaseBuildingSpriteUrl(pack, r.level || c.base?.level || 1);
    }
    if (r.what === 'expand') return null;
    return getBaseFacilityLevelSpriteUrl(r.what === 'house' ? 'housing' : r.what === 'defense' ? 'defense' : r.type || 'storage', r.level || 1);
};
const construct = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'construct' }>): TheaterScript => {
    const start = r.mode === 'start';
    const art = buildingArt(c, r);
    const big = r.what === 'hq' || r.what === 'remodel';
    const w = big ? 430 : 330;
    const name = `${r.name}${r.level && r.what !== 'expand' && r.what !== 'defense' ? ` Lv.${r.level}` : ''}`;
    const site = getConstructionSpriteUrl(big ? 'hq' : 'medium');
    const worker = (id: string, k: string, x: number, y: number, dir: 'left' | 'right', label?: string): TheaterActor => ({
        id, name: label, url: key(k), size: 162, x, y, dir,
        act: (b, t) => (start ? (b === 1 ? jab(t + Math.abs(x) * 3, 620, dir === 'right' ? 1 : -1, 20) : null) : b === 0 ? jab(t + Math.abs(x) * 3, 620, dir === 'right' ? 1 : -1, 20) : cheer(t, x))
    });
    const posts: TheaterProp[] = art ? [] : [-250, -85, 85, 250].map(x => ({ path: `${INTERIOR}lantern_post.png`, x, y: 606, w: 56, glow: '255, 200, 110', from: start ? 1 : 0 }));
    return {
        title: start ? '공사 시작' : '공사 완공',
        sub: name,
        bg: 'scene_fort_site.webp',
        auto: start,
        props: posts,
        actors: [
            ...(art
                ? [
                    { id: 'site', art: site, size: w, x: 0, y: 616, alpha: start ? 0 : 1 },
                    ...(start ? [] : [{ id: 'new', art, size: w + 30, x: 0, y: 616, alpha: 0 }])
                ]
                : []),
            worker('b1', 'npc_civil_smith', -270, 650, 'right', '현장 감독'),
            worker('b2', 'npc_farmer_male', 270, 656, 'left'),
            worker('b3', 'npc_civil_youth', -170, 702, 'right'),
            worker('b4', 'npc_farmer_female', 180, 704, 'left'),
            hero(c, { x: 400, y: 690, dir: 'left' }, 186)
        ],
        beats: start
            ? [
                { who: 'me', text: `여기에 ${josa(r.name, '을', '를')} ${r.what === 'expand' || r.what === 'remodel' ? '시작해 주세요' : '지어 주세요'}.`, ms: 1800 },
                { who: 'b1', text: pick(['자, 돌부터 날라라! 하나, 둘!', '기둥 세워라! 천천히, 똑바로!']), ms: 2500, moveMs: 500, shake: true, move: { site: { alpha: 1 } } },
                { caption: '공사를 시작했다', ms: 1500 }
            ]
            : [
                { who: 'b1', text: '마지막 하나만 더 올리면 끝이다!', ms: 2100, shake: true },
                { caption: `${name} 완공!`, flash: true, ms: 2300, moveMs: 120, move: { site: { alpha: 0 }, new: { alpha: 1 }, b1: { dir: 'down' }, b2: { dir: 'down' }, b3: { dir: 'down' }, b4: { dir: 'down' } } },
                { who: 'me', text: r.more ? `다른 공사 ${r.more}곳까지 전부 끝났네. 모두 고생 많았어요!` : pick(['훌륭해요. 기지가 점점 모양을 갖춰 가네요.', '수고 많으셨어요. 잘 쓰겠습니다!']) }
            ],
        paintBack: p => {
            if (start || p.beat === 0) return;
            beam(p, 0, 620, 220, p.beat === 1 ? 0.8 : 0.35);
            motes(p, 0, 620, 260 * p.s, 380, 28, '#fff0bd');
        },
        paintFront: p => {
            if (p.beat === (start ? 1 : 0)) [-190, 190, -60, 90].forEach((x, i) => drawDust(p.ctx, x * p.s, 606 + (i % 3) * 30, 120, ((p.t + i * 190) % 620) / 620));
            if (!start && p.beat === 1) [-1, 1].forEach(d => drawDust(p.ctx, d * 170 * p.s, 620, 170, p.t / 900));
        }
    };
};

// ───────────── 노예 해방 ─────────────
/** 쇠사슬 한 줄. q가 0보다 크면 끊어져 흩어진다 */
const chain = (ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, sag: number, q: number) => {
    const n = 9;
    ctx.save();
    ctx.globalAlpha *= 1 - clamp01((q - 0.4) / 0.6);
    for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        const side = i < n / 2 ? -1 : 1;
        const x = x0 + (x1 - x0) * u + side * q * (60 + i * 13);
        const y = y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag - q * (90 + ((i * 37) % 60)) + q * q * 230;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((i % 2 ? 0.5 : -0.3) + q * side * (3 + i));
        [['#1c1f26', 6.5], ['#aab2c0', 3]].forEach(([color, w]) => {
            ctx.strokeStyle = color as string;
            ctx.lineWidth = w as number;
            ctx.beginPath();
            ctx.ellipse(0, 0, 10, 6.5, 0, 0, Math.PI * 2);
            ctx.stroke();
        });
        ctx.restore();
    }
    ctx.restore();
};
const freeSlave = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'freeSlave' }>): TheaterScript => {
    const pal = findPerson(c, r.targetId);
    return {
        title: '속박의 끝',
        sub: pal.name,
        bg: hereArt(c),
        ground: true,
        tint: 'rgba(255, 180, 90, 0.1)',
        actors: [hero(c, { x: -230, y: 660, dir: 'right' }, 204), being(c, 'pal', pal, { x: 110, y: 660, dir: 'left', kneel: 1, nameColor: '#ffe6b8' }, 200)],
        beats: [
            { who: 'me', text: `고개 들어, ${pal.name}. 이 사슬은 이제 필요 없어.`, moveMs: 1300, move: { me: { x: -70 } } },
            { who: 'pal', text: '네…? 그게 무슨 말씀이신지…', ms: 1900 },
            { ms: 1500, shake: true },
            { ms: 1500, flash: true, shake: true },
            { who: 'pal', text: '손이… 가벼워요. 정말 가도 되는 건가요?', move: { pal: { kneel: 0 } } },
            { who: 'me', text: '이제 명령은 없어. 네가 가고 싶은 길로 가면 돼.' },
            { caption: '자유를 되찾았다', who: 'pal', text: '감사합니다… 이 은혜는 평생 잊지 않겠습니다.' }
        ],
        paintBack: p => {
            if (p.beat < 3) return;
            const a = p.pos('pal');
            beam(p, a.x, 665, 170, p.beat === 3 ? 1 : 0.5);
            motes(p, a.x, 660, 150 * p.s, 420, 26, '#fff0bd');
        },
        paintFront: p => {
            if (p.beat > 3) return;
            const a = p.pos('pal');
            const jit = p.beat === 2 ? Math.sin(p.now * 0.08) * 3 * clamp01(p.t / 900) : 0;
            const q = p.beat === 3 ? clamp01(p.t / 1200) : 0;
            const y = a.y - 72 + jit;
            if (p.beat === 2) drawGlow(p.ctx, a.x, y + 10, 130, p.now, clamp01(p.t / 1200) * 1.6, '255, 226, 140');
            chain(p.ctx, a.x - 46, y, a.x + 46, y, 26, q);
            chain(p.ctx, a.x + 34, a.y - 12, a.x + 130, a.y + 12, 8, q);
            if (p.beat === 3) shock(p.ctx, a.x, a.y - 40, 330, p.t / 800, '255, 236, 180');
        }
    };
};

// ───────────── 갈등 중재 · 합동 훈련 ─────────────
const mediate = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'mediate' }>): TheaterScript => {
    const a = findPerson(c, r.aId);
    const b = findPerson(c, r.bId);
    if (r.mode === 'reconcile') {
        return {
            title: '화해의 자리',
            sub: `${a.name} · ${b.name}`,
            bg: 'scene_merc_tavern.webp',
            actors: [
                hero(c, { x: 0, y: 628, dir: 'down' }, 190),
                being(c, 'a', a, { x: -220, y: 672, dir: 'left', nameColor: '#d9f2c4' }, 192),
                being(c, 'b', b, { x: 220, y: 672, dir: 'right', nameColor: '#d9f2c4' }, 192)
            ],
            beats: [
                { who: 'me', text: '둘 다 앉아 봐. 오늘은 끝까지 얘기하자.' },
                { who: 'a', text: pick(['…먼저 말을 심하게 한 건 저예요.', '…솔직히, 그땐 저도 욱했어요.']), move: { a: { dir: 'right' } } },
                { who: 'b', text: pick(['나도 잘한 거 없어. 미안해.', '아니야, 내가 더 잘못했지. 미안하다.']), move: { b: { dir: 'left' } } },
                { caption: '화해했다', flash: true, move: { a: { x: -70, y: 690 }, b: { x: 70, y: 690 } } }
            ],
            paintBack: p => {
                if (p.beat < 2) {
                    [-220, 220].forEach(x => smoke(p, x * p.s, 480, 26, p.beat === 0 ? 0.9 : 0.4));
                    return;
                }
                drawGlow(p.ctx, 0, 580, 300, p.now, p.beat === 3 ? 1.5 : 0.7, '255, 206, 130');
                if (p.beat === 3) motes(p, 0, 670, 180 * p.s, 320, 24, '#ffe9b0');
            }
        };
    }
    const spar = (d: 1 | -1) => (beat: number, t: number) => (beat === 1 ? jab(t + (d > 0 ? 0 : 330), 660, d, 44) : beat === 2 ? cheer(t, d) : null);
    return {
        title: '합동 훈련',
        sub: `${a.name} · ${b.name}`,
        bg: 'scene_merc_yard.webp',
        actors: [
            hero(c, { x: -380, y: 690, dir: 'right' }, 180),
            being(c, 'a', a, { x: -190, y: 660, dir: 'right', nameColor: '#d9f2c4', act: spar(1) }, 194),
            being(c, 'b', b, { x: 190, y: 660, dir: 'left', nameColor: '#d9f2c4', act: spar(-1) }, 194)
        ],
        beats: [
            { who: 'me', text: '서로의 움직임을 읽어. 시작!', ms: 1700, move: { a: { x: -78 }, b: { x: 78 } } },
            { ms: 2800, shake: true },
            { caption: '호흡이 맞기 시작했다', flash: true, who: 'b', text: pick(['방금 그거 좋았어! 한 번 더!', '이제 눈만 봐도 알겠는데요?']) }
        ],
        paintBack: p => {
            if (p.beat === 2) motes(p, 0, 670, 180 * p.s, 320, 24, '#ffe9b0');
        },
        paintFront: p => {
            if (p.beat !== 1) return;
            const q = (p.t % 330) / 330;
            drawGlow(p.ctx, 0, 575, 90 * (1 - q) + 20, p.now, 2 * (1 - q), '255, 230, 150');
            shock(p.ctx, 0, 660, 190, q, '255, 236, 190');
            [-120, 120].forEach((x, i) => drawDust(p.ctx, x * p.s, 668, 80, ((p.t + i * 240) % 600) / 600));
        }
    };
};

// ───────────── 성전 봉헌 · 자원 정제 ─────────────
const offering = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'offering' }>): TheaterScript => {
    const gift = r.mode === 'gift';
    const [, color, fx] = gift ? (['', '255, 226, 140', 'rise'] as const) : fxOf(r.element || '');
    /** 제단 위 태양 문양의 자리 */
    const sun = (p: TheaterPaint) => 720 - 412 * p.view.cover;
    return {
        title: gift ? '신앙심 봉헌' : '성전의 결실',
        sub: gift ? undefined : r.element,
        ...SET.altar(),
        auto: true,
        actors: [
            hero(c, { x: 0, y: gift ? 700 : 690, dir: 'up' }, 200),
            { id: 'p1', url: key('npc_nun_female'), size: 162, x: -240, y: 660, dir: 'right', kneel: 1 },
            { id: 'p2', url: key('npc_monk_male'), size: 166, x: 240, y: 660, dir: 'left', kneel: 1 },
            ...(gift ? [] : [{ id: 'p3', url: key('shingye_female'), size: 162, x: -330, y: 704, dir: 'right' as const, kneel: 1 }, { id: 'p4', url: key('shingye_male'), size: 166, x: 330, y: 704, dir: 'left' as const, kneel: 1 }])
        ],
        beats: [
            { who: gift ? 'me' : 'p1', text: gift ? '이 마음을 받아 주소서.' : '한 달의 기도가 모였습니다. 부디 거두어 주세요.', ms: 1900, move: gift ? { me: { kneel: 1 } } : {} },
            { ms: 2100, shake: !gift },
            { caption: r.gains.slice(0, 3).join('   '), flash: true, ms: 1900, move: { me: { kneel: 0, dir: 'down' } } }
        ],
        paintBack: p => {
            const y = sun(p);
            const on = p.beat === 0 ? 0.3 : p.beat === 1 ? 0.3 + clamp01(p.t / 1700) : 1.2;
            drawGlow(p.ctx, 0, y, 230 + on * 60, p.now, on * 1.4, color);
            if (p.beat === 2) beam(p, 0, 690, 180, 0.8, color);
            if (!gift && p.beat >= 1) elementFx(p, 0, 640, color, fx, p.beat === 1 ? clamp01(p.t / 1500) : 0.8);
        },
        paintFront: p => {
            const { ctx, now, beat, t } = p;
            const y = sun(p);
            if (beat === 1) {
                // 기도하는 사람들에게서 나온 빛이 제단으로 흘러든다
                const from = gift ? [[p.pos('me').x, 620]] : ['p1', 'p2', 'p3', 'p4'].map(id => [p.pos(id).x, p.pos(id).y - 70]);
                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
                from.forEach(([x0, y0], k) => {
                    for (let i = 0; i < (gift ? 22 : 8); i++) {
                        const q = (now * 0.0007 + i / (gift ? 22 : 8) + k * 0.13) % 1;
                        const bend = Math.sin(q * Math.PI) * (i % 2 ? 1 : -1) * (gift ? 90 : 30) * p.s;
                        ctx.globalAlpha = Math.sin(q * Math.PI) * clamp01(t / 400);
                        ctx.fillStyle = `rgb(${color})`;
                        ctx.beginPath();
                        ctx.arc(x0 * (1 - q) + bend, y0 + (y - y0) * q, 4 + (i % 3) * 2, 0, Math.PI * 2);
                        ctx.fill();
                    }
                });
                ctx.restore();
            }
            if (beat === 2) {
                motes(p, 0, 680, 240 * p.s, 420, 30, `rgb(${color})`);
                if (r.image) {
                    const q = easeOut(clamp01(t / 900));
                    [-1, 0, 1].forEach(i => drawArt(ctx, r.image, i * 118 * p.s, y + (462 - y) * q + Math.sin(now * 0.004 + i) * 6, 88, q));
                }
            }
        }
    };
};

// ───────────── 마계: 심연 강화 ─────────────
const ABYSS = '186, 70, 255';
/** 바닥에 누운 채 천천히 도는 마법진 */
const floorCircle = ({ ctx, now }: TheaterPaint, x: number, y: number, w: number, alpha: number) => {
    const img = getStageArt('dungeon/magic_circle.png');
    if (!img) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.scale(1, 0.3);
    ctx.rotate(now * 0.0004);
    ctx.drawImage(img, -w / 2, -w / 2, w, w);
    ctx.restore();
};
const abyssBeast = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'abyssBeast' }>): TheaterScript => ({
    title: '심연 강화',
    sub: r.name,
    ...SET.abyss(c),
    auto: true,
    captionY: 190,
    actors: [hero(c, { x: -330, y: 668, dir: 'right' }, 196), { id: 'beast', name: r.name, nameColor: '#e3c2ff', monster: r.image, url: key('npc_soldier_magye'), size: 290, x: 120, y: 660, dir: 'left' }],
    beats: [
        { who: 'me', text: pick(['삼켜라. 이 도시의 어둠은 전부 네 것이다.', '견뎌 내라. 심연이 네 뼈를 다시 빚을 것이다.']), ms: 1800 },
        { ms: 2200, shake: true, moveMs: 1600, move: { beast: { lift: 46 } } },
        { caption: r.label, flash: true, shake: true, ms: 1900, moveMs: 260, move: { beast: { lift: 0, scale: 1.14 } } }
    ],
    paintBack: p => {
        const x = p.pos('beast').x;
        const on = p.beat === 0 ? 0.3 : p.beat === 1 ? 0.3 + clamp01(p.t / 1700) : 1;
        drawGlow(p.ctx, x, 540, 270, p.now, on * 1.3, ABYSS);
        floorCircle(p, x, 660, 430, 0.5 + on * 0.5);
        elementFx(p, x, 670, ABYSS, 'swirl', on);
        [-120, 120].forEach(d => smoke(p, x + d * p.s, 670, 70, on));
    },
    paintFront: p => {
        if (p.beat === 2 && p.t > 220) {
            shock(p.ctx, p.pos('beast').x, 670, 520, (p.t - 220) / 900, ABYSS);
            drawDust(p.ctx, p.pos('beast').x, 672, 180, (p.t - 220) / 900);
        }
    }
});
const ABYSS_ART: Record<string, string> = { harvester: 'dungeon/crystal_cluster.png', breeder: 'dungeon/blood_altar.png', torture: 'dungeon/prison_bars.png' };
const abyssFacility = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'abyssFacility' }>): TheaterScript => ({
    title: '심연 시설 강화',
    sub: r.name,
    ...SET.abyss(c),
    auto: true,
    actors: [
        { id: 'm1', url: key('npc_soldier_magye'), size: 166, x: -260, y: 640, dir: 'right', act: (b, t) => (b === 1 ? jab(t, 620, 1, 20) : null) },
        { id: 'm2', url: key('npc_soldier_magye'), size: 166, x: 260, y: 646, dir: 'left', act: (b, t) => (b === 1 ? jab(t + 300, 620, -1, 20) : null) },
        { id: 'core', art: ABYSS_ART[r.facility] || 'dungeon/blood_altar.png', size: 200, x: 0, y: 640 },
        hero(c, { x: -380, y: 700, dir: 'right' }, 190)
    ],
    beats: [
        { who: 'me', text: '마정석을 더 부어라. 쉬지 말고 돌려!', ms: 1700 },
        { ms: 2000, shake: true },
        { caption: `${r.name} Lv.${r.to}`, flash: true, ms: 1900, moveMs: 300, move: { core: { scale: 1.3 }, m1: { kneel: 1 }, m2: { kneel: 1 } } }
    ],
    paintBack: p => {
        const on = p.beat === 0 ? 0.35 : p.beat === 1 ? 0.35 + clamp01(p.t / 1500) : 1;
        drawGlow(p.ctx, 0, 560, 260, p.now, on * 1.3, ABYSS);
        floorCircle(p, 0, 640, 440, 0.5 + on * 0.5);
        if (p.beat === 2) beam(p, 0, 650, 170, 0.8, ABYSS);
        [-90, 90].forEach(d => smoke(p, d * p.s, 600, 60, on));
    },
    paintFront: p => {
        if (p.beat === 1) {
            // 마정석이 하나씩 빨려 들어간다
            [-240, 240, -200, 210].forEach((x, i) => {
                const q = ((p.t + i * 260) % 900) / 900;
                drawArt(p.ctx, `${INTERIOR}mine_mana_stone.png`, x * p.s * (1 - q), 600 - Math.sin(q * Math.PI) * 170 - q * 20, 56 * (1 - q * 0.5), 1 - clamp01((q - 0.85) / 0.15));
            });
        }
        if (p.beat === 2) shock(p.ctx, 0, 650, 460, p.t / 900, ABYSS);
    }
});

// ───────────── 명령서 · 의뢰서 한 장 ─────────────
interface Paper {
    head: string;
    title: string;
    foot?: string;
    image?: string;
    stamp: string;
    color: string;
}
const wrap = (ctx: CanvasRenderingContext2D, text: string, max: number, lines: number) => {
    const out: string[] = [];
    let cur = '';
    for (const ch of text) {
        if (ctx.measureText(cur + ch).width > max && cur) {
            const cut = cur.lastIndexOf(' ');
            const keep = cut > cur.length * 0.4 ? cut : cur.length;
            out.push(cur.slice(0, keep));
            cur = cur.slice(keep).trimStart();
        }
        cur += ch;
    }
    out.push(cur);
    if (out.length > lines) out[lines - 1] = `${out[lines - 1].slice(0, -1)}…`;
    return out.slice(0, lines);
};
/** 양피지 한 장을 펼치고, stampT(ms)가 지나면 도장이 쾅 찍힌다 */
const drawPaper = (p: TheaterPaint, sheet: Paper, open: number, stampT: number) => {
    if (open <= 0.01) return;
    const { ctx, view } = p;
    const w = Math.min(430, view.hw * 1.72);
    const h = sheet.image ? 372 : 270;
    const k = 0.4 + 0.6 * open;
    ctx.save();
    ctx.globalAlpha *= clamp01(open * 1.6);
    ctx.translate(0, 340 + (1 - open) * 130);
    ctx.scale(k, k);
    ctx.rotate(-0.015);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, '#f4e3ba');
    g.addColorStop(1, '#d9bd84');
    ctx.fillStyle = g;
    // 가장자리가 살짝 뜯긴 종이
    ctx.beginPath();
    const step = 22;
    for (let x = -w / 2; x <= w / 2; x += step) ctx.lineTo(x, -h / 2 + Math.sin(x * 0.7) * 3);
    for (let y = -h / 2; y <= h / 2; y += step) ctx.lineTo(w / 2 + Math.sin(y * 0.8) * 3, y);
    for (let x = w / 2; x >= -w / 2; x -= step) ctx.lineTo(x, h / 2 + Math.sin(x * 0.9) * 4);
    for (let y = h / 2; y >= -h / 2; y -= step) ctx.lineTo(-w / 2 + Math.sin(y * 0.6) * 3, y);
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6b4a22';
    ctx.font = `800 25px ${STAGE_FONT}`;
    ctx.fillText(sheet.head, 0, -h / 2 + 46);
    ctx.fillRect(-w * 0.36, -h / 2 + 60, w * 0.72, 2.5);
    let y = -h / 2 + 104;
    if (sheet.image) {
        const img = getStageArt(sheet.image);
        ctx.fillStyle = '#3a2a16';
        ctx.fillRect(-70, y - 24, 140, 140);
        if (img) {
            const s = Math.min(img.width, img.height);
            ctx.drawImage(img, (img.width - s) / 2, 0, s, s, -65, y - 19, 130, 130);
        }
        y += 152;
    }
    ctx.fillStyle = '#2d1e0e';
    ctx.font = `800 29px ${STAGE_FONT}`;
    wrap(ctx, sheet.title, w * 0.84, sheet.image ? 2 : 3).forEach((line, i) => ctx.fillText(line, 0, y + i * 37));
    if (sheet.foot) {
        ctx.fillStyle = '#6b4a22';
        ctx.font = `700 22px ${STAGE_FONT}`;
        ctx.fillText(sheet.foot, 0, h / 2 - 26);
    }
    if (stampT > 0) {
        const q = clamp01(stampT / 170);
        ctx.translate(w * 0.33, h * 0.28);
        ctx.rotate(-0.26);
        ctx.scale(2.4 - 1.4 * q, 2.4 - 1.4 * q);
        ctx.globalAlpha *= q;
        ctx.strokeStyle = sheet.color;
        ctx.fillStyle = sheet.color;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, 50, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 42, 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = `900 30px ${STAGE_FONT}`;
        ctx.fillText(sheet.stamp, 0, 11);
    }
    ctx.restore();
};
/** 1번 장면에서 펼쳐지고 2번 장면에서 도장이 찍힌다 */
const paperFront = (sheet: Paper) => (p: TheaterPaint) => {
    if (p.beat < 1) return;
    // 마지막 말이 시작되면 종이를 거둔다
    if (p.beat > 2) {
        drawPaper(p, sheet, 1 - clamp01(p.t / 350), 999);
        return;
    }
    drawPaper(p, sheet, p.beat === 1 ? easeOut(clamp01(p.t / 450)) : 1, p.beat === 2 ? p.t - 250 : 0);
};

// ───────────── 의뢰 수락 ─────────────
const acceptQuest = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'acceptQuest' }>): TheaterScript => {
    const look = {
        guild: { ...SET.guild(), who: 'npc_merc_veteran', host: '길드 접수원', head: '의뢰서', stamp: '수주', color: '#b3261e', ask: '이 의뢰로 하시겠습니까? 확인해 보시죠.', yes: '맡겠습니다.', bye: '무사히 돌아오십시오. 보수는 챙겨 두겠습니다.' },
        bounty: { ...SET.guild(), who: 'npc_merc_veteran', host: '길드 접수원', head: '현 상 수 배', stamp: '추적', color: '#b3261e', ask: '이놈은 위험합니다. 정말 쫓으실 겁니까?', yes: '내가 잡는다.', bye: '방심하지 마십시오. 이미 여럿이 당했습니다.' },
        demon: { bg: hereArt(c), ground: true, who: 'magye_male_2', host: '계약의 마인', head: '마인의 계약서', stamp: '계약', color: '#7a1fb0', ask: '이름을 적는 순간, 물러설 수 없다.', yes: '좋다. 계약하지.', bye: '계약은 성립됐다. 결과로 증명해라.' },
        elf: { bg: hereArt(c), ground: true, who: 'sylvanar_female', host: '엘프 장로', head: '숲의 부탁', stamp: '수락', color: '#2f7a3a', ask: '숲이 그대에게 도움을 청하고 있네.', yes: '제가 하겠습니다.', bye: '숲의 안녕을 위해 힘써 주게나.' },
        beast: { bg: hereArt(c), ground: true, who: 'feraldia_male', host: '투사장', head: '투기장 도전장', stamp: '도전', color: '#b3261e', ask: '이 상대를 앞에 두고도 서 있을 수 있겠나?', yes: '얼마든지. 덤벼 보라지.', bye: '너의 강함을 증명해라!' }
    }[r.place];
    return {
        title: { guild: '의뢰 수주', bounty: '현상수배 추적', demon: '마인의 계약', elf: '숲의 임무', beast: '투기장 도전' }[r.place],
        bg: look.bg,
        ground: look.ground,
        auto: true,
        actors: [hero(c, { x: -190, y: 690, dir: 'right' }, 194), { id: 'host', name: r.host || look.host, url: key(look.who), size: 194, nameColor: '#ffe27a', x: 190, y: 690, dir: 'left' }],
        beats: [
            { who: 'host', text: look.ask, ms: 1700 },
            { ms: 1500 },
            { ms: 1300, shake: true },
            { who: 'host', text: look.bye, ms: 1800 }
        ],
        paintBack: p => {
            if (r.place === 'demon' && p.beat >= 1) [-1, 1].forEach(d => drawGlow(p.ctx, d * 230 * p.s, 400, 170, p.now + d * 200, 1.3, ABYSS));
            if (r.place === 'elf') motes(p, 0, 690, p.view.hw * 0.8, 520, 26, '#c9ffb8');
            if (r.place === 'beast') [-0.8, 0.8].forEach(u => drawGlow(p.ctx, u * p.view.hw, 560, 200, p.now, 1, '255, 130, 50'));
        },
        paintFront: p => paperFront({ head: look.head, title: r.title, foot: r.reward, image: r.image, stamp: look.stamp, color: look.color })(p)
    };
};

// ───────────── 군 작전 · 외교 사절 ─────────────
const armyOrder = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'armyOrder' }>): TheaterScript => ({
    title: '작전 명령',
    bg: 'scene_mil_warroom.webp',
    auto: true,
    actors: [
        hero(c, { x: -190, y: 692, dir: 'right' }, 194),
        { id: 'boss', name: '작전 사령관', url: key('npc_elder_general'), size: 198, nameColor: '#ffe27a', x: 190, y: 688, dir: 'left' },
        { id: 's1', url: key(soldierKey(c)), size: 158, x: 360, y: 640, dir: 'left' }
    ],
    beats: [
        { who: 'boss', text: '새 작전이다. 명령서를 확인하도록.', ms: 1700 },
        { ms: 1500 },
        { ms: 1300, shake: true },
        { who: 'me', text: '명령, 받들겠습니다!', ms: 1700 }
    ],
    paintFront: paperFront({ head: '작전 명령서', title: r.title, foot: '즉시 수행할 것', stamp: '승인', color: '#b3261e' })
});
const envoy = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'envoy' }>): TheaterScript => {
    const sol = key(soldierKey(c));
    if (r.mode === 'start') {
        const off = (x: number) => ({ x: x * 0.25, y: 574, scale: 0.5, dir: 'up' as const });
        return {
            title: '외교 사절단 호위',
            sub: `${r.nation ? `${r.nation} ` : ''}${r.city}`,
            bg: 'scene_base_gate.webp',
            actors: [
                { id: 'cart', art: `${INTERIOR}overland_obj_wagon.png`, size: 230, x: 130, y: 640 },
                { id: 'env', name: '사절단장', url: key('npc_quest_noble'), size: 188, nameColor: '#ffe27a', x: 60, y: 692, dir: 'left' },
                hero(c, { x: -190, y: 690, dir: 'right' }, 194),
                { id: 's1', url: sol, size: 160, x: -340, y: 640, dir: 'right' },
                { id: 's2', url: sol, size: 160, x: 350, y: 690, dir: 'left' }
            ],
            beats: [
                { who: 'env', text: `${r.city}까지 긴 여정입니다. 잘 부탁드립니다.` },
                { who: 'me', text: '걱정 마십시오. 마차에서 눈을 떼지 않겠습니다.', ms: 2000 },
                { ms: 900, moveMs: 700, move: { env: { x: 130, y: 640, alpha: 0 } } },
                { ms: 2600, moveMs: 2500, move: { cart: off(0), me: off(-260), s1: off(-420), s2: off(380) } },
                { caption: `${r.city}로 출발!`, ms: 1700, moveMs: 1400, move: { cart: { y: 566, scale: 0.42, alpha: 0 }, me: { y: 566, scale: 0.42, alpha: 0 }, s1: { y: 566, scale: 0.42, alpha: 0 }, s2: { y: 566, scale: 0.42, alpha: 0 } } }
            ],
            paintFront: p => {
                if (p.beat === 3 && p.t < 2000) [-60, 60].forEach((x, i) => drawDust(p.ctx, p.pos('cart').x + x * p.s, p.pos('cart').y, 70, ((p.t + i * 280) % 640) / 640));
            }
        };
    }
    return {
        title: '호위 완수',
        sub: `${r.nation ? `${r.nation} ` : ''}${r.city}`,
        bg: r.nation ? cityArt(undefined, r.nation, r.city) : hereArt(c),
        ground: true,
        actors: [
            { id: 'cart', art: `${INTERIOR}overland_obj_wagon.png`, size: 230, x: -900, y: 640 },
            { id: 'env', name: '사절단장', url: key('npc_quest_noble'), size: 190, nameColor: '#ffe27a', x: -60, y: 680, dir: 'down', alpha: 0 },
            hero(c, { x: -740, y: 690, dir: 'right' }, 196),
            { id: 'king', name: '영접 대신', url: key('npc_noble_male'), size: 188, nameColor: '#cfe5ff', x: 330, y: 676, dir: 'left' },
            { id: 'g1', url: sol, size: 156, x: 420, y: 626, dir: 'left' },
            { id: 'g2', url: sol, size: 160, x: 450, y: 704, dir: 'left' }
        ],
        beats: [
            { ms: 1900, moveMs: 1800, move: { cart: { x: -150 }, me: { x: -300 } } },
            { who: 'env', text: '무사히 도착했군요! 훌륭한 호위였습니다.', move: { env: { alpha: 1, dir: 'left' }, me: { dir: 'right' } } },
            { who: 'king', text: '먼 길 오시느라 고생하셨습니다. 안으로 모시지요.', move: { king: { x: 130 }, env: { x: 10, dir: 'right' } } },
            { caption: (r.gains || []).slice(0, 2).join('   ') || '임무 완수', flash: true, who: 'me', text: '임무를 마칩니다!' }
        ],
        paintBack: p => {
            if (p.beat === 3) motes(p, 0, 690, p.view.hw * 0.7, 480, 30, '#ffe9b0');
        },
        paintFront: p => {
            if (p.beat === 0) drawDust(p.ctx, p.pos('cart').x - 60 * p.s, 650, 110, (p.t % 600) / 600);
            if (p.beat === 3 && (r.gains?.length || 0) > 2) drawStageText(p.ctx, 0, 372, r.gains![2], { size: 30, color: '#ffe9a0', alpha: clamp01((p.t - 300) / 400) });
        }
    };
};

// ───────────── 금화 ─────────────
const coin = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, turn: number) => {
    ctx.fillStyle = '#8a5a10';
    ctx.beginPath();
    ctx.ellipse(x, y, r * Math.max(0.2, Math.abs(Math.cos(turn))), r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.ellipse(x, y - 1.5, r * 0.72 * Math.max(0.2, Math.abs(Math.cos(turn))), r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
};
/** (x, y)에서 솟구쳤다가 바닥에 흩어지는 금화 */
const coinBurst = ({ ctx }: TheaterPaint, x: number, y: number, floor: number, t: number, n: number, s: number) => {
    for (let i = 0; i < n; i++) {
        const age = t - i * 26;
        if (age < 0) continue;
        const q = clamp01(age / (620 + (i % 5) * 70));
        const side = ((i * 0.618) % 1) * 2 - 1;
        const rest = floor - ((i * 7) % 26);
        const py = y + (rest - y) * q - Math.sin(q * Math.PI) * (130 + (i % 4) * 45);
        coin(ctx, x + side * 260 * s * q, py, 9 + (i % 3) * 2, q < 1 ? age * 0.018 + i : i);
    }
};

// ───────────── 보호국 조공 · 헌금 ─────────────
const tribute = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'tribute' }>): TheaterScript => {
    const annual = r.mode === 'annual';
    const chest = (open: boolean, from: number, to?: number): TheaterProp => ({ path: `dungeon/chest_${open ? 'open' : 'closed'}.png`, x: 40, y: 668, w: 190, from, to });
    const lead: TheaterActor = r.knight
        ? being(c, 'lead', r.knight, { x: 820, y: 665, dir: 'left', nameColor: '#ffe27a' }, 200)
        : { id: 'lead', name: '사절 대표', url: key('npc_noble_male'), size: 196, nameColor: '#ffe27a', x: 820, y: 665, dir: 'left' };
    const folk = annual ? ['npc_farmer_female', 'npc_elder_grandpa', 'npc_child_boy', 'npc_civil_merchant'] : ['npc_soldier_europe', 'npc_soldier_europe'];
    return {
        title: annual ? '성궤 헌금' : '월간 조공',
        sub: r.nation,
        bg: cityArt(undefined, r.nation),
        ground: true,
        props: [chest(false, 1, 1), chest(true, 2)],
        actors: [
            hero(c, { x: -250, y: 668, dir: 'right' }, 204),
            lead,
            ...folk.map((k, i): TheaterActor => ({ id: `f${i}`, url: key(k), size: 154, x: 900 + i * 80, y: i % 2 ? 704 : 628, dir: 'left', act: (b, t) => (b >= 2 ? cheer(t, i) : null) }))
        ],
        beats: [
            { who: 'lead', text: annual ? '사자님, 온 백성이 한 해의 감사를 모아 왔습니다.' : '다녀왔습니다. 이번 달 거둔 것을 바칩니다.', moveMs: 1500, move: { lead: { x: 250 }, ...Object.fromEntries(folk.map((_, i) => [`f${i}`, { x: 350 + i * 62 }])) } },
            { who: 'lead', text: annual ? '부디 받아 주십시오.' : '확인해 주십시오.', ms: 1700, shake: true },
            { caption: r.gains.slice(0, 2).join('   '), flash: true, ms: 2400 },
            { who: 'me', text: annual ? '여러분의 마음, 잊지 않겠습니다.' : '수고했어. 잘 받았다.' }
        ],
        paintFront: p => {
            if (p.beat < 2) return;
            const t = p.beat === 2 ? p.t : 5000;
            drawGlow(p.ctx, 40 * p.s, 610, 190, p.now, 1.1, '255, 214, 100');
            coinBurst(p, 40 * p.s, 590, 690, t, 46, p.s);
        }
    };
};

// ───────────── 뒷골목: 기록 말소 · 암시장 ─────────────
const launder = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'launder' }>): TheaterScript => {
    const sheet: Paper = { head: '수 배 기 록', title: r.target, foot: '열람 후 폐기', stamp: '말소', color: '#b3261e' };
    return {
        title: '기록 말소',
        sub: r.target,
        bg: 'scene_merc_alley.webp',
        tint: 'rgba(10, 8, 26, 0.3)',
        actors: [
            hero(c, { x: -210, y: 690, dir: 'right' }, 196),
            { id: 'fixer', name: '뒷골목 해결사', url: key('npc_streetkid_male'), size: 190, nameColor: '#c9b8ff', x: 210, y: 690, dir: 'left' }
        ],
        beats: [
            { who: 'fixer', text: '서류는 빼 왔어. 이것만 사라지면 돼.', ms: 1900 },
            { ms: 1400 },
            { ms: 1200, shake: true },
            { ms: 2000 },
            { caption: '기록이 사라졌다', who: 'fixer', text: '이런 일은 처음부터 없었던 거야.' }
        ],
        paintFront: p => {
            const { beat, t } = p;
            if (beat < 1 || beat > 3) return;
            const burn = beat === 3 ? clamp01(t / 1700) : 0;
            p.ctx.save();
            p.ctx.globalAlpha = 1 - burn;
            drawPaper(p, sheet, beat === 1 ? easeOut(clamp01(t / 450)) : 1, beat === 2 ? t - 200 : beat === 3 ? 999 : 0);
            p.ctx.restore();
            if (beat !== 3) return;
            const a = Math.sin(burn * Math.PI);
            drawGlow(p.ctx, 0, 440 - burn * 150, 230, p.now, a * 2, '255, 130, 40');
            p.ctx.save();
            p.ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 46; i++) {
                const q = (p.now * 0.0011 + i * 0.618) % 1;
                p.ctx.globalAlpha = a * (1 - q);
                p.ctx.fillStyle = i % 3 ? '#ff8a2a' : '#ffd86a';
                p.ctx.beginPath();
                p.ctx.arc(Math.sin(i * 12.9) * 200 * p.s + Math.sin(q * 6 + i) * 14, 480 - burn * 190 - q * 150, 4 + (i % 4) * 3 * (1 - q), 0, Math.PI * 2);
                p.ctx.fill();
            }
            p.ctx.restore();
        }
    };
};
const blackMarket = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'blackMarket' }>): TheaterScript => ({
    title: '심야 암시장',
    sub: r.price,
    bg: 'scene_merc_alley.webp',
    tint: 'rgba(14, 6, 30, 0.34)',
    auto: true,
    captionY: 210,
    props: [{ path: 'dungeon/barrel_crates.png', x: 330, y: 650, w: 180 }],
    actors: [
        hero(c, { x: -200, y: 686, dir: 'right' }, 196),
        { id: 'seller', name: '밀수꾼', url: key('npc_civil_merchant'), size: 192, nameColor: '#c9b8ff', x: 170, y: 686, dir: 'left' }
    ],
    beats: [
        { who: 'seller', text: pick(['쉿… 오늘 들어온 물건이야. 보라고.', '값은 치렀으니 물건을 내주지.']), ms: 1700 },
        { ms: 1500, shake: true },
        { caption: r.item, flash: true, ms: 1900 }
    ],
    paintFront: p => {
        if (p.beat < 1) return;
        const q = p.beat === 1 ? easeOut(clamp01(p.t / 900)) : 1;
        const y = 560 - q * 190 + Math.sin(p.now * 0.004) * 6;
        drawGlow(p.ctx, 0, y, 170, p.now, q * 1.6, '190, 130, 255');
        drawArt(p.ctx, r.image, 0, y, 60 + q * 90, q);
        if (p.beat === 2) motes(p, 0, y + 90, 130, 200, 18, '#e3c2ff');
    }
});

// ───────────── 지역 통치: 세율 공고 · 예산 인출 ─────────────
const tax = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'tax' }>): TheaterScript => {
    const bad = r.loss > 0;
    const sheet: Paper = { head: `${r.city} 조세 공고`, title: `세율 ${r.from}% → ${r.to}%`, foot: '오늘부터 시행한다', stamp: '공포', color: '#b3261e' };
    const folk = ['npc_farmer_male', 'npc_elder_grandma', 'npc_civil_merchant', 'npc_farmer_female'];
    return {
        title: '세율 공포',
        sub: r.city,
        bg: 'scene_mil_plaza.webp',
        actors: [
            hero(c, { x: -330, y: 660, dir: 'right' }, 196),
            { id: 'crier', name: '포고관', url: key('npc_quest_officer'), size: 190, nameColor: '#ffe27a', x: -110, y: 664, dir: 'right' },
            ...folk.map((k, i): TheaterActor => ({ id: `f${i}`, url: key(k), size: 162, x: 110 + i * 105, y: i % 2 ? 704 : 632, dir: 'left', act: (b, t) => (b >= 3 && !bad ? cheer(t, i) : null) }))
        ],
        beats: [
            { who: 'crier', text: '모두 들으시오! 새 세율을 알리겠소!', ms: 1900 },
            { ms: 1500 },
            { ms: 1500, shake: true },
            bad
                ? { who: 'f1', text: '또 올랐어? 이러다 다 굶겠네…', caption: `민심 -${r.loss}%`, ms: 2600, shake: true, move: { f0: { dir: 'down' }, f2: { dir: 'down' } } }
                : { who: 'f1', text: r.to < r.from ? '세금이 내렸어! 올해는 숨통이 트이겠구나!' : '그 정도면 견딜 만하지.', ms: 2600 }
        ],
        paintBack: p => {
            if (p.beat === 3 && bad) [220, 380].forEach(x => smoke(p, x * p.s, 500, 24, clamp01(p.t / 500)));
        },
        paintFront: paperFront(sheet)
    };
};
const withdraw = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'withdraw' }>): TheaterScript => ({
    title: '예산 인출',
    sub: r.city,
    bg: 'scene_mil_office.webp',
    tint: 'rgba(8, 10, 34, 0.42)',
    props: [{ path: 'dungeon/chest_closed.png', x: 40, y: 668, w: 200, from: 0, to: 0 }, { path: 'dungeon/chest_open.png', x: 40, y: 668, w: 200, from: 1 }],
    actors: [
        hero(c, { x: -190, y: 670, dir: 'right' }, 206),
        { id: 'clerk', name: '회계관', url: key('npc_scholar'), size: 184, x: 300, y: 666, dir: 'left' }
    ],
    beats: [
        { who: 'clerk', text: '그, 그건 지역 예산입니다…', ms: 1900 },
        { who: 'me', text: '장부는 알아서 맞춰 두게.', ms: 2200, shake: true },
        { caption: `+${r.amount}`, flash: true, ms: 2200 },
        { who: 'clerk', text: '벌써 소문이 돌 겁니다…', caption: `민심 -${r.loss}%`, move: { clerk: { dir: 'down' } } }
    ],
    paintFront: p => {
        if (p.beat < 1) return;
        drawGlow(p.ctx, 40 * p.s, 610, 150, p.now, 0.9, '255, 214, 100');
        // 금화가 상자에서 주머니로 옮겨 간다
        const me = p.pos('me');
        for (let i = 0; i < 16 && p.beat < 3; i++) {
            const q = (p.now * 0.0009 + i / 16) % 1;
            coin(p.ctx, 40 * p.s + (me.x - 40 * p.s) * q, 590 + (me.y - 90 - 590) * q - Math.sin(q * Math.PI) * 130, 10, q * 9 + i);
        }
    }
});

// ───────────── 군 인사 임명 ─────────────
const appoint = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'appoint' }>): TheaterScript => {
    const self = r.person?.id === (c as any).id || r.person?.name === c.name;
    const sol = key(soldierKey(c));
    const sheet: Paper = { head: '임 명 장', title: `${r.person?.name || '대원'} — ${r.post}`, foot: r.place, stamp: '임명', color: '#1f5a8a' };
    const star: TheaterActor = self
        ? hero(c, { x: -110, y: 690, dir: 'right' }, 202)
        : being(c, 'me', r.person, { x: -110, y: 690, dir: 'right', nameColor: '#d9f2c4' }, 202);
    return {
        title: '인사 임명',
        sub: r.post,
        bg: 'scene_mil_yard.webp',
        actors: [
            star,
            { id: 'boss', name: '인사 장교', url: key('npc_elder_general'), size: 200, nameColor: '#ffe27a', x: 160, y: 686, dir: 'left' },
            ...[-390, -300, 330, 420].map((x, i): TheaterActor => ({ id: `s${i}`, url: sol, size: 150, x, y: i % 2 ? 640 : 606, dir: x < 0 ? 'right' : 'left', act: (b, t) => (b === 4 ? cheer(t, i) : null) }))
        ],
        beats: [
            { who: 'boss', text: `${r.person?.name || '대원'}, 앞으로!`, ms: 1600, move: { me: { x: -60 } } },
            { ms: 1500 },
            { ms: 1400, shake: true },
            { who: 'me', text: '명 받들겠습니다!', ms: 1800 },
            { caption: `${r.post} 임명`, flash: true }
        ],
        paintFront: paperFront(sheet)
    };
};

// ───────────── 인연 주선 ─────────────
/** 소개해 주고 자리를 비켜 준다. 잘되면 나란히 걸어가고, 아니면 인사하고 각자 돌아간다 */
const match = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'match' }>): TheaterScript => {
    const a = findPerson(c, r.aId);
    const b = findPerson(c, r.bId);
    return {
        title: '인연 주선',
        sub: `${a.name} · ${b.name}`,
        bg: hereArt(c),
        ground: true,
        tint: 'rgba(255, 170, 120, 0.12)',
        actors: [
            hero(c, { x: 0, y: 640, dir: 'down' }, 186),
            being(c, 'a', a, { x: -720, y: 676, dir: 'right', nameColor: '#ffe6b8' }, 200),
            being(c, 'b', b, { x: 720, y: 676, dir: 'left', nameColor: '#ffe6b8' }, 200)
        ],
        beats: [
            { who: 'me', text: '둘 다 이쪽이야. 서로 잘 맞을 것 같아서 불렀어.', ms: 2300, moveMs: 1500, move: { a: { x: -180 }, b: { x: 180 } } },
            { who: 'a', text: pick(['안녕하세요. 이야기는 많이 들었어요.', '처음 뵙겠습니다. 조금 떨리네요.']), ms: 1900 },
            { who: 'b', text: pick(['저도요. 만나서 반가워요.', '저야말로요. 편하게 이야기해요.']), ms: 1900 },
            { who: 'me', text: '그럼 난 이만. 천천히 이야기 나눠.', ms: 2100, moveMs: 1700, move: { me: { x: -640, dir: 'left' }, a: { x: -90 }, b: { x: 90 } } },
            { ms: 2400 },
            ...(r.ok
                ? [
                    { who: 'a', text: '괜찮다면… 앞으로도 계속 만나고 싶어요.', move: { a: { x: -68 } } },
                    { who: 'b', text: '좋아요. 저도 그렇게 말하려던 참이에요.', move: { b: { x: 68 } } },
                    { caption: '연인이 되었다', flash: true, ms: 2800, moveMs: 2600, move: { a: { x: 300, dir: 'right' as const }, b: { x: 436, dir: 'right' as const } } }
                ]
                : [
                    { who: 'b', text: '오늘 즐거웠어요. 좋은 친구가 될 것 같아요.' },
                    { who: 'a', text: '저도요. 다음에 또 이야기해요.' },
                    { caption: '친구로 남기로 했다', ms: 2800, moveMs: 2600, move: { a: { x: -520, dir: 'left' as const }, b: { x: 520, dir: 'right' as const } } }
                ])
        ],
        paintBack: p => {
            if (p.beat === 4) drawGlow(p.ctx, 0, 580, 260, p.now, 0.9, '255, 206, 130');
            if (r.ok && p.beat >= 5) drawGlow(p.ctx, (p.pos('a').x + p.pos('b').x) / 2, 570, 280, p.now, 1.2, '255, 150, 180');
        },
        paintFront: p => {
            petals(p, 18);
            const mid = (p.pos('a').x + p.pos('b').x) / 2;
            if (p.beat === 4) {
                // 이야기꽃: 두 사람 사이로 빛이 번갈아 피어오른다
                motes(p, mid, 600, 90 * p.s, 220, 14, '#ffe9b0');
                return;
            }
            if (!r.ok || p.beat < 5) return;
            p.ctx.save();
            for (let i = 0; i < (p.beat === 7 ? 9 : 4); i++) {
                const q = (p.now * 0.00028 + i * 0.618) % 1;
                p.ctx.globalAlpha = Math.sin(q * Math.PI);
                heart(p.ctx, mid + Math.sin(i * 12.9 + q * 3) * 90 * p.s, 560 - q * 260, 9 + (i % 4) * 4, i % 3 ? '#ff7f9f' : '#ffc0cf');
            }
            p.ctx.restore();
        }
    };
};

// ───────────── 경매 낙찰 ─────────────
const auctionSold = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'auctionSold' }>): TheaterScript => {
    const sheet: Paper = { head: '낙 찰 증 서', title: r.item, foot: r.price, stamp: '낙찰', color: '#b3261e' };
    return {
        title: '심야 경매',
        sub: r.price,
        bg: 'scene_merc_hq.webp',
        tint: 'rgba(30, 10, 34, 0.34)',
        auto: true,
        actors: [
            hero(c, { x: -220, y: 690, dir: 'right' }, 196),
            { id: 'host', name: '경매사', url: key('npc_quest_noble'), size: 194, nameColor: '#ffe27a', x: 30, y: 660, dir: 'down' },
            { id: 'r1', name: '경쟁자', url: key('npc_noble_male'), size: 180, x: 240, y: 694, dir: 'left' },
            { id: 'r2', url: key('npc_civil_merchant'), size: 166, x: 370, y: 650, dir: 'left' }
        ],
        beats: [
            { who: 'host', text: '더 없으십니까? 셋… 둘… 하나!', ms: 2000 },
            { ms: 1500 },
            { ms: 1700, shake: true },
            { who: 'r1', text: '쳇, 이번엔 양보하지.', caption: '낙찰!', flash: true, ms: 2200, move: { r1: { dir: 'right' } } }
        ],
        paintBack: p => {
            if (p.beat === 3) motes(p, p.pos('me').x, 690, 140 * p.s, 380, 24, '#ffe9a0');
        },
        paintFront: p => {
            paperFront(sheet)(p);
            if (p.beat !== 3) return;
            // 증서가 걷히면 낙찰품이 떠오른다
            const q = easeOut(clamp01((p.t - 200) / 700));
            const y = 500 - q * 170 + Math.sin(p.now * 0.004) * 6;
            drawGlow(p.ctx, 0, y, 170, p.now, q * 1.6, '255, 214, 110');
            drawArt(p.ctx, r.image, 0, y, 60 + q * 90, q);
        }
    };
};

// ───────────── 파견 긴급 지원 ─────────────
const support = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'support' }>): TheaterScript => {
    const goods = r.mode === 'resource';
    const helper = goods ? null : findPerson(c, r.helperId);
    const sol = key(soldierKey(c));
    return {
        title: '긴급 지원',
        sub: goods ? '물자 수송' : helper.name,
        bg: 'scene_base_gate.webp',
        auto: true,
        actors: [
            hero(c, { x: -300, y: 660, dir: 'right' }, 196),
            ...(goods
                ? [
                    { id: 'cart', art: `${INTERIOR}overland_obj_wagon.png`, size: 230, x: -20, y: 690 },
                    { id: 'go', name: '수송대', url: sol, size: 170, x: 130, y: 694, dir: 'right' as const }
                ]
                : [being(c, 'go', helper, { x: -60, y: 686, dir: 'left', nameColor: '#d9f2c4' }, 200)])
        ],
        beats: [
            { who: 'me', text: goods ? '식량과 자금이다. 늦지 않게 전해 줘!' : `${helper.name}, 지금 바로 가 줘. 현장이 위험해!`, ms: 2000 },
            { who: 'go', text: goods ? '맡겨 주십시오. 전속력으로 가겠습니다!' : '알겠습니다. 반드시 데리고 돌아올게요!', ms: 1900, shake: true },
            { ms: 1900, moveMs: 1800, move: goods ? { cart: { x: 760 }, go: { x: 900 } } : { go: { x: 820, dir: 'right' } } },
            { caption: r.gain, flash: true, ms: 2000 }
        ],
        paintFront: p => {
            if (p.beat !== 2) return;
            const at = p.pos(goods ? 'cart' : 'go');
            [70, 150, 220].forEach((d, i) => drawDust(p.ctx, at.x - d * p.s, at.y - 6, 100, ((p.t + i * 210) % 640) / 640));
        }
    };
};

// ───────────── 사육장: 도축 · 전담 사육사 ─────────────
const beastActor = (r: { name: string; image?: string }, pose: Partial<TheaterActor>): TheaterActor => ({ id: 'beast', name: r.name, nameColor: '#ffe27a', monster: r.image, size: 220, x: 120, y: 660, dir: 'left', ...pose });
/** 피 없이 보여 준다: 인사를 하고, 화면이 어두워졌다가, 얻은 것만 남는다 */
const slaughter = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'slaughter' }>): TheaterScript => ({
    title: '도축',
    sub: r.name,
    bg: 'scene_ranch_yard.webp',
    auto: true,
    props: [{ path: 'dungeon/barrel_crates.png', x: 130, y: 668, w: 200, from: 3, glow: '255, 214, 130' }],
    actors: [hero(c, { x: -170, y: 664, dir: 'right' }, 196), beastActor(r, {})],
    beats: [
        { who: 'me', text: '그동안 잘 자라 줬다. 고맙다.', ms: 2000 },
        { ms: 1100, moveMs: 900, move: { me: { x: -40, kneel: 1 } } },
        { ms: 1400, moveMs: 600, move: { beast: { alpha: 0 } } },
        { caption: `${r.product} 획득`, flash: true, ms: 2200, move: { me: { x: -130, kneel: 0 } } }
    ],
    paintFront: p => {
        if (p.beat !== 2) return;
        p.ctx.save();
        p.ctx.fillStyle = `rgba(6, 4, 12, ${0.92 * Math.sin(clamp01(p.t / 1400) * Math.PI)})`;
        p.ctx.fillRect(-p.view.hw, -200, p.view.hw * 2, 1400);
        p.ctx.restore();
    }
});
const breeder = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'breeder' }>): TheaterScript => {
    const keeper = findPerson(c, r.breederId);
    return {
        title: '전담 사육사 배정',
        sub: `${r.name} · ${keeper.name}`,
        bg: 'scene_ranch_yard.webp',
        actors: [
            hero(c, { x: -310, y: 660, dir: 'right' }, 190),
            being(c, 'keeper', keeper, { x: -760, y: 690, dir: 'right', nameColor: '#d9f2c4' }, 200),
            beastActor(r, { act: (b, t) => (b >= 3 ? cheer(t) : null) })
        ],
        beats: [
            { who: 'me', text: `${keeper.name}, 앞으로 ${josa(r.name, '을', '를')} 맡아 줘.`, ms: 2200, moveMs: 1500, move: { keeper: { x: -110 } } },
            { who: 'keeper', text: pick(['맡겨 주세요. 잘 키워 보겠습니다.', '좋은 눈을 가진 녀석이네요. 제가 돌볼게요.']), ms: 2000 },
            { ms: 1800, moveMs: 1000, move: { keeper: { x: -20 } } },
            { caption: `${r.stat} 집중 육성`, flash: true, who: 'keeper', text: '벌써 저를 따르네요!' }
        ],
        paintFront: p => {
            if (p.beat < 2) return;
            const at = p.pos('beast');
            p.ctx.save();
            for (let i = 0; i < 6; i++) {
                const q = (p.now * 0.0004 + i * 0.618) % 1;
                p.ctx.globalAlpha = Math.sin(q * Math.PI);
                heart(p.ctx, at.x + Math.sin(i * 12.9 + q * 3) * 80 * p.s, 520 - q * 200, 8 + (i % 3) * 4, i % 2 ? '#ff9ab4' : '#ffd0da');
            }
            p.ctx.restore();
        }
    };
};

// ───────────── 관계 정리: 이별 · 의형제 파기 ─────────────
const part = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'part' }>): TheaterScript => {
    const pal = findPerson(c, r.targetId);
    const lover = r.mode === 'lover';
    const bond = r.title || '결의';
    return {
        title: lover ? '이별' : `${bond} 파기`,
        sub: pal.name,
        bg: hereArt(c),
        ground: true,
        tint: 'rgba(30, 50, 100, 0.34)',
        actors: [hero(c, { x: -140, y: 665, dir: 'right' }, 204), being(c, 'pal', pal, { x: 140, y: 665, dir: 'left', nameColor: '#cfe0ff' }, 200)],
        beats: [
            { who: 'me', text: lover ? '우리… 여기까지 하자.' : `${josa(bond, '은', '는')} 여기까지 하자.`, ms: 2100 },
            { who: 'pal', text: lover ? pick(['…그렇게 결정한 거군요.', '알겠어요. 붙잡지 않을게요.']) : pick(['…뜻이 그렇다면 따르겠습니다.', '아쉽지만, 알겠습니다.']), ms: 2200, move: { pal: { dir: 'down' } } },
            { ms: 1800, shake: true },
            { caption: lover ? '연인 관계를 정리했다' : '동료 사이로 돌아갔다', moveMs: 2600, ms: 3000, move: { pal: { x: 340, dir: 'right' }, me: { x: -240, dir: 'down' } } }
        ],
        paintFront: p => {
            petals(p, 8);
            if (p.beat < 2) return;
            // 가운데의 마음이 둘로 갈라져 떨어진다
            const q = p.beat === 2 ? clamp01((p.t - 500) / 1200) : 1;
            if (q >= 1) return;
            [-1, 1].forEach(d => {
                p.ctx.save();
                p.ctx.globalAlpha = 1 - q;
                p.ctx.translate(d * q * 70, 420 + q * q * 180);
                p.ctx.rotate(d * q * 0.7);
                p.ctx.beginPath();
                p.ctx.rect(d < 0 ? -90 : 0, -80, 90, 160);
                p.ctx.clip();
                heart(p.ctx, 0, 0, 40, lover ? '#d8607a' : '#e0b85a');
                p.ctx.restore();
            });
        }
    };
};

// ───────────── 기지 긴급 복구 ─────────────
/** 무너진 터에 일꾼들이 달려들고, 먼지가 걷히면 본부가 다시 서 있다 */
const repair = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'repair' }>): TheaterScript => {
    const art = buildingArt(c, { kind: 'construct', mode: 'done', what: 'hq', name: '', level: r.level });
    const worker = (id: string, k: string, x: number, y: number, dir: 'left' | 'right', label?: string): TheaterActor => ({
        id, name: label, url: key(k), size: 162, x: x * 2.2, y, dir,
        act: (b, t) => (b === 1 || b === 2 ? jab(t + Math.abs(x) * 3, 520, dir === 'right' ? 1 : -1, 24) : b === 3 ? cheer(t, x) : null)
    });
    const crew = ['b1', 'b2', 'b3', 'b4'];
    const spots = [-250, 250, -150, 160];
    return {
        title: '긴급 복구',
        sub: r.count > 0 ? `파손 시설 ${r.count}곳` : '기지 본부',
        bg: 'scene_fort_site.webp',
        auto: true,
        actors: [
            { id: 'ruin', art: getConstructionSpriteUrl('hq'), size: 430, x: 0, y: 616 },
            { id: 'new', art: art || getConstructionSpriteUrl('hq'), size: 460, x: 0, y: 616, alpha: 0 },
            worker('b1', 'npc_civil_smith', spots[0], 650, 'right', '현장 감독'),
            worker('b2', 'npc_farmer_male', spots[1], 656, 'left'),
            worker('b3', 'npc_civil_youth', spots[2], 702, 'right'),
            worker('b4', 'npc_farmer_female', spots[3], 704, 'left'),
            hero(c, { x: 390, y: 690, dir: 'left' }, 186)
        ],
        beats: [
            { who: 'me', text: '서둘러 주게. 무너진 곳부터 다시 세운다!', ms: 1900, moveMs: 900, move: Object.fromEntries(crew.map((id, i) => [id, { x: spots[i] }])) },
            { who: 'b1', text: '전원 붙어라! 하나, 둘!', ms: 1800, shake: true },
            { ms: 1600, shake: true, moveMs: 1500, move: { ruin: { alpha: 0 }, new: { alpha: 1 } } },
            { caption: '복구 완료!', flash: true, ms: 2200, move: Object.fromEntries(crew.map(id => [id, { dir: 'down' as const }])) }
        ],
        paintBack: p => {
            if (p.beat < 2) [-130, 0, 140].forEach((x, i) => smoke(p, x * p.s, 520 - (i % 2) * 70, 40, 1));
            if (p.beat === 3) {
                beam(p, 0, 620, 220, 0.8);
                motes(p, 0, 620, 260 * p.s, 380, 28, '#fff0bd');
            }
        },
        paintFront: p => {
            if (p.beat !== 1 && p.beat !== 2) return;
            [-190, 190, -60, 90].forEach((x, i) => drawDust(p.ctx, x * p.s, 606 + (i % 3) * 30, 140, ((p.t + i * 190) % 620) / 620));
        }
    };
};

// ───────────── 클래스 해방 ─────────────
const TIER: Record<string, { label: string; rgb: string; art: string; rank: number }> = {
    [ClassTier.FIRST]: { label: '퍼스트', rgb: '120, 190, 255', art: 'aura_first.webp', rank: 1 },
    [ClassTier.SECOND]: { label: '세컨드', rgb: '180, 130, 255', art: 'aura_second.webp', rank: 2 },
    [ClassTier.LAST]: { label: '라스트', rgb: '255, 110, 90', art: 'aura_last.webp', rank: 3 },
    [ClassTier.FINAL]: { label: '파이널', rgb: '255, 215, 110', art: 'aura_final.webp', rank: 4 }
};

/** 등급이 높을수록 크고 짙은 오라. 전용 그림(assets/visuals/aura_*.webp)이 있으면 그 그림을, 없으면 빛으로 대신한다 */
const aura = (p: TheaterPaint, tier: typeof TIER[string], power: number) => {
    const me = p.pos('me');
    const h = (330 + tier.rank * 80) * (0.55 + power * 0.45);
    const pulse = 1 + Math.sin(p.now * 0.006) * 0.035;
    const art = getStageArt(tier.art);
    if (!art) {
        drawGlow(p.ctx, me.x, me.y - 110, h * 0.5, p.now, (0.5 + tier.rank * 0.3) * power, tier.rgb);
        motes(p, me.x, me.y, h * 0.22, h * 0.7, 8 + tier.rank * 9, `rgb(${tier.rgb})`);
        return;
    }
    const w = (art.width / art.height) * h;
    p.ctx.save();
    // 검은 바탕의 그림도 빛만 남는다
    p.ctx.globalCompositeOperation = 'screen';
    p.ctx.globalAlpha = power;
    p.ctx.drawImage(art, me.x - (w * pulse) / 2, me.y + 34 - h * pulse, w * pulse, h * pulse);
    p.ctx.globalAlpha = power * (0.25 + Math.sin(p.now * 0.004) * 0.15);
    p.ctx.drawImage(art, me.x - w * 0.56, me.y + 34 - h * 1.12, w * 1.12, h * 1.12);
    p.ctx.restore();
};

const classUp = (c: Character, r: Extract<DeedTheaterRequest, { kind: 'classUp' }>): TheaterScript => {
    const tier = TIER[r.tier] || TIER[ClassTier.FIRST];
    const name = r.person?.name || c.name;
    const spot = { x: 0, y: 668, dir: 'down' as const };
    return {
        title: `${tier.label} 클래스`,
        sub: name,
        bg: hereArt(c),
        ground: true,
        tint: 'rgba(6, 8, 24, 0.62)',
        captionY: 190,
        actors: [r.person ? being(c, 'me', r.person, spot, 236) : hero(c, spot, 240)],
        beats: [
            { who: 'me', text: pick(['몸속에서 힘이 끓어오른다…!', '이 느낌… 지금까지와는 전혀 달라.']), ms: 1900 },
            { caption: `${tier.label} 클래스 해방!`, flash: true, shake: true, ms: 2100 },
            { caption: `${r.className}!`, flash: true, shake: true, ms: 2400, moveMs: 700, move: { me: { lift: 6 + tier.rank * 8 } } },
            { who: 'me', text: pick(['이것이… 새로운 나의 힘.', '한계를 넘었다. 이제 더 멀리 갈 수 있어.']), ms: 2400 }
        ],
        paintBack: p => {
            aura(p, tier, p.beat === 0 ? clamp01(p.t / 1800) * 0.4 : 1);
            if (p.beat >= 1) beam(p, p.pos('me').x, p.pos('me').y, 90 + tier.rank * 30, 0.25 + tier.rank * 0.1);
        },
        paintFront: p => {
            if (p.beat === 1 || p.beat === 2) shock(p.ctx, p.pos('me').x, p.pos('me').y - 40, 260 + tier.rank * 70, p.t / 800, `rgb(${tier.rgb})`);
        }
    };
};

export const buildDeedTheater = (c: Character, r: DeedTheaterRequest): TheaterScript => {
    switch (r.kind) {
        case 'confess': return confess(c, r);
        case 'construct': return construct(c, r);
        case 'freeSlave': return freeSlave(c, r);
        case 'mediate': return mediate(c, r);
        case 'offering': return offering(c, r);
        case 'abyssBeast': return abyssBeast(c, r);
        case 'abyssFacility': return abyssFacility(c, r);
        case 'acceptQuest': return acceptQuest(c, r);
        case 'armyOrder': return armyOrder(c, r);
        case 'envoy': return envoy(c, r);
        case 'tribute': return tribute(c, r);
        case 'launder': return launder(c, r);
        case 'blackMarket': return blackMarket(c, r);
        case 'tax': return tax(c, r);
        case 'withdraw': return withdraw(c, r);
        case 'appoint': return appoint(c, r);
        case 'match': return match(c, r);
        case 'auctionSold': return auctionSold(c, r);
        case 'support': return support(c, r);
        case 'slaughter': return slaughter(c, r);
        case 'breeder': return breeder(c, r);
        case 'part': return part(c, r);
        case 'repair': return repair(c, r);
        case 'classUp': return classUp(c, r);
    }
};
