/**
 * 자동으로 익히는 스킬의 이름: 전투 계열(무기 성격)과 클래스 단계(수준)에 맞춘다.
 */
import { ClassTier, CombatStyle, SkillType } from '../types';
import { COMBAT_STYLE_CONFIG } from '../constants';

interface RootWords {
    theme: string;
    attack: string[];
    area: string;
}

const ROOT_WORDS: Partial<Record<CombatStyle, RootWords>> = {
    [CombatStyle.SWORDSMAN]: { theme: '검', area: '검무', attack: ['베기', '찌르기', '가르기', '내려베기', '올려베기', '회전베기', '참격', '일섬', '발도', '쾌검', '십자베기', '반월참', '돌진베기', '받아치기', '칼등치기', '연참'] },
    [CombatStyle.SPEARMAN]: { theme: '창', area: '창진', attack: ['찌르기', '꿰뚫기', '돌진창', '후려치기', '연속 자창', '낙창', '관통격', '투창', '회전창', '올려치기', '선풍창', '파갑창', '용아격', '질주 돌격', '창끝 튕기기', '내리꽂기'] },
    [CombatStyle.BERSERKER]: { theme: '광전', area: '난동', attack: ['도끼질', '분쇄', '내려찍기', '돌진', '후려갈기기', '쪼개기', '파쇄격', '난도질', '땅 가르기', '선풍 도끼', '처형격', '투척 도끼', '박치기', '포효 일격', '뼈 부수기', '광란격'] },
    [CombatStyle.BOXER]: { theme: '권', area: '연격', attack: ['정권', '훅', '어퍼컷', '발차기', '장타', '팔꿈치치기', '붕권', '연타', '돌려차기', '무릎치기', '수도', '내려찍기', '철산고', '비각', '관수', '쌍장'] },
    [CombatStyle.ARCHER]: { theme: '궁', area: '화살비', attack: ['사격', '속사', '저격', '관통시', '곡사', '연사', '강궁', '유성시', '속박시', '폭렬시', '쌍시', '선풍시', '그림자 화살', '파갑시', '추적시', '천공시'] },
    [CombatStyle.ROGUE]: { theme: '그림자', area: '칼춤', attack: ['급습', '암습', '단도 긋기', '후방 찌르기', '투척', '연속 베기', '절명침', '그림자 밟기', '목 긋기', '교차 베기', '독칼', '환영 찌르기', '발목 끊기', '낙하 암살', '수리검', '숨통 끊기'] },
    [CombatStyle.GUNNER]: { theme: '총탄', area: '탄막', attack: ['조준 사격', '속사', '점사', '철갑탄', '산탄', '저격탄', '작렬탄', '도탄', '연발 사격', '근접 사격', '섬광탄', '관통탄', '유탄', '난사', '추적탄', '처단 사격'] },
    [CombatStyle.MAGE]: { theme: '마도', area: '폭풍', attack: ['마탄', '화염구', '빙창', '뇌격', '풍인', '마력포', '암흑구', '유성', '광선', '서릿발', '지진파', '진공파', '폭염', '낙뢰', '중력장', '성광'] },
    [CombatStyle.ENERGIZER]: { theme: '기', area: '파동', attack: ['기탄', '장풍', '기공포', '발경', '침투경', '선풍장', '파산장', '진각', '흡성장', '금강지', '유운수', '벽력장', '회천장', '탄지공', '내경파', '천근추'] },
    [CombatStyle.SUMMONER]: { theme: '소환', area: '군세', attack: ['사역마 돌격', '영수의 발톱', '정령탄', '계약의 일격', '수호령 타격', '마수의 이빨', '혼령 쇄도', '환수의 포효', '소환수 연격', '정령의 숨결', '망령의 손', '영체 폭발', '권속 습격', '거수의 발구름', '비익의 급강하', '사령의 창'] },
};

const NO_STYLE: RootWords = { theme: '무예', area: '난타', attack: ['공격', '강타', '일격', '돌진', '타격', '밀어치기', '연타', '반격', '견제타', '올려치기', '내려치기', '몸통 박치기'] };

/** 단계가 오를수록 말의 무게가 커진다 */
const LEVELS: Record<string, { attack: string[]; buff: string[]; debuff: string[]; passive: string[] }> = {
    [ClassTier.NONE]: {
        attack: ['기초 ', '초급 ', '서툰 ', '풋내기 '],
        buff: ['준비 자세', '마음가짐', '호흡', '다짐', '버티기', '자세 잡기', '긴장 풀기', '눈썰미', '기합', '용기'],
        debuff: ['견제', '위협', '흔들기', '발목 잡기', '시선 끌기', '겁주기', '딴죽', '헛손질 유도', '길 막기', '신경 긁기'],
        passive: ['기본기', '기초 훈련', '몸풀기', '입문', '근력 다지기', '자세 교정', '반복 연습', '첫걸음', '손에 익힘', '눈대중'],
    },
    [ClassTier.FIRST]: {
        attack: ['예리한 ', '단련된 ', '신속한 ', '묵직한 '],
        buff: ['결의', '집중', '태세', '고양', '방비', '호령', '담력', '예열', '투지', '맹세'],
        debuff: ['압박', '교란', '빈틈 노리기', '기세 꺾기', '허점 파기', '동요', '발 묶기', '방어 흔들기', '호흡 끊기', '위축'],
        passive: ['수련', '숙달', '감각', '단련', '요령', '체득', '지구력', '균형', '반사 신경', '담금질'],
    },
    [ClassTier.SECOND]: {
        attack: ['질풍 ', '맹렬한 ', '파공의 ', '연환 '],
        buff: ['투기', '기세', '전의', '함성', '진격령', '철벽', '맹공 태세', '불굴', '고무', '전장 호령'],
        debuff: ['제압', '무장 흐트리기', '속박', '위압', '붕괴 유도', '쇠약', '공포', '진형 파괴', '저지', '봉인'],
        passive: ['숙련', '통달', '정신', '본능', '노련함', '간파', '투쟁심', '강건함', '임기응변', '전장 감각'],
    },
    [ClassTier.LAST]: {
        attack: ['비전·', '오의·', '비기·', '절기·'],
        buff: ['비의', '각성', '해방', '진형', '진수', '비전 결계', '필승진', '영역', '오의 전수', '혼의 고동'],
        debuff: ['봉쇄진', '파쇄', '단죄', '낙인', '절명 선고', '혼 흔들기', '결계 파괴', '멸진', '공포 지배', '운명 비틀기'],
        passive: ['달인의 경지', '비전 체득', '심안', '무아', '명경지수', '극한 단련', '일체', '선구안', '불요불굴', '대가의 품격'],
    },
    [ClassTier.FINAL]: {
        attack: ['극의·', '신위·', '천외·', '멸천·'],
        buff: ['극의 해방', '신위', '천명', '강림', '만신 가호', '창세의 서약', '패도 선언', '영겁의 수호', '하늘의 뜻', '종극 결전'],
        debuff: ['절멸의 낙인', '천벌', '종언의 선고', '신위 압도', '만상 봉인', '혼백 분쇄', '파멸의 인', '시공 속박', '신벌', '무로의 귀환'],
        passive: ['신화의 경지', '만류귀종', '초월', '불멸의 혼', '신역', '무극', '천인합일', '절대 감각', '영원한 투지', '전설의 귀환'],
    },
};

/**
 * @param ordinal 같은 단계 안에서 몇 번째 스킬인지 (0부터). 같은 값이면 늘 같은 이름이 나온다.
 * @param rotation 인물마다 다른 낱말에서 시작하게 하는 값
 */
export const styleSkillName = (
    style: CombatStyle | string | undefined,
    tier: ClassTier,
    type: SkillType,
    isArea: boolean,
    ordinal: number,
    rotation: number = 0
): string => {
    const config = style ? COMBAT_STYLE_CONFIG[style as CombatStyle] : undefined;
    const words = (config && ROOT_WORDS[(config.rootStyle || config.style) as CombatStyle]) || NO_STYLE;
    const level = LEVELS[tier] || LEVELS[ClassTier.NONE];
    // 상위 계열(성기사·마검사 등)은 그 계열 이름을 그대로 내세운다
    const theme = config && config.tier > 1 ? config.label.replace(/\s*\(.*?\)/g, '') : words.theme;

    const n = Math.max(0, Math.floor(ordinal));
    let list: string[];
    let modifiers: string[];
    if (type === SkillType.BUFF) { list = level.buff; modifiers = ['', '불굴의 ', '고요한 ', '타오르는 ']; }
    else if (type === SkillType.DEBUFF) { list = level.debuff; modifiers = ['', '집요한 ', '서늘한 ', '무자비한 ']; }
    else if (type === SkillType.PASSIVE) { list = level.passive; modifiers = ['', '깊은 ', '타고난 ', '갈고닦은 ']; }
    else { list = words.attack; modifiers = level.attack; }

    // 낱말 × 수식어 조합을 건너뛰며 고른다. 보폭(소수)이 조합 수와 서로소라 순번이 다르면 이름도 다르다
    const total = list.length * modifiers.length;
    const pick = (Math.abs(rotation) + n * 7919) % total;
    const word = list[pick % list.length];
    const modifier = modifiers[Math.floor(pick / list.length)];
    const cycle = Math.floor(n / total);
    const suffix = cycle > 0 ? ` ${cycle + 1}식` : '';

    if (type === SkillType.PHYSICAL || type === SkillType.MAGIC) {
        const head = config && config.tier > 1 ? `${theme} ` : '';
        return `${head}${modifier}${word}${isArea ? ` ${words.area}` : ''}${suffix}`;
    }
    return `${modifier}${theme}의 ${word}${isArea ? ' (전열)' : ''}${suffix}`;
};
