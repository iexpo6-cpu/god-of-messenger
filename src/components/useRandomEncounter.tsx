/**
 * 우연한 만남을 캔버스에 붙이는 공용 훅.
 * 상업·거주지구, 도보 탐험, 용병 길드, 군대 캔버스가 같은 방식으로 인물을 세우고 만남 창을 연다.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Character, Companion, Enemy } from '../types';
import { EncounterPlace, getRandomEncounterAt } from '../services/randomEncounterService';
import { loadRpgSpriteImage, resolveEntityRpgSprite } from '../services/rpgSpriteManifest';
import { drawEncounterNpc } from '../utils/canvasEncounterNpc';
import RandomEncounterModal from './RandomEncounterModal';

interface Params {
    character: Character;
    /** 지금 서 있는 장소. null이면 만남이 없다 (건물 안, 왕궁 등) */
    place: EncounterPlace | null;
    region: string;
    nation: string;
    city: string;
    onUpdateCharacter?: (newChar: Character, logMsg: string) => void;
    onBattle?: (enemy: Enemy | Enemy[], type: string, source: string) => void;
}

export const useRandomEncounter = ({ character, place, region, nation, city, onUpdateCharacter, onBattle }: Params) => {
    const [met, setMet] = useState<Companion | null>(null);
    /** 만남 창이 떠 있는 동안 캔버스 키 입력·마주침을 멈추기 위한 표시 */
    const openRef = useRef(false);
    openRef.current = met !== null;

    const npc = useMemo(
        () => (place && onUpdateCharacter ? getRandomEncounterAt(character, { region, nation, city }, place) : null),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [
            place,
            region,
            nation,
            city,
            Boolean(onUpdateCharacter),
            character.currentDate,
            character.companions,
            character.inactiveCompanions,
            character.socialNetwork,
            character.schoolData?.classmates,
            character.clubData?.clubMembers,
            character.base?.templeVisitors,
            character.severedRelations,
            (character as any).dismissedRandomEncounters
        ]
    );
    const npcRef = useRef(npc);
    npcRef.current = npc;

    const spriteUrl = useMemo(() => (npc ? resolveEntityRpgSprite(npc as any, region, nation).url : ''), [npc, region, nation]);

    const open = useCallback(() => {
        if (npcRef.current) setMet(npcRef.current);
    }, []);

    const modal = met ? (
        <RandomEncounterModal
            character={character}
            npc={met}
            place={place || 'city'}
            onClose={() => setMet(null)}
            onUpdateCharacter={(newChar, logMsg) => onUpdateCharacter?.(newChar, logMsg)}
            onBattle={
                onBattle
                    ? (enemy, type, source) => {
                          setMet(null);
                          onBattle(enemy, type, source);
                      }
                    : undefined
            }
        />
    ) : null;

    return { npc, spriteUrl, open, openRef, modal };
};

/**
 * 한 자리에 가만히 서 있는 만남 인물을 캔버스에 붙이는 간편판.
 * pos는 캔버스 세계 좌표(px)의 서 있는 자리다. null이면 인물이 나타나지 않는다.
 * 사용: 이동 루프 맨 앞에서 openRef.current면 멈추고, 상호작용 키에서 isNear → open, 그림에서 draw(ctx), JSX에 modal.
 */
export const useStandingEncounter = (params: Params & { pos: { x: number; y: number } | null; reach: number }) => {
    const { pos, reach, ...rest } = params;
    const enc = useRandomEncounter(rest);
    const name = enc.npc?.name || '';
    useEffect(() => {
        if (enc.spriteUrl) void loadRpgSpriteImage(enc.spriteUrl);
    }, [enc.spriteUrl]);
    const present = Boolean(name && pos);
    const isNear = useCallback(
        (x: number, y: number) => present && Math.hypot(pos!.x - x, pos!.y - y) <= reach,
        [present, pos?.x, pos?.y, reach]
    );
    const draw = useCallback(
        (ctx: CanvasRenderingContext2D, stand?: (x: number, footY: number, body: () => void) => void) => {
            if (!present) return;
            const body = () => drawEncounterNpc(ctx, enc.spriteUrl, name, pos!.x, pos!.y);
            if (stand) stand(pos!.x, pos!.y + 12, body);
            else body();
        },
        [present, enc.spriteUrl, name, pos?.x, pos?.y]
    );
    return { ...enc, name, present, pos, isNear, draw };
};
