/**
 * 우연한 만남을 캔버스에 붙이는 공용 훅.
 * 상업·거주지구, 도보 탐험, 용병 길드, 군대 캔버스가 같은 방식으로 인물을 세우고 만남 창을 연다.
 */
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Character, Companion, Enemy } from '../types';
import { EncounterPlace, getRandomEncounterAt } from '../services/randomEncounterService';
import { resolveEntityRpgSprite } from '../services/rpgSpriteManifest';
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
