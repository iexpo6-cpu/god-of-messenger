/**
 * 거리 만남·약속·고백·조문·강의·동아리처럼 창(글)으로만 진행되던 장면을
 * 공용 무대(EventSceneStage) 대본으로 바꾼다. 무대가 끝나면 원래 창이 이어진다.
 */
import { Character } from '../types';
import type { EventSceneActor, EventSceneScript } from './choiceEventScenes';
import { getRelationVoice, encounterGreeting, encounterPlayerReply } from './relationSpeech';
import { ENCOUNTER_PLACE_INFO, EncounterPlace } from './randomEncounterService';

type Line = { speaker: string; text: string };

const person = (key: string, p: any, fallbackName = '누군가'): EventSceneActor => ({
    key,
    name: p?.name || fallbackName,
    sprite: p && p.id ? p : { id: `stage_${key}_${p?.name || fallbackName}`, name: p?.name || fallbackName, gender: p?.gender },
});

const extra = (key: string, name: string, gender: 'male' | 'female' = 'male'): EventSceneActor => ({
    key,
    name,
    sprite: { id: `stage_${key}`, name, gender },
});

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

const script = (eventId: string, emoji: string, title: string, actors: EventSceneActor[], lines: Line[]): EventSceneScript => ({
    eventId,
    emoji,
    title,
    actors,
    lines: lines.filter(l => l.text && l.text.trim()),
});

// ───────────── 우연한 만남 (도심·구역·들길·길드·군대) ─────────────
const ENCOUNTER_BACKDROP: Partial<Record<EncounterPlace, EventSceneScript['backdrop']>> = {
    guild: 'merc_hq',
    military: 'mil_yard',
};

export const buildRandomEncounterScene = (char: Character, npc: any, place: EncounterPlace = 'city'): EventSceneScript => {
    const v = getRelationVoice(char, npc);
    const bad = v.context === 'rival';
    const { strolling } = ENCOUNTER_PLACE_INFO[place];
    const at = place === 'overland' ? strolling : `${char.currentLocation?.city || ''} ${strolling}`.trim();
    const opening: Record<string, string> = {
        rival: `${at}, 낯익은 얼굴과 정면으로 마주쳤다. 공기가 순식간에 싸늘해진다.`,
        spouse: `${at}, 장바구니를 든 익숙한 뒷모습이 보인다.`,
        lover: `${at}, 누군가 멀리서부터 환하게 웃으며 뛰어온다.`,
        ex: `${at}, 한때 가까웠던 얼굴과 눈이 마주쳤다. 둘 다 잠시 멈칫한다.`,
        school: `${at}, 학교에서 보던 얼굴이 손을 번쩍 들며 다가온다.`,
        club: `${at}, 동아리에서 함께하던 얼굴이 반갑게 달려온다.`,
        temple: `${at}, 성전에서 뵌 신도가 공손히 고개를 숙이며 다가온다.`,
        military: `${at}, 군복 차림의 인물이 절도 있게 다가와 경례한다.`,
        merc: `${at}, 용병 길드에서 보던 얼굴이 어깨를 툭 친다.`,
    };
    const lines: Line[] = [
        { speaker: 'narrator', text: opening[v.context] || `${at}, 누군가 반갑게 손을 흔들며 다가온다.` },
        { speaker: 'npc', text: encounterGreeting(char, npc, v) },
        { speaker: 'player', text: encounterPlayerReply(npc, v) },
    ];
    const scene = script(`encounter_${npc?.id || 'npc'}`, bad ? '⚡' : '👋', bad ? `뜻밖의 마주침 — ${npc?.name}` : `우연한 만남 — ${npc?.name} (${v.label})`, [person('npc', npc)], lines);
    return { ...scene, backdrop: ENCOUNTER_BACKDROP[place] };
};

// ───────────── 약속 장소의 만남 ─────────────
export const buildAppointmentScene = (char: Character, appt: any, npc: any): EventSceneScript => {
    const p = char.name;
    const toMin = (t: string) => {
        const [h, m] = (t || '12:00').split(':').map(Number);
        return (h || 0) * 60 + (m || 0);
    };
    const cur = toMin(char.currentTime || '08:00');
    const at = toMin(appt?.appointmentTime || '12:00');
    const early = cur < at && at - cur > 60;
    const late = cur > at && cur - at > 60;
    const theme = appt?.themeName || (appt?.type === 'duel' ? '결투 약속' : '약속');
    const lines: Line[] = [];
    if (appt?.type === 'duel') {
        lines.push({ speaker: 'narrator', text: `약속한 결투 장소. ${npc?.name || '상대'}이(가) 팔짱을 낀 채 기다리고 있다.` });
        lines.push({ speaker: 'npc', text: late ? `늦었군, ${p}. 겁먹고 도망친 줄 알았어.` : `왔구나, ${p}. 오늘은 봐주지 않을 거야.` });
        lines.push({ speaker: 'player', text: '말은 필요 없지. 시작하자.' });
    } else if (early) {
        lines.push({ speaker: 'narrator', text: `약속 시간(${appt?.appointmentTime})보다 한참 일찍 도착했다. 아직 주변은 한산하다…` });
        lines.push({ speaker: 'player', text: '너무 일찍 왔나… 조금 기다려 볼까.' });
    } else if (late) {
        lines.push({ speaker: 'narrator', text: `약속 시간(${appt?.appointmentTime})이 한참 지나서야 도착했다. ${npc?.name || '상대'}의 표정이 굳어 있다.` });
        lines.push({ speaker: 'npc', text: `${p}… 얼마나 기다렸는지 알아? 이번이 처음은 아니잖아.` });
        lines.push({ speaker: 'player', text: '미안해, 정말 미안해. 사정이 있었어…' });
    } else {
        lines.push({ speaker: 'narrator', text: `${theme} 장소. 약속 시간에 맞춰 도착하자, 저 멀리서 익숙한 얼굴이 다가온다.` });
        lines.push({ speaker: 'npc', text: pick([`${p}! 딱 맞춰 왔네. 기다리고 있었어.`, `와 줬구나, ${p}. 오늘 정말 기대했어.`, `시간 딱 맞췄네! 역시 ${p}야.`]) });
        lines.push({ speaker: 'player', text: '기다리게 하면 안 되지. 자, 가 볼까?' });
    }
    return script(`appt_${appt?.id || 'x'}`, appt?.type === 'duel' ? '⚔️' : '📅', `${theme} — ${npc?.name || appt?.targetName || ''}`, [person('npc', npc)], lines);
};

// ───────────── 고백 ─────────────
export const buildConfessionScene = (char: Character, comp: any): EventSceneScript => {
    const p = char.name;
    return script(`confess_${comp?.id}`, '💗', `${comp?.name}의 고백`, [person('comp', comp)], [
        { speaker: 'narrator', text: '하루가 저물어 가는 시간. 평소와 달리 머뭇거리던 동료가 조용히 다가온다.' },
        { speaker: 'comp', text: `${p}… 잠깐, 시간 괜찮아? 할 얘기가 있어.` },
        { speaker: 'player', text: '응, 무슨 일인데? 표정이 평소랑 다르네.' },
        { speaker: 'comp', text: '그게… 오래 고민했어. 함께 싸우고, 웃고, 버텨 온 시간들 동안… 계속 같은 마음이었거든.' },
        { speaker: 'comp', text: '더는 숨기고 싶지 않아. 그러니까… 지금부터 하는 말, 끝까지 들어 줄래?' },
    ]);
};

// ───────────── 조문 (헌화·향·추모주) ─────────────
export const buildCondolenceScene = (char: Character, soul: any, rite: 'flower' | 'incense' | 'wine', whisper?: string): EventSceneScript => {
    const memory: string | undefined = Array.isArray(soul?.memories) && soul.memories.length > 0 ? pick(soul.memories as string[]) : undefined;
    const grave: EventSceneActor = {
        key: 'grave',
        name: `故 ${soul?.name || ''}`,
        sprite: { id: `grave_${soul?.id}`, name: soul?.name || '' },
        monster: { icon: '🪦' },
    };
    const actors: EventSceneActor[] = [grave];
    const lines: Line[] = [];
    const title = rite === 'flower' ? '하얀 국화 헌화' : rite === 'incense' ? '향공양과 묵념' : '추모주 헌주';
    const emoji = rite === 'flower' ? '💐' : rite === 'incense' ? '🕯️' : '🍶';
    lines.push({ speaker: 'narrator', text: `고요한 추모원. ${soul?.name}님의 묘비 앞에 섰다.${soul?.customEpitaph ? ` 비석에는 "${soul.customEpitaph}"라고 새겨져 있다.` : ''}` });
    if (rite === 'flower') {
        lines.push({ speaker: 'narrator', text: '순백의 국화 꽃다발을 조심스레 내려놓는다. 은은한 향기가 바람을 타고 퍼진다.' });
        lines.push({ speaker: 'player', text: memory ? `…기억나? ${memory} 그때가 아직도 선명해.` : `오랜만이야, ${soul?.name}. 잘 지내고 있지?` });
    } else if (rite === 'incense') {
        lines.push({ speaker: 'narrator', text: '향에 불을 붙이자 가느다란 연기가 피어오른다. 눈을 감고 묵념한다…' });
        lines.push({ speaker: 'player', text: memory ? `(${memory} …그 시간들, 잊지 않을게.)` : '(…편히 쉬어. 네 몫까지 걸어갈게.)' });
    } else {
        lines.push({ speaker: 'narrator', text: '묘비 앞에 맑은 술을 정갈하게 따른다. 잔에 비친 하늘이 잔잔히 흔들린다.' });
        lines.push({ speaker: 'player', text: `한 잔 받아, ${soul?.name}. 예전처럼 같이 마시고 싶었는데.` });
        actors.push({ ...person('spirit', soul), name: `${soul?.name}의 영혼`, ghost: true });
        lines.push({ speaker: 'narrator', text: '스치는 바람결 사이로, 희미한 형체가 따뜻하게 미소 짓는 것이 보인 것 같았다.' });
        if (whisper) lines.push({ speaker: 'spirit', text: whisper.replace(/^"|"$/g, '') });
    }
    return script(`condole_${soul?.id}_${rite}_${Date.now()}`, emoji, `${title} — ${soul?.name}`, actors, lines);
};

// ───────────── 강의 ─────────────
export const buildLectureScene = (char: Character, quest: any): EventSceneScript => {
    const p = char.name;
    // 내가 가르치는 수강생들 (급우가 아니라 이름 없는 학생들)
    return script(`lecture_${quest?.id || 'x'}`, '📖', quest?.title ? `강의 — ${quest.title}` : '특별 강의', [extra('s1', '앞줄 학생', 'male'), extra('s2', '뒷줄 학생', 'female')], [
        { speaker: 'narrator', text: '강의실 문을 열자, 웅성거리던 학생들이 하나둘 자리를 잡는다.' },
        { speaker: 's1', text: '앗, 오셨다! 오늘 강의는 실전 이야기라면서요?' },
        { speaker: 's2', text: '저 질문 엄청 많이 준비해 왔어요!' },
        { speaker: 'player', text: `좋아, 다들 앉아. 오늘은 내가 질문을 던질 거야. 너희가 어떤 전사가 될지는 그 답에 달렸어.` },
        { speaker: 'narrator', text: `${p}의 강의가 시작된다. (질문 10개)` },
    ]);
};

// ───────────── 동아리 ─────────────
export type ClubSceneKind = 'join' | 'activity' | 'sub' | 'tea' | 'gift' | 'training' | 'recruit';

export const buildClubScene = (
    char: Character,
    opts: { kind: ClubSceneKind; club: string; title: string; message: string; member?: any }
): EventSceneScript => {
    const p = char.name;
    const members: any[] = (char.clubData?.clubMembers || []).filter((m: any) => !m.isDead && !m.isPurged);
    const lead = opts.member || (members.length ? pick(members) : null);
    const leadActor = lead ? person('m1', lead) : extra('m1', `${opts.club} 부장`, 'female');
    const second = !opts.member && members.filter(m => m !== lead).length ? person('m2', pick(members.filter(m => m !== lead))) : null;
    const actors = second ? [leadActor, second] : [leadActor];
    const lines: Line[] = [];
    switch (opts.kind) {
        case 'join':
            lines.push({ speaker: 'm1', text: `어서 와! 네가 새로 들어온 ${p}구나. ${opts.club}에 온 걸 환영해!` });
            lines.push({ speaker: 'player', text: '잘 부탁드립니다!' });
            break;
        case 'activity':
        case 'sub':
            lines.push({ speaker: 'm1', text: pick([`${p}, 왔구나! 오늘 활동 바로 시작하자.`, `좋아, 다들 모였네. 오늘은 '${opts.title}'이야!`, `${p}! 기다렸어. 오늘도 힘내 보자고.`]) });
            if (second) lines.push({ speaker: 'm2', text: pick(['오늘은 지지 않을 거예요!', '준비 다 됐어요, 선배!', '같이 열심히 해 봐요!']) });
            lines.push({ speaker: 'narrator', text: opts.message });
            break;
        case 'tea':
            lines.push({ speaker: 'narrator', text: '동아리실 한편, 향긋한 허브차 향이 퍼진다.' });
            lines.push({ speaker: 'm1', text: `와, 차까지 준비해 온 거야? 고마워, ${p}.` });
            lines.push({ speaker: 'narrator', text: opts.message });
            break;
        case 'gift':
            lines.push({ speaker: 'player', text: '이거… 너 주려고 준비했어.' });
            lines.push({ speaker: 'm1', text: '엇, 나한테? 정말? …열어 봐도 돼?' });
            lines.push({ speaker: 'narrator', text: opts.message });
            break;
        case 'training':
            lines.push({ speaker: 'm1', text: `${p}, 오늘 대련 상대는 나야. 봐주기 없기다!` });
            lines.push({ speaker: 'player', text: '물론이지. 전력으로 간다!' });
            lines.push({ speaker: 'narrator', text: opts.message });
            break;
        case 'recruit':
            lines.push({ speaker: 'player', text: '…졸업하고 나서도, 같이 모험을 떠나지 않을래?' });
            lines.push({ speaker: 'm1', text: opts.message.replace(/^[^:]*:\s*/, '').replace(/^"|"$/g, '') });
            break;
    }
    return script(`club_${opts.kind}_${Date.now()}`, '🏫', opts.title || opts.club, actors, lines);
};
