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
    [CombatStyle.SWORDSMAN]: { theme: '검', area: '검무', attack: ['베기', '찌르기', '가르기', '내려베기', '올려베기', '회전베기', '참격'] },
    [CombatStyle.SPEARMAN]: { theme: '창', area: '창진', attack: ['찌르기', '꿰뚫기', '돌진창', '후려치기', '연속 자창', '낙창', '관통격'] },
    [CombatStyle.BERSERKER]: { theme: '광전', area: '난동', attack: ['도끼질', '분쇄', '내려찍기', '돌진', '후려갈기기', '쪼개기', '파쇄격'] },
    [CombatStyle.BOXER]: { theme: '권', area: '연격', attack: ['정권', '훅', '어퍼컷', '발차기', '장타', '팔꿈치치기', '붕권'] },
    [CombatStyle.ARCHER]: { theme: '궁', area: '화살비', attack: ['사격', '속사', '저격', '관통시', '곡사', '연사', '강궁'] },
    [CombatStyle.ROGUE]: { theme: '그림자', area: '칼춤', attack: ['급습', '암습', '단도 긋기', '후방 찌르기', '투척', '연속 베기', '절명침'] },
    [CombatStyle.GUNNER]: { theme: '총탄', area: '탄막', attack: ['조준 사격', '속사', '점사', '철갑탄', '산탄', '저격탄', '작렬탄'] },
    [CombatStyle.MAGE]: { theme: '마도', area: '폭풍', attack: ['마탄', '화염구', '빙창', '뇌격', '풍인', '마력포', '암흑구'] },
    [CombatStyle.ENERGIZER]: { theme: '기', area: '파동', attack: ['기탄', '장풍', '기공포', '발경', '침투경', '선풍장', '파산장'] },
    [CombatStyle.SUMMONER]: { theme: '소환', area: '군세', attack: ['사역마 돌격', '영수의 발톱', '정령탄', '계약의 일격', '수호령 타격', '마수의 이빨', '혼령 쇄도'] },
};

const NO_STYLE: RootWords = { theme: '무예', area: '난타', attack: ['공격', '강타', '일격', '돌진', '타격', '밀어치기', '연타'] };

/** 단계가 오를수록 말의 무게가 커진다 */
const LEVELS: Record<string, { attack: string[]; buff: string[]; debuff: string[]; passive: string[] }> = {
    [ClassTier.NONE]: {
        attack: ['기초 ', '초급 '],
        buff: ['준비 자세', '마음가짐', '호흡', '다짐'],
        debuff: ['견제', '위협', '흔들기', '발목 잡기'],
        passive: ['기본기', '기초 훈련', '몸풀기', '입문'],
    },
    [ClassTier.FIRST]: {
        attack: ['예리한 ', '단련된 '],
        buff: ['결의', '집중', '태세', '고양'],
        debuff: ['압박', '교란', '빈틈 노리기', '기세 꺾기'],
        passive: ['수련', '숙달', '감각', '단련'],
    },
    [ClassTier.SECOND]: {
        attack: ['질풍 ', '맹렬한 '],
        buff: ['투기', '기세', '전의', '함성'],
        debuff: ['제압', '무장 흐트리기', '속박', '위압'],
        passive: ['숙련', '통달', '정신', '본능'],
    },
    [ClassTier.LAST]: {
        attack: ['비전·', '오의·'],
        buff: ['비의', '각성', '해방', '진형'],
        debuff: ['봉쇄진', '파쇄', '단죄', '낙인'],
        passive: ['달인의 경지', '비전 체득', '심안', '무아'],
    },
    [ClassTier.FINAL]: {
        attack: ['극의·', '신위·'],
        buff: ['극의 해방', '신위', '천명', '강림'],
        debuff: ['절멸의 낙인', '천벌', '종언의 선고', '신위 압도'],
        passive: ['신화의 경지', '만류귀종', '초월', '불멸의 혼'],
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
    if (type === SkillType.BUFF) { list = level.buff; modifiers = ['', '불굴의 ']; }
    else if (type === SkillType.DEBUFF) { list = level.debuff; modifiers = ['', '집요한 ']; }
    else if (type === SkillType.PASSIVE) { list = level.passive; modifiers = ['', '깊은 ']; }
    else { list = words.attack; modifiers = level.attack; }

    const word = list[(n + Math.abs(rotation)) % list.length];
    const turn = Math.floor(n / list.length);
    const modifier = modifiers[turn % modifiers.length];
    const cycle = Math.floor(turn / modifiers.length);
    const suffix = cycle > 0 ? ` ${cycle + 1}식` : '';

    if (type === SkillType.PHYSICAL || type === SkillType.MAGIC) {
        const head = config && config.tier > 1 ? `${theme} ` : '';
        return `${head}${modifier}${word}${isArea ? ` ${words.area}` : ''}${suffix}`;
    }
    return `${modifier}${theme}의 ${word}${isArea ? ' (전열)' : ''}${suffix}`;
};
