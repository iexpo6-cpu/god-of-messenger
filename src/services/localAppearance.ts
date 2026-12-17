/**
 * 캐릭터 외형 그림(imageUrl) 중 게임에 함께 담은 것. public/assets/visuals/characters/<그림 id>.webp
 * 세이브와 데이터에는 원래 imageUrl 을 그대로 두고, 화면에 불러올 때만 담아 둔 파일로 바꾼다.
 * 목록에 없는 주소는 그대로 인터넷에서 불러온다
 */
import { APPEARANCE_IDS } from './appearanceList';

const LOCAL = new Set(APPEARANCE_IDS);

/** i.ibb.co/<id>/파일 → 담아 둔 그림 주소 (없으면 undefined) */
export const localAppearanceUrl = (imageUrl: string): string | undefined => {
    const id = imageUrl.match(/^https?:\/\/i\.ibb\.co\/([^\/]+)\//)?.[1];
    if (!id || !LOCAL.has(id)) return undefined;
    const base = (import.meta as any).env?.BASE_URL || './';
    return `${base}assets/visuals/characters/${id}.webp`;
};
