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
                    <div className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] bg-[#cfd9e6] w-full max-w-sm rounded-xl    p-6 text-center">
                        <Hammer className="mx-auto text-amber-700 mb-3 animate-bounce" size={36} />
                        <h3 className="text-lg font-bold text-[#2b3648] mb-2">{facilityName} 공사 진행 중</h3>
                        <p className="text-xs text-[#3d4b61] mb-4">
                            현재 Lv.{instance.targetLevel || (instance.level + 1)} 증축 공사가 진행되고 있습니다.
                        </p>
                        <div className="p-3 rounded-lg bg-amber-100 border border-amber-400 mb-5">
                            <span className="text-xs text-amber-700 font-bold block mb-1">완공까지 남은 시간</span>
                            <span className="text-base text-amber-700 font-extrabold">{rem.text}</span>
                        </div>
                        <button onClick={() => setUpgradingFacility(null)} className="w-full py-2.5 bg-[#e3e8ef] text-[#2b3648] rounded-lg hover:bg-[#e3e8ef] font-bold text-xs">닫기</button>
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
                <div className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] bg-[#cfd9e6] w-full max-w-sm rounded-xl    p-6">
                    <h3 className="text-lg font-bold text-white mb-2 text-center">{facilityName} 증축 (Lv.{nextLevel})</h3>
                    
                    <div className="p-2.5 rounded-lg bg-indigo-100 border border-indigo-400 mb-4 flex items-center justify-between text-xs text-indigo-700">
                        <span className="flex items-center gap-1.5 font-bold">
                            <Clock size={14} className="text-indigo-700" /> 공사 소요 시간
                        </span>
                        <span className="text-amber-700 font-extrabold">{remTime.text}</span>
                    </div>

                    <div className="space-y-2 mb-6">
                        <div className="flex justify-between text-xs">
                            <span className="text-green-700">목재</span>
                            <span className={res.wood >= woodCost ? 'text-[#2b3648]' : 'text-red-700'}>{woodCost} / {res.wood}</span>
                        </div>
                        <div className="flex justify-between text-xs">
                            <span className="text-[#5b6a82]">석재</span>
                            <span className={res.stone >= stoneCost ? 'text-[#2b3648]' : 'text-red-700'}>{stoneCost} / {res.stone}</span>
                        </div>
                        <div className="flex justify-between text-xs">
                            <span className="text-orange-700">식량</span>
                            <span className={res.food >= foodCost ? 'text-[#2b3648]' : 'text-red-700'}>{foodCost} / {res.food}</span>
                        </div>
                        {manaCost > 0 && (
                            <div className="flex justify-between text-xs">
                                <span className="text-purple-700">마정석</span>
                                <span className={res.manaCrystal >= manaCost ? 'text-[#2b3648]' : 'text-red-700'}>{manaCost} / {res.manaCrystal}</span>
                            </div>
                        )}
                        <div className="flex justify-between text-xs">
                            <span className="text-amber-700">골드</span>
                            <span className={character.money >= goldCost ? 'text-[#2b3648]' : 'text-red-700'}>{goldCost.toLocaleString()} / {character.money.toLocaleString()}</span>
                        </div>
                    </div>
                    <div className="flex gap-3">
                        <button onClick={() => setUpgradingFacility(null)} className="flex-1 py-3 bg-[#e3e8ef] text-[#3d4b61] rounded hover:bg-[#e3e8ef] font-bold">취소</button>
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
                            className={`flex-1 py-3 rounded font-bold transition-colors ${canAfford ? 'bg-green-700 text-white hover:bg-green-600' : 'bg-[#e3e8ef] !text-[#6b7a90] text-[#6b7a90] cursor-not-allowed'}`}
                        >
                            공사 시작
                        </button>
                    </div>
                </div>
            </div>
        );
}
