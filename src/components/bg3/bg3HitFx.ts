import { textWidth } from './canvasCache';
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
    const t = Math.max(0, Math.min(1, (now - s.startTime) / s.duration));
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
    const t = Math.max(0, Math.min(1, (now - ex.startTime) / ex.duration));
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
    const t = Math.max(0, Math.min(1, (now - f.startTime) / f.duration));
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

// ============================================================================
// 2단계: 떠오르는 숫자 (종류마다 다른 모양)
// ============================================================================

export type FloatKind = 'dmg' | 'crit' | 'heal' | 'miss' | 'shield' | 'info';

export interface FloatTextLike {
    x: number;
    y: number;
    text: string;
    color: string;
    scale: number;
    startTime: number;
    duration: number;
    kind?: FloatKind;
    /** 포물선으로 떨어질 때 옆으로 흘러가는 거리 */
    drift?: number;
    /** 연타 합산용 실제 피해량과 타수 */
    amount?: number;
    hits?: number;
    targetKey?: string;
}

/** 글자만 보고 종류를 정한다 (호출하는 곳을 하나하나 고치지 않기 위해) */
export const inferFloatKind = (text: string): FloatKind => {
    const s = text.trim();
    if (s.startsWith('CRIT')) return 'crit';
    if (s === 'MISS' || s.startsWith('MISS')) return 'miss';
    if (/^-[\d.]/.test(s)) return 'dmg';
    if (/^\+[\d.]/.test(s) || /^(🩸|🧪) ?\+/.test(s)) return 'heal';
    if (s.startsWith('🛡️')) return 'shield';
    return 'info';
};

const easeOutBack = (t: number) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

const strokeFill = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, fill: string | CanvasGradient, outline = 'rgba(2,6,23,.95)', lw = 4) => {
    ctx.lineJoin = 'round';
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
};

export const drawFloatText = (ctx: CanvasRenderingContext2D, f: FloatTextLike, now: number) => {
    const t = Math.min(1, (now - f.startTime) / f.duration);
    const kind = f.kind || 'info';
    const fadeA = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    if (kind === 'dmg' || kind === 'crit') {
        // 크게 튀어나왔다 줄어들고, 위로 솟았다가 포물선으로 떨어진다
        const pop = t < 0.14 ? 1.75 - 0.75 * easeOutBack(t / 0.14) : 1;
        const drift = f.drift ?? 0;
        const x = f.x + drift * t;
        const y = f.y - 46 * t + 70 * t * t;
        const isCrit = kind === 'crit';
        const base = (isCrit ? 22 : 17) * f.scale * pop;
        ctx.globalAlpha = fadeA;
        ctx.translate(x, y);
        if (isCrit) ctx.transform(1, 0, -0.18, 1, 0, 0);
        ctx.font = `italic 900 ${Math.round(base)}px "Pretendard", "Noto Sans KR", sans-serif`;
        const label = f.text.replace(/^CRIT!\s*/, '');
        const hitsTag = (f.hits || 1) > 1 ? ` ×${f.hits}` : '';
        const body = `${label}${hitsTag}`;
        if (isCrit) {
            // 금색 테두리 + 빛
            ctx.shadowColor = 'rgba(251,191,36,.9)';
            ctx.shadowBlur = 14;
            const g = ctx.createLinearGradient(0, -base, 0, 0);
            g.addColorStop(0, '#fffbeb');
            g.addColorStop(0.55, '#fde047');
            g.addColorStop(1, '#f59e0b');
            strokeFill(ctx, body, 0, 0, g, '#7c2d12', 5);
            ctx.shadowBlur = 0;
            ctx.font = `900 ${Math.round(base * 0.42)}px sans-serif`;
            strokeFill(ctx, 'CRITICAL', 0, -base * 0.95, '#fef3c7', 'rgba(124,45,18,.95)', 3);
        } else {
            const g = ctx.createLinearGradient(0, -base, 0, 0);
            g.addColorStop(0, '#ffffff');
            g.addColorStop(1, f.color);
            strokeFill(ctx, body, 0, 0, g);
        }
        ctx.restore();
        return;
    }

    if (kind === 'heal') {
        // 천천히 곧게 떠오르며 초록빛이 은은하게 번진다
        const y = f.y - 38 * easeOutCubic(t);
        const pop = t < 0.12 ? 1.35 - 0.35 * (t / 0.12) : 1;
        ctx.globalAlpha = fadeA;
        ctx.font = `900 ${Math.round(16 * f.scale * pop)}px sans-serif`;
        ctx.shadowColor = f.color;
        ctx.shadowBlur = 10;
        strokeFill(ctx, f.text, f.x, y, f.color, 'rgba(5,46,22,.95)', 4);
        ctx.restore();
        return;
    }

    if (kind === 'miss') {
        // 작게, 옆으로 비껴 나가며 사라진다
        const x = f.x + 26 * easeOutCubic(t);
        const y = f.y - 18 * t;
        ctx.globalAlpha = fadeA * 0.95;
        ctx.translate(x, y);
        ctx.rotate(-0.12 * t);
        ctx.font = `italic 800 ${Math.round(14 * f.scale)}px sans-serif`;
        strokeFill(ctx, f.text, 0, 0, '#cbd5e1', 'rgba(15,23,42,.9)', 3.5);
        ctx.restore();
        return;
    }

    if (kind === 'shield') {
        // 막힘: 파란 판 위에 글자, 살짝 흔들림
        const y = f.y - 28 * easeOutCubic(t);
        const shake = t < 0.2 ? Math.sin(t * 90) * 2.5 * (1 - t / 0.2) : 0;
        ctx.globalAlpha = fadeA;
        ctx.font = `800 ${Math.round(12.5 * f.scale)}px sans-serif`;
        const w = textWidth(ctx, f.text) + 14;
        const h = 18 * f.scale;
        ctx.fillStyle = 'rgba(12,74,110,.82)';
        ctx.strokeStyle = 'rgba(125,211,252,.85)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(f.x - w / 2 + shake, y - h + 4, w, h, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e0f2fe';
        ctx.fillText(f.text, f.x + shake, y);
        ctx.restore();
        return;
    }

    // 안내 글자(콤보·처치·상태): 남색 띠 위에 색 글자
    const y = f.y - 40 * easeOutCubic(t);
    const pop = t < 0.1 ? 0.7 + 0.3 * easeOutBack(t / 0.1) : 1;
    ctx.globalAlpha = fadeA;
    ctx.font = `900 ${Math.round(14 * f.scale * pop)}px sans-serif`;
    const w = textWidth(ctx, f.text) + 16;
    const h = 20 * f.scale * pop;
    const grad = ctx.createLinearGradient(f.x - w / 2, 0, f.x + w / 2, 0);
    grad.addColorStop(0, 'rgba(7,11,22,0)');
    grad.addColorStop(0.15, 'rgba(7,11,22,.78)');
    grad.addColorStop(0.85, 'rgba(7,11,22,.78)');
    grad.addColorStop(1, 'rgba(7,11,22,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(f.x - w / 2, y - h + 5, w, h);
    strokeFill(ctx, f.text, f.x, y, f.color, 'rgba(2,6,23,.9)', 3.5);
    ctx.restore();
};

// ============================================================================
// 3단계: 속성별 타격 효과
// ============================================================================

export type ElementFxKind = 'fire' | 'ice' | 'lightning' | 'light' | 'dark' | 'water' | 'earth' | 'wind';

export interface ElementFx {
    kind: ElementFxKind;
    x: number;
    y: number;
    startTime: number;
    duration: number;
    seed: number;
    size: number;
}

/** 신력 계통 이름 → 효과 종류 (모르는 계통은 null: 기본 파편만) */
export const elementFxKindOf = (shinryokuType?: string): ElementFxKind | null => {
    const s = String(shinryokuType || '');
    if (/화염|초화|solar|crimson/.test(s)) return 'fire';
    if (/빙결/.test(s)) return 'ice';
    if (/전격|cyber/.test(s)) return 'lightning';
    if (/광휘|태양|divine/.test(s)) return 'light';
    if (/암흑|월광|abyss|void/.test(s)) return 'dark';
    if (/해수/.test(s)) return 'water';
    if (/대지|강철/.test(s)) return 'earth';
    if (/질풍/.test(s)) return 'wind';
    return null;
};

const ELEMENT_DURATION: Record<ElementFxKind, number> = {
    fire: 700, ice: 620, lightning: 360, light: 620, dark: 760, water: 560, earth: 600, wind: 480
};

export const makeElementFx = (kind: ElementFxKind, x: number, y: number, now: number, big = false): ElementFx => ({
    kind, x, y, startTime: now, duration: ELEMENT_DURATION[kind], seed: Math.random() * 1000, size: big ? 1.35 : 1
});

/** 속성마다 맞은 자리에 남는 파편을 추가로 뿌린다 (기본 파편과 같은 목록 사용) */
export const pushElementParticles = (list: HitParticle[], kind: ElementFxKind, x: number, y: number) => {
    const add = (p: HitParticle) => list.push(p);
    if (kind === 'fire') {
        for (let i = 0; i < 14; i++) add({ x: x + (Math.random() - 0.5) * 26, y: y + (Math.random() - 0.5) * 10, vx: (Math.random() - 0.5) * 1.2, vy: -1.2 - Math.random() * 1.8, size: 2 + Math.random() * 2.5, color: Math.random() < 0.5 ? '#fb923c' : '#fde047', life: 0, maxLife: 30 + Math.floor(Math.random() * 24), kind: 'ember' });
    } else if (kind === 'dark') {
        for (let i = 0; i < 9; i++) add({ x: x + (Math.random() - 0.5) * 22, y: y + (Math.random() - 0.5) * 12, vx: (Math.random() - 0.5) * 0.9, vy: -0.3 - Math.random() * 0.7, size: 7 + Math.random() * 7, color: '#1e1b4b', life: 0, maxLife: 46 + Math.floor(Math.random() * 20), kind: 'smoke' });
    } else if (kind === 'water') {
        for (let i = 0; i < 14; i++) {
            const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
            const spd = 2.2 + Math.random() * 2.6;
            add({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, size: 1.8 + Math.random() * 2, color: '#7dd3fc', life: 0, maxLife: 22 + Math.floor(Math.random() * 12), kind: 'dot' });
        }
    } else if (kind === 'earth') {
        for (let i = 0; i < 10; i++) {
            const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
            const spd = 2 + Math.random() * 2.8;
            add({ x, y: y + 8, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, size: 2.2 + Math.random() * 2.6, color: Math.random() < 0.5 ? '#a8a29e' : '#78716c', life: 0, maxLife: 26 + Math.floor(Math.random() * 10), kind: 'dot' });
        }
    }
    if (list.length > MAX_HIT_PARTICLES) list.splice(0, list.length - MAX_HIT_PARTICLES);
};

// 시드 고정 난수 (한 효과가 매 프레임 같은 모양을 유지하게)
const seeded = (seed: number) => {
    let s = Math.floor(seed * 9301) % 233280;
    return () => {
        s = (s * 9301 + 49297) % 233280;
        return s / 233280;
    };
};

export const drawElementFx = (ctx: CanvasRenderingContext2D, e: ElementFx, now: number) => {
    const t = Math.min(1, (now - e.startTime) / e.duration);
    if (t < 0) return;
    const a = 1 - t;
    const rnd = seeded(e.seed);
    const S = e.size;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    if (e.kind === 'lightning') {
        // 위에서 내리꽂는 번개 줄기 2~3개 (깜빡임)
        const flicker = Math.floor((now - e.startTime) / 45) % 2 === 0 ? 1 : 0.55;
        const bolts = 2 + Math.floor(rnd() * 2);
        for (let b = 0; b < bolts; b++) {
            const sx = e.x + (rnd() - 0.5) * 60 * S;
            const sy = e.y - 150 * S;
            ctx.globalAlpha = a * flicker;
            ctx.strokeStyle = '#a5f3fc';
            ctx.shadowColor = '#22d3ee';
            ctx.shadowBlur = 16;
            ctx.lineWidth = (b === 0 ? 3.4 : 2) * S;
            ctx.lineJoin = 'miter';
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            const steps = 7;
            for (let i = 1; i <= steps; i++) {
                const p = i / steps;
                const px = sx + (e.x - sx) * p + (i < steps ? (rnd() - 0.5) * 26 * S : 0);
                const py = sy + (e.y - 10 - sy) * p;
                ctx.lineTo(px, py);
            }
            ctx.stroke();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1 * S;
            ctx.stroke();
        }
        // 바닥 전기 고리
        ctx.globalAlpha = a;
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 10, 30 * S * (0.6 + t), 12 * S * (0.6 + t), 0, 0, Math.PI * 2);
        ctx.stroke();
    } else if (e.kind === 'light') {
        // 하늘에서 내려오는 빛기둥
        const grow = easeOutCubic(Math.min(1, t / 0.25));
        const w = 34 * S * (1 - t * 0.6);
        const h = 190 * S * grow;
        const g = ctx.createLinearGradient(0, e.y - h, 0, e.y + 12);
        g.addColorStop(0, 'rgba(254,240,138,0)');
        g.addColorStop(0.6, 'rgba(254,240,138,.55)');
        g.addColorStop(1, 'rgba(255,255,255,.95)');
        ctx.globalAlpha = a;
        ctx.fillStyle = g;
        ctx.fillRect(e.x - w / 2, e.y - h, w, h + 12);
        ctx.fillStyle = 'rgba(255,255,255,.8)';
        ctx.fillRect(e.x - w * 0.12, e.y - h, w * 0.24, h + 12);
        // 바닥 빛 원
        const rg = ctx.createRadialGradient(e.x, e.y + 10, 0, e.x, e.y + 10, 46 * S);
        rg.addColorStop(0, 'rgba(254,249,195,.85)');
        rg.addColorStop(1, 'rgba(254,249,195,0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 10, 46 * S, 18 * S, 0, 0, Math.PI * 2);
        ctx.fill();
    } else if (e.kind === 'ice') {
        // 얼음 조각이 바깥으로 튀며 돈다 + 바닥 서리
        ctx.globalCompositeOperation = 'source-over';
        const n = 9;
        for (let i = 0; i < n; i++) {
            const ang = (i / n) * Math.PI * 2 + rnd() * 0.5;
            const dist = (14 + rnd() * 30) * S * easeOutCubic(t);
            const px = e.x + Math.cos(ang) * dist;
            const py = e.y - 14 + Math.sin(ang) * dist * 0.7 + t * t * 26;
            const sz = (5 + rnd() * 6) * S;
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(ang + t * 4);
            ctx.globalAlpha = a;
            ctx.fillStyle = 'rgba(186,230,253,.92)';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0, -sz);
            ctx.lineTo(sz * 0.45, 0);
            ctx.lineTo(0, sz * 0.7);
            ctx.lineTo(-sz * 0.45, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }
        ctx.globalAlpha = a * 0.7;
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 10, 34 * S, 13 * S, 0, 0, Math.PI * 2);
        ctx.stroke();
    } else if (e.kind === 'fire') {
        // 바닥에서 피어오르는 불길
        ctx.globalAlpha = a * 0.85;
        const n = 6;
        for (let i = 0; i < n; i++) {
            const ox = (rnd() - 0.5) * 38 * S;
            const hh = (34 + rnd() * 30) * S * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5) * (1 - t * 0.5);
            const ww = (9 + rnd() * 7) * S;
            const g = ctx.createLinearGradient(0, e.y + 10 - hh, 0, e.y + 10);
            g.addColorStop(0, 'rgba(253,224,71,0)');
            g.addColorStop(0.45, 'rgba(251,146,60,.75)');
            g.addColorStop(1, 'rgba(239,68,68,.9)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(e.x + ox - ww, e.y + 10);
            ctx.quadraticCurveTo(e.x + ox - ww * 0.4, e.y + 10 - hh * 0.6, e.x + ox + Math.sin(now * 0.02 + i) * 4, e.y + 10 - hh);
            ctx.quadraticCurveTo(e.x + ox + ww * 0.4, e.y + 10 - hh * 0.6, e.x + ox + ww, e.y + 10);
            ctx.closePath();
            ctx.fill();
        }
    } else if (e.kind === 'dark') {
        // 검은 소용돌이가 안으로 빨려 든다
        ctx.globalCompositeOperation = 'source-over';
        const r = 48 * S * (1 - easeOutCubic(t) * 0.75);
        ctx.globalAlpha = a * 0.75;
        const g = ctx.createRadialGradient(e.x, e.y - 10, 0, e.x, e.y - 10, r);
        g.addColorStop(0, 'rgba(2,6,23,.95)');
        g.addColorStop(0.6, 'rgba(76,29,149,.55)');
        g.addColorStop(1, 'rgba(76,29,149,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(e.x, e.y - 10, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(192,132,252,.8)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
            const st = now * 0.008 + (i * Math.PI * 2) / 3;
            ctx.beginPath();
            ctx.arc(e.x, e.y - 10, r * (0.55 + i * 0.15), st, st + 1.4);
            ctx.stroke();
        }
    } else if (e.kind === 'water') {
        // 물보라 고리
        ctx.globalAlpha = a;
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 3 * (1 - t);
        for (let i = 0; i < 2; i++) {
            const rr = (16 + 40 * easeOutCubic(Math.max(0, t - i * 0.15))) * S;
            ctx.beginPath();
            ctx.ellipse(e.x, e.y + 10, rr, rr * 0.38, 0, 0, Math.PI * 2);
            ctx.stroke();
        }
    } else if (e.kind === 'earth') {
        // 바닥이 갈라지는 금
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = a;
        ctx.strokeStyle = '#292524';
        ctx.lineWidth = 2.5;
        const grow = easeOutCubic(Math.min(1, t / 0.3));
        for (let i = 0; i < 5; i++) {
            const ang = (i / 5) * Math.PI * 2 + rnd();
            let px = e.x;
            let py = e.y + 10;
            ctx.beginPath();
            ctx.moveTo(px, py);
            for (let k = 0; k < 3; k++) {
                px += Math.cos(ang + (rnd() - 0.5) * 0.8) * 13 * S * grow;
                py += Math.sin(ang + (rnd() - 0.5) * 0.8) * 5 * S * grow;
                ctx.lineTo(px, py);
            }
            ctx.strokeStyle = 'rgba(214,211,209,.75)';
            ctx.lineWidth = 4.5;
            ctx.stroke();
            ctx.strokeStyle = '#1c1917';
            ctx.lineWidth = 2.2;
            ctx.stroke();
        }
    } else if (e.kind === 'wind') {
        // 휘감는 바람 줄기
        ctx.globalAlpha = a;
        ctx.strokeStyle = 'rgba(204,251,241,.9)';
        ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
            const r = (22 + i * 10) * S;
            const st = t * 7 + i * 2.1;
            ctx.lineWidth = 2.6 - i * 0.6;
            ctx.beginPath();
            ctx.ellipse(e.x, e.y - 14 - i * 8, r, r * 0.35, 0, st, st + 2.2);
            ctx.stroke();
        }
    }
    ctx.restore();
};

// ============================================================================
// 5단계: 처치 연출 — 흩어지며 사라지는 먼지
// ============================================================================

/** 쓰러진 자리에서 위로 흩어지는 빛가루 */
export const pushDissolveParticles = (list: HitParticle[], x: number, y: number, color: string, big = false) => {
    const n = big ? 46 : 28;
    for (let i = 0; i < n; i++) {
        list.push({
            x: x + (Math.random() - 0.5) * (big ? 60 : 38),
            y: y - Math.random() * (big ? 80 : 54),
            vx: (Math.random() - 0.5) * 0.8,
            vy: -0.5 - Math.random() * 1.3,
            size: 1.4 + Math.random() * 2,
            color: Math.random() < 0.35 ? '#ffffff' : color,
            life: 0,
            maxLife: 38 + Math.floor(Math.random() * 30),
            kind: 'ember'
        });
    }
    if (list.length > MAX_HIT_PARTICLES) list.splice(0, list.length - MAX_HIT_PARTICLES);
};

/** 승리·패배 순간 화면 가운데 띠 (화면 좌표) */
export const drawBattleEndBand = (ctx: CanvasRenderingContext2D, w: number, h: number, kind: 'victory' | 'defeat', at: number, now: number) => {
    const el = now - at;
    if (at <= 0 || el < 0) return;
    const inT = Math.min(1, el / 260);
    const isWin = kind === 'victory';
    ctx.save();
    // 화면 어둡게
    ctx.globalAlpha = 0.45 * inT;
    ctx.fillStyle = isWin ? '#020617' : '#1c0606';
    ctx.fillRect(0, 0, w, h);
    // 가운데 띠
    const bandH = Math.min(120, h * 0.2) * easeOutCubic(inT);
    const cy = h / 2;
    ctx.globalAlpha = 1;
    const g = ctx.createLinearGradient(0, 0, w, 0);
    const c = isWin ? '251,191,36' : '225,29,72';
    g.addColorStop(0, `rgba(${c},0)`);
    g.addColorStop(0.2, isWin ? 'rgba(12,19,36,.92)' : 'rgba(28,6,6,.92)');
    g.addColorStop(0.8, isWin ? 'rgba(12,19,36,.92)' : 'rgba(28,6,6,.92)');
    g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, cy - bandH / 2, w, bandH);
    const lg = ctx.createLinearGradient(0, 0, w, 0);
    lg.addColorStop(0, `rgba(${c},0)`);
    lg.addColorStop(0.5, `rgba(${c},1)`);
    lg.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = lg;
    ctx.fillRect(0, cy - bandH / 2, w, 2);
    ctx.fillRect(0, cy + bandH / 2 - 2, w, 2);
    // 글자
    if (inT > 0.5) {
        const ta = Math.min(1, (el - 130) / 220);
        const sc = 1.25 - 0.25 * easeOutCubic(ta);
        ctx.globalAlpha = ta;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `italic 900 ${Math.round(Math.min(56, w * 0.07) * sc)}px sans-serif`;
        const tg = ctx.createLinearGradient(0, cy - 30, 0, cy + 20);
        if (isWin) {
            tg.addColorStop(0, '#fffbeb');
            tg.addColorStop(1, '#f59e0b');
        } else {
            tg.addColorStop(0, '#fecdd3');
            tg.addColorStop(1, '#be123c');
        }
        ctx.shadowColor = isWin ? 'rgba(251,191,36,.8)' : 'rgba(225,29,72,.8)';
        ctx.shadowBlur = 20;
        ctx.fillStyle = tg;
        ctx.fillText(isWin ? 'VICTORY' : 'DEFEAT', w / 2, cy - 6);
        ctx.shadowBlur = 0;
        ctx.font = '800 13px sans-serif';
        ctx.fillStyle = isWin ? '#fde68a' : '#fda4af';
        ctx.fillText(isWin ? '모든 적을 쓰러뜨렸다' : '아군이 쓰러졌다', w / 2, cy + bandH / 2 - 18);
    }
    // 승리 순간 흰 번쩍임
    if (isWin && el < 120) {
        ctx.globalAlpha = 0.35 * (1 - el / 120);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
};

