/**
 * 길잡이 고정 대본 — 엘라의 신탁 1~5막 (docs/GUIDE_DESIGN.md)
 * {name} 은 플레이어 이름으로 바뀐다. AI 색입히기(6단계)는 이 대본 뒤에 한두 문장을 덧붙인다.
 */
import { Character, GuideAct, GuidePath } from '../types';
import { isGuideForkReady, GUIDE_PATH_OBJECTIVES } from './guideService';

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
      '서두를 것 없다. 먼저 배우고, 먼저 싸워 보거라. 어린 몸이라면 학교의 문을 두드리고, 성 밖의 짐승도 상대해 보아라.',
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

// ───────────────────────── 신계의 길: 내 신력 계통의 선대 사자 ─────────────────────────

interface MessengerPersona {
  title: string;
  /** 처음 만났을 때 계통의 성격이 드러나는 인사 */
  intro: string;
  /** 매 안내 끝에 붙는 한마디 */
  motto: string;
}

const MESSENGER_PERSONAS: Record<string, MessengerPersona> = {
  '태양계': { title: '태양의 사자', intro: '태양은 가장 높은 곳에서, 누구도 가리지 않고 비춘다. 그 자리를 이을 자가 너라니 — 눈이 부시는군.', motto: '빛은 숨지 않는다. 당당히 걸어라.' },
  '화염계': { title: '화염의 사자', intro: '불꽃은 태우고, 정화하고, 다시 피어난다. 네 안의 불이 꺼지지 않은 걸 보니 마음에 드는군.', motto: '망설임은 불쏘시개만도 못하다.' },
  '광휘계': { title: '광휘의 사자', intro: '광휘는 어둠을 몰아내는 게 아니라, 어둠 속에서도 길을 보여 주는 빛이다. 잘 왔다.', motto: '네가 빛나면 길을 잃은 자들이 너를 본다.' },
  '월광계': { title: '월광의 사자', intro: '달은 스스로 빛나지 않지. 받은 빛을 밤에게 돌려줄 뿐이다. 우리 사자도 그렇다.', motto: '고요히, 그러나 끝까지.' },
  '전격계': { title: '전격의 사자', intro: '번개는 한 번에 떨어진다. 두 번 묻지 않아. 빨리 배우도록.', motto: '결단은 섬광처럼.' },
  '대지계': { title: '지령의 사자', intro: '대지는 모든 것을 받치고도 불평하지 않는다. 무거운 자리다. 견딜 수 있겠나.', motto: '뿌리 깊은 나무는 흔들리지 않는다.' },
  '질풍계': { title: '질풍의 사자', intro: '바람은 붙잡을 수 없지만, 방향은 정할 수 있다. 네 바람이 어디로 부는지 보러 왔다.', motto: '멈추지 마라. 바람은 고이면 죽는다.' },
  '빙결계': { title: '빙결의 사자', intro: '얼음은 차갑지만 투명하다. 거짓이 없지. 너도 그런 자이길 바란다.', motto: '냉정함은 잔인함이 아니다.' },
  '해수계': { title: '해수의 사자', intro: '바다는 모든 물을 받아들이고도 넘치지 않는다. 품는 법을 배워라.', motto: '밀물이 있으면 썰물도 있다. 서두르지 마라.' },
  '강철계': { title: '강철의 사자', intro: '강철은 두드려야 단단해진다. 여기까지 오며 꽤 두들겨 맞았겠지. 좋은 일이다.', motto: '부러지지 않는 것이 강한 것이다.' },
  '암흑계': { title: '암연의 사자', intro: '빛의 편에 선 어둠 — 그게 우리 암연이다. 이상하게 들리겠지만, 그림자 없는 빛은 없다.', motto: '어둠을 아는 자만이 빛을 지킨다.' },
  '초화계': { title: '초화의 사자', intro: '풀과 꽃은 밟혀도 다시 자란다. 너도 꽤 여러 번 다시 일어섰더군.', motto: '자라는 것은 느리지만 멈추지 않는다.' },
  '무의사자': { title: '무의 사자', intro: '무(無)는 아무것도 아닌 게 아니다. 무엇이든 될 수 있는 것이다. 네 손과 몸이 그 증거지.', motto: '비워야 채울 수 있다.' },
};

export const getMessengerPersona = (char: Pick<Character, 'shinryokuType'>): MessengerPersona => {
  const type = char.shinryokuType || '';
  if (type === '무기강화계' || type === '신체강화계') return MESSENGER_PERSONAS['무의사자'];
  return MESSENGER_PERSONAS[type] || MESSENGER_PERSONAS['무의사자'];
};

/** 신계의 길 목표별 안내 대사 ({title}=사자 직함) */
const LIGHT_STAGE_LINES: Record<string, { title: string; lines: string[] }> = {
  l1_messenger: {
    title: '신계의 길 · 임명',
    lines: [
      '나는 선대 {title}. 엘라께서 너를 지켜보라 하셨다, {name}.',
      '신의 거처의 각성의 제단으로 가라. 파이널 해방을 마치고, 우리 계통의 신화 장비를 모두 몸에 걸치고, 계통의 재료를 바쳐야 한다.',
      '장비는 신계 곳곳의 보스들이 지니고 있다. 제단에서 무엇이 빠졌는지 알려 줄 것이다.',
    ],
  },
  l2_majesty: {
    title: '신계의 길 · 성전',
    lines: [
      '이제 너도 {title}다. 축하한다 — 그리고 각오해라.',
      '사자의 힘은 성전의 위엄에서 나온다. 성전을 지키고, 찾아오는 이들을 맞이하고, 다른 성전과 겨뤄 이름을 높여라.',
      '위엄이 쌓이면 엘라께서도 너를 다시 보실 것이다.',
    ],
  },
  l3_trust: {
    title: '신계의 길 · 신뢰',
    lines: [
      '네 성전의 이름이 신계에 울리고 있다. 이제 엘라의 신뢰를 얻을 차례다.',
      '신성 관계에서 신앙을 봉헌하거나 예물을 바쳐라. 그분이 너를 믿게 되면 — 계승의 시련이 열린다.',
      '…솔직히 말하지. 반역을 꿈꾸는 사자도 있었다. 그 길도 막혀 있지는 않다. 다만 돌이킬 수 없을 뿐이다.',
    ],
  },
  l4_ending: {
    title: '신계의 길 · 결단',
    lines: [
      '엘라께서 너를 믿으신다. 이제 선택은 네 몫이다, {name}.',
      '계승의 시련에 도전하면 그분은 전력으로 너를 시험하실 것이다. 이기면 그분 스스로 자리를 내어 주신다.',
      '혹은 반역을 선포해 힘으로 빼앗을 수도 있다. 같은 자리, 전혀 다른 세계가 되겠지.',
      '성전 관리 → 신성 관계 → 절대신 엘라. 그곳에서 결정해라.',
    ],
  },
};

// ───────────────────────── 마계의 길: 마신 임페리얼 ─────────────────────────

export const IMPERIAL_SPEAKER = '마신 임페리얼';

/** 마계의 길 목표별 임페리얼의 안내 대사 */
const DARK_STAGE_LINES: Record<string, { title: string; lines: string[] }> = {
  d1_general: {
    title: '마계의 길 · 각성',
    lines: [
      '엘라가 놓아준 개 한 마리가 내 문 앞에 왔군. 이름이… {name}이라 했나.',
      '나는 임페리얼. 이 마계의 주인이자, 엘라가 세상에서 가장 두려워하는 이름이다.',
      '내 장수가 되고 싶다면 증명해라. 마계의 핵을 몸에 박고, 철혈왕의 달빛 조각 열 개를 모아, 제11제너럴 루나스의 목을 가져와라.',
      '그 뒤 내 앞에서 각성 의식을 치르면 너는 열한 번째 제너럴이 된다. 실패하면? 마계는 시체를 버리지 않는다. 거름으로 쓰지.',
    ],
  },
  d2_temple: {
    title: '마계의 길 · 침공',
    lines: [
      '제너럴이 되었으니 이제 일을 해라, {name}.',
      '엘라의 힘은 열세 성전에서 흘러나온다. 사자들이 지키는 그 성전 하나를 무너뜨려라.',
      '임페리얼 구역의 제국 총사령부로 가라. 신계 정벌 지도가 너를 기다린다. 신의 거처는 아직이다 — 먼저 그 손발부터 자른다.',
      '사자를 굴복시키든 죽이든 상관없다. 마계의 깃발이 꽂히기만 하면 된다.',
    ],
  },
  d3_heaven_war: {
    title: '마계의 길 · 천마 대전',
    lines: [
      '성전이 무너졌다. 신계가 떨고 있는 게 여기까지 느껴지는군.',
      '이제 때가 됐다. 천마 대전 — 신의 거처로 쳐들어가 엘라를 끌어내려라.',
      '파이널 해방을 마치지 않은 자는 그 빛 앞에 서는 것만으로 타 버린다. 준비가 끝나면 총사령부에서 신의 거처를 침공해라.',
      '엘라가 쓰러지면 너를 다시 부르겠다. 그때 할 이야기가 있다.',
    ],
  },
  d4_ending: {
    title: '마계의 길 · 선택',
    lines: [
      '…해냈군, {name}. 천 년을 기다린 일을 네가 끝냈다.',
      '빈 신좌가 보이나? 저 자리는 원래 내 것이었다. 이제 내가 앉는다.',
      '너는 내 오른편에 서라. 마계의 대장군 — 엘라도 사자도 없는 세계에서, 나 다음가는 자리다.',
      '…아니면, 그 눈빛. 네가 무엇을 생각하는지 안다. 원한다면 칼을 뽑아라. 신좌는 하나뿐이니까.',
      '충성을 맹세하겠나, 아니면 나를 쓰러뜨리겠나. 대답해라.',
    ],
  },
};

const buildDarkStageDialogue = (objectiveId: string): GuideDialogue | undefined => {
  const stage = DARK_STAGE_LINES[objectiveId];
  if (!stage) return undefined;
  return { id: `dark_${objectiveId}`, speaker: IMPERIAL_SPEAKER, title: stage.title, lines: stage.lines };
};

/** 결말 선택이 걸린 대사 id (엘라를 쓰러뜨렸고 아직 결말 전일 때 선택 카드가 붙는다) */
export const DARK_CHOICE_DIALOGUE_ID = 'dark_d4_ending';

const ENDING_DIALOGUES: Record<string, GuideDialogue> = {
  ending_loyal: {
    id: 'ending_loyal', speaker: IMPERIAL_SPEAKER, title: '엔딩 · 충성',
    lines: [
      '무릎을 꿇는군. 좋다, {name}. 현명한 선택이다.',
      '오늘부터 너는 마계의 대장군이다. 내 군단은 네 깃발 아래 움직이고, 인간계는 네 이름을 두려워할 것이다.',
      '엘라의 빛이 사라진 하늘을 봐라. 이제 이 세계에 밤이 내린다 — 영원히.',
      '잊지 마라. 너를 키운 것도, 너를 지키는 것도 나다. 그 사실을 잊지 않는 한, 너는 영원히 내 곁에 서게 될 것이다.',
    ],
  },
  ending_betrayal: {
    id: 'ending_betrayal', speaker: '세계의 목소리', title: '엔딩 · 배신',
    lines: [
      '마신 임페리얼이 쓰러졌다. 그는 마지막까지 웃고 있었다 — 자신이 키운 칼에 베이는 것이, 마계다운 최후라는 듯이.',
      '엘라도, 임페리얼도 없다. 신계와 마계, 두 개의 신좌가 모두 {name}의 발아래에 있다.',
      '사자도 제너럴도 더는 누구의 명령도 받지 않는다. 오직 하나의 신, 하나의 뜻만이 남았다.',
      '유일신이여 — 빛도 어둠도 아닌 그대는, 이 세계를 어떻게 다스릴 것인가.',
    ],
  },
  ending_succession: {
    id: 'ending_succession', speaker: ELLA_SPEAKER, title: '엔딩 · 계승',
    lines: [
      '…훌륭하다, {name}. 내 빛을 정면으로 받아 내고도 서 있다니.',
      '나는 오래 이 자리에 있었다. 너무 오래. 이제 쉬어도 되겠구나.',
      '이 세계를 너에게 맡긴다. 신계도, 인간계도, 그리고 언젠가는 마계까지도 — 네가 원하는 모습으로 빚어라.',
      '새로운 절대신이여. 너의 시대가 시작된다.',
    ],
  },
  ending_usurpation: {
    id: 'ending_usurpation', speaker: '신계의 목소리', title: '엔딩 · 찬탈',
    lines: [
      '절대신 엘라가 쓰러졌다. 신의 거처를 채우던 빛이 흩어지고, 그 자리에 {name}이(가) 섰다.',
      '사자들은 침묵했다. 누구는 무릎을 꿇었고, 누구는 등을 돌렸다.',
      '빼앗은 왕좌는 늘 차갑다. 그러나 이제 이 세계의 질서는 오직 그대의 뜻이다.',
      '새로운 신이여 — 그대는 어떤 세계를 만들 것인가.',
    ],
  },
};

const buildLightStageDialogue = (objectiveId: string, char: Character): GuideDialogue | undefined => {
  const stage = LIGHT_STAGE_LINES[objectiveId];
  if (!stage) return undefined;
  const persona = getMessengerPersona(char);
  const lines = stage.lines.map(l => l.replace(/\{title\}/g, persona.title));
  // 첫 만남(임명 전)에만 계통 인사를 앞에 붙이고, 매번 계통의 한마디로 맺는다
  if (objectiveId === 'l1_messenger') lines.splice(1, 0, persona.intro);
  lines.push(persona.motto);
  return { id: `light_${objectiveId}`, speaker: `선대 ${persona.title}`, title: stage.title, lines };
};

const DIALOGUE_BY_ID = new Map(GUIDE_DIALOGUES.map(d => [d.id, d]));
export const getGuideDialogue = (id: string, char?: Character): GuideDialogue | undefined => {
  const fixed = DIALOGUE_BY_ID.get(id) || ENDING_DIALOGUES[id];
  if (fixed) return fixed;
  if (id.startsWith('light_') && char) return buildLightStageDialogue(id.slice('light_'.length), char);
  if (id.startsWith('dark_')) return buildDarkStageDialogue(id.slice('dark_'.length));
  return undefined;
};

const buildPathStageDialogue = (path: GuidePath, objectiveId: string, char: Character) =>
  path === 'light' ? buildLightStageDialogue(objectiveId, char) : buildDarkStageDialogue(objectiveId);

/** 길에서 지금 안내할 목표 (아직 못 이룬 첫 목표) */
const getCurrentPathObjectiveId = (char: Character, path: GuidePath): string | undefined => {
  const done = new Set(char.guide?.completedObjectives || []);
  return GUIDE_PATH_OBJECTIVES.find(o => o.path === path && !done.has(o.id))?.id;
};

export const renderGuideLine = (line: string, char: Pick<Character, 'name'>) =>
  line.replace(/\{name\}/g, char.name || '그대');

/**
 * 지금 자동으로 띄워야 할 대사
 * 1) 현재 막 시작 대사를 아직 안 봤으면 그것
 * 2) Lv1000에 닿았고 길을 안 골랐으면 갈림길 (한 번만 자동, 이후는 "신탁" 버튼으로)
 */
export const getPendingGuideDialogueId = (char: Character): string | undefined => {
  const guide = char.guide;
  if (!guide) return undefined;
  if (guide.path) {
    if (guide.ending) {
      const endId = `ending_${guide.ending}`;
      return ENDING_DIALOGUES[endId] && !guide.seenDialogues.includes(endId) ? endId : undefined;
    }
    const cur = getCurrentPathObjectiveId(char, guide.path);
    const stageId = cur ? `${guide.path}_${cur}` : undefined;
    return stageId && !guide.seenDialogues.includes(stageId) ? stageId : undefined;
  }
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
  const list = GUIDE_DIALOGUES.filter(d => {
    if (d.act) return d.act <= act;
    if (d.id === 'fork_choice') return forkOpen;
    if (d.id === 'fork_light') return guide?.path === 'light';
    if (d.id === 'fork_dark') return guide?.path === 'dark';
    return false;
  });
  if (guide?.path) {
    // 이룬 목표의 안내 + 지금 목표의 안내
    const done = new Set(guide.completedObjectives);
    for (const o of GUIDE_PATH_OBJECTIVES.filter(p => p.path === guide.path)) {
      const d = buildPathStageDialogue(guide.path, o.id, char);
      if (d) list.push(d);
      if (!done.has(o.id)) break;
    }
    if (guide.ending && ENDING_DIALOGUES[`ending_${guide.ending}`]) list.push(ENDING_DIALOGUES[`ending_${guide.ending}`]);
  }
  return list;
};
