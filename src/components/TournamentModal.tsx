import React, { useState } from 'react';
import { Sword } from 'lucide-react';
import { Character, TournamentState } from '../types';
import { getBracketChampion, roundName } from '../services/tournamentBracketService';
import TournamentArenaEntryModal from './TournamentArenaEntryModal';
import TournamentBracketBoard from './TournamentBracketBoard';

interface Props {
    tournament: TournamentState;
    character: Character;
    onClose: () => void;
    onStartMatch: () => void;
}

/** 대진표 아래쪽: 다음 경기 안내 또는 대회 결과 (학교 토너먼트 · 그랜드 아레나 공용) */
export const TournamentBoardFooter: React.FC<{ tournament: TournamentState; onEnter: () => void }> = ({ tournament, onEnter }) => {
    if (tournament.isActive && tournament.currentRound > 0) {
        return (
            <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1 text-[#3a2a16]">
                    <div className="text-xs sm:text-sm text-[#7d6540]">{roundName(tournament.currentRound)} 상대</div>
                    <div className="text-lg sm:text-2xl font-black truncate">{tournament.opponentName || '미정'}</div>
                </div>
                <button
                    type="button"
                    onClick={onEnter}
                    className="px-6 sm:px-10 py-3 rounded-md bg-[#b23a2b] hover:bg-[#c94636] text-white text-base sm:text-lg font-black flex items-center gap-2"
                >
                    <Sword size={18} />
                    경기장으로
                </button>
            </div>
        );
    }
    const champion = getBracketChampion(tournament.tree);
    return (
        <div className="text-center text-base sm:text-lg font-bold text-[#3a2a16]">
            {tournament.currentRound === 0
                ? '모든 상대를 꺾고 대회 정상에 올랐습니다.'
                : `${roundName(tournament.currentRound)}에서 대회를 마쳤습니다.${champion ? ` 우승은 ${champion.name} 선수가 차지했습니다.` : ''}`}
        </div>
    );
};

export const tournamentStatusText = (t: TournamentState): string =>
    t.currentRound === 0 ? '최종 우승' : t.isActive ? roundName(t.currentRound) : `${roundName(t.currentRound)} 탈락`;

const TournamentModal: React.FC<Props> = ({ tournament, character, onClose, onStartMatch }) => {
    const [showArenaEntry, setShowArenaEntry] = useState(false);

    if (showArenaEntry && tournament.isActive && tournament.currentRound > 0) {
        return (
            <TournamentArenaEntryModal
                tournament={tournament}
                character={character}
                onEnterBattle={() => {
                    setShowArenaEntry(false);
                    onStartMatch();
                }}
                onBack={() => setShowArenaEntry(false)}
            />
        );
    }

    return (
        <TournamentBracketBoard
            character={character}
            title={tournament.name}
            status={tournamentStatusText(tournament)}
            tree={tournament.tree}
            onClose={onClose}
            footer={<TournamentBoardFooter tournament={tournament} onEnter={() => setShowArenaEntry(true)} />}
        />
    );
};

export default TournamentModal;
