import React, { useEffect, useMemo, useState } from 'react';
import { Character, ClassTier } from '../types';
import { getCompanionPureCP } from '../services/companionGrowthService';

/** 'ready': 시련에 도전할 수 있음, 'passed': 시련을 통과해 해방만 하면 됨 */
export type FirstLiberationState = 'ready' | 'passed' | null;

export const FIRST_LIBERATION_LEVEL = 30;
export const FIRST_LIBERATION_CP = 5000;

export const getFirstLiberationState = (character: Character): FirstLiberationState => {
    const liberated = (character.classTier && character.classTier !== ClassTier.NONE) || Boolean(character.firstClassName && character.firstClassName !== '미정');
    if (liberated) return null;
    if (character.hasClearedFirstTrial || (character as any).firstTrialCleared) return 'passed';
    if ((character.level || 1) < FIRST_LIBERATION_LEVEL) return null;
    return getCompanionPureCP(character) >= FIRST_LIBERATION_CP ? 'ready' : null;
};

const seenKey = (name: string, state: string) => `shinryoku_first_liberation_${state}_${name}`;

/** 같은 이름으로 새 캐릭터를 만들면 안내를 다시 받는다 */
export const resetFirstLiberationPrompt = (name: string) => {
    try {
        ['ready', 'passed'].forEach(state => localStorage.removeItem(seenKey(name, state)));
    } catch {}
};

/** 퍼스트 클래스 해방이 가능해지면 단계마다 한 번씩 알려 준다 */
const ClassLiberationPrompt: React.FC<{ character: Character; onOpenPotential: () => void }> = ({ character, onOpenPotential }) => {
    const state = useMemo(() => getFirstLiberationState(character), [character]);
    const [open, setOpen] = useState<FirstLiberationState>(null);

    useEffect(() => {
        if (!state) {
            setOpen(null);
            return;
        }
        try {
            if (localStorage.getItem(seenKey(character.name, state))) return;
        } catch {}
        setOpen(state);
    }, [state, character.name]);

    if (!open) return null;

    const close = () => {
        try {
            localStorage.setItem(seenKey(character.name, open), '1');
        } catch {}
        setOpen(null);
    };

    return (
        <div className="game-overlay fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4">
            <div role="dialog" aria-label="클래스 해방 안내" className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] w-full max-w-sm rounded-2xl   bg-[#cfd9e6] shadow-2xl p-5 space-y-3 text-center">
                <div className="text-3xl">✨</div>
                <h3 className="text-lg font-black text-amber-700">
                    {open === 'ready' ? '퍼스트 클래스 해방 조건 달성' : '해방 시련 통과'}
                </h3>
                <p className="text-sm leading-relaxed text-[#2b3648]">
                    {open === 'ready'
                        ? '잠재력 창에서 "해방 시련"에 도전하세요. 시련을 통과하면 "해방" 버튼으로 클래스를 각성합니다.'
                        : '잠재력 창에서 "해방" 버튼을 누르면 퍼스트 클래스로 각성합니다.'}
                </p>
                <p className="text-xs text-[#5b6a82]">캐릭터 창 → 능력치 → 잠재력에서도 열 수 있습니다.</p>
                <div className="flex gap-2 pt-1">
                    <button type="button" onClick={close} className="px-4 py-2 rounded-xl bg-[#e3e8ef] text-[#2b3648] text-sm font-bold cursor-pointer">
                        나중에
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            close();
                            onOpenPotential();
                        }}
                        className="flex-1 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-black cursor-pointer"
                    >
                        잠재력 창 열기
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ClassLiberationPrompt;
