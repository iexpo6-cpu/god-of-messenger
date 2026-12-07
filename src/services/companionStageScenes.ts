/**
 * 동료와 성장에 얽힌 순간(이탈·합류·알 부화·선물·승급·돌파·스킬 연구·제작·대련)을
 * 공용 무대(EventSceneStage) 대본으로 만든다. 말투는 relationSpeech의 관계(선후배·형/누나 등)를 따른다.
 */
import { Character } from '../types';
import type { EventSceneActor, EventSceneScript, StageFx } from './choiceEventScenes';
import { bySpeech, casualCall, getRelationVoice, RelationVoice } from './relationSpeech';

type Line = { speaker: string; text: string; fx?: StageFx };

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
    eventId: `${eventId}_${Date.now()}`,
    emoji,
    title,
    actors,
    lines: lines.filter(l => l.text && l.text.trim()),
    ...extraProps,
});

/** 자녀·몬스터처럼 걷는 사람 스프라이트가 아닌 동료 */
export const isMonsterCompanion = (c: any) => Boolean(c?.isMonster || c?.isTamed || c?.monsterType || c?.stage);
export const isChildCompanion = (c: any) => Boolean(c?.childData || String(c?.classType || '').includes('자녀'));

/** 관계별 한마디: 친한 동생 / 친한 형·누나 / 반말 / 존댓말 / 어르신 */
const say = (v: RelationVoice, l: { kinYounger?: string; kinOlder?: string; casual: string; polite: string; elder?: string }) => {
    if (v.kin === 'younger' && l.kinYounger) return l.kinYounger.replace(/\{t\}/g, v.myTitle || '');
    if (v.kin === 'older' && l.kinOlder) return l.kinOlder.replace(/\{t\}/g, v.npcTitle || '');
    return bySpeech(v, l).replace(/\{c\}/g, v.call);
};

/** 플레이어가 상대를 부르는 말 */
const playerCalls = (v: RelationVoice, npc: any) => {
    const n = npc?.name || '';
    if (v.kin === 'older' && v.npcTitle) return v.npcTitle;
    if (v.seniority === 'senior') return `${n} 선배`;
    return v.speech === 'casual' ? casualCall(n) : `${n}님`;
};

// ───────────── 동료 이탈 ─────────────
export const buildDepartureScene = (char: Character, comp: any): EventSceneScript => {
    const v = getRelationVoice(char, { ...comp, affection: Math.max(0, comp?.affection ?? 0) });
    const n = comp?.name || '동료';
    const my = playerCalls(v, comp);
    return script('departure', '🚪', `이별 — ${n}`, [person('c', comp, n)], [
        { speaker: 'narrator', text: `${n}이(가) 짐을 꾸려 들고 조용히 다가온다. 눈을 마주치려 하지 않는다.` },
        {
            speaker: 'c',
            text: say(v, {
                kinYounger: `{t}… 나 이제 그만할래. {t} 옆에 있으면 자꾸 내가 작아지는 것 같아.`,
                kinOlder: `미안하다. {t}로서 끝까지 옆에 있어 주고 싶었는데… 이젠 못 하겠어.`,
                casual: `{c}, 나 여기까지만 할게. 더는… 너를 믿고 따라갈 자신이 없어.`,
                polite: `{c}, 그동안 감사했습니다. 하지만 이제는 함께할 수 없을 것 같아요.`,
                elder: `자네와 걷는 길은 여기까지일세. 서운하게 생각하지 말게.`,
            }),
        },
        { speaker: 'player', text: pick([`${my}, 잠깐만. 내가 뭘 잘못했는지 말이라도 해 줘.`, `${my}… 정말 가는 거야?`, `…붙잡아도 소용없겠지.`]) },
        {
            speaker: 'c',
            text: say(v, {
                casual: pick(['이미 여러 번 말했잖아. …잘 지내.', '그동안 즐거웠어. 진심이야. 안녕.']),
                polite: pick(['…부디 몸 건강히 지내세요.', '언젠가 다른 모습으로 다시 뵐 수 있기를 바랍니다.']),
                elder: '인연이 닿으면 또 보겠지. 잘 지내게.',
            }),
        },
        { speaker: 'narrator', text: `${n}은(는) 뒤돌아보지 않고 멀어져 갔다. 이제 과거의 인연으로 남는다.`, fx: 'fail' },
    ], { ambientFx: 'shadow' });
};

// ───────────── 새 동료 합류 ─────────────
export const buildRecruitScene = (char: Character, comp: any, greeter: any | null, reunion = false): EventSceneScript => {
    const v = getRelationVoice(char, comp);
    const n = comp?.name || '새 동료';
    const actors = [person('c', comp, n), ...(greeter ? [person('g', greeter)] : [])];
    const lines: Line[] = [
        { speaker: 'narrator', text: reunion ? `낯익은 얼굴이 다시 기지 문을 두드린다.` : `${n}이(가) 짐을 메고 당신 앞에 섰다.` },
        {
            speaker: 'c',
            text: reunion
                ? say(v, {
                      casual: '…나 다시 왔어. 이번엔 진짜 끝까지 같이 가 볼게.',
                      polite: '다시 받아 주셔서 감사합니다. 이번엔 실망시키지 않겠습니다.',
                      elder: '돌고 돌아 다시 자네 곁이로군. 잘 부탁하네.',
                  })
                : say(v, {
                      kinYounger: '{t}! 이제부터 나도 같은 편이다? 잘 부탁해!',
                      kinOlder: '{t}가 옆에 있으니 든든하지? 앞으로 잘 해 보자.',
                      casual: pick(['{c}, 오늘부터 잘 부탁해! 실망시키지 않을게.', '같이 가자. 네 등은 내가 맡을게.']),
                      polite: pick(['{c}, 오늘부터 함께하게 된 ' + n + '입니다. 잘 부탁드립니다!', '부족하지만 힘이 되어 드리겠습니다.']),
                      elder: '이 늙은이도 아직 쓸모가 있을 걸세. 잘 부탁하네.',
                  }),
            fx: 'success',
        },
        { speaker: 'player', text: v.speech === 'casual' ? '환영해. 앞으로 잘 부탁해!' : '환영합니다. 앞으로 잘 부탁드려요.' },
    ];
    if (greeter) {
        const gv = getRelationVoice(char, greeter);
        lines.push({
            speaker: 'g',
            text: bySpeech(gv, {
                casual: pick([`오, 새 얼굴이네! 나는 ${greeter.name}. 모르는 건 나한테 물어봐.`, `반가워! 우리 기지 밥은 맛있으니까 기대해도 돼.`]),
                polite: pick([`처음 뵙겠습니다, ${greeter.name}입니다. 잘 지내 봐요.`, `환영합니다. 기지 안내는 제가 해 드릴게요.`]),
                elder: `어서 오게. 이 집 식구가 된 걸 환영하네.`,
            }),
        });
        lines.push({ speaker: 'c', text: '네, 잘 부탁드려요!' });
    }
    return script('recruit', '🤝', `${reunion ? '재합류' : '새 동료'} — ${n}`, actors, lines);
};

// ───────────── 알 부화 ─────────────
export const buildHatchScene = (char: Character, monster: any, breeder?: any | null): EventSceneScript => {
    const n = monster?.name || '아기 몬스터';
    const img = monster?.visualUrl || monster?.image || monster?.imageUrl;
    const actors: EventSceneActor[] = [
        { key: 'm', name: n, sprite: { id: `hatch_${monster?.id || n}`, name: n }, monster: { image: img, icon: monster?.icon || '🐣' } },
        ...(breeder ? [person('b', breeder)] : []),
    ];
    const lines: Line[] = [
        { speaker: 'narrator', text: '인큐베이터 속 알이 달그락, 달그락 흔들리기 시작한다…' },
        ...(breeder ? [{ speaker: 'b', text: pick(['나온다, 나와요! 다들 숨죽여요!', '온도 좋고 습도 좋고… 지금이에요!']) }] : []),
        { speaker: 'narrator', text: '쩌적— 껍질에 금이 가더니 눈부신 빛이 새어 나온다!', fx: 'transform' },
        { speaker: 'm', text: pick(['삐약…?', '끼유우—!', '쿠루루…']) },
        { speaker: 'narrator', text: `알을 깨고 ${n}이(가) 태어났다! 처음 본 당신을 빤히 바라본다.`, fx: 'hearts' },
        { speaker: 'player', text: pick(['안녕? 오늘부터 내가 네 보호자야.', '반가워. 무럭무럭 자라렴.']) },
    ];
    return script('hatch', '🥚', `부화 — ${n}`, actors, lines, { glowKey: 'm' });
};

// ───────────── 선물 ─────────────
export const buildGiftScene = (char: Character, npc: any, giftName?: string, great = false): EventSceneScript => {
    const v = getRelationVoice(char, npc);
    const n = npc?.name || '상대';
    const g = giftName ? `[${giftName}]` : '선물';
    const lines: Line[] = [
        { speaker: 'player', text: v.speech === 'casual' ? `${playerCalls(v, npc)}, 이거 받아. 너 생각나서 샀어.` : `${n}님, 작은 선물이에요. 받아 주세요.` },
        { speaker: 'narrator', text: `${n}이(가) 조심스럽게 ${g}을(를) 받아 든다.` },
        {
            speaker: 'n',
            text: great
                ? say(v, {
                      kinYounger: '헐, {t}! 이거 내가 갖고 싶다던 거잖아! 기억하고 있었어?!',
                      kinOlder: '야… {t} 감동받았다. 이런 건 어떻게 알았어?',
                      casual: '이거… 진짜 나 주는 거야? 완전 마음에 들어!',
                      polite: '이렇게 귀한 걸… 정말 감사해요. 소중히 간직할게요.',
                      elder: '허허, 이 늙은이 취향을 어찌 알았나. 고맙네.',
                  })
                : say(v, {
                      kinYounger: '{t}가 사 준 거면 뭐든 좋아! 고마워~',
                      kinOlder: '{t}한테 이런 것까지 챙기고. 고맙다, 잘 쓸게.',
                      casual: '오, 고마워! 잘 쓸게.',
                      polite: '마음 써 주셔서 감사합니다.',
                      elder: '마음만으로도 고맙네.',
                  }),
            fx: 'hearts',
        },
    ];
    return script('gift', '🎁', `선물 — ${n}`, [person('n', npc, n)], lines);
};

// ───────────── 승급 ─────────────
/** subject가 없으면 플레이어 본인의 승급 */
export const buildPromotionScene = (
    char: Character,
    subject: any | null,
    rankName: string,
    opts: { announcer?: string; announcerGender?: 'male' | 'female'; field?: string; emoji?: string } = {}
): EventSceneScript => {
    const isPlayer = !subject;
    const name = isPlayer ? char.name : subject?.name || '동료';
    const who = isPlayer ? 'player' : 's';
    const field = opts.field || '승급';
    const ann = opts.announcer || '심사관';
    const actors = [extra('a', ann, opts.announcerGender || 'male'), ...(isPlayer ? [] : [person('s', subject, name)])];
    const lines: Line[] = [
        { speaker: 'narrator', text: `${field} 심사 결과를 알리는 종이 울린다.` },
        { speaker: 'a', text: `${name}. 그간의 실력과 공을 인정하여 — 오늘부로 [${rankName}]에 임명한다!`, fx: 'holy' },
        { speaker: who, text: pick(['…감사합니다! 이름에 부끄럽지 않게 하겠습니다.', '드디어…! 노력한 보람이 있네요.', '이제 시작일 뿐입니다. 더 높이 가겠습니다.']), fx: 'success' },
    ];
    if (!isPlayer) {
        const v = getRelationVoice(char, subject);
        lines.push({
            speaker: 's',
            text: say(v, {
                kinYounger: '{t}! 나 해냈어! 다 {t} 덕분이야!',
                kinOlder: '{t}가 이 정도는 해야지. 그래도… 고맙다, 믿어 줘서.',
                casual: '봤지? 너 덕분이야. 고마워!',
                polite: '믿고 맡겨 주신 덕분입니다. 감사합니다.',
                elder: '자네가 믿어 준 덕일세.',
            }),
        });
    }
    return script('promotion', opts.emoji || '🎖️', `${field} — ${name} [${rankName}]`, actors, lines, { ambientFx: 'cheer' });
};

// ───────────── 잠재력 돌파 · 최종 스킬 강화 ─────────────
export const buildBreakthroughScene = (char: Character, subject: any | null, label: string, success = true): EventSceneScript => {
    const isPlayer = !subject;
    const name = isPlayer ? char.name : subject?.name || '동료';
    const who = isPlayer ? 'player' : 's';
    const lines: Line[] = [
        { speaker: 'narrator', text: `${name}이(가) 눈을 감고 깊게 숨을 들이쉰다. 주위의 공기가 떨리기 시작한다.` },
        { speaker: who, text: pick(['조금만 더… 벽 너머가 보여.', '지금이야. 한계를 부순다!', '몸 안에서 무언가 깨어나려 해…']) },
    ];
    if (success) {
        lines.push({ speaker: 'narrator', text: '쨍— 보이지 않던 벽이 깨지는 소리와 함께 빛이 터져 나온다!', fx: 'transform' });
        lines.push({ speaker: who, text: pick(['이게… 새로운 힘.', '해냈어. 지금이라면 뭐든 할 수 있을 것 같아!']), fx: 'success' });
        lines.push({ speaker: 'narrator', text: `${name} — ${label}!` });
    } else {
        lines.push({ speaker: 'narrator', text: '빛이 일렁이다 이내 흩어져 버렸다.', fx: 'fail' });
        lines.push({ speaker: who, text: pick(['큭… 아직 부족한가.', '다음엔 반드시.']) });
    }
    return script('breakthrough', '💠', `${label} — ${name}`, isPlayer ? [] : [person('s', subject, name)], lines, { glowKey: isPlayer ? 'player' : 's' });
};

// ───────────── 스킬 연구 ─────────────
export const buildSkillResearchScene = (
    char: Character,
    researcher: any | null,
    skillName: string,
    outcome: 'success' | 'great' | 'fail' = 'success'
): EventSceneScript => {
    const r = researcher ? person('r', researcher) : extra('r', '수석 연구원', 'female');
    const lines: Line[] = [
        { speaker: 'narrator', text: '연구실 마법진이 빛을 뿜고, 책장 위 두루마리들이 저절로 펼쳐진다.' },
        { speaker: 'r', text: pick(['술식 정리 끝! 마지막 검증 들어갑니다!', '이론상으로는 완벽해요. 이제 발동만 확인하면…']) },
    ];
    if (outcome === 'fail') {
        lines.push({ speaker: 'narrator', text: '펑! 마법진이 엉키며 검은 연기가 피어오른다.', fx: 'fail' });
        lines.push({ speaker: 'r', text: pick(['콜록… 마력 회로가 꼬였어요. 처음부터 다시…', '이, 이건 실패네요. 그래도 데이터는 남았어요!']) });
    } else {
        lines.push({ speaker: 'narrator', text: `마법진이 하나로 맞물리며 새로운 술식이 완성된다 — [${skillName}]!`, fx: outcome === 'great' ? 'holy' : 'success' });
        lines.push({ speaker: 'r', text: outcome === 'great' ? '이건… 예상을 훨씬 뛰어넘었어요! 학회에 내도 되겠는데요?' : '성공이에요! 바로 실전에 써 봐도 될 거예요.' });
        lines.push({ speaker: 'player', text: pick(['좋아, 바로 써 보자!', '수고했어. 덕분에 한 걸음 더 강해졌네.']) });
    }
    return script('skill_research', '📜', `스킬 연구 — ${skillName}`, [r], lines);
};

// ───────────── 연금술·공방 제작 (대성공/실패만) ─────────────
export const buildCraftScene = (
    char: Character,
    crafter: any | null,
    kind: 'alchemy' | 'workshop',
    outcome: 'great' | 'fail',
    itemName: string
): EventSceneScript => {
    const isAlchemy = kind === 'alchemy';
    const c = crafter ? person('c', crafter) : extra('c', isAlchemy ? '연금술사' : '공방 장인', isAlchemy ? 'female' : 'male');
    const lines: Line[] = [
        {
            speaker: 'narrator',
            text: isAlchemy ? '플라스크 속 약액이 보글보글 끓으며 색이 쉴 새 없이 바뀐다.' : '톱질과 망치질 소리가 공방을 가득 채운다.',
            fx: isAlchemy ? undefined : 'sparks',
        },
        { speaker: 'c', text: isAlchemy ? pick(['마지막 촉매, 넣습니다!', '지금 이 순간이 제일 떨려요…']) : pick(['마지막 조립이다. 숨 참아!', '이음새 하나만 맞추면 끝이야!']) },
    ];
    if (outcome === 'great') {
        lines.push({
            speaker: 'narrator',
            text: isAlchemy ? `번쩍! 플라스크가 황금빛으로 빛난다 — [${itemName}] 대성공!` : `딸깍, 완벽하게 맞물렸다 — [${itemName}] 대성공!`,
            fx: 'success',
        });
        lines.push({ speaker: 'c', text: pick(['이 정도면 명품이죠!', '와… 제가 만들었지만 믿기지가 않네요!']) });
    } else {
        lines.push({ speaker: 'narrator', text: isAlchemy ? '퍼엉! 플라스크가 터지며 매캐한 연기가 퍼진다.' : '뚝— 부품 하나가 부러져 버렸다.', fx: 'fail' });
        lines.push({ speaker: 'c', text: pick(['콜록… 죄송해요, 재료를 날려 버렸어요.', '으… 다음엔 꼭 성공할게요.']) });
    }
    return script(`craft_${kind}`, isAlchemy ? '⚗️' : '🛠️', `${isAlchemy ? '연금' : '공방 제작'} — ${itemName}`, [c], lines);
};

// ───────────── 대련장 ─────────────
/** a에 'player'를 넘기면 플레이어가 직접 대련한다. partnerQuote가 있으면 b의 마지막 말로 쓴다 */
export const buildSparringScene = (
    char: Character,
    a: any | 'player',
    b: any,
    winnerKey: 'a' | 'b' | 'draw',
    label = '대련',
    partnerQuote?: string
): EventSceneScript => {
    const aIsPlayer = a === 'player';
    const aKey = aIsPlayer ? 'player' : 'a';
    const an = aIsPlayer ? char.name : a?.name || '도전자';
    const bn = b?.name || '상대';
    const w = winnerKey === 'b' ? 'b' : aKey;
    const l = w === aKey ? 'b' : aKey;
    const lines: Line[] = [
        { speaker: 'narrator', text: `대련장 한가운데, ${an}과(와) ${bn}이(가) 마주 섰다.`, fx: 'cheer' },
        { speaker: aKey, text: pick(['봐주지 않을 거야.', '오늘은 이긴다!', '진심으로 와.']) },
        { speaker: 'b', text: pick(['그 말, 그대로 돌려주지.', '덤벼!', '후회하게 해 주마.']) },
        { speaker: 'narrator', text: '챙! 챙! 쉴 새 없는 공방이 이어진다.', fx: 'sparks' },
    ];
    if (winnerKey === 'draw') {
        lines.push({ speaker: 'narrator', text: '두 사람 모두 동시에 무릎을 꿇었다. 무승부!' });
        lines.push({ speaker: aKey, text: '하아… 하아… 제법인데.' });
        lines.push({ speaker: 'b', text: partnerQuote || '너도. 다음엔 결판내자.' });
    } else {
        lines.push({ speaker: 'narrator', text: `마지막 일격! ${w === 'b' ? bn : an}의 승리!`, fx: 'success' });
        lines.push({ speaker: w, text: pick(['좋은 승부였어.', '아직 멀었네!', '휴… 위험했다.']) });
        lines.push({ speaker: l, text: pick(['큭… 다음엔 안 져.', '인정. 많이 늘었네.', '한 판 더 해!']) });
        if (partnerQuote) lines.push({ speaker: 'b', text: partnerQuote });
    }
    const actors = [...(aIsPlayer ? [] : [person('a', a, an)]), person('b', b, bn)];
    return script('sparring', '🤺', `${label} — ${an} vs ${bn}`, actors, lines);
};
