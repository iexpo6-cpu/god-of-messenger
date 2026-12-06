/**
 * 공용 이벤트 무대 — 화면 아래 무대에 플레이어가 서 있고, 이벤트 인물(또는 몬스터)이 오른쪽에서
 * 걸어 들어와 대사를 주고받는다. 대사가 끝나거나 건너뛰면 onDone을 부른다.
 * 선택형 이벤트·돌발 이벤트·이동 이벤트가 같은 모양으로 쓴다.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Character } from '../types';
import type { EventSceneScript } from '../services/choiceEventScenes';
import { DIRECTION_ROW_MAP, loadRpgSpriteImage, resolveEntityRpgSprite, SpriteDirection } from '../services/rpgSpriteManifest';

const WALK_MS = 1100;

export const SpriteWalker: React.FC<{ url: string; dir: SpriteDirection; walking: boolean; size?: number }> = ({ url, dir, walking, size = 72 }) => {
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

/** 스프라이트 시트가 없는 몬스터·결정체: 그림(또는 이모지)을 둥실거리게 */
const MonsterFigure: React.FC<{ image?: string; icon?: string; moving: boolean }> = ({ image, icon, moving }) => {
    const [broken, setBroken] = useState(false);
    const [loaded, setLoaded] = useState(false);
    // 묘비: 글꼴에 따라 🪦가 안 나오는 경우가 있어 CSS로 그린다
    if (icon === '🪦') {
        return (
            <div className="w-[76px] h-[76px] flex items-end justify-center">
                <div className="relative w-[44px] h-[58px] rounded-t-[22px] bg-gradient-to-b from-slate-300 to-slate-500 border-2 border-slate-600 shadow-[0_0_14px_rgba(148,163,184,0.5)] flex items-start justify-center pt-2">
                    <span className="text-slate-700 text-lg font-black leading-none">✝</span>
                    <span className="absolute bottom-1 left-1.5 right-1.5 h-[3px] rounded bg-slate-600/60" />
                </div>
            </div>
        );
    }
    const showImage = !!image && !broken;
    return (
        <div
            className={`relative w-[76px] h-[76px] flex items-end justify-center ${moving ? 'animate-bounce' : ''}`}
            style={moving ? { animationDuration: '0.6s' } : undefined}
        >
            {showImage && (
                <img
                    src={image}
                    alt=""
                    onLoad={() => setLoaded(true)}
                    onError={() => setBroken(true)}
                    className={`max-w-full max-h-full object-contain drop-shadow-[0_0_10px_rgba(244,63,94,0.55)] ${loaded ? '' : 'opacity-0 absolute'}`}
                    draggable={false}
                />
            )}
            {/* 그림이 없거나 아직 불러오는 중이면 이모지로 */}
            {(!showImage || !loaded) && <span className="text-5xl leading-none drop-shadow-[0_0_10px_rgba(244,63,94,0.6)]">{icon || '👹'}</span>}
        </div>
    );
};

interface Props {
    script: EventSceneScript;
    character: Character;
    onDone: () => void;
    /** 마지막 대사에서 보이는 안내 (기본: 선택하기) */
    finishLabel?: string;
    /** 인물이 걸어오는 동안 보이는 안내 (기본: 누군가 다가온다…) */
    approachText?: string;
}

const EventSceneStage: React.FC<Props> = ({ script, character, onDone, finishLabel = '선택하기', approachText = '누군가 다가온다…' }) => {
    const [arrived, setArrived] = useState(false);
    const [talking, setTalking] = useState(false);
    const [lineIdx, setLineIdx] = useState(0);
    const doneRef = useRef(false);
    const finish = useCallback(() => {
        if (doneRef.current) return;
        doneRef.current = true;
        onDone();
    }, [onDone]);

    useEffect(() => {
        const t = window.setTimeout(() => setArrived(true), 30);
        return () => window.clearTimeout(t);
    }, []);
    useEffect(() => {
        if (!arrived) return;
        const t = window.setTimeout(() => setTalking(true), WALK_MS);
        return () => window.clearTimeout(t);
    }, [arrived]);

    const advance = useCallback(() => {
        if (!talking) {
            setTalking(true);
            return;
        }
        if (lineIdx >= script.lines.length - 1) finish();
        else setLineIdx(i => i + 1);
    }, [talking, lineIdx, script.lines.length, finish]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === ' ' || e.key === 'Enter' || e.key === 'e' || e.key === 'E') {
                e.preventDefault();
                e.stopPropagation();
                advance();
            } else if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                finish();
            }
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [advance, finish]);

    const loc = character?.currentLocation;
    const playerUrl = useMemo(
        () => resolveEntityRpgSprite(character as any, loc?.region, loc?.nation).url,
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [character?.rpgSpriteKey, character?.customSpriteUrl, character?.lpcAppearance, loc?.region, loc?.nation]
    );
    const actorUrls = useMemo(
        () => script.actors.map(a => (a.monster ? '' : resolveEntityRpgSprite(a.sprite as any, loc?.region, loc?.nation).url)),
        [script, loc?.region, loc?.nation]
    );

    const line = talking ? script.lines[lineIdx] : null;
    const speakerKey = line?.speaker;
    const speakerName =
        speakerKey === 'narrator' || !speakerKey
            ? ''
            : speakerKey === 'player'
            ? character.name
            : script.actors.find(a => a.key === speakerKey)?.name || '';
    const isLast = lineIdx >= script.lines.length - 1;
    const targets = script.actors.length > 2 ? ['54%', '67%', '80%'] : script.actors.length > 1 ? ['56%', '72%'] : ['62%'];

    return (
        <div className="fixed inset-0 z-[1000] select-none" onClick={advance} role="dialog" aria-label={`이벤트 연출: ${script.title}`}>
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
                                left: arrived ? targets[i] || '84%' : `${112 + i * 10}%`,
                                transition: `left ${WALK_MS}ms linear`,
                            }}
                        >
                            {speaking && (
                                <span className="absolute -top-5 text-base animate-bounce" aria-hidden>
                                    💬
                                </span>
                            )}
                            <div
                                className={`${speaking ? 'scale-110 ' : ''}transition-transform`}
                                style={a.ghost ? { opacity: 0.55, filter: 'drop-shadow(0 0 8px rgba(186,230,253,0.9))' } : undefined}
                            >
                                {a.monster ? (
                                    <MonsterFigure image={a.monster.image} icon={a.monster.icon} moving={!talking} />
                                ) : (
                                    <SpriteWalker url={actorUrls[i]} dir="left" walking={!talking} />
                                )}
                            </div>
                            <span
                                className={`mt-0.5 px-1.5 rounded border text-[9px] font-bold max-w-[110px] truncate ${
                                    speaking
                                        ? 'bg-amber-600 border-amber-300 text-slate-950'
                                        : a.monster && a.monster.icon !== '🪦'
                                        ? 'bg-rose-950/90 border-rose-600 text-rose-100'
                                        : 'bg-slate-900/90 border-slate-600 text-slate-200'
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
                        finish();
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
                                ▼ {isLast ? finishLabel : '다음'} (탭 / Space)
                            </div>
                        </>
                    ) : (
                        <p className="text-sm text-slate-300 italic">
                            {script.emoji} {approachText} <span className="text-[10px] text-slate-500">(탭하면 바로 대화)</span>
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
};

/** 무대를 먼저 보여 주고, 끝나면 children(원래 창)을 보여 준다. 대본은 처음 한 번만 만든다. */
export const SceneIntroGate: React.FC<{
    build: () => EventSceneScript | null;
    character: Character;
    finishLabel?: string;
    approachText?: string;
    children: React.ReactNode;
}> = ({ build, character, finishLabel, approachText, children }) => {
    const [script] = useState(build);
    const [done, setDone] = useState(false);
    const finish = useCallback(() => setDone(true), []);
    if (script && !done) {
        return <EventSceneStage script={script} character={character} onDone={finish} finishLabel={finishLabel} approachText={approachText} />;
    }
    return <>{children}</>;
};

export default EventSceneStage;
