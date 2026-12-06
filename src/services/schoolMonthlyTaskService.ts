/**
 * 이번 달 과제 — 담임이 매달 3개의 짧은 과제를 내 준다.
 *
 * - 과제는 캐릭터 id + 달(YYYY-MM)로 정해진다. 저장된 달과 지금 달이 다르면 새 과제로 본다
 *   (따로 생성 이벤트 없이, 진행을 기록할 때 저장된다).
 * - 과제 하나를 마치면 작은 골드 + 평판 + 담임 호감도, 3개 모두 마치면 보너스.
 * - 1~2월(겨울 방학)에는 수업 과제를 내지 않는다.
 */
import { Character, SchoolMonthlyTask, SchoolMonthlyTasks, SchoolTaskKind } from '../types';

export const SCHOOL_SUBJECT_LABEL: Record<string, string> = {
  Combat: '전투학',
  Magic: '마법학',
  Divine: '신력학',
  Strategy: '전략학',
  Physical: '체력학',
  Weapon: '무기학',
};

const TIER_MUL: Record<string, number> = { Elementary: 1, Middle: 2, High: 4 };
const TASK_GOLD = 300;
const BONUS_GOLD = 1000;
const BONUS_EXP = 100;

export const getSchoolMonthKey = (char: Character) => (char.currentDate || '0001-03-01').slice(0, 7);

const isVacationMonth = (monthKey: string) => {
  const m = parseInt(monthKey.split('-')[1] || '3', 10);
  return m === 1 || m === 2;
};

/** 문자열 시드로 0~1 난수를 차례로 뽑는다 */
const seededRandom = (seed: string) => {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619) >>> 0;
  return () => {
    h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9) >>> 0;
    return (h % 100000) / 100000;
  };
};

const makeTask = (kind: SchoolTaskKind, rnd: () => number): SchoolMonthlyTask => {
  switch (kind) {
    case 'class': return { id: 'class', kind, title: '아무 수업이나 3번 듣기', target: 3, progress: 0 };
    case 'class_subject': {
      const keys = Object.keys(SCHOOL_SUBJECT_LABEL);
      const subject = keys[Math.floor(rnd() * keys.length)];
      return { id: `class_${subject}`, kind, subject, title: `${SCHOOL_SUBJECT_LABEL[subject]} 수업 2번 듣기`, target: 2, progress: 0 };
    }
    case 'book': return { id: 'book', kind, title: '도서관에서 책 2권 정독하기', target: 2, progress: 0 };
    case 'bond': return { id: 'bond', kind, title: '학우·선생님 3명과 교류하기', target: 3, progress: 0 };
    case 'spar_win': return { id: 'spar_win', kind, title: '친선 대련에서 1번 이기기', target: 1, progress: 0 };
    case 'incident': return { id: 'incident', kind, title: '교내 돌발 사건 1건 해결하기', target: 1, progress: 0 };
  }
};

export const generateMonthlyTasks = (char: Character, monthKey: string): SchoolMonthlyTasks => {
  const rnd = seededRandom(`${char.id || char.name}:${monthKey}`);
  const pool: SchoolTaskKind[] = ['book', 'bond', 'spar_win', 'incident'];
  // 수업 과제는 방학이 아니면 둘 중 하나만
  if (!isVacationMonth(monthKey)) pool.push(rnd() < 0.5 ? 'class' : 'class_subject');
  const picked: SchoolTaskKind[] = [];
  // 학기 중에는 수업 과제를 항상 넣는다 (학교의 중심)
  if (!isVacationMonth(monthKey)) picked.push(pool.pop() as SchoolTaskKind);
  while (picked.length < 3 && pool.length > 0) {
    picked.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  }
  return { month: monthKey, tasks: picked.map(k => makeTask(k, rnd)) };
};

/** 과제를 받을 수 있는 재학생인지 */
export const canHaveSchoolTasks = (char: Character) =>
  !!char.schoolData && !char.schoolData.isGraduated && char.schoolData.enrolled !== false;

/** 이번 달 과제 (저장된 게 지난달 것이면 새로 만든 것을 돌려준다 — 저장은 하지 않음) */
export const getMonthlyTasks = (char: Character): SchoolMonthlyTasks | null => {
  if (!canHaveSchoolTasks(char)) return null;
  const monthKey = getSchoolMonthKey(char);
  const saved = char.schoolData?.monthlyTasks;
  if (saved && saved.month === monthKey) return saved;
  return generateMonthlyTasks(char, monthKey);
};

export interface SchoolActivity {
  kind: Exclude<SchoolTaskKind, 'class_subject'>;
  /** kind === 'class'일 때 들은 과목 */
  subject?: string;
}

/**
 * 학교 활동을 이번 달 과제에 반영한다. 새로 마친 과제의 보상까지 넣은 캐릭터와 로그를 돌려준다.
 * 바뀐 게 없으면 같은 캐릭터 객체를 돌려준다.
 */
export const recordSchoolActivity = (char: Character, activity: SchoolActivity): { character: Character; logs: string[] } => {
  const current = getMonthlyTasks(char);
  if (!current || !char.schoolData) return { character: char, logs: [] };

  const logs: string[] = [];
  let changed = false;
  const tasks = current.tasks.map(t => {
    const matches =
      t.kind === activity.kind ||
      (t.kind === 'class_subject' && activity.kind === 'class' && t.subject === activity.subject);
    if (!matches || t.progress >= t.target) return t;
    changed = true;
    return { ...t, progress: t.progress + 1 };
  });
  if (!changed) return { character: char, logs };

  const mul = TIER_MUL[char.schoolData.tier] || 1;
  const school = { ...char.schoolData };
  let money = char.money || 0;
  let exp = char.currentExp || 0;
  let teacherGain = 0;

  tasks.forEach((t, i) => {
    const before = current.tasks[i];
    if (t.progress >= t.target && before.progress < before.target) {
      money += TASK_GOLD * mul;
      school.reputation = (school.reputation || 0) + 1;
      teacherGain += 1;
      logs.push(`📋 [이번 달 과제] '${t.title}' 달성! (+${(TASK_GOLD * mul).toLocaleString()}G, 평판 +1, 담임 호감도 +1)`);
    }
  });

  let bonusClaimed = current.bonusClaimed;
  if (!bonusClaimed && tasks.every(t => t.progress >= t.target)) {
    bonusClaimed = true;
    money += BONUS_GOLD * mul;
    exp += BONUS_EXP * mul;
    school.reputation = (school.reputation || 0) + 3;
    teacherGain += 3;
    logs.push(`🏅 [이번 달 과제] 3개 모두 완수! 담임이 크게 칭찬합니다. (+${(BONUS_GOLD * mul).toLocaleString()}G, EXP +${BONUS_EXP * mul}, 평판 +3, 담임 호감도 +3)`);
  }

  let socialNetwork = char.socialNetwork;
  if (teacherGain > 0 && school.homeroomTeacher) {
    const teacher = { ...school.homeroomTeacher, affection: Math.min(100, (school.homeroomTeacher.affection || 0) + teacherGain) };
    school.homeroomTeacher = teacher;
    if (socialNetwork?.some(n => n.id === teacher.id)) {
      socialNetwork = socialNetwork.map(n => (n.id === teacher.id ? { ...n, affection: teacher.affection } : n));
    }
  }

  school.monthlyTasks = { month: current.month, tasks, bonusClaimed };
  return {
    character: { ...char, money, currentExp: exp, schoolData: school, socialNetwork },
    logs,
  };
};
