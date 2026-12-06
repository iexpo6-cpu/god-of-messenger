/**
 * 훈련 시설 한도와 트레이너 분과·경험치 처리.
 * utils.ts에서 그대로 옮긴 코드다. 기존 import 경로(utils)는 utils.ts가 다시 내보내서 그대로 쓸 수 있다.
 */
import { Character, Companion, JobType, TrainerRank, TRAINER_RANK_CONFIG, TrainerBranch } from '../types';
import { calculateFinalStats } from './statCalculation';
import { getUnlockedCombatStylesList } from './combatStyleUtils';
import { COMBAT_STYLE_CONFIG } from '../constants';

/**
 * [NEW] 훈련소 시설별 일일 훈련 가능 횟수 계산
 * 공식: 트레이너 등급별 가산치 합산 (최대 10명분 누적, 일일 최대 1,000회)
 * 트레이너 효과: 견습(+1) ➔ 초급(+5) ➔ 중급(+10) ➔ 고급(+15) ➔ 숙련(+25) ➔ 전문(+50) ➔ 마스터(+75) ➔ 레전드(+100회)
 */
export const getFacilityTrainingLimit = (character: Character, facilityType: string): number => {
    const instances = character.base?.layout?.filter(inst => 
        inst.type === facilityType && !inst.underConstruction && (inst.level || 0) > 0
    ) || [];
    if (instances.length === 0) return 0;

    const facilityBonus = instances.length * 1;

    const allActors: (Character | Companion)[] = [
        character,
        ...(character.companions || []),
        ...(character.inactiveCompanions || [])
    ];

    const seenIds = new Set<string>();
    const trainerBonuses: number[] = [];

    const addTrainer = (actor: Character | Companion | undefined, key: string) => {
        if (!actor || seenIds.has(key)) return;
        if ((actor as any).isDead || (actor as any).isMonster || (actor as any).monsterData) return;
        if (actor.job !== JobType.TRAINER) return;

        seenIds.add(key);
        const rank = (actor as any).trainerRank || (actor as any).trainerProfile?.rank || TrainerRank.APPRENTICE;
        const rankCfg = TRAINER_RANK_CONFIG[rank as TrainerRank] || TRAINER_RANK_CONFIG[TrainerRank.APPRENTICE];
        trainerBonuses.push(rankCfg.dailyCount);
    };

    instances.forEach(inst => {
        const assignedIds: string[] = [
            ...(character.base?.multiAssignments?.[inst.id] || []),
            ...(character.base?.assignments?.[inst.id] ? [character.base.assignments[inst.id] as string] : [])
        ];
        assignedIds.forEach(assigneeId => {
            if (!assigneeId) return;
            const trainer = assigneeId === 'player' ? character : allActors.find(c => ('id' in c ? c.id : 'player') === assigneeId);
            addTrainer(trainer, assigneeId);
        });
    });

    trainerBonuses.sort((a, b) => b - a);
    const trainerBonus = trainerBonuses.slice(0, 10).reduce((sum, v) => sum + v, 0);
    return Math.min(1000, Math.max(0, facilityBonus + trainerBonus));
};

/**
 * [NEW] 해당 분과의 활성화된 트레이너(숙련 이상) 존재 여부 확인
 */
export const getActiveTrainerBranchCount = (character: Character, branch: TrainerBranch): number => {
    if (!character || !character.base) return 0;

    let targetTypes: string[] = [];
    if (branch === TrainerBranch.EXP) targetTypes = ['training_exp', 'training'];
    else if (branch === TrainerBranch.STAT) targetTypes = ['training_stat'];
    else if (branch === TrainerBranch.WEAPON_MASTERY) targetTypes = ['training_mastery'];
    else if (branch === TrainerBranch.TACTICAL) targetTypes = ['tactical_training'];
    else if (branch === TrainerBranch.COMBAT_STYLE) targetTypes = ['training_style', 'combat_style_training'];

    if (targetTypes.length === 0) return 0;

    const layout = character.base.layout || [];
    const instances = layout.filter(inst => 
        inst && targetTypes.includes(inst.type) && !inst.underConstruction && (inst.level ?? 1) >= 0
    );

    const allComps: (Character | Companion)[] = [
        character,
        ...(character.companions || []),
        ...(character.inactiveCompanions || [])
    ];

    const norm = (s: any) => (s ? String(s).replace(/\s+/g, '').toLowerCase() : '');
    const targetBranchNorm = norm(branch);

    const assignedBranchTrainers = new Set<string>();

    const checkActor = (actor: any): boolean => {
        if (!actor) return false;
        const isTrainer = actor.job === JobType.TRAINER || actor.job === '트레이너';
        if (!isTrainer) return false;

        const actorBranch = actor.trainerBranch;
        if (!actorBranch) return false;

        const actorBranchNorm = norm(actorBranch);
        if (!actorBranchNorm) return false;

        if (actorBranchNorm === targetBranchNorm) return true;

        if (branch === TrainerBranch.EXP && (actorBranchNorm.includes('경험치') || actorBranchNorm.includes('exp'))) return true;
        if (branch === TrainerBranch.STAT && (actorBranchNorm.includes('스탯') || actorBranchNorm.includes('stat'))) return true;
        if (branch === TrainerBranch.WEAPON_MASTERY && (actorBranchNorm.includes('무기') || actorBranchNorm.includes('숙련') || actorBranchNorm.includes('mastery'))) return true;
        if (branch === TrainerBranch.TACTICAL && (actorBranchNorm.includes('전술') || actorBranchNorm.includes('tactical'))) return true;
        if (branch === TrainerBranch.COMBAT_STYLE && (actorBranchNorm.includes('전투') || actorBranchNorm.includes('스타일') || actorBranchNorm.includes('style'))) return true;

        return false;
    };

    instances.forEach(inst => {
        const assignedIds: string[] = [
            ...(character.base?.multiAssignments?.[inst.id] || []),
            ...(character.base?.assignments?.[inst.id] ? [character.base.assignments[inst.id] as string] : []),
            ...(character.base?.assignments?.[inst.type] ? [character.base.assignments[inst.type] as string] : [])
        ];

        assignedIds.forEach(id => {
            if (!id) return;
            const actor = id === 'player' ? character : allComps.find(c => ('id' in c ? c.id : 'player') === id);
            if (checkActor(actor)) {
                const actorKey = id === 'player' ? 'player' : ((actor as any).id || actor.name);
                assignedBranchTrainers.add(actorKey);
            }
        });
    });

    targetTypes.forEach(tType => {
        const directAssigneeId = character.base?.assignments?.[tType];
        if (directAssigneeId) {
            const actor = directAssigneeId === 'player' ? character : allComps.find(c => ('id' in c ? c.id : 'player') === directAssigneeId);
            if (checkActor(actor)) {
                const actorKey = directAssigneeId === 'player' ? 'player' : ((actor as any).id || actor.name);
                assignedBranchTrainers.add(actorKey);
            }
        }
    });

    return assignedBranchTrainers.size;
};

export const hasActiveTrainerBranch = (character: Character, branch: TrainerBranch): boolean => {
    return getActiveTrainerBranchCount(character, branch) > 0;
};

/**
 * [NEW] 해당 분과의 훈련 배율 획득 (트레이너 1명 시 2배, 2명 시 2.1배, 3명 시 2.2배 ... 인원당 +0.1배)
 */
export const getTrainerBranchMultiplier = (character: Character, branch: TrainerBranch): number => {
    const count = getActiveTrainerBranchCount(character, branch);
    if (count <= 0) return 1;
    const multiplier = 2 + (count - 1) * 0.1;
    return Number(multiplier.toFixed(2));
};

/**
 * [NEW] 트레이너 분과별 승급 조건 검증 함수
 */
export const checkTrainerBranchRequirement = (actor: any): { met: boolean; reason: string } => {
    if (!actor) return { met: true, reason: '' };
    const branch = actor.trainerBranch as TrainerBranch;
    if (!branch) return { met: true, reason: '' };

    const stats = calculateFinalStats(actor).finalStats;

    switch (branch) {
        case TrainerBranch.EXP: {
            // 경험치 트레이너: 일정 CTRL (30 이상)
            const reqCtrl = 300;
            const met = (stats.ctrl || 0) >= reqCtrl;
            return {
                met,
                reason: met ? `통제(CTRL ${stats.ctrl}/${reqCtrl}) 충족` : `통제(CTRL) 스탯 ${reqCtrl} 이상 필요 (현재 ${stats.ctrl || 0})`
            };
        }
        case TrainerBranch.STAT: {
            // 스탯 트레이너: 올 스탯 (STR, AGI, INT, WIS, CTRL 500 이상)
            const reqStat = 500;
            const failedStats: string[] = [];
            if ((stats.str || 0) < reqStat) failedStats.push(`STR(${stats.str || 0})`);
            if ((stats.agi || 0) < reqStat) failedStats.push(`AGI(${stats.agi || 0})`);
            if ((stats.int || 0) < reqStat) failedStats.push(`INT(${stats.int || 0})`);
            if ((stats.wis || 0) < reqStat) failedStats.push(`WIS(${stats.wis || 0})`);
            if ((stats.ctrl || 0) < reqStat) failedStats.push(`CTRL(${stats.ctrl || 0})`);

            const met = failedStats.length === 0;
            return {
                met,
                reason: met ? `올 스탯(${reqStat} 이상) 충족` : `올 스탯 ${reqStat} 이상 필요 (부족: ${failedStats.join(', ')})`
            };
        }
        case TrainerBranch.WEAPON_MASTERY: {
            // 무기숙련도 트레이너: 최소 한 무기 숙련도 100 이상
            const weaponMasteries = actor.weaponMastery || {};
            const maxMastery = Math.max(0, ...Object.values(weaponMasteries).map((v: any) => typeof v === 'number' ? v : (v?.level || 0)));
            const met = maxMastery >= 100;
            return {
                met,
                reason: met ? `무기 숙련도(${maxMastery}/100) 충족` : `최소 한 가지 무기 숙련도 100 이상 필요 (현재 최고: ${maxMastery})`
            };
        }
        case TrainerBranch.TACTICAL: {
            // 전술 트레이너: 최소 한 역할 숙련도 100 이상
            const roleMasteries = actor.roleMastery || actor.tacticalMastery || {};
            const maxRole = Math.max(0, ...Object.values(roleMasteries).map((v: any) => typeof v === 'number' ? v : (v?.level || 0)));
            const met = maxRole >= 100;
            return {
                met,
                reason: met ? `역할 숙련도(${maxRole}/100) 충족` : `최소 한 가지 역할 숙련도 100 이상 필요 (현재 최고: ${maxRole})`
            };
        }
        case TrainerBranch.COMBAT_STYLE: {
            // 전투스타일 트레이너: 최소 4차 전투계열 (CombatStyle tier 4) 보유
            const unlockedStyles = getUnlockedCombatStylesList(actor);
            const hasTier4Style = unlockedStyles.some(style => {
                const config = COMBAT_STYLE_CONFIG[style];
                return config && config.tier === 4;
            });
            return {
                met: hasTier4Style,
                reason: hasTier4Style ? '4차 전투계열 보유 충족' : '최소 4차 전투계열 보유 필요'
            };
        }
        default:
            return { met: true, reason: '' };
    }
};
export const getTrainerRequiredExp = (level: number): number => {
    return Math.floor(100 * Math.pow(1.06, Math.max(0, level - 1)));
};

/**
 * [NEW] 훈련 완료 시 해당 시설에 배치된 트레이너에게 숙련도 경험치 지급 및 레벨업 처리
 */
export const addTrainerExpToAssignedTrainers = (character: Character, facilityType: string, trainingCount: number = 1): Character => {
    const newChar = JSON.parse(JSON.stringify(character)) as Character;
    const instances = newChar.base?.layout?.filter(inst => inst.type === facilityType) || [];
    if (instances.length === 0) return newChar;

    // 훈련 1회당 숙련도 2 EXP 획득 (10회 일괄 훈련 시 20 EXP)
    const expGain = Math.max(1, Math.floor(trainingCount * 2));

    instances.forEach(inst => {
        const assigneeId = newChar.base?.assignments?.[inst.id];
        if (!assigneeId) return;

        let target: any = null;
        if (assigneeId === 'player' && newChar.job === JobType.TRAINER) {
            target = newChar;
        } else {
            target = (newChar.companions || []).find(c => c.id === assigneeId) || (newChar.inactiveCompanions || []).find(c => c.id === assigneeId);
        }

        if (target && target.job === JobType.TRAINER) {
            const currentRank = target.trainerRank || TrainerRank.APPRENTICE;
            const rankCfg = TRAINER_RANK_CONFIG[currentRank] || TRAINER_RANK_CONFIG[TrainerRank.APPRENTICE];
            
            // 기존 데이터 보정: trainerLevel이 없으면 현재 랭크의 기본 요구 레벨로 세팅
            target.trainerLevel = target.trainerLevel || rankCfg.reqLevel || 1;
            target.trainerExp = (target.trainerExp || 0) + expGain;

            let reqExp = getTrainerRequiredExp(target.trainerLevel);
            while (target.trainerLevel < 100 && target.trainerExp >= reqExp) {
                target.trainerExp -= reqExp;
                target.trainerLevel += 1;
                reqExp = getTrainerRequiredExp(target.trainerLevel);
            }

            if (target.trainerLevel >= 100) {
                target.trainerLevel = 100;
                target.trainerExp = 0;
            }
            target.trainerMaxExp = reqExp;
        }
    });

    return newChar;
};
