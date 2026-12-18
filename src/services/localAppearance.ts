/**
 * 캐릭터 외형·아이템 그림(imageUrl) 중 게임에 함께 담은 것. public/assets/visuals/characters/<그림 id>.webp
 * 세이브와 데이터에는 원래 imageUrl 을 그대로 두고, 화면에 불러올 때만 담아 둔 파일로 바꾼다.
 * 목록에 없는 주소는 그대로 인터넷에서 불러온다
 */
import { APPEARANCE_IDS } from './appearanceList';
import { ITEM_IMAGE_IDS } from './itemImageList';

const LOCAL = new Set(APPEARANCE_IDS);
const LOCAL_ITEMS = new Set(ITEM_IMAGE_IDS);

/** i.ibb.co/<id>/파일 → 담아 둔 그림 주소 (없으면 undefined) */
export const localAppearanceUrl = (imageUrl: string): string | undefined => {
    const id = imageUrl.match(/^https?:\/\/i\.ibb\.co\/([^\/]+)\//)?.[1];
    if (!id) return undefined;
    const base = (import.meta as any).env?.BASE_URL || './';
    if (LOCAL.has(id)) return `${base}assets/visuals/characters/${id}.webp`;
    // 아이템 그림도 담아 둔 파일로 (같은 id 는 외형이 우선)
    if (LOCAL_ITEMS.has(id)) return `${base}assets/visuals/items/${id}.webp`;
    return undefined;
};
