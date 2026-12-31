import React, { useState } from 'react';
import { MonsterStage } from '../types';
import type { TheaterRequest } from '../services/theaterScripts';
import TheaterFirst from './stage/TheaterFirst';

interface EvolvingMonster {
    name: string;
    stage: MonsterStage | string;
    appearance?: string;
    stats?: any;
    rank?: string;
    element?: string;
    skills?: any[];
}

interface MonsterEvolutionModalProps {
    prevMonster: EvolvingMonster;
    nextMonster: EvolvingMonster;
    onClose: () => void;
}

const STAT_LABELS: Array<[string, string]> = [['maxHp', '체력'], ['str', '공격'], ['def', '방어'], ['int', '지능'], ['agi', '민첩']];

/** 진화 장면(TheaterScene)을 먼저 보여 주고, 달라진 모습과 능력치를 정리해 보여 준다 */
export const MonsterEvolutionModal: React.FC<MonsterEvolutionModalProps> = ({ prevMonster, nextMonster, onClose }) => {
    const image = nextMonster.appearance || prevMonster.appearance;
    const skill = nextMonster.skills?.[nextMonster.skills.length - 1]?.name;
    const [request] = useState<TheaterRequest>(() => ({
        kind: 'evolve',
        name: prevMonster.name,
        nextName: nextMonster.name,
        image,
        from: `${prevMonster.stage}`,
        to: `${nextMonster.stage}`,
        element: prevMonster.element,
        skill
    }));

    return (
        <TheaterFirst request={request}>
            <div className="game-overlay fixed inset-0 z-[300] bg-black/85 flex items-center justify-center p-3 sm:p-6 animate-in fade-in">
                <div className="w-full max-w-3xl max-h-full overflow-y-auto rounded-lg border-2 border-[#6b5a3c] bg-[#1b1714] shadow-2xl sm:flex">
                    <div className="sm:w-1/2 flex items-center justify-center p-5 bg-[#26201a]">
                        {image
                            ? <img src={image} alt={nextMonster.name} referrerPolicy="no-referrer" className="w-full max-h-[32vh] sm:max-h-[52vh] object-contain" />
                            : <div className="text-2xl font-black text-[#cbbda0] py-16">{nextMonster.name}</div>}
                    </div>
                    <div className="sm:w-1/2 p-5 sm:p-7 flex flex-col gap-4 text-[#e9dcc0]">
                        <div>
                            <div className="text-lg font-bold text-[#cbbda0]">{prevMonster.stage} → {nextMonster.stage}</div>
                            <h2 className="text-3xl font-black text-[#ffcf5a] leading-tight mt-1">{nextMonster.name}</h2>
                        </div>
                        <div className="space-y-2 text-lg">
                            {STAT_LABELS.filter(([k]) => nextMonster.stats?.[k] !== undefined).map(([k, label]) => (
                                <div key={k} className="flex items-baseline justify-between gap-3">
                                    <span className="text-[#cbbda0]">{label}</span>
                                    <span className="font-bold">
                                        {Number(prevMonster.stats?.[k] || 0).toLocaleString()} → <span className="text-[#ffcf5a] text-xl font-black">{Number(nextMonster.stats[k]).toLocaleString()}</span>
                                    </span>
                                </div>
                            ))}
                            {nextMonster.rank && (
                                <div className="flex items-baseline justify-between gap-3">
                                    <span className="text-[#cbbda0]">등급</span>
                                    <span className="font-bold">{prevMonster.rank} → <span className="text-[#ffcf5a] text-xl font-black">{nextMonster.rank}</span></span>
                                </div>
                            )}
                        </div>
                        {skill && <div className="text-lg leading-snug">새 기술 <strong className="text-[#ffcf5a]">「{skill}」</strong>을 익혔다!</div>}
                        <button type="button" onClick={onClose} className="mt-auto w-full py-3 rounded-md bg-[#b23a2b] hover:bg-[#c94636] text-white text-lg font-black">
                            확인
                        </button>
                    </div>
                </div>
            </div>
        </TheaterFirst>
    );
};

export default MonsterEvolutionModal;
