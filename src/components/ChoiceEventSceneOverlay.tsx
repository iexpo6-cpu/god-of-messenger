/**
 * 선택형 이벤트 연출 — 선택 창(ChoiceEventModal)이 뜨기 전에, 이벤트에 얽힌 인물이 화면 아래 무대로
 * 걸어 들어와 대사를 주고받는다. 학교·기지 캔버스가 이미 직접 연출(보류)한 이벤트는 건드리지 않는다.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Character } from '../types';
import { getHeldChoiceEventId, holdChoiceEvent, releaseChoiceEvent } from '../services/choiceEventGate';
import { buildChoiceEventSceneScript, EventSceneScript } from '../services/choiceEventScenes';
import { DIRECTION_ROW_MAP, loadRpgSpriteImage, resolveEntityRpgSprite, SpriteDirection } from '../services/rpgSpriteManifest';

const WALK_MS = 1100;

const SpriteWalker: React.FC<{ url: string; dir: SpriteDirection; walking: boolean; size?: number }> = ({ url, dir, walking, size = 72 }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [img, setImg] = useState<HTMLImageElement | null>(null);
    useEffect(() => {
        let alive = true;
        if (url) loadRpgSpriteImage(url).then(i => alive && setImg(i));
        return () => {
            alive = false;
        };
    }, [url]);
    useEffect(() => {
        const frames = [0, 1, 2, 1];
        let tick = 0;
        const draw = () => {
            const canvas = canvasRef.current;
            const ctx = canvas?.getContext('2d');
            if (!canvas || !ctx) return;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.imageSmoothingEnabled = false;
            if (!img || !img.naturalWidth) return;
            const fw = img.naturalWidth / 3;
            const fh = img.naturalHeight / 4;
            const col = walking ? frames[tick % frames.length] : 1;
            ctx.drawImage(img, col * fw, (DIRECTION_ROW_MAP[dir] ?? 0) * fh, fw, fh, 0, 0, canvas.width, canvas.height);
        };
        draw();
        if (!walking) return;
        const t = window.setInterval(() => {
            tick++;
            draw();
        }, 150);
        return () => window.clearInterval(t);
    }, [img, dir, walking]);
    return <canvas ref={canvasRef} width={size} height={size} style={{ width: size, height: size, imageRendering: 'pixelated' }} />;
};

interface Props {
    character: Character;
    /** 전투 중 등에는 연출하지 않고 선택 창을 그대로 띄운다 */
    enabled: boolean;
}

const ChoiceEventSceneOverlay: React.FC<Props> = ({ character, enabled }) => {
    const ev = character?.pendingChoiceEvent;
    const [script, setScript] = useState<EventSceneScript | null>(null);
    const [arrived, setArrived] = useState(false);
    const [lineIdx, setLineIdx] = useState(0);
    const playedRef = useRef<Set<string>>(new Set());
    const scriptRef = useRef<EventSceneScript | null>(null);
    scriptRef.current = script;

    const end = useCallback(() => {
        const sc = scriptRef.current;
        setScript(null);
        setArrived(false);
        setLineIdx(0);
        if (sc && getHeldChoiceEventId() === sc.eventId) releaseChoiceEvent();
    }, []);

    // 새 이벤트가 생기면 (다른 캔버스가 이미 보류하지 않았을 때) 연출 시작
    useEffect(() => {
        if (!ev?.id || !enabled || scriptRef.current) return;
        if (playedRef.current.has(ev.id)) return;
        if (getHeldChoiceEventId()) return; // 학교·기지 캔버스가 직접 연출 중
        playedRef.current.add(ev.id);
        const sc = buildChoiceEventSceneScript(character, ev as any);
        if (!sc) return;
        holdChoiceEvent(ev.id, 'overlay');
        setLineIdx(0);
        setArrived(false);
        setScript(sc);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ev?.id, enabled]);

    // 이벤트가 사라지거나 바뀌면(다른 곳에서 해결) 연출도 끝
    useEffect(() => {
        if (script && ev?.id !== script.eventId) end();
    }, [ev?.id, script, end]);
    useEffect(() => () => {
        if (scriptRef.current && getHeldChoiceEventId() === scriptRef.current.eventId) releaseChoiceEvent();
    }, []);

    // 걸어 들어오기 → 대화
    useEffect(() => {
        if (!script) return;
        const t1 = window.setTimeout(() => setArrived(true), 30);
        return () => window.clearTimeout(t1);
    }, [script]);
    const [talking, setTalking] = useState(false);
    useEffect(() => {
        if (!arrived) {
            setTalking(false);
            return;
        }
        const t = window.setTimeout(() => setTalking(true), WALK_MS);
        return () => window.clearTimeout(t);
    }, [arrived]);

    const advance = useCallback(() => {
        const sc = scriptRef.current;
        if (!sc) return;
        if (!talking) {
            setTalking(true);
            return;
        }
        if (lineIdx >= sc.lines.length - 1) end();
        else setLineIdx(i => i + 1);
    }, [talking, lineIdx, end]);

    useEffect(() => {
        if (!script) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === ' ' || e.key === 'Enter' || e.key === 'e' || e.key === 'E') {
                e.preventDefault();
                e.stopPropagation();
                advance();
            } else if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                end();
            }
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [script, advance, end]);

    const loc = character?.currentLocation;
    const playerUrl = useMemo(
        () => (script ? resolveEntityRpgSprite(character as any, loc?.region, loc?.nation).url : ''),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [script, character?.rpgSpriteKey, character?.customSpriteUrl, character?.lpcAppearance, loc?.region, loc?.nation]
    );
    const actorUrls = useMemo(
        () => (script ? script.actors.map(a => resolveEntityRpgSprite(a.sprite as any, loc?.region, loc?.nation).url) : []),
        [script, loc?.region, loc?.nation]
    );

    if (!script) return null;

    const line = talking ? script.lines[lineIdx] : null;
    const speakerKey = line?.speaker;
    const speakerName =
        speakerKey === 'narrator' || !speakerKey
            ? ''
            : speakerKey === 'player'
            ? character.name
            : script.actors.find(a => a.key === speakerKey)?.name || '';
    const isLast = lineIdx >= script.lines.length - 1;
    const targets = script.actors.length > 1 ? ['56%', '72%'] : ['62%'];

    return (
        <div
            // 선택 창(ChoiceEventModal)과 같은 층
            className="fixed inset-0 z-[1000] select-none"
            onClick={advance}
            role="dialog"
            aria-label={`이벤트 연출: ${script.title}`}
        >
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-slate-950/30 to-slate-950/90" />

            {/* 제목 */}
            <div className="absolute left-1/2 -translate-x-1/2 bottom-[250px] sm:bottom-[262px] px-3 py-1 rounded-full bg-amber-950/90 border border-amber-500/70 text-amber-200 text-[11px] sm:text-xs font-black shadow-xl whitespace-nowrap max-w-[90vw] truncate">
                {script.emoji} {script.title || '사건 발생'}
            </div>

            {/* 무대: 플레이어(왼쪽) + 인물들(오른쪽에서 걸어 들어옴) */}
            <div className="absolute left-0 right-0 bottom-[150px] h-[88px] pointer-events-none">
                <div className="absolute bottom-0 h-3 left-[8%] right-[8%] rounded-full bg-black/40 blur-sm" />
                <div className="absolute bottom-1 -translate-x-1/2 flex flex-col items-center" style={{ left: '28%' }}>
                    <SpriteWalker url={playerUrl} dir="right" walking={false} />
                    <span className="mt-0.5 px-1.5 rounded bg-sky-900/90 border border-sky-500/60 text-[9px] font-bold text-sky-100">{character.name}</span>
                </div>
                {script.actors.map((a, i) => {
                    const speaking = talking && speakerKey === a.key;
                    return (
                        <div
                            key={a.key}
                            className="absolute bottom-1 -translate-x-1/2 flex flex-col items-center"
                            style={{
                                left: arrived ? targets[i] || '80%' : `${112 + i * 10}%`,
                                transition: `left ${WALK_MS}ms linear`,
                            }}
                        >
                            {speaking && (
                                <span className="absolute -top-5 text-base animate-bounce" aria-hidden>
                                    💬
                                </span>
                            )}
                            <div className={speaking ? 'scale-110 transition-transform' : 'transition-transform'}>
                                <SpriteWalker url={actorUrls[i]} dir="left" walking={!talking} />
                            </div>
                            <span
                                className={`mt-0.5 px-1.5 rounded border text-[9px] font-bold ${
                                    speaking ? 'bg-amber-600 border-amber-300 text-slate-950' : 'bg-slate-900/90 border-slate-600 text-slate-200'
                                }`}
                            >
                                {a.name}
                            </span>
                        </div>
                    );
                })}
            </div>

            {/* 대화창 */}
            <div className="absolute left-1/2 -translate-x-1/2 bottom-4 w-[94%] max-w-2xl">
                <button
                    type="button"
                    onClick={e => {
                        e.stopPropagation();
                        end();
                    }}
                    className="absolute -top-8 right-0 px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-600 text-[11px] font-bold text-slate-200"
                >
                    건너뛰기 ⏭
                </button>
                <div className="min-h-[116px] rounded-2xl bg-slate-950/95 border-2 border-amber-500/60 shadow-2xl px-4 py-3 cursor-pointer">
                    {line ? (
                        <>
                            {speakerName && <div className="text-xs font-black text-amber-300 mb-1">{speakerName}</div>}
                            <p className={`text-sm leading-relaxed ${speakerName ? 'text-slate-100' : 'text-slate-300 italic'}`}>{line.text}</p>
                            <div className="mt-2 text-right text-[10px] font-bold text-amber-400/90 animate-pulse">
                                ▼ {isLast ? '선택하기' : '다음'} (탭 / Space)
                            </div>
                        </>
                    ) : (
                        <p className="text-sm text-slate-300 italic">
                            {script.emoji} 누군가 다가온다… <span className="text-[10px] text-slate-500">(탭하면 바로 대화)</span>
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ChoiceEventSceneOverlay;
