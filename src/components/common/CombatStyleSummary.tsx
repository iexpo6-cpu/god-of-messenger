/**
 * 전투 계열 요약 카드 (동료 정보 창과 스킬북이 같이 쓴다)
 * 이름·특화 무기·보너스 한 줄, 그 아래 액티브·장착·보유 세 줄만 보여 준다.
 */
import React from 'react';
import { CombatStyle, SkillType } from '../../types';
import { COMBAT_STYLE_CONFIG } from '../../constants';
import { getCombatStyleSkillSet } from '../../combatStyleSkills';
import { getCombatStyleBonusDetails } from '../../utils/combatStyleUtils';

/** 줄 이름표가 이미 알려 주므로 설명 앞의 [장착 효과] 같은 말머리는 뗀다 */
export const plainEffect = (text?: string) => (text || '').replace(/^\s*\[[^\]]*\]\s*/, '');

const THEMES = {
    light: { card: 'bg-white border-[#c3cdda]', line: 'border-[#e3e8ef]', title: 'text-[#2b3648]', text: 'text-[#3d4b61]', sub: 'text-[#6b7a90]', bonus: 'bg-emerald-100 text-emerald-800', tag: ['bg-amber-100 text-amber-800', 'bg-cyan-100 text-cyan-800', 'bg-indigo-100 text-indigo-800'], button: 'border-[#c3cdda] text-[#3d4b61]' },
    dark: { card: 'bg-[#0c1324]/80 border-white/10', line: 'border-white/10', title: 'text-slate-100', text: 'text-slate-300', sub: 'text-slate-400', bonus: 'bg-emerald-950/50 text-emerald-300', tag: ['bg-amber-950/60 text-amber-300', 'bg-cyan-950/60 text-cyan-300', 'bg-indigo-950/60 text-indigo-300'], button: 'border-amber-200/20 text-slate-300' },
};

interface Props {
    style: CombatStyle;
    dark?: boolean;
    /** 이름·무기·보너스만 (스킬 세 줄 생략) */
    compact?: boolean;
    element?: string;
    shortcutNo?: number;
    onShortcut?: () => void;
    children?: React.ReactNode;
}

export const CombatStyleSummary: React.FC<Props> = ({ style, dark, compact, element, shortcutNo, onShortcut, children }) => {
    const cfg = COMBAT_STYLE_CONFIG[style];
    if (!cfg) return null;
    const t = THEMES[dark ? 'dark' : 'light'];
    const set = getCombatStyleSkillSet(style, cfg.tier || 1);
    const bonus = getCombatStyleBonusDetails(style).bonusTextList
        .map(s => s.replace('특화 무기 장착 시 기본 공격력/마법력', '공격력·마법력'))
        .join(' · ');
    const active = set.equippedActive;

    const row = (index: number, tag: string, name: string, desc: string, extra?: React.ReactNode) => (
        <div className={`flex gap-2 pt-2 border-t ${t.line}`}>
            <span className={`shrink-0 w-10 h-5 flex items-center justify-center rounded text-[10px] font-bold ${t.tag[index]}`}>{tag}</span>
            <div className="min-w-0 flex-1">
                <div className={`text-xs font-bold ${t.title}`}>{name}</div>
                {extra}
                <p className={`text-[11px] leading-relaxed ${t.sub}`}>{desc}</p>
            </div>
        </div>
    );

    return (
        <div className={`rounded-xl border p-3 space-y-2 ${t.card}`}>
            <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className={`text-sm font-black ${t.title}`}>{cfg.label} <span className={`text-[11px] font-bold ${t.sub}`}>{cfg.tier}차</span></span>
                <span className={`text-[11px] ${t.text}`}>특화 무기: <strong>{cfg.specialtyText.replace(/ 특화$/, '')}</strong></span>
            </div>
            <div className={`rounded-lg px-2.5 py-1.5 text-[11px] leading-relaxed ${t.bonus}`}>
                <strong>특화 무기를 들면</strong> {bonus}
            </div>

            {!compact && (
                <>
                    {row(0, '액티브', active.name, active.description, (
                        <div className={`flex items-center gap-2 flex-wrap text-[11px] ${t.text}`}>
                            <span>
                                {active.type === SkillType.PHYSICAL ? '물리' : '마법'} · {active.targetType === 'aoe' ? '전체' : '단일'} · MP {active.mpCost} · 위력 {active.powerRatio}%{element ? ` · ${element}` : ''}
                            </span>
                            {onShortcut && (
                                <button type="button" onClick={onShortcut} className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${t.button}`}>
                                    {shortcutNo ? `숏컷 #${shortcutNo}` : '숏컷 등록'}
                                </button>
                            )}
                        </div>
                    ))}
                    {row(1, '장착', set.equippedPassive.name, plainEffect(set.equippedPassive.description))}
                    {row(2, '보유', set.learnedPassive.name, plainEffect(set.learnedPassive.description))}
                </>
            )}
            {children}
        </div>
    );
};

export default CombatStyleSummary;
