import React, { useState } from 'react';
import { Character, Enemy, BaseDefenseReportData } from '../types';
import { calculateBaseDefense } from '../utils';
import { promoteNextIncident } from '../services/incidentQueue';
import { applyBaseDefenseFailure } from '../services/baseDefenseService';
import BaseRaidStage from './stage/BaseRaidStage';

interface BaseAttackModalProps {
    character: Character;
    event: { enemies: Enemy[], log: string, enemyPower: number };
    onClose: () => void;
    onUpdateCharacter: (char: Character) => void;
    onBattle: (enemies: Enemy[], type: string) => void;
    addToLog?: (msg: string) => void;
    onShowDamageReport?: (report: BaseDefenseReportData) => void;
}

export const BaseAttackModal: React.FC<BaseAttackModalProps> = ({ character, event, onClose, onUpdateCharacter, onBattle, addToLog, onShowDamageReport }) => {
    const baseDefense = calculateBaseDefense(character.base, character.companions);
    
    const isAtBase = character.currentLocation?.city === character.base?.location?.city;

    const safeLog = (msg: string) => {
        if (typeof addToLog === 'function') {
            addToLog(msg);
        } else {
            console.log(msg);
        }
    };

    const winChance = Math.min(0.95, Math.max(0.05, baseDefense / (event.enemyPower || 1)));
    /** 맡긴 순간 승패를 정하고, 싸우는 장면이 끝나면 결과를 반영한다 */
    const [battle, setBattle] = useState<{ won: boolean } | null>(null);
    const [battleOver, setBattleOver] = useState(false);
    const handleDelegate = () => setBattle({ won: Math.random() < winChance });

    const applyOutcome = (won: boolean) => {
        let newChar = { ...character };
        if (won) {
            safeLog(`[기지 방어 성공] 거주민들이 기지의 방어 시설을 활용하여 적들을 성공적으로 격퇴했습니다!`);
            newChar.fame = (newChar.fame || 0) + 50;
            if (newChar.mercenaryData) {
                newChar.mercenaryData = {
                    ...newChar.mercenaryData,
                    reputation: (newChar.mercenaryData.reputation || 0) + 50
                };
            }
            safeLog(`명성이 50 상승했습니다.`);
            newChar.pendingBaseAttackEvent = undefined;
            newChar = promoteNextIncident(newChar);
            onUpdateCharacter(newChar);
            onClose();
        } else {
            // 기지 방어 실패: 정밀 피해 산출 및 통계 리포트 생성
            const { updatedCharacter, report, summaryLog } = applyBaseDefenseFailure(
                newChar,
                event.enemies,
                event.enemyPower,
                'delegated'
            );
            safeLog(summaryLog);

            let finalChar = { ...updatedCharacter };
            finalChar.pendingBaseAttackEvent = undefined;
            finalChar = promoteNextIncident(finalChar);
            onUpdateCharacter(finalChar);
            onClose();

            if (onShowDamageReport) {
                onShowDamageReport(report);
            }
        }
    };

    const handleDirectBattle = () => {
        onBattle(event.enemies, 'base_defense');
        onClose();
    };

    return (
        <div className="game-overlay fixed inset-0 bg-black/90 flex items-center justify-center z-[200] p-2 sm:p-4 animate-in fade-in">
            <div className="w-full max-w-5xl max-h-[96vh] flex flex-col overflow-hidden rounded-lg border border-[#8a3a2c] bg-[#1b1714]">
                <div className="relative w-full aspect-[4/3] sm:aspect-video min-h-0 shrink overflow-hidden bg-[#2a2430]">
                    <BaseRaidStage
                        character={character}
                        enemies={event.enemies || []}
                        battle={battle}
                        skipped={battleOver}
                        onFinish={() => setBattleOver(true)}
                    />
                </div>

                <div className="p-3 sm:p-4 space-y-3 overflow-y-auto">
                    {!battle ? (
                        <>
                            <div className="flex items-center justify-between gap-3">
                                <div>
                                    <div className="text-xs sm:text-sm text-[#9cc4ff]">기지 방어력</div>
                                    <div className="text-xl sm:text-3xl font-black text-white">{baseDefense?.toLocaleString()}</div>
                                </div>
                                <div className="text-2xl sm:text-4xl font-black italic text-[#ffcf5a]">VS</div>
                                <div className="text-right">
                                    <div className="text-xs sm:text-sm text-[#ffaba0]">적 전투력</div>
                                    <div className="text-xl sm:text-3xl font-black text-white">{event.enemyPower?.toLocaleString()}</div>
                                </div>
                            </div>
                            <div className="flex flex-col sm:flex-row gap-2">
                                <button
                                    type="button"
                                    onClick={handleDelegate}
                                    className="flex-1 py-3 rounded-md bg-[#332c26] hover:bg-[#42392f] text-white text-base font-black"
                                >
                                    주민에게 맡기기 <span className="text-[#ffcf5a]">승률 {Math.floor(winChance * 100)}%</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={handleDirectBattle}
                                    disabled={!isAtBase}
                                    className="flex-1 py-3 rounded-md bg-[#b23a2b] hover:bg-[#c94636] disabled:bg-[#2a231d] disabled:text-[#8d8069] text-white text-base font-black"
                                >
                                    {isAtBase ? '직접 나가 싸우기' : '기지에 없어 직접 싸울 수 없음'}
                                </button>
                            </div>
                            <p className="text-xs text-[#cbbda0]">방어력은 방어소 레벨과 담당자의 능력으로 정해집니다.</p>
                        </>
                    ) : battleOver ? (
                        <>
                            <p className="text-sm sm:text-base font-bold text-[#e9dcc0]">
                                {battle.won ? '주민들이 방어 시설을 활용해 적을 물리쳤습니다. 명성이 50 올랐습니다.' : '적이 방어선을 뚫고 들어왔습니다. 피해를 확인해야 합니다.'}
                            </p>
                            <button
                                type="button"
                                onClick={() => applyOutcome(battle.won)}
                                className="w-full py-3 rounded-md bg-[#b23a2b] hover:bg-[#c94636] text-white text-base sm:text-lg font-black"
                            >
                                {battle.won ? '확인' : '피해 확인하기'}
                            </button>
                        </>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setBattleOver(true)}
                            className="w-full py-3 rounded-md bg-[#332c26] hover:bg-[#42392f] text-[#e9dcc0] text-sm font-bold"
                        >
                            결과 바로 보기
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};
