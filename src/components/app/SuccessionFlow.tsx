/** 가주가 숨지면 배웅 장면을 먼저 보여 주고, 이어서 후계자를 고르는 창을 연다 */
import React, { useState } from 'react';
import { Character, Companion, Skill } from '../../types';
import SuccessionScene from '../stage/SuccessionScene';
import { SuccessionModal } from '../modals/lazyModals';

interface Props {
    character: Character;
    onSelectSuccessor: (successor: Companion, inheritedSkill?: Skill) => void;
    onGameOver: () => void;
}

const SuccessionFlow: React.FC<Props> = ({ character, onSelectSuccessor, onGameOver }) => {
    const [farewellDone, setFarewellDone] = useState(false);
    if (!farewellDone) {
        return <SuccessionScene mode="farewell" character={character} predecessor={character} predecessorName={character.name} onFinish={() => setFarewellDone(true)} />;
    }
    return <SuccessionModal character={character} onSelectSuccessor={onSelectSuccessor} onGameOver={onGameOver} />;
};

export default SuccessionFlow;
