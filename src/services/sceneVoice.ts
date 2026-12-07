/**
 * 장면 대사에 동료의 성격(MBTI 기질)과 호감도를 입힌다.
 * 자주 보는 장면(파견 귀환·편지·집 동료·고백)이 매번 같은 말로 반복되지 않도록,
 * 기질별 대사 묶음에 호감도가 높을 때/낮을 때 대사를 섞어서 고른다.
 * - 기질: 분석가(NT) · 외교관(NF) · 관리자(SJ) · 탐험가(SP), 성격 정보가 없으면 기본 대사
 */
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

export type Temperament = 'NT' | 'NF' | 'SJ' | 'SP';

export const temperamentOf = (p: any): Temperament | null => {
    const m = String(p?.personality || p?.mbti || '').toUpperCase().match(/[EI]([NS])([TF])([JP])/);
    if (!m) return null;
    if (m[1] === 'N') return m[2] === 'T' ? 'NT' : 'NF';
    return m[3] === 'J' ? 'SJ' : 'SP';
};

type VoiceKind = 'return_good' | 'return_bad' | 'letter_ps' | 'promoted' | 'confess' | 'confess_reply';

const POOLS: Record<VoiceKind, Record<Temperament, string[]>> = {
    return_good: {
        NT: ['계획대로 끝났습니다. 결과는 여기 정리해 뒀어요.', '변수가 좀 있었지만 전부 계산 안이었죠.'],
        NF: ['모두 무사해서 다행이에요. 돌아올 생각에 힘이 났어요.', '이야기하고 싶은 게 잔뜩 생겼어요! 들어 줄 거죠?'],
        SJ: ['임무 완수했습니다. 보고드립니다!', '맡기신 일, 빈틈없이 처리했습니다.'],
        SP: ['하하, 별거 아니던데요? 다음엔 더 센 걸로 주세요!', '재밌었어요! 성과도 두둑하게 챙겨 왔죠.'],
    },
    return_bad: {
        NT: ['…예측이 빗나갔습니다. 다음엔 변수를 줄이겠습니다.', '실패 원인은 분석해 뒀어요. 같은 실수는 안 합니다.'],
        NF: ['죄송해요… 기대에 못 미쳐서 마음이 무거워요.', '다들 지쳐 버렸어요. 제가 더 잘했어야 했는데.'],
        SJ: ['면목 없습니다. 제 불찰입니다.', '절차대로 했는데도… 죄송합니다.'],
        SP: ['에이, 이번엔 운이 없었네요. 다음엔 꼭!', '쳇, 아깝다! 한 번만 더 보내 주세요.'],
    },
    letter_ps: {
        NT: ['추신: 다음 여정에 쓸 만한 정보를 정리해 두었어요.', '추신: 요즘 새로운 전술을 연구 중이에요. 다음에 보여 줄게요.'],
        NF: ['추신: 밤하늘 별을 보며 당신 생각을 했어요.', '추신: 당신이 웃는 얼굴을 빨리 보고 싶어요.'],
        SJ: ['추신: 끼니 거르지 말고, 장비 점검 꼭 하세요.', '추신: 맡은 일은 걱정 마세요. 잘 챙기고 있어요.'],
        SP: ['추신: 돌아오면 같이 맛있는 거 먹으러 가요!', '추신: 여기 엄청 재밌는 데 발견했어요. 같이 가요!'],
    },
    promoted: {
        NT: ['효율을 계속 개선했더니 결과가 따라오더군요.', '이 정도는 예상 범위였어요. 그래도 기쁘네요.'],
        NF: ['모두가 편히 지냈으면 하는 마음으로 했을 뿐인데… 기뻐요!', '알아봐 주셔서 고마워요. 더 힘낼게요!'],
        SJ: ['매일 같은 시간, 같은 순서로 성실히 한 결과입니다.', '앞으로도 흐트러짐 없이 관리하겠습니다.'],
        SP: ['헤헤, 제 손재주 봤죠? 다음 단계도 금방이에요!', '하다 보니 재밌어서 실력이 늘었어요!'],
    },
    confess: {
        NT: ['논리적으로 따져 봐도 결론은 하나야. 너를 좋아해.', '오래 생각했어. 이건 착각이 아니야. 좋아해.'],
        NF: ['네 곁에 있으면 세상이 따뜻해져. 좋아해.', '처음 본 날부터 마음이 자꾸 너한테로 가.'],
        SJ: ['앞으로도 쭉 네 곁을 지키고 싶어. 진지하게 만나 보자.', '책임지고 아껴 줄게. 나랑 사귀자.'],
        SP: ['에잇, 돌려 말하는 거 못 하겠다. 좋아해!', '같이 있으면 제일 재밌어. 우리 사귈래?'],
    },
    confess_reply: {
        NT: ['…나도 같은 결론이었어.', '확률을 따져 볼 필요도 없네. 좋아.'],
        NF: ['…그 말, 계속 기다렸어.', '나도야. 정말… 정말 기뻐.'],
        SJ: ['그래. 나도 진지하게 생각하고 있었어.', '좋아. 잘 부탁해.'],
        SP: ['헤헤, 늦었잖아! 당연히 좋지!', '진짜? 그럼 오늘부터 1일이다!'],
    },
};

/** 호감도가 아주 높거나 낮을 때 끼어드는 대사 ({p}: 플레이어 이름) */
const AFFECTION_LINES: Partial<Record<VoiceKind, { high: string[]; low: string[] }>> = {
    return_good: { high: ['{p}님 얼굴 보니까 피로가 싹 풀리네요.', '역시 돌아올 곳이 있다는 게 좋네요, {p}님.'], low: ['…일은 끝냈습니다. 그럼.', '보상은 챙겨 주시겠죠.'] },
    return_bad: { high: ['{p}님 실망시키기 싫었는데…', '다음엔 꼭 웃게 해 드릴게요, {p}님.'], low: ['…애초에 무리한 임무였어요.', '할 만큼은 했습니다.'] },
};

/**
 * 동료의 기질·호감도에 맞는 대사 하나를 고른다.
 * 성격 정보가 없으면 fallback 중에서 고른다.
 */
export const voiceLine = (p: any, kind: VoiceKind, fallback: string[], playerName = ''): string => {
    const t = temperamentOf(p);
    const aff = Number(p?.affection ?? 50);
    const tier = AFFECTION_LINES[kind];
    let pool = t ? [...POOLS[kind][t], ...fallback.slice(0, 1)] : fallback;
    if (tier && aff >= 80) pool = [...pool, ...tier.high];
    if (tier && aff <= 20) pool = [...pool, ...tier.low];
    return pick(pool.length ? pool : fallback).replace(/\{p\}/g, playerName);
};
