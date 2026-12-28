/**
 * 뼈대(부품 조립) 방식 시험 (개발 서버 전용): ?tester=rig
 * 왼쪽은 지금 쓰는 통그림 띠, 오른쪽은 부품을 관절에서 돌려 그린 것. 인물 1명(asia_m7)만 본다.
 */
import React, { useEffect, useRef, useState } from 'react';
import { drawArmed, armedArtOf, type ArmedPose } from '../services/armedSprites';
import { getRpgSpriteUrlByKey } from '../services/rpgSpriteManifest';

const head = new URL('./rig/asia_m7/head.png', import.meta.url).href;
const torso = new URL('./rig/asia_m7/torso.png', import.meta.url).href;
const upperarm = new URL('./rig/asia_m7/upperarm.png', import.meta.url).href;
const forearm = new URL('./rig/asia_m7/forearm.png', import.meta.url).href;
const thigh = new URL('./rig/asia_m7/thigh.png', import.meta.url).href;
const shin = new URL('./rig/asia_m7/shin.png', import.meta.url).href;
const sword = new URL('./rig/asia_m7/sword.png', import.meta.url).href;
const SOURCES = { head, torso, upperarm, forearm, thigh, shin, sword };
type Part = keyof typeof SOURCES;
type Motion = 'idle' | 'walk' | 'slash';

const rad = (deg: number) => deg * Math.PI / 180;
/** 관절에서 length 만큼 뻗은 끝. 각도는 아래가 0, 앞(오른쪽)이 90, 위가 180 */
const tip = (x: number, y: number, deg: number, length: number) => ({ x: x + Math.sin(rad(deg)) * length, y: y + Math.cos(rad(deg)) * length });

interface Pose {
    /** 몸이 아래로 내려앉는 정도, 몸통이 앞으로 기우는 각도 */
    drop: number; lean: number; nod: number;
    armNear: [number, number]; armFar: [number, number];
    legNear: [number, number]; legFar: [number, number];
    blade: number;
}

const idlePose = (t: number): Pose => {
    const b = Math.sin(t / 420);
    return {
        drop: 2 + b * 2, lean: 2, nod: b * 0.6,
        armNear: [8 + b * 2, 42 + b * 3], armFar: [-8 - b * 2, 12],
        legNear: [18, 8], legFar: [-18, -20], blade: 80 + b * 3
    };
};

const walkPose = (t: number): Pose => {
    const p = t / 120;
    const leg = (q: number): [number, number] => {
        const swing = 32 * Math.sin(q);
        // 무릎은 다리를 앞으로 가져갈 때 뒤로 접힌다
        return [swing, swing - Math.max(0, Math.cos(q)) * 52];
    };
    const arm = -24 * Math.sin(p);
    return {
        drop: 2 + Math.abs(Math.sin(p)) * 7, lean: 6, nod: 0,
        armNear: [arm * 0.6 + 4, arm * 0.6 + 40], armFar: [-arm, -arm + 22],
        legNear: leg(p), legFar: leg(p + Math.PI), blade: 72 + arm * 0.3
    };
};

/** 베기: [시각 0~1, 팔 위, 팔 아래, 칼 방향, 몸 기울기, 내려앉음] */
const SLASH: [number, number, number, number, number, number][] = [
    [0, 8, 42, 78, 2, 2],
    [0.28, 150, 200, 235, -10, 0],
    [0.40, 165, 215, 260, -12, 0],
    [0.52, 85, 95, 100, 16, 9],
    [0.64, 35, 50, 30, 20, 12],
    [1, 8, 42, 78, 2, 2]
];
const SLASH_MS = 620;

const slashPose = (a: number): Pose => {
    const next = SLASH.findIndex(k => k[0] >= a);
    const [from, to] = [SLASH[Math.max(0, next - 1)], SLASH[Math.max(0, next)]];
    const raw = to[0] === from[0] ? 0 : (a - from[0]) / (to[0] - from[0]);
    const u = raw * raw * (3 - 2 * raw);
    const v = (i: number) => from[i] + (to[i] - from[i]) * u;
    return {
        drop: v(5), lean: v(4), nod: v(4) * 0.2,
        armNear: [v(1), v(2)], armFar: [-20 - v(4), 20],
        legNear: [12 + v(5) * 2.2, 2], legFar: [-14 - v(5), -24 - v(5)], blade: v(3)
    };
};

/** 내려치는 동안 칼끝이 지나간 자리 */
const trail = (ctx: CanvasRenderingContext2D, a: number) => {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
        const from = Math.max(0.4, a - 0.12) + i * 0.012;
        if (from >= Math.min(a, 0.62)) break;
        const at = (s: number) => {
            const p = slashPose(s);
            const shoulder = { x: Math.sin(rad(p.lean)) * 72, y: -100 + p.drop - Math.cos(rad(p.lean)) * 72 };
            const elbow = tip(shoulder.x, shoulder.y, p.armNear[0], 40);
            const hand = tip(elbow.x, elbow.y, p.armNear[1], 40);
            return tip(hand.x, hand.y, p.blade, 170);
        };
        const u = at(from), v = at(from + 0.012);
        ctx.strokeStyle = `rgba(190, 225, 255, ${0.15 + i * 0.08})`;
        ctx.lineWidth = 10 + i * 3;
        ctx.beginPath();
        ctx.moveTo(u.x, u.y);
        ctx.lineTo(v.x, v.y);
        ctx.stroke();
    }
    ctx.restore();
};

type Images = Partial<Record<Part, HTMLImageElement>>;

/** 부품 하나를 관절에 매달아 그린다. width·length 는 조립했을 때의 굵기와 관절 사이 길이 */
const limb = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, at: { x: number; y: number }, deg: number, width: number, length: number, inset: number, dark: boolean) => {
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(rad(-deg));
    if (dark) ctx.filter = 'brightness(0.62)';
    ctx.drawImage(img, -width / 2, -inset, width, length + inset * 2);
    ctx.restore();
};

/** 조립한 완성 모습(키 350)의 좌표. 원점은 두 발 사이 바닥 */
const drawRig = (ctx: CanvasRenderingContext2D, img: Images, pose: Pose) => {
    const hipY = -100 + pose.drop;
    const hip = { x: 0, y: hipY };
    const spine = (up: number, side = 0) => ({
        x: hip.x + Math.sin(rad(pose.lean)) * up + Math.cos(rad(pose.lean)) * side,
        y: hip.y - Math.cos(rad(pose.lean)) * up + Math.sin(rad(pose.lean)) * side
    });
    const leg = ([upper, lower]: [number, number], x: number, dark: boolean) => {
        const top = { x: hip.x + x, y: hip.y - 4 };
        const knee = tip(top.x, top.y, upper, 46);
        limb(ctx, img.shin!, knee, lower, 52, 50, 8, dark);
        limb(ctx, img.thigh!, top, upper, 50, 46, 12, dark);
    };
    const arm = ([upper, lower]: [number, number], side: number, dark: boolean, weapon: boolean) => {
        const shoulder = spine(72, side);
        const elbow = tip(shoulder.x, shoulder.y, upper, 40);
        const hand = tip(elbow.x, elbow.y, lower, 40);
        if (weapon) {
            // 검 그림은 칼끝이 위, 손잡이가 아래
            ctx.save();
            ctx.translate(hand.x, hand.y);
            ctx.rotate(rad(180 - pose.blade));
            ctx.drawImage(img.sword!, -33, -186, 66, 216);
            ctx.restore();
        }
        limb(ctx, img.upperarm!, shoulder, upper, 42, 40, 10, dark);
        limb(ctx, img.forearm!, elbow, lower, 42, 42, 7, dark);
    };

    arm(pose.armFar, 14, true, false);
    leg(pose.legFar, 10, true);
    leg(pose.legNear, -10, false);
    ctx.save();
    ctx.translate(hip.x, hip.y);
    ctx.rotate(rad(pose.lean));
    ctx.drawImage(img.torso!, -50, -98, 100, 114);
    ctx.restore();
    const neck = spine(84, 4);
    ctx.save();
    ctx.translate(neck.x, neck.y);
    ctx.rotate(rad(pose.nod));
    ctx.drawImage(img.head!, -86, -166, 176, 181);
    ctx.restore();
    arm(pose.armNear, -8, false, true);
};

const VIEW = { w: 960, h: 460 };
const OLD_URL = () => getRpgSpriteUrlByKey('pt_flg3zd95');

const RigTester: React.FC = () => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [motion, setMotion] = useState<Motion>('walk');
    const motionRef = useRef(motion);
    const since = useRef(performance.now());
    useEffect(() => { motionRef.current = motion; since.current = performance.now(); }, [motion]);

    useEffect(() => {
        const images: Images = {};
        (Object.keys(SOURCES) as Part[]).forEach(key => {
            const image = new Image();
            image.src = SOURCES[key];
            image.onload = () => { images[key] = image; };
        });
        let frame = 0;
        const loop = (now: number) => {
            frame = requestAnimationFrame(loop);
            const ctx = canvasRef.current?.getContext('2d');
            if (!ctx) return;
            const m = motionRef.current;
            const t = now - since.current;
            const a = (t % (SLASH_MS + 500)) / SLASH_MS;

            ctx.fillStyle = '#1c2438';
            ctx.fillRect(0, 0, VIEW.w, VIEW.h);
            ctx.fillStyle = '#3b4560';
            ctx.fillRect(0, 380, VIEW.w, 4);

            const art = armedArtOf(OLD_URL(), 'sword');
            const old: ArmedPose = m === 'walk' ? { kind: 'walk', step: Math.floor(t / 130) } : m === 'slash' && a < 1 ? { kind: 'attack', progress: a } : { kind: 'idle' };
            ctx.imageSmoothingEnabled = false;
            if (art) drawArmed(ctx, art, old, 250, 380 - 200 * 0.92, 200, false);

            if (Object.keys(images).length === Object.keys(SOURCES).length) {
                ctx.save();
                ctx.translate(700, 382);
                ctx.scale(0.53, 0.53);
                if (m === 'slash' && a > 0.4 && a < 0.72) trail(ctx, a);
                drawRig(ctx, images, m === 'walk' ? walkPose(t) : m === 'slash' && a < 1 ? slashPose(a) : idlePose(t));
                ctx.restore();
            }

            ctx.fillStyle = '#e2e8f0';
            ctx.font = 'bold 18px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('지금: 통그림', 250, 420);
            ctx.fillText('시험: 뼈대 조립', 700, 420);
        };
        frame = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(frame);
    }, []);

    return (
        <div className="min-h-screen bg-[#070b16] text-slate-100 flex flex-col items-center justify-center gap-3 p-3">
            <canvas ref={canvasRef} width={VIEW.w} height={VIEW.h} className="w-full max-w-[960px] rounded-xl border border-white/10" />
            <div className="flex gap-2">
                {([['idle', '서기'], ['walk', '걷기'], ['slash', '검 베기']] as [Motion, string][]).map(([id, label]) => (
                    <button key={id} onClick={() => setMotion(id)} className={`px-4 py-2 rounded-lg border font-bold ${motion === id ? 'border-amber-300 text-amber-200 bg-amber-400/15' : 'border-white/20 text-slate-300'}`}>{label}</button>
                ))}
            </div>
        </div>
    );
};

export default RigTester;
