/**
 * 인물과 플레이어의 관계(어디서 알게 됐는지·얼마나 친한지·나이 차)에 따라
 * 말투(반말/존댓말/어르신 말투)와 첫마디를 고른다.
 * 거리의 우연한 만남과 기지 대화가 같이 쓴다.
 */
import { Character, RelationType } from '../types';

export type RelationContext =
    | 'spouse'
    | 'lover'
    | 'ex'
    | 'sibling'
    | 'rival'
    | 'school'
    | 'club'
    | 'temple'
    | 'military'
    | 'merc'
    | 'companion'
    | 'acquaintance';

/** casual = 반말, polite = 존댓말, elder = 어르신 말투(하게체) */
export type SpeechLevel = 'casual' | 'polite' | 'elder';

export interface RelationVoice {
    context: RelationContext;
    speech: SpeechLevel;
    /** 관계 이름 (예: 학교 동창) */
    label: string;
    /** 상대가 플레이어를 부르는 말 (예: 민준아 / 민준님 / 사자님 / 자네) */
    call: string;
    /** 서술용 이름 (반말 사이면 '님' 없이) */
    npcRef: string;
    /** 학교·동아리 사이일 때 상대가 선배/후배/동기인지 */
    seniority?: 'senior' | 'junior' | 'peer';
    /** 친해진 나이 차 있는 사이: 상대가 동생(younger)인지 형·누나(older)인지 */
    kin?: 'younger' | 'older';
    /** 친한 동생이 플레이어를 부르는 말 (형/누나/오빠/언니) */
    myTitle?: string;
    /** 플레이어가 친한 형·누나를 부르는 말 (형/누나/오빠/언니) */
    npcTitle?: string;
}

const normGender = (g?: string): 'M' | 'F' | 'U' => {
    const v = String(g || '').toLowerCase();
    if (['남성', '남자', 'male', 'man', 'm'].includes(v)) return 'M';
    if (['여성', '여자', 'female', 'woman', 'f'].includes(v)) return 'F';
    return 'U';
};

/** 동생(speaker)이 손위(elder)를 부르는 말 */
const elderTitle = (speaker: 'M' | 'F', elder: 'M' | 'F') =>
    speaker === 'M' ? (elder === 'M' ? '형' : '누나') : elder === 'M' ? '오빠' : '언니';

/** 친해지면 형·누나·오빠·언니로 부르는 기준 */
const KIN_AFFECTION = 60;

/** 나이(출생 연도 우선)로 상대가 나보다 몇 살 많은지 */
const yearsOlder = (char: Character, npc: any): number => {
    if (npc?.birthYear && (char as any).birthYear) return (char as any).birthYear - npc.birthYear;
    const a = parseInt(String(npc?.age ?? ''), 10);
    const b = parseInt(String(char.age ?? ''), 10);
    return a && b ? a - b : 0;
};

const hasBatchim = (word: string) => {
    const ch = (word || '').trim().slice(-1);
    const code = ch.charCodeAt(0) - 0xac00;
    if (code < 0 || code > 11171) return false;
    return code % 28 !== 0;
};

/** 친구 사이 부르는 말: 받침 있으면 '아', 없으면 '야' */
export const casualCall = (name: string) => `${name}${hasBatchim(name) ? '아' : '야'}`;

/** 이름 + '이랑/랑' */
/** 이름 + '이/가' */
export const subj = (name: string) => `${name}${hasBatchim(name) ? '이' : '가'}`;

export const withRang = (name: string) => `${name}${hasBatchim(name) ? '이랑' : '랑'}`;

const pick = <T,>(arr: T[], seed?: string): T => {
    if (!seed) return arr[Math.floor(Math.random() * arr.length)];
    let h = 0;
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
    return arr[Math.abs(h) % arr.length];
};

const relType = (npc: any): string | undefined => npc?.relations?.player?.type || npc?.relation;

export const getRelationVoice = (char: Character, npc: any): RelationVoice => {
    const p = char.name || '당신';
    const id = npc?.id;
    const rt = relType(npc);
    const aff = npc?.affection || 0;
    const ageGap = yearsOlder(char, npc);
    const originText = `${npc?.origin || ''} ${npc?.originName || ''}`;

    let context: RelationContext = 'acquaintance';
    if (npc?.isSpouse || rt === RelationType.SPOUSE) context = 'spouse';
    else if (npc?.isLover || rt === RelationType.LOVER) context = 'lover';
    else if (rt === RelationType.SIBLING || rt === RelationType.SWORN_SIBLING) context = 'sibling';
    else if (npc?.isEternalRival || npc?.isRival || rt === RelationType.RIVAL || rt === RelationType.ENEMY || aff < 0) context = 'rival';
    else if (rt === RelationType.PAST_CONNECTION || /과거의 인연|이별/.test(originText)) context = 'ex';
    else if ((char.schoolData?.classmates || []).some(s => s.id === id && !s.isPastConnection) || /School|학교|학우/.test(originText)) context = 'school';
    else if ((char.clubData?.clubMembers || []).some(m => m.id === id) || /Club|동아리/.test(originText)) context = 'club';
    else if (/Temple|성전|접견/.test(originText)) context = 'temple';
    else if (/군대|지휘부|전우/.test(originText) || npc?.militaryRank) context = 'military';
    else if (/용병/.test(originText) || npc?.mercenaryRank) context = 'merc';
    else if ((char.companions || []).some(c => c.id === id) || (char.inactiveCompanions || []).some(c => c.id === id)) context = 'companion';

    // 말투: 가까운 사이·또래는 반말, 성전 신도·군인·처음 보는 사이는 존댓말, 한참 어른은 어르신 말투
    let speech: SpeechLevel = 'polite';
    if (['spouse', 'lover', 'sibling', 'rival', 'school', 'club', 'ex'].includes(context)) speech = 'casual';
    else if (context === 'merc') speech = aff >= 40 ? 'casual' : 'polite';
    else if (context === 'companion') speech = aff >= 60 && Math.abs(ageGap) <= 10 ? 'casual' : 'polite';
    else if (context === 'acquaintance') speech = aff >= 70 && Math.abs(ageGap) <= 8 ? 'casual' : 'polite';
    if (speech === 'polite' && ageGap >= 20 && context !== 'temple' && context !== 'military') speech = 'elder';

    // 학교·동아리: 나이로 선배/후배/동기를 나눈다. 후배는 '선배'라 부르며 존댓말
    let seniority: RelationVoice['seniority'];
    if (context === 'school' || context === 'club') {
        seniority = ageGap >= 1 ? 'senior' : ageGap <= -1 ? 'junior' : 'peer';
        speech = seniority === 'junior' ? 'polite' : 'casual';
    }

    const label: Record<RelationContext, string> = {
        spouse: '배우자',
        lover: '연인',
        ex: '옛 인연',
        sibling: '형제자매',
        rival: '라이벌',
        school: '학교 동창',
        club: '동아리 친구',
        temple: '성전 신도',
        military: '군대 인연',
        merc: '용병 동료',
        companion: '동료',
        acquaintance: '아는 사이',
    };

    // 친해지면 나이 차에 따라 형·누나·오빠·언니 / 동생 사이로 (반말)
    let kin: RelationVoice['kin'];
    let myTitle: string | undefined;
    let npcTitle: string | undefined;
    const pg = normGender(char.gender);
    const ng = normGender(npc?.gender);
    const kinContexts: RelationContext[] = ['school', 'club', 'companion', 'acquaintance', 'merc', 'lover'];
    if (kinContexts.includes(context) && aff >= KIN_AFFECTION && pg !== 'U' && ng !== 'U' && Math.abs(ageGap) >= 1 && Math.abs(ageGap) < 20) {
        if (ageGap < 0) {
            kin = 'younger';
            myTitle = elderTitle(ng, pg);
        } else {
            kin = 'older';
            npcTitle = elderTitle(pg, ng);
        }
        speech = 'casual';
    }

    const call =
        kin === 'younger'
            ? myTitle!
            : context === 'spouse'
            ? pick(['여보', '당신'], id)
            : context === 'temple'
            ? '사자님'
            : seniority === 'junior'
            ? `${p} 선배`
            : speech === 'casual'
            ? casualCall(p)
            : speech === 'elder'
            ? '자네'
            : `${p}님`;

    let relLabel = label[context];
    if (seniority) {
        const head = context === 'school' ? '학교' : '동아리';
        relLabel = seniority === 'senior' ? `${head} 선배` : seniority === 'junior' ? `${head} 후배` : context === 'school' ? '학교 동기' : '동아리 동기';
    }
    if (kin && context !== 'lover') relLabel = `${relLabel} · ${kin === 'younger' ? '친한 동생' : `친한 ${npcTitle}`}`;

    return {
        context,
        speech,
        label: relLabel,
        call,
        seniority,
        kin,
        myTitle,
        npcTitle,
        npcRef: speech === 'casual' ? npc?.name || '' : `${npc?.name || ''}님`,
    };
};

/** 말투별로 문장을 고른다 */
export const bySpeech = (v: RelationVoice, lines: { casual: string; polite: string; elder?: string }) =>
    v.speech === 'casual' ? lines.casual : v.speech === 'elder' ? lines.elder || lines.polite : lines.polite;

/** 학교·동아리 사이: 동기/선배/후배별로 문장을 고른다 */
const byRank = (v: RelationVoice, lines: { peer: string; senior: string; junior: string }) =>
    lines[v.seniority || 'peer'];

/** 친한 형·누나·오빠·언니 / 동생 사이 전용 대사 */
const isKin = (v: RelationVoice) => Boolean(v.kin) && v.context !== 'lover';
const kinPlace = (v: RelationVoice) =>
    v.context === 'school' ? '학교' : v.context === 'club' ? '동아리' : v.context === 'merc' ? '길드' : v.context === 'companion' ? '기지' : '';

const kinLines = (char: Character, npc: any, v: RelationVoice) => {
    const p = char.name;
    const n = npc?.name || '';
    const place = kinPlace(v);
    if (v.kin === 'younger') {
        const t = v.myTitle!;
        return {
            greeting: pick([`${t}! 여기서 다 보네? 나 보고 싶어서 온 거지?`, `헐, ${t}! 마침 밥 사 달라고 연락하려던 참이었는데!`, `${t}~! 멀리서도 딱 알아봤어. 어디 가?`]),
            talk: pick([
                `${t}, 요즘 바쁘다고 연락도 안 하고. 서운하다?`,
                `${place ? `${place}에서` : '요즘'} ${t} 얘기 많이 나와. 나 괜히 어깨 으쓱하잖아.`,
                `${subj(t)} 해 준 말 덕분에 요즘 힘내고 있어. 고마워, 진짜로.`,
            ]),
            base: pick([`${t}! 오늘도 고생했지? 나 오늘 일 진짜 열심히 했다, 칭찬해 줘.`, `${t}, 이따 끝나고 같이 야식 먹자. ${subj(t)} 쏘는 걸로!`], npc?.id),
        };
    }
    const t = v.npcTitle!;
    const me = t; // 상대가 자기를 부르는 말 (형/누나/오빠/언니)
    const c = casualCall(p);
    return {
        greeting: pick([`어이, ${c}! ${me} 보고 그냥 지나가려고 했지?`, `${c}! 여기서 보네. 밥은 잘 챙겨 먹고 다니냐?`, `우리 ${p} 아니야? 얼굴 좋아졌네!`]),
        talk: pick([
            `힘든 일 있으면 ${me}한테 말해. 혼자 끙끙대지 말고.`,
            `${place ? `${place} 사람들이` : '다들'} 너 칭찬하더라. ${subj(me)} 다 뿌듯하다.`,
            `다음에 ${subj(me)} 맛있는 거 사 줄게. 시간 비워 둬, ${c}.`,
        ]),
        base: pick([`${c}, 오늘도 무리했지? ${subj(me)} 대신 할 테니까 좀 쉬어.`, `왔냐, ${c}. 기지 일은 ${me}만 믿어.`], npc?.id),
    };
};

// ───────────── 거리에서의 우연한 만남 ─────────────

/** 마주쳤을 때 상대의 첫마디 */
export const encounterGreeting = (char: Character, npc: any, v: RelationVoice): string => {
    const p = char.name;
    const c = v.call;
    const inSchool = Boolean(char.schoolData && !char.schoolData.isGraduated);
    if (isKin(v)) return kinLines(char, npc, v).greeting;
    switch (v.context) {
        case 'spouse':
            return pick([`${c}! 장 보러 나왔다가 딱 마주쳤네. 같이 들어갈래?`, `어? ${c}, 오늘 일찍 끝났어? 이렇게 밖에서 보니까 또 설렌다.`]);
        case 'lover':
            return pick([`${c}! 나 보러 온 거야? …아니면 우연? 어느 쪽이든 좋다.`, `헉, ${c}! 방금 네 생각 하고 있었는데. 진짜야!`]);
        case 'ex':
            return pick([`…아, ${p}. 오랜만이네. 잘… 지냈어?`, `${p}…? 여기서 볼 줄은 몰랐다. 어색하네, 하하.`]);
        case 'sibling':
            return pick([`어, ${c}! 집 밖에서 보니까 괜히 반갑네.`, `${c}, 밥은 먹고 다니냐? 얼굴이 좀 핼쑥한데.`]);
        case 'rival':
            return pick([`…${p}. 하필 여기서 보네.`, `또 너야? 이 도시도 좁긴 좁군.`, `흥, 아는 척할 생각은 없어.`]);
        case 'school':
            return byRank(v, {
                peer: inSchool
                    ? pick([`어? ${c}! 학교 밖에서 보니까 신기하다. 오늘 수업 끝났어?`, `${c}! 너도 이 동네 와? 내일 시험 공부는 했냐?`])
                    : pick([`어? ${c}! 이게 얼마 만이야? 졸업하고 처음이지?`, `${c}! 맞지? 학교 다닐 때랑 똑같네!`]),
                senior: inSchool
                    ? pick([`오, 후배님! ${c}, 학교 밖에서도 열심히 다니네?`, `${c}! 선배 보고도 그냥 지나가려고 했지? 하하.`])
                    : pick([`이야, ${c}! 우리 후배 아직 안 잊었다. 졸업하고 잘 지냈어?`, `${c}! 학교 다닐 때 쫄래쫄래 따라다니던 게 엊그제 같은데.`]),
                junior: inSchool
                    ? pick([`어, ${c}! 안녕하세요! 학교 밖에서 뵈니까 신기해요.`, `${c}! 저번에 알려 주신 거 덕분에 시험 잘 봤어요!`])
                    : pick([`${c}! 저 기억나세요? 학교 때 신세 많이 졌던 후배예요!`, `와, ${c}님 맞죠? 졸업하신 뒤로 처음 뵈어요!`]),
            });
        case 'club':
            return byRank(v, {
                peer: pick([`${c}! 동아리방 말고 밖에서 보니까 새롭다.`, `오, ${c}! 다음 동아리 활동 때 올 거지? 다들 너 찾더라.`]),
                senior: pick([`어이, ${c}! 동아리 후배가 여기 있었네. 다음 모임 빠지지 마라?`, `${c}! 요즘 동아리 열심히 나온다며? 선배가 다 듣고 있다.`]),
                junior: pick([`${c}! 안녕하세요! 동아리방 밖에서 뵈니까 새롭네요.`, `어, ${c}! 다음 동아리 활동 때 오시죠? 다들 기다려요!`]),
            });
        case 'temple':
            return pick([`사자님! 성전 접견실에서 뵌 뒤로 이렇게 거리에서 뵙다니, 영광입니다.`, `아, 사자님이시군요! 늘 저희를 위해 기도해 주셔서 감사합니다.`]);
        case 'military':
            return pick([`${p}님! (경례) 지휘부에서 뵌 이후 처음이군요.`, `충성! ${p}님, 비번 날 시내에서 뵙게 될 줄은 몰랐습니다.`]);
        case 'merc':
            return bySpeech(v, {
                casual: pick([`어이, ${p}! 살아 있었구만. 일거리 없으면 한잔하자고.`, `${c}! 요즘 의뢰 좀 잡히냐? 난 영 시원찮다.`]),
                polite: `${p}님, 길드에서 뵙던 분이군요. 요즘 의뢰는 좀 어떠세요?`,
                elder: `허허, ${p} 아닌가. 길드 밥은 아직도 먹고 있나?`,
            });
        case 'companion':
            return bySpeech(v, {
                casual: `어, ${c}! 기지 밖에서 보니까 또 다르네.`,
                polite: `${p}님! 여기서 뵙다니 반가워요. 기지 밖에선 처음이네요.`,
                elder: `허허, 자네로구먼. 바깥 바람 쐬러 나왔나?`,
            });
        default:
            return bySpeech(v, {
                casual: pick([`어, ${c}! 여기서 다 보네!`, `${c}! 멀리서도 딱 알아봤어.`]),
                polite: pick([`어머, ${p}님! 여기서 다 뵙네요.`, `${p}님? 이런 데서 만나다니 반가워요!`]),
                elder: pick([`허허, ${p} 아닌가. 이런 데서 다 보는구먼.`, `오랜만일세, 자네. 얼굴이 좋아 보이는군.`]),
            });
    }
};

/** 플레이어의 대답 */
export const encounterPlayerReply = (npc: any, v: RelationVoice): string => {
    const n = npc?.name || '';
    if (isKin(v)) {
        return v.kin === 'younger'
            ? pick([`어, ${casualCall(n)}! 너 또 놀러 다니지?`, `${casualCall(n)}, 잘 만났다. 밥은 먹었냐?`])
            : pick([`${v.npcTitle}! 진짜 오랜만이다.`, `헉, ${v.npcTitle}! 반가워. 어디 가는 길이야?`]);
    }
    switch (v.context) {
        case 'spouse':
            return '응, 같이 가자. 짐 이리 줘.';
        case 'lover':
            return '우연이라도 좋네. 잠깐 같이 걸을래?';
        case 'ex':
            return '…응, 그럭저럭. 너도 잘 지낸 것 같네.';
        case 'sibling':
            return '잔소리는 집에서 해. 그래도 반갑다.';
        case 'rival':
            return '……그쪽이야말로.';
        case 'temple':
            return '평안하셨나요? 성전에서 뵌 분이군요.';
        case 'military':
            return '편하게 하세요. 오늘은 비번이잖아요.';
        case 'school':
        case 'club':
            return byRank(v, {
                peer: pick([`${casualCall(n)}! 진짜 반갑다.`, '이런 우연이 다 있네. 잠깐 얘기 좀 할까?']),
                senior: pick(['선배! 안녕하세요, 여기서 뵐 줄은 몰랐어요.', '헉, 선배! 못 알아본 거 아니에요, 진짜로요!']),
                junior: pick([`어, ${casualCall(n)}! 잘 지냈어? 반갑다.`, '우리 후배 여기서 보네. 잘 지내지?']),
            });
        default:
            return bySpeech(v, {
                casual: pick([`${casualCall(n)}! 진짜 오랜만이다.`, '이런 우연이 다 있네. 잠깐 얘기 좀 할까?']),
                polite: pick(['오랜만이에요! 잘 지내셨어요?', '이런 우연이 다 있네요. 잠깐 이야기 나눌까요?']),
                elder: '어르신, 안녕하셨어요? 건강해 보이셔서 다행이에요.',
            });
    }
};

/** 근황 대화를 나눴을 때의 상대 대사 */
export const encounterTalkLine = (char: Character, npc: any, v: RelationVoice): string => {
    const p = char.name;
    const c = v.call;
    if (isKin(v)) return kinLines(char, npc, v).talk;
    switch (v.context) {
        case 'spouse':
            return pick([`오늘 저녁은 내가 할게. ${c} 좋아하는 걸로.`, `밖에서 만나니까 연애할 때 생각난다, ${c}.`]);
        case 'lover':
            return pick([`있잖아, 다음엔 우연 말고 약속 잡고 만나자. 기다리는 것도 좋거든.`, `${c} 얼굴 보니까 하루 피로가 다 풀리네.`]);
        case 'ex':
            return pick(['그땐… 미안했어. 이제라도 웃으면서 볼 수 있어서 다행이다.', '가끔 네 소식 들었어. 잘 지내는 것 같아서 좋더라.']);
        case 'sibling':
            return pick([`부모님이 너 걱정 많이 하셔. 연락 좀 자주 해, ${c}.`, '다음에 집에 오면 맛있는 거 해 줄게.']);
        case 'rival':
            return pick(['다음엔 정식으로 붙자. 그때까지 약해지지 마.', '아직 네 실력 인정한 거 아니다.']);
        case 'school': {
            const elemEvents = Object.values(char.schoolData?.elementaryEvents || {});
            const sharedSports = Boolean(npc?.id && elemEvents.some(e => e?.sportsDayPartnerId === npc.id));
            const sharedFestival = Boolean(npc?.id && elemEvents.some(e => e?.festivalPartnerId === npc.id));
            const peerPool = [
                `그때 기억나? 시험 전날 밤새우다가 둘 다 졸았던 거. 하하!`,
                `우리 반 애들 요즘 다 뭐 하는지 알아? 나중에 한번 모이자, ${c}.`,
                ...(sharedSports ? [`어릴 때 초급학교 가을 운동회에서 같이 뛰던 거 생각난다, ${c}! 그때 정말 신났는데.`] : []),
                ...(sharedFestival ? [`초급학교 학예회 무대 같이 준비하던 때 기억나, ${c}? 지금 생각해도 웃음 나오네!`] : [])
            ];
            return byRank(v, {
                peer: pick(peerPool),
                senior: pick([`모르는 거 있으면 언제든 물어봐. 선배 좋다는 게 뭐냐.`, `너 요즘 학교에서 소문 좋더라, ${c}. 선배로서 뿌듯하다.`]),
                junior: pick([`${c} 덕분에 학교생활 적응 잘했어요. 언제 밥 한번 사 드릴게요!`, `선배 얘기 후배들 사이에서 유명해요. 저도 선배처럼 되고 싶어요.`]),
            });
        }
        case 'club':
            return byRank(v, {
                peer: pick(['동아리방 정리 당번 또 나야. 너도 좀 도와주라!', `요즘 동아리 실력 많이 늘었더라, ${c}. 나도 분발해야겠어.`]),
                senior: pick([`요즘 실력 많이 늘었더라, ${c}. 다음 대회 땐 네가 주전이다.`, '동아리방 정리 당번은 후배 몫인 거 알지? 하하, 농담이야.']),
                junior: pick([`선배, 다음 활동 때 저 좀 봐 주세요! 아직 많이 서툴러서요.`, `${c} 덕분에 동아리가 요즘 활기차요. 다들 그렇게 말해요!`]),
            });
        case 'temple':
            return pick(['사자님 덕분에 저희 가족이 평안합니다. 언제나 감사드려요.', '다음 예배 때도 꼭 와 주세요. 다들 사자님을 기다립니다.']);
        case 'military':
            return pick([`요즘 국경이 조용해서 다행입니다. ${p}님 같은 분이 계셔서 든든하지요.`, '다음 작전 때도 함께하게 되면 영광이겠습니다.']);
        default:
            return bySpeech(v, {
                casual: pick([`요즘 어떻게 지냈어, ${c}? 얼굴 보니까 좋다.`, '오랜만에 수다 떠니까 시간 가는 줄 모르겠네.']),
                polite: pick([`요즘 어떻게 지내셨어요? 여기서 이렇게 만나니 정말 반갑네요.`, '오랜만에 이야기 나누니 시간 가는 줄 모르겠어요.']),
                elder: pick(['젊을 때 많이 돌아다녀 보게. 다 피가 되고 살이 되네.', '자네 소식은 종종 듣고 있네. 장하구먼.']),
            });
    }
};

// ───────────── 기지 대화 ─────────────

/** 기지에서 인사했을 때의 대답 (관계·말투 반영) */
export const baseGreetReply = (char: Character, npc: any, v: RelationVoice): string => {
    const p = char.name;
    const c = v.call;
    if (isKin(v)) return kinLines(char, npc, v).base;
    switch (v.context) {
        case 'spouse':
            return `${c}, 오늘도 무사히 돌아와 줘서 고마워. 당신이랑 함께하는 이 기지가 제일 따뜻한 집이야.`;
        case 'lover':
            return `${c}! 얼굴 보니까 피로가 싹 풀린다. 오늘도 곁에 있어 줘서 고마워.`;
        case 'sibling':
            return `${c}, 별일 없지? 무리하지 말고 힘들면 언제든 말해.`;
        case 'rival':
            return `…${p}. 같은 기지에 있다고 친해진 건 아니야. 그래도 일은 제대로 해 둘게.`;
        case 'ex':
            return `아, ${p}… 같이 지내다 보니 이제 좀 덜 어색하네. 오늘도 수고했어.`;
        case 'school':
            return byRank(v, {
                peer: `${c}! 학교 다닐 때 같이 놀던 애랑 한 기지에서 일하게 될 줄 누가 알았겠어.`,
                senior: `${c}, 후배 기지에서 신세 지게 될 줄이야. 그래도 선배 체면은 지켜야지, 일은 확실히 할게.`,
                junior: `${c}! 학교 선배님 기지에서 일하게 되다니 영광이에요. 열심히 할게요!`,
            });
        case 'club':
            return byRank(v, {
                peer: `${c}, 여기서도 동아리 하는 기분이야. 오늘도 같이 힘내자!`,
                senior: `${c}, 동아리 때처럼 선배가 든든하게 받쳐 줄 테니 걱정 마.`,
                junior: `${c}, 여기서도 동아리 때처럼 많이 배울게요. 오늘도 힘내세요!`,
            });
        case 'temple':
            return `사자님, 기지 일은 제게 맡겨 주세요. 성전에서 뵙던 때처럼 늘 기도하고 있습니다.`;
        case 'military':
            return `충성! ${p}님, 기지 경계 이상 없습니다.`;
        case 'merc':
            return bySpeech(v, {
                casual: `어이 ${p}, 기지 생활도 나쁘지 않네. 용병 숙소보단 훨씬 낫다고.`,
                polite: `${p}님, 기지 일은 문제없습니다. 용병 시절보다 편하네요.`,
                elder: `허허, 자네 기지가 꽤 쓸 만하구먼.`,
            });
        default: {
            const aff = npc?.affection || 0;
            return bySpeech(v, {
                casual: aff >= 70 ? `야 ${p}! 마침 찾고 있었는데 잘 왔다. 이따 끝나고 한잔할까?` : `${c}, 오늘 컨디션 어때? 난 거뜬해.`,
                polite:
                    aff >= 70
                        ? `${p}님! 마침 생각하고 있었는데 잘 오셨어요. 오늘 기지 분위기가 아주 좋네요.`
                        : aff >= 30
                        ? `덕분에 거뜬합니다, ${p}님! 요즘 기지가 제 집처럼 편하네요.`
                        : `안녕하세요, ${p}님. 맡겨 주신 일은 차질 없이 진행하고 있습니다.`,
                elder: `왔는가, 자네. 이 늙은이도 아직 기지에서 한몫은 하고 있네.`,
            });
        }
    }
};
