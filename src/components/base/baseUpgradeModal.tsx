/**
 * 기지 업그레이드 확인 창 화면.
 * BaseModal.tsx의 renderUpgradeModal에서 본문을 그대로 옮긴 함수다. 바깥 변수는 같은 이름으로 ctx에서 받는다.
 */
import { FACILITIES_INFO, FACILITY_UPGRADE_CONFIG } from '../../constants';
import { calculateCompletionDateTime, getConstructionRemainingTime, getFacilityConstructionDuration } from '../../services/baseConstructionService';
import { Clock, Hammer } from 'lucide-react';
import { Character } from '../../types';
import React from 'react';
import { type ResultData } from '../ActionResultModal';

export interface RenderBaseUpgradeModalContext {
  character: Character;
  onUpdateCharacter: (newChar: Character, logMsg: string, dailyReport?: any) => void;
  selectedInstanceId: string;
  upgradingFacility: string;
  setUpgradingFacility: React.Dispatch<React.SetStateAction<string>>;
  setResultOverlay: React.Dispatch<React.SetStateAction<{ show: boolean; data: ResultData | null; onContinue?: () => void; }>>;
}

export function renderBaseUpgradeModal(ctx: RenderBaseUpgradeModalContext) {
  const {
    character, onUpdateCharacter, selectedInstanceId, upgradingFacility, setUpgradingFacility, setResultOverlay,
  } = ctx;
        if (!upgradingFacility) return null;
        const config = FACILITY_UPGRADE_CONFIG[upgradingFacility];
        if (!config) return null;
        
        // Find the specific instance if selectedInstanceId is set, otherwise use global level
        const instance = character.base?.layout?.find(inst => inst.id === selectedInstanceId) || 
                         character.base?.layout?.find(inst => inst.type === upgradingFacility);
        
        const facilityInfo = FACILITIES_INFO.find(f => f.id === upgradingFacility);
        const facilityName = facilityInfo?.name || upgradingFacility;

        if (instance?.underConstruction) {
            const rem = getConstructionRemainingTime(character.currentDate, character.currentTime, instance.constructionCompletionDate, instance.constructionCompletionTime);
            return (
                <div className="game-overlay fixed inset-0 z-[70] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4 animate-in fade-in zoom-in-95">
                    <div className="bg-[#0c1324] w-full max-w-sm rounded-xl border border-amber-600/70 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)] p-6 text-center">
                        <Hammer className="mx-auto text-amber-400 mb-3 animate-bounce" size={36} />
                        <h3 className="text-lg font-bold text-white mb-2">{facilityName} 공사 진행 중</h3>
                        <p className="text-xs text-slate-300 mb-4">
                            현재 Lv.{instance.targetLevel || (instance.level + 1)} 증축 공사가 진행되고 있습니다.
                        </p>
                        <div className="p-3 rounded-lg bg-amber-950/40 border border-amber-500/40 mb-5">
                            <span className="text-xs text-amber-300 font-bold block mb-1">완공까지 남은 시간</span>
                            <span className="text-base text-amber-400 font-extrabold">{rem.text}</span>
                        </div>
                        <button onClick={() => setUpgradingFacility(null)} className="w-full py-2.5 bg-[#16203a] text-slate-200 rounded-lg hover:bg-slate-700 font-bold text-xs">닫기</button>
                    </div>
                </div>
            );
        }

        const currentLevel = instance?.level || character.base?.facilityLevels?.[upgradingFacility] || 1;
        const nextLevel = currentLevel + 1;
        const res = character.base!.resources;

        const durationMinutes = getFacilityConstructionDuration(upgradingFacility, true, currentLevel);
        const { completionDate, completionTime } = calculateCompletionDateTime(
            character.currentDate,
            character.currentTime,
            durationMinutes
        );
        const remTime = getConstructionRemainingTime(character.currentDate, character.currentTime, completionDate, completionTime);

        const woodCost = config.woodCost * currentLevel;
        const stoneCost = config.stoneCost * currentLevel;
        const goldCost = config.goldCost * currentLevel;
        const foodCost = config.foodCost * currentLevel;
        const manaCost = config.manaCost * currentLevel;

        const canAfford = 
            res.wood >= woodCost && 
            res.stone >= stoneCost && 
            res.food >= foodCost && 
            res.manaCrystal >= manaCost && 
            character.money >= goldCost;

        return (
            <div className="game-overlay fixed inset-0 z-[70] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4 animate-in fade-in zoom-in-95">
                <div className="bg-[#0c1324] w-full max-w-sm rounded-xl border border-amber-200/15 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)] p-6">
                    <h3 className="text-lg font-bold text-white mb-2 text-center">{facilityName} 증축 (Lv.{nextLevel})</h3>
                    
                    <div className="p-2.5 rounded-lg bg-indigo-950/50 border border-indigo-500/40 mb-4 flex items-center justify-between text-xs text-indigo-200">
                        <span className="flex items-center gap-1.5 font-bold">
                            <Clock size={14} className="text-indigo-400" /> 공사 소요 시간
                        </span>
                        <span className="text-amber-400 font-extrabold">{remTime.text}</span>
                    </div>

                    <div className="space-y-2 mb-6">
                        <div className="flex justify-between text-xs">
                            <span className="text-green-400">목재</span>
                            <span className={res.wood >= woodCost ? 'text-white' : 'text-red-400'}>{woodCost} / {res.wood}</span>
                        </div>
                        <div className="flex justify-between text-xs">
                            <span className="text-slate-400">석재</span>
                            <span className={res.stone >= stoneCost ? 'text-white' : 'text-red-400'}>{stoneCost} / {res.stone}</span>
                        </div>
                        <div className="flex justify-between text-xs">
                            <span className="text-orange-400">식량</span>
                            <span className={res.food >= foodCost ? 'text-white' : 'text-red-400'}>{foodCost} / {res.food}</span>
                        </div>
                        {manaCost > 0 && (
                            <div className="flex justify-between text-xs">
                                <span className="text-purple-400">마정석</span>
                                <span className={res.manaCrystal >= manaCost ? 'text-white' : 'text-red-400'}>{manaCost} / {res.manaCrystal}</span>
                            </div>
                        )}
                        <div className="flex justify-between text-xs">
                            <span className="text-amber-400">골드</span>
                            <span className={character.money >= goldCost ? 'text-white' : 'text-red-400'}>{goldCost.toLocaleString()} / {character.money.toLocaleString()}</span>
                        </div>
                    </div>
                    <div className="flex gap-3">
                        <button onClick={() => setUpgradingFacility(null)} className="flex-1 py-3 bg-[#16203a] text-slate-300 rounded hover:bg-slate-700 font-bold">취소</button>
                        <button 
                            onClick={() => { 
                                if (!canAfford || !character.base) return;
                                const newChar = JSON.parse(JSON.stringify(character)) as Character;
                                const newBase = newChar.base!;
                                
                                newChar.money -= goldCost;
                                newBase.resources.wood -= woodCost;
                                newBase.resources.stone -= stoneCost;
                                newBase.resources.food -= foodCost;
                                newBase.resources.manaCrystal -= manaCost;

                                let targetInstFound = false;
                                if (newBase.layout) {
                                    newBase.layout = newBase.layout.map(inst => {
                                        const isMatch = selectedInstanceId ? inst.id === selectedInstanceId : inst.type === upgradingFacility;
                                        if (isMatch && !targetInstFound) {
                                            targetInstFound = true;
                                            return {
                                                ...inst,
                                                underConstruction: true,
                                                targetLevel: nextLevel,
                                                constructionStartDate: character.currentDate || '2000-03-02',
                                                constructionStartTime: character.currentTime || '08:00',
                                                constructionCompletionDate: completionDate,
                                                constructionCompletionTime: completionTime,
                                                totalConstructionMinutes: durationMinutes
                                            };
                                        }
                                        return inst;
                                    });
                                }

                                onUpdateCharacter(newChar, `[기지] ${facilityName} 증축 공사를 시작했습니다. (소요 시간: ${remTime.text}, 완공 예정: ${completionDate} ${completionTime})`);
                                setResultOverlay({
                                    show: true,
                                    data: {
                                        type: 'info',
                                        title: '시설 증축 공사 시작',
                                        message: `${facilityName}의 Lv.${nextLevel} 증축 공사를 시작했습니다!\n\n공사 진행 중에는 구역 맵에 실시간 남은 시간이 표시되며, 시간이 지나 완공되면 기능이 확장됩니다.`,
                                        items: [
                                            { label: '시설', after: `${facilityName} (Lv.${currentLevel} -> Lv.${nextLevel})` },
                                            { label: '공사 소요 시간', after: remTime.text },
                                            { label: '완공 예정 일시', after: `${completionDate} ${completionTime}` }
                                        ]
                                    }
                                });
                                setUpgradingFacility(null); 
                            }} 
                            disabled={!canAfford}
                            className={`flex-1 py-3 rounded font-bold transition-colors ${canAfford ? 'bg-green-700 text-white hover:bg-green-600' : 'bg-slate-700 text-slate-500 cursor-not-allowed'}`}
                        >
                            공사 시작
                        </button>
                    </div>
                </div>
            </div>
        );
}
