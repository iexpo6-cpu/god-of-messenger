/**
 * 교내 돌발 사건 — 학교 활동(수업·독서·교류)을 마친 뒤 가끔 일어나는 짧은 선택 사건.
 *
 * - 재학생만, 마지막 사건 뒤 5일이 지나야 다시 일어난다. 확률은 30%.
 * - 선택지마다 결과가 다르고, 일부는 능력치 판정(내 능력치 중 강한 쪽일수록 성공률↑)을 거친다.
 * - 보상·벌칙은 작다: 능력치 +1~2, 평판, 담임·학우 호감도, 경고, 체력 감소, 소액 골드.
 * - 해결하면 이번 달 과제('돌발 사건 해결')에도 반영된다.
 */
import { Character, Enemy, SimpleStudent } from '../types';
import { getHuntBandsForLocation, getMonsterInfo, getMonsterPoolForBand, NATION_THEMES } from '../monsterfield';
import { generateEnemyStats } from '../utils';
import { recordSchoolActivity } from './schoolMonthlyTaskService';

export const INCIDENT_COOLDOWN_DAYS = 5;
export const INCIDENT_CHANCE = 0.3;

type StatKey = 'str' | 'int' | 'wis' | 'agi' | 'def';

interface IncidentEffect {
  stat?: Partial<Record<StatKey | 'ctrl', number>>;
  rep?: number;
  teacher?: number;
  mate?: number;
  warning?: number;
  gold?: number;
  /** 최대 체력 대비 비율 (0.1 = 10% 감소) */
  hpLossRatio?: number;
}

interface IncidentOutcome {
  text: string;
  effect: IncidentEffect;
}

interface IncidentOptionDef {
  label: string;
  /** 판정 능력치 — 없으면 항상 success */
  check?: StatKey;
  /** 판정 없이 확률로만 갈리는 경우 (예: 들킬 확률) */
  failChance?: number;
  success: IncidentOutcome;
  fail?: IncidentOutcome;
}

type SceneCast = 'mate' | 'teacher' | 'senior' | 'other_student';

interface IncidentDef {
  id: string;
  emoji: string;
  title: string;
  /** {mate} 학우 이름, {teacher} 담임 이름 */
  text: string;
  /** 캔버스 연출: 누가 걸어와서 무슨 말을 하는지 ({player} = 플레이어 이름) */
  scene: { cast: SceneCast[]; lines: { who: SceneCast | 'player'; text: string }[] };
  options: IncidentOptionDef[];
}

const INCIDENTS: IncidentDef[] = [
  {
    id: 'hallway_fight', emoji: '👊', title: '복도의 주먹다짐',
    text: '복도 끝에서 고함이 들린다. {mate}이(가) 옆 반 학생과 멱살을 잡고 있다. 구경꾼들이 몰려든다.',
    scene: { cast: ['mate', 'other_student'], lines: [{ who: 'other_student', text: '너 방금 뭐라고 했어?! 다시 말해 봐!' }, { who: 'mate', text: '{player}! 마침 잘 왔어. 얘가 먼저 시비 걸었다고!' }] },
    options: [
      { label: '사이에 끼어들어 말린다', check: 'str',
        success: { text: '두 사람을 단숨에 떼어 놓았다. {mate}이(가) 고맙다며 고개를 숙이고, 지켜보던 학생들이 술렁인다.', effect: { rep: 2, mate: 6, stat: { str: 1 } } },
        fail: { text: '말리다가 엉뚱한 주먹에 맞고 말았다. 그래도 싸움은 멈췄다.', effect: { hpLossRatio: 0.1, mate: 3, rep: 1 } } },
      { label: '교관을 부르러 달려간다',
        success: { text: '교관이 도착해 상황을 정리했다. {teacher} 선생님이 침착한 판단이었다고 칭찬한다.', effect: { teacher: 3, rep: 1 } } },
      { label: '못 본 척 지나간다',
        success: { text: '모른 척 지나쳤다. 나중에 {mate}이(가) 서운한 눈치다.', effect: { mate: -4 } } },
    ],
  },
  {
    id: 'lost_wallet', emoji: '👛', title: '주인 없는 지갑',
    text: '강의실 의자 밑에서 두툼한 지갑을 주웠다. 이름표에는 {mate}의 이름이 적혀 있다.',
    scene: { cast: ['mate'], lines: [{ who: 'mate', text: '어라… 내 지갑 어디 갔지? 분명 강의실에 뒀는데…' }, { who: 'player', text: '(의자 밑에 지갑이 떨어져 있다. 이름표를 보니…)' }] },
    options: [
      { label: '직접 찾아가 돌려준다',
        success: { text: '{mate}이(가) 거의 울 뻔하며 고마워한다. 간식이라도 사겠다며 끈질기게 따라온다.', effect: { mate: 10, rep: 1 } } },
      { label: '교무실 분실물 함에 맡긴다',
        success: { text: '분실물 함에 맡겼다. {teacher} 선생님이 바른 행동이라며 기록해 둔다.', effect: { teacher: 2, rep: 2 } } },
      { label: '돈만 슬쩍 빼고 버린다', failChance: 0.35,
        success: { text: '아무도 보지 못했다… 주머니가 조금 무거워졌다.', effect: { gold: 300 } },
        fail: { text: 'CCTV 수정구에 딱 걸렸다. 교무실에 불려 가 경고를 받았다.', effect: { warning: 1, rep: -3, mate: -15, teacher: -5 } } },
    ],
  },
  {
    id: 'senior_bully', emoji: '😠', title: '선배의 시비',
    text: '매점 앞에서 덩치 큰 선배가 어깨를 툭 친다. "1학년이 왜 이렇게 건방져? 줄 맨 뒤로 가."',
    scene: { cast: ['senior'], lines: [{ who: 'senior', text: '어이, 1학년. 줄은 뒤에서부터 서는 거 몰라?' }, { who: 'senior', text: '뭘 쳐다봐? 건방지게.' }] },
    options: [
      { label: '정중히 사과하고 물러난다',
        success: { text: '고개를 숙이고 물러났다. 분하지만 큰일은 없었다. 참는 법도 수련이다.', effect: { stat: { wis: 1 } } } },
      { label: '"줄은 지키셔야죠." 맞선다', check: 'agi',
        success: { text: '선배의 손을 가볍게 피하자 주변에서 웃음이 터졌다. 선배는 얼굴을 붉히며 사라졌다.', effect: { rep: 3, stat: { agi: 1 } } },
        fail: { text: '선배의 주먹이 더 빨랐다. 코피를 닦으며 줄 맨 뒤로 갔다.', effect: { hpLossRatio: 0.15, rep: -1 } } },
    ],
  },
  {
    id: 'forbidden_note', emoji: '📜', title: '금서 필사본',
    text: '{mate}이(가) 주위를 살피며 낡은 필사본을 내민다. "도서관 금서 서고에서 베껴 온 거야. 같이 볼래?"',
    scene: { cast: ['mate'], lines: [{ who: 'mate', text: '{player}, 잠깐 이리 와 봐… 쉿!' }, { who: 'mate', text: '금서 서고에서 베껴 온 거야. 같이 볼래?' }] },
    options: [
      { label: '같이 몰래 읽는다', failChance: 0.35,
        success: { text: '위험한 문장들 사이에서 신력의 흐름을 어렴풋이 깨달았다.', effect: { stat: { ctrl: 2 }, mate: 5 } },
        fail: { text: '사감 선생님에게 걸렸다. 필사본은 압수되고 둘 다 경고를 받았다.', effect: { warning: 1, teacher: -5, mate: 3 } } },
      { label: '단호하게 거절한다',
        success: { text: '거절하자 {mate}은(는) 머쓱하게 웃으며 필사본을 집어넣었다.', effect: { stat: { wis: 1 }, mate: -2 } } },
    ],
  },
  {
    id: 'pop_quiz', emoji: '📝', title: '깜짝 쪽지 시험',
    text: '{teacher} 선생님이 들어오자마자 말한다. "책 덮으세요. 쪽지 시험 봅니다."',
    scene: { cast: ['teacher'], lines: [{ who: 'teacher', text: '자, 모두 자리에 앉으세요. 책 덮고!' }, { who: 'teacher', text: '깜짝 쪽지 시험입니다. 시간은 10분이에요.' }] },
    options: [
      { label: '실력대로 푼다', check: 'int',
        success: { text: '만점! 선생님이 이름을 부르며 칭찬했다.', effect: { rep: 2, teacher: 2, stat: { int: 1 } } },
        fail: { text: '절반도 못 풀었다… 다음엔 복습을 해야겠다.', effect: { rep: -1 } } },
      { label: '옆자리 답안지를 훔쳐본다', failChance: 0.4,
        success: { text: '무사히 넘어갔다. 점수는 괜찮지만 마음 한구석이 찜찜하다.', effect: { rep: 1 } },
        fail: { text: '"거기, 눈 어디 둡니까?" 답안지를 빼앗기고 경고를 받았다.', effect: { warning: 1, rep: -3, teacher: -4 } } },
    ],
  },
  {
    id: 'worried_mate', emoji: '😔', title: '학우의 고민',
    text: '방과 후, {mate}이(가) 혼자 운동장 벤치에 앉아 있다. 오늘따라 표정이 어둡다.',
    scene: { cast: ['mate'], lines: [{ who: 'mate', text: '…아, {player}. 언제 왔어?' }, { who: 'mate', text: '아니야, 별일 아니야… 그냥 좀.' }] },
    options: [
      { label: '옆에 앉아 이야기를 들어 준다',
        success: { text: '{mate}은(는) 고향 일로 걱정이 많았다고 털어놓았다. 이야기를 마치자 한결 편해 보인다.', effect: { mate: 12, stat: { wis: 1 } } } },
      { label: '"힘내!" 한마디 하고 지나간다',
        success: { text: '{mate}이(가) 억지로 웃어 보였다.', effect: { mate: 2 } } },
    ],
  },
  {
    id: 'stray_beast', emoji: '🐺', title: '교정에 들어온 새끼 마수',
    text: '훈련장 울타리 틈으로 새끼 마수가 들어와 학생들이 비명을 지른다. 작지만 이빨이 날카롭다.',
    scene: { cast: ['mate'], lines: [{ who: 'mate', text: '꺄악! {player}, 저, 저기! 마수가 들어왔어!' }, { who: 'player', text: '(울타리 틈으로 들어온 새끼 마수가 이빨을 드러낸다.)' }] },
    options: [
      { label: '직접 붙잡는다', check: 'agi',
        success: { text: '날렵하게 덮쳐 마수를 붙잡았다. 교관이 달려와 감탄한다.', effect: { rep: 2, stat: { agi: 1 } } },
        fail: { text: '마수에게 팔을 물렸다. 결국 교관이 잡았지만 상처가 욱신거린다.', effect: { hpLossRatio: 0.1, rep: 1 } } },
      { label: '방패를 들고 학생들을 막아선다', check: 'def',
        success: { text: '마수가 방패에 부딪혀 나동그라졌다. 뒤에 있던 {mate}이(가) 눈을 반짝인다.', effect: { rep: 2, mate: 5, stat: { def: 1 } } },
        fail: { text: '마수에게 밀려 넘어졌지만 모두 무사했다.', effect: { hpLossRatio: 0.08, mate: 3 } } },
      { label: '교관에게 알린다',
        success: { text: '교관이 마수를 잡아 숲으로 돌려보냈다. 신속한 보고였다.', effect: { teacher: 2 } } },
    ],
  },
  {
    id: 'teacher_errand', emoji: '📦', title: '담임의 부탁',
    text: '{teacher} 선생님이 교재 상자를 잔뜩 안고 비틀거린다. "아, 마침 잘 왔어요. 조금만 도와줄래요?"',
    scene: { cast: ['teacher'], lines: [{ who: 'teacher', text: '아이고, 상자가 생각보다 무겁네…' }, { who: 'teacher', text: '{player}, 마침 잘 왔어요. 조금만 도와줄래요?' }] },
    options: [
      { label: '상자를 번쩍 들어 옮긴다',
        success: { text: '교무실까지 옮겨 드렸다. 선생님이 사탕 하나를 쥐여 준다.', effect: { teacher: 4, stat: { str: 1 } } } },
      { label: '"지금 급해서요…" 핑계를 댄다',
        success: { text: '선생님은 괜찮다며 웃었지만, 조금 서운한 기색이다.', effect: { teacher: -2 } } },
    ],
  },
  {
    id: 'cafeteria_rush', emoji: '🍖', title: '한정 특식 쟁탈전',
    text: '오늘 학식은 한정 50인분 마수 고기 스튜! 종이 울리자마자 학생들이 식당으로 달린다. {mate}도 옆에서 달린다.',
    scene: { cast: ['mate'], lines: [{ who: 'mate', text: '{player}! 오늘 한정 특식이래, 마수 고기 스튜!' }, { who: 'mate', text: '50인분밖에 없대. 빨리 가자!' }] },
    options: [
      { label: '전력 질주한다', check: 'agi',
        success: { text: '1등으로 도착해 스튜를 받았다. 든든하다!', effect: { stat: { agi: 1 } } },
        fail: { text: '계단에서 미끄러져 무릎을 깠다. 스튜는 품절.', effect: { hpLossRatio: 0.05 } } },
      { label: '{mate}에게 자리를 양보한다',
        success: { text: '{mate}이(가) 스튜를 반 나눠 주었다. 함께 먹으니 더 맛있다.', effect: { mate: 8 } } },
    ],
  },
  {
    id: 'secret_training', emoji: '🌙', title: '밤의 연무장',
    text: '늦은 밤, 연무장에 불이 켜져 있다. {mate}이(가) 혼자 목검을 휘두르고 있다. "…봤어? 비밀로 해 줘."',
    scene: { cast: ['mate'], lines: [{ who: 'mate', text: '흡! 하앗! …하아, 하아.' }, { who: 'mate', text: '…헉, {player}? 봤어? 비, 비밀로 해 줘.' }] },
    options: [
      { label: '같이 수련하자고 제안한다', check: 'str',
        success: { text: '새벽까지 함께 땀을 흘렸다. 몸은 고되지만 실력이 늘었다.', effect: { stat: { str: 1, def: 1 }, mate: 8 } },
        fail: { text: '무리하다 손목을 삐끗했다. 그래도 {mate}과(와) 한층 가까워졌다.', effect: { hpLossRatio: 0.08, mate: 8 } } },
      { label: '비밀을 지켜 주고 돌아간다',
        success: { text: '조용히 문을 닫아 주었다. 다음 날 {mate}이(가) 고맙다는 눈빛을 보낸다.', effect: { mate: 5 } } },
    ],
  },
];

export interface SchoolIncidentOption {
  label: string;
  /** 판정이 있는 선택지면 "AGI 판정" 같은 짧은 표시 */
  tag?: string;
}

export interface SchoolIncident {
  defId: string;
  emoji: string;
  title: string;
  text: string;
  mateId?: string;
  mateName: string;
  options: SchoolIncidentOption[];
  scene: CampusSceneScript;
  /** 새끼 마수 사건에 흘러든 야외 사냥터 몬스터 */
  monster?: { name: string; url: string; shinryokuType: string };
}

/** 지금 도시 야외 사냥터의 가장 낮은 구역에서 한 마리를 고른다 */
const pickCub = (char: Character, rnd: () => number): SchoolIncident['monster'] => {
  const { region, nation, city } = char.currentLocation || ({} as Character['currentLocation']);
  const theme = NATION_THEMES[city] || NATION_THEMES[nation] || NATION_THEMES[region] || NATION_THEMES['default'];
  const pool = getMonsterPoolForBand(theme, getHuntBandsForLocation(nation, region, city)[0].id);
  const entry = pool[Math.floor(rnd() * pool.length)];
  if (!entry) return undefined;
  const info = getMonsterInfo(typeof entry === 'string' ? entry : entry.name);
  return { name: info.name, url: info.visualUrl, shinryokuType: info.shinryokuType || '무속성' };
};

/** 시비 거는 선배. 장면과 전투가 같은 모습이 되게 함께 쓴다 */
export const SENIOR = { name: '덩치 큰 선배', gender: 'male', age: '17세', race: '인간' };

/** 전투로 가는 선택지의 상대: 새끼 마수 또는 시비 건 선배. 학생 혼자서도 해볼 만한 세기 */
export const buildIncidentEnemy = (char: Character, incident: SchoolIncident): Enemy => {
  const level = Math.max(1, (char.level || 1) - 1);
  const stats = generateEnemyStats(level, 'normal');
  const beast = incident.monster;
  return {
    name: beast ? `새끼 ${beast.name}` : SENIOR.name,
    level,
    hp: stats.maxHp,
    maxHp: stats.maxHp,
    stats,
    statusEffects: [],
    visualUrl: beast?.url,
    shinryokuType: beast?.shinryokuType || '무속성',
    ...(beast ? {} : { gender: SENIOR.gender, age: SENIOR.age, race: SENIOR.race }),
  } as Enemy;
};

/** 캔버스 연출 대본: 등장인물이 플레이어 곁으로 걸어와 차례로 말한다 */
export interface CampusSceneScript {
  emoji: string;
  tone: 'positive' | 'negative' | 'warning' | 'special' | 'neutral';
  actors: { key: string; name: string; gender: 'male' | 'female' }[];
  /** speaker: actors[].key 또는 'player' */
  lines: { speaker: string; text: string }[];
}

const toSpriteGender = (g?: string): 'male' | 'female' => (g === '여성' || g === 'female' ? 'female' : 'male');

const STAT_TAG: Record<StatKey, string> = { str: 'STR', int: 'INT', wis: 'WIS', agi: 'AGI', def: 'DEF' };

const daysBetween = (a: string, b: string) => {
  const d = (new Date(b).getTime() - new Date(a).getTime()) / 86400000;
  return Number.isNaN(d) ? Infinity : d;
};

/** 이름 끝 글자에 받침이 있는지 (한글이 아니면 받침 없음으로 본다) */
const hasBatchim = (name: string) => {
  const code = name.charCodeAt(name.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0;
};
const JOSA: Record<string, [string, string]> = { '이(가)': ['이', '가'], '은(는)': ['은', '는'], '을(를)': ['을', '를'], '과(와)': ['과', '와'] };

/** {mate}·{teacher}를 이름으로 바꾸고, 바로 뒤의 "이(가)" 같은 조사를 받침에 맞게 고른다 */
const fill = (s: string, mate: string, teacher: string) =>
  s.replace(/\{(mate|teacher)\}(이\(가\)|은\(는\)|을\(를\)|과\(와\))?/g, (_m, who: string, josa?: string) => {
    const name = who === 'mate' ? mate : teacher;
    if (!josa) return name;
    const [withB, withoutB] = JOSA[josa];
    return name + (hasBatchim(name) ? withB : withoutB);
  });

const teacherNameOf = (char: Character) => char.schoolData?.homeroomTeacher?.name || '담임';

/** 활동을 마친 뒤 사건이 일어날지 굴린다. 일어나지 않으면 null */
export const rollSchoolIncident = (char: Character, rnd: () => number = Math.random): SchoolIncident | null => {
  const sd = char.schoolData;
  if (!sd || sd.isGraduated || char.pendingChoiceEvent || sd.pendingIncidentFight) return null;
  const today = char.currentDate || '0001-03-01';
  if (sd.lastIncidentDate && daysBetween(sd.lastIncidentDate, today) < INCIDENT_COOLDOWN_DAYS) return null;
  if (rnd() >= INCIDENT_CHANCE) return null;

  const def = INCIDENTS[Math.floor(rnd() * INCIDENTS.length)];
  const mates = (sd.classmates || []).filter(m => m?.name);
  const mate: SimpleStudent | undefined = mates.length > 0 ? mates[Math.floor(rnd() * mates.length)] : undefined;
  const mateName = mate?.name || '같은 반 학우';
  const teacher = teacherNameOf(char);
  const castInfo: Record<SceneCast, { name: string; gender: 'male' | 'female' }> = {
    mate: { name: mateName, gender: toSpriteGender(mate?.gender) },
    teacher: { name: `${teacher} 선생님`, gender: toSpriteGender(sd.homeroomTeacher?.gender) },
    senior: { name: '덩치 큰 선배', gender: 'male' },
    other_student: { name: '옆 반 학생', gender: 'male' },
  };
  const fillScene = (s: string) => fill(s, mateName, teacher).replace(/\{player\}/g, char.name || '너');
  const scene: CampusSceneScript = {
    emoji: def.emoji,
    tone: 'warning',
    actors: def.scene.cast.map(k => ({ key: k, ...castInfo[k] })),
    lines: def.scene.lines.map(l => ({ speaker: l.who, text: fillScene(l.text) })),
  };
  return {
    scene,
    monster: def.id === 'stray_beast' ? pickCub(char, rnd) : undefined,
    defId: def.id,
    emoji: def.emoji,
    title: def.title,
    text: fill(def.text, mateName, teacher),
    mateId: mate?.id,
    mateName,
    options: def.options.map(o => ({
      label: fill(o.label, mateName, teacher),
      tag: o.check ? `${STAT_TAG[o.check]} 판정` : o.failChance ? '들킬 수도 있음' : undefined,
    })),
  };
};

/**
 * 선택형 이벤트(ChoiceEvent — 훈련 중 부상, 전설의 졸업생 방문 등)를 학교 캔버스에서 보여 줄 연출.
 * 관련 학우가 있으면 그 학우가, 없으면 담임이 걸어와 말을 걸고, 사건 설명은 내레이션으로 띄운다.
 */
export const buildChoiceEventScene = (
  char: Character,
  event: { title?: string; description?: string; options?: { callbackId?: string }[] }
): CampusSceneScript => {
  const sd = char.schoolData;
  const ids = (event.options || []).map(o => o.callbackId).filter(Boolean);
  const mate = sd?.classmates?.find(m => ids.includes(m.id));
  const name = char.name || '너';
  const sentences = String(event.description || event.title || '')
    .split(/(?<=[.!?。])\s+/)
    .map(s => s.trim())
    .filter(Boolean)
    .slice(0, 2);
  const actor = mate
    ? { key: 'mate', name: mate.name, gender: toSpriteGender(mate.gender) }
    : { key: 'teacher', name: `${teacherNameOf(char)} 선생님`, gender: toSpriteGender(sd?.homeroomTeacher?.gender) };
  const opener = mate
    ? `${name}! 으윽… 잠깐만, 큰일이야…!`
    : `${name}, 잠깐 이리 와 볼래요? 일이 생겼어요.`;
  return {
    emoji: '⚡',
    tone: 'warning',
    actors: [actor],
    lines: [
      { speaker: actor.key, text: opener },
      ...sentences.map(s => ({ speaker: 'narrator', text: s })),
    ],
  };
};

/** 판정 성공률: 내 능력치 평균 대비 해당 능력치가 높을수록 오른다 (20%~85%) */
export const getIncidentCheckChance = (char: Character, stat: StatKey) => {
  const s = char.stats || ({} as Character['stats']);
  const vals: number[] = (['str', 'int', 'wis', 'agi', 'def'] as StatKey[]).map(k => Number((s as any)[k]) || 0);
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length || 1;
  const mine = Number((s as any)[stat]) || 0;
  return Math.max(0.2, Math.min(0.85, 0.5 + ((mine - avg) / avg) * 0.6));
};

const describeEffect = (e: IncidentEffect, gold: number): string => {
  const parts: string[] = [];
  Object.entries(e.stat || {}).forEach(([k, v]) => { if (v) parts.push(`${k.toUpperCase()} ${v > 0 ? '+' : ''}${v}`); });
  if (e.rep) parts.push(`평판 ${e.rep > 0 ? '+' : ''}${e.rep}`);
  if (e.teacher) parts.push(`담임 호감도 ${e.teacher > 0 ? '+' : ''}${e.teacher}`);
  if (e.mate) parts.push(`학우 호감도 ${e.mate > 0 ? '+' : ''}${e.mate}`);
  if (e.warning) parts.push(`경고 +${e.warning}`);
  if (gold) parts.push(`+${gold.toLocaleString()}G`);
  if (e.hpLossRatio) parts.push(`HP -${Math.round(e.hpLossRatio * 100)}%`);
  return parts.join(', ');
};

export interface SchoolIncidentResult {
  character: Character;
  resultText: string;
  effectText: string;
  tone: 'positive' | 'negative' | 'neutral';
  /** 판정 성공 여부 */
  passed: boolean;
  /** 이번 달 과제 달성 로그 */
  taskLogs: string[];
}

export const resolveSchoolIncident = (
  char: Character,
  incident: SchoolIncident,
  optionIdx: number,
  rnd: () => number = Math.random,
  /** 직접 조작한 결과. 주면 확률 판정 대신 이 값을 쓴다 */
  forcedPass?: boolean
): SchoolIncidentResult => {
  const def = INCIDENTS.find(d => d.id === incident.defId);
  const opt = def?.options[optionIdx];
  if (!def || !opt || !char.schoolData) {
    return { character: char, resultText: '', effectText: '', tone: 'neutral', passed: false, taskLogs: [] };
  }
  const passed = forcedPass ?? (opt.check
    ? rnd() < getIncidentCheckChance(char, opt.check)
    : opt.failChance ? rnd() >= opt.failChance : true);
  const outcome = passed || !opt.fail ? opt.success : opt.fail;
  const e = outcome.effect;

  const tierMul = char.schoolData.tier === 'High' ? 4 : char.schoolData.tier === 'Middle' ? 2 : 1;
  const gold = (e.gold || 0) * tierMul;

  const stats = { ...char.stats } as Character['stats'];
  Object.entries(e.stat || {}).forEach(([k, v]) => {
    (stats as any)[k] = (Number((stats as any)[k]) || 10) + (v || 0);
  });
  if (e.hpLossRatio) {
    const maxHp = Number(stats.maxHp) || Number(stats.hp) || 100;
    stats.hp = Math.max(1, Math.round((Number(stats.hp) || maxHp) - maxHp * e.hpLossRatio));
  }

  const school = { ...char.schoolData, lastIncidentDate: char.currentDate || char.schoolData.lastIncidentDate, pendingIncidentFight: undefined };
  if (e.rep) school.reputation = (school.reputation || 0) + e.rep;
  if (e.warning) school.warnings = (school.warnings || 0) + e.warning;

  let socialNetwork = char.socialNetwork;
  const bumpSocial = (id: string | undefined, aff: number) => {
    if (id && socialNetwork?.some(n => n.id === id)) {
      socialNetwork = socialNetwork.map(n => (n.id === id ? { ...n, affection: aff } : n));
    }
  };
  if (e.teacher && school.homeroomTeacher) {
    const aff = Math.max(-100, Math.min(100, (school.homeroomTeacher.affection || 0) + e.teacher));
    school.homeroomTeacher = { ...school.homeroomTeacher, affection: aff };
    bumpSocial(school.homeroomTeacher.id, aff);
  }
  if (e.mate && incident.mateId) {
    school.classmates = (school.classmates || []).map(m => {
      if (m.id !== incident.mateId) return m;
      const aff = Math.max(-100, Math.min(100, (m.affection || 0) + e.mate!));
      bumpSocial(m.id, aff);
      return { ...m, affection: aff };
    });
  }

  let next: Character = { ...char, stats, money: (char.money || 0) + gold, schoolData: school, socialNetwork };
  const taskRes = recordSchoolActivity(next, { kind: 'incident' });
  next = taskRes.character;

  const teacher = teacherNameOf(char);
  const negative = !!(e.warning || e.hpLossRatio || (e.rep || 0) < 0 || (e.teacher || 0) < 0 || (e.mate || 0) < 0);
  const positive = !!(e.rep && e.rep > 0) || !!e.stat || (e.mate || 0) > 0 || (e.teacher || 0) > 0 || gold > 0;
  return {
    character: next,
    resultText: fill(outcome.text, incident.mateName, teacher),
    effectText: describeEffect(e, gold),
    tone: negative ? 'negative' : positive ? 'positive' : 'neutral',
    passed,
    taskLogs: taskRes.logs,
  };
};
