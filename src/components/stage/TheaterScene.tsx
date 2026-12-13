/**
 * 대본으로 움직이는 전체 화면 무대 (전쟁 결말 · 투옥 · 마계 강림 · 성전 의식 · 수호수 · 예언가 · 차원 소환).
 * 인물은 장면(beat)마다 정해진 자리로 걸어가고, 말풍선으로 말한다. 대본은 services/theaterScripts.ts에서 만든다.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SpriteDirection } from '../../services/rpgSpriteManifest';
import { getScenePrefs } from '../../services/scenePreferences';
import { getFieldMonsterSprite } from '../../services/fieldMonsterSprite';
import { StageView, clamp01, drawGlow, drawStageBackdrop, drawStageBubble, drawStageMonster, drawStagePerson, drawStageText, easeOut, getStageArt, useStageLoop } from '../../utils/stageCanvasKit';

/** 한 장면이 끝났을 때 인물의 모습 */
export interface ActorPose {
    x: number;
    y: number;
    dir: SpriteDirection;
    alpha: number;
    lift: number;
    /** 무릎 꿇은 정도 (0~1) */
    kneel: number;
    /** 제자리에서 둥실 떠 있는 정도(px) */
    float: number;
    /** 멀어질 때 작아지는 비율 (1이 제 크기) */
    scale: number;
}

export interface TheaterActor extends Partial<ActorPose> {
    id: string;
    /** 이름표. 없으면 군중으로 보고 이름을 적지 않는다 */
    name?: string;
    url?: string;
    /** 몬스터 그림 주소 (url 대신) */
    monster?: string;
    size?: number;
    nameColor?: string;
    /** 몸 뒤로 비치는 빛 ('r, g, b') */
    aura?: string;
    /** 사람 대신 그리는 물건 그림 (마차·상자·건물). size가 폭이 된다 */
    art?: string;
    /** 장면마다 되풀이하는 몸짓 (t: 장면이 시작된 뒤 흐른 ms) */
    act?: (beat: number, t: number) => { x?: number; lift?: number; rot?: number; walk?: boolean } | null;
}

export interface TheaterProp {
    /** assets/visuals 아래 그림 */
    path: string;
    x: number;
    y: number;
    w: number;
    glow?: string;
    flip?: boolean;
    /** 보이는 장면 범위 (양 끝 포함) */
    from?: number;
    to?: number;
}

export interface TheaterPaint {
    ctx: CanvasRenderingContext2D;
    view: StageView;
    now: number;
    /** 지금 장면 번호와 그 장면이 시작된 뒤 흐른 시간(ms) */
    beat: number;
    t: number;
    /** 좁은 화면에서 가로 간격을 줄이는 비율 */
    s: number;
    pos: (id: string) => ActorPose;
}

export interface TheaterBeat {
    who?: string;
    text?: string;
    /** 화면 가운데 큰 글씨 */
    caption?: string;
    /** 외치는 대사: 말풍선을 크게 */
    shout?: boolean;
    ms?: number;
    move?: Record<string, Partial<ActorPose>>;
    moveMs?: number;
    /** 배경을 바꾼다. 화면이 어두워졌다 밝아지고 인물은 걷지 않고 바로 새 자리에 선다 */
    bg?: string;
    ground?: boolean;
    flash?: boolean;
    shake?: boolean;
}

export interface TheaterScript {
    title: string;
    sub?: string;
    bg: string;
    /** 도시 풍경처럼 바닥이 없는 그림이면 돌바닥을 깐다 */
    ground?: boolean;
    /** 화면 전체에 씌우는 색 (rgba) */
    tint?: string;
    actors: TheaterActor[];
    props?: TheaterProp[];
    beats: TheaterBeat[];
    /** 인물 뒤 / 앞에 그리는 효과 */
    paintBack?: (p: TheaterPaint) => void;
    paintFront?: (p: TheaterPaint) => void;
    finishLabel?: string;
    /** 큰 글씨의 높이를 직접 정할 때 (가운데 그림을 가리지 않게) */
    captionY?: number;
    /** 자주 반복하는 장면: 마지막 장면도 저절로 끝난다 */
    auto?: boolean;
}

interface Props {
    script: TheaterScript;
    onDone: () => void;
    zIndex?: number;
}

const BASE: ActorPose = { x: 0, y: 650, dir: 'down', alpha: 1, lift: 0, kneel: 0, float: 0, scale: 1 };

/** 지금 화면에 떠 있는 장면 수. 뒤따르는 장면이 겹치지 않고 기다리게 한다 */
let openScenes = 0;
const sceneListeners = new Set<() => void>();
const changeOpenScenes = (d: number) => {
    openScenes += d;
    sceneListeners.forEach(f => f());
};
export const useOpenScenes = () =>
    React.useSyncExternalStore(
        f => {
            sceneListeners.add(f);
            return () => void sceneListeners.delete(f);
        },
        () => openScenes
    );

const TheaterScene: React.FC<Props> = ({ script: initial, onDone, zIndex = 100000 }) => {
    React.useEffect(() => {
        changeOpenScenes(1);
        return () => changeOpenScenes(-1);
    }, []);
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const beatAt = useRef(0);
    const startRef = useRef(0);
    const doneRef = useRef(false);
    const onDoneRef = useRef(onDone);
    onDoneRef.current = onDone;
    // 도는 동안 저장 데이터가 바뀌어도 대본은 처음 것을 쓴다
    const [script] = useState(initial);
    const [prefs] = useState(() => getScenePrefs());
    const [idx, setIdx] = useState(0);
    const idxRef = useRef(0);
    const last = script.beats.length - 1;

    /** 장면별로 누적한 인물 자리 */
    const poses = useMemo(() => {
        let cur: Record<string, ActorPose> = {};
        script.actors.forEach(a => {
            cur[a.id] = { x: a.x ?? BASE.x, y: a.y ?? BASE.y, dir: a.dir ?? BASE.dir, alpha: a.alpha ?? 1, lift: a.lift ?? 0, kneel: a.kneel ?? 0, float: a.float ?? 0, scale: a.scale ?? 1 };
        });
        const list = [cur];
        script.beats.forEach(b => {
            const next = { ...cur };
            Object.entries(b.move || {}).forEach(([id, m]) => {
                if (next[id]) next[id] = { ...next[id], ...m };
            });
            cur = next;
            list.push(next);
        });
        return list;
    }, [script]);
    /** 장면별로 쓰는 배경 */
    const sets = useMemo(() => {
        let bg = script.bg;
        let ground = !!script.ground;
        return script.beats.map(b => {
            if (b.bg) {
                bg = b.bg;
                ground = !!b.ground;
            }
            return { bg, ground };
        });
    }, [script]);

    const end = useCallback(() => {
        if (doneRef.current) return;
        doneRef.current = true;
        onDoneRef.current();
    }, []);
    const next = useCallback(() => {
        if (idx >= last) end();
        else setIdx(idx + 1);
    }, [idx, last, end]);

    useEffect(() => {
        if (!prefs.enabled) end();
        sets.forEach(s => getStageArt(s.bg));
        script.actors.forEach(a => a.art && getStageArt(a.art));
    }, [prefs.enabled, end, sets, script]);
    useEffect(() => {
        if (!prefs.enabled || (idx >= last && !script.auto)) return;
        const b = script.beats[idx];
        const ms = b.ms ?? (b.text ? 1500 + b.text.length * 45 : 1300);
        const t = window.setTimeout(next, prefs.fast ? Math.min(ms, 1100) : ms);
        return () => window.clearTimeout(t);
    }, [idx, last, next, prefs, script]);
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (![' ', 'Enter', 'Escape'].includes(e.key)) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            if (e.repeat) return;
            if (e.key === 'Escape') end();
            else next();
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [next, end]);

    useStageLoop(boxRef, canvasRef, (ctx, view, now) => {
        if (!startRef.current) startRef.current = now;
        if (!beatAt.current || idxRef.current !== idx) {
            idxRef.current = idx;
            beatAt.current = now;
        }
        const b = script.beats[idx];
        const t = now - beatAt.current;
        const W = view.hw * 2;
        const s = Math.min(1, view.hw / 560);
        const up = view.top < -150 ? 100 : 0;
        const set = sets[idx];

        ctx.save();
        if (b.shake && t < 500) ctx.translate(Math.sin(now * 0.09) * 9 * (1 - t / 500), Math.cos(now * 0.11) * 6 * (1 - t / 500));

        // 배경
        if (set.ground) {
            const horizon = 560 - up;
            const art = getStageArt(set.bg);
            if (art) {
                const h = horizon - view.top + 30;
                const k = Math.max(W / art.width, h / art.height) * (1.04 + Math.sin(now * 0.00012) * 0.02);
                ctx.save();
                ctx.beginPath();
                ctx.rect(-view.hw, view.top, W, h);
                ctx.clip();
                ctx.drawImage(art, -(art.width * k) / 2, view.top + (h - art.height * k) * 0.5, art.width * k, art.height * k);
                ctx.restore();
            }
            const floor = getStageArt('scene_war_ground.webp');
            if (floor) {
                const gw = Math.max(1280, W);
                const gh = Math.max((floor.height / floor.width) * gw, 196 + up);
                ctx.drawImage(floor, -gw / 2, 720 - gh, gw, gh);
            }
        } else {
            ctx.save();
            ctx.translate(0, -up * 0.5);
            drawStageBackdrop(ctx, up ? { ...view, cover: view.cover * 1.08 } : view, set.bg);
            ctx.restore();
        }
        if (script.tint) {
            ctx.fillStyle = script.tint;
            ctx.fillRect(-view.hw, view.top, W, 720 - view.top);
        }

        ctx.save();
        ctx.translate(0, -up);
        const cut = !!b.bg && idx > 0;
        const q = cut ? 1 : easeOut(clamp01(t / (b.moveMs ?? 900)));
        const from = poses[idx];
        const to = poses[idx + 1];
        const pos = (id: string): ActorPose => {
            const f = from[id];
            const g = to[id];
            if (!g) return BASE;
            const mix = (k: 'x' | 'y' | 'alpha' | 'lift' | 'kneel' | 'float' | 'scale') => f[k] + (g[k] - f[k]) * q;
            return { x: mix('x') * s, y: mix('y'), dir: g.dir, alpha: mix('alpha'), lift: mix('lift'), kneel: mix('kneel'), float: mix('float'), scale: mix('scale') };
        };
        const paint: TheaterPaint = { ctx, view, now, beat: idx, t, s, pos };
        script.paintBack?.(paint);

        const items: Array<{ y: number; paint: () => void }> = [];
        (script.props || []).forEach(p => {
            if (idx < (p.from ?? 0) || idx > (p.to ?? 999)) return;
            const art = getStageArt(p.path);
            if (!art) return;
            const ps = Math.max(0.72, s);
            items.push({
                y: p.y,
                paint: () => {
                    const w = p.w * ps;
                    const h = (art.height / art.width) * w;
                    if (p.glow) drawGlow(ctx, p.x * s, p.y - h * 0.6, w * 1.1, now, 1, p.glow);
                    ctx.save();
                    ctx.translate(p.x * s, p.y);
                    if (p.flip) ctx.scale(-1, 1);
                    ctx.drawImage(art, -w / 2, -h, w, h);
                    ctx.restore();
                }
            });
        });
        script.actors.forEach((a, i) => {
            const p = pos(a.id);
            if (p.alpha <= 0.01) return;
            const size = (a.size || 180) * (s < 0.7 ? 0.86 : 1) * p.scale;
            const walking = !cut && q < 1 && (from[a.id].x !== to[a.id].x || from[a.id].y !== to[a.id].y) && to[a.id].lift < 20;
            const bob = b.who === a.id && p.kneel < 0.5 ? Math.abs(Math.sin(t * 0.007)) * 8 * clamp01(2 - t / 900) : 0;
            const act = a.act?.(idx, t);
            const lift = p.lift + (act?.lift || 0) + bob + (p.float ? p.float + Math.sin(now * 0.0018 + i) * p.float * 0.35 : 0);
            items.push({
                y: p.y,
                paint: () => {
                    if (a.aura) drawGlow(ctx, p.x, p.y - lift - size * 0.5, size * 1.25, now, 1.1 * p.alpha, a.aura);
                    ctx.save();
                    ctx.translate(p.x + (act?.x || 0) * s, p.y);
                    if (p.kneel > 0) ctx.scale(1, 1 - p.kneel * 0.27);
                    const o = { size, lift, alpha: p.alpha, rot: act?.rot };
                    const art = a.art ? getStageArt(a.art) : null;
                    if (a.art) {
                        if (art) {
                            const h = (art.height / art.width) * size;
                            ctx.globalAlpha *= p.alpha;
                            ctx.translate(0, -lift);
                            if (act?.rot) ctx.rotate(act.rot);
                            if (p.dir === 'right') ctx.scale(-1, 1);
                            ctx.drawImage(art, -size / 2, -h, size, h);
                        }
                    } else if (a.monster && getFieldMonsterSprite(a.monster, 420)) drawStageMonster(ctx, a.monster, '', 0, 0, p.dir === 'right', o);
                    else if (a.url) drawStagePerson(ctx, a.url, 0, 0, p.dir, walking || !!act?.walk, now + i * 97, o);
                    ctx.restore();
                }
            });
        });
        items.sort((m, n) => m.y - n.y).forEach(i => i.paint());
        script.paintFront?.(paint);

        // 이름과 대사
        const moved = q >= 0.98;
        script.actors.forEach(a => {
            const p = pos(a.id);
            if (a.name && moved && p.alpha > 0.8 && p.scale > 0.7 && p.y < 712) drawStageText(ctx, p.x, Math.min(712, p.y + 28), a.name, { size: 20, color: a.nameColor || '#fff2d0' });
        });
        if (b.who && b.text && t > 180) {
            const a = script.actors.find(v => v.id === b.who);
            const p = pos(b.who);
            const size = (a?.size || 180) * (s < 0.7 ? 0.86 : 1) * p.scale;
            drawStageBubble(ctx, view, p.x, p.y - p.lift - p.float - size * (1 - p.kneel * 0.25) - 14, b.text, b.shout ? 42 : 24);
        }
        ctx.restore();
        ctx.restore();

        // 큰 글씨
        if (b.caption) {
            const c = clamp01(t / 450);
            const size = Math.min(64, (view.hw * 1.75) / Math.max(5, b.caption.length * 0.82));
            const y = script.captionY ?? (up ? view.top + (720 - view.top) * 0.36 : 250);
            ctx.save();
            ctx.globalAlpha = c * 0.55;
            const band = ctx.createLinearGradient(-view.hw, 0, view.hw, 0);
            band.addColorStop(0, 'rgba(10, 6, 4, 0)');
            band.addColorStop(0.5, 'rgba(10, 6, 4, 0.9)');
            band.addColorStop(1, 'rgba(10, 6, 4, 0)');
            ctx.fillStyle = band;
            ctx.fillRect(-view.hw, y - size * 1.05, W, size * 1.5);
            ctx.restore();
            drawStageText(ctx, 0, y, b.caption, { size: size * (1.12 - c * 0.12), color: '#ffe27a', alpha: c });
        }
        const age = now - startRef.current;
        const ta = clamp01(age / 500) * (b.caption ? 0.75 : 1);
        drawStageText(ctx, 0, view.top + (up ? 145 : 72), script.title, { size: Math.min(44, (view.hw * 1.6) / (script.title.length * 0.95)), color: '#ffffff', alpha: ta });
        if (script.sub) drawStageText(ctx, 0, view.top + (up ? 182 : 106), script.sub, { size: 22, color: '#ffe9c4', alpha: ta });

        if (b.flash && t < 700) {
            ctx.fillStyle = `rgba(255, 250, 230, ${0.9 * (1 - t / 700)})`;
            ctx.fillRect(-view.hw, view.top, W, 720 - view.top);
        }
        // 배경이 바뀌는 순간은 검게 열린다
        const open = cut ? t / 600 : age / 500;
        if (open < 1) {
            ctx.fillStyle = `rgba(0, 0, 0, ${1 - open})`;
            ctx.fillRect(-view.hw, view.top, W, 720 - view.top);
        }
    });

    if (!prefs.enabled) return null;
    const stop = (e: React.SyntheticEvent, run: () => void) => {
        e.stopPropagation();
        run();
    };
    return createPortal(
        <div className="fixed inset-0 bg-black select-none cursor-pointer animate-in fade-in" style={{ zIndex }} onClick={e => stop(e, next)} role="dialog" aria-label={script.title}>
            <div ref={boxRef} className="absolute inset-0">
                <canvas ref={canvasRef} className="block w-full h-full" />
            </div>
            <button type="button" onClick={e => stop(e, end)} className="absolute top-3 right-3 px-4 py-2 rounded-md bg-black/60 hover:bg-black/85 text-white text-sm font-bold">
                건너뛰기
            </button>
            {idx >= last && !script.auto && (
                <button
                    type="button"
                    onClick={e => stop(e, end)}
                    className="absolute bottom-4 left-1/2 -translate-x-1/2 px-10 py-3 rounded-md bg-[#b23a2b] hover:bg-[#c94636] text-white text-lg font-black shadow-xl whitespace-nowrap"
                >
                    {script.finishLabel || '결과 보기'}
                </button>
            )}
        </div>,
        document.body
    );
};

export default TheaterScene;
