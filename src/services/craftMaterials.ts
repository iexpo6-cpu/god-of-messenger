/**
 * 제작·강화·승급에 쓰는 지정 전리품과 제작법의 보장 옵션.
 * 재료를 바꾸려면 아래 표의 이름만 바꾸면 된다(전리품 이름과 똑같아야 한다).
 */
import { Item, ItemRarity, Stats } from '../types';
import { ASIA_MONSTER_LOOT } from '../asiamonsterfield';
import { EUROPE_MONSTER_LOOT } from '../europemonsterfield';
import { AMERICA_MONSTER_LOOT } from '../americamonsterfield';
import { AFRICA_MONSTER_LOOT } from '../africamonsterfield';
import { MAGYE_MONSTER_LOOT } from '../magyemonsterfield';
import { DIVINE_MONSTER_LOOT } from '../divinemonsterfield';
import { ELF_MONSTER_LOOT } from '../elfmonsterloot';
import { BEAST_MONSTER_LOOT } from '../beastmonsterloot';
import { DEMON_MONSTER_LOOT } from '../demonmonsterloot';
import { EUROPE_BOSSES } from '../europeBossMonsters';
import { AMERICA_BOSSES } from '../americabossmonster';
import { ASIA_BOSSES } from '../asiabossmonster';
import { AFRICA_BOSSES } from '../africabossmonster';
import { SEASONAL_BOSSES, SEASONAL_BOSS_CONFIG } from '../mythicbossmonsters';

export interface Material { name: string; count: number; }
type Group = 'Weapon' | 'SubWeapon' | 'Armor' | 'Accessory';

export interface GearRecipe {
    materials: string[];
    /** 반드시 붙는 옵션. {v} 는 등급별 수치 */
    options: string[];
}

const RANK: Record<string, number> = {
    [ItemRarity.NORMAL]: 1, [ItemRarity.MAGIC]: 2, [ItemRarity.RARE]: 3, [ItemRarity.EPIC]: 4,
    [ItemRarity.UNIQUE]: 5, [ItemRarity.LEGENDARY]: 6, [ItemRarity.MYTHTIC]: 7
};
export const rarityRank = (r?: ItemRarity | string) => RANK[r as string] || 1;

/** 보장 옵션의 기본 수치. 무작위 옵션 최고치보다 높다. 대장장이 숙련도가 여기에 곱해진다 */
const OPTION_VALUE: Record<number, number> = { 3: 18, 4: 28, 5: 40, 6: 70, 7: 150 };

/**
 * 문화권별 지역 전리품. r=레어, e=에픽, u=유니크, l=전설
 * (그 문화권에 없는 등급은 가까운 곳의 전리품을 빌려 온다)
 */
interface Theme { r: string[]; e: string[]; u: string[]; l: string; }
const T = (r: string, e: string, u: string, l: string): Theme => ({ r: r.split(','), e: e.split(','), u: u.split(','), l });
const CHERNOBOG = '체르노보그의 심장 파편';
const QUETZAL = '케찰코아틀의 비늘';
const ELDORADO = '엘 도라도의 황금 가루';
const HOPE = '희망봉의 별 원석';
const THEMES: Record<string, Theme> = {
    KR: T('벽조목 조각,도깨비 방망이 조각,두정갑 파편,어둑시니의 눈물', '해태의 앞발톱,사령의 부적', '불가사리의 쇠조각', HOPE),
    JP: T('오니의 뿔,저주받은 인형,다도 세트,금색 마네키네코', '오니의 금강봉 파편', '진조의 혈석', QUETZAL),
    CN: T('용맥의 돌,흑풍회의 표식', '기린의 비늘,봉황의 깃털 조각', '옥황상제의 인장', ELDORADO),
    IN: T('나가의 비늘,상아 조각,앙코르와트의 석상 머리', '코랄 히드라의 독니,황금 코끼리 조각상', '에게해의 대왕 진주', ELDORADO),
    AR: T('사막 장미,푸른 라피스 라줄리', '디진의 램프 파편,오아시스의 결정', '아즈텍 황금 달력', ELDORADO),
    OC: T('번입의 가죽,오팔 원석', '무지개 뱀의 비늘,산호의 심장', '정령의 눈물', QUETZAL),
    GB: T('증기 기관 파편,가고일의 돌심장,스위스 정밀 기어', '켈피의 고삐,드라큘라의 낡은 송곳니', '빅 벤의 태엽,기사 작위 임명장,다빈치의 설계도 파편', CHERNOBOG),
    RM: T('로마 백부장의 망토 조각,투우사의 붉은 천,로마 금화', '페가수스의 황금 발굽,드라큘라의 낡은 송곳니', '기사 작위 임명장,다빈치의 설계도 파편', CHERNOBOG),
    NO: T('서리 거인의 이빨,룬 문자가 새겨진 돌,요르문간드의 독액', '세계수 유그드라실의 가지,윈디고의 얼어붙은 뼈', '오로라 파편', CHERNOBOG),
    GR: T('메두사의 머리카락,미노타우로스의 뿔,트로이의 목마 조각', '히드라의 독니,페가수스의 황금 발굽', '에게해의 대왕 진주', CHERNOBOG),
    SL: T('바바야가의 빗자루 나무,마트료시카 골렘 팔,시베리아의 푸른 얼음', '드라큘라의 낡은 송곳니,윈디고의 얼어붙은 뼈', '진조의 혈석', CHERNOBOG),
    US: T('마법공학 실리콘 칩,51구역의 보안 칩', '자유의 여신상 파편', '에이리언 합금 조각,루시모어의 바위 심장,백악관의 정의로운 깃펜', ELDORADO),
    MX: T('아마존 비취 원석,카리브해 해적의 보물지도', '잉카의 태양 석판', '아즈텍 황금 달력,마야의 흑요석 심장', QUETZAL),
    EG: T('신성한 스카라베,바스테트의 조각상,카노푸스 단지', '황금 마스크 조관,오시리스의 유물', '아즈텍 황금 달력', HOPE),
    AF: T('부족의 전투 가면,흑철석 결정,테이블 마운틴의 파편', '코뿔소의 뿔', '다이아몬드 원석,백금 너겟', HOPE),
    DM: T('심연의 흑철석,고통의 파편,계약의 양피지', '마신의 부러진 뿔,영혼의 촛대', '카오스의 잔영,어둠의 비기 서적,심연의 흑철괴,7대 죄악의 인장', CHERNOBOG),
    DV: T('성역의 파편,세계수의 묘목 가지', '태양룡의 비늘,강철의 성벽 거인 파편,차원을 가르는 검의 파편', '7대 죄악의 인장', HOPE),
    BE: T('세계수의 잔가지,그리폰의 깃털,가디언의 비취 핵', '베헤모스의 가죽 조각', '유니콘의 뿔 조각,정령의 눈물,사자왕의 황금 갈기', QUETZAL)
};

/** 세부 종류의 제작법: 문화권 셋, 전설·신화의 핵심 보스 전리품, 옵션 셋 */
interface Spec { themes: string[]; boss: string; mythic: string; options: string[]; }
const S = (themes: string, boss: string, mythic: string, options: string): Spec =>
    ({ themes: themes.split(' '), boss, mythic, options: options.split(',') });

const SPECS: Record<Group, Record<string, Spec>> = {
    Weapon: {
        '대검': S('RM NO DM', '대장군의 붉은 망토', '타락천벌의 대검', '물리 공격력,치명타 피해량,STR'),
        '단검': S('SL JP AR', '드라큘라 이빨 너클', '절멸 독침', '치명타 확률,치명타 피해량,AGI'),
        '쌍검': S('CN IN MX', '칸의 질풍 대도', '명월 쌍도', '물리 공격력,치명타 확률,AGI'),
        '소검': S('RM GR KR', '실버 바톤', '티조나', '물리 공격력,치명타 확률,CTRL'),
        '도': S('KR CN AF', '칸의 질풍 대도', '해룡왕의 청룡도', '물리 공격력,모든 속성 피해,STR'),
        '레이피어': S('GB RM MX', '실버 바톤', '이그니션 라피에르', '치명타 확률,치명타 피해량,CTRL'),
        '카타나': S('JP KR NO', '엑스칼리버의 파편', '무형의 도', '치명타 피해량,치명타 확률,AGI'),
        '장창': S('GR CN AF', '아레스의 창', '흑룡의 창', '물리 공격력,치명타 피해량,AGI'),
        '폴암': S('GB SL RM', '아레스의 창', '몽골 황제의 창', '물리 공격력,상태이상 저항,STR'),
        '언월도': S('CN KR IN', '칸의 질풍 대도', '여의봉', '물리 공격력,모든 속성 피해,치명타 피해량'),
        '랜스': S('RM GB AF', '아레스의 창', '티탄의 알프스 브레이커', '물리 공격력,치명타 피해량,DEF'),
        '철퇴': S('GB AF DM', '글레이셔 픽', '메탈 브레이커', '물리 공격력,상태이상 저항,DEF'),
        '해머': S('NO AF US', '글레이셔 픽', '진·묠니르 (True Mjolnir)', '물리 공격력,치명타 피해량,DEF'),
        '메이스': S('GB DV RM', '심판관의 타오르는 성서', '샤이닝 엔젤 스태프', '물리 공격력,WIS,모든 속성 저항'),
        '몽둥이': S('KR AF OC', '글레이셔 픽', '마나이아의 훅', '물리 공격력,STR,치명타 확률'),
        '쌍도끼': S('NO SL AF', '글레이셔 픽', '천둥 가르는 도끼', '물리 공격력,치명타 피해량,치명타 확률'),
        '토마호크': S('US MX BE', '해방의 성광검', '가르무르의 파괴 너클', '치명타 확률,물리 공격력,AGI'),
        '할버드': S('GB NO DM', '아레스의 창', '연옥의 도끼', '물리 공격력,치명타 피해량,상태이상 저항'),
        '너클': S('AF BE MX', '드라큘라 이빨 너클', '블랙 스톰 윈드 너클', '물리 공격력,치명타 확률,STR'),
        '클로': S('BE SL OC', '드라큘라 이빨 너클', '혈월왕의 발톱', '치명타 확률,치명타 피해량,AGI'),
        '권투글러브': S('US RM IN', '드라큘라 이빨 너클', '프라하의 룬 너클', '물리 공격력,STR,치명타 확률'),
        '건틀릿': S('GB DV AF', '드라큘라 이빨 너클', '가르무르의 파괴 너클', '물리 공격력,DEF,치명타 피해량'),
        '롱보우': S('BE GB NO', '단풍 수호신의 지팡이', '에덴 크로스보우', '치명타 확률,물리 공격력,CTRL'),
        '숏보우': S('BE KR AR', '단풍 수호신의 지팡이', '아마존의 눈물', '치명타 확률,치명타 피해량,AGI'),
        '석궁': S('GB RM SL', '디렉터스 컷 건', '에덴 크로스보우', '물리 공격력,치명타 확률,CTRL'),
        '표창': S('JP CN IN', '디렉터스 컷 건', '절멸 독침', '치명타 확률,AGI,치명타 피해량'),
        '수리검': S('JP KR AR', '칸의 질풍 대도', '명월 쌍도', '치명타 확률,치명타 피해량,CTRL'),
        '투창': S('AF GR MX', '아레스의 창', '트라이던트 오브 오션', '물리 공격력,AGI,치명타 확률'),
        '다트': S('GB US AR', '디렉터스 컷 건', '절멸 독침', '치명타 확률,CTRL,상태이상 저항'),
        '부메랑': S('OC AF IN', '해방의 성광검', '마나이아의 훅', '치명타 확률,모든 속성 피해,AGI'),
        '권총': S('US GB AR', '디렉터스 컷 건', '아이콘의 캐넌 피스톨', '치명타 확률,치명타 피해량,CTRL'),
        '소총': S('US GB SL', '디렉터스 컷 건', '프리즈 크리스탈 건', '물리 공격력,치명타 확률,CTRL'),
        '샷건': S('US AF DM', '해방의 성광검', '네오 다크 레이저건', '물리 공격력,치명타 피해량,STR'),
        '기관총': S('US SL AF', '디렉터스 컷 건', '아이콘의 캐넌 피스톨', '물리 공격력,치명타 확률,AGI'),
        '대포': S('GB RM AF', '해방의 성광검', '바이에른의 흑철 마법력', '물리 공격력,모든 속성 피해,DEF'),
        '로켓런처': S('US DM GB', '해방의 성광검', '네오 다크 레이저건', '물리 공격력,모든 속성 피해,치명타 피해량'),
        '핸드캐넌': S('US MX RM', '디렉터스 컷 건', '아이콘의 캐넌 피스톨', '물리 공격력,치명타 피해량,상태이상 저항'),
        '지팡이': S('NO GR DV', '예술가의 사령 지팡이', '아르카제온의 파멸 지팡이', '마법 공격력,모든 속성 피해,INT'),
        '완드': S('GB BE CN', '단풍 수호신의 지팡이', '실바나의 생명 지팡이', '마법 공격력,마법 명중률,WIS'),
        '마법서': S('DM EG AR', '심판관의 타오르는 성서', '트리슈라 (Trishula)', '마법 공격력,치명타 피해량,INT'),
        '마법책': S('GB DM KR', '심판관의 타오르는 성서', '망령의 지팡이', '마법 공격력,마법 명중률,모든 속성 피해'),
        '레일건': S('US EG DV', '디렉터스 컷 건', '네오 다크 레이저건', '물리 공격력,모든 속성 피해,치명타 피해량'),
        '플라즈마': S('US DV DM', '노던 라이트 오브', '프리즈 크리스탈 건', '마법 공격력,모든 속성 피해,치명타 확률'),
        '광선검': S('US DV GR', '엑스칼리버의 파편', '진·엑스칼리버', '물리 공격력,마법 공격력,모든 속성 피해')
    },
    SubWeapon: {
        '방패': S('GR RM AF', '아테나의 이지스', '성좌의 방패', '물리 방어력,모든 속성 저항,DEF'),
        '보주': S('CN IN DM', '노던 라이트 오브', '신의 원옥', '마법 공격력,모든 속성 피해,WIS'),
        '오브': S('NO GB BE', '노던 라이트 오브', '공허의 보주', '마법 공격력,치명타 피해량,INT'),
        '수정구': S('SL GR AR', '위그드라실의 씨앗', '망각의 수정구', '마법 명중률,마법 공격력,WIS'),
        '부적': S('KR JP CN', '심판관의 타오르는 성서', '황룡의 퀀텀 초전도 뇌옥', '상태이상 저항,모든 속성 저항,마법 공격력'),
        '토템': S('AF MX OC', '위그드라실의 씨앗', '시드 오브 에덴', '모든 속성 피해,모든 속성 저항,STR'),
        '보조검': S('RM GB JP', '태양의 방패', '샤이닝 엔젤 소드', '물리 공격력,치명타 확률,CTRL'),
        '단도': S('AR IN SL', '태양의 방패', '침묵의 단도', '치명타 확률,치명타 피해량,AGI')
    },
    Armor: {
        '헬멧': S('US GB AF', '발키리의 얼음 투구', '머라이언의 성휘관', '물리 방어력,상태이상 저항,DEF'),
        '모자': S('RM US JP', '푸른 진주 왕관', '도사의 갓', '치명타 확률,CTRL,AGI'),
        '투구': S('KR NO RM', '발키리의 얼음 투구', '마신의 파멸관', '물리 방어력,모든 속성 저항,STR'),
        '서클릿': S('BE GR EG', '푸른 진주 왕관', '루미엘의 성림관', '마법 방어력,WIS,INT'),
        '갑옷': S('KR AF GB', '은빛 후사르 아머', '아르헨티움 아머', '물리 방어력,DEF,모든 속성 저항'),
        '로브': S('DM EG NO', '대장군의 붉은 망토', '엘리시안 로브', '마법 방어력,마법 공격력,WIS'),
        '가죽옷': S('BE OC SL', '대장군의 붉은 망토', '야수왕의 갈기 갑옷', '물리 방어력,AGI,치명타 확률'),
        '천옷': S('CN IN JP', '대동강 철갑 가슴보호구', '쾌의 (快衣)', '마법 방어력,상태이상 저항,CTRL'),
        '옷': S('RM MX US', '은빛 후사르 아머', '사그라다 성휘의 성체', '모든 속성 저항,골드 획득량,경험치 획득량'),
        '장갑': S('JP GB IN', '영구동토의 부츠', '신의 자애손', 'CTRL,치명타 확률,마법 명중률'),
        '건틀릿': S('GB NO DM', '영구동토의 부츠', '마신의 학살손', '물리 방어력,물리 공격력,STR'),
        '부츠': S('US SL NO', '영구동토의 부츠', '달을 가르는 신발', 'AGI,물리 방어력,상태이상 저항'),
        '신발': S('BE OC IN', '영구동토의 부츠', '축지혜 (縮地鞋)', 'AGI,CTRL,경험치 획득량')
    },
    Accessory: {
        '반지': S('EG AR DM', '술탄의 인장 반지', '솔로몬의 진지(眞知) 반지', '치명타 확률,치명타 피해량,CTRL'),
        '목걸이': S('BE OC GR', '심연의 흑진주', '세계를 품은 목걸이', '모든 속성 피해,모든 속성 저항,INT'),
        '허리띠': S('AF KR RM', '초고밀도 강철 엔진', '호패 (豪牌)', 'DEF,STR,골드 획득량'),
        '귀걸이': S('IN MX SL', '궁니르의 눈', '라의 눈', '치명타 피해량,모든 속성 피해,경험치 획득량')
    }
};

const specOf = (category: string, subType?: string): { spec: Spec; index: number } | undefined => {
    const group = SPECS[category as Group];
    if (!group) return undefined;
    const keys = Object.keys(group);
    const index = Math.max(0, keys.indexOf(subType || ''));
    return { spec: group[keys[index]], index };
};

/** 겹치지 않는 재료를 고른다. 세부 종류마다 시작 위치가 달라 같은 문화권이어도 재료가 갈린다 */
const pick = (list: string[], offset: number, used: string[]) => {
    for (let n = 0; n < list.length; n++) {
        const name = list[(offset + n) % list.length];
        if (!used.includes(name)) return name;
    }
    return undefined;
};

export const gearRecipe = (rarity: ItemRarity, category: string, subType?: string): GearRecipe | undefined => {
    const found = specOf(category, subType);
    const rank = rarityRank(rarity);
    if (!found || rank < 3) return undefined;
    const { spec, index } = found;
    const [a, b, c] = spec.themes.map(key => THEMES[key]);
    const materials: string[] = [];
    // 문화권의 전리품이 이미 다 들어갔으면 같은 등급의 다른 문화권 것으로 채운다
    const add = (list: string[], tier: 'r' | 'e' | 'u') => {
        const pool = [...new Set(Object.values(THEMES).flatMap(t => t[tier]))];
        const name = pick(list, index + materials.length * Math.floor(index / 4), materials) || pick(pool, index, materials);
        if (name) materials.push(name);
    };
    if (rank === 3) { add(a.r, 'r'); add(b.r, 'r'); }
    else if (rank === 4) { add(a.e, 'e'); add(b.e, 'e'); add(c.e, 'e'); }
    else if (rank === 5) { add(a.u, 'u'); add(b.u, 'u'); add(c.u, 'u'); }
    else if (rank === 6) { materials.push(spec.boss, a.l); add(b.u, 'u'); }
    else { materials.push(spec.mythic); add(a.u, 'u'); add(b.u, 'u'); }
    const [x, y, z] = spec.options;
    const names = rank <= 4 ? [x, y] : rank === 5 ? [x, y, z] : rank === 6 ? ['최종 능력치', x, y] : ['최종 능력치', x, y, z];
    return { materials, options: names.map(n => `${n} +{v}%`) };
};

export const gearMaterials = (rarity: ItemRarity, category: string, subType?: string): Material[] =>
    (gearRecipe(rarity, category, subType)?.materials || []).map(name => ({ name, count: 1 }));

/** 제작법이 있는 세부 종류 (점검·문서용) */
export const recipeSubTypes = (category: string): string[] => Object.keys(SPECS[category as Group] || {});

/** 포션·주문서: 회복(HP·MP·피로), 강화(버프·해제·복합), 도구(주문서·그물) */
const POTION_RECIPES: Partial<Record<ItemRarity, Record<'heal' | 'buff' | 'tool', string[]>>> = {
    [ItemRarity.RARE]: { heal: ['번입의 가죽'], buff: ['푸른 라피스 라줄리'], tool: ['마법공학 실리콘 칩'] },
    [ItemRarity.EPIC]: { heal: ['세계수 유그드라실의 가지', '태양룡의 비늘'], buff: ['기린의 비늘', '무지개 뱀의 비늘'], tool: ['잉카의 태양 석판', '켈피의 고삐'] },
    [ItemRarity.UNIQUE]: { heal: ['유니콘의 뿔 조각', '정령의 눈물'], buff: ['옥황상제의 인장', '마야의 흑요석 심장'], tool: ['어둠의 비기 서적', '빅 벤의 태엽'] },
    [ItemRarity.LEGENDARY]: { heal: ['위그드라실의 씨앗', '케찰코아틀의 비늘'], buff: ['심연의 흑진주', '희망봉의 별 원석'], tool: ['천문시계 태엽', '엘 도라도의 황금 가루'] },
    [ItemRarity.MYTHTIC]: { heal: ['절대 신의 영약', '유니콘의 뿔 조각'], buff: ['태초의 빛', '7대 죄악의 인장'], tool: ['종말의 파편', '카오스의 잔영'] }
};

/** 강화(+6부터)와 승급에 쓰는 전리품 */
const UPGRADE_LOOT: Partial<Record<ItemRarity, Record<'Weapon' | 'Armor' | 'Accessory', string>>> = {
    [ItemRarity.RARE]: { Weapon: '도깨비 방망이 조각', Armor: '두정갑 파편', Accessory: '용맥의 돌' },
    [ItemRarity.EPIC]: { Weapon: '마신의 부러진 뿔', Armor: '태양룡의 비늘', Accessory: '봉황의 깃털 조각' },
    [ItemRarity.UNIQUE]: { Weapon: '카오스의 잔영', Armor: '마야의 흑요석 심장', Accessory: '기사 작위 임명장' },
    [ItemRarity.LEGENDARY]: { Weapon: '체르노보그의 심장 파편', Armor: '케찰코아틀의 비늘', Accessory: '엘 도라도의 황금 가루' },
    [ItemRarity.MYTHTIC]: { Weapon: '희망봉의 별 원석', Armor: '케찰코아틀의 비늘', Accessory: '엘 도라도의 황금 가루' }
};

/** 포션은 5개마다 재료 한 벌 */
export const potionSets = (quantity: number) => Math.ceil(Math.max(1, quantity) / 5);

export const potionMaterials = (rarity: ItemRarity, category: string, quantity = 1): Material[] => {
    const group = ['HP', 'MP', 'FATIGUE'].includes(category) ? 'heal' : ['BUFF', 'CURE', 'MIX'].includes(category) ? 'buff' : 'tool';
    return (POTION_RECIPES[rarity]?.[group] || []).map(name => ({ name, count: potionSets(quantity) }));
};

const gearGroup = (type: string): 'Weapon' | 'Armor' | 'Accessory' =>
    type === 'Weapon' || type === 'SubWeapon' ? 'Weapon' : type === 'Accessory' ? 'Accessory' : 'Armor';

const itemCategory = (type: string): Group =>
    type === 'Weapon' || type === 'SubWeapon' || type === 'Accessory' ? type as Group : 'Armor';

/** 강화·승급 재료: 이름에 세부 종류가 드러나면 그 문화권의 전리품, 아니면 장비 갈래의 기본 재료 */
const upgradeLoot = (item: Item, rarity: ItemRarity): string | undefined => {
    const fallback = UPGRADE_LOOT[rarity]?.[gearGroup(item.type)];
    if (!fallback) return undefined;
    const category = itemCategory(item.type);
    const subType = recipeSubTypes(category).sort((a, b) => b.length - a.length).find(name => name.length > 1
        ? (item.name || '').includes(name)
        : new RegExp(`(^|\\s)${name}($|\\s)`).test(item.name || ''));
    if (!subType) return fallback;
    const { spec, index } = specOf(category, subType)!;
    const [a, b] = spec.themes.map(key => THEMES[key]);
    const rank = rarityRank(rarity);
    if (rank === 3) return pick(a.r, index + 1, []);
    if (rank === 4) return pick(a.e, index + 1, []);
    if (rank === 5) return pick(a.u, index + 1, []);
    return rank === 6 ? a.l : b.l;
};

/** 현재 +N 장비를 한 번 더 강화할 때 드는 전리품 (+6부터, 5단계마다 하나씩 늘어남) */
export const enhanceMaterials = (item: Item): Material[] => {
    const target = (item.enhancement || 0) + 1;
    const name = upgradeLoot(item, item.rarity);
    return name && target >= 6 ? [{ name, count: 1 + Math.floor((target - 6) / 5) }] : [];
};

/** 다음 등급으로 승급할 때 드는 전리품 */
export const promoteMaterials = (item: Item, next: ItemRarity): Material[] => {
    const name = upgradeLoot(item, next);
    return name ? [{ name, count: 2 }] : [];
};

/** 잠금·즐겨찾기·강화한 물건은 재료로 쓰지 않는다 */
const usable = (item: Item, name: string) => Boolean(item && item.name === name && !item.locked && !item.favorite && !item.enhancement);

export const ownedCount = (inventory: Item[], name: string) =>
    inventory.reduce((sum, item) => sum + (usable(item, name) ? item.quantity || 1 : 0), 0);

/** 모자란 재료를 "이름 n개" 로 알려 준다 */
export const missingMaterials = (inventory: Item[], materials: Material[]): string[] =>
    materials.flatMap(m => {
        const short = m.count - ownedCount(inventory, m.name);
        return short > 0 ? [`${m.name} ${short}개`] : [];
    });

/** 재료를 뺀다. 앞쪽 칸이 비면 target(강화 중인 장비 위치)도 같이 당겨 준다 */
export const consumeMaterials = (inventory: Item[], materials: Material[], target = -1) => {
    const need = new Map(materials.map(m => [m.name, m.count]));
    const next: Item[] = [];
    const taken: Item[] = [];
    let nextTarget = target;
    inventory.forEach((item, i) => {
        const left = item ? need.get(item.name) || 0 : 0;
        if (!left || i === target || !usable(item, item.name)) { next.push(item); return; }
        const have = item.quantity || 1;
        const n = Math.min(left, have);
        need.set(item.name, left - n);
        taken.push({ ...item, quantity: n });
        if (have > n) next.push({ ...item, quantity: have - n });
        else if (i < target) nextTarget -= 1;
    });
    return { inventory: next, taken, target: nextTarget };
};

export const materialNames = (materials: Material[]): string =>
    materials.map(m => m.count > 1 ? `${m.name} ×${m.count}` : m.name).join(', ');

interface Source { where: string; boss: boolean; }
let sources: Map<string, Source[]> | null = null;
const sourceMap = (): Map<string, Source[]> => {
    if (sources) return sources;
    const map = new Map<string, Source[]>();
    const add = (name: string, source: Source) => {
        const list = map.get(name) || [];
        if (!list.some(s => s.where === source.where)) list.push(source);
        map.set(name, list);
    };
    [ASIA_MONSTER_LOOT, EUROPE_MONSTER_LOOT, AMERICA_MONSTER_LOOT, AFRICA_MONSTER_LOOT, MAGYE_MONSTER_LOOT, DIVINE_MONSTER_LOOT, ELF_MONSTER_LOOT, BEAST_MONSTER_LOOT, DEMON_MONSTER_LOOT]
        .forEach((table: any) => Object.entries(table as Record<string, any[]>).forEach(([nation, list]) => list.forEach(e => {
            const by: string[] = e.droppedBy || [];
            add(e.item || e.name, { boss: false, where: `${nation} ${by.length ? by.slice(0, 2).join('·') : '사냥터 몬스터'}` });
        })));
    [EUROPE_BOSSES, AMERICA_BOSSES, ASIA_BOSSES, AFRICA_BOSSES].forEach((source: any) =>
        Object.entries(source as Record<string, any>).forEach(([nation, cities]) => Object.entries(cities as Record<string, any>).forEach(([city, boss]) =>
            ([] as any[]).concat((boss as any).detailedLoot || []).forEach(e => add(e.name || e.item, { boss: true, where: `${nation} ${city} 보스 ${(boss as any).name}` })))));
    const months = new Map<string, string>();
    Object.entries(SEASONAL_BOSS_CONFIG).forEach(([month, list]) => (list as any[]).forEach(c => {
        if (!months.has(c.bossKey)) months.set(c.bossKey, `${month}월 ${c.nation}`);
    }));
    Object.entries(SEASONAL_BOSSES as Record<string, any>).forEach(([key, boss]) =>
        ([] as any[]).concat(boss.detailedLoot || []).forEach(e => add(e.name, { boss: true, where: `${months.get(key) || '계절'} 신화 보스 ${boss.name}` })));
    sources = map;
    return map;
};

export const sourceOf = (name: string): string =>
    (sourceMap().get(name) || []).slice(0, 2).map(s => s.where).join(' / ') || '';

/** 지정 재료가 모두 실제 전리품에 있는지 (점검용) */
export const unknownMaterials = (): string[] => {
    const names = [
        ...Object.values(THEMES).flatMap(t => [...t.r, ...t.e, ...t.u, t.l]),
        ...Object.values(SPECS).flatMap(g => Object.values(g).flatMap(s => [s.boss, s.mythic])),
        ...Object.values(POTION_RECIPES).flatMap(g => Object.values(g!).flat()),
        ...Object.values(UPGRADE_LOOT).flatMap(g => Object.values(g!))
    ];
    return [...new Set(names)].filter(n => !sourceMap().has(n));
};

/** 실패하면 보스·신화 전리품은 돌려받는다 */
export const isBossLoot = (name: string) => (sourceMap().get(name) || []).some(s => s.boss);

const STAT_KEYS = ['str', 'int', 'def', 'agi', 'wis', 'ctrl'] as const;
const statSum = (item: Item) => STAT_KEYS.reduce((sum, k) => sum + (Number((item.stats as any)?.[k]) || 0), 0);
/** 능력치가 없는 재료(광석·가죽 등)가 보태는 값 */
const FLAT: Record<number, number> = { 1: 2, 2: 4, 3: 10, 4: 24, 5: 50, 6: 100, 7: 250 };

/** 재료에서 물려받는 것. 보스·신화 전리품은 옵션까지 계승한다 */
export const materialBonus = (materials: Item[]) => {
    let power = 0;
    let core: Item | undefined;
    materials.forEach(item => {
        const flat = FLAT[rarityRank(item.rarity)] || 0;
        if (isBossLoot(item.name)) {
            if (!core || rarityRank(item.rarity) > rarityRank(core.rarity)) core = item;
            power += Math.max(statSum(item) * 1.2, flat * 4);
        } else power += Math.max(statSum(item) * 0.5, flat) * (item.quantity || 1);
    });
    const inherit: string[] = core ? (core as any).secondaryOptions || (core as any).options || [] : [];
    const count = core?.rarity === ItemRarity.MYTHTIC ? 4 : 3;
    return {
        power: Math.round(power),
        options: inherit.slice(0, count),
        elementalType: core?.elementalType,
        mythicOption: core?.mythicOption
    };
};

/** 제작법의 보장 옵션 */
export const recipeOptions = (rarity: ItemRarity, category: string, subType?: string): string[] => {
    const value = OPTION_VALUE[rarityRank(rarity)];
    return (gearRecipe(rarity, category, subType)?.options || []).map(o => o.replace('{v}', String(value)));
};

const optionKey = (option: string) => option.replace(/[+\-]?\s*\d+(\.\d+)?\s*%?.*$/, '').trim() + (option.includes('%') ? '%' : '');

/** 보장 옵션을 먼저 넣고, 남는 칸만 무작위 옵션으로 채운다 */
export const mergeOptions = (fixed: string[], random: string[], count: number): string[] => {
    const used = new Set(fixed.map(optionKey));
    const rest = random.filter(o => !used.has(optionKey(o))).slice(0, Math.max(0, count - fixed.length));
    return [...fixed, ...rest];
};

/** 등급별 제작 기본 수치. 같은 등급의 사냥 전리품보다 조금 낫게 잡는다 */
const CRAFT_BASE: Record<number, number> = { 1: 8, 2: 20, 3: 40, 4: 80, 5: 150, 6: 350, 7: 1500 };

/**
 * 제작품 능력치: 등급 기본값에 대장장이 숙련(레벨당 +2%)을 곱하고 재료의 힘을 장비 종류에 맞게 나눠 더한다.
 * shape 는 어떤 능력치가 붙는 장비인지만 알려 준다
 */
export const craftedStats = (shape: Partial<Stats>, category: string, rarity: ItemRarity, smithLevel: number, power: number): Partial<Stats> => {
    const value = Math.round(CRAFT_BASE[rarityRank(rarity)] * (1 + Math.min(100, Math.max(0, smithLevel)) * 0.02));
    const keys = Object.keys(shape).filter(k => k !== 'hp');
    const main = keys[0] || 'str';
    const stats: any = {};
    keys.forEach(k => { stats[k] = Math.round(value / keys.length); });
    if ((shape as any).hp) stats.hp = value * 10;
    const profile: Array<[string, number]> = category === 'Armor'
        ? [['def', 0.6], ['wis', 0.25], ['agi', 0.15]]
        : category === 'Accessory'
            ? [[main, 0.45], ['wis', 0.3], ['ctrl', 0.25]]
            : [[main, 0.55], [main === 'str' ? 'agi' : 'ctrl', 0.3], ['def', 0.15]];
    const sub = profile.find(([k]) => k !== main)![0];
    stats[sub] = (stats[sub] || 0) + Math.round(value * 0.6);
    profile.forEach(([k, share]) => {
        const add = Math.round(power * share);
        if (add > 0) stats[k] = (stats[k] || 0) + add;
    });
    return stats;
};
