/**
 * BG3 전장 B층(캔버스에 직접 그리는) 타격 이펙트.
 * 스킬 프레임 애니메이션·컷신 그림(A층, CombatVFX)은 건드리지 않고,
 * 베기 궤적·충격파·파편·타격 섬광·치명타 테두리만 담당한다.
 */

export type HitParticleKind = 'spark' | 'ember' | 'smoke' | 'dot';

export interface HitParticle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    color: string;
    life: number;
    maxLife: number;
    kind?: HitParticleKind;
}

export interface HitSlash {
    x: number;
    y: number;
    angle: number;
    color: string;
    startTime: number;
    duration: number;
    scale: number;
}

export interface HitShockwave {
    x: number;
    y: number;
    maxRadius: number;
    color: string;
    startTime: number;
    duration: number;
}

export interface ImpactFlash {
    x: number;
    y: number;
    color: string;
    startTime: number;
    duration: number;
    size: number;
}

/** 한 화면에 쌓일 수 있는 파편 수 상한 (많이 맞아도 느려지지 않게) */
export const MAX_HIT_PARTICLES = 700;

/** 맞은 자리에서 튀는 파편: 불꽃 줄기 + 잔불 + 약간의 연기 */
export const pushHitParticles = (list: HitParticle[], x: number, y: number, color: string, count = 18, speed = 3.2) => {
    const sparks = Math.max(4, Math.round(count * 0.55));
    const embers = Math.max(3, Math.round(count * 0.35));
    const smokes = Math.max(1, Math.round(count * 0.1));
    for (let i = 0; i < sparks; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (1.1 + Math.random() * 1.3);
        list.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 0.8, size: 1.6 + Math.random() * 1.8, color, life: 0, maxLife: 12 + Math.floor(Math.random() * 12), kind: 'spark' });
    }
    for (let i = 0; i < embers; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.3 + Math.random() * 0.7);
        list.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 1.1, size: 2.2 + Math.random() * 3, color, life: 0, maxLife: 26 + Math.floor(Math.random() * 22), kind: 'ember' });
    }
    for (let i = 0; i < smokes; i++) {
        list.push({ x: x + (Math.random() - 0.5) * 10, y: y + (Math.random() - 0.5) * 6, vx: (Math.random() - 0.5) * 0.6, vy: -0.4 - Math.random() * 0.5, size: 6 + Math.random() * 6, color: '#94a3b8', life: 0, maxLife: 40 + Math.floor(Math.random() * 20), kind: 'smoke' });
    }
    if (list.length > MAX_HIT_PARTICLES) list.splice(0, list.length - MAX_HIT_PARTICLES);
};

/** 파편 한 개 움직이고 그리기 (frozen=타격 정지 중이면 움직이지 않음) */
export const stepAndDrawParticle = (ctx: CanvasRenderingContext2D, pt: HitParticle, frozen: boolean) => {
    const kind = pt.kind || 'dot';
    if (!frozen) {
        pt.x += pt.vx;
        pt.y += pt.vy;
        if (kind === 'spark') {
            pt.vy += 0.12;
            pt.vx *= 0.94;
            pt.vy *= 0.94;
        } else if (kind === 'ember') {
            pt.vy += 0.05;
            pt.vx *= 0.97;
        } else if (kind === 'smoke') {
            pt.vx *= 0.98;
            pt.size += 0.25;
        } else {
            pt.vy += 0.08;
        }
        pt.life += 1;
    }
    const a = Math.max(0, 1 - pt.life / pt.maxLife);
    ctx.save();
    if (kind === 'spark') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a;
        ctx.strokeStyle = pt.color;
        ctx.lineCap = 'round';
        ctx.lineWidth = pt.size;
        ctx.beginPath();
        ctx.moveTo(pt.x - pt.vx * 3, pt.y - pt.vy * 3);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = pt.size * 0.45;
        ctx.beginPath();
        ctx.moveTo(pt.x - pt.vx * 1.2, pt.y - pt.vy * 1.2);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
    } else if (kind === 'ember') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a * (0.75 + Math.random() * 0.25);
        const g = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, pt.size * 2.2);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.35, pt.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * 2.2, 0, Math.PI * 2);
        ctx.fill();
    } else if (kind === 'smoke') {
        ctx.globalAlpha = a * 0.22;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
    } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
};

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

/** 휘둘러지는 초승달 모양 베기 궤적 (색 겉면 + 흰 속심 + 빛 번짐) */
export const drawHitSlash = (ctx: CanvasRenderingContext2D, s: HitSlash, now: number) => {
    const t = Math.min(1, (now - s.startTime) / s.duration);
    const sweep = easeOutCubic(Math.min(1, t / 0.32));
    const alpha = t < 0.32 ? 1 : Math.max(0, 1 - (t - 0.32) / 0.68);
    const R = 40 * s.scale * (1 + t * 0.12);
    const start = -1.3;
    const end = start + 2.6 * sweep;
    if (end - start < 0.05) return;
    ctx.save();
    ctx.translate(s.x, s.y - 10);
    ctx.rotate(s.angle);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    // 바깥 빛 번짐
    ctx.shadowColor = s.color;
    ctx.shadowBlur = 22 * s.scale;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(0, 0, R, start, end);
    ctx.arc(R * 0.16, 0, R * 0.8, end, start, true);
    ctx.closePath();
    ctx.fill();
    // 흰 속심
    ctx.shadowBlur = 0;
    ctx.globalAlpha = alpha * 0.95;
    ctx.fillStyle = '#ffffff';
    const s2 = start + 0.2 * sweep;
    const e2 = end - 0.06;
    if (e2 > s2) {
        ctx.beginPath();
        ctx.arc(0, 0, R * 0.97, s2, e2);
        ctx.arc(R * 0.08, 0, R * 0.88, e2, s2, true);
        ctx.closePath();
        ctx.fill();
    }
    ctx.restore();
};

/** 범위 공격·처치 충격파: 빠른 흰 고리 + 느린 색 고리 + 안쪽 빛 */
export const drawHitShockwave = (ctx: CanvasRenderingContext2D, ex: HitShockwave, now: number) => {
    const t = Math.min(1, (now - ex.startTime) / ex.duration);
    const fast = easeOutCubic(Math.min(1, t / 0.6));
    const slow = easeOutCubic(t);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // 안쪽 빛
    const r0 = ex.maxRadius * (0.25 + slow * 0.75);
    const g = ctx.createRadialGradient(ex.x, ex.y, 0, ex.x, ex.y, r0);
    g.addColorStop(0, `${ex.color}${t < 0.25 ? '66' : '22'}`);
    g.addColorStop(1, `${ex.color}00`);
    ctx.globalAlpha = 1 - t;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, r0, 0, Math.PI * 2);
    ctx.fill();
    // 색 고리
    ctx.strokeStyle = ex.color;
    ctx.lineWidth = 9 * (1 - t * 0.8);
    ctx.shadowColor = ex.color;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, ex.maxRadius * (0.18 + slow * 0.82), 0, Math.PI * 2);
    ctx.stroke();
    // 흰 고리
    ctx.shadowBlur = 0;
    ctx.globalAlpha = Math.max(0, 1 - fast);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, ex.maxRadius * (0.1 + fast * 1.05), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
};

/** 맞는 순간 번쩍이는 섬광 + 십자 빛살 */
export const drawImpactFlash = (ctx: CanvasRenderingContext2D, f: ImpactFlash, now: number) => {
    const t = Math.min(1, (now - f.startTime) / f.duration);
    const a = 1 - t;
    const r = f.size * (0.45 + easeOutCubic(t) * 0.75);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a;
    const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.3, f.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
    ctx.fill();
    // 빛살 4갈래
    ctx.strokeStyle = '#ffffff';
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.4 * a;
    const len = r * 1.5;
    for (let i = 0; i < 4; i++) {
        const ang = Math.PI / 4 + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(f.x + Math.cos(ang) * r * 0.2, f.y + Math.sin(ang) * r * 0.2);
        ctx.lineTo(f.x + Math.cos(ang) * len, f.y + Math.sin(ang) * len);
        ctx.stroke();
    }
    ctx.restore();
};

/** 치명타 때 화면 가장자리 붉은 빛 + 아주 짧은 흰 번쩍임 (화면 좌표) */
export const drawCritVignette = (ctx: CanvasRenderingContext2D, w: number, h: number, critAt: number, now: number) => {
    const elapsed = now - critAt;
    if (critAt <= 0 || elapsed < 0 || elapsed > 520) return;
    const t = elapsed / 520;
    ctx.save();
    if (elapsed < 70) {
        ctx.globalAlpha = 0.16 * (1 - elapsed / 70);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
    }
    ctx.globalAlpha = 0.55 * (1 - t);
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.max(w, h) * 0.72);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(225,29,72,0.9)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
};

/** 맞은 쪽이 살짝 밀려났다가 돌아오는 거리 (0~1 진행도 → 배율) */
export const knockbackFactor = (t: number) => (t < 0.18 ? t / 0.18 : Math.max(0, 1 - (t - 0.18) / 0.82));
