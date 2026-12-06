/**
 * 돌발 이벤트(전투 직후)·이동 이벤트(여정 중)를 공용 무대(EventSceneStage) 대본으로 바꾼다.
 * 원래는 카드/모달 글로만 나오던 사건에 인물·몬스터가 등장해 한두 마디 하게 만든다.
 */
import { Character, Enemy } from '../types';
import type { EventSceneActor, EventSceneScript } from './choiceEventScenes';
import type { SuddenEventData } from './suddenEventService';
import type { TravelEncounterEvent } from './travelEventsService';

type Line = { speaker: string; text: string };

const npc = (key: string, name: string, gender: 'male' | 'female' = 'male'): EventSceneActor => ({
    key,
    name,
    sprite: { id: `stage_${key}`, name, gender },
});

const monsterActor = (key: string, enemy: Enemy | undefined, fallbackName: string, icon: string): EventSceneActor => ({
    key,
    name: (enemy?.name || fallbackName).replace(/^\[[^\]]*\]\s*/, '') || fallbackName,
    sprite: { id: `stage_${key}`, name: enemy?.name || fallbackName },
    monster: { image: (enemy as any)?.visualUrl || (enemy as any)?.imageUrl, icon },
});

/** 인연·동급생 중에서 이름으로 찾기 (라이벌 스프라이트용) */
const findPersonByName = (char: Character, name: string): any | undefined => {
    const pool: any[] = [
        ...(char.companions || []),
        ...((char as any).inactiveCompanions || []),
        ...(char.socialNetwork || []),
        ...(char.schoolData?.classmates || []),
    ];
    return pool.find(p => p?.name === name);
};

const personActor = (char: Character, key: string, name: string, fallbackGender: 'male' | 'female' = 'male'): EventSceneActor => {
    const p = findPersonByName(char, name);
    return { key, name, sprite: p || { id: `stage_${key}_${name}`, name, gender: fallbackGender } };
};

/** 본문에서 큰따옴표 대사와 나머지 서술을 나눈다 */
const splitQuote = (text: string): { narration: string; quote: string } => {
    const m = text.match(/["“]([^"”]+)["”]/);
    if (!m) return { narration: text.trim(), quote: '' };
    return { narration: text.replace(m[0], '').replace(/\s+/g, ' ').trim(), quote: m[1].trim() };
};

// ───────────────────────── 돌발 이벤트 ─────────────────────────

export const buildSuddenEventScene = (char: Character, ev: SuddenEventData): EventSceneScript => {
    const p = char.name;
    const base = { eventId: ev.id, title: ev.title };
    const lines: Line[] = [];
    let actors: EventSceneActor[] = [];
    let emoji = '⚡';

    switch (ev.type) {
        case 'rift_crystal': {
            emoji = '💠';
            actors = [monsterActor('crystal', ev.enemies?.[0], '폭주하는 신력 결정체', '💎')];
            lines.push({ speaker: 'narrator', text: '전투의 여파로 공간이 일그러진다. 찢어진 틈새로 눈부신 빛이 새어 나온다…' });
            lines.push({ speaker: 'crystal', text: '(우우웅— 고밀도의 신력이 불안정하게 맥동한다)' });
            lines.push({ speaker: 'player', text: '이 기운은… 순수한 신력 덩어리? 사라지기 전에 붙잡아야 해!' });
            break;
        }
        case 'rival_ambush': {
            emoji = '⚔️';
            const rivalName = ev.rivalName || ev.enemies?.[0]?.name || '숙적';
            const plain = rivalName.replace(/^\[[^\]]*\]\s*/, '');
            const isEternal = !!findPersonByName(char, rivalName);
            const isFallen = rivalName.includes('타락한 사자');
            actors = [isEternal ? personActor(char, 'rival', rivalName) : npc('rival', plain, 'male')];
            const escorts = (ev.enemies || []).length - 1;
            if (escorts > 0 && !isEternal) actors.push(npc('escort', '결사대원', 'male'));
            lines.push({ speaker: 'narrator', text: '전투가 끝난 직후, 강렬한 투기가 사방을 짓누른다!' });
            lines.push({
                speaker: 'rival',
                text: isEternal
                    ? `여기 있었구나, ${p}. 지친 지금이 기회라고 생각하진 않아. 그냥… 더는 못 기다리겠거든!`
                    : isFallen
                    ? `신의 사자라… 그 영혼, 꽤 맛있어 보이는군. 내 컬렉션에 더해 주지.`
                    : `네 목에 걸린 이름값, 오늘 내가 챙겨 가겠다. 얘들아, 포위해!`,
            });
            if (actors.length > 1) lines.push({ speaker: 'escort', text: '두목의 명령이다! 빠져나갈 길은 없다!' });
            lines.push({ speaker: 'player', text: isEternal ? `좋아, ${plain}. 덤벼!` : '숨 돌릴 틈도 안 주는군… 상대해 주지!' });
            break;
        }
        case 'ancient_blacksmith': {
            emoji = '🔨';
            actors = [npc('smith', '떠돌이 고대 대장장이', 'male')];
            const { narration, quote } = splitQuote(ev.message);
            lines.push({ speaker: 'narrator', text: narration || '전투가 끝난 자리에 신비로운 화염을 두른 노인이 나타났다.' });
            lines.push({ speaker: 'smith', text: '허허, 방금 그 싸움 잘 봤네. 손놀림이 제법이더군.' });
            if (quote) lines.push({ speaker: 'smith', text: quote });
            lines.push({ speaker: 'player', text: '…어르신은 대체 누구시죠?' });
            lines.push({ speaker: 'smith', text: '이름 따윈 오래전에 불에 녹여 버렸지. 자, 무엇을 원하나?' });
            break;
        }
        case 'monster_frenzy': {
            emoji = '🔥';
            const enemies = ev.enemies || [];
            const leader = monsterActor('leader', enemies[0], '군락 우두머리', '👹');
            if (leader.name !== '군락 우두머리') leader.name = `우두머리 ${leader.name}`;
            actors = [leader];
            enemies.slice(1, 3).forEach((e, i) => actors.push(monsterActor(`m${i}`, e, '광폭화 몬스터', '🐺')));
            lines.push({ speaker: 'narrator', text: '피 냄새가 퍼지자, 땅이 울리기 시작한다. 숲 너머에서 붉은 눈들이 번뜩인다…' });
            lines.push({ speaker: 'leader', text: '(크아아아——! 우두머리가 무리를 이끌고 광폭하게 돌진해 온다!)' });
            lines.push({ speaker: 'player', text: '군락 전체가 깨어났잖아…! 물러설 곳은 없어. 전부 쓸어버린다!' });
            break;
        }
        default:
            lines.push({ speaker: 'narrator', text: ev.message });
    }
    return { ...base, emoji, actors, lines };
};

// ───────────────────────── 이동 이벤트 ─────────────────────────

export const buildTravelEventScene = (char: Character, ev: TravelEncounterEvent, destinationCity: string): EventSceneScript => {
    const p = char.name;
    const lines: Line[] = [];
    let actors: EventSceneActor[] = [];

    switch (ev.kind) {
        case 'merchant': {
            actors = [npc('merchant', '행상인', 'male')];
            lines.push({ speaker: 'merchant', text: `어이, 거기 여행자 양반! ${destinationCity} 쪽으로 가는 길이오?` });
            lines.push({ speaker: 'merchant', text: '먼 길엔 보급이 생명이지. 오늘만 특가로 내놓겠소. 지름길 소식도 덤으로 알려 드리리다.' });
            break;
        }
        case 'landmark': {
            actors = [{ ...monsterActor('relic', undefined, ev.title.replace(/\s*(발견|통과)$/, ''), ev.icon || '🗿'), monster: { icon: ev.icon || '🗿' } }];
            lines.push({ speaker: 'narrator', text: ev.description });
            lines.push({ speaker: 'player', text: '저 빛은… 오래된 유적인가? 잠깐 들여다볼까.' });
            break;
        }
        case 'ambush': {
            const enemies = ev.choices.find(c => c.triggerBattle)?.customEnemies || [];
            if (enemies.length > 0) enemies.slice(0, 3).forEach((e, i) => actors.push(monsterActor(`foe${i}`, e, '습격자', '⚔️')));
            else actors = [monsterActor('foe0', undefined, '습격자', ev.icon || '⚔️')];
            lines.push({ speaker: 'narrator', text: ev.description });
            lines.push({ speaker: actors[0].key, text: '(길을 막아선 적들이 살기를 내뿜으며 거리를 좁혀 온다…)' });
            lines.push({ speaker: 'player', text: '여기서 발이 묶일 순 없지. 어떻게 빠져나갈까…' });
            break;
        }
        case 'weather': {
            const comp = (char.companions || [])[0];
            if (comp) actors = [{ key: 'comp', name: comp.name, sprite: comp as any }];
            lines.push({ speaker: 'narrator', text: ev.description });
            if (comp) lines.push({ speaker: 'comp', text: `날씨 정말 좋다, ${p}. 이대로면 금방 도착하겠는걸?` });
            lines.push({ speaker: 'player', text: '바람이 좋네. 서둘러 갈까, 아니면 잠깐 쉬어 갈까.' });
            break;
        }
        case 'companion': {
            const compId = ev.choices.find(c => c.companionId)?.companionId;
            const comp = (char.companions || []).find(c => c.id === compId);
            const name = comp?.name || ev.title.split('—').pop()?.trim() || '동료';
            actors = [{ key: 'comp', name, sprite: (comp as any) || { id: `stage_comp_${name}`, name } }];
            const { narration, quote } = splitQuote(ev.description);
            lines.push({ speaker: 'narrator', text: narration });
            lines.push({ speaker: 'comp', text: quote || `${p}, 잠깐 얘기 좀 할 수 있을까?` });
            break;
        }
        case 'rescue': {
            actors = [npc('victim', '조난당한 여행자', 'female')];
            lines.push({ speaker: 'narrator', text: ev.description });
            lines.push({ speaker: 'victim', text: '거, 거기 누구… 계세요…? 며칠째 길을 잃고… 물 한 모금만…' });
            lines.push({ speaker: 'player', text: '괜찮아요? 정신 차려요!' });
            break;
        }
        case 'bounty': {
            const target = ev.choices.find(c => c.triggerBattle)?.customEnemies?.[0];
            actors = [npc('guard', `${destinationCity} 경비대원`, 'male'), monsterActor('target', target, '현상수배범', '📜')];
            lines.push({ speaker: 'guard', text: '거기 여행자! 잠깐 멈추시오. 수배 중인 놈이 이 근처로 지나갔소!' });
            lines.push({ speaker: 'target', text: '(수배 전단 속 얼굴이 길 저편 수풀 사이로 언뜻 스쳐 지나간다…)' });
            lines.push({ speaker: 'guard', text: '직접 잡아 준다면 더할 나위 없고, 위치만 알려 줘도 사례하겠소.' });
            break;
        }
        case 'rival': {
            const rivalName = ev.title.split('—').pop()?.trim() || '라이벌';
            actors = [personActor(char, 'rival', rivalName)];
            lines.push({ speaker: 'narrator', text: '이동 경로 앞쪽에서 익숙한 기운이 느껴진다…' });
            lines.push({ speaker: 'rival', text: `역시 너였구나, ${p}. 이런 길바닥에서 마주칠 줄이야.` });
            lines.push({ speaker: 'rival', text: '여기서 한판 붙을래? 아니면 누가 먼저 도착하나 내기라도 할까?' });
            break;
        }
        default:
            lines.push({ speaker: 'narrator', text: ev.description });
    }
    return { eventId: ev.id, emoji: ev.icon || '🧭', title: ev.title, actors, lines };
};
