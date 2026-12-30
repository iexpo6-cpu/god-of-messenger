/**
 * 무기 이펙트 켜기/끄기. 설정은 브라우저에 바로 저장되며, 다음 공격부터 적용된다.
 */
import React, { useState } from 'react';
import { Swords } from 'lucide-react';
import { isWeaponFxOff, setWeaponFxOff } from '../../services/weaponFxService';

const WeaponFxSettingPanel: React.FC = () => {
    const [off, setOff] = useState(isWeaponFxOff);
    const change = (value: boolean) => {
        setWeaponFxOff(value);
        setOff(value);
    };

    return (
        <div className="p-2.5 bg-[#eef1f6] border border-[#c3cdda] rounded-xl flex items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2.5 min-w-0">
                <div className={`p-1.5 rounded-lg border shrink-0 ${off ? 'bg-white border-[#c3cdda] text-[#6b7a90]' : 'bg-amber-100 border-amber-400 text-amber-700'}`}>
                    <Swords size={15} />
                </div>
                <div className="min-w-0">
                    <span className="text-xs font-bold text-[#2b3648] block truncate">무기 이펙트</span>
                    <span className="text-[10px] text-[#5b6a82] block truncate">
                        {off ? '휘두르는 무기와 베기·발사 효과를 숨깁니다' : '공격할 때 무기 그림과 베기·발사 효과 표시'}
                    </span>
                </div>
            </div>
            <div className="flex bg-white rounded-lg p-0.5 border border-[#c3cdda] shrink-0">
                <button type="button" onClick={() => change(false)} className={`px-3 py-1 text-[10px] font-bold rounded ${!off ? 'bg-amber-600 text-white' : 'text-[#6b7a90] hover:text-[#3d4b61]'}`}>
                    켜기
                </button>
                <button type="button" onClick={() => change(true)} className={`px-3 py-1 text-[10px] font-bold rounded ${off ? 'bg-[#e3e8ef] text-amber-700' : 'text-[#6b7a90] hover:text-[#3d4b61]'}`}>
                    끄기
                </button>
            </div>
        </div>
    );
};

export default WeaponFxSettingPanel;
