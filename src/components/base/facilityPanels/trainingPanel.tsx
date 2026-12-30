/**
 * 기지 시설 상세 창의 '훈련장' 화면.
 * BaseModal.tsx의 renderFacilityOverlay에서 본문을 그대로 옮긴 함수다. 바깥 변수는 같은 이름으로 ctx에서 받는다.
 */
import { getFacilityTrainingLimit } from '../../../utils';
import { Activity, ArrowUpCircle, Heart, Sword, Zap } from 'lucide-react';
import { type Character, WeaponType } from '../../../types';
import React from 'react';

export interface RenderTrainingPanelContext {
  character: Character;
  onFacilitySpecificAction: (facilityId: string, actionName: string, targetId?: string, amount?: number) => void;
  onStatTraining: (statKey: string, targetId: string, amount: number) => void;
  onWeaponTraining: (weaponType: WeaponType, targetId: string, amount: number) => void;
  trainingTargetId: string;
  setTrainingTargetId: React.Dispatch<React.SetStateAction<string>>;
  trainingAmount: number;
  setTrainingAmount: React.Dispatch<React.SetStateAction<number>>;
  selectedWeaponType: WeaponType;
  setSelectedWeaponType: React.Dispatch<React.SetStateAction<WeaponType>>;
  trainingSubTab: "menu" | "exp" | "stat" | "mastery";
  setTrainingSubTab: React.Dispatch<React.SetStateAction<"menu" | "exp" | "stat" | "mastery">>;
  isCompanionDispatched: (compId: string) => boolean;
  level: number;
  renderHeader: () => React.JSX.Element;
}

export function renderTrainingPanel(ctx: RenderTrainingPanelContext) {
  const {
    character, onFacilitySpecificAction, onStatTraining, onWeaponTraining, trainingTargetId, setTrainingTargetId,
    trainingAmount, setTrainingAmount, selectedWeaponType, setSelectedWeaponType, trainingSubTab, setTrainingSubTab,
    isCompanionDispatched, level, renderHeader,
  } = ctx;
            const totalHeadcount = 1 + character.companions.length + (character.inactiveCompanions?.length || 0);
            const expPreview = (character.level * 10) + 200 + (level * 500);
            const currentUsage = character.base?.dailyCounts?.['training'] || 0;
            
            const dailyLimit = getFacilityTrainingLimit(character, 'training_exp');
            const remainingUsage = Math.max(0, dailyLimit - currentUsage);

            const TrainingAmountSelector = () => (
                <div className="bg-white p-3 rounded-xl border border-[#c3cdda] flex items-center justify-between mb-4">
                    <span className="text-xs font-bold text-[#3d4b61]">훈련 횟수 설정 (남은 횟수: {remainingUsage})</span>
                    <div className="flex items-center gap-2">
                        <button 
                            onClick={() => setTrainingAmount(Math.max(1, trainingAmount - 1))}
                            className="w-8 h-8 bg-[#e3e8ef] rounded border border-[#c3cdda] flex items-center justify-center text-[#2b3648] hover:bg-[#e3e8ef]"
                        >-</button>
                        <input 
                            type="number" 
                            value={trainingAmount}
                            onChange={(e) => {
                                const val = parseInt(e.target.value) || 1;
                                setTrainingAmount(Math.min(remainingUsage, Math.max(1, val)));
                            }}
                            className="w-16 bg-[#eef1f6] border border-[#c3cdda] rounded text-center text-xs text-[#2b3648] py-1"
                        />
                        <button 
                            onClick={() => setTrainingAmount(Math.min(remainingUsage, trainingAmount + 1))}
                            className="w-8 h-8 bg-[#e3e8ef] rounded border border-[#c3cdda] flex items-center justify-center text-[#2b3648] hover:bg-[#e3e8ef]"
                        >+</button>
                    </div>
                </div>
            );

            return (
                <div className="flex flex-col h-full">
                    {renderHeader()}
                    <div className="text-xs text-[#6b7a90] mb-4 bg-white p-2 rounded flex justify-between">
                        <span>일일 훈련 가능 횟수: {remainingUsage} / {dailyLimit}회</span>
                    </div>
                    {!trainingTargetId ? (
                        <div className="flex flex-col mb-4 shrink-0">
                            <p className="text-xs text-[#5b6a82] mb-2">훈련 대상을 선택하세요.</p>
                            <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto custom-scrollbar">
                                {(() => {
                                    const targets = [
                                        {id:'player', name:character.name}, 
                                        ...character.companions, 
                                        ...(character.inactiveCompanions?.filter(c => !isCompanionDispatched(c.id)) || [])
                                    ];
                                    const seen = new Set();
                                    const uniqueTargets = targets.filter(t => {
                                        if (seen.has(t.id)) return false;
                                        seen.add(t.id);
                                        return true;
                                    });
                                    return uniqueTargets.map(t => (
                                        <button key={t.id} onClick={() => setTrainingTargetId(t.id)} className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold border transition-all ${trainingTargetId === t.id ? 'bg-amber-100 border-amber-500 text-[#2b3648]' : 'bg-white border border-[#c3cdda] text-[#6b7a90]'}`}>{t.name}</button>
                                    ));
                                })()}
                            </div>
                        </div>
                    ) : (
                        <div className="flex-1 flex flex-col">
                            <div className="flex items-center justify-between mb-4">
                                <span className="text-xs font-bold text-amber-700">{(() => {
                                    const allPotential = [{id:'player', name:character.name}, ...character.companions, ...(character.inactiveCompanions||[])];
                                    return allPotential.find(t => t.id === trainingTargetId)?.name;
                                })()} 훈련 중</span>
                                <button onClick={() => { setTrainingTargetId(null); setTrainingSubTab('menu'); }} className="text-xs text-[#6b7a90] hover:text-[#2b3648] underline">대상 변경</button>
                            </div>
                            {trainingSubTab === 'menu' && (
                                <div className="flex-1 flex flex-col justify-center gap-4">
                                    <button onClick={() => setTrainingSubTab('exp')} className="p-6 bg-white border border-[#c3cdda] hover:border-indigo-500 rounded-xl flex flex-col items-center transition-all"><ArrowUpCircle size={32} className="text-indigo-700 mb-2"/><span className="text-lg font-bold">경험치 훈련</span></button>
                                    <button onClick={() => setTrainingSubTab('stat')} className="p-6 bg-white border border-[#c3cdda] hover:border-amber-500 rounded-xl flex flex-col items-center transition-all"><Activity size={32} className="text-amber-700 mb-2"/><span className="text-lg font-bold">스탯 훈련</span></button>
                                    <button onClick={() => setTrainingSubTab('mastery')} className="p-6 bg-white border border-[#c3cdda] hover:border-red-500 rounded-xl flex flex-col items-center transition-all"><Sword size={32} className="text-red-700 mb-2"/><span className="text-lg font-bold">무기 숙련도 훈련</span></button>
                                </div>
                            )}
                            {trainingSubTab === 'exp' && (
                                <div className="flex-1 flex flex-col items-center justify-center p-4 bg-[#eef1f6] rounded-xl border border-[#c3cdda] text-center">
                                    <ArrowUpCircle size={48} className="text-indigo-700 mb-4" />
                                    <h4 className="text-lg font-bold mb-2">개인 경험치 훈련</h4>
                                    <p className="text-xs text-[#5b6a82] mb-6">선택한 거주민({(() => {
                                        const allPotential = [{id:'player', name:character.name}, ...character.companions, ...(character.inactiveCompanions||[])];
                                        return allPotential.find(t => t.id === trainingTargetId)?.name;
                                    })()}) 1명이 집중 훈련합니다. (식량 {1 * trainingAmount} 소모)</p>
                                    <div className="w-full max-w-xs mb-6">
                                        <TrainingAmountSelector />
                                    </div>
                                    <button 
                                        onClick={() => onFacilitySpecificAction('training', '경험치 훈련', trainingTargetId, trainingAmount)} 
                                        disabled={remainingUsage <= 0}
                                        className={`px-8 py-3 font-bold rounded-lg transition-all ${remainingUsage > 0 ? 'bg-indigo-700 hover:bg-indigo-600 text-white' : 'bg-[#e3e8ef] !text-[#6b7a90] text-[#6b7a90] cursor-not-allowed'}`}
                                    >
                                        훈련 시작 ({trainingAmount}회)
                                    </button>
                                </div>
                            )}
                            {trainingSubTab !== 'menu' && trainingSubTab !== 'exp' && (
                                <div className="flex-1 flex flex-col overflow-hidden">
                                    {trainingSubTab === 'stat' && (
                                        <div className="flex flex-col space-y-4 overflow-y-auto">
                                            <TrainingAmountSelector />
                                            
                                            <div className="grid grid-cols-2 gap-3">
                                                {['str','int','wis','def','agi','ctrl'].map(s => (
                                                    <button 
                                                        key={s} 
                                                        onClick={() => onStatTraining(s, trainingTargetId, trainingAmount)} 
                                                        className="bg-[#eef1f6] p-4 border border-[#c3cdda] hover:border-amber-500 rounded-xl flex flex-col items-center transition-all"
                                                    >
                                                        <Activity size={20} className="mb-1 text-amber-700"/>
                                                        <span className="text-xs font-bold uppercase">{s} +{trainingAmount}</span>
                                                    </button>
                                                ))}
                                                <button 
                                                    onClick={() => onStatTraining('maxHp', trainingTargetId, trainingAmount)} 
                                                    className="bg-[#eef1f6] p-4 border border-[#c3cdda] hover:border-green-500 rounded-xl flex flex-col items-center transition-all"
                                                >
                                                    <Heart size={20} className="mb-1 text-green-700"/>
                                                    <span className="text-xs font-bold uppercase">HP +{trainingAmount * 10}</span>
                                                </button>
                                                <button 
                                                    onClick={() => onStatTraining('maxMp', trainingTargetId, trainingAmount)} 
                                                    className="bg-[#eef1f6] p-4 border border-[#c3cdda] hover:border-blue-500 rounded-xl flex flex-col items-center transition-all"
                                                >
                                                    <Zap size={20} className="mb-1 text-blue-700"/>
                                                    <span className="text-xs font-bold uppercase">MP +{trainingAmount * 10}</span>
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                    {trainingSubTab === 'mastery' && (
                                        <div className="bg-[#eef1f6] p-6 rounded-xl border border-[#c3cdda] text-center flex flex-col items-center h-full">
                                            <Sword size={48} className="text-red-700 mb-4" />
                                            <div className="w-full max-w-xs mb-4">
                                                <TrainingAmountSelector />
                                            </div>
                                            <select className="w-full max-w-xs bg-white border border-[#c3cdda] rounded-lg p-2 text-[#2b3648] mb-6" value={selectedWeaponType} onChange={(e) => setSelectedWeaponType(e.target.value as WeaponType)}>
                                                <option value="Sword">검</option><option value="Spear">창</option><option value="Blunt">둔기</option><option value="Axe">도끼</option><option value="Bow">활</option><option value="Staff">지팡이</option>
                                            </select>
                                            <button 
                                                onClick={() => onWeaponTraining(selectedWeaponType, trainingTargetId, trainingAmount)} 
                                                disabled={remainingUsage <= 0}
                                                className={`px-8 py-3 font-bold rounded-lg transition-all ${remainingUsage > 0 ? 'bg-red-100 hover:bg-red-700 text-[#2b3648]' : 'bg-[#e3e8ef] text-[#6b7a90] cursor-not-allowed'}`}
                                            >
                                                훈련 개시 ({trainingAmount}회)
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                    {trainingSubTab === 'exp' && (
                        <div className="flex-1 flex flex-col items-center justify-center p-4 bg-[#eef1f6] rounded-xl border border-[#c3cdda] text-center">
                            <ArrowUpCircle size={48} className="text-indigo-700 mb-4" />
                            <h4 className="text-lg font-bold mb-2">전체 경험치 훈련</h4>
                            <p className="text-xs text-[#5b6a82] mb-6">모든 기지 거주민({totalHeadcount}명)이 동시에 훈련합니다. (식량 {totalHeadcount * trainingAmount} 소모)</p>
                            <div className="w-full max-w-xs mb-6">
                                <TrainingAmountSelector />
                            </div>
                            <button 
                                onClick={() => onFacilitySpecificAction('training', '경험치 훈련', undefined, trainingAmount)} 
                                disabled={remainingUsage <= 0}
                                className={`px-8 py-3 font-bold rounded-lg transition-all ${remainingUsage > 0 ? 'bg-indigo-700 hover:bg-indigo-600 text-white' : 'bg-[#e3e8ef] !text-[#6b7a90] text-[#6b7a90] cursor-not-allowed'}`}
                            >
                                훈련 시작 ({trainingAmount}회)
                            </button>
                        </div>
                    )}
                    {trainingSubTab !== 'menu' && trainingSubTab !== 'exp' && (
                        <div className="flex-1 flex flex-col overflow-hidden">
                            <div className="flex flex-col gap-2 mb-4 shrink-0">
                                {[{id:'player', name:character.name}, ...character.companions, ...(character.inactiveCompanions||[])].map(t => (
                                    <button key={t.id} onClick={() => setTrainingTargetId(t.id)} className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold border transition-all ${trainingTargetId === t.id ? 'bg-amber-100 border-amber-500 text-[#2b3648]' : 'bg-white border border-[#c3cdda] text-[#6b7a90]'}`}>{t.name}</button>
                                ))}
                            </div>
                            {trainingSubTab === 'stat' && (
                                <div className="flex flex-col space-y-4 overflow-y-auto">
                                    <TrainingAmountSelector />
                                    
                                    <div className="grid grid-cols-2 gap-3">
                                        {['str','int','wis','def','agi','ctrl'].map(s => (
                                            <button 
                                                key={s} 
                                                onClick={() => onStatTraining(s, trainingTargetId, trainingAmount)} 
                                                className="bg-[#eef1f6] p-4 border border-[#c3cdda] hover:border-amber-500 rounded-xl flex flex-col items-center transition-all"
                                            >
                                                <Activity size={20} className="mb-1 text-amber-700"/>
                                                <span className="text-xs font-bold uppercase">{s} +{trainingAmount}</span>
                                            </button>
                                        ))}
                                        <button 
                                            onClick={() => onStatTraining('maxHp', trainingTargetId, trainingAmount)} 
                                            className="bg-[#eef1f6] p-4 border border-[#c3cdda] hover:border-green-500 rounded-xl flex flex-col items-center transition-all"
                                        >
                                            <Heart size={20} className="mb-1 text-green-700"/>
                                            <span className="text-xs font-bold uppercase">HP +{trainingAmount * 10}</span>
                                        </button>
                                        <button 
                                            onClick={() => onStatTraining('maxMp', trainingTargetId, trainingAmount)} 
                                            className="bg-[#eef1f6] p-4 border border-[#c3cdda] hover:border-blue-500 rounded-xl flex flex-col items-center transition-all"
                                        >
                                            <Zap size={20} className="mb-1 text-blue-700"/>
                                            <span className="text-xs font-bold uppercase">MP +{trainingAmount * 10}</span>
                                        </button>
                                    </div>
                                </div>
                            )}
                            {trainingSubTab === 'mastery' && (
                                <div className="bg-[#eef1f6] p-6 rounded-xl border border-[#c3cdda] text-center flex flex-col items-center h-full">
                                    <Sword size={48} className="text-red-700 mb-4" />
                                    <div className="w-full max-w-xs mb-4">
                                        <TrainingAmountSelector />
                                    </div>
                                    <select className="w-full max-w-xs bg-white border border-[#c3cdda] rounded-lg p-2 text-[#2b3648] mb-6" value={selectedWeaponType} onChange={(e) => setSelectedWeaponType(e.target.value as WeaponType)}>
                                        <option value="Sword">검</option><option value="Spear">창</option><option value="Blunt">둔기</option><option value="Axe">도끼</option><option value="Bow">활</option><option value="Staff">지팡이</option>
                                    </select>
                                    <button 
                                        onClick={() => onWeaponTraining(selectedWeaponType, trainingTargetId, trainingAmount)} 
                                        disabled={remainingUsage <= 0}
                                        className={`px-8 py-3 font-bold rounded-lg transition-all ${remainingUsage > 0 ? 'bg-red-100 hover:bg-red-700 text-[#2b3648]' : 'bg-[#e3e8ef] text-[#6b7a90] cursor-not-allowed'}`}
                                    >
                                        훈련 개시 ({trainingAmount}회)
                                    </button>
                                </div>
                            )}
                            <button onClick={() => setTrainingSubTab('menu')} className="mt-4 text-xs text-[#6b7a90] hover:text-[#2b3648] underline">훈련 메뉴로</button>
                        </div>
                    )}
                </div>
            );
}
