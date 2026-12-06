/**
 * 길잡이 엔딩 — 신계의 길 계승 시련(4단계) / 마계의 길 충성·배신(5단계), docs/GUIDE_DESIGN.md
 *
 * - 계승 시련: 엘라의 신뢰(친밀도 50)를 얻은 신의 사자가 도전. 엘라는 반역전(전력 3배)이 아닌
 *   본래의 절대신 보스 스탯으로 시험한다. 이기면 엘라가 스스로 자리를 넘긴다(계승 엔딩).
 * - 찬탈 엔딩은 기존 god_rebellion 승리(isGodDefeated)로 guideService가 기록한다.
 */
import { Character, ClassTier, Enemy, GuideState, JobType } from '../types';
import { generateBossMonster } from '../bossMonsters';
import { SEASONAL_BOSSES } from '../mythicbossmonsters';
import { isMessengerJob } from '../messengerofgodvisual';
import { SUCCESSION_TRUST_REQUIRED, commitGuidePath } from './guideService';

export const SUCCESSION_TRIAL_TYPE = 'ella_succession_trial' as const;
export const SUCCESSION_TRIAL_ENEMY_PREFIX = '[계승 시련]';
/** 계승 엔딩 능력치 보너스 — 기존 찬탈 엔딩(+10만)과 같게 맞춘다 */
export const SUCCESSION_STAT_BONUS = 100000;

export interface SuccessionTrialStatus {
  available: boolean;
  /** 도전 불가 이유 (가능하면 빈 배열) */
  reasons: string[];
  /** 신계의 길이 아니거나 이미 결말을 본 경우 — 카드 자체를 숨긴다 */
  hidden: boolean;
}

export const getSuccessionTrialStatus = (char: Character): SuccessionTrialStatus => {
  const guide = char.guide;
  if (guide?.path === 'dark') return { available: false, reasons: [], hidden: true };
  if (guide?.ending || char.isGodDefeated) return { available: false, reasons: [], hidden: true };
  const reasons: string[] = [];
  if (!isMessengerJob(char.job)) reasons.push('신의 사자로 임명되어야 합니다.');
  const trust = char.divineRelations?.god?.affection || 0;
  if (trust < SUCCESSION_TRUST_REQUIRED) reasons.push(`엘라의 친밀도 ${SUCCESSION_TRUST_REQUIRED} 이상이 필요합니다. (현재 ${trust})`);
  return { available: reasons.length === 0, reasons, hidden: false };
};

/** 시련의 엘라: 반역전과 달리 강화 배율 없이 본래 절대신 보스 그대로 */
export const generateSuccessionTrialEnemies = (): Enemy[] => {
  const ella = generateBossMonster('신계', '신의 거처', 1);
  const data = SEASONAL_BOSSES['신'];
  ella.name = `${SUCCESSION_TRIAL_ENEMY_PREFIX} 절대신 엘라`;
  ella.description = '자리를 이을 자를 시험하는 절대신 엘라. 죽이려는 것이 아니라, 끝까지 버틸 수 있는지를 본다.';
  ella.isBoss = true;
  if (data) {
    ella.skills = data.skills || ella.skills;
    ella.visualUrl = data.visualUrl || ella.visualUrl;
  }
  // 시련이므로 전리품은 없다 (보상은 엔딩)
  (ella as any).detailedLoot = undefined;
  ella.dropTable = [];
  return [ella];
};

// ───────────────────────── 마계의 길 (5단계) ─────────────────────────
//
// - 천마 대전(magye_god_slaying)에서 엘라를 쓰러뜨려도, 마계의 길에서는 곧장 마신이 되지 않는다.
//   임페리얼이 플레이어를 불러 선택을 묻는다: 충성(대장군, 지금 직위 유지) / 배신(임페리얼 결전).
// - 임페리얼 결전은 기존 하극상(magye_rebellion)과 달리 지면 추방되지 않고 다시 도전할 수 있다.
// - 이미 마신인 상태로 엘라를 쓰러뜨린 세이브는 guideService가 배신 엔딩으로 기록한다.

export const IMPERIAL_BATTLE_TYPE = 'imperial_final_battle' as const;
export const IMPERIAL_BATTLE_ENEMY_PREFIX = '[결전]';

/** 천마 대전 승리 시 마신 등극을 임페리얼의 선택으로 미룰지 (마계의 길 + 결말 전 + 아직 마신 아님) */
export const shouldDeferDemonGodToImperial = (char: Character): boolean =>
  char.guide?.path === 'dark' && !char.guide.ending && char.job !== JobType.DEMON_GOD;

/** 마계 성전 정벌 승리 기록 (목표 판정용) */
export const withMagyeTempleConquered = (guide?: GuideState): GuideState | undefined =>
  guide && !guide.magyeTempleConquered ? { ...guide, magyeTempleConquered: true } : guide;

export interface ImperialChoiceStatus {
  /** 엘라를 쓰러뜨려 지금 답할 수 있음 */
  available: boolean;
  /** 마계의 길이 아니거나 이미 결말을 봄 */
  hidden: boolean;
}

export const getImperialChoiceStatus = (char: Character): ImperialChoiceStatus => {
  const guide = char.guide;
  if (guide?.path !== 'dark' || guide.ending) return { available: false, hidden: true };
  return { available: !!char.isGodDefeated, hidden: false };
};

/** 결전의 임페리얼: 기존 하극상과 같은 마신 보스, 전리품 없음 */
export const generateImperialBattleEnemies = (): Enemy[] => {
  const boss = generateBossMonster('임페리얼 제국', '임페리얼', 12);
  boss.name = `${IMPERIAL_BATTLE_ENEMY_PREFIX} 마신 임페리얼`;
  boss.description = '엘라가 사라진 세계의 유일한 신좌를 두고, 자신이 키운 장수와 마주 선 마신 임페리얼.';
  boss.isBoss = true;
  (boss as any).detailedLoot = undefined;
  boss.dropTable = [];
  return [boss];
};

const addEndingMemory = (char: Character, text: string) =>
  [...(char.memories || []), `[${char.currentDate || ''}] ${text}`];

/** 충성 엔딩 능력치 보너스 — 계승 엔딩과 같게 맞춘다 */
export const LOYAL_STAT_BONUS = SUCCESSION_STAT_BONUS;

const addAllStats = (stats: Character['stats'], b: number): Character['stats'] => {
  const s = { ...stats };
  s.str += b; s.int += b; s.wis += b; s.def += b; s.agi += b; s.ctrl += b;
  s.maxHp += b * 10; s.maxMp += b * 10;
  s.hp = s.maxHp; s.mp = s.maxMp;
  return s;
};

/** 충성 엔딩: 지금 직위 그대로, 마계의 대장군으로 기록 + 능력치 보너스 */
export const applyLoyalEnding = (char: Character): Character => {
  const withPath = commitGuidePath(char, 'dark');
  return {
    ...withPath,
    stats: addAllStats(withPath.stats, LOYAL_STAT_BONUS),
    memories: addEndingMemory(withPath, '천마 대전에서 절대신 엘라를 쓰러뜨리고, 마신 임페리얼에게 충성을 맹세해 마계의 대장군이 됨.'),
    guide: { ...withPath.guide!, ending: 'loyal' },
  };
};

/** 배신 엔딩: 임페리얼을 쓰러뜨리고 유일신(마신)으로 등극 */
export const applyBetrayalEnding = (char: Character): Character => {
  const withPath = commitGuidePath(char, 'dark');
  return {
    ...withPath,
    job: JobType.DEMON_GOD,
    classTier: ClassTier.FINAL,
    memories: addEndingMemory(withPath, '절대신 엘라에 이어 마신 임페리얼마저 쓰러뜨리고, 세계의 유일신이 됨.'),
    guide: { ...withPath.guide!, ending: 'betrayal' },
  };
};

/** 계승 엔딩 적용: 결말 기록 + 신으로 승격 */
export const applySuccessionEnding = (char: Character): Character => {
  const withPath = commitGuidePath(char, 'light');
  const stats = { ...withPath.stats };
  const b = SUCCESSION_STAT_BONUS;
  stats.str += b; stats.int += b; stats.wis += b; stats.def += b; stats.agi += b; stats.ctrl += b;
  stats.maxHp += b * 10; stats.maxMp += b * 10;
  stats.hp = stats.maxHp; stats.mp = stats.maxMp;
  const memories = [...(withPath.memories || []), `[${withPath.currentDate || ''}] 절대신 엘라의 계승 시련을 이겨 내고, 엘라로부터 신좌를 이어받음.`];
  return {
    ...withPath,
    stats,
    memories,
    divineRelations: {
      god: { affection: 100, status: '계승' },
      temples: { ...(withPath.divineRelations?.temples || {}) },
    },
    guide: { ...withPath.guide!, ending: 'succession' },
  };
};
