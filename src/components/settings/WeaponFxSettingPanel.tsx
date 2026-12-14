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
        <div className="p-2.5 bg-[#070b16] border border-white/10 rounded-xl flex items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2.5 min-w-0">
                <div className={`p-1.5 rounded-lg border shrink-0 ${off ? 'bg-[#0c1324] border-amber-200/15 text-slate-500' : 'bg-amber-950/60 border-amber-500/30 text-amber-400'}`}>
                    <Swords size={15} />
                </div>
                <div className="min-w-0">
                    <span className="text-xs font-bold text-slate-200 block truncate">무기 이펙트</span>
                    <span className="text-[10px] text-slate-400 block truncate">
                        {off ? '휘두르는 무기와 베기·발사 효과를 숨깁니다' : '공격할 때 무기 그림과 베기·발사 효과 표시'}
                    </span>
                </div>
            </div>
            <div className="flex bg-[#0c1324] rounded-lg p-0.5 border border-white/10 shrink-0">
                <button type="button" onClick={() => change(false)} className={`px-3 py-1 text-[10px] font-bold rounded ${!off ? 'bg-amber-600 text-white' : 'text-slate-500 hover:text-slate-300'}`}>
                    켜기
                </button>
                <button type="button" onClick={() => change(true)} className={`px-3 py-1 text-[10px] font-bold rounded ${off ? 'bg-[#16203a] text-amber-300' : 'text-slate-500 hover:text-slate-300'}`}>
                    끄기
                </button>
            </div>
        </div>
    );
};

export default WeaponFxSettingPanel;
