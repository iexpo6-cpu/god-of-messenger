/**
 * 길잡이 엔딩 — 신계의 길 계승 시련 (4단계, docs/GUIDE_DESIGN.md)
 *
 * - 계승 시련: 엘라의 신뢰(친밀도 50)를 얻은 신의 사자가 도전. 엘라는 반역전(전력 3배)이 아닌
 *   본래의 절대신 보스 스탯으로 시험한다. 이기면 엘라가 스스로 자리를 넘긴다(계승 엔딩).
 * - 찬탈 엔딩은 기존 god_rebellion 승리(isGodDefeated)로 guideService가 기록한다.
 */
import { Character, Enemy } from '../types';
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
