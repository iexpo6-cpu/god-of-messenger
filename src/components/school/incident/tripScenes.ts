/** 수학여행 장면 4개: 상업지구 소매치기 추격, 거주지구 현지 놀이, 기념사진, 버스 집합. 틀은 교내 돌발 사건과 같다 */
import { clamp01, drawDust, drawStageText, easeOut } from '../../../utils/stageCanvasKit';
import type { SchoolIncident } from '../../../services/schoolIncidentService';
import { sceneKit } from './kit';
import type { IncidentScript } from './types';

export type TripSceneId = 'market' | 'local' | 'photo' | 'bus';

interface TripScene {
    script: IncidentScript;
    emoji: string;
    title: string;
    text: string;
    lines: { speaker: 'player' | 'mate' | 'guest' | 'teacher'; text: string }[];
    options: { label: string; tag?: string }[];
    /** 조작에 성공했을 때 귀환 평판에 더하는 값 */
    bonus: number;
    success: string;
    fail: string;
    /** 조작 없는 선택지를 골랐을 때 */
    pass: string;
}

const market: IncidentScript = {
    backdrop: 'scene_merc_street.webp',
    outcomeMs: 3000,
    games: { 0: { kind: 'mash', title: '소매치기를 쫓아라!', button: '달리기', ms: 6000, goal: c => Math.round(32 - 14 * c) } },
    draw: (ctx, view, s) => {
        const k = sceneKit(ctx, view, s.now);
        const { player, mate, guest, others } = s.actors;
        const thief = guest!.url;
        const stall = (x: number, icon: string) => { k.box(k.X(x), 462, 96, 46); k.mark(icon, k.X(x), 448, 34); };
        stall(-230, '🍡'); stall(230, '🧿');
        if (s.phase === 'intro' || s.phase === 'choice') {
            const run = k.X(20) + Math.min(k.X(200), s.t / 9);
            k.person(player.url, k.X(-150), 570, 'right');
            k.person(mate.url, k.X(-60), 545, 'right');
            k.person(thief, run, 560, 'right', run < k.X(200));
            k.mark('👛', run - 24, 500, 26);
            k.mark('❗', k.X(-60), 420);
        } else if (s.option === 1) {
            const stop = easeOut(clamp01(s.t / 900));
            k.person(player.url, k.X(-150), 570, 'right');
            k.person(mate.url, k.X(-60), 545, 'right');
            if (others[0]) k.person(others[0].url, k.X(280) - k.X(90) * stop, 560, 'left', stop < 1);
            k.person(thief, k.X(130), 560, 'down', false);
            k.mark('📣', k.X(-150), 420);
        } else {
            const done = s.phase === 'outcome';
            const e = done ? easeOut(clamp01(s.t / 800)) : 0;
            const tx = k.X(30 + 200 * (done && !s.passed ? 1 + e * 0.6 : 0.6 + s.progress * 0.4));
            const chase = k.X(-230 + 390 * s.progress);
            const px = done && s.passed ? chase + (tx - 50 - chase) * e : chase;
            const fell = done && !s.passed && s.t > 350;
            k.person(player.url, px, 565, 'right', !done || e < 1, fell ? { rot: Math.PI / 2 * 0.92 } : {});
            k.person(mate.url, px - k.X(90), 545, 'right', !done);
            k.person(thief, tx, 560, done && s.passed ? 'left' : 'right', !(done && s.passed));
            k.mark('👛', done && s.passed && e >= 1 ? px : tx - 24, done && s.passed && e >= 1 ? 415 : 500, 26);
            if (fell) { k.add(900, () => drawDust(ctx, px + 40, 565, 60, (s.t - 350) / 700)); k.mark('💫', px + 55, 505, 28); }
            k.name(player.name, px, 565);
        }
        k.flush();
    },
};

const local: IncidentScript = {
    backdrop: 'scene_mil_village.webp',
    outcomeMs: 3000,
    games: { 0: { kind: 'timing', title: '발등에 올 때 차올려라!', button: '차기', rounds: 5, need: 3, sweepMs: 1000, zone: c => 0.16 + 0.18 * c } },
    draw: (ctx, view, s) => {
        const k = sceneKit(ctx, view, s.now);
        const { player, mate, guest } = s.actors;
        const host = guest!.url;
        const playing = s.phase !== 'outcome';
        const mine = s.phase === 'play' || (s.phase === 'outcome' && s.option === 0);
        const kicker = mine ? { url: player.url, x: -40 } : { url: host, x: 70 };
        const up = Math.abs(Math.sin(s.now / 330));
        const dropped = s.phase === 'outcome' && s.option === 0 && !s.passed;
        k.person(player.url, k.X(-90), 565, 'right', false, mine ? { lift: (1 - up) * 8 } : {});
        k.person(host, k.X(110), 560, 'left', false, mine ? {} : { lift: (1 - up) * 8 });
        k.person(mate.url, k.X(-240), 535, 'right', false, s.phase === 'outcome' && s.passed ? { lift: Math.abs(Math.sin(s.now / 110)) * 14 } : {});
        // 제기: 차는 사람 발 위로 오르내린다
        k.mark('🏵', k.X(kicker.x), dropped ? 575 : 540 - (playing || s.option === 1 ? up * 150 : 150 * up), 30);
        if (s.phase === 'outcome') k.mark(dropped ? '💦' : '👏', dropped ? k.X(-90) : k.X(-240), 420);
        k.name(player.name, k.X(-90), 565);
        k.name(guest!.name, k.X(110), 560);
        k.flush();
    },
};

const photo: IncidentScript = {
    backdrop: 'scene_mil_plaza.webp',
    outcomeMs: 3000,
    games: { 0: { kind: 'timing', title: '셔터에 맞춰 포즈!', button: '포즈', rounds: 3, need: 2, sweepMs: 900, zone: c => 0.16 + 0.18 * c } },
    draw: (ctx, view, s) => {
        const k = sceneKit(ctx, view, s.now);
        const { player, mate, teacher, others } = s.actors;
        const shot = s.phase === 'outcome';
        const good = shot && s.passed && s.option === 0;
        const bad = shot && !s.passed && s.option === 0;
        const jump = good ? Math.sin(clamp01(s.t / 500) * Math.PI) * 45 : 0;
        const spots = [{ u: teacher.url, x: -200, y: 525 }, { u: mate.url, x: -95, y: 565 }, { u: player.url, x: 15, y: 575 },
            ...others.slice(0, 2).map((o, i) => ({ u: o.url, x: 125 + i * 100, y: 550 - i * 20 }))];
        spots.forEach((p, i) => k.person(p.u, k.X(p.x), p.y, bad && i % 2 ? 'left' : 'down', false,
            { lift: jump + (s.phase === 'play' ? Math.abs(Math.sin(s.now / 160 + i)) * 6 : 0), ...(bad && i === 3 ? { rot: 0.5 } : {}) }));
        k.name(player.name, k.X(15), 575);
        k.flush();
        if (!shot) { drawStageText(ctx, 0, 360, '📷 하나, 둘…', { size: 24, color: '#ffe9c4' }); return; }
        // 찍힌 사진: 흰 테두리와 번쩍임
        ctx.save();
        ctx.lineWidth = 14;
        ctx.strokeStyle = 'rgba(255,255,255,0.92)';
        ctx.strokeRect(-Math.min(view.hw - 30, 360), 320, Math.min(view.hw - 30, 360) * 2, 310);
        if (s.t < 260) { ctx.fillStyle = `rgba(255,255,255,${1 - s.t / 260})`; ctx.fillRect(-view.hw, view.top, view.hw * 2, 720 - view.top); }
        ctx.restore();
        drawStageText(ctx, 0, 352, bad ? '앗, 다들 딴 데 봤다' : good ? '✨ 인생 사진!' : '찰칵', { size: 24, color: bad ? '#ffb4a8' : '#ffe9c4' });
    },
};

const bus: IncidentScript = {
    backdrop: 'scene_base_gate.webp',
    outcomeMs: 3200,
    games: { 0: { kind: 'mash', title: '버스가 떠나기 전에!', button: '달리기', ms: 6000, goal: c => Math.round(30 - 14 * c) } },
    draw: (ctx, view, s) => {
        const k = sceneKit(ctx, view, s.now);
        const { player, mate, teacher } = s.actors;
        const done = s.phase === 'outcome';
        const away = done ? clamp01((s.t - 1200) / 1600) : 0;
        const bx = k.X(200) + away * away * 500;
        k.add(530, () => {
            ctx.save();
            ctx.font = '170px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.translate(bx, 545 + Math.sin(s.now / 60) * (away > 0 ? 3 : 1));
            ctx.scale(-1, 1);
            ctx.fillText('🚌', 0, 0);
            ctx.restore();
        });
        const goal = 120;
        const reach = !done ? s.progress : s.option === 1 || s.passed ? s.progress + (1 - s.progress) * easeOut(clamp01(s.t / 900)) : s.progress + (1 - s.progress) * clamp01(s.t / 2000);
        const px = k.X(-250 + (goal + 250) * (s.option === 1 && done ? clamp01(s.t / 1100) : reach));
        // 다 함께 버스에 오른다. 놓쳤으면 쫓아가서 조금 늦게 탄다
        const aboard = done && s.t > (s.passed || s.option === 1 ? 1100 : 2400);
        if (!aboard) {
            k.person(player.url, px, 570, 'right', s.phase === 'play' || done);
            k.name(player.name, px, 570);
        }
        if (!aboard) {
            k.person(mate.url, k.X(70), 545, 'left', false, { lift: done ? 0 : Math.abs(Math.sin(s.now / 140)) * 6 });
            k.person(teacher.url, k.X(140), 565, done && !s.passed && s.option === 0 ? 'left' : 'down');
        }
        if (!done) k.mark('⏰', k.X(70), 420);
        if (done && !aboard && !s.passed && s.option === 0) k.mark('💢', k.X(140), 420);
        k.flush();
    },
};

export const TRIP_SCENES: Record<TripSceneId, TripScene> = {
    market: {
        script: market, emoji: '👛', title: '특산품 거리의 소매치기',
        text: '특산품 거리를 구경하는데, 누군가 학우의 지갑을 낚아채 달아난다!',
        lines: [{ speaker: 'mate', text: '내 지갑! 저 녀석이 가져갔어!' }],
        options: [{ label: '직접 쫓아간다', tag: 'AGI 판정' }, { label: '상인들에게 소리쳐 알린다' }],
        bonus: 3,
        success: '골목 끝에서 따라잡아 지갑을 되찾았다. 상인들이 박수를 보낸다.',
        fail: '발이 걸려 넘어지고 말았다. 다행히 골목 상인이 소매치기를 붙잡아 주었다.',
        pass: '상인들이 길을 막아 금세 지갑을 되찾았다.',
    },
    local: {
        script: local, emoji: '🏵', title: '골목의 제기차기',
        text: '현지 학생이 골목에서 제기를 차다가 말을 건다.',
        lines: [{ speaker: 'guest', text: '수학여행 왔지? 우리 동네 놀이 한번 해 볼래?' }],
        options: [{ label: '같이 해 본다', tag: 'AGI 판정' }, { label: '옆에서 구경한다' }],
        bonus: 2,
        success: '연달아 차올리자 골목에 환호가 터졌다.',
        fail: '제기가 발끝을 비껴 나갔다. 모두 한바탕 웃었다.',
        pass: '능숙한 발놀림을 구경하며 함께 수를 세었다.',
    },
    photo: {
        script: photo, emoji: '📸', title: '기념사진',
        text: '명소 앞에 반 친구들이 모였다. 선생님이 카메라를 든다.',
        lines: [{ speaker: 'teacher', text: '자, 하나 둘 셋 하면 찍는다!' }],
        options: [{ label: '타이밍 맞춰 멋진 포즈', tag: 'AGI 판정' }, { label: '얌전히 서서 찍는다' }],
        bonus: 2,
        success: '모두가 동시에 뛰어오른 순간이 담겼다. 최고의 사진이다.',
        fail: '한 박자 늦었다. 제각각인 사진이 오히려 두고두고 웃음거리가 됐다.',
        pass: '단정한 단체 사진이 남았다.',
    },
    bus: {
        script: bus, emoji: '🚌', title: '버스 집합',
        text: '집합 시간이 다 됐다. 저 앞에서 버스가 시동을 건다.',
        lines: [{ speaker: 'mate', text: '{player}, 빨리! 버스 떠난다!' }],
        options: [{ label: '전력으로 뛴다', tag: 'AGI 판정' }, { label: '손을 흔들며 기다려 달라고 한다' }],
        bonus: 1,
        success: '문이 닫히기 직전에 뛰어올랐다. 친구들이 환호한다.',
        fail: '버스를 한참 쫓아가서야 탔다. 선생님의 꿀밤이 기다리고 있었다.',
        pass: '기사님이 기다려 주어 여유 있게 올라탔다.',
    },
};

/** 장면 틀이 읽는 사건 모양으로 바꾼다 */
export const buildTripIncident = (id: TripSceneId, player: string, mate: { id?: string; name: string }, guestName: string): SchoolIncident => {
    const def = TRIP_SCENES[id];
    return {
        defId: `trip_${id}`,
        emoji: def.emoji,
        title: def.title,
        text: def.text,
        mateId: mate.id,
        mateName: mate.name,
        options: def.options,
        scene: {
            actors: [{ key: 'mate', name: mate.name }, { key: 'guest', name: guestName }, { key: 'teacher', name: '담임 선생님' }],
            lines: def.lines.map(l => ({ speaker: l.speaker, text: l.text.replace('{player}', player) })),
        },
    } as unknown as SchoolIncident;
};
