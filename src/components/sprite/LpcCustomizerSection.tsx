import React, { useEffect, useMemo, useState } from 'react';
import { Shirt, Ban, AlertTriangle } from 'lucide-react';
import type { Item, LpcAppearance, LpcBodyType, LpcPartSelection } from '../../types';
import { LPC_EQUIP_SLOTS } from '../../services/lpcEquipmentService';
import {
    createDefaultLpcAppearance,
    getLpcPartThumbnailUrl,
    getLpcPartVariants,
    getLpcPart,
    HAIR_COLOR_PRESETS,
    listLpcParts,
    loadLpcManifest,
    LPC_SLOTS,
    LpcManifest,
    LpcSlot,
    MAX_RACE_PARTS,
    SKIN_COLOR_PRESETS,
    usesHairColor,
    usesSkinColor
} from '../../services/lpcPartsService';
import { buildLpcSpriteUrl } from '../../services/lpcCompositeService';
import SpriteSheetPreview from './SpriteSheetPreview';

interface Props {
    appearance: LpcAppearance | null;
    onChange: (appearance: LpcAppearance) => void;
    /** 처음 만들 때 체형을 정하는 데 쓰는 성별 ('남성' | '여성') */
    gender?: string;
    /** 섹션 안에 미리보기를 보여 줄지 (외형 변환 패널은 자체 미리보기가 있어서 끔) */
    showPreview?: boolean;
    /** 장착 장비. 넘기면 부위별 "장비 외형 표시" 토글을 보여 준다 */
    equipment?: Partial<Record<string, Item | null | undefined>>;
}

const ColorRow: React.FC<{ label: string; value?: string; presets: string[]; onPick: (hex: string) => void }> = ({ label, value, presets, onPick }) => (
    <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
        <span className="text-slate-300 font-bold w-12 shrink-0">{label}</span>
        {presets.map(c => (
            <button
                key={c}
                type="button"
                onClick={() => onPick(c)}
                className={`w-5 h-5 rounded border-2 ${value?.toLowerCase() === c ? 'border-amber-400' : 'border-amber-200/15'}`}
                style={{ backgroundColor: c }}
                title={c}
            />
        ))}
        <input
            type="color"
            value={value || presets[0]}
            onChange={e => onPick(e.target.value)}
            className="w-6 h-6 rounded border border-amber-200/25 bg-transparent cursor-pointer"
            title="직접 고르기"
        />
    </div>
);

/** LPC 파츠 조합 커스터마이저 (체형·피부색·머리색 + 부위별 파츠/색) */
const LpcCustomizerSection: React.FC<Props> = ({ appearance, onChange, gender, showPreview = false, equipment }) => {
    const [manifest, setManifest] = useState<LpcManifest | null>(null);
    const [error, setError] = useState('');
    const [activeSlot, setActiveSlot] = useState<LpcSlot>('hair');

    useEffect(() => {
        let alive = true;
        loadLpcManifest()
            .then(m => {
                if (!alive) return;
                setManifest(m);
                if (!appearance) onChange(createDefaultLpcAppearance(m, gender));
            })
            .catch(err => alive && setError(err?.message || 'LPC 파츠 목록을 불러오지 못했습니다.'));
        return () => {
            alive = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const bodyType: LpcBodyType = appearance?.bodyType || 'male';
    const slotParts = useMemo(
        () => (manifest ? listLpcParts(manifest, activeSlot, bodyType) : []),
        [manifest, activeSlot, bodyType]
    );

    if (error) {
        return (
            <p className="text-[11px] text-rose-400 font-bold flex items-center gap-1">
                <AlertTriangle size={12} /> {error}
            </p>
        );
    }
    if (!manifest || !appearance) {
        return <p className="text-[11px] text-slate-400">LPC 파츠를 불러오는 중...</p>;
    }

    const slotDef = LPC_SLOTS.find(s => s.slot === activeSlot)!;
    const selectionsInSlot = appearance.parts.filter(p => getLpcPart(p.partId)?.slot === activeSlot);
    const update = (patch: Partial<LpcAppearance>) => onChange({ ...appearance, ...patch });

    const setBodyType = (next: LpcBodyType) => {
        if (next === bodyType) return;
        // 새 체형을 지원하지 않는 파츠는 빼고, 필수 파츠(몸·얼굴형)는 기본값으로 채운다
        const kept = appearance.parts.filter(p => getLpcPart(p.partId)?.bodyTypes.includes(next));
        const defaults = createDefaultLpcAppearance(manifest, next === 'female' ? '여성' : '남성');
        const ensure = (slot: LpcSlot) => {
            if (!kept.some(p => getLpcPart(p.partId)?.slot === slot)) {
                const d = defaults.parts.find(p => getLpcPart(p.partId)?.slot === slot);
                if (d) kept.push(d);
            }
        };
        ensure('body');
        ensure('head');
        update({ bodyType: next, parts: kept });
    };

    const selectPart = (partId: string | null) => {
        const others = appearance.parts.filter(p => getLpcPart(p.partId)?.slot !== activeSlot);
        if (!partId) {
            update({ parts: others });
            return;
        }
        const part = getLpcPart(partId);
        if (!part) return;
        if (slotDef.multi) {
            const exists = selectionsInSlot.some(p => p.partId === partId);
            if (exists) {
                update({ parts: appearance.parts.filter(p => p.partId !== partId) });
                return;
            }
            if (selectionsInSlot.length >= MAX_RACE_PARTS) return;
        }
        const variants = getLpcPartVariants(part, bodyType);
        const prev = selectionsInSlot[0];
        const sel: LpcPartSelection = {
            partId,
            variant: variants.includes('default') ? undefined : (prev?.variant && variants.includes(prev.variant) ? prev.variant : variants[0]),
            color: part.tintable && !usesSkinColor(part) && !usesHairColor(part) ? prev?.color || '#7a5c3e' : undefined
        };
        update({ parts: slotDef.multi ? [...appearance.parts, sel] : [...others, sel] });
    };

    const patchSelection = (partId: string, patch: Partial<LpcPartSelection>) => {
        update({ parts: appearance.parts.map(p => (p.partId === partId ? { ...p, ...patch } : p)) });
    };

    return (
        <div className="space-y-3">
            <div className="flex gap-3 flex-col sm:flex-row">
                {showPreview && (
                    <SpriteSheetPreview url={buildLpcSpriteUrl('', appearance)} size={96} />
                )}
                <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px]">
                        <span className="text-slate-300 font-bold w-12 shrink-0">체형</span>
                        {(['male', 'female'] as LpcBodyType[]).map(bt => (
                            <button
                                key={bt}
                                type="button"
                                onClick={() => setBodyType(bt)}
                                className={`px-2.5 py-0.5 rounded-md font-bold border ${
                                    bodyType === bt ? 'bg-purple-600 border-purple-400 text-white' : 'bg-[#070b16] border-amber-200/15 text-slate-300'
                                }`}
                            >
                                {bt === 'male' ? '남성형' : '여성형'}
                            </button>
                        ))}
                    </div>
                    <ColorRow label="피부색" value={appearance.skinColor} presets={SKIN_COLOR_PRESETS} onPick={hex => update({ skinColor: hex })} />
                    <ColorRow label="머리색" value={appearance.hairColor} presets={HAIR_COLOR_PRESETS} onPick={hex => update({ hairColor: hex })} />
                </div>
            </div>

            {equipment && (
                <div className="bg-[#0c1324]/80 border border-amber-200/15 rounded-xl p-2 space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-300">
                        장비 외형 표시 <span className="text-slate-500 font-normal">(끄면 그 부위는 커스텀 외형이 보입니다)</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                        {LPC_EQUIP_SLOTS.map(({ slot, label }) => {
                            const item = equipment[slot];
                            const on = appearance.showEquipment?.[slot] !== false;
                            return (
                                <label
                                    key={slot}
                                    className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${
                                        on ? 'bg-cyan-900/40 border-cyan-500/60 text-cyan-100' : 'bg-[#070b16] border-amber-200/15 text-slate-400'
                                    }`}
                                    title={item ? `${item.name} (${item.rarity})` : '장착한 장비 없음'}
                                >
                                    <input
                                        type="checkbox"
                                        checked={on}
                                        onChange={e => update({ showEquipment: { ...(appearance.showEquipment || {}), [slot]: e.target.checked } })}
                                        className="accent-cyan-500"
                                    />
                                    {label}
                                    <span className="text-slate-400 font-normal truncate max-w-[90px]">{item ? item.name : '없음'}</span>
                                </label>
                            );
                        })}
                    </div>
                </div>
            )}

            <div className="flex flex-wrap gap-1">
                {LPC_SLOTS.map(s => {
                    const count = appearance.parts.filter(p => getLpcPart(p.partId)?.slot === s.slot).length;
                    return (
                        <button
                            key={s.slot}
                            type="button"
                            onClick={() => setActiveSlot(s.slot)}
                            className={`px-2 py-1 rounded-lg text-[11px] font-bold border ${
                                activeSlot === s.slot
                                    ? 'bg-cyan-600 border-cyan-400 text-white'
                                    : 'bg-[#0c1324] border-amber-200/15 text-slate-300 hover:text-white'
                            }`}
                        >
                            {s.label}
                            {count > 0 && <span className="ml-1 text-[9px] text-amber-300">●{s.multi ? count : ''}</span>}
                        </button>
                    );
                })}
            </div>

            {selectionsInSlot.map(sel => {
                const part = getLpcPart(sel.partId);
                if (!part) return null;
                const variants = getLpcPartVariants(part, bodyType).filter(v => v !== 'default');
                const ownColor = part.tintable && !usesSkinColor(part) && !usesHairColor(part);
                if (variants.length <= 1 && !ownColor) return null;
                return (
                    <div key={sel.partId} className="bg-[#0c1324]/80 border border-amber-200/15 rounded-xl p-2 space-y-1.5 text-[11px]">
                        <div className="font-bold text-slate-200 flex items-center gap-1">
                            <Shirt size={12} className="text-cyan-300" /> {part.name}
                        </div>
                        {ownColor && (
                            <label className="flex items-center gap-1.5 text-slate-300 font-bold">
                                색상
                                <input
                                    type="color"
                                    value={sel.color || '#7a5c3e'}
                                    onChange={e => patchSelection(sel.partId, { color: e.target.value })}
                                    className="w-6 h-6 rounded border border-amber-200/25 bg-transparent cursor-pointer"
                                />
                            </label>
                        )}
                        {variants.length > 1 && (
                            <div className="flex flex-wrap gap-1">
                                {variants.map(v => (
                                    <button
                                        key={v}
                                        type="button"
                                        onClick={() => patchSelection(sel.partId, { variant: v })}
                                        className={`px-1.5 py-0.5 rounded border ${
                                            sel.variant === v ? 'bg-amber-600 border-amber-400 text-white' : 'bg-[#070b16] border-amber-200/15 text-slate-300'
                                        }`}
                                    >
                                        {v.replace(/_/g, ' ')}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                );
            })}

            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-1.5 max-h-56 overflow-y-auto pr-1">
                {slotDef.optional && !slotDef.multi && (
                    <button
                        type="button"
                        onClick={() => selectPart(null)}
                        className={`p-1.5 rounded-lg border flex flex-col items-center gap-0.5 ${
                            selectionsInSlot.length === 0 ? 'bg-purple-600/25 border-amber-400' : 'bg-[#0c1324]/80 border-white/10 hover:border-amber-200/25'
                        }`}
                    >
                        <div className="w-12 h-12 flex items-center justify-center text-slate-500">
                            <Ban size={18} />
                        </div>
                        <span className="text-[9px] font-bold text-slate-300">없음</span>
                    </button>
                )}
                {slotParts.map(part => {
                    const active = selectionsInSlot.some(p => p.partId === part.id);
                    const thumb = getLpcPartThumbnailUrl(part, bodyType, selectionsInSlot.find(p => p.partId === part.id)?.variant);
                    return (
                        <button
                            key={part.id}
                            type="button"
                            onClick={() => selectPart(part.id)}
                            title={part.name}
                            className={`p-1.5 rounded-lg border flex flex-col items-center gap-0.5 ${
                                active ? 'bg-purple-600/25 border-amber-400' : 'bg-[#0c1324]/80 border-white/10 hover:border-amber-200/25'
                            }`}
                        >
                            <div
                                className="w-12 h-12 rounded bg-[#070b16]/70"
                                style={
                                    thumb
                                        ? {
                                              backgroundImage: `url(${thumb})`,
                                              backgroundSize: '144px 192px',
                                              backgroundPosition: '-48px 0px',
                                              imageRendering: 'pixelated'
                                          }
                                        : undefined
                                }
                            />
                            <span className="text-[9px] font-bold text-slate-300 truncate w-full text-center">{part.name}</span>
                        </button>
                    );
                })}
            </div>
            {slotDef.multi && (
                <p className="text-[10px] text-slate-400">종족 특징은 최대 {MAX_RACE_PARTS}개까지 함께 고를 수 있습니다. 다시 누르면 해제됩니다.</p>
            )}
        </div>
    );
};

export default LpcCustomizerSection;
