/**
 * 선택형 이벤트(ChoiceEvent)를 "인물이 걸어와 말을 거는" 짧은 연출 대본으로 바꾼다.
 * 학교·기지 캔버스가 직접 연출하지 않은 나머지 이벤트(신전·용병단·군·인맥·연애·관계 등)에 쓰인다.
 *
 * - 등장인물: 선택지 callbackId·제목·설명에 나온 동료/학우를 우선, 없으면 이벤트 종류별 전령 NPC
 * - 대사: 설명 속 따옴표 대사는 인물이, 나머지 서술은 내레이션으로 (너무 길면 문장 단위로 나눔)
 */
import { Character, ChoiceEvent } from '../types';
import { buildBaseEventScene, isBaseChoiceEvent } from './baseEventScenes';

export interface EventSceneActor {
    key: string;
    name: string;
    /** resolveEntityRpgSprite에 그대로 넘길 인물 정보 */
    sprite: { id: string; name: string; gender?: string; [k: string]: any };
}

export interface EventSceneScript {
    eventId: string;
    emoji: string;
    title: string;
    actors: EventSceneActor[];
    lines: { speaker: string; text: string }[];
}

interface RoleNpc {
    emoji: string;
    name: string;
    gender: 'male' | 'female';
    /** 따옴표 대사가 없을 때 첫마디 ({p} = 플레이어) */
    opener: string;
}

const ROLE_BY_PREFIX: { test: RegExp; role: RoleNpc }[] = [
    { test: /^(slayer_cult|divine_|sacred_festival)/, role: { emoji: '⛪', name: '신전 전령', gender: 'female', opener: '{p}님! 신전에서 급히 전할 말씀이 있어 찾아왔습니다.' } },
    { test: /^(merc_|guild_invite)/, role: { emoji: '⚔️', name: '용병단 부관', gender: 'male', opener: '대장, 잠깐 시간 좀 내 주십쇼. 용병단에 일이 생겼습니다.' } },
    { test: /^(regional_uprising|mil_)/, role: { emoji: '🎖️', name: '전령병', gender: 'male', opener: '{p}님께 보고드립니다! 관할 지역에서 급보가 들어왔습니다!' } },
    { test: /^(school_|transfer_|legend)/, role: { emoji: '🏫', name: '교무 조교', gender: 'female', opener: '{p} 학생, 잠깐 이리 와 볼래요? 일이 생겼어요.' } },
    { test: /^(colleague_|killer_|rec_|recommendation_|wedding_gift|rival_comp)/, role: { emoji: '📨', name: '소식꾼', gender: 'male', opener: '{p}님, 들으셨어요? 마침 전할 소식이 있어서요.' } },
    { test: /^(jealousy|date|burnout|breakup)_event/, role: { emoji: '💗', name: '동료', gender: 'female', opener: '{p}, 잠깐 얘기 좀 해.' } },
];
const DEFAULT_ROLE: RoleNpc = { emoji: '⚡', name: '전령', gender: 'male', opener: '{p}님, 잠시만요! 전해 드릴 일이 있습니다.' };

const roleOf = (id: string): RoleNpc => ROLE_BY_PREFIX.find(r => r.test.test(id))?.role || DEFAULT_ROLE;

/** callbackId(JSON 또는 문자열)에서 사람 id로 보이는 값을 모두 꺼낸다 */
const collectIds = (ev: ChoiceEvent): string[] => {
    const out = new Set<string>();
    const visit = (v: unknown) => {
        if (typeof v === 'string') out.add(v);
        else if (v && typeof v === 'object') Object.values(v as Record<string, unknown>).forEach(visit);
    };
    (ev.options || []).forEach(o => {
        const raw = o?.callbackId;
        if (!raw) return;
        try {
            visit(JSON.parse(raw));
        } catch {
            visit(raw);
        }
    });
    return [...out];
};

const MAX_LINE = 80;

/** 긴 글을 문장 단위로 끊어 한 줄이 너무 길지 않게 */
const chunkSentences = (text: string, maxChunks: number): string[] => {
    const sentences = text
        .replace(/\s+/g, ' ')
        .split(/(?<=[.!?。…])\s+/)
        .map(s => s.trim())
        .filter(Boolean);
    const chunks: string[] = [];
    for (const s of sentences) {
        const last = chunks[chunks.length - 1];
        if (last && last.length + s.length + 1 <= MAX_LINE) chunks[chunks.length - 1] = `${last} ${s}`;
        else chunks.push(s);
        if (chunks.length > maxChunks) break;
    }
    return chunks.slice(0, maxChunks);
};

const stripTitle = (t: string) => t.replace(/^\s*\[[^\]]*\]\s*/, '').trim();

export const buildChoiceEventSceneScript = (char: Character, ev: ChoiceEvent): EventSceneScript | null => {
    if (!ev?.id) return null;
    const pName = char.name || '대장';
    const title = stripTitle(ev.title || '');

    // 기지 소동은 기지 캔버스와 같은 대본을 쓴다 (기지 밖에서 일어났을 때)
    if (isBaseChoiceEvent(ev)) {
        const base = buildBaseEventScene(char, ev);
        if (base) {
            return {
                eventId: ev.id,
                emoji: '🏠',
                title,
                actors: base.actors.map(a => ({
                    key: a.key,
                    name: a.name,
                    sprite: { ...(a.source || {}), id: a.id, name: a.name },
                })),
                lines: base.lines,
            };
        }
    }

    const role = roleOf(ev.id);
    const text = `${ev.title || ''}\n${ev.description || ''}`;

    // 1) 이벤트에 얽힌 사람: 동료(현역·대기) → 학우 순, callbackId에 있거나 제목·설명에 이름이 나온 사람
    const ids = collectIds(ev);
    const people: EventSceneActor[] = [];
    const pushPerson = (id: string, name: string, src: any) => {
        if (!name || people.length >= 2 || people.some(p => p.sprite.id === id || p.name === name)) return;
        people.push({ key: `p${people.length}`, name, sprite: { ...src, id, name } });
    };
    const comps = [...(char.companions || []), ...(char.inactiveCompanions || [])].filter(Boolean);
    const mates = (char.schoolData?.classmates || []).filter(Boolean) as any[];
    comps.filter(c => ids.includes(c.id)).forEach(c => pushPerson(c.id, c.name, c));
    mates.filter(m => ids.includes(m.id)).forEach(m => pushPerson(m.id, m.name, m));
    comps.filter(c => c.name && c.name.length >= 2 && text.includes(c.name)).forEach(c => pushPerson(c.id, c.name, c));
    mates.filter(m => m.name && m.name.length >= 2 && text.includes(m.name)).forEach(m => pushPerson(m.id, m.name, m));

    const actors: EventSceneActor[] =
        people.length > 0
            ? people
            : [{ key: 'p0', name: role.name, sprite: { id: `event_npc_${role.name}`, name: role.name, gender: role.gender } }];

    // 2) 대사: 따옴표 안은 인물 대사, 나머지는 내레이션
    const desc = String(ev.description || '');
    const quotes: string[] = [];
    const narrative = desc
        .replace(/["“”]([^"“”]{2,})["“”]/g, (_m, q: string) => {
            quotes.push(q.trim());
            return ' ';
        })
        .trim();

    const lines: { speaker: string; text: string }[] = [];
    const narr = chunkSentences(narrative, quotes.length > 0 ? 2 : 3);
    if (quotes.length === 0) {
        lines.push({ speaker: actors[0].key, text: role.opener.replace(/\{p\}/g, pName) });
        narr.forEach(t => lines.push({ speaker: 'narrator', text: t }));
    } else {
        narr.forEach(t => lines.push({ speaker: 'narrator', text: t }));
        quotes.slice(0, 3).forEach((q, i) => {
            const who = actors[Math.min(i, actors.length - 1)].key;
            chunkSentences(q, 2).forEach(t => lines.push({ speaker: who, text: t }));
        });
    }
    if (lines.length === 0) lines.push({ speaker: actors[0].key, text: role.opener.replace(/\{p\}/g, pName) });

    return { eventId: ev.id, emoji: role.emoji, title, actors, lines: lines.slice(0, 7) };
};
