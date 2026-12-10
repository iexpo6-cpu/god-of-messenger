import React from 'react';
import { BookOpen, Coins, FileText, Heart, Loader2, Lock, RefreshCw, Search, ShieldAlert, Skull, Swords, Truck, X, Zap } from 'lucide-react';
import { MercenaryRank, Quest } from '../types';

const RANKS: MercenaryRank[] = [
    MercenaryRank.F, MercenaryRank.E, MercenaryRank.D, MercenaryRank.C,
    MercenaryRank.B, MercenaryRank.A, MercenaryRank.S, MercenaryRank.SS, MercenaryRank.SSS
];

/** 등급별 의뢰지 색: 종이, 종이 가장자리, 봉랍·띠, 글자 강조색 */
interface PaperTone { paper: string; edge: string; seal: string; ink: string }
const PAPER_TONES: Record<string, PaperTone> = {
    F: { paper: '#f7ead0', edge: '#b9ad92', seal: '#78716c', ink: '#57534e' },
    E: { paper: '#dcebcf', edge: '#9dbb86', seal: '#4d7c0f', ink: '#3f6212' },
    D: { paper: '#cfe9e4', edge: '#83b8ae', seal: '#0f766e', ink: '#115e59' },
    C: { paper: '#d2e1f5', edge: '#8eadd4', seal: '#1d4ed8', ink: '#1e40af' },
    B: { paper: '#e2d6f3', edge: '#ae95d1', seal: '#7e22ce', ink: '#6b21a8' },
    A: { paper: '#f6d5da', edge: '#d7949f', seal: '#be123c', ink: '#9f1239' },
    S: { paper: '#f8e3a3', edge: '#cfa53a', seal: '#a16207', ink: '#854d0e' },
    SS: { paper: '#f9cfa6', edge: '#d98945', seal: '#c2410c', ink: '#9a3412' },
    SSS: { paper: '#f0a9a0', edge: '#a61b1b', seal: '#450a0a', ink: '#7f1d1d' }
};
const getTone = (rank: string): PaperTone => PAPER_TONES[rank] || PAPER_TONES.F;

const QUEST_TYPE_LABEL: Partial<Record<string, string>> = {
    Rescue: '실종자 구출', Subjugation: '토벌', Collection: '수집', BountyHunt: '현상수배',
    Investigation: '조사', MercenaryEscort: '호송', TemporaryInstructor: '임시 교관'
};
const getTypeLabel = (type: Quest['type']) => QUEST_TYPE_LABEL[type] || '일반 의뢰';
const DANGER_LABEL: Record<Quest['danger'], string> = { Low: '낮음', Mid: '보통', High: '높음', Extreme: '매우 높음' };
const isHighDanger = (d: Quest['danger']) => d === 'High' || d === 'Extreme';

const QuestTypeIcon: React.FC<{ type: Quest['type']; size?: number }> = ({ type, size = 14 }) => {
    switch (type) {
        case 'Subjugation': return <Skull size={size} />;
        case 'Collection': return <Coins size={size} />;
        case 'BountyHunt': return <ShieldAlert size={size} />;
        case 'Investigation': return <Search size={size} />;
        case 'Rescue': return <Heart size={size} />;
        case 'MercenaryEscort': return <Truck size={size} />;
        case 'TemporaryInstructor': return <BookOpen size={size} />;
        default: return <FileText size={size} />;
    }
};

const ASSET_BASE = `${(import.meta as any).env?.BASE_URL || './'}assets/visuals/`;
const BOARD_IMG = `url("${ASSET_BASE}quest_board.webp")`;
const PAPER_IMG = `url("${ASSET_BASE}quest_paper.webp")`;
const INK = '#292524';

/** 나무 게시판 그림. 모서리 쇠장식은 그대로 두고, 의뢰가 많아 길어지면 가운데 널빤지를 이어 붙인다 */
const BoardSkin: React.FC = () => (
    <span
        aria-hidden
        className="absolute inset-0 border-solid border-transparent border-x-[36px] border-y-[44px] sm:border-x-[58px] sm:border-y-[71px] pointer-events-none"
        style={{ borderImageSource: BOARD_IMG, borderImageSlice: '178 144 fill', borderImageRepeat: 'stretch round' }}
    />
);

/** 의뢰지 그림. 종이 모양대로 오려 등급 색을 입힌다 */
const PaperSkin: React.FC<{ tone: PaperTone; shadow?: string }> = ({ tone, shadow = 'drop-shadow(2px 5px 4px rgba(0,0,0,.5))' }) => (
    <span aria-hidden className="absolute inset-0 pointer-events-none" style={{ filter: shadow }}>
        <span
            className="absolute inset-0"
            style={{
                backgroundColor: tone.paper, backgroundImage: PAPER_IMG, backgroundSize: '100% 100%', backgroundBlendMode: 'multiply',
                maskImage: PAPER_IMG, maskSize: '100% 100%', WebkitMaskImage: PAPER_IMG, WebkitMaskSize: '100% 100%'
            }}
        />
    </span>
);

/** 의뢰지를 박아 둔 쇠못 */
const Nail: React.FC<{ large?: boolean }> = ({ large }) => (
    <img
        src={`${ASSET_BASE}quest_nail.webp`}
        alt=""
        className={`absolute left-1/2 -translate-x-1/2 z-10 pointer-events-none ${large ? 'top-2.5 w-6 h-6' : 'top-1.5 w-4 h-4'}`}
        style={{ filter: 'drop-shadow(1px 2px 1px rgba(0,0,0,.45))' }}
    />
);

/** 등급이 찍힌 봉랍 */
const RankSeal: React.FC<{ rank: string; tone: PaperTone; large?: boolean }> = ({ rank, tone, large }) => (
    <span
        className={`${large ? 'w-16 h-16 text-xl' : 'w-11 h-11 text-sm'} rounded-full flex items-center justify-center font-black text-white shrink-0`}
        style={{ background: `radial-gradient(circle at 28% 20%, rgba(255,255,255,.45), ${tone.seal} 38%)`, boxShadow: `0 0 0 3px ${tone.seal}55, 0 2px 4px rgba(0,0,0,.4)`, textShadow: '0 1px 2px rgba(0,0,0,.6)' }}
    >
        {rank}
    </span>
);

// 의뢰지마다 조금씩 다르게 기울고 들쭉날쭉하게 붙는다
const TILTS = [-2.2, 1.4, -0.8, 2.1, -1.5, 0.9];
const DROPS = [0, 12, 4, 16, 6, 10];

interface BoardProps {
    quests: Quest[];
    currentRank: MercenaryRank;
    acceptedIds: string[];
    isLoading: boolean;
    isRefreshedThisMonth: boolean;
    onRefresh: () => void;
    onSelect: (quest: Quest) => void;
}

/** 용병 길드 의뢰 게시판 — 나무판에 등급별 색의 의뢰지가 압정으로 붙어 있다 */
export const MercenaryQuestBoard: React.FC<BoardProps> = ({ quests, currentRank, acceptedIds, isLoading, isRefreshedThisMonth, onRefresh, onSelect }) => {
    const ranksOnBoard = RANKS.filter(r => quests.some(q => q.rank === r));
    return (
        <div className="font-sans relative isolate min-h-full flex flex-col p-[18px] sm:p-[30px]">
            <BoardSkin />
            <div className="relative flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6" style={{ background: 'rgba(30,15,5,.6)' }}>
                <div>
                    <h3 className="text-lg font-extrabold tracking-tight text-amber-100" style={{ fontFamily: 'inherit', textShadow: '0 2px 2px rgba(0,0,0,.7)' }}>의뢰 게시판</h3>
                    <p className="text-xs text-amber-100/80">내 등급 {currentRank} · 마음에 드는 의뢰지를 골라 자세히 읽어 보세요.</p>
                </div>
                <button
                    type="button"
                    onClick={onRefresh}
                    disabled={isLoading || isRefreshedThisMonth}
                    className="text-xs px-3 py-2 rounded-lg font-bold flex items-center gap-1.5 border border-amber-200/40 bg-amber-800 hover:bg-amber-700 text-amber-50 disabled:bg-black/40 disabled:text-amber-100/60 disabled:border-amber-200/15 disabled:cursor-not-allowed transition-colors"
                >
                    {isLoading ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                    {isRefreshedThisMonth ? '다음 달에 새 의뢰' : '새 의뢰 붙이기'}
                </button>
            </div>

            {isLoading ? (
                <div className="relative flex-1 flex flex-col items-center justify-center py-20 text-amber-100 gap-3">
                    <Loader2 size={36} className="animate-spin" />
                    <p className="text-sm">새 의뢰지를 붙이고 있습니다...</p>
                </div>
            ) : quests.length > 0 ? (
                <div className="relative flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-5 items-start content-start px-3 py-5 sm:p-5">
                    {quests.map((quest, i) => {
                        const tone = getTone(String(quest.rank));
                        const rankIdx = RANKS.indexOf(quest.rank as MercenaryRank);
                        const isLocked = rankIdx > RANKS.indexOf(currentRank);
                        const isAccepted = acceptedIds.includes(quest.id);
                        return (
                            <button
                                key={quest.id}
                                type="button"
                                onClick={() => onSelect(quest)}
                                disabled={isAccepted}
                                aria-label={`${quest.rank}급 의뢰 ${quest.title}${isLocked ? ' (등급 부족)' : ''}`}
                                className="relative text-left w-full px-6 pt-7 pb-6 rotate-[var(--tilt)] hover:rotate-0 focus-visible:rotate-0 hover:-translate-y-1 hover:z-10 transition-transform duration-200 disabled:cursor-default"
                                style={{
                                    color: INK,
                                    '--tilt': `${TILTS[i % TILTS.length]}deg`,
                                    marginTop: DROPS[i % DROPS.length],
                                    filter: isLocked ? 'brightness(.68) saturate(.75)' : undefined
                                } as React.CSSProperties}
                            >
                                <PaperSkin tone={tone} />
                                <Nail />
                                <div className="relative">
                                <div className="flex items-start gap-3">
                                    <RankSeal rank={String(quest.rank)} tone={tone} />
                                    <div className="min-w-0 flex-1">
                                        <div className="text-xs font-bold flex items-center gap-1" style={{ color: tone.ink }}>
                                            <QuestTypeIcon type={quest.type} /> {getTypeLabel(quest.type)}
                                        </div>
                                        <h4 className="font-extrabold tracking-tight text-base leading-snug line-clamp-2 break-keep" style={{ fontFamily: 'inherit' }}>{quest.title}</h4>
                                    </div>
                                </div>
                                <p className="text-xs leading-relaxed mt-3 line-clamp-2 break-keep">{quest.goal}</p>
                                <div className="mt-3 pt-2 border-t border-dashed text-xs space-y-0.5" style={{ borderColor: tone.edge }}>
                                    <div className="flex justify-between gap-2">
                                        <span>위험도</span>
                                        <span className={`font-bold ${isHighDanger(quest.danger) ? 'text-red-800' : ''}`}>{DANGER_LABEL[quest.danger] || quest.danger}</span>
                                    </div>
                                    <div className="flex justify-between gap-2">
                                        <span>보수</span>
                                        <span className="font-black">{quest.rewardGold.toLocaleString()} G</span>
                                    </div>
                                    <div className="flex justify-between gap-2">
                                        <span>경험치</span>
                                        <span className="font-bold">{quest.rewardExp.toLocaleString()}</span>
                                    </div>
                                </div>
                                {isLocked && (
                                    <div className="mt-3 py-1.5 rounded-sm text-xs font-bold flex items-center justify-center gap-1 bg-stone-900 text-stone-100">
                                        <Lock size={12} /> {quest.rank}급부터 받을 수 있음
                                    </div>
                                )}
                                </div>
                                {isAccepted && (
                                    <span className="absolute inset-0 flex items-center justify-center">
                                        <span className="-rotate-12 border-4 border-red-700 text-red-700 font-black text-xl px-4 py-1 rounded">수주 중</span>
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
            ) : (
                <div className="relative flex-1 flex items-center justify-center p-6 sm:p-8">
                    <div className="relative px-8 py-12 text-center max-w-xs -rotate-1" style={{ color: INK }}>
                        <PaperSkin tone={PAPER_TONES.F} />
                        <Nail />
                        <p className="relative font-extrabold tracking-tight text-base">붙어 있는 의뢰가 없습니다</p>
                        <p className="relative text-xs mt-2 leading-relaxed break-keep">
                            {isRefreshedThisMonth ? '이번 달 의뢰는 모두 나갔습니다. 다음 달에 새 의뢰가 들어옵니다.' : '위의 「새 의뢰 붙이기」를 누르면 이번 달 의뢰가 게시됩니다.'}
                        </p>
                    </div>
                </div>
            )}

            {!isLoading && ranksOnBoard.length > 0 && (
                <div className="relative flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 sm:px-6 py-2.5 text-xs text-amber-100" style={{ background: 'rgba(30,15,5,.6)' }}>
                    <span className="text-amber-100/80">등급별 색</span>
                    {ranksOnBoard.map(r => (
                        <span key={r} className="flex items-center gap-1.5 font-bold">
                            <span className="w-4 h-4 rounded-sm" style={{ backgroundColor: PAPER_TONES[r].paper, border: `3px solid ${PAPER_TONES[r].seal}` }} /> {r}급
                        </span>
                    ))}
                </div>
            )}
        </div>
    );
};

interface NoticeProps {
    quest: Quest;
    onClose: () => void;
    onAccept: (quest: Quest) => void;
}

/** 게시판에서 떼어 든 의뢰지 (상세 내용과 수락) */
export const QuestNoticeModal: React.FC<NoticeProps> = ({ quest, onClose, onAccept }) => {
    const tone = getTone(String(quest.rank));
    return (
        <div className="font-sans fixed inset-0 z-[85] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-150">
            <div className="relative w-full max-w-lg animate-in zoom-in-95 duration-200">
                <PaperSkin tone={tone} shadow="drop-shadow(0 18px 30px rgba(0,0,0,.7))" />
                <Nail large />
                <div className="relative max-h-[88vh] overflow-y-auto custom-scrollbar px-8 py-10 sm:px-11 sm:py-12" style={{ color: INK }}>
                    <div className="flex items-start gap-4">
                        <RankSeal rank={String(quest.rank)} tone={tone} large />
                        <div className="flex-1 min-w-0">
                            <div className="text-sm font-bold flex items-center gap-1.5" style={{ color: tone.ink }}>
                                <QuestTypeIcon type={quest.type} size={16} /> {getTypeLabel(quest.type)}
                            </div>
                            <h3 className="font-extrabold tracking-tight text-xl leading-snug break-keep" style={{ fontFamily: 'inherit' }}>{quest.title}</h3>
                        </div>
                        <button type="button" onClick={onClose} aria-label="닫기" className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-black/10 shrink-0">
                            <X size={20} />
                        </button>
                    </div>

                    <p className="text-sm leading-relaxed mt-5 break-keep">{quest.details}</p>

                    <dl className="mt-5 border-y-2 border-dashed py-3 space-y-2 text-sm" style={{ borderColor: tone.edge }}>
                        <div className="flex gap-3"><dt className="w-16 shrink-0 font-bold" style={{ color: tone.ink }}>목표</dt><dd className="flex-1 font-bold break-keep">{quest.goal}</dd></div>
                        <div className="flex gap-3">
                            <dt className="w-16 shrink-0 font-bold" style={{ color: tone.ink }}>위험도</dt>
                            <dd className={`flex-1 font-bold ${isHighDanger(quest.danger) ? 'text-red-800' : ''}`}>{DANGER_LABEL[quest.danger] || quest.danger}</dd>
                        </div>
                        <div className="flex gap-3">
                            <dt className="w-16 shrink-0 font-bold" style={{ color: tone.ink }}>보상</dt>
                            <dd className="flex-1 flex flex-wrap gap-x-4 gap-y-1 font-black">
                                <span className="flex items-center gap-1"><Coins size={15} /> {quest.rewardGold.toLocaleString()} G</span>
                                <span className="flex items-center gap-1"><Zap size={15} /> {quest.rewardExp.toLocaleString()} EXP</span>
                            </dd>
                        </div>
                    </dl>

                    <div className="flex gap-2.5 mt-5">
                        <button type="button" onClick={onClose} className="shrink-0 px-3 sm:px-6 whitespace-nowrap py-3 rounded-lg font-bold text-sm border-2 hover:bg-black/5" style={{ borderColor: tone.ink, color: tone.ink }}>
                            다시 붙여 두기
                        </button>
                        <button type="button" onClick={() => onAccept(quest)} className="flex-1 py-3 rounded-lg font-bold text-sm text-white hover:brightness-110 flex items-center justify-center gap-2" style={{ backgroundColor: tone.seal }}>
                            <Swords size={16} /> 의뢰 수락
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
