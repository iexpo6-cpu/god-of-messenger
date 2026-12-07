/**
 * 기지 창의 '주민' 탭 화면.
 * BaseModal.tsx의 탭 영역 JSX를 그대로 옮긴 함수다. 바깥 변수는 같은 이름으로 ctx에서 받는다.
 */
import { Briefcase, Dog, Home, Truck, UserCheck, X } from 'lucide-react';
import { type Character, MonsterStage } from '../../../types';
import { getCompanionCP } from '../../../services/companionGrowthService';
import { getCompanionRoutine } from '../../../services/npcRoutineService';
import { getResidentDutySummary } from '../ResidentFacilityModal';
import React from 'react';

export interface RenderResidentsTabContext {
  character: Character;
  onMoveCompanionToBase: (index: number) => void;
  onRecallMonsterFromFarm: (monsterId: string) => void;
  residentSearchQuery: string;
  setResidentSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  residentTypeFilter: "custom" | "all" | "human" | "monster";
  setResidentTypeFilter: React.Dispatch<React.SetStateAction<"custom" | "all" | "human" | "monster">>;
  residentSortOption: "name" | "custom" | "level" | "affection" | "cp";
  setResidentSortOption: React.Dispatch<React.SetStateAction<"name" | "custom" | "level" | "affection" | "cp">>;
  setAssigningResidentId: React.Dispatch<React.SetStateAction<string>>;
  handleQuickUnassignResident: (compId: string) => void;
  handleUnassignAll: () => void;
  isCompanionDispatched: (compId: string) => boolean;
  handleRecallCheck: (index: number) => void;
}

export function renderResidentsTab(ctx: RenderResidentsTabContext) {
  const {
    character, onMoveCompanionToBase, onRecallMonsterFromFarm, residentSearchQuery, setResidentSearchQuery, residentTypeFilter,
    setResidentTypeFilter, residentSortOption, setResidentSortOption, setAssigningResidentId, handleQuickUnassignResident, handleUnassignAll,
    isCompanionDispatched, handleRecallCheck,
  } = ctx;
  return (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-full">
                             <div className="bg-[#070b16]/50 p-4 rounded-xl border border-white/10 flex flex-col h-full">
                                 <h3 className="text-sm font-bold text-amber-500 mb-3 uppercase flex items-center justify-between">
                                     <span>현재 파티</span>
                                     <span className="text-xs text-slate-500">{character.companions.length}명</span>
                                 </h3>
                                 <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                                     {character.companions.map((comp, idx) => (
                                         <div key={idx} className="bg-[#0c1324] p-3 rounded border border-amber-200/15 flex justify-between items-center group hover:border-amber-500/50 transition-colors">
                                             <div>
                                                 <div className="font-bold text-slate-200 text-sm flex items-center">
                                                     {comp.name}
                                                     {comp.isMonster && <Dog size={12} className="ml-1 text-amber-500" />}
                                                 </div>
                                                 <div className="text-xs text-slate-500">Lv.{comp.level} {comp.classType}</div>
                                             </div>
                                             <button 
                                                 onClick={() => onMoveCompanionToBase(idx)} 
                                                 className="p-2 bg-[#16203a] hover:bg-indigo-900/50 text-slate-400 hover:text-indigo-300 rounded border border-amber-200/25 hover:border-indigo-500 transition-all text-xs flex items-center"
                                             >
                                                 {comp.isMonster ? (
                                                     <><Dog size={14} className="mr-1"/> 사육소로 복귀</>
                                                 ) : (
                                                     <><Home size={14} className="mr-1"/> 입주</>
                                                 )}
                                             </button>
                                         </div>
                                     ))}
                                     {character.companions.length === 0 && <p className="text-xs text-slate-600 text-center py-4">파티원이 없습니다.</p>}
                                 </div></div>
                             <div className="bg-[#070b16]/50 p-4 rounded-xl border border-white/10 flex flex-col h-full">
                                 <div className="flex justify-between items-center mb-3">
                                     <h3 className="text-sm font-bold text-indigo-500 uppercase flex items-center">
                                         <span>기지 거주민 & 사육소</span>
                                         <span className="ml-2 text-xs text-slate-500">{(character.inactiveCompanions?.length || 0) + (character.base?.capturedMonsters?.filter(m => m.stage !== MonsterStage.EGG).length || 0)}명</span>
                                     </h3>
                                     <button 
                                         onClick={handleUnassignAll}
                                         className="px-2 py-1 bg-red-900/30 hover:bg-red-800/40 text-red-500 hover:text-red-400 text-[10px] font-bold rounded border border-red-900/50 transition-all flex items-center gap-1"
                                     >
                                         <Briefcase size={10} /> 전체 업무 해제
                                     </button>
                                 </div>

                                 {/* 거주민 및 사육소 검색, 필터, 정렬 바 */}
                                 <div className="space-y-2 mb-3 bg-[#0c1324]/80 p-2.5 rounded-xl border border-white/10 shrink-0">
                                     <div className="flex flex-col sm:flex-row items-center gap-2">
                                         <input
                                             type="text"
                                             value={residentSearchQuery}
                                             onChange={(e) => setResidentSearchQuery(e.target.value)}
                                             placeholder="거주민, 몬스터, 직업 검색..."
                                             className="flex-1 w-full bg-[#070b16] border border-amber-200/15 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-indigo-500 placeholder:text-slate-600"
                                         />
                                         <div className="flex items-center gap-1.5 w-full sm:w-auto justify-between sm:justify-end shrink-0">
                                             <span className="text-[11px] text-slate-400 font-bold shrink-0">정렬:</span>
                                             <select
                                                 value={residentSortOption}
                                                 onChange={(e) => setResidentSortOption(e.target.value as any)}
                                                 className="bg-[#070b16] border border-amber-200/15 rounded-lg px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                                             >
                                                 <option value="name">이름순</option>
                                                 <option value="custom">커스텀순</option>
                                                 <option value="level">레벨순</option>
                                                 <option value="affection">호감도순</option>
                                                 <option value="cp">전투력순</option>
                                             </select>
                                         </div>
                                     </div>

                                     <div className="flex items-center gap-1 overflow-x-auto custom-scrollbar pt-0.5">
                                         <button
                                             onClick={() => setResidentTypeFilter('all')}
                                             className={`px-2 py-0.5 text-[11px] rounded-md font-bold transition-all shrink-0 ${
                                                 residentTypeFilter === 'all'
                                                     ? 'bg-indigo-600 text-white shadow'
                                                     : 'bg-[#070b16] text-slate-400 hover:text-white border border-white/10'
                                             }`}
                                         >
                                             전체 ({(character.inactiveCompanions?.length || 0) + (character.base?.capturedMonsters?.filter(m => m.stage !== MonsterStage.EGG).length || 0)})
                                         </button>
                                         <button
                                             onClick={() => setResidentTypeFilter('human')}
                                             className={`px-2 py-0.5 text-[11px] rounded-md font-bold transition-all shrink-0 ${
                                                 residentTypeFilter === 'human'
                                                     ? 'bg-indigo-600 text-white shadow'
                                                     : 'bg-[#070b16] text-slate-400 hover:text-white border border-white/10'
                                             }`}
                                         >
                                             거주민 ({(character.inactiveCompanions?.filter(c => !c.isMonster && !c.isCustomMonster && c.race !== '몬스터').length || 0)})
                                         </button>
                                         <button
                                             onClick={() => setResidentTypeFilter('monster')}
                                             className={`px-2 py-0.5 text-[11px] rounded-md font-bold transition-all shrink-0 ${
                                                 residentTypeFilter === 'monster'
                                                     ? 'bg-indigo-600 text-white shadow'
                                                     : 'bg-[#070b16] text-slate-400 hover:text-white border border-white/10'
                                             }`}
                                         >
                                             몬스터 ({(character.inactiveCompanions?.filter(c => c.isMonster || c.isCustomMonster || c.race === '몬스터').length || 0) + (character.base?.capturedMonsters?.filter(m => m.stage !== MonsterStage.EGG).length || 0)})
                                         </button>
                                         <button
                                             onClick={() => setResidentTypeFilter('custom')}
                                             className={`px-2 py-0.5 text-[11px] rounded-md font-bold transition-all shrink-0 ${
                                                 residentTypeFilter === 'custom'
                                                     ? 'bg-indigo-600 text-white shadow'
                                                     : 'bg-[#070b16] text-slate-400 hover:text-white border border-white/10'
                                             }`}
                                         >
                                             커스텀 ({(character.inactiveCompanions?.filter(c => c.isCustom).length || 0)})
                                         </button>
                                     </div>
                                 </div>

                                 <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                                      {(() => {
                                          const displayInactiveCompanions = (character.inactiveCompanions || [])
                                              .map((comp, originalIdx) => ({ comp, originalIdx }))
                                              .filter(({ comp }) => {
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
                                                  if (residentSortOption === 'name') return a.comp.name.localeCompare(b.comp.name, 'ko');
                                                  if (residentSortOption === 'custom') {
                                                      if (Boolean(a.comp.isCustom) !== Boolean(b.comp.isCustom)) return b.comp.isCustom ? 1 : -1;
                                                      return a.comp.name.localeCompare(b.comp.name, 'ko');
                                                  }
                                                  if (residentSortOption === 'level') return b.comp.level - a.comp.level;
                                                  if (residentSortOption === 'affection') return (b.comp.affection || 0) - (a.comp.affection || 0);
                                                  if (residentSortOption === 'cp') return getCompanionCP(b.comp) - getCompanionCP(a.comp);
                                                  return 0;
                                              });

                                          const displayCapturedMonsters = (character.base?.capturedMonsters || [])
                                              .filter(m => m.stage !== MonsterStage.EGG)
                                              .filter(monster => {
                                                  if (residentTypeFilter === 'human' || residentTypeFilter === 'custom') return false;

                                                  if (residentSearchQuery.trim()) {
                                                      const query = residentSearchQuery.toLowerCase().trim();
                                                      const mName = (monster.nickname || monster.name).toLowerCase();
                                                      const mStage = (monster.stage || '').toLowerCase();
                                                      const mRank = (monster.rank || '').toLowerCase();
                                                      if (!mName.includes(query) && !mStage.includes(query) && !mRank.includes(query)) return false;
                                                  }
                                                  return true;
                                              })
                                              .sort((a, b) => {
                                                  if (residentSortOption === 'name') {
                                                      return (a.nickname || a.name).localeCompare(b.nickname || b.name, 'ko');
                                                  }
                                                  if (residentSortOption === 'custom') {
                                                      if (Boolean(a.isCustomMonster) !== Boolean(b.isCustomMonster)) return b.isCustomMonster ? 1 : -1;
                                                      return (a.nickname || a.name).localeCompare(b.nickname || b.name, 'ko');
                                                  }
                                                  if (residentSortOption === 'level') return b.level - a.level;
                                                  if (residentSortOption === 'affection') return (b.affection || 0) - (a.affection || 0);
                                                  if (residentSortOption === 'cp') return b.level - a.level;
                                                  return 0;
                                              });

                                          const hasNoItems = displayInactiveCompanions.length === 0 && displayCapturedMonsters.length === 0;

                                          return (
                                              <>
                                                  {displayInactiveCompanions.map(({ comp, originalIdx }) => {
                                                      const routine = getCompanionRoutine(character, comp.id);
                                                      const isSleeping = !routine.canJoin;
                                                      const busy = isCompanionDispatched(comp.id);
                                                      const dutySummary = getResidentDutySummary(character, comp.id);
                                                      const hasFacilityOrHouseDuty = dutySummary.facilityAssignments.length > 0 || dutySummary.houseDuties.length > 0;
                                                      const isMonsterComp = Boolean(comp.isMonster || comp.isCustomMonster || comp.race === '몬스터');

                                                      return (
                                                          <div
                                                              key={`inactive-${comp.id || originalIdx}`}
                                                              className={`bg-[#0c1324] p-3 rounded-xl border flex flex-col gap-2.5 group transition-all ${
                                                                  dutySummary.facilityAssignments.length > 0
                                                                      ? 'border-indigo-500/40 bg-[#0c1324]/95'
                                                                      : busy
                                                                      ? 'border-amber-700/40 bg-[#0c1324]/90'
                                                                      : 'border-amber-200/15 hover:border-indigo-500/50'
                                                              }`}
                                                          >
                                                              <div className="w-full space-y-1.5">
                                                                  <div className="flex items-center flex-wrap gap-1.5">
                                                                      <span className="font-extrabold text-slate-100 text-sm flex items-center">
                                                                          {comp.name}
                                                                          {comp.isMonster && <Dog size={12} className="ml-1 text-amber-500" />}
                                                                      </span>
                                                                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#16203a] text-slate-300 border border-amber-200/15 font-mono whitespace-nowrap">
                                                                          Lv.{comp.level} {comp.classType}
                                                                      </span>
                                                                      {!isMonsterComp && (
                                                                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-950/80 text-indigo-300 border border-indigo-800/60 font-bold whitespace-nowrap">
                                                                              직업: {comp.job || '모험가'}
                                                                          </span>
                                                                      )}
                                                                  </div>

                                                                  {/* 현재 배정된 업무 상세 표시 */}
                                                                  <div className="flex flex-wrap items-center gap-1.5">
                                                                      {dutySummary.facilityAssignments.map(fac => (
                                                                          <span
                                                                              key={fac.instanceId}
                                                                              className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2 py-0.5 rounded-md bg-emerald-950/90 text-emerald-300 border border-emerald-600/50 whitespace-nowrap"
                                                                          >
                                                                              <Briefcase size={11} className="text-emerald-400 shrink-0" />
                                                                              {fac.displayName} (Lv.{fac.level}) 담당
                                                                          </span>
                                                                      ))}
                                                                      {dutySummary.houseDuties.map(hd => (
                                                                          <span
                                                                              key={`${hd.houseId}_${hd.role}`}
                                                                              className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2 py-0.5 rounded-md bg-amber-950/90 text-amber-300 border border-amber-600/50 whitespace-nowrap"
                                                                          >
                                                                              <Home size={11} className="text-amber-400 shrink-0" />
                                                                              {hd.label}
                                                                          </span>
                                                                      ))}
                                                                      {dutySummary.dispatchDuties.map((dd, i) => (
                                                                          <span
                                                                              key={`disp-${i}`}
                                                                              className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2 py-0.5 rounded-md bg-purple-950/90 text-purple-300 border border-purple-600/50 whitespace-nowrap"
                                                                          >
                                                                              <Truck size={11} className="text-purple-400 shrink-0" />
                                                                              {dd}
                                                                          </span>
                                                                      ))}
                                                                      {dutySummary.trainingDuties.map((td, i) => (
                                                                          <span
                                                                              key={`train-${i}`}
                                                                              className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-cyan-950/80 text-cyan-300 border border-cyan-700/50 whitespace-nowrap"
                                                                          >
                                                                              {td}
                                                                          </span>
                                                                      ))}
                                                                      {!dutySummary.isBusyWithWork && dutySummary.trainingDuties.length === 0 && (
                                                                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#070b16] text-slate-500 border border-white/10 whitespace-nowrap">
                                                                              대기 중 (미배치)
                                                                          </span>
                                                                      )}
                                                                  </div>
                                                              </div>

                                                              {/* 우측/하단 액션 버튼 그룹 (모바일 최적화) */}
                                                              <div className="flex items-center gap-1.5 shrink-0 pt-2 border-t border-white/10 justify-end w-full">
                                                                  {!isMonsterComp && (
                                                                      <>
                                                                          <button
                                                                              onClick={() => setAssigningResidentId(comp.id)}
                                                                              disabled={!dutySummary.canAssignToFacility}
                                                                              className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 transition-all active:scale-95 ${
                                                                                  !dutySummary.canAssignToFacility
                                                                                      ? 'bg-[#070b16] text-slate-700 border-[#0c1324] cursor-not-allowed'
                                                                                      : dutySummary.facilityAssignments.length > 0
                                                                                      ? 'bg-indigo-950/90 hover:bg-indigo-900 text-indigo-200 border-indigo-600/60'
                                                                                      : 'bg-indigo-700 hover:bg-indigo-600 text-white border-indigo-500/60 shadow-sm'
                                                                              }`}
                                                                              title={!dutySummary.canAssignToFacility ? "외부 파견 중에는 시설 배치를 변경할 수 없습니다." : "시설 담당자 배치 및 변경"}
                                                                          >
                                                                              <Briefcase size={12} />
                                                                              {dutySummary.facilityAssignments.length > 0 ? '시설 변경' : '시설 배치'}
                                                                          </button>

                                                                          {hasFacilityOrHouseDuty && (
                                                                              <button
                                                                                  onClick={() => handleQuickUnassignResident(comp.id)}
                                                                                  className="px-2.5 py-1.5 rounded-lg border bg-red-950/80 hover:bg-red-900 text-red-200 border-red-700/60 text-xs font-bold flex items-center gap-1 transition-all active:scale-95"
                                                                                  title="배정된 업무 즉시 해제"
                                                                              >
                                                                                  <X size={12} /> 배치 해제
                                                                              </button>
                                                                          )}
                                                                      </>
                                                                  )}

                                                                  <button
                                                                      onClick={() => handleRecallCheck(originalIdx)}
                                                                      disabled={busy || isSleeping}
                                                                      className={`px-2.5 py-1.5 rounded-lg border transition-all text-xs font-bold flex items-center ${
                                                                          busy || isSleeping
                                                                              ? 'bg-[#070b16] text-slate-700 border-[#0c1324] cursor-not-allowed'
                                                                              : 'bg-[#16203a] hover:bg-amber-900/50 text-slate-300 hover:text-amber-300 border-amber-200/25 hover:border-amber-500'
                                                                      }`}
                                                                      title={busy ? "업무 해제 후 파티로 소집할 수 있습니다." : isSleeping ? "취침 중에는 소집할 수 없습니다." : "파티로 소집"}
                                                                  >
                                                                      {isSleeping ? (
                                                                          <>🛌 취침 중</>
                                                                      ) : comp.isMonster ? (
                                                                          <><Dog size={13} className="mr-1"/> 사육소에서 소집</>
                                                                      ) : (
                                                                          <><UserCheck size={13} className="mr-1"/> 소집</>
                                                                      )}
                                                                  </button>
                                                              </div>
                                                          </div>
                                                      );
                                                  })}

                                                  {displayCapturedMonsters.map((monster, idx) => (
                                                      <div key={`monster-${monster.id || idx}`} className="bg-[#0c1324] p-3 rounded-xl border border-amber-900/30 flex flex-col gap-2 group hover:border-amber-500/50 transition-all">
                                                          <div className="w-full space-y-1">
                                                              <div className="font-bold text-amber-200 text-sm flex items-center flex-wrap gap-1.5">
                                                                  <span>{monster.nickname || monster.name}</span>
                                                                  <Dog size={12} className="text-amber-500 shrink-0" />
                                                                  <span className="text-[9px] bg-amber-950/50 text-amber-600 px-1.5 py-0.5 rounded border border-amber-900/50 whitespace-nowrap">사육소</span>
                                                              </div>
                                                              <div className="text-xs text-slate-500 font-mono">Lv.{monster.level} {monster.stage} | {monster.rank}</div>
                                                          </div>
                                                          <div className="flex items-center justify-end pt-1.5 border-t border-white/10 w-full">
                                                              <button
                                                                  onClick={() => onRecallMonsterFromFarm?.(monster.id)}
                                                                  className="px-2.5 py-1.5 bg-[#16203a] hover:bg-amber-900/50 text-slate-300 hover:text-amber-300 rounded-lg border border-amber-200/25 hover:border-amber-500 transition-all text-xs font-bold flex items-center gap-1"
                                                                  title="사육소에서 소집"
                                                              >
                                                                  <Dog size={13} /> 소집
                                                              </button>
                                                          </div>
                                                      </div>
                                                  ))}

                                                  {hasNoItems && (
                                                      <p className="text-xs text-slate-600 text-center py-4">검색 조건에 맞는 거주민이나 사육 중인 몬스터가 없습니다.</p>
                                                  )}
                                              </>
                                          );
                                      })()}
                                  </div>
                             </div>
                         </div>
  );
}
