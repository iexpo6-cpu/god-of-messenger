/**
 * 선택형 이벤트(ChoiceEvent)를 "인물이 걸어와 말을 거는" 짧은 연출 대본으로 바꾼다.
 * 학교·기지 캔버스가 직접 연출하지 않은 나머지 이벤트(신전·용병단·군·인맥·연애·관계 등)에 쓰인다.
 *
 * - 등장인물: 선택지 callbackId·제목·설명에 나온 동료/학우를 우선, 없으면 이벤트 종류별 전령 NPC
 * - 대사: 설명 속 따옴표 대사는 인물이, 나머지 서술은 내레이션으로 (너무 길면 문장 단위로 나눔)
 */
import { Character, ChoiceEvent } from '../types';
import { buildBaseEventScene, isBaseChoiceEvent } from './baseEventScenes';
import { buildMercenaryChoiceIntro, isMercenaryChoiceEvent } from './mercenaryStageScenes';
import { buildMilitaryChoiceIntro, isMilitaryChoiceEvent } from './militaryStageScenes';

export interface EventSceneActor {
    key: string;
    name: string;
    /** resolveEntityRpgSprite에 그대로 넘길 인물 정보 */
    sprite: { id: string; name: string; gender?: string; [k: string]: any };
    /** 걷는 스프라이트가 없는 몬스터·결정체 — 그림(visualUrl) 또는 이모지로 그린다 */
    monster?: { image?: string; icon?: string };
    /** 영혼처럼 반투명하게 */
    ghost?: boolean;
}

/** 대사와 함께 무대에 겹쳐 보이는 효과 */
export type StageFx =
    | 'petals' // 꽃잎이 흩날림 (결혼식)
    | 'holy' // 하늘에서 빛기둥 (신탁·축복)
    | 'transform' // 플레이어가 빛에 휩싸였다 바뀜 (전직·각성)
    | 'sparks' // 대장간 불꽃 + 망치 소리 흔들림
    | 'success' // 금빛 폭발
    | 'fail' // 붉게 번쩍 + 흔들림
    | 'cheer' // 관중 환호 (투기장)
    | 'shadow' // 어두운 그림자 (뒷골목)
    | 'hearts' // 하트가 떠오름 (육아·애정)
    | 'march'; // 깃발과 발소리 (파견 귀환)

/** 대사와 함께 무대 위에 붙는 종이 쪽지 (보수·변화 수치·첩보 등) */
export interface StageCardRow {
    label: string;
    value: string;
    tone?: 'up' | 'down';
}
export interface StageCard {
    title: string;
    /** 크게 보여 줄 한마디 (금액·이름) */
    big?: string;
    rows?: StageCardRow[];
}

export interface EventSceneScript {
    eventId: string;
    emoji: string;
    title: string;
    actors: EventSceneActor[];
    lines: { speaker: string; text: string; fx?: StageFx; card?: StageCard }[];
    /** 장면 내내 깔리는 효과 */
    ambientFx?: StageFx;
    /** 변신(transform) 효과로 빛나는 대상: 'player'(기본) 또는 배우 key */
    glowKey?: string;
    /** 전용 배경 (초급학교 운동장 / 강당 무대 / 용병·군대 장면 장소) */
    backdrop?: 'sports_field' | 'auditorium_stage' | 'merc_tavern' | 'merc_hq' | 'merc_yard' | 'merc_street' | 'merc_alley' | 'merc_road'
        | 'mil_office' | 'mil_warroom' | 'mil_yard' | 'mil_depot' | 'mil_plaza' | 'mil_village' | 'mil_wall';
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

/**
 * 이벤트별 세부 연출.
 * - name: 인물이 없을 때 대신 오는 NPC 이름 (callbackId 정보로 만들 수 있음)
 * - mode: 'quote'(기본: 따옴표=대사, 나머지=내레이션) / 'speech'(설명 전체가 NPC의 말) / 'narrate'(따옴표도 내레이션)
 * - opener: 대사가 없을 때 NPC의 첫마디, personOpener: 동료·학우가 올 때의 첫마디
 */
interface SceneOverride {
    test: RegExp;
    name?: (info: CbInfo) => string | undefined;
    gender?: 'male' | 'female';
    mode?: 'quote' | 'speech' | 'narrate';
    opener?: string;
    personOpener?: string;
    /** 두 번째 인물이 대사가 없을 때 마지막에 하는 말 */
    secondLine?: string;
    /** 인물을 찾아도 NPC가 오게 (예: 이름이 다른 단체명 속에만 나올 때) */
    npcOnly?: boolean;
}
interface CbInfo {
    raw: string[];
    json: Record<string, any>[];
}
const firstJson = (i: CbInfo, k: string) => i.json.map(j => j?.[k]).find(v => typeof v === 'string' && v) as string | undefined;
const firstRaw = (i: CbInfo) => i.raw.find(r => r && !r.startsWith('{') && !['none', 'decline'].includes(r));

const OVERRIDES: SceneOverride[] = [
    { test: /^slayer_cult_/, name: i => `${firstRaw(i) || ''} 광신도 대표`.trim(), gender: 'male', opener: '위대하신 {p}님! 저희는 이제 오직 당신만을 섬기겠나이다!' },
    { test: /^divine_dispute_/, name: i => `${firstRaw(i) || '타 신전'}의 사자`, gender: 'male' },
    { test: /^sacred_festival_/, name: i => `${firstRaw(i) || ''} 왕실 사절`.trim(), gender: 'female', opener: '{p}님! 국왕 폐하께서 축제 연회에 모시라 하셨습니다!' },
    { test: /^divine_diplomatic_dilemma_/, name: i => `${firstJson(i, 'nation') || firstRaw(i) || ''} 사절`.trim(), gender: 'male', mode: 'narrate', opener: '사자님! 부디… 부디 저희 나라를 구해 주십시오!' },
    { test: /^divine_pilgrimage_/, name: () => '성전 신관', gender: 'female', opener: '{p}님, 큰일입니다! 순례객들이 성전으로 끝도 없이 몰려오고 있어요!' },
    { test: /^divine_heresy_/, name: () => '성전 신관', gender: 'female', opener: '{p}님… 요즘 음지에서 불온한 소문이 돌고 있습니다.' },
    { test: /^merc_revolt_/, name: () => '용병단원', gender: 'male' },
    { test: /^merc_mentoring_/, name: i => firstRaw(i) || '신입 용병', gender: 'male', opener: '서, 선배님! 저… 꼭 가르침을 받고 싶습니다!' },
    { test: /^merc_headhunt_/, name: () => '스카우트 담당자', gender: 'female', npcOnly: true },
    // 다투는 두 단원(동료)이 직접 나와 언성을 높이고, 상황 보고는 내레이션으로
    {
        test: /^merc_internal_conflict_/,
        name: () => '용병단원',
        gender: 'male',
        mode: 'narrate',
        personOpener: '말 다 했어?! 무기 들어!',
        secondLine: '덤벼! 오늘 끝장을 보자고!',
    },
    { test: /^merc_rival_sabotage_/, name: () => '정찰병', gender: 'male', mode: 'speech' },
    { test: /^merc_rising_star_/, name: () => '촉망받는 단원', gender: 'male', mode: 'speech' },
    { test: /^merc_shady_deal_/, name: () => '후드를 쓴 의뢰인', gender: 'male' },
    { test: /^merc_fallen_family_/, name: i => `${firstJson(i, 'name') || '전우'}의 동생`, gender: 'male', opener: '저… 우리 형 물건을 찾으러 왔어요…' },
    { test: /^guild_invite_/, name: () => '용병단 사절', gender: 'male', opener: '{p}님이시죠? 저희 단장님의 전갈을 가지고 왔습니다.' },
    { test: /^regional_uprising_/, name: () => '전령병', gender: 'male' },
    { test: /^mil_petition_/, name: () => '주민 대표', gender: 'female', opener: '지휘관님, 부디 저희 사정을 들어 주십시오!' },
    { test: /^school_injury_/, personOpener: '으윽… {p}… 몸이… 말을 안 들어…', opener: '{p} 학생! 대련장에서 부상자가 나왔어요!' },
    {
        test: /^legendary_graduate_/,
        personOpener: '네가 요즘 소문이 자자한 후배인가? 반갑다.',
        secondLine: '실전이냐, 전술이냐. 어느 쪽을 배우고 싶은지 골라 보거라.',
    },
    { test: /^recommendation_/, secondLine: '…처음 뵙겠습니다. 잘 부탁드려요.' },
    {
        test: /^wedding_gift_npc_/,
        personOpener: '{p}! 소식 들었어? 우리… 결혼하게 됐어!',
        secondLine: '꼭 축하해 줬으면 좋겠어요.',
    },
    { test: /^jealousy_event_/, secondLine: '…나도 듣고 싶어. 똑바로 대답해.' },
    { test: /^(date|burnout|breakup)_event_/, personOpener: '{p}, 잠깐 얘기 좀 해.' },
];

/** 이름 뒤에 다른 글자가 바로 붙으면(예: '강철늑대' 속 '강철') 그 사람으로 보지 않는다 */
const JOSA = "(?:이\\(가\\)|와\\(과\\)|을\\(를\\)|은\\(는\\)|에게|이|가|와|과|은|는|을|를|의|에|도|님|['\"’”,.!?\\s]|$)";
const mentions = (text: string, name: string) =>
    new RegExp(`${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${JOSA}`).test(text);

/** callbackId(JSON 또는 문자열)에서 사람 id로 보이는 값을 모두 꺼낸다 */
const readCallbacks = (ev: ChoiceEvent): { ids: string[]; info: CbInfo } => {
    const out = new Set<string>();
    const info: CbInfo = { raw: [], json: [] };
    const visit = (v: unknown) => {
        if (typeof v === 'string') out.add(v);
        else if (v && typeof v === 'object') Object.values(v as Record<string, unknown>).forEach(visit);
    };
    (ev.options || []).forEach(o => {
        const raw = o?.callbackId;
        if (!raw) return;
        info.raw.push(raw);
        try {
            const j = JSON.parse(raw);
            if (j && typeof j === 'object') info.json.push(j);
            visit(j);
        } catch {
            visit(raw);
        }
    });
    return { ids: [...out], info };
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

    // 용병단 사건은 장소 배경이 있는 전용 대본을 쓴다
    if (isMercenaryChoiceEvent(ev)) {
        const merc = buildMercenaryChoiceIntro(char, ev);
        if (merc) return merc;
    }
    // 주민 민원·민중 봉기도 마찬가지
    if (isMilitaryChoiceEvent(ev)) {
        const mil = buildMilitaryChoiceIntro(char, ev);
        if (mil) return mil;
    }

    const role = roleOf(ev.id);
    const ov = OVERRIDES.find(o => o.test.test(ev.id));
    const text = `${ev.title || ''}\n${ev.description || ''}`;
    const { ids, info } = readCallbacks(ev);

    // 1) 이벤트에 얽힌 사람: 동료(현역·대기) → 학우 → 인맥 → 방문 교관 순,
    //    callbackId에 있거나 제목·설명에 이름이 나온 사람 (최대 2명)
    const people: EventSceneActor[] = [];
    const pushPerson = (id: string, name: string, src: any) => {
        if (!name || people.length >= 2 || people.some(p => p.sprite.id === id || p.name === name)) return;
        people.push({ key: `p${people.length}`, name, sprite: { ...src, id, name } });
    };
    const pools: any[][] = [
        [...(char.companions || []), ...(char.inactiveCompanions || [])],
        char.schoolData?.classmates || [],
        char.socialNetwork || [],
        (char as any).pendingInstructors || [],
    ].map(list => (list as any[]).filter(Boolean));
    if (!ov?.npcOnly) {
        // 동료 → 학우 → 인맥 → 교관 순, 같은 무리 안에서는 callbackId에 나온 순서대로
        // (예: 인맥 추천은 추천한 동료가 먼저, 결혼 소식은 당사자 → 배우자)
        pools.forEach(list =>
            ids.forEach(id => {
                const x = list.find(p => p.id === id);
                if (x) pushPerson(x.id, x.name, x);
            })
        );
        pools.forEach(list =>
            list.filter(x => x.name && x.name.length >= 2 && mentions(text, x.name)).forEach(x => pushPerson(x.id, x.name, x))
        );
    }

    const npcName = ov?.name?.(info) || role.name;
    const npcGender = ov?.gender || role.gender;
    const hasPeople = people.length > 0;
    const actors: EventSceneActor[] = hasPeople
        ? people
        : [{ key: 'p0', name: npcName, sprite: { id: `event_npc_${npcName}`, name: npcName, gender: npcGender } }];
    const opener = ((hasPeople ? ov?.personOpener : ov?.opener) || (hasPeople ? '{p}, 잠깐 얘기 좀 해.' : role.opener)).replace(
        /\{p\}/g,
        pName
    );

    // 2) 대사: 따옴표 안은 인물 대사, 나머지는 내레이션 (괄호 속 수치 안내는 뺀다)
    const mode = ov?.mode || 'quote';
    // 괄호 안내문만 뺀다 — '이(가)', '와(과)' 같은 조사 괄호는 남긴다
    const desc = String(ev.description || '')
        .replace(/\([^)]{4,}\)/g, ' ')
        .replace(/^\s*\[인연\]\s*/, '');
    const quotes: string[] = [];
    const narrative =
        mode === 'quote'
            ? desc
                  .replace(/["“”]([^"“”]{2,})["“”]/g, (_m, q: string) => {
                      quotes.push(q.trim());
                      return ' ';
                  })
                  .trim()
            : desc.trim();

    const lines: { speaker: string; text: string }[] = [];
    if (mode === 'speech') {
        chunkSentences(narrative, 4).forEach(t => lines.push({ speaker: actors[0].key, text: t }));
    } else if (quotes.length === 0) {
        lines.push({ speaker: actors[0].key, text: opener });
        chunkSentences(narrative, 3).forEach(t => lines.push({ speaker: 'narrator', text: t }));
    } else {
        chunkSentences(narrative, 2).forEach(t => lines.push({ speaker: 'narrator', text: t }));
        quotes.slice(0, 3).forEach((q, i) => {
            const who = actors[Math.min(i, actors.length - 1)].key;
            chunkSentences(q, 2).forEach(t => lines.push({ speaker: who, text: t }));
        });
    }
    // 두 번째 인물이 한마디도 안 하면 마지막에 짧게 반응
    if (actors.length > 1 && !lines.some(l => l.speaker === actors[1].key)) {
        lines.push({ speaker: actors[1].key, text: (ov?.secondLine || '…….').replace(/\{p\}/g, pName) });
    }
    if (lines.length === 0) lines.push({ speaker: actors[0].key, text: opener });

    return { eventId: ev.id, emoji: role.emoji, title, actors, lines: lines.slice(0, 7) };
};
