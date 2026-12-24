/**
 * 수배범 처분 흐름: 먼저 관아 지하 감옥을 걸어 죄수에게 다가가고(CriminalPrisonCanvas),
 * 말을 걸면 기존 처분 창(CriminalResolutionModal)이 열린다.
 */
import React, { useState } from 'react';
import { Character, Criminal } from '../types';
import CriminalPrisonCanvas from './CriminalPrisonCanvas';
import CriminalResolutionModal from './CriminalResolutionModal';

interface Props {
    character: Character;
    criminal: Criminal;
    onClose: () => void;
    onUpdateCharacter: (newChar: Character, logMsg: string) => void;
}

const CriminalResolutionFlow: React.FC<Props> = ({ character, criminal, onClose, onUpdateCharacter }) => {
    const [stage, setStage] = useState<'prison' | 'modal'>('prison');
    if (stage === 'prison') {
        return <CriminalPrisonCanvas character={character} criminal={criminal} onApproach={() => setStage('modal')} />;
    }
    return <CriminalResolutionModal character={character} criminal={criminal} onClose={onClose} onUpdateCharacter={onUpdateCharacter} />;
};

export default CriminalResolutionFlow;
