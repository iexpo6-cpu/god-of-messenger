/** 특식 쟁탈전을 뺀 교내 돌발 사건 9개의 장면. 선택지 번호는 schoolIncidentService의 순서와 같다 */
import { clamp01, easeOut } from '../../../utils/stageCanvasKit';
import { sceneKit } from './kit';
import type { IncidentScript } from './types';

const lerp = (a: number, b: number, k: number) => a + (b - a) * clamp01(k);
const moving = (k: number) => k > 0 && k < 1;
const FALL = Math.PI / 2 * 0.92;
const shake = (now: number, i = 0) => Math.sin(now / 55 + i * 2) * 4;

export const hallwayFight: IncidentScript = {
    backdrop: 'scene_village_school.webp',
    outcomeMs: 3200,
    games: { 0: { kind: 'mash', title: '두 사람을 떼어 놓아라!', button: '밀어내기', ms: 6000, goal: c => Math.round(32 - 13 * c) } },
    draw: (ctx, view, s) => {
        const k = sceneKit(ctx, view, s.now);
        const { player, mate, others } = s.actors;
        const done = s.phase === 'outcome';
        const q = s.t / 900;
        let a = -38, b = 38, fighting = true;
        let px = k.X(-240), pWalk = false, pDir: 'left' | 'right' = 'right', fell = false;

        if (s.phase === 'play') px = lerp(k.X(-240), 0, 0.3 + s.progress * 0.7);
        if (done && s.option === 0) {
            fighting = s.t < 500;
            fell = !s.passed && s.t > 500;
            px = s.passed ? 0 : lerp(0, -70, q);
            const apart = easeOut(clamp01((s.t - 500) / 600));
            a = lerp(-38, k.X(-150), apart);
            b = lerp(38, k.X(150), apart);
            if (!fighting) k.mark(s.passed ? '✨' : '💫', s.passed ? 0 : px - 40, s.passed ? 420 : 520);
        } else if (done && s.option === 1) {
            px = lerp(k.X(-240), k.X(-140), q);
            const tx = lerp(k.X(330), 110, s.t / 1200);
            k.person(s.actors.teacher.url, tx, 545, 'left', s.t < 1200);
            fighting = s.t < 1200;
            if (!fighting) { a = -90; b = 60; k.mark('✋', tx, 420); }
        } else if (done) {
            px = lerp(k.X(-240), k.X(-400), s.t / 1800);
            pWalk = s.t < 1800;
            pDir = 'left';
            if (s.t > 1200) k.mark('😒', a, 420);
        }
        const j = fighting ? shake(s.now) : 0;
        k.person(mate.url, a + j, 540, 'right', fighting);
        if (others[0]) k.person(others[0].url, b - j, 545, 'left', fighting);
        if (fighting) k.mark('💢', 0, 425);
        others.slice(1).forEach((o, i) => k.person(o.url, k.X(i ? 250 : 170), 485 + i * 18, 'left'));
        k.person(player.url, px, fell ? 590 : 570, pDir, pWalk || (s.phase === 'play'), fell ? { rot: -FALL } : s.phase === 'play' ? { rot: 0.1 } : {});
        k.name(player.name, px, fell ? 590 : 570);
        k.flush();
    },
};

export const lostWallet: IncidentScript = {
    backdrop: 'scene_village_school.webp',
    outcomeMs: 3400,
    draw: (ctx, view, s) => {
        const k = sceneKit(ctx, view, s.now);
        const { player, mate, teacher } = s.actors;
        const done = s.phase === 'outcome';
        const mateHome = k.X(190);
        let mx = mateHome + Math.sin(s.now / 900) * 70;
        let px = k.X(-190), walk = false, dir: 'left' | 'right' = 'right', wallet = true;

        if (done) {
            const a = s.t / 800;
            const b = (s.t - 900) / 900;
            if (s.t < 800) { px = lerp(k.X(-190), -30, a); walk = true; }
            else wallet = false;
            if (s.option === 0) {
                mx = mateHome;
                if (s.t >= 800) { px = lerp(-30, mateHome - 80, b); walk = moving(b); }
                if (b >= 1) { k.mark('👛', mx - 30, 500, 28); k.mark('💕', mx, 410); }
            } else if (s.option === 1) {
                const tx = k.X(-290);
                if (s.t >= 800) { px = lerp(-30, tx + 80, b); walk = moving(b); dir = 'left'; }
                k.person(teacher.url, tx, 530, 'right');
                if (b >= 1) { k.mark('👛', tx + 30, 500, 28); k.mark('👍', tx, 405); }
            } else {
                if (s.t >= 800) { px = lerp(-30, k.X(s.passed ? -340 : -120), b); walk = moving(b); dir = 'left'; }
                if (s.passed && s.t > 800) k.mark('💰', px, 440);
                if (!s.passed && s.t > 1500) {
                    const tx = lerp(k.X(-400), px - 90, (s.t - 1500) / 600);
                    k.person(teacher.url, tx, 555, 'right', s.t < 2100);
                    k.mark('🔮', tx, 390);
                    k.mark('❗', px, 420);
                }
            }
        }
        k.box(0, 500, 130, 40);
        if (wallet) k.mark('👛', 0, 558, 30);
        k.person(mate.url, mx, 540, Math.cos(s.now / 900) > 0 ? 'right' : 'left', !done);
        if (!done) k.mark('❓', mx, 415, 28);
        k.person(player.url, px, 575, dir, walk);
        k.name(player.name, px, 575);
        k.flush();
    },
};

export const seniorBully: IncidentScript = {
    backdrop: 'scene_merc_street.webp',
    fights: [1],
    outcomeMs: 3200,
    draw: (ctx, view, s) => {
        const k = sceneKit(ctx, view, s.now);
        const { player, senior, others } = s.actors;
        const done = s.phase === 'outcome';
        let sx = s.phase === 'intro' ? lerp(k.X(280), 40, s.t / 900) : 40;
        let sWalk = s.phase === 'intro' && s.t < 900;
        let sDir: 'left' | 'right' = 'left';
        let px = -50, pWalk = false, rot = 0, pDir: 'left' | 'right' = 'right';

        if (done && s.option === 0) {
            rot = s.t < 900 ? 0.38 : 0;
            if (s.t >= 900) { px = lerp(-50, k.X(-280), (s.t - 900) / 1200); pWalk = s.t < 2100; pDir = 'left'; }
            k.mark('😤', sx, 395);
        } else if (done && s.passed) {
            sx = lerp(40, k.X(420), (s.t - 500) / 1400);
            sWalk = s.t > 500;
            sDir = s.t > 500 ? 'right' : 'left';
            k.mark('💦', sx, 395);
            k.mark('✨', px, 420);
        } else if (done) {
            rot = -FALL;
            k.mark('💫', px - 45, 510);
            k.mark('😏', sx, 395);
        } else if (s.phase !== 'intro') {
            k.mark('💢', sx, 395);
        }
        others.slice(0, 3).forEach((o, i) => k.person(o.url, k.X(150 + i * 65), 500 + i * 6, 'left'));
        k.person(senior.url, sx, 545, sDir, sWalk, { size: 162 });
        k.person(player.url, px, 560, pDir, pWalk, rot ? { rot } : {});
        k.name(player.name, px, 560);
        k.flush();
    },
};

export const forbiddenNote: IncidentScript = {
    backdrop: 'scene_old_library.webp',
    night: true,
    outcomeMs: 3400,
    draw: (ctx, view, s) => {
        const k = sceneKit(ctx, view, s.now);
        const { player, mate, teacher } = s.actors;
        const done = s.phase === 'outcome';
        let px = s.phase === 'intro' ? lerp(k.X(-300), -55, s.t / 1100) : -55;
        let mx = 55, note = true;
        const walk = s.phase === 'intro' && s.t < 1100;

        if (done && s.option === 0) {
            k.mark('✨', 0, 455 - Math.min(40, s.t / 30), 26);
            if (s.passed) k.mark('💡', px, 405);
            else if (s.t > 1200) {
                const tx = lerp(k.X(380), mx + 100, (s.t - 1200) / 700);
                k.person(teacher.url, tx, 550, 'left', s.t < 1900);
                k.mark('🕯️', tx - 35, 470);
                k.mark('❗', px, 415);
                k.mark('❗', mx, 415);
                note = s.t < 2200;
            }
        } else if (done) {
            px = lerp(-55, -140, s.t / 600);
            note = s.t < 800;
            if (s.t > 800) k.mark('😅', mx, 415);
            k.mark('✋', px, 415);
        } else if (s.phase !== 'intro') k.mark('🤫', mx, 415);
        if (note) k.mark('📜', 0, 505, 36);
        k.person(mate.url, mx, 545, 'left');
        k.person(player.url, px, 550, 'right', walk);
        k.name(player.name, px, 550);
        k.flush();
    },
};

export const popQuiz: IncidentScript = {
    backdrop: 'scene_village_school.webp',
    outcomeMs: 3400,
    draw: (ctx, view, s) => {
        const k = sceneKit(ctx, view, s.now);
        const { player, mate, teacher, others } = s.actors;
        const done = s.phase === 'outcome';
        const px = k.X(-70), mx = k.X(70);
        let tx = Math.sin(s.now / 1400) * k.X(120), ty = 475, tWalk = true;
        let lean = 0;

        const seat = (url: string, x: number, y: number, extra = {}) => {
            k.person(url, x, y, 'down', false, extra);
            k.box(x, y - 24, 86, 34, '#7a4f2b', y + 1);
            k.mark('📝', x, y - 6, 20);
        };
        if (done && s.option === 0) {
            if (s.t > 1100) k.mark(s.passed ? '💯' : '💦', px, 430, 36);
            else k.mark('✏️', px + 20, 540, 24);
        } else if (done) {
            lean = s.t < 1400 ? 0.3 : 0;
            if (s.passed) {
                if (s.t > 1400) k.mark('😅', px, 430);
                else k.mark('👀', px + 30, 430);
            } else if (s.t > 800) {
                const go = (s.t - 800) / 700;
                tx = lerp(0, px - 75, go);
                ty = lerp(475, 560, go);
                tWalk = go < 1;
                if (go >= 1) { k.mark('❗', px, 420); k.mark('📄', tx, 440); }
            } else k.mark('👀', px + 30, 430);
        }
        k.person(teacher.url, tx, ty, done && !s.passed && s.option === 1 ? 'right' : 'down', tWalk);
        seat(player.url, px, 575, lean ? { rot: lean } : {});
        seat(mate.url, mx, 575);
        others.slice(0, 2).forEach((o, i) => seat(o.url, k.X(i ? 250 : -250), 560));
        k.name(player.name, px, 590);
        k.flush();
    },
};

export const worriedMate: IncidentScript = {
    backdrop: 'scene_moon_hill.webp',
    outcomeMs: 3600,
    draw: (ctx, view, s) => {
        const k = sceneKit(ctx, view, s.now);
        const { player, mate } = s.actors;
        const done = s.phase === 'outcome';
        let px = s.phase === 'intro' ? lerp(k.X(-300), -120, s.t / 1400) : -120;
        let walk = s.phase === 'intro' && s.t < 1400;
        let face = '💧';

        if (done && s.option === 0) {
            px = lerp(-120, -35, s.t / 700);
            walk = s.t < 700;
            if (s.t > 900) { face = s.t > 2400 ? '😊' : '💬'; }
            if (s.t > 2400) k.mark('💕', 5, 420);
        } else if (done) {
            px = lerp(-120, k.X(340), s.t / 2200);
            walk = s.t < 2200;
            if (s.t < 900) k.mark('👋', px, 430);
            if (s.t > 900) face = '🙂';
        }
        k.box(40, 522, 180, 16, '#8a5a30', 530);
        k.box(-30, 536, 14, 26, '#5a3a20', 531);
        k.box(110, 536, 14, 26, '#5a3a20', 531);
        k.person(mate.url, 45, 540, 'down', false, { noShadow: true });
        k.mark(face, 80, 440, 28);
        const sat = done && s.option === 0 && s.t > 700;
        k.person(player.url, px, sat ? 541 : 570, sat ? 'down' : 'right', walk);
        k.name(player.name, px, 575);
        k.flush();
    },
};

export const strayBeast: IncidentScript = {
    backdrop: 'scene_merc_yard.webp',
    fights: [0, 1],
    outcomeMs: 3400,
    draw: (ctx, view, s) => {
        const k = sceneKit(ctx, view, s.now);
        const { player, mate, teacher, others, monster } = s.actors;
        const done = s.phase === 'outcome';
        // 마수는 교정을 이리저리 뛰어다닌다
        const swing = s.now / 1100;
        let bx = k.X(90) + Math.sin(swing) * k.X(120), by = 535, left = Math.cos(swing) < 0, rot = 0;
        let px = k.X(-200), pWalk = false, pRot = 0, panic = true;

        if (done && s.option === 2) {
            px = lerp(k.X(-200), k.X(-290), s.t / 600);
            const tx = lerp(k.X(-420), k.X(-60), s.t / 1300);
            k.person(teacher.url, tx, 555, 'right', s.t < 1300);
            bx = lerp(k.X(90), k.X(460), (s.t - 1300) / 1500);
            left = false;
            if (s.t > 1300) { k.mark('✋', tx, 420); panic = false; }
        } else if (done && s.passed) {
            bx = 60; rot = FALL; left = true; panic = false;
            px = -50;
            k.mark('⭐', bx, 470, 28);
            k.mark('✨', px, 415);
            if (s.option === 1) k.mark('🛡️', px + 36, 500, 40);
        } else if (done) {
            px = -90; pRot = -FALL;
            bx = lerp(40, k.X(460), s.t / 2200);
            left = false;
            k.mark('💫', px - 45, 520);
            const tx = lerp(k.X(-420), k.X(60), (s.t - 900) / 1500);
            if (s.t > 900) k.person(teacher.url, tx, 545, 'right', s.t < 2400);
        }
        if (monster) k.beast(monster.url, bx, by, left, rot);
        k.person(mate.url, k.X(-270), 500, 'right', false, panic ? { lift: Math.abs(shake(s.now)) } : {});
        if (panic) k.mark('😱', k.X(-270), 380);
        others.slice(0, 2).forEach((o, i) => {
            const flee = panic ? Math.sin(s.now / 500 + i * 3) * 30 : 0;
            k.person(o.url, k.X(230 + i * 70) + flee, 480 + i * 12, panic ? 'right' : 'left', panic);
            if (panic) k.mark('💦', k.X(230 + i * 70) + flee, 365, 24);
        });
        k.person(player.url, px, 575, 'right', pWalk, pRot ? { rot: pRot } : {});
        k.name(player.name, px, 575);
        k.flush();
    },
};

export const teacherErrand: IncidentScript = {
    backdrop: 'scene_village_school.webp',
    outcomeMs: 3400,
    draw: (ctx, view, s) => {
        const k = sceneKit(ctx, view, s.now);
        const { player, teacher } = s.actors;
        const done = s.phase === 'outcome';
        let tx = 80, px = k.X(-190), pWalk = false, pDir: 'left' | 'right' = 'right';
        let tWalk = false, carried = false;

        if (done && s.option === 0) {
            const come = s.t / 700, carry = (s.t - 900) / 1800;
            px = s.t < 900 ? lerp(k.X(-190), 20, come) : lerp(20, k.X(240), carry);
            tx = s.t < 900 ? 80 : lerp(80, k.X(240) + 80, carry);
            pWalk = s.t < 700 || moving(carry);
            tWalk = moving(carry);
            carried = s.t > 800;
            if (carry >= 1) { k.mark('🍬', px + 30, 470); k.mark('😊', tx, 405); }
        } else if (done) {
            px = lerp(k.X(-190), k.X(-400), s.t / 1800);
            pWalk = s.t < 1800;
            pDir = 'left';
            if (s.t > 900) k.mark('💧', tx + 30, 420);
        }
        const hx = carried ? px : tx;
        for (let i = 0; i < 3; i++) {
            const wobble = carried ? 0 : Math.sin(s.now / 260) * i * 5;
            k.box(hx + 22 + wobble, 500 - i * 34, 52, 32, i % 2 ? '#b98a52' : '#a5773f', (carried ? 576 : 546) + i);
        }
        k.person(teacher.url, tx, 545, done && s.option === 0 ? 'right' : 'left', tWalk, { size: 148 });
        k.person(player.url, px, 575, pDir, pWalk);
        k.name(player.name, px, 575);
        k.flush();
    },
};

export const secretTraining: IncidentScript = {
    backdrop: 'scene_merc_yard.webp',
    night: true,
    outcomeMs: 3200,
    games: { 0: { kind: 'timing', title: '호흡을 맞춰 휘둘러라!', button: '휘두르기', rounds: 3, need: 2, sweepMs: 850, zone: c => 0.14 + 0.2 * c } },
    draw: (ctx, view, s) => {
        const k = sceneKit(ctx, view, s.now);
        const { player, mate } = s.actors;
        const done = s.phase === 'outcome';
        const swingOf = (offset: number) => Math.max(0, Math.sin(s.now / 240 + offset)) * 0.22;
        const mx = 70;
        let px = s.phase === 'intro' ? lerp(k.X(-340), k.X(-190), s.t / 1200) : k.X(-190);
        let walk = s.phase === 'intro' && s.t < 1200, dir: 'left' | 'right' = 'right';
        let mRot = swingOf(0), pRot = 0, sword = false;

        if (s.phase === 'play' || (done && s.option === 0)) {
            px = -60;
            sword = true;
            pRot = swingOf(0.4);
            if (done && s.passed) { k.mark('✨', px, 410); k.mark('✨', mx, 405); }
            else if (done) { pRot = 0.35; sword = false; k.mark('💫', px, 420); k.mark('💧', mx, 405); mRot = 0; }
        } else if (done) {
            mRot = 0;
            px = lerp(k.X(-190), k.X(-400), s.t / 1800);
            walk = s.t < 1800;
            dir = 'left';
            k.mark('🤫', px, 430);
            if (s.t > 900) k.mark('😊', mx, 405);
        }
        k.person(mate.url, mx, 550, 'left', false, mRot ? { rot: -mRot } : {});
        if (mRot > 0.12) k.mark('⚔️', mx - 48, 490, 30);
        k.person(player.url, px, 560, dir, walk, pRot ? { rot: pRot } : {});
        if (sword && pRot > 0.12) k.mark('⚔️', px + 48, 500, 30);
        k.name(player.name, px, 560);
        k.flush();
    },
};
