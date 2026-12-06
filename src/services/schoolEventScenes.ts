/**
 * 가벼운 학교 소식(점심 담소, 선생님 칭찬·꾸중, 수업 중 졸기, 전학생 등)을
 * 캔버스 NPC 연출 대본으로 바꾼다. 수업·독서를 마친 뒤 결과 창보다 먼저 재생된다.
 */
import { Character, SimpleStudent } from '../types';
import { SchoolVisualEvent } from '../utils/schoolEventVisualizer';
import { CampusSceneScript } from './schoolIncidentService';

/** 한 번 활동 뒤에 재생할 최대 연출 수 (나머지는 결과 창 목록으로만) */
export const MAX_EVENT_SCENES = 3;

type Who = 'mate' | 'teacher' | 'instructor' | 'none';

const KIND_SCRIPT: Partial<Record<SchoolVisualEvent['kind'], { who: Who; line?: string }>> = {
  lunch_chat: { who: 'mate', line: '{player}, 같이 밥 먹자! 오늘 수업 어땠어?' },
  study_group: { who: 'mate', line: '{player}, 방과 후에 같이 공부할래? 혼자 하면 집중이 안 돼서.' },
  conflict: { who: 'mate', line: '너 진짜 너무한 거 아냐? 흥, 됐어!' },
  teacher_praise: { who: 'teacher', line: '{player}, 요즘 정말 잘하고 있어요. 그대로만 해요.' },
  teacher_scold: { who: 'teacher', line: '{player}, 잠깐 나 좀 봐요. 요즘 태도가 왜 그래요?' },
  instructor_praise: { who: 'instructor', line: '대단한 집중력이군! 오늘 수업은 네가 최고였다.' },
  sleep_scold: { who: 'instructor', line: '{player}! 지금 수업 시간에 조는 건가?!' },
  transfer_student: { who: 'mate', line: '안녕! 오늘 전학 온 {actor}(이)야. 잘 부탁해!' },
  love_letter: { who: 'none' },
  scholarship: { who: 'teacher', line: '축하해요, {player}! 성적 우수 장학금 대상이에요.' },
  festival: { who: 'mate', line: '{player}! 축제 시작했대, 같이 구경 가자!' },
  rival_duel: { who: 'mate', line: '{player}! 나와 한 판 붙자. 도망치지 마!' },
  rival_sabotage: { who: 'none' },
  exam_notice: { who: 'teacher', line: '시험 기간이에요. 교무실에서 응시하는 거 잊지 마요.' },
  advancement: { who: 'teacher' },
  other: { who: 'none' },
};

/** "민수(이)야" 같은 표기를 받침에 맞게 */
const fixJosa = (s: string) =>
  s.replace(/([가-힣])\((이)\)야/g, (_m, ch: string) => {
    const code = ch.charCodeAt(0) - 0xac00;
    return `${ch}${code % 28 !== 0 ? '이' : ''}야`;
  });

const toGender = (g?: string): 'male' | 'female' => (g === '여성' || g === 'female' ? 'female' : 'male');

/** 소식 하나 → 연출 대본. 선택형 이벤트(부상·졸업생)는 따로 처리하므로 null */
export const buildSchoolEventScene = (char: Character, ev: SchoolVisualEvent): CampusSceneScript | null => {
  if (ev.kind === 'choice_injury' || ev.kind === 'choice_legend') return null;
  const spec = KIND_SCRIPT[ev.kind] || { who: 'none' as Who };
  const sd = char.schoolData;
  const player = char.name || '너';
  const teacher = sd?.homeroomTeacher;

  let actor: CampusSceneScript['actors'][number] | null = null;
  if (spec.who === 'teacher' || (ev.actorName && teacher?.name === ev.actorName)) {
    actor = { key: 'teacher', name: `${teacher?.name || '담임'} 선생님`, gender: toGender(teacher?.gender) };
  } else if (spec.who === 'instructor') {
    actor = { key: 'instructor', name: '수업 교관', gender: 'male' };
  } else if (spec.who === 'mate') {
    const mates: SimpleStudent[] = sd?.classmates || [];
    const mate = (ev.actorName && mates.find(m => m.name === ev.actorName)) || (ev.actorName ? undefined : mates[0]);
    actor = mate
      ? { key: 'mate', name: mate.name, gender: toGender(mate.gender) }
      : { key: 'mate', name: ev.actorName || '같은 반 학우', gender: 'female' };
  }

  const spoken = (spec.line || ev.bubbleText || '')
    .replace(/\{player\}/g, player)
    .replace(/\{actor\}/g, actor?.name || '');
  const narration = String(ev.description || ev.title || '').trim();
  const lines: CampusSceneScript['lines'] = [];
  if (actor && spoken) lines.push({ speaker: actor.key, text: fixJosa(spoken) });
  if (narration) lines.push({ speaker: 'narrator', text: narration.length > 120 ? `${narration.slice(0, 119)}…` : narration });
  if (lines.length === 0) return null;

  return {
    emoji: ev.emoji || '💬',
    tone: ev.tone,
    actors: actor ? [actor] : [],
    lines,
  };
};

export const buildSchoolEventScenes = (char: Character, events: SchoolVisualEvent[]): CampusSceneScript[] =>
  events
    .map(ev => buildSchoolEventScene(char, ev))
    .filter((s): s is CampusSceneScript => !!s)
    .slice(0, MAX_EVENT_SCENES);
