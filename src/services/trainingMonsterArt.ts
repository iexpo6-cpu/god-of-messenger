/**
 * 학교 시범 전투·시험에 나오는 훈련용 몬스터 그림.
 * 원래 그림 주소가 없어서 새로 그린 그림을 게임에 담았다 (public/assets/visuals/characters/<id>.webp).
 * 주소 모양을 i.ibb.co/<id>/ 로 맞춰 두면 동작 시트(monsterSheets)와 담아 둔 그림(localAppearance)이 그대로 연결된다
 */
const url = (id: string) => `https://i.ibb.co/${id}/training.png`;

const ART: [RegExp, string][] = [
    [/특급|수석/, url('TRN00006')],
    [/강화 전투 시뮬레이터/, url('TRN00004')],
    [/상급 평가 로봇/, url('TRN00005')],
    [/실전 평가 골렘/, url('TRN00003')],
    [/정예 훈련용 허수아비/, url('TRN00002')],
    [/훈련용 마물/, url('TRN00001')],
];

/** 이름으로 훈련용 몬스터 그림 주소를 찾는다 (해당 없으면 undefined) */
export const trainingMonsterVisual = (name?: string): string | undefined =>
    name ? ART.find(([re]) => re.test(name))?.[1] : undefined;
