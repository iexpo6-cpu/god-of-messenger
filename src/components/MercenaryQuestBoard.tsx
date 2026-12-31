import React from 'react';
import { BookOpen, Crosshair, Gem, LifeBuoy, Loader2, Lock, RefreshCw, ScrollText, Search, Shield, Skull, Swords, X } from 'lucide-react';
import { MercenaryRank, Quest } from '../types';

const RANKS: MercenaryRank[] = [
    MercenaryRank.F, MercenaryRank.E, MercenaryRank.D, MercenaryRank.C,
    MercenaryRank.B, MercenaryRank.A, MercenaryRank.S, MercenaryRank.SS, MercenaryRank.SSS
];

/** 등급별 색: 종이, 점선, 깃발 천, 글자 강조색 */
export interface PaperTone { paper: string; edge: string; cloth: string; ink: string }
const PAPER_TONES: Record<string, PaperTone> = {
    F: { paper: '#f7ead0', edge: '#b9a37c', cloth: '#57504a', ink: '#57504a' },
    E: { paper: '#dcebcf', edge: '#8fae76', cloth: '#3f6b14', ink: '#37590f' },
    D: { paper: '#cfe9e4', edge: '#76aca2', cloth: '#0d6660', ink: '#0f5550' },
    C: { paper: '#d2e1f5', edge: '#83a3cb', cloth: '#1e40a0', ink: '#1e3a8a' },
    B: { paper: '#e2d6f3', edge: '#a48ac8', cloth: '#5f1fa8', ink: '#581c87' },
    A: { paper: '#f6d5da', edge: '#cf8794', cloth: '#a80f35', ink: '#8c1233' },
    S: { paper: '#f8e3a3', edge: '#c29a33', cloth: '#1f1a14', ink: '#6b4406' },
    SS: { paper: '#f9cfa6', edge: '#cc7d3a', cloth: '#b83a08', ink: '#8a2f0c' },
    SSS: { paper: '#f0a9a0', edge: '#a61b1b', cloth: '#5c0710', ink: '#701414' }
};
export const getTone = (rank: string): PaperTone => PAPER_TONES[rank] || PAPER_TONES.F;

const QUEST_TYPE_LABEL: Partial<Record<string, string>> = {
    Rescue: '실종자 구출', Subjugation: '토벌', Collection: '수집', BountyHunt: '현상수배',
    Investigation: '조사', MercenaryEscort: '호송', TemporaryInstructor: '임시 교관'
};
const getTypeLabel = (type: Quest['type']) => QUEST_TYPE_LABEL[type] || '일반 의뢰';
const DANGER_LABEL: Record<Quest['danger'], string> = { Low: '낮음', Mid: '보통', High: '높음', Extreme: '매우 높음' };
const isHighDanger = (d: Quest['danger']) => d === 'High' || d === 'Extreme';

const ASSET_BASE = `${(import.meta as any).env?.BASE_URL || './'}assets/visuals/`;
const BOARD_IMG = `url("${ASSET_BASE}quest_board.webp")`;
const PAPER_IMG = `url("${ASSET_BASE}quest_paper.webp")`;
export const PAPER_INK = '#292524';

/** 나무 게시판 그림. 모서리 쇠장식은 그대로 두고, 의뢰가 많아 길어지면 가운데 널빤지를 이어 붙인다 */
export const BoardSkin: React.FC = () => (
    <span
        aria-hidden
        className="absolute inset-0 border-solid border-transparent border-x-[36px] border-y-[44px] sm:border-x-[58px] sm:border-y-[71px] pointer-events-none"
        style={{ borderImageSource: BOARD_IMG, borderImageSlice: '178 144 fill', borderImageRepeat: 'stretch round' }}
    />
);

/** 의뢰지 그림. 종이 모양대로 오려 등급 색을 입힌다 */
export const PaperSkin: React.FC<{ tone: PaperTone; shadow?: string }> = ({ tone, shadow = 'drop-shadow(2px 5px 4px rgba(0,0,0,.5))' }) => (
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
export const Nail: React.FC<{ large?: boolean }> = ({ large }) => (
    <img
        src={`${ASSET_BASE}quest_nail.webp`}
        alt=""
        className={`absolute left-1/2 -translate-x-1/2 z-10 pointer-events-none ${large ? 'top-2.5 w-6 h-6' : 'top-1.5 w-4 h-4'}`}
        style={{ filter: 'drop-shadow(1px 2px 1px rgba(0,0,0,.45))' }}
    />
);

/** 깃발 장식 금속: 하급은 무쇠, 중급은 은, S 이상은 금 */
const METALS = {
    iron: ['#e7e2da', '#a39a8d', '#5f574d'],
    silver: ['#ffffff', '#c3ccd8', '#76849a'],
    gold: ['#fff6cf', '#f0c24b', '#9a6410']
};
const getMetal = (rank: string): keyof typeof METALS => rank.startsWith('S') ? 'gold' : ['C', 'B', 'A'].includes(rank) ? 'silver' : 'iron';

/** 종이 위에 걸린 등급 깃발. S 이상은 금장식과 왕관이 붙는다 */
export const RankBanner: React.FC<{ rank: string; tone: PaperTone; className?: string }> = ({ rank, tone, className = '' }) => {
    const metal = getMetal(rank);
    const [hi, mid, lo] = METALS[metal];
    const isRoyal = metal === 'gold';
    const id = `quest-banner-${rank}`;
    const fontSize = rank.length === 1 ? 33 : rank.length === 2 ? 23 : 16;
    return (
        <svg viewBox="0 0 52 78" className={`pointer-events-none ${className}`} style={{ filter: 'drop-shadow(1px 3px 2px rgba(30,15,0,.45))' }} aria-hidden>
            <defs>
                <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={hi} /><stop offset=".5" stopColor={mid} /><stop offset="1" stopColor={lo} />
                </linearGradient>
                <linearGradient id={`${id}-letter`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#fff" /><stop offset=".45" stopColor={hi} /><stop offset="1" stopColor={mid} />
                </linearGradient>
                <linearGradient id={`${id}-fold`} x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0" stopColor="#000" stopOpacity=".38" /><stop offset=".2" stopColor="#fff" stopOpacity=".14" />
                    <stop offset=".42" stopColor="#000" stopOpacity=".12" /><stop offset=".68" stopColor="#fff" stopOpacity=".12" />
                    <stop offset="1" stopColor="#000" stopOpacity=".42" />
                </linearGradient>
            </defs>
            <path d="M5 4H47V75L26 62L5 75Z" fill={tone.cloth} />
            <path d="M5 4H47V75L26 62L5 75Z" fill={`url(#${id}-fold)`} />
            <path d="M9 7V67.5L26 57L43 67.5V7" fill="none" stroke={`url(#${id}-metal)`} strokeWidth={isRoyal ? 1.8 : 1.2} />
            {isRoyal && <path d="M17.5 21.5L15.5 12.5L21 16.5L26 10L31 16.5L36.5 12.5L34.5 21.5Z" fill={`url(#${id}-metal)`} />}
            <text
                x="26" y={isRoyal ? 40 : 35} textAnchor="middle" dominantBaseline="central"
                fill={isRoyal ? `url(#${id}-letter)` : '#fff'}
                style={{ fontFamily: 'inherit', fontWeight: 900, fontSize, letterSpacing: rank.length > 1 ? '-0.03em' : undefined }}
            >
                {rank}
            </text>
            <rect x="1" y="1" width="50" height="5.5" rx="2.75" fill={`url(#${id}-metal)`} stroke="rgba(0,0,0,.4)" strokeWidth=".6" />
        </svg>
    );
};

/** "토벌: 주작 무리 제거", "[구출 의뢰] 서울 던전…"처럼 앞에 붙은 분류를 떼어 제목과 나눈다 */
export const splitTitle = (quest: Quest): { label: string; headline: string } => {
    const m = quest.title.match(/^\[([^\]]+)\]\s*(.+)$/) || quest.title.match(/^([^:\s]{1,6}):\s*(.+)$/);
    return m ? { label: m[1], headline: m[2] } : { label: getTypeLabel(quest.type), headline: quest.title };
};

const TYPE_ICONS: Partial<Record<string, typeof Swords>> = {
    Subjugation: Swords, Collection: Gem, BountyHunt: Crosshair, Investigation: Search,
    Rescue: LifeBuoy, MercenaryEscort: Shield, TemporaryInstructor: BookOpen
};
/** 종이에 옅게 찍힌 의뢰 종류 문양 */
const TypeMark: React.FC<{ type: Quest['type']; color: string; size: number; className: string }> = ({ type, color, size, className }) => {
    const Icon = TYPE_ICONS[type] || ScrollText;
    return <Icon aria-hidden size={size} strokeWidth={1.5} className={`absolute pointer-events-none opacity-[.1] ${className}`} style={{ color }} />;
};

/** 보수를 적은 띠 (깃발과 같은 천) */
export const bandStyle = (rank: string, tone: PaperTone): React.CSSProperties => {
    const trim = METALS[getMetal(rank)][1];
    return {
        backgroundColor: tone.cloth,
        backgroundImage: 'linear-gradient(90deg, rgba(0,0,0,.28), rgba(255,255,255,.08) 30%, rgba(255,255,255,.08) 70%, rgba(0,0,0,.28))',
        boxShadow: `inset 0 2px 0 ${trim}, inset 0 -2px 0 ${trim}`
    };
};

const DANGER_LEVEL: Record<Quest['danger'], number> = { Low: 1, Mid: 2, High: 3, Extreme: 4 };
/** 위험도를 해골 개수로 표시 */
const DangerSkulls: React.FC<{ danger: Quest['danger']; size?: number }> = ({ danger, size = 15 }) => (
    <span className="flex items-center gap-0.5" role="img" aria-label={`위험도 ${DANGER_LABEL[danger] || danger}`} title={`위험도 ${DANGER_LABEL[danger] || danger}`}>
        {[1, 2, 3, 4].map(n => (
            <Skull key={n} size={size} strokeWidth={2.4} className={n <= (DANGER_LEVEL[danger] || 1) ? (isHighDanger(danger) ? 'text-red-800' : 'text-stone-800') : 'text-stone-900/20'} />
        ))}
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
    return (
        <div className="font-sans relative isolate min-h-full flex flex-col p-[18px] sm:p-[30px]">
            <BoardSkin />
            <div className="relative flex flex-wrap items-center justify-between gap-3 px-4 pt-4 pb-1 sm:px-7 sm:pt-5">
                <div>
                    <h3 className="text-2xl sm:text-[28px] leading-tight font-extrabold tracking-tight text-white" style={{ fontFamily: 'inherit', textShadow: '0 2px 0 rgba(40,20,5,.9), 0 4px 10px rgba(0,0,0,.6)' }}>의뢰 게시판</h3>
                    <p className="text-sm font-bold text-amber-100 mt-0.5" style={{ textShadow: '0 1px 3px rgba(0,0,0,.9)' }}>내 용병 등급 {currentRank}</p>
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
                        const { label, headline } = splitTitle(quest);
                        return (
                            <button
                                key={quest.id}
                                type="button"
                                onClick={() => onSelect(quest)}
                                disabled={isAccepted}
                                aria-label={`${quest.rank}급 의뢰 ${quest.title}${isLocked ? ' (등급 부족)' : ''}`}
                                className="relative text-left w-full px-6 pt-7 pb-[26px] rotate-[var(--tilt)] hover:rotate-0 focus-visible:rotate-0 hover:-translate-y-1 hover:z-10 transition-transform duration-200 disabled:cursor-default"
                                style={{
                                    color: PAPER_INK,
                                    '--tilt': `${TILTS[i % TILTS.length]}deg`,
                                    marginTop: DROPS[i % DROPS.length],
                                    filter: isLocked ? 'brightness(.6) saturate(.65)' : undefined
                                } as React.CSSProperties}
                            >
                                <PaperSkin tone={tone} />
                                <Nail />
                                <div className="relative">
                                    <TypeMark type={quest.type} color={tone.ink} size={104} className="-right-1 top-3" />
                                    <RankBanner rank={String(quest.rank)} tone={tone} className="absolute -top-8 -left-1 w-[58px]" />
                                    <div className="relative pl-[68px] min-h-[104px]">
                                        <div className="flex items-center justify-between gap-2 h-5">
                                            <span className="text-[13px] font-extrabold" style={{ color: tone.ink }}>{label}</span>
                                            <DangerSkulls danger={quest.danger} size={14} />
                                        </div>
                                        <h4 className="font-black tracking-tight text-[18px] leading-[1.25] line-clamp-3 break-keep mt-1" style={{ fontFamily: 'inherit' }}>{headline}</h4>
                                        <p className="text-[13px] font-medium leading-snug mt-1.5 line-clamp-2 break-keep text-stone-800">{quest.goal}</p>
                                    </div>
                                    <div className="relative -mx-3 mt-3 h-11 px-4 flex items-center justify-between gap-2 text-white" style={bandStyle(String(quest.rank), tone)}>
                                        <span className="text-[21px] font-black tracking-tight tabular-nums">{quest.rewardGold.toLocaleString()}<span className="text-sm ml-1">G</span></span>
                                        {isLocked
                                            ? <span className="text-[13px] font-extrabold flex items-center gap-1 shrink-0"><Lock size={13} strokeWidth={2.8} /> {quest.rank}급 필요</span>
                                            : !isAccepted && <span className="text-xs font-bold text-white/85 tabular-nums shrink-0">경험치 {quest.rewardExp.toLocaleString()}</span>}
                                    </div>
                                </div>
                                {isAccepted && (
                                    <span className="absolute right-5 bottom-8">
                                        <span className="block -rotate-6 border-[3px] border-red-700 text-red-700 bg-[#fbf3df] font-black text-lg leading-none px-3 py-1.5 rounded">수주 중</span>
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
            ) : (
                <div className="relative flex-1 flex items-center justify-center p-6 sm:p-8">
                    <div className="relative px-8 py-12 text-center max-w-xs -rotate-1" style={{ color: PAPER_INK }}>
                        <PaperSkin tone={PAPER_TONES.F} />
                        <Nail />
                        <p className="relative font-extrabold tracking-tight text-base">붙어 있는 의뢰가 없습니다</p>
                        <p className="relative text-xs mt-2 leading-relaxed break-keep">
                            {isRefreshedThisMonth ? '이번 달 의뢰는 모두 나갔습니다. 다음 달에 새 의뢰가 들어옵니다.' : '위의 「새 의뢰 붙이기」를 누르면 이번 달 의뢰가 게시됩니다.'}
                        </p>
                    </div>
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
    const { label, headline } = splitTitle(quest);
    return (
        <div className="font-sans game-overlay fixed inset-0 z-[85] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-150">
            <div className="relative w-full max-w-lg animate-in zoom-in-95 duration-200">
                <PaperSkin tone={tone} shadow="drop-shadow(0 18px 30px rgba(0,0,0,.7))" />
                <Nail large />
                <RankBanner rank={String(quest.rank)} tone={tone} className="absolute -top-2 left-7 sm:left-10 w-[76px] sm:w-[88px] z-10" />
                <div className="relative max-h-[88vh] overflow-y-auto custom-scrollbar px-8 py-10 sm:px-11 sm:py-12" style={{ color: PAPER_INK }}>
                    <TypeMark type={quest.type} color={tone.ink} size={190} className="right-8 top-14" />
                    <div className="relative flex items-start gap-3">
                        <div className="flex-1 min-w-0 pl-[88px] sm:pl-[104px] min-h-[84px] sm:min-h-[96px]">
                            <div className="text-[15px] font-extrabold" style={{ color: tone.ink }}>{label}</div>
                            <h3 className="font-black tracking-tight text-2xl sm:text-[28px] leading-tight break-keep mt-0.5" style={{ fontFamily: 'inherit' }}>{headline}</h3>
                        </div>
                        <button type="button" onClick={onClose} aria-label="닫기" className="w-9 h-9 -mr-2 -mt-1 rounded-lg flex items-center justify-center hover:bg-black/10 shrink-0">
                            <X size={20} />
                        </button>
                    </div>

                    <p className="relative text-[15px] font-medium leading-relaxed mt-4 break-keep">{quest.details}</p>

                    <div className="relative mt-5 flex items-end justify-between gap-4">
                        <div className="min-w-0">
                            <div className="text-[13px] font-extrabold" style={{ color: tone.ink }}>목표</div>
                            <div className="text-[17px] font-extrabold leading-snug break-keep">{quest.goal}</div>
                        </div>
                        <div className="shrink-0 flex flex-col items-end gap-1">
                            <div className="text-[13px] font-extrabold" style={{ color: tone.ink }}>위험도 {DANGER_LABEL[quest.danger] || quest.danger}</div>
                            <DangerSkulls danger={quest.danger} size={22} />
                        </div>
                    </div>

                    <div className="relative -mx-4 sm:-mx-6 mt-5 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 text-white" style={bandStyle(String(quest.rank), tone)}>
                        <span className="text-[28px] sm:text-[32px] leading-none font-black tracking-tight tabular-nums">{quest.rewardGold.toLocaleString()}<span className="text-lg ml-1">G</span></span>
                        <span className="text-sm font-bold text-white/90 tabular-nums text-right">경험치 {quest.rewardExp.toLocaleString()}</span>
                    </div>

                    <div className="relative flex gap-2.5 mt-5">
                        <button type="button" onClick={onClose} className="shrink-0 px-3 sm:px-6 whitespace-nowrap h-12 rounded-md font-bold text-sm border-2 hover:bg-black/5" style={{ borderColor: tone.ink, color: tone.ink }}>
                            다시 붙여 두기
                        </button>
                        <button type="button" onClick={() => onAccept(quest)} className="flex-1 h-12 rounded-md font-black text-base text-white bg-amber-800 hover:bg-amber-700 transition-colors flex items-center justify-center gap-2">
                            <Swords size={18} /> 의뢰 수락
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
