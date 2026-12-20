import React, { useState } from 'react';
import { LogOut, ShieldCheck, X } from 'lucide-react';
import { Character, ClassTier, Companion } from '../types';
import { COMBAT_STYLE_CONFIG } from '../constants';
import { getCompanionCP } from '../services/companionGrowthService';
import { assignRecruit, getAssignBlockReason, MAX_SQUAD, sendBackRecruits } from '../services/militaryRecruitService';
import { resolveEntityRpgSprite } from '../services/rpgSpriteManifest';
import { getSpriteCssUrl } from '../services/spriteRecolorService';
import ActionResultModal, { ResultData } from './ActionResultModal';

interface Props {
    character: Character;
    recruit: Companion;
    onClose: () => void;
    onUpdateCharacter: (newChar: Character, logMsg: string) => void;
    /** 돌려보내기 직전에 불린다 (캔버스에서 걸어 나가는 연출용) */
    onSendBack?: (recruit: Companion) => void;
}

const STAT_ROWS: { key: 'str' | 'int' | 'wis' | 'def' | 'agi' | 'ctrl'; label: string }[] = [
    { key: 'str', label: '힘' },
    { key: 'int', label: '지력' },
    { key: 'wis', label: '지능' },
    { key: 'def', label: '방어' },
    { key: 'agi', label: '민첩' },
    { key: 'ctrl', label: '제어' }
];

const Info: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
    <div className="bg-[#070b16] border border-white/10 rounded-lg px-3 py-2 min-w-0">
        <div className="text-[11px] text-slate-400">{label}</div>
        <div className="text-xs font-bold text-slate-100 break-words">{value}</div>
    </div>
);

/** 소집된 부대원의 상세 정보 — 배속하거나 돌려보낸다 (군대 캔버스와 군대 창이 같이 쓴다) */
const MilitaryRecruitModal: React.FC<Props> = ({ character, recruit, onClose, onUpdateCharacter, onSendBack }) => {
    const [result, setResult] = useState<ResultData | null>(null);
    const [portraitFailed, setPortraitFailed] = useState(false);

    const { stats } = recruit;
    const spriteUrl = resolveEntityRpgSprite(recruit as any, character.currentLocation?.region, recruit.nation).url;
    const style = recruit.combatStyle ? COMBAT_STYLE_CONFIG[recruit.combatStyle] : undefined;
    const blockReason = getAssignBlockReason(character, recruit);
    const maxStat = Math.max(1, ...STAT_ROWS.map(s => Number(stats[s.key]) || 0));
    const classSteps = [
        { label: '1차', name: recruit.firstClassName },
        { label: '2차', name: recruit.secondClassName },
        { label: '3차', name: recruit.lastClassName },
        { label: '최종', name: recruit.finalClassName }
    ].filter(s => s.name);

    const handleAssign = () => {
        if (result || blockReason) return;
        setResult({
            type: 'success',
            title: '부대원 배속 완료',
            message: `${recruit.name} 대원이 분대에 배속되었습니다.`,
            items: [
                { label: '계급', after: recruit.militaryRank || '이등병' },
                { label: '레벨', after: `${recruit.level}` },
                { label: '분대 인원', after: `${(character.companions || []).length + 1} / ${MAX_SQUAD}명` }
            ]
        });
        onUpdateCharacter(assignRecruit(character, recruit), `[군대 영입] ${recruit.name} ${recruit.militaryRank}을(를) 부대에 배속했습니다.`);
    };

    const handleSendBack = () => {
        onSendBack?.(recruit);
        onUpdateCharacter(sendBackRecruits(character, [recruit.id]), `[군대] ${recruit.name} ${recruit.militaryRank}을(를) 원래 부대로 돌려보냈습니다.`);
        onClose();
    };

    if (result) return <ActionResultModal data={result} onClose={onClose} />;

    return (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in duration-150">
            <div className="bg-[#0c1324] border border-sky-500/50 rounded-2xl w-full max-w-lg shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)] overflow-hidden flex flex-col max-h-[92vh]">
                <div className="p-4 bg-gradient-to-r from-sky-950/70 to-[#0c1324] border-b border-sky-900/60 flex items-start gap-3 shrink-0">
                    {/* 초상화를 못 불러오면 맵에서 보던 도트 모습이 보인다 */}
                    <div
                        className="w-16 h-16 rounded-xl bg-[#070b16] border border-sky-500/40 overflow-hidden shrink-0"
                        style={{ backgroundImage: `url(${getSpriteCssUrl(spriteUrl)})`, backgroundSize: '300% 400%', backgroundPosition: '50% 0%', imageRendering: 'pixelated' }}
                    >
                        {recruit.visualUrl && !portraitFailed && (
                            <img src={recruit.visualUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" onError={() => setPortraitFailed(true)} />
                        )}
                    </div>
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-base font-bold text-white">{recruit.name}</h3>
                            <span className="text-[11px] font-bold bg-sky-950 text-sky-300 px-2 py-0.5 rounded border border-sky-800">{recruit.militaryRank}</span>
                        </div>
                        <p className="text-xs text-slate-300 mt-1">Lv.{recruit.level} {recruit.classType}</p>
                        <p className="text-xs text-amber-300 font-bold">전투력 {getCompanionCP(recruit).toLocaleString()}</p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="닫기" className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-[#16203a] shrink-0">
                        <X size={18} />
                    </button>
                </div>

                <div className="p-4 space-y-3 overflow-y-auto custom-scrollbar">
                    <p className="bg-[#070b16] p-3 rounded-xl border border-white/10 text-sm text-slate-200">
                        "충성! {recruit.militaryRank} {recruit.name}, 명을 받들겠습니다!"
                    </p>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        <Info label="성별 · 나이" value={`${recruit.gender} · ${recruit.age}`} />
                        <Info label="소속 국가" value={recruit.nation || '-'} />
                        <Info label="성격" value={recruit.personality} />
                        <Info label="공적치" value={(recruit.merit || 0).toLocaleString()} />
                        <Info label="호감도 · 충성도" value={`${recruit.affection ?? 0} · ${recruit.loyalty ?? 0}`} />
                        <Info label="신력 계통" value={recruit.shinryokuType || '미개방'} />
                    </div>

                    <div className="bg-[#070b16] border border-white/10 rounded-xl p-3 space-y-2">
                        <div className="flex justify-between text-xs font-bold">
                            <span className="text-rose-300">HP {(stats.maxHp || stats.hp).toLocaleString()}</span>
                            <span className="text-sky-300">MP {(stats.maxMp || stats.mp).toLocaleString()}</span>
                        </div>
                        {STAT_ROWS.map(s => {
                            const v = Number(stats[s.key]) || 0;
                            return (
                                <div key={s.key} className="flex items-center gap-2 text-xs">
                                    <span className="w-8 text-slate-400 shrink-0">{s.label}</span>
                                    <div className="flex-1 h-1.5 rounded-full bg-[#16203a] overflow-hidden">
                                        <div className="h-full bg-sky-500" style={{ width: `${(v / maxStat) * 100}%` }} />
                                    </div>
                                    <span className="w-14 text-right font-bold text-slate-100 shrink-0">{v.toLocaleString()}</span>
                                </div>
                            );
                        })}
                    </div>

                    <div className="bg-[#070b16] border border-white/10 rounded-xl p-3 text-xs">
                        <div className="text-slate-400 mb-1">전투 계열</div>
                        {style ? (
                            <>
                                <div className={`font-bold ${style.color}`}>{style.label} <span className="text-slate-400 font-normal">· {style.specialtyText}</span></div>
                                <p className="text-slate-300 mt-1 leading-relaxed">{style.description}</p>
                                <p className="text-emerald-300 mt-1">{style.bonusDescription}</p>
                            </>
                        ) : (
                            <p className="text-slate-300">아직 없음 (레벨 31부터 정해집니다)</p>
                        )}
                    </div>

                    <div className="bg-[#070b16] border border-white/10 rounded-xl p-3 text-xs">
                        <div className="text-slate-400 mb-1">클래스 해방</div>
                        {classSteps.length > 0 ? (
                            classSteps.map(s => (
                                <div key={s.label} className="text-slate-100"><span className="text-slate-400">{s.label}</span> {s.name}</div>
                            ))
                        ) : (
                            <p className="text-slate-300">{recruit.classTier === ClassTier.NONE ? '아직 해방하지 않았습니다' : recruit.classTier}</p>
                        )}
                    </div>

                    {blockReason && <p className="text-xs text-rose-300 bg-rose-950/40 border border-rose-800/60 rounded-xl p-3 leading-relaxed">{blockReason}</p>}
                </div>

                <div className="p-4 bg-[#070b16] border-t border-white/10 flex gap-2 shrink-0">
                    <button type="button" onClick={handleSendBack} className="flex-1 py-3 rounded-xl bg-[#16203a] hover:bg-slate-700 border border-white/10 text-slate-200 text-sm font-bold flex items-center justify-center gap-1.5">
                        <LogOut size={15} /> 돌려보내기
                    </button>
                    <button type="button" onClick={handleAssign} disabled={Boolean(blockReason)} className="flex-1 py-3 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:bg-[#16203a] disabled:text-slate-500 disabled:cursor-not-allowed text-white text-sm font-bold flex items-center justify-center gap-1.5">
                        <ShieldCheck size={15} /> 부대에 배속
                    </button>
                </div>
            </div>
        </div>
    );
};

export default MilitaryRecruitModal;
