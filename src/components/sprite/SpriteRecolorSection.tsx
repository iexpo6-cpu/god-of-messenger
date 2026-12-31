import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Palette, Pipette, Plus, RotateCcw, Trash2, ArrowRight } from 'lucide-react';
import type { SpriteRecolorRule } from '../../types';
import { loadRpgSpriteImage } from '../../services/rpgSpriteManifest';
import {
    DEFAULT_RECOLOR_TOLERANCE,
    extractSpritePalette,
    rgbToHex
} from '../../services/spriteRecolorService';

interface Props {
    /** 색을 바꿀 원본 시트 주소 (색 교체가 적용되지 않은 주소) */
    baseUrl: string;
    rules: SpriteRecolorRule[];
    onChange: (rules: SpriteRecolorRule[]) => void;
}

const MAX_RULES = 8;

/**
 * 외형 변환 패널의 "색상 변경" 섹션.
 * 시트에서 많이 쓰인 색(팔레트)을 보여 주고, 색을 골라(또는 스포이드로 찍어) 새 색으로 바꾸는 규칙을 만든다.
 */
const SpriteRecolorSection: React.FC<Props> = ({ baseUrl, rules, onChange }) => {
    const [baseImg, setBaseImg] = useState<HTMLImageElement | null>(null);
    const [selectedFrom, setSelectedFrom] = useState<string>('');
    const [draftTo, setDraftTo] = useState<string>('#3b82f6');
    const [draftTolerance, setDraftTolerance] = useState<number>(DEFAULT_RECOLOR_TOLERANCE);
    const pickerRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        let alive = true;
        setBaseImg(null);
        setSelectedFrom('');
        if (!baseUrl) return;
        loadRpgSpriteImage(baseUrl).then(img => {
            if (alive) setBaseImg(img);
        });
        return () => {
            alive = false;
        };
    }, [baseUrl]);

    const palette = useMemo(() => (baseImg ? extractSpritePalette(baseImg, 16) : []), [baseImg]);

    // 스포이드용: 정면(아래 방향) 정지 프레임을 원본 크기로 그린다
    useEffect(() => {
        const canvas = pickerRef.current;
        if (!canvas || !baseImg || !baseImg.naturalWidth) return;
        const fw = baseImg.naturalWidth / 3;
        const fh = baseImg.naturalHeight / 4;
        canvas.width = fw;
        canvas.height = fh;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, fw, fh);
        ctx.drawImage(baseImg, fw, 0, fw, fh, 0, 0, fw, fh);
    }, [baseImg]);

    const existingRule = rules.find(r => r.from.toLowerCase() === selectedFrom.toLowerCase());

    const selectFrom = (hex: string) => {
        setSelectedFrom(hex);
        const rule = rules.find(r => r.from.toLowerCase() === hex.toLowerCase());
        setDraftTo(rule ? rule.to : hex);
        setDraftTolerance(rule ? rule.tolerance : DEFAULT_RECOLOR_TOLERANCE);
    };

    const handlePick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        const canvas = pickerRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const x = Math.floor(((e.clientX - rect.left) / rect.width) * canvas.width);
        const y = Math.floor(((e.clientY - rect.top) / rect.height) * canvas.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const px = ctx.getImageData(Math.max(0, x), Math.max(0, y), 1, 1).data;
        if (px[3] < 128) return; // 투명한 곳은 무시
        selectFrom(rgbToHex(px[0], px[1], px[2]));
    };

    const upsertRule = (patch: Partial<SpriteRecolorRule>) => {
        if (!selectedFrom) return;
        const next: SpriteRecolorRule = {
            from: selectedFrom,
            to: patch.to ?? draftTo,
            tolerance: patch.tolerance ?? draftTolerance
        };
        const others = rules.filter(r => r.from.toLowerCase() !== selectedFrom.toLowerCase());
        if (!existingRule && rules.length >= MAX_RULES) return;
        onChange(existingRule ? rules.map(r => (r === existingRule ? next : r)) : [...others, next]);
    };

    const removeRule = (rule: SpriteRecolorRule) => {
        onChange(rules.filter(r => r !== rule));
        if (rule.from.toLowerCase() === selectedFrom.toLowerCase()) setSelectedFrom('');
    };

    return (
        <div className="bg-[#070b16]/75 border border-cyan-500/30 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-black text-cyan-300 flex items-center gap-1.5">
                    <Palette size={13} /> 색상 변경 (머리·옷 등 원하는 색만 바꾸기)
                </span>
                {rules.length > 0 && (
                    <button
                        type="button"
                        onClick={() => {
                            onChange([]);
                            setSelectedFrom('');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#16203a] hover:bg-slate-700 text-slate-300 text-[11px] font-bold flex items-center gap-1"
                    >
                        <RotateCcw size={11} /> 원래 색으로
                    </button>
                )}
            </div>

            {!baseImg ? (
                <p className="text-[11px] text-slate-400">스프라이트를 불러오는 중...</p>
            ) : (
                <div className="flex gap-3 flex-col sm:flex-row">
                    <div className="flex flex-col items-center gap-1 shrink-0">
                        <canvas
                            ref={pickerRef}
                            onClick={handlePick}
                            className="w-24 h-24 rounded-lg bg-[#0c1324] border border-amber-200/15 cursor-crosshair"
                            style={{ imageRendering: 'pixelated' }}
                            title="바꾸고 싶은 부분을 클릭하면 그 색이 선택됩니다"
                        />
                        <span className="text-[10px] text-slate-400 flex items-center gap-1">
                            <Pipette size={10} /> 클릭해서 색 고르기
                        </span>
                    </div>

                    <div className="flex-1 space-y-2.5 min-w-0">
                        <div>
                            <div className="text-[11px] font-bold text-slate-300 mb-1">이 스프라이트에 쓰인 색</div>
                            <div className="flex flex-wrap gap-1.5">
                                {palette.map(c => {
                                    const active = selectedFrom.toLowerCase() === c.hex.toLowerCase();
                                    const hasRule = rules.some(r => r.from.toLowerCase() === c.hex.toLowerCase());
                                    return (
                                        <button
                                            key={c.hex}
                                            type="button"
                                            onClick={() => selectFrom(c.hex)}
                                            title={c.hex}
                                            className={`w-7 h-7 rounded-md border-2 relative ${
                                                active ? 'border-amber-400 scale-110' : 'border-amber-200/15 hover:border-slate-400'
                                            }`}
                                            style={{ backgroundColor: c.hex }}
                                        >
                                            {hasRule && (
                                                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-cyan-400 border border-[#070b16]" />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {selectedFrom && (
                            <div className="flex items-center gap-2 flex-wrap bg-[#0c1324]/90 border border-amber-200/15 rounded-xl p-2 text-[11px]">
                                <span className="w-6 h-6 rounded border border-amber-200/25" style={{ backgroundColor: selectedFrom }} />
                                <ArrowRight size={12} className="text-slate-400" />
                                <input
                                    type="color"
                                    value={draftTo}
                                    onChange={e => {
                                        setDraftTo(e.target.value);
                                        if (existingRule) upsertRule({ to: e.target.value });
                                    }}
                                    className="w-7 h-7 rounded border border-amber-200/25 bg-transparent cursor-pointer"
                                />
                                <label className="flex items-center gap-1.5 text-slate-300 font-bold">
                                    비슷한 색 범위
                                    <input
                                        type="range"
                                        min={0}
                                        max={100}
                                        value={draftTolerance}
                                        onChange={e => {
                                            const v = Number(e.target.value);
                                            setDraftTolerance(v);
                                            if (existingRule) upsertRule({ tolerance: v });
                                        }}
                                        className="w-24 accent-cyan-500"
                                    />
                                    <span className="font-mono text-[10px] text-cyan-300 w-6">{draftTolerance}</span>
                                </label>
                                {!existingRule && (
                                    <button
                                        type="button"
                                        onClick={() => upsertRule({})}
                                        disabled={rules.length >= MAX_RULES}
                                        className="px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white font-black flex items-center gap-1"
                                    >
                                        <Plus size={11} /> 이 색 바꾸기
                                    </button>
                                )}
                            </div>
                        )}

                        {rules.length > 0 && (
                            <div className="space-y-1">
                                <div className="text-[11px] font-bold text-slate-300">
                                    적용 중인 색 변경 ({rules.length}/{MAX_RULES})
                                </div>
                                {rules.map(rule => (
                                    <div
                                        key={rule.from}
                                        className="flex items-center gap-2 text-[11px] bg-[#0c1324]/70 border border-white/10 rounded-lg px-2 py-1"
                                    >
                                        <button type="button" onClick={() => selectFrom(rule.from)} className="flex items-center gap-1.5">
                                            <span className="w-5 h-5 rounded border border-amber-200/25" style={{ backgroundColor: rule.from }} />
                                            <ArrowRight size={11} className="text-slate-500" />
                                            <span className="w-5 h-5 rounded border border-amber-200/25" style={{ backgroundColor: rule.to }} />
                                        </button>
                                        <span className="text-slate-400">범위 {rule.tolerance}</span>
                                        <button
                                            type="button"
                                            onClick={() => removeRule(rule)}
                                            className="ml-auto text-slate-400 hover:text-rose-400"
                                            title="이 색 변경 삭제"
                                        >
                                            <Trash2 size={12} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default SpriteRecolorSection;
