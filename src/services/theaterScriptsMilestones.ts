/**
 * TheaterScene 대본: 길잡이 엔딩 · 신탁 · 칭호 획득 · 임신 소식.
 * 엘라 · 임페리얼 · 신의 사자는 캐릭터 스프라이트가 아니라 신화 보스 그림으로 나온다.
 * 이미 정해진 결과를 보여 주기만 하고, 게임 수치는 다루지 않는다.
 */
import type { Character } from '../types';
import type { TheaterActor, TheaterPaint, TheaterScript } from '../components/stage/TheaterScene';
import { drawGlow } from '../utils/stageCanvasKit';
import { AuraArt, drawAura, getAuraImage, getJobAura, isAuraDisabled } from './auraService';
import { SEASONAL_BOSSES } from '../bossMonsters';
import { beam, being, hereArt, hero, motes, pick } from './theaterScripts';
import { findPerson } from './theaterScriptsLife';
import { petals, shock } from './theaterScriptsWorld';

export type EndingKind = 'succession' | 'loyal' | 'betrayal' | 'demonGod';

export type MilestoneTheaterRequest =
    | { kind: 'ending'; ending: EndingKind }
    | { kind: 'awakening'; targetId?: string; title: string }
    /** issuer: 말하는 이 이름이나 성전 이름 ('태양의 사자의 성전', '선대 화염의 사자', '절대 신 엘라') */
    | { kind: 'oracle'; issuer: string; title: string; lines: string[]; atTemple?: boolean }
    | { kind: 'titleGet'; title: string; personId?: string }
    | { kind: 'pregnancy'; motherId: string; fatherId: string };

/** 말하는 이 이름(또는 성전 이름)으로 신화 보스를 찾는다. 어느 사자도 아니면 엘라 */
export const getDivineIssuer = (who: string) => {
    const bosses: any = SEASONAL_BOSSES;
    if (who.includes('임페리얼')) return { key: 'imperial', name: '마신 임페리얼', image: bosses['임페리얼']?.visualUrl as string };
    if (who.includes('무의 ')) return { key: 'messenger', name: '무의 사자', image: bosses['홍길동']?.visualUrl as string };
    const title = who.match(/[가-힣]+의 사자/)?.[0];
    const messenger: any = title && Object.values(bosses).find((b: any) => b?.title?.includes(title));
    if (messenger) return { key: 'messenger', name: title!, image: messenger.visualUrl as string };
    return { key: 'ella', name: '절대신 엘라', image: bosses['신']?.visualUrl as string };
};

const LOOK: Record<string, { color: string; aura: string }> = {
    ella: { color: '#ffe9a8', aura: '255, 236, 170' },
    messenger: { color: '#bfe6ff', aura: '150, 210, 255' },
    imperial: { color: '#ff9db0', aura: '200, 40, 70' }
};

/** 몬스터 그림으로 크게 서 있는 신적인 존재 */
const divine = (id: string, who: string, pose: Partial<TheaterActor> = {}): TheaterActor => {
    const i = getDivineIssuer(who);
    return { id, name: i.name, monster: i.image, size: 300, x: 0, y: 615, dir: 'down', nameColor: LOOK[i.key].color, aura: LOOK[i.key].aura, ...pose };
};

/** 주인공이나 동료(id) 뒤에 직업 전용 오라를 피운다 */
const jobAura = (p: TheaterPaint, id: string, art: AuraArt | undefined, h: number) => {
    if (!art || isAuraDisabled()) return;
    const image = getAuraImage(art);
    const a = p.pos(id);
    if (image) drawAura(p.ctx, image, a.x, a.y - a.lift, h, p.now, Math.min(1, p.t / 900));
};

// ───────────── 엔딩 ─────────────
const succession = (c: Character): TheaterScript => ({
    title: '계승',
    sub: '신계의 길 · 마지막 장',
    bg: 'backgrounds/shingye/shingye_god_abode.jpg',
    captionY: 190,
    actors: [
        divine('ella', '절대신 엘라'),
        hero(c, { x: -380, y: 700, dir: 'right' }, 210)
    ],
    beats: [
        { who: 'ella', text: `${c.name}, 여기까지 왔구나. 나의 시련을 모두 이겨 냈다.`, ms: 3000, moveMs: 1600, move: { me: { x: -230 } } },
        { who: 'ella', text: '이제 내가 내려놓을 차례다. 이 세계를 너에게 맡기마.', ms: 3200, move: { ella: { x: 270 } } },
        { who: 'me', text: '…당신이 지켜 온 세계, 제가 이어받겠습니다.', ms: 2800, moveMs: 1800, move: { me: { x: 0, y: 690, dir: 'up' } } },
        { ms: 2000, moveMs: 1800, move: { me: { y: 640, lift: 70, dir: 'down' }, ella: { alpha: 0 } } },
        { caption: '계승 — 새로운 절대신', flash: true, ms: 4000 }
    ],
    paintBack: p => {
        if (p.beat >= 3) {
            beam(p, 0, 600, 260, 0.9);
            drawGlow(p.ctx, 0, 470, 380, p.now, 1.3, '255, 232, 150');
        }
    },
    paintFront: p => {
        if (p.beat >= 3) motes(p, 0, 640, 420 * p.s, 460, 46, '#fff0bd');
        if (p.beat === 4) shock(p.ctx, 0, 480, 520, p.t / 1100, 'rgb(255, 232, 150)');
    }
});

const loyal = (c: Character): TheaterScript => ({
    title: '충성',
    sub: '마계의 길 · 마지막 장',
    bg: 'backgrounds/magye/magye_imperial.jpg',
    tint: 'rgba(40, 0, 30, 0.25)',
    captionY: 190,
    actors: [
        divine('imp', '마신 임페리얼'),
        hero(c, { x: 0, y: 700, dir: 'up' }, 210)
    ],
    beats: [
        { who: 'imp', text: '신을 베고 돌아왔구나. 이제 무엇을 바라느냐?', ms: 3000 },
        { who: 'me', text: '이 검, 폐하께 바치겠습니다.', ms: 2600, moveMs: 900, move: { me: { kneel: 1 } } },
        { who: 'imp', text: '좋다. 오늘부터 너는 마계의 대장군이다. 내 군단을 이끌어라!', ms: 3200, shake: true },
        { who: 'me', text: '명을 받들겠습니다!', ms: 2200, moveMs: 700, move: { me: { kneel: 0 } } },
        { caption: '마계의 대장군', flash: true, ms: 3800, move: { me: { dir: 'down' } } }
    ],
    paintBack: p => {
        if (p.beat >= 2) beam(p, 0, 710, 170, 0.7, '255, 90, 110');
    },
    paintFront: p => {
        if (p.beat >= 4) motes(p, 0, 700, 420 * p.s, 460, 34, '#ff8aa0');
    }
});

const betrayal = (c: Character): TheaterScript => ({
    title: '배신',
    sub: '마계의 길 · 마지막 장',
    bg: 'backgrounds/magye/magye_imperial.jpg',
    tint: 'rgba(20, 0, 30, 0.32)',
    captionY: 190,
    actors: [
        divine('imp', '마신 임페리얼', { x: 140, y: 650, size: 290 }),
        hero(c, { x: -200, y: 690, dir: 'right' }, 210)
    ],
    beats: [
        { who: 'imp', text: '네가… 감히… 나를…', ms: 2600, shake: true, moveMs: 1200, move: { imp: { kneel: 1 } } },
        { who: 'me', text: '신좌는 하나면 족해.', ms: 2400, move: { me: { x: -90 } } },
        { ms: 1800, flash: true, moveMs: 1400, move: { imp: { alpha: 0, lift: 60 } } },
        { ms: 2000, moveMs: 1800, move: { me: { x: 0, y: 640, lift: 60, dir: 'down' } } },
        { who: 'me', text: '이제 신은 나 하나다.', ms: 2800, shake: true },
        { caption: '유일신', flash: true, ms: 4000 }
    ],
    paintBack: p => {
        if (p.beat >= 4) {
                drawGlow(p.ctx, 0, 470, 400, p.now, 1.5, '190, 60, 255');
                jobAura(p, 'me', 'demongod', 500);
            }
    },
    paintFront: p => {
        if (p.beat === 2) shock(p.ctx, p.pos('imp').x, 580, 300, p.t / 900, 'rgb(255, 70, 110)');
        if (p.beat >= 4) motes(p, 0, 640, 440 * p.s, 480, 46, '#d59bff');
    }
});

const demonGod = (c: Character): TheaterScript => {
    const crowd = [-390, -250, 250, 390].map((x, i): TheaterActor =>
        being(c, `d${i}`, { id: `stage_magye_${i}`, name: `마족 ${i}`, gender: i % 2 ? '여성' : '남성' }, { name: undefined, x, y: 690 + (i % 2) * 14, dir: x < 0 ? 'right' : 'left' }, 176)
    );
    return {
        title: '반역 성공',
        sub: '새로운 마신의 시대',
        bg: 'backgrounds/magye/magye_imperial.jpg',
        tint: 'rgba(30, 0, 40, 0.25)',
            captionY: 190,
        actors: [...crowd, hero(c, { x: 0, y: 700, dir: 'up' }, 214)],
        beats: [
            { ms: 2200, moveMs: 2000, move: { me: { y: 620, lift: 60, dir: 'down' } } },
            { who: 'me', text: '임페리얼의 시대는 끝났다.', ms: 2600, shake: true },
            { who: 'd1', text: '새로운 마신께 경배를!', ms: 2400, moveMs: 900, move: { d0: { kneel: 1 }, d1: { kneel: 1 }, d2: { kneel: 1 }, d3: { kneel: 1 } } },
            { who: 'me', text: '이제부터 내가 마계의 법이다.', ms: 2600 },
            { caption: '새로운 마신', flash: true, ms: 4000 }
        ],
        paintBack: p => {
            if (p.beat >= 1) {
                drawGlow(p.ctx, 0, 470, 370, p.now, 1.3, '200, 50, 120');
                jobAura(p, 'me', 'demongod', 500);
            }
        },
        paintFront: p => {
            if (p.beat >= 4) motes(p, 0, 660, 440 * p.s, 470, 40, '#ff8ad0');
        }
    };
};

// ───────────── 신탁 ─────────────
const oracle = (c: Character, r: Extract<MilestoneTheaterRequest, { kind: 'oracle' }>): TheaterScript => {
    const issuer = getDivineIssuer(r.issuer);
    const dark = issuer.key === 'imperial';
    return {
        title: issuer.key === 'messenger' ? `${issuer.name}의 신탁` : dark ? '마신의 부름' : '엘라의 신탁',
        sub: r.title,
        bg: r.atTemple ? hereArt(c) : dark ? 'backgrounds/magye/magye_imperial.jpg' : 'backgrounds/shingye/shingye_god_abode.jpg',
        tint: 'rgba(8, 6, 30, 0.35)',
        captionY: 190,
        actors: [divine('god', r.issuer, { alpha: 0, lift: 70 }), hero(c, { x: 0, y: 726, dir: 'up' }, 180)],
        beats: [
            { flash: true, ms: 1800, moveMs: 1500, move: { god: { alpha: 1, lift: 0 }, me: { kneel: 1 } } },
            ...r.lines.map(text => ({ who: 'god', text, ms: Math.min(7000, 1800 + text.length * 70) })),
            { who: 'me', text: dark ? '…명을 받들겠습니다.' : '…신의 뜻을 받들겠습니다.', ms: 2600, moveMs: 700, move: { me: { kneel: 0 } } }
        ],
        paintBack: p => {
            beam(p, 0, 600, 250, 0.75, dark ? '255, 90, 110' : '255, 244, 200');
            drawGlow(p.ctx, 0, 400, 330, p.now, 1, LOOK[issuer.key].aura);
        },
        paintFront: p => motes(p, 0, 660, 420 * p.s, 470, 24, LOOK[issuer.key].color)
    };
};

// ───────────── 신의 사자 임명 ─────────────
const awakening = (c: Character, r: Extract<MilestoneTheaterRequest, { kind: 'awakening' }>): TheaterScript => {
    const who = r.targetId ? findPerson(c, r.targetId) : null;
    const name = who?.name || c.name;
    const spot = { x: 0, y: 720, dir: 'up' as const };
    return {
        title: '신의 사자 강림',
        sub: name,
        bg: 'backgrounds/shingye/shingye_god_abode.jpg',
        tint: 'rgba(8, 6, 30, 0.3)',
        captionY: 190,
        actors: [divine('god', '절대신 엘라', { alpha: 0, lift: 70 }), who ? being(c, 'me', who, spot, 190) : hero(c, spot, 190)],
        beats: [
            { flash: true, ms: 1800, moveMs: 1500, move: { god: { alpha: 1, lift: 0 }, me: { kneel: 1 } } },
            { who: 'god', text: `${name}. 그대의 신력이 마침내 그릇을 채웠구나.`, ms: 3400 },
            { who: 'god', text: `이제 ${r.title}의 권능을 이어받아, 나의 뜻을 대행하라.`, ms: 3600 },
            { ms: 1800, flash: true, shake: true, moveMs: 1200, move: { god: { alpha: 0.35 }, me: { kneel: 0, lift: 40, y: 640, dir: 'down' } } },
            { who: 'me', text: '…느껴져. 신의 힘이 내 안에서 숨 쉬고 있어.', ms: 3000, moveMs: 700, move: { me: { lift: 0 } } },
            { caption: `${r.title} 각성!`, flash: true, ms: 3600 }
        ],
        paintBack: p => {
            drawGlow(p.ctx, 0, 400, 330, p.now, 1, LOOK.ella.aura);
            if (p.beat >= 3) {
                // 밝은 배경에서는 오라가 묻히므로 어둡게 가라앉힌 뒤 피운다
                p.ctx.fillStyle = `rgba(6, 4, 24, ${0.68 * Math.min(1, p.t / 700 + (p.beat > 3 ? 1 : 0))})`;
                p.ctx.fillRect(-p.view.hw, p.view.top - 120, p.view.hw * 2, 960 - p.view.top);
                jobAura(p, 'me', getJobAura(r.title.match(/[가-힣]+의 사자/)?.[0])?.id, 470);
            }
        },
        paintFront: p => motes(p, 0, 690, 400 * p.s, 470, p.beat >= 3 ? 44 : 22, LOOK.ella.color)
    };
};

// ───────────── 칭호 ─────────────
const titleGet = (c: Character, r: Extract<MilestoneTheaterRequest, { kind: 'titleGet' }>): TheaterScript => {
    const who = r.personId ? findPerson(c, r.personId) : null;
    const spot = { x: 0, y: 668, dir: 'down' as const };
    return {
        title: '새로운 칭호',
        sub: who?.name || c.name,
        bg: hereArt(c),
        ground: true,
        tint: 'rgba(30, 20, 0, 0.4)',
        captionY: 230,
        auto: true,
        actors: [who ? being(c, 'me', who, spot, 230) : hero(c, spot, 234)],
        beats: [
            { ms: 900 },
            { caption: `『${r.title}』`, flash: true, shake: true, ms: 2400, moveMs: 500, move: { me: { lift: 14 } } },
            { who: 'me', text: pick([`이제 나를 '${r.title}'(이)라 부르는군.`, '이 이름에 부끄럽지 않게 해야지!']), ms: 2400, moveMs: 400, move: { me: { lift: 0 } } }
        ],
        paintBack: p => {
            if (p.beat >= 1) {
                beam(p, 0, 670, 150, 0.8);
                drawGlow(p.ctx, 0, 540, 320, p.now, 1.1, '255, 214, 110');
            }
        },
        paintFront: p => {
            if (p.beat >= 1) motes(p, 0, 670, 380 * p.s, 430, 30, '#ffe39a');
        }
    };
};

// ───────────── 임신 소식 (성인 부부·연인만 부른다) ─────────────
const pregnancy = (c: Character, r: Extract<MilestoneTheaterRequest, { kind: 'pregnancy' }>): TheaterScript => {
    const actor = (personId: string, id: string, x: number) =>
        personId === 'player'
            ? hero(c, { x, y: 665, dir: x < 0 ? 'right' : 'left' }, 214)
            : being(c, id, findPerson(c, personId), { x, y: 665, dir: x < 0 ? 'right' : 'left', nameColor: '#ffd3df' }, 210);
    const mom = r.motherId === 'player' ? 'me' : 'mom';
    const dad = r.fatherId === 'player' ? 'me' : 'dad';
    return {
        title: '기쁜 소식',
        sub: '우리 집에 새 가족이 생긴다',
        bg: 'scene_dorm_room.webp',
        tint: 'rgba(255, 170, 160, 0.14)',
        captionY: 200,
        actors: [actor(r.motherId, 'mom', -150), actor(r.fatherId, 'dad', 150)],
        beats: [
            { who: mom, text: '저기… 할 말이 있어.', ms: 2200 },
            { who: mom, text: '우리에게 아이가 생겼대.', ms: 2600 },
            { who: dad, text: pick(['정말이야?! 고마워, 정말 고마워.', '세상에… 우리가 부모가 되는 거야?']), ms: 2600, shake: true, moveMs: 700, move: { [dad]: { x: 70 }, [mom]: { x: -70 } } },
            { caption: '새 생명이 찾아왔습니다', flash: true, ms: 3600 }
        ],
        paintBack: p => {
            if (p.beat >= 2) drawGlow(p.ctx, 0, 560, 300, p.now, 1.1, '255, 160, 180');
        },
        paintFront: p => {
            petals(p, p.beat >= 3 ? 34 : 10);
            if (p.beat >= 3) motes(p, 0, 660, 300 * p.s, 380, 22, '#ffd0dc');
        }
    };
};

export const buildMilestoneTheater = (c: Character, r: MilestoneTheaterRequest): TheaterScript => {
    switch (r.kind) {
        case 'ending':
            return r.ending === 'succession' ? succession(c) : r.ending === 'loyal' ? loyal(c) : r.ending === 'betrayal' ? betrayal(c) : demonGod(c);
        case 'awakening':
            return awakening(c, r);
        case 'oracle':
            return oracle(c, r);
        case 'titleGet':
            return titleGet(c, r);
        case 'pregnancy':
            return pregnancy(c, r);
    }
};
