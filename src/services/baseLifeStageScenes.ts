/**
 * 결과 글창으로만 끝나던 기지·영지·왕실 일들을 공용 무대(EventSceneStage) 대본으로 만든다.
 * - 기지 공사 완공 (본부·시설·주택·부지·방어 시설)
 * - 농장 수확 · 광산 채굴
 * - 영지 비상 요격 출동 · 귀환 · 전멸
 * - 국왕 알현 (친선 기부 · 보물고 하사 · 왕실 인물 소개)
 * - 나의 집 증축 · 요리 완성
 * 보상·수치는 건드리지 않고, 이미 정해진 결과를 장면으로 보여 주기만 한다.
 */
import { Character } from '../types';
import type { EventSceneActor, EventSceneScript, StageFx } from './choiceEventScenes';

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
    eventId: `${eventId}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    emoji,
    title,
    actors,
    lines: lines.filter(l => l.text && l.text.trim()),
    ...extraProps,
});

/** 동료·인맥 전체에서 id로 인물을 찾는다 */
export const findPersonById = (char: Character, id: string): any =>
    [...(char.companions || []), ...(char.inactiveCompanions || []), ...((char as any).socialNetwork || [])].find((p: any) => p?.id === id) || null;

/** 결과창 items 중 수확물만 골라 "밀 +12" 꼴로 만든다 */
export const lootFromResultItems = (items: { label: string; after: string | number }[] = []): string[] =>
    items
        .filter(it => !/시간|숙련|경험치|EXP|결과|진행|상태|시도/i.test(it.label))
        .map(it => `${it.label} ${it.after}`);

const lootText = (loot: string[], max = 4) => {
    if (loot.length === 0) return '';
    const shown = loot.slice(0, max).join(' · ');
    return loot.length > max ? `${shown} 외 ${loot.length - max}종` : shown;
};

// ───────────── 기지 공사 착공 · 완공 ─────────────
export type ConstructionKind = 'hq' | 'facility' | 'house' | 'expand' | 'defense' | 'remodel';
/** 공사 여부만 뽑아 둔 기지 상태 (원본이 제자리에서 바뀌어도 비교할 수 있게 복사해 둔다) */
interface Site { key: string; kind: ConstructionKind; name: string; type?: string; level?: number; target?: number; building: boolean }
export const snapshotSites = (base: any, facilityName: (type: string) => string): Site[] => {
    if (!base) return [];
    const size = (n: any) => (n ? ` (${n}×${n})` : '');
    return [
        { key: 'hq', kind: 'hq', name: '기지 본부', level: base.level, target: base.targetLevel, building: !!base.underConstruction },
        { key: 'remodel', kind: 'remodel', name: '기지 외형 개축', level: base.level, building: !!base.exteriorRemodelUnderConstruction },
        { key: 'map', kind: 'expand', name: `영지 확장${size(base.targetMapSize || base.mapWidth)}`, building: !!base.mapExpansionUnderConstruction },
        { key: 'grid', kind: 'expand', name: `부지 확장${size(base.targetGridSize || base.gridSize)}`, building: !!base.gridExpansionUnderConstruction },
        ...(base.layout || []).map((i: any): Site => ({ key: `f_${i.id}`, kind: 'facility', name: facilityName(i.type), type: i.type, level: i.level, target: i.targetLevel, building: !!i.underConstruction })),
        ...(base.houses || []).map((h: any): Site => ({ key: `h_${h.id}`, kind: 'house', name: h.name || '주택', level: h.level, target: h.targetLevel, building: !!h.underConstruction })),
        ...(base.defenseStructures || []).map((d: any): Site => ({ key: `d_${d.id}`, kind: 'defense', name: d.name || '방어 시설', building: !!d.underConstruction }))
    ];
};

/** 이번에 시작한 공사와 끝난 공사 */
export const diffSites = (prev: Site[], now: Site[]): { started: Site[]; done: Site[] } => {
    const before = new Map(prev.map(s => [s.key, s]));
    return {
        started: now.filter(s => s.building && !before.get(s.key)?.building),
        // 취소된 본부 증축은 완공이 아니다
        done: now.filter(s => !s.building && before.get(s.key)?.building && (s.kind !== 'hq' || (s.level || 0) > (before.get(s.key)!.level || 0)))
    };
};

// ───────────── 농장 수확 · 광산 채굴 ─────────────
export const buildHarvestScene = (
    char: Character,
    kind: 'farm' | 'mine',
    worker: any | null,
    loot: string[],
    opts: { allFailed?: boolean; failures?: number; place?: string } = {}
): EventSceneScript => {
    const isFarm = kind === 'farm';
    const w = worker ? person('w', worker) : extra('w', isFarm ? '농장 일꾼' : '광부 반장', 'male');
    const lines: Line[] = [];
    if (isFarm) {
        lines.push({ speaker: 'narrator', text: pick(['바람에 누렇게 익은 이삭이 출렁인다. 낫질 소리가 경쾌하게 이어진다.', '흙냄새 가득한 밭 사이로 바구니가 하나둘 차오른다.']) });
        lines.push({ speaker: 'w', text: pick(['올해 농사 대성공이에요! 바구니가 모자라요!', '하나, 둘… 세다가 포기했어요. 엄청 많아요!', '이번 건 알이 굵네요. 손이 많이 간 보람이 있어요.']) });
        lines.push({ speaker: 'narrator', text: `수확 — ${lootText(loot) || '바구니 가득'}`, fx: 'success' });
    } else if (opts.allFailed) {
        lines.push({ speaker: 'narrator', text: `${opts.place ? `${opts.place} 깊은 곳` : '갱도 깊은 곳'}에서 곡괭이 소리가 울린다… 그때, 천장이 우르르 무너져 내린다!`, fx: 'fail' });
        lines.push({ speaker: 'w', text: pick(['콜록… 다들 무사해? 오늘은 아무것도 못 건졌어…', '낙반이다! 전원 대피! …휴, 다친 사람은 없어.']) });
    } else {
        lines.push({ speaker: 'narrator', text: `${opts.place ? `${opts.place}, ` : ''}횃불 아래 곡괭이가 쉴 새 없이 바위를 두드린다.`, fx: 'sparks' });
        if (opts.failures && opts.failures > 0) lines.push({ speaker: 'narrator', text: `중간에 낙반이 ${opts.failures}번 있었지만, 다들 무사히 빠져나왔다.` });
        lines.push({ speaker: 'w', text: pick(['광맥 찾았습니다! 수레 더 가져와!', '오늘 운이 좋은데요? 반짝이는 게 꽤 나왔어요!', '어깨는 빠질 것 같지만… 성과는 확실합니다!']) });
        lines.push({ speaker: 'narrator', text: `채굴 — ${lootText(loot) || '수레 가득'}`, fx: 'success' });
    }
    return script(
        `harvest_${kind}`,
        isFarm ? '🌾' : '⛏️',
        isFarm ? '농장 수확' : opts.allFailed ? '낙반 사고' : '광산 채굴',
        [w],
        lines
    );
};

// ───────────── 영지 비상 요격 ─────────────
export const buildDefenseDispatchScene = (
    char: Character,
    phase: 'depart' | 'success' | 'fail',
    city: string,
    threatTitle: string,
    members: any[],
    casualties: string[] = []
): EventSceneScript => {
    const squad = members.filter(Boolean).slice(0, 2);
    const actors = squad.length ? squad.map((m, i) => person(`m${i}`, m)) : [extra('m0', '방어군 분대장', 'male')];
    const lead = actors[0].key;
    const second = actors[1]?.key;
    const lines: Line[] = [];
    if (phase === 'depart') {
        lines.push({ speaker: 'narrator', text: `${city} 성문 앞, 출동 나팔이 길게 울린다.`, fx: 'march' });
        lines.push({ speaker: 'player', text: `목표는 [${threatTitle}]. 반드시 살아서 돌아와라.` });
        lines.push({ speaker: lead, text: pick(['명 받들겠습니다! 영지는 저희가 지킵니다!', '걱정 마십시오. 금방 정리하고 돌아오겠습니다!']) });
        if (second) lines.push({ speaker: second, text: pick(['다녀오겠습니다!', '전원, 출발!']) });
        lines.push({ speaker: 'narrator', text: '깃발을 앞세운 부대가 먼지를 일으키며 멀어져 간다.' });
        return script('defense_depart', '🚩', `비상 요격 출동 — ${threatTitle}`, actors, lines, { ambientFx: 'march' });
    }
    if (phase === 'success') {
        lines.push({ speaker: 'narrator', text: `며칠 뒤, 지평선 너머로 낯익은 깃발이 다시 보인다. 주둔 방어군의 귀환이다!`, fx: 'march' });
        lines.push({ speaker: lead, text: pick([`[${threatTitle}] 소탕 완료! 전원 무사 귀환했습니다!`, '보고드립니다. 위협은 깨끗이 정리했습니다!']), fx: 'success' });
        lines.push({ speaker: 'player', text: pick(['잘 해 줬다. 오늘은 푹 쉬어.', '모두 무사해서 다행이야. 고생 많았다!']) });
        lines.push({ speaker: 'narrator', text: `${city} 주민들이 길가에 나와 환호한다.`, fx: 'cheer' });
        return script('defense_success', '🏆', `요격 작전 완수 — ${city}`, actors, lines);
    }
    lines.push({ speaker: 'narrator', text: '돌아와야 할 날이 지났지만, 성문은 조용하기만 하다.', fx: 'shadow' });
    lines.push({ speaker: 'narrator', text: `전령이 피 묻은 깃발 한 폭을 들고 돌아왔다. [${threatTitle}] 요격 작전 실패…`, fx: 'fail' });
    if (casualties.length) lines.push({ speaker: 'narrator', text: `돌아오지 못한 이름 — ${casualties.slice(0, 4).join(', ')}${casualties.length > 4 ? ` 외 ${casualties.length - 4}명` : ''}` });
    lines.push({ speaker: 'player', text: pick(['…내가 너무 무리하게 보냈어.', '…미안하다. 이 빚은 반드시 갚겠다.']) });
    return script('defense_fail', '🕯️', `요격 작전 실패 — ${city}`, [], lines, { ambientFx: 'shadow' });
};

// ───────────── 국왕 알현 ─────────────
export const buildRoyalAudienceScene = (
    char: Character,
    kind: 'goodwill' | 'treasury' | 'personnel',
    king: { name: string; title?: string; appearance?: string },
    payload: { favorGain?: number; itemName?: string; personName?: string; personDesc?: string; personGender?: string } = {}
): EventSceneScript => {
    const kingTitle = king.title || '국왕';
    const kingGender = /여성|여왕|여제/.test(`${king.appearance || ''}${kingTitle}`) ? 'female' : 'male';
    const k = extra('k', `${kingTitle} ${king.name}`, kingGender);
    const actors: EventSceneActor[] = [k];
    const lines: Line[] = [{ speaker: 'narrator', text: `근위병이 문을 열자 붉은 융단이 옥좌까지 곧게 뻗어 있다. ${char.name}이(가) 고개를 숙인다.` }];
    if (kind === 'goodwill') {
        lines.push({ speaker: 'player', text: '왕실의 평안을 위해 작은 정성을 올립니다.' });
        lines.push({ speaker: 'k', text: pick(['그대의 충심, 잘 받았노라. 짐이 기억하겠다.', '허허, 이리 마음을 써 주다니. 고맙게 받겠네.']), fx: 'holy' });
        if (payload.favorGain) lines.push({ speaker: 'narrator', text: `왕실의 호감이 올랐다 (+${payload.favorGain}).`, fx: 'success' });
        return script('royal_goodwill', '👑', `국왕 알현 — 친선`, actors, lines);
    }
    if (kind === 'treasury') {
        lines.push({ speaker: 'k', text: '올해도 나라를 위해 애썼으니, 보물고의 문을 열어 주겠다.' });
        lines.push({ speaker: 'narrator', text: '무거운 금고 문이 열리고, 시종이 비단에 싼 물건을 받쳐 들고 나온다.' });
        lines.push({ speaker: 'k', text: `받거라 — [${payload.itemName || '왕실의 보물'}]. 이름에 걸맞게 쓰도록.`, fx: 'success' });
        lines.push({ speaker: 'player', text: '성은이 망극하옵니다. 소중히 쓰겠습니다.' });
        lines.push({ speaker: 'narrator', text: '(인벤토리에 들어갔다. 올해 보물고 이용 완료)' });
        return script('royal_treasury', '💎', `왕실 보물고 하사`, actors, lines, { ambientFx: 'holy' });
    }
    const pn = payload.personName || '왕실 인물';
    const pGender = /여|female/i.test(payload.personGender || '') ? 'female' : 'male';
    actors.push(extra('p', pn, pGender));
    lines.push({ speaker: 'k', text: `그대에게 소개할 사람이 있네. ${payload.personDesc ? `${payload.personDesc.replace(/입니다\.?$/, '')}, ` : ''}${pn}일세.` });
    lines.push({ speaker: 'p', text: pick([`말씀 많이 들었습니다. ${pn}입니다.`, `처음 뵙겠습니다. 앞으로 좋은 인연이 되었으면 해요.`]), fx: 'hearts' });
    lines.push({ speaker: 'player', text: '영광입니다. 잘 부탁드립니다.' });
    lines.push({ speaker: 'narrator', text: `${pn}이(가) 인맥에 '과거의 인연'으로 등록되었다. (올해 이용 완료)` });
    return script('royal_personnel', '🤝', `왕실 인물 소개 — ${pn}`, actors, lines);
};

// ───────────── 나의 집 증축 · 요리 완성 ─────────────
export const buildHomeExpandScene = (char: Character, newLevel: number, capacity: number, housemate: any | null): EventSceneScript => {
    const actors = housemate ? [person('h', housemate)] : [];
    const lines: Line[] = [
        { speaker: 'narrator', text: '새로 들인 가구 냄새가 은은하다. 벽이 넓어지고, 창가로 햇살이 한가득 들어온다.', fx: 'sparks' },
        ...(housemate ? [{ speaker: 'h', text: pick(['우와, 넓다! 내 방은 어디야?', '이제 손님이 와도 걱정 없겠어요!', '창가 자리는 내가 찜!']) }] : []),
        { speaker: 'narrator', text: `나의 집 Lv.${newLevel} — 이제 ${capacity}명까지 함께 살 수 있다.`, fx: 'success' },
        { speaker: 'player', text: pick(['좋다… 역시 집이 최고야.', '여기서 오래오래 살자.']) },
    ];
    return script('home_expand', '🏡', `나의 집 증축 — Lv.${newLevel}`, actors, lines, { ambientFx: 'hearts' });
};

export const buildCookingScene = (char: Character, chef: any | null, dishName: string): EventSceneScript => {
    const c = chef ? person('c', chef) : extra('c', '주방장', 'female');
    const lines: Line[] = [
        { speaker: 'narrator', text: '보글보글 끓는 냄비, 지글지글 기름 튀는 소리. 주방에 고소한 냄새가 번진다.' },
        { speaker: 'c', text: pick(['불 조절 완벽! 지금 담아요!', '마지막으로 향신료 한 꼬집… 됐다!']) },
        { speaker: 'narrator', text: `김이 모락모락 나는 [${dishName}] 완성!`, fx: 'success' },
        { speaker: 'player', text: pick(['냄새만으로 배가 부르네. 잘 먹을게!', '와, 이건 꼭 아껴 먹어야겠다.']) },
    ];
    return script('cooking', '🍲', `요리 완성 — ${dishName}`, [c], lines);
};
