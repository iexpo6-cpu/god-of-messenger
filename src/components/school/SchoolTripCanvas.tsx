/**
 * 고급학교 수학여행 — 이웃 나라 수도의 대광장에서 자유 시간
 *  🗣 현지 학생 3명과 이야기 (세 번째 학생과는 연락처 교환)
 *  🎁 시장 가판대에서 특산품 3개
 *  📸 랜드마크 앞 기념사진
 *  🚌 버스 앞에서 Space → 집합 (자유 시간이 끝나도 집합)
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Character, SimpleStudent } from '../../types';
import { loadRpgSpriteImage, resolveEntityRpgSprite, SpriteDirection } from '../../services/rpgSpriteManifest';
import type { SchoolTripOutcome, TripDestination } from '../../services/highSchoolEventService';
import { generateName, getRaceByNation } from '../../utils';
import { UnifiedCanvasDpad } from '../UnifiedCanvasDpad';
import { drawChar, drawLabel, Particle, Popup, spawnBurst, stepEffects, walkFrame } from './schoolEventDraw';

interface Props {
    character: Character;
    dest: TripDestination;
    onFinish: (o: SchoolTripOutcome) => void;
}

type Phase = 'intro' | 'play' | 'final';
const W = 960;
const H = 600;
const FREE_TIME = 150;
const PHOTO = { x: 480, y: 290 };
const BUS = { x: 86, y: 350 };
const STALLS = [190, 370, 590, 770].map((x, i) => ({ x, y: 500, color: ['#dc2626', '#2563eb', '#16a34a', '#d97706'][i] }));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rand = (a: number, b: number) => a + Math.random() * (b - a);

interface Walker { x: number; y: number; dir: SpriteDirection; moving: boolean }
interface Local extends Walker { student: SimpleStudent; url: string; tx: number; ty: number; talked: boolean; wait: number }
interface Sim {
    t: number;
    left: number;
    player: Walker;
    mates: Array<Walker & { url: string; name: string }>;
    teacher: Walker & { url: string; name: string };
    locals: Local[];
    stallsGot: boolean[];
    souvenirs: string[];
    photo: boolean;
    flash: number;
    bubble: { x: number; y: number; text: string; life: number } | null;
    friend: SimpleStudent | null;
    ended: boolean;
}

const SchoolTripCanvas: React.FC<Props> = ({ character, dest, onFinish }) => {
    const loc = character.currentLocation;
    const playerUrl = useMemo(() => resolveEntityRpgSprite(character as any, loc?.region, loc?.nation).url, [character, loc?.region, loc?.nation]);
    const mates = useMemo(() => (character.schoolData?.classmates || []).filter(c => !c.isDead).slice(0, 2), [character.schoolData?.classmates]);
    const teacher = character.schoolData?.homeroomTeacher;

    const locals = useMemo<SimpleStudent[]>(() =>
        [0, 1, 2].map(i => {
            const g = i % 2 ? '여성' : '남성';
            return {
                id: `trip_local_${Date.now()}_${i}`,
                name: generateName(dest.nation, i % 2 ? 'female' : 'male'),
                age: String(16 + (i % 2)),
                gender: g,
                race: getRaceByNation(dest.nation) as any,
                nation: dest.nation,
                level: 30 + i * 4,
                personality: ['쾌활함', '호기심 많음', '다정함'][i],
                appearance: '',
                stats: {},
                affection: 0,
                classType: '학생'
            } as SimpleStudent;
        }), [dest.nation]);

    const urlOf = useCallback((s: any, region?: string, nation?: string) => resolveEntityRpgSprite(s, region, nation).url, []);

    useEffect(() => {
        [playerUrl, ...mates.map(m => urlOf(m, loc?.region, loc?.nation)), urlOf(teacher || { id: 'trip_t', name: '선생님', gender: '여성' }, loc?.region, loc?.nation), ...locals.map(l => urlOf(l, dest.region, dest.nation))]
            .forEach(u => u && loadRpgSpriteImage(u));
    }, [playerUrl, mates, teacher, locals, urlOf, loc?.region, loc?.nation, dest.region, dest.nation]);

    const [phase, setPhase] = useState<Phase>('intro');
    const [outcome, setOutcome] = useState<SchoolTripOutcome | null>(null);
    const phaseRef = useRef<Phase>('intro');
    phaseRef.current = phase;
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const wrapRef = useRef<HTMLDivElement>(null);
    const keysRef = useRef<Set<string>>(new Set());
    const dpadDirRef = useRef<SpriteDirection | null>(null);
    const dpadVectorRef = useRef<{ vx: number; vy: number }>({ vx: 0, vy: 0 });
    const particlesRef = useRef<Particle[]>([]);
    const popupsRef = useRef<Popup[]>([]);
    const simRef = useRef<Sim | null>(null);

    useEffect(() => {
        simRef.current = {
            t: 0, left: FREE_TIME,
            player: { x: BUS.x + 70, y: BUS.y + 30, dir: 'right', moving: false },
            mates: (mates.length ? mates : [{ id: 'tm0', name: '반 친구', gender: '여성' } as any]).map((m, i) => ({
                x: BUS.x + 40, y: BUS.y + 60 + i * 24, dir: 'right' as SpriteDirection, moving: false, url: urlOf(m, loc?.region, loc?.nation), name: m.name
            })),
            teacher: { x: BUS.x + 20, y: BUS.y + 6, dir: 'right', moving: false, url: urlOf(teacher || { id: 'trip_t', name: '선생님', gender: '여성' }, loc?.region, loc?.nation), name: teacher?.name || '담임 선생님' },
            locals: locals.map((s, i) => ({ student: s, url: urlOf(s, dest.region, dest.nation), x: [330, 700, 820][i], y: [380, 260, 400][i], tx: [330, 700, 820][i], ty: [380, 260, 400][i], dir: 'down', moving: false, talked: false, wait: rand(1, 3) })),
            stallsGot: [false, false, false, false],
            souvenirs: [],
            photo: false,
            flash: 0,
            bubble: { x: BUS.x + 20, y: BUS.y - 50, text: `${dest.city}에 도착! ${FREE_TIME / 60 | 0}분 반 뒤에 버스 앞으로 집합!`, life: 4 },
            friend: null,
            ended: false
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [locals]);

    const popup = (x: number, y: number, text: string, c = '#fde047') => popupsRef.current.push({ x, y, text, c, life: 1.4 });

    const endTrip = useCallback((s: Sim) => {
        if (s.ended) return;
        s.ended = true;
        setOutcome({ dest, locals: s.locals.filter(l => l.talked).length, souvenirs: s.souvenirs, photo: s.photo, friend: s.friend });
        window.setTimeout(() => setPhase('final'), 900);
    }, [dest]);

    const interact = useCallback(() => {
        if (phaseRef.current === 'intro') { setPhase('play'); return; }
        if (phaseRef.current !== 'play') return;
        const s = simRef.current;
        if (!s || s.ended) return;
        const p = s.player;
        // 현지 학생
        const local = s.locals.find(l => Math.hypot(l.x - p.x, l.y - p.y) < 46);
        if (local) {
            local.dir = local.x < p.x ? 'right' : 'left';
            local.wait = 3;
            if (local.talked) { s.bubble = { x: local.x, y: local.y - 70, text: '또 만났네! 여행 즐겁게 해!', life: 2 }; return; }
            local.talked = true;
            const n = s.locals.filter(l => l.talked).length;
            const lines = [dest.greeting, `${dest.landmark}은 꼭 보고 가! 사진 찍기 제일 좋은 곳이야.`, `우리 연락하고 지내자! 다음엔 내가 놀러 갈게.`];
            s.bubble = { x: local.x, y: local.y - 70, text: lines[n - 1], life: 3.2 };
            if (n === 3) { s.friend = local.student; popup(local.x, local.y - 90, `🤝 ${local.student.name}와 연락처 교환!`, '#f9a8d4'); }
            else popup(local.x, local.y - 90, `현지 교류 ${n}/3`, '#93c5fd');
            return;
        }
        // 가판대
        const si = STALLS.findIndex(st => Math.abs(st.x - p.x) < 60 && p.y > st.y - 70);
        if (si >= 0) {
            if (s.stallsGot[si]) { s.bubble = { x: STALLS[si].x, y: STALLS[si].y - 90, text: '또 와요~ 좋은 여행 되세요!', life: 1.8 }; return; }
            if (s.souvenirs.length >= 3) { popup(p.x, p.y - 60, '가방이 꽉 찼다 (3개까지)', '#fca5a5'); return; }
            const sp = dest.specialties[si];
            s.stallsGot[si] = true;
            s.souvenirs.push(sp.name);
            s.bubble = { x: STALLS[si].x, y: STALLS[si].y - 90, text: `학생이구나! ${sp.name}, 하나 덤으로 줄게!`, life: 2.6 };
            popup(STALLS[si].x, STALLS[si].y - 110, `${sp.emoji} ${sp.name} 획득 (${s.souvenirs.length}/3)`);
            spawnBurst(particlesRef.current, STALLS[si].x, STALLS[si].y - 60, 14, ['#fde047', '#fff', STALLS[si].color], 0.6);
            return;
        }
        // 기념사진
        if (!s.photo && Math.hypot(p.x - PHOTO.x, p.y - PHOTO.y) < 46) {
            s.photo = true;
            s.flash = 0.6;
            p.dir = 'down';
            s.mates.forEach((m, i) => { m.x = PHOTO.x + (i === 0 ? -40 : 40); m.y = PHOTO.y + 6; m.dir = 'down'; });
            s.teacher.x = PHOTO.x + 80; s.teacher.y = PHOTO.y - 4; s.teacher.dir = 'down';
            popup(PHOTO.x, PHOTO.y - 90, `📸 ${dest.landmark} 앞에서 찰칵!`, '#fff');
            spawnBurst(particlesRef.current, PHOTO.x, PHOTO.y - 120, 30, ['#fde047', '#f9a8d4', '#93c5fd', '#fff'], 1);
            return;
        }
        // 버스 집합
        if (Math.hypot(p.x - BUS.x, p.y - BUS.y) < 80) {
            s.bubble = { x: s.teacher.x, y: s.teacher.y - 70, text: '다들 모였지? 출발한다!', life: 2 };
            endTrip(s);
        }
    }, [dest, endTrip]);

    useEffect(() => {
        const down = (e: KeyboardEvent) => {
            if ([' ', 'Enter', 'e', 'E'].includes(e.key)) { e.preventDefault(); if (!e.repeat) interact(); return; }
            if (e.key.startsWith('Arrow')) e.preventDefault();
            keysRef.current.add(e.key);
        };
        const up = (e: KeyboardEvent) => keysRef.current.delete(e.key);
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
    }, [interact]);

    const moveInput = () => {
        const k = keysRef.current;
        let vx = 0, vy = 0;
        if (k.has('ArrowLeft') || k.has('a') || k.has('A')) vx -= 1;
        if (k.has('ArrowRight') || k.has('d') || k.has('D')) vx += 1;
        if (k.has('ArrowUp') || k.has('w') || k.has('W')) vy -= 1;
        if (k.has('ArrowDown') || k.has('s') || k.has('S')) vy += 1;
        if (vx === 0 && vy === 0) { vx = dpadVectorRef.current.vx; vy = dpadVectorRef.current.vy; }
        const len = Math.hypot(vx, vy);
        return len > 0 ? { vx: vx / len, vy: vy / len } : { vx: 0, vy: 0 };
    };
    const dirOf = (vx: number, vy: number, prev: SpriteDirection): SpriteDirection =>
        vx === 0 && vy === 0 ? prev : Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? 'left' : 'right') : vy < 0 ? 'up' : 'down';
    const follow = (w: Walker, tx: number, ty: number, sp: number, dt: number, gap: number) => {
        const dx = tx - w.x, dy = ty - w.y, d = Math.hypot(dx, dy);
        w.moving = d > gap;
        if (w.moving) { w.x += (dx / d) * sp * dt; w.y += (dy / d) * sp * dt; w.dir = dirOf(dx, dy, w.dir); }
    };

    const update = (s: Sim, dt: number) => {
        s.t += dt;
        s.flash = Math.max(0, s.flash - dt);
        if (s.bubble) { s.bubble.life -= dt; if (s.bubble.life <= 0) s.bubble = null; }
        if (s.ended) return;
        s.left = Math.max(0, s.left - dt);
        const p = s.player;
        const { vx, vy } = moveInput();
        p.moving = vx !== 0 || vy !== 0;
        p.dir = dirOf(vx, vy, p.dir);
        p.x = clamp(p.x + vx * 150 * dt, 30, W - 30);
        p.y = clamp(p.y + vy * 150 * dt, 250, H - 70);
        // 반 친구들은 뒤따라오고, 선생님은 조금 떨어져서
        s.mates.forEach((m, i) => follow(m, p.x - 34 - i * 26, p.y + 8 + i * 6, 140, dt, 18));
        follow(s.teacher, p.x - 90, p.y - 10, 110, dt, 60);
        for (const l of s.locals) {
            l.wait -= dt;
            if (l.wait > 0) { l.moving = false; continue; }
            const dx = l.tx - l.x, dy = l.ty - l.y, d = Math.hypot(dx, dy);
            if (d < 4) { l.wait = rand(1.5, 3.5); l.tx = rand(250, 880); l.ty = rand(280, 430); continue; }
            l.moving = true;
            l.x += (dx / d) * 55 * dt; l.y += (dy / d) * 55 * dt;
            l.dir = dirOf(dx, dy, l.dir);
        }
        if (s.left <= 0) {
            s.bubble = { x: s.teacher.x, y: s.teacher.y - 70, text: '자유 시간 끝! 버스로 집합!', life: 2.5 };
            endTrip(s);
        }
    };

    const drawPlaza = (ctx: CanvasRenderingContext2D, t: number) => {
        // 하늘 + 건물
        const sky = ctx.createLinearGradient(0, 0, 0, 170);
        sky.addColorStop(0, '#7dd3fc'); sky.addColorStop(1, '#e0f2fe');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, 170);
        for (let i = 0; i < 9; i++) {
            const bx = i * 110 - 10, bh = 70 + ((i * 37) % 50);
            ctx.fillStyle = ['#fef3c7', '#fde68a', '#fecaca', '#e9d5ff', '#bbf7d0'][i % 5];
            ctx.fillRect(bx, 200 - bh, 100, bh);
            ctx.fillStyle = ['#b91c1c', '#1e3a8a', '#065f46', '#7c2d12'][i % 4];
            ctx.beginPath(); ctx.moveTo(bx - 8, 200 - bh); ctx.lineTo(bx + 50, 200 - bh - 26); ctx.lineTo(bx + 108, 200 - bh); ctx.closePath(); ctx.fill();
            ctx.fillStyle = 'rgba(30,41,59,0.45)';
            for (let w = 0; w < 3; w++) ctx.fillRect(bx + 14 + w * 28, 210 - bh + 20, 14, 16);
        }
        // 광장 바닥 (돌 타일)
        ctx.fillStyle = '#d6d3d1';
        ctx.fillRect(0, 200, W, H - 200);
        ctx.strokeStyle = 'rgba(120,113,108,0.35)';
        ctx.lineWidth = 1;
        for (let y = 200; y < H; y += 28) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
        for (let y = 200, r = 0; y < H; y += 28, r++) for (let x = (r % 2) * 28; x < W; x += 56) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 28); ctx.stroke(); }
        // 랜드마크 기념탑
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.beginPath(); ctx.ellipse(PHOTO.x, 236, 70, 14, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e7e5e4';
        ctx.fillRect(PHOTO.x - 60, 208, 120, 26);
        ctx.fillStyle = '#f5f5f4';
        ctx.beginPath(); ctx.moveTo(PHOTO.x - 22, 210); ctx.lineTo(PHOTO.x - 10, 40); ctx.lineTo(PHOTO.x + 10, 40); ctx.lineTo(PHOTO.x + 22, 210); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath(); ctx.arc(PHOTO.x, 34, 10 + Math.sin(t * 3) * 1.5, 0, Math.PI * 2); ctx.fill();
        drawLabel(ctx, `🏛 ${dest.landmark}`, PHOTO.x, 226, 'rgba(120,53,15,0.92)');
        // 사진 포인트
        const sim = simRef.current;
        if (!sim?.photo) {
            ctx.strokeStyle = `rgba(234,179,8,${0.55 + 0.35 * Math.sin(t * 5)})`;
            ctx.lineWidth = 3;
            ctx.setLineDash([7, 5]);
            ctx.beginPath(); ctx.ellipse(PHOTO.x, PHOTO.y, 40, 14, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.setLineDash([]);
            ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('📸', PHOTO.x, PHOTO.y + 6);
        }
        // 분수대 장식
        ctx.fillStyle = '#93c5fd';
        [[230, 300], [730, 330]].forEach(([fx, fy]) => {
            ctx.fillStyle = '#a8a29e'; ctx.beginPath(); ctx.ellipse(fx, fy, 34, 12, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#60a5fa'; ctx.beginPath(); ctx.ellipse(fx, fy - 2, 28, 9, 0, 0, Math.PI * 2); ctx.fill();
            for (let i = 0; i < 6; i++) { const k = ((t * 1.5 + i / 6) % 1); ctx.fillStyle = `rgba(191,219,254,${1 - k})`; ctx.fillRect(fx - 1 + Math.sin(i) * 8 * k, fy - 20 - Math.sin(k * Math.PI) * 18, 2, 3); }
        });
        // 버스
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(BUS.x - 60, BUS.y + 26, 130, 8);
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.roundRect(BUS.x - 64, BUS.y - 46, 128, 72, 10); ctx.fill();
        ctx.fillStyle = '#1e3a8a';
        for (let i = 0; i < 4; i++) ctx.fillRect(BUS.x - 56 + i * 30, BUS.y - 36, 24, 20);
        ctx.fillStyle = '#111827';
        ctx.beginPath(); ctx.arc(BUS.x - 36, BUS.y + 26, 10, 0, Math.PI * 2); ctx.arc(BUS.x + 36, BUS.y + 26, 10, 0, Math.PI * 2); ctx.fill();
        drawLabel(ctx, `🚌 ${character.schoolData?.schoolName || '학교'} 수학여행`, BUS.x, BUS.y - 54, 'rgba(30,58,138,0.92)');
        // 가판대
        STALLS.forEach((st, i) => {
            const got = sim?.stallsGot[i];
            ctx.fillStyle = '#92400e';
            ctx.fillRect(st.x - 54, st.y - 30, 108, 40);
            for (let k = 0; k < 6; k++) {
                ctx.fillStyle = k % 2 ? '#fff' : st.color;
                ctx.beginPath(); ctx.moveTo(st.x - 62 + k * 21, st.y - 64); ctx.lineTo(st.x - 41 + k * 21, st.y - 64); ctx.lineTo(st.x - 41 + k * 21, st.y - 44); ctx.lineTo(st.x - 62 + k * 21, st.y - 40); ctx.closePath(); ctx.fill();
            }
            ctx.fillStyle = '#78350f'; ctx.fillRect(st.x - 58, st.y - 44, 4, 54); ctx.fillRect(st.x + 54, st.y - 44, 4, 54);
            const sp = dest.specialties[i];
            ctx.font = '20px sans-serif'; ctx.textAlign = 'center';
            ctx.globalAlpha = got ? 0.35 : 1;
            ctx.fillText(sp.emoji, st.x - 22, st.y - 6); ctx.fillText(sp.emoji, st.x + 22, st.y - 6);
            ctx.globalAlpha = 1;
            drawLabel(ctx, got ? `✓ ${sp.name}` : sp.name, st.x, st.y + 26, got ? 'rgba(22,101,52,0.9)' : 'rgba(15,23,42,0.85)');
        });
    };

    const draw = (ctx: CanvasRenderingContext2D, s: Sim, t: number) => {
        drawPlaza(ctx, t);
        const list: Array<{ y: number; f: () => void }> = [];
        const p = s.player;
        list.push({ y: p.y, f: () => { drawChar(ctx, playerUrl, p.x, p.y, p.dir, walkFrame(p.moving, t)); drawLabel(ctx, character.name || '나', p.x, p.y - 52, 'rgba(180,83,9,0.95)'); } });
        s.mates.forEach(m => list.push({ y: m.y, f: () => { drawChar(ctx, m.url, m.x, m.y, m.dir, walkFrame(m.moving, t + m.x * 0.01)); drawLabel(ctx, m.name, m.x, m.y - 52, 'rgba(3,105,161,0.85)'); } }));
        const tc = s.teacher;
        list.push({ y: tc.y, f: () => { drawChar(ctx, tc.url, tc.x, tc.y, tc.dir, walkFrame(tc.moving, t)); drawLabel(ctx, `선생님 · ${tc.name}`, tc.x, tc.y - 52, 'rgba(30,58,138,0.9)'); } });
        s.locals.forEach(l => list.push({
            y: l.y,
            f: () => {
                drawChar(ctx, l.url, l.x, l.y, l.dir, walkFrame(l.moving, t + l.x * 0.01));
                drawLabel(ctx, `${l.talked ? '💬 ' : '❔ '}${l.student.name}`, l.x, l.y - 52, l.talked ? 'rgba(157,23,77,0.85)' : 'rgba(88,28,135,0.9)');
                if (!l.talked && Math.hypot(l.x - p.x, l.y - p.y) < 46) drawLabel(ctx, 'Space / 확인 → 말 걸기', l.x, l.y - 70, 'rgba(126,34,206,0.95)');
            }
        }));
        list.sort((a, b) => a.y - b.y).forEach(o => o.f());
        // 상황별 안내
        if (!s.photo && Math.hypot(p.x - PHOTO.x, p.y - PHOTO.y) < 46) drawLabel(ctx, 'Space / 확인 → 기념사진', p.x, p.y - 70, 'rgba(161,98,7,0.95)');
        if (Math.hypot(p.x - BUS.x, p.y - BUS.y) < 80) drawLabel(ctx, 'Space / 확인 → 버스로 집합 (여행 마치기)', p.x, p.y - 70, 'rgba(30,58,138,0.95)');
        if (s.bubble) {
            const b = s.bubble;
            ctx.font = 'bold 12px sans-serif';
            const w = ctx.measureText(b.text).width + 18;
            const bx = clamp(b.x, w / 2 + 6, W - w / 2 - 6);
            ctx.fillStyle = 'rgba(255,255,255,0.96)';
            ctx.beginPath(); ctx.roundRect(bx - w / 2, b.y - 20, w, 26, 9); ctx.fill();
            ctx.fillStyle = '#1e293b'; ctx.textAlign = 'center';
            ctx.fillText(b.text, bx, b.y - 3);
        }
        // HUD
        const talked = s.locals.filter(l => l.talked).length;
        ctx.fillStyle = 'rgba(15,23,42,0.86)';
        ctx.beginPath(); ctx.roundRect(W - 262, 12, 250, 112, 10); ctx.fill();
        ctx.textAlign = 'left';
        ctx.fillStyle = '#fde68a'; ctx.font = 'bold 13px sans-serif';
        ctx.fillText(`✈ ${dest.nation} ${dest.city} 자유 시간`, W - 250, 32);
        const row = (y: number, ok: boolean, text: string) => { ctx.fillStyle = ok ? '#86efac' : '#e2e8f0'; ctx.font = '12px sans-serif'; ctx.fillText(`${ok ? '✅' : '⬜'} ${text}`, W - 250, y); };
        row(52, talked >= 3, `현지 학생과 교류 ${talked}/3`);
        row(72, s.souvenirs.length >= 3, `특산품 모으기 ${s.souvenirs.length}/3`);
        row(92, s.photo, '랜드마크 기념사진');
        ctx.fillStyle = s.left < 20 ? '#fca5a5' : '#cbd5e1'; ctx.font = 'bold 12px sans-serif';
        ctx.fillText(`⏱ 집합까지 ${Math.ceil(s.left)}초`, W - 250, 114);
        if (s.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${s.flash / 0.6})`; ctx.fillRect(0, 0, W, H); }
    };

    useEffect(() => {
        const canvas = canvasRef.current;
        const wrap = wrapRef.current;
        if (!canvas || !wrap) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        let raf = 0;
        let last = performance.now();
        const resize = () => {
            const r = wrap.getBoundingClientRect();
            const scale = Math.min(r.width / W, r.height / H);
            const dpr = window.devicePixelRatio || 1;
            canvas.style.width = `${W * scale}px`;
            canvas.style.height = `${H * scale}px`;
            canvas.width = Math.round(W * scale * dpr);
            canvas.height = Math.round(H * scale * dpr);
            ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
        };
        resize();
        const ro = new ResizeObserver(resize);
        ro.observe(wrap);
        const loop = (now: number) => {
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;
            const s = simRef.current;
            if (s) {
                if (phaseRef.current !== 'intro') update(s, dt);
                draw(ctx, s, now / 1000);
            }
            stepEffects(ctx, particlesRef.current, popupsRef.current, dt);
            raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
        return () => { cancelAnimationFrame(raf); ro.disconnect(); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [playerUrl, locals]);

    const insight = outcome ? outcome.locals + outcome.souvenirs.length + (outcome.photo ? 1 : 0) : 0;

    return (
        <div className="fixed inset-0 z-[1080] bg-[#0b1220] flex flex-col">
            <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 bg-[#0c1324] border-b border-amber-400/20">
                <span className="text-[11px] sm:text-xs font-black text-amber-100">✈ 고급학교 수학여행 · {dest.nation} {dest.city}</span>
                <span className="text-[10px] sm:text-[11px] font-bold text-sky-200">{character.schoolData?.grade || 2}학년</span>
            </div>
            <div ref={wrapRef} className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden">
                <canvas ref={canvasRef} className="block rounded-lg shadow-2xl" />
                {phase === 'intro' && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/45 p-4">
                        <div className="w-full max-w-md bg-[#0c1324]/95 border border-amber-400/40 rounded-2xl p-5 shadow-2xl text-center space-y-3">
                            <div className="text-[11px] font-bold text-amber-300">버스가 {dest.city} 대광장에 도착했습니다</div>
                            <div className="text-xl font-black text-white">✈ {dest.nation} 수학여행 · 자유 시간</div>
                            <ul className="text-left text-xs text-slate-200 space-y-1.5">
                                <li>• 🗣 광장의 현지 학생 3명에게 말 걸기 — 세 번째 학생과는 연락처를 교환합니다</li>
                                <li>• 🎁 시장 가판대에서 특산품 3개 받기 (4곳 중 골라서)</li>
                                <li>• 📸 {dest.landmark} 앞 사진 포인트에서 반 친구들과 기념사진</li>
                                <li>• 🚌 다 둘러봤으면 버스 앞에서 집합 ({FREE_TIME}초가 지나도 자동 집합)</li>
                                <li className="text-slate-400">이동: 방향키 / D패드 · 행동: Space / 확인</li>
                            </ul>
                            <button onClick={() => setPhase('play')} className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-sm">
                                자유 시간 시작! (Space)
                            </button>
                        </div>
                    </div>
                )}
                {phase === 'final' && outcome && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50 p-4">
                        <div className="w-full max-w-md bg-[#0c1324]/95 border border-amber-400/40 rounded-2xl p-5 shadow-2xl text-center space-y-3">
                            <div className="text-[11px] font-bold text-amber-300">돌아오는 버스 안에서</div>
                            <div className="text-3xl font-black text-amber-300">견문 {insight} / 7</div>
                            <div className="grid grid-cols-3 gap-2 text-xs">
                                <div className="p-2 rounded-xl bg-white/5 border border-white/10"><div className="text-slate-400">🗣 교류</div><div className="font-black text-white">{outcome.locals}/3</div></div>
                                <div className="p-2 rounded-xl bg-white/5 border border-white/10"><div className="text-slate-400">🎁 특산품</div><div className="font-black text-white">{outcome.souvenirs.length}/3</div></div>
                                <div className="p-2 rounded-xl bg-white/5 border border-white/10"><div className="text-slate-400">📸 사진</div><div className="font-black text-white">{outcome.photo ? '찰칵' : '못 찍음'}</div></div>
                            </div>
                            {outcome.friend && <div className="text-xs text-pink-200">📱 {outcome.friend.name}에게서 "조심히 돌아가! 또 연락할게" 메시지가 왔다.</div>}
                            <button onClick={() => onFinish(outcome)} className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-sm">
                                학교로 돌아가기
                            </button>
                        </div>
                    </div>
                )}
                {phase === 'play' && <UnifiedCanvasDpad dpadDirRef={dpadDirRef} dpadVectorRef={dpadVectorRef} onInteract={interact} />}
            </div>
        </div>
    );
};

export default SchoolTripCanvas;
