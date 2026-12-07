/**
 * 일지에 새로 올라온 줄을 살펴 장면을 띄운다.
 * - 옛 인연의 근황(입신양명·취업·임관·결혼·출산·영면 등): 전령·배달부·음유시인이 전해 주는 장면
 *   (한 번에 들어온 소식은 장면 하나로 묶고, 최대 3건 낭독, 나머지는 일지 안내)
 * - 동료끼리의 연애, 적국 항복, 부단장 승격, 서신, 집 동료 승급, 성인식 (logLineStageScenes)
 * - 불러오기·새 게임처럼 일지가 통째로 바뀌는 경우는 연출하지 않는다
 * 일지 내용·보상은 건드리지 않고 보여 주기만 한다.
 */
import { useEffect, useRef } from 'react';
import { Character } from '../../types';
import { playGlobalStage } from '../../services/globalStage';
import { buildConnectionNewsScene, isConnectionNewsLine } from '../../services/lifeMomentStageScenes';
import { buildLogLineScenes, LogStageMemory } from '../../services/logLineStageScenes';

/** 한 번에 이만큼 넘게 늘면 불러오기로 보고 넘어간다 */
const MAX_NEW_MESSAGES = 40;

export const useConnectionNewsStage = (messages: { role: string; text: any }[], character: Character, view: string) => {
    const seenRef = useRef<{ count: number; last: any; charId?: string } | null>(null);
    // 서신·초호화 주택처럼 자주 올라오는 줄은 한 달에 한 번만 보여 주기 위한 기억
    const memoryRef = useRef<LogStageMemory>({});

    useEffect(() => {
        const prev = seenRef.current;
        seenRef.current = { count: messages.length, last: messages[messages.length - 1], charId: character?.id };
        if (view !== 'game' || !prev || prev.charId !== character?.id) return;
        const added = messages.length - prev.count;
        if (added <= 0 || added > MAX_NEW_MESSAGES) return;
        // 뒤에 덧붙은 경우만 (불러오기로 일지가 통째로 바뀌면 예전 마지막 줄이 같은 자리에 없다)
        if (prev.count > 0 && messages[prev.count - 1] !== prev.last) return;

        const newLines = messages
            .slice(prev.count)
            .filter(m => m.role === 'ai' && typeof m.text === 'string')
            .flatMap(m => (m.text as string).split('\n'))
            .map(l => l.trim())
            .filter(Boolean);

        const news = Array.from(new Set(newLines.filter(isConnectionNewsLine)));
        if (news.length > 0) playGlobalStage(buildConnectionNewsScene(character, news));

        buildLogLineScenes(character, newLines, memoryRef.current).forEach(s => playGlobalStage(s));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [messages]);
};
