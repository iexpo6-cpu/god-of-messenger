/**
 * 기지 창의 '시설' 탭 화면.
 * BaseModal.tsx의 탭 영역 JSX를 그대로 옮긴 함수다. 바깥 변수는 같은 이름으로 ctx에서 받는다.
 */
import { ArrowUpCircle, Briefcase, Hammer, Info, Lock, Play, Trash2 } from 'lucide-react';
import { FACILITIES_INFO, FACILITY_UPGRADE_CONFIG } from '../../../constants';
import { type Base, type Character, type Companion, JobType } from '../../../types';
import { getConstructionProgress, getConstructionRemainingTime } from '../../../services/baseConstructionService';
import React from 'react';
import { type ResultData } from '../../ActionResultModal';

export interface RenderFacilitiesTabContext {
  character: Character;
  onAssignCompanion: (companionId: string, facilityId: string) => void;
  onFacilitySpecificAction: (facilityId: string, actionName: string, targetId?: string, amount?: number) => void;
  base: Base;
  assigningInstanceId: string;
  setAssigningInstanceId: React.Dispatch<React.SetStateAction<string>>;
  setSelectedFacility: React.Dispatch<React.SetStateAction<string>>;
  setSelectedInstanceId: React.Dispatch<React.SetStateAction<string>>;
  setUpgradingFacility: React.Dispatch<React.SetStateAction<string>>;
  setResultOverlay: React.Dispatch<React.SetStateAction<{ show: boolean; data: ResultData | null; onContinue?: () => void; }>>;
  isCompanionDispatched: (compId: string) => boolean;
  handleRemoveFacility: (instanceId: string) => void;
  getFacilityBonusText: (facilityId: string, assignee: Companion | undefined, allAssignees?: Companion[]) => React.JSX.Element;
}

export function renderFacilitiesTab(ctx: RenderFacilitiesTabContext) {
  const {
    character, onAssignCompanion, onFacilitySpecificAction, base, assigningInstanceId, setAssigningInstanceId,
    setSelectedFacility, setSelectedInstanceId, setUpgradingFacility, setResultOverlay, isCompanionDispatched, handleRemoveFacility,
    getFacilityBonusText,
  } = ctx;
  return (
                        <div className="space-y-4 sm:space-y-6">
                            {/* 시설 담당자 설정 및 시설 관리 목록 */}
                            <div className="pt-1">
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="text-sm font-bold text-[#3d4b61] uppercase flex items-center">
                                        <Info size={16} className="mr-2 text-indigo-700"/> 시설 담당자 설정 및 관리 목록
                                        <span className="text-xs text-[#6b7a90] font-normal ml-2 font-mono">
                                            ({(character.base?.layout || []).length}개 가동 중)
                                        </span>
                                    </h3>
                                </div>
                                {assigningInstanceId && (
                                    <div className="game-overlay fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
                                        <div className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] bg-[#cfd9e6]   rounded-lg p-6 max-w-sm w-full">
                                            <h3 className="font-bold text-amber-700 mb-4">
                                                담당자 배치 ({FACILITIES_INFO.find(f => f.id === (character.base?.layout?.find(inst => inst.id === assigningInstanceId)?.type))?.name})
                                            </h3>
                                            <div className="space-y-2 max-h-60 overflow-y-auto">
                                                <button 
                                                    onClick={() => { onAssignCompanion("", assigningInstanceId); setAssigningInstanceId(null); }} 
                                                    className="w-full p-2 bg-[#e3e8ef] hover:bg-red-100 text-[#5b6a82] hover:text-red-700 rounded text-sm mb-2"
                                                >
                                                    [배치 해제]
                                                </button>
                                                {character.inactiveCompanions?.filter(c => {
                                                    const alreadyAssignedToThis = assigningInstanceId ? (
                                                        base?.multiAssignments?.[assigningInstanceId]?.includes(c.id) || 
                                                        base?.assignments?.[assigningInstanceId] === c.id
                                                    ) : false;
                                                    return !isCompanionDispatched(c.id) || alreadyAssignedToThis;
                                                }).map((c, i) => {
                                                    const instType = assigningInstanceId ? character.base?.layout?.find(inst => inst.id === assigningInstanceId)?.type : null;
                                                    const isTrainingFacility = instType === 'training_exp' || instType === 'training_stat' || instType === 'training_mastery' || instType === 'training_style' || instType === 'tactical_training' || instType === 'combat_training';
                                                    const isHouseChef = !!character.base?.houses?.some(h => h.assignedChefId === c.id);
                                                    const isChefLockedByHousing = instType === 'cooking' && isHouseChef;
                                                    const isJobMismatch = !!(assigningInstanceId && (
                                                        (instType === 'farm' && c.job !== JobType.FARMER && c.job !== JobType.SLAVE && (c.job as string) !== '노예') || 
                                                        (instType === 'mine' && c.job !== JobType.MINER && c.job !== JobType.SLAVE && (c.job as string) !== '노예') ||
                                                        (instType === 'alchemy' && c.job !== JobType.ALCHEMIST) ||
                                                        (instType === 'cooking' && c.job !== JobType.CHEF) ||
                                                        ((instType === 'monster_farm' || instType === 'monster_arena') && c.job !== JobType.BREEDER) ||
                                                        (instType === 'lab' && c.job !== JobType.RESEARCHER) ||
                                                        (instType === 'workshop' && c.job !== JobType.BLACKSMITH) ||
                                                        (isTrainingFacility && c.job !== JobType.TRAINER)
                                                    ));
                                                    const isLocked = isJobMismatch || isChefLockedByHousing;
                                                    const isAlreadyAssigned = assigningInstanceId ? (
                                                        base?.multiAssignments?.[assigningInstanceId]?.includes(c.id) || 
                                                        base?.assignments?.[assigningInstanceId] === c.id
                                                    ) : false;
                                                    
                                                    return (
                                                        <button 
                                                            key={i} 
                                                            disabled={isLocked}
                                                            onClick={() => { onAssignCompanion(c.id, assigningInstanceId!); setAssigningInstanceId(null); }} 
                                                            className={`w-full p-2 rounded text-left flex justify-between items-center group mb-1 ${isLocked ? 'bg-white text-[#8d99ab] cursor-not-allowed grayscale' : isAlreadyAssigned ? 'bg-indigo-100 border border-indigo-500 text-indigo-700' : 'bg-[#eef1f6] hover:bg-indigo-100 border border-[#c3cdda] hover:border-indigo-500 text-[#2b3648] group-hover:text-indigo-700'}`}
                                                        >
                                                            <div className="flex items-center gap-2">
                                                                <span>{c.name} {isChefLockedByHousing ? (
                                                                    <span className="text-[10px] text-amber-700 font-bold ml-1">
                                                                        (숙소 요리사 배정 중)
                                                                    </span>
                                                                ) : isLocked ? (
                                                                    <span className="text-[10px] text-red-700 ml-1">
                                                                        ({instType === 'farm' ? '농부/노예' : instType === 'mine' ? '광부/노예' : instType === 'alchemy' ? '연금술사' : instType === 'cooking' ? '요리사' : (instType === 'monster_farm' || instType === 'monster_arena') ? '사육사' : instType === 'lab' ? '연구원' : instType === 'workshop' ? '대장장이' : isTrainingFacility ? '트레이너' : '해당 직업'}만 가능)
                                                                    </span>
                                                                ) : null}</span>
                                                                {isAlreadyAssigned && <span className="text-[9px] bg-indigo-600 text-white px-1 py-0.5 rounded">배치됨</span>}
                                                            </div>
                                                            <span className="text-xs text-[#6b7a90]">Lv.{c.level}</span>
                                                        </button>
                                                    );
                                                })}
                                                {(!character.inactiveCompanions || character.inactiveCompanions.filter(c => !isCompanionDispatched(c.id)).length === 0) && (
                                                    <p className="text-xs text-[#6b7a90] text-center">배치 가능한 거주민이 없습니다.</p>
                                                )}
                                            </div>
                                            <button onClick={() => setAssigningInstanceId(null)} className="mt-4 w-full py-2 bg-[#e3e8ef] text-[#5b6a82] rounded">취소</button>
                                        </div>
                                    </div>
                                )}
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
                                    {(character.base?.layout || []).map((instance, idx) => { 
                                        const facility = FACILITIES_INFO.find(f => f.id === instance.type);
                                        if (!facility) return null;
                                        
                                        const sameTypeInstances = (character.base?.layout || []).filter(inst => inst.type === instance.type);
                                        const typeIndex = sameTypeInstances.findIndex(inst => inst.id === instance.id);
                                        
                                        const isUnlocked = (base?.level || 0) >= facility.minLevel; 
                                        const isMulti = facility.id === 'farm' || facility.id === 'mine' || facility.id === 'alchemy' || facility.id === 'cooking' || facility.id === 'lab' || facility.id === 'workshop';
                                        const assignedIds = isMulti 
                                            ? (base?.multiAssignments?.[instance.id] || [])
                                            : (base?.assignments?.[instance.id] ? [base?.assignments?.[instance.id] as string] : []);
                                        const assignedComps = (character.inactiveCompanions || []).filter(c => assignedIds.includes(c.id));
                                        const mainAssignee = assignedComps.length > 0 ? assignedComps[0] : undefined;
                                        const facilityLevel = instance.level || 1; 
                                        
                                        return (
                                            <div key={instance.id} className={`p-3 sm:p-4 rounded-xl border flex flex-col justify-between gap-2.5 sm:gap-3 transition-all ${isUnlocked ? 'bg-white border-[#c3cdda] hover:border-[#c3cdda] shadow-md' : 'bg-[#eef1f6] border-[#c3cdda] opacity-60'}`}>
                                                <div className="flex flex-col flex-1 w-full min-w-0">
                                                    <div className="flex items-start justify-between mb-1.5 sm:mb-2">
                                                        <div className="flex items-center min-w-0">
                                                            <div className={`p-1.5 sm:p-2 rounded-lg mr-2 shrink-0 ${isUnlocked ? 'bg-indigo-100 text-indigo-700 border border-indigo-300' : 'bg-[#eef1f6] text-[#8d99ab]'}`}>
                                                                {isUnlocked ? <Briefcase size={15}/> : <Lock size={15}/>}
                                                            </div>
                                                            <div className="min-w-0">
                                                                <h4 className={`font-extrabold text-xs sm:text-sm flex items-center flex-wrap gap-1 ${isUnlocked ? 'text-[#2b3648]' : 'text-[#6b7a90]'}`}>
                                                                    <span className="truncate">{facility.name} {!facility.isUnique && (typeIndex + 1)}</span>
                                                                    {isUnlocked && (
                                                                        instance.underConstruction ? (
                                                                            <span className="text-[9px] bg-amber-100 border border-amber-400 px-1.5 py-0.5 rounded text-amber-700 font-extrabold flex items-center gap-1 animate-pulse shrink-0">
                                                                                <Hammer size={10} className="text-amber-700" /> 공사 중 (Lv.{instance.targetLevel || 1} 목표)
                                                                            </span>
                                                                        ) : (
                                                                            <span className="text-[9px] bg-[#e3e8ef] px-1.5 py-0.5 rounded text-amber-700 font-mono shrink-0">Lv.{facilityLevel}</span>
                                                                        )
                                                                    )}
                                                                </h4>
                                                            </div>
                                                        </div>
                                                        {isUnlocked && (
                                                            <button 
                                                                onClick={() => handleRemoveFacility(instance.id)}
                                                                className="p-1 text-[#6b7a90] hover:text-red-700 hover:bg-red-100 rounded transition-all shrink-0"
                                                                title="시설 폐쇄"
                                                            >
                                                                <Trash2 size={13} />
                                                            </button>
                                                        )}
                                                    </div>
                                                    <p className="text-[11px] text-[#5b6a82] mb-1.5 sm:mb-2 leading-relaxed min-h-0 sm:min-h-[30px] line-clamp-2">{facility.desc}</p>
                                                    
                                                    {isUnlocked && (
                                                        <div className="bg-[#eef1f6] p-2 rounded-lg border border-[#c3cdda] text-[10px] space-y-0.5 sm:space-y-1 my-1.5">
                                                            {getFacilityBonusText(facility.id, mainAssignee, assignedComps)}
                                                        </div>
                                                    )}

                                                    {isUnlocked && instance.underConstruction && (() => {
                                                        const rem = getConstructionRemainingTime(character.currentDate, character.currentTime, instance.constructionCompletionDate, instance.constructionCompletionTime);
                                                        const progress = getConstructionProgress(instance.totalConstructionMinutes, rem.remainingMinutes);
                                                        return (
                                                            <div className="bg-amber-100 border border-amber-400 rounded-lg p-2 my-1.5">
                                                                <div className="flex justify-between items-center text-[10px] text-amber-700 font-bold mb-1">
                                                                    <span>공사 진행률 ({progress}%)</span>
                                                                    <span>남은 시간: {rem.text}</span>
                                                                </div>
                                                                <div className="w-full bg-[#eef1f6] rounded-full h-1.5 overflow-hidden">
                                                                    <div className="bg-gradient-to-r from-amber-500 to-yellow-400 h-full rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
                                                                </div>
                                                            </div>
                                                        );
                                                    })()}
                                                </div>

                                                {isUnlocked && (
                                                    <div className="space-y-2 mt-auto border-t border-[#c3cdda] pt-2.5 sm:pt-3">
                                                        {/* 담당자 배정 위젯 */}
                                                        <div className="flex items-center justify-between bg-[#eef1f6] p-2 rounded-lg border border-[#c3cdda]">
                                                            <div className="text-[10px] flex flex-col min-w-0 mr-2">
                                                                <span className="text-[#6b7a90] uppercase text-[8px] font-bold">{isMulti ? '배치인원' : '담당자'}</span>
                                                                <span className={`font-extrabold truncate max-w-[120px] text-[11px] sm:text-xs ${assignedComps.length > 0 ? 'text-indigo-700' : 'text-[#6b7a90]'}`}>
                                                                    {assignedComps.length > 0 
                                                                        ? (isMulti ? `${assignedComps.length}명 배치` : assignedComps[0].name) 
                                                                        : "미배치"}
                                                                </span>
                                                            </div>
                                                            {instance.underConstruction ? (
                                                                <span className="px-2 py-1 bg-amber-100 text-amber-700 border border-amber-300 rounded text-[10px] font-bold shrink-0 flex items-center gap-1">
                                                                    <Hammer size={10} className="animate-bounce" /> 공사 중
                                                                </span>
                                                            ) : (
                                                                <button 
                                                                    onClick={() => setAssigningInstanceId(instance.id)} 
                                                                    className="px-2.5 py-1.5 sm:py-1 bg-indigo-100 hover:bg-indigo-100 text-indigo-700 border border-indigo-300 rounded-md text-[11px] sm:text-[10px] transition-colors font-bold shrink-0 active:scale-95"
                                                                >
                                                                    {assignedComps.length > 0 ? (isMulti ? "추가" : "변경") : "배치"}
                                                                </button>
                                                            )}
                                                        </div>

                                                        {isMulti && assignedComps.length > 0 && (
                                                            <div className="flex flex-wrap gap-1 max-h-[48px] overflow-y-auto custom-scrollbar">
                                                                {assignedComps.map(c => (
                                                                    <div key={c.id} className="flex items-center gap-1 bg-[#eef1f6] px-2 py-0.5 rounded border border-[#c3cdda] text-[10px] text-[#3d4b61]">
                                                                        <span className="truncate max-w-[65px]">{c.name}</span>
                                                                        <button 
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                onAssignCompanion(c.id, instance.id); 
                                                                            }}
                                                                            className="text-red-700 hover:text-red-700 font-bold ml-1 shrink-0 p-0.5"
                                                                            title="배치 해제"
                                                                        >
                                                                            ×
                                                                        </button>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}

                                                        <div className="flex items-center gap-2 pt-1">
                                                            {instance.underConstruction ? (
                                                                <button 
                                                                    onClick={() => {
                                                                        const rem = getConstructionRemainingTime(character.currentDate, character.currentTime, instance.constructionCompletionDate, instance.constructionCompletionTime);
                                                                        const progress = getConstructionProgress(instance.totalConstructionMinutes, rem.remainingMinutes);
                                                                        setResultOverlay({
                                                                            show: true,
                                                                            data: {
                                                                                type: 'info',
                                                                                title: `${facility.name} 공사 진행 중`,
                                                                                message: `현재 시설 공사가 한창 진행되고 있습니다!\n\n완공 예정 일시: ${instance.constructionCompletionDate} ${instance.constructionCompletionTime}\n남은 시간: ${rem.text}`,
                                                                                items: [
                                                                                    { label: '목표 레벨', after: `Lv.${instance.targetLevel || 1}` },
                                                                                    { label: '공사 진행률', after: `${progress}%` },
                                                                                    { label: '남은 시간', after: rem.text }
                                                                                ]
                                                                            }
                                                                        });
                                                                    }}
                                                                    className="flex-1 py-2 sm:py-1.5 bg-amber-100 hover:bg-amber-100 border border-amber-400 text-amber-700 rounded-lg text-xs font-bold transition-all flex items-center justify-center active:scale-95 shadow-md shadow-amber-950/40"
                                                                >
                                                                    <Hammer size={12} className="mr-1 animate-bounce"/> 공사 진행 중
                                                                </button>
                                                            ) : facilityLevel < (FACILITY_UPGRADE_CONFIG[facility.id]?.maxLevel || 5) && (
                                                                <button 
                                                                    onClick={() => {
                                                                        setSelectedInstanceId(instance.id);
                                                                        setUpgradingFacility(facility.id);
                                                                    }}
                                                                    className="flex-1 py-2 sm:py-1.5 bg-green-750 hover:bg-green-650 text-[#2b3648] rounded-lg text-xs font-bold transition-all flex items-center justify-center active:scale-95 shadow-md shadow-green-950/30"
                                                                >
                                                                    <ArrowUpCircle size={12} className="mr-1"/> 레벨업
                                                                </button>
                                                            )}
                                                            <button 
                                                                onClick={() => {
                                                                    if (facility.id === 'training' || facility.id.startsWith('training_')) {
                                                                        const tab = facility.id === 'training_stat' ? 'stat' : facility.id === 'training_mastery' ? 'mastery' : 'exp';
                                                                        onFacilitySpecificAction(facility.id, 'open_modal');
                                                                    } else {
                                                                        setSelectedFacility(facility.id);
                                                                        setSelectedInstanceId(instance.id);
                                                                    }
                                                                }} 
                                                                className="flex-1 py-2 sm:py-1.5 bg-indigo-600 hover:bg-indigo-500 text-indigo-700 rounded-lg text-xs font-bold transition-colors flex items-center justify-center active:scale-95 shadow-md shadow-indigo-950/30"
                                                            >
                                                                <Play size={11} className="mr-1 fill-indigo-100"/> 이용하기
                                                            </button>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        ); 
                                    })}
                                </div>
                            </div>
                        </div>
  );
}
