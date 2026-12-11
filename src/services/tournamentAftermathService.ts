import { Character, Enemy, JobType, SimpleStudent, TournamentPostMatchData } from '../types';
import { resolveEntityRpgSprite } from './rpgSpriteManifest';

/**
 * 학교 토너먼트 경기 직후 장면 자료
 * - 패배했을 때 장면을 띄울 상대 정보
 * - 경기장으로 뛰어 내려온 친구·담임 선생님과 결과별 대사
 */

export type TournamentOutcome = NonNullable<TournamentPostMatchData['outcome']>;

export const buildTournamentDefeatPostMatch = (char: Character, enemy: Enemy | undefined, round: number): TournamentPostMatchData => {
    const e: any = enemy || {};
    return {
        tournamentType: 'school',
        outcome: 'defeat',
        tournamentName: char.schoolData?.currentTournament?.name || '학교 토너먼트',
        roundLabel: round === 2 ? '결승전' : `${round}강`,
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

type FriendMood = 'teacher' | 'rival' | 'close' | 'normal';

/** [외치는 말, 말을 걸었을 때 대사...] — {n}=부르는 이름, {o}=상대, {r}=라운드, {t}=대회 이름 */
const LINES: Record<TournamentOutcome, Record<FriendMood, string[][]>> = {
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

export interface AftermathFriend {
    key: string;
    name: string;
    title: string;
    spriteUrl: string;
    shout: string;
    lines: string[];
}

export const getOpponentAftermathLines = (outcome: TournamentOutcome) => OPPONENT_LINES[outcome];

/** 경기장으로 내려온 친구들: 호감도가 높은 순서로, 라이벌과 담임 선생님을 함께 부른다 */
export const buildAftermathFriends = (character: Character, data: TournamentPostMatchData): AftermathFriend[] => {
    const outcome: TournamentOutcome = data.outcome || 'win';
    const school = character.schoolData;
    const loc = character.currentLocation;
    const opponent = data.opponent.name.replace(/\[.*?\]/g, '').trim();
    const pools: Partial<Record<FriendMood, string[][]>> = {};
    const draw = (mood: FriendMood): string[] => {
        let pool = pools[mood];
        if (!pool || pool.length === 0) {
            pool = [...LINES[outcome][mood]].sort(() => Math.random() - 0.5);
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

    const byAffection = (school?.classmates || [])
        .filter(s => s && s.name !== opponent)
        .sort((a, b) => (b.affection || 0) - (a.affection || 0));
    const rival = byAffection.find(s => s.isRival || s.isEternalRival);
    const count = outcome === 'champion' ? 6 : outcome === 'win' ? 4 : 3;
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
    const friends = [...preferred, ...candidates.filter(s => !preferred.includes(s))].slice(0, count - (rival ? 1 : 0));
    const list = friends.map(s => {
        const close = (s.affection || 0) >= 50;
        return toFriend(s, close ? 'close' : 'normal', close ? '친한 친구' : '같은 반 친구');
    });
    if (rival) list.push(toFriend(rival, 'rival', '라이벌'));
    if (school?.homeroomTeacher) list.push(toFriend(school.homeroomTeacher, 'teacher', '담임 선생님'));
    return list;
};
