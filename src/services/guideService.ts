/**
 * 길잡이(메인 줄기) 엔진 — docs/GUIDE_DESIGN.md
 *
 * - 엘라의 신탁이 1~5막 동안 "지금 할 만한 일"을 추천한다. 아무것도 잠그지 않는다.
 * - 목표는 캐릭터 상태만 보고 판정한다 (이벤트 훅 없이 기존 세이브에도 그대로 동작).
 * - 처음 불러온 세이브는 조용히 초기화: 이미 이룬 목표는 보상 없이 완료 처리.
 * - Lv1000 갈림길(신계/마계)과 엔딩은 이후 단계에서 붙인다. 여기서는 이미 사자/마계 직위인
 *   세이브의 길만 확정해 둔다.
 */
import { Character, ClassTier, GuideAct, GuidePath, GuideState, JobType } from '../types';
import { isMessengerJob } from '../messengerofgodvisual';
import { isMagyeLocation } from '../monsterfield';
import { TEMPLE_MESSENGER_MAP } from '../constants';

export const GUIDE_FORK_LEVEL = 1000;
/** 길잡이 데이터 버전. 올라가는 첫 동기화에서 이미 이룬 새 목표는 보상 없이 완료한다. */
export const GUIDE_STATE_VERSION = 2 as const;

export interface GuideActInfo {
  act: GuideAct;
  title: string;
  minLevel: number;
  maxLevel: number;
  /** 이 목표를 이루고 다음 막 최소 레벨에 닿으면 다음 막으로 넘어간다 */
  coreObjectiveId: string;
}

export const GUIDE_ACTS: GuideActInfo[] = [
  { act: 1, title: '계시', minLevel: 1, maxLevel: 30, coreObjectiveId: 'a1_first_class' },
  { act: 2, title: '수련', minLevel: 30, maxLevel: 100, coreObjectiveId: 'a2_second_class' },
  { act: 3, title: '시련', minLevel: 100, maxLevel: 300, coreObjectiveId: 'a3_last_class' },
  { act: 4, title: '세계', minLevel: 300, maxLevel: 600, coreObjectiveId: 'a4_other_region' },
  { act: 5, title: '전야', minLevel: 600, maxLevel: GUIDE_FORK_LEVEL, coreObjectiveId: 'a5_fork_level' },
];

export interface GuideObjective {
  id: string;
  act: GuideAct;
  title: string;
  /** 어디서 무엇을 하면 되는지 한 줄 안내 */
  hint: string;
  rewardGold: number;
  /** 갈림길 이후 목표: 해당 길을 고른 경우에만 판정·표시 */
  path?: GuidePath;
  /** true면 이 캐릭터에겐 해당 없는 목표 (표시·판정·보상 모두 제외) */
  skip?: (char: Character) => boolean;
  check: (char: Character, guide: GuideState) => boolean;
}

/** 나이 문자열("20세")에서 숫자만 */
const ageOf = (char: Character) => parseInt(String(char.age || ''), 10) || 0;
/** 성인(20세 이상)으로 시작해 학교를 다닌 적 없는 캐릭터 */
const isAdultWithoutSchool = (char: Character) => !char.schoolData && ageOf(char) >= 20;

const isObjectiveRelevant = (obj: GuideObjective, char: Character) => !obj.skip?.(char);

const TIER_RANK: Record<string, number> = {
  [ClassTier.NONE]: 0,
  [ClassTier.F]: 0,
  [ClassTier.FIRST]: 1,
  [ClassTier.SECOND]: 2,
  [ClassTier.LAST]: 3,
  [ClassTier.FINAL]: 4,
  [ClassTier.BOND]: 4,
};

const tierAtLeast = (char: Character, tier: ClassTier) =>
  (TIER_RANK[char.classTier] ?? 0) >= (TIER_RANK[tier] ?? 0);

const maxWeaponMastery = (char: Character) =>
  Object.values(char.weaponMastery || {}).reduce((m, w) => Math.max(m, w?.level || 0), 0);

const hasDefeatedAnyMonster = (char: Character) =>
  Object.values(char.bestiary || {}).some(e => (e?.defeatedCount || 0) > 0);

const companionCount = (char: Character) =>
  (char.companions?.length || 0) + (char.inactiveCompanions?.length || 0);

// 보상은 작게: 장학금(1~3만G) 수준에서 막마다 조금씩 오른다. 경험치는 현재 필요치의 5%.
const ACT_REWARD_GOLD: Record<GuideAct, number> = { 1: 5000, 2: 15000, 3: 50000, 4: 150000, 5: 400000 };
const GUIDE_REWARD_EXP_RATIO = 0.05;

export const GUIDE_OBJECTIVES: GuideObjective[] = [
  // 1막 계시
  { id: 'a1_school', act: 1, title: '학교에 입학하기', hint: '도시의 학교에서 입학 시험을 치르세요.', rewardGold: ACT_REWARD_GOLD[1],
    skip: isAdultWithoutSchool, check: c => !!c.schoolData },
  { id: 'a1_first_hunt', act: 1, title: '첫 사냥', hint: '도시 밖 사냥터에서 몬스터를 처치하세요.', rewardGold: ACT_REWARD_GOLD[1],
    check: c => hasDefeatedAnyMonster(c) },
  { id: 'a1_first_class', act: 1, title: '1차 해방 (퍼스트 클래스)', hint: 'Lv.30·전투력 5,000을 채우고 캐릭터 창 → 능력치 → 잠재력에서 해방하세요.', rewardGold: ACT_REWARD_GOLD[1],
    check: c => tierAtLeast(c, ClassTier.FIRST) },
  // 2막 수련
  { id: 'a2_companion', act: 2, title: '첫 동료 영입', hint: '여관·길드·용병소에서 함께할 동료를 찾으세요.', rewardGold: ACT_REWARD_GOLD[2],
    check: c => companionCount(c) >= 1 },
  { id: 'a2_weapon_mastery', act: 2, title: '무기 숙련 Lv10', hint: '한 가지 무기를 꾸준히 써서 숙련도를 올리세요.', rewardGold: ACT_REWARD_GOLD[2],
    check: c => maxWeaponMastery(c) >= 10 },
  { id: 'a2_second_class', act: 2, title: '2차 해방 (세컨드 클래스)', hint: '진화 퀘스트(몬스터 20마리)를 마치고 2차 해방에 도전하세요.', rewardGold: ACT_REWARD_GOLD[2],
    check: c => tierAtLeast(c, ClassTier.SECOND) },
  // 3막 시련
  { id: 'a3_dungeon', act: 3, title: '첫 던전 정복', hint: '도시 던전의 최심부 보스를 쓰러뜨리세요.', rewardGold: ACT_REWARD_GOLD[3],
    check: c => Object.keys(c.clearedDungeonsByCity || {}).length >= 1 },
  { id: 'a3_shinryoku_shield', act: 3, title: '신력 결계 강화', hint: '신력 결계전에서 신력 실드를 한 번 강화하세요.', rewardGold: ACT_REWARD_GOLD[3],
    check: c => (c.shinryokuShieldLevel || 0) >= 1 },
  { id: 'a3_last_class', act: 3, title: '라스트 해방', hint: '진화 퀘스트(몬스터 50마리)를 마치고 라스트 해방에 도전하세요.', rewardGold: ACT_REWARD_GOLD[3],
    check: c => tierAtLeast(c, ClassTier.LAST) },
  // 4막 세계
  { id: 'a4_other_region', act: 4, title: '다른 대륙으로', hint: '배·비공정으로 처음 시작한 대륙 밖으로 떠나세요.', rewardGold: ACT_REWARD_GOLD[4],
    check: (_c, g) => g.visitedRegions.length >= 2 },
  { id: 'a4_magye', act: 4, title: '마계의 땅 정찰', hint: '마계 지역에 발을 들여 침공의 근원을 확인하세요.', rewardGold: ACT_REWARD_GOLD[4],
    check: (_c, g) => !!g.visitedMagye },
  { id: 'a4_legend_weapon', act: 4, title: '무기 숙련 Lv50', hint: '숙련도 50에서 전설 무기가 해금됩니다.', rewardGold: ACT_REWARD_GOLD[4],
    check: c => maxWeaponMastery(c) >= 50 },
  // 5막 전야
  { id: 'a5_fork_level', act: 5, title: `Lv${GUIDE_FORK_LEVEL} 도달`, hint: '갈림길에 설 자격 — 신계와 마계 중 한 길을 고르게 됩니다.', rewardGold: ACT_REWARD_GOLD[5],
    check: c => (c.level || 0) >= GUIDE_FORK_LEVEL },
  { id: 'a5_final_class', act: 5, title: '파이널 해방', hint: '진화 퀘스트(몬스터 100마리)를 마치고 파이널 해방에 도전하세요.', rewardGold: ACT_REWARD_GOLD[5],
    check: c => tierAtLeast(c, ClassTier.FINAL) },
];

export const isMagyeJob = (job?: JobType | string) =>
  job === JobType.DEMON_GOD || (typeof job === 'string' && job.startsWith('마계 제') && job.endsWith('제너럴'));

/** 신계의 길: 계승 시련에 필요한 엘라의 친밀도 / 권장 성전 위엄 */
export const SUCCESSION_TRUST_REQUIRED = 50;
export const LIGHT_MAJESTY_GOAL = 3000;

/** 플레이어가 맡은 사자 성전의 위엄 (사자가 아니면 0) */
export const getOwnTempleMajesty = (char: Character): number => {
  const temple = Object.entries(TEMPLE_MESSENGER_MAP).find(([, job]) => job === char.job)?.[0];
  if (!temple) return 0;
  const personnel = char.base?.templePersonnel || {};
  return Object.entries(personnel).reduce(
    (m, [key, p]) => (key === temple || key.endsWith(`_${temple}`) ? Math.max(m, p?.majesty || 0) : m),
    0
  );
};

/** 갈림길 이후 목표 */
export const GUIDE_PATH_OBJECTIVES: GuideObjective[] = [
  { id: 'l1_messenger', act: 5, path: 'light', title: '신의 사자 임명',
    hint: '신계 신의 거처의 각성의 제단: 파이널 해방 + 계통 신화 장비 착용 + 계통 재료.', rewardGold: ACT_REWARD_GOLD[5],
    check: c => isMessengerJob(c.job) },
  { id: 'l2_majesty', act: 5, path: 'light', title: `성전의 위엄 ${LIGHT_MAJESTY_GOAL.toLocaleString()}`,
    hint: '내 성전을 지키고(성전 방어), 손님을 맞이하고(성전 접견), 다른 성전과 겨뤄 위엄을 쌓으세요.', rewardGold: ACT_REWARD_GOLD[5],
    check: c => getOwnTempleMajesty(c) >= LIGHT_MAJESTY_GOAL },
  { id: 'l3_trust', act: 5, path: 'light', title: `엘라의 신뢰 (친밀도 ${SUCCESSION_TRUST_REQUIRED})`,
    hint: '성전 관리 → 신성 관계에서 신앙을 봉헌하거나, 절대신 엘라에게 친선 예물을 바치세요.', rewardGold: ACT_REWARD_GOLD[5],
    check: c => (c.divineRelations?.god?.affection || 0) >= SUCCESSION_TRUST_REQUIRED },
  { id: 'l4_ending', act: 5, path: 'light', title: '결말 — 계승 혹은 찬탈',
    hint: '성전 관리 → 신성 관계 → 절대신 엘라: 신뢰를 얻었다면 계승 시련에, 아니면 반역을 선포할 수도 있습니다.', rewardGold: 0,
    check: (_c, g) => g.ending === 'succession' || g.ending === 'usurpation' },
  { id: 'd1_general', act: 5, path: 'dark', title: '마계 제11제너럴 각성',
    hint: '마계의 핵 장착 + 철혈왕의 달빛 조각 10개 + 제11제너럴 루나스 처치 후 임페리얼 각성 의식.', rewardGold: ACT_REWARD_GOLD[5],
    check: c => isMagyeJob(c.job) },
  { id: 'd2_temple', act: 5, path: 'dark', title: '신계 성전 정벌',
    hint: '마계 임페리얼 구역 → 제국 총사령부 → 신계 정벌: 신의 거처가 아닌 성전 하나를 함락하세요.', rewardGold: ACT_REWARD_GOLD[5],
    // 기존 세이브는 정벌 기록이 없으므로 이미 엘라를 쓰러뜨렸다면 지난 것으로 본다
    check: (c, g) => !!g.magyeTempleConquered || !!c.isGodDefeated },
  { id: 'd3_heaven_war', act: 5, path: 'dark', title: '천마 대전 — 절대신 엘라 토벌',
    hint: '제국 총사령부 → 신계 정벌에서 신의 거처를 침공하세요. (파이널 해방 필요)', rewardGold: ACT_REWARD_GOLD[5],
    check: c => !!c.isGodDefeated },
  { id: 'd4_ending', act: 5, path: 'dark', title: '결말 — 충성 혹은 배신',
    hint: '엘라를 쓰러뜨린 뒤 "신탁" 버튼에서 임페리얼에게 답하세요: 충성을 맹세하거나, 임페리얼마저 쓰러뜨리거나.', rewardGold: 0,
    check: (_c, g) => g.ending === 'loyal' || g.ending === 'betrayal' },
];

const OBJECTIVE_BY_ID = new Map([...GUIDE_OBJECTIVES, ...GUIDE_PATH_OBJECTIVES].map(o => [o.id, o]));
export const getGuideObjective = (id: string) => OBJECTIVE_BY_ID.get(id);
export const getGuideActInfo = (act: GuideAct) => GUIDE_ACTS[act - 1];

/**
 * 이미 사자/마계 직위인 세이브의 길을 판정한다.
 * 플레이어 직업이 우선이고, 아니면 일행 중 한쪽 직위만 있을 때 그쪽으로 본다.
 */
export const detectGuidePath = (char: Character): GuidePath | undefined => {
  if (isMessengerJob(char.job)) return 'light';
  if (isMagyeJob(char.job)) return 'dark';
  const comps = [...(char.companions || []), ...(char.inactiveCompanions || [])];
  const hasLight = comps.some(c => isMessengerJob(c?.job as JobType));
  const hasDark = comps.some(c => isMagyeJob(c?.job));
  if (hasLight && !hasDark) return 'light';
  if (hasDark && !hasLight) return 'dark';
  return undefined;
};

export const GUIDE_PATH_LABEL: Record<GuidePath, string> = { light: '신계의 길', dark: '마계의 길' };

/**
 * 갈림길 잠금: 일행(플레이어+동료)의 길과 반대편 직위를 받으려 하면 이유를 돌려준다.
 * side: 받으려는 직위 쪽 ('light' = 신의 사자, 'dark' = 마계 제너럴·마신)
 */
export const getGuidePathLockReason = (char: Character, side: GuidePath): string | undefined => {
  const path = char.guide?.path;
  if (!path || path === side) return undefined;
  return path === 'light'
    ? '신계의 길을 걷는 일행은 마계의 직위를 받을 수 없습니다. (갈림길 선택은 되돌릴 수 없습니다)'
    : '마계의 길을 걷는 일행은 신의 사자가 될 수 없습니다. (갈림길 선택은 되돌릴 수 없습니다)';
};

/** 길을 영구 확정한다 (이미 정해졌으면 그대로) */
export const commitGuidePath = (char: Character, path: GuidePath): Character => {
  if (char.guide?.path) return char;
  const guide = char.guide || createInitialGuideState(char);
  return { ...char, guide: { ...guide, path } };
};

export const createInitialGuideState = (char: Character): GuideState => {
  // 기존 세이브: 기지가 있는 대륙과 지금 있는 대륙이 다르면 이미 대륙을 건넌 것으로 본다
  const regions = [char.base?.location?.region, char.currentLocation?.region]
    .filter((r): r is string => typeof r === 'string' && r.length > 0);
  return {
    version: GUIDE_STATE_VERSION,
    act: 1,
    completedObjectives: [],
    seenDialogues: [],
    visitedRegions: Array.from(new Set(regions)),
    visitedMagye: false,
  };
};

export interface GuideSyncResult {
  guide: GuideState;
  changed: boolean;
  newlyCompleted: GuideObjective[];
  /** 이번 동기화로 넘어간 막들 (대사 팝업용) */
  enteredActs: GuideAct[];
  pathDetected?: GuidePath;
}

/**
 * 캐릭터 상태로 길잡이 진행을 다시 계산한다 (순수 함수).
 * 바뀐 게 없으면 같은 guide 객체를 돌려준다.
 */
export const syncGuideState = (char: Character, base?: GuideState): GuideSyncResult => {
  const prev = base || char.guide || createInitialGuideState(char);
  let guide = prev;
  let changed = !base && !char.guide;
  const edit = () => {
    if (guide === prev) {
      guide = {
        ...prev,
        completedObjectives: [...prev.completedObjectives],
        visitedRegions: [...prev.visitedRegions],
      };
    }
    changed = true;
    return guide;
  };

  // 버전 올림: 이번 동기화에서 새로 체크되는 목표는 업데이트 전에 이미 이룬 것 → 보상 없음
  const upgrading = (prev.version || 1) < GUIDE_STATE_VERSION;
  if (upgrading) edit().version = GUIDE_STATE_VERSION;

  // 방문 기록
  const loc = char.currentLocation;
  if (loc?.region && !guide.visitedRegions.includes(loc.region)) {
    edit().visitedRegions.push(loc.region);
  }
  if (!guide.visitedMagye && loc && isMagyeLocation(loc.nation, loc.region, loc.city)) {
    edit().visitedMagye = true;
  }

  // 길 확정 (이미 사자/마계 직위인 세이브). 한 번 정해지면 바꾸지 않는다.
  let pathDetected: GuidePath | undefined;
  if (!guide.path) {
    const p = detectGuidePath(char);
    if (p) {
      edit().path = p;
      pathDetected = p;
    }
  }

  // 기존 찬탈 엔딩(god_rebellion)을 이미 본 신계 세이브 — 목표 판정 전에 기록해 같은 동기화에서 함께 처리
  if (!guide.ending && guide.path === 'light' && char.isGodDefeated) {
    edit().ending = 'usurpation';
  }
  // 마계의 길: 엘라를 쓰러뜨렸고 이미 마신(임페리얼 폐위)이면 배신 엔딩 — 기존 천마 대전 세이브 포함
  if (!guide.ending && guide.path === 'dark' && char.isGodDefeated && char.job === JobType.DEMON_GOD) {
    edit().ending = 'betrayal';
  }

  // 목표 판정 (막과 무관하게 이룬 건 바로 체크 — 막지 않는 추천형)
  const done = new Set(guide.completedObjectives);
  const newlyCompleted: GuideObjective[] = [];
  const pathObjectives = guide.path ? GUIDE_PATH_OBJECTIVES.filter(o => o.path === guide.path) : [];
  for (const obj of [...GUIDE_OBJECTIVES, ...pathObjectives]) {
    if (done.has(obj.id) || !isObjectiveRelevant(obj, char)) continue;
    if (obj.check(char, guide)) {
      edit().completedObjectives.push(obj.id);
      done.add(obj.id);
      // 직업으로 길이 감지된 기존 세이브의 길 목표는 이미 이룬 것 → 보상 없이 완료
      if (!(obj.path && pathDetected) && !upgrading) newlyCompleted.push(obj);
    }
  }

  // 막 진행: 핵심 목표 완료 + 다음 막 최소 레벨 도달
  const enteredActs: GuideAct[] = [];
  let act = guide.act;
  while (act < 5) {
    const cur = GUIDE_ACTS[act - 1];
    const next = GUIDE_ACTS[act];
    const level = char.level || 0;
    // 갈림길 레벨에 닿았으면 남은 핵심 목표와 무관하게 5막까지 넘어간다 (갈림길이 막히지 않도록)
    const coreDone = done.has(cur.coreObjectiveId) || level >= GUIDE_FORK_LEVEL;
    if (!coreDone || level < next.minLevel) break;
    act = next.act;
    enteredActs.push(act);
  }
  if (act !== guide.act) edit().act = act;

  return { guide, changed, newlyCompleted, enteredActs, pathDetected };
};

/** 남은 목표 (현재 막 우선, 최대 limit개) */
export const getActiveGuideObjectives = (char: Character, limit = 3): GuideObjective[] => {
  const guide = char.guide;
  if (!guide) return [];
  const done = new Set(guide.completedObjectives);
  if (guide.path) {
    return GUIDE_PATH_OBJECTIVES.filter(o => o.path === guide.path && !done.has(o.id)).slice(0, limit);
  }
  return GUIDE_OBJECTIVES.filter(o => o.act === guide.act && !done.has(o.id) && isObjectiveRelevant(o, char)).slice(0, limit);
};

/** Lv1000에 닿았지만 아직 길을 고르지 않음 → 갈림길 선택 대상 */
export const isGuideForkReady = (char: Character): boolean =>
  !!char.guide && !char.guide.path && (char.level || 0) >= GUIDE_FORK_LEVEL;

export interface GuideApplyResult {
  character: Character;
  logs: string[];
  enteredActs: GuideAct[];
}

/**
 * 캐릭터에 길잡이 진행을 반영한다.
 * - guide가 없던 세이브(신규·기존 모두): 조용히 초기화, 보상 없음.
 * - 그 뒤 새로 이룬 목표: 작은 골드·경험치 보상 + 로그.
 */
export const applyGuideProgress = (char: Character): GuideApplyResult => {
  const isFirstSync = !char.guide;
  const res = syncGuideState(char);
  if (!res.changed) return { character: char, logs: [], enteredActs: [] };

  const next: Character = { ...char, guide: res.guide };
  const logs: string[] = [];
  if (isFirstSync) return { character: next, logs, enteredActs: [] };

  if (res.newlyCompleted.length > 0) {
    let gold = 0;
    let exp = 0;
    for (const obj of res.newlyCompleted) {
      gold += obj.rewardGold;
      exp += Math.floor((char.maxExp || 0) * GUIDE_REWARD_EXP_RATIO);
      logs.push(`📜 [${obj.path === 'light' ? '신계의 길' : obj.path === 'dark' ? '마계의 길' : '엘라의 신탁'}] 목표 달성: ${obj.title}${obj.rewardGold > 0 ? ` (+${obj.rewardGold.toLocaleString()}G)` : ''}`);
    }
    next.money = (next.money || 0) + gold;
    next.currentExp = (next.currentExp || 0) + exp;
  }
  for (const act of res.enteredActs) {
    const info = getGuideActInfo(act);
    logs.push(`📜 [엘라의 신탁] ${act}막 「${info.title}」이 시작되었습니다.`);
  }
  if (res.pathDetected) {
    logs.push(`📜 [길잡이] ${res.pathDetected === 'light' ? '신계의 길' : '마계의 길'}을 걷고 있습니다.`);
  }
  return { character: next, logs, enteredActs: res.enteredActs };
};
