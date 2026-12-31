import React, { useState } from 'react';
import { Character } from '../types';
import RescueStage from './stage/RescueStage';
import { getScenePrefs } from '../services/scenePreferences';

export interface RescuedPersonInfo {
    name: string;
    gender: string;
    age: string;
    nation: string;
    jobName: string;
    level: number;
    visualUrl: string;
    personality: string;
    appearance: string;
    backgroundStory: string;
    speech: string;
    rewardGold?: number;
    rewardItemName?: string;
    rewardItemDesc?: string;
    rewardItemImageUrl?: string;
    questType: '군대' | '용병';
}

interface RescueGratitudeModalProps {
    rescued: RescuedPersonInfo | null;
    character: Character;
    onClose: () => void;
}

export const RescueGratitudeModal: React.FC<RescueGratitudeModalProps> = ({ rescued, character, onClose }) => {
    const [skipped] = useState(() => !getScenePrefs().enabled);
    // 인맥에 등록된 그 사람이면 나중에 다시 만났을 때와 같은 모습으로 나온다
    const [person] = useState<any>(() => rescued && (
        [...(character.socialNetwork || [])].reverse().find(n => n?.name === rescued.name) ||
        { id: `rescued_${rescued.name}`, name: rescued.name, gender: rescued.gender, nation: rescued.nation }
    ));
    if (!rescued) return null;

    return (
        <div className="game-overlay fixed inset-0 z-[120] flex items-center justify-center bg-black/90 p-2 sm:p-4">
            <div className="w-full max-w-5xl max-h-[96vh] flex flex-col overflow-hidden rounded-lg border border-[#6b5a3c] bg-[#1b1714]">
                <div className="relative w-full aspect-[4/3] sm:aspect-video min-h-[200px] shrink overflow-hidden bg-[#0b0d14]">
                    <RescueStage character={character} person={person} name={rescued.name} skipped={skipped} />
                    <div className="absolute inset-x-0 top-0 pt-3 pb-8 text-center pointer-events-none bg-gradient-to-b from-black/75 to-transparent">
                        <div className="text-xl sm:text-3xl font-black text-white leading-tight">실종자를 구출했다</div>
                    </div>
                </div>

                <div className="p-3 sm:p-4 space-y-3 overflow-y-auto shrink-0 max-h-[56vh] sm:max-h-[50vh]">
                    <div className="flex gap-3 sm:gap-4">
                        {rescued.visualUrl && (
                            <img
                                src={rescued.visualUrl}
                                alt={rescued.name}
                                className="w-16 h-16 sm:w-24 sm:h-24 rounded-md object-cover shrink-0"
                                onError={e => { (e.target as HTMLElement).style.display = 'none'; }}
                            />
                        )}
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-x-3">
                                <span className="text-lg sm:text-xl font-black text-[#ffcf5a]">{rescued.name}</span>
                                <span className="text-sm text-[#cbbda0]">Lv.{rescued.level} {rescued.jobName} · {rescued.age} {rescued.gender} · {rescued.nation}</span>
                            </div>
                            <p className="mt-1 text-sm sm:text-base font-bold text-white leading-relaxed">“{rescued.speech}”</p>
                        </div>
                    </div>
                    <p className="text-sm text-[#cbbda0] leading-relaxed">{rescued.backgroundStory}</p>

                    <div className="flex flex-col sm:flex-row gap-2">
                        {rescued.rewardGold ? (
                            <div className="flex-1 rounded-md bg-[#2a231d] px-3 py-2">
                                <div className="text-xs text-[#cbbda0]">사례금</div>
                                <div className="text-lg font-black text-[#ffcf5a]">+{rescued.rewardGold.toLocaleString()} 골드</div>
                            </div>
                        ) : null}
                        {rescued.rewardItemName ? (
                            <div className="flex-[2] rounded-md bg-[#2a231d] px-3 py-2 flex items-center gap-3 min-w-0">
                                {rescued.rewardItemImageUrl && <img src={rescued.rewardItemImageUrl} alt="" className="w-11 h-11 rounded object-cover shrink-0" onError={e => { (e.target as HTMLElement).style.display = 'none'; }} />}
                                <div className="min-w-0">
                                    <div className="text-base font-black text-white">{rescued.rewardItemName} <span className="text-xs font-bold text-[#b9e6a2]">가방에 넣음</span></div>
                                    {rescued.rewardItemDesc && <div className="text-xs text-[#cbbda0] line-clamp-2">{rescued.rewardItemDesc}</div>}
                                </div>
                            </div>
                        ) : null}
                    </div>
                    <p className="text-sm text-[#b9e6a2]">
                        {rescued.questType === '군대' ? '군대' : '용병 길드'} 실종자 수색 의뢰를 마쳤습니다. {rescued.name}이(가) 호감도 80의 인맥이 되었습니다.
                    </p>
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-full py-3 rounded-md bg-[#b23a2b] hover:bg-[#c94636] text-white text-base sm:text-lg font-black"
                    >
                        함께 나가기
                    </button>
                </div>
            </div>
        </div>
    );
};
