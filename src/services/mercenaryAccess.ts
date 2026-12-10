/**
 * 용병 길드 이용 자격
 *  - 플레이어나 동료(파티·대기, 사망 제외) 중 직업이 용병인 사람이 있어야 길드 기능을 쓸 수 있다
 *  - 길드 캔버스와 길드 창(도시·기지 메뉴)이 같은 판정을 쓴다
 */
import { Character, JobType, MercenaryRank } from '../types';

export const hasMercenaryInParty = (char: Character): boolean =>
    char.job === JobType.MERCENARY ||
    [...(char.companions || []), ...(char.inactiveCompanions || [])].some(c => c && c.job === JobType.MERCENARY && !c.isDead);

/** 처음 쓰는 길드 장부 (F급, 명성 0) */
export const createGuildLedger = (char: Character, city: string): NonNullable<Character['mercenaryData']> => ({
    rank: MercenaryRank.F,
    registeredDate: char.currentDate || '2000-01-01',
    completedQuests: 0,
    reputation: 0,
    guildId: city,
    isGroupLeader: false,
    activeQuests: [],
    availableQuests: []
});
