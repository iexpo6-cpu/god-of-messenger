import React, { useState, useEffect } from 'react';
import { Character, ClassTier } from '../types';
import { SHINRYOKU_AFFINITY } from '../constants';
import { generateClassSuggestion, generateClassDescriptionOnly, generateClassNameOnlySuggestion } from '../services/geminiService';
import { Sparkles, Crown, Flame, Zap, Snowflake, Mountain, Eclipse, Sword, Activity, Droplets, Wind, Hammer, Sun, Moon, Leaf, Loader2, Brain, Sparkle, X, Stars } from 'lucide-react';
import ActionResultModal, { ResultData } from './ActionResultModal';
import TheaterFirst from './stage/TheaterFirst';
import type { TheaterRequest } from '../services/theaterScripts';

interface Props {
  tier: ClassTier;
  initialName?: string;
  initialDesc?: string;
  onClose?: () => void;
  onSubmit: (name: string, description: string, shinryokuType?: string) => void;
  /** 있으면 전직 확정 때 변신 연출을 먼저 보여 준다 */
  character?: Character;
  /** 동료가 전직할 때 그 동료 (없으면 플레이어) */
  subject?: any;
}

const SHINRYOKU_TYPES = [
  { id: '화염계', name: '화염계', icon: Flame, desc: '모든 것을 태우는 불꽃' },
  { id: '광휘계', name: '광휘계', icon: Sparkles, desc: '어둠을 밝히는 성스러운 빛' },
  { id: '전격계', name: '전격계', icon: Zap, desc: '파괴적인 뇌전' },
  { id: '빙결계', name: '빙결계', icon: Snowflake, desc: '절대영도의 한기' },
  { id: '대지계', name: '대지계', icon: Mountain, desc: '흔들리지 않는 대지' },
  { id: '암흑계', name: '암흑계', icon: Eclipse, desc: '깊은 심연의 어둠' },
  { id: '무기강화계', name: '무기강화계', icon: Sword, desc: '무기에 신력을 집중' },
  { id: '신체강화계', name: '신체강화계', icon: Activity, desc: '신체 능력의 한계 돌파' },
  { id: '해수계', name: '해수계', icon: Droplets, desc: '바다와 물의 힘' },
  { id: '질풍계', name: '질풍계', icon: Wind, desc: '몰아치는 바람의 힘' },
  { id: '강철계', name: '강철계', icon: Hammer, desc: '무엇보다 단단한 강철' },
  { id: '태양계', name: '태양계', icon: Sun, desc: '태양의 뜨거운 힘' },
  { id: '월광계', name: '월광계', icon: Moon, desc: '은은한 달의 기운' },
  { id: '초화계', name: '초화계', icon: Leaf, desc: '생명을 피워내는 자연의 힘' },
];

const ClassEvolutionModal: React.FC<Props> = ({ tier, initialName = '', initialDesc = '', onClose, onSubmit, character, subject }) => {
  const [upScene, setUpScene] = useState<TheaterRequest | null>(null);
  const [name, setName] = useState(initialName);
  const [desc, setDesc] = useState(initialDesc);
  const [selectedType, setSelectedType] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDescLoading, setIsDescLoading] = useState(false);
  const [isNameLoading, setIsNameLoading] = useState(false);
  const [actionResult, setActionResult] = useState<ResultData | null>(null);

  useEffect(() => {
    if (initialName) setName(initialName);
    if (initialDesc) setDesc(initialDesc);
  }, [initialName, initialDesc]);

  const isFirstClass = tier === ClassTier.FIRST;

  const handleAiSuggestion = async () => {
      if (isFirstClass && !selectedType) {
          setActionResult({
              type: 'warning',
              title: '신력 계통 미선택',
              message: '먼저 신력 계통을 선택해주세요.'
          });
          return;
      }
      
      setIsGenerating(true);
      const typeToUse = selectedType || "기존 계통";
      const result = await generateClassSuggestion(typeToUse);
      if (result) {
          setName(result.name);
          setDesc(result.description);
      }
      setIsGenerating(false);
  };

  const handleNameSuggestion = async () => {
      if (!desc.trim()) {
          setActionResult({
              type: 'warning',
              title: '입력 필요',
              message: '먼저 능력 묘사를 입력해주세요.'
          });
          return;
      }
      if (isFirstClass && !selectedType) {
          setActionResult({
              type: 'warning',
              title: '신력 계통 미선택',
              message: '먼저 신력 계통을 선택해주세요.'
          });
          return;
      }

      setIsNameLoading(true);
      const typeToUse = selectedType || "기존 계통";
      try {
          const suggestedName = await generateClassNameOnlySuggestion(desc, tier, typeToUse);
          setName(suggestedName);
      } catch (e) {
          setActionResult({
              type: 'failure',
              title: '추천 오류',
              message: '이름을 추천받는 중에 오류가 발생했습니다.'
          });
      } finally {
          setIsNameLoading(false);
      }
  };

  const handleDescSuggestion = async () => {
      if (!name.trim()) {
          setActionResult({
              type: 'warning',
              title: '입력 필요',
              message: '먼저 새로운 클래스 이름을 입력해주세요.'
          });
          return;
      }
      if (isFirstClass && !selectedType) {
          setActionResult({
              type: 'warning',
              title: '신력 계통 미선택',
              message: '먼저 신력 계통을 선택해주세요.'
          });
          return;
      }

      setIsDescLoading(true);
      const typeToUse = selectedType || "기존 계통";
      try {
          const suggestedDesc = await generateClassDescriptionOnly(name, tier, typeToUse);
          setDesc(suggestedDesc);
      } catch (e) {
          setActionResult({
              type: 'failure',
              title: '추천 오류',
              message: '설명을 추천받는 중에 오류가 발생했습니다.'
          });
      } finally {
          setIsDescLoading(false);
      }
  };

  const getThemeVars = () => {
    switch (tier) {
      case ClassTier.FIRST:
        return {
          wrapper: "border-emerald-500/50 shadow-[0_0_30px_rgba(16,185,129,0.2)]",
          bgOverlay: "from-emerald-900/20 to-teal-900/10",
          iconColor: "text-emerald-400",
          title: "text-emerald-100",
          subtitle: "text-emerald-400 border-emerald-500/30 bg-emerald-950/50",
          btnBg: "from-emerald-700 to-teal-600 hover:from-emerald-600 hover:to-teal-500",
          glow: "bg-emerald-500/10",
          inputFocus: "focus:border-emerald-500",
          label: "text-emerald-300/80"
        };
      case ClassTier.SECOND:
        return {
          wrapper: "border-blue-500/60 shadow-[0_0_40px_rgba(59,130,246,0.3)]",
          bgOverlay: "from-blue-900/30 to-indigo-900/20",
          iconColor: "text-blue-400",
          title: "text-blue-100",
          subtitle: "text-blue-400 border-blue-500/30 bg-blue-950/50",
          btnBg: "from-blue-700 to-indigo-600 hover:from-blue-600 hover:to-indigo-500",
          glow: "bg-blue-500/10",
          inputFocus: "focus:border-blue-500",
          label: "text-blue-300/80"
        };
      case ClassTier.LAST:
        return {
          wrapper: "border-rose-500/80 shadow-[0_0_50px_rgba(244,63,94,0.4)]",
          bgOverlay: "from-rose-900/40 to-red-900/20",
          iconColor: "text-rose-400",
          title: "text-rose-100",
          subtitle: "text-rose-400 border-rose-500/30 bg-rose-950/50",
          btnBg: "from-rose-700 to-red-600 hover:from-rose-600 hover:to-red-500",
          glow: "bg-rose-500/15",
          inputFocus: "focus:border-rose-500",
          label: "text-rose-300/80"
        };
      case ClassTier.FINAL:
        return {
          wrapper: "border-amber-400 shadow-[0_0_80px_rgba(245,158,11,0.6)] ring-1 ring-fuchsia-500/30",
          bgOverlay: "from-purple-900/60 via-fuchsia-900/20 to-amber-900/40",
          iconColor: "text-amber-400",
          title: "text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-fuchsia-200 to-amber-200 animate-pulse",
          subtitle: "text-amber-400 border-amber-400/50 bg-amber-950/50 shadow-[0_0_15px_rgba(245,158,11,0.3)]",
          btnBg: "from-amber-600 via-fuchsia-600 to-purple-600 hover:from-amber-500 hover:via-fuchsia-500 hover:to-purple-500 bg-[length:200%_auto] animate-gradient",
          glow: "bg-fuchsia-500/20",
          inputFocus: "focus:border-amber-400 focus:ring-1 focus:ring-amber-400",
          label: "text-amber-300/80"
        };
      default:
        return {
          wrapper: "border-slate-500/50 shadow-lg",
          bgOverlay: "from-slate-900/20 to-transparent",
          iconColor: "text-slate-400",
          title: "text-slate-100",
          subtitle: "text-slate-400 border-slate-500/30 bg-slate-950/50",
          btnBg: "from-slate-700 to-slate-600 hover:from-slate-600 hover:to-slate-500",
          glow: "bg-transparent",
          inputFocus: "focus:border-slate-500",
          label: "text-slate-400"
        };
    }
  };

  const theme = getThemeVars();
  /** 단계별 빛깔 (후광·테두리) */
  const tierHex =
    tier === ClassTier.FIRST ? '16,185,129'
    : tier === ClassTier.SECOND ? '59,130,246'
    : tier === ClassTier.LAST ? '244,63,94'
    : tier === ClassTier.FINAL ? '245,158,11'
    : '148,163,184';
  const who = subject?.name || character?.name || '';
  const currentJob = (subject?.job ?? character?.job) || '';
  const selectedTypeInfo = SHINRYOKU_TYPES.find(t => t.id === selectedType);
  const selectedAffinity = selectedType ? SHINRYOKU_AFFINITY[selectedType] : undefined;
  const canSubmit = !!name.trim() && !!desc.trim() && !(isFirstClass && !selectedType);
  const stepNo = (n: number) => (isFirstClass ? n : n - 1);

  const StepTitle = ({ n, title, right }: { n: number; title: string; right?: React.ReactNode }) => (
    <div className="flex items-center justify-between gap-2 mb-2">
      <div className="flex items-center gap-2 min-w-0">
        <span
          className="w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-[11px] font-black font-cinzel border"
          style={{ borderColor: `rgba(${tierHex},.6)`, background: `rgba(${tierHex},.12)`, color: `rgb(${tierHex})` }}
        >
          {n}
        </span>
        <h3 className="text-sm font-extrabold text-white truncate">{title}</h3>
      </div>
      {right}
    </div>
  );

  return (
    <div className="game-overlay fixed inset-0 z-[250] flex items-end sm:items-center justify-center bg-black/90 backdrop-blur-md sm:p-4 animate-in fade-in duration-300">
      {upScene && <TheaterFirst request={upScene} onDone={() => { setUpScene(null); onSubmit(name, desc, selectedType); }} />}
      {actionResult && (
        <ActionResultModal
          data={actionResult}
          onClose={() => setActionResult(null)}
        />
      )}

      <div
        className="w-full sm:max-w-2xl max-h-[94dvh] sm:max-h-[92vh] flex flex-col relative overflow-hidden rounded-t-3xl sm:rounded-3xl border bg-slate-950 animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-300"
        style={{ borderColor: `rgba(${tierHex},.45)`, boxShadow: `0 0 60px rgba(${tierHex},.25), 0 30px 80px rgba(0,0,0,.7)` }}
      >
        {/* 머리: 후광 + 단계 메달 */}
        <div className="relative shrink-0 overflow-hidden px-5 pt-6 pb-5 text-center">
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ background: `radial-gradient(ellipse at 50% 0%, rgba(${tierHex},.38), transparent 65%), linear-gradient(to bottom, rgba(${tierHex},.10), transparent)` }}
          />
          {tier === ClassTier.FINAL && (
            <div
              className="absolute inset-0 pointer-events-none opacity-60 animate-pulse"
              style={{ backgroundImage: 'radial-gradient(1px 1px at 20% 30%, #fde68a, transparent), radial-gradient(1px 1px at 70% 20%, #f5d0fe, transparent), radial-gradient(1.5px 1.5px at 85% 60%, #fde68a, transparent), radial-gradient(1px 1px at 35% 75%, #f5d0fe, transparent), radial-gradient(1.5px 1.5px at 55% 45%, #fff, transparent)' }}
            />
          )}
          {/* 빛줄기 */}
          <div
            className="absolute left-1/2 -top-10 w-[420px] h-[260px] -translate-x-1/2 pointer-events-none opacity-40 animate-[spin_40s_linear_infinite]"
            style={{ background: `conic-gradient(from 0deg, transparent 0 8%, rgba(${tierHex},.35) 10%, transparent 12% 33%, rgba(${tierHex},.3) 35%, transparent 37% 58%, rgba(${tierHex},.35) 60%, transparent 62% 83%, rgba(${tierHex},.3) 85%, transparent 87%)`, maskImage: 'radial-gradient(circle, #000 20%, transparent 70%)', WebkitMaskImage: 'radial-gradient(circle, #000 20%, transparent 70%)' }}
          />

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="absolute top-3 right-3 z-20 w-9 h-9 rounded-full flex items-center justify-center bg-black/40 border border-white/10 text-slate-300 hover:text-white hover:border-white/30 transition-colors"
              aria-label="닫기"
            >
              <X size={18} />
            </button>
          )}

          <div className="relative">
            <div
              className="mx-auto w-16 h-16 rounded-full flex items-center justify-center border-2"
              style={{ borderColor: `rgba(${tierHex},.8)`, background: `radial-gradient(circle, rgba(${tierHex},.35), rgba(2,6,23,.9) 70%)`, boxShadow: `0 0 30px rgba(${tierHex},.5)` }}
            >
              {tier === ClassTier.FINAL
                ? <Stars size={30} className={`${theme.iconColor} animate-spin-slow`} />
                : <Crown size={28} className={theme.iconColor} />}
            </div>
            <div className="mt-3 text-[10px] tracking-[0.45em] font-cinzel" style={{ color: `rgba(${tierHex},.95)` }}>CLASS AWAKENING</div>
            <h2 className={`mt-1 text-2xl sm:text-3xl font-black ${theme.title}`}>클래스 해방 및 각성</h2>
            <div className="mt-2 flex items-center justify-center gap-2 flex-wrap">
              <span className={`px-3 py-0.5 rounded-full text-[11px] sm:text-xs font-bold tracking-widest border ${theme.subtitle}`}>
                {tier} 해방
              </span>
              {who && (
                <span className="text-[11px] sm:text-xs text-slate-300">
                  <b className="text-white">{who}</b>
                  {currentJob && <span className="text-slate-400"> · 지금 {currentJob}</span>}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 본문 */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-4 sm:px-6 pb-4 space-y-3 text-left">
          {isFirstClass && (
            <section className="rounded-2xl border border-white/10 bg-white/[.03] p-3 sm:p-4">
              <StepTitle n={1} title="근원이 될 신력 계통" right={<span className="text-[10.5px] text-slate-500 shrink-0">잠재된 힘을 깨울 시간입니다</span>} />
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                {SHINRYOKU_TYPES.map((type) => {
                  const Icon = type.icon;
                  const isSelected = selectedType === type.id;
                  return (
                    <button
                      key={type.id}
                      type="button"
                      onClick={() => setSelectedType(type.id)}
                      title={type.desc}
                      className={`flex flex-col items-center justify-center gap-1 py-2 rounded-xl border transition-all ${
                        isSelected
                          ? 'bg-emerald-500/15 border-emerald-300/80 text-emerald-100 shadow-[0_0_14px_rgba(16,185,129,.35)]'
                          : 'bg-slate-900/70 border-white/10 text-slate-400 hover:text-slate-200 hover:border-white/25'
                      }`}
                    >
                      <Icon size={17} />
                      <span className="text-[10px] font-bold whitespace-nowrap">{type.name.replace('계', '')}</span>
                    </button>
                  );
                })}
              </div>
              {/* 고른 계통 설명 + 상성 (모바일도 볼 수 있게 항상 표시) */}
              <div className="mt-2.5 rounded-xl border border-white/10 bg-black/30 px-3 py-2 min-h-[52px]">
                {selectedTypeInfo ? (
                  <>
                    <div className="flex items-center gap-2 text-[12px]">
                      <selectedTypeInfo.icon size={14} className="text-emerald-300 shrink-0" />
                      <b className="text-emerald-100">{selectedTypeInfo.name}</b>
                      <span className="text-slate-400 truncate">{selectedTypeInfo.desc}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[11px]">
                      <span><span className="text-green-400 font-bold">우세</span> <span className="text-slate-300">{selectedAffinity?.strong.join(', ') || '-'}</span></span>
                      <span><span className="text-red-400 font-bold">열세</span> <span className="text-slate-300">{selectedAffinity?.weak.join(', ') || '-'}</span></span>
                    </div>
                  </>
                ) : (
                  <p className="text-[11.5px] text-slate-500 leading-[36px] text-center">계통을 하나 고르면 설명과 상성이 여기 나와요.</p>
                )}
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-white/10 bg-white/[.03] p-3 sm:p-4">
            <StepTitle
              n={stepNo(2)}
              title="새로운 클래스 이름"
              right={
                <button
                  type="button"
                  onClick={handleNameSuggestion}
                  disabled={isNameLoading || !desc.trim() || (isFirstClass && !selectedType)}
                  className="text-[10.5px] flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 transition-colors disabled:opacity-30 shrink-0"
                >
                  {isNameLoading ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
                  묘사로 이름 추천
                </button>
              }
            />
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isFirstClass ? "예: 화염 검사" : "클래스 이름 입력"}
              className={`w-full bg-slate-950/80 border border-white/10 rounded-xl px-3.5 py-3 text-white ${theme.inputFocus} outline-none transition-all font-black text-base`}
            />
          </section>

          <section className="rounded-2xl border border-white/10 bg-white/[.03] p-3 sm:p-4">
            <StepTitle
              n={stepNo(3)}
              title="능력에 대한 묘사"
              right={
                <button
                  type="button"
                  onClick={handleDescSuggestion}
                  disabled={isDescLoading || !name.trim() || (isFirstClass && !selectedType)}
                  className="text-[10.5px] flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 transition-colors disabled:opacity-30 shrink-0"
                >
                  {isDescLoading ? <Loader2 size={11} className="animate-spin" /> : <Sparkle size={11} />}
                  이름으로 묘사 추천
                </button>
              }
            />
            <textarea
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder={isFirstClass ? "예: 불꽃을 검에 휘감아 폭발적인 화염 타격을 입힌다." : "능력 묘사 입력"}
              className={`w-full bg-slate-950/80 border border-white/10 rounded-xl px-3.5 py-3 text-slate-200 ${theme.inputFocus} outline-none transition-all resize-none h-24 text-sm leading-relaxed`}
            />
          </section>

          <button
            type="button"
            onClick={handleAiSuggestion}
            disabled={isGenerating || (isFirstClass && !selectedType)}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-dashed border-indigo-400/40 bg-indigo-500/[.07] hover:bg-indigo-500/[.14] text-indigo-200 text-[12px] font-bold transition-colors disabled:opacity-40"
          >
            {isGenerating ? <Loader2 size={14} className="animate-spin" /> : <Brain size={14} />}
            AI에게 이름과 묘사 함께 추천받기
          </button>
        </div>

        {/* 아래 고정 줄 */}
        <div
          className="shrink-0 flex gap-2 px-4 sm:px-6 pt-3 border-t border-white/10 bg-slate-950/95"
          style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
        >
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="w-1/3 py-3 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-slate-300 font-bold text-sm transition-colors"
            >
              나중에
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (name.trim() && desc.trim()) {
                if (isFirstClass && !selectedType) return;
                if (upScene) return;
                if (character) {
                  // 해방 장면이 끝나면 전직 확정
                  setUpScene({ kind: 'classUp', tier, className: name.trim(), person: subject || undefined });
                } else {
                  onSubmit(name, desc, selectedType);
                }
              }
            }}
            disabled={!canSubmit}
            className={`${onClose ? 'flex-1' : 'w-full'} py-3 rounded-xl bg-gradient-to-r ${theme.btnBg} text-white font-black text-sm sm:text-base flex items-center justify-center gap-2 border border-white/15 transition-all active:scale-[.98] disabled:opacity-45 disabled:cursor-not-allowed`}
            style={canSubmit ? { boxShadow: `0 6px 26px rgba(${tierHex},.45)` } : undefined}
          >
            {tier === ClassTier.FINAL ? <Stars size={18} className="animate-spin-slow" /> : <Sparkles size={18} />}
            <span>{name.trim() ? `'${name.trim()}'(으)로 각성` : '각성 완료'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ClassEvolutionModal;
