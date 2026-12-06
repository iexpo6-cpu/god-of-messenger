/**
 * 길잡이 고정 대본 — 엘라의 신탁 1~5막 (docs/GUIDE_DESIGN.md)
 * {name} 은 플레이어 이름으로 바뀐다. AI 색입히기(6단계)는 이 대본 뒤에 한두 문장을 덧붙인다.
 */
import { Character, GuideAct } from '../types';
import { isGuideForkReady } from './guideService';

export interface GuideDialogue {
  id: string;
  act?: GuideAct;
  speaker: string;
  title: string;
  lines: string[];
}

export const ELLA_SPEAKER = '절대 신 엘라';

export const GUIDE_DIALOGUES: GuideDialogue[] = [
  {
    id: 'act1_start', act: 1, speaker: ELLA_SPEAKER, title: '1막 · 계시',
    lines: [
      '…들리느냐, {name}. 나는 엘라. 이 세계를 빚고, 지금도 지켜보는 자.',
      '수많은 영혼 가운데 너의 빛이 유독 흔들리는구나. 아직은 작고 여린 불씨지만.',
      '서두를 것 없다. 먼저 배우고, 먼저 싸워 보거라. 학교의 문을 두드리고, 성 밖의 짐승을 상대해 보아라.',
      '그리고 네 안에 잠든 첫 번째 문 — 퍼스트 클래스의 해방을 열어라. 그때 다시 너를 부르겠다.',
    ],
  },
  {
    id: 'act2_start', act: 2, speaker: ELLA_SPEAKER, title: '2막 · 수련',
    lines: [
      '첫 문을 열었구나, {name}. 네 빛이 한결 또렷해졌다.',
      '허나 홀로 걷는 길은 멀리 가지 못한다. 등을 맡길 동료를 찾아라.',
      '손에 쥔 무기와도 친해지거라. 칼끝이 마음을 따라올 때까지.',
      '진화의 시련을 넘어 두 번째 문을 열면, 세상은 너를 조금 다르게 부를 것이다.',
    ],
  },
  {
    id: 'act3_start', act: 3, speaker: ELLA_SPEAKER, title: '3막 · 시련',
    lines: [
      '이제 너는 이름 없는 자가 아니다, {name}. 사람들이 네 이야기를 하기 시작했다.',
      '도시 깊은 곳, 던전의 끝에는 오래 잠든 것들이 있다. 그 심장부를 정복해 보아라.',
      '너의 신력은 아직 날것이다. 결계를 다듬어 신력을 방패로 삼는 법을 익혀라.',
      '그리고 라스트 클래스 — 인간이 닿을 수 있는 경계까지 올라오너라.',
    ],
  },
  {
    id: 'act4_start', act: 4, speaker: ELLA_SPEAKER, title: '4막 · 세계',
    lines: [
      '경계에 닿은 자여. 이제 네가 태어난 땅만이 세계가 아님을 알 때다.',
      '바다와 하늘을 건너 다른 대륙을 밟아 보아라. 그곳의 사람들도 같은 하늘 아래 산다.',
      '그리고… 마계. 내 빛이 닿지 않는 땅. 그들이 왜 이 세계를 넘보는지, 네 눈으로 확인하거라.',
      '무엇을 보든 판단은 네 몫이다, {name}. 나는 다만 지켜볼 뿐이니.',
    ],
  },
  {
    id: 'act5_start', act: 5, speaker: ELLA_SPEAKER, title: '5막 · 전야',
    lines: [
      '{name}. 너는 내가 기대한 것보다 멀리 왔다.',
      '곧 갈림길이 열린다. 천 번째 계단(Lv1000)에 오르면, 너는 둘 중 하나를 골라야 한다.',
      '내 곁에서 신의 사자가 되어 언젠가 이 자리를 이을 것인가. 혹은 마계의 부름에 답해 나에게 칼을 겨눌 것인가.',
      '어느 쪽이든 돌이킬 수 없다. 너와 함께하는 이들도 같은 길을 걷게 된다.',
      '그러니 마지막 해방을 마치고, 충분히 생각한 뒤 올라오너라. 기다리고 있겠다.',
    ],
  },
  {
    id: 'fork_choice', speaker: ELLA_SPEAKER, title: '갈림길',
    lines: [
      '마침내 천 번째 계단에 올랐구나, {name}.',
      '이제 고를 때다. 빛의 길을 걸으면 너는 신의 사자가 되어, 언젠가 이 자리를 이어받거나 — 혹은 빼앗게 될 것이다.',
      '어둠의 길을 걸으면 마신 임페리얼이 너를 이끌 것이다. 그 끝에서 너는 나를 쓰러뜨리려 하겠지.',
      '어느 쪽을 고르든 나는 너를 원망하지 않는다. 다만 한 번 고른 길은 되돌릴 수 없고, 너의 동료들도 같은 길을 걷게 된다.',
    ],
  },
  {
    id: 'fork_light', speaker: ELLA_SPEAKER, title: '신계의 길',
    lines: [
      '빛을 골랐구나. 고맙다, {name}.',
      '이제부터는 너와 같은 신력을 지닌 사자가 너를 이끌 것이다. 신계의 신의 거처, 각성의 제단으로 가거라.',
      '파이널 해방을 마치고, 네 계통의 신화 장비를 갖추고, 계통의 재료를 바치면 — 너는 신의 사자로 임명된다.',
    ],
  },
  {
    id: 'fork_dark', speaker: ELLA_SPEAKER, title: '마계의 길',
    lines: [
      '…그렇구나. 어둠을 골랐구나, {name}.',
      '이제 내 목소리는 점점 멀어질 것이다. 마신 임페리얼이 너를 부를 테니.',
      '마계의 핵을 몸에 지니고, 철혈왕의 달빛 조각 열 개를 모아, 제11제너럴 루나스를 쓰러뜨려라. 그것이 그들의 시험이다.',
      '다음에 만날 때 우리는 적이겠지. 그래도… 네 여정이 헛되지 않기를.',
    ],
  },
];

const DIALOGUE_BY_ID = new Map(GUIDE_DIALOGUES.map(d => [d.id, d]));
export const getGuideDialogue = (id: string) => DIALOGUE_BY_ID.get(id);

export const renderGuideLine = (line: string, char: Pick<Character, 'name'>) =>
  line.replace(/\{name\}/g, char.name || '그대');

/**
 * 지금 자동으로 띄워야 할 대사
 * 1) 현재 막 시작 대사를 아직 안 봤으면 그것
 * 2) Lv1000에 닿았고 길을 안 골랐으면 갈림길 (한 번만 자동, 이후는 "신탁" 버튼으로)
 */
export const getPendingGuideDialogueId = (char: Character): string | undefined => {
  const guide = char.guide;
  if (!guide || guide.path) return undefined;
  const actId = `act${guide.act}_start`;
  if (DIALOGUE_BY_ID.has(actId) && !guide.seenDialogues.includes(actId)) return actId;
  if (isGuideForkReady(char) && !guide.seenDialogues.includes('fork_choice')) return 'fork_choice';
  return undefined;
};

/** 다시 보기에서 열 수 있는 대사 (현재 막까지 + 갈림길) */
export const getUnlockedGuideDialogues = (char: Character): GuideDialogue[] => {
  const guide = char.guide;
  const act = guide?.act || 1;
  const forkOpen = !!guide && (isGuideForkReady(char) || !!guide.path);
  return GUIDE_DIALOGUES.filter(d => {
    if (d.act) return d.act <= act;
    if (d.id === 'fork_choice') return forkOpen;
    if (d.id === 'fork_light') return guide?.path === 'light';
    if (d.id === 'fork_dark') return guide?.path === 'dark';
    return false;
  });
};
