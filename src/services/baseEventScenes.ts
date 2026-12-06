/**
 * 기지 소동(checkAndTriggerBaseEvent의 선택형 이벤트)을 기지 캔버스 연출 대본으로 바꾼다.
 * 관련 동료 둘이 플레이어 곁으로 걸어와 말다툼·대화를 한 뒤 선택 창(ChoiceEventModal)이 뜬다.
 */
import { Character, ChoiceEvent } from '../types';

export type BaseSceneSpeaker = 'a' | 'b' | 'narrator';

export interface BaseSceneScript {
    eventId: string;
    actors: { key: 'a' | 'b'; id: string; name: string; source: any }[];
    lines: { speaker: BaseSceneSpeaker; text: string }[];
}

export const isBaseChoiceEvent = (ev: { id?: string } | null | undefined): boolean =>
    !!ev?.id && ev.id.startsWith('base_event_');

type Kind = 'spar' | 'cook' | 'room' | 'noise' | 'break' | 'supplies';

// {a}/{b}: 두 동료 이름, {p}: 플레이어 이름 — 이름 뒤에 조사가 붙지 않게 부르는 말로만 쓴다
const SCRIPTS: Record<Kind, { speaker: BaseSceneSpeaker; text: string }[]> = {
    spar: [
        { speaker: 'narrator', text: '연무장 쪽에서 목검 부딪히는 소리가 요란하다. 구경꾼이 하나둘 모여든다…' },
        { speaker: 'a', text: '{b}, 오늘은 내가 이긴다! 각오해!' },
        { speaker: 'b', text: '흥, 지난번처럼 바닥에 구르게 해 주지!' },
        { speaker: 'a', text: '어, {p}! 마침 잘 왔어. 누가 더 센지 똑똑히 봐 줘!' }
    ],
    cook: [
        { speaker: 'a', text: '짜잔~ 신작 보양 요리 완성! {b}, 딱 한 입만 먹어 봐!' },
        { speaker: 'b', text: '이… 이거 색깔이 왜 보라색이야…? 냄새도 좀…' },
        { speaker: 'a', text: '몸에 좋은 건 원래 이런 색이야! 아, {p}도 왔네? 같이 먹자!' },
        { speaker: 'b', text: '{p}… 제발 살려 줘…' }
    ],
    room: [
        { speaker: 'a', text: '이 소파는 창가 쪽에 두는 게 맞다니까!' },
        { speaker: 'b', text: '무슨 소리야, 벽난로 앞이 훨씬 아늑하잖아! 청소 구역도 네가 더 좁고!' },
        { speaker: 'a', text: '{p}! 네가 정해 줘. 누가 맞아?' }
    ],
    noise: [
        { speaker: 'b', text: '지금 몇 시인 줄 알아?! 쿵쿵거려서 한숨도 못 잤다고!' },
        { speaker: 'a', text: '수련은 밤에 해야 집중이 잘 된단 말이야!' },
        { speaker: 'b', text: '{p}, 이것 좀 어떻게 해 줘. 이러다 나 쓰러지겠어…' }
    ],
    break: [
        { speaker: 'narrator', text: '쾅! 연무장 쪽에서 무언가 부서지는 소리가 울렸다.' },
        { speaker: 'a', text: '…어, 이 훈련 기구 원래 이렇게 휘어져 있었나?' },
        { speaker: 'b', text: '마지막에 네가 힘을 너무 줬잖아!' },
        { speaker: 'a', text: '{p}… 이건 사고였어. 진짜야!' }
    ],
    supplies: [
        { speaker: 'a', text: '창고에 있던 육포, 네가 먹었지?!' },
        { speaker: 'b', text: '내가 왜! 어젯밤 창고 앞에서 서성인 건 너였잖아!' },
        { speaker: 'a', text: '{p}, 얘 좀 봐! 끝까지 발뺌이야!' }
    ]
};

const kindOf = (id: string): Kind | null => {
    const m = id.match(/^base_event_([a-z]+)_/);
    const k = m?.[1];
    return k && k in SCRIPTS ? (k as Kind) : null;
};

export const buildBaseEventScene = (char: Character, ev: ChoiceEvent): BaseSceneScript | null => {
    if (!isBaseChoiceEvent(ev)) return null;
    const kind = kindOf(ev.id);
    if (!kind) return null;
    let ids: { comp1Id?: string; comp2Id?: string } = {};
    try {
        ids = JSON.parse(ev.options?.[0]?.callbackId || '{}');
    } catch {
        return null;
    }
    const all = [...(char.companions || []), ...(char.inactiveCompanions || [])];
    const c1 = all.find(c => c.id === ids.comp1Id);
    const c2 = all.find(c => c.id === ids.comp2Id);
    if (!c1 || !c2) return null;
    const fill = (s: string) => s.replace(/\{a\}/g, c1.name).replace(/\{b\}/g, c2.name).replace(/\{p\}/g, char.name || '대장');
    return {
        eventId: ev.id,
        actors: [
            { key: 'a', id: c1.id, name: c1.name, source: c1 },
            { key: 'b', id: c2.id, name: c2.name, source: c2 }
        ],
        lines: SCRIPTS[kind].map(l => ({ speaker: l.speaker, text: fill(l.text) }))
    };
};
