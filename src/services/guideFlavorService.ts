/**
 * 길잡이 6단계 — AI 색입히기 (docs/GUIDE_DESIGN.md)
 *
 * 고정 대본만으로 길잡이는 완전히 동작한다. Gemini 키가 있을 때만, 대사 끝에
 * 플레이어 이름·동료·최근 업적을 반영한 한두 문장을 화자의 말투로 덧붙인다.
 * - 목표·보상·규칙을 새로 만들거나 약속하지 않도록 프롬프트에서 막는다.
 * - 실패·시간 초과·키 없음이면 조용히 아무것도 붙이지 않는다.
 * - 같은 대사는 한 번 만든 문장을 이 세션 동안 다시 쓴다(다시 보기에서도 같은 문장).
 */
import { GoogleGenAI } from '@google/genai';
import { Character } from '../types';
import type { GuideDialogue } from './guideScript';
import { getGuideObjective } from './guideService';

const FLAVOR_MODEL = 'gemini-3.5-flash-lite';
const FLAVOR_TIMEOUT_MS = 10000;
const FLAVOR_MAX_CHARS = 160;
const CACHE_PREFIX = 'guide_flavor:';

const getGuideAiKey = (): string | undefined => {
  try {
    const manual = localStorage.getItem('shinryoku_manual_api_key');
    if (manual) return manual;
  } catch { /* localStorage 접근 불가 */ }
  const envKey = typeof process !== 'undefined' ? process?.env?.API_KEY : undefined;
  if (envKey) return envKey;
  const viteKey = (import.meta as any)?.env?.VITE_API_KEY;
  return viteKey || undefined;
};

/** Gemini 키가 있으면 색입히기를 켠다 */
export const hasGuideAiKey = (): boolean => !!getGuideAiKey();

const cacheKey = (dialogueId: string, char: Character) => `${CACHE_PREFIX}${char.name || ''}:${dialogueId}`;

/** 이 세션에서 이미 만든 문장 (없으면 undefined) */
export const getCachedGuideFlavor = (dialogueId: string, char: Character): string | undefined => {
  try {
    return sessionStorage.getItem(cacheKey(dialogueId, char)) || undefined;
  } catch {
    return undefined;
  }
};

const stripMemoryDate = (m: string) => m.replace(/^\[[^\]]*\]\s*/, '').trim();

/** 프롬프트에 넣을 플레이어 근황 (짧게) */
const buildPlayerContext = (char: Character): string => {
  const companions = (char.companions || []).map(c => c?.name).filter(Boolean).slice(0, 3);
  const memories = (char.memories || []).slice(-3).map(stripMemoryDate).filter(Boolean);
  const objectives = (char.guide?.completedObjectives || [])
    .slice(-2)
    .map(id => getGuideObjective(id)?.title)
    .filter(Boolean);
  return [
    `이름: ${char.name || '그대'}`,
    `레벨: ${char.level || 1}`,
    `직업: ${char.job || '없음'}`,
    char.shinryokuType ? `신력 계통: ${char.shinryokuType}` : '',
    companions.length ? `동료: ${companions.join(', ')}` : '동료: 없음',
    objectives.length ? `최근 이룬 일: ${objectives.join(', ')}` : '',
    memories.length ? `최근 기억: ${memories.join(' / ')}` : '',
  ].filter(Boolean).join('\n');
};

const buildPrompt = (dialogue: GuideDialogue, lines: string[], char: Character) => `너는 한국어 판타지 RPG의 NPC "${dialogue.speaker}"다.
아래 고정 대사를 방금 플레이어에게 들려주었다. 그 뒤에 이어 붙일 한두 문장을 써라.

[장면] ${dialogue.title}
[고정 대사]
${lines.join('\n')}

[플레이어 정보]
${buildPlayerContext(char)}

규칙:
- "${dialogue.speaker}"의 말투와 성격을 고정 대사와 똑같이 유지한다.
- 플레이어 정보(이름, 동료, 최근 이룬 일이나 기억) 중 하나 이상을 자연스럽게 언급한다.
- 새로운 목표, 보상, 장소, 규칙, 수치를 만들거나 약속하지 않는다. 고정 대사의 내용을 바꾸지 않는다.
- 1~2문장, ${FLAVOR_MAX_CHARS}자 이내. 따옴표·화자 이름·설명 없이 대사 문장만 출력한다.`;

/** 모델 출력 정리: 따옴표·화자 접두어 제거, 길이 제한 */
export const cleanGuideFlavor = (raw: string, speaker: string): string | undefined => {
  let text = (raw || '').trim().split('\n').map(s => s.trim()).filter(Boolean).join(' ');
  if (text.startsWith(`${speaker}:`)) text = text.slice(speaker.length + 1).trim();
  text = text.replace(/^["'“”‘’「『]+|["'“”‘’」』]+$/g, '').trim();
  if (!text) return undefined;
  if (text.length > FLAVOR_MAX_CHARS) {
    const cut = text.slice(0, FLAVOR_MAX_CHARS);
    const lastEnd = Math.max(cut.lastIndexOf('.'), cut.lastIndexOf('!'), cut.lastIndexOf('?'), cut.lastIndexOf('…'));
    text = lastEnd > 20 ? cut.slice(0, lastEnd + 1) : `${cut}…`;
  }
  return text;
};

const inflight = new Map<string, Promise<string | undefined>>();

/**
 * 대사에 덧붙일 AI 문장을 만든다. 키가 없거나 실패하면 undefined.
 * lines에는 {name}이 바뀐 실제 표시 문장을 넘긴다.
 */
export const generateGuideFlavor = async (
  dialogue: GuideDialogue,
  lines: string[],
  char: Character
): Promise<string | undefined> => {
  const cached = getCachedGuideFlavor(dialogue.id, char);
  if (cached) return cached;
  const apiKey = getGuideAiKey();
  if (!apiKey) return undefined;

  const key = cacheKey(dialogue.id, char);
  const running = inflight.get(key);
  if (running) return running;

  const task = (async () => {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const call = ai.models.generateContent({
        model: FLAVOR_MODEL,
        contents: [{ role: 'user', parts: [{ text: buildPrompt(dialogue, lines, char) }] }],
      });
      const timeout = new Promise<null>(resolve => setTimeout(() => resolve(null), FLAVOR_TIMEOUT_MS));
      const result = await Promise.race([call, timeout]);
      if (!result) return undefined;
      const text = cleanGuideFlavor(result.text || '', dialogue.speaker);
      if (text) {
        try { sessionStorage.setItem(key, text); } catch { /* 저장 실패는 무시 */ }
      }
      return text;
    } catch (e) {
      console.warn('[길잡이] AI 색입히기 실패 — 고정 대본만 표시합니다.', e);
      return undefined;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, task);
  return task;
};
