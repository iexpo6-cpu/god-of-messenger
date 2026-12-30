import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import type { SkillFrameAnimation } from '../../types';
import { ARMED_ATTACK_MS, castMotionMs, heldMotionOf, weaponFxKind } from '../../services/weaponFxService';
import { poseFrameOf } from '../../services/unitMotion';
import { getStageArt } from '../../utils/stageCanvasKit';
import { getLpcActionPose } from '../../services/lpcCompositeService';
import type { CustomPose } from '../../services/poseImport';
import {
    DAMAGE_TIMING_OPTIONS,
    FX_ANCHOR_OPTIONS,
    FX_FACING_OPTIONS,
    anchorOf,
    autoHitFrame,
    computeFxPlacement,
    autoCombinedHitFrame,
    damageTimingOf,
    isCombined,
    isCombinedAtCaster,
    planHitDelayMs,
    resolveCombinedHitFrame,
    resolveDamageTiming,
    resolveHitFrame
} from '../../services/skillPerformance';
import { FrameEffectLayer, getFrameAnimDurationMs, planImpactDelayMs } from '../CombatVFX';

interface Props {
    skillName: string;
    spriteUrl: string;
    entity?: any;
    castPose?: string;
    castFrames?: number;
    /** 이 스킬에 저장된 프레임 이펙트 (없거나 꺼져 있으면 동작만 보인다) */
    frameAnimation?: SkillFrameAnimation;
    disabled?: boolean;
    onChangePlacement: (patch: Partial<SkillFrameAnimation>) => void;
}

type Shape = 'single' | 'circle' | 'cone';

const STAGE_W = 720;
const STAGE_H = 280;
const CASTER = { x: 130, y: 168 }; // 시전자 손·가슴 높이
const TARGET = { x: 560, y: 168 };
// 전투 화면의 이펙트 상자 크기(px)를 이 무대 크기에 맞게 줄이는 비율
const STAGE_SCALE = 0.55;
const BOX_BY_SHAPE: Record<Shape, number> = { single: 360, circle: 440, cone: 400 };
const DUMMIES: Record<Shape, Array<[number, number]>> = {
    single: [[0, 0]],
    circle: [[-58, -16], [0, 0], [54, 22], [-14, 50]],
    cone: [[-40, 0], [20, -26], [70, 20], [90, -50]]
};

const SkillPerformanceStage: React.FC<Props> = ({ skillName, spriteUrl, entity, castPose, castFrames, frameAnimation, disabled, onChangePlacement }) => {
    const [shape, setShape] = useState<Shape>('single');
    const [slow, setSlow] = useState(false);
    const [loop, setLoop] = useState(true);
    const [runId, setRunId] = useState(0);
    const [fxOn, setFxOn] = useState(false);
    const [fxDone, setFxDone] = useState(false);
    const [frameNow, setFrameNow] = useState(-1);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const startRef = useRef(0);
    const playheadRef = useRef<HTMLDivElement>(null);

    const speed = slow ? 0.5 : 1;
    const hasFx = !!(frameAnimation?.enabled && frameAnimation.frames?.length);
    // 통합 프레임이면 그림 안에 시전 동작이 들어 있어, 칸 타임라인은 이펙트 프레임 기준으로 보인다
    const combined = hasFx && isCombined(frameAnimation);
    const combinedAtCaster = hasFx && isCombinedAtCaster(frameAnimation);
    const fxFrameCount = frameAnimation?.frames?.length || 0;
    const casterPoseFrames = castPose ? Math.max(1, castFrames || 4) : 4;
    const poseFrames = combined ? Math.max(1, fxFrameCount) : casterPoseFrames;
    const anchor = anchorOf(frameAnimation);
    const hitFrame = combined ? resolveCombinedHitFrame(frameAnimation, fxFrameCount) : resolveHitFrame(frameAnimation, poseFrames);
    const poseMs = castPose ? castMotionMs(casterPoseFrames) : ARMED_ATTACK_MS;
    const hitMs = combined ? 0 : planHitDelayMs(frameAnimation, poseFrames, poseMs);
    const motionMs = poseMs / speed;
    const hitDelay = hitMs / speed;

    // 느리게 보기일 때는 이펙트도 같은 비율로 느리게 재생한다
    const playAnim = useMemo(
        () => (hasFx && frameAnimation ? { ...frameAnimation, playbackSpeed: (frameAnimation.playbackSpeed || 1) * speed } : null),
        [hasFx, frameAnimation, speed]
    );
    const fxMs = playAnim ? getFrameAnimDurationMs(playAnim) : 0;
    // 데미지가 들어가는 시점 (허수아비가 번쩍이는 때). 이펙트가 없으면 타격 칸 순간
    const impactMs = hasFx && playAnim ? planImpactDelayMs(playAnim, hitDelay) : hitDelay;
    const damageTiming = damageTimingOf(frameAnimation);

    const placement = useMemo(() => {
        if (!playAnim) return null;
        return computeFxPlacement({
            anchor,
            caster: CASTER,
            target: TARGET,
            boxSize: Math.round(BOX_BY_SHAPE[shape] * STAGE_SCALE),
            facingDeg: frameAnimation?.facingDeg,
            travelMs: fxMs,
            combined
        });
    }, [playAnim, anchor, shape, frameAnimation?.facingDeg, fxMs, combined]);

    const play = useCallback(() => setRunId(n => n + 1), []);

    // 한 번 재생: 동작 시작 → 타격 칸에서 이펙트 시작 → 끝나면 (반복이면) 다시
    useEffect(() => {
        startRef.current = performance.now();
        setFxOn(false);
        setFxDone(false);
        const timers: number[] = [];
        if (hasFx) {
            timers.push(window.setTimeout(() => { setFxDone(false); setFxOn(true); }, hitDelay));
            timers.push(window.setTimeout(() => setFxDone(true), hitDelay + fxMs + 80));
            timers.push(window.setTimeout(() => setFxOn(false), hitDelay + fxMs + 400));
        }
        const total = Math.max(motionMs, hitDelay + fxMs, impactMs + 200) + 700;
        if (loop) timers.push(window.setTimeout(() => setRunId(n => n + 1), total));
        return () => timers.forEach(t => window.clearTimeout(t));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [runId, hasFx, hitDelay, fxMs, motionMs, loop, impactMs]);

    // 시전자(동작 띠)와 허수아비를 그린다
    useEffect(() => {
        let raf = 0;
        let lastFrame = -2;
        const weapon = entity ? weaponFxKind(entity) || undefined : undefined;
        const loopDraw = (now: number) => {
            const ctx = canvasRef.current?.getContext('2d');
            if (ctx) {
                ctx.clearRect(0, 0, STAGE_W, STAGE_H);
                ctx.imageSmoothingEnabled = false;
                const t = now - startRef.current;
                // 바닥 그림자
                ctx.fillStyle = 'rgba(0,0,0,0.28)';
                ctx.beginPath();
                ctx.ellipse(CASTER.x, CASTER.y + 52, 46, 11, 0, 0, Math.PI * 2);
                ctx.fill();
                // 허수아비
                const hitAt = startRef.current + impactMs;
                const flash = now >= hitAt && now < hitAt + 160;
                DUMMIES[shape].forEach(([ox, oy]) => {
                    const dx = TARGET.x + ox;
                    const dy = TARGET.y + oy;
                    ctx.fillStyle = 'rgba(0,0,0,0.25)';
                    ctx.beginPath();
                    ctx.ellipse(dx, dy + 50, 24, 7, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = flash ? '#fecaca' : '#7c4a2d';
                    ctx.fillRect(dx - 5, dy - 14, 10, 62);
                    ctx.fillRect(dx - 24, dy - 2, 48, 8);
                    ctx.fillStyle = flash ? '#ffffff' : '#d9a066';
                    ctx.beginPath();
                    ctx.arc(dx, dy - 26, 15, 0, Math.PI * 2);
                    ctx.fill();
                });
                // 시전자 (통합 프레임을 재생하는 동안은 그림 안에 있으므로 그리지 않는다)
                const shown: CustomPose = { ...getLpcActionPose(spriteUrl), ...entity?.customPose };
                const attack = {
                    start: startRef.current,
                    angle: 0,
                    ranged: false,
                    ms: motionMs,
                    ...(weapon && !combined ? { style: heldMotionOf(weapon), weapon } : {}),
                    ...(castPose && !combined ? { castPose, castFrames: casterPoseFrames } : {})
                };
                const p = poseFrameOf(spriteUrl, now, attack as any, undefined, shown);
                const art = p && getStageArt(p.url);
                const combinedPlaying = combinedAtCaster && now >= startRef.current + hitDelay && now < startRef.current + hitDelay + fxMs + 60;
                if (combinedPlaying) {
                    // 통합 프레임이 시전자 자리에서 재생 중
                } else if (p && art) {
                    const pw = art.width / p.count;
                    const dw = 230;
                    const dh = (dw * art.height) / pw;
                    ctx.save();
                    ctx.translate(CASTER.x, 0);
                    if (p.flip) ctx.scale(-1, 1);
                    ctx.drawImage(art, p.frame * pw, 0, pw, art.height, -dw / 2, CASTER.y + 56 - dh, dw, dh);
                    ctx.restore();
                } else {
                    const walk = getStageArt(spriteUrl);
                    if (walk) ctx.drawImage(walk, walk.width / 3, walk.height / 2, walk.width / 3, walk.height / 4, CASTER.x - 56, CASTER.y - 56, 112, 112);
                }
                // 타임라인
                const a = combined ? (t - hitDelay) / Math.max(1, fxMs) : t / motionMs;
                const idx = a >= 0 && a < 1 ? Math.min(poseFrames - 1, Math.floor(a * poseFrames)) : -1;
                if (idx !== lastFrame) {
                    lastFrame = idx;
                    setFrameNow(idx);
                }
                if (playheadRef.current) {
                    const total = Math.max(motionMs, hitDelay + fxMs, impactMs + 200);
                    playheadRef.current.style.left = `${Math.max(0, Math.min(1, t / total)) * 100}%`;
                }
            }
            raf = requestAnimationFrame(loopDraw);
        };
        raf = requestAnimationFrame(loopDraw);
        return () => cancelAnimationFrame(raf);
    }, [spriteUrl, castPose, poseFrames, casterPoseFrames, combined, combinedAtCaster, entity, shape, motionMs, hitDelay, fxMs, impactMs]);

    const timelineTotal = Math.max(motionMs, hitDelay + fxMs, impactMs + 200);
    const hitPct = Math.min(100, (hitDelay / timelineTotal) * 100);
    const fxPct = Math.min(100 - hitPct, (fxMs / timelineTotal) * 100);
    const impactPct = Math.min(99, (impactMs / timelineTotal) * 100);

    return (
        <div className="bg-[#070b16]/75 border border-cyan-500/30 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-sm font-black text-cyan-300">🎬 [{skillName}] 시전 동작 + 프레임 이펙트 합쳐 보기</span>
                <span className="text-xs text-slate-400">전투(BG3)와 같은 계산으로 보여 줍니다.</span>
            </div>

            {/* 무대 */}
            <div className="overflow-x-auto custom-scrollbar">
                <div className="relative mx-auto rounded-xl overflow-hidden border border-white/10" style={{ width: STAGE_W, height: STAGE_H, background: 'linear-gradient(#10182e, #1b2640 62%, #2a2f3a 62%, #232733)' }}>
                    <canvas ref={canvasRef} width={STAGE_W} height={STAGE_H} className="absolute inset-0" />
                    {playAnim && placement && fxOn && (
                        <FrameEffectLayer
                            key={runId}
                            anim={playAnim}
                            placement={placement}
                            fallback={TARGET}
                            boxSize={Math.round(BOX_BY_SHAPE[shape] * STAGE_SCALE)}
                            done={fxDone}
                            onComplete={() => setFxDone(true)}
                        />
                    )}
                    {!hasFx && (
                        <div className="absolute left-2 bottom-2 text-xs font-bold text-amber-200 bg-black/50 rounded-md px-2 py-1">
                            이 스킬은 프레임 이펙트가 꺼져 있거나 없어 동작만 보입니다.
                        </div>
                    )}
                </div>
            </div>

            {/* 타임라인 */}
            <div className="space-y-1">
                <div className="flex gap-1">
                    {Array.from({ length: poseFrames }, (_, i) => (
                        <div
                            key={i}
                            className={`flex-1 text-center text-xs font-black rounded-md py-1 border ${
                                i + 1 === hitFrame && hasFx ? 'border-amber-300' : 'border-white/10'
                            } ${frameNow === i ? 'bg-fuchsia-600 text-white' : 'bg-[#0c1324] text-slate-400'}`}
                        >
                            {i + 1}칸{i + 1 === hitFrame && hasFx ? ' ⚡' : ''}
                        </div>
                    ))}
                </div>
                <div className="relative h-4 rounded-md bg-[#0c1324] border border-white/10 overflow-hidden">
                    <div className="absolute top-0 bottom-0 bg-fuchsia-500/30" style={{ left: 0, width: `${Math.min(100, (motionMs / timelineTotal) * 100)}%` }} />
                    {hasFx && <div className="absolute top-0 bottom-0 bg-cyan-400/50" style={{ left: `${hitPct}%`, width: `${fxPct}%` }} />}
                    {hasFx && <div className="absolute top-0 bottom-0 w-0.5 bg-rose-400" style={{ left: `${impactPct}%` }} title="데미지 시점" />}
                    <div ref={playheadRef} className="absolute top-0 bottom-0 w-0.5 bg-white" style={{ left: 0 }} />
                </div>
                <div className="flex justify-between text-[11px] text-slate-500 font-bold flex-wrap gap-x-3">
                    <span>보라: 시전 동작 {Math.round(motionMs)}ms</span>
                    {hasFx && <span>하늘색: 이펙트 {Math.round(hitDelay)}ms 뒤 시작 · {Math.round(fxMs)}ms</span>}
                    {hasFx && <span className="text-rose-300">빨강: 💥 데미지 {Math.round(impactMs)}ms</span>}
                </div>
            </div>

            {/* 재생 조절 */}
            <div className="flex items-center gap-2 flex-wrap">
                <button type="button" onClick={play} className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-black flex items-center gap-1.5">
                    <Play size={12} /> 다시 재생
                </button>
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
                    <input type="checkbox" checked={loop} onChange={e => setLoop(e.target.checked)} /> 반복
                </label>
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
                    <input type="checkbox" checked={slow} onChange={e => setSlow(e.target.checked)} /> 0.5배속
                </label>
                <span className="text-xs font-bold text-slate-400 ml-2">범위:</span>
                {([['single', '단일'], ['circle', '원형'], ['cone', '부채꼴']] as Array<[Shape, string]>).map(([id, label]) => (
                    <button
                        key={id}
                        type="button"
                        onClick={() => setShape(id)}
                        className={`px-2.5 py-1 rounded-md text-xs font-bold border ${shape === id ? 'bg-cyan-900 border-cyan-400 text-cyan-100' : 'bg-[#0c1324] border-white/10 text-slate-400'}`}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {/* 연출 배치 설정 */}
            {hasFx ? (
                <div className="space-y-3 border-t border-white/10 pt-3">
                    <label className={`flex items-start gap-2 rounded-lg border px-3 py-2 cursor-pointer ${combined ? 'border-emerald-300/60 bg-emerald-900/20' : 'border-white/10 bg-[#0c1324]'}`}>
                        <input
                            type="checkbox"
                            className="mt-0.5"
                            checked={combined}
                            disabled={disabled}
                            onChange={e => onChangePlacement({ combined: e.target.checked, anchor: undefined })}
                        />
                        <span>
                            <span className="text-xs font-black text-slate-100 block">🧩 통합 프레임 (시전 동작 + 이펙트를 한 그림으로)</span>
                            <span className="text-[10px] text-slate-400 leading-snug block mt-0.5">
                                프레임 그림 한 장에 시전자 모습과 이펙트가 같이 그려져 있을 때 켭니다. 기본은 시전자 자리에서 재생하며 그동안 시전자는 숨고, 대상이 왼쪽이면 그림이 좌우로 뒤집힙니다. 아래에서 대상 위·날아감·뻗음으로 재생 위치를 바꿀 수도 있고, 안 쓰려면 체크를 끄면 됩니다. 타격 칸은 그림 안의 프레임 번호로 정합니다.
                            </span>
                        </span>
                    </label>

                    <div>
                        <span className="text-xs font-black text-slate-200 block mb-1.5">
                            {combined ? '통합 프레임을 재생할 위치' : '이펙트를 놓는 위치'}
                        </span>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                            {FX_ANCHOR_OPTIONS.map(o => (
                                <button
                                    key={o.id}
                                    type="button"
                                    disabled={disabled}
                                    onClick={() => onChangePlacement({ anchor: o.id })}
                                    className={`px-2 py-2 rounded-lg text-xs font-black border text-left disabled:opacity-50 ${
                                        anchor === o.id ? 'bg-cyan-900 border-cyan-400 text-cyan-100' : 'bg-[#0c1324] border-white/10 text-slate-300 hover:border-cyan-200/30'
                                    }`}
                                >
                                    <div>{combined && o.id === 'caster' ? '시전자 자리 (기본)' : o.label}</div>
                                    <div className="text-[10px] font-medium text-slate-400 mt-0.5 leading-snug">
                                        {combined && o.id === 'caster' ? '시전자가 숨고 그 자리에서 그림이 재생됩니다 (그림 안에 시전자가 있을 때)' : o.hint}
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div>
                        <span className="text-xs font-black text-slate-200 block mb-1.5">💥 데미지가 들어가는 시점</span>
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                            {DAMAGE_TIMING_OPTIONS.map(o => (
                                <button
                                    key={o.id}
                                    type="button"
                                    disabled={disabled}
                                    title={o.hint}
                                    onClick={() => onChangePlacement({ damageTiming: o.id })}
                                    className={`px-2 py-1.5 rounded-lg text-xs font-black border disabled:opacity-50 ${
                                        damageTiming === o.id ? 'bg-rose-900/70 border-rose-300 text-rose-100' : 'bg-[#0c1324] border-white/10 text-slate-300 hover:border-rose-200/30'
                                    }`}
                                >
                                    {o.label}
                                </button>
                            ))}
                        </div>
                        <p className="text-[10px] text-slate-500 mt-1 leading-snug">
                            {DAMAGE_TIMING_OPTIONS.find(o => o.id === damageTiming)?.hint}
                            {damageTiming === 'auto' && ` → 지금은 "${DAMAGE_TIMING_OPTIONS.find(o => o.id === resolveDamageTiming(combined ? { ...frameAnimation, anchor: 'caster' } : frameAnimation))?.label}"`}
                            {combined && (damageTiming === 'auto' || damageTiming === 'hit' || damageTiming === 'arrive') && ' (통합 프레임은 아래 타격 프레임에서 들어갑니다)'}
                        </p>
                    </div>

                    <div className="flex items-center gap-3 flex-wrap">
                        <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
                            {combined ? '타격 프레임' : '타격 칸'}
                            <select
                                value={typeof frameAnimation?.hitFrame === 'number' ? hitFrame : 0}
                                disabled={disabled}
                                onChange={e => onChangePlacement({ hitFrame: Number(e.target.value) || undefined })}
                                className="px-2 py-1 rounded-md bg-[#0c1324] border border-white/15 text-white text-xs"
                            >
                                <option value={0}>자동 ({combined ? autoCombinedHitFrame(poseFrames) : autoHitFrame(poseFrames)}{combined ? '번' : '칸'})</option>
                                {Array.from({ length: poseFrames }, (_, i) => (
                                    <option key={i} value={i + 1}>{i + 1}{combined ? '번' : '칸'} / {poseFrames}{combined ? '프레임' : '칸'}</option>
                                ))}
                            </select>
                        </label>
                        {(anchor === 'travel' || anchor === 'beam') && (
                            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
                                이펙트 그림이 처음 향한 방향
                                <select
                                    value={frameAnimation?.facingDeg || 0}
                                    disabled={disabled}
                                    onChange={e => onChangePlacement({ facingDeg: Number(e.target.value) })}
                                    className="px-2 py-1 rounded-md bg-[#0c1324] border border-white/15 text-white text-xs"
                                >
                                    {FX_FACING_OPTIONS.map(f => (
                                        <option key={f.deg} value={f.deg}>{f.label}</option>
                                    ))}
                                </select>
                            </label>
                        )}
                    </div>

                    <details className="text-xs text-slate-300">
                        <summary className="cursor-pointer font-black text-slate-200">고급: 타격 순간 미세조정</summary>
                        <div className="flex items-center gap-2 mt-2">
                            <input
                                type="range"
                                min={-300}
                                max={300}
                                step={10}
                                value={frameAnimation?.hitOffsetMs || 0}
                                disabled={disabled}
                                onChange={e => onChangePlacement({ hitOffsetMs: Number(e.target.value) })}
                                className="flex-1"
                            />
                            <span className="w-16 text-right font-mono">{(frameAnimation?.hitOffsetMs || 0) > 0 ? '+' : ''}{frameAnimation?.hitOffsetMs || 0}ms</span>
                            <button type="button" disabled={disabled} onClick={() => onChangePlacement({ hitOffsetMs: 0 })} className="px-2 py-1 rounded-md bg-[#16203a] text-slate-300 text-xs font-bold flex items-center gap-1 disabled:opacity-50">
                                <RotateCcw size={11} /> 0
                            </button>
                        </div>
                        <p className="text-slate-500 mt-1.5 leading-relaxed">
                            이펙트 그림 앞쪽에 빈 프레임이 있으면 + 방향으로 늦추고, 너무 늦게 터지면 − 방향으로 당기세요. 설정은 위 무대와 전투에 똑같이 적용됩니다.
                        </p>
                    </details>

                    {!castPose && !combined && (
                        <p className="text-[11px] text-slate-500 leading-relaxed">
                            시전 동작을 올리지 않은 스킬은 든 무기의 기본 공격 동작(4칸)에 맞춰 이펙트가 시작됩니다.
                        </p>
                    )}
                </div>
            ) : (
                <p className="text-xs text-slate-500 leading-relaxed border-t border-white/10 pt-3">
                    위치와 타격 칸은 프레임 이펙트가 있는 스킬에서 정할 수 있습니다. [프레임 이펙트] 탭에서 이펙트를 먼저 만들어 켜 주세요.
                </p>
            )}
        </div>
    );
};

export default SkillPerformanceStage;
