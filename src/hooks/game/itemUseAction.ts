/**
 * 아이템 사용 행동 처리: 전투/평상시 소비 아이템 효과 적용, 포획, 상태이상 부여·해제.
 * useGame.ts의 handleAction에서 본문을 그대로 옮긴 함수다. 바깥 변수는 같은 이름으로 ctx에서 받는다.
 */
import { ActiveStatus, type Character, type CombatState, Enemy } from '../../types';
import { applyConsumableEffect, calculateFinalStats, gainProfessionExp } from '../../utils';
import { INITIAL_BASE } from '../../constants';
import { filterDebuffsForCleanse } from '../../services/statusCleanseService';
import React from 'react';
import type { Message } from '../useGame';

export interface RunItemUseActionContext {
  setMessages: (action: React.SetStateAction<Message[]>) => void;
  setIsLoading: React.Dispatch<React.SetStateAction<boolean>>;
  sceneType: "normal" | "combat" | "creation" | "levelup";
  combatState: CombatState;
  setCombatState: (action: React.SetStateAction<CombatState>) => void;
  addToLog: (text: string) => void;
  setCharacterSafe: (update: React.SetStateAction<Character>) => void;
  actionText: string;
  timeAdvancedChar: Character;
}

export function runItemUseAction(ctx: RunItemUseActionContext): boolean {
  const {
    setMessages, setIsLoading, sceneType, combatState, setCombatState, addToLog,
    setCharacterSafe, actionText, timeAdvancedChar,
  } = ctx;
        let isCompanionUser = false;
        let userUnitName = "";
        const userMatch = actionText.match(/\[(?:전투\s*)?아이템\s*사용:\s*(.+?)\]/);
        if (userMatch) {
            userUnitName = userMatch[1].trim();
            isCompanionUser = true;
        }

        if (sceneType === 'combat') {
            if ((combatState as any).hasUsedItem) {
                addToLog("[시스템] 이미 이번 턴에 아이템을 사용했습니다. 한 턴에 한 번만 사용 가능합니다.");
                setIsLoading(false);
                return true;
            }

            // [FIX] 행동불가는 아이템을 사용하는 당사자(시전자) 턴에서만 아이템 사용이 불가하도록 판정
            // 동료가 행동불가인 플레이어에게 상태이상 해제 아이템을 사용할 때 정상 작동하도록 보장
            let actingUserEntity: any = timeAdvancedChar;
            if (isCompanionUser && userUnitName) {
                const comp = timeAdvancedChar.companions.find(c => c.name === userUnitName);
                if (comp) actingUserEntity = comp;
            }

            const ccEffect = actingUserEntity.statusEffects?.find((eff: ActiveStatus) => 
                ["빙결", "기절", "마비", "수면", "소멸", "감전", "속박", "혼란"].includes(eff.name)
            );
            if (ccEffect) {
                addToLog(`[시스템] ${actingUserEntity.name}이(가) ${ccEffect.name} 상태이므로 행동할 수 없으며 아이템 사용이 불가능합니다.`);
                setIsLoading(false);
                return true;
            }
        }

        let itemName = actionText
            .replace(/\[(?:전투\s*)?아이템\s*사용(?::\s*[^\]]+)?\]/, '')
            .trim();
        let quantity = 1;
        let targetName = "";
        
        const targetMatch = itemName.match(/\(대상:\s*(.+?)\)/);
        if (targetMatch) {
            targetName = targetMatch[1].trim();
            itemName = itemName.replace(targetMatch[0], '').trim();
        }

        const qtyMatch = itemName.match(/(.+) x(\d+)$/);
        if (qtyMatch) {
            itemName = qtyMatch[1].trim();
            quantity = parseInt(qtyMatch[2]);
        }

        const indices: number[] = [];
        timeAdvancedChar.inventory.forEach((item, idx) => {
            if (item.name === itemName && indices.length < quantity) {
                indices.push(idx);
            }
        });

        if (indices.length > 0) {
            const countToUse = indices.length;
            const item = timeAdvancedChar.inventory[indices[0]];
            const newInventory = timeAdvancedChar.inventory.filter((_, idx) => !indices.includes(idx));
            timeAdvancedChar.inventory = newInventory;

            let targetEntity: any = timeAdvancedChar;
            if (targetName && targetName !== timeAdvancedChar.name) {
                const compIdx = timeAdvancedChar.companions.findIndex(c => c.name === targetName);
                if (compIdx !== -1) {
                    targetEntity = timeAdvancedChar.companions[compIdx];
                }
            }

                 // [NEW] 포획 그물 사용 시 적군 타겟팅 대응
            let targetEnemy: Enemy | undefined;
            if (sceneType === 'combat') {
                targetEnemy = combatState.enemies.find(e => e.name === targetName || targetName.includes(e.name));
            }

            const { hpGain, mpGain, newStatusEffects, removeStatus, logMessages, isCaptured, capturedMonster} = applyConsumableEffect(targetEntity, item, targetEnemy, timeAdvancedChar.companions);
            
            // [NEW] 포획 성공 처리
            if (isCaptured && capturedMonster && sceneType === 'combat') {
                const eIdx = combatState.enemies.findIndex(e => e === targetEnemy);
                if (eIdx !== -1) {
                    const nextEnemies = [...combatState.enemies];
                    nextEnemies[eIdx] = { ...nextEnemies[eIdx], hp: 0 }; // 전장에서 제거 처리
                    
                    if (!timeAdvancedChar.base) timeAdvancedChar.base = { ...INITIAL_BASE };
                    if (!timeAdvancedChar.base.capturedMonsters) timeAdvancedChar.base.capturedMonsters = [];
                    timeAdvancedChar.base.capturedMonsters.push(capturedMonster);
                    
                    // [NEW] 테이밍 숙련도 획득
                    const { newChar: charWithExp, leveledUp } = gainProfessionExp(timeAdvancedChar, 'taming', 50);
                    const tamingLevel = timeAdvancedChar.professions?.taming?.level || 1;
                    
                    const logMsg = `[시스템: 포획] ${logMessages[0]} (테이밍 숙련도 +50)`;
                    let finalLogMsg = logMsg;
                    if (leveledUp) finalLogMsg += `\n[시스템] 테이밍 전문기술 레벨이 상승했습니다! (Lv.${tamingLevel} -> Lv.${tamingLevel + 1})`;
                    
                    setCombatState(prev => ({ ...prev, enemies: nextEnemies, log: [...prev.log, finalLogMsg], hasUsedItem: true }));
                    setCharacterSafe(charWithExp);
                    setMessages(prev => [...prev, { role: 'ai', text: finalLogMsg }]);
                    setIsLoading(false);
                    return true;
                }
            }

            const totalHpGain = hpGain * countToUse;
            const totalMpGain = mpGain * countToUse;

            const targetFinalStats = calculateFinalStats(targetEntity).finalStats;

            if (totalHpGain > 0) targetEntity.stats.hp = Math.min(targetFinalStats.maxHp, targetEntity.stats.hp + totalHpGain);
            if (totalMpGain > 0) targetEntity.stats.mp = Math.min(targetFinalStats.maxMp, targetEntity.stats.mp + totalMpGain);
            
            if (newStatusEffects.length > 0) {
                if (!targetEntity.statusEffects) targetEntity.statusEffects = [];
                newStatusEffects.forEach(eff => {
                    const existingIdx = targetEntity.statusEffects!.findIndex((e: ActiveStatus) =>
                        e.name === eff.name ||
                        (e.name && eff.name && e.name.replace(/\s+/g, '').includes(eff.name.replace(/\s+/g, ''))) ||
                        (e.name && eff.name && eff.name.replace(/\s+/g, '').includes(e.name.replace(/\s+/g, '')))
                    );
                    if (existingIdx >= 0) targetEntity.statusEffects![existingIdx] = eff;
                    else targetEntity.statusEffects!.push(eff);
                });
            }

            if (removeStatus.length > 0 && targetEntity.statusEffects) {
                targetEntity.statusEffects = filterDebuffsForCleanse(targetEntity.statusEffects, removeStatus);
            }

            let extraLog = "";
            if (logMessages.length > 0) extraLog = ` (${logMessages.join(', ')})`;

            const logMsg = `[시스템: ${targetEntity.name}${extraLog}] (아이템 사용: ${item.name} x${countToUse})`;
            if (sceneType === 'combat') { 
                setCombatState(prev => ({ ...prev, log: [...prev.log, logMsg], hasUsedItem: true } as any)); 
            }
            setCharacterSafe(timeAdvancedChar); setMessages(prev => [...prev, { role: 'ai', text: logMsg }]); return true;
        }
  return false;
}
