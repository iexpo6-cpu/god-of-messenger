
import React, { useState, useEffect } from 'react';
import { Character, GrandArenaState, Enemy, ClassTier, SkillType, JobType, Stats, TournamentState } from '../types';
import { generateArenaParticipant } from '../grandArena';
import { ARENA_SIZE, ensureArenaBracket, entrantFullName, getBracketOpponent } from '../services/tournamentBracketService';
import { GRAND_ARENA_KEY } from '../utils/tournamentArenaView';
import TournamentArenaEntryModal, { ArenaStage } from './TournamentArenaEntryModal';
import TournamentBracketBoard from './TournamentBracketBoard';
import { TournamentBoardFooter, tournamentStatusText } from './TournamentModal';

interface Props {
    character: Character;
    onClose: () => void;
    onUpdateCharacter: (newChar: Character, logMsg: string) => void;
    onBattle: (enemy: Enemy | Enemy[], type?: string) => void;
}

const GrandArenaModal: React.FC<Props> = ({ character, onClose, onUpdateCharacter, onBattle }) => {
    const [view, setView] = useState<'board' | 'entry'>('board');
    const currentYear = parseInt(character.currentDate?.split('-')[0] || '2000');
    const mData = character.mercenaryData;
    // 매년 새 대회가 열리므로 지난해 기록은 새 참가 신청을 막지 않는다
    const arenaState = mData?.arenaState?.year === currentYear ? mData.arenaState : null;
    const opponent = getBracketOpponent(arenaState?.tree);

    const saveArena = (next: GrandArenaState, log: string) => {
        if (!mData) return;
        onUpdateCharacter({ ...character, mercenaryData: { ...mData, arenaState: next } }, log);
    };

    // 대진표 없이 저장된 진행 중 대회는 한 번만 대진표를 만들어 둔다
    useEffect(() => {
        if (!arenaState || arenaState.tree) return;
        const ready = ensureArenaBracket(character, arenaState);
        if (ready !== arenaState) saveArena(ready, '');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [arenaState]);

    const handleEnterArena = () => {
        const entry: GrandArenaState = {
            year: currentYear,
            currentRound: ARENA_SIZE, // 64강부터 시작
            history: [],
            isEliminated: false,
            lastParticipationYear: currentYear
        };
        saveArena(ensureArenaBracket(character, entry), `[그랜드 아레나] ${currentYear}년도 전 세계 용병 랭킹전에 참전했습니다! (64강 진출)`);
    };

    const handleMatchStart = () => {
        if (!arenaState || !mData) return;

        const round = arenaState.currentRound;
        const fighter = generateArenaParticipant(opponent?.nation || character.currentLocation?.nation || '대한민국', round);
        // 이름·국적·성별은 대진표의 선수를 따르고, 실력은 라운드 기준 그대로 쓴다
        if (opponent) Object.assign(fighter, { name: opponent.name, gender: opponent.gender, nation: opponent.nation });
        
        // 토너먼트 라운드별 심화 보정 (결승으로 갈수록 더욱 강력한 아레나 투사)
        const roundMult = round <= 2 ? 3.5 : round <= 4 ? 3.0 : round <= 8 ? 2.5 : round <= 16 ? 2.0 : 1.6;
        const hpMultiplier = 18.0 * roundMult;
        const statMultiplier = 5 * roundMult;
        const finalHp = Math.floor(fighter.stats.maxHp * hpMultiplier);

        const arenaEnemyStats: Stats = {
            ...fighter.stats,
            hp: finalHp,
            maxHp: finalHp,
            mp: Math.floor(fighter.stats.mp * 4.0),
            maxMp: Math.floor(fighter.stats.maxMp * 4.0),
            str: Math.floor(fighter.stats.str * statMultiplier),
            int: Math.floor(fighter.stats.int * statMultiplier),
            def: Math.floor(fighter.stats.def * (statMultiplier * 1.1)),
            agi: Math.floor(fighter.stats.agi * statMultiplier),
            wis: Math.floor(fighter.stats.wis * statMultiplier),
            ctrl: Math.floor(fighter.stats.ctrl * (statMultiplier * 1.4))
        };

        const enemy: Enemy = {
            name: fighter.name,
            level: fighter.level,
            hp: finalHp,
            maxHp: finalHp,
            stats: arenaEnemyStats,
            shinryokuType: fighter.shinryokuType || '무속성',
            statusEffects: [],
            description: `${fighter.mercenaryRank}급 용병입니다. 전적: ${fighter.winCount}승 ${fighter.lossCount}패.`,
            skills: [
                {
                    name: "아레나의 일격",
                    description: "관중의 환호에 힘입은 강력한 일격.",
                    type: SkillType.PHYSICAL,
                    tier: ClassTier.FIRST,
                    mpCost: 20,
                    level: 10,
                    maxLevel: 10,
                    currentMastery: 0,
                    effectFormula: "STR*2.5",
                    powerRatio: 250,
                    targetType: 'single'
                }
            ],
            gender: fighter.gender,
            race: fighter.race,
            nation: fighter.nation,
            visualUrl: fighter.visualUrl,
            combatStyle: fighter.combatStyle,
            mercenaryRank: fighter.mercenaryRank,
            job: JobType.MERCENARY
        } as any;

        onBattle(enemy, 'arena');
        onClose();
    };

    // 학교 토너먼트와 같은 화면(대진표 → 입장 → 경기장)을 쓴다
    const boardState: TournamentState | null = arenaState
        ? {
              isActive: !arenaState.isEliminated && arenaState.currentRound > 0,
              name: `${currentYear}년 그랜드 아레나`,
              key: GRAND_ARENA_KEY,
              currentRound: arenaState.currentRound,
              maxRound: ARENA_SIZE,
              tree: arenaState.tree,
              opponentName: opponent ? entrantFullName(opponent) : undefined
          }
        : null;

    if (boardState?.isActive && view === 'entry') {
        return (
            <TournamentArenaEntryModal
                tournament={boardState}
                character={character}
                onEnterBattle={handleMatchStart}
                onBack={() => setView('board')}
                zIndexClassName="z-[100]"
            />
        );
    }
    if (boardState) {
        return (
            <TournamentBracketBoard
                character={character}
                title={boardState.name}
                status={tournamentStatusText(boardState)}
                tree={boardState.tree}
                onClose={onClose}
                footer={<TournamentBoardFooter tournament={boardState} onEnter={() => setView('entry')} />}
                zIndexClassName="z-[100]"
            />
        );
    }

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-2 sm:p-4 animate-in fade-in">
            <div className="w-full max-w-5xl max-h-[96vh] flex flex-col overflow-hidden rounded-lg border border-[#6b5a3c] bg-[#1b1714]">
                <div className="relative w-full aspect-[4/3] sm:aspect-video min-h-0 shrink overflow-hidden bg-[#2a2430]">
                    <ArenaStage character={character} tournament={{ key: GRAND_ARENA_KEY }} onArrived={() => undefined} solo />
                    <div className="absolute inset-x-0 top-0 pt-3 pb-8 text-center pointer-events-none bg-gradient-to-b from-black/70 to-transparent">
                        <div className="text-xs sm:text-sm font-medium text-[#e9dcc0]">{currentYear}년 12월 정기 대회</div>
                        <div className="text-2xl sm:text-4xl font-black text-white leading-tight">그랜드 아레나</div>
                    </div>
                    <div className="absolute inset-x-0 bottom-0 px-4 pb-3 pt-10 text-center pointer-events-none bg-gradient-to-t from-black/75 to-transparent text-sm sm:text-lg font-bold text-white break-keep">
                        전 세계 용병 64명이 겨루는 대회입니다. 한 번 지면 올해 도전은 끝납니다.
                    </div>
                </div>
                <div className="flex gap-2 p-3 sm:p-4 shrink-0">
                    <button type="button" onClick={onClose} className="px-4 py-3 rounded-md bg-[#332c26] hover:bg-[#42392f] text-[#e9dcc0] text-sm font-bold whitespace-nowrap">
                        돌아가기
                    </button>
                    <button type="button" onClick={handleEnterArena} className="flex-1 py-3 rounded-md bg-[#b23a2b] hover:bg-[#c94636] text-white text-base sm:text-lg font-black">
                        참가 신청
                    </button>
                </div>
            </div>
        </div>
    );
};

export default GrandArenaModal;
