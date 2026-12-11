/**
 * 일지에 한 줄로만 올라오던 사건들을 찾아 공용 무대 장면으로 만든다.
 * - 동료끼리의 연애 (썸 · 연인 · 결별 · 이별 · 불화 · 라이벌)
 * - 적국 항복 (전선 대첩)
 * - 용병단 부단장 승격
 * - 배우자 · 연인 · 가족 · 동료의 서신 (한 달에 한 번 모아서)
 * - 집 동료 (하우스키퍼 · 요리사 승급, 초호화 주택은 한 달에 한 번)
 * - 플레이어 본인의 성인식
 * - 용병단 일상 (주점 소문 · 급여 · 합동 훈련 · 단장의 격려와 경계, mercenaryStageScenes)
 * - 군대 사건 (침공 · 급여 · 세수 · 유지비 체납 · 세계 정세 · 부대 일상, militaryStageScenes)
 * - 영원의 라이벌 (각성 · 선행·악행 소문, rivalStageScenes)
 * 일지 내용·수치는 건드리지 않고 보여 주기만 한다.
 */
import { Character } from '../types';
import type { EventSceneScript } from './choiceEventScenes';
import { stageKit, StageLine } from './lifeMomentStageScenes';
import { temperamentOf, voiceLine } from './sceneVoice';
import { buildMercenaryLogScenes, MercLogMemory } from './mercenaryStageScenes';
import { buildMilitaryLogScenes, MilLogMemory } from './militaryStageScenes';
import { buildRivalLogScenes, RivalLogMemory } from './rivalStageScenes';

const { pick, person, extra, script } = stageKit;

const findPerson = (char: Character, name: string): any => {
    const pool: any[] = [...(char.companions || []), ...(char.inactiveCompanions || []), ...((char as any).socialNetwork || [])];
    return pool.find(p => p?.name === name) || { name };
};

// ───────────── 동료끼리의 연애 ─────────────
const ROMANCE_RE = /^\[(사랑|썸|한지붕 썸|동료 결별|동료 이별|불화|라이벌)\]/;
const PAIR_RE = /(\S+?)와\(과\) (\S+?)(?:이\(가\)|의 | 사이)/;

export const buildCompanionRomanceScene = (char: Character, line: string): EventSceneScript | null => {
    const kind = line.match(ROMANCE_RE)?.[1];
    const pair = line.match(PAIR_RE);
    if (!kind || !pair) return null;
    const A = person('a', findPerson(char, pair[1]));
    const B = person('b', findPerson(char, pair[2]));
    const actors = [A, B];
    if (kind === '사랑') {
        return script('comp_love', '💞', `연인 탄생 — ${A.name} · ${B.name}`, actors, [
            { speaker: 'narrator', text: '노을 진 기지 뒤편. 두 사람이 한참을 망설이며 마주 서 있다.' },
            { speaker: 'a', text: voiceLine(findPerson(char, pair[1]), 'confess', ['저기… 나, 너 좋아해.', '이제 그만 돌려 말할게. 좋아해.']) },
            { speaker: 'b', text: voiceLine(findPerson(char, pair[2]), 'confess_reply', ['…바보. 나도야.', '그 말, 계속 기다렸어.']), fx: 'hearts' },
            { speaker: 'narrator', text: `${A.name}와(과) ${B.name}이(가) 연인이 되었다!`, fx: 'cheer' },
        ], { ambientFx: 'hearts' });
    }
    if (kind === '썸' || kind === '한지붕 썸') {
        return script('comp_flirt', '💕', `묘한 기류 — ${A.name} · ${B.name}`, actors, [
            { speaker: 'narrator', text: kind === '한지붕 썸' ? '같은 지붕 아래, 부엌에서 마주친 두 사람의 손이 스친다.' : '훈련이 끝난 뒤, 두 사람의 눈이 자꾸만 마주친다.' },
            { speaker: 'a', text: pick(['아, 미, 미안.', '…오늘따라 왜 이렇게 신경 쓰이지.']) },
            { speaker: 'b', text: pick(['아, 아냐! 괜찮아.', '…나도 그래.']) },
            { speaker: 'narrator', text: '어색한 웃음 뒤로 묘한 기류가 흐른다.', fx: 'hearts' },
        ]);
    }
    if (kind === '동료 결별' || kind === '동료 이별') {
        return script('comp_breakup', '💔', `이별 — ${A.name} · ${B.name}`, actors, [
            { speaker: 'narrator', text: '비 내리는 처마 밑. 두 사람 사이에 긴 침묵이 흐른다.' },
            { speaker: 'a', text: pick(['…우리, 여기까지 하자.', '더는 서로 힘들게 하지 말자.']) },
            { speaker: 'b', text: pick(['…그래. 그동안 고마웠어.', '알겠어. …잘 지내.']), fx: 'fail' },
            { speaker: 'narrator', text: '두 사람은 연인에서 다시 동료로 돌아갔다.', fx: 'shadow' },
        ]);
    }
    if (kind === '불화') {
        return script('comp_feud', '💢', `불화 — ${A.name} · ${B.name}`, actors, [
            { speaker: 'narrator', text: '식당에서 언성이 높아진다. 다른 동료들이 숨을 죽인다.' },
            { speaker: 'a', text: pick(['너 진짜 왜 그래?', '한 번만 더 그러면 가만 안 둬.']) },
            { speaker: 'b', text: pick(['누가 할 소리를!', '흥, 마음대로 해.']), fx: 'fail' },
            { speaker: 'narrator', text: `${A.name}와(과) ${B.name}의 사이가 틀어졌다.`, fx: 'shadow' },
        ]);
    }
    return script('comp_rival', '🔥', `라이벌 — ${A.name} · ${B.name}`, actors, [
        { speaker: 'narrator', text: '연병장. 땀범벅이 된 두 사람이 동시에 목검을 내린다.', fx: 'sparks' },
        { speaker: 'a', text: pick(['제법인데? 다음엔 안 봐준다.', '오늘은 무승부로 해 두지.']) },
        { speaker: 'b', text: pick(['그건 내가 할 말이야.', '다음엔 내가 이긴다.']) },
        { speaker: 'narrator', text: '두 사람은 서로를 인정하는 라이벌이 되었다.', fx: 'success' },
    ]);
};

// ───────────── 적국 항복 ─────────────
const SURRENDER_RE = /\[긴급 타전\] 대첩! (.+?)의 지도자가 패배를 인정하고 항복/;

export const buildSurrenderScene = (char: Character, nation: string): EventSceneScript => {
    const k = extra('k', `${nation}의 지도자`, 'male');
    return script('nation_surrender', '🏳️', `항복 — ${nation}`, [k], [
        { speaker: 'narrator', text: `${nation}의 왕궁. 무너진 성문 너머로 아군의 깃발이 들어선다.`, fx: 'march' },
        { speaker: 'k', text: pick(['…졌소. 백성들만은 살려 주시오.', '더 이상의 피는 무의미하오. 항복하겠소.']) },
        { speaker: 'narrator', text: '떨리는 손이 항복 문서에 서명한다.', fx: 'fail' },
        { speaker: 'player', text: pick(['현명한 선택이오.', '약속하지. 백성들은 해치지 않겠다.']) },
        { speaker: 'narrator', text: `왕궁 첨탑의 깃발이 내려가고, 우리 깃발이 올라간다. ${nation}은(는) 이제 속국이다!`, fx: 'cheer' },
    ], { ambientFx: 'march' });
};

// ───────────── 용병단 부단장 승격 ─────────────
export const buildViceCaptainScene = (char: Character, line: string): EventSceneScript => {
    const group = line.match(/'(.+?)'의 부단장/)?.[1];
    const prevName = line.match(/전 부단장 '(.+?)'/)?.[1] || line.match(/자리를 뺏긴 '(.+?)'/)?.[1] || '전 부단장';
    const blessed = line.includes('축복');
    const cap = extra('c', '단장', 'male');
    const prev = person('v', findPerson(char, prevName));
    return script('vice_captain', '🎖️', `부단장 승격${group ? ` — ${group}` : ''}`, [cap, prev], [
        { speaker: 'narrator', text: `${group ? `'${group}'` : '용병단'} 본부. 단원들이 모두 모인 가운데 단장이 일어선다.`, fx: 'march' },
        { speaker: 'c', text: `오늘부터 ${char.name}을(를) 우리 단의 부단장으로 임명한다!` },
        { speaker: 'narrator', text: '단원들의 함성이 터진다.', fx: 'cheer' },
        blessed
            ? { speaker: 'v', text: pick(['깨끗이 인정하지. 잘 부탁한다, 부단장.', '네가 더 어울려. 축하한다.']) }
            : { speaker: 'v', text: pick(['…두고 보자. 이 자리, 반드시 되찾겠다.', '흥, 언제까지 그 자리에 있나 보지.']), fx: 'shadow' },
    ], { backdrop: 'merc_hq' });
};

// ───────────── 서신 ─────────────
const LETTER_RE = /^\[(배우자|연인|가족|동료) 서신\][^']*'(.+?)'/;
const LETTER_RANK: Record<string, number> = { 배우자: 0, 연인: 1, 가족: 2, 동료: 3 };
const LETTER_TEXT: Record<string, string[]> = {
    배우자: ['당신이 어디에 있든, 나는 늘 당신 편이에요. 무리하지 말고 꼭 돌아와요.', '오늘도 당신 생각을 했어요. 집은 걱정 말아요.'],
    연인: ['보고 싶어. 이 편지가 닿을 때쯤엔 나도 곁에 있었으면.', '네 웃는 얼굴이 자꾸 떠올라. 다치지 마.'],
    가족: ['우리 가문의 이름을 함께 빛내자. 늘 응원한다.', '밥은 잘 챙겨 먹고 다니는 거지? 무리하지 마.'],
    동료: ['당신의 무운과 안녕을 빕니다. 다음 여정도 함께해요.', '덕분에 여기까지 왔습니다. 늘 고맙습니다.'],
};

export const buildLettersScene = (char: Character, letters: { kind: string; name: string }[]): EventSceneScript => {
    const post = extra('post', '우편 배달부', 'male');
    const sorted = [...letters].sort((a, b) => LETTER_RANK[a.kind] - LETTER_RANK[b.kind]).slice(0, 3);
    const lines: StageLine[] = [
        { speaker: 'narrator', text: '딸랑— 문 앞에 우편 배달부가 서 있다.' },
        { speaker: 'post', text: letters.length > 1 ? `편지가 ${letters.length}통 왔습니다!` : '편지 왔습니다!' },
    ];
    sorted.forEach(l => {
        lines.push({ speaker: 'narrator', text: `— ${l.kind} ${l.name}의 편지 —` });
        lines.push({ speaker: 'narrator', text: `"${pick(LETTER_TEXT[l.kind] || LETTER_TEXT.동료)}"`, fx: l.kind === '배우자' || l.kind === '연인' ? 'hearts' : undefined });
        // 보낸 사람의 기질이 드러나는 추신 (성격 정보가 있을 때만)
        const writer = findPerson(char, l.name);
        if (temperamentOf(writer)) lines.push({ speaker: 'narrator', text: voiceLine(writer, 'letter_ps', []) });
    });
    lines.push({ speaker: 'player', text: pick(['…답장 써야겠다.', '편지 한 장에 힘이 나네.']) });
    return script('letters', '✉️', '도착한 편지', [post], lines);
};

// ───────────── 집 동료 ─────────────
export const buildHomeStaffScene = (char: Character, kind: 'housekeeper' | 'chef' | 'luxury', name: string, detail: string): EventSceneScript => {
    const s = person('s', findPerson(char, name));
    if (kind === 'luxury') {
        return script('home_luxury', '🏰', `초호화 주택 — ${detail}`, [s], [
            { speaker: 'narrator', text: `'${detail}'의 넓은 응접실. 샹들리에 불빛이 반짝인다.`, fx: 'sparks' },
            { speaker: 's', text: pick(['이런 집에서 살게 해 주시다니… 평생 따르겠습니다!', '침대가 구름 같아요. 여기가 천국인가요?']), fx: 'hearts' },
            { speaker: 'narrator', text: `${s.name}의 충성도와 호감도가 크게 올랐다.`, fx: 'success' },
        ]);
    }
    return script(kind === 'chef' ? 'home_chef' : 'home_keeper', kind === 'chef' ? '🍳' : '🧹', `${kind === 'chef' ? '요리사' : '하우스키퍼'} 승급 — ${s.name}`, [s], [
        { speaker: 'narrator', text: kind === 'chef' ? '부엌에서 근사한 냄새가 풍겨 온다.' : '반짝반짝 윤이 나는 복도 끝에서 누군가 걸어온다.' },
        { speaker: 's', text: kind === 'chef' ? `보세요! 이제 저도 [${detail}] 요리사예요!` : `집 관리 실력을 인정받아 [${detail}](으)로 승급했어요!` },
        { speaker: 's', text: temperamentOf(findPerson(char, name)) ? voiceLine(findPerson(char, name), 'promoted', []) : '' },
        { speaker: 'player', text: pick(['대단한데! 앞으로도 잘 부탁해.', '역시 믿고 맡길 만했어.']) },
        { speaker: 'narrator', text: `${s.name}이(가) [${detail}](으)로 승급했다!`, fx: 'success' },
    ]);
};

// ───────────── 플레이어 성인식 ─────────────
export const buildComingOfAgeScene = (char: Character): EventSceneScript => {
    const comp = (char.companions || [])[0];
    const actors = comp ? [person('c', comp)] : [];
    const lines: StageLine[] = [
        { speaker: 'narrator', text: '스무 번째 생일 아침. 창밖으로 유난히 맑은 햇살이 쏟아진다.' },
        { speaker: 'player', text: pick(['…오늘부터 어른이구나.', '학생 시절도 이걸로 끝이네.']) },
    ];
    if (comp) lines.push({ speaker: 'c', text: pick(['성인 된 거 축하해! 오늘은 내가 한턱낼게!', '축하해. 이제 진짜 어른이네.']), fx: 'cheer' });
    lines.push({ speaker: 'narrator', text: '학생 신분을 졸업하고, 한 사람의 어른으로서 새 출발을 맞았다.', fx: 'success' });
    return script('coming_of_age', '🎂', '성인식', actors, lines, { ambientFx: 'petals' });
};

// ───────────── 일지 줄 묶음 → 장면 목록 ─────────────
export type LogStageMemory = { letterMonth?: string; luxuryMonth?: string } & MercLogMemory & MilLogMemory & RivalLogMemory;

export const buildLogLineScenes = (char: Character, rawLines: string[], memory: LogStageMemory): EventSceneScript[] => {
    const lines = Array.from(new Set(rawLines.map(l => l.trim()).filter(Boolean)));
    const month = (char.currentDate || '').slice(0, 7);
    const scenes: EventSceneScript[] = [];

    // 적국 항복 (가장 큰 사건 먼저)
    lines.forEach(l => {
        const nation = l.match(SURRENDER_RE)?.[1];
        if (nation) scenes.push(buildSurrenderScene(char, nation));
    });

    // 부단장 승격
    lines.filter(l => l.startsWith('[승격]') && l.includes('부단장')).forEach(l => scenes.push(buildViceCaptainScene(char, l)));

    // 용병단 일상
    scenes.push(...buildMercenaryLogScenes(char, lines, memory));

    // 군대 사건
    scenes.push(...buildMilitaryLogScenes(char, lines, memory));

    // 영원의 라이벌
    scenes.push(...buildRivalLogScenes(char, lines, memory));

    // 성인식
    if (lines.some(l => l.startsWith('[성인]'))) scenes.push(buildComingOfAgeScene(char));

    // 동료끼리의 연애 (한 번에 최대 2건)
    lines.filter(l => ROMANCE_RE.test(l)).slice(0, 2).forEach(l => {
        const s = buildCompanionRomanceScene(char, l);
        if (s) scenes.push(s);
    });

    // 집 동료 승급
    lines.forEach(l => {
        const hk = l.match(/^\[하우스키퍼 승급\].*? (\S+)의 직급이 \[(.+?)\]/);
        if (hk) scenes.push(buildHomeStaffScene(char, 'housekeeper', hk[1], hk[2]));
        const chef = l.match(/^\[요리사 승급\].*? (\S+)의 요리 등급이 \[(.+?)\]/);
        if (chef) scenes.push(buildHomeStaffScene(char, 'chef', chef[1], chef[2]));
    });
    // 초호화 주택은 자주 올라오므로 한 달에 한 번만
    const lux = lines.map(l => l.match(/^\[초호화 주택\] '(.+?)'.*?덕에 (\S+)의 충성도/)).find(Boolean);
    if (lux && memory.luxuryMonth !== month) {
        memory.luxuryMonth = month;
        scenes.push(buildHomeStaffScene(char, 'luxury', lux[2], lux[1]));
    }

    // 서신은 매일 올 수 있으므로 한 달에 한 번 모아서
    const letters = lines.map(l => l.match(LETTER_RE)).filter(Boolean).map(m => ({ kind: m![1], name: m![2] }));
    if (letters.length > 0 && memory.letterMonth !== month) {
        memory.letterMonth = month;
        scenes.push(buildLettersScene(char, letters));
    }

    return scenes;
};
