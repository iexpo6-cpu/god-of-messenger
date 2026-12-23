/**
 * 드롭률·무기 숙련·스킬 숙련 배율과 보상 보너스 계산.
 * utils.ts에서 그대로 옮긴 코드다. 기존 import 경로(utils)는 utils.ts가 다시 내보내서 그대로 쓸 수 있다.
 */
import { Character, Companion, Item } from '../types';

export const getDropRateMultiplier = (character?: Character | Companion): number => {
    let dropMultiplier = 1.0;
    if (!character) return dropMultiplier;

    const processItem = (it: Item | undefined) => {
        if (!it) return;
        const optionsList: string[] = [
            ...(it.secondaryOptions || []),
            ...((it as any).options || []),
            ...((it as any).effects || []),
            it.description || ''
        ];

        optionsList.forEach(opt => {
            if (!opt || typeof opt !== 'string') return;
            const cleanOpt = opt.replace(/[\[\]\(\)]/g, ' ').toUpperCase();
            if (cleanOpt.includes('DROP') || cleanOpt.includes('드롭') || cleanOpt.includes('전리품')) {
                const match = cleanOpt.match(/(?:DROP|드롭률|드롭|전리품)\s*(?:획득량|획득|RATE)?\s*[:+ ]\s*([+-]?\d+(?:\.\d+)?)\s*%/i)
                           || cleanOpt.match(/([+-]?\d+(?:\.\d+)?)\s*%\s*(?:DROP|드롭률|드롭|전리품)/i);
                if (match) {
                    const pctVal = 1 + parseFloat(match[1]) / 100;
                    if (pctVal > 1.0) dropMultiplier = Math.max(dropMultiplier, pctVal);
                } else {
                    const multMatch = cleanOpt.match(/(?:DROP|드롭률|드롭|전리품)\s*X\s*(\d+(?:\.\d+)?)/i)
                                   || cleanOpt.match(/(?:DROP|드롭률|드롭|전리품)\s*(\d+(?:\.\d+)?)\s*배/i)
                                   || cleanOpt.match(/(\d+(?:\.\d+)?)\s*배/i);
                    if (multMatch) {
                        const val = parseFloat(multMatch[1]);
                        if (val > 1.0) dropMultiplier = Math.max(dropMultiplier, val);
                    }
                }
            }
        });
    };

    // 1. 장비 옵션 체크 (플레이어 / 동료)
    if ('equipment' in character && character.equipment) {
        Object.values(character.equipment).forEach(processItem);
    } else if ((character as any).equipment) {
        Object.values((character as any).equipment).forEach(processItem);
    }

    if ('companions' in character && Array.isArray((character as any).companions)) {
        (character as any).companions.forEach((comp: any) => {
            if (comp && comp.equipment) {
                Object.values(comp.equipment).forEach(processItem);
            }
            if (comp && Array.isArray(comp.statusEffects)) {
                comp.statusEffects.forEach((eff: any) => {
                    if (!eff) return;
                    const effText = `${eff.name || ''} ${eff.effect || ''} ${eff.description || ''}`;
                    if (effText.includes('Drop') || effText.includes('드롭') || effText.includes('전리품')) {
                        const match = effText.match(/(?:Drop|드롭률|드롭|전리품)\s*x?\s*(\d+(?:\.\d+)?)/i)
                                   || effText.match(/(\d+(?:\.\d+)?)\s*배/i);
                        if (match) {
                            const val = parseFloat(match[1]);
                            if (val > 1.0) dropMultiplier = Math.max(dropMultiplier, val);
                        } else if (typeof eff.val === 'number' && eff.val > 1.0) {
                            dropMultiplier = Math.max(dropMultiplier, eff.val);
                        }
                    }
                });
            }
        });
    }

    const activeEffectsList: any[] = [
        ...(character.statusEffects || []),
        ...((character as any).consumableEffects || []),
        ...((character as any).activeBuffs || []),
        ...((character as any).buffs || [])
    ];

    activeEffectsList.forEach(eff => {
        if (!eff) return;
        const effText = `${eff.name || ''} ${eff.effect || ''} ${eff.description || ''}`;
        if (effText.includes('Drop') || effText.includes('드롭') || effText.includes('전리품')) {
            const match = effText.match(/(?:Drop|드롭률|드롭|전리품)\s*x?\s*(\d+(?:\.\d+)?)/i)
                       || effText.match(/(\d+(?:\.\d+)?)\s*배/i);
            if (match) {
                const val = parseFloat(match[1]);
                if (val > 1.0) dropMultiplier = Math.max(dropMultiplier, val);
            } else if (typeof eff.val === 'number' && eff.val > 1.0) {
                dropMultiplier = Math.max(dropMultiplier, eff.val);
            }
        }
    });

    return dropMultiplier;
};

export const getWeaponMasteryMultiplier = (character?: Character | Companion): number => {
    let mult = 1.0;
    if (!character) return mult;

    const processItem = (it: Item | undefined) => {
        if (!it) return;
        const optionsList: string[] = [
            ...(it.secondaryOptions || []),
            ...((it as any).options || []),
            ...((it as any).effects || []),
            it.description || ''
        ];

        optionsList.forEach(opt => {
            if (!opt || typeof opt !== 'string') return;
            const cleanOpt = opt.replace(/[\[\]\(\)]/g, ' ').toUpperCase();
            if (cleanOpt.includes('WEAPONMASTERY') || cleanOpt.includes('무기숙련') || cleanOpt.includes('무기 숙련')) {
                const match = cleanOpt.match(/(?:WEAPONMASTERY|무기숙련도|무기숙련)\s*(?:획득량|획득)?\s*[:+ ]\s*([+-]?\d+(?:\.\d+)?)\s*%/i)
                           || cleanOpt.match(/([+-]?\d+(?:\.\d+)?)\s*%\s*(?:WEAPONMASTERY|무기숙련도|무기숙련)/i);
                if (match) {
                    const pctVal = 1 + parseFloat(match[1]) / 100;
                    if (pctVal > 1.0) mult = Math.max(mult, pctVal);
                } else {
                    const multMatch = cleanOpt.match(/(?:WEAPONMASTERY|무기숙련도|무기숙련)\s*X\s*(\d+(?:\.\d+)?)/i)
                                   || cleanOpt.match(/(?:WEAPONMASTERY|무기숙련도|무기숙련)\s*(\d+(?:\.\d+)?)\s*배/i)
                                   || cleanOpt.match(/(\d+(?:\.\d+)?)\s*배/i);
                    if (multMatch) {
                        const val = parseFloat(multMatch[1]);
                        if (val > 1.0) mult = Math.max(mult, val);
                    }
                }
            }
        });
    };

    if ('equipment' in character && character.equipment) {
        Object.values(character.equipment).forEach(processItem);
    } else if ((character as any).equipment) {
        Object.values((character as any).equipment).forEach(processItem);
    }

    const activeEffectsList: any[] = [
        ...(character.statusEffects || []),
        ...((character as any).consumableEffects || []),
        ...((character as any).activeBuffs || []),
        ...((character as any).buffs || [])
    ];

    activeEffectsList.forEach(eff => {
        if (!eff) return;
        const effText = `${eff.name || ''} ${eff.effect || ''} ${eff.description || ''}`;
        if (effText.includes('WeaponMastery') || effText.includes('무기숙련') || effText.includes('무기 숙련')) {
            const match = effText.match(/(?:WeaponMastery|무기숙련도|무기숙련)\s*x?\s*(\d+(?:\.\d+)?)/i)
                       || effText.match(/(\d+(?:\.\d+)?)\s*배/i);
            if (match) {
                const val = parseFloat(match[1]);
                if (val > 1.0) mult = Math.max(mult, val);
            } else if (typeof eff.val === 'number' && eff.val > 1.0) {
                mult = Math.max(mult, eff.val);
            }
        }
    });

    return mult;
};

export const getSkillMasteryMultiplier = (character?: Character | Companion): number => {
    let mult = 1.0;
    if (!character) return mult;

    const processItem = (it: Item | undefined) => {
        if (!it) return;
        const optionsList: string[] = [
            ...(it.secondaryOptions || []),
            ...((it as any).options || []),
            ...((it as any).effects || []),
            it.description || ''
        ];

        optionsList.forEach(opt => {
            if (!opt || typeof opt !== 'string') return;
            const cleanOpt = opt.replace(/[\[\]\(\)]/g, ' ').toUpperCase();
            if (cleanOpt.includes('SKILLMASTERY') || cleanOpt.includes('스킬숙련') || cleanOpt.includes('스킬 숙련')) {
                const match = cleanOpt.match(/(?:SKILLMASTERY|스킬숙련도|스킬숙련)\s*(?:획득량|획득)?\s*[:+ ]\s*([+-]?\d+(?:\.\d+)?)\s*%/i)
                           || cleanOpt.match(/([+-]?\d+(?:\.\d+)?)\s*%\s*(?:SKILLMASTERY|스킬숙련도|스킬숙련)/i);
                if (match) {
                    const pctVal = 1 + parseFloat(match[1]) / 100;
                    if (pctVal > 1.0) mult = Math.max(mult, pctVal);
                } else {
                    const multMatch = cleanOpt.match(/(?:SKILLMASTERY|스킬숙련도|스킬숙련)\s*X\s*(\d+(?:\.\d+)?)/i)
                                   || cleanOpt.match(/(?:SKILLMASTERY|스킬숙련도|스킬숙련)\s*(\d+(?:\.\d+)?)\s*배/i)
                                   || cleanOpt.match(/(\d+(?:\.\d+)?)\s*배/i);
                    if (multMatch) {
                        const val = parseFloat(multMatch[1]);
                        if (val > 1.0) mult = Math.max(mult, val);
                    }
                }
            }
        });
    };

    if ('equipment' in character && character.equipment) {
        Object.values(character.equipment).forEach(processItem);
    } else if ((character as any).equipment) {
        Object.values((character as any).equipment).forEach(processItem);
    }

    const activeEffectsList: any[] = [
        ...(character.statusEffects || []),
        ...((character as any).consumableEffects || []),
        ...((character as any).activeBuffs || []),
        ...((character as any).buffs || [])
    ];

    activeEffectsList.forEach(eff => {
        if (!eff) return;
        const effText = `${eff.name || ''} ${eff.effect || ''} ${eff.description || ''}`;
        if (effText.includes('SkillMastery') || effText.includes('스킬숙련') || effText.includes('스킬 숙련')) {
            const match = effText.match(/(?:SkillMastery|스킬숙련도|스킬숙련)\s*x?\s*(\d+(?:\.\d+)?)/i)
                       || effText.match(/(\d+(?:\.\d+)?)\s*배/i);
            if (match) {
                const val = parseFloat(match[1]);
                if (val > 1.0) mult = Math.max(mult, val);
            } else if (typeof eff.val === 'number' && eff.val > 1.0) {
                mult = Math.max(mult, eff.val);
            }
        }
    });

    // 잠재력 제한 동료 보너스: 스킬 숙련도 획득량 2배
    if ((character as any)?.isPotentialLocked) {
        mult *= 2.0;
    }

    return mult;
};

export const calculateRewardBonuses = (character: Character | Companion): { goldBonus: number, expBonus: number, expMultiplier: number, goldMultiplier: number } => {
    let goldBonus = 0;
    let expBonus = 0;
    let expMultiplier = 1.0;
    let goldMultiplier = 1.0;

    if (!character) return { goldBonus, expBonus, expMultiplier, goldMultiplier };

    const processItem = (it: Item | undefined) => {
        if (!it) return;
        const optionsList: string[] = [
            ...(it.secondaryOptions || []),
            ...((it as any).options || []),
            ...((it as any).effects || []),
            it.description || ''
        ];

        optionsList.forEach(opt => {
            if (!opt || typeof opt !== 'string') return;
            const cleanOpt = opt.replace(/[\[\]\(\)]/g, ' ').toUpperCase();

            // Ignore drop rate or mastery options
            const isDropOrMastery = cleanOpt.includes("드롭") || cleanOpt.includes("DROP") ||
                                   cleanOpt.includes("무기숙련") || cleanOpt.includes("WEAPONMASTERY") ||
                                   cleanOpt.includes("스킬숙련") || cleanOpt.includes("SKILLMASTERY");
            if (isDropOrMastery) return;

            // EXP options
            if (cleanOpt.includes("EXP") || cleanOpt.includes("경험치")) {
                const pctMatch = cleanOpt.match(/(?:EXP|경험치)\s*(?:획득량|획득|GAIN)?\s*[:+ ]\s*([+-]?\d+(?:\.\d+)?)\s*%/i)
                              || cleanOpt.match(/([+-]?\d+(?:\.\d+)?)\s*%\s*(?:EXP|경험치)/i);
                if (pctMatch) {
                    expBonus += parseFloat(pctMatch[1]);
                } else {
                    const multMatch = cleanOpt.match(/(?:EXP|경험치)\s*X\s*(\d+(?:\.\d+)?)/i)
                                   || cleanOpt.match(/(?:EXP|경험치)\s*(\d+(?:\.\d+)?)\s*배/i);
                    if (multMatch) {
                        const val = parseFloat(multMatch[1]);
                        if (val > 1.0 && val > expMultiplier) expMultiplier = val;
                    }
                }
            }

            // GOLD options
            if (cleanOpt.includes("GOLD") || cleanOpt.includes("골드")) {
                const pctMatch = cleanOpt.match(/(?:GOLD|골드)\s*(?:획득량|획득|GAIN)?\s*[:+ ]\s*([+-]?\d+(?:\.\d+)?)\s*%/i)
                              || cleanOpt.match(/([+-]?\d+(?:\.\d+)?)\s*%\s*(?:GOLD|골드)/i);
                if (pctMatch) {
                    goldBonus += parseFloat(pctMatch[1]);
                } else {
                    const multMatch = cleanOpt.match(/(?:GOLD|골드)\s*X\s*(\d+(?:\.\d+)?)/i)
                                   || cleanOpt.match(/(?:GOLD|골드)\s*(\d+(?:\.\d+)?)\s*배/i);
                    if (multMatch) {
                        const val = parseFloat(multMatch[1]);
                        if (val > 1.0 && val > goldMultiplier) goldMultiplier = val;
                    }
                }
            }
        });
    };

    // 1. 장비 옵션 체크 (플레이어 + 동료 장비 포함)
    if ('equipment' in character && character.equipment) {
        Object.values(character.equipment).forEach(processItem);
    } else if ((character as any).equipment) {
        Object.values((character as any).equipment).forEach(processItem);
    }

    if ('companions' in character && Array.isArray((character as any).companions)) {
        (character as any).companions.forEach((comp: any) => {
            if (comp && comp.equipment) {
                Object.values(comp.equipment).forEach(processItem);
            }
        });
    }

    // 2. 상태 효과 / 비약 버프(ConsumableEffects / ActiveBuffs) 체크
    const activeEffectsList: any[] = [
        ...(character.statusEffects || []),
        ...((character as any).consumableEffects || []),
        ...((character as any).activeBuffs || []),
        ...((character as any).buffs || [])
    ];

    if ('companions' in character && Array.isArray((character as any).companions)) {
        (character as any).companions.forEach((comp: any) => {
            if (comp && Array.isArray(comp.statusEffects)) {
                activeEffectsList.push(...comp.statusEffects);
            }
        });
    }

    activeEffectsList.forEach(eff => {
        if (!eff) return;

        const effText = `${eff.name || ''} ${eff.effect || ''} ${eff.val || ''} ${eff.description || ''}`;

        // EXP 전용 효과인지 판별
        const isExpRelated = (effText.includes('EXP') || effText.includes('경험치')) && 
                             !effText.includes('드롭') && !effText.includes('Drop') && 
                             !effText.includes('무기숙련') && !effText.includes('WeaponMastery') && 
                             !effText.includes('스킬숙련') && !effText.includes('SkillMastery');

        if (isExpRelated) {
            const pctMatch = effText.match(/(?:EXP|경험치)\s*(?:획득량|획득|GAIN)?\s*[:+ ]\s*([+-]?\d+)\s*%/i)
                          || effText.match(/([+-]?\d+)\s*%\s*(?:EXP|경험치)/i);
            if (pctMatch) {
                expBonus += parseInt(pctMatch[1]);
            } else {
                const multMatch = effText.match(/(?:EXP|경험치)\s*X\s*(\d+(?:\.\d+)?)/i) 
                               || effText.match(/(\d+(?:\.\d+)?)\s*배/i);
                if (multMatch) {
                    const val = parseFloat(multMatch[1]);
                    if (val > 1.0 && val > expMultiplier) {
                        expMultiplier = val;
                    }
                } else if (typeof eff.val === 'number' && eff.val > 1.0) {
                    if (eff.val > expMultiplier) {
                        expMultiplier = eff.val;
                    }
                }
            }
        }

        // 골드 전용 효과 판별
        const isGoldRelated = (effText.includes('GOLD') || effText.includes('골드')) &&
                              !effText.includes('드롭') && !effText.includes('Drop') &&
                              !effText.includes('무기숙련') && !effText.includes('WeaponMastery') &&
                              !effText.includes('스킬숙련') && !effText.includes('SkillMastery');

        if (isGoldRelated) {
            const pctMatch = effText.match(/(?:GOLD|골드)\s*(?:획득량|획득|GAIN)?\s*[:+ ]\s*([+-]?\d+)\s*%/i)
                          || effText.match(/([+-]?\d+)\s*%\s*(?:GOLD|골드)/i);
            if (pctMatch) {
                goldBonus += parseInt(pctMatch[1]);
            } else {
                const multMatch = effText.match(/(?:GOLD|골드)\s*X\s*(\d+(?:\.\d+)?)/i) 
                               || effText.match(/(\d+(?:\.\d+)?)\s*배/i);
                if (multMatch) {
                    const val = parseFloat(multMatch[1]);
                    if (val > 1.0 && val > goldMultiplier) {
                        goldMultiplier = val;
                    }
                } else if (typeof eff.val === 'number' && eff.val > 1.0) {
                    if (eff.val > goldMultiplier) {
                        goldMultiplier = eff.val;
                    }
                }
            }
        }
    });

    return { goldBonus, expBonus, expMultiplier, goldMultiplier };
};

// ── 보상 보너스 적용 (골드·경험치) ──────────────────────────────────────────
// 전투 승리·토너먼트·약탈 등 보상을 받는 곳은 이 두 함수로 계산한다.
// 공식: 기본값 × (1 + 합산 % 보너스 / 100) × 배수 (소수점 버림).
// 골드·경험치 규칙을 바꿀 때는 여기만 고치면 된다.
type RewardBonusLike = { goldBonus?: number; goldMultiplier?: number; expBonus?: number; expMultiplier?: number };

export const applyGoldBonus = (raw: number, b: RewardBonusLike): number =>
    Math.floor(raw * (1 + (b.goldBonus || 0) / 100) * (b.goldMultiplier || 1.0));

export const applyExpBonus = (raw: number, b: RewardBonusLike): number =>
    Math.floor(raw * (1 + (b.expBonus || 0) / 100) * (b.expMultiplier || 1.0));
