/**
 * 결과 글창으로만 끝나던 "인생의 순간"들을 공용 무대(EventSceneStage) 대본으로 만든다.
 * - 인생 전환점: 입대 · 전역 · 용병 등록 · 용병단 창설
 * - 큰 전쟁 결과: 침공 작전 · 성전 방어 · 마계 반란 진압
 * - 학교: 진급 · 기숙사 야식 파티 · 티타임 · 보드게임 · 대청소
 * - 신력: 태초의 빛 권능 하사 · 영생 · 스킬 신격화 · 제너럴 탄생
 * - 여관: 동료와 술자리 · 방랑인에게 술 대접 · 보스 소문
 * - 고강화: +10 이상 강화 · 초월 · 신화 옵션 · 옵션 최대 레벨 개방
 * - 종족 도시: 자원 공급 계약 · 비기 전수
 * - 기지: 파티 · 동료와 교류
 * - 가족·생사: 동료의 죽음(임종·비보) · 아이 탄생 · 가문 승계
 * 보상·수치는 건드리지 않고, 이미 정해진 결과를 장면으로 보여 주기만 한다.
 */
import { Character } from '../types';
import type { EventSceneActor, EventSceneScript, StageCard, StageFx } from './choiceEventScenes';

type Line = { speaker: string; text: string; fx?: StageFx; card?: StageCard };

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

const person = (key: string, p: any, fallbackName = '누군가'): EventSceneActor => ({
    key,
    name: p?.name || fallbackName,
    sprite: p && p.id ? p : { id: `stage_${key}_${p?.name || fallbackName}`, name: p?.name || fallbackName, gender: p?.gender },
});

const extra = (key: string, name: string, gender: 'male' | 'female' = 'male'): EventSceneActor => ({
    key,
    name,
    sprite: { id: `stage_${key}_${name}`, name, gender },
});

const script = (
    eventId: string,
    emoji: string,
    title: string,
    actors: EventSceneActor[],
    lines: Line[],
    extraProps: Partial<EventSceneScript> = {}
): EventSceneScript => ({
    eventId: `${eventId}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    emoji,
    title,
    actors,
    lines: lines.filter(l => l.text && l.text.trim()),
    ...extraProps,
});

/** 대상이 플레이어 본인이면 'player' 화자, 동료면 배우로 등록한다 */
const subject = (char: Character, entity: any | null, key = 't'): { speaker: string; actors: EventSceneActor[]; name: string } => {
    if (!entity || entity === char || entity.id === 'player' || entity.id === (char as any).id) {
        return { speaker: 'player', actors: [], name: char.name };
    }
    return { speaker: key, actors: [person(key, entity)], name: entity.name };
};

const nameList = (names: string[], max = 4) =>
    names.length > max ? `${names.slice(0, max).join(', ')} 외 ${names.length - max}명` : names.join(', ');

/** 다른 장면 모듈(worldAffairsStageScenes 등)이 같은 도우미를 쓰도록 공개 */
export const stageKit = { pick, person, extra, script, subject, nameList };
export type StageLine = Line;

// ───────────── 인생 전환점 ─────────────
export const buildCareerMilestoneScene = (
    char: Character,
    kind: 'enlist' | 'discharge' | 'merc_register' | 'merc_group',
    opts: { entity?: any | null; nation?: string; city?: string; groupName?: string; members?: any[]; stay?: number; leave?: number } = {}
): EventSceneScript => {
    if (kind === 'enlist') {
        const s = subject(char, opts.entity ?? null);
        const officer = extra('o', '모병관', 'male');
        const lines: Line[] = [
            { speaker: 'narrator', text: `${opts.nation || ''} 국방군 연병장. 북소리에 맞춰 신병들이 줄지어 선다.`, fx: 'march' },
            { speaker: 'o', text: `${s.name}! 오늘부로 이등병이다. 조국 앞에 선서하라!` },
            { speaker: s.speaker, text: pick(['선서! 나는 조국과 동료를 지키는 방패가 되겠습니다!', '충성! 맡은 바 임무를 끝까지 완수하겠습니다!']), fx: 'holy' },
            { speaker: 'narrator', text: '갓 지급된 군복의 단추가 햇빛에 반짝인다. 계급장 — 이등병.', fx: 'success' },
        ];
        return script('career_enlist', '🎖️', `입대 — ${s.name}`, [officer, ...s.actors], lines, { ambientFx: 'march' });
    }
    if (kind === 'discharge') {
        const lines: Line[] = [
            { speaker: 'narrator', text: '부대 정문 앞. 마지막 경례를 올리고 군모를 벗는다.', fx: 'march' },
            { speaker: 'player', text: pick(['그동안 고마웠다. 이제 각자의 길을 가자.', '…생각보다 길었고, 생각보다 짧았네.']) },
        ];
        if ((opts.stay || 0) > 0) lines.push({ speaker: 'narrator', text: `${opts.stay}명의 전우가 군복을 벗고 당신을 따라나섰다.`, fx: 'cheer' });
        if ((opts.leave || 0) > 0) lines.push({ speaker: 'narrator', text: `${opts.leave}명은 부대에 남거나 제 길을 떠났다. 언젠가 다시 만날 날이 오겠지.` });
        lines.push({ speaker: 'narrator', text: '전역 완료 — 다시 자유로운 사회인이다.', fx: 'success' });
        return script('career_discharge', '🎒', '전역', [], lines);
    }
    if (kind === 'merc_register') {
        const clerk = extra('c', '길드 접수원', 'female');
        const lines: Line[] = [
            { speaker: 'narrator', text: `${opts.city || ''} 용병 길드. 술 냄새와 쇠 냄새가 뒤섞인 홀에 의뢰서가 빽빽이 붙어 있다.` },
            { speaker: 'c', text: '이름 쓰시고… 여기 손도장. 네, 됐습니다. 오늘부터 F급 용병이세요!' },
            { speaker: 'narrator', text: '구리로 된 용병패가 손바닥에 묵직하게 놓인다.', fx: 'success' },
            { speaker: 'player', text: pick(['F급이라… 금방 올라가 주지.', '좋아, 첫 의뢰부터 골라 볼까.']) },
        ];
        return script('career_merc_register', '🪪', '용병 등록', [clerk], lines);
    }
    const members = (opts.members || []).filter(Boolean).slice(0, 2);
    const actors = members.map((m, i) => person(`m${i}`, m));
    const lines: Line[] = [
        { speaker: 'narrator', text: '창립식 날. 새로 맞춘 깃발이 장대 끝까지 천천히 올라간다.', fx: 'march' },
        { speaker: 'player', text: `오늘부터 우리는 '${opts.groupName || '용병단'}'이다. 이름값 하자!` },
    ];
    if (actors[0]) lines.push({ speaker: actors[0].key, text: pick(['단장님만 믿고 갑니다!', '드디어 우리 깃발이 생겼네요!']) });
    if (actors[1]) lines.push({ speaker: actors[1].key, text: pick(['명성은 우리가 쌓아 드리죠.', '우리 이름, 대륙 끝까지 알려 봅시다!']) });
    lines.push({ speaker: 'narrator', text: `'${opts.groupName || '용병단'}' 창설!`, fx: 'cheer' });
    return script('career_merc_group', '🚩', `용병단 창설 — ${opts.groupName || ''}`, actors, lines, { ambientFx: 'cheer' });
};

// ───────────── 큰 전쟁 결과 ─────────────
export const buildWarOutcomeScene = (
    char: Character,
    kind: 'invasion' | 'temple' | 'revolt',
    success: boolean,
    opts: { place?: string; enemy?: string; members?: any[]; casualties?: string[] } = {}
): EventSceneScript => {
    const squad = (opts.members || []).filter(Boolean).slice(0, 2);
    const actors = squad.map((m, i) => person(`m${i}`, m));
    const lead = actors[0]?.key;
    const place = opts.place || '전선';
    const lines: Line[] = [];

    if (kind === 'invasion') {
        if (success) {
            lines.push({ speaker: 'narrator', text: `${place}의 성벽 위에서 적의 깃발이 끌려 내려온다.`, fx: 'march' });
            if (lead) lines.push({ speaker: lead, text: pick(['거점 장악 완료! 전선이 한 걸음 앞으로 나아갔습니다!', '적군 퇴각! 이 땅은 이제 우리 겁니다!']), fx: 'success' });
            lines.push({ speaker: 'narrator', text: '아군의 깃발이 그 자리에 오르고, 함성이 성 안을 뒤흔든다.', fx: 'cheer' });
            lines.push({ speaker: 'player', text: pick(['잘 싸웠다. 모두 자랑스럽다.', '이 승리는 너희 거다.']) });
            return script('war_invasion_win', '⚔️', `침공 작전 대성공 — ${place}`, actors, lines, { ambientFx: 'cheer' });
        }
        lines.push({ speaker: 'narrator', text: `${place} 앞, 끝없이 몰려드는 적의 방패벽에 진격이 막혔다.`, fx: 'fail' });
        lines.push({ speaker: 'narrator', text: '후퇴 나팔이 울리고, 지친 병사들이 서로를 부축하며 돌아온다.', fx: 'shadow' });
        if (opts.casualties?.length) lines.push({ speaker: 'narrator', text: `돌아오지 못한 이름 — ${nameList(opts.casualties)}` });
        lines.push({ speaker: 'player', text: pick(['…다음엔 반드시.', '…무리였어. 미안하다.']) });
        return script('war_invasion_lose', '🕯️', `침공 실패 — ${place}`, [], lines, { ambientFx: 'shadow' });
    }

    if (kind === 'temple') {
        if (success) {
            lines.push({ speaker: 'narrator', text: `${opts.enemy || '적'}의 군세가 성전 계단 아래까지 밀려들었다. 그러나 방어선은 무너지지 않는다.`, fx: 'sparks' });
            if (lead) lines.push({ speaker: lead, text: pick(['성역은 단 한 걸음도 내주지 않았습니다!', '방어 성공! 적이 물러갑니다!']), fx: 'holy' });
            lines.push({ speaker: 'narrator', text: '성전의 종이 울려 퍼지고, 신자들이 무릎 꿇어 감사를 올린다.', fx: 'cheer' });
            return script('war_temple_win', '🛡️', `성전 방어 성공`, actors, lines, { ambientFx: 'holy' });
        }
        lines.push({ speaker: 'narrator', text: `방어선이 무너졌다! ${opts.enemy || '적'}의 군세가 성전 안으로 쏟아져 들어온다.`, fx: 'fail' });
        if (lead) lines.push({ speaker: lead, text: '더는 못 버팁니다…! 사자님, 직접 나서 주셔야 합니다!' });
        lines.push({ speaker: 'player', text: '…내가 간다.' });
        return script('war_temple_lose', '🔥', `방어선 붕괴`, actors, lines, { ambientFx: 'shadow' });
    }

    if (success) {
        lines.push({ speaker: 'narrator', text: `${place}. 반란군의 함성이 순식간에 비명으로 바뀐다.`, fx: 'shadow' });
        if (lead) lines.push({ speaker: lead, text: `배신자 ${opts.enemy || ''}의 목입니다. 이제 아무도 감히 고개를 들지 못할 겁니다.`, fx: 'success' });
        lines.push({ speaker: 'narrator', text: '성문 위에 효수된 머리가 걸리고, 도시는 숨소리조차 죽인다. 공포가 다시 이 땅을 지배한다.' });
        return script('war_revolt_win', '💀', `반란 진압 — ${place}`, actors, lines, { ambientFx: 'shadow' });
    }
    lines.push({ speaker: 'narrator', text: `반란군이 성전을 점령했다. ${opts.enemy || '반역자'}이(가) 당신의 옥좌에 앉는다.`, fx: 'fail' });
    lines.push({ speaker: 'narrator', text: '당신은 피투성이가 된 채 성 밖으로 내쫓겼다. 서열이 한 단계 무너진다.', fx: 'shadow' });
    lines.push({ speaker: 'player', text: '…반드시 되찾는다.' });
    return script('war_revolt_lose', '⛓️', `하극상 — 권력 찬탈`, [], lines, { ambientFx: 'shadow' });
};

// ───────────── 학교 ─────────────
export const buildSchoolLifeScene = (
    char: Character,
    kind: 'advance' | 'party' | 'tea' | 'boardgame' | 'cleaning',
    opts: { grade?: number; target?: any | null; classmates?: any[] } = {}
): EventSceneScript => {
    const mates = (opts.classmates || []).filter(Boolean);
    if (kind === 'advance') {
        const teacher = extra('t', '담임 선생님', 'female');
        const friend = mates[0] ? person('f', mates[0]) : null;
        const lines: Line[] = [
            { speaker: 'narrator', text: '강당에 학년 진급식 종이 울린다. 꽃잎이 창가로 흩날린다.', fx: 'petals' },
            { speaker: 't', text: `${char.name}, 시험 두 개 모두 통과! 축하해요. 오늘부터 ${opts.grade || ''}학년이에요.` },
            ...(friend ? [{ speaker: 'f', text: pick(['우리 같은 반 또 됐으면 좋겠다!', '야, 선배 되는 거야? 실감 안 나!']) }] : []),
            { speaker: 'narrator', text: `${opts.grade || ''}학년 진급!`, fx: 'success' },
        ];
        return script('school_advance', '🎓', `진급 — ${opts.grade || ''}학년`, friend ? [teacher, friend] : [teacher], lines, { ambientFx: 'petals' });
    }
    if (kind === 'party') {
        const actors = mates.slice(0, 2).map((m, i) => person(`m${i}`, m));
        const lines: Line[] = [
            { speaker: 'narrator', text: '기숙사 휴게실. 치킨과 피자 상자가 열리자 복도 끝까지 냄새가 퍼진다.' },
            ...(actors[0] ? [{ speaker: actors[0].key, text: pick(['헐, 이거 다 네가 산 거야?!', '오늘 밤은 안 잔다!']) }] : []),
            ...(actors[1] ? [{ speaker: actors[1].key, text: pick(['사감 선생님 오시기 전에 빨리 먹자!', '건배! 우리 반 최고!']) }] : []),
            { speaker: 'narrator', text: '밤늦도록 웃음소리가 끊이지 않았다. 반 친구들과 한층 가까워졌다.', fx: 'cheer' },
        ];
        return script('school_party', '🍕', '기숙사 야식 파티', actors, lines, { ambientFx: 'hearts' });
    }
    if (kind === 'tea') {
        const t = person('t', opts.target);
        const lines: Line[] = [
            { speaker: 'narrator', text: '달빛이 드는 창가 자리. 찻잔에서 김이 천천히 피어오른다.' },
            { speaker: 't', text: pick(['사실… 요즘 수련이 잘 안 돼서 고민이었어.', '너랑 이렇게 얘기하는 거, 생각보다 좋다.']) },
            { speaker: 'player', text: pick(['나도 그래. 같이 힘내자.', '언제든 또 마시자.']) },
            { speaker: 'narrator', text: `${t.name}와(과) 한층 각별한 사이가 되었다.`, fx: 'hearts' },
        ];
        return script('school_tea', '🍵', `심야 티타임 — ${t.name}`, [t], lines);
    }
    if (kind === 'boardgame') {
        const t = opts.target ? person('t', opts.target) : extra('t', '반 친구', 'male');
        const lines: Line[] = [
            { speaker: 'narrator', text: '라운지 탁자 위, 말들이 촘촘하게 맞물린 판 위로 긴장이 흐른다.' },
            { speaker: 't', text: pick(['잠깐, 그 수는 반칙 아니야?!', '흐흐, 이번엔 내가 이긴다.']) },
            { speaker: 'player', text: pick(['장군.', '…한 판 더?']) },
            { speaker: 'narrator', text: '승패를 떠나 둘 다 한참을 웃었다.', fx: 'success' },
        ];
        return script('school_boardgame', '🎲', '전략 보드게임 대국', [t], lines);
    }
    const actors = mates.slice(0, 2).map((m, i) => person(`m${i}`, m));
    const lines: Line[] = [
        { speaker: 'narrator', text: '빗자루와 대걸레를 든 학생들이 복도에 일렬로 선다.' },
        ...(actors[0] ? [{ speaker: actors[0].key, text: pick(['누가 여기다 양말 버렸어?!', '물 뿌린다, 비켜!']) }] : []),
        { speaker: 'narrator', text: '반짝반짝해진 휴게실에서 다 같이 바닥에 드러누웠다.', fx: 'success' },
    ];
    return script('school_cleaning', '🧹', '기숙사 합동 대청소', actors, lines);
};

// ───────────── 신력 ─────────────
export const buildDivineGrantScene = (
    char: Character,
    kind: 'light' | 'immortal' | 'apotheosis' | 'apotheosis_fail' | 'general',
    target: any | null,
    opts: { skillName?: string; statBoost?: number } = {}
): EventSceneScript => {
    const s = subject(char, target);
    const lines: Line[] = [];
    if (kind === 'light') {
        lines.push({ speaker: 'narrator', text: `제단 위에 '태초의 빛'이 떠오른다. 눈부신 빛줄기가 ${s.name}의 가슴으로 스며든다.`, fx: 'holy' });
        lines.push({ speaker: s.speaker, text: pick(['몸 안에서… 무언가 깨어난다…!', '이게… 신의 힘…?']), fx: 'transform' });
        lines.push({ speaker: 'narrator', text: `권능 하사 — 모든 능력치 +${opts.statBoost ?? ''}`, fx: 'success' });
        return script('divine_light', '✨', `권능 하사 — ${s.name}`, s.actors, lines, { ambientFx: 'holy' });
    }
    if (kind === 'immortal') {
        lines.push({ speaker: 'narrator', text: `태초의 빛이 ${s.name}을(를) 감싼다. 흐르던 모래시계가 그 자리에서 멈춘다.`, fx: 'holy' });
        lines.push({ speaker: s.speaker, text: pick(['시간이… 나를 비껴간다.', '이제 영원히 곁에 있을 수 있겠네요.']) });
        lines.push({ speaker: 'narrator', text: '영생의 축복 강림. 세월은 더 이상 그를 데려가지 못한다.', fx: 'success' });
        return script('divine_immortal', '♾️', `영생의 축복 — ${s.name}`, s.actors, lines, { ambientFx: 'holy' });
    }
    if (kind === 'apotheosis' || kind === 'apotheosis_fail') {
        lines.push({ speaker: 'narrator', text: `${s.name}이(가) 기술 [${opts.skillName || ''}]을(를) 펼치자, 하늘에서 빛의 기둥이 내려와 그 기술을 감싼다.`, fx: 'holy' });
        if (kind === 'apotheosis') {
            lines.push({ speaker: s.speaker, text: pick(['같은 기술인데… 차원이 다르다!', '이 힘이라면 신에게도 닿겠어.']), fx: 'transform' });
            lines.push({ speaker: 'narrator', text: `[신] ${opts.skillName || ''} — 위력 2배로 신격화!`, fx: 'success' });
            return script('divine_apotheosis', '🌟', `스킬 신격화 — ${opts.skillName || ''}`, s.actors, lines, { ambientFx: 'holy' });
        }
        lines.push({ speaker: 'narrator', text: '빛이 요동치더니 산산이 부서진다. 바친 제물이 재가 되어 흩날린다.', fx: 'fail' });
        lines.push({ speaker: s.speaker, text: pick(['…아직 그릇이 부족했나.', '다음엔… 반드시.']) });
        return script('divine_apotheosis_fail', '💨', '신격화 실패', s.actors, lines);
    }
    lines.push({ speaker: 'narrator', text: `마신 임페리얼의 칠흑 같은 권능이 ${s.name}의 영혼을 움켜쥔다.`, fx: 'shadow' });
    lines.push({ speaker: s.speaker, text: pick(['크윽… 영혼이… 다시 짜여진다…!', '하하… 이 힘, 나쁘지 않군.']), fx: 'transform' });
    lines.push({ speaker: 'narrator', text: `제11제너럴의 탄생. 마계가 새로운 이름 앞에 무릎 꿇는다.`, fx: 'success' });
    return script('divine_general', '👿', `제너럴의 탄생 — ${s.name}`, s.actors, lines, { ambientFx: 'shadow' });
};

// ───────────── 여관 ─────────────
export const buildInnScene = (
    char: Character,
    kind: 'drink' | 'wanderer' | 'rumor',
    other: any | null,
    opts: { place?: string } = {}
): EventSceneScript => {
    if (kind === 'drink') {
        const c = person('c', other);
        const lines: Line[] = [
            { speaker: 'narrator', text: '여관 구석 자리. 촛불 아래 술잔 두 개가 부딪친다.' },
            { speaker: 'c', text: pick(['오늘은 제가 살게요… 아, 이미 계산하셨어요?', '이렇게 마주 앉는 거, 오랜만이네요.', '건배! 우리가 함께한 날들에!']) },
            { speaker: 'player', text: pick(['앞으로도 잘 부탁해.', '오늘은 아무 생각 말고 마시자.']) },
            { speaker: 'narrator', text: '밤이 깊어 가고, 다음 날 아침 둘 다 기운이 넘쳤다. [사기 충천]', fx: 'cheer' },
        ];
        return script('inn_drink', '🍻', `술자리 — ${c.name}`, [c], lines, { ambientFx: 'hearts' });
    }
    if (kind === 'wanderer') {
        const w = person('w', other, '방랑인');
        const lines: Line[] = [
            { speaker: 'narrator', text: '구석에서 혼자 잔을 비우던 방랑인 앞에 고급 술병이 놓인다.' },
            { speaker: 'w', text: pick(['…날 아나? 뭐, 공짜 술은 사양 안 하지.', '하하, 이 여관에 이런 사람도 있었군.']) },
            { speaker: 'narrator', text: `${w.name}이(가) 경계를 풀고 웃는다.`, fx: 'hearts' },
        ];
        return script('inn_wanderer', '🍷', `방랑인에게 한잔 — ${w.name}`, [w], lines);
    }
    const informant = extra('i', '정보상', 'male');
    const lines: Line[] = [
        { speaker: 'narrator', text: '두건을 깊이 눌러쓴 사내가 당신 옆자리에 슬며시 앉는다.', fx: 'shadow' },
        { speaker: 'i', text: `…${opts.place || '그 지역'}의 주인 말이오? 쉿, 목소리 낮추시오.` },
        { speaker: 'i', text: '그놈이 무슨 힘을 쓰는지, 몇 레벨쯤 되는지, 뭘 떨구는지… 다 알려 드리지.' },
        { speaker: 'narrator', text: '귓속말이 끝나자 사내는 동전을 챙겨 사라졌다. 보스 정보를 손에 넣었다.', fx: 'success' },
    ];
    return script('inn_rumor', '🗝️', `보스 소문 — ${opts.place || ''}`, [informant], lines);
};

// ───────────── 고강화 ─────────────
export const buildHighEnhanceScene = (
    char: Character,
    realm: 'workshop' | 'temple' | 'magye',
    kind: 'enhance' | 'transcend' | 'option' | 'unlock',
    itemName: string,
    value: string,
    smith: any | null = null
): EventSceneScript => {
    const smithName = realm === 'temple' ? '성전 대장장이' : realm === 'magye' ? '심연의 대장장이' : '공방 장인';
    const s = smith ? person('s', smith) : extra('s', smithName, 'male');
    const glow: StageFx = realm === 'magye' ? 'shadow' : realm === 'temple' ? 'holy' : 'sparks';
    const lines: Line[] = [
        { speaker: 'narrator', text: realm === 'magye' ? '검붉은 불꽃이 모루를 핥는다. 망치가 내려칠 때마다 비명 같은 쇳소리가 울린다.' : realm === 'temple' ? '성수가 뿌려진 모루 위로 축복의 빛이 내려앉는다. 땅, 땅, 땅—' : '땅! 땅! 땅! 불꽃이 사방으로 튄다.', fx: glow },
    ];
    if (kind === 'enhance') {
        lines.push({ speaker: 's', text: pick(['…됐다. 이 정도면 전설에 이름을 올릴 물건이오.', '손이 떨리는군. 이런 녀석은 평생 몇 번 못 만들지.']) });
        lines.push({ speaker: 'narrator', text: `[${itemName}] ${value}!`, fx: 'success' });
    } else if (kind === 'transcend') {
        lines.push({ speaker: 's', text: '한계를 깨뜨렸소. 이 장비는 이제 더 높이 오를 수 있소.', fx: 'transform' });
        lines.push({ speaker: 'narrator', text: `[${itemName}] 초월 — ${value}`, fx: 'success' });
    } else if (kind === 'option') {
        lines.push({ speaker: 's', text: realm === 'magye' ? '저주가 제대로 스며들었군. 조심해서 쓰시오.' : '신화의 숨결이 깃들었소.', fx: 'transform' });
        lines.push({ speaker: 'narrator', text: `[${itemName}] 특별 옵션 — ${value}`, fx: 'success' });
    } else {
        lines.push({ speaker: 's', text: '옵션에 걸린 족쇄를 하나 풀었소.' });
        lines.push({ speaker: 'narrator', text: `[${itemName}] ${value}`, fx: 'success' });
    }
    lines.push({ speaker: 'player', text: pick(['…빛이 다르네.', '좋아, 이걸로 한 단계 더 올라간다.']) });
    return script(`enhance_${realm}_${kind}`, realm === 'magye' ? '🩸' : realm === 'temple' ? '⚜️' : '🔨', `${kind === 'enhance' ? '고강화' : kind === 'transcend' ? '초월' : kind === 'option' ? '특별 옵션' : '한계 개방'} — ${itemName}`, [s], lines, { ambientFx: glow });
};

// ───────────── 종족 도시 ─────────────
const RACE_INFO = {
    demon: { rep: '마인 제국 재무관', gender: 'male' as const, place: '마인 제국 계약의 전당', emoji: '😈' },
    elf: { rep: '숲연합 장로', gender: 'female' as const, place: '엘프 숲연합 세계수 아래', emoji: '🧝' },
    beast: { rep: '수인 연맹 족장', gender: 'male' as const, place: '수인 연맹 회합장', emoji: '🐺' },
};

export const buildRaceContractScene = (
    char: Character,
    race: 'demon' | 'elf' | 'beast',
    kind: 'supply' | 'skill',
    opts: { resource?: string; daily?: number; target?: any | null; skillName?: string } = {}
): EventSceneScript => {
    const info = RACE_INFO[race];
    const r = extra('r', info.rep, info.gender);
    const lines: Line[] = [{ speaker: 'narrator', text: `${info.place}.` }];
    if (kind === 'supply') {
        lines.push({
            speaker: 'r',
            text:
                race === 'demon'
                    ? '서명은 피로 하시오. 농담이오… 반쯤은. 30일간 마정석을 대 드리지.'
                    : race === 'elf'
                    ? '숲이 허락한 만큼만 베어 드리겠어요. 30일간 목재를 보내 드리죠.'
                    : `좋다! 30일간 ${opts.resource || '자원'}은 우리가 캐서 보낸다. 약속은 이빨로 지킨다!`,
        });
        lines.push({ speaker: 'narrator', text: '계약서에 인장이 찍힌다.', fx: race === 'demon' ? 'shadow' : 'success' });
        lines.push({ speaker: 'narrator', text: `${opts.resource || '자원'} 정기 공급 — 매일 +${opts.daily ?? ''}개, 30일간 기지로 배송된다.`, fx: 'success' });
        return script(`race_supply_${race}`, info.emoji, `${opts.resource || ''} 공급 계약 체결`, [r], lines);
    }
    const s = subject(char, opts.target ?? null);
    lines.push({ speaker: 'r', text: race === 'elf' ? '숨을 고르고, 숲의 소리를 들어 보세요…' : '눈을 감아라. 사냥감의 심장 소리를 들어라!' });
    lines.push({ speaker: s.speaker, text: pick(['…느껴진다.', '이게… 그 비기!']), fx: race === 'elf' ? 'petals' : 'sparks' });
    lines.push({ speaker: 'narrator', text: `${s.name}이(가) [${opts.skillName || ''}]을(를) 익혔다.`, fx: 'success' });
    return script(`race_skill_${race}`, info.emoji, `비기 전수 — ${opts.skillName || ''}`, [r, ...s.actors], lines);
};

// ───────────── 동료의 죽음 ─────────────
/** 자연사·급사·암살로 세상을 떠난 동료. reason은 deathTimeEngine이 정한 사인 그대로 */
export const buildCompanionDeathScene = (char: Character, comp: any, reason: string): EventSceneScript => {
    const n = comp?.name || '동료';
    const c = person('c', comp, n);
    const murdered = /살해/.test(reason);
    const peaceful = /별세|영면/.test(reason) && !murdered;
    if (peaceful) {
        const lines: Line[] = [
            { speaker: 'narrator', text: `조용한 방, 희미한 촛불 아래. ${n}이(가) 가쁜 숨을 고르며 당신의 손을 찾는다.`, fx: 'shadow' },
            { speaker: 'c', text: pick([`…함께 걸어온 길, 정말 즐거웠어. 고마워.`, `울지 마… 나는 충분히 행복했으니까.`, `먼저 가서… 기다리고 있을게.`]) },
            { speaker: 'player', text: pick(['…가지 마. 아직 같이 할 게 많잖아.', '고마웠어. 정말로… 고마웠어.']) },
            { speaker: 'narrator', text: '맞잡은 손에서 천천히 힘이 빠져나간다. 촛불이 한 번 흔들리고, 꺼졌다.' },
            { speaker: 'narrator', text: `${n} — ${reason}. 그 이름은 추모의 묘역에 새겨진다.`, fx: 'fail' },
        ];
        return script('companion_death_peaceful', '🕯️', `영면 — ${n}`, [c], lines, { ambientFx: 'shadow' });
    }
    const messenger = extra('m', '전령', 'male');
    const killer = murdered ? (reason.match(/'([^']+)'/)?.[1] || '') : '';
    const lines: Line[] = [
        { speaker: 'narrator', text: '문이 거칠게 열리고, 숨이 턱까지 찬 전령이 무릎을 꿇는다.', fx: 'shadow' },
        { speaker: 'm', text: murdered ? `비보입니다…! ${n}님께서… 자객 '${killer}'의 기습을 받아…!` : `비보입니다…! ${n}님께서… ${reason.replace(/(으로|하여)?\s*(사망|요절|전사)$/, '')}…!` },
        { speaker: 'player', text: murdered ? pick([`…'${killer}'. 그 이름, 절대 잊지 않는다.`, '누가… 누가 감히…!']) : pick(['…거짓말이지?', '어제까지만 해도 웃고 있었잖아…']) },
        { speaker: 'narrator', text: `${n} — ${reason}.`, fx: 'fail' },
    ];
    if (murdered && killer) lines.push({ speaker: 'narrator', text: `'${killer}'이(가) 원수로 인물 관계망에 새겨졌다.` });
    return script(murdered ? 'companion_death_murder' : 'companion_death_sudden', '🥀', `비보 — ${n}`, [messenger], lines, { ambientFx: 'shadow' });
};

// ───────────── 아이 탄생 ─────────────
export const buildBirthScene = (
    char: Character,
    childName: string,
    childGender: string,
    partner: any | null,
    opts: { playerIsMother?: boolean; blessed?: boolean } = {}
): EventSceneScript => {
    const actors = partner ? [person('s', partner)] : [];
    const isGirl = /여|female/i.test(childGender || '');
    const lines: Line[] = [
        { speaker: 'narrator', text: '긴 밤이 지나고, 새벽빛이 창을 물들일 무렵—' },
        { speaker: 'narrator', text: '“응애—!” 우렁찬 울음소리가 집 안을 가득 채운다.', fx: 'hearts' },
    ];
    if (opts.playerIsMother) {
        lines.push({ speaker: 'player', text: pick(['…안녕, 아가. 엄마야.', '이렇게… 작구나. 이렇게 따뜻하구나.']) });
        if (partner) lines.push({ speaker: 's', text: pick(['고생했어… 정말, 정말 고생했어.', '우리 아이야… 우리 아이라고!']) });
    } else {
        if (partner) lines.push({ speaker: 's', text: pick(['봐요, 당신 닮았어요.', '안아 볼래요? 조심, 조심…']) });
        lines.push({ speaker: 'player', text: pick(['…내가 아빠라니.', '안녕, 아가. 세상에 온 걸 환영해.', '평생 지켜 줄게.']) });
    }
    lines.push({ speaker: 'narrator', text: `${isGirl ? '딸' : '아들'} '${childName}' 탄생!`, fx: 'success' });
    if (opts.blessed) lines.push({ speaker: 'narrator', text: '아이의 이마 위로 신비한 빛이 맴돌다 스며든다. 축복받은 아이다!', fx: 'holy' });
    return script('family_birth', '👶', `새 생명의 탄생 — ${childName}`, actors, lines, { ambientFx: opts.blessed ? 'holy' : 'petals' });
};

// ───────────── 가문 승계 ─────────────
/** 승계 직후의 캐릭터 기준: 'player' 화자는 새 가주(후계자)다 */
export const buildSuccessionScene = (predecessorName: string, successorName: string, inheritedSkillName?: string): EventSceneScript => {
    const elder = extra('e', '가문의 원로', 'male');
    const lines: Line[] = [
        { speaker: 'narrator', text: `전대 가주 ${predecessorName}의 장례가 끝난 이튿날. 가문의 사당에 향이 피어오른다.`, fx: 'shadow' },
        { speaker: 'e', text: `${predecessorName} 님의 뜻에 따라, 오늘부터 ${successorName} 님을 이 가문의 주인으로 모십니다.` },
        { speaker: 'narrator', text: '선대가 쓰던 가문의 인장이 새 주인의 손에 놓인다.', fx: 'holy' },
    ];
    if (inheritedSkillName) lines.push({ speaker: 'narrator', text: `대대로 내려온 가문의 비기 [${inheritedSkillName}]이(가) 피를 타고 이어진다.`, fx: 'transform' });
    lines.push({ speaker: 'player', text: pick([`…선대께서 지켜 온 이름. 이제 제가 짊어지겠습니다.`, `지켜봐 주세요. 이 가문, 더 높이 세우겠습니다.`]) });
    lines.push({ speaker: 'narrator', text: `새 가주 ${successorName} 즉위.`, fx: 'success' });
    return script('family_succession', '🏯', `가문 승계 — ${successorName}`, [elder], lines, { ambientFx: 'holy' });
};

// ───────────── 옛 인연의 소식 (전령·배달부·음유시인이 전해 준다) ─────────────
/** 일지 한 줄이 옛 인연·인맥의 근황 소식인지 (라이벌·동료 본인 소식은 제외) */
export const isConnectionNewsLine = (line: string): boolean => {
    const l = line.trim();
    if (/^\[(입신양명|인연 소식|인연 경사|인연 비보)\]/.test(l)) return true;
    return /^\[소식\]/.test(l) && /인연|동창|옛 친구|가문에 경사/.test(l);
};

const NEWS_BEARERS: { name: string; gender: 'male' | 'female'; open: string[]; close: string[] }[] = [
    { name: '왕실 전령', gender: 'male', open: ['급히 전할 소식이 있어 달려왔습니다!', '전령입니다! 소식을 가져왔습니다.'], close: ['이상입니다. 그럼 다음 길을 서두르겠습니다!'] },
    { name: '우편 배달부', gender: 'female', open: ['편지 왔어요~! 옛 친구분들 소식이에요.', '안녕하세요! 오늘도 소식 한 아름 배달 왔습니다!'], close: ['답장 쓰시면 제가 또 들를게요!'] },
    { name: '떠돌이 음유시인', gender: 'male', open: ['♪ 길 위에서 들은 이야기 하나 들려드릴까요?', '여행하며 주워들은 소문이 있지요. 한번 들어 보시렵니까?'], close: ['♪ 이야기는 바람을 타고 또 흘러가겠지요.'] },
];

/** 소식 한 줄을 전달자가 말하는 문장으로 바꾼다 */
const newsToSpeech = (line: string): string =>
    line
        .trim()
        .replace(/^\[[^\]]+\]\s*/, '')
        .replace(/\[([^\]]+)\]/g, '$1')
        .replace(/'([^']+)'/g, '$1');

export const buildConnectionNewsScene = (char: Character, news: string[]): EventSceneScript => {
    const bearer = pick(NEWS_BEARERS);
    const b = extra('b', bearer.name, bearer.gender);
    const shown = news.slice(0, 3);
    const toneOf = (l: string): StageFx | undefined =>
        /비보|영면|살해|별세|사망/.test(l) ? 'shadow' : /경사|결혼|백년가약|태어났/.test(l) ? 'hearts' : /입신양명|승급|임관|각성|개화|돌파|이름을 떨/.test(l) ? 'success' : undefined;
    const lines: Line[] = [
        { speaker: 'narrator', text: bearer.name === '떠돌이 음유시인' ? '류트 소리와 함께 낯선 나그네가 다가와 모자를 벗는다.' : '문을 두드리는 소리. 먼지투성이 가방을 멘 사람이 숨을 고른다.' },
        { speaker: 'b', text: pick(bearer.open) },
        ...shown.map(l => ({ speaker: 'b', text: newsToSpeech(l), fx: toneOf(l) })),
    ];
    if (news.length > shown.length) lines.push({ speaker: 'b', text: `그 밖에도 ${news.length - shown.length}건의 소식이 더 있습니다. (일지에 적어 두었습니다)` });
    lines.push({ speaker: 'b', text: pick(bearer.close) });
    const sad = shown.some(l => toneOf(l) === 'shadow');
    const happy = shown.some(l => toneOf(l) === 'success' || toneOf(l) === 'hearts');
    lines.push({
        speaker: 'player',
        text: sad && !happy ? pick(['…그랬구나. 한번 찾아가 봐야겠어.', '…세월이 참 빠르네.']) : sad ? pick(['좋은 소식도, 슬픈 소식도 있구나…', '다들 각자의 길을 걷고 있구나.']) : pick(['다들 잘 지내는구나. 다행이다.', '하하, 대단한데? 나도 분발해야겠어.', '반가운 이름들이네.']),
    });
    return script('connection_news', bearer.name === '떠돌이 음유시인' ? '🎶' : '📜', '옛 인연의 소식', [b], lines, { ambientFx: sad && !happy ? 'shadow' : undefined });
};

// ───────────── 성전 정복 후 처분 · 속국 ─────────────
export const buildConquestScene = (
    char: Character,
    kind: 'plunder' | 'enslave' | 'mercy',
    temple: string,
    opts: { captive?: any; isMagye?: boolean; loot?: string } = {}
): EventSceneScript => {
    const lines: Line[] = [{ speaker: 'narrator', text: `함락된 ${temple}의 성전. 부서진 성상 사이로 연기가 피어오른다.`, fx: 'shadow' }];
    if (kind === 'plunder') {
        lines.push({ speaker: 'narrator', text: '보물고의 문이 부서지고, 금화와 마정석이 수레에 실려 나간다.', fx: 'sparks' });
        lines.push({ speaker: 'player', text: pick(['전부 챙겨. 하나도 남기지 마.', '패자에게 남길 건 없다.']) });
        lines.push({ speaker: 'narrator', text: `약탈 — ${opts.loot || ''}. 세간의 평판이 바닥으로 떨어진다. (악명 +100)`, fx: 'fail' });
        return script('conquest_plunder', '💰', `성전 약탈 — ${temple}`, [], lines, { ambientFx: 'shadow' });
    }
    if (kind === 'enslave') {
        const c = person('c', opts.captive, '포로');
        lines.push({ speaker: 'narrator', text: `쇠사슬에 묶인 ${c.name}이(가) 끌려 나와 무릎 꿇린다.` });
        lines.push({ speaker: 'c', text: pick(['…원하는 대로 하십시오. 저항하지 않겠습니다.', '…신이시여, 어찌하여…']) });
        lines.push({ speaker: 'player', text: '오늘부터 넌 내 사람이다.' });
        lines.push({ speaker: 'narrator', text: `${c.name}이(가) 강제로 복속되었다. (악명 +100)`, fx: 'fail' });
        return script('conquest_enslave', '⛓️', `노예화 — ${c.name}`, [c], lines, { ambientFx: 'shadow' });
    }
    lines.push({ speaker: 'narrator', text: '떨고 있던 백성들 앞에서, 당신은 검을 거두어 칼집에 꽂는다.' });
    lines.push({ speaker: 'player', text: opts.isMagye ? '…가라. 오늘만은 놓아주지.' : '모두 집으로 돌아가시오. 더 이상 피는 흘리지 않겠소.' });
    lines.push({ speaker: 'narrator', text: opts.isMagye ? '공포의 대명사가 베푼 뜻밖의 자비에, 백성들이 숨죽여 흐느낀다.' : '백성들이 무릎 꿇고 사자의 자비에 감사 기도를 올린다.', fx: 'holy' });
    return script('conquest_mercy', '🕊️', opts.isMagye ? '지배자의 관용' : '관용의 사자', [], lines, { ambientFx: 'holy' });
};

export const buildVassalScene = (char: Character, kind: 'tax' | 'exploit', nation: string, amount: string): EventSceneScript => {
    if (kind === 'tax') {
        const envoy = extra('e', `${nation} 징세관`, 'male');
        return script('vassal_tax', '🪙', `종주국 납세 — ${nation}`, [envoy], [
            { speaker: 'narrator', text: `${nation}의 징세관이 장부를 펼친 채 거만하게 서 있다.` },
            { speaker: 'e', text: '올해 몫이 전부 맞는군. 종주국께서도 만족하실 것이오.' },
            { speaker: 'player', text: pick(['…언젠가 이 장부, 거꾸로 쓰게 해 주지.', '이걸로 올해는 끝이오.']) },
            { speaker: 'narrator', text: `세금 납부 — ${amount}`, fx: 'success' },
        ]);
    }
    const envoy = extra('e', `${nation} 사절`, 'male');
    return script('vassal_exploit', '📦', `속국 수탈 — ${nation}`, [envoy], [
        { speaker: 'narrator', text: `${nation}의 사절이 고개를 조아린 채 창고 열쇠를 내민다.`, fx: 'shadow' },
        { speaker: 'e', text: '…올해 거둔 물자입니다. 부디 노여움을 거두어 주십시오.' },
        { speaker: 'player', text: pick(['부족하면 내년엔 더 가져가겠다.', '현명한 선택이다.']) },
        { speaker: 'narrator', text: `수탈 — ${amount}`, fx: 'success' },
    ]);
};

// ───────────── 마계 통치 ─────────────
export const buildMagyeRuleScene = (
    char: Character,
    kind: 'extract' | 'decree' | 'transform' | 'guardian',
    city: string,
    opts: { decreeLabel?: string; comp?: any; monsterName?: string; gain?: string } = {}
): EventSceneScript => {
    if (kind === 'extract') {
        return script('magye_extract', '⚗️', `죄악 정제 — ${city}`, [], [
            { speaker: 'narrator', text: `${city}의 정제소. 거대한 솥 안에서 검붉은 안개가 소용돌이친다.`, fx: 'shadow' },
            { speaker: 'narrator', text: '주민들의 절망과 타락이 한 방울씩 응결되어 결정으로 떨어진다.', fx: 'sparks' },
            { speaker: 'player', text: pick(['좋아, 질이 괜찮군.', '절망만큼 값진 연료는 없지.']) },
            { speaker: 'narrator', text: `정제 완료 — ${opts.gain || ''}`, fx: 'success' },
        ], { ambientFx: 'shadow' });
    }
    if (kind === 'decree') {
        const herald = extra('h', '칙령 낭독관', 'male');
        return script('magye_decree', '📜', `칙령 — ${opts.decreeLabel || ''}`, [herald], [
            { speaker: 'narrator', text: `${city} 광장. 북소리와 함께 해골 깃발이 일제히 올라간다.`, fx: 'march' },
            { speaker: 'h', text: `지배자의 이름으로 고한다! 오늘부터 '${opts.decreeLabel || ''}'을(를) 시행한다!` },
            { speaker: 'narrator', text: '군중 사이로 비명 같은 침묵이 번진다. 누구도 고개를 들지 못한다.', fx: 'shadow' },
            { speaker: 'player', text: pick(['두려워하라. 그것이 질서다.', '거역하는 자는 없겠지.']) },
            { speaker: 'narrator', text: '칙령 집행 완료.', fx: 'success' },
        ], { ambientFx: 'shadow' });
    }
    if (kind === 'transform') {
        const c = person('c', opts.comp, '대원');
        return script('magye_transform', '🧬', `마물 개조 — ${c.name}`, [c], [
            { speaker: 'narrator', text: '심연의 제단. 종말의 파편이 붉게 빛나며 의식진이 깨어난다.', fx: 'shadow' },
            { speaker: 'c', text: pick(['…이것이 당신의 뜻이라면.', '크윽… 몸이… 뒤틀린다…!']), fx: 'transform' },
            { speaker: 'narrator', text: `비명이 포효로 바뀐다. ${c.name}은(는) 더 이상 인간이 아니다.`, fx: 'fail' },
            { speaker: 'narrator', text: `[${opts.monsterName || '개조된 마물'}] 탄생 — 사육소로 보내졌다.` },
        ], { ambientFx: 'shadow' });
    }
    return script('magye_guardian', '🐉', `수호 마수 임명 — ${opts.monsterName || ''}`, [], [
        { speaker: 'narrator', text: `${city}의 성문 위로 거대한 그림자가 내려앉는다.`, fx: 'shadow' },
        { speaker: 'player', text: `오늘부터 이 땅의 어둠은 네가 지킨다, ${opts.monsterName || ''}.` },
        { speaker: 'narrator', text: '마수가 하늘을 향해 포효한다. 도시 전체가 그 울음에 떤다.', fx: 'success' },
    ], { ambientFx: 'shadow' });
};

// ───────────── 신과의 관계 ─────────────
export const buildDivineBondScene = (
    char: Character,
    kind: 'repent' | 'divine_enhance' | 'transfer',
    opts: { target?: any | null; itemName?: string; level?: number; element?: string; amount?: number } = {}
): EventSceneScript => {
    if (kind === 'repent') {
        return script('divine_repent', '🙏', '죄 사함', [], [
            { speaker: 'narrator', text: '텅 빈 예배당. 무릎 꿇은 당신의 그림자 위로 스테인드글라스의 빛이 떨어진다.' },
            { speaker: 'player', text: pick(['…지은 죄를 모두 내려놓겠습니다.', '용서받을 수 있을까요… 이런 저도.']) },
            { speaker: 'narrator', text: '머리 위로 따스한 빛이 내려와 어깨를 감싼다. 무거웠던 무언가가 씻겨 나간다.', fx: 'holy' },
            { speaker: 'narrator', text: `악명 -${opts.amount ?? ''}`, fx: 'success' },
        ], { ambientFx: 'holy' });
    }
    if (kind === 'divine_enhance') {
        return script('divine_enhance', '🔱', `신성 강화 — ${opts.itemName || ''}`, [], [
            { speaker: 'narrator', text: `성수 위에 놓인 [${opts.itemName || ''}] 위로 신의 숨결이 내려앉는다.`, fx: 'holy' },
            { speaker: 'narrator', text: '장비가 낮게 울리며 신력과 공명하기 시작한다.', fx: 'transform' },
            { speaker: 'narrator', text: `신성 레벨 ${opts.level ?? ''} 달성!`, fx: 'success' },
        ], { ambientFx: 'holy' });
    }
    const s = subject(char, opts.target ?? null);
    return script('divine_transfer', '🌀', `신력 재편 — ${s.name}`, s.actors, [
        { speaker: 'narrator', text: `${s.name}의 몸을 감싼 마력 회로가 하나씩 풀려 나간다.`, fx: 'transform' },
        { speaker: s.speaker, text: pick(['…전혀 다른 힘이 흘러들어 와.', '이게… 새로운 나?']) },
        { speaker: 'narrator', text: `신력 계통이 [${opts.element || ''}](으)로 재편되었다. 지난 전직 기록은 사라졌다.`, fx: 'success' },
    ], { ambientFx: 'holy' });
};

// ───────────── 수호기사 파견 · 세력 가입 ─────────────
export const buildAllegianceScene = (
    char: Character,
    kind: 'knight_depart' | 'knight_return' | 'faction_join',
    opts: { knight?: any; nation?: string; faction?: string; captain?: any; vice?: any } = {}
): EventSceneScript => {
    if (kind === 'faction_join') {
        const cap = person('c', opts.captain, '단장');
        const vice = opts.vice ? person('v', opts.vice, '부단장') : null;
        return script('faction_join', '🛡️', `세력 가입 — ${opts.faction || ''}`, vice ? [cap, vice] : [cap], [
            { speaker: 'narrator', text: `'${opts.faction || ''}'의 본부. 단원들이 술잔을 든 채 새 얼굴을 훑어본다.` },
            { speaker: 'c', text: pick(['어서 와라. 오늘부터 우린 한솥밥이다.', '등은 우리가 맡지. 대신 배신은 용서 없다.']) },
            ...(vice ? [{ speaker: 'v', text: pick(['문장 받아. 잃어버리면 곤란해.', '환영한다, 신입!']) }] : []),
            { speaker: 'narrator', text: '세력의 문장이 가슴에 달린다.', fx: 'cheer' },
        ]);
    }
    const k = person('k', opts.knight, '수호기사');
    if (kind === 'knight_depart') {
        return script('knight_depart', '🛡️', `수호기사 파견 — ${opts.nation || ''}`, [k], [
            { speaker: 'narrator', text: '성전 앞 계단. 은빛 갑옷의 기사가 한쪽 무릎을 꿇는다.', fx: 'holy' },
            { speaker: 'player', text: `${opts.nation || '그 나라'}의 평화를 너에게 맡긴다.` },
            { speaker: 'k', text: pick(['검과 이름을 걸고, 반드시 지켜 내겠습니다.', '성전의 빛이 닿지 않는 곳까지, 제가 가겠습니다.']) },
            { speaker: 'narrator', text: `${k.name}이(가) 말에 올라 먼 길을 떠난다.`, fx: 'march' },
        ]);
    }
    return script('knight_return', '🏰', `수호기사 귀환 — ${k.name}`, [k], [
        { speaker: 'narrator', text: '흙먼지 묻은 망토를 휘날리며 기사가 성전으로 돌아온다.', fx: 'march' },
        { speaker: 'k', text: pick([`${opts.nation || ''}에서의 임무를 마치고 돌아왔습니다.`, '부르심을 받고 곧장 달려왔습니다.']) },
        { speaker: 'player', text: pick(['수고 많았다. 푹 쉬어라.', '돌아와 줘서 다행이야.']) },
    ]);
};

// ───────────── 던전 비밀 보물 ─────────────
export const buildDungeonTreasureScene = (char: Character, place: string, loot: string): EventSceneScript =>
    script('dungeon_treasure', '🗝️', `비밀 보물 — ${place}`, [], [
        { speaker: 'narrator', text: `${place}, 무너진 벽 뒤로 숨겨진 방이 드러난다. 먼지 쌓인 궤짝 하나.` },
        { speaker: 'narrator', text: '덜컥— 자물쇠가 풀리자 황금빛이 쏟아져 나온다!', fx: 'sparks' },
        { speaker: 'player', text: pick(['찾았다…!', '이런 데 숨겨 두다니.']) },
        { speaker: 'narrator', text: `획득 — ${loot}`, fx: 'success' },
    ]);

// ───────────── 동료 설득 · 개명 ─────────────
export const buildCompanionBondScene = (
    char: Character,
    kind: 'rename' | 'persuade',
    comp: any,
    opts: { oldName?: string; newName?: string; job?: string; reply?: string } = {}
): EventSceneScript => {
    if (kind === 'rename') {
        const c = person('c', { ...comp, name: opts.newName || comp?.name }, opts.newName);
        return script('companion_rename', '✍️', `새 이름 — ${opts.newName || ''}`, [c], [
            { speaker: 'narrator', text: `${opts.oldName || ''}이(가) 새 이름이 적힌 종이를 한참 들여다본다.` },
            { speaker: 'player', text: `오늘부터 넌 '${opts.newName || ''}'이야.` },
            { speaker: 'c', text: pick([`${opts.newName || ''}… 좋네요. 마음에 들어요.`, '새 이름으로 불러 주세요. 왠지 새로 태어난 기분이에요.']), fx: 'hearts' },
        ]);
    }
    const c = person('c', comp);
    return script('companion_persuade', '🤝', `설득 성공 — ${c.name}`, [c], [
        { speaker: 'narrator', text: `${c.name}이(가) 한참을 고민하더니 천천히 고개를 든다.` },
        { speaker: 'c', text: (opts.reply || '').trim() || pick(['…알겠어요. 해 볼게요.', '당신이 그렇게까지 말한다면.']) },
        { speaker: 'narrator', text: `${c.name}의 새 직업 — ${opts.job || ''}`, fx: 'success' },
    ]);
};

// ───────────── 기지 파티 · 교류 ─────────────
export const buildBaseGatheringScene = (char: Character, kind: 'party' | 'interaction', members: any[], choice?: string): EventSceneScript => {
    const actors = members.filter(Boolean).slice(0, kind === 'party' ? 3 : 1).map((m, i) => person(`m${i}`, m));
    if (kind === 'party') {
        const lines: Line[] = [
            { speaker: 'narrator', text: '기지 마당에 긴 식탁이 차려지고, 모닥불이 타닥타닥 튄다.' },
            { speaker: 'player', text: '다들 고생 많았어! 오늘은 마음껏 먹고 마셔!' },
            ...actors.map((a, i) => ({ speaker: a.key, text: [pick(['건배!', '와, 오늘 진짜 잔치네요!']), pick(['이 고기 누가 구웠어요? 최고예요!', '노래 한 곡 하겠습니다!']), pick(['이런 날이 자주 있으면 좋겠다…', '모두 내일도 힘내요!'])][i] })),
            { speaker: 'narrator', text: '노랫소리가 밤하늘로 퍼져 간다. 모두의 피로가 씻은 듯 사라졌다.', fx: 'cheer' },
        ];
        return script('base_party', '🎉', '기지 파티', actors, lines, { ambientFx: 'cheer' });
    }
    const c = actors[0] || extra('m0', '동료', 'female');
    const night = choice === '함께 밤을 보내기';
    const lines: Line[] = night
        ? [
              { speaker: 'narrator', text: '창밖으로 별이 쏟아지는 밤.' },
              { speaker: c.key, text: pick(['오늘은… 곁에 있어 줄래요?', '이렇게 둘이 있으니까 좋다.']) },
              { speaker: 'narrator', text: '서로의 마음을 확인하며 깊은 밤을 보냈다.', fx: 'hearts' },
          ]
        : [
              { speaker: 'narrator', text: `${c.name}와(과) 기지 한쪽에서 ${choice || '이야기'}(으)로 하루를 보냈다.` },
              { speaker: c.key, text: pick(['오늘 즐거웠어요. 또 해요!', '이런 시간, 좋네요.', '다음엔 제가 먼저 부를게요.']) },
              { speaker: 'narrator', text: `${c.name}와(과) 조금 더 가까워졌다.`, fx: 'hearts' },
          ];
    return script('base_interaction', night ? '🌙' : '💬', `교류 — ${c.name}`, [c], lines);
};
