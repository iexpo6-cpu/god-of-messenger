/**
 * 결과 글창으로만 끝나던 "세상일"들을 공용 무대(EventSceneStage) 대본으로 만든다.
 * - 원수·라이벌과의 결판 (갈등 심화 · 처단 · 자비 · 실력 인정 · 조롱)
 * - 국가 외교 (친선 예물 · 선전포고 · 휴전 협정/결렬), 마계 회유 · 침공 · 반역 선포
 * - 임명식 (마계 · 성전 · 군 보직)
 * - 성전 민원 접견 (마수 토벌 탄원 · 구호 지원 · 축복 하사)
 * - 성전 속국 수탈 · 인재 노예화, 신에게 예물 증정
 * - 부대 합동 훈련
 * 보상·수치는 건드리지 않고, 이미 정해진 결과를 장면으로 보여 주기만 한다.
 */
import { Character } from '../types';
import type { EventSceneScript } from './choiceEventScenes';
import { stageKit, StageLine } from './lifeMomentStageScenes';

const { pick, person, extra, script, nameList } = stageKit;

// ───────────── 원수 · 라이벌과의 결판 ─────────────
export type RivalOutcome = 'worsen' | 'execute' | 'spare' | 'respect' | 'humiliate';

export const buildRivalResolutionScene = (char: Character, foe: any, outcome: RivalOutcome, opts: { infamy?: number } = {}): EventSceneScript => {
    const f = person('f', foe, '상대');
    const open: StageLine = { speaker: 'narrator', text: `쓰러진 ${f.name}이(가) 거친 숨을 몰아쉬며 당신을 올려다본다.`, fx: 'shadow' };
    if (outcome === 'execute') {
        return script('rival_execute', '⚔️', `악연의 끝 — ${f.name}`, [f], [
            open,
            { speaker: 'f', text: pick(['…끝까지 너였군. 해라.', '이렇게… 끝나는 건가…']) },
            { speaker: 'player', text: pick(['우리 사이의 악연, 여기서 끊는다.', '다음 생에선 마주치지 말자.']) },
            { speaker: 'narrator', text: '검이 한 번 번뜩이고, 긴 악연이 끝났다.', fx: 'fail' },
            { speaker: 'narrator', text: `세상은 이를 살인이라 부른다. (악명 +${opts.infamy ?? 0})`, fx: 'shadow' },
        ], { ambientFx: 'shadow' });
    }
    if (outcome === 'spare') {
        return script('rival_spare', '🤝', `뜻밖의 자비 — ${f.name}`, [f], [
            open,
            { speaker: 'narrator', text: '당신은 검 대신 손을 내민다.' },
            { speaker: 'f', text: pick(['…무슨 속셈이지?', '…동정 따위 필요 없어. …그래도, 고맙군.']) },
            { speaker: 'narrator', text: `${f.name}의 눈빛에 처음으로 증오가 아닌 다른 것이 스친다.`, fx: 'holy' },
        ]);
    }
    if (outcome === 'respect') {
        return script('rival_respect', '🔥', `진정한 라이벌 — ${f.name}`, [f], [
            open,
            { speaker: 'player', text: pick(['좋은 승부였어. 많이 늘었더라.', '다음에도 이렇게 붙자.']) },
            { speaker: 'f', text: '이번은 네가 이겼지만, 다음엔 내가 이긴다!' },
            { speaker: 'narrator', text: '맞잡은 손에 힘이 들어간다. 경쟁심이 존중으로 바뀌어 간다.', fx: 'success' },
        ]);
    }
    if (outcome === 'humiliate') {
        return script('rival_humiliate', '😈', `굴욕 — ${f.name}`, [f], [
            open,
            { speaker: 'player', text: pick(['그게 전력이야? 실망인데.', '다음엔 좀 더 버텨 봐. 재미없잖아.']) },
            { speaker: 'f', text: '이 수치는… 반드시 네놈의 피로 씻어 주마…!', fx: 'fail' },
            { speaker: 'narrator', text: `${f.name}이(가) 이를 갈며 자리를 떠난다. 증오의 불씨가 더 크게 타오른다.`, fx: 'shadow' },
        ], { ambientFx: 'shadow' });
    }
    return script('rival_worsen', '💢', `갈등 폭발 — ${f.name}`, [f], [
        open,
        { speaker: 'f', text: pick(['…이걸로 끝났다고 생각하지 마.', '기억해 둬. 오늘을 절대 잊지 않을 테니까.']) },
        { speaker: 'narrator', text: '굴복은 했지만, 그 눈 속의 증오는 오히려 더 깊어졌다.', fx: 'shadow' },
    ], { ambientFx: 'shadow' });
};

// ───────────── 국가 외교 ─────────────
export type DiplomacyKind = 'gift' | 'war' | 'truce' | 'truce_fail' | 'magye_lure' | 'magye_war';

export const buildDiplomacyScene = (char: Character, kind: DiplomacyKind, nation: string, opts: { envoy?: any } = {}): EventSceneScript => {
    if (kind === 'gift' || kind === 'magye_lure') {
        const am = extra('a', `${nation} 대사`, 'male');
        const lure = kind === 'magye_lure';
        return script(lure ? 'magye_lure' : 'diplo_gift', '🎁', `${lure ? '회유' : '친선 예물'} — ${nation}`, [am], [
            { speaker: 'narrator', text: lure ? `${nation}의 대사 앞에 금괴가 가득 든 궤짝들이 줄지어 열린다.` : `${nation}의 대사관. 예물 수레가 줄지어 들어선다.`, fx: 'sparks' },
            { speaker: 'player', text: lure ? '제국과 손잡는 쪽이 현명할 거요.' : '양국의 우의를 위해 준비한 작은 성의입니다.' },
            { speaker: 'a', text: lure ? pick(['…이, 이건… 본국에 그대로 전하겠습니다.', '제국의 뜻, 잘 알겠습니다…']) : pick(['귀국의 성의, 잊지 않겠습니다.', '본국에서도 기뻐할 겁니다.']) },
            { speaker: 'narrator', text: '두 나라 사이의 긴장이 한결 누그러졌다.', fx: 'success' },
        ]);
    }
    if (kind === 'war' || kind === 'magye_war') {
        const magye = kind === 'magye_war';
        const herald = extra('h', magye ? '군단 전령' : '왕실 전령', 'male');
        return script(magye ? 'magye_war' : 'diplo_war', '⚔️', `${magye ? '침공 개시' : '선전포고'} — ${nation}`, [herald], [
            { speaker: 'narrator', text: magye ? '심연의 뿔나팔이 울린다. 해골 깃발 아래 군단이 도열한다.' : '작전 회의실. 지도 위에 붉은 깃발이 꽂힌다.', fx: 'march' },
            { speaker: 'player', text: magye ? `${nation}을(를) 제국의 땅으로 만든다. 진군하라!` : `${nation}에 선전포고를 전하라.` },
            { speaker: 'h', text: pick(['명을 받들겠습니다!', '전군에 전하겠습니다!']) },
            { speaker: 'narrator', text: `${nation} 국경에 전운이 드리운다. 전쟁이 시작되었다.`, fx: 'fail' },
        ], { ambientFx: 'march' });
    }
    const e = person('e', opts.envoy, '사절');
    if (kind === 'truce') {
        return script('diplo_truce', '🕊️', `휴전 협정 — ${nation}`, [e], [
            { speaker: 'narrator', text: `${nation}의 협상장. 긴 탁자 너머로 날 선 침묵이 흐른다.` },
            { speaker: 'e', text: pick(['더 이상의 피는 양쪽 모두에게 득이 없습니다.', '오늘 서명하지 않으면 내일은 더 많은 이가 죽습니다.']) },
            { speaker: 'narrator', text: `${e.name}의 설득 끝에 마침내 펜이 움직인다. 휴전 협정 체결!`, fx: 'holy' },
            { speaker: 'player', text: '잘해 줬어. 덕분에 많은 목숨을 살렸다.' },
        ], { ambientFx: 'holy' });
    }
    return script('diplo_truce_fail', '📜', `협상 결렬 — ${nation}`, [e], [
        { speaker: 'narrator', text: `${e.name}이(가) 찢긴 협정문을 든 채 돌아왔다.` },
        { speaker: 'e', text: pick(['…면목 없습니다. 그들은 끝까지 싸울 생각입니다.', '말이 통하지 않았습니다. 죄송합니다.']), fx: 'fail' },
        { speaker: 'player', text: pick(['네 잘못이 아니야.', '…그렇다면 칼로 답할 수밖에.']) },
    ]);
};

/** 마신 찬탈 결전 직전 — 확인 창 앞에 보여 주는 결의 장면 */
export const buildRebellionPreludeScene = (char: Character): EventSceneScript =>
    script('magye_rebellion', '👑', '최후의 반역', [], [
        { speaker: 'narrator', text: '마신 임페리얼의 옥좌 아래, 붉은 횃불이 일제히 흔들린다.', fx: 'shadow' },
        { speaker: 'narrator', text: '수많은 군주들이 그 옥좌 앞에서 무릎 꿇었다. 그리고 지금, 당신이 고개를 든다.' },
        { speaker: 'player', text: pick(['그 자리… 이제 내가 앉겠다.', '무릎 꿇는 건 오늘로 끝이다.']) },
        { speaker: 'narrator', text: '패배하면 모든 것을 잃는다. 결단의 순간이다.', fx: 'fail' },
    ], { ambientFx: 'shadow' });

// ───────────── 임명식 ─────────────
export const buildAppointmentScene = (char: Character, kind: 'magye' | 'temple' | 'military', member: any, role: string, place?: string): EventSceneScript => {
    const m = person('m', member, '대원');
    if (kind === 'magye') {
        return script('appoint_magye', '🗝️', `임명 — ${role}`, [m], [
            { speaker: 'narrator', text: `${place || '영지'}의 어두운 알현실. ${m.name}이(가) 한쪽 무릎을 꿇는다.`, fx: 'shadow' },
            { speaker: 'player', text: `오늘부터 너를 ${role}(으)로 임명한다. 실망시키지 마라.` },
            { speaker: 'm', text: pick(['분부대로. 이 땅에 공포를 새기겠습니다.', '당신의 뜻이 곧 저의 법입니다.']) },
            { speaker: 'narrator', text: '검은 인장이 찍힌 임명장이 건네진다.', fx: 'success' },
        ], { ambientFx: 'shadow' });
    }
    if (kind === 'temple') {
        return script('appoint_temple', '⛪', `성전 인사 — ${role}`, [m], [
            { speaker: 'narrator', text: `성전의 제단 앞. 성가대의 노랫소리 속에 ${m.name}이(가) 고개를 숙인다.`, fx: 'holy' },
            { speaker: 'player', text: `${m.name}, 그대에게 성전의 '${role}' 직을 맡긴다.` },
            { speaker: 'm', text: pick(['신의 이름으로, 성심을 다하겠습니다.', '이 영광, 결코 헛되이 하지 않겠습니다.']) },
            { speaker: 'narrator', text: '성수가 이마에 떨어지고, 새 직책의 상징이 어깨에 걸린다.', fx: 'success' },
        ], { ambientFx: 'holy' });
    }
    return script('appoint_military', '🎖️', `보직 임명 — ${role}`, [m], [
        { speaker: 'narrator', text: `연병장. 도열한 병사들 앞으로 ${m.name}이(가) 걸어 나온다.`, fx: 'march' },
        { speaker: 'player', text: `${m.name}! ${place ? `${place}의 ` : ''}${role}(으)로 임명한다!` },
        { speaker: 'm', text: pick(['충성! 명을 받들겠습니다!', '맡겨 주십시오. 반드시 해내겠습니다!']) },
        { speaker: 'narrator', text: '병사들의 경례 소리가 연병장을 울린다.', fx: 'cheer' },
    ]);
};

// ───────────── 성전 민원 접견 ─────────────
export const buildTempleAudienceScene = (char: Character, kind: 'subjugate' | 'relief' | 'blessing', visitor: any): EventSceneScript => {
    const v = person('v', visitor, '방문객');
    if (kind === 'subjugate') {
        return script('temple_subjugate', '🗡️', `탄원 해결 — ${v.name}`, [v], [
            { speaker: 'v', text: pick(['사자님, 제발… 마을이 마수들에게 짓밟히고 있습니다!', '아이들이 밖에 나가지 못한 지 몇 달째입니다…']) },
            { speaker: 'player', text: '성전의 군세를 보내겠다. 걱정 마라.' },
            { speaker: 'narrator', text: '성기사단이 출진하고, 며칠 뒤 마수 토벌 완료의 전갈이 날아든다.', fx: 'march' },
            { speaker: 'v', text: '은혜는… 평생 잊지 않겠습니다…!', fx: 'holy' },
        ]);
    }
    if (kind === 'relief') {
        return script('temple_relief', '🌾', `구호 지원 — ${v.name}`, [v], [
            { speaker: 'v', text: pick(['흉년이 들어 고향 사람들이 굶고 있습니다…', '기근으로 마을이 무너지고 있습니다. 부디…']) },
            { speaker: 'narrator', text: '성전 창고의 문이 열리고, 구호 물자를 실은 수레가 길게 늘어선다.', fx: 'sparks' },
            { speaker: 'v', text: '사자님의 은혜는 고향의 모든 백성들이 영원히 기억할 것입니다!', fx: 'holy' },
        ], { ambientFx: 'holy' });
    }
    return script('temple_blessing', '✨', `축복 하사 — ${v.name}`, [v], [
        { speaker: 'narrator', text: `${v.name}이(가) 제단 앞에 조심스레 무릎을 꿇는다.` },
        { speaker: 'player', text: '신의 가호가 그대와 함께하기를.' },
        { speaker: 'narrator', text: '손끝에서 피어난 빛이 이마에 축복의 인을 새긴다.', fx: 'holy' },
        { speaker: 'v', text: pick(['따스해요… 마음이 놓입니다.', '이 은혜, 고향에 돌아가 널리 전하겠습니다.']) },
    ], { ambientFx: 'holy' });
};

// ───────────── 성전 속국 수탈 · 신에게 예물 ─────────────
export const buildTempleVassalScene = (char: Character, kind: 'plunder' | 'enslave', nation: string, opts: { slave?: any; loot?: string } = {}): EventSceneScript => {
    if (kind === 'plunder') {
        return script('tvassal_plunder', '⛓️', `신성 수탈 — ${nation}`, [], [
            { speaker: 'narrator', text: `${nation}의 국고. 성전 병사들이 금고를 하나씩 비워 간다.`, fx: 'shadow' },
            { speaker: 'narrator', text: '울부짖는 관리들을 뒤로하고 수레가 성전으로 향한다.', fx: 'sparks' },
            { speaker: 'player', text: pick(['신께 바치는 공물이다. 아까워 마라.', '복종의 대가지.']) },
            { speaker: 'narrator', text: `수탈 — ${opts.loot || ''} (악명 +50)`, fx: 'fail' },
        ], { ambientFx: 'shadow' });
    }
    const s = person('s', opts.slave, '포로');
    return script('tvassal_enslave', '⛓️', `인재 강탈 — ${s.name}`, [s], [
        { speaker: 'narrator', text: `${nation}의 자랑이던 ${s.name}이(가) 쇠사슬에 묶인 채 끌려온다.`, fx: 'shadow' },
        { speaker: 's', text: pick(['…조국이 나를 버렸군.', '…이 굴욕, 잊지 않겠다.']) },
        { speaker: 'player', text: '이제 너의 주인은 나다.' },
        { speaker: 'narrator', text: `${s.name}이(가) 노예로 복속되었다. (악명 +100)`, fx: 'fail' },
    ], { ambientFx: 'shadow' });
};

export const buildDivineGiftScene = (char: Character, targetName: string, isGod: boolean): EventSceneScript =>
    script('divine_gift', '🎁', `예물 봉헌 — ${targetName}`, [], [
        { speaker: 'narrator', text: isGod ? '천상의 제단. 순금 보화와 마정석이 산처럼 쌓인다.' : `${targetName}의 성전. 순금 보화와 마정석 예물이 제단에 놓인다.`, fx: 'sparks' },
        { speaker: 'player', text: pick(['부디 받아 주십시오.', '저의 정성입니다.']) },
        { speaker: 'narrator', text: '예물이 빛으로 녹아 하늘로 올라간다. 상대의 기운이 한결 온화해졌다.', fx: 'holy' },
    ], { ambientFx: 'holy' });

// ───────────── 호송 · 호위 의뢰 ─────────────
const escortClient = (type?: string, name?: string) => {
    if (type === 'EscortKing') return extra('e', name || '국왕', 'male');
    if (type === 'EscortNoble') return extra('e', name || '귀족', 'male');
    if (type === 'MilitaryDiplomaticEscort') return extra('e', name || '외교 사절단장', 'male');
    if (type === 'MilitaryEscort') return extra('e', name || '군 지휘관', 'male');
    return extra('e', name || '상단주', 'male');
};

export const buildEscortScene = (char: Character, kind: 'depart' | 'arrive', quest: any, clientName?: string): EventSceneScript => {
    const e = escortClient(quest?.type, clientName);
    const dest = quest?.destination?.city || '목적지';
    const isKing = quest?.type === 'EscortKing';
    if (kind === 'depart') {
        return script('escort_depart', '🛡️', `호위 출발 — ${quest?.title || ''}`, [e], [
            { speaker: 'narrator', text: '성문 앞. 짐을 실은 마차와 호위 대열이 출발을 기다린다.', fx: 'march' },
            { speaker: 'e', text: isKing ? `${dest}까지, 그대에게 짐의 목숨을 맡기겠다.` : pick([`${dest}까지 잘 부탁드립니다.`, '길이 험하다고 들었습니다. 믿고 따르겠습니다.']) },
            { speaker: 'player', text: pick(['털끝 하나 다치지 않게 모시겠습니다.', '제 뒤에서 떨어지지만 마십시오.']) },
            { speaker: 'narrator', text: `${dest}을(를) 향한 여정이 시작되었다.` },
        ]);
    }
    return script('escort_arrive', '🏁', `호위 완수 — ${dest}`, [e], [
        { speaker: 'narrator', text: `${dest}의 성문이 보인다. 긴 여정 끝에 대열이 무사히 도착했다.`, fx: 'march' },
        {
            speaker: 'e',
            text: isKing
                ? '수고했다. 그대의 호위 덕분에 무사히 도착할 수 있었다.'
                : quest?.type === 'MilitaryEscort'
                ? '대열과 물류를 완벽히 지켜냈군. 수고 많았다!'
                : pick(['생명을 걸고 지켜 주셔서 고맙습니다!', '덕분에 무사히 왔습니다. 이 은혜는 잊지 않겠습니다.']),
        },
        { speaker: 'narrator', text: `약속된 보상 — ${(quest?.rewardGold || 0).toLocaleString()}G · EXP +${(quest?.rewardExp || 0).toLocaleString()}`, fx: 'success' },
    ]);
};

// ───────────── 인연 단절 · 중재 실패 · 거절 ─────────────
export const buildSeverTiesScene = (char: Character, target: any): EventSceneScript => {
    const t = person('t', target, '상대');
    return script('sever_ties', '✂️', `인연 단절 — ${t.name}`, [t], [
        { speaker: 'narrator', text: `${t.name}과(와) 마주 선 채, 한동안 아무 말도 오가지 않는다.` },
        { speaker: 'player', text: pick(['…여기까지 하자. 다시는 볼 일 없을 거야.', '우리 인연은 오늘로 끝이다.']) },
        { speaker: 't', text: pick(['…그래. 잘 지내라.', '그렇게 쉽게 끊어 낼 수 있는 사이였구나.']) },
        { speaker: 'narrator', text: '등을 돌린 두 사람의 발소리가 서로 멀어진다. 모든 연줄이 끊어졌다.', fx: 'shadow' },
    ], { ambientFx: 'shadow' });
};

export const buildMediationFailScene = (char: Character, a: any, b: any): EventSceneScript => {
    const A = person('a', a, '동료');
    const B = person('b', b, '동료');
    return script('mediation_fail', '💢', `중재 실패 — ${A.name} · ${B.name}`, [A, B], [
        { speaker: 'player', text: '둘 다 잠깐만. 얘기 좀 하자.' },
        { speaker: 'a', text: pick([`${B.name}이(가) 먼저 시작한 거야!`, '이번만큼은 못 넘어가.']) },
        { speaker: 'b', text: pick(['웃기지 마. 누가 할 소리를!', '…말해 봐야 소용없어.']) },
        { speaker: 'narrator', text: '두 사람은 끝내 서로를 외면한 채 자리를 떴다.', fx: 'fail' },
    ]);
};

export const buildRecruitRejectScene = (char: Character, npc: any, line: string, harsh: boolean): EventSceneScript => {
    const n = person('n', npc, '상대');
    return script(harsh ? 'recruit_insult' : 'recruit_reject', harsh ? '💢' : '🙅', `${harsh ? '처참한 거절' : '영입 거절'} — ${n.name}`, [n], [
        { speaker: 'player', text: pick(['우리와 함께 가지 않겠어?', '네 힘이 필요해. 동료가 되어 줘.']) },
        { speaker: 'n', text: line.replace(/^"|"$/g, ''), fx: harsh ? 'fail' : undefined },
        { speaker: 'narrator', text: harsh ? `${n.name}이(가) 차갑게 등을 돌린다. 오히려 사이만 더 나빠졌다.` : `${n.name}이(가) 미안한 듯 고개를 숙인다. 다음 달에 다시 물어볼 수 있다.`, fx: harsh ? 'shadow' : undefined },
    ]);
};

// ───────────── 언론 인터뷰 ─────────────
export const buildInterviewScene = (char: Character, interviewer: string, topic: string, delta: { rep: number; merit: number; infamy: number }): EventSceneScript => {
    const r = extra('r', interviewer || '기자', 'female');
    const good = delta.rep + delta.merit > 0 && delta.infamy <= 0;
    const bad = delta.infamy > 0;
    return script('interview', '🎤', `인터뷰 — ${topic}`, [r], [
        { speaker: 'narrator', text: '번쩍, 번쩍— 카메라 플래시가 쉴 새 없이 터진다.', fx: 'sparks' },
        { speaker: 'r', text: `오늘 '${topic}'에 대해 솔직한 이야기, 감사했습니다.` },
        { speaker: 'player', text: pick(['제 진심이 잘 전해졌으면 좋겠네요.', '하고 싶은 말은 다 했습니다.']) },
        {
            speaker: 'narrator',
            text: bad ? '다음 날 신문 1면. 자극적인 제목과 함께 논란이 번져 간다.' : good ? '다음 날 신문 1면. 당신의 이야기가 대륙 곳곳에서 화제가 되었다.' : '다음 날, 인터뷰 기사가 조용히 실렸다.',
            fx: bad ? 'shadow' : good ? 'cheer' : undefined,
        },
    ]);
};

// ───────────── 봉인된 심연의 결계 ─────────────
export const buildAbyssSealScene = (char: Character, kind: 'blocked' | 'broken', runes: number, total: number): EventSceneScript => {
    if (kind === 'blocked') {
        return script('abyss_seal', '🔮', '봉인된 심연의 결계', [], [
            { speaker: 'narrator', text: '보스 제단으로 이어진 문 앞, 보랏빛 결계가 벽처럼 솟아 있다.', fx: 'shadow' },
            { speaker: 'narrator', text: '손을 뻗자 찌릿한 반발력이 튕겨 낸다. 고대 룬 문자가 붉게 빛난다.', fx: 'fail' },
            { speaker: 'player', text: pick(['…이대로는 못 들어가겠군.', '어딘가에 이 결계를 받치는 봉인석이 있을 거야.']) },
            { speaker: 'narrator', text: `활성화된 봉인석 ${runes} / ${total} — 층 곳곳의 봉인석을 모두 해제하라.` },
        ], { ambientFx: 'shadow' });
    }
    return script('abyss_seal_broken', '💥', '결계 붕괴', [], [
        { speaker: 'narrator', text: `마지막 봉인석이 빛을 내뿜는다. ${total}개의 룬이 일제히 공명한다.`, fx: 'transform' },
        { speaker: 'narrator', text: '쩌적— 멀리서 유리가 깨지는 듯한 굉음. 보스 제단을 막던 결계가 무너져 내린다!', fx: 'sparks' },
        { speaker: 'player', text: pick(['길이 열렸다. 가자.', '이제 놈과 마주할 차례다.']) },
    ], { ambientFx: 'shadow' });
};

// ───────────── 부대 합동 훈련 ─────────────
export const buildTroopTrainingScene = (char: Character, commanderName: string, drill: string, successNames: string[]): EventSceneScript => {
    const cmd = extra('c', commanderName || '지휘관', 'male');
    const ok = successNames.length > 0;
    return script('troop_training', '🏋️', `합동 훈련 — ${drill}`, [cmd], [
        { speaker: 'narrator', text: '새벽 연병장. 구령 소리와 함께 대원들이 일제히 움직인다.', fx: 'march' },
        { speaker: 'c', text: pick(['속도 올려! 전장은 기다려 주지 않는다!', '한 명이라도 뒤처지면 처음부터 다시 한다!']) },
        { speaker: 'narrator', text: ok ? `땀범벅이 된 대원들 사이에서 ${nameList(successNames)}이(가) 두각을 나타냈다.` : '모두 이를 악물었지만, 이번엔 뚜렷한 성과가 없었다.', fx: ok ? 'success' : 'fail' },
        { speaker: 'c', text: ok ? '좋아, 오늘 훈련 끝! 잘했다!' : '…다음엔 더 잘할 수 있다. 해산!' },
    ]);
};
