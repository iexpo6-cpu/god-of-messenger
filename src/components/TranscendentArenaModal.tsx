import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Character, Enemy, TournamentState, TranscendentArenaState } from '../types';
import { generateTranscendentArenaOpponents } from '../transcendentArena';
import { TRANSCENDENT_SIZE, ensureTranscendentBracket, entrantFullName, getBracketOpponent } from '../services/tournamentBracketService';
import { TRANSCENDENT_ARENA_KEY } from '../utils/tournamentArenaView';
import TournamentArenaEntryModal, { ArenaApplyScreen } from './TournamentArenaEntryModal';
import TournamentBracketBoard from './TournamentBracketBoard';
import { TournamentBoardFooter, tournamentStatusText } from './TournamentModal';

interface Props {
    character: Character;
    onClose: () => void;
    onUpdateCharacter: (newChar: Character, logMsg: string) => void;
    onBattle: (enemy: Enemy | Enemy[], type?: string) => void;
}

const REQUIRED_LEVEL = 2000;

/** 초월 그랜드 아레나 (신의 거처, 월 1회). 그랜드 아레나와 같은 화면(참가 신청 → 대진표 → 입장)을 쓴다 */
const TranscendentArenaModal: React.FC<Props> = ({ character, onClose, onUpdateCharacter, onBattle }) => {
    const [view, setView] = useState<'board' | 'entry'>('board');
    const season = character.currentDate?.substring(0, 7) || '2000-03';
    const [year, month] = season.split('-').map(Number);
    const record = character.transcendentArenaState;
    const arena = record?.seasonMonth === season ? record : null;
    const winCount = record?.winCount || 0;
    const opponent = getBracketOpponent(arena?.tree);
    const canApply = [character, ...(character.companions || []), ...(character.inactiveCompanions || [])].some(c => c.level >= REQUIRED_LEVEL);

    const save = (next: TranscendentArenaState, log: string) => onUpdateCharacter({ ...character, transcendentArenaState: next }, log);

    // 대진표 없이 저장된 진행 중 시즌은 한 번만 대진표를 만들어 둔다
    useEffect(() => {
        if (!arena || arena.tree) return;
        const ready = ensureTranscendentBracket(character, arena);
        if (ready !== arena) save(ready, '');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [arena]);

    const handleApply = () => {
        if (!canApply) return;
        const entry: TranscendentArenaState = {
            seasonMonth: season,
            currentRound: TRANSCENDENT_SIZE,
            isEliminated: false,
            lastParticipationMonth: season,
            winCount,
            defendingChampionSnapshot: record?.defendingChampionSnapshot
        };
        save(ensureTranscendentBracket(character, entry), `[초월 그랜드 아레나] ${season} 시즌 만신전 128강 토너먼트에 참전했습니다!`);
    };

    const handleMatchStart = () => {
        if (!arena) return;
        onBattle(generateTranscendentArenaOpponents(arena.currentRound, arena.defendingChampionSnapshot, winCount, opponent), 'transcendent_arena');
        onClose();
    };

    const board: TournamentState | null = arena
        ? {
              isActive: !arena.isEliminated && arena.currentRound > 0,
              name: `초월 그랜드 아레나 · ${year}년 ${month}월 시즌`,
              key: TRANSCENDENT_ARENA_KEY,
              currentRound: arena.currentRound,
              maxRound: TRANSCENDENT_SIZE,
              tree: arena.tree,
              opponentName: opponent ? entrantFullName(opponent) : undefined
          }
        : null;

    const screen = !board ? (
        <ArenaApplyScreen
            character={character}
            arenaKey={TRANSCENDENT_ARENA_KEY}
            title="초월 그랜드 아레나"
            subtitle={`신의 거처 만신전 · ${year}년 ${month}월 시즌${winCount > 0 ? ` · 누적 우승 ${winCount}회` : ''}`}
            description={
                canApply
                    ? '초월자 128명이 겨루는 대회입니다. 동료와 함께 싸우며, 상대도 수호 동료 셋과 신수를 거느리고 나옵니다.'
                    : '주인공이나 동료 중 한 명이 Lv.2,000에 이르러야 참가할 수 있습니다.'
            }
            canApply={canApply}
            onApply={handleApply}
            onClose={onClose}
        />
    ) : board.isActive && view === 'entry' ? (
        <TournamentArenaEntryModal
            tournament={board}
            character={character}
            onEnterBattle={handleMatchStart}
            onBack={() => setView('board')}
            zIndexClassName="z-[100]"
        />
    ) : (
        <TournamentBracketBoard
            character={character}
            title={board.name}
            status={tournamentStatusText(board)}
            tree={board.tree}
            onClose={onClose}
            footer={<TournamentBoardFooter tournament={board} onEnter={() => setView('entry')} />}
            zIndexClassName="z-[100]"
        />
    );

    // 본 화면 안쪽에서 열려도 화면 전체를 덮도록 밖에 그린다
    return createPortal(screen, document.body);
};

export default TranscendentArenaModal;
