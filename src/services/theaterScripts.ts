/**
 * TheaterScene에 넘길 장면 대본.
 * 이미 정해진 결과(승패·성공 여부·대상)를 받아 보여 주기만 하고, 게임 수치는 다루지 않는다.
 */
import { buildMilestoneTheater, type MilestoneTheaterRequest } from './theaterScriptsMilestones';
import { buildHomeTheater, type HomeTheaterRequest } from './theaterScriptsHome';
import type { Character, Companion, MagyeDivineWar } from '../types';
import type { ActorPose, TheaterActor, TheaterPaint, TheaterScript } from '../components/stage/TheaterScene';
import { bossSprite } from '../components/stage/DivineWarScene';
import { getCityBackgroundUrl } from './cityBackgroundManifest';
import { getRpgSpriteUrlByKey, resolveEntityRpgSprite } from './rpgSpriteManifest';
import { NATION_LEADERS, DEFAULT_LEADER } from '../worldData';
import { MoreTheaterRequest, buildMoreTheater } from './theaterScriptsLife';
import { clamp01, drawDust, drawGlow, drawSlash, drawStageText, easeOut } from '../utils/stageCanvasKit';

/** 결과 창(ResultData)에 실어 보내는 장면 주문. 인물 그림은 재생 직전에 캐릭터 정보로 채운다 */
export type TheaterRequest =
    | MilestoneTheaterRequest
    | HomeTheaterRequest
    | { kind: 'conquer'; nation: string }
    | { kind: 'subject'; nation: string }
    | { kind: 'jail'; days: number }
    | { kind: 'ritual'; temple: string; ritual: 'Blessing' | 'Awakening' | 'Revelation'; success: boolean; title: string; officiantId: string; targetId?: string | null }
    | { kind: 'guardianTrain'; name: string; image?: string; success: boolean; label: string }
    | { kind: 'guardianBond'; name: string; image?: string }
    | { kind: 'guardianJoin'; name: string; image?: string }
    | { kind: 'summon'; target: Companion }
    | { kind: 'summonJoin'; target: Companion }
    | MoreTheaterRequest;

export const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
export const key = getRpgSpriteUrlByKey;
export const INTERIOR = 'city_tiles/interior_props/';

export const spriteOf = (c: Character, e: any) => resolveEntityRpgSprite(e, c.currentLocation?.region, c.currentLocation?.nation).url;
export const cityArt = (region?: string, nation?: string, city?: string) => getCityBackgroundUrl(region, nation, city).replace(/^\.?\/?assets\/visuals\//, '');
export const hereArt = (c: Character) => cityArt(c.currentLocation?.region, c.currentLocation?.nation, c.currentLocation?.city);
export const soldierKey = (c: Character) => {
    const r = `${c.currentLocation?.region || ''}`;
    if (r.includes('마계')) return 'npc_soldier_magye';
    if (r.includes('아시아')) return 'npc_soldier_asia';
    return r.includes('유럽') ? 'npc_soldier_europe' : 'npc_soldier_modern';
};

export const hero = (c: Character, pose: Partial<TheaterActor>, size = 196): TheaterActor => ({ id: 'me', name: c.name, url: spriteOf(c, c), size, nameColor: '#cfe5ff', ...pose });
/** 몬스터든 사람이든 있는 그림으로 */
export const being = (c: Character, id: string, e: any, pose: Partial<TheaterActor>, size = 176): TheaterActor => ({
    id,
    name: e.name,
    size,
    nameColor: '#ffe27a',
    ...(e.isMonster || e.monsterData ? { monster: e.visualUrl || e.monsterData?.visualUrl, url: key('shingye_male_g1') } : { url: spriteOf(c, e) }),
    ...pose
});
export const friends = (c: Character, spots: Array<Partial<ActorPose>>): TheaterActor[] =>
    (c.companions || []).filter(f => f && !(f as any).isDead && !(f as any).isMonster).slice(0, spots.length)
        .map((f, i) => ({ id: `ally${i}`, name: f.name, url: spriteOf(c, f), size: 162, nameColor: '#d9f2c4', ...spots[i] }));

/** 하늘에서 내려오는 빛기둥 */
export const beam = ({ ctx, view, now }: TheaterPaint, x: number, y: number, w: number, power: number, color = '255, 236, 170') => {
    if (power <= 0.01) return;
    const a = power * (0.62 + Math.sin(now * 0.004) * 0.07);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    [1, 0.55].forEach(k => {
        const g = ctx.createLinearGradient(x - w * k, 0, x + w * k, 0);
        g.addColorStop(0, `rgba(${color}, 0)`);
        g.addColorStop(0.5, `rgba(${color}, ${a * 0.6})`);
        g.addColorStop(1, `rgba(${color}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x - w * k * 0.6, view.top - 120);
        ctx.lineTo(x + w * k * 0.6, view.top - 120);
        ctx.lineTo(x + w * k, y);
        ctx.lineTo(x - w * k, y);
        ctx.fill();
    });
    ctx.restore();
    drawGlow(ctx, x, y - 12, w * 1.7, now, power * 1.1, color);
};
/** 피어오르는 빛가루 */
export const motes = ({ ctx, now }: TheaterPaint, x: number, y: number, w: number, h: number, n: number, color: string, alpha = 1) => {
    ctx.save();
    for (let i = 0; i < n; i++) {
        const p = ((now * 0.00022 * (1 + (i % 5) * 0.16) + i * 0.618) % 1);
        ctx.globalAlpha = alpha * Math.sin(p * Math.PI);
        ctx.fillStyle = color;
        const r = 2 + (i % 3);
        ctx.fillRect(x + Math.sin(i * 12.9 + p * 3) * w, y - p * h, r, r);
    }
    ctx.restore();
};

// ───────────── 전쟁 ─────────────
const conquer = (c: Character, nation: string): TheaterScript => {
    const info = NATION_LEADERS[nation] || DEFAULT_LEADER;
    const woman = /여성|여인|여왕|여제|소녀/.test(`${info.title}${info.desc}${info.appearance}`);
    const sol = key(soldierKey(c));
    const allies = friends(c, [{ x: -330, y: 610, dir: 'right' }, { x: -390, y: 690, dir: 'right' }]);
    return {
        title: `${nation} 항복`,
        sub: `${info.title} ${info.name}`,
        bg: c.currentLocation?.nation === nation ? hereArt(c) : cityArt(undefined, nation),
        ground: true,
        tint: 'rgba(120, 50, 10, 0.16)',
        actors: [
            hero(c, { x: -170, y: 655, dir: 'right' }),
            ...allies,
            { id: 'leader', name: info.name, url: key(woman ? 'npc_royal_queen' : 'npc_royal_king'), size: 190, nameColor: '#ffb7a8', x: 640, y: 655, dir: 'left' },
            { id: 'g1', url: sol, size: 152, x: 720, y: 596, dir: 'left' },
            { id: 'g2', url: sol, size: 160, x: 800, y: 690, dir: 'left' }
        ],
        beats: [
            { ms: 1500, moveMs: 1400, move: { leader: { x: 170 }, g1: { x: 285 }, g2: { x: 330 } } },
            { who: 'leader', text: pick(['여기까지다. 더 싸우면 백성만 죽어 나갈 뿐이다.', '내 군대가 이렇게 무너지다니… 졌다.']) },
            { who: 'g1', text: '각하…!', ms: 1300, move: { g1: { kneel: 1 }, g2: { kneel: 1 } } },
            { who: 'leader', text: `${nation}은 항복하겠다. 부디 백성들만은 살려 다오.`, move: { leader: { kneel: 1 } } },
            { who: 'me', text: pick(['무기를 내려놓아라. 아무도 해치지 않겠다.', '전쟁은 끝났다. 오늘부터 이 땅은 내가 지킨다.']) },
            { caption: `${nation} 정벌!`, flash: true, ...(allies.length ? { who: 'ally0', text: '이겼다! 우리가 이겼어!' } : {}) }
        ]
    };
};

const subject = (c: Character, nation: string): TheaterScript => {
    const sol = key(soldierKey(c));
    return {
        title: '조국의 항복',
        sub: `${nation}의 속국이 되다`,
        bg: 'scene_mil_plaza.webp',
        tint: 'rgba(20, 16, 40, 0.34)',
        actors: [
            hero(c, { x: -190, y: 650, dir: 'right' }),
            ...friends(c, [{ x: -320, y: 606, dir: 'right', kneel: 1 }, { x: -380, y: 690, dir: 'right', kneel: 1 }]),
            { id: 'boss', name: `${nation} 사령관`, url: key('npc_elder_general'), size: 192, nameColor: '#ffb7a8', x: 620, y: 650, dir: 'left' },
            ...[0, 1, 2, 3].map(i => ({ id: `s${i}`, url: sol, size: 148 + (i % 2) * 12, x: 700 + i * 60, y: i % 2 ? 690 : 596, dir: 'left' as const }))
        ],
        beats: [
            { ms: 1600, moveMs: 1500, move: { boss: { x: 150 }, s0: { x: 270 }, s1: { x: 310 }, s2: { x: 380 }, s3: { x: 430 } } },
            { who: 'boss', text: '성문은 열렸고 너희 군은 사라졌다. 무릎을 꿇어라.' },
            { who: 'me', text: '…병사들은 더 다치게 하지 마라.', move: { me: { kneel: 1 } } },
            { who: 'boss', text: `오늘부터 이 나라는 ${nation}의 속국이다!` },
            { caption: '조국이 무너졌다', ms: 2200 }
        ]
    };
};

// ───────────── 체포 · 투옥 ─────────────
const jail = (c: Character, days: number): TheaterScript => {
    const CELL = 'scene_dungeon_hall.webp';
    return {
        title: '체포와 투옥',
        bg: 'scene_merc_alley.webp',
        actors: [
            hero(c, { x: 0, y: 640, dir: 'down', kneel: 1 }),
            { id: 'cop1', name: '관군', url: key('npc_guard_male'), size: 184, x: -420, y: 632, dir: 'right' },
            { id: 'cop2', url: key('npc_guard_female'), size: 178, x: 420, y: 636, dir: 'left' }
        ],
        props: [{ path: 'dungeon/skeleton_bones.png', x: 230, y: 600, w: 84, from: 3, to: 4 }],
        beats: [
            { who: 'cop1', text: `현상수배범 ${c.name}! 너를 체포한다!`, move: { cop1: { x: -110 }, cop2: { x: 110 } } },
            { who: 'me', text: '크윽… 여기까지인가.' },
            { ms: 1700, moveMs: 1700, move: { me: { x: 560, dir: 'right', kneel: 0 }, cop1: { x: 450, dir: 'right' }, cop2: { x: 670, dir: 'right' } } },
            { bg: CELL, ms: 3000, who: 'me', text: '…오늘이 며칠째지?', move: { me: { x: 60, y: 620, dir: 'down', kneel: 1 }, cop1: { x: -900 }, cop2: { x: 900 } } },
            { ms: 2400 },
            { bg: 'scene_mil_yard.webp', ms: 1700, move: { me: { x: 20, y: 650, dir: 'down', kneel: 0 }, cop1: { x: -190, y: 636, dir: 'right' } } },
            { who: 'cop1', text: '형기를 마쳤다. 다시는 여기서 보지 말자.' },
            { who: 'me', text: '…햇빛이 이렇게 눈부셨나.', move: { me: { x: 190, dir: 'right' } } }
        ],
        paintBack: p => {
            if (p.beat === 3 || p.beat === 4) drawGlow(p.ctx, -260 * p.s, 330, 260, p.now, 0.8);
        },
        paintFront: p => {
            const { ctx, view, beat, t, now } = p;
            if (beat !== 3 && beat !== 4) return;
            // 낮과 밤이 흐른다
            const day = (Math.sin(now * 0.0042) + 1) / 2;
            ctx.fillStyle = `rgba(6, 8, 26, ${0.2 + day * 0.36})`;
            ctx.fillRect(-view.hw, view.top - 120, view.hw * 2, 960 - view.top);
            // 쇠창살
            const gap = 84;
            for (let x = -Math.ceil(view.hw / gap) * gap; x <= view.hw; x += gap) {
                const g = ctx.createLinearGradient(x - 9, 0, x + 9, 0);
                g.addColorStop(0, '#0d0e12');
                g.addColorStop(0.35, '#6f7480');
                g.addColorStop(0.6, '#3a3d46');
                g.addColorStop(1, '#08090c');
                ctx.fillStyle = g;
                ctx.fillRect(x - 9, view.top - 120, 18, 960 - view.top);
            }
            [210, 560].forEach(y => {
                const g = ctx.createLinearGradient(0, y - 13, 0, y + 13);
                g.addColorStop(0, '#767b88');
                g.addColorStop(0.5, '#3a3d46');
                g.addColorStop(1, '#0b0c10');
                ctx.fillStyle = g;
                ctx.fillRect(-view.hw, y - 13, view.hw * 2, 26);
            });
            const n = Math.max(1, Math.round(days * easeOut(clamp01(((beat - 3) * 3000 + t) / 4600))));
            drawStageText(ctx, 0, 180, `수감 ${n.toLocaleString()}일째`, { size: 46, color: '#ffe9c4' });
        }
    };
};

// ───────────── 마계: 하늘의 심판 ─────────────
export const buildMagyeJudgment = (c: Character, event: MagyeDivineWar): TheaterScript => {
    const ella = event.type === 'DIVINE_PUNISHMENT';
    const name = ella ? '절대신 엘라' : event.invaderName.replace(/^\[[^\]]*\]\s*/, '');
    return {
        title: ella ? '신의 강림' : '사자의 심판',
        sub: event.city,
        bg: cityArt('마계', c.currentLocation?.nation, event.city),
        ground: true,
        tint: 'rgba(60, 8, 12, 0.2)',
        finishLabel: '맞선다',
        actors: [
            hero(c, { x: -200, y: 655, dir: 'right' }),
            { id: 'm1', url: key('npc_soldier_magye'), size: 150, x: -330, y: 600, dir: 'right' },
            { id: 'm2', url: key('npc_soldier_magye'), size: 158, x: -390, y: 690, dir: 'right' },
            { id: 'god', name, url: key(bossSprite(event.invaderName, ella)), size: ella ? 236 : 205, nameColor: '#ffe27a', aura: '255, 232, 160', x: 160, y: 645, dir: 'left', lift: 780, alpha: 0, float: 0 },
            { id: 'a1', url: key('shingye_female_g2'), size: 150, x: 300, y: 600, dir: 'left', lift: 820, alpha: 0 },
            { id: 'a2', url: key('shingye_male'), size: 158, x: 370, y: 690, dir: 'left', lift: 860, alpha: 0 }
        ],
        beats: [
            { who: 'm1', text: '하, 하늘이… 갈라지고 있습니다!', ms: 2000, shake: true },
            { ms: 2300, moveMs: 2200, move: { god: { lift: 0, float: 22, alpha: 1 }, a1: { lift: 0, float: 12, alpha: 1 }, a2: { lift: 0, float: 12, alpha: 1 } } },
            { who: 'god', text: ella ? `${event.city}의 비명이 나의 귀에까지 닿았다.` : `${event.city}의 비명이 신계에 닿았다. 폭정을 멈춰라.` },
            { who: 'god', text: ella ? '더는 지켜보지 않겠다. 네 오만을 여기서 꺾으마.' : '신의 이름으로 너를 심판하겠다!', flash: true },
            { who: 'me', text: pick(['여긴 나의 땅이다. 물러설 생각은 없다.', '하늘에서 구경이나 할 것이지. 덤벼라!']) }
        ],
        paintBack: p => {
            const on = p.beat === 0 ? clamp01(p.t / 1600) * 0.6 : 1;
            beam(p, 180 * p.s, 655, 190, on);
            motes(p, 180 * p.s, 640, 210 * p.s, 520, 26, '#fff0bd', on);
        }
    };
};

// ───────────── 성전 의식 ─────────────
const ritual = (c: Character, r: Extract<TheaterRequest, { kind: 'ritual' }>): TheaterScript => {
    const all: any[] = [...(c.companions || []), ...(c.inactiveCompanions || [])];
    const priest = all.find(v => v.id === r.officiantId);
    const target: any = r.ritual === 'Awakening' ? (r.targetId === 'player' ? c : all.find(v => v.id === r.targetId)) : null;
    const mine = r.targetId === 'player' && !!target;
    const names = { Blessing: '축복 의식', Awakening: '신력 각성 의식', Revelation: '계시 의식' } as const;
    const prayers = {
        Blessing: ['이 성전에 머무는 빛이여, 우리 땅을 어루만지소서.', '거둔 것에 넉넉함을, 지친 이에게 평안을 내리소서!'],
        Awakening: ['잠든 신력이여, 이제 눈을 뜰 때입니다.', '두려워 마세요. 빛을 그대로 받아들이세요!'],
        Revelation: ['하늘의 문을 지키는 이여, 우리의 부름을 들으소서.', '올해의 뜻을 다시 한번 들려주소서!']
    }[r.ritual];
    const color = r.ritual === 'Awakening' ? '200, 176, 255' : r.ritual === 'Revelation' ? '160, 212, 255' : '255, 236, 170';
    return {
        title: names[r.ritual],
        sub: r.temple,
        bg: cityArt('신계', '', r.temple),
        ground: true,
        finishLabel: '의식 결과 보기',
        props: [
            { path: `${INTERIOR}awakening_altar.png`, x: 0, y: 560, w: 210, glow: color },
            { path: `${INTERIOR}royal_brazier.png`, x: -190, y: 572, w: 74, glow: '255, 170, 80' },
            { path: `${INTERIOR}royal_brazier.png`, x: 190, y: 572, w: 74, glow: '255, 170, 80' }
        ],
        actors: [
            { id: 'priest', name: priest?.name || '신관', url: priest ? spriteOf(c, priest) : key('job_priest_female'), size: 178, nameColor: '#ffe27a', x: target ? -120 : 0, y: 600, dir: 'down' },
            ...(target ? [{ id: 'target', name: target.name, url: spriteOf(c, target), size: 180, nameColor: '#cfe5ff', x: 60, y: 900, dir: 'up' as const }] : []),
            ...(mine ? [] : [hero(c, { x: -250, y: 655, dir: 'right' }, 176)]),
            { id: 'w1', url: key('npc_nun_female'), size: 150, x: 250, y: 640, dir: 'left', kneel: 1 },
            { id: 'w2', url: key('npc_monk_male'), size: 154, x: 330, y: 690, dir: 'left', kneel: 1 },
            { id: 'w3', url: key('npc_nun_female'), size: 150, x: -350, y: 690, dir: 'right', kneel: 1 }
        ],
        beats: [
            { who: 'priest', text: prayers[0], move: target ? { target: { y: 640, kneel: 1 } } : {} },
            { who: 'priest', text: prayers[1], move: { priest: { dir: target ? 'right' : 'up' } } },
            { ms: 1800, shake: !r.success },
            r.success
                ? { caption: r.title, flash: true, move: target ? { target: { kneel: 0, lift: 46, dir: 'down' } } : { priest: { dir: 'down' } } }
                : { caption: '기운이 흩어졌다', who: 'priest', text: '죄송합니다… 빛이 닿지 않았습니다.', move: { priest: { dir: 'down' } } }
        ],
        paintBack: p => {
            const cx = target && p.beat === 3 ? p.pos('target').x : 0;
            const on = p.beat < 1 ? 0.12 : p.beat === 1 ? 0.12 + clamp01(p.t / 2400) * 0.5 : p.beat === 2 ? (r.success ? 0.62 + clamp01(p.t / 1500) * 0.4 : 0.6 * (Math.sin(p.t * 0.03) > 0 ? 1 : 0.25) * (1 - clamp01(p.t / 1700))) : r.success ? 1.1 : 0;
            beam(p, cx, target ? 645 : 575, r.success && p.beat === 3 ? 210 : 150, on, color);
            if (on > 0.2) motes(p, cx, 620, 240 * p.s, 460, r.success ? 34 : 14, `rgb(${color})`, Math.min(1, on));
        }
    };
};

// ───────────── 수호수 ─────────────
const guardianActor = (name: string, image: string | undefined, pose: Partial<ActorPose>, size = 270): TheaterActor => ({
    id: 'beast', name, monster: image, url: key('shingye_male_g1'), size, nameColor: '#ffe27a', ...pose
});
export const templeArt = (c: Character) => cityArt(c.currentLocation?.region || '신계', c.currentLocation?.nation, c.currentLocation?.city);

const guardianTrain = (c: Character, r: Extract<TheaterRequest, { kind: 'guardianTrain' }>): TheaterScript => ({
    title: '수호수 훈련',
    sub: r.name,
    bg: templeArt(c),
    ground: true,
    auto: true,
    actors: [hero(c, { x: -300, y: 655, dir: 'right' }, 180), guardianActor(r.name, r.image, { x: -90, y: 640, dir: 'right' })],
    props: [{ path: 'dungeon/stone_pillar.png', x: 250, y: 640, w: 150 }],
    beats: [
        { who: 'me', text: '정수를 받아들여라. 전력으로!', ms: 1100 },
        { ms: 420, moveMs: 360, move: { beast: { x: 130 } } },
        { ms: 900, moveMs: 700, shake: true, move: { beast: { x: -20 } } },
        r.success
            ? { caption: r.label, flash: true, ms: 1500, move: { beast: { lift: 34 } } }
            : { caption: '이번엔 실패', ms: 1500, move: { beast: { kneel: 0.7 } } }
    ],
    paintBack: p => {
        const a = p.pos('beast');
        if (p.beat === 0 || (p.beat === 3 && r.success)) {
            drawGlow(p.ctx, a.x, a.y - 120, 240, p.now, p.beat === 0 ? clamp01(p.t / 800) : 1.7, '150, 210, 255');
            motes(p, a.x, a.y, 130, 260, 18, '#cfeaff');
        }
    },
    paintFront: p => {
        if (p.beat !== 2) return;
        drawSlash(p.ctx, 236 * p.s, 540, 190, p.t / 520, false, '#fff3d6');
        drawDust(p.ctx, 236 * p.s, 640, 130, p.t / 800);
    }
});

const guardianBond = (c: Character, r: { name: string; image?: string }): TheaterScript => ({
    title: '정신적 교감',
    sub: r.name,
    bg: templeArt(c),
    ground: true,
    auto: true,
    actors: [hero(c, { x: -150, y: 655, dir: 'right' }), guardianActor(r.name, r.image, { x: 320, y: 640, dir: 'left' })],
    beats: [
        { who: 'me', text: pick(['괜찮아, 이리 오렴.', '오늘도 성전을 지켜 줘서 고맙다.']), ms: 1600, move: { beast: { x: 110 } } },
        { ms: 1700, move: { beast: { kneel: 0.45 }, me: { x: -110 } } }
    ],
    paintBack: p => {
        const on = p.beat === 0 ? 0.3 : 1;
        drawGlow(p.ctx, 0, 560, 300, p.now, on, '255, 226, 150');
        motes(p, 0, 640, 200 * p.s, 330, 22, '#ffe9b0', on);
    }
});

const guardianJoin = (c: Character, r: { name: string; image?: string }): TheaterScript => ({
    title: '수호수의 맹세',
    sub: r.name,
    bg: templeArt(c),
    ground: true,
    actors: [hero(c, { x: -190, y: 655, dir: 'right' }), ...friends(c, [{ x: -340, y: 612, dir: 'right' }]), guardianActor(r.name, r.image, { x: 620, y: 645, dir: 'left' }, 300)],
    beats: [
        { ms: 1500, moveMs: 1400, move: { beast: { x: 130 } } },
        { who: 'me', text: '성전을 지키던 그 힘, 이제 나와 함께 세상을 위해 써 주겠나?' },
        { ms: 1700, shake: true, move: { beast: { kneel: 0.6 } } },
        { caption: `${r.name} 합류!`, flash: true, move: { beast: { kneel: 0, lift: 24 } } }
    ],
    paintBack: p => {
        if (p.beat < 2) return;
        const a = p.pos('beast');
        beam(p, a.x, 650, 180, p.beat === 2 ? 0.6 : 1);
        motes(p, a.x, 640, 220 * p.s, 420, 30, '#ffe9b0');
    }
});

// ───────────── 예언가 사바스 ─────────────
export interface ProphecyResult {
    label: string;
    /** 빛 색 ('r, g, b') */
    color: string;
    /** 해방 가능한 재능이 있는가 */
    gifted: boolean;
}
export const buildProphecy = (c: Character, who: Companion, r: ProphecyResult): TheaterScript => ({
    title: '운명의 예언가 사바스',
    sub: `${who.name}의 잠재력`,
    bg: 'scene_prophet_room.webp',
    finishLabel: '예언 확인',
    actors: [
        { id: 'seer', name: '', url: key('npc_fortune_female'), size: 205, x: 0, y: 560, dir: 'down' },
        hero(c, { x: -300, y: 660, dir: 'right' }, 176),
        being(c, 'who', who, { x: 420, y: 655, dir: 'left' }, 190)
    ],
    props: [{ path: `${INTERIOR}interior_crystal_table.png`, x: 0, y: 690, w: 236 }],
    beats: [
        { who: 'seer', text: '가까이 오렴. 그대의 영혼을 보여 주겠니?', move: { who: { x: 210 } } },
        { who: 'seer', text: '수정구야, 이 아이가 어디까지 닿을지 비추어라…', ms: 2600 },
        { who: 'seer', text: r.gifted ? pick(['보인다… 이 빛이 네가 닿을 자리란다.', '호오, 이런 빛은 오랜만이구나.']) : '…빛이 여기서 멎는구나. 그래도 네 길은 네가 정하는 거란다.', caption: r.label, flash: r.gifted }
    ],
    paintFront: p => {
        const k = Math.max(0.72, p.s);
        const y = 690 - 236 * k * 0.85;
        const on = p.beat === 0 ? 0.5 : p.beat === 1 ? 0.6 + clamp01(p.t / 2400) * 1.3 : r.gifted ? 2 : 0.5;
        const color = p.beat < 2 ? '190, 150, 255' : r.color;
        drawGlow(p.ctx, 0, y, 60 + on * 95, p.now, on, color);
        if (p.beat > 0) motes(p, 0, y + 20, 90 * k, 260, p.beat === 2 && !r.gifted ? 6 : 24, `rgb(${color})`);
        if (p.beat === 1) {
            // 동료에게서 수정구로 흘러드는 기운
            const a = p.pos('who');
            p.ctx.save();
            p.ctx.fillStyle = `rgb(${color})`;
            for (let i = 0; i < 16; i++) {
                const q = (p.t * 0.0007 + i / 16) % 1;
                p.ctx.globalAlpha = Math.sin(q * Math.PI);
                p.ctx.fillRect(a.x * (1 - q), a.y - 95 + (y - a.y + 95) * q - Math.sin(q * Math.PI) * (40 + (i % 4) * 12), 5, 5);
            }
            p.ctx.restore();
        }
    }
});

// ───────────── 차원 소환 ─────────────
const summon = (c: Character, t: Companion): TheaterScript => ({
    title: '차원 소환',
    bg: 'scene_dungeon_hall.webp',
    actors: [hero(c, { x: -230, y: 655, dir: 'right' }), ...friends(c, [{ x: -370, y: 610, dir: 'right' }]), being(c, 'who', t, { x: 110, y: 640, dir: 'down', alpha: 0, lift: 0 }, 200)],
    beats: [
        { who: 'me', text: '차원의 문이여, 열려라!', ms: 1700, shake: true },
        { ms: 1500 },
        { flash: true, ms: 1300, moveMs: 700, move: { who: { alpha: 1, lift: 40 } } },
        { who: 'who', text: pick(['…나를 부른 게 너인가?', '다른 차원이라니. 재미있군.', '여긴… 어디지?']), move: { who: { lift: 0, dir: 'left', x: 60, y: 655 } } },
        { caption: `${t.name} 소환!` }
    ],
    paintBack: p => {
        const power = p.beat === 0 ? clamp01(p.t / 1500) * 0.5 : p.beat < 3 ? 1.1 : 0.45;
        const { ctx } = p;
        const r = 170 * Math.max(0.72, p.s);
        const x = 110 * p.s;
        // 바닥에서 도는 소환진
        ctx.save();
        ctx.translate(x, 632);
        ctx.scale(1, 0.34);
        ctx.rotate(p.now * 0.0007);
        ctx.globalAlpha = Math.min(1, 0.35 + power);
        ctx.strokeStyle = '#9fdcff';
        ctx.lineWidth = 5;
        [r, r * 0.82, r * 0.4].forEach(v => { ctx.beginPath(); ctx.arc(0, 0, v, 0, Math.PI * 2); ctx.stroke(); });
        [0, Math.PI].forEach(o => {
            ctx.beginPath();
            for (let i = 0; i < 3; i++) {
                const a = o + (i / 3) * Math.PI * 2;
                ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82);
            }
            ctx.closePath();
            ctx.stroke();
        });
        ctx.restore();
        beam(p, x, 640, 130, power, '130, 205, 255');
        motes(p, x, 640, 150 * p.s, 420, 30, '#c9ecff', Math.min(1, power + 0.2));
    }
});
const summonJoin = (c: Character, t: Companion): TheaterScript => ({
    title: '새로운 동료',
    bg: 'scene_merc_hq.webp',
    actors: [hero(c, { x: -140, y: 655, dir: 'right' }), ...friends(c, [{ x: -290, y: 612, dir: 'right' }, { x: -350, y: 690, dir: 'right' }]), being(c, 'who', t, { x: 520, y: 655, dir: 'left' }, 196)],
    beats: [
        { ms: 1300, moveMs: 1200, move: { who: { x: 130 } } },
        { who: 'me', text: '함께 가 주겠나?' },
        { who: 'who', text: pick(['좋다. 내 힘을 빌려주지.', '돌아갈 길도 없으니, 잘 부탁해.', '네 이야기의 끝이 궁금해졌어.']) },
        { caption: `${t.name} 합류!`, flash: true }
    ]
});

export const buildTheater = (c: Character, r: TheaterRequest): TheaterScript => {
    switch (r.kind) {
        case 'home': return buildHomeTheater(c, r);
        case 'ending':
        case 'awakening':
        case 'oracle':
        case 'titleGet':
        case 'pregnancy': return buildMilestoneTheater(c, r);
        case 'conquer': return conquer(c, r.nation);
        case 'subject': return subject(c, r.nation);
        case 'jail': return jail(c, r.days);
        case 'ritual': return ritual(c, r);
        case 'guardianTrain': return guardianTrain(c, r);
        case 'guardianBond': return guardianBond(c, r);
        case 'guardianJoin': return guardianJoin(c, r);
        case 'summon': return summon(c, r.target);
        case 'summonJoin': return summonJoin(c, r.target);
        default: return buildMoreTheater(c, r);
    }
};
