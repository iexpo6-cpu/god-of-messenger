/**
 * 공용 이벤트 무대 — 화면 아래 무대에 플레이어가 서 있고, 이벤트 인물(또는 몬스터)이 오른쪽에서
 * 걸어 들어와 대사를 주고받는다. 대사가 끝나거나 건너뛰면 onDone을 부른다.
 * 선택형 이벤트·돌발 이벤트·이동 이벤트가 같은 모양으로 쓴다.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Character } from '../types';
import type { EventSceneScript, StageCard, StageFx } from '../services/choiceEventScenes';
import { DIRECTION_ROW_MAP, loadRpgSpriteImage, resolveEntityRpgSprite, SpriteDirection } from '../services/rpgSpriteManifest';
import { getScenePrefs, isSceneAllowed, recordSceneToAlbum } from '../services/scenePreferences';
import ElementaryBackdrop from './ElementaryBackdrop';
import MercenaryBackdrop, { MercBackdropVariant } from './MercenaryBackdrop';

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
                <div className="relative w-[44px] h-[58px] rounded-t-[22px] bg-gradient-to-b from-slate-300 to-slate-500 border-2 border-amber-200/25 shadow-[0_0_14px_rgba(148,163,184,0.5)] flex items-start justify-center pt-2">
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

const FX_CSS = `
@keyframes stfx-fall { 0% { transform: translateY(-10vh) rotate(0deg); opacity: 0 } 10% { opacity: 1 } 100% { transform: translateY(105vh) rotate(360deg); opacity: 0.2 } }
@keyframes stfx-rise { 0% { transform: translateY(0) scale(0.6); opacity: 0 } 15% { opacity: 1 } 100% { transform: translateY(-260px) scale(1.2); opacity: 0 } }
@keyframes stfx-beam { 0% { opacity: 0; transform: scaleX(0.2) } 30% { opacity: 1; transform: scaleX(1) } 100% { opacity: 0.75; transform: scaleX(1) } }
@keyframes stfx-flash { 0% { opacity: 0 } 20% { opacity: 1 } 100% { opacity: 0 } }
@keyframes stfx-shake { 0%,100% { transform: translate(0,0) } 20% { transform: translate(-6px,3px) } 40% { transform: translate(5px,-3px) } 60% { transform: translate(-4px,2px) } 80% { transform: translate(3px,-1px) } }
@keyframes stfx-spark { 0% { transform: translate(0,0) scale(1); opacity: 1 } 100% { transform: translate(var(--dx), var(--dy)) scale(0.2); opacity: 0 } }
@keyframes stfx-burst { 0% { transform: scale(0.2); opacity: 0 } 30% { opacity: 1 } 100% { transform: scale(2.4); opacity: 0 } }
@keyframes stfx-glow { 0%,100% { filter: drop-shadow(0 0 6px rgba(253,230,138,0.8)) brightness(1.2) } 50% { filter: drop-shadow(0 0 22px rgba(255,255,255,1)) brightness(2.2) } }
@keyframes stfx-card { 0% { transform: translateY(24px) rotate(-4deg) scale(0.85); opacity: 0 } 100% { transform: translateY(0) rotate(-1deg) scale(1); opacity: 1 } }
@keyframes stfx-wave { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-8px) } }
`;

/** 대사에 맞춰 무대 위에 겹치는 효과 (key를 바꾸면 다시 재생) */
const StageFxLayer: React.FC<{ fx: StageFx; ambient?: boolean; beamLeft?: string }> = ({ fx, ambient, beamLeft = '28%' }) => {
    const seeds = useMemo(() => Array.from({ length: 18 }, (_, i) => ({ i, x: Math.random() * 100, d: Math.random() * 3, s: 0.8 + Math.random() * 0.8 })), []);
    if (fx === 'petals' || fx === 'hearts') {
        const icons = fx === 'petals' ? ['🌸', '💮', '🌸', '✨'] : ['💗', '💕', '💖'];
        return (
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                {seeds.map(p =>
                    fx === 'petals' ? (
                        <span key={p.i} className="absolute top-0 text-xl" style={{ left: `${p.x}%`, animation: `stfx-fall ${4 + p.s * 2}s linear ${p.d}s infinite` }}>
                            {icons[p.i % icons.length]}
                        </span>
                    ) : (
                        <span key={p.i} className="absolute bottom-[170px] text-lg" style={{ left: `${30 + (p.x % 40)}%`, animation: `stfx-rise ${2.4 + p.s}s ease-out ${p.d}s infinite` }}>
                            {icons[p.i % icons.length]}
                        </span>
                    )
                )}
            </div>
        );
    }
    if (fx === 'holy' || fx === 'transform') {
        return (
            <div className="absolute inset-0 pointer-events-none">
                <div
                    className="absolute top-0 bottom-[150px] w-[120px] -translate-x-1/2 origin-center bg-gradient-to-b from-amber-100/0 via-amber-100/45 to-amber-200/70 blur-md"
                    style={{ left: fx === 'transform' ? beamLeft : '62%', animation: 'stfx-beam 1.2s ease-out forwards' }}
                />
                {seeds.slice(0, 12).map(p => (
                    <span
                        key={p.i}
                        className="absolute bottom-[160px] text-amber-200 text-sm"
                        style={{ left: `calc(${fx === 'transform' ? beamLeft : '62%'} - 6% + ${p.x % 12}%)`, animation: `stfx-rise ${1.8 + p.s}s ease-out ${p.d * 0.6}s infinite` }}
                    >
                        ✦
                    </span>
                ))}
                {fx === 'transform' && <div className="absolute inset-0 bg-white" style={{ animation: 'stfx-flash 1.6s ease-out forwards' }} />}
            </div>
        );
    }
    if (fx === 'sparks') {
        return (
            <div className="absolute inset-0 pointer-events-none" style={{ animation: ambient ? undefined : 'stfx-shake 0.35s linear 2' }}>
                {seeds.map(p => (
                    <span
                        key={p.i}
                        className="absolute bottom-[200px] w-1.5 h-1.5 rounded-full bg-orange-300 shadow-[0_0_8px_rgba(251,146,60,1)]"
                        style={{ left: '50%', ['--dx' as any]: `${(p.x - 50) * 3}px`, ['--dy' as any]: `${-40 - p.s * 80}px`, animation: `stfx-spark ${0.6 + p.s * 0.4}s ease-out ${p.d * 0.4}s infinite` } as React.CSSProperties}
                    />
                ))}
                <div className="absolute bottom-[170px] left-1/2 -translate-x-1/2 text-3xl" style={{ animation: 'stfx-shake 0.5s linear infinite' }}>
                    🔨
                </div>
            </div>
        );
    }
    if (fx === 'success') {
        return (
            <div className="absolute inset-0 pointer-events-none flex items-end justify-center pb-[180px]">
                <div className="absolute bottom-[140px] left-1/2 -ml-[90px] w-[180px] h-[180px] rounded-full bg-amber-300/70 blur-xl" style={{ animation: 'stfx-burst 1.2s ease-out forwards' }} />
                <div className="absolute inset-0 bg-amber-100/40" style={{ animation: 'stfx-flash 0.9s ease-out forwards' }} />
                <span className="relative text-3xl font-black text-amber-200 drop-shadow-[0_0_12px_rgba(251,191,36,1)]">✨ 성공! ✨</span>
            </div>
        );
    }
    if (fx === 'fail') {
        return (
            <div className="absolute inset-0 pointer-events-none flex items-end justify-center pb-[180px]" style={{ animation: 'stfx-shake 0.4s linear 2' }}>
                <div className="absolute inset-0 bg-rose-700/40" style={{ animation: 'stfx-flash 0.8s ease-out forwards' }} />
                <span className="relative text-3xl font-black text-rose-300 drop-shadow-[0_0_12px_rgba(244,63,94,1)]">💥 실패…</span>
            </div>
        );
    }
    if (fx === 'cheer') {
        const crowd = ['🙌', '👏', '🎉', '📣', '🙋', '👏'];
        return (
            <div className="absolute inset-x-0 bottom-[238px] flex justify-center gap-2 sm:gap-3 pointer-events-none opacity-90">
                {seeds.slice(0, 14).map(p => (
                    <span key={p.i} className="text-xl" style={{ animation: `stfx-wave ${0.5 + p.s * 0.3}s ease-in-out ${p.d * 0.2}s infinite` }}>
                        {crowd[p.i % crowd.length]}
                    </span>
                ))}
            </div>
        );
    }
    if (fx === 'shadow') {
        return <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_45%_75%,transparent_25%,rgba(2,6,23,0.85)_70%)]" />;
    }
    if (fx === 'march') {
        return (
            <div className="absolute inset-x-0 bottom-[238px] flex justify-end pr-[10%] gap-3 pointer-events-none">
                {['🚩', '🏳️', '🚩'].map((f, i) => (
                    <span key={i} className="text-2xl" style={{ animation: `stfx-wave 0.9s ease-in-out ${i * 0.2}s infinite` }}>
                        {f}
                    </span>
                ))}
            </div>
        );
    }
    return null;
};

const CARD_BASE = (import.meta as any).env?.BASE_URL || './';
const CARD_PAPER = `url("${CARD_BASE.endsWith('/') ? CARD_BASE : `${CARD_BASE}/`}assets/visuals/quest_paper.webp")`;

/** 대사와 함께 무대 위에 붙는 종이 쪽지 */
const StageCardView: React.FC<{ card: StageCard }> = ({ card }) => (
    <div className="absolute inset-x-0 bottom-[296px] sm:bottom-[312px] flex justify-center pointer-events-none px-6">
        <div
            className="w-[270px] sm:w-[310px] max-w-full px-9 py-7 text-center text-[#2b1a0d] drop-shadow-[0_14px_24px_rgba(0,0,0,0.65)]"
            style={{ backgroundImage: CARD_PAPER, backgroundSize: '100% 100%', animation: 'stfx-card 0.34s cubic-bezier(.2,1.3,.4,1) both' }}
        >
            <div className="text-[12px] font-bold text-[#6b4526]">{card.title}</div>
            {card.big && <div className="mt-1 text-[22px] sm:text-[26px] font-black leading-tight break-keep">{card.big}</div>}
            {!!card.rows?.length && (
                <div className="mt-2 space-y-1">
                    {card.rows.map(r => (
                        <div key={r.label} className="flex items-baseline justify-between gap-3">
                            <span className="text-[12px] font-bold text-[#5b3a20] truncate">{r.label}</span>
                            <span className={`text-[16px] font-black whitespace-nowrap ${r.tone === 'up' ? 'text-[#1d5c33]' : r.tone === 'down' ? 'text-[#9c1c1c]' : ''}`}>{r.value}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    </div>
);

interface Props {
    script: EventSceneScript;
    character: Character;
    onDone: () => void;
    /** 마지막 대사에서 보이는 안내 (기본: 선택하기) */
    finishLabel?: string;
    /** 인물이 걸어오는 동안 보이는 안내 (기본: 누군가 다가온다…) */
    approachText?: string;
    /** 다른 창 위에 겹쳐 띄울 때 더 높은 층 (기본 1000) */
    zIndex?: number;
    /** 뒤에 기다리는 장면 수 (있으면 '모두 건너뛰기' 버튼을 보인다) */
    pendingCount?: number;
    /** 기다리는 장면까지 한꺼번에 넘긴다 */
    onSkipAll?: () => void;
    /** 추억 앨범에서 다시 보기: 설정과 상관없이 보여 주고 앨범에 또 남기지 않는다 */
    replay?: boolean;
}

/** 빠른 진행: 인물 등장 시간과 대사 자동 넘김 간격 */
const FAST_WALK_MS = 250;
const FAST_LINE_MS = 1700;

const EventSceneStage: React.FC<Props> = ({ script, character, onDone, finishLabel = '선택하기', approachText = '누군가 다가온다…', zIndex, pendingCount = 0, onSkipAll, replay = false }) => {
    const [arrived, setArrived] = useState(false);
    const [talking, setTalking] = useState(false);
    const [lineIdx, setLineIdx] = useState(0);
    // 설정은 장면이 뜨는 순간 기준으로 고정한다
    const [allowed] = useState(() => replay || isSceneAllowed(script));
    const [fast] = useState(() => getScenePrefs().fast);
    const walkMs = fast ? FAST_WALK_MS : WALK_MS;
    const doneRef = useRef(false);
    const finish = useCallback(() => {
        if (doneRef.current) return;
        doneRef.current = true;
        onDone();
    }, [onDone]);

    // 설정에서 끈 장면은 바로 넘긴다 (선택지가 걸린 이벤트도 흐름은 그대로 이어진다)
    useEffect(() => {
        if (!allowed) finish();
        else if (!replay) recordSceneToAlbum((character as any)?.id, character?.currentDate, script);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const t = window.setTimeout(() => setArrived(true), 30);
        return () => window.clearTimeout(t);
    }, []);
    useEffect(() => {
        if (!arrived) return;
        const t = window.setTimeout(() => setTalking(true), walkMs);
        return () => window.clearTimeout(t);
    }, [arrived, walkMs]);

    // 빠른 진행: 마지막 대사 전까지 자동으로 넘긴다 (마지막은 직접 눌러 닫는다)
    useEffect(() => {
        if (!fast || !talking || lineIdx >= script.lines.length - 1) return;
        const t = window.setTimeout(() => setLineIdx(i => i + 1), FAST_LINE_MS);
        return () => window.clearTimeout(t);
    }, [fast, talking, lineIdx, script.lines.length]);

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
    const lineFx = line?.fx;
    // 변신 효과는 그 대사부터 끝까지 대상(기본 플레이어)이 빛난다
    const glowKey = script.glowKey || 'player';
    const transformed = talking && script.lines.slice(0, lineIdx + 1).some(l => l.fx === 'transform');
    const playerGlow = transformed && glowKey === 'player';
    const glowActorIdx = script.actors.findIndex(a => a.key === glowKey);
    const beamLeft = glowActorIdx >= 0 ? targets[glowActorIdx] || '62%' : '28%';

    if (!allowed) return null;

    return (
        <div className="fixed inset-0 z-[1000] select-none" style={zIndex ? { zIndex } : undefined} onClick={advance} role="dialog" aria-label={`이벤트 연출: ${script.title}`}>
            <style>{FX_CSS}</style>
            {script.backdrop?.startsWith('merc_') ? (
                <MercenaryBackdrop variant={script.backdrop as MercBackdropVariant} />
            ) : script.backdrop ? (
                <ElementaryBackdrop variant={script.backdrop as 'sports_field' | 'auditorium_stage'} />
            ) : (
                <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#070b16]/30 to-[#070b16]/90" />
            )}
            {script.ambientFx && <StageFxLayer fx={script.ambientFx} ambient />}
            {lineFx && lineFx !== script.ambientFx && <StageFxLayer key={`fx_${lineIdx}`} fx={lineFx} beamLeft={beamLeft} />}

            {line?.card && <StageCardView key={`card_${lineIdx}`} card={line.card} />}

            {/* 제목 */}
            <div className="absolute left-1/2 -translate-x-1/2 bottom-[250px] sm:bottom-[262px] px-3 py-1 rounded-full bg-amber-950/90 border border-amber-500/70 text-amber-200 text-[11px] sm:text-xs font-black shadow-xl whitespace-nowrap max-w-[90vw] truncate">
                {script.emoji} {script.title || '사건 발생'}
            </div>

            {/* 무대: 플레이어(왼쪽) + 인물들(오른쪽에서 걸어 들어옴) */}
            <div className="absolute left-0 right-0 bottom-[150px] h-[88px] pointer-events-none">
                <div className="absolute bottom-0 h-3 left-[8%] right-[8%] rounded-full bg-black/40 blur-sm" />
                <div className="absolute bottom-1 -translate-x-1/2 flex flex-col items-center" style={{ left: '28%' }}>
                    <div style={playerGlow ? { animation: 'stfx-glow 1.4s ease-in-out infinite' } : undefined}>
                        <SpriteWalker url={playerUrl} dir="right" walking={false} />
                    </div>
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
                                transition: `left ${walkMs}ms linear`,
                            }}
                        >
                            {speaking && (
                                <span className="absolute -top-5 text-base animate-bounce" aria-hidden>
                                    💬
                                </span>
                            )}
                            <div
                                className={`${speaking ? 'scale-110 ' : ''}transition-transform`}
                                style={
                                    transformed && glowKey === a.key
                                        ? { animation: 'stfx-glow 1.4s ease-in-out infinite' }
                                        : a.ghost
                                        ? { opacity: 0.55, filter: 'drop-shadow(0 0 8px rgba(186,230,253,0.9))' }
                                        : undefined
                                }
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
                                        : 'bg-[#0c1324]/90 border-amber-200/25 text-slate-200'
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
                <div className="absolute -top-8 right-0 lg:top-0 lg:right-auto lg:left-full lg:ml-2 lg:flex-col flex gap-1.5 whitespace-nowrap">
                    {pendingCount > 0 && onSkipAll && (
                        <button
                            type="button"
                            onClick={e => {
                                e.stopPropagation();
                                if (doneRef.current) return;
                                doneRef.current = true;
                                onSkipAll();
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-950/90 hover:bg-rose-900 border border-rose-700/70 text-[11px] font-bold text-rose-100"
                        >
                            모두 건너뛰기 ⏭⏭ ({pendingCount + 1})
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={e => {
                            e.stopPropagation();
                            finish();
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#0c1324]/90 hover:bg-[#16203a] border border-amber-200/25 text-[11px] font-bold text-slate-200"
                    >
                        건너뛰기 ⏭
                    </button>
                </div>
                <div className="min-h-[116px] rounded-2xl bg-[#070b16]/95 border-2 border-amber-500/60 shadow-2xl px-4 py-3 cursor-pointer">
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

/**
 * 결과 창 앞에 무대를 끼워 넣는 도우미.
 * playStage(대본)을 부르면 무대가 뜨고, 그동안 결과 창은 `stage`가 있으면 숨기면 된다.
 */
export const useResultStage = (character: Character, finishLabel = '결과 보기') => {
    const [stage, setStage] = useState<EventSceneScript | null>(null);
    const afterRef = useRef<(() => void) | null>(null);
    const playStage = useCallback((s: EventSceneScript | null, after?: () => void) => {
        afterRef.current = after || null;
        setStage(s);
        if (!s && after) after();
    }, []);
    const done = useCallback(() => {
        setStage(null);
        const fn = afterRef.current;
        afterRef.current = null;
        fn?.();
    }, []);
    const stageNode = stage ? <EventSceneStage script={stage} character={character} onDone={done} finishLabel={finishLabel} approachText="장면이 시작된다…" /> : null;
    return { stage, playStage, stageNode };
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
