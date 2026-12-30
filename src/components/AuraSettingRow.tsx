/** 게임 설정의 '캐릭터 오라' 켜고 끄기. 값은 이 기기에만 저장한다 */
import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { AURA_OFF_KEY, isAuraDisabled } from '../services/auraService';

const AuraSettingRow: React.FC = () => {
    const [off, setOff] = useState(isAuraDisabled);
    const set = (value: boolean) => {
        localStorage.setItem(AURA_OFF_KEY, String(value));
        setOff(value);
    };
    return (
        <div className="p-2.5 bg-[#eef1f6] border border-[#c3cdda] rounded-xl flex items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-1.5 rounded-lg border shrink-0 bg-white border-[#c3cdda] text-[#5b6a82]">
                    <Sparkles size={15} />
                </div>
                <div className="min-w-0">
                    <span className="text-xs font-bold text-[#2b3648] block truncate">캐릭터 오라</span>
                    <span className="text-[10px] text-[#5b6a82] block truncate">{off ? '전투와 해방 장면에서 오라를 숨김' : '해방한 클래스의 오라를 표시'}</span>
                </div>
            </div>
            <div className="flex bg-white rounded-lg p-0.5 border border-[#c3cdda] shrink-0">
                <button type="button" onClick={() => set(true)} className={`px-3 py-1 text-[10px] font-bold rounded ${off ? 'bg-rose-600 text-white' : 'text-[#6b7a90] hover:text-[#3d4b61]'}`}>끄기</button>
                <button type="button" onClick={() => set(false)} className={`px-3 py-1 text-[10px] font-bold rounded ${!off ? 'bg-[#e3e8ef] text-[#2b3648]' : 'text-[#6b7a90] hover:text-[#3d4b61]'}`}>켜기</button>
            </div>
        </div>
    );
};

export default AuraSettingRow;