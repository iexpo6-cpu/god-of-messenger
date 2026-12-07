/**
 * 결혼·신탁·전직·각성·제작·성전 접견·파견 귀환·뒷골목·범죄자 처분·투기장·육아처럼
 * 결과 창(글)으로만 끝나던 순간을 공용 무대(EventSceneStage) 대본으로 만든다.
 */
import { Character } from '../types';
import type { EventSceneActor, EventSceneScript, StageFx } from './choiceEventScenes';
import type { ResultData } from '../components/ActionResultModal';
import { voiceLine } from './sceneVoice';

type Line = { speaker: string; text: string; fx?: StageFx };

const person = (key: string, p: any, fallbackName = '누군가'): EventSceneActor => ({
    key,
    name: p?.name || fallbackName,
    sprite: p && p.id ? p : { id: `stage_${key}_${p?.name || fallbackName}`, name: p?.name || fallbackName, gender: p?.gender },
});

const extra = (key: string, name: string, gender: 'male' | 'female' = 'male', ghost = false): EventSceneActor => ({
    key,
    name,
    sprite: { id: `stage_${key}`, name, gender },
    ghost,
});

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

const script = (eventId: string, emoji: string, title: string, actors: EventSceneActor[], lines: Line[], ambientFx?: StageFx): EventSceneScript => ({
    eventId,
    emoji,
    title,
    actors,
    lines: lines.filter(l => l.text && l.text.trim()),
    ambientFx,
});

const firstLine = (s?: string) => (s || '').split('\n').map(t => t.trim()).filter(Boolean)[0] || '';

// ───────────── 청혼·결혼식 ─────────────
export const buildProposalScene = (char: Character, spouse: any, success: boolean): EventSceneScript => {
    const p = char.name;
    const s = spouse?.name || '연인';
    if (!success) {
        return script('proposal_fail', '💍', `청혼 — ${s}`, [person('spouse', spouse, s)], [
            { speaker: 'narrator', text: `${s} 앞에 무릎을 꿇고, 떨리는 손으로 반지 상자를 열었다.` },
            { speaker: 'player', text: `${s}… 나랑 평생 함께해 줄래?` },
            { speaker: 'spouse', text: '……' },
            { speaker: 'spouse', text: '정말 고마워. 그런데… 아직은 조금 더 시간이 필요해. 미안해.' },
            { speaker: 'narrator', text: '반지 상자가 조용히 닫혔다. 그래도 마음이 끝난 건 아니다.' },
        ]);
    }
    const guests = [...(char.companions || []), ...(char.inactiveCompanions || [])]
        .filter(c => c.id !== spouse?.id && !String(c.classType || '').includes('자녀'))
        .slice(0, 2);
    const actors = [person('spouse', spouse, s), ...guests.map((g, i) => person(`guest${i}`, g))];
    const lines: Line[] = [
        { speaker: 'narrator', text: `${s} 앞에 무릎을 꿇고, 떨리는 손으로 반지 상자를 열었다.` },
        { speaker: 'player', text: `${s}… 나랑 평생 함께해 줄래?` },
        { speaker: 'spouse', text: pick(['…응! 당연하지. 이 순간을 얼마나 기다렸는데.', '바보… 그걸 이제야 물어보면 어떡해. 응, 좋아!']), fx: 'hearts' },
        { speaker: 'narrator', text: '그리고 몇 주 뒤, 꽃잎이 흩날리는 결혼식 날.', fx: 'petals' },
    ];
    guests.forEach((g, i) => lines.push({ speaker: `guest${i}`, text: pick([`${p}, ${s}! 진심으로 축하해!`, '두 사람, 꼭 행복해야 해!', '오늘 정말 눈부시다. 축하해요!']), fx: 'petals' }));
    lines.push({ speaker: 'spouse', text: '기쁠 때나 힘들 때나, 언제나 곁에 있을게. 약속해.', fx: 'petals' });
    lines.push({ speaker: 'player', text: '나도 약속할게. 평생 지켜 줄게.', fx: 'petals' });
    lines.push({ speaker: 'narrator', text: `두 사람은 부부가 되었다.`, fx: 'success' });
    return script('wedding', '💒', `결혼식 — ${p} ♥ ${s}`, actors, lines, 'petals');
};

// ───────────── 신탁 ─────────────
export const buildOracleScene = (char: Character, oracle: { title?: string; details?: string; targetName?: string }, templeCity: string): EventSceneScript => {
    const p = char.name;
    return script('oracle', '✨', `신의 신탁 — ${oracle.title || ''}`, [extra('ella', '절대신 엘라', 'female', true)], [
        { speaker: 'narrator', text: `${templeCity} 성전에서 기도를 올리던 중, 천장에서 눈부신 빛기둥이 내려온다.`, fx: 'holy' },
        { speaker: 'ella', text: `나의 사자, ${p}여. 고개를 들라.`, fx: 'holy' },
        { speaker: 'ella', text: oracle.details || '세상에 어둠이 드리우고 있다.' },
        { speaker: 'ella', text: `${oracle.targetName || '그 존재'}을(를) 쓰러뜨려 나의 뜻을 세상에 증명하라.`, fx: 'holy' },
        { speaker: 'player', text: '…신의 뜻을 받들겠습니다.' },
    ]);
};

// ───────────── 전직(클래스 진화) ─────────────
const TIER_LABEL: Record<string, string> = { FIRST: '1차 전직', SECOND: '2차 전직', LAST: '라스트 클래스', FINAL: '파이널 클래스' };

export const buildClassEvolutionScene = (char: Character, subject: any | null, tierKey: string, className: string): EventSceneScript => {
    const isPlayer = !subject;
    const who = isPlayer ? 'player' : 'subject';
    const name = isPlayer ? char.name : subject?.name || '동료';
    const tier = TIER_LABEL[tierKey] || tierKey || '전직';
    const actors = isPlayer ? [] : [person('subject', subject, name)];
    const s = script(
        `class_${tierKey}`,
        '🌟',
        `${tier} — ${name}`,
        actors,
        [
            { speaker: 'narrator', text: `${name}의 몸 안에서 신력이 끓어오르기 시작한다…`, fx: 'holy' },
            { speaker: who, text: '이 느낌… 지금까지와는 전혀 달라.' },
            { speaker: 'narrator', text: '눈부신 빛이 온몸을 감싼다!', fx: 'transform' },
            { speaker: who, text: pick(['이것이… 새로운 나의 힘.', '보여 줄게. 다시 태어난 나를!', '한계를 넘었다. 이제 더 멀리 갈 수 있어.']) },
            { speaker: 'narrator', text: `${name}은(는) [${className}](으)로 거듭났다!`, fx: 'success' },
        ]
    );
    return { ...s, glowKey: isPlayer ? 'player' : 'subject' };
};

// ───────────── 신의 사자 각성 ─────────────
export const buildAwakeningScene = (char: Character, target: any | null, title: string): EventSceneScript => {
    const isPlayer = !target;
    const who = isPlayer ? 'player' : 'target';
    const name = isPlayer ? char.name : target?.name || '동료';
    const actors = [extra('ella', '절대신 엘라', 'female', true), ...(isPlayer ? [] : [person('target', target, name)])];
    return {
        ...script('awakening', '👑', `신의 사자 강림 — ${name}`, actors, [
            { speaker: 'narrator', text: '하늘이 갈라지며 신성한 빛이 쏟아진다.', fx: 'holy' },
            { speaker: 'ella', text: `${name}. 그대의 신력이 마침내 그릇을 채웠구나.` },
            { speaker: 'ella', text: `이제 ${title}의 권능을 이어받아, 나의 뜻을 대행하라.`, fx: 'holy' },
            { speaker: 'narrator', text: '빛이 몸속으로 스며들며 모습이 바뀌어 간다!', fx: 'transform' },
            { speaker: who, text: '…느껴져. 신의 힘이 내 안에서 숨 쉬고 있어.' },
            { speaker: 'narrator', text: `${name}은(는) ${title}(으)로 각성했다!`, fx: 'success' },
        ]),
        glowKey: isPlayer ? 'player' : 'target',
    };
};

// ───────────── 대장장이 제작 완료 ─────────────
export const buildForgeScene = (char: Character, smith: any, success: boolean, great: boolean, itemName: string): EventSceneScript => {
    const n = smith?.name || '대장장이';
    const lines: Line[] = [
        { speaker: 'narrator', text: '대장간 화로가 붉게 타오른다. 쇠 두드리는 소리가 울려 퍼진다.', fx: 'sparks' },
        { speaker: 'smith', text: pick(['자, 마지막 담금질이다!', '이번 건 혼을 담았어. 잘 봐 둬!', '좋아… 불 온도 딱 좋다. 간다!']), fx: 'sparks' },
    ];
    if (success) {
        lines.push({ speaker: 'narrator', text: great ? `번쩍! 쇳물 속에서 눈부신 빛이 솟구친다 — [${itemName}] 완성!` : `치이익— 김이 걷히자 [${itemName}]이(가) 모습을 드러냈다.`, fx: 'success' });
        lines.push({ speaker: 'smith', text: great ? '이건… 내 평생 최고의 역작이야!' : '어때? 꽤 쓸 만하지?' });
    } else {
        lines.push({ speaker: 'narrator', text: '쩡! 날카로운 소리와 함께 쇠에 금이 갔다.', fx: 'fail' });
        lines.push({ speaker: 'smith', text: pick(['젠장… 재료가 버티질 못했어. 미안하다.', '이런… 불 조절을 잘못했나 봐. 다음엔 꼭 해낼게.']) });
    }
    return script('forge', '🔨', `제작 — ${itemName}`, [person('smith', smith, n)], lines);
};

// ───────────── 성전 접견실 ─────────────
export const buildTempleVisitorsScene = (char: Character, visitors: any[], staff: any | null, templeCity: string): EventSceneScript => {
    const shown = visitors.slice(0, 2);
    const actors = [...(staff ? [person('staff', staff)] : []), ...shown.map((v, i) => person(`v${i}`, v))];
    const lines: Line[] = [
        { speaker: 'narrator', text: `${templeCity} 성전 접견실의 문이 열린다.`, fx: 'holy' },
        staff
            ? { speaker: 'staff', text: `사자님, 이번 달 방문객 ${visitors.length}분이 도착하셨습니다.` }
            : { speaker: 'narrator', text: `이번 달 방문객 ${visitors.length}명이 도착했다.` },
    ];
    shown.forEach((v, i) => {
        const hostile = v.intendedAction === 'Hostile' || v.intendedAction === 'PotentiallyHostile';
        lines.push({ speaker: `v${i}`, text: v.visitReason || '사자님을 뵈러 왔습니다.', fx: hostile ? 'shadow' : undefined });
    });
    if (visitors.length > shown.length) lines.push({ speaker: 'narrator', text: `그 밖에도 ${visitors.length - shown.length}명이 차례를 기다리고 있다.` });
    return script('temple_visitors', '⛪', '성전 접견실 — 방문객 도착', actors, lines);
};

// ───────────── 파견 귀환 ─────────────
export const buildDispatchReturnScene = (char: Character, comp: any, result: ResultData, kind: '파견' | '작전' = '파견'): EventSceneScript => {
    const n = comp?.name || '대원';
    const p = char.name;
    if (result.type === 'destroy') {
        return script('dispatch_dead', '🕯️', `${kind} 비보 — ${n}`, [extra('herald', '전령', 'male'), { key: 'grave', name: n, sprite: { id: 'grave', name: n }, monster: { icon: '🪦' } }], [
            { speaker: 'narrator', text: '귀환해야 할 시간이 지났다. 대신 전령이 무거운 걸음으로 다가온다.' },
            { speaker: 'herald', text: `${p}님… 송구하지만, ${n} 대원이 끝내 돌아오지 못했습니다.` },
            { speaker: 'narrator', text: `${n}의 이름이 새겨진 작은 묘비가 세워졌다.` },
        ]);
    }
    const good = result.type === 'success' || result.type === 'levelup';
    const great = good && /대성공|Great/.test(result.title || '');
    const lines: Line[] = [
        { speaker: 'narrator', text: good ? `멀리서 깃발이 보인다. ${n}이(가) 돌아왔다!` : `${n}이(가) 지친 발걸음으로 돌아왔다.`, fx: good ? 'march' : undefined },
        {
            speaker: 'comp',
            // 동료 기질·호감도에 따라 말투가 달라진다 (대성공은 기존 환호 대사 유지)
            text: good
                ? great
                    ? pick([`${p}님! 대성공입니다! 기대 이상의 성과를 들고 왔어요!`, '다녀왔습니다! 이번엔 정말 운이 좋았어요!'])
                    : voiceLine(comp, 'return_good', [`다녀왔습니다, ${p}님. 임무 완수했어요!`, '무사히 돌아왔습니다. 성과도 챙겨 왔어요.'], p)
                : voiceLine(comp, 'return_bad', [`면목 없습니다, ${p}님… 이번엔 실패했어요.`, '죄송합니다… 생각보다 훨씬 힘들었어요.'], p),
            fx: good ? (great ? 'success' : undefined) : 'fail',
        },
    ];
    const summary = firstLine(result.message);
    if (summary) lines.push({ speaker: 'narrator', text: summary });
    return script('dispatch_return', good ? '🚩' : '🏳️', `${kind} 귀환 — ${n}`, [person('comp', comp, n)], lines);
};

// ───────────── 뒷골목 ─────────────
/** 결과 창 내용에서 정보꾼 대사·경쟁자 출현을 무대로 */
export const buildBackAlleyScene = (char: Character, result: ResultData, rival?: any): EventSceneScript | null => {
    const msg = result.message || '';
    if (rival) {
        return script('alley_rival', '🗡️', `뒷골목 — ${rival.name}`, [person('rival', rival)], [
            { speaker: 'narrator', text: '보물이 숨겨진 골목 끝. 누군가 먼저 와 있었다.', fx: 'shadow' },
            { speaker: 'rival', text: '이건 내 거다. 목숨이 아깝다면 물러나시지!' },
            { speaker: 'player', text: '……물러날 생각 없어.' },
        ], 'shadow');
    }
    const m = msg.match(/정보꾼\s*:\s*"([^"]+)"/);
    if (!m) return null;
    return script('alley_informant', '🕵️', `뒷골목 — ${result.title}`, [extra('informant', '정보꾼', 'male')], [
        { speaker: 'narrator', text: '어두운 골목 안쪽, 두건을 깊게 눌러쓴 정보꾼이 벽에 기대 있다.' },
        { speaker: 'informant', text: m[1] },
    ], 'shadow');
};

// ───────────── 현상수배범 처분 ─────────────
export const buildCriminalScene = (char: Character, criminal: any, action: 'execute' | 'turnin' | 'recruit', success = true): EventSceneScript => {
    const n = criminal?.name || '수배범';
    const actors: EventSceneActor[] = [person('crim', { ...criminal, id: criminal?.id || `crim_${n}` }, n)];
    if (action === 'turnin') actors.push(extra('guard', '치안대원', 'male'));
    const lines: Line[] = [{ speaker: 'narrator', text: `포박된 ${n}이(가) 무릎을 꿇은 채 노려본다.`, fx: 'shadow' }];
    if (action === 'execute') {
        lines.push({ speaker: 'crim', text: pick(['큭… 끝까지 자비는 없나.', '죽여라. 구걸하진 않겠다.']) });
        lines.push({ speaker: 'player', text: '네가 짓밟은 사람들 몫이다.' });
        lines.push({ speaker: 'narrator', text: '검이 내리쳐졌다. 골목에 정적이 흐른다.', fx: 'fail' });
    } else if (action === 'turnin') {
        lines.push({ speaker: 'guard', text: '협조에 감사드립니다. 이 자는 법의 심판을 받게 될 겁니다.' });
        lines.push({ speaker: 'crim', text: '쳇… 감옥 따위로 날 가둘 수 있을 것 같아?' });
        lines.push({ speaker: 'narrator', text: `치안대원들이 ${n}을(를) 끌고 간다.` });
    } else {
        lines.push({ speaker: 'player', text: '그 실력, 썩히긴 아깝지 않나? 내 밑에서 새로 시작해라.' });
        lines.push(
            success
                ? { speaker: 'crim', text: '…재밌는 녀석이군. 좋다, 이 목숨 네게 걸어 보지.', fx: 'success' }
                : { speaker: 'crim', text: '흥, 나를 얕보지 마라! 네놈 밑으로 들어가진 않겠다!', fx: 'fail' }
        );
    }
    return script(`criminal_${action}`, action === 'recruit' ? '🤝' : action === 'turnin' ? '⚖️' : '⚔️', `수배범 처분 — ${n}`, actors, lines, 'shadow');
};

// ───────────── 대투기장 ─────────────
export const buildArenaScene = (char: Character, opponent: any, roundName: string): EventSceneScript => {
    const n = opponent?.name || '도전자';
    return script('arena', '🏟️', `그랜드 아레나 ${roundName}`, [extra('mc', '아레나 진행자', 'male'), person('opp', { ...opponent, id: opponent?.id || `arena_${n}` }, n)], [
        { speaker: 'narrator', text: '관중석이 떠나갈 듯한 함성. 거대한 철문이 천천히 열린다.', fx: 'cheer' },
        { speaker: 'mc', text: `신사 숙녀 여러분! ${roundName}, 지금부터 시작합니다! 먼저 등장하는 건 — ${char.name}!` },
        { speaker: 'mc', text: `그리고 맞서는 자! ${opponent?.mercenaryRank ? `${opponent.mercenaryRank}급 용병 ` : ''}${n}!`, fx: 'cheer' },
        { speaker: 'opp', text: pick(['네 명성도 오늘로 끝이다.', '관중들 앞에서 망신당할 준비는 됐겠지?', '좋은 승부를 기대하지.']) },
        { speaker: 'player', text: '말은 됐어. 실력으로 보여 줘.' },
    ], 'cheer');
};

// ───────────── 육아 ─────────────
export const buildChildCareScene = (char: Character, child: any, kind: 'meal' | 'talk' | 'education' | 'enroll' | 'independence', detail = ''): EventSceneScript => {
    const n = child?.name || '아이';
    const actor = person('child', child, n);
    const L: Record<typeof kind, Line[]> = {
        meal: [
            { speaker: 'narrator', text: `식탁 위에 ${detail || '따뜻한 식사'}이(가) 차려졌다. ${n}이(가) 쪼르르 달려온다.` },
            { speaker: 'child', text: pick(['우와! 잘 먹겠습니다!', '냄새 너무 좋아! 이거 다 내 거야?', '같이 먹자! 아~ 해 봐!']), fx: 'hearts' },
        ],
        talk: [
            { speaker: 'narrator', text: `${n}이(가) 곁에 앉아 눈을 반짝인다.` },
            { speaker: 'child', text: detail || '있잖아, 궁금한 게 있어!' },
            { speaker: 'player', text: '그래, 같이 생각해 보자.', fx: 'hearts' },
        ],
        education: [
            { speaker: 'narrator', text: `책상 앞에 앉은 ${n}이(가) 연필을 꼭 쥐고 있다.` },
            { speaker: 'child', text: pick(['이거 어떻게 푸는 거야? 알려 줘!', '오늘 배운 거 다 외웠어! 들어 볼래?', '조금 어렵지만… 끝까지 해 볼게!']) },
            { speaker: 'player', text: '잘하고 있어. 천천히 해 보자.', fx: 'hearts' },
        ],
        enroll: [
            { speaker: 'narrator', text: `새 교복을 입은 ${n}이(가) 거울 앞에서 빙글 돈다.` },
            { speaker: 'child', text: '나 어때? 학교에서 친구 많이 사귈게!', fx: 'hearts' },
            { speaker: 'player', text: '멋지다. 즐겁게 다녀와.' },
        ],
        independence: [
            { speaker: 'narrator', text: `어느새 훌쩍 자란 ${n}이(가) 짐을 챙겨 문 앞에 섰다.` },
            { speaker: 'child', text: '그동안 키워 줘서 고마워요. 이제 제 힘으로 살아 볼게요.' },
            { speaker: 'player', text: '언제든 돌아와. 여긴 늘 네 집이야.', fx: 'hearts' },
        ],
    };
    const titles: Record<typeof kind, string> = { meal: '함께 먹는 식사', talk: '아이와 대화', education: '공부 시간', enroll: '입학', independence: '독립' };
    return script(`child_${kind}`, '🧸', `${titles[kind]} — ${n}`, [actor], L[kind]);
};
