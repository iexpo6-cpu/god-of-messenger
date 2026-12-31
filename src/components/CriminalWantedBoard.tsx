import React, { useState } from 'react';
import { Lock, RefreshCw, Target, User, X } from 'lucide-react';
import { Criminal } from '../types';
import { BoardSkin, Nail, PaperSkin, PaperTone, RankBanner, bandStyle, getTone, PAPER_INK } from './MercenaryQuestBoard';

const HEADING_RED = '#7f1414';

/** 수배자 사진. 포스터에 인쇄된 것처럼 낡은 색으로 보여 준다 */
const Mugshot: React.FC<{ url?: string; name: string; tone: PaperTone; className?: string }> = ({ url, name, tone, className = '' }) => {
    const [failed, setFailed] = useState(false);
    return (
        <div className={`relative overflow-hidden bg-[#3b3126] ${className}`} style={{ border: `3px solid ${tone.ink}`, boxShadow: 'inset 0 0 22px rgba(0,0,0,.55)' }}>
            {/* 사진이 없거나 불러오는 동안 보이는 실루엣 */}
            <User className="absolute left-1/2 -translate-x-1/2 -bottom-[16%] w-[125%] h-[115%] text-[#15110c]" fill="currentColor" strokeWidth={1} aria-hidden />
            {url && !failed && <img src={url} alt={name} loading="lazy" onError={() => setFailed(true)} className="relative w-full h-full object-cover object-top" style={{ filter: 'sepia(.55) contrast(1.08) saturate(.8)' }} />}
            <span aria-hidden className="absolute inset-0" style={{ boxShadow: 'inset 0 0 28px rgba(40,20,5,.65)' }} />
        </div>
    );
};

export interface PlayerWantedInfo {
    name: string;
    visualUrl?: string;
    infamy: number;
    stageLabel: string;
    stageDesc: string;
    bounty: number;
    spawnChance: number;
}

interface BoardProps {
    nation: string;
    criminals: Criminal[];
    player: PlayerWantedInfo | null;
    getRequiredRank: (criminal: Criminal) => string;
    canTake: (criminal: Criminal) => boolean;
    refreshedUntilYear: number | null;
    onRefresh: () => void;
    onSelect: (criminal: Criminal) => void;
}

const TILTS = [-1.4, 1, -0.6, 1.5, -1, 0.7];
const DROPS = [0, 10, 4, 14, 6, 8];

/** 현상수배 게시판: 의뢰 게시판과 같은 나무판에 수배 포스터가 붙어 있다 */
export const CriminalWantedBoard: React.FC<BoardProps> = ({ nation, criminals, player, getRequiredRank, canTake, refreshedUntilYear, onRefresh, onSelect }) => {
    const playerTone: PaperTone = { ...getTone('SSS'), paper: '#f0cda6' };
    return (
        <div className="font-sans relative isolate min-h-full flex flex-col p-[18px] sm:p-[30px]">
            <BoardSkin />
            <div className="relative flex flex-wrap items-center justify-between gap-3 px-4 pt-4 pb-1 sm:px-7 sm:pt-5">
                <div>
                    <h3 className="text-2xl sm:text-[28px] leading-tight font-extrabold tracking-tight text-white" style={{ fontFamily: 'inherit', textShadow: '0 2px 0 rgba(40,20,5,.9), 0 4px 10px rgba(0,0,0,.6)' }}>현상수배</h3>
                    <p className="text-sm font-bold text-amber-100 mt-0.5" style={{ textShadow: '0 1px 3px rgba(0,0,0,.9)' }}>{nation} 수배자 명단</p>
                </div>
                <button
                    type="button"
                    onClick={onRefresh}
                    disabled={refreshedUntilYear !== null}
                    className="text-xs px-3 py-2 rounded-lg font-bold flex items-center gap-1.5 border border-amber-200/40 bg-amber-800 hover:bg-amber-700 text-amber-50 disabled:bg-black/40 disabled:text-amber-100/60 disabled:border-amber-200/15 disabled:cursor-not-allowed transition-colors"
                >
                    <RefreshCw size={13} /> {refreshedUntilYear !== null ? `${refreshedUntilYear}년에 새 명단` : '명단 최신화'}
                </button>
            </div>

            {player && (
                <div className="relative px-3 pt-5 sm:px-5">
                    <div className="relative px-7 py-8 sm:px-10 sm:py-9" style={{ color: PAPER_INK }}>
                        <PaperSkin tone={playerTone} />
                        <Nail large />
                        <div className="relative flex flex-col sm:flex-row gap-5 sm:gap-7">
                            <Mugshot url={player.visualUrl} name={player.name} tone={playerTone} className="w-36 h-44 mx-auto sm:mx-0 shrink-0" />
                            <div className="flex-1 min-w-0 flex flex-col">
                                <div className="text-sm font-extrabold" style={{ color: HEADING_RED }}>당신에게 현상금이 걸렸습니다</div>
                                <h4 className="text-3xl font-black tracking-tight leading-tight break-keep" style={{ fontFamily: 'inherit' }}>{player.name}</h4>
                                <div className="text-[15px] font-extrabold mt-0.5">{player.stageLabel} · 악명 {player.infamy.toLocaleString()}</div>
                                <p className="text-sm font-medium leading-relaxed mt-2 break-keep">{player.stageDesc}</p>
                                <p className="text-sm font-bold leading-snug mt-1.5 break-keep" style={{ color: HEADING_RED }}>
                                    도시에 들어가거나 이동할 때 토벌대가 습격할 수 있습니다 (확률 {(player.spawnChance * 100).toFixed(1)}%)
                                </p>
                                <div className="mt-4 -mx-3 sm:mx-0 px-4 h-12 flex items-center justify-between gap-3 text-white" style={bandStyle('SSS', playerTone)}>
                                    <span className="text-sm font-bold">현상금</span>
                                    <span className="text-2xl font-black tracking-tight tabular-nums">{player.bounty.toLocaleString()}<span className="text-base ml-1">G</span></span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {criminals.length > 0 ? (
                <div className="relative flex-1 grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-6 items-start content-start px-3 py-5 sm:p-5">
                    {criminals.map((criminal, i) => {
                        const rank = getRequiredRank(criminal);
                        const tone = getTone(rank);
                        const isOpen = canTake(criminal);
                        return (
                            <button
                                key={criminal.id}
                                type="button"
                                onClick={() => onSelect(criminal)}
                                disabled={!isOpen}
                                aria-label={`${rank}급 현상수배 ${criminal.name}${isOpen ? '' : ' (등급 부족)'}`}
                                className="relative w-full max-w-[300px] mx-auto px-6 pt-8 pb-[30px] text-center rotate-[var(--tilt)] enabled:hover:rotate-0 enabled:focus-visible:rotate-0 enabled:hover:-translate-y-1 enabled:hover:z-10 transition-transform duration-200 disabled:cursor-not-allowed"
                                style={{
                                    color: PAPER_INK,
                                    '--tilt': `${TILTS[i % TILTS.length]}deg`,
                                    marginTop: DROPS[i % DROPS.length],
                                    filter: isOpen ? undefined : 'brightness(.6) saturate(.65)'
                                } as React.CSSProperties}
                            >
                                <PaperSkin tone={tone} />
                                <Nail />
                                <div className="relative">
                                    <RankBanner rank={rank} tone={tone} className="absolute -top-9 -left-1 w-[58px] z-10" />
                                    <div className="pl-12 text-[27px] leading-none font-black tracking-[.12em]" style={{ color: HEADING_RED }}>현상수배</div>
                                    <Mugshot url={criminal.visualUrl} name={criminal.name} tone={tone} className="w-full aspect-[7/6] mt-4" />
                                    <h4 className="text-[22px] font-black tracking-tight leading-tight break-keep mt-3" style={{ fontFamily: 'inherit' }}>{criminal.name}</h4>
                                    <p className="text-[13px] font-bold leading-snug break-keep mt-0.5 line-clamp-1" style={{ color: tone.ink }}>{criminal.title}</p>
                                    <p className="text-[13px] font-bold mt-1.5 text-stone-700 tabular-nums">Lv.{criminal.level} · 악명 {criminal.infamy}</p>
                                    <div className="-mx-3 mt-3 h-12 px-4 flex items-center justify-center text-white" style={bandStyle(rank, tone)}>
                                        {isOpen
                                            ? <span className="text-2xl font-black tracking-tight tabular-nums">{criminal.rewardGold.toLocaleString()}<span className="text-base ml-1">G</span></span>
                                            : <span className="text-sm font-extrabold flex items-center gap-1.5"><Lock size={14} strokeWidth={2.8} /> {rank}급부터 추적 가능</span>}
                                    </div>
                                </div>
                            </button>
                        );
                    })}
                </div>
            ) : (
                <div className="relative flex-1 flex items-center justify-center p-6 sm:p-8">
                    <div className="relative px-8 py-12 text-center max-w-xs -rotate-1" style={{ color: PAPER_INK }}>
                        <PaperSkin tone={getTone('F')} />
                        <Nail />
                        <p className="relative font-extrabold tracking-tight text-base">새로 추적할 수배자가 없습니다</p>
                        <p className="relative text-[13px] mt-2 leading-relaxed break-keep">
                            {refreshedUntilYear !== null ? `${refreshedUntilYear}년에 새 명단이 나옵니다.` : '위의 「명단 최신화」를 누르면 올해 명단이 붙습니다.'}
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
};

interface NoticeProps {
    criminal: Criminal;
    rank: string;
    onClose: () => void;
    onAccept: (criminal: Criminal) => void;
}

/** 떼어 든 수배 포스터 (범죄 기록과 수락) */
export const CriminalNoticeModal: React.FC<NoticeProps> = ({ criminal, rank, onClose, onAccept }) => {
    const tone = getTone(rank);
    return (
        <div className="font-sans game-overlay fixed inset-0 z-[85] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-150">
            <div className="relative w-full max-w-lg animate-in zoom-in-95 duration-200">
                <PaperSkin tone={tone} shadow="drop-shadow(0 18px 30px rgba(0,0,0,.7))" />
                <Nail large />
                <RankBanner rank={rank} tone={tone} className="absolute -top-2 left-7 sm:left-10 w-[70px] sm:w-[80px] z-10" />
                <div className="relative max-h-[88vh] overflow-y-auto custom-scrollbar px-8 py-10 sm:px-11 sm:py-12" style={{ color: PAPER_INK }}>
                    <div className="flex items-start justify-between gap-3 pl-[84px] sm:pl-[98px] min-h-[70px] sm:min-h-[84px]">
                        <div className="text-3xl sm:text-4xl font-black tracking-[.12em] leading-none pt-2" style={{ color: HEADING_RED }}>현상수배</div>
                        <button type="button" onClick={onClose} aria-label="닫기" className="w-9 h-9 -mr-2 -mt-1 rounded-lg flex items-center justify-center hover:bg-black/10 shrink-0">
                            <X size={20} />
                        </button>
                    </div>
                    <div className="flex gap-4 sm:gap-5 mt-3">
                        <Mugshot url={criminal.visualUrl} name={criminal.name} tone={tone} className="w-28 h-36 sm:w-36 sm:h-44 shrink-0" />
                        <div className="min-w-0 flex-1">
                            <p className="text-sm font-extrabold break-keep" style={{ color: tone.ink }}>{criminal.title}</p>
                            <h3 className="text-2xl sm:text-[28px] font-black tracking-tight leading-tight break-keep" style={{ fontFamily: 'inherit' }}>{criminal.name}</h3>
                            <dl className="mt-2.5 text-sm font-bold grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                                <dt style={{ color: tone.ink }}>레벨</dt><dd className="tabular-nums">{criminal.level}</dd>
                                <dt style={{ color: tone.ink }}>악명</dt><dd className="tabular-nums">{criminal.infamy}</dd>
                                <dt style={{ color: tone.ink }}>출신</dt><dd>{criminal.nation}</dd>
                                <dt style={{ color: tone.ink }}>신력</dt><dd>{criminal.shinryokuType || '무'}</dd>
                            </dl>
                        </div>
                    </div>
                    <p className="text-[15px] font-medium leading-relaxed mt-4 break-keep">{criminal.description}</p>
                    <div className="-mx-4 sm:-mx-6 mt-5 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 text-white" style={bandStyle(rank, tone)}>
                        <span className="text-sm font-bold">현상금</span>
                        <span className="text-[28px] sm:text-[32px] leading-none font-black tracking-tight tabular-nums">{criminal.rewardGold.toLocaleString()}<span className="text-lg ml-1">G</span></span>
                    </div>
                    <div className="flex gap-2.5 mt-5">
                        <button type="button" onClick={onClose} className="shrink-0 px-4 sm:px-6 whitespace-nowrap h-12 rounded-md font-bold text-sm border-2 hover:bg-black/5" style={{ borderColor: tone.ink, color: tone.ink }}>
                            추적 보류
                        </button>
                        <button type="button" onClick={() => onAccept(criminal)} className="flex-1 h-12 rounded-md font-black text-base text-white bg-amber-800 hover:bg-amber-700 transition-colors flex items-center justify-center gap-2">
                            <Target size={18} /> 추적 시작
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
