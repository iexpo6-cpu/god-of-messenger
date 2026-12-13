/**
 * 캐릭터에 새로 생긴 큰 일(엔딩 · 마신 등극 · 칭호 · 임신)을 알아채 장면으로 보여 준다.
 * 어느 화면에서 생겼든 같은 장면이 나오며, 게임 값은 건드리지 않는다.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Character, JobType } from '../../types';
import { TITLES } from '../../titles';
import type { TheaterRequest } from '../../services/theaterScripts';
import { areBothAdults } from '../../services/romanceEthicsService';
import TheaterFirst from './TheaterFirst';
import { useOpenScenes } from './TheaterScene';

/** 지난번에 본 상태. 캐릭터를 바꾸거나 불러오면 새로 기록만 한다 */
interface Seen {
    id: string;
    date: string;
    ending?: string;
    job: string;
    titles: Set<string>;
    mothers: Set<string>;
}

const people = (c: Character): any[] => [...(c.companions || []), ...(c.inactiveCompanions || [])];
const dayGap = (from?: string, to?: string) => Math.abs((Date.parse(to || '') - Date.parse(from || '')) / 86400000);

const snapshot = (c: Character): Seen => ({
    id: c.id,
    date: c.currentDate || '',
    ending: c.guide?.ending,
    job: String(c.job),
    titles: new Set([
        ...(c.availableTitles || []).map(t => `player|${t}`),
        ...people(c).flatMap(p => (p.availableTitles || []).map((t: string) => `${p.id}|${t}`))
    ]),
    mothers: new Set([
        ...(c.pregnancy?.isPregnant ? ['player'] : []),
        ...people(c).filter(p => p.pregnancy?.isPregnant).map(p => p.id)
    ])
});

const findNews = (c: Character, before: Seen, now: Seen): TheaterRequest[] => {
    const news: TheaterRequest[] = [];
    if (now.ending && now.ending !== before.ending) news.push({ kind: 'ending', ending: now.ending as 'succession' | 'loyal' | 'betrayal' });
    else if (now.job === JobType.DEMON_GOD && before.job !== JobType.DEMON_GOD) news.push({ kind: 'ending', ending: 'demonGod' });

    const year = Number((c.currentDate || '').slice(0, 4)) || undefined;
    now.mothers.forEach(motherId => {
        if (before.mothers.has(motherId)) return;
        const mother: any = motherId === 'player' ? c : people(c).find(p => p.id === motherId);
        const info = mother?.pregnancy;
        // 방금 생긴 소식만, 그리고 두 사람 모두 성인일 때만
        if (!info || !(dayGap(info.conceptionDate, c.currentDate) <= 2)) return;
        const father: any = info.partnerId === 'player' ? c : people(c).find(p => p.id === info.partnerId);
        if (!areBothAdults(mother, father, year)) return;
        news.push({ kind: 'pregnancy', motherId, fatherId: info.partnerId });
    });

    const fresh = [...now.titles].filter(t => !before.titles.has(t));
    // 한꺼번에 많이 늘면 불러오기나 동료 합류로 보고 넘어간다
    if (fresh.length <= 2) {
        fresh.forEach(key => {
            const [personId, titleId] = key.split('|');
            if (!before.titles.size && personId !== 'player' && !people(c).some(p => p.id === personId)) return;
            news.push({ kind: 'titleGet', title: TITLES[titleId]?.name || titleId, personId: personId === 'player' ? undefined : personId });
        });
    }
    return news;
};

const LifeMomentTheater: React.FC<{ character: Character | null; busy: boolean }> = ({ character, busy }) => {
    const seen = useRef<Seen | null>(null);
    const [queue, setQueue] = useState<TheaterRequest[]>([]);

    // 다른 장면이 떠 있으면 끝난 뒤에 튼다
    const openScenes = useOpenScenes();
    const [playing, setPlaying] = useState(false);
    useEffect(() => {
        if (!playing && queue.length && !busy && openScenes === 0) setPlaying(true);
    }, [playing, queue, busy, openScenes]);

    useEffect(() => {
        if (!character?.id) {
            seen.current = null;
            return;
        }
        const now = snapshot(character);
        const before = seen.current;
        seen.current = now;
        // 처음 보는 캐릭터, 날짜가 뒤로 가거나 크게 건너뛴 경우는 불러오기
        if (!before || before.id !== now.id || now.date < before.date || dayGap(before.date, now.date) > 40) {
            setQueue([]);
            return;
        }
        const news = findNews(character, before, now);
        if (news.length) setQueue(q => [...q, ...news]);
    }, [character]);

    if (busy || !playing || !queue.length) return null;
    const done = () => {
        setPlaying(false);
        setQueue(q => q.slice(1));
    };
    return <TheaterFirst key={JSON.stringify(queue[0])} request={queue[0]} onDone={done} />;
};

export default LifeMomentTheater;
