/**
 * 기지 시설 상세 창의 '숙소' 화면.
 * BaseModal.tsx의 renderFacilityOverlay에서 본문을 그대로 옮긴 함수다. 바깥 변수는 같은 이름으로 ctx에서 받는다.
 */
import { calculateTotalHousingCapacity, getYear } from '../../../utils';
import { Building2, Clock, Heart, Home, MessageCircle, Sparkles } from 'lucide-react';
import { getCompanionCP } from '../../../services/companionGrowthService';
import { getCompanionRoutine } from '../../../services/npcRoutineService';
import { type Character, type Companion } from '../../../types';
import React from 'react';

export interface RenderHousingPanelContext {
  character: Character;
  residentSearchQuery: string;
  setResidentSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  residentTypeFilter: "custom" | "all" | "human" | "monster";
  setResidentTypeFilter: React.Dispatch<React.SetStateAction<"custom" | "all" | "human" | "monster">>;
  residentSortOption: "name" | "custom" | "level" | "affection" | "cp";
  setResidentSortOption: React.Dispatch<React.SetStateAction<"name" | "custom" | "level" | "affection" | "cp">>;
  setIsPartyModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setPartySelection: React.Dispatch<React.SetStateAction<number[]>>;
  setIsMyHomeOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsHousingModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isCompanionDispatched: (compId: string) => boolean;
  handleInteractClick: (comp: Companion) => void;
  renderHeader: () => React.JSX.Element;
}

export function renderHousingPanel(ctx: RenderHousingPanelContext) {
  const {
    character, residentSearchQuery, setResidentSearchQuery, residentTypeFilter, setResidentTypeFilter, residentSortOption,
    setResidentSortOption, setIsPartyModalOpen, setPartySelection, setIsMyHomeOpen, setIsHousingModalOpen, isCompanionDispatched,
    handleInteractClick, renderHeader,
  } = ctx;
            const housingCapacity = calculateTotalHousingCapacity(character.base, character.inactiveCompanions || []);
            const currentYear = getYear(character.currentDate || '2000-01-01');
            const houseAssignments = character.base?.houseAssignments || {};
            const houseCustomNames = character.base?.houseCustomNames || {};
            const housingInstances = character.base?.layout?.filter((inst: any) => inst.type === 'housing') || [];

            return (
                <div className="flex flex-col h-full space-y-3">
                    {renderHeader()}
                    
                    {/* Top Control Banner */}
                    <div className="p-4 bg-gradient-to-r from-slate-950 via-slate-900 to-amber-950/40 rounded-2xl border border-amber-900/50 shadow-lg flex flex-wrap justify-between items-center gap-3">
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <h3 className="text-base font-bold text-amber-200 flex items-center gap-1.5">
                                    <Home size={18} className="text-amber-400" /> 주택 단지 & 숙소 관리 시스템
                                </h3>
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-950 text-amber-300 border border-amber-800 font-mono font-bold">
                                    총 {housingInstances.length}채
                                </span>
                            </div>
                            <p className="text-xs text-slate-400">
                                거주 인원: <span className="text-amber-300 font-bold">{character.inactiveCompanions?.length || 0}</span> / {housingCapacity}명 
                                (주택 신축, 증축, 거주 동거인 지정, 대규모 관리가 가능합니다)
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <button 
                              onClick={() => setIsHousingModalOpen(true)}
                              className="px-4 py-2 bg-gradient-to-r from-amber-700 to-amber-600 hover:from-amber-600 hover:to-amber-500 text-white font-bold text-xs rounded-xl shadow-md border border-amber-400/50 flex items-center gap-1.5 transition-all active:scale-95 animate-pulse"
                            >
                                <Building2 size={16} /> 🏘️ 통합 숙소 단지 관리
                            </button>
                            <button 
                              onClick={() => { setPartySelection([]); setIsPartyModalOpen(true); }}
                              className="px-3 py-2 bg-pink-900/50 hover:bg-pink-800 text-pink-200 text-xs rounded-xl border border-pink-700/80 flex items-center gap-1 transition-colors"
                            >
                                <Sparkles size={14} className="fill-pink-400 text-pink-400"/> 파티 주최
                            </button>
                            <button 
                              onClick={() => setIsMyHomeOpen(true)}
                              className="px-3 py-2 bg-rose-900/50 hover:bg-rose-800 text-rose-200 text-xs rounded-xl border border-rose-700/80 flex items-center gap-1 transition-colors"
                            >
                                <Home size={14} className="text-rose-400"/> 나의 집
                            </button>
                        </div>
                    </div>

                    {/* Residents Search, Filter & Sort Bar */}
                    <div className="bg-slate-950 p-3 rounded-2xl border border-slate-800 space-y-2.5">
                        <div className="flex flex-col sm:flex-row items-center gap-2">
                            <input
                                type="text"
                                value={residentSearchQuery}
                                onChange={(e) => setResidentSearchQuery(e.target.value)}
                                placeholder="거주민/몬스터 이름, 직업 검색..."
                                className="flex-1 w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-amber-500 placeholder:text-slate-600"
                            />
                            <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
                                <span className="text-[11px] text-slate-400 font-bold shrink-0">정렬:</span>
                                <select
                                    value={residentSortOption}
                                    onChange={(e) => setResidentSortOption(e.target.value as any)}
                                    className="bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
                                >
                                    <option value="name">이름순</option>
                                    <option value="custom">커스텀순</option>
                                    <option value="level">레벨순</option>
                                    <option value="affection">호감도순</option>
                                    <option value="cp">전투력순</option>
                                </select>
                            </div>
                        </div>

                        {/* Type Filter Tabs */}
                        <div className="flex items-center gap-1 overflow-x-auto custom-scrollbar pt-1">
                            <button
                                onClick={() => setResidentTypeFilter('all')}
                                className={`px-2.5 py-1 text-xs rounded-lg font-bold transition-all shrink-0 ${
                                    residentTypeFilter === 'all'
                                        ? 'bg-amber-500 text-slate-950 shadow'
                                        : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                                }`}
                            >
                                전체 ({character.inactiveCompanions?.length || 0})
                            </button>
                            <button
                                onClick={() => setResidentTypeFilter('human')}
                                className={`px-2.5 py-1 text-xs rounded-lg font-bold transition-all shrink-0 ${
                                    residentTypeFilter === 'human'
                                        ? 'bg-amber-500 text-slate-950 shadow'
                                        : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                                }`}
                            >
                                인간 동료 ({character.inactiveCompanions?.filter(c => !c.isMonster && !c.isCustomMonster && c.race !== '몬스터').length || 0})
                            </button>
                            <button
                                onClick={() => setResidentTypeFilter('monster')}
                                className={`px-2.5 py-1 text-xs rounded-lg font-bold transition-all shrink-0 ${
                                    residentTypeFilter === 'monster'
                                        ? 'bg-amber-500 text-slate-950 shadow'
                                        : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                                }`}
                            >
                                몬스터 ({character.inactiveCompanions?.filter(c => c.isMonster || c.isCustomMonster || c.race === '몬스터').length || 0})
                            </button>
                            <button
                                onClick={() => setResidentTypeFilter('custom')}
                                className={`px-2.5 py-1 text-xs rounded-lg font-bold transition-all shrink-0 ${
                                    residentTypeFilter === 'custom'
                                        ? 'bg-amber-500 text-slate-950 shadow'
                                        : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                                }`}
                            >
                                커스텀 ({character.inactiveCompanions?.filter(c => c.isCustom).length || 0})
                            </button>
                        </div>
                    </div>

                    {/* Residents Compact List */}
                    <div className="flex-1 overflow-y-auto custom-scrollbar grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 p-1">
                        {(() => {
                            const filteredAndSortedResidents = (character.inactiveCompanions || [])
                                .filter(comp => {
                                    if (residentTypeFilter === 'monster' && !comp.isMonster && !comp.isCustomMonster && comp.race !== '몬스터') return false;
                                    if (residentTypeFilter === 'human' && (comp.isMonster || comp.isCustomMonster || comp.race === '몬스터')) return false;
                                    if (residentTypeFilter === 'custom' && !comp.isCustom) return false;

                                    if (residentSearchQuery.trim()) {
                                        const query = residentSearchQuery.toLowerCase().trim();
                                        const matchName = comp.name.toLowerCase().includes(query);
                                        const matchClass = (comp.classType || '').toLowerCase().includes(query);
                                        const matchJob = (comp.job || '').toLowerCase().includes(query);
                                        if (!matchName && !matchClass && !matchJob) return false;
                                    }
                                    return true;
                                })
                                .sort((a, b) => {
                                    if (residentSortOption === 'name') return a.name.localeCompare(b.name, 'ko');
                                    if (residentSortOption === 'custom') {
                                        if (Boolean(a.isCustom) !== Boolean(b.isCustom)) return b.isCustom ? 1 : -1;
                                        return a.name.localeCompare(b.name, 'ko');
                                    }
                                    if (residentSortOption === 'level') return b.level - a.level;
                                    if (residentSortOption === 'affection') return (b.affection || 0) - (a.affection || 0);
                                    if (residentSortOption === 'cp') return getCompanionCP(b) - getCompanionCP(a);
                                    return 0;
                                });

                            return filteredAndSortedResidents.map((comp, idx) => {
                                const displayAge = (comp.birthYear !== undefined) ? (currentYear - comp.birthYear) + "세" : comp.age;
                                const isBusy = isCompanionDispatched(comp.id);
                                const assignedHouseId = houseAssignments[comp.id];
                                const assignedHouseObj = housingInstances.find((h: any) => h.id === assignedHouseId);
                                const houseIdx = housingInstances.findIndex((h: any) => h.id === assignedHouseId);
                                const houseName = assignedHouseId 
                                    ? (houseCustomNames[assignedHouseId] || `숙소 ${houseIdx + 1}`)
                                    : '미배치 (노숙)';

                                return (
                                    <div key={comp.id || idx} className={`bg-slate-950/90 p-3 rounded-2xl border flex justify-between items-center group transition-all ${isBusy ? 'border-amber-900/30 opacity-60' : 'border-slate-800 hover:border-amber-500/50'}`}>
                                        <div className="flex-1 mr-2 min-w-0">
                                            <div className="text-sm font-bold text-slate-200 flex items-center gap-1 truncate">
                                                <span className="truncate">{comp.name}</span>
                                                {comp.isLover && <Heart size={11} className="text-pink-500 fill-pink-500 shrink-0"/>}
                                                {comp.isCustom && <span className="text-[9px] bg-purple-950 text-purple-300 border border-purple-800 px-1 rounded shrink-0">커스텀</span>}
                                                {comp.isMonster && <span className="text-[9px] bg-red-950 text-red-300 border border-red-800 px-1 rounded shrink-0">몬스터</span>}
                                                {isBusy && <span className="text-[9px] bg-amber-950 text-amber-500 px-1 py-0.5 rounded border border-amber-900 flex items-center ml-1 shrink-0"><Clock size={9} className="mr-0.5"/> 업무 중</span>}
                                                {(() => {
                                                    const routine = getCompanionRoutine(character, comp.id);
                                                    if (routine.statusText === '취침 중') {
                                                        return <span className="text-[9px] bg-slate-900 text-slate-400 px-1.5 py-0.5 rounded border border-slate-800 flex items-center ml-1 shrink-0">🛌 취침 중</span>;
                                                    }
                                                    if (routine.statusText === '식사 중') {
                                                        return <span className="text-[9px] bg-amber-950/40 text-amber-400 px-1.5 py-0.5 rounded border border-amber-900/40 flex items-center ml-1 shrink-0">🥣 식사 중</span>;
                                                    }
                                                    return null;
                                                })()}
                                            </div>
                                            <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                                                Lv.{comp.level} HP:{comp.stats.hp}/{comp.stats.maxHp} ({displayAge})
                                            </div>
                                            <div className="mt-1 truncate">
                                                <span className={`inline-block text-[10px] px-2 py-0.5 rounded-lg border font-semibold ${assignedHouseObj ? 'bg-amber-950/60 border-amber-800/80 text-amber-300' : 'bg-rose-950/40 border-rose-900 text-rose-400'}`}>
                                                    🏠 {houseName}
                                                </span>
                                            </div>
                                        </div>
                                        <button 
                                          onClick={() => handleInteractClick(comp)}
                                          disabled={isBusy}
                                          className={`p-2 rounded-xl border transition-colors shrink-0 ${isBusy ? 'bg-slate-950 text-slate-800 border-slate-900 cursor-not-allowed' : 'bg-slate-900 hover:bg-amber-900/40 text-slate-400 hover:text-amber-300 border-slate-800 hover:border-amber-600'}`}
                                          title={isBusy ? "업무 중에는 교류할 수 없습니다." : "교류하기"}
                                        >
                                            <MessageCircle size={16}/>
                                        </button>
                                    </div>
                                );
                            });
                        })()}
                        {(!character.inactiveCompanions || character.inactiveCompanions.length === 0) && (
                            <p className="col-span-full text-center text-slate-500 py-12">거주 중인 동료가 없습니다.</p>
                        )}
                    </div>
                </div>
            );
}
