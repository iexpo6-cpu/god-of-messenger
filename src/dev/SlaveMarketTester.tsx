/**
 * 노예 시장 감옥 테스터 (개발 서버 전용): http://localhost:3010/?tester=slaves
 */
import React, { useState } from 'react';
import { INITIAL_CHARACTER } from '../constants';
import { Character } from '../types';
import SlaveMarketCanvas from '../components/SlaveMarketCanvas';

const SlaveMarketTester: React.FC = () => {
    const [character, setCharacter] = useState<Character>(() => ({
        ...(INITIAL_CHARACTER as any), name: '테스터', money: 500000, demonReputation: 80, currentTime: '14:00', currentDate: '2000-03-01', companions: []
    }));
    return (
        <div className="fixed inset-0">
            <SlaveMarketCanvas character={character} onUpdateCharacter={c => setCharacter(c)} onClose={() => window.location.reload()} />
        </div>
    );
};

export default SlaveMarketTester;
