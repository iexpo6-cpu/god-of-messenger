/**
 * 종족 계약소 내부 테스터 (개발 서버 전용): http://localhost:3010/?tester=halls&kind=elf|beast|demon[&rep=0]
 */
import React, { useState } from 'react';
import { INITIAL_CHARACTER } from '../constants';
import { Character } from '../types';
import RaceContractHallCanvas from '../components/RaceContractHallCanvas';
import { RaceRecruitKind } from '../services/raceRecruitService';

const RaceHallTester: React.FC = () => {
    const params = new URLSearchParams(window.location.search);
    const kind = (['elf', 'beast', 'demon'].includes(params.get('kind') || '') ? params.get('kind') : 'elf') as RaceRecruitKind;
    const rep = params.has('rep') ? Number(params.get('rep')) : 80;
    const [character, setCharacter] = useState<Character>(() => ({
        ...(INITIAL_CHARACTER as any),
        name: '테스터', level: 400, money: 500000, elfReputation: rep, beastReputation: rep, demonReputation: rep,
        currentTime: '14:00', currentDate: '2000-03-01', companions: []
    }));
    return (
        <div className="fixed inset-0">
            <RaceContractHallCanvas kind={kind} character={character} onUpdateCharacter={c => setCharacter(c)} onClose={() => window.location.reload()} />
            <div id="hall-debug" className="hidden" data-companions={character.companions.length} data-elf={(character.availableElfRecruits || []).length} data-month={character.lastElfRecruitRefreshDate || ''} />
        </div>
    );
};

export default RaceHallTester;
