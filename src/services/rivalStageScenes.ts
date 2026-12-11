/**
 * 영원의 라이벌 장면: 각성 · 소문(선행·악행과 성장) · 결투 직전의 대치.
 * 이미 정해진 일지·라이벌 정보를 장면으로 보여 주기만 하고 수치는 건드리지 않는다.
 */
import { Character, SimpleStudent } from '../types';
import type { EventSceneScript } from './choiceEventScenes';
import { stageKit, StageLine } from './lifeMomentStageScenes';

const { pick, person, extra, script } = stageKit;

export type RivalLogMemory = { rivalMonth?: string };

export const findEternalRival = (char: Character): SimpleStudent | undefined =>
    [...(char.socialNetwork || []), ...(char.schoolData?.classmates || [])].find(n => n && n.isEternalRival && !n.isPurged && !n.isDead);

/** 결사대원은 국적이 따로 없으므로 라이벌의 국적을 붙여 어디서나 같은 모습으로 나오게 한다 */
const partyOf = (rival: SimpleStudent) => (rival.rivalData?.partyMembers || []).filter(Boolean).map(m => ({ ...m, nation: rival.nation }));

const levelCard = (char: Character, rival: SimpleStudent) => ({
    title: '두 사람의 실력',
    rows: [
        { label: rival.name, value: `Lv.${rival.level.toLocaleString()}` },
        { label: char.name, value: `Lv.${char.level.toLocaleString()}` }
    ]
});

/** 일반 라이벌이 단 한 명의 숙적으로 각성하는 순간 */
export const buildRivalAwakeningScene = (char: Character, rival: SimpleStudent): EventSceneScript => {
    const party = partyOf(rival).slice(0, 2);
    const lines: StageLine[] = [
        { speaker: 'narrator', text: '해 질 녘 성벽 위. 누군가 이쪽을 등지고 서 있다.' },
        { speaker: 'r', text: pick([`${char.name}. 네게 진 그날부터 하루도 편히 잔 적이 없다.`, `기다렸다, ${char.name}. 오늘은 할 말이 있어서 왔다.`]) },
        { speaker: 'narrator', text: `${rival.name}의 발밑에서 바람이 휘몰아친다. 예전과는 전혀 다른 기백이다.`, fx: 'transform' },
        { speaker: 'r', text: pick(['이제 다른 상대는 필요 없다. 내가 넘을 벽은 너 하나뿐이야.', '세상 모두가 널 인정해도, 나만은 끝까지 네 앞을 막겠다.']) }
    ];
    if (party[0]) lines.push({ speaker: 'p0', text: pick(['우리 결사대가 그 길에 함께한다.', '대장의 싸움은 곧 우리의 싸움이지.']), fx: 'march' });
    lines.push({ speaker: 'player', text: pick(['좋아. 얼마든지 받아 주지.', '…도망칠 생각은 없어. 언제든 와.']) });
    lines.push({ speaker: 'narrator', text: `${rival.name}이(가) 단 한 명뿐인 '영원의 라이벌'이 되었다.`, fx: 'march', card: levelCard(char, rival) });
    return script('rival_awaken', '🔥', `운명의 숙적 — ${rival.name}`, [person('r', rival), ...party.map((p, i) => person(`p${i}`, p))], lines, {
        backdrop: 'mil_wall',
        glowKey: 'r'
    });
};

/** 라이벌의 최근 행적을 현장 장면으로 */
export const buildRivalRumorScene = (char: Character, rival: SimpleStudent, rumor: string): EventSceneScript => {
    const good = rumor.includes('선한 영향력');
    const party = partyOf(rival).slice(0, 1);
    const story = rumor.replace(/^\[소문\]\s*/, '').replace(/\s*\([^()]*현재:[^()]*\)\s*$/, '').replace(/^영원의 라이벌\s*/, '');
    const witness = good ? extra('w', '마을 주민', 'female') : extra('w', '겁에 질린 상인', 'male');
    const lines: StageLine[] = [
        { speaker: 'narrator', text: story, fx: good ? undefined : 'shadow' },
        good
            ? { speaker: 'w', text: pick(['덕분에 살았어요! 이 은혜를 어떻게 갚죠?', '저분이 아니었으면 마을이 사라졌을 거예요!']), fx: 'cheer' }
            : { speaker: 'w', text: pick(['제, 제발 물건만은…! 살려 주십시오!', '저 사람이 왔다! 다들 문을 걸어 잠가!']) },
        {
            speaker: 'r',
            text: good
                ? pick([`인사는 됐다. 대신 ${char.name}에게 전해라. 나는 이만큼 앞서 있다고.`, '착각하지 마. 강해지려고 싸웠을 뿐이다.'])
                : pick([`${char.name}에게 전해라. 날 막고 싶으면 직접 오라고.`, '약한 게 죄다. 원망하려거든 나를 못 막은 녀석을 원망해.'])
        }
    ];
    if (party[0]) lines.push({ speaker: 'p0', text: good ? '대장, 다음 마을에서도 소식이 왔습니다.' : '대장, 경비대가 옵니다. 슬슬 뜨시죠.' });
    lines.push({ speaker: 'narrator', text: `이 소식이 ${char.name}의 귀에도 들어왔다.`, card: levelCard(char, rival) });
    lines.push({ speaker: 'player', text: good ? pick(['…제법인데. 나도 가만있을 수 없지.', '역시 너답네.']) : pick(['더는 두고 볼 수 없겠어.', '…선을 넘었군.']) });
    return script('rival_rumor', good ? '🌟' : '🌑', `라이벌 소식 — ${rival.name}`, [person('r', rival), ...party.map((p, i) => person(`p${i}`, p)), witness], lines, {
        backdrop: good ? 'mil_village' : 'merc_alley'
    });
};

/** 결투 직전: 결사대를 이끌고 마주 선다 */
export const buildRivalDuelScene = (char: Character, rival: SimpleStudent, city: string): EventSceneScript => {
    const party = partyOf(rival).slice(0, 2);
    const ally = (char.companions || []).find(c => c && !c.isMonster && !c.isDead);
    const duels = rival.rivalData?.totalDuelsCount || 0;
    const lines: StageLine[] = [
        { speaker: 'narrator', text: `${city}의 광장. 사람들이 물러서며 넓은 자리가 생긴다.`, fx: 'march' },
        { speaker: 'r', text: duels > 1 ? pick([`벌써 ${duels}번째군. 오늘은 다를 거다.`, '또 만났군. 지난번과 같을 거라 생각하지 마라.']) : pick([`드디어 마주 섰군, ${char.name}.`, '이날만 기다렸다. 전력으로 와라.']) }
    ];
    party.forEach((p, i) => lines.push({ speaker: `p${i}`, text: pick(i === 0 ? ['결사대, 전투 준비!', '대장, 뒤는 맡겨 주십시오.'] : ['이번엔 우리가 이긴다.', '봐주지 않을 거야.']) }));
    if (ally) lines.push({ speaker: 'narrator', text: `${ally.name}이(가) ${char.name}의 곁에서 무기를 고쳐 쥔다.` });
    lines.push({ speaker: 'player', text: pick(['말은 됐어. 시작하자.', '좋아, 결판을 내자!']), fx: 'march' });
    return script('rival_duel', '⚔️', `숙명의 결투 — ${rival.name}`, [person('r', rival), ...party.map((p, i) => person(`p${i}`, p))], lines, { backdrop: 'mil_plaza' });
};

const monthIndex = (ym?: string) => {
    const [y, m] = (ym || '').split('-').map(Number);
    return y * 12 + m;
};
/** 소문 장면은 이만큼(달) 지나야 다시 보여 준다. 일지에는 매달 그대로 남는다 */
const RUMOR_GAP = 3;

/** 일지에 새로 올라온 줄에서 라이벌 장면을 찾는다 */
export const buildRivalLogScenes = (char: Character, lines: string[], memory: RivalLogMemory): EventSceneScript[] => {
    const rival = findEternalRival(char);
    if (!rival) return [];
    const month = (char.currentDate || '').slice(0, 7);
    if (lines.some(l => l.startsWith('[운명의 숙적]') && l.includes(`'${rival.name}'`))) {
        memory.rivalMonth = month;
        return [buildRivalAwakeningScene(char, rival)];
    }
    const rumor = lines.find(l => l.startsWith('[소문]') && l.includes(`'${rival.name}'`) && /악명도|선한 영향력/.test(l));
    if (!rumor || (memory.rivalMonth && monthIndex(month) - monthIndex(memory.rivalMonth) < RUMOR_GAP)) return [];
    memory.rivalMonth = month;
    return [buildRivalRumorScene(char, rival, rumor)];
};
