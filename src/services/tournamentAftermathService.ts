import { Character, Companion, Enemy, JobType, SimpleStudent, TournamentEntrant, TournamentPostMatchData } from '../types';
import { getRpgSpriteUrlByKey, resolveEntityRpgSprite } from './rpgSpriteManifest';
import { getStudentCompanions, stripEntrantName } from './tournamentBracketService';

/**
 * 토너먼트(학교 · 그랜드 아레나 · 초월 그랜드 아레나) 경기 직후 장면 자료
 * - 패배했을 때 장면을 띄울 상대 정보
 * - 경기장으로 뛰어 내려온 친구·담임 선생님·동료와 결과별 대사
 */

export type TournamentOutcome = NonNullable<TournamentPostMatchData['outcome']>;

/** 그랜드 아레나에서 졌을 때 */
export const buildArenaDefeatPostMatch = (char: Character, enemy: Enemy | undefined, round: number): TournamentPostMatchData => {
    const base = buildTournamentDefeatPostMatch(char, enemy, round);
    const e: any = enemy || {};
    return {
        ...base,
        tournamentType: 'arena',
        tournamentName: '그랜드 아레나',
        opponent: { ...base.opponent, name: e.name || '상대 용병', job: e.job || JobType.MERCENARY, mercenaryRank: e.mercenaryRank }
    };
};

/** 초월 그랜드 아레나: 상대 다섯 중 챔피언이 이야기 상대가 된다 */
export const buildTranscendentPostMatch = (char: Character, enemies: Enemy[] | undefined, round: number, outcome: TournamentOutcome): TournamentPostMatchData => {
    const champion = (enemies || []).find(e => /^\[(초월 아레나|디펜딩 챔피언)/.test(e.name || '')) || (enemies || [])[0];
    const base = buildTournamentDefeatPostMatch(char, champion, round);
    return {
        ...base,
        tournamentType: 'transcendent',
        outcome,
        tournamentName: '초월 그랜드 아레나',
        opponent: { ...base.opponent, name: champion?.name || '만신전 챔피언', job: (champion as any)?.job || JobType.MERCENARY }
    };
};

export const buildTournamentDefeatPostMatch = (char: Character, enemy: Enemy | undefined, round: number): TournamentPostMatchData => {
    const e: any = enemy || {};
    return {
        tournamentType: 'school',
        outcome: 'defeat',
        tournamentName: char.schoolData?.currentTournament?.name || '학교 토너먼트',
        roundLabel: round <= 2 ? '결승전' : `${round}강`,
        opponent: {
            id: e.id || `opponent_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            name: e.name || char.schoolData?.currentTournament?.opponentName || '상대 선수',
            level: e.level || 10,
            gender: e.gender,
            race: e.race || '인간',
            nation: e.nation || char.currentLocation?.nation || char.nation || '대한민국',
            stats: e.stats,
            shinryokuType: e.shinryokuType || '무속성',
            combatStyle: e.combatStyle,
            job: e.job || JobType.STUDENT,
            visualUrl: e.visualUrl,
            description: e.description
        }
    };
};

/** 이름 부르기: 한글 이름은 받침에 따라 아/야, 그 밖에는 이름 그대로 */
const callName = (full: string): string => {
    const name = full.trim();
    const last = name.charCodeAt(name.length - 1);
    if (!(last >= 0xac00 && last <= 0xd7a3)) return name;
    const given = /^[가-힣]{3}$/.test(name) ? name.slice(1) : name;
    return `${given}${(last - 0xac00) % 28 ? '아' : '야'}`;
};

type FriendMood = 'teacher' | 'rival' | 'close' | 'normal' | 'comrade' | 'host';

/** [외치는 말, 말을 걸었을 때 대사...] — {n}=부르는 이름, {o}=상대, {r}=라운드, {t}=대회 이름 */
const LINES: Record<TournamentOutcome, Partial<Record<FriendMood, string[][]>>> = {
    win: {
        teacher: [
            ['잘했다!', '{r} 승리, 축하한다. 마지막 순간의 판단이 특히 좋았어.', '들뜨지 말고 다음 경기 전까지 몸부터 풀어 두거라.'],
            ['훌륭했다!', '연습한 게 그대로 나오더구나. 선생님도 손에 땀을 쥐고 봤다.', '다음 상대는 더 강할 거다. 그래도 너라면 할 수 있어.']
        ],
        rival: [
            ['흥, 겨우 이겼네.', '이 정도에서 떨어지면 재미없지. 널 쓰러뜨리는 건 나니까.', '다음 경기에서도 지지 마. 부탁이 아니라 경고야.'],
            ['아직 멀었어.', '빈틈이 세 번이나 있었어. 내가 상대였으면 끝났을걸.', '…그래도 마지막 공격은 인정해 줄게.']
        ],
        close: [
            ['{n}! 최고야!', '나 목 쉰 거 봐! 네 이름 얼마나 불렀는지 알아?', '이 기세면 우승도 꿈이 아니야. 끝까지 응원석 맨 앞에 있을게!'],
            ['이길 줄 알았어!', '솔직히 중간에 조금 무서웠는데, 네 눈빛 보니까 안심이 되더라.', '경기 끝나면 맛있는 거 먹으러 가자. 오늘은 내가 살게!'],
            ['해냈다!!', '{o} 선수 엄청 세다고 소문났었는데, 네가 이겨 버렸어!', '다음 경기 때 응원 구호 새로 만들어 올게!']
        ],
        normal: [
            ['와, 이겼다!', '방금 경기 진짜 멋있었어! 우리 반 애들 다 일어나서 소리 질렀다니까.'],
            ['{r} 통과!', '너 원래 이렇게 강했어? 다음에 나한테도 좀 가르쳐 줘!'],
            ['우리 반 자랑!', '옆 반 애들이 부러워서 난리야. 다음 경기도 꼭 이겨 줘!'],
            ['대단해!', '마지막에 어떻게 움직인 거야? 눈으로 못 따라갔어!']
        ]
    },
    champion: {
        teacher: [
            ['자랑스럽구나!', '{t} 우승이라니… 네가 흘린 땀을 선생님은 다 알고 있다.', '오늘은 마음껏 기뻐하거라. 넌 그럴 자격이 있어.'],
            ['우승이다!', '교무실 선생님들이 전부 네 얘기뿐이야. 담임으로서 어깨가 으쓱하구나.', '이 순간을 오래 기억해 두렴. 앞으로 힘들 때 큰 힘이 될 거다.']
        ],
        rival: [
            ['…축하한다.', '분하지만 오늘의 주인공은 너야. 그 자리, 잠깐 맡겨 두는 거다.', '언제든 다시 붙자. 그때까지 정상에서 내려오지 마.'],
            ['쳇, 멋있잖아.', '네가 우승해 버리면 널 이기는 사람이 최강이란 뜻이잖아?', '목표가 확실해져서 좋네. 기다려.']
        ],
        close: [
            ['우승이야, 우승!!', '나 지금 우는 거 아니야… 아니, 맞아. 너무 기뻐서 그래!', '네가 밤늦게까지 연습하던 거 생각나서… 정말, 정말 축하해!'],
            ['챔피언!!', '{n}, 네가 해냈어! 우리 학교 역사에 네 이름이 남는 거야!', '오늘 축하 파티는 내가 준비할게. 넌 몸만 와!'],
            ['꿈 아니지?!', '결승에서 {o} 선수를 쓰러뜨리는 순간 심장이 멎는 줄 알았어!', '나중에 유명해져도 나 모른 척하기 없기다?']
        ],
        normal: [
            ['우승 축하해!', '우리 반에서 {t} 우승자가 나오다니! 나 평생 자랑할 거야!'],
            ['사인해 줘!', '농담 아니야, 여기 공책에 사인 좀! 나중에 보물이 될 것 같아.'],
            ['챔피언이다!', '응원석이 무너지는 줄 알았어. 다들 네 이름만 외쳤다니까!'],
            ['진짜 최고!', '오늘 경기 보고 나도 다시 수련하기로 마음먹었어. 고마워!'],
            ['헹가래 최고!', '너 생각보다 무겁더라? 그래도 우승자는 하늘을 날아야지!'],
            ['믿고 있었어!', '첫 경기부터 하나도 안 빼놓고 다 봤어. 오늘이 제일 멋있었어!']
        ]
    },
    defeat: {
        teacher: [
            ['고생했다.', '{r}까지 온 것만으로도 대단한 일이다. 고개 들거라.', '오늘 진 이유를 찾으면 그게 네 힘이 된다. 같이 돌아보자꾸나.'],
            ['다친 데는 없니?', '승패보다 네 몸이 먼저다. 보건실부터 들르거라.', '끝까지 포기하지 않는 모습, 선생님은 똑똑히 봤다.']
        ],
        rival: [
            ['뭐 하는 거야!', '네가 이런 데서 지면 내가 곤란하다고. 널 이길 사람은 나야.', '…얼른 일어나. 다음 수련, 내가 상대해 줄 테니까.'],
            ['고개 들어.', '졌다고 풀 죽은 얼굴은 안 어울려. 분하면 더 강해지면 되잖아.']
        ],
        close: [
            ['괜찮아?!', '많이 아팠지… 그래도 나는 오늘 네가 제일 멋있었어. 진심이야.', '기분 전환하러 가자. 이럴 때 쓰라고 친구가 있는 거잖아.'],
            ['수고했어…', '조금만 더 하면 이길 수 있었는데, 나까지 분해서 눈물이 나.', '다음엔 꼭 이기자. 연습 상대는 언제든지 해 줄게!'],
            ['{n}!', '울고 싶으면 울어도 돼. 여기 있는 우리는 전부 네 편이야.', '그리고 {o} 선수도 너한테 꽤 고전했어. 다들 봤다고!']
        ],
        normal: [
            ['아깝다!', '정말 한 끗 차이였어. 다음에 만나면 네가 이길 거야.'],
            ['멋진 경기였어!', '졌지만 박수가 안 끊기는 거 들려? 다들 너 응원하고 있어.'],
            ['기운 내!', '{r}까지 간 게 어디야. 난 네가 정말 대단하다고 생각해.'],
            ['고생 많았어.', '매점에서 네가 좋아하는 거 사 둘게. 쉬다가 와.']
        ]
    }
};

/** 그랜드 아레나: 동료와 아레나 진행자 */
const ARENA_LINES: Record<TournamentOutcome, Partial<Record<FriendMood, string[][]>>> = {
    win: {
        host: [['{r} 승자 결정!', '훌륭한 경기였습니다! 관중석의 함성이 들리십니까? 모두 당신의 이름을 부르고 있습니다.', '다음 라운드 대진은 접수처의 대진표에서 확인해 주십시오.']],
        comrade: [
            ['역시!', '이길 줄 알고 있었어요. 그래도 눈을 떼지는 못하겠더라고요.', '다음 상대도 만만치 않을 거예요. 숨부터 고르고 가요.'],
            ['{r} 돌파!', '{o} 선수의 공격을 그렇게 받아넘기다니, 보고도 믿기지 않았어요.'],
            ['멋졌어요!', '옆자리 관중이 당신이 누구냐고 묻길래, 우리 대장이라고 크게 말해 줬어요!'],
            ['한 걸음 더!', '장비는 제가 손봐 둘게요. 다음 경기만 생각하세요.'],
            ['완벽했어요.', '상대의 호흡을 읽고 있던 거죠? 저도 많이 배웠어요.'],
            ['다친 곳은요?', '이겨서 기쁘지만 무리하면 안 돼요. 상처부터 봐 줄게요.']
        ]
    },
    champion: {
        host: [['챔피언 탄생!', '올해 그랜드 아레나의 정상! 전 세계 용병 예순네 명의 꼭대기에 선 사람은 바로 당신입니다!', '이 이름은 아레나의 벽에 새겨져 오래도록 남을 것입니다.']],
        comrade: [
            ['챔피언!!', '해냈어요! 전 세계에서 제일 강한 용병이 바로 우리 곁에 있다니!', '오늘 밤은 길드 전체가 잔치예요. 주인공이 빠지면 안 돼요!'],
            ['믿고 있었어요!', '여기까지 함께 걸어온 길이 떠올라서… 조금 눈물이 나네요.'],
            ['세계 최강이다!', '결승의 마지막 일격, 평생 잊지 못할 거예요. 함께 싸워 온 게 자랑스러워요.'],
            ['우리 대장 최고!', '이제 어느 도시를 가도 다들 알아보겠는데요? 사인 연습부터 해야겠어요!'],
            ['정상이에요!', '관중이 전부 일어섰어요. 저 함성, 전부 당신 거예요.'],
            ['축하해요!', '이 순간을 곁에서 볼 수 있어서 다행이에요. 정말 고생 많았어요.']
        ]
    },
    defeat: {
        host: [['{r}, 아쉽습니다.', '패배했지만 관중은 당신에게 박수를 보내고 있습니다. 부끄러울 것 없는 경기였습니다.', '아레나의 문은 내년 12월에 다시 열립니다. 기다리고 있겠습니다.']],
        comrade: [
            ['괜찮아요?!', '어깨 빌려 줄게요. 천천히 일어나요.', '오늘 졌다고 당신이 약한 건 아니에요. 곁에서 본 제가 제일 잘 알아요.'],
            ['수고했어요.', '세계 무대에서 이만큼 싸운 거예요. 저는 자랑스러워요.'],
            ['다음이 있어요.', '{o} 선수의 움직임은 제가 다 적어 뒀어요. 돌아가서 같이 연구해요.'],
            ['고개 들어요.', '지는 날도 있는 거죠. 따뜻한 것부터 먹으러 가요.']
        ]
    }
};

/** 초월 그랜드 아레나: 동료와 만신전 대심판관 */
const TRANSCENDENT_LINES: Record<TournamentOutcome, Partial<Record<FriendMood, string[][]>>> = {
    win: {
        host: [['승자를 선언한다.', '만신전의 별들이 그대의 승리를 지켜보았노라. {r}의 승자는 그대다.', '숨을 고르라. 다음 상대 또한 인간의 한계를 넘어선 자일 터이니.']],
        comrade: [
            ['해냈어요!', '우리 힘으로 저 다섯을 쓰러뜨리다니… 신들도 자리에서 일어나 보고 있었어요!', '다음 경기까지 시간이 조금 있어요. 상처부터 돌봐요.'],
            ['믿기지 않아요!', '{o}의 신력이 하늘을 가르는데도 앞에 서 줘서, 저도 물러서지 않을 수 있었어요.'],
            ['{r} 돌파!', '처음 만났을 때만 해도 이런 곳에 함께 서게 될 줄은 몰랐어요.'],
            ['계속 가요!', '관중석의 신들이 우리 이름을 묻고 다녀요. 어깨가 으쓱하던데요?'],
            ['멋졌어요!', '마지막 순간에 별이 쏟아지는 것 같았어요. 눈을 뗄 수가 없었어요.']
        ]
    },
    champion: {
        host: [['새로운 패자여!', '만신전의 모든 별이 그대에게 고개를 숙인다. 이번 시즌의 정점은 그대다.', '그대의 힘은 분신으로 새겨져 다음 시즌 결승을 지킬 것이다. 스스로를 넘어설 준비를 하라.']],
        comrade: [
            ['정상이에요!!', '신들의 투기장에서 우승이라니! 이걸 누가 믿어 주겠어요?', '그래도 우리는 봤어요. 처음부터 끝까지, 전부 다요.'],
            ['만신전의 패자!', '예전에 함께 걷던 흙길이 생각나네요. 우리, 정말 멀리까지 왔어요.'],
            ['최고예요!', '신들이 박수를 치는 광경은 평생 다시 못 볼 줄 알았어요. 고마워요, 여기까지 데려와 줘서.'],
            ['우리 대장이에요!', '옆자리 신께 자랑하고 왔어요. 저 사람이 우리 대장이라고요!'],
            ['축하해요!', '하늘의 별이 전부 당신을 비추는 것 같아요. 오늘만큼은 마음껏 기뻐해요.'],
            ['꿈만 같아요…', '다음 시즌에는 오늘의 당신과 싸워야 한다던데, 그것도 이겨 버릴 거죠?']
        ]
    },
    defeat: {
        host: [['여기까지로다.', '{r}에서 그대의 걸음이 멈추었으나, 만신전은 그 투지를 기억할 것이다.', '달이 바뀌면 문은 다시 열린다. 더 높은 곳에서 기다리겠노라.']],
        comrade: [
            ['정신이 들어요?!', '다행이다… 움직이지 말고 잠깐만 기대 있어요.', '신들의 무대에서 이만큼 버틴 사람이 또 어디 있겠어요.'],
            ['괜찮아요.', '우리 모두 끝까지 물러서지 않았잖아요. 그걸로 충분해요.'],
            ['돌아가요, 같이.', '{o}의 싸움법은 직접 부딪혀 봐서 알겠어요. 다음 달에는 다를 거예요.'],
            ['고개 들어요.', '관중석의 신들도 박수를 멈추지 않고 있어요. 들리죠?']
        ]
    }
};

const TRANSCENDENT_OPPONENT_LINES: Record<TournamentOutcome, { shout: string; greet: string }> = {
    win: { shout: '이럴 수가…', greet: '우리 다섯이 힘을 합쳤는데도 닿지 않다니. 그대들, 정말 인간이 맞나?' },
    champion: { shout: '만신전의 패자여.', greet: '졌다. 한 점의 변명도 떠오르지 않는군. 이 자리의 주인은 그대다.' },
    defeat: { shout: '훌륭했다.', greet: '우리 다섯을 이토록 몰아붙인 자들은 오랜만이었다. 일어설 수 있겠나?' }
};

/** 초월자들의 마지막 말. 호감도나 인연 목록에는 영향을 주지 않는다 */
export const TRANSCENDENT_QUOTES = {
    beaten: [
        '그대가 어디까지 오를지 지켜보겠다. 우리의 패배가 부끄럽지 않도록 끝까지 이겨라.',
        '고향에 돌아가면 오늘 일을 노래로 남기겠다. 진 쪽의 노래지만 나쁘지 않군.',
        '다음 시즌에 다시 만나자. 그때는 우리도 지금보다 높은 곳에 서 있을 것이다.'
    ],
    winner: [
        '그대의 검에는 아직 다 드러내지 않은 힘이 있더군. 다음 시즌에 그것을 보여 다오.',
        '오늘 이겼다고 자만하지 않겠다. 그대가 다시 오면 처음부터 전력으로 맞이하지.',
        '우리 동료들도 그대의 이름을 묻더군. 강한 자는 기억되는 법이다.'
    ]
};

const ARENA_OPPONENT_LINES: Record<TournamentOutcome, { shout: string; greet: string }> = {
    win: { shout: '내가 지다니…', greet: '…대단하군. 이 바닥에서 오래 굴렀지만 이렇게 밀린 건 오랜만이야. 할 말이 있나?' },
    champion: { shout: '졌다, 챔피언.', greet: '결승까지 올라와서 무릎을 꿇는군. 그래도 상대가 당신이라 납득이 가.' },
    defeat: { shout: '좋은 싸움이었다.', greet: '일어설 수 있겠나? 솔직히 몇 번은 내가 질 거라 생각했어.' }
};

/** 원래 아는 사이인 상대(동료·라이벌·반 친구)와의 대화: [외치는 말, 첫마디, 마무리 말] */
const KNOWN_OPPONENT_LINES: Record<'companion' | 'rival' | 'classmate' | 'clone', Record<'beaten' | 'winner', Array<[string, string, string]>>> = {
    companion: {
        beaten: [
            ['역시 강해!', '하아… 졌다. 매일 곁에서 봐 왔는데도 막을 수가 없네.', '그래도 전력으로 부딪쳐 볼 수 있어서 좋았어. 이제부턴 내 몫까지 응원할게!'],
            ['완전히 졌어!', '봐주지 않고 싸워 줘서 고마워. 그게 제일 기뻐.', '내일부턴 다시 같은 편이지? 오늘 배운 거, 다음 모험에서 써먹을게.']
        ],
        winner: [
            ['내가 이겼어?', '미안, 손은 못 빼겠더라. 너도 그걸 바랐을 테니까.', '네 몫까지 올라가서 꼭 우승하고 올게. 지켜봐 줘!'],
            ['좋은 승부였어!', '아직도 손이 떨려. 너랑 이렇게 진심으로 싸운 건 처음이잖아.', '오늘은 내가 이겼지만, 우리 중에 누가 올라가도 자랑스러운 건 똑같아.']
        ]
    },
    rival: {
        beaten: [
            ['…젠장!', '이 큰 무대에서 또 너한테 지다니.', '이번 대회는 네 거야. 하지만 다음 대회는 내 거다. 똑똑히 기억해 둬.']
        ],
        winner: [
            ['봤냐!', '드디어 이겼다. 이 순간을 얼마나 기다렸는지 알아?', '…그런데 이걸로 끝내지 마. 다시 일어나서 덤벼. 넌 그런 녀석이잖아.']
        ]
    },
    clone: {
        beaten: [
            ['…강해졌구나.', '나는 지난번 이 자리에 섰던 너다. 그런데 너는 이미 그때의 네가 아니군.', '이제 편히 사라질 수 있겠어. 다음 시즌에는 오늘의 네가 이 자리를 지킬 테니.']
        ],
        winner: [
            ['멈춰 있었나?', '나는 지난번 이 자리에 섰던 너다. 과거의 자신에게 진 기분은 어떻지?', '실망하지 마라. 나를 넘는 순간, 너는 분명 더 강해져 있을 것이다.']
        ]
    },
    classmate: {
        beaten: [
            ['졌다, 졌어!', '너 진짜 강하구나. 같은 반인데 이렇게 차이가 날 줄은 몰랐어.', '이왕 이렇게 된 거 우리 반 대표로 우승까지 해 줘!']
        ],
        winner: [
            ['이, 이겼다!', '나도 믿기지가 않아. 네가 상대라서 엄청 긴장했거든.', '네가 여기서 지기엔 아까운 실력인 거 다 알아. 다음에 꼭 다시 하자.']
        ]
    }
};

/** 아는 상대가 건네는 말. 처음 보는 상대라면 undefined */
export const pickKnownOpponentLines = (entrant: TournamentEntrant | undefined, outcome: TournamentOutcome) => {
    if (!entrant || entrant.kind === 'other' || entrant.kind === 'player') return undefined;
    const pool = KNOWN_OPPONENT_LINES[entrant.kind][outcome === 'defeat' ? 'winner' : 'beaten'];
    const [shout, greet, closing] = pool[Math.floor(Math.random() * pool.length)];
    return { shout, greet, closing };
};

const OPPONENT_LINES: Record<TournamentOutcome, { shout: string; greet: string }> = {
    win: { shout: '…졌다.', greet: '…하아, 하아. 설마 제가 질 줄이야. 저한테 무슨 할 말이라도 있습니까?' },
    champion: { shout: '완패입니다.', greet: '결승까지 와서 지다니… 그래도 우승자가 직접 찾아와 주는군요.' },
    defeat: { shout: '좋은 승부였어요.', greet: '일어설 수 있겠어요? 마지막까지 방심할 수 없는 경기였습니다.' }
};

/** 플레이어를 이긴 상대가 건네는 말 (호감 / 비호감) */
export const WINNER_QUOTES = {
    positive: [
        '당신과 겨룬 덕분에 저도 한 단계 성장한 기분입니다. 다음에 꼭 다시 붙어요.',
        '몇 번이나 질 뻔했습니다. 당신 몫까지 최선을 다할게요.',
        '제가 이겼지만 배운 건 제 쪽이 더 많네요. 좋은 승부였습니다.'
    ],
    negative: [
        '이게 실력 차이라는 겁니다. 더 연습하고 오세요.',
        '솔직히 조금 실망했어요. 소문만큼은 아니더군요.',
        '이만 가 봐야 해서요. 패자와 길게 나눌 말은 없습니다.'
    ]
};

/** 그랜드 아레나 상대(용병)의 말: 내가 이겼을 때 / 졌을 때 */
export const ARENA_QUOTES = {
    beaten: {
        positive: [
            '네 싸움에는 군더더기가 없더군. 언젠가 같은 의뢰에서 등을 맡기고 싶다.',
            '오랜만에 피가 끓었다. 이름을 기억해 두지. 술은 다음에 내가 사겠네.',
            '깨끗하게 졌어. 나 대신 끝까지 올라가 줘. 그래야 내 체면도 서지.'
        ],
        negative: [
            '동정은 필요 없어. 다음에 전장에서 만나면 이렇게 끝나지 않을 거다.',
            '운이 좋았군. 오늘 일은 반드시 갚아 주지.',
            '저리 가. 진 날에는 아무하고도 말하고 싶지 않아.'
        ]
    },
    winner: {
        positive: [
            '네가 흘린 땀은 관중 모두가 봤어. 다음 대회에서 다시 겨루자.',
            '솔직히 등골이 서늘했다. 조금만 더 다듬으면 무서운 용병이 되겠어.',
            '좋은 상대를 만나서 즐거웠네. 네 몫까지 올라가 보지.'
        ],
        negative: [
            '여기는 세계 무대야. 그 정도 각오로 올 곳이 아니지.',
            '시간만 끌었군. 돌아가서 기본부터 다시 익혀라.',
            '더 할 말은 없다. 다음 상대가 기다리고 있어서.'
        ]
    }
};

export interface AftermathFriend {
    key: string;
    name: string;
    title: string;
    spriteUrl: string;
    shout: string;
    lines: string[];
}

export const getOpponentAftermathLines = (data: TournamentPostMatchData) =>
    (data.tournamentType === 'transcendent' ? TRANSCENDENT_OPPONENT_LINES : data.tournamentType === 'arena' ? ARENA_OPPONENT_LINES : OPPONENT_LINES)[data.outcome || 'win'];

/** 경기장으로 내려온 친구들: 호감도가 높은 순서로, 라이벌과 담임 선생님을 함께 부른다 */
export const buildAftermathFriends = (character: Character, data: TournamentPostMatchData): AftermathFriend[] => {
    const outcome: TournamentOutcome = data.outcome || 'win';
    const school = character.schoolData;
    const loc = character.currentLocation;
    const opponent = stripEntrantName(data.opponent.name);
    const isTranscendent = data.tournamentType === 'transcendent';
    const isArena = data.tournamentType !== 'school';
    const pools: Partial<Record<FriendMood, string[][]>> = {};
    const draw = (mood: FriendMood): string[] => {
        let pool = pools[mood];
        if (!pool || pool.length === 0) {
            const source: Partial<Record<FriendMood, string[][]>> = isTranscendent ? TRANSCENDENT_LINES[outcome] : isArena || mood === 'comrade' ? ARENA_LINES[outcome] : LINES[outcome];
            pool = [...(source[mood] || [])].sort(() => Math.random() - 0.5);
            pools[mood] = pool;
        }
        return (pool.pop() || []).map(s =>
            s
                .replace(/\{n\}/g, callName(character.name || '친구'))
                .replace(/\{o\}/g, opponent)
                .replace(/\{r\}/g, data.roundLabel)
                .replace(/\{t\}/g, data.tournamentName)
        );
    };
    // 교정 캔버스와 같은 방식으로 골라 같은 모습으로 보이게 한다
    const spriteOf = (s: SimpleStudent) => resolveEntityRpgSprite({ id: s.id, name: s.name, gender: s.gender }, loc?.region, loc?.nation).url;
    const toFriend = (s: SimpleStudent, mood: FriendMood, title: string): AftermathFriend => {
        const [shout, ...lines] = draw(mood);
        return {
            key: s.id,
            name: s.name,
            title,
            spriteUrl: spriteOf(s),
            shout,
            lines
        };
    };

    const count = outcome === 'champion' ? 6 : outcome === 'win' ? 4 : 3;
    const toComrade = (c: Companion, mood: FriendMood): AftermathFriend => {
        const [shout, ...lines] = draw(mood);
        return { key: c.id, name: c.name, title: '동료', spriteUrl: resolveEntityRpgSprite(c as any, loc?.region, loc?.nation).url, shout, lines };
    };
    const byBond = (a: Companion, b: Companion) => (b.affection || 0) - (a.affection || 0);

    if (isArena) {
        const party = [...(character.companions || [])].filter(c => c && !c.isMonster && !c.isDead).sort(byBond);
        const [shout, ...lines] = draw('host');
        const hostName = isTranscendent ? '만신전 대심판관' : '아레나 진행자';
        const host: AftermathFriend = {
            key: 'arena_host',
            name: hostName,
            title: data.tournamentName,
            spriteUrl: isTranscendent
                ? getRpgSpriteUrlByKey('shingye_female')
                : resolveEntityRpgSprite({ id: 'arena_host', name: hostName, gender: 'male' }, loc?.region, loc?.nation).url,
            shout,
            lines
        };
        return [...party.slice(0, count).map(c => toComrade(c, 'comrade')), host];
    }

    // 동료가 된 학생도 친구로 함께 달려온다 (학교 친구라 말투는 친한 친구와 같다)
    const mates = getStudentCompanions(character).filter(c => c.name !== opponent).sort(byBond).slice(0, Math.ceil(count / 2));
    const mateNames = new Set(getStudentCompanions(character).map(c => c.name));
    const byAffection = (school?.classmates || [])
        .filter(s => s && !s.isDead && !s.isPurged && s.name !== opponent && !mateNames.has(s.name))
        .sort((a, b) => (b.affection || 0) - (a.affection || 0));
    const rival = byAffection.find(s => s.isRival || s.isEternalRival);
    const candidates = byAffection.filter(s => s !== rival && (s.affection || 0) >= 0);
    // 친한 친구는 모두 부르고, 나머지 자리는 생김새가 겹치지 않는 반 친구부터 채운다
    const looks = new Set<string>();
    if (rival) looks.add(spriteOf(rival));
    if (school?.homeroomTeacher) looks.add(spriteOf(school.homeroomTeacher));
    const preferred = candidates.filter(s => {
        const url = spriteOf(s);
        const ok = (s.affection || 0) >= 50 || !looks.has(url);
        looks.add(url);
        return ok;
    });
    const friends = [...preferred, ...candidates.filter(s => !preferred.includes(s))].slice(0, Math.max(0, count - mates.length - (rival ? 1 : 0)));
    const list = mates.map(c => toComrade(c, 'close'));
    friends.forEach(s => {
        const close = (s.affection || 0) >= 50;
        list.push(toFriend(s, close ? 'close' : 'normal', close ? '친한 친구' : '같은 반 친구'));
    });
    if (rival) list.push(toFriend(rival, 'rival', '라이벌'));
    if (school?.homeroomTeacher) list.push(toFriend(school.homeroomTeacher, 'teacher', '담임 선생님'));
    return list;
};
