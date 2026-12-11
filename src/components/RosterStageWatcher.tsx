/**
 * 동료 명단을 지켜보다가 새 동료가 들어오면 합류 인사를, 호감도가 떨어져 떠나면 작별 장면을 띄운다.
 * 영입 경로(여관·길드·성전·인맥·용병단…)가 많아 각 창을 고치는 대신 명단 변화로 한 번에 처리한다.
 * 저장 불러오기·새 게임처럼 명단이 통째로 바뀌는 경우는 연출하지 않는다.
 * 창이 바로 닫히는 곳에서 playGlobalStage로 보낸 연출도 여기서 재생한다.
 * 기지 공사(본부·시설·주택·부지·방어 시설)를 시작하거나 끝내는 순간도 기지 상태 변화로 잡아 공사 장면을 띄운다.
 * 동료가 노환·지병·암살로 세상을 떠나면(사인이 남은 경우) 임종·비보 장면을 띄운다.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Character } from '../types';
import type { EventSceneScript } from '../services/choiceEventScenes';
import { buildDepartureScene, buildRecruitScene, isChildCompanion, isMonsterCompanion } from '../services/companionStageScenes';
import EventSceneStage from './EventSceneStage';
import { consumeSkipJoinScene, subscribeGlobalStage } from '../services/globalStage';
import { diffSites, snapshotSites } from '../services/baseLifeStageScenes';
import type { TheaterRequest } from '../services/theaterScripts';
import TheaterFirst from './stage/TheaterFirst';
import { FACILITIES_INFO } from '../constants';
import { buildCompanionDeathScene } from '../services/lifeMomentStageScenes';
import { AlbumEntry, buildMissedDigestScene, enqueueScene, subscribeSceneAlbum, syncSceneAlbumWithSave } from '../services/scenePreferences';

interface Props {
    character: Character | null;
    /** 전투 중에는 쌓아 두었다가 끝나면 보여 준다 */
    enabled: boolean;
    /** 추억 앨범이 바뀌면 캐릭터 데이터(sceneAlbum)에 담아 저장 파일에 싣는다 */
    onAlbumChange?: (charId: string, album: AlbumEntry[]) => void;
}

/** 한 번에 이만큼 넘게 바뀌면 불러오기·대규모 개편으로 보고 연출하지 않는다 */
const MAX_DIFF = 3;

/** 영입 장면 중복 확인 키: ID가 바뀌어 다시 들어와도(재생성·다른 경로 영입) 같은 사람이면 한 번만 */
const recruitKeys = (c: any): string[] => [c?.id, c?.name ? `name:${c.name}` : ''].filter(Boolean);

const rosterOf = (c: Character | null) => [...(c?.companions || []), ...(c?.inactiveCompanions || [])].filter(Boolean) as any[];

const RosterStageWatcher: React.FC<Props> = ({ character, enabled, onAlbumChange }) => {
    const prevRef = useRef<{ charId?: string; date?: string; roster: Map<string, any> } | null>(null);
    const [queue, setQueueRaw] = useState<EventSceneScript[]>([]);
    /** 재생할 때마다 늘어나는 번호 (같은 id의 장면이 연달아 와도 새로 그리도록) */
    const [playSeq, setPlaySeq] = useState(0);
    /** 장면이 몰려 대기열에서 밀려난 장면 (대기열이 비면 "그동안의 소식" 한 장면으로 모아 보여 준다) */
    const missedRef = useRef<EventSceneScript[]>([]);
    const noteMissed = useCallback((s: EventSceneScript) => {
        if (!missedRef.current.includes(s)) missedRef.current.push(s);
    }, []);
    // 새 장면은 중요도 순서·상한·종류별 설정에 맞춰 끼워 넣는다
    const setQueue = useCallback((fn: (q: EventSceneScript[]) => EventSceneScript[]) => {
        setQueueRaw(q => {
            const added = fn([]);
            return added.reduce((acc, s) => enqueueScene(acc, s, noteMissed), q);
        });
    }, [noteMissed]);
    /** 이미 임종 장면을 띄운 동료 (isDead로 남아 있다가 나중에 명단에서 빠질 때 두 번 띄우지 않도록) */
    const mournedRef = useRef<Set<string>>(new Set());
    /** 이미 영입 장면을 본 동료 ID (새롭게 영입할 때 1번만 표시) */
    const seenRecruitsRef = useRef<{ charId?: string; ids: Set<string> }>({ ids: new Set() });

    useEffect(() => {
        const roster = rosterOf(character);
        const now = new Map(roster.map(c => [c.id, c]));
        const prev = prevRef.current;
        prevRef.current = { charId: character?.id, date: character?.currentDate, roster: now };

        // 저장 키: 캐릭터 ID (없는 예전 저장은 이름)
        const seenKey = character ? `shinryoku_seen_recruits_${character.id || character.name}` : '';
        if (character && (character.id || character.name) && seenRecruitsRef.current.charId !== (character.id || character.name)) {
            let savedIds: string[] = [];
            try {
                const raw = localStorage.getItem(seenKey);
                if (raw) savedIds = JSON.parse(raw);
            } catch {}
            const nextSet = new Set<string>(Array.isArray(savedIds) ? savedIds : []);
            roster.forEach(c => recruitKeys(c).forEach(k => nextSet.add(k)));
            seenRecruitsRef.current = { charId: character.id || character.name, ids: nextSet };
            try {
                localStorage.setItem(seenKey, JSON.stringify([...nextSet]));
            } catch {}
        }

        if (!character || !prev || prev.charId !== character.id) return;
        // 날짜가 되돌아갔다면 예전 저장을 불러온 것
        if (prev.date && character.currentDate && character.currentDate < prev.date) return;

        const joined = roster.filter(c => !prev.roster.has(c.id));
        const left = [...prev.roster.values()].filter(c => !now.has(c.id));

        // 자연사·급사·암살로 세상을 떠난 동료 (deathTimeEngine이 사인을 남긴 경우만, 전사·처단은 각자 연출이 있다)
        const deceased: any[] = (character as any).deceasedCompanions || [];
        const deaths = [...prev.roster.values()]
            .filter(p => !p.isDead && !mournedRef.current.has(p.id) && !isMonsterCompanion(p))
            .map(p => {
                const cur = now.get(p.id) || deceased.find(d => d?.id === p.id);
                return cur?.isDead && cur.purgedReason && !/임무 중 전사|처단/.test(cur.purgedReason) ? { ...p, ...cur } : null;
            })
            .filter(Boolean) as any[];
        if (deaths.length > 0 && deaths.length <= MAX_DIFF) {
            deaths.forEach(d => mournedRef.current.add(d.id));
            setQueue(q => [...q, ...deaths.map(d => buildCompanionDeathScene(character, d, d.purgedReason))]);
        }
        const deadIds = new Set(deaths.map(d => d.id));
        const leftAlive = left.filter(c => !deadIds.has(c.id));

        if (joined.length + leftAlive.length === 0 || joined.length > MAX_DIFF || leftAlive.length > MAX_DIFF) return;

        const social = character.socialNetwork || [];
        const scenes: EventSceneScript[] = [];

        // 호감도가 떨어져 떠난 동료만 (전사·은퇴·파견 등은 각자 연출이 따로 있다)
        leftAlive.forEach(c => {
            const entry: any = social.find(s => s.id === c.id);
            if (!entry?.isPastConnection || !/호감도 하락/.test(String(entry.originName || ''))) return;
            if (isMonsterCompanion(c) || isChildCompanion(c)) return;
            scenes.push(buildDepartureScene(character, { ...c, ...entry }));
        });

        joined.forEach(c => {
            if (isMonsterCompanion(c) || isChildCompanion(c) || c.isTemporary) return;
            if (consumeSkipJoinScene(c.id)) return;
            const keys = recruitKeys(c);
            if (keys.some(k => seenRecruitsRef.current.ids.has(k))) return;
            keys.forEach(k => seenRecruitsRef.current.ids.add(k));
            try {
                localStorage.setItem(seenKey, JSON.stringify([...seenRecruitsRef.current.ids]));
            } catch {}
            const wasPast = social.some((s: any) => s.id === c.id && s.isPastConnection);
            // 반겨 줄 기존 동료: 가장 친한 현역 동료
            const greeter =
                [...prev.roster.values()]
                    .filter(o => now.has(o.id) && !isMonsterCompanion(o) && !isChildCompanion(o))
                    .sort((a, b) => (b.affection || 0) - (a.affection || 0))[0] || null;
            scenes.push(buildRecruitScene(character, c, greeter, wasPast));
        });

        if (scenes.length) setQueue(q => [...q, ...scenes]);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [character?.id, character?.companions, character?.inactiveCompanions]);

    // 기지 공사: 시간 엔진·기지 창 등 어디서 시작하고 끝나든 기지 상태 변화를 보고 한 번만 연출한다
    const [works, setWorks] = useState<TheaterRequest[]>([]);
    const prevBaseRef = useRef<{ charId?: string; date?: string; sites: ReturnType<typeof snapshotSites> } | null>(null);
    useEffect(() => {
        const prev = prevBaseRef.current;
        const sites = snapshotSites(character?.base, type => FACILITIES_INFO.find(f => f.id === type)?.name || type);
        prevBaseRef.current = { charId: character?.id, date: character?.currentDate, sites };
        if (!character || !prev || prev.charId !== character.id) return;
        if (prev.date && character.currentDate && character.currentDate < prev.date) return;
        const { started, done } = diffSites(prev.sites, sites);
        if (started.length + done.length === 0 || started.length + done.length > 6) return;
        const scene = (mode: 'start' | 'done', list: typeof sites): TheaterRequest[] => {
            const s = list.find(v => v.kind === 'hq') || list[0];
            return s ? [{ kind: 'construct', mode, what: s.kind, name: s.name, type: s.type, level: mode === 'start' ? s.target || s.level : s.level, more: list.length - 1 }] : [];
        };
        setWorks(w => [...w, ...scene('done', done), ...scene('start', started)]);
    }, [character]);

    // 다른 창에서 보낸 연출 (창이 닫혀도 이어서 재생)
    useEffect(() => subscribeGlobalStage(sc => setQueue(q => [...q, sc])), []);

    // 추억 앨범 ↔ 저장 파일: 불러온 저장의 앨범은 브라우저 앨범에 합치고, 브라우저 앨범이 바뀌면 캐릭터 데이터에 옮겨 담는다
    const charIdRef = useRef<string | undefined>(character?.id);
    charIdRef.current = character?.id;
    const onAlbumChangeRef = useRef(onAlbumChange);
    onAlbumChangeRef.current = onAlbumChange;
    useEffect(() => {
        if (!character?.id) return;
        const merged = syncSceneAlbumWithSave(character.id, character.sceneAlbum as AlbumEntry[] | undefined);
        if (merged) onAlbumChangeRef.current?.(character.id, merged);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [character?.id, character?.sceneAlbum]);
    useEffect(
        () =>
            subscribeSceneAlbum((charId, list) => {
                if (charId && charId === charIdRef.current) onAlbumChangeRef.current?.(charId, list);
            }),
        []
    );

    const next = useCallback(() => {
        // 마지막 장면이 끝났는데 밀려난 장면이 있으면 요약 장면을 이어서 보여 준다
        if (queue.length <= 1 && missedRef.current.length > 0) {
            const digest = buildMissedDigestScene(missedRef.current);
            missedRef.current = [];
            setQueueRaw(digest ? [digest] : []);
        } else {
            setQueueRaw(q => q.slice(1));
        }
        setPlaySeq(n => n + 1);
    }, [queue.length]);
    // 모두 건너뛰기는 밀려난 장면까지 함께 넘긴다
    const skipAll = useCallback(() => {
        missedRef.current = [];
        setQueueRaw([]);
        setPlaySeq(n => n + 1);
    }, []);

    if (!enabled || !character) return null;
    if (works.length > 0) return <TheaterFirst request={works[0]} onDone={() => setWorks(w => w.slice(1))} />;
    if (queue.length === 0) return null;
    const sc = queue[0];
    return (
        <EventSceneStage
            key={`${sc.eventId}_${playSeq}`}
            script={sc}
            character={character}
            onDone={next}
            finishLabel={queue.length > 1 ? '다음' : '닫기'}
            approachText="누군가 다가온다…"
            zIndex={1020}
            pendingCount={queue.length - 1}
            onSkipAll={skipAll}
        />
    );
};

export default RosterStageWatcher;
