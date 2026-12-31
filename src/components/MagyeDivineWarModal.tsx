/**
 * 마계 지배지에 내리는 신의 심판. 하늘에서 내려오는 장면을 먼저 보여 준 뒤 전투 조건을 알린다.
 */
import React, { useState } from 'react';
import { Character, MagyeDivineWar, Enemy } from '../types';
import { Sword } from 'lucide-react';
import TheaterScene from './stage/TheaterScene';
import { buildMagyeJudgment } from '../services/theaterScripts';

interface Props {
    character: Character;
    event: MagyeDivineWar;
    onClose: () => void;
    onBattle: (enemy: Enemy | Enemy[], type: string, source: string, city: string) => void;
}

const MagyeDivineWarModal: React.FC<Props> = ({ character, event, onBattle }) => {
    const isElla = event.type === 'DIVINE_PUNISHMENT';
    const [seen, setSeen] = useState(false);
    const [script] = useState(() => buildMagyeJudgment(character, event));

    const handleDefend = () => {
        onBattle(event.enemies, 'magye_divine_war', event.invaderName, event.city);
    };

    if (!seen) return <TheaterScene script={script} onDone={() => setSeen(true)} />;

    return (
        <div className="game-overlay fixed inset-0 z-[300] flex items-center justify-center bg-black/90 p-4 animate-in fade-in">
            <div className="w-full max-w-lg max-h-[94vh] overflow-y-auto rounded-xl border-2 border-[#6b5a3c] bg-[#1b1714] text-[#e9dcc0] shadow-2xl">
                <div className="px-6 pt-6 text-center">
                    <h2 className="text-3xl font-black text-[#ffcf5a]">{isElla ? '신의 강림' : '사자의 심판'}</h2>
                    <p className="mt-2 text-base">
                        {event.invaderName}{isElla ? '가 직접' : '이(가)'} {event.city}에 내려왔습니다.
                    </p>
                    <p className="mt-1 text-sm text-[#cbbda0]">도시의 {isElla ? '타락이' : '가혹한 통치가'} 하늘의 인내심을 넘었습니다. 혼돈 지수 {event.chaosScore.toLocaleString()}</p>
                </div>
                <div className="mx-6 my-5 grid grid-cols-2 gap-3 text-center">
                    <div className="rounded-lg bg-[#2b241c] p-4">
                        <div className="text-sm text-[#cbbda0]">이기면</div>
                        <div className="mt-1 text-lg font-black text-[#9fd98a]">혼돈 지수 +7,000</div>
                    </div>
                    <div className="rounded-lg bg-[#2b241c] p-4">
                        <div className="text-sm text-[#cbbda0]">지면</div>
                        <div className="mt-1 text-lg font-black text-[#ff9b86]">공포도·타락도 −12,000</div>
                    </div>
                </div>
                <div className="px-6 pb-6">
                    <button onClick={handleDefend} className="flex w-full items-center justify-center gap-3 rounded-md bg-[#b23a2b] py-4 text-xl font-black text-white hover:bg-[#c94636]">
                        <Sword size={24} />
                        전투 시작
                    </button>
                </div>
            </div>
        </div>
    );
};

export default MagyeDivineWarModal;
