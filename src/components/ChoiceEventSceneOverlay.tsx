/**
 * 선택형 이벤트 연출 — 선택 창(ChoiceEventModal)이 뜨기 전에, 이벤트에 얽힌 인물이 화면 아래 무대로
 * 걸어 들어와 대사를 주고받는다. 학교·기지 캔버스가 이미 직접 연출(보류)한 이벤트는 건드리지 않는다.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Character } from '../types';
import { getHeldChoiceEventId, holdChoiceEvent, releaseChoiceEvent } from '../services/choiceEventGate';
import { buildChoiceEventSceneScript, EventSceneScript } from '../services/choiceEventScenes';
import EventSceneStage from './EventSceneStage';

interface Props {
    character: Character;
    /** 전투 중 등에는 연출하지 않고 선택 창을 그대로 띄운다 */
    enabled: boolean;
}

const ChoiceEventSceneOverlay: React.FC<Props> = ({ character, enabled }) => {
    const ev = character?.pendingChoiceEvent;
    const [script, setScript] = useState<EventSceneScript | null>(null);
    const playedRef = useRef<Set<string>>(new Set());
    const scriptRef = useRef<EventSceneScript | null>(null);
    scriptRef.current = script;

    const end = useCallback(() => {
        const sc = scriptRef.current;
        setScript(null);
        if (sc && getHeldChoiceEventId() === sc.eventId) releaseChoiceEvent();
    }, []);

    // 새 이벤트가 생기면 (다른 캔버스가 이미 보류하지 않았을 때) 연출 시작
    useEffect(() => {
        if (!ev?.id || !enabled || scriptRef.current) return;
        if (playedRef.current.has(ev.id)) return;
        if (getHeldChoiceEventId()) return; // 학교·기지 캔버스가 직접 연출 중
        playedRef.current.add(ev.id);
        const sc = buildChoiceEventSceneScript(character, ev as any);
        if (!sc) return;
        holdChoiceEvent(ev.id, 'overlay');
        setScript(sc);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ev?.id, enabled]);

    // 이벤트가 사라지거나 바뀌면(다른 곳에서 해결) 연출도 끝
    useEffect(() => {
        if (script && ev?.id !== script.eventId) end();
    }, [ev?.id, script, end]);
    useEffect(() => () => {
        if (scriptRef.current && getHeldChoiceEventId() === scriptRef.current.eventId) releaseChoiceEvent();
    }, []);

    if (!script) return null;
    return <EventSceneStage key={script.eventId} script={script} character={character} onDone={end} />;
};

export default ChoiceEventSceneOverlay;
