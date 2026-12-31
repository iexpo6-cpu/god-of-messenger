import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

const BASE = 'A visual effect sprite sheet for a 2D RPG skill, drawn on one flat solid pure magenta (#FF00FF) background. A strict grid of equal square cells with no gaps, lines, numbers, text, borders or shadows. Each cell is one animation frame, read left to right then top to bottom. The effect is centered in every cell and never touches the cell edge. No characters, no floor.';

/** 프레임 이펙트 제작용 추천 공용 프롬프트 (생성 도구에 붙여 넣는다) */
export const FRAME_EFFECT_PROMPTS = [
    { id: 'slash', label: '베기·참격 (8프레임)', text: `${BASE} 4 columns and 2 rows (8 frames): a glowing diagonal sword slash arc that appears thin, sweeps wide and bright, then fades into sparks. Color: bright cyan and white.` },
    { id: 'burst', label: '폭발·타격 (9프레임)', text: `${BASE} 3 columns and 3 rows (9 frames): an impact explosion that starts as a small flash, expands into a fiery burst with a shockwave ring, then dissolves into smoke and embers. Color: orange, yellow and red.` },
    { id: 'magic', label: '마법진·기둥 (12프레임)', text: `${BASE} 4 columns and 3 rows (12 frames): a magic circle that draws itself, then a pillar of light erupts upward from it, then fades into floating particles. Color: purple and gold.` },
    { id: 'projectile', label: '탄환·화살 궤적 (6프레임)', text: `${BASE} 3 columns and 2 rows (6 frames): a glowing energy bolt flying to the right with a long trail, getting brighter, then bursting at the end. Color: bright green and white.` },
    { id: 'heal', label: '회복·버프 (8프레임)', text: `${BASE} 4 columns and 2 rows (8 frames): soft rising light rings and sparkles that swirl upward and gently fade out. Color: warm white and light green.` }
];

const FrameEffectPromptPanel: React.FC = () => {
    const [copied, setCopied] = useState('');
    const copy = async (id: string, text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(id);
            setTimeout(() => setCopied(''), 1800);
        } catch {
            setCopied('');
        }
    };
    return (
        <details className="bg-[#070b16]/75 border border-indigo-500/30 rounded-2xl">
            <summary className="cursor-pointer select-none px-4 py-2.5 text-sm font-black text-indigo-300">
                ✨ 추천 프롬프트 (그림 생성 도구에 붙여 넣어 프레임 이펙트 시트를 만드세요)
            </summary>
            <div className="px-4 pb-4 space-y-2">
                <p className="text-xs text-slate-400 leading-relaxed">
                    생성한 시트는 아래 &quot;스프라이트 시트&quot; 기능으로 칸 수를 맞춰 프레임으로 나눌 수 있습니다. 배경이 마젠타(#FF00FF)이므로 배경 투명화를 함께 쓰세요.
                </p>
                {FRAME_EFFECT_PROMPTS.map(p => (
                    <div key={p.id} className="bg-[#0c1324] border border-amber-200/15 rounded-xl p-2.5">
                        <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-xs font-bold text-amber-200">{p.label}</span>
                            <button type="button" onClick={() => copy(p.id, p.text)} className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-500 text-white text-xs font-black flex items-center gap-1">
                                {copied === p.id ? <Check size={12} /> : <Copy size={12} />} {copied === p.id ? '복사됨' : '복사'}
                            </button>
                        </div>
                        <p className="text-xs leading-relaxed text-slate-400 select-text max-h-16 overflow-y-auto">{p.text}</p>
                    </div>
                ))}
            </div>
        </details>
    );
};

export default FrameEffectPromptPanel;
