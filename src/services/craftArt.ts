/**
 * 제작 장비·소모품 그림 (public/assets/visuals/items/craft).
 * 아이템 그림 함수가 불러 쓰므로 게임 데이터를 가져오지 않는다.
 */
import { ItemRarity } from '../types';

/** 순서가 파일 번호다. craftMaterials.ts 의 세부 종류 표와 같은 순서 */
const GEAR: Record<'w' | 's' | 'a' | 'c', string[]> = {
    w: ['대검', '단검', '쌍검', '소검', '도', '레이피어', '카타나', '장창', '폴암', '언월도', '랜스', '철퇴', '해머', '메이스', '몽둥이', '쌍도끼', '토마호크', '할버드', '너클', '클로', '권투글러브', '건틀릿', '롱보우', '숏보우', '석궁', '표창', '수리검', '투창', '다트', '부메랑', '권총', '소총', '샷건', '기관총', '대포', '로켓런처', '핸드캐넌', '지팡이', '완드', '마법서', '마법책', '레일건', '플라즈마', '광선검'],
    s: ['방패', '보주', '오브', '수정구', '부적', '토템', '보조검', '단도'],
    a: ['헬멧', '모자', '투구', '서클릿', '갑옷', '로브', '가죽옷', '천옷', '옷', '장갑', '건틀릿', '부츠', '신발'],
    c: ['반지', '목걸이', '허리띠', '귀걸이']
};

const base = () => (((import.meta as any).env?.BASE_URL as string) || '/').replace(/\/?$/, '/');
const art = (file: string) => `${base()}assets/visuals/items/craft/${file}.webp`;

const GEAR_TYPES: Record<string, 'w' | 's' | 'a' | 'c'> = {
    Weapon: 'w', SubWeapon: 's', Accessory: 'c', Head: 'a', Body: 'a', Hand: 'a', Feet: 'a', Feets: 'a', Armor: 'a'
};

/** 전용 그림이 없는 장비: 이름이나 설명에 드러난 세부 종류의 그림. 모르면 undefined */
export const craftGearArt = (item: { type?: string; name?: string; description?: string; rarity?: ItemRarity | string }): string | undefined => {
    const group = GEAR_TYPES[item.type || ''];
    if (!group) return undefined;
    const list = GEAR[group];
    const made = /제작된 ([^.\s]+)/.exec(item.description || '')?.[1];
    const name = item.name || '';
    const found = (made && list.includes(made) ? made : undefined) || [...list].sort((a, b) => b.length - a.length).find(key =>
        key.length > 1 ? name.includes(key) : new RegExp(`(^|\\s)${key}($|\\s)`).test(name));
    if (!found) return undefined;
    const tier = item.rarity === ItemRarity.MYTHTIC ? 3 : item.rarity === ItemRarity.LEGENDARY || item.rarity === ItemRarity.UNIQUE ? 2 : 1;
    return art(`${group}${String(list.indexOf(found)).padStart(2, '0')}_${tier}`);
};

const POTION: Record<string, string> = { HP: 'hp', MP: 'mp', FATIGUE: 'fatigue', BUFF: 'buff', CURE: 'cure', MIX: 'mix', SCROLL: 'scroll', SPECIAL_SCROLL: 'scroll', NET: 'net' };

/** 조제한 포션·주문서·그물의 그림 */
export const craftPotionArt = (category: string, rarity: ItemRarity | string): string | undefined => {
    const key = POTION[category];
    if (!key) return undefined;
    const tier = rarity === ItemRarity.MYTHTIC ? 6 : rarity === ItemRarity.LEGENDARY ? 5 : rarity === ItemRarity.UNIQUE ? 4 : rarity === ItemRarity.EPIC ? 3 : rarity === ItemRarity.RARE ? 2 : 1;
    return art(`p_${key}_${tier}`);
};
