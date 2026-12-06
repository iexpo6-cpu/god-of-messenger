/**
 * 숙소(주택) 실내 꾸미기용 가구·바닥 목록.
 * 그림은 public/assets/visuals/city_tiles/interior_props/ 에 이미 있는 것만 쓴다.
 */
import { HouseInteriorItem, HouseInteriorLayout } from '../types';

export interface HouseFurnitureDef {
    key: string;
    label: string;
    /** interior_props 그림 이름 */
    sprite: string;
    w: number;
    h: number;
    solid: boolean;
    /** 침대: 거주자가 밤에 잠드는 자리 */
    isBed?: boolean;
    /** 거주자가 곁에서 쉬며 띄우는 말풍선 */
    bubble?: string;
    category: '침실' | '거실' | '주방·욕실' | '장식';
}

export const HOUSE_FURNITURE: HouseFurnitureDef[] = [
    { key: 'house_bed_single', label: '싱글 침대', sprite: 'house_bed_single', w: 1, h: 1, solid: true, isBed: true, category: '침실' },
    { key: 'house_bed_bunk', label: '2층 침대', sprite: 'house_bed_bunk', w: 1, h: 1, solid: true, isBed: true, category: '침실' },
    { key: 'house_bed_king', label: '킹 침대', sprite: 'house_bed_king', w: 1, h: 1, solid: true, isBed: true, category: '침실' },
    { key: 'house_wardrobe', label: '옷장', sprite: 'house_wardrobe', w: 1, h: 1, solid: true, bubble: '👔 옷 정리하는 중', category: '침실' },
    { key: 'house_sofa', label: '소파', sprite: 'house_sofa', w: 2, h: 1, solid: true, bubble: '🛋️ 소파에서 느긋하게 휴식 중', category: '거실' },
    { key: 'house_tea_table', label: '티테이블', sprite: 'house_tea_table', w: 1, h: 1, solid: true, bubble: '🍵 따뜻한 차 마시는 중', category: '거실' },
    { key: 'house_dining_table', label: '식탁', sprite: 'house_dining_table', w: 2, h: 1, solid: true, bubble: '🍽️ 식탁에서 담소 중', category: '거실' },
    { key: 'house_fireplace', label: '벽난로', sprite: 'house_fireplace', w: 2, h: 1, solid: true, bubble: '🔥 벽난로 앞에서 몸 녹이는 중', category: '거실' },
    { key: 'house_rug', label: '카펫', sprite: 'house_rug', w: 3, h: 2, solid: false, category: '거실' },
    { key: 'house_kitchen_counter', label: '주방 조리대', sprite: 'house_kitchen_counter', w: 2, h: 1, solid: true, bubble: '🍳 간단한 야식 준비 중', category: '주방·욕실' },
    { key: 'house_bathtub', label: '욕조', sprite: 'house_bathtub', w: 2, h: 1, solid: true, bubble: '🛁 따뜻한 물로 피로 푸는 중', category: '주방·욕실' },
    { key: 'house_potted_plant', label: '화분', sprite: 'house_potted_plant', w: 1, h: 1, solid: true, bubble: '🪴 화분 돌보는 중', category: '장식' },
    { key: 'bookshelf', label: '책장', sprite: 'bookshelf', w: 1, h: 1, solid: true, bubble: '📚 책 읽는 중', category: '장식' },
    { key: 'music_box', label: '오르골', sprite: 'music_box', w: 1, h: 1, solid: true, bubble: '🎵 오르골 소리 듣는 중', category: '장식' },
    { key: 'globe', label: '지구본', sprite: 'globe', w: 1, h: 1, solid: true, category: '장식' },
    { key: 'lantern_post', label: '등불', sprite: 'lantern_post', w: 1, h: 1, solid: true, category: '장식' },
    { key: 'element_pillar', label: '샹들리에 기둥', sprite: 'element_pillar', w: 1, h: 1, solid: true, category: '장식' },
    { key: 'treasure_chest', label: '보물함', sprite: 'treasure_chest', w: 1, h: 1, solid: true, category: '장식' },
    { key: 'crate', label: '나무 상자', sprite: 'crate', w: 1, h: 1, solid: true, category: '장식' },
];

export const HOUSE_FURNITURE_MAP: Record<string, HouseFurnitureDef> = Object.fromEntries(HOUSE_FURNITURE.map(f => [f.key, f]));

export interface HouseFloorDef {
    key: string;
    label: string;
    /** interior_props 그림 이름 */
    sprite: string;
}

export const HOUSE_FLOORS: HouseFloorDef[] = [
    { key: 'wood', label: '나무 마루', sprite: 'interior_tile_wood' },
    { key: 'marble', label: '대리석', sprite: 'interior_tile_marble' },
    { key: 'slate', label: '슬레이트', sprite: 'interior_tile_slate' },
    { key: 'cobble', label: '자갈 돌바닥', sprite: 'interior_tile_cobble' },
    { key: 'crimson_carpet', label: '진홍 카펫', sprite: 'interior_tile_crimson_carpet' },
    { key: 'starry_carpet', label: '별빛 카펫', sprite: 'interior_tile_starry_carpet' },
];

export const HOUSE_FLOOR_MAP: Record<string, HouseFloorDef> = Object.fromEntries(HOUSE_FLOORS.map(f => [f.key, f]));

let uidSeq = 0;
export const newInteriorItemUid = () => `hi_${Date.now().toString(36)}_${(uidSeq++).toString(36)}`;

/** 지금 보이는 기본 배치(엔진이 만든 소품)를 꾸미기 시작점으로 옮긴다 */
export const layoutFromProps = (
    props: { tileX: number; tileY: number; spriteKey?: string; kind: string; id: string }[]
): HouseInteriorLayout => {
    const items: HouseInteriorItem[] = [];
    props.forEach(p => {
        const key = p.spriteKey && HOUSE_FURNITURE_MAP[p.spriteKey] ? p.spriteKey : HOUSE_FURNITURE_MAP[p.kind] ? p.kind : null;
        if (!key || p.id.startsWith('station_')) return;
        items.push({ uid: newInteriorItemUid(), key, x: p.tileX, y: p.tileY });
    });
    return { items };
};
