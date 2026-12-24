
import React from 'react';
import { Character, Quest } from '../types';
import { ScrollText, CheckCircle, Clock, Skull, Truck, Zap, Target, Shield, Compass, Trees, Sun, Text, Coins, Award, Package, Eye, Search, Heart, ChevronRight, ChevronDown, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { GUIDE_ACTS, GUIDE_FORK_LEVEL, GUIDE_PATH_LABEL, getActiveGuideObjectives } from '../services/guideService';

interface Props {
    character: Character;
    onToggleTrack: (questId: string) => void;
    isCombat?: boolean;
    /** 엘라의 신탁 다시 보기 열기 */
    onOpenOracle?: () => void;
}

const QuestTracker: React.FC<Props> = React.memo(({ character, onToggleTrack, isCombat = false, onOpenOracle }) => {
    // [스마트 상태 기억] 사용자가 접어두면 접힌 상태, 펼쳐두면 펼친 상태를 localStorage에 유지 (태블릿/모바일은 기본 접힘)
    const [isCollapsed, setIsCollapsed] = React.useState(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('quest_tracker_collapsed');
            if (saved !== null) return saved === 'true';
            return window.innerWidth < 1024;
        }
        return false;
    });

    const effectiveCollapsed = isCombat ? true : isCollapsed;

    // 신탁 카드만 따로 접기 (의뢰 목록은 그대로 보면서 신탁 목표만 한 줄로)
    const [isGuideCollapsed, setIsGuideCollapsed] = React.useState(() => {
        try {
            return typeof window !== 'undefined' && localStorage.getItem('quest_tracker_guide_collapsed') === 'true';
        } catch {
            return false;
        }
    });
    const toggleGuideCollapsed = (e: React.MouseEvent) => {
        e.stopPropagation();
        setIsGuideCollapsed(prev => {
            const next = !prev;
            try {
                localStorage.setItem('quest_tracker_guide_collapsed', String(next));
            } catch {
                // Ignore quota error
            }
            return next;
        });
    };

    // 아예 치우기: 다른 창의 닫기(X) 버튼을 가릴 때 화면 오른쪽 끝의 작은 손잡이로만 남긴다
    const [isHidden, setIsHidden] = React.useState(() => {
        try {
            return typeof window !== 'undefined' && localStorage.getItem('quest_tracker_hidden') === 'true';
        } catch {
            return false;
        }
    });
    const setHidden = (next: boolean) => {
        setIsHidden(next);
        try {
            localStorage.setItem('quest_tracker_hidden', String(next));
        } catch {
            // Ignore quota error
        }
    };

    const handleToggleCollapse = () => {
        if (isCombat) return;
        setIsCollapsed(prev => {
            const next = !prev;
            if (typeof window !== 'undefined') {
                try {
                    localStorage.setItem('quest_tracker_collapsed', String(next));
                } catch {
                    // Ignore quota error
                }
            }
            return next;
        });
    };

    const trackedQuestIds = character?.trackedQuestIds;
    const mercenaryQuestsRaw = character?.mercenaryData?.activeQuests;
    const militaryMissionsRaw = character?.militaryData?.activeMissions;

    const trackedQuests = React.useMemo(() => {
        if (!trackedQuestIds || trackedQuestIds.length === 0) return [];
        const mercenaryQuests = Array.isArray(mercenaryQuestsRaw) ? mercenaryQuestsRaw : [];
        const militaryMissions = Array.isArray(militaryMissionsRaw) ? militaryMissionsRaw : [];
        return [
            ...mercenaryQuests.map(q => ({ ...q, category: 'Mercenary' })),
            ...militaryMissions.map(m => ({ ...m, category: 'Military' }))
        ].filter(q => q && trackedQuestIds.includes(q.id));
    }, [trackedQuestIds, mercenaryQuestsRaw, militaryMissionsRaw]);

    const hasCompletedQuest = React.useMemo(() => {
        if (trackedQuests.length === 0) return false;
        return trackedQuests.some(quest => {
            let current = quest.currentAmount || 0;
            const target = quest.targetAmount || 1;
            const targetName = quest.targetName || "대상";
            if ((quest.type === 'Collection' || quest.type === 'MilitarySupply') && targetName) {
                current = (character?.inventory || []).reduce((acc, item) => {
                    if (item && item.name === targetName) return acc + (item.stock || 1);
                    return acc;
                }, 0);
            }
            return current >= target;
        });
    }, [trackedQuests, character?.inventory]);

    // 길잡이(엘라의 신탁): 현재 막 목표 / 갈림길 대기 / 고른 길의 목표
    const guide = character?.guide;
    const guideObjectives = React.useMemo(
        () => (guide ? getActiveGuideObjectives(character) : []),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [guide]
    );
    const forkReady = !!guide && !guide.path && (character.level || 0) >= GUIDE_FORK_LEVEL;
    // 엔딩을 본 뒤에는 숨긴다 (4·5단계에서 엔딩 이후 안내를 붙인다)
    const showGuide = !!guide && !guide.ending;
    const guideActInfo = guide ? GUIDE_ACTS[guide.act - 1] : undefined;
    const nextActInfo = guide ? GUIDE_ACTS[guide.act] : undefined;

    if (isCombat || (trackedQuests.length === 0 && !showGuide)) return null;

    const getQuestIcon = (type: string, category: string) => {
        if (category === 'Military') {
            switch(type) {
                case 'Subjugation': return <Skull className="text-red-500" size={14}/>;
                case 'MilitaryPatrol': return <Compass className="text-blue-400" size={14}/>;
                case 'MilitaryDefense': return <Shield className="text-blue-400" size={14}/>;
                case 'MilitaryEscort': return <Truck className="text-blue-400" size={14}/>;
                case 'MilitarySupply': return <Package className="text-amber-400" size={14}/>;
                case 'MilitaryRecon': return <Eye className="text-indigo-400" size={14}/>;
                default: return <Shield className="text-blue-400" size={14}/>;
            }
        }
        switch(type) {
            case 'Subjugation': return <Skull className="text-red-500" size={14}/>;
            case 'Collection': return <Coins className="text-amber-400" size={14}/>;
            case 'Investigation': return <Search className="text-indigo-400" size={14}/>;
            case 'Rescue': return <Heart className="text-pink-500" size={14}/>;
            case 'MercenaryEscort': return <Truck className="text-blue-400" size={14}/>;
            case 'DivineOracle': return <Sun className="text-white-500" size={14}/>;
            case 'DemonContract': return <Text className="text-red-500" size={14}/>;
            case 'RacialNatureProtection': return <Trees className="text-green-500" size={14}/>;
            case 'BeastArenaBattle': return <Zap className="text-white-500" size={14}/>;
            default: return <ScrollText className="text-slate-400" size={14}/>;
        }
    };

    if (isHidden) {
        return (
            <button
                type="button"
                onClick={() => setHidden(false)}
                className="fixed top-[172px] md:top-20 right-0 z-[45] flex items-center gap-1 pl-1.5 pr-1 py-1.5 rounded-l-lg bg-slate-950/80 hover:bg-slate-900 border border-r-0 border-slate-700/70 text-indigo-300 hover:text-indigo-200 shadow-lg transition-colors"
                title="퀘스트 창 다시 보기"
            >
                <ScrollText size={14} />
                {(hasCompletedQuest || forkReady) && <span className="w-1.5 h-1.5 rounded-full bg-green-500" />}
            </button>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            // 다른 창(대부분 z-50 이상)보다 아래에 두어, 창의 닫기 버튼을 가리지 않게 한다
            className="fixed top-[172px] right-2 md:top-20 md:right-4 z-[45] w-auto max-w-[190px] sm:max-w-[240px] md:w-64 pointer-events-none"
        >
            <div className="bg-slate-950/90 border border-slate-800/80 rounded-xl shadow-2xl overflow-hidden pointer-events-auto">
                {/* Header */}
                <div 
                    className={`p-2.5 md:p-3 ${!effectiveCollapsed ? 'border-b border-slate-800/80' : ''} flex justify-between items-center ${isCombat ? 'cursor-default' : 'cursor-pointer hover:bg-slate-900/60'} transition-colors gap-2 select-none`}
                    onClick={handleToggleCollapse}
                >
                    <div className="flex items-center gap-1.5 md:gap-2 min-w-0">
                        <ScrollText size={15} className="text-indigo-400 shrink-0" />
                        <span className="text-[11px] md:text-xs font-bold text-slate-200 uppercase tracking-wider font-cinzel truncate">Quest</span>
                        {trackedQuests.length > 0 && (
                            <span className="bg-indigo-600 text-[10px] px-1.5 py-0.2 rounded-full text-white font-bold shrink-0">
                                {trackedQuests.length}
                            </span>
                        )}
                        {showGuide && onOpenOracle && (
                            <button
                                onClick={(e) => { e.stopPropagation(); onOpenOracle(); }}
                                className="flex items-center gap-0.5 bg-amber-500/15 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-[10px] px-1.5 py-0.5 rounded-full font-bold shrink-0 transition-colors"
                                title="엘라의 신탁 다시 보기"
                            >
                                <Sun size={10} /> 신탁
                            </button>
                        )}
                        {hasCompletedQuest && (
                            <span className="flex h-2 w-2 relative shrink-0" title="완료 가능한 의뢰 있음">
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                            </span>
                        )}
                    </div>
                    {!isCombat && (
                        <span
                            className="flex items-center gap-0.5 text-[10px] text-slate-400 hover:text-slate-200 bg-slate-800/60 border border-slate-700/60 rounded px-1.5 py-0.5 shrink-0"
                            title={effectiveCollapsed ? '퀘스트 창 펼치기' : '퀘스트 창 접기'}
                        >
                            <span className="hidden sm:inline">{effectiveCollapsed ? '펼치기' : '접기'}</span>
                            {effectiveCollapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
                        </span>
                    )}
                    <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setHidden(true); }}
                        className="shrink-0 p-0.5 rounded text-slate-500 hover:text-slate-200 hover:bg-slate-800/80"
                        title="퀘스트 창 치우기 (오른쪽 끝 손잡이로 다시 열 수 있어요)"
                    >
                        <X size={13} />
                    </button>
                </div>

                <AnimatePresence>
                    {!effectiveCollapsed && (
                        <motion.div 
                            initial={{ height: 0 }}
                            animate={{ height: 'auto' }}
                            exit={{ height: 0 }}
                            className="overflow-hidden"
                        >
                            <div className="p-2 space-y-2 max-h-[60vh] overflow-y-auto custom-scrollbar">
                                {showGuide && guide && guideActInfo && (
                                    <div
                                        className={`bg-amber-950/20 border border-amber-700/30 rounded-lg p-2.5 ${onOpenOracle ? 'cursor-pointer hover:bg-amber-950/40' : ''} transition-colors`}
                                        onClick={(e) => { e.stopPropagation(); onOpenOracle?.(); }}
                                        title="엘라의 신탁 열기"
                                    >
                                        <div className={`flex items-center gap-1.5 ${isGuideCollapsed ? '' : 'mb-1.5'}`}>
                                            <Sun size={13} className="text-amber-400 shrink-0" />
                                            <span className={`flex-1 min-w-0 text-[11px] font-bold truncate ${guide.path === 'dark' ? 'text-red-300' : 'text-amber-300'}`}>
                                                {guide.path
                                                    ? GUIDE_PATH_LABEL[guide.path]
                                                    : forkReady ? '신탁 · 갈림길' : `신탁 ${guide.act}막 「${guideActInfo.title}」`}
                                            </span>
                                            {isGuideCollapsed && guideObjectives.length > 0 && (
                                                <span className="text-[9px] text-slate-400 shrink-0">목표 {guideObjectives.length}</span>
                                            )}
                                            <button
                                                onClick={toggleGuideCollapsed}
                                                className="text-slate-500 hover:text-amber-300 shrink-0 p-0.5 -m-0.5"
                                                title={isGuideCollapsed ? '신탁 펼치기' : '신탁 접기'}
                                            >
                                                {isGuideCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                                            </button>
                                        </div>
                                        {!isGuideCollapsed && forkReady && (
                                            <div className="text-[10px] leading-snug mb-1">
                                                <div className="text-amber-200 font-bold">★ 신계의 길 / 마계의 길 선택</div>
                                                <div className="text-slate-500 italic truncate">눌러서 엘라의 신탁을 열고 길을 고르세요.</div>
                                            </div>
                                        )}
                                        {isGuideCollapsed ? null : guideObjectives.length > 0 ? (
                                            <div className="space-y-1">
                                                {guideObjectives.map(o => (
                                                    <div key={o.id} className="text-[10px] leading-snug">
                                                        <div className="text-slate-200 font-bold truncate">
                                                            {o.id === guideActInfo.coreObjectiveId && <span className="text-amber-400 mr-0.5">★</span>}
                                                            {o.title}
                                                        </div>
                                                        <div className="text-slate-500 italic truncate">{o.hint}</div>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : !forkReady && (
                                            <div className="flex items-center gap-1 text-[10px] text-emerald-400">
                                                <CheckCircle size={10} />
                                                <span className="truncate">
                                                    {guide.path
                                                        ? '다음 안내를 기다리는 중'
                                                        : nextActInfo ? `Lv${nextActInfo.minLevel} 도달 시 ${nextActInfo.act}막` : `Lv${GUIDE_FORK_LEVEL} 도달 시 갈림길`}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                )}
                                {trackedQuests.map(quest => {
                                    let current = quest.currentAmount || 0;
                                    const target = quest.targetAmount || 1;
                                    const targetName = quest.targetName || "대상";

                                    if ((quest.type === 'Collection' || quest.type === 'MilitarySupply') && targetName) {
                                        current = character.inventory.reduce((acc, item) => {
                                            if (item.name === targetName) return acc + (item.stock || 1);
                                            return acc;
                                        }, 0);
                                    }

                                    const isReady = current >= target;
                                    const progressPercent = Math.min(100, (current / target) * 100);

                                    return (
                                        <div key={quest.id} className="bg-slate-900/50 border border-slate-800/50 rounded-lg p-2.5 relative group">
                                            <button 
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onToggleTrack(quest.id);
                                                }}
                                                className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity text-slate-500 hover:text-red-400"
                                                title="추적 해제"
                                            >
                                                <X size={12} />
                                            </button>

                                            <div className="flex items-start gap-2 mb-1.5">
                                                <div className="mt-0.5">
                                                    {getQuestIcon(quest.type, quest.category)}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <h4 className={`text-[11px] font-bold truncate flex items-center gap-1.5 ${isReady ? 'text-green-400' : 'text-slate-200'}`}>
                                                        {quest.isEmergency && <span className="bg-red-900/50 text-red-400 border border-red-500/50 text-[8px] px-1 py-0.5 rounded uppercase tracking-wider shrink-0">긴급</span>}
                                                        <span className="truncate">{quest.title}</span>
                                                    </h4>
                                                    <p className="text-[9px] text-slate-500 truncate italic">
                                                        {quest.goal}
                                                    </p>
                                                </div>
                                            </div>

                                            {quest.targetAmount && quest.targetAmount > 0 && (
                                                <div className="space-y-1">
                                                    <div className="flex justify-between text-[9px] font-mono">
                                                        <span className="text-slate-400 truncate max-w-[70%]">{targetName}</span>
                                                        <span className={isReady ? 'text-green-400' : 'text-indigo-400'}>
                                                            {current}/{target}
                                                        </span>
                                                    </div>
                                                    <div className="h-1 w-full bg-slate-800 rounded-full overflow-hidden">
                                                        <motion.div 
                                                            initial={{ width: 0 }}
                                                            animate={{ width: `${progressPercent}%` }}
                                                            className={`h-full ${isReady ? 'bg-green-500 shadow-[0_0_5px_rgba(34,197,94,0.5)]' : 'bg-indigo-500'}`}
                                                        />
                                                    </div>
                                                </div>
                                            )}

                                            {isReady && (
                                                <div className="mt-1.5 flex items-center gap-1 text-[9px] text-green-400 font-bold animate-pulse">
                                                    <CheckCircle size={10} />
                                                    <span>완료 가능</span>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </motion.div>
    );
});

export default QuestTracker;
