/**
 * 전술 창에서 정한 전술을 BG3 전투의 자동 행동에 반영한다.
 * 지원(부활·회복·강화)을 먼저 고르고, 없으면 공격에 쓸 기술만 추려 AI 판단에 넘긴다.
 */
import { Skill, SkillType } from '../types';
import type { Bg3Unit } from './bg3ArenaEngine';
import { isBg3ResurrectionSkill } from './bg3CombatSyncBridge';

export interface Bg3TacticSettings {
    currentTactics?: string;
    tacticsSkillFocus?: string;
    preferredSkillName?: string;
    tacticsHpThreshold?: number;
    tacticsMpThreshold?: number;
}

export interface Bg3TacticPlan {
    /** 먼저 쓸 지원 기술 */
    support?: { skill: Skill; target: Bg3Unit };
    /** 공격 판단에 넘길 기술 */
    skills: Skill[];
    /** 기술을 쓰기로 한 전술: 기본 공격은 닿는 게 없을 때만 */
    skipBasic: boolean;
    /** 방어 유지: 자리를 지키고, 때릴 상대가 없으면 방어 */
    hold: boolean;
}

const buffsOf = (s: Skill): any[] => (Array.isArray((s as any).buffEffects) ? (s as any).buffEffects : []);
const isHpHeal = (s: Skill) => s.type === SkillType.HEAL && !buffsOf(s).some(e => e.type === 'MP_RECOV')
    || buffsOf(s).some(e => e.type === 'HP_RECOV');
const isMpHeal = (s: Skill) => buffsOf(s).some(e => e.type === 'MP_RECOV');
const isAttack = (s: Skill) => s.type !== SkillType.HEAL && s.type !== SkillType.BUFF && s.type !== SkillType.TELEPORT
    && s.type !== SkillType.SUMMON && s.type !== SkillType.CLONE && s.type !== SkillType.PASSIVE && !s.isSummonSkill;

const ratio = (v: number, max: number) => v / Math.max(1, max);

/** buffed: 이번 전투에서 이미 강화를 건 "유닛:기술" 기록 (매 턴 다시 걸지 않는다) */
export const planBg3Tactic = (cur: Bg3Unit, units: Bg3Unit[], settings: Bg3TacticSettings, buffed: Set<string>): Bg3TacticPlan => {
    const tactic = settings.currentTactics || '자유 행동';
    const focus = settings.tacticsSkillFocus || 'POWER';
    const hpLine = (settings.tacticsHpThreshold ?? 80) / 100;
    const mpLine = (settings.tacticsMpThreshold ?? 50) / 100;
    const usable = cur.skills.filter(s => (s.mpCost || 0) <= cur.mp);
    const attacks = usable.filter(isAttack);
    const plan: Bg3TacticPlan = { skills: attacks, skipBasic: false, hold: tactic === '방어 유지' };

    if (tactic === '스킬 제한') return { ...plan, skills: [] };

    const friends = units.filter(u => u.team === cur.team && u.hp > 0 && !u.isSummon);
    const weakest = [...friends].sort((a, b) => ratio(a.hp, a.maxHp) - ratio(b.hp, b.maxHp))[0];
    const driest = [...friends].sort((a, b) => ratio(a.mp, a.maxMp) - ratio(b.mp, b.maxMp))[0];
    const healBelow = (line: number) => {
        const skill = weakest && ratio(weakest.hp, weakest.maxHp) <= line ? usable.find(isHpHeal) : undefined;
        return skill ? { skill, target: weakest } : undefined;
    };
    const freshBuff = () => {
        const skill = usable.find(s => s.type === SkillType.BUFF && !buffed.has(`${cur.id}:${s.name}`));
        if (!skill) return undefined;
        buffed.add(`${cur.id}:${skill.name}`);
        return { skill, target: cur };
    };

    const dead = units.find(u => u.team === cur.team && !u.isSummon && u.hp <= 0);
    const revive = dead ? usable.find(isBg3ResurrectionSkill) : undefined;
    if (dead && revive) return { ...plan, support: { skill: revive, target: dead } };

    if (tactic === '힐/지원 집중') {
        let support = healBelow(hpLine);
        const mpSkill = !support && driest && ratio(driest.mp, driest.maxMp) <= mpLine ? usable.find(isMpHeal) : undefined;
        if (mpSkill) support = { skill: mpSkill, target: driest };
        return { ...plan, support: support || freshBuff() };
    }
    if (tactic === '공격 집중') return { ...plan, skipBasic: attacks.length > 0 };
    if (tactic === '스킬 위주') {
        const emergency = healBelow(Math.min(hpLine, 0.5));
        if (emergency) return { ...plan, support: emergency };
        let pick = attacks;
        if (focus === 'SPECIFIC') pick = attacks.filter(s => s.name === settings.preferredSkillName);
        else if (focus === 'AOE') pick = attacks.filter(s => s.targetType === 'aoe');
        else if (focus === 'SINGLE') pick = attacks.filter(s => s.targetType !== 'aoe');
        else if (focus === 'LOW_MP' && attacks.length) {
            const cheap = Math.min(...attacks.map(s => s.mpCost || 0));
            pick = attacks.filter(s => (s.mpCost || 0) === cheap);
        } else if (focus === 'BUFF_DEBUFF') {
            const buff = freshBuff();
            if (buff) return { ...plan, support: buff };
            pick = attacks.filter(s => s.type === SkillType.DEBUFF);
        }
        if (!pick.length) pick = attacks;
        return { ...plan, skills: pick, skipBasic: pick.length > 0 };
    }

    // 자유 행동·방어 유지: 크게 다친 아군만 챙긴다
    return { ...plan, support: healBelow(0.55) };
};
