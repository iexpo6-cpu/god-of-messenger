/**
 * 군대 시간 엔진(MilitaryTimeEngine)이 만드는 사건을 무대 장면으로 바꾼다.
 * - 바로 보여 주는 큰 사건: 침공 · 특별 토벌 명령 · 유지비 체납(단계가 오를 때) · 보급 정상화 · 세수 · 급여 · 세계 정세 브리핑
 * - 부대 일상(사격 대회 · 순찰 · 부상 · 전술 논의 등): 거의 매일 생기므로 같은 종류는 한 달에 한 번, 모두 합쳐 한 달에 세 번까지만
 * - 선택 사건: 민중 봉기 · 주민 민원 3종의 도입 장면과 고른 답에 따른 결과 장면, 봉기 진압전의 승패
 * 확률·보상은 건드리지 않고, 이미 정해진 결과를 보여 주기만 한다.
 */
import { Character, ChoiceEvent } from '../types';
import type { EventSceneActor, EventSceneScript, StageCard, StageCardRow } from './choiceEventScenes';
import { stageKit, StageLine } from './lifeMomentStageScenes';
import { byId, josa, parse, rowsCard, signed } from './mercenaryStageScenes';

const { pick, person, script } = stageKit;

// ───────────── 조연 ─────────────
const LOOK: Record<string, { sprite: string; gender: 'male' | 'female' }> = {
    전령병: { sprite: 'npc_quest_officer', gender: 'male' },
    '작전 참모': { sprite: 'npc_elder_general', gender: 'male' },
    '경리 장교': { sprite: 'npc_teacher_prof', gender: 'male' },
    '행정 보좌관': { sprite: 'npc_teacher_lady', gender: 'female' },
    보급관: { sprite: 'npc_quest_escort', gender: 'male' },
    병사: { sprite: 'npc_soldier_europe', gender: 'male' },
    '훈련 교관': { sprite: 'npc_elder_general', gender: 'male' },
    '군의관': { sprite: 'npc_nun_female', gender: 'female' },
    '성난 주민': { sprite: 'npc_farmer_male', gender: 'male' },
    '주민 대표': { sprite: 'npc_farmer_female', gender: 'female' },
    '늙은 농부': { sprite: 'npc_elder_grandpa', gender: 'male' },
    석공: { sprite: 'npc_civil_smith', gender: 'male' },
    '구호소 수녀': { sprite: 'npc_nun_female', gender: 'female' },
};
const role = (key: string, name: string): EventSceneActor => {
    const l = LOOK[name];
    return { key, name, sprite: { id: `mil_extra_${name}`, name, gender: l?.gender || 'male', rpgSpriteKey: l?.sprite } };
};
/** 일지에 나온 이름으로 동료·인연을 찾고, 없으면 이름만 가진 장교로 */
const named = (key: string, char: Character, name: string): EventSceneActor => {
    const p = [...(char.companions || []), ...(char.inactiveCompanions || []), ...(char.socialNetwork || [])].find((x: any) => x?.name === name);
    return p ? person(key, p) : { key, name, sprite: { id: `mil_named_${name}`, name, gender: 'male', rpgSpriteKey: 'npc_quest_officer' } };
};
const up = (label: string, value: string): StageCardRow => ({ label, value, tone: 'up' });
const down = (label: string, value: string): StageCardRow => ({ label, value, tone: 'down' });

// ───────────── 큰 사건 ─────────────
export const buildInvasionScene = (char: Character, nations: string[]): EventSceneScript =>
    script('mil_invasion', '🚨', `침공 — ${nations.join(' · ')}`, [role('s', '전령병'), role('o', '작전 참모')], [
        { speaker: 'narrator', text: '새벽, 작전실의 문이 거칠게 열린다. 멀리서 경종이 울리고 있다.' },
        { speaker: 's', text: `급보입니다! ${josa(nations.join(', '), '이', '가')} 국경을 넘었습니다!`, card: { title: '국경 침공', big: nations.join(' · '), rows: [{ label: '대응', value: '지휘 본부', tone: 'down' }] } },
        { speaker: 'o', text: pick(['전 부대에 비상을 걸었습니다. 명령만 내려 주십시오.', '적의 선봉이 빠릅니다. 서둘러 방어선을 정해야 합니다.']) },
        { speaker: 'player', text: pick(['…지도를 펴라. 반격한다.', '전군, 전투 준비!']), fx: 'march' },
    ], { backdrop: 'mil_warroom' });

export const buildMilitarySalaryScene = (char: Character, amount: number, note?: string): EventSceneScript => {
    const cut = !!note?.includes('감봉');
    const bonus = !!note?.includes('성과급');
    const rows: StageCardRow[] = cut ? [down('전황 악화', '30% 감봉'), up('참전 공훈', '+5')] : bonus ? [up('승전 성과급', '+50%')] : [];
    return script('mil_salary', '💰', '급여 지급일', [role('a', '경리 장교')], [
        { speaker: 'narrator', text: '매달 첫날. 경리 장교가 봉투가 든 상자를 안고 들어온다.' },
        {
            speaker: 'a',
            text: cut ? `${char.name} 님, 이번 달은… 전황이 나빠 급여가 깎였습니다.` : bonus ? `${char.name} 님! 승전 덕에 이번 달은 두둑합니다.` : `${char.name} 님, 이번 달 급여입니다. 확인 부탁드립니다.`,
            card: { title: '정기 급여', big: `+${amount.toLocaleString()}G`, rows },
        },
        { speaker: 'player', text: cut ? pick(['어쩔 수 없지. 전선을 되돌리는 게 먼저다.', '다들 힘들 때다. 이해한다.']) : pick(['수고했네.', '병사들 몫도 빠짐없이 챙겨 주게.']) },
    ], { backdrop: 'mil_office' });
};

export const buildUnrestScene = (city: string, loss: number): EventSceneScript =>
    script('mil_unrest', '🏚️', `흔들리는 민심 — ${city}`, [role('r', '주민 대표')], [
        { speaker: 'narrator', text: `${city}의 골목. 해가 지기도 전에 집집마다 문을 걸어 잠근다.`, fx: 'shadow' },
        { speaker: 'r', text: pick(['밤마다 도둑이 들어요. 대체 군인들은 뭘 하는 건가요?', '아이들을 밖에 내보낼 수가 없어요….']) },
        { speaker: 'narrator', text: '치안이 흔들리자 주민들의 마음도 멀어지고 있다.', card: { title: '지역 민심', rows: [down('민심', `−${loss}`)] } },
    ], { backdrop: 'mil_village' });

export const buildTaxScene = (char: Character, city: string, actor: string, amount: number, penalty: number): EventSceneScript => {
    const cmdr = actor.match(/대장 '(.+?)'/)?.[1];
    const actors = cmdr ? [named('c', char, cmdr)] : [role('c', '행정 보좌관')];
    const rows: StageCardRow[] = penalty > 0 ? [down('민심', `−${penalty}`)] : [];
    return script('mil_tax', '🏛️', `연례 세수 — ${city}`, actors, [
        { speaker: 'narrator', text: `3월 3일, ${city}의 한 해 세금이 모두 걷혔다. 장부가 책상 위에 쌓인다.` },
        { speaker: 'c', text: penalty > 0 ? '목표는 채웠습니다만, 세율이 높다고 원성이 자자합니다.' : '올해 세수는 순조롭게 걷혔습니다. 주민들도 협조적이었습니다.', card: { title: `${city} 지역 예산`, big: `+${amount.toLocaleString()}G`, rows } },
        { speaker: 'player', text: penalty > 0 ? pick(['…다음 해에는 세율을 다시 살펴봐야겠군.', '불만이 커지기 전에 손을 써야겠어.']) : pick(['주민들을 위해 잘 쓰도록 하지.', '수고했다. 허투루 쓰지 않겠다.']) },
    ], { backdrop: 'mil_office' });
};

export const buildSpecialOrderScene = (char: Character, commander: string): EventSceneScript => {
    const q = [...(char.militaryData?.activeMissions || [])].reverse().find(m => String(m?.id).startsWith('mil_vp_quest_'));
    const rows: StageCardRow[] = q ? [{ label: '보수', value: `${(q.rewardGold || 0).toLocaleString()}G` }, { label: '공적치', value: `${q.rewardMerit || 0}` }] : [];
    return script('mil_order', '📜', `특별 토벌 명령 — ${commander}`, [named('c', char, commander)], [
        { speaker: 'narrator', text: `지역 대장의 집무실. ${josa(commander, '이', '가')} 봉인된 명령서를 내민다.` },
        { speaker: 'c', text: `${q?.targetName ? `${josa(String(q.targetName), '이', '가')} 도시를 위협하고 있다.` : '도시를 위협하는 마물이 나타났다.'} 자네가 직접 처리하게.`, card: q ? { title: '특별 하달', big: `${q.targetName} 처치`, rows } : undefined },
        { speaker: 'player', text: pick(['맡겨 주십시오. 바로 출발하겠습니다.', '명령, 받들겠습니다!']) },
    ], { backdrop: 'mil_office' });
};

export const buildArrearsScene = (char: Character, stage: 1 | 2 | 3, days: number): EventSceneScript => {
    const card: StageCard = { title: '부대 유지비 체납', big: `${days}일째`, rows: stage === 1 ? [{ label: '현재', value: '보급 지연' }] : [down('부대원 충성도', stage === 2 ? '−2' : '−5')] };
    const says = {
        1: '지휘관님, 군 자금이 바닥났습니다. 이번 보급은 미뤄야 할 것 같습니다.',
        2: '남은 물자로는 며칠도 못 버팁니다. 병사들이 녹슨 검을 들고 훈련하고 있습니다.',
        3: '더는 못 버팁니다! 밤마다 짐을 싸는 병사가 늘고 있습니다!',
    }[stage];
    const murmurs = { 1: '…이번 달은 배급이 늦는답니까?', 2: '약속이 다르지 않습니까. 우리가 뭘 먹고 싸웁니까?', 3: '…이럴 거면 차라리 고향으로 돌아가겠습니다.' }[stage];
    return script(`mil_arrears${stage}`, '📦', stage === 3 ? '무너지는 군기' : stage === 2 ? '바닥나는 보급품' : '늦어지는 보급', [role('q', '보급관'), role('s', '병사')], [
        { speaker: 'narrator', text: '보급 창고. 보급관이 남은 물자를 세고 또 센다.', fx: stage > 1 ? 'shadow' : undefined },
        { speaker: 'q', text: says, card },
        { speaker: 's', text: murmurs, fx: stage > 1 ? 'shadow' : undefined },
        { speaker: 'player', text: stage === 3 ? '…내 책임이다. 반드시 자금을 구해 오겠다.' : pick(['조금만 버텨 다오. 곧 해결하겠다.', '알겠다. 자금부터 마련하지.']) },
    ], { backdrop: 'mil_depot' });
};

export const buildSupplyRestoredScene = (): EventSceneScript =>
    script('mil_restored', '📦', '보급 정상화', [role('q', '보급관'), role('s', '병사')], [
        { speaker: 'narrator', text: '덜컹거리는 소리와 함께 보급 마차가 줄지어 들어온다.', fx: 'march' },
        { speaker: 'q', text: '밀린 유지비가 전부 지급됐습니다! 창고가 다시 가득 찼습니다.' },
        { speaker: 's', text: pick(['고기다! 오늘 저녁은 고기다!', '역시 지휘관님! 믿고 있었습니다!']), fx: 'cheer' },
    ], { backdrop: 'mil_depot' });

/** 세계 정세: 한 번에 올라온 소식을 브리핑 하나로 묶는다 (큰 소식부터 최대 3건) */
const WORLD_RE = /^\[(국가 함락|전쟁 발발|전황 보고|세계 소식|세계 정세)\] (.+)$/;
const WORLD_ORDER = ['국가 함락', '전쟁 발발', '세계 소식', '전황 보고', '세계 정세'];
const tidy = (t: string) =>
    t
        .replace(/'([^']+)'(?:이\(가\)|은\(는\)|을\(를\)|와\(과\))/g, (m, n: string) => {
            if (m.includes('이(가)')) return josa(n, '이', '가');
            if (m.includes('은(는)')) return josa(n, '은', '는');
            if (m.includes('을(를)')) return josa(n, '을', '를');
            return josa(n, '과', '와');
        })
        .replace(/'/g, '');
export const buildWorldBriefingScene = (items: { kind: string; text: string }[]): EventSceneScript => {
    const sorted = [...items].sort((a, b) => WORLD_ORDER.indexOf(a.kind) - WORLD_ORDER.indexOf(b.kind)).slice(0, 3);
    const lines: StageLine[] = [{ speaker: 'narrator', text: '작전실 한가운데 펼쳐진 세계 지도 위로, 참모가 말을 옮긴다.' }];
    sorted.forEach(i => lines.push({ speaker: 'o', text: tidy(i.text), fx: i.kind === '국가 함락' ? 'shadow' : undefined }));
    lines.push({ speaker: 'player', text: pick(['세상이 조용할 날이 없군.', '불똥이 튀지 않게 경계를 늦추지 마라.', '계속 지켜보고 보고하도록.']) });
    return script('mil_briefing', '🗺️', '세계 정세 보고', [role('o', '작전 참모')], lines, { backdrop: 'mil_warroom' });
};

// ───────────── 부대 일상 ─────────────
type LifeRule = { kind: string; re: RegExp; build: (char: Character, m: RegExpMatchArray) => Omit<EventSceneScript, 'eventId'> };
const life = (emoji: string, title: string, backdrop: EventSceneScript['backdrop'], actors: EventSceneActor[], lines: StageLine[]) => ({ emoji, title, backdrop, actors, lines });

const LIFE: LifeRule[] = [
    {
        kind: 'contest', re: /^\[군대 일상\] '(.+?)'이\(가\) 부대 내 사격 대회에서 우승/,
        build: (c, m) => life('🎯', `사격 대회 우승 — ${m[1]}`, 'mil_yard', [named('c', c, m[1]), role('t', '훈련 교관')], [
            { speaker: 'narrator', text: '연병장의 과녁 앞. 마지막 한 발이 한가운데에 꽂힌다!', fx: 'cheer' },
            { speaker: 't', text: `명중! 이번 대회 우승은 ${m[1]}!`, card: { title: '사격 대회', big: '우승', rows: [up(`${m[1]} 충성도`, '+5')] } },
            { speaker: 'c', text: pick(['포상 휴가… 주시는 거죠, 지휘관님?', '보셨습니까? 이게 실력입니다!']) },
        ]),
    },
    {
        kind: 'injury', re: /^\[군대 사고\] '(.+?)'이\(가\) 훈련 도중/,
        build: (c, m) => life('🩹', `훈련 중 부상 — ${m[1]}`, 'mil_yard', [named('c', c, m[1]), role('d', '군의관')], [
            { speaker: 'narrator', text: '훈련이 멈추고, 병사들이 한 곳으로 모여든다.' },
            { speaker: 'c', text: pick(['윽… 괜찮습니다. 이 정도는 아무것도….', '죄송합니다. 발을 헛디뎠습니다.']), fx: 'shadow' },
            { speaker: 'd', text: '가벼운 부상이에요. 그래도 당분간은 쉬게 해 주세요.', card: { title: '부상 보고', big: m[1], rows: [down('체력', '감소')] } },
        ]),
    },
    {
        kind: 'excellent', re: /^\[군대 소식\] '(.+?)' 대원이 훈련 중 우수한/,
        build: (c, m) => life('🎖️', `우수 훈련병 — ${m[1]}`, 'mil_yard', [named('c', c, m[1]), role('t', '훈련 교관')], [
            { speaker: 't', text: `모두 봐라! ${m[1]}처럼 하는 거다!` },
            { speaker: 'c', text: pick(['아직 멀었습니다. 한 번 더 하겠습니다!', '감사합니다, 교관님!']), card: { title: '훈련 성적 우수', big: m[1], rows: [up('공훈', '+1')] } },
        ]),
    },
    {
        kind: 'admin', re: /^\[지역 행정\] (.+?)의 대장 '(.+?)'이\(가\) .*치안\(\+(\d+)\)과 민심\(\+(\d+)\)/,
        build: (c, m) => life('🏛️', `${m[1]} 대장의 활약 — ${m[2]}`, 'mil_plaza', [named('c', c, m[2]), role('r', '주민 대표')], [
            { speaker: 'narrator', text: `${m[1]}의 광장. ${josa(m[2], '이', '가')} 직접 주민들의 이야기를 듣고 있다.` },
            { speaker: 'r', text: pick(['대장님이 오신 뒤로 밤길이 무섭지 않아요.', '덕분에 장사할 맛이 납니다!']), card: { title: `${m[1]} 지역`, rows: [up('치안', `+${m[3]}`), up('민심', `+${m[4]}`)] } },
            { speaker: 'c', text: pick(['당연히 할 일을 했을 뿐입니다.', '불편한 일이 있으면 언제든 말씀하세요.']) },
        ]),
    },
    {
        kind: 'patrol', re: /^\[지역 방위\] (.+?)의 부대장 '(.+?)'이\(가\) .*치안\(\+(\d+)\)( 및 민심\(\+1\))?/,
        build: (c, m) => life('🛡️', `강화된 순찰 — ${m[2]}`, 'mil_wall', [named('c', c, m[2]), role('s', '병사')], [
            { speaker: 'narrator', text: `${m[1]}의 성벽 위. 횃불을 든 순찰대가 줄지어 걷는다.`, fx: 'march' },
            { speaker: 'c', text: pick(['한 구석도 빠뜨리지 마라. 다시 한 바퀴!', '졸음이 오면 바람을 봐라. 자, 이동!']) },
            { speaker: 's', text: '동쪽 구역, 이상 없습니다!', card: { title: `${m[1]} 지역`, rows: [up('치안', `+${m[3]}`), ...(m[4] ? [up('민심', '+1')] : [])] } },
        ]),
    },
    {
        kind: 'vice_report', re: /^\[군대 일상\] 부대장 '(.+?)'이\(가\) 지휘관님께/,
        build: (c, m) => life('🫡', `방위 태세 보고 — ${m[1]}`, 'mil_office', [named('c', c, m[1])], [
            { speaker: 'c', text: `지휘관님, 지역 방위 태세 보고드립니다. 이상 없습니다!` },
            { speaker: 'player', text: pick(['든든하군. 늘 고맙다.', '자네가 있어 마음이 놓이네.']) },
            { speaker: 'narrator', text: `${josa(m[1], '이', '가')} 절도 있게 경례하고 물러난다.`, card: { title: '신뢰', rows: [up(`${m[1]} 호감도`, '+2')] } },
        ]),
    },
    {
        kind: 'cmdr_gift', re: /^\[군대 일상\] 지역 대장 '(.+?)'이\(가\) 당신의 노고를 치하/,
        build: (c, m) => life('🎁', `대장의 치하 — ${m[1]}`, 'mil_office', [named('c', c, m[1])], [
            { speaker: 'c', text: pick(['요즘 고생이 많군. 이건 내 마음이네.', '자네 덕에 도시가 조용해. 받아 두게.']) },
            { speaker: 'narrator', text: '묵직한 꾸러미가 손에 쥐어진다.', card: { title: '특별 보급품', big: '+1,000G', rows: [up(`${m[1]} 호감도`, '+3')] } },
            { speaker: 'player', text: '감사합니다, 대장님.' },
        ]),
    },
    {
        kind: 'tactics', re: /^\[군대 일상\] 지역 대장 '(.+?)'과\(와\) 전술을 논의/,
        build: (c, m) => life('♟️', `전술 논의 — ${m[1]}`, 'mil_warroom', [named('c', c, m[1])], [
            { speaker: 'c', text: pick(['이 고개를 먼저 잡으면 어떻겠나?', '자네라면 여기서 어떻게 움직이겠나?']) },
            { speaker: 'player', text: pick(['우회로를 막는 편이 확실합니다.', '미끼를 던지고 옆을 치겠습니다.']) },
            { speaker: 'c', text: '하하, 좋은 눈이야. 자네와 이야기하면 배울 게 많군.', card: { title: '신뢰', rows: [up(`${m[1]} 호감도`, '+5')] } },
        ]),
    },
    {
        kind: 'scold', re: /^\[군대 갈등\] 지역 대장 '(.+?)'이 당신의 실적을/,
        build: (c, m) => life('💢', `대장의 질책 — ${m[1]}`, 'mil_office', [named('c', c, m[1])], [
            { speaker: 'c', text: pick(['이 실적으로 부대장 자리에 앉아 있나?', '자네한테 기대한 내가 잘못이었나?']), fx: 'shadow' },
            { speaker: 'player', text: pick(['…시정하겠습니다.', '…다음에는 결과로 보여 드리겠습니다.']) },
            { speaker: 'narrator', text: '서류 뭉치가 책상 위로 거칠게 던져진다.', card: { title: '갈등', rows: [down(`${m[1]} 호감도`, '−10')] } },
        ]),
    },
    {
        kind: 'cmd_merit', re: /^\[지휘 보고\].*공훈이 (\d+) 상승/,
        build: (c, m) => life('📈', '우수한 훈련 성과', 'mil_yard', [role('t', '훈련 교관')], [
            { speaker: 'narrator', text: '연병장을 가득 메운 병사들의 발소리가 하나로 맞아떨어진다.', fx: 'march' },
            { speaker: 't', text: `${c.name} 지휘관님, 이번 정기 훈련 성과가 아주 좋습니다!`, card: { title: '지휘관 공훈', big: `+${m[1]}` } },
        ]),
    },
    {
        kind: 'cmd_blame', re: /^\[지휘 책임\].*악명이 (\d+) 상승/,
        build: (_c, m) => life('⚠️', '흐트러진 군기', 'mil_yard', [role('t', '훈련 교관'), role('s', '병사')], [
            { speaker: 't', text: '지휘관님, 병사들이 근무지를 이탈해 술판을 벌이다 적발됐습니다.', fx: 'shadow' },
            { speaker: 's', text: '죄, 죄송합니다…!' },
            { speaker: 'player', text: pick(['부하의 잘못은 내 책임이다.', '…군기를 처음부터 다시 잡는다.']), card: { title: '지휘 책임', rows: [down('악명', `+${m[1]}`)] } },
        ]),
    },
    {
        kind: 'gift_box', re: /^\[군 보급\] 본부로부터 위문품 '(.+?)'이\(가\) 도착/,
        build: (_c, m) => life('📦', '본부의 위문품', 'mil_depot', [role('q', '보급관')], [
            { speaker: 'q', text: '지휘관님! 본부에서 위문품이 도착했습니다.' },
            { speaker: 'narrator', text: '나무 상자의 뚜껑이 삐걱이며 열린다.', card: { title: '위문품', big: m[1] } },
        ]),
    },
    {
        kind: 'upkeep', re: /^\[군수 보고\] 부대원 (\d+)명의 .*위해 ([\d,]+)G가 지출/,
        build: (_c, m) => life('🔧', '장비 정비의 날', 'mil_depot', [role('q', '보급관'), role('s', '병사')], [
            { speaker: 'narrator', text: '숫돌 소리와 망치 소리가 창고를 가득 채운다.', fx: 'sparks' },
            { speaker: 'q', text: `부대원 ${m[1]}명의 장비, 모두 손봤습니다.`, card: { title: '정비·보급 비용', big: `−${m[2]}G` } },
            { speaker: 's', text: pick(['검날이 새것 같습니다!', '이 갑옷이면 든든합니다.']) },
        ]),
    },
    {
        kind: 'family_pay', re: /^\[군 보급\] 동료 '(.+?)'의 .*급여 ([\d,]+)G가 가계에/,
        build: (c, m) => life('✉️', `동료의 급여 — ${m[1]}`, 'mil_office', [named('c', c, m[1])], [
            { speaker: 'c', text: pick(['이번 달 급여입니다. 살림에 보태 주십시오.', '저는 쓸 데도 없으니, 이건 맡기겠습니다.']), card: { title: '보탬이 된 급여', big: `+${m[2]}G` } },
            { speaker: 'player', text: pick(['고맙다. 소중히 쓰마.', '네 몫도 꼭 남겨 둬라.']) },
        ]),
    },
];
const MAX_LIFE_PER_MONTH = 3;

export type MilLogMemory = { milLifeMonth?: string; milLifeKinds?: string[]; milArrearsStage?: number; milInvaders?: string[] };

/** 새로 올라온 일지 줄에서 군대 사건을 찾아 장면으로 */
export const buildMilitaryLogScenes = (char: Character, lines: string[], memory: MilLogMemory): EventSceneScript[] => {
    const scenes: EventSceneScript[] = [];
    const all = (re: RegExp) => lines.map(l => l.match(re)).filter(Boolean) as RegExpMatchArray[];
    const last = (re: RegExp) => all(re).pop();
    const num = (s: string) => Number(s.replace(/,/g, ''));

    // 아직 막지 못한 침공은 일지에 되풀이해 올라온다. 장면은 처음 한 번만
    const pending = char.militaryData?.pendingInvasions || [];
    const known = (memory.milInvaders || []).filter(n => pending.includes(n));
    const invaders = Array.from(new Set(all(/^\[긴급\] (.+?)의 군대가 국경을 넘어 침공을 개시/).map(m => m[1]))).filter(n => !known.includes(n));
    memory.milInvaders = [...known, ...invaders];
    // 대응 창(WarInvasionModal)이 침공 장면을 직접 틀어 주므로, 창이 뜨지 않는 침공만 여기서 보여 준다
    const unseen = invaders.filter(n => !pending.includes(n));
    if (unseen.length) scenes.push(buildInvasionScene(char, unseen.slice(0, 3)));

    const order = last(/^\[지휘 명령\] 지역 대장 '(.+?)'으로부터 특별 토벌/);
    if (order) scenes.push(buildSpecialOrderScene(char, order[1]));

    // 유지비 체납: 단계가 올라갈 때만 (매일 올라오는 경고를 반복하지 않는다)
    let arrears: { stage: 1 | 2 | 3; days: number } | null = null;
    lines.forEach(l => {
        if (l.startsWith('[군수 정상화]')) {
            if (memory.milArrearsStage || arrears) scenes.push(buildSupplyRestoredScene());
            memory.milArrearsStage = 0;
            arrears = null;
            return;
        }
        const w = l.match(/^\[군수 체납 경고 ([12])단계\].*?(\d+)일차/);
        const e = l.match(/^\[군수 비상\].*?(\d+)일차/);
        const stage = (w ? Number(w[1]) : e ? 3 : 0) as 0 | 1 | 2 | 3;
        if (stage && stage > (memory.milArrearsStage || 0)) {
            memory.milArrearsStage = stage;
            arrears = { stage, days: Number(w ? w[2] : e![1]) };
        }
    });
    if (arrears) scenes.push(buildArrearsScene(char, (arrears as any).stage, (arrears as any).days));

    const tax = last(/^\[지역 세수\] (.+?)에서 (.+?)이\(가\) 연례 세금 ([\d,]+)G를 (.*)$/);
    if (tax) scenes.push(buildTaxScene(char, tax[1], tax[2], num(tax[3]), Number(tax[4].match(/민심 -(\d+)/)?.[1] || 0)));

    const pay = last(/^\[군 보급\] \S+월분 정기 급여 ([\d,]+)G가 국방부로부터 입금되었습니다\.\s*(?:\((.+)\))?/);
    if (pay) scenes.push(buildMilitarySalaryScene(char, num(pay[1]), pay[2]));

    const unrest = last(/^\[지역 행정\] (.+?)의 불안정한 치안으로 인해 민심이 (\d+)만큼/);
    if (unrest && Number(unrest[2]) >= 4) scenes.push(buildUnrestScene(unrest[1], Number(unrest[2])));

    const world = all(WORLD_RE).map(m => ({ kind: m[1], text: m[2] }));
    if (world.length) scenes.push(buildWorldBriefingScene(world));

    // 부대 일상: 같은 종류는 한 달에 한 번, 모두 합쳐 세 번까지
    const month = (char.currentDate || '').slice(0, 7);
    if (memory.milLifeMonth !== month) {
        memory.milLifeMonth = month;
        memory.milLifeKinds = [];
    }
    const seen = memory.milLifeKinds || (memory.milLifeKinds = []);
    for (const l of lines) {
        if (seen.length >= MAX_LIFE_PER_MONTH) break;
        for (const r of LIFE) {
            const m = l.match(r.re);
            if (!m || seen.includes(r.kind)) continue;
            seen.push(r.kind);
            const { emoji, title, actors, lines: say, ...rest } = r.build(char, m);
            scenes.push(script(`mil_life_${r.kind}`, emoji, title, actors, say, rest));
            break;
        }
    }
    return scenes;
};

// ───────────── 선택 사건 ─────────────
export const isMilitaryChoiceEvent = (ev?: ChoiceEvent | null): boolean => !!ev?.id && /^(regional_uprising_|mil_petition_)/.test(ev.id);

type Petition = 'famine' | 'wall' | 'plague';
const petitionOf = (ev: ChoiceEvent): Petition => ((ev.title || '').includes('성벽') ? 'wall' : (ev.title || '').includes('전염병') ? 'plague' : 'famine');
const PETITION: Record<Petition, { emoji: string; backdrop: NonNullable<EventSceneScript['backdrop']>; who: string; open: string; say: string[]; good: string[]; goodNarr: string; bad: string[]; badNarr: string }> = {
    famine: {
        emoji: '🌾', backdrop: 'mil_village', who: '늙은 농부',
        open: '메마른 밭 사이로, 굽은 등의 농부가 빈 자루를 들고 서 있다.',
        say: ['지휘관님, 올해는 낟알 하나 제대로 여물지 않았습니다.', '아이들이 사흘째 굶고 있습니다. 제발 식량을 나눠 주십시오.'],
        goodNarr: '곡식 자루를 실은 마차가 마을로 들어서자, 아이들이 달려 나온다.',
        good: ['이 은혜를 어찌 갚아야 할지… 감사합니다, 감사합니다!'],
        badNarr: '농부는 빈 자루를 천천히 접어 품에 넣는다.',
        bad: ['…알겠습니다. 우리 목숨은 장부보다 가벼웠군요.'],
    },
    wall: {
        emoji: '🧱', backdrop: 'mil_wall', who: '석공',
        open: '금이 간 성벽 아래로 돌조각이 후드득 떨어진다.',
        say: ['보십시오. 손으로 밀어도 흔들립니다.', '이대로 적이 오면 하루도 못 버팁니다. 보수 공사를 허락해 주십시오!'],
        goodNarr: '망치 소리가 울리고, 새 돌이 한 줄씩 쌓여 올라간다.',
        good: ['맡겨 주십시오! 백 년은 끄떡없게 만들겠습니다!'],
        badNarr: '또 한 조각, 성벽에서 돌이 떨어져 내린다.',
        bad: ['…무너지고 나서 후회하셔도 저는 모릅니다.'],
    },
    plague: {
        emoji: '⚕️', backdrop: 'mil_village', who: '구호소 수녀',
        open: '골목마다 기침 소리가 새어 나오고, 문에는 붉은 천이 걸려 있다.',
        say: ['정체를 알 수 없는 열병이에요. 약도, 침대도 모자랍니다.', '지금 막지 않으면 도시 전체로 번집니다. 부디 의료 물자를 보내 주세요!'],
        goodNarr: '약품 상자가 쌓이고, 구호소에 다시 불이 켜진다.',
        good: ['열이 내린 아이가 처음으로 웃었어요. 정말 감사합니다.'],
        badNarr: '골목의 기침 소리가 문이 닫힌 뒤에도 이어진다.',
        bad: ['…그럼 저 사람들에게 뭐라고 말해야 하나요.'],
    },
};

export const buildMilitaryChoiceIntro = (char: Character, ev: ChoiceEvent): EventSceneScript | null => {
    const title = (ev.title || '').replace(/^\s*\[[^\]]*\]\s*/, '').trim();
    const info = parse(ev.options?.[0]?.callbackId);
    const city = info.city || '관할 도시';
    if (ev.id.startsWith('regional_uprising_')) {
        return {
            eventId: ev.id, emoji: '🔥', title, backdrop: 'mil_plaza',
            actors: [role('s', '전령병'), role('r', '성난 주민')],
            lines: [
                { speaker: 'narrator', text: `${city}의 관저 앞 광장. 횃불과 농기구를 든 군중이 문을 에워쌌다.`, fx: 'shadow' },
                { speaker: 's', text: '지휘관님, 폭동입니다! 관저가 포위됐습니다!', fx: 'march' },
                { speaker: 'r', text: '더는 못 참는다! 빵을 내놓든지, 자리를 내놓든지 해라!' },
                { speaker: 'r', text: '지휘관은 나와서 대답하라!', fx: 'shadow' },
                { speaker: 'narrator', text: '성난 눈동자들이 일제히 당신을 향한다.' },
            ],
        };
    }
    if (ev.id.startsWith('mil_petition_')) {
        const p = PETITION[petitionOf(ev)];
        const deputy = (ev.title || '').match(/^\[민원\/대리 - (.+?)\]/)?.[1];
        const actors = [role('r', p.who), ...(deputy && deputy !== 'undefined' ? [named('d', char, deputy)] : [])];
        const rows: StageCardRow[] = [{ label: '필요한 지역 예산', value: `${Number(info.cost || 0).toLocaleString()}G` }];
        const budget = char.militaryData?.regionStats?.[city]?.budget;
        if (budget !== undefined) rows.push({ label: '남은 지역 예산', value: `${budget.toLocaleString()}G`, tone: budget < (info.cost || 0) ? 'down' : undefined });
        return {
            eventId: ev.id, emoji: p.emoji, title, backdrop: p.backdrop, actors,
            lines: [
                { speaker: 'narrator', text: p.open },
                { speaker: 'r', text: p.say[0] },
                { speaker: 'r', text: p.say[1], card: { title: '주민 민원', rows } },
                ...(actors.length > 1 ? [{ speaker: 'd', text: '지휘관님의 결정이 필요합니다.' }] : []),
            ],
        };
    }
    return null;
};

const regionRows = (before: Character, after: Character, city: string): StageCardRow[] => {
    const a = after.militaryData?.regionStats?.[city];
    const b = before.militaryData?.regionStats?.[city];
    const rows: StageCardRow[] = [];
    const push = (label: string, d: number, unit = '', badUp = false) => {
        if (d) rows.push({ label, value: signed(d, unit), tone: d > 0 !== badUp ? 'up' : 'down' });
    };
    if (a && b) {
        push('지역 예산', a.budget - b.budget, 'G');
        push('민심', a.sentiment - b.sentiment);
    }
    push('악명', (after.infamy || 0) - (before.infamy || 0), '', true);
    return rows;
};

export const buildMilitaryChoiceResult = (before: Character, after: Character, ev: ChoiceEvent | undefined, idx: number): EventSceneScript | null => {
    if (!ev || !isMilitaryChoiceEvent(ev)) return null;
    const opt = ev.options?.[idx];
    if (!opt) return null;
    const city = parse(opt.callbackId).city || '';
    const rows = regionRows(before, after, city);
    if (opt.action === 'regional_uprising_resolve')
        return script('mil_result', '🕊️', `가라앉은 분노 — ${city}`, [role('r', '성난 주민')], [
            { speaker: 'player', text: '창고를 열어라. 한 사람도 빈손으로 돌려보내지 마라.' },
            { speaker: 'narrator', text: '군중 사이로 식량 자루가 건네지고, 하나둘 횃불이 꺼진다.' },
            { speaker: 'r', text: '…이번 한 번만 믿어 보겠소, 지휘관.', card: rowsCard('평화적 해결', rows) },
        ], { backdrop: 'mil_plaza' });
    if (opt.action === 'regional_uprising_fight')
        return script('mil_result', '⚔️', `무력 진압 — ${city}`, [role('s', '병사'), role('r', '성난 주민')], [
            { speaker: 'player', text: '…더는 말로 되지 않는다. 진압하라.', fx: 'march' },
            { speaker: 's', text: '방패 들어! 전진!' },
            { speaker: 'r', text: '결국 우리에게 칼을 겨누는구나! 물러서지 마라!', fx: 'shadow' },
        ], { backdrop: 'mil_plaza' });
    const p = PETITION[petitionOf(ev)];
    if (opt.action === 'regional_petition_resolve')
        return script('mil_result', p.emoji, `들어준 부탁 — ${city}`, [role('r', p.who)], [
            { speaker: 'player', text: pick(['지역 예산을 풀겠다. 당장 시작하게.', '바로 지원하지. 걱정하지 말게.']) },
            { speaker: 'narrator', text: p.goodNarr },
            { speaker: 'r', text: p.good[0], fx: 'cheer', card: rowsCard('민원 해결', rows) },
        ], { backdrop: p.backdrop });
    if (opt.action === 'regional_petition_ignore')
        return script('mil_result', p.emoji, `거절된 부탁 — ${city}`, [role('r', p.who)], [
            { speaker: 'player', text: pick(['…예산이 부족하다. 지금은 어렵네.', '사정은 알지만, 들어줄 수 없네.']) },
            { speaker: 'r', text: p.bad[0], fx: 'shadow' },
            { speaker: 'narrator', text: p.badNarr, card: rowsCard('민원 거절', rows) },
        ], { backdrop: p.backdrop });
    return null;
};

/** 봉기 진압전이 끝난 뒤 */
export const buildUprisingAftermathScene = (city: string, victory: boolean, rows: { label: string; after: string | number }[] = []): EventSceneScript =>
    victory
        ? script('mil_uprising_win', '🥀', `침묵하는 광장 — ${city}`, [role('s', '병사'), role('r', '주민 대표')], [
              { speaker: 'narrator', text: '함성이 멎은 광장. 부러진 농기구와 꺼진 횃불만 널려 있다.', fx: 'shadow' },
              { speaker: 's', text: '…진압, 완료했습니다.' },
              { speaker: 'r', text: '당신이 지킨다던 사람들이… 바로 우리였어요.', card: { title: '진압 결과', rows: rows.map(r => ({ label: r.label, value: String(r.after), tone: /^\+/.test(String(r.after)) && !r.label.includes('악명') ? 'up' : 'down' })) } },
          ], { backdrop: 'mil_plaza' })
        : script('mil_uprising_lose', '🔥', `불타는 관저 — ${city}`, [role('s', '병사'), role('r', '성난 주민')], [
              { speaker: 's', text: '지휘관님, 방어선이 뚫렸습니다! 물러나셔야 합니다!', fx: 'shadow' },
              { speaker: 'r', text: '금고를 열어라! 저건 원래 우리 돈이다!' },
              { speaker: 'narrator', text: '검은 연기가 관저 위로 솟아오른다.', card: { title: '관저 약탈', big: '지역 예산 0G', rows: [] } },
          ], { backdrop: 'mil_plaza' });
