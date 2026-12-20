import type { AtlasNode } from '../components/map/WorldAtlasCanvas';

const getAtlasFileUrl = (file: string): string => {
    const base = (((import.meta as any).env?.BASE_URL as string) || '/').replace(/\/?$/, '/');
    return `${base}assets/visuals/atlas_maps/${file}`;
};

const CONTINENT_FILE_MAP: Record<string, string> = {
    '아시아': 'continent_asia.jpg',
    '유럽': 'continent_europe.jpg',
    '북아메리카': 'continent_north_america.jpg',
    '남아메리카': 'continent_south_america.jpg',
    '아프리카': 'continent_africa.jpg',
    '오세아니아': 'continent_oceania.jpg',
    '신계': 'continent_shingye.jpg',
    '마계': 'continent_magye.jpg',
    '이종족': 'continent_demihuman.jpg',
    '실바나르': 'continent_demihuman.jpg',
    '페랄디아': 'continent_demihuman.jpg',
    '아비살론': 'continent_demihuman.jpg',
};

const NATION_FILE_MAP: Record<string, string> = {
    // 아시아 (16)
    '대한민국': 'nation_korea.jpg',
    '북한': 'nation_north_korea.jpg',
    '일본': 'nation_japan.jpg',
    '중국': 'nation_china.jpg',
    '인도': 'nation_india.jpg',
    '태국': 'nation_thailand.jpg',
    '베트남': 'nation_vietnam.jpg',
    '필리핀': 'nation_philippines.jpg',
    '몽골': 'nation_mongolia.jpg',
    '인도네시아': 'nation_indonesia.jpg',
    '말레이시아': 'nation_malaysia.jpg',
    '싱가포르': 'nation_singapore.jpg',
    '사우디아라비아': 'nation_saudi.jpg',
    'UAE': 'nation_uae.jpg',
    '이스라엘': 'nation_israel.jpg',
    '이란': 'nation_iran.jpg',
    // 유럽 (24)
    '영국': 'nation_uk.jpg',
    '프랑스': 'nation_france.jpg',
    '독일': 'nation_germany.jpg',
    '이탈리아': 'nation_italy.jpg',
    '러시아': 'nation_russia.jpg',
    '스페인': 'nation_spain.jpg',
    '스웨덴': 'nation_sweden.jpg',
    '노르웨이': 'nation_norway.jpg',
    '덴마크': 'nation_denmark.jpg',
    '핀란드': 'nation_finland.jpg',
    '폴란드': 'nation_poland.jpg',
    '우크라이나': 'nation_ukraine.jpg',
    '네덜란드': 'nation_netherlands.jpg',
    '벨기에': 'nation_belgium.jpg',
    '스위스': 'nation_switzerland.jpg',
    '오스트리아': 'nation_austria.jpg',
    '포르투갈': 'nation_portugal.jpg',
    '그리스': 'nation_greece.jpg',
    '아일랜드': 'nation_ireland.jpg',
    '헝가리': 'nation_hungary.jpg',
    '체코': 'nation_czech.jpg',
    '루마니아': 'nation_romania.jpg',
    '터키': 'nation_turkey.jpg',
    '스코틀랜드': 'nation_scotland.jpg',
    // 북미·남미·오세아니아·아프리카 (12)
    '미국': 'nation_usa.jpg',
    '캐나다': 'nation_canada.jpg',
    '멕시코': 'nation_mexico.jpg',
    '브라질': 'nation_brazil.jpg',
    '아르헨티나': 'nation_argentina.jpg',
    '호주': 'nation_australia.jpg',
    '뉴질랜드': 'nation_new_zealand.jpg',
    '이집트': 'nation_egypt.jpg',
    '남아공': 'nation_south_africa.jpg',
    '나이지리아': 'nation_nigeria.jpg',
    '케냐': 'nation_kenya.jpg',
    '모로코': 'nation_morocco.jpg',
    // 신계·마계·이종족 (8)
    '임페리얼 제국': 'nation_imperial_empire.jpg',
    '신의 성소': 'nation_divine_sanctuary.jpg',
    '양의 기운의 성전': 'nation_yang_temple.jpg',
    '음의 기운의 성전': 'nation_yin_temple.jpg',
    '무의 궁': 'nation_void_palace.jpg',
    '미르탈 숲연합': 'nation_mirtal_forest.jpg',
    '레오니스 투기국': 'nation_leonis_arena.jpg',
    '네크로디움 제국': 'nation_necrodium_empire.jpg',
};

/**
 * 실제 생성된 world_mortal.jpg 및 각 대륙 일러스트 지형에 맞춘 보정 좌표 (0..100%)
 */
const WORLD_MORTAL_PIN_POS: Record<string, [number, number]> = {
    '북아메리카': [18, 36],
    '남아메리카': [29, 66],
    '유럽': [54, 28],
    '아프리카': [54, 54],
    '아시아': [75, 36],
    '오세아니아': [85, 74],
};

const CONTINENT_PIN_POS: Record<string, Record<string, [number, number]>> = {
    '아시아': {
        '이스라엘': [14, 47],
        '사우디아라비아': [20, 56],
        'UAE': [26, 56],
        '이란': [28, 44],
        '인도': [38, 60],
        '몽골': [56, 22],
        '태국': [53, 57],
        '베트남': [59, 58],
        '말레이시아': [57, 73],
        '싱가포르': [59, 77],
        '인도네시아': [63, 88],
        '필리핀': [73, 66],
        '중국': [58, 42],
        '북한': [73, 33],
        '대한민국': [75, 38],
        '일본': [83, 36],
    },
    '유럽': {
        '아일랜드': [18, 30],
        '스코틀랜드': [25, 22],
        '영국': [27, 34],
        '포르투갈': [14, 78],
        '스페인': [20, 77],
        '프랑스': [30, 54],
        '벨기에': [35, 45],
        '네덜란드': [37, 39],
        '독일': [45, 42],
        '스위스': [41, 59],
        '이탈리아': [51, 71],
        '노르웨이': [41, 13],
        '스웨덴': [50, 14],
        '덴마크': [44, 27],
        '핀란드': [62, 11],
        '폴란드': [58, 39],
        '체코': [52, 47],
        '오스트리아': [53, 55],
        '헝가리': [60, 56],
        '루마니아': [69, 59],
        '우크라이나': [77, 45],
        '그리스': [69, 80],
        '터키': [86, 77],
        '러시아': [84, 25],
    },
    '북아메리카': {
        '캐나다': [46, 31],
        '미국': [47, 56],
        '멕시코': [43, 80],
    },
    '남아메리카': {
        '브라질': [58, 43],
        '아르헨티나': [45, 76],
    },
    '아프리카': {
        '모로코': [25, 13],
        '이집트': [59, 17],
        '나이지리아': [38, 43],
        '케냐': [64, 52],
        '남아공': [52, 87],
    },
    '오세아니아': {
        '호주': [34, 53],
        '뉴질랜드': [86, 77],
    },
    '신계': {
        '신의 성소': [50, 22],
        '음의 기운의 성전': [22, 52],
        '양의 기운의 성전': [78, 52],
        '무의 궁': [50, 82],
    },
};

const NATION_CITY_PIN_POS: Record<string, Record<string, [number, number]>> = {
    '양의 기운의 성전': {
        '태양의 사자의 성전': [50, 22],
        '화염의 사자의 성화': [24, 30],
        '광휘의 사자의 성소': [76, 30],
        '초화의 사자의 성초': [26, 70],
        '해수의 사자의 성수전': [50, 78],
        '전격의 사자의 성전': [76, 70],
    },
    '음의 기운의 성전': {
        '월광의 사자의 성': [50, 22],
        '질풍의 사자의 질풍전': [24, 30],
        '빙결의 사자의 빙궁': [76, 30],
        '강철의 사자의 강성': [26, 70],
        '지령의 사자의 궁궐': [50, 78],
        '암연의 사자의 심연': [76, 70],
    },
    '신의 성소': {
        '신의 거처': [50, 48],
    },
    '무의 궁': {
        '무의 궁궐': [50, 50],
    },
};

export interface AtlasBackdropResolution {
    url: string;
    isDedicatedFocusMap: boolean;
}

export const resolveAtlasBackdrop = (params: {
    realm: 'mortal' | 'divine';
    viewLevel: 'world' | 'continent' | 'nation';
    selectedRegion?: string | null;
    selectedNation?: string | null;
}): AtlasBackdropResolution => {
    const { realm, viewLevel, selectedRegion, selectedNation } = params;

    if (viewLevel === 'nation' && selectedNation) {
        const nationFile = NATION_FILE_MAP[selectedNation];
        if (nationFile) {
            return { url: getAtlasFileUrl(nationFile), isDedicatedFocusMap: true };
        }
    }

    if ((viewLevel === 'continent' || viewLevel === 'nation') && selectedRegion) {
        const contFile = CONTINENT_FILE_MAP[selectedRegion];
        if (contFile) {
            return {
                url: getAtlasFileUrl(contFile),
                isDedicatedFocusMap: viewLevel === 'continent',
            };
        }
    }

    if (realm === 'divine' && viewLevel === 'world') {
        return { url: getAtlasFileUrl('continent_shingye.jpg'), isDedicatedFocusMap: true };
    }

    return {
        url: getAtlasFileUrl('world_mortal.jpg'),
        isDedicatedFocusMap: false,
    };
};

/**
 * 실제 생성된 세계·대륙 일러스트 지형에 맞춘 보정 좌표를 우선 적용하고,
 * 국가 상세 뷰(도시 핀)에서는 24..76 영역으로 자동 정규화한다.
 */
export const normalizeAtlasNodesForView = <T extends AtlasNode>(
    nodes: T[],
    isDedicatedFocusMap: boolean,
    viewLevel: 'world' | 'continent' | 'nation',
    realm: 'mortal' | 'divine' = 'mortal',
    selectedRegion?: string | null,
    selectedNation?: string | null
): T[] => {
    if (nodes.length === 0) return nodes;

    if (viewLevel === 'world' && realm === 'mortal') {
        return nodes.map(n => {
            const p = WORLD_MORTAL_PIN_POS[n.name];
            return p ? { ...n, x: p[0], y: p[1] } : n;
        });
    }

    if (viewLevel === 'world' && realm === 'divine' && CONTINENT_PIN_POS['신계']) {
        const table = CONTINENT_PIN_POS['신계'];
        return nodes.map(n => {
            const p = table[n.name];
            return p ? { ...n, x: p[0], y: p[1] } : n;
        });
    }

    if (viewLevel === 'continent' && selectedRegion && CONTINENT_PIN_POS[selectedRegion]) {
        const table = CONTINENT_PIN_POS[selectedRegion];
        return nodes.map(n => {
            const p = table[n.name];
            return p ? { ...n, x: p[0], y: p[1] } : n;
        });
    }

    if (viewLevel === 'nation' && selectedNation && NATION_CITY_PIN_POS[selectedNation]) {
        const table = NATION_CITY_PIN_POS[selectedNation];
        return nodes.map(n => {
            const p = table[n.name];
            return p ? { ...n, x: p[0], y: p[1] } : n;
        });
    }

    if (!isDedicatedFocusMap || viewLevel === 'world') {
        return nodes;
    }

    if (nodes.length === 1) {
        return [{ ...nodes[0], x: 50, y: 50 }];
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const n of nodes) {
        if (n.x < minX) minX = n.x;
        if (n.x > maxX) maxX = n.x;
        if (n.y < minY) minY = n.y;
        if (n.y > maxY) maxY = n.y;
    }

    const spanX = maxX - minX;
    const spanY = maxY - minY;
    const pad = 24;
    const range = 100 - pad * 2;

    return nodes.map(n => ({
        ...n,
        x: spanX < 0.01 ? 50 : pad + ((n.x - minX) / spanX) * range,
        y: spanY < 0.01 ? 50 : pad + ((n.y - minY) / spanY) * range,
    }));
};
