/**
 * 용병 시간 엔진(MercenaryTimeEngine)이 만드는 사건을 무대 장면으로 바꾼다.
 * - 일지 한 줄로 끝나던 것: 주점 소문 · 월급 · 합동 훈련 · 단장의 술 선물 · 단장의 경계
 * - 길거리 결투 신청: 전투 앞에 도전자가 길을 막는 장면
 * - 선택 사건 9종 + 가입 제안: 장소 배경이 있는 전용 도입 장면
 * - 선택한 뒤: 고른 답에 따라 달라지는 결과 장면 (실제로 바뀐 수치만 종이 쪽지로 보여 준다)
 * 확률·보상은 건드리지 않고, 이미 정해진 결과를 보여 주기만 한다.
 */
import { Character, ChoiceEvent } from '../types';
import type { EventSceneActor, EventSceneScript, StageCard, StageCardRow } from './choiceEventScenes';
import { stageKit, StageLine } from './lifeMomentStageScenes';
import { skipJoinSceneFor } from './globalStage';

const { pick, person, script } = stageKit;

// ───────────── 조연 ─────────────
/** 역할에 어울리는 공식 스프라이트 (이름이 매번 바뀌는 신입·라이벌은 배우 key로 찾는다) */
const LOOK: Record<string, string> = {
    '취한 떠돌이': 'npc_fisher_male', '주점 주인': 'npc_innkeeper_female', '용병단 회계': 'npc_teacher_lady',
    '고참 용병': 'npc_merc_red', '고참 단원': 'npc_merc_red', '용병단원': 'npc_merc_red',
    '동료 용병': 'npc_merc_blue', '젊은 단원': 'npc_merc_blue', '스카우트 담당자': 'npc_civil_merchant',
    '정찰병': 'npc_quest_scout', '후드를 쓴 의뢰인': 'npc_merc_desert', '용병단 사절': 'npc_quest_officer',
    '길드 중재관': 'npc_teacher_lib', '경비대장': 'npc_guard_male',
};
const LOOK_BY_KEY: Record<string, string> = { n: 'npc_child_squire', r: 'npc_soldier_magye', kid: 'npc_streetkid_male' };

const extra = (key: string, name: string, gender: 'male' | 'female' = 'male'): EventSceneActor => ({
    key,
    name,
    sprite: { id: `merc_extra_${name}`, name, gender, rpgSpriteKey: LOOK[name] || LOOK_BY_KEY[key] },
});
/** 단장: 인연에 등록된 사람이면 그 모습 그대로, 없으면 노련한 용병단장 모습 */
const captainActor = (cap: any, name = '단장'): EventSceneActor =>
    cap ? person('c', cap) : { key: 'c', name, sprite: { id: `merc_captain_${name}`, name, gender: 'male', rpgSpriteKey: 'npc_merc_veteran' } };

// ───────────── 도우미 ─────────────
/** 받침에 맞는 조사 ('이/가', '을/를', '은/는', '와/과' …) */
const josa = (word: string, withBatchim: string, without: string): string => {
    const code = word.charCodeAt(word.length - 1) - 0xac00;
    if (code < 0 || code > 11171) return `${word}${withBatchim}(${without})`;
    return `${word}${code % 28 ? withBatchim : without}`;
};

const rosterOf = (c: Character): any[] => [...(c.companions || []), ...(c.inactiveCompanions || [])].filter(Boolean);
const byId = (c: Character, id?: string): any => (id ? [...rosterOf(c), ...(c.socialNetwork || [])].find((p: any) => p?.id === id) : undefined);

const captainOf = (c: Character, groupId?: string): any => {
    const gid = groupId || c.mercenaryData?.joinedGroupId;
    return gid ? (c.socialNetwork || []).find(n => n.id === `faction_core_${gid}_Captain`) : undefined;
};

const parse = (raw?: string): Record<string, any> => {
    try {
        const j = JSON.parse(raw || '');
        return j && typeof j === 'object' ? j : {};
    } catch {
        return {};
    }
};
const signed = (n: number, unit = '') => `${n > 0 ? '+' : '−'}${Math.abs(n).toLocaleString()}${unit}`;

/** 선택 전후를 비교해 실제로 달라진 값만 쪽지로 적는다 */
const diffRows = (before: Character, after: Character, opts: { affectionIds?: string[]; loyalty?: boolean } = {}): StageCardRow[] => {
    const rows: StageCardRow[] = [];
    const push = (label: string, d: number, unit = '', badWhenUp = false) => {
        if (d) rows.push({ label, value: signed(d, unit), tone: d > 0 !== badWhenUp ? 'up' : 'down' });
    };
    push('소지금', (after.money || 0) - (before.money || 0), 'G');
    push('용병 명성', (after.mercenaryData?.reputation || 0) - (before.mercenaryData?.reputation || 0));
    push('공적치', (after.militaryData?.merit || 0) - (before.militaryData?.merit || 0));
    push('악명', (after.infamy || 0) - (before.infamy || 0), '', true);
    (opts.affectionIds || []).forEach(id => {
        const a = byId(after, id);
        const b = byId(before, id);
        if (a && b) push(`${a.name} 호감도`, (a.affection || 0) - (b.affection || 0));
    });
    if (opts.loyalty) {
        // 이미 최대·최소인 동료가 섞여 있어도, 실제로 움직인 폭 가운데 가장 큰 값을 적는다
        const deltas = (after.companions || []).map(c => (c.loyalty || 0) - (before.companions?.find(b => b.id === c.id)?.loyalty ?? (c.loyalty || 0)));
        const top = deltas.reduce((m, d) => (Math.abs(d) > Math.abs(m) ? d : m), 0);
        push('동료 충성도', top);
    }
    return rows;
};
const rowsCard = (title: string, rows: StageCardRow[]): StageCard | undefined => (rows.length ? { title, rows } : undefined);

// ───────────── 일지 한 줄 → 장면 ─────────────
export const buildTavernRumorScene = (city: string, rarity: string, item: string): EventSceneScript =>
    script('merc_rumor', '🍺', `주점의 뜬소문 — ${city}`, [extra('drunk', '취한 떠돌이', 'male'), extra('keeper', '주점 주인', 'female')], [
        { speaker: 'narrator', text: '왁자지껄한 주점. 옆자리의 떠돌이가 목소리를 낮추며 몸을 기울인다.' },
        { speaker: 'drunk', text: pick([`이봐, 들었나? ${city} 뒷골목에 굉장한 물건이 숨어 있다더군.`, `딸꾹… 자네한테만 말하는 거야. ${city} 뒷골목, 거기에 보물이 있어.`]) },
        { speaker: 'drunk', text: `${rarity} 등급이라고! 이름이 분명… ‘${item}’이었지.`, card: { title: '입수한 첩보', big: item, rows: [{ label: '장소', value: `${city} 뒷골목` }, { label: '등급', value: rarity }] } },
        { speaker: 'keeper', text: pick(['쉿, 그런 얘기를 크게 하면 어떡해요. 듣는 귀가 많다고요.', '손님도 갈 거면 서두르세요. 벌써 짐 싸는 사람도 봤으니까.']) },
        { speaker: 'player', text: pick(['…늦기 전에 한번 가 볼까.', '헛소문이라도 확인해 볼 값어치는 있겠어.']) },
    ], { backdrop: 'merc_tavern' });

export const buildSalaryScene = (char: Character, group: string, amount: number): EventSceneScript =>
    script('merc_salary', '💰', `용병단 급여일 — ${group}`, [extra('acc', '용병단 회계', 'female')], [
        { speaker: 'narrator', text: `${group} 본부. 급여일을 맞은 단원들이 줄을 섰다.` },
        { speaker: 'acc', text: `다음, ${char.name} 님! 이번 활동비 여기 있습니다.`, card: { title: '활동비 지급', big: `+${amount.toLocaleString()}G` } },
        { speaker: 'player', text: pick(['수고가 많으십니다.', '이 맛에 용병 하는 거지.', '장비부터 손봐야겠군.']) },
    ], { backdrop: 'merc_hq' });

const STAT_NAME: Record<string, string> = { STR: '힘', DEF: '방어', AGI: '민첩', CTRL: '제어', INT: '지능', WIS: '지혜' };
const STAT_LINE: Record<string, string> = {
    STR: '자세 낮추고, 허리로 베어라! 팔힘만 쓰지 말고!',
    DEF: '방패 올려! 맞는 순간까지 눈을 감지 마라!',
    AGI: '발을 멈추지 마! 멈추는 순간 진짜 전장이면 죽는다!',
    CTRL: '힘을 흘려보내지 마라. 끝까지 쥐고 있어!',
};

export const buildGroupTrainingScene = (stat: string): EventSceneScript =>
    script('merc_training', '⚔️', '용병단 합동 훈련', [extra('m1', '고참 용병', 'male'), extra('m2', '동료 용병', 'female')], [
        { speaker: 'narrator', text: '이른 아침 연무장. 나무검 부딪치는 소리가 울려 퍼진다.' },
        { speaker: 'm1', text: STAT_LINE[stat] || '한 번 더! 몸이 기억할 때까지!' },
        { speaker: 'm2', text: pick(['하아… 하아… 아직, 아직 더 할 수 있어!', '오늘은 절대 안 져! 덤벼!']) },
        { speaker: 'narrator', text: '땀에 젖은 단원들이 서로의 어깨를 두드린다.', card: { title: '훈련 성과', big: `${STAT_NAME[stat] || stat} +1` } },
    ], { backdrop: 'merc_yard' });

export const buildCaptainGiftScene = (char: Character, name: string): EventSceneScript => {
    const cap = captainOf(char);
    return script('merc_captain_gift', '🍶', `단장의 격려 — ${name}`, [captainActor(cap?.name === name ? cap : null, name)], [
        { speaker: 'c', text: pick([`${char.name}! 자네 활약, 내 귀에까지 들어왔네.`, '요즘 어딜 가나 자네 얘기뿐이더군. 단장으로서 어깨가 으쓱해.']) },
        { speaker: 'narrator', text: `${josa(name, '이', '가')} 품에서 묵직한 술병을 꺼내 내민다.`, card: { title: '단장의 선물', big: '독주 한 병', rows: [{ label: `${name} 호감도`, value: '+2', tone: 'up' }] } },
        { speaker: 'c', text: pick(['독하니 혼자 다 마시진 말게. 하하!', '아껴 둔 놈이야. 다음 의뢰도 부탁하지.']) },
        { speaker: 'player', text: pick(['감사히 받겠습니다, 단장님.', '다음엔 같이 한잔하시죠.']) },
    ], { backdrop: 'merc_hq' });
};

export const buildCaptainGlareScene = (char: Character, name: string): EventSceneScript => {
    const cap = captainOf(char);
    return script('merc_captain_glare', '👁️', `단장의 경계 — ${name}`, [captainActor(cap?.name === name ? cap : null, name)], [
        { speaker: 'narrator', text: '본부 복도. 단원들이 당신에게 먼저 인사를 건네자, 공기가 싸늘해진다.', fx: 'shadow' },
        { speaker: 'c', text: pick(['…요즘 인기가 아주 좋더군.', '이 용병단의 단장이 누구인지, 잊지는 않았겠지?']), fx: 'shadow' },
        { speaker: 'narrator', text: `${josa(name, '이', '가')} 사나운 눈빛을 남기고 지나쳐 간다.`, fx: 'shadow' },
    ], { backdrop: 'merc_hq' });
};

export type MercLogMemory = { mercGlareMonth?: string };

/** 새로 올라온 일지 줄에서 용병단 사건을 찾아 장면으로 (같은 종류는 한 번에 하나) */
export const buildMercenaryLogScenes = (char: Character, lines: string[], memory: MercLogMemory): EventSceneScript[] => {
    const scenes: EventSceneScript[] = [];
    const last = (re: RegExp) => lines.map(l => l.match(re)).filter(Boolean).pop() as RegExpMatchArray | undefined;

    const rumor = last(/^\[주점 소문\] 누군가 "(.+?)의 뒷골목에서 (.+?) 등급의 보물 '(.+?)'이\(가\)/);
    if (rumor) scenes.push(buildTavernRumorScene(rumor[1], rumor[2], rumor[3]));

    const salary = last(/^\[용병단 급여\] 소속 용병단 '(.+?)'으로부터 이번 달 활동비 ([\d,]+)G/);
    if (salary) scenes.push(buildSalaryScene(char, salary[1], Number(salary[2].replace(/,/g, ''))));

    const training = last(/^\[용병단 일상\] 연무장에서.*합동 훈련을 가졌습니다\. ([A-Z]+)이/);
    if (training) scenes.push(buildGroupTrainingScene(training[1]));

    const gift = last(/^\[용병단 소식\] 단장 '(.+?)'이 .*독주 한 병/);
    if (gift) scenes.push(buildCaptainGiftScene(char, gift[1]));

    // 단장의 경계는 자주 올라올 수 있어 한 달에 한 번만
    const glare = last(/^\[용병단\] 단장 '(.+?)'이 .*사나운 눈빛/);
    const month = (char.currentDate || '').slice(0, 7);
    if (glare && memory.mercGlareMonth !== month) {
        memory.mercGlareMonth = month;
        scenes.push(buildCaptainGlareScene(char, glare[1]));
    }
    return scenes;
};

// ───────────── 길거리 결투 신청 ─────────────
export const isMercenaryChallenge = (sourceId?: string) => !!sourceId?.startsWith('mercenary_challenger_');

export const buildStreetChallengeScene = (char: Character, sourceId: string | undefined, enemy: any): EventSceneScript => {
    const npc: any = byId(char, sourceId) || { name: enemy?.name || '떠돌이 용병' };
    const rows: StageCardRow[] = [{ label: '레벨', value: `Lv.${enemy?.level ?? npc.level ?? '?'}` }];
    if (npc.mercenaryRank) rows.push({ label: '용병 등급', value: String(npc.mercenaryRank) });
    return script('merc_challenge', '⚔️', `명성을 노린 도전 — ${npc.name}`, [person('r', npc)], [
        { speaker: 'narrator', text: '해 질 녘 거리. 낯선 용병 하나가 길 한가운데를 막아선다.' },
        { speaker: 'r', text: pick(['네가 요즘 이름 좀 날린다는 그 녀석이냐?', `${char.name}. 소문이 진짜인지 확인하러 왔다.`]) },
        { speaker: 'r', text: '가짜가 아닌지, 내 칼로 증명해 주지!', card: { title: '도전자', big: npc.name, rows } },
        { speaker: 'player', text: pick(['…피할 생각은 없어 보이는군.', '좋다. 후회하지 마라.']) },
        { speaker: 'narrator', text: '구경꾼들이 물러서고, 두 사람 사이로 검이 뽑힌다!', fx: 'shadow' },
    ], { backdrop: 'merc_street' });
};

// ───────────── 선택 사건: 도입 장면 ─────────────
export const isMercenaryChoiceEvent = (ev?: ChoiceEvent | null): boolean => !!ev?.id && /^(merc_|guild_invite_)/.test(ev.id);

type Scene = { emoji: string; backdrop: NonNullable<EventSceneScript['backdrop']>; actors: EventSceneActor[]; lines: StageLine[]; ambientFx?: EventSceneScript['ambientFx'] };

/** 제안을 보낸 용병단 정보 쪽지 */
const groupCard = (info: Record<string, any>, title: string): StageCard => {
    const rows: StageCardRow[] = [];
    if (info.nation) rows.push({ label: '거점', value: `${info.nation} ${info.city || ''}`.trim() });
    if (info.bonusGold) rows.push({ label: '계약금', value: `${Number(info.bonusGold).toLocaleString()}G`, tone: 'up' });
    return { title, big: info.name || '유력 용병단', rows };
};
const kid = (fallen: string) => extra('kid', `${fallen}의 동생`, 'male');

const introOf = (char: Character, ev: ChoiceEvent): Scene | null => {
    const id = ev.id;
    const infos = (ev.options || []).map(o => parse(o.callbackId));
    const find = (k: string) => infos.map(i => i[k]).find(Boolean) as string | undefined;
    const p = char.name || '대장';

    if (id.startsWith('merc_revolt_')) {
        const cap = captainOf(char);
        return {
            emoji: '🗡️', backdrop: 'merc_tavern',
            actors: [extra('m1', '고참 단원', 'male'), extra('m2', '젊은 단원', 'female')],
            lines: [
                { speaker: 'narrator', text: '늦은 밤 주점 구석. 단원 둘이 주위를 살피며 당신 앞에 앉는다.', fx: 'shadow' },
                { speaker: 'm1', text: `대장님, 이제 ${cap?.name ? `‘${cap.name}’ 단장` : '저런 단장'} 밑에 있을 이유가 없지 않습니까?` },
                { speaker: 'm2', text: '대장님 이름이 단장님보다 더 알려졌다는 거, 다들 알고 있어요.' },
                { speaker: 'm1', text: '저희와 함께 독립하시죠. 새로운 용병단을 세우는 겁니다!' },
                { speaker: 'narrator', text: '두 사람의 눈이 당신의 대답을 기다린다.' },
            ],
        };
    }
    if (id.startsWith('merc_mentoring_')) {
        const name = (ev.options || []).map(o => o.callbackId).find(v => v && v !== 'none') || '신입 용병';
        return {
            emoji: '🛡️', backdrop: 'merc_yard',
            actors: [extra('n', name, 'male')],
            lines: [
                { speaker: 'narrator', text: '연무장. 앳된 얼굴의 신입이 나무검을 끌어안고 달려온다.' },
                { speaker: 'n', text: `${p} 선배님! 저, 새로 들어온 ${name}입니다!` },
                { speaker: 'n', text: '선배님처럼 강해지고 싶습니다. 부디 저를 가르쳐 주십시오!' },
                { speaker: 'narrator', text: '깊이 숙인 고개가 좀처럼 올라오지 않는다. 제대로 가르치려면 며칠은 걸릴 것이다.' },
            ],
        };
    }
    if (id.startsWith('merc_headhunt_')) {
        const info = infos.find(i => i.guildId) || {};
        return {
            emoji: '📜', backdrop: 'merc_tavern',
            actors: [extra('s', '스카우트 담당자', 'female')],
            lines: [
                { speaker: 'narrator', text: '주점 안쪽 자리. 말끔한 차림의 사람이 봉인된 계약서를 내려놓는다.' },
                { speaker: 's', text: `${p} 님, 명성은 익히 들었습니다. 저희 단장님께서 꼭 모시고 싶어 하십니다.` },
                { speaker: 's', text: '우리와 함께 더 넓은 세상을 향하지 않겠습니까?', card: groupCard(info, '이적 제의') },
                { speaker: 'narrator', text: '지금의 동료들 얼굴이 하나둘 스쳐 지나간다.' },
            ],
        };
    }
    if (id.startsWith('merc_internal_conflict_')) {
        const a = byId(char, find('p1')) || { name: '용병단원' };
        const b = byId(char, find('p2')) || { name: '다른 단원' };
        return {
            emoji: '💢', backdrop: 'merc_yard',
            actors: [person('a', a), person('b', b)],
            lines: [
                { speaker: 'narrator', text: '연무장에서 고함이 터진다. 단원들이 둥글게 둘러서 있다.' },
                { speaker: 'a', text: pick(['말 다 했어?! 무기 들어!', '한 번만 더 지껄여 봐. 그 입, 못 놀리게 해 주지!']) },
                { speaker: 'b', text: pick(['덤벼! 오늘 끝장을 보자고!', '누가 겁먹을 줄 알고? 먼저 뽑은 건 너야!']) },
                { speaker: 'narrator', text: '챙—! 두 사람의 무기가 동시에 뽑힌다. 이대로 두면 큰 사고가 난다!', fx: 'shadow' },
                { speaker: 'player', text: '둘 다 멈춰!' },
            ],
        };
    }
    if (id.startsWith('merc_rival_sabotage_')) {
        const rival = find('name') || '라이벌 용병단';
        return {
            emoji: '🚨', backdrop: 'merc_road',
            actors: [extra('s', '정찰병', 'male')],
            lines: [
                { speaker: 'narrator', text: '의뢰지로 가는 가도. 먼지투성이 정찰병이 헐레벌떡 뛰어온다.' },
                { speaker: 's', text: `단장님, 큰일입니다! ‘${rival}’ 녀석들이 길목을 막았습니다!` },
                { speaker: 's', text: '우리 보급품까지 몽땅 털어 갔습니다. 비겁한 놈들, 우리 명성을 시기하는 겁니다!' },
                { speaker: 'narrator', text: '길목의 목책 너머로 낯선 깃발이 비웃듯 펄럭인다.', fx: 'march' },
            ],
        };
    }
    if (id.startsWith('merc_rising_star_')) {
        const star = byId(char, find('targetId')) || { name: '촉망받는 단원' };
        return {
            emoji: '🌟', backdrop: 'merc_hq',
            actors: [person('t', star)],
            lines: [
                { speaker: 'narrator', text: `단장실. ${josa(star.name, '이', '가')} 한참을 머뭇거리다 문을 닫는다.` },
                { speaker: 't', text: '단장님… 사실 타국의 거대 용병단에서 제게 부단장 자리를 제안했습니다.' },
                { speaker: 't', text: '이곳도 좋지만, 그쪽 조건이 너무 파격적이라… 마음이 흔들립니다.', card: { title: '우리 용병단의 핵심 전력', big: star.name, rows: star.level ? [{ label: '레벨', value: `Lv.${star.level}` }] : [] } },
                { speaker: 'narrator', text: '내민 편지에는 다른 용병단의 인장이 선명하게 찍혀 있다.' },
            ],
        };
    }
    if (id.startsWith('merc_shady_deal_')) {
        return {
            emoji: '🌑', backdrop: 'merc_alley', ambientFx: 'shadow',
            actors: [extra('h', '후드를 쓴 의뢰인', 'male')],
            lines: [
                { speaker: 'narrator', text: '달빛도 들지 않는 뒷골목. 후드를 깊이 눌러쓴 자가 그림자에서 걸어 나온다.' },
                { speaker: 'h', text: '어느 가문의 후계자를… 사고사로 꾸며 처리해 주시오.' },
                { speaker: 'h', text: '보수는 길드 의뢰의 열 배. 지금 이 자리에서 현찰로 드리겠소.', card: { title: '어둠의 의뢰', big: '200,000G', rows: [{ label: '대가', value: '악명', tone: 'down' }] } },
                { speaker: 'narrator', text: '묵직한 돈주머니가 바닥에 떨어지며 둔탁한 소리를 낸다.' },
            ],
        };
    }
    if (id.startsWith('merc_fallen_family_')) {
        const fallen = char.mercenaryData?.lastCasualtyName || find('name') || '전우';
        return {
            emoji: '🕯️', backdrop: 'merc_street',
            actors: [kid(fallen)],
            lines: [
                { speaker: 'narrator', text: '용병단 본부 앞. 작은 아이 하나가 해가 지도록 문 앞에 서 있다.' },
                { speaker: 'kid', text: `저… ${fallen} 형 물건을 찾으러 왔어요.` },
                { speaker: 'kid', text: '형이 늘 그랬어요. 여기 단장님은 좋은 분이라고….' },
                { speaker: 'narrator', text: '퉁퉁 부은 눈이 당신을 올려다본다.' },
            ],
        };
    }
    if (id.startsWith('guild_invite_')) {
        const info = infos.find(i => i.guildId) || {};
        return {
            emoji: '🤝', backdrop: 'merc_street',
            actors: [extra('s', '용병단 사절', 'male')],
            lines: [
                { speaker: 'narrator', text: '거리를 걷는 당신을, 정복을 갖춰 입은 사절이 불러 세운다.' },
                { speaker: 's', text: `${p} 님이시죠? 저희 단장님의 전갈을 가지고 왔습니다.` },
                { speaker: 's', text: '당신의 실력을 높이 사고 계십니다. 저희와 정식 계약을 맺으시겠습니까?', card: groupCard(info, '가입 제안') },
            ],
        };
    }
    return null;
};

export const buildMercenaryChoiceIntro = (char: Character, ev: ChoiceEvent): EventSceneScript | null => {
    const s = introOf(char, ev);
    // 선택 창을 여닫는 열쇠로 쓰이므로 eventId는 사건 id 그대로 둔다
    return s ? { eventId: ev.id, title: (ev.title || '').replace(/^\s*\[[^\]]*\]\s*/, '').trim(), ...s } : null;
};

// ───────────── 선택 사건: 결과 장면 ─────────────
export const buildMercenaryChoiceResult = (before: Character, after: Character, ev: ChoiceEvent | undefined, idx: number): EventSceneScript | null => {
    if (!ev || !isMercenaryChoiceEvent(ev)) return null;
    const opt = ev.options?.[idx];
    if (!opt) return null;
    const id = ev.id;
    const cb = parse(opt.callbackId);
    const p = before.name || '대장';
    const make = (emoji: string, title: string, backdrop: Scene['backdrop'], actors: EventSceneActor[], lines: StageLine[], extraProps: Partial<EventSceneScript> = {}) =>
        script('merc_result', emoji, title, actors, lines, { backdrop, ...extraProps });

    if (id.startsWith('merc_revolt_')) {
        const groupId = before.mercenaryData?.joinedGroupId;
        const cap = captainOf(before, groupId);
        const capActor = captainActor(cap);
        if (opt.action === 'leave_group_with_loyalists') {
            const wasTemp = rosterOf(before).filter(c => c.isTemporary && c.factionId === groupId).map(c => c.id);
            const followers = rosterOf(after).filter(c => wasTemp.includes(c.id) && !c.isTemporary);
            const mate = followers[0] ? person('m', followers[0]) : extra('m', '고참 단원', 'male');
            return make('🚩', '새로운 시작', 'merc_hq', [capActor, mate], [
                { speaker: 'player', text: '단장님, 오늘부로 이곳을 떠나겠습니다.' },
                { speaker: 'c', text: pick(['네놈…! 내가 어떻게 키웠는데, 감히!', '배신자. 다음에 만나면 적으로 대하겠다.']), fx: 'shadow' },
                { speaker: 'm', text: '가시죠, 대장. 저희는 이미 짐을 쌌습니다.', fx: 'march' },
                { speaker: 'narrator', text: '등 뒤로 본부의 문이 닫힌다. 이제 당신만의 길이 시작된다.', card: { title: '용병단 독립', big: '자유 용병', rows: [{ label: '함께 나온 대원', value: `${followers.length}명` }, ...(cap ? [{ label: `${cap.name}`, value: '원수가 됨', tone: 'down' as const }] : [])] } },
            ]);
        }
        return make('🤝', '충성의 맹세', 'merc_hq', [capActor], [
            { speaker: 'player', text: '단장님 곁을 떠날 생각은 없습니다.' },
            { speaker: 'c', text: pick(['…그 말, 믿어도 되겠지?', '하, 괜한 걱정을 했군. 고맙네.']) },
            { speaker: 'narrator', text: '단장의 어깨에서 힘이 빠진다. 그래도 눈빛에는 묘한 경쟁심이 남아 있다.' },
        ]);
    }

    if (id.startsWith('merc_mentoring_')) {
        const name = (ev.options || []).map(o => o.callbackId).find(v => v && v !== 'none') || '신입 용병';
        const n = extra('n', name, 'male');
        return opt.callbackId !== 'none'
            ? make('🛡️', `특별 훈련 — ${name}`, 'merc_yard', [n], [
                  { speaker: 'player', text: '다시. 발끝부터 무너졌어.' },
                  { speaker: 'narrator', text: '해가 뜨고 지기를 여러 번. 나무검을 쥔 손에 굳은살이 박인다.' },
                  { speaker: 'n', text: '하앗—! 됐, 됐어요! 선배님, 방금 보셨어요?!', fx: 'cheer' },
                  { speaker: 'n', text: '이 은혜, 평생 잊지 않겠습니다!' },
              ])
            : make('🛡️', '다음 기회에', 'merc_yard', [n], [
                  { speaker: 'player', text: '미안하군. 요즘은 시간이 나질 않아.' },
                  { speaker: 'n', text: '아… 아닙니다! 바쁘신데 죄송했습니다.' },
                  { speaker: 'narrator', text: '아쉬운 발걸음이 연무장 끝으로 멀어진다.' },
              ]);
    }

    if (id.startsWith('merc_headhunt_') || id.startsWith('guild_invite_')) {
        const invite = id.startsWith('guild_invite_');
        if (opt.action === 'join_guild') {
            const cap = captainOf(after, cb.guildId);
            return make('🚩', `새로운 깃발 아래 — ${cb.name || '용병단'}`, 'merc_hq', [captainActor(cap, '새 단장')], [
                { speaker: 'narrator', text: `${[cb.nation, cb.city].filter(Boolean).join(' ') || '낯선 도시'}. 처음 보는 깃발이 걸린 본부의 문이 열린다.`, fx: 'march' },
                { speaker: 'c', text: pick([`잘 왔다, ${p}! 오늘부터 우리 식구다.`, `${josa(p, '을', '를')} 맞이하게 되어 영광이군. 기대하겠네.`]) },
                { speaker: 'player', text: pick(['잘 부탁드립니다, 단장님.', '밥값은 하겠습니다.']) },
                { speaker: 'narrator', text: '새 동료들이 잔을 높이 들어 올린다.', fx: 'cheer', card: { title: '소속 변경', big: cb.name || '용병단', rows: diffRows(before, after) } },
            ]);
        }
        return invite
            ? make('🍃', '바람을 따라', 'merc_street', [extra('s', '용병단 사절', 'male')], [
                  { speaker: 'player', text: '고마운 제안이지만, 아직은 자유로운 편이 좋습니다.' },
                  { speaker: 's', text: '아쉽군요. 마음이 바뀌시면 언제든 찾아 주십시오.' },
                  { speaker: 'narrator', text: '노을 진 길 위로, 당신은 다시 혼자 걸음을 옮긴다.' },
              ])
            : make('🤝', '지켜 낸 의리', 'merc_hq', [extra('m1', '고참 단원', 'male'), extra('m2', '젊은 단원', 'female')], [
                  { speaker: 'narrator', text: '제의를 거절했다는 소식은 당신보다 먼저 본부에 도착해 있었다.' },
                  { speaker: 'm1', text: '그 큰돈을 마다했다고? 하하, 역시 자네야!' },
                  { speaker: 'm2', text: '…남아 줘서 고마워요. 진심으로요.', fx: 'cheer' },
              ]);
    }

    if (id.startsWith('merc_internal_conflict_')) {
        const b1 = byId(before, cb.p1) || { name: '용병단원' };
        const b2 = byId(before, cb.p2) || { name: '다른 단원' };
        const actors = [person('a', b1), person('b', b2)];
        const rows = diffRows(before, after, { affectionIds: [cb.p1, cb.p2] });
        if (cb.type === 'punish')
            return make('⛓️', '엄격한 처벌', 'merc_hq', actors, [
                { speaker: 'player', text: '둘 다 근신이다. 동료에게 칼을 겨눈 대가는 무겁다.' },
                { speaker: 'a', text: '…알겠습니다.' },
                { speaker: 'b', text: '쳇… 저 녀석 때문에.', fx: 'shadow' },
                { speaker: 'narrator', text: '싸움은 멈췄지만, 방 안의 공기는 차갑게 식었다.', card: rowsCard('처분 결과', rows) },
            ]);
        if (cb.type === 'feast') {
            const reconciled = !byId(after, cb.p1)?.relations?.[cb.p2] && !!b1.relations?.[cb.p2];
            return make('🍻', '화해의 연회', 'merc_tavern', actors, [
                { speaker: 'narrator', text: '주점을 통째로 빌린 밤. 단원들의 잔이 쉴 새 없이 부딪친다.', fx: 'cheer' },
                ...(reconciled
                    ? ([
                          { speaker: 'a', text: pick(['…아까는 내가 심했어. 미안하다.', '한 잔 받아. 그걸로 풀자.']) },
                          { speaker: 'b', text: pick(['나도 잘한 거 없어. 자, 건배!', '흥, 오늘만 특별히 봐준다.']) },
                          { speaker: 'narrator', text: '어느새 두 사람은 어깨동무를 하고 노래를 부르고 있다.', card: rowsCard('화해 성공', rows) },
                      ] as StageLine[])
                    : ([
                          { speaker: 'a', text: '…술맛 떨어지게 왜 저 녀석이랑 같은 자리야.' },
                          { speaker: 'b', text: '누가 할 소리를.' },
                          { speaker: 'narrator', text: '잔치는 즐거웠지만, 두 사람의 앙금은 그대로 남았다.', card: rowsCard('앙금이 남았다', rows) },
                      ] as StageLine[])),
            ]);
        }
        // 결투: 힘이 오른 쪽이 승자
        const won = (byId(after, cb.p1)?.stats?.str || 0) > (b1.stats?.str || 0);
        const [wk, lk] = won ? ['a', 'b'] : ['b', 'a'];
        const [wn, ln] = won ? [b1.name, b2.name] : [b2.name, b1.name];
        return make('⚔️', '결판의 대련', 'merc_yard', actors, [
            { speaker: 'player', text: '좋다. 말로 안 되면 실력으로 끝내라!' },
            { speaker: 'narrator', text: '카앙—! 검과 검이 부딪치고, 둘러선 단원들이 함성을 지른다.', fx: 'cheer' },
            { speaker: lk, text: pick(['크윽…! …졌다.', '허억… 허억… 제법이잖아.']) },
            { speaker: wk, text: pick(['너도 만만치 않았어. 일어나.', '후우… 이제 속이 좀 풀리냐?']) },
            { speaker: 'narrator', text: '승자가 내민 손을 패자가 맞잡는다.', card: { title: '대련 결과', big: `${wn} 승리`, rows: [{ label: `${wn} 힘`, value: '+1', tone: 'up' }, { label: ln, value: '부상', tone: 'down' }] } },
        ]);
    }

    if (id.startsWith('merc_rival_sabotage_')) {
        const rival = cb.name || '라이벌 용병단';
        if (cb.type === 'retaliate')
            return make('🔥', '거점 습격', 'merc_road', [extra('r', `${rival} 대원`, 'male')], [
                { speaker: 'player', text: '빼앗긴 것을 되찾으러 간다. 전원, 돌격!', fx: 'march' },
                { speaker: 'r', text: '뭐, 뭐야?! 놈들이 쳐들어왔다! 무기 들어!' },
                { speaker: 'narrator', text: '목책이 부서지고, 두 용병단이 정면으로 맞붙는다!', fx: 'shadow' },
            ]);
        if (cb.type === 'report')
            return make('📜', '길드의 중재', 'merc_hq', [extra('g', '길드 중재관', 'female'), extra('r', `${rival} 대표`, 'male')], [
                { speaker: 'g', text: '조사 결과, 보급품 탈취가 사실로 확인되었습니다. 즉시 반환하십시오.' },
                { speaker: 'r', text: '…크흠. 유감으로 생각하오. 물건은 돌려주겠소.' },
                { speaker: 'narrator', text: '되찾은 보급 상자들이 창고로 실려 들어온다.', card: rowsCard('중재 결과', diffRows(before, after)) },
            ]);
        const mate = before.companions?.[0];
        return make('🥀', '먼 길을 돌아서', 'merc_road', [mate ? person('m', mate) : extra('m', '용병단원', 'male')], [
            { speaker: 'player', text: '여기서 피를 볼 필요는 없다. 돌아서 간다.' },
            { speaker: 'm', text: pick(['…분하지 않으십니까, 단장님.', '저런 놈들한테 길을 비켜 주다니…!']) },
            { speaker: 'narrator', text: '험한 산길을 따라 사흘. 누구도 입을 열지 않았다.', fx: 'shadow', card: { title: '우회', big: '3일 지연', rows: diffRows(before, after, { loyalty: true }) } },
        ]);
    }

    if (id.startsWith('merc_rising_star_')) {
        const star = byId(before, cb.targetId) || { name: '단원' };
        const t = person('t', star);
        const stayed = rosterOf(after).some(c => c.id === cb.targetId);
        const now = byId(after, cb.targetId);
        if (cb.type === 'bonus') {
            const d = (now?.loyalty || 0) - (star.loyalty || 0);
            return make('💰', `파격 대우 — ${star.name}`, 'merc_hq', [t], [
                { speaker: 'player', text: '네가 필요하다. 이건 내 마음이야.' },
                { speaker: 't', text: '이, 이렇게까지…! 단장님, 제가 어리석었습니다.' },
                { speaker: 't', text: '이 몸, 우리 용병단에 뼈를 묻겠습니다!', fx: 'cheer', card: rowsCard('이적 철회', [...diffRows(before, after), ...(d > 0 ? [{ label: `${star.name} 충성도`, value: signed(d), tone: 'up' as const }] : [])]) },
            ]);
        }
        if (cb.type === 'persuade')
            return make(stayed ? '🤝' : '💔', stayed ? `남기로 한 ${star.name}` : `떠나간 ${star.name}`, 'merc_hq', [t], [
                { speaker: 'player', text: '기억나나? 우리가 처음 함께 싸웠던 날.' },
                { speaker: 'narrator', text: '잠시 침묵이 흐르고, 두 사람은 같은 기억을 떠올린다.' },
                ...(stayed
                    ? ([
                          { speaker: 't', text: '…하하. 그때 단장님이 제 목숨을 구해 주셨죠.' },
                          { speaker: 't', text: '이 편지는 태워 버리겠습니다. 제 자리는 여기니까요.', fx: 'cheer' },
                      ] as StageLine[])
                    : ([
                          { speaker: 't', text: '잊은 적 없습니다. 하지만… 죄송합니다, 단장님.' },
                          { speaker: 'narrator', text: `${josa(star.name, '은', '는')} 깊이 고개를 숙이고 문을 나섰다.`, fx: 'shadow', card: { title: '설득 실패', big: `${star.name} 이탈`, rows: [] } },
                      ] as StageLine[])),
            ]);
        return make('🕊️', `더 넓은 세상으로 — ${star.name}`, 'merc_yard', [t], [
            { speaker: 'player', text: '가라. 넌 여기보다 더 큰 무대가 어울려.' },
            { speaker: 't', text: '단장님…. 이 은혜, 언젠가 반드시 갚겠습니다.' },
            { speaker: 'narrator', text: '짐을 멘 뒷모습이 연무장 문 너머로 작아진다. 단원들이 무기를 들어 배웅한다.', fx: 'march' },
        ]);
    }

    if (id.startsWith('merc_shady_deal_')) {
        if (opt.callbackId === 'accept')
            return make('🩸', '피 묻은 돈', 'merc_alley', [extra('h', '후드를 쓴 의뢰인', 'male')], [
                { speaker: 'narrator', text: '며칠 뒤, 신문 한구석에 어느 가문 후계자의 사고 소식이 실렸다.' },
                { speaker: 'h', text: '깔끔하군. 약속한 돈이오. 우린 만난 적 없는 거요.' },
                { speaker: 'narrator', text: '주머니는 무거워졌지만, 손끝의 감촉은 쉽게 지워지지 않는다.', card: rowsCard('어둠의 대가', diffRows(before, after, { loyalty: true })) },
            ], { ambientFx: 'shadow' });
        if (opt.callbackId === 'report')
            return make('⚖️', '정의 구현', 'merc_alley', [extra('g', '경비대장', 'male'), extra('h', '후드를 쓴 의뢰인', 'male')], [
                { speaker: 'player', text: '지금입니다!' },
                { speaker: 'g', text: '꼼짝 마라! 살인 교사 혐의로 체포한다!', fx: 'march' },
                { speaker: 'h', text: '크윽… 함정이었나…!' },
                { speaker: 'g', text: '덕분에 큰 사건을 막았습니다. 감사드립니다.', card: rowsCard('사건 해결', diffRows(before, after)) },
            ]);
        const mate = before.companions?.[0];
        return make('🛡️', '명예로운 용병', 'merc_alley', [extra('h', '후드를 쓴 의뢰인', 'male'), mate ? person('m', mate) : extra('m', '용병단원', 'male')], [
            { speaker: 'player', text: '돈 때문에 영혼을 팔지는 않는다. 꺼져라.' },
            { speaker: 'h', text: '…후회할 거요.', fx: 'shadow' },
            { speaker: 'm', text: pick(['역시 우리 단장님이십니다.', '단장님 밑에 있는 게 자랑스럽습니다.']), card: rowsCard('지켜 낸 명예', diffRows(before, after, { loyalty: true })) },
        ]);
    }

    if (id.startsWith('merc_fallen_family_')) {
        const fallen = before.mercenaryData?.lastCasualtyName || cb.name || '전우';
        const rows = diffRows(before, after, { loyalty: true });
        if (cb.type === 'recruit') {
            const had = new Set(rosterOf(before).map(c => c.id));
            const trainee = rosterOf(after).find(c => !had.has(c.id));
            // 이 장면이 합류 장면을 대신한다
            skipJoinSceneFor(trainee?.id);
            const t = person('t', trainee || { name: `${fallen}의 동생`, age: '15세' });
            return make('🔥', '이어지는 유지', 'merc_hq', [t], [
                { speaker: 'player', text: '형이 쓰던 검이다. …이제 네가 이어라.' },
                { speaker: 'narrator', text: '제 몸집만 한 검을, 떨리는 두 손이 단단히 움켜쥔다.' },
                { speaker: 't', text: '형처럼… 아니, 형보다 강해질게요!', card: { title: '수습 단원 합류', big: t.name, rows } },
            ]);
        }
        if (opt.callbackId === 'generous')
            return make('🕯️', '남겨진 가족을 위해', 'merc_street', [kid(fallen)], [
                { speaker: 'player', text: `${josa(fallen, '은', '는')} 용감한 전우였다. 네 생활은 우리가 책임지마.` },
                { speaker: 'kid', text: '흑… 감사합니다…. 형이 한 말이 맞았어요.' },
                { speaker: 'narrator', text: '문 안쪽에서 지켜보던 단원들이 조용히 고개를 숙인다.', card: rowsCard('연금 약속', rows) },
            ]);
        return make('✉️', '규정대로', 'merc_street', [kid(fallen)], [
            { speaker: 'player', text: '유품과 조의금이다. 조심히 돌아가거라.' },
            { speaker: 'kid', text: '…네.' },
            { speaker: 'narrator', text: '작은 뒷모습이 멀어진다. 단원들이 당신의 시선을 피한다.', fx: 'shadow', card: rowsCard('조의금 전달', rows) },
        ]);
    }
    return null;
};
