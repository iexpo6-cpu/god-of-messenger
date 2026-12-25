/**
 * 교내 돌발 사건 장면 틀. 발생 장면 → 선택 → (조작) → 결과 장면 → 결과 글.
 * 장면은 눌러서 넘기고, 조작은 '자동 판정'으로 넘길 수 있다(이때는 능력치 확률로 정한다).
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Character } from '../../../types';
import { resolveEntityRpgSprite } from '../../../services/rpgSpriteManifest';
import { getIncidentCheckChance, SENIOR, SchoolIncident, SchoolIncidentResult } from '../../../services/schoolIncidentService';
import { clamp01, drawStageBackdrop, useStageLoop } from '../../../utils/stageCanvasKit';
import type { IncidentActors, IncidentGame, IncidentScript } from './types';

interface Props {
    character: Character;
    incident: SchoolIncident;
    script: IncidentScript;
    /** 선택을 확정한다. passed를 주면 그 성공·실패를 쓰고, 없으면 확률로 판정한다 */
    onResolve: (optionIdx: number, passed?: boolean) => SchoolIncidentResult;
    /** 실제 전투를 시작한다. 없으면(전투를 열 수 없는 화면) 자동 판정 */
    onFight?: (optionIdx: number) => void;
    /** 전투를 마치고 돌아온 경우: 바로 결과 장면부터 */
    resume?: { option: number; passed: boolean };
    guest?: { name: string; gender: string; age: string; race: string };
    onClose: () => void;
}

type Phase = 'intro' | 'choice' | 'fight' | 'ready' | 'play' | 'outcome' | 'report';

/** 세계 좌표를 이 배율로 줄여 무대를 넓게 쓴다 */
const ZOOM = 0.82;

const READY_MS = 1500;
const RUN_KEYS: Record<string, 'L' | 'R'> = { ArrowLeft: 'L', a: 'L', A: 'L', ArrowRight: 'R', d: 'R', D: 'R' };

const statOf = (tag?: string) => tag?.match(/^(STR|INT|WIS|AGI|DEF) 판정$/)?.[1]?.toLowerCase() as any;
/** 0→1→0 왕복 */
const sweepAt = (ms: number, sweepMs: number) => { const p = (ms / sweepMs) % 2; return p <= 1 ? p : 2 - p; };

const IncidentStage: React.FC<Props> = ({ character, incident, script, onResolve, onFight, resume, guest, onClose }) => {
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [phase, setPhase] = useState<Phase>(resume ? 'outcome' : 'intro');
    const [line, setLine] = useState(0);
    const [option, setOption] = useState(resume ? resume.option : -1);
    const [tries, setTries] = useState<boolean[]>([]);
    const triesRef = useRef<boolean[]>([]);
    const sweepStartRef = useRef(0);
    const [presses, setPresses] = useState(0);
    const [result, setResult] = useState<SchoolIncidentResult | null>(null);
    const [passed, setPassed] = useState(!!resume?.passed);
    const phaseStartRef = useRef(0);
    const pressesRef = useRef(0);
    const lastSideRef = useRef<'L' | 'R' | null>(null);
    const resolvedRef = useRef(false);
    // 캠퍼스가 다시 그려질 때마다 새 함수가 와도 장면의 시간 재기가 처음부터 돌지 않게 ref로 부른다
    const resolveRef = useRef(onResolve);
    resolveRef.current = onResolve;

    // 장면 중에 캐릭터 정보가 바뀌어도 처음 모습 그대로 이어 간다
    const [actors] = useState<IncidentActors>(() => {
        const at = character.currentLocation;
        const url = (who: any) => resolveEntityRpgSprite(who, at?.region, at?.nation).url;
        const mates = (character.schoolData?.classmates || []).filter(m => m?.name);
        const mate = mates.find(m => m.id === incident.mateId);
        const teacher = character.schoolData?.homeroomTeacher;
        const extra = (name: string, age: string) => ({ name, url: url({ name, gender: 'male', age, race: '인간' }) });
        return {
            player: { name: character.name, url: url(character) },
            mate: { name: incident.mateName, url: url(mate || { name: incident.mateName, gender: 'male', age: '12세', race: '인간' }) },
            teacher: teacher ? { name: teacher.name, url: url(teacher) } : extra('담임', '35세'),
            senior: { name: SENIOR.name, url: url(SENIOR) },
            others: mates.filter(m => m !== mate).slice(0, 3).map(m => ({ name: m.name, url: url(m) })),
            monster: incident.monster,
            guest: guest ? { name: guest.name, url: url(guest) } : undefined,
        };
    });
    const [lines] = useState(() => [
        { speaker: undefined as string | undefined, text: incident.text },
        ...incident.scene.lines.map(l => ({ speaker: l.speaker === 'player' ? character.name : incident.scene.actors.find(a => a.key === l.speaker)?.name, text: l.text })),
    ]);

    const game: IncidentGame | undefined = option >= 0 ? script.games?.[option] : undefined;
    const stat = option >= 0 ? statOf(incident.options[option]?.tag) : undefined;
    const chance = stat ? getIncidentCheckChance(character, stat) : 0.5;
    const goal = game?.kind === 'mash' ? game.goal(chance) : game?.need ?? 1;
    const zone = game?.kind === 'timing' ? game.zone(chance) : 0;

    const go = useCallback((next: Phase) => {
        phaseStartRef.current = 0;
        setPhase(next);
    }, []);

    const finish = useCallback((idx: number, forced?: boolean) => {
        if (resolvedRef.current) return;
        resolvedRef.current = true;
        const res = resolveRef.current(idx, forced);
        setResult(res);
        // 자동 판정은 결과 글로 성공·실패를 알아낸다
        setPassed(forced ?? res.passed);
        go('outcome');
    }, [go]);

    const choose = (idx: number) => {
        setOption(idx);
        if (script.games?.[idx]) go('ready');
        else if (script.fights?.includes(idx) && onFight) go('fight');
        else finish(idx);
    };

    // 전투에서 돌아왔으면 그 승패로 바로 확정한다
    useEffect(() => {
        if (!resume || resolvedRef.current) return;
        resolvedRef.current = true;
        setResult(onResolve(resume.option, resume.passed));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const press = useCallback((side?: 'L' | 'R') => {
        if (game?.kind === 'timing') {
            const last = sweepStartRef.current;
            if (triesRef.current.length >= game.rounds) return;
            const hit = Math.abs(sweepAt(performance.now() - last, game.sweepMs) - 0.5) <= zone / 2;
            triesRef.current = [...triesRef.current, hit];
            setTries(triesRef.current);
            pressesRef.current = triesRef.current.filter(Boolean).length;
            setPresses(pressesRef.current);
            return;
        }
        // 같은 방향키를 연달아 누르면 세지 않는다 (좌우 번갈아)
        if (side && side === lastSideRef.current) return;
        lastSideRef.current = side ?? null;
        pressesRef.current += 1;
        setPresses(pressesRef.current);
    }, [game, zone]);

    const advance = useCallback(() => {
        if (phase === 'intro') {
            if (line + 1 < lines.length) setLine(line + 1);
            else go('choice');
        } else if (phase === 'outcome') go('report');
    }, [phase, line, lines.length, go]);

    useEffect(() => {
        if (phase === 'ready') {
            const timer = window.setTimeout(() => go('play'), READY_MS);
            return () => window.clearTimeout(timer);
        }
        if (phase === 'play' && game) {
            sweepStartRef.current = performance.now();
            const limit = game.kind === 'mash' ? game.ms : game.rounds * game.sweepMs * 4;
            const timer = window.setTimeout(() => finish(option, pressesRef.current >= goal), limit);
            return () => window.clearTimeout(timer);
        }
        if (phase === 'outcome') {
            const timer = window.setTimeout(() => go('report'), script.outcomeMs);
            return () => window.clearTimeout(timer);
        }
    }, [phase, game, option, goal, finish, go, script.outcomeMs]);

    useEffect(() => {
        if (phase !== 'play' || !game) return;
        if (presses >= goal) finish(option, true);
        else if (game.kind === 'timing' && tries.length >= game.rounds) finish(option, false);
    }, [phase, game, presses, tries, goal, option, finish]);

    // 뒤에 있는 캠퍼스가 키를 같이 받지 않게 먼저 가로챈다
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            e.preventDefault();
            e.stopImmediatePropagation();
            if (e.repeat) return;
            if (phase === 'play') {
                if (e.key === ' ') press();
                else if (RUN_KEYS[e.key]) press(RUN_KEYS[e.key]);
            } else if (e.key === ' ' || e.key === 'Enter') advance();
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [phase, press, advance]);

    useStageLoop(boxRef, canvasRef, (ctx, view, now) => {
        if (!phaseStartRef.current) phaseStartRef.current = now;
        drawStageBackdrop(ctx, view, script.backdrop);
        if (script.night) {
            ctx.fillStyle = 'rgba(14, 24, 66, 0.45)';
            ctx.fillRect(-view.hw, view.top, view.hw * 2, 720 - view.top);
        }
        ctx.save();
        ctx.translate(0, 720);
        ctx.scale(ZOOM, ZOOM);
        ctx.translate(0, -720);
        script.draw(ctx, { ...view, hw: view.hw / ZOOM, top: 720 - (720 - view.top) / ZOOM }, {
            actors,
            now,
            t: now - phaseStartRef.current,
            phase: phase === 'ready' || phase === 'fight' ? 'choice' : phase === 'report' ? 'outcome' : phase,
            option,
            passed,
            progress: game ? clamp01(pressesRef.current / goal) : passed ? 1 : 0,
        });
        ctx.restore();
    });

    const box = 'absolute bottom-3 inset-x-3 mx-auto max-w-md rounded-2xl bg-[#0c1324]/95 border border-amber-500/60 p-4 space-y-2';

    return (
        <div className="fixed inset-0 z-[1000] bg-black select-none" onClick={advance} role="dialog" aria-label={incident.title}>
            <div ref={boxRef} className="absolute inset-x-0 top-0 bottom-44">
                <canvas ref={canvasRef} className="block w-full h-full" />
            </div>
            <div className="absolute top-3 inset-x-0 text-center pointer-events-none">
                <span className="inline-block px-4 py-1.5 rounded-full bg-black/70 border border-amber-500/50 text-sm font-black text-amber-200">
                    {incident.emoji} {incident.title}
                </span>
            </div>

            {phase === 'intro' && (
                <div className={`${box} text-center cursor-pointer`}>
                    {lines[line].speaker && <div className="text-xs font-black text-amber-400">{lines[line].speaker}</div>}
                    <div className="text-sm font-bold text-white">{lines[line].text}</div>
                    <div className="text-[10px] text-white/50">누르면 다음으로</div>
                </div>
            )}

            {phase === 'choice' && (
                <div className={box} onClick={e => e.stopPropagation()}>
                    {incident.options.map((opt, idx) => (
                        <button
                            key={idx}
                            type="button"
                            onClick={() => choose(idx)}
                            className="w-full text-left px-3 py-2.5 rounded-xl bg-[#070b16] hover:bg-[#16203a] border border-amber-200/15 hover:border-amber-500 text-sm font-bold text-slate-100 flex items-center justify-between gap-2"
                        >
                            <span>{opt.label}</span>
                            {(script.games?.[idx] || script.fights?.includes(idx) || opt.tag) && (
                                <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-black/40 text-amber-300">
                                    {script.games?.[idx] ? `직접 조작 · ${statOf(opt.tag)?.toUpperCase()}` : script.fights?.includes(idx) && onFight ? '⚔️ 실제 전투' : opt.tag}
                                </span>
                            )}
                        </button>
                    ))}
                </div>
            )}

            {phase === 'fight' && (
                <div className={`${box} text-center`} onClick={e => e.stopPropagation()}>
                    <div className="text-sm font-black text-rose-200">⚔️ {actors.monster ? `새끼 ${actors.monster.name}` : actors.senior.name} 전투</div>
                    <div className="flex gap-2">
                        <button type="button" onClick={() => onFight?.(option)} className="flex-1 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-base font-black">⚔️ 전투 시작</button>
                        <button type="button" onClick={() => finish(option)} className="px-3 rounded-xl border border-white/20 text-xs font-bold text-slate-300">자동 판정</button>
                    </div>
                </div>
            )}

            {(phase === 'ready' || phase === 'play') && game && (
                <div className={`${box} text-center`} onClick={e => e.stopPropagation()}>
                    <div className="text-sm font-black text-amber-200">{phase === 'ready' ? `준비… ${game.title}` : game.title}</div>
                    {game.kind === 'mash' ? (
                        <>
                            <div className="text-[11px] text-slate-300">←→(A·D)를 번갈아 누르거나 아래 버튼을 연타하세요</div>
                            <div className="h-3 rounded-full bg-black/60 overflow-hidden">
                                <div className="h-full bg-amber-400" style={{ width: `${clamp01(presses / goal) * 100}%` }} />
                            </div>
                            <div className="h-1 rounded-full bg-black/60 overflow-hidden">
                                {phase === 'play' && <div className="h-full bg-rose-400 origin-left" style={{ animation: `incident-timer ${game.ms}ms linear forwards` }} />}
                            </div>
                        </>
                    ) : (
                        <>
                            <div className="text-[11px] text-slate-300">표시가 초록 칸에 올 때 누르세요 (Space) · {game.rounds}번 중 {game.need}번</div>
                            <div className="relative h-5 rounded-full bg-black/60 overflow-hidden">
                                <div className="absolute inset-y-0 bg-emerald-500/60" style={{ left: `${(0.5 - zone / 2) * 100}%`, width: `${zone * 100}%` }} />
                                {phase === 'play' && <div className="absolute inset-y-0 w-1.5 -ml-[3px] bg-white" style={{ animation: `incident-sweep ${game.sweepMs}ms linear infinite alternate` }} />}
                            </div>
                            <div className="text-sm">{Array.from({ length: game.rounds }, (_, i) => (tries[i] === undefined ? '○' : tries[i] ? '✅' : '❌')).join(' ')}</div>
                        </>
                    )}
                    <style>{'@keyframes incident-timer { from { transform: scaleX(1) } to { transform: scaleX(0) } } @keyframes incident-sweep { from { left: 0% } to { left: 100% } }'}</style>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            disabled={phase !== 'play'}
                            onPointerDown={e => { e.preventDefault(); press(); }}
                            className="flex-1 py-3 rounded-xl bg-amber-500 disabled:opacity-40 text-slate-950 text-base font-black touch-none"
                        >
                            {game.button}
                        </button>
                        <button type="button" onClick={() => finish(option)} className="px-3 rounded-xl border border-white/20 text-xs font-bold text-slate-300">
                            자동 판정
                        </button>
                    </div>
                </div>
            )}

            {phase === 'report' && result && (
                <div className={box} onClick={e => e.stopPropagation()}>
                    <p className="text-sm text-slate-100 leading-relaxed">{result.resultText}</p>
                    {result.effectText && (
                        <div className={`px-3 py-2 rounded-xl border text-xs font-bold ${result.tone === 'negative' ? 'bg-rose-950/60 border-rose-500/40 text-rose-200' : result.tone === 'positive' ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200' : 'bg-black/40 border-amber-200/15 text-slate-200'}`}>
                            {result.effectText}
                        </div>
                    )}
                    {result.taskLogs.map((l, i) => <div key={i} className="text-[11px] font-bold text-amber-300">{l}</div>)}
                    <button type="button" onClick={onClose} className="w-full py-2.5 bg-amber-600 hover:bg-amber-500 text-slate-950 rounded-xl text-sm font-black">
                        확인
                    </button>
                </div>
            )}
        </div>
    );
};

export default IncidentStage;
