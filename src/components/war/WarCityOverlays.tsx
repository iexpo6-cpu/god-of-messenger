import React from 'react';
import { Flame, Sword, Map, Shield, Crown, ChevronRight } from 'lucide-react';
import { requestOpenWarFront } from '../../utils/warFrontEvents';
import { CityAccessState } from '../../services/cityAccessService';

/**
 * 적국 도시: 성문이 닫혀 도시 캔버스 위를 덮는 화면.
 * 예전 CityInterface 성문 화면(전선 교전 구역)의 거점 습격·전선 상황실을 캔버스 시대에 맞게 옮겼다.
 */
export const WarClosedGateOverlay: React.FC<{
    nation: string;
    city: string;
    occupation: number;
    isMagyeLeader: boolean;
    raidClaimedToday: boolean;
    onRetreat: () => void;
}> = ({ nation, city, occupation, isMagyeLeader, raidClaimedToday, onRetreat }) => {
    const barPos = Math.max(0, Math.min(100, ((occupation + 100) / 200) * 100));
    return (
        <div className="absolute inset-0 z-[60] flex items-center justify-center p-4 bg-gradient-to-b from-red-950/85 via-[#070b16]/85 to-black/90 backdrop-blur-[2px]">
            <div className="w-full max-w-md bg-[#070b16]/95 border-2 border-red-600/70 rounded-3xl p-6 text-center shadow-[0_0_60px_rgba(220,38,38,0.35)] space-y-4">
                <div className="mx-auto w-16 h-16 rounded-2xl bg-red-900/60 border border-red-500/60 flex items-center justify-center">
                    <Flame size={34} className="text-red-400 animate-pulse" />
                </div>
                <div>
                    <div className="text-[11px] font-black text-red-400 tracking-widest mb-1">⚔️ 교전 중 · 성문 봉쇄</div>
                    <h3 className="text-2xl font-black text-white">{city} 전선 교전 구역</h3>
                    <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                        {isMagyeLeader
                            ? '제국의 지배자여, 인간들이 당신을 침략자로 규정하고 성문을 굳게 걸어 잠갔습니다.'
                            : `${nation}과(와)의 전쟁으로 성문이 굳게 닫혀 있습니다. 거점을 습격해 점유율을 확보해야 합니다.`}
                    </p>
                </div>

                <div className="text-left space-y-1.5">
                    <div className="flex justify-between text-[11px] font-bold">
                        <span className="text-slate-400">전선 점유율</span>
                        <span className={occupation >= 0 ? 'text-emerald-300' : 'text-red-300'}>{occupation}%</span>
                    </div>
                    <div className="relative h-2.5 rounded-full bg-gradient-to-r from-red-700 via-slate-700 to-emerald-600 overflow-hidden">
                        <div className="absolute top-0 bottom-0 w-1 bg-white shadow" style={{ left: `calc(${barPos}% - 2px)` }} />
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-500">
                        <span>적 우세 -100</span>
                        <span>100 지도자 결전</span>
                    </div>
                </div>

                <div className="flex flex-col gap-2">
                    <button
                        onClick={() => requestOpenWarFront({ nation, view: 'raid' })}
                        className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-sm flex items-center justify-center gap-2 active:scale-95"
                    >
                        <Sword size={18} /> {raidClaimedToday ? '거점 습격 개시 (오늘 점유율 획득 완료)' : '거점 습격 개시'}
                    </button>
                    <button
                        onClick={() => requestOpenWarFront({ nation, view: 'frontline' })}
                        className="w-full py-2.5 rounded-xl bg-[#16203a] hover:bg-slate-700 border border-red-700/50 text-red-200 font-bold text-sm flex items-center justify-center gap-2"
                    >
                        <Shield size={16} /> 전선 상황실
                    </button>
                    <button
                        onClick={onRetreat}
                        className="w-full py-2.5 rounded-xl bg-[#0c1324] hover:bg-[#16203a] border border-amber-200/15 text-slate-300 font-bold text-sm flex items-center justify-center gap-2"
                    >
                        <Map size={16} /> 도보 탐험 필드로 후퇴
                    </button>
                </div>
                <p className="text-[10px] text-slate-500">성 밖 야외 사냥터는 계속 이용할 수 있습니다.</p>
            </div>
        </div>
    );
};

/**
 * 도시 캔버스 위쪽에 붙는 전시·속국 상황 띠.
 * - 자국이 교전 중: 붉은 전시 체제 띠 + 작전 게시판
 * - 속국 관계: 금색 띠 + 통치/조공 창구
 */
export const WartimeCityBanner: React.FC<{
    homeFronts: Array<{ nation: string; occupation: number }>;
    access: CityAccessState;
    nation: string;
}> = ({ homeFronts, access, nation }) => {
    if (access.status === 'vassal_subject' || access.status === 'vassal_owner') {
        const owner = access.status === 'vassal_owner';
        return (
            <button
                onClick={() => requestOpenWarFront({ nation, view: 'frontline' })}
                title={owner ? `${nation}은(는) 우리의 속국입니다 · 속국 통치` : `${nation}의 감시를 받는 속국 상태 · 조공 창구`}
                className="absolute top-2 left-1/2 -translate-x-1/2 z-[55] flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full bg-amber-950/90 border border-amber-500/60 text-[10px] sm:text-[11px] font-bold text-amber-200 shadow-lg hover:border-amber-300 whitespace-nowrap max-w-[90%]"
            >
                <Crown size={13} className="text-amber-400 shrink-0" />
                {/* 모바일: 짧게 / 넓은 화면: 전체 문구 */}
                <span className="sm:hidden">{owner ? '속국 통치' : '속국 · 조공'}</span>
                <span className="hidden sm:inline truncate">
                    {owner ? `${nation}은(는) 우리의 속국입니다 · 속국 통치` : `${nation}의 감시를 받는 속국 상태 · 조공 창구`}
                </span>
                <ChevronRight size={13} className="shrink-0" />
            </button>
        );
    }
    if (homeFronts.length === 0) return null;
    const label = homeFronts.slice(0, 2).map(f => `${f.nation} ${f.occupation}%`).join(' · ');
    const fullLabel = `전시 체제 · 교전국 ${label}${homeFronts.length > 2 ? ` 외 ${homeFronts.length - 2}` : ''}`;
    return (
        <>
            {/* 전시 분위기: 화면 가장자리를 붉게 (모바일은 화면이 좁아 옅게) */}
            <div className="absolute inset-0 z-[54] pointer-events-none shadow-[inset_0_0_40px_rgba(185,28,28,0.3)] sm:shadow-[inset_0_0_90px_rgba(185,28,28,0.45)]" />
            <button
                onClick={() => requestOpenWarFront(homeFronts.length === 1 ? { nation: homeFronts[0].nation } : {})}
                title={`${fullLabel} · 작전 게시판`}
                className="absolute top-2 left-1/2 -translate-x-1/2 z-[55] flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full bg-red-950/90 border border-red-500/70 text-[10px] sm:text-[11px] font-bold text-red-100 shadow-lg hover:border-red-300 animate-in fade-in whitespace-nowrap max-w-[90%]"
            >
                <Flame size={13} className="text-red-400 animate-pulse shrink-0" />
                {/* 모바일: "전시 · 교전 N" 한 줄 칩 */}
                <span className="sm:hidden">
                    전시 · 교전 {homeFronts.length}
                </span>
                <span className="hidden sm:inline truncate">{fullLabel}</span>
                <span className="hidden sm:inline text-red-300">작전 게시판</span>
                <ChevronRight size={13} className="shrink-0" />
            </button>
        </>
    );
};
