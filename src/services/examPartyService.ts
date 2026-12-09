/**
 * 고급학교 실전 과제(합동 던전 토벌 · 팀 전투 수행평가)용 파티 구성
 *  - 학생을 BG3 전투에 넣을 동료(Companion)로 변환 (전투 역할 딜러·탱커·서포터)
 *  - 리더 작전(집중 공격·방어 진형·돌격) 버프
 *  - 시험용 마물 생성 (플레이어 레벨 기준)
 * 시험 중 동료는 이 시험 안에서만 쓰는 임시 데이터이며 저장되지 않는다.
 */
import { BattleRole, Character, ClassTier, CombatStyle, Companion, Enemy, JobType, SimpleStudent, Skill, SkillType } from '../types';
import { generateCompanionStats, generateProceduralEnemy } from '../utils/enemyGeneration';
import { getMonsterInfo, getMonsterPoolForBand, NATION_THEMES } from '../monsterfield';
import { applyBuffWithDiminishingPriority } from './buffDiminishingManager';

export type ExamRole = 'dealer' | 'tank' | 'support';
export const EXAM_ROLES: ExamRole[] = ['tank', 'dealer', 'support'];

export const ROLE_INFO: Record<ExamRole, { label: string; emoji: string; battleRole: BattleRole; desc: string; color: string }> = {
    tank: { label: '탱커', emoji: '🛡', battleRole: BattleRole.TANKER, desc: '앞에서 적의 공격을 받아 냄 (적이 우선 노림, 방어력 보너스)', color: 'text-blue-300' },
    dealer: { label: '딜러', emoji: '⚔', battleRole: BattleRole.DEALER, desc: '적을 빠르게 쓰러뜨림 (공격력·명중 보너스, 강공 스킬)', color: 'text-red-300' },
    support: { label: '서포터', emoji: '✚', battleRole: BattleRole.SUPPORTER, desc: '다친 아군을 치유 (치유 스킬, 라운드마다 MP 회복)', color: 'text-emerald-300' }
};

export const roleOfBattleRole = (r?: string): ExamRole | null =>
    r === BattleRole.TANKER ? 'tank' : r === BattleRole.DEALER ? 'dealer' : r === BattleRole.SUPPORTER ? 'support' : null;

const skill = (s: Partial<Skill> & Pick<Skill, 'name' | 'type' | 'description'>): Skill => ({
    id: `exam_${s.name}`,
    tier: ClassTier.FIRST,
    mpCost: 12,
    level: 1,
    maxLevel: 1,
    currentMastery: 100,
    effectFormula: '',
    ...s
} as Skill);

/** 역할별 시험용 스킬 */
const ROLE_SKILLS: Record<ExamRole, Skill[]> = {
    tank: [skill({ name: '방패 강타', type: SkillType.PHYSICAL, description: '방패로 밀어붙여 적을 붙잡아 둔다.', mpCost: 10, powerRatio: 110, effectFormula: 'STR*1.1' })],
    dealer: [skill({ name: '급소 찌르기', type: SkillType.PHYSICAL, description: '약점을 노린 강한 일격.', mpCost: 14, powerRatio: 160, effectFormula: 'STR*1.6' })],
    support: [
        skill({
            name: '치유의 손길',
            type: SkillType.HEAL,
            description: '다친 아군의 체력을 회복한다.',
            mpCost: 14,
            targetType: 'single' as any,
            effectFormula: 'HP 회복',
            buffEffects: [{ type: 'HP_RECOV', value: 70 }]
        })
    ]
};

const ROLE_STYLE: Record<ExamRole, CombatStyle> = {
    tank: CombatStyle.SWORDSMAN,
    dealer: CombatStyle.ARCHER,
    support: CombatStyle.MAGE
};

/** 학생 → 시험용 임시 동료 */
export const makeExamCompanion = (s: SimpleStudent, role: ExamRole, level: number, nation: string): Companion => {
    const lv = Math.max(1, level);
    const st: any = { ...generateCompanionStats(lv) };
    if (role === 'tank') { st.def = Math.round((st.def || 10) * 1.35); st.maxHp = Math.round((st.maxHp || st.hp || 100) * 1.3); }
    if (role === 'dealer') { st.str = Math.round((st.str || 10) * 1.25); st.agi = Math.round((st.agi || 10) * 1.15); }
    if (role === 'support') { st.wis = Math.round((st.wis || 10) * 1.4); st.int = Math.round((st.int || 10) * 1.2); st.maxMp = Math.round((st.maxMp || 50) * 1.3); }
    st.hp = st.maxHp || st.hp;
    st.mp = st.maxMp || st.mp;
    return {
        id: `exam_${s.id}`,
        name: s.name,
        age: (s as any).age || '17세',
        gender: (s as any).gender === 'male' || (s as any).gender === '남성' ? '남성' : '여성',
        race: (s as any).race || '인간',
        nation,
        job: JobType.STUDENT,
        level: lv,
        currentExp: 0,
        maxExp: lv * 100,
        personality: '성실함',
        appearance: '레귤러스 교복',
        visualUrl: (s as any).visualUrl,
        rpgSpriteKey: (s as any).rpgSpriteKey,
        stats: st,
        affection: s.affection || 0,
        combatStyle: ROLE_STYLE[role],
        battleRole: ROLE_INFO[role].battleRole,
        skills: ROLE_SKILLS[role].map(k => ({ ...k })),
        equipment: { weapon: null, body: null, accessory: null },
        classType: '학생',
        classTier: ClassTier.NONE,
        statPoints: 0,
        loyalty: 50,
        statusEffects: []
    } as unknown as Companion;
};

// ───────── 리더 작전 ─────────
export type ExamTactic = 'focus' | 'guard' | 'charge';
export const TACTIC_INFO: Record<ExamTactic, { label: string; emoji: string; desc: string; buff: string; val: number; goodWhen: string }> = {
    focus: { label: '집중 공격', emoji: '🎯', desc: '전원 공격력 +15% (3턴)', buff: 'STR +15%, INT +15%', val: 15, goodWhen: '적이 적고 단단할 때 (정예·보스)' },
    guard: { label: '방어 진형', emoji: '🛡', desc: '전원 방어력 +25% (3턴)', buff: 'DEF +25%', val: 25, goodWhen: '적이 많거나 아군이 다쳤을 때' },
    charge: { label: '돌격', emoji: '⚔', desc: '전원 민첩 +25% (3턴, 먼저 움직이고 더 멀리 이동)', buff: 'AGI +25%', val: 25, goodWhen: '아군이 건강하고 적이 흩어져 있을 때' }
};

/** 웨이브 상황에 맞는 작전 (NPC 리더가 고르는 것 · 플레이어 리더 팀워크 판정 기준) */
export const recommendedTactic = (wave: { count: number; hasElite: boolean }, partyHpRatio: number): ExamTactic =>
    partyHpRatio < 0.6 || wave.count >= 5 ? 'guard' : wave.hasElite ? 'focus' : 'charge';

/** 작전 버프를 시험용 엔티티에 건다 (원본은 건드리지 않음) */
export const withTactic = <T extends { statusEffects?: any[]; name?: string }>(entity: T, tactic: ExamTactic | null): T => {
    const copy: any = { ...entity, statusEffects: (entity.statusEffects || []).filter((e: any) => !String(e.name).startsWith('작전:')) };
    if (tactic) {
        const t = TACTIC_INFO[tactic];
        applyBuffWithDiminishingPriority(copy, `작전: ${t.label}`, t.buff, 3, t.val, { icon: 'Flag' });
    }
    return copy;
};

// ───────── 시험용 마물 ─────────
const monsterPool = (nation: string, city: string, band: string) => {
    const theme = NATION_THEMES[city] || NATION_THEMES[nation] || NATION_THEMES['default'];
    const list = getMonsterPoolForBand(theme, band).map((e: any) => (typeof e === 'string' ? e : e.name));
    return list.length ? list : ['훈련용 마물'];
};

const namedEnemy = (level: number, name: string, prefix: string, hpMult = 1): Enemy => {
    const e = generateProceduralEnemy(Math.max(1, level));
    const info = getMonsterInfo(name);
    e.name = `${prefix}${info.name || name}`;
    if (info.visualUrl) e.visualUrl = info.visualUrl;
    if (hpMult !== 1) { e.maxHp = Math.round(e.maxHp * hpMult); e.hp = e.maxHp; }
    e.id = `exam_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    return e;
};

export type ExamFoeKind = 'normal' | 'elite' | 'boss';
/** boost: 레벨 배율 가산 (팀 전투 수행평가는 0.1) */
export const makeExamEnemies = (char: Character, kind: ExamFoeKind, stage = 0, boost = 0): Enemy[] => {
    const lv = Math.max(1, char.level || 1);
    const nation = char.currentLocation?.nation || '대한민국';
    const city = char.currentLocation?.city || '서울';
    const pick = (band: string) => { const p = monsterPool(nation, city, band); return p[Math.floor(Math.random() * p.length)]; };
    const out: Enemy[] = [];
    if (kind === 'boss') {
        out.push(namedEnemy(Math.round(lv * (0.8 + boost)), pick('intermediate'), '[시험 보스] ', 4));
        out.push(namedEnemy(Math.round(lv * (0.55 + boost)), pick('lower'), '[호위] '));
        out.push(namedEnemy(Math.round(lv * (0.55 + boost)), pick('lower'), '[호위] '));
    } else if (kind === 'elite') {
        out.push(namedEnemy(Math.round(lv * (0.7 + boost)), pick('intermediate'), '[정예] ', 2.2));
        out.push(namedEnemy(Math.round(lv * (0.5 + boost)), pick('beginner'), ''));
    } else {
        const n = 2 + Math.min(2, stage) + (Math.random() < 0.4 ? 1 : 0);
        for (let i = 0; i < n; i++) out.push(namedEnemy(Math.round(lv * (0.5 + boost + stage * 0.04)), pick(stage >= 1 ? 'lower' : 'beginner'), ''));
    }
    const counts: Record<string, number> = {};
    return out.map(e => {
        counts[e.name] = (counts[e.name] || 0) + 1;
        return counts[e.name] > 1 ? { ...e, name: `${e.name} ${String.fromCharCode(64 + counts[e.name])}` } : e;
    });
};
