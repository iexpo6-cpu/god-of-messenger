/**
 * 일지에 옛 인연의 근황(입신양명·취업·임관·결혼·출산·영면 등)이 새로 올라오면
 * 전령·배달부·음유시인이 찾아와 전해 주는 장면을 띄운다.
 * - 한 번에 들어온 소식은 장면 하나로 묶는다 (최대 3건 낭독, 나머지는 일지 안내)
 * - 불러오기·새 게임처럼 일지가 통째로 바뀌는 경우는 연출하지 않는다
 * 일지 내용·보상은 건드리지 않고 보여 주기만 한다.
 */
import { useEffect, useRef } from 'react';
import { Character } from '../../types';
import { playGlobalStage } from '../../services/globalStage';
import { buildConnectionNewsScene, isConnectionNewsLine } from '../../services/lifeMomentStageScenes';

/** 한 번에 이만큼 넘게 늘면 불러오기로 보고 넘어간다 */
const MAX_NEW_MESSAGES = 40;

export const useConnectionNewsStage = (messages: { role: string; text: any }[], character: Character, view: string) => {
    const seenRef = useRef<{ count: number; last: any; charId?: string } | null>(null);

    useEffect(() => {
        const prev = seenRef.current;
        seenRef.current = { count: messages.length, last: messages[messages.length - 1], charId: character?.id };
        if (view !== 'game' || !prev || prev.charId !== character?.id) return;
        const added = messages.length - prev.count;
        if (added <= 0 || added > MAX_NEW_MESSAGES) return;
        // 뒤에 덧붙은 경우만 (불러오기로 일지가 통째로 바뀌면 예전 마지막 줄이 같은 자리에 없다)
        if (prev.count > 0 && messages[prev.count - 1] !== prev.last) return;

        const news = messages
            .slice(prev.count)
            .filter(m => m.role === 'ai' && typeof m.text === 'string')
            .flatMap(m => (m.text as string).split('\n'))
            .filter(isConnectionNewsLine);
        const unique = Array.from(new Set(news.map(l => l.trim())));
        if (unique.length > 0) playGlobalStage(buildConnectionNewsScene(character, unique));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [messages]);
};
