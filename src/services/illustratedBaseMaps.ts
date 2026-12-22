import { CityCultureKey } from './cityAssetManifest';

export interface IllustratedBaseMapDef {
    key: string;
    image: string;
    fallbackImage?: string;
    /** 그림에서 따로 만든 가림(물체 모양 마스크 + 밑단 깊이 지도). 이 그림(key)에만 해당 */
    occ?: { image: string; occluderMask: string; depthMap: string };
}

/** 가림 마스크가 만들어진 기지 그림 (assets/visuals/base_maps/occ/base_<key>.png 와 _depth.png) */
export const BASE_OCC_KEYS: ReadonlySet<string> = new Set<string>([
    'africa', 'central_asia', 'china', 'eastern_europe', 'europe', 'japan', 'korea', 'magye', 'middle_east', 'northern_europe', 'shingye', 'shingye_abyss', 'shingye_earth', 'shingye_flame', 'shingye_flora', 'shingye_ice', 'shingye_light', 'shingye_moon', 'shingye_ocean', 'shingye_steel', 'shingye_sun', 'shingye_thunder', 'shingye_void', 'shingye_wind', 'south_asia', 'southeast_asia', 'southern_europe'
]);

const getPublicUrl = (relPath: string): string => {
    const base = ((import.meta as any).env?.BASE_URL as string | undefined) || './';
    const clean = relPath.replace(/^\/+/, '');
    return `${base.endsWith('/') ? base : `${base}/`}${clean}`;
};

const makeDef = (key: string, fallbackKey?: string): IllustratedBaseMapDef => ({
    key,
    image: `assets/visuals/base_maps/base_${key}.jpg`,
    occ: BASE_OCC_KEYS.has(key)
        ? { image: `assets/visuals/base_maps/base_${key}.jpg`, occluderMask: `assets/visuals/base_maps/occ/base_${key}.png`, depthMap: `assets/visuals/base_maps/occ/base_${key}_depth.png` }
        : undefined,
    fallbackImage: fallbackKey ? `assets/visuals/base_maps/base_${fallbackKey}.jpg` : undefined,
});

/**
 * 기지 위치의 문화권(CityCultureKey)에 맞는 2.5D 영지 일러스트 정의를 반환합니다.
 * - 아시아 세분화: korea, japan, china, southeast_asia, south_asia, central_asia, middle_east
 * - 신계 도시별: shingye (신의 거처) + shingye_sun ~ shingye_void (13성전)
 * - 이미지 파일이 아직 배치되지 않은 경우 상위 권역 fallbackImage 또는 타일 반복으로 폴백됩니다.
 */
export const findIllustratedBaseMap = (cultureKey: CityCultureKey): IllustratedBaseMapDef => {
    // 신계 각 도시별 매핑 (shingye 및 shingye_*)
    if (cultureKey === 'shingye') {
        return makeDef('shingye');
    }
    if (cultureKey.startsWith('shingye_')) {
        return makeDef(cultureKey, 'shingye');
    }

    // 마계 / 심연
    if (cultureKey === 'magye' || cultureKey === 'abyssalon' || cultureKey.startsWith('magye_')) {
        return makeDef('magye');
    }

    // 유럽 세분화 및 북미(서유럽)·오세아니아(서유럽)·남미(남유럽)
    switch (cultureKey) {
        case 'southern_europe':
        case 'south_america':
            return makeDef('southern_europe', 'europe');
        case 'northern_europe':
            return makeDef('northern_europe', 'europe');
        case 'eastern_europe':
            return makeDef('eastern_europe', 'europe');
        case 'europe':
        case 'north_america':
        case 'oceania':
            return makeDef('europe');
    }

    // 아프리카 공용 (세분화 없이 통일)
    if (
        cultureKey === 'north_africa' ||
        cultureKey === 'west_africa' ||
        cultureKey === 'south_africa' ||
        cultureKey === 'africa'
    ) {
        return makeDef('africa', 'europe');
    }

    // 아시아 세분화 문화권
    switch (cultureKey) {
        case 'korea':
        case 'japan':
        case 'china':
            return makeDef(cultureKey, 'east_asia');
        case 'asia':
            return makeDef('east_asia');
        case 'southeast_asia':
        case 'south_asia':
        case 'central_asia':
        case 'middle_east':
            return makeDef(cultureKey, 'east_asia');
        default:
            return makeDef('europe');
    }
};

export const getIllustratedBaseUrl = (def: IllustratedBaseMapDef): string => getPublicUrl(def.image);
export const getIllustratedBaseFallbackUrl = (def: IllustratedBaseMapDef): string | undefined =>
    def.fallbackImage ? getPublicUrl(def.fallbackImage) : undefined;
