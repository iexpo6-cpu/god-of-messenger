/**
 * 초급학교(1~3학년) 가을 시즌 이벤트: 가을 운동회 & 학예회
 * - 매년 9~10월 초급학교 재학 중 학년당 각 1회 참여 가능
 * - 보상(스탯·호감도·평판·상금) 반영 및 EventSceneStage 대본 생성
 */
import { Character, ElementaryEventRecord, SimpleStudent } from '../types';
import type { EventSceneActor, EventSceneScript } from './choiceEventScenes';
import { bySpeech, getRelationVoice } from './relationSpeech';

export type FestivalKind = 'play' | 'music' | 'magic';
export type FestivalQuality = 'S' | 'A' | 'B';

export const isElementaryTier = (char: Character): boolean => {
    const sd = char.schoolData;
    if (!sd || sd.isGraduated) return false;
    return sd.tier === 'Elementary' || sd.tier === '초급';
};

export const getCurrentMonthNum = (char: Character): number => {
    const m = parseInt((char.currentDate || '2000-03-02').split('-')[1] || '3', 10);
    return Number.isNaN(m) ? 3 : m;
};

export const isAutumnSchoolSeason = (char: Character): boolean => {
    const m = getCurrentMonthNum(char);
    return m === 9 || m === 10;
};

export const getElementarySeasonState = (char: Character) => {
    const sd = char.schoolData;
    const grade = sd?.grade || 1;
    const visible = isElementaryTier(char) && isAutumnSchoolSeason(char);
    const rec: ElementaryEventRecord = sd?.elementaryEvents?.[grade] || { grade };
    return {
        visible,
        grade,
        sportsDayDone: Boolean(rec.sportsDayDone),
        festivalDone: Boolean(rec.festivalDone),
        record: rec
    };
};

const bumpPartnerAffection = (char: Character, partnerIds: string[], delta: number): Character => {
    if (partnerIds.length === 0 || delta === 0) return char;
    const idSet = new Set(partnerIds);
    const clamp = (v: number) => Math.min(100, Math.max(-100, v));

    const nextClassmates = (char.schoolData?.classmates || []).map(c =>
        idSet.has(c.id) ? { ...c, affection: clamp((c.affection || 0) + delta) } : c
    );
    const nextSocial = (char.socialNetwork || []).map(s =>
        idSet.has(s.id) ? { ...s, affection: clamp((s.affection || 0) + delta) } : s
    );

    return {
        ...char,
        schoolData: char.schoolData ? { ...char.schoolData, classmates: nextClassmates } : char.schoolData,
        socialNetwork: nextSocial
    };
};

export const applySportsDayResult = (
    char: Character,
    params: { team: '청군' | '백군'; partnerIds: string[]; won: boolean }
): { nextChar: Character; summary: string } => {
    const sd = char.schoolData;
    const grade = sd?.grade || 1;
    const affDelta = params.won ? 18 : 12;
    const repDelta = params.won ? 25 : 15;
    const goldDelta = params.won ? 3000 : 1500;
    const agiGain = params.won ? 3 : 2;
    const strGain = params.won ? 2 : 1;
    const defGain = 1;

    let next = bumpPartnerAffection(char, params.partnerIds, affDelta);
    const prevStats = next.stats || ({} as any);
    next = {
        ...next,
        money: (next.money || 0) + goldDelta,
        stats: {
            ...prevStats,
            agi: (prevStats.agi || 10) + agiGain,
            str: (prevStats.str || 10) + strGain,
            def: (prevStats.def || 10) + defGain
        },
        schoolData: next.schoolData
            ? {
                ...next.schoolData,
                reputation: (next.schoolData.reputation || 0) + repDelta,
                elementaryEvents: {
                    ...(next.schoolData.elementaryEvents || {}),
                    [grade]: {
                        ...(next.schoolData.elementaryEvents?.[grade] || { grade }),
                        grade,
                        sportsDayDone: true,
                        sportsDayWon: params.won,
                        sportsDayPartnerId: params.partnerIds[0]
                    }
                }
            }
            : next.schoolData
    };

    const summary = `${params.team} ${params.won ? '우승' : '준우승'}! AGI +${agiGain}, STR +${strGain}, DEF +${defGain} · 평판 +${repDelta} · +${goldDelta.toLocaleString()}G · 학우 호감도 +${affDelta}`;
    return { nextChar: next, summary };
};

export const applyFestivalResult = (
    char: Character,
    params: { kind: FestivalKind; partnerId?: string; quality: FestivalQuality }
): { nextChar: Character; summary: string } => {
    const sd = char.schoolData;
    const grade = sd?.grade || 1;
    const isTop = params.quality === 'S';
    const affDelta = isTop ? 20 : params.quality === 'A' ? 16 : 12;
    const repDelta = isTop ? 25 : 15;
    const goldDelta = isTop ? 2500 : 1500;

    let next = bumpPartnerAffection(char, params.partnerId ? [params.partnerId] : [], affDelta);
    const prevStats = next.stats || ({} as any);
    const statPatch =
        params.kind === 'magic'
            ? { int: (prevStats.int || 10) + (isTop ? 3 : 2), ctrl: (prevStats.ctrl || 10) + 1 }
            : params.kind === 'music'
                ? { wis: (prevStats.wis || 10) + (isTop ? 3 : 2), ctrl: (prevStats.ctrl || 10) + 1 }
                : { wis: (prevStats.wis || 10) + (isTop ? 2 : 1), agi: (prevStats.agi || 10) + 2 };

    next = {
        ...next,
        money: (next.money || 0) + goldDelta,
        stats: { ...prevStats, ...statPatch },
        schoolData: next.schoolData
            ? {
                ...next.schoolData,
                reputation: (next.schoolData.reputation || 0) + repDelta,
                elementaryEvents: {
                    ...(next.schoolData.elementaryEvents || {}),
                    [grade]: {
                        ...(next.schoolData.elementaryEvents?.[grade] || { grade }),
                        grade,
                        festivalDone: true,
                        festivalKind: params.kind,
                        festivalPartnerId: params.partnerId
                    }
                }
            }
            : next.schoolData
    };

    const statLabel =
        params.kind === 'magic'
            ? `INT +${isTop ? 3 : 2}, CTRL +1`
            : params.kind === 'music'
                ? `WIS +${isTop ? 3 : 2}, CTRL +1`
                : `AGI +2, WIS +${isTop ? 2 : 1}`;
    const summary = `학예회(${params.quality}등급)! ${statLabel} · 평판 +${repDelta} · +${goldDelta.toLocaleString()}G${params.partnerId ? ` · 파트너 호감도 +${affDelta}` : ''}`;
    return { nextChar: next, summary };
};

const toActor = (key: string, p?: SimpleStudent | null, fallbackName = '학우'): EventSceneActor => ({
    key,
    name: p?.name || fallbackName,
    sprite: p
        ? { id: p.id, name: p.name, gender: p.gender, race: p.race, nation: p.nation, rpgSpriteKey: (p as any).rpgSpriteKey }
        : { id: `elem_${key}`, name: fallbackName, gender: '여성' }
});

export const buildSportsDayScene = (
    char: Character,
    partners: SimpleStudent[],
    team: '청군' | '백군',
    won: boolean
): EventSceneScript => {
    const mainPartner = partners[0] || null;
    const actors: EventSceneActor[] = mainPartner ? [toActor('p1', mainPartner)] : [];
    const v = mainPartner ? getRelationVoice(char, mainPartner) : null;
    const grade = char.schoolData?.grade || 1;
    const pName = char.name || '너';

    const lines: EventSceneScript['lines'] = [
        { speaker: 'narrator', text: `초급학교 ${grade}학년 가을 운동회! 맑은 가을 하늘 아래 ${team}의 마지막 함성이 운동장에 울려 퍼진다.` },
        ...(mainPartner && v
            ? [{
                speaker: 'p1',
                text: won
                    ? bySpeech(v, {
                        casual: `${pName}, 우리가 해냈어!! ${team} 우승이야! 마지막에 너 진짜 멋있었다고!`,
                        polite: `${pName}님, 우리가 해냈어요! ${team} 우승입니다! 함께 뛸 수 있어서 정말 기뻤어요!`
                    })
                    : bySpeech(v, {
                        casual: `아쉽게 졌지만 우리 진짜 잘 싸웠지, ${pName}? 내년 운동회엔 꼭 1등 하자!`,
                        polite: `결과는 아쉽지만 ${pName}님과 끝까지 최선을 다해서 후회는 없어요!`
                    }),
                fx: won ? ('success' as const) : ('hearts' as const)
            }]
            : []),
        { speaker: 'player', text: won ? `다 같이 힘을 합친 덕분이야. 최고의 가을 운동회였어!` : `응, 다들 수고 많았어! 오늘 땀 흘린 건 절대 안 잊을 거야.` },
        { speaker: 'narrator', text: `시상식과 기념사진 촬영이 끝나고, 운동장의 환호성 속에 빛나는 어린 시절의 추억이 한 장 더해졌다.` }
    ];

    return {
        eventId: `elem_sports_${grade}_${Date.now()}`,
        emoji: won ? '🏆' : '🏃',
        title: `초급 ${grade}학년 가을 운동회 (${team} ${won ? '우승' : '준우승'})`,
        actors,
        lines,
        ambientFx: won ? 'petals' : undefined,
        backdrop: 'sports_field'
    };
};

export const buildFestivalScene = (
    char: Character,
    partner: SimpleStudent | null,
    kind: FestivalKind,
    quality: FestivalQuality
): EventSceneScript => {
    const actors: EventSceneActor[] = partner ? [toActor('p1', partner)] : [];
    const v = partner ? getRelationVoice(char, partner) : null;
    const grade = char.schoolData?.grade || 1;
    const kindLabel = kind === 'play' ? '영웅 연극 무대' : kind === 'music' ? '합창 & 악기 연주' : '미니 신력 시연회';
    const pName = char.name || '너';

    const lines: EventSceneScript['lines'] = [
        { speaker: 'narrator', text: `강당의 조명이 켜지고, 초급학교 ${grade}학년 학예회 「${kindLabel}」 무대가 막을 올린다!` },
        ...(partner && v
            ? [{
                speaker: 'p1',
                text: quality === 'S'
                    ? bySpeech(v, {
                        casual: `${pName}! 객석 반응 봤어? 연습한 대로 완벽했어! 다들 기립박수 치고 있어!`,
                        polite: `${pName}님, 정말 대성공이에요! 우리가 함께 준비한 보람이 있네요!`
                    })
                    : bySpeech(v, {
                        casual: `조금 떨렸지만 끝까지 잘 마쳤네, ${pName}! 같이 무대 서니까 든든했어.`,
                        polite: `긴장했지만 ${pName}님 덕분에 무사히 마칠 수 있었어요. 정말 즐거웠습니다!`
                    }),
                fx: quality === 'S' ? ('success' as const) : ('hearts' as const)
            }]
            : []),
        { speaker: 'player', text: `함께 준비해 줘서 고마워. 오늘 무대는 평생 기억에 남을 거야!` },
        { speaker: 'narrator', text: `따뜻한 박수갈채 속에서 학예회가 성황리에 마무리되었다.` }
    ];

    return {
        eventId: `elem_festival_${grade}_${Date.now()}`,
        emoji: '🎭',
        title: `초급 ${grade}학년 학예회 — ${kindLabel} (${quality})`,
        actors,
        lines,
        ambientFx: 'petals',
        backdrop: 'auditorium_stage'
    };
};
