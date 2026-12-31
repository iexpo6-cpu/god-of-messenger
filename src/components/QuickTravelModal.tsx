import React, { useMemo } from 'react';
import { Character, Location } from '../types';
import { WORLD_GEOGRAPHY } from '../constants';
import { Castle, Crown, Compass, Crosshair, Map as MapIcon, X, Navigation, Coins, Clock, Flame } from 'lucide-react';
import { calculateTravelCostAndDays, findRegionForNation } from '../services/travelCalculationService';
import { getValidRivalLocation } from '../services/rivalLocationService';

interface QuickTravelModalProps {
    isOpen: boolean;
    onClose: () => void;
    character: Character;
    onTravel?: (destination: Location, cost: number, days: number) => void;
    onOpenMap: () => void;
    onOpenDungeon: () => void;
    onOpenHunt: () => void;
    onOpenBase?: () => void;
}

export const QuickTravelModal: React.FC<QuickTravelModalProps> = ({
    isOpen,
    onClose,
    character,
    onTravel,
    onOpenMap,
    onOpenDungeon,
    onOpenHunt,
    onOpenBase
}) => {
    const loc = character.currentLocation || { region: "아시아", nation: "대한민국", city: "서울" };
    const baseLoc = character.base?.location;
    const isAtBase = Boolean(
        baseLoc && 
        baseLoc.city === loc.city && 
        (!baseLoc.nation || !loc.nation || baseLoc.nation === loc.nation)
    );

    // 현재 국가의 수도 찾기
    let capitalCity = '수도';
    let capitalNation = loc.nation || '대한민국';
    let capitalRegion = loc.region || '아시아';
    if (loc.nation) {
        for (const [r, nations] of Object.entries(WORLD_GEOGRAPHY)) {
            if (nations && nations[loc.nation]) {
                capitalCity = nations[loc.nation].capital;
                capitalNation = loc.nation;
                capitalRegion = r;
                break;
            }
        }
    }
    const isAtCapital = loc.city === capitalCity;

    const capitalLocation: Location = useMemo(() => ({
        region: capitalRegion,
        nation: capitalNation,
        city: capitalCity
    }), [capitalRegion, capitalNation, capitalCity]);

    // 기지까지의 이동 정보 (시간, 비용, 방식)
    const baseTravelInfo = useMemo(() => {
        if (!baseLoc) return null;
        return calculateTravelCostAndDays(loc, baseLoc, character);
    }, [loc, baseLoc, character]);

    // 수도까지의 이동 정보 (시간, 비용, 방식)
    const capitalTravelInfo = useMemo(() => {
        return calculateTravelCostAndDays(loc, capitalLocation, character);
    }, [loc, capitalLocation, character]);

    const handleTravelToBase = () => {
        if (!baseLoc) {
            if (onOpenBase) onOpenBase();
            onClose();
            return;
        }
        if (isAtBase) {
            if (onOpenBase) onOpenBase();
            onClose();
            return;
        }
        if (!baseTravelInfo) return;
        if (character.money < baseTravelInfo.cost) {
            alert(`골드가 부족합니다. (필요: ${baseTravelInfo.cost.toLocaleString()}골드)`);
            return;
        }
        if (onTravel) {
            onTravel(baseLoc, baseTravelInfo.cost, baseTravelInfo.days);
        }
        onClose();
    };

    const handleTravelToCapital = () => {
        if (isAtCapital) {
            onClose();
            return;
        }
        if (!capitalTravelInfo) return;
        if (character.money < capitalTravelInfo.cost) {
            alert(`골드가 부족합니다. (필요: ${capitalTravelInfo.cost.toLocaleString()}골드)`);
            return;
        }
        if (onTravel) {
            onTravel(capitalLocation, capitalTravelInfo.cost, capitalTravelInfo.days);
        }
        onClose();
    };

    if (!isOpen) return null;

    return (
        <div 
            className="game-overlay fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={onClose}
        >
            <div 
                className="relative w-full max-w-sm bg-[#070b16] border border-white/10 rounded-2xl p-4 sm:p-5 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)] flex flex-col max-h-[90vh] overflow-hidden"
                onClick={e => e.stopPropagation()}
            >
                {/* 헤더 */}
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
                    <div className="flex items-center gap-2">
                        <Navigation size={18} className="text-amber-400" />
                        <div>
                            <h3 className="text-sm font-bold text-slate-100">빠른 이동</h3>
                            <p className="text-[10px] text-slate-400">
                                현재: <span className="text-amber-300 font-semibold">{loc.nation} {loc.city}</span>
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-1.5 hover:bg-[#0c1324] rounded-xl text-slate-400 hover:text-white transition-colors"
                        title="닫기"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* 이동 선택지 버튼 리스트 (모바일 터치 최적화) */}
                <div className="space-y-2 overflow-y-auto pr-0.5 custom-scrollbar">
                    {/* 1. 기지 이동 / 귀환 */}
                    <button
                        onClick={handleTravelToBase}
                        className={`w-full p-3 rounded-xl border flex items-center justify-between transition-all text-left group active:scale-[0.98] ${
                            isAtBase 
                                ? 'bg-emerald-950/30 border-emerald-600/60 text-emerald-300' 
                                : baseLoc 
                                ? 'bg-[#0c1324]/80 border-white/10 hover:border-emerald-500/60 hover:bg-emerald-950/20 text-slate-200' 
                                : 'bg-[#0c1324]/50 border-slate-850 text-slate-400 hover:border-amber-200/15'
                        }`}
                    >
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-lg bg-emerald-950/80 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
                                <Castle size={18} />
                            </div>
                            <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                                    <span>내 기지로 이동</span>
                                    {isAtBase && (
                                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
                                            체류 중
                                        </span>
                                    )}
                                </div>
                                <div className="text-[10px] text-slate-400 truncate mt-0.5 flex items-center gap-2">
                                    <span>{baseLoc ? `${baseLoc.nation || ''} ${baseLoc.city}` : '기지 미건설'}</span>
                                    {!isAtBase && baseTravelInfo && (
                                        <span className="text-emerald-400 flex items-center gap-1 font-mono font-bold">
                                            <Clock size={10} /> {baseTravelInfo.days}일
                                            <span className="text-slate-600">|</span>
                                            <Coins size={10} className="text-amber-400" /> {baseTravelInfo.cost.toLocaleString()}골드
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                        <span className="text-[10px] font-bold text-emerald-400 shrink-0 ml-2">
                            {isAtBase ? '기지 열기' : '이동'}
                        </span>
                    </button>
                </div>

                {/* 하단 닫기 */}
                <div className="mt-3 pt-3 border-t border-slate-850">
                    <button
                        onClick={onClose}
                        className="w-full py-2 bg-[#0c1324] hover:bg-slate-850 border border-white/10 text-slate-300 font-bold text-xs rounded-xl transition-all active:scale-95 text-center"
                    >
                        닫기
                    </button>
                </div>
            </div>
        </div>
    );
};

export default QuickTravelModal;
