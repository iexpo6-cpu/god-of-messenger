import React, { useState } from 'react';
import {
    FX_PRESETS,
    FX_PRESET_ELEMENTS,
    FX_PRESET_FORMS,
    type FxPresetElement,
    type FxPresetForm,
    type SkillFxPreset
} from '../../services/skillFxPresets';

interface Props {
    skillName: string;
    disabled?: boolean;
    /** 이 스킬에 이미 프레임 이펙트가 있으면 true (덮어쓰기 안내용) */
    hasExisting?: boolean;
    onApply: (preset: SkillFxPreset) => void;
}

/** 기본 연출 프리셋 고르기: 신력 계통 × 클래스 성격. 누르면 프레임·위치·크기가 한 번에 적용된다 */
const SkillFxPresetPicker: React.FC<Props> = ({ skillName, disabled, hasExisting, onApply }) => {
    const [open, setOpen] = useState(false);
    const [element, setElement] = useState<FxPresetElement | 'all'>('all');
    const [form, setForm] = useState<FxPresetForm | 'all'>('all');
    const [pendingId, setPendingId] = useState<string | null>(null);

    const list = FX_PRESETS.filter(p => (element === 'all' || p.element === element) && (form === 'all' || p.form === form));

    const apply = (p: SkillFxPreset) => {
        // 이미 이펙트가 있으면 한 번 더 눌러야 덮어쓴다 (실수로 지우지 않게)
        if (hasExisting && pendingId !== p.id) {
            setPendingId(p.id);
            return;
        }
        setPendingId(null);
        onApply(p);
    };

    return (
        <div className="bg-[#070b16]/75 border border-amber-400/30 rounded-2xl p-3">
            <button type="button" onClick={() => setOpen(o => !o)} className="w-full flex items-center justify-between gap-2 text-left">
                <span className="text-sm font-black text-amber-300">🎁 기본 연출 프리셋 (신력 계통 × 클래스 성격) — [{skillName}]에 한 번에 적용</span>
                <span className="text-xs font-bold text-slate-400">{open ? '접기 ▲' : '펼치기 ▼'}</span>
            </button>

            {open && (
                <div className="mt-3 space-y-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-400 mr-1">신력 계통</span>
                        {[{ id: 'all', label: '전체', color: '#94a3b8' }, ...FX_PRESET_ELEMENTS].map(e => (
                            <button
                                key={e.id}
                                type="button"
                                onClick={() => setElement(e.id as any)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-black border ${element === e.id ? 'text-white' : 'text-slate-300 hover:text-white'}`}
                                style={element === e.id ? { background: `${e.color}33`, borderColor: e.color } : { background: '#0c1324', borderColor: 'rgba(255,255,255,0.1)' }}
                            >
                                {e.label}
                            </button>
                        ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-400 mr-1">클래스 성격</span>
                        {[{ id: 'all', label: '전체' }, ...FX_PRESET_FORMS].map(f => (
                            <button
                                key={f.id}
                                type="button"
                                onClick={() => setForm(f.id as any)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-black border ${form === f.id ? 'bg-cyan-900 border-cyan-400 text-cyan-100' : 'bg-[#0c1324] border-white/10 text-slate-300 hover:text-white'}`}
                            >
                                {f.label}
                            </button>
                        ))}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2">
                        {list.map(p => {
                            const el = FX_PRESET_ELEMENTS.find(e => e.id === p.element)!;
                            const fm = FX_PRESET_FORMS.find(f => f.id === p.form)!;
                            const confirming = pendingId === p.id;
                            return (
                                <button
                                    key={p.id}
                                    type="button"
                                    disabled={disabled}
                                    onClick={() => apply(p)}
                                    className={`rounded-xl border p-2 text-left transition-all disabled:opacity-50 ${confirming ? 'bg-rose-950/60 border-rose-300' : 'bg-[#0c1324] border-white/10 hover:border-amber-300/50'}`}
                                    title={`${fm.desc}\n어울리는 클래스: ${fm.classHint}\n어울리는 사자: ${el.job}`}
                                >
                                    <div className="h-20 rounded-lg bg-black flex items-center justify-center overflow-hidden mb-1.5" style={{ boxShadow: `inset 0 0 0 1px ${el.color}55` }}>
                                        <img src={p.thumbUrl} alt={p.label} className="h-full object-contain" loading="lazy" />
                                    </div>
                                    <div className="text-xs font-black" style={{ color: el.color }}>{p.label}</div>
                                    <div className="text-[10px] text-slate-400 leading-snug">{fm.classHint}</div>
                                    <div className="text-[10px] text-slate-500 leading-snug">{el.job}</div>
                                    {confirming && <div className="text-[10px] font-black text-rose-200 mt-1">현재 이펙트를 덮어씁니다. 한 번 더 누르면 적용</div>}
                                </button>
                            );
                        })}
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                        적용하면 프레임 그림, 놓는 위치(대상 위·날아감·시전자 위), 크기가 한꺼번에 들어갑니다. 아래 무대에서 바로 확인하고 위치·데미지 시점은 마음대로 바꿀 수 있습니다.
                    </p>
                </div>
            )}
        </div>
    );
};

export default SkillFxPresetPicker;
