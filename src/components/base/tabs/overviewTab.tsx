/**
 * 기지 창의 '개요' 탭 화면.
 * BaseModal.tsx의 탭 영역 JSX를 그대로 옮긴 함수다. 바깥 변수는 같은 이름으로 ctx에서 받는다.
 */
import { AlertTriangle, ArrowUpCircle, Hammer, Home, Star, Truck, X } from 'lucide-react';
import { BASE_LEVEL_CONFIG, BASE_UPGRADE_COSTS, FACILITIES_INFO } from '../../../constants';
import { calculateBaseDefense } from '../../../utils';
import { payOffBaseMaintenance } from '../../../services/maintenanceValidationService';
import { BaseExteriorRemodelPanel } from '../BaseExteriorRemodelPanel';
import { getConstructionProgress, getConstructionRemainingTime } from '../../../services/baseConstructionService';
import { type Base, type Character, type Location } from '../../../types';
import React from 'react';

export interface RenderOverviewTabContext {
  character: Character;
  onPurchaseBase: () => void;
  onUpdateCharacter: (newChar: Character, logMsg: string, dailyReport?: any) => void;
  onRelocate: () => void;
  base: Base;
  nextConfig: { cost: number; requiredLevel: number; description: string; gridSize: number; };
  favorites: string[];
  isFavSettingsOpen: boolean;
  setIsFavSettingsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  toggleFavorite: (facilityId: string) => void;
  handleNavigateToFacility: (facilityId: string) => void;
  handleBaseUpgrade: () => void;
  loc: Location;
}

export function renderOverviewTab(ctx: RenderOverviewTabContext) {
  const {
    character, onPurchaseBase, onUpdateCharacter, onRelocate, base, nextConfig,
    favorites, isFavSettingsOpen, setIsFavSettingsOpen, toggleFavorite, handleNavigateToFacility, handleBaseUpgrade,
    loc,
  } = ctx;
  return (
                        <div className="space-y-6">
                            {!base ? (
                                <div className="bg-[#070b16] p-8 rounded-xl border border-dashed border-amber-500/50 text-center">
                                    <Home size={64} className="mx-auto text-amber-500/30 mb-4" />
                                    <h3 className="text-xl font-bold text-white mb-2">기지 부지 발견</h3>
                                    <p className="text-sm text-slate-400 mb-6">현재 위치한 {loc.city}에 기지를 건설할 수 있는 광활한 부지가 있습니다.</p>
                                    <div className="bg-[#0c1324] p-4 rounded-lg border border-white/10 mb-6 inline-block text-left text-xs space-y-2">
                                        <div className="flex justify-between gap-8">
                                            <span className="text-slate-500">건설 비용</span>
                                            <span className="text-amber-400 font-bold">{BASE_LEVEL_CONFIG[0].cost.toLocaleString()} G</span>
                                        </div>
                                        <div className="flex justify-between gap-8">
                                            <span className="text-slate-500">필요 레벨</span>
                                            <span className="text-green-400 font-bold">Lv.{BASE_LEVEL_CONFIG[0].requiredLevel}</span>
                                        </div>
                                        {/* [ADDED] Age Requirement Info */}
                                        <div className="flex justify-between gap-8">
                                            <span className="text-slate-500">필요 연령</span>
                                            <span className={parseInt(character.age) >= 17 ? 'text-green-400 font-bold' : 'text-red-500 font-bold'}>만 17세 이상 (현재: {character.age})</span>
                                        </div>
                                    </div>
                                    <button 
                                        onClick={onPurchaseBase}
                                        disabled={character.money < BASE_LEVEL_CONFIG[0].cost || character.level < BASE_LEVEL_CONFIG[0].requiredLevel || parseInt(character.age) < 17}
                                        className="w-full py-4 bg-amber-700 hover:bg-amber-600 disabled:bg-[#16203a] disabled:text-slate-500 text-white font-bold rounded-lg shadow-lg transition-all"
                                    >
                                        기지 건설하기
                                    </button>
                                </div>
                            ) : (
                                <>
                                    <div className="bg-gradient-to-r from-[#16203a] to-[#0c1324] p-6 rounded-xl border border-amber-200/15 relative overflow-hidden">
                                        <div className="absolute top-0 right-0 p-10 opacity-5"><Home size={150} /></div>
                                        <div className="relative z-10">
                                            <div className="flex justify-between items-start mb-2">
                                                <h3 className="text-lg font-bold text-indigo-400">현재 상태</h3>
                                                {onRelocate && <button onClick={onRelocate} className="text-xs bg-[#16203a] hover:bg-slate-700 text-slate-300 px-3 py-1.5 rounded border border-amber-200/25 flex items-center transition-colors"><Truck size={12} className="mr-1"/> 기지 이사</button>}
                                            </div>
                                            <div className="grid grid-cols-2 gap-4 text-sm mb-4">
                                                <div className="flex justify-between border-b border-amber-200/15 pb-2"><span className="text-slate-400">위치</span><span className="text-white font-mono">{base.location?.city || "알 수 없음"}</span></div>
                                                <div className="flex justify-between border-b border-amber-200/15 pb-2">
                                                    <span className="text-slate-400">기지 레벨</span>
                                                    <span className="text-white font-mono flex items-center gap-1.5">
                                                        Lv.{base.level}
                                                        {base.underConstruction && (
                                                            <span className="text-[10px] bg-amber-950/90 border border-amber-500/70 text-amber-300 px-1.5 py-0.5 rounded font-extrabold flex items-center gap-1 animate-pulse">
                                                                <Hammer size={10} className="text-amber-400" /> Lv.{base.targetLevel || (base.level + 1)} 공사 중
                                                            </span>
                                                        )}
                                                    </span>
                                                </div>
                                                <div className="flex justify-between border-b border-amber-200/15 pb-2"><span className="text-slate-400">거주 인구</span><span className="text-white font-mono">{character.inactiveCompanions?.length || 0}명</span></div>
                                                <div className="flex justify-between border-b border-amber-200/15 pb-2"><span className="text-slate-400">보유 골드</span><span className="text-amber-400 font-mono">{character.money.toLocaleString()} G</span></div>
                                                <div className="flex justify-between border-b border-amber-200/15 pb-2"><span className="text-slate-400">기지 방어력</span><span className="text-blue-400 font-mono">{calculateBaseDefense(base, character.companions.concat(character.inactiveCompanions || []))}</span></div>
                                                <div className="flex flex-col gap-1.5 border-b border-amber-200/15 pb-2">
                                                    <div className="flex justify-between items-center">
                                                        <span className="text-slate-400">월간 유지비</span>
                                                        <span className="font-mono text-right flex items-center gap-1.5">
                                                            {(() => {
                                                                const bLv = base.level || 1;
                                                                const bFee = bLv * 10000;
                                                                const vFacs = (base.layout || []).filter(inst => inst && inst.type);
                                                                const fCount = vFacs.length;
                                                                const fLvSum = vFacs.reduce((sum, inst) => sum + (inst.level || 1), 0);
                                                                const fFee = fCount * 1000 * fLvSum;
                                                                const total = bFee + fFee;
                                                                const isShort = (character.money || 0) < total;
                                                                return (
                                                                    <>
                                                                        <span className={isShort ? "text-rose-400 font-bold" : "text-slate-200 font-bold"}>
                                                                            {total.toLocaleString()} G
                                                                        </span>
                                                                        {isShort && (
                                                                            <span className="text-[10px] bg-red-950/80 border border-red-500/60 text-red-300 px-1 py-0.2 rounded font-bold animate-pulse">
                                                                                골드 부족
                                                                            </span>
                                                                        )}
                                                                    </>
                                                                );
                                                            })()}
                                                        </span>
                                                    </div>

                                                    {/* 체납 상태 및 미납금 안내 */}
                                                    {((base.overdueMonths && base.overdueMonths > 0) || (base.unpaidMaintenance && base.unpaidMaintenance > 0)) && (
                                                        <div className="mt-1 p-2 bg-red-950/40 border border-red-500/50 rounded-lg text-xs space-y-1">
                                                            <div className="flex items-center justify-between font-bold">
                                                                <span className="text-red-300 flex items-center gap-1">
                                                                    <AlertTriangle size={12} className="text-red-400" />
                                                                    {base.isFacilitySuspended ? (
                                                                        <span className="text-red-400 font-black">시설 가동 중단 (체납 3단계)</span>
                                                                    ) : base.overdueMonths === 2 ? (
                                                                        <span className="text-amber-400">체납 2단계 (생산 75% 감소, 사기 하락)</span>
                                                                    ) : (
                                                                        <span className="text-amber-300">체납 1단계 (생산 50% 감소)</span>
                                                                    )}
                                                                </span>
                                                                <span className="text-red-300 font-mono">
                                                                    미납 {(base.unpaidMaintenance || 0).toLocaleString()} G
                                                                </span>
                                                            </div>

                                                            <div className="flex items-center justify-between pt-1">
                                                                <span className="text-[10px] text-slate-400">
                                                                    {base.isFacilitySuspended ? "완납 전까지 시설 가동이 정지됩니다." : "완납 시 모든 페널티가 즉시 해제됩니다."}
                                                                </span>
                                                                {(character.money || 0) >= (base.unpaidMaintenance || 0) && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            const res = payOffBaseMaintenance(character);
                                                                            if (res.success) {
                                                                                onUpdateCharacter(res.updatedCharacter, res.message);
                                                                            }
                                                                        }}
                                                                        className="px-2 py-0.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded text-[10px] font-bold transition-colors shadow-sm"
                                                                    >
                                                                        체납금 완납
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* 기지 외형 개축 공사 (동일 레벨 타 지역/성전 건축 양식 변경) */}
                                    <BaseExteriorRemodelPanel
                                        character={character}
                                        onUpdateCharacter={onUpdateCharacter}
                                    />

                                    {/* 즐겨찾기 시설 바로가기 숏컷 구역 */}
                                    {base && (
                                        <div className="bg-[#070b16] p-5 rounded-xl border border-indigo-500/30">
                                            <div className="flex justify-between items-center mb-4">
                                                <h3 className="text-sm font-extrabold text-indigo-400 flex items-center gap-1.5">
                                                    <Star size={16} className="text-amber-400 fill-amber-400" /> 자주 가는 시설 바로가기
                                                </h3>
                                                <button
                                                    onClick={() => setIsFavSettingsOpen(true)}
                                                    className="text-[11px] bg-[#0c1324] hover:bg-slate-850 text-indigo-300 font-bold px-2.5 py-1 rounded-lg border border-indigo-800/40 flex items-center gap-1 transition-colors active:scale-95"
                                                >
                                                    <Star size={11} className="fill-indigo-300" /> 설정
                                                </button>
                                            </div>

                                            {/* 즐겨찾기 목록 */}
                                            {(() => {
                                                const builtTypes = (base.layout || []).map(inst => inst.type);
                                                const favoritedBuilt = favorites.filter(id => builtTypes.includes(id));

                                                if (favoritedBuilt.length === 0) {
                                                    return (
                                                        <div className="text-center py-6 text-slate-500 text-xs bg-[#0c1324]/50 rounded-lg border border-dashed border-white/10">
                                                            등록된 즐겨찾기 시설이 없습니다.<br/>
                                                            설정 버튼을 클릭해 자주 가는 시설을 선택해 보세요.
                                                        </div>
                                                    );
                                                }

                                                return (
                                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                                                        {favoritedBuilt.map(favId => {
                                                            const facInfo = FACILITIES_INFO.find(f => f.id === favId);
                                                            if (!facInfo) return null;
                                                            const instance = base.layout?.find(inst => inst.type === favId);
                                                            if (!instance) return null;
                                                            
                                                            const level = instance.level || 1;
                                                            const isMulti = favId === 'farm' || favId === 'mine' || favId === 'alchemy' || favId === 'cooking' || favId === 'lab' || favId === 'workshop';
                                                            const assigneeId = isMulti 
                                                                ? (base.multiAssignments?.[instance.id]?.[0]) 
                                                                : (base.assignments?.[instance.id] || base.assignments?.[favId]);
                                                            const assignee = character.inactiveCompanions?.find(c => c.id === assigneeId);

                                                            return (
                                                                <button
                                                                    key={favId}
                                                                    onClick={() => handleNavigateToFacility(favId)}
                                                                    className="p-3 bg-[#0c1324] hover:bg-slate-850 border border-white/10 hover:border-indigo-500/50 rounded-xl text-left flex flex-col justify-between transition-all group duration-200 shadow-md relative overflow-hidden"
                                                                >
                                                                    <div className="flex justify-between items-start w-full gap-2 z-10">
                                                                        <span className="font-extrabold text-xs text-white group-hover:text-indigo-400 transition-colors truncate">
                                                                            {facInfo.name}
                                                                        </span>
                                                                        <span className="text-[10px] font-mono bg-indigo-950 text-indigo-300 px-1.5 py-0.5 rounded border border-indigo-800/40 shrink-0">
                                                                            Lv.{level}
                                                                        </span>
                                                                    </div>
                                                                    <div className="flex items-center justify-between mt-3 text-[10px] text-slate-400 z-10">
                                                                        <span className="truncate text-slate-400 group-hover:text-slate-300">
                                                                            {assignee ? `👤 ${assignee.name}` : '👤 배치 없음'}
                                                                        </span>
                                                                        <span className="text-[9px] text-indigo-400 group-hover:translate-x-1 transition-transform">
                                                                            바로가기 →
                                                                        </span>
                                                                    </div>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                );
                                            })()}
                                        </div>
                                    )}

                                    {/* 즐겨찾기 설정 팝업 모달 (모바일 최적화) */}
                                    {isFavSettingsOpen && base && (
                                        <div className="game-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                                            <div className="bg-[#0c1324] border border-slate-750 rounded-2xl p-5 max-w-md w-full shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)] flex flex-col max-h-[85vh]">
                                                <div className="flex justify-between items-center pb-3 border-b border-white/10 mb-4 shrink-0">
                                                    <div className="flex items-center gap-2">
                                                        <Star size={18} className="text-amber-400 fill-amber-400" />
                                                        <h3 className="text-sm sm:text-base font-extrabold text-white">기지 시설 즐겨찾기 설정</h3>
                                                    </div>
                                                    <button 
                                                        onClick={() => setIsFavSettingsOpen(false)} 
                                                        className="text-slate-400 hover:text-white p-1 rounded-full hover:bg-[#16203a] transition-colors"
                                                    >
                                                        <X size={18}/>
                                                    </button>
                                                </div>
                                                <p className="text-[11px] text-slate-400 mb-4 leading-relaxed shrink-0">
                                                    자주 방문하는 시설을 즐겨찾기에 등록해 보세요. 등록한 시설은 기지 개요의 상단 숏컷 목록에 노출되어 간편하게 이동할 수 있습니다.
                                                </p>
                                                <div className="flex-1 overflow-y-auto custom-scrollbar space-y-2 pr-1">
                                                    {(base.layout || []).map(instance => {
                                                        const facInfo = FACILITIES_INFO.find(f => f.id === instance.type);
                                                        if (!facInfo) return null;
                                                        const isFav = favorites.includes(instance.type);

                                                        return (
                                                            <div 
                                                                key={instance.id}
                                                                className="flex items-center justify-between p-3 bg-[#070b16] border border-white/10 hover:border-slate-750 rounded-xl transition-all"
                                                            >
                                                                <div className="flex flex-col min-w-0 pr-2">
                                                                    <span className="text-xs font-bold text-white truncate">{facInfo.name}</span>
                                                                    <span className="text-[10px] text-slate-500 mt-0.5 truncate">{facInfo.desc}</span>
                                                                </div>
                                                                <button
                                                                    onClick={() => toggleFavorite(instance.type)}
                                                                    className={`p-2 rounded-lg border transition-all shrink-0 ml-3 ${
                                                                        isFav
                                                                            ? 'bg-amber-950/40 border-amber-500/50 text-amber-400 hover:bg-amber-900/20'
                                                                            : 'bg-[#16203a]/60 border-amber-200/15 text-slate-500 hover:text-slate-300 hover:bg-slate-750'
                                                                    }`}
                                                                >
                                                                    <Star size={14} className={isFav ? "fill-amber-400" : ""} />
                                                                </button>
                                                            </div>
                                                        );
                                                    })}
                                                    {(base.layout || []).length === 0 && (
                                                        <div className="text-center py-8 text-slate-500 text-xs">
                                                            건설된 기지 시설이 없습니다.
                                                        </div>
                                                    )}
                                                </div>
                                                <button 
                                                    onClick={() => setIsFavSettingsOpen(false)} 
                                                    className="mt-5 w-full py-2.5 bg-indigo-700 hover:bg-indigo-600 text-white font-bold rounded-xl text-xs sm:text-sm transition-all shadow-md shrink-0 active:scale-95"
                                                >
                                                    확인
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {base.underConstruction ? (
                                        <div className="bg-[#070b16] p-6 rounded-xl border border-amber-500/60 shadow-lg shadow-amber-950/20">
                                            <h3 className="text-lg font-bold text-amber-400 mb-3 flex items-center">
                                                <Hammer size={20} className="mr-2 animate-bounce" /> 기지 본부 Lv.{base.targetLevel || (base.level + 1)} 증축 공사 진행 중
                                            </h3>
                                            {(() => {
                                                const rem = getConstructionRemainingTime(character.currentDate, character.currentTime, base.constructionCompletionDate, base.constructionCompletionTime);
                                                const progress = getConstructionProgress(base.totalConstructionMinutes, rem.remainingMinutes);
                                                return (
                                                    <div className="space-y-3">
                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#0c1324]/80 p-3.5 rounded-lg border border-white/10 text-xs">
                                                            <div className="flex justify-between items-center">
                                                                <span className="text-slate-400">완공 예정 일시</span>
                                                                <span className="text-white font-mono font-bold">{base.constructionCompletionDate} {base.constructionCompletionTime}</span>
                                                            </div>
                                                            <div className="flex justify-between items-center">
                                                                <span className="text-slate-400">완공까지 남은 시간</span>
                                                                <span className="text-amber-400 font-bold">{rem.text}</span>
                                                            </div>
                                                        </div>
                                                        <div>
                                                            <div className="flex justify-between items-center text-[11px] text-amber-300 font-bold mb-1">
                                                                <span>공사 진행률</span>
                                                                <span>{progress}%</span>
                                                            </div>
                                                            <div className="w-full bg-[#0c1324] rounded-full h-2.5 overflow-hidden border border-amber-600/40">
                                                                <div className="bg-gradient-to-r from-amber-500 to-yellow-400 h-full rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
                                                            </div>
                                                        </div>
                                                        <p className="text-xs text-slate-400 text-center pt-1">
                                                            공사가 진행되는 동안 시간이 경과하면 자동으로 완공되며, 다른 기지 시설 및 활동을 자유롭게 이용하실 수 있습니다.
                                                        </p>
                                                    </div>
                                                );
                                            })()}
                                        </div>
                                    ) : base.level < 5 && nextConfig ? (
                                        <div className="bg-[#070b16] p-6 rounded-xl border border-white/10">
                                            <h3 className="text-lg font-bold text-amber-500 mb-4 flex items-center">
                                                <ArrowUpCircle size={20} className="mr-2" /> 다음 단계: {nextConfig.description} (Lv.{base.level + 1})
                                            </h3>
                                            
                                            {(() => {
                                                const resCost = BASE_UPGRADE_COSTS[base.level + 1];
                                                const res = character.base!.resources;
                                                
                                                return resCost && (
                                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
                                                        <div className="bg-[#0c1324] p-3 rounded border border-white/10">
                                                            <span className="text-xs text-slate-500 block mb-1">골드</span>
                                                            <span className={`font-bold ${character.money >= nextConfig.cost ? 'text-green-400' : 'text-red-400'}`}>{nextConfig.cost.toLocaleString()} G</span>
                                                        </div>
                                                        <div className="bg-[#0c1324] p-3 rounded border border-white/10">
                                                            <span className="text-xs text-slate-500 block mb-1">식량</span>
                                                            <span className={`font-bold ${res.food >= resCost.food ? 'text-green-400' : 'text-red-400'}`}>{resCost.food} / {res.food}</span>
                                                        </div>
                                                        <div className="bg-[#0c1324] p-3 rounded border border-white/10">
                                                            <span className="text-xs text-slate-500 block mb-1">목재</span>
                                                            <span className={`font-bold ${res.wood >= resCost.wood ? 'text-green-400' : 'text-red-400'}`}>{resCost.wood} / {res.wood}</span>
                                                        </div>
                                                        <div className="bg-[#0c1324] p-3 rounded border border-white/10">
                                                            <span className="text-xs text-slate-500 block mb-1">석재</span>
                                                            <span className={`font-bold ${res.stone >= resCost.stone ? 'text-green-400' : 'text-red-400'}`}>{resCost.stone} / {res.stone}</span>
                                                        </div>
                                                        {resCost.iron > 0 && (
                                                            <div className="bg-[#0c1324] p-3 rounded border border-white/10">
                                                                <span className="text-xs text-slate-500 block mb-1">철광석</span>
                                                                <span className={`font-bold ${res.iron >= resCost.iron ? 'text-green-400' : 'text-red-400'}`}>{resCost.iron} / {res.iron}</span>
                                                            </div>
                                                        )}
                                                        {resCost.manaCrystal > 0 && (
                                                            <div className="bg-[#0c1324] p-3 rounded border border-white/10">
                                                                <span className="text-xs text-slate-500 block mb-1">마정석</span>
                                                                <span className={`font-bold ${res.manaCrystal >= resCost.manaCrystal ? 'text-green-400' : 'text-red-400'}`}>{resCost.manaCrystal} / {res.manaCrystal}</span>
                                                            </div>
                                                        )}
                                                        <div className="bg-[#0c1324] p-3 rounded border border-white/10">
                                                            <span className="text-xs text-slate-500 block mb-1">소요 시간</span>
                                                            <span className="font-bold text-white">{resCost.time}일</span>
                                                        </div>
                                                        <div className="bg-[#0c1324] p-3 rounded border border-white/10">
                                                            <span className="text-xs text-slate-500 block mb-1">필요 레벨</span>
                                                            <span className={`font-bold ${character.level >= nextConfig.requiredLevel ? 'text-green-400' : 'text-red-400'}`}>Lv.{nextConfig.requiredLevel}</span>
                                                        </div>
                                                    </div>
                                                );
                                            })()}
                                            
                                            <button 
                                                onClick={handleBaseUpgrade} 
                                                disabled={
                                                    character.money < nextConfig.cost || 
                                                    character.level < nextConfig.requiredLevel ||
                                                    (BASE_UPGRADE_COSTS[base.level + 1] && (
                                                        character.base!.resources.food < BASE_UPGRADE_COSTS[base.level + 1].food ||
                                                        character.base!.resources.wood < BASE_UPGRADE_COSTS[base.level + 1].wood ||
                                                        character.base!.resources.stone < BASE_UPGRADE_COSTS[base.level + 1].stone ||
                                                        character.base!.resources.iron < BASE_UPGRADE_COSTS[base.level + 1].iron ||
                                                        character.base!.resources.manaCrystal < BASE_UPGRADE_COSTS[base.level + 1].manaCrystal
                                                    ))
                                                } 
                                                className="w-full py-4 bg-amber-700 hover:bg-amber-600 disabled:bg-[#16203a] disabled:text-slate-500 text-white font-bold rounded-lg transition-all shadow-lg flex items-center justify-center"
                                            >
                                                기지 업그레이드
                                            </button>
                                        </div>
                                    ) : null}

                                    {(!base || (base.level || 0) === 0) && (
                                        <div className="bg-[#070b16] p-6 rounded-xl border border-indigo-500/30 text-xs text-slate-400">
                                            기지를 건설한 뒤 기지 마당의 [부지 확장] 버튼을 통해 부지를 확장할 수 있습니다.
                                        </div>
                                    )}

                                    {base.level >= 5 && (base.gridSize || 3) >= 10 && (
                                        <div className="p-10 text-center text-slate-500 bg-[#070b16]/50 rounded-xl border border-white/10 border-dashed">
                                            <span className="block text-lg font-bold mb-2">최고 레벨 도달</span>
                                            <p>더 이상 업그레이드할 수 없습니다.</p>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
  );
}
