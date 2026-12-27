/** 제작소와 대장장이 의뢰 창이 함께 쓰는 제작 숙련도 */
import { BlacksmithRank, Character, Companion } from '../types';

/** 대장장이의 등급과 숙련도를 제작 레벨로 바꾼 값 */
export const smithLevelOf = (smith?: Companion | null): number => {
    if (!smith) return 1;
    const rank = smith.blacksmithRank || BlacksmithRank.BEGINNER;
    const mastery = smith.blacksmithMastery || 0;
    if (rank === BlacksmithRank.GRANDMASTER) return 100 + Math.min(50, Math.floor(mastery / 1000));
    if (rank === BlacksmithRank.MASTER) return 80 + Math.min(19, Math.floor((mastery / 50000) * 19));
    if (rank === BlacksmithRank.ADVANCED) return 50 + Math.min(29, Math.floor((mastery / 5000) * 29));
    if (rank === BlacksmithRank.INTERMEDIATE) return 20 + Math.min(29, Math.floor((mastery / 1000) * 29));
    return 1 + Math.min(18, Math.floor((mastery / 50) * 18));
};

/** 옵션과 능력치에 쓰는 숙련도: 플레이어 제작 레벨과 대장장이 레벨 중 높은 쪽 */
export const craftLevel = (character: Character, smith?: Companion | null): number =>
    Math.max(character.professions?.crafting?.level || 1, smithLevelOf(smith));
