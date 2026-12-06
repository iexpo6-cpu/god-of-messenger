/**
 * 기지 시설 상세 창의 '방어 시설' 화면.
 * BaseModal.tsx의 renderFacilityOverlay에서 본문을 그대로 옮긴 함수다. 바깥 변수는 같은 이름으로 ctx에서 받는다.
 */
import { calculateBaseDefense } from '../../../utils';
import { calculateTotalSquadDefenseContribution } from '../../../services/baseDefenseSquadService';
import { getConstructionProgress, getConstructionRemainingTime, getDefenseStructureConstructionDuration } from '../../../services/baseConstructionService';
import { Clock, Hammer, Shield, Sparkles, Trash2, Users } from 'lucide-react';
import { type Character } from '../../../types';
import React from 'react';
import { DEFENSE_STRUCTURE_TEMPLATES } from '../defenseStructureTemplates';

export interface RenderDefensePanelContext {
  character: Character;
  selectedInstanceId: string;
  setIsDefenseSquadModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleBuildDefenseStructure: (structKey: string, instanceId: string) => void;
  handleDismantleDefenseStructure: (id: string) => void;
  level: number;
  renderHeader: () => React.JSX.Element;
}

export function renderDefensePanel(ctx: RenderDefensePanelContext) {
  const {
    character, selectedInstanceId, setIsDefenseSquadModalOpen, handleBuildDefenseStructure, handleDismantleDefenseStructure, level,
    renderHeader,
  } = ctx;
            const allComps = [...character.companions, ...(character.inactiveCompanions || [])];
            const baseDefense = calculateBaseDefense(character.base, allComps);
            const squadContrib = calculateTotalSquadDefenseContribution(character.base, allComps).totalContribution;
            const nextLevel = level + 1;
            const nextDefenseBonus = nextLevel * 500;
            const structBonus = (character.base?.defenseStructures || [])
                .filter((s: any) => !s.underConstruction)
                .reduce((acc: number, cur: any) => acc + (cur.defense || 0), 0);
            const res = character.base?.resources || { food: 0, wood: 0, stone: 0, iron: 0, manaCrystal: 0 };

            // 현재 이 방어소 인스턴스에 건축된 시설 찾기
            const currentInstanceStructure = (character.base?.defenseStructures || []).find((s: any) => s.instanceId === selectedInstanceId);
            
            let defenseRem = { remainingMinutes: 0, text: '완공 완료', isCompleted: true };
            let defenseProgress = 100;
            if (currentInstanceStructure && currentInstanceStructure.underConstruction) {
                defenseRem = getConstructionRemainingTime(character.currentDate, character.currentTime, currentInstanceStructure.constructionCompletionDate, currentInstanceStructure.constructionCompletionTime);
                defenseProgress = getConstructionProgress(currentInstanceStructure.totalConstructionMinutes, defenseRem.remainingMinutes);
            }

            return (
                <div className="flex flex-col h-full overflow-hidden">
                    {renderHeader()}
                    <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-950 rounded-xl border border-slate-800 custom-scrollbar">
                        {/* 상단 기지 방어소 개요 및 현황 */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div className="bg-slate-900/90 p-4 rounded-xl border border-indigo-500/20 flex flex-col justify-center items-center text-center">
                                <Shield size={40} className="text-indigo-400 mb-2 animate-pulse" />
                                <h4 className="text-sm font-extrabold text-slate-300">총 방어력</h4>
                                <span className="text-3xl font-extrabold text-indigo-400 mt-1">{baseDefense.toLocaleString()}</span>
                            </div>

                            <div className="bg-slate-900/90 p-4 rounded-xl border border-slate-800 flex flex-col justify-center">
                                <h5 className="text-xs font-bold text-slate-400 mb-2">방어력 세부 내역</h5>
                                <div className="space-y-1 text-[11px] text-slate-400">
                                    <div className="flex justify-between">
                                        <span>기지 기본 방어력:</span>
                                        <span className="font-mono text-slate-300">+{(character.base?.level || 1) * 100}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>시설 레벨 보너스:</span>
                                        <span className="font-mono text-slate-300">+{level * 500}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>건축물 보너스:</span>
                                        <span className="font-mono text-amber-400">+{structBonus}</span>
                                    </div>
                                    <div className="flex justify-between border-t border-slate-800/80 pt-1 mt-1">
                                        <span className="text-emerald-400 font-semibold">방어 분대 기여:</span>
                                        <span className="font-mono text-emerald-400 font-bold">+{squadContrib.toLocaleString()}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-slate-900/90 p-4 rounded-xl border border-slate-800">
                                <h5 className="text-xs font-bold text-slate-400 mb-2">건설용 보유 자원</h5>
                                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                                    <div className="flex justify-between items-center">
                                        <span className="text-slate-500">골드:</span>
                                        <span className="font-bold text-slate-200">{character.money.toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-slate-500">목재:</span>
                                        <span className="font-bold text-amber-500">{res.wood}</span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-slate-500">석재:</span>
                                        <span className="font-bold text-slate-400">{res.stone}</span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-slate-500">철광석:</span>
                                        <span className="font-bold text-blue-400">{res.iron}</span>
                                    </div>
                                    <div className="flex justify-between items-center col-span-2 border-t border-slate-800/60 pt-1.5 mt-1">
                                        <span className="text-slate-500">마정석:</span>
                                        <span className="font-bold text-purple-400">{res.manaCrystal}</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* 기지 전용 방어 분대 배치 */}
                        <div className="bg-gradient-to-r from-indigo-950/80 via-slate-900 to-indigo-950/80 border border-indigo-500/40 p-4 rounded-xl flex flex-col sm:flex-row justify-between items-center gap-3 shadow-lg">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-indigo-900/50 rounded-xl border border-indigo-500/50 text-indigo-300 shrink-0">
                                    <Users size={24} />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h5 className="font-extrabold text-sm text-white">기지 방어 분대 배치</h5>
                                        <span className="text-[10px] bg-indigo-900 text-indigo-300 border border-indigo-700/60 px-2 py-0.5 rounded-full font-bold">기지 수호대</span>
                                    </div>
                                    <p className="text-xs text-slate-400 mt-1">
                                        거주 중인 동료들을 방어 분대에 편성하여 기지의 총 방어력을 크게 향상시킵니다.
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsDefenseSquadModalOpen(true)}
                                className="w-full sm:w-auto px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white rounded-xl text-xs font-bold transition-all shadow-md active:scale-95 shrink-0 flex items-center justify-center gap-2"
                            >
                                <Shield size={16} />
                                <span>방어 분대 관리</span>
                            </button>
                        </div>

                        {/* 현재 이 방어소 인스턴스에 지어진 시설 상태 */}
                        {currentInstanceStructure ? (
                            currentInstanceStructure.underConstruction ? (
                                <div className="bg-amber-950/30 border-2 border-amber-500/40 p-4 rounded-xl flex flex-col gap-3 shadow-lg">
                                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                                        <div className="flex items-center gap-3">
                                            <div className="p-2.5 bg-amber-900/40 rounded-lg text-amber-400 border border-amber-500/30 animate-pulse">
                                                <Hammer size={24} />
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <h5 className="font-extrabold text-sm text-slate-100">{currentInstanceStructure.name}</h5>
                                                    <span className="text-[10px] bg-amber-950 text-amber-300 border border-amber-700/60 px-2 py-0.5 rounded-full font-bold animate-pulse">공사 진행 중</span>
                                                </div>
                                                <div className="text-xs text-slate-300 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                                                    <span className="flex items-center gap-1 font-mono text-amber-300 font-bold">
                                                        <Clock size={13} />
                                                        남은 시간: {defenseRem.text}
                                                    </span>
                                                    <span className="text-[11px] text-slate-400">
                                                        (완공 예정: {currentInstanceStructure.constructionCompletionDate} {currentInstanceStructure.constructionCompletionTime})
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => handleDismantleDefenseStructure(currentInstanceStructure.id)}
                                            className="w-full sm:w-auto px-4 py-2 bg-rose-950 hover:bg-rose-900 text-rose-300 border border-rose-800/60 rounded-xl text-xs font-bold transition-all shadow-md active:scale-95 flex items-center justify-center gap-1"
                                        >
                                            <Trash2 size={13} /> 공사 취소
                                        </button>
                                    </div>
                                    <div>
                                        <div className="flex justify-between items-center text-[10px] text-slate-400 mb-1">
                                            <span>공사 진행도</span>
                                            <span className="font-mono text-amber-400 font-bold">{defenseProgress}%</span>
                                        </div>
                                        <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-800">
                                            <div 
                                                className="h-full bg-gradient-to-r from-amber-500 to-orange-400 transition-all duration-500"
                                                style={{ width: `${defenseProgress}%` }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="bg-indigo-950/40 border-2 border-indigo-500/30 p-4 rounded-xl flex flex-col sm:flex-row justify-between items-center gap-3">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2.5 bg-indigo-900/40 rounded-lg text-indigo-400 border border-indigo-500/20">
                                            <Shield size={24} />
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <h5 className="font-extrabold text-sm text-slate-100">{currentInstanceStructure.name}</h5>
                                                <span className="text-[10px] bg-indigo-900 text-indigo-300 px-2 py-0.5 rounded-full font-bold">건축 활성화됨</span>
                                            </div>
                                            <p className="text-xs text-slate-400 mt-1">
                                                이 방어소 인스턴스에 건축이 승인되어 기지 전체 방어력에 <span className="text-amber-400 font-bold">+{currentInstanceStructure.defense}</span> 보너스가 적용되고 있습니다.
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => handleDismantleDefenseStructure(currentInstanceStructure.id)}
                                        className="w-full sm:w-auto px-4 py-2 bg-rose-950 hover:bg-rose-900 text-rose-300 border border-rose-800/60 rounded-xl text-xs font-bold transition-all shadow-md active:scale-95"
                                    >
                                        철거하기
                                    </button>
                                </div>
                            )
                        ) : (
                            <div className="bg-slate-900/40 border border-slate-850 p-4 rounded-xl text-center text-xs text-slate-400">
                                현재 이 방어소에 완공된 활성 시설이 없습니다. 아래의 방어 시설 설계 중 <strong>1개를 선택하여 건축</strong>할 수 있습니다.
                            </div>
                        )}

                        {/* 중단: 방어 시설 건축 구역 */}
                        <div className="border-t border-slate-800/80 pt-4">
                            <h4 className="text-sm font-extrabold text-white mb-3 flex items-center">
                                <Sparkles size={16} className="mr-1.5 text-amber-500" /> 방어 시설 설계 선택지
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                {DEFENSE_STRUCTURE_TEMPLATES.map((struct) => {
                                    const canAffordGold = character.money >= (struct.cost.gold || 0);
                                    const canAffordWood = (res.wood || 0) >= (struct.cost.wood || 0);
                                    const canAffordStone = (res.stone || 0) >= (struct.cost.stone || 0);
                                    const canAffordIron = (res.iron || 0) >= (struct.cost.iron || 0);
                                    const canAffordMana = (res.manaCrystal || 0) >= (struct.cost.manaCrystal || 0);

                                    const canBuildRes = canAffordGold && canAffordWood && canAffordStone && canAffordIron && canAffordMana;
                                    const hasAlreadyBuiltOnThisInstance = !!currentInstanceStructure;
                                    const canBuild = canBuildRes && !hasAlreadyBuiltOnThisInstance;

                                    const durationMinutes = getDefenseStructureConstructionDuration(struct.key);
                                    const durationText = durationMinutes >= 60 ? `${Math.floor(durationMinutes / 60)}시간 ${durationMinutes % 60 > 0 ? `${durationMinutes % 60}분` : ''}`.trim() : `${durationMinutes}분`;

                                    return (
                                        <div key={struct.key} className={`bg-slate-900 border rounded-xl p-3.5 flex flex-col justify-between transition-all ${hasAlreadyBuiltOnThisInstance ? 'border-slate-850 opacity-50' : 'border-slate-800 hover:border-indigo-500/30'}`}>
                                            <div>
                                                <div className="flex justify-between items-start mb-1.5">
                                                    <h5 className="font-extrabold text-xs text-white">{struct.name}</h5>
                                                    <div className="flex items-center gap-1">
                                                        <span className="text-[10px] bg-slate-950 text-amber-300 border border-slate-800 px-1.5 py-0.5 rounded font-mono">
                                                            소요: {durationText}
                                                        </span>
                                                        <span className="text-[10px] bg-indigo-950 text-indigo-400 px-2 py-0.5 rounded-full font-bold">
                                                            방어 +{struct.defense}
                                                        </span>
                                                    </div>
                                                </div>
                                                <p className="text-[10px] text-slate-400 mb-3 leading-relaxed min-h-[36px]">{struct.desc}</p>
                                                
                                                {/* 요구 자원 표기 */}
                                                <div className="bg-slate-950 p-2 rounded-lg border border-slate-850 space-y-1 mb-3">
                                                    <div className="text-[8px] text-slate-500 uppercase font-bold mb-1">건축 자원 요구량</div>
                                                    <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10px]">
                                                        {struct.cost.gold > 0 && (
                                                            <div className="flex justify-between">
                                                                <span className="text-slate-500">골드:</span>
                                                                <span className={canAffordGold ? "text-slate-300" : "text-rose-500 font-bold"}>
                                                                    {struct.cost.gold}
                                                                </span>
                                                            </div>
                                                        )}
                                                        {struct.cost.wood > 0 && (
                                                            <div className="flex justify-between">
                                                                <span className="text-slate-500">목재:</span>
                                                                <span className={canAffordWood ? "text-slate-300" : "text-rose-500 font-bold"}>
                                                                    {struct.cost.wood}
                                                                </span>
                                                            </div>
                                                        )}
                                                        {struct.cost.stone > 0 && (
                                                            <div className="flex justify-between">
                                                                <span className="text-slate-500">석재:</span>
                                                                <span className={canAffordStone ? "text-slate-300" : "text-rose-500 font-bold"}>
                                                                    {struct.cost.stone}
                                                                </span>
                                                            </div>
                                                        )}
                                                        {struct.cost.iron > 0 && (
                                                            <div className="flex justify-between">
                                                                <span className="text-slate-500">철광석:</span>
                                                                <span className={canAffordIron ? "text-slate-300" : "text-rose-500 font-bold"}>
                                                                    {struct.cost.iron}
                                                                </span>
                                                            </div>
                                                        )}
                                                        {struct.cost.manaCrystal > 0 && (
                                                            <div className="flex justify-between">
                                                                <span className="text-slate-500">마정석:</span>
                                                                <span className={canAffordMana ? "text-slate-300" : "text-rose-500 font-bold"}>
                                                                    {struct.cost.manaCrystal}
                                                                </span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            <button
                                                onClick={() => handleBuildDefenseStructure(struct.key, selectedInstanceId || '')}
                                                disabled={!canBuild}
                                                className={`w-full py-1.5 rounded-lg text-[11px] font-bold transition-all active:scale-95 ${canBuild ? 'bg-indigo-600 hover:bg-indigo-500 text-white' : 'bg-slate-800 text-slate-500 cursor-not-allowed'}`}
                                            >
                                                {hasAlreadyBuiltOnThisInstance ? (currentInstanceStructure?.underConstruction ? "공사 진행 중" : "건축 슬롯 가득참") : canBuild ? `건축 시작 (${durationText})` : "자원 부족"}
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* 하단: 전체 방어 기지 완공된 방어소 현황 */}
                        <div className="border-t border-slate-800/80 pt-4">
                            <h4 className="text-sm font-extrabold text-white mb-3 flex items-center justify-between">
                                <span className="flex items-center"><Hammer size={16} className="mr-1.5 text-slate-400" /> 기지 전체 등록된 방어 시설 ({(character.base?.defenseStructures || []).length}개)</span>
                            </h4>
                            
                            {(character.base?.defenseStructures || []).length === 0 ? (
                                <div className="bg-slate-900/40 border border-slate-850 p-6 rounded-xl text-center text-xs text-slate-500">
                                    기지 전체에 활성화된 세부 방어 시설이 없습니다.
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[160px] overflow-y-auto custom-scrollbar">
                                    {(character.base?.defenseStructures || []).map((struct: any) => {
                                        const isUnderConst = !!struct.underConstruction;
                                        const rem = isUnderConst ? getConstructionRemainingTime(character.currentDate, character.currentTime, struct.constructionCompletionDate, struct.constructionCompletionTime) : null;
                                        return (
                                            <div key={struct.id} className="bg-slate-900/60 border border-slate-850 rounded-xl p-3 flex items-center justify-between gap-3">
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <span className="font-extrabold text-xs text-slate-200 truncate">{struct.name}</span>
                                                        {isUnderConst ? (
                                                            <span className="text-[9px] bg-amber-950 text-amber-300 border border-amber-800/60 px-1.5 py-0.5 rounded font-bold animate-pulse">
                                                                공사 중 ({rem?.text})
                                                            </span>
                                                        ) : (
                                                            <span className="text-[9px] bg-emerald-950 text-emerald-400 px-1.5 py-0.5 rounded font-mono font-bold">
                                                                방어력 +{struct.defense}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <span className="text-[9px] text-slate-500 block">
                                                        {isUnderConst ? `완공 예정: ${struct.constructionCompletionDate} ${struct.constructionCompletionTime}` : `완공 시각: ${new Date(struct.builtAt).toLocaleString()}`}
                                                    </span>
                                                </div>
                                                <button
                                                    onClick={() => handleDismantleDefenseStructure(struct.id)}
                                                    className="px-2.5 py-1.5 bg-rose-950 hover:bg-rose-900 text-rose-300 border border-rose-900/40 rounded-lg text-[10px] font-bold transition-colors shrink-0"
                                                >
                                                    {isUnderConst ? "취소" : "철거"}
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            );
}
