import React, { useMemo, useState } from 'react';
import { Character, SimpleStudent } from '../types';
import { Sparkles, Music, Wand2, Theater, Users, X, CheckCircle2 } from 'lucide-react';
import EventSceneStage from './EventSceneStage';
import ElementaryBackdrop from './ElementaryBackdrop';
import { applyFestivalResult, buildFestivalScene, FestivalKind, FestivalQuality } from '../services/elementaryEventService';
import type { EventSceneScript } from '../services/choiceEventScenes';

interface Props {
    character: Character;
    onClose: () => void;
    onUpdateCharacter: (nextChar: Character, logMsg: string) => void;
}

type Step = 'setup' | 'rehearsal' | 'stage' | 'done';

const FESTIVAL_OPTIONS: { kind: FestivalKind; title: string; desc: string; icon: React.ReactNode }[] = [
    { kind: 'play', title: '영웅 연극 무대', desc: '초대 신의 사자 이야기를 극으로 꾸며 무대에 올립니다 (WIS·AGI)', icon: <Theater size={18} className="text-amber-300" /> },
    { kind: 'music', title: '합창 & 악기 연주', desc: '학우와 화음을 맞춰 아름다운 가을 선율을 들려줍니다 (WIS·CTRL)', icon: <Music size={18} className="text-sky-300" /> },
    { kind: 'magic', title: '미니 신력 시연회', desc: '기초 신력과 마법 불꽃으로 화려한 볼거리를 선보입니다 (INT·CTRL)', icon: <Wand2 size={18} className="text-purple-300" /> }
];

const ElementaryFestivalModal: React.FC<Props> = ({ character, onClose, onUpdateCharacter }) => {
    const classmates = useMemo(
        () => (character.schoolData?.classmates || []).filter(c => !c.isDead && !c.isEternalRival),
        [character.schoolData?.classmates]
    );
    const [step, setStep] = useState<Step>('setup');
    const [kind, setKind] = useState<FestivalKind>('play');
    const [partnerId, setPartnerId] = useState<string>(classmates[0]?.id || '');
    const [stageScript, setStageScript] = useState<EventSceneScript | null>(null);
    const [finalSummary, setFinalSummary] = useState<string>('');

    const handleRehearsal = (focus: 'harmony' | 'flashy') => {
        const statVal =
            kind === 'magic'
                ? character.stats?.int || 10
                : kind === 'music'
                    ? character.stats?.ctrl || 10
                    : character.stats?.wis || 10;
        const partner = classmates.find(c => c.id === partnerId) || null;
        const affBonus = (partner?.affection || 0) >= 30 ? 15 : 0;
        const score = statVal + affBonus + (focus === 'harmony' ? 14 : 10) + Math.floor(Math.random() * 15);
        const quality: FestivalQuality = score >= 36 ? 'S' : score >= 24 ? 'A' : 'B';

        const { nextChar, summary } = applyFestivalResult(character, {
            kind,
            partnerId: partner?.id,
            quality
        });
        setFinalSummary(summary);
        onUpdateCharacter(nextChar, `[초급 학예회] ${summary}`);
        setStageScript(buildFestivalScene(nextChar, partner, kind, quality));
        setStep('stage');
    };

    if (step === 'stage' && stageScript) {
        return (
            <EventSceneStage
                script={stageScript}
                character={character}
                onDone={() => setStep('done')}
                finishLabel="무대 마치기"
                approachText="학예회 막이 오른다…"
                zIndex={1100}
            />
        );
    }

    return (
        <div className="fixed inset-0 z-[1050] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm">
            <div className="w-full max-w-lg bg-[#0c1324] border border-purple-400/30 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                <div className="p-4 bg-gradient-to-r from-purple-950 via-[#0c1324] to-amber-950/50 border-b border-white/10 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 bg-purple-500/20 border border-purple-400/40 rounded-xl text-purple-300">
                            <Sparkles size={18} />
                        </div>
                        <div>
                            <div className="text-[10px] font-bold text-purple-300 uppercase">초급학교 {character.schoolData?.grade || 1}학년 시즌 이벤트</div>
                            <h3 className="text-base font-black text-white">가을 학예회 발표</h3>
                        </div>
                    </div>
                    {step === 'setup' && (
                        <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-white rounded-lg bg-white/5">
                            <X size={18} />
                        </button>
                    )}
                </div>

                {/* 학교 강당 무대 비주얼 배너 */}
                <div className="relative h-24 sm:h-28 border-b border-white/10 overflow-hidden shrink-0">
                    <ElementaryBackdrop variant="auditorium_stage" compact />
                    <div className="relative z-10 h-full flex items-end justify-between px-4 pb-2">
                        <span className="px-2 py-0.5 rounded-full bg-black/60 border border-amber-400/30 text-[10px] font-bold text-amber-200">
                            🎭 초급학교 대강당 특설 무대
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-black/60 border border-purple-400/30 text-[10px] font-bold text-purple-200">
                            {FESTIVAL_OPTIONS.find(o => o.kind === kind)?.title}
                        </span>
                    </div>
                </div>

                <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
                    {step === 'setup' && (
                        <>
                            <div>
                                <div className="text-xs font-bold text-slate-300 mb-2">1. 발표 종목 선택</div>
                                <div className="space-y-2">
                                    {FESTIVAL_OPTIONS.map(opt => (
                                        <button
                                            key={opt.kind}
                                            onClick={() => setKind(opt.kind)}
                                            className={`w-full p-3 rounded-xl border text-left flex items-center gap-3 transition-all ${
                                                kind === opt.kind
                                                    ? 'bg-purple-500/20 border-purple-400 text-white'
                                                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                                            }`}
                                        >
                                            <div className="p-2 rounded-lg bg-black/30 shrink-0">{opt.icon}</div>
                                            <div>
                                                <div className="text-xs font-bold">{opt.title}</div>
                                                <div className="text-[10px] text-slate-400 mt-0.5">{opt.desc}</div>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <div className="text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5">
                                    <Users size={14} className="text-purple-300" />
                                    2. 함께 무대에 설 학우 선택
                                </div>
                                {classmates.length === 0 ? (
                                    <p className="text-xs text-slate-400">같은 반 친구가 없어 단독 무대로 진행합니다.</p>
                                ) : (
                                    <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
                                        {classmates.slice(0, 8).map(c => (
                                            <button
                                                key={c.id}
                                                onClick={() => setPartnerId(c.id)}
                                                className={`p-2.5 rounded-xl border text-left text-xs transition-all ${
                                                    partnerId === c.id
                                                        ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                                                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                                                }`}
                                            >
                                                <div className="font-bold truncate">{c.name}</div>
                                                <div className="text-[10px] text-slate-400">호감도 {c.affection || 0}</div>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <button
                                onClick={() => setStep('rehearsal')}
                                className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-400 hover:to-pink-400 text-white font-black text-sm shadow-lg"
                            >
                                🎬 리허설 시작하기
                            </button>
                        </>
                    )}

                    {step === 'rehearsal' && (
                        <div className="space-y-3">
                            <div className="text-sm font-black text-white">무대 직전 마지막 리허설</div>
                            <p className="text-xs text-slate-300">본 무대에 오르기 전, 마지막 연습 방향을 고르세요.</p>
                            <button
                                onClick={() => handleRehearsal('harmony')}
                                className="w-full p-3.5 rounded-xl bg-emerald-950/50 border border-emerald-500/40 hover:border-emerald-400 text-left"
                            >
                                <div className="text-xs font-bold text-emerald-200">🤝 파트너와 호흡을 꼼꼼히 맞춘다</div>
                                <div className="text-[10px] text-slate-400 mt-0.5">안정적인 완성도와 팀워크를 높입니다.</div>
                            </button>
                            <button
                                onClick={() => handleRehearsal('flashy')}
                                className="w-full p-3.5 rounded-xl bg-amber-950/50 border border-amber-500/40 hover:border-amber-400 text-left"
                            >
                                <div className="text-xs font-bold text-amber-200">✨ 과감하고 화려한 연출에 도전한다</div>
                                <div className="text-[10px] text-slate-400 mt-0.5">강렬한 임팩트로 관객의 시선을 사로잡습니다.</div>
                            </button>
                        </div>
                    )}

                    {step === 'done' && (
                        <div className="space-y-4 text-center py-2">
                            <Sparkles size={40} className="mx-auto text-purple-300" />
                            <div className="text-base font-black text-white">학예회 발표 완료!</div>
                            <div className="p-3.5 rounded-xl bg-purple-950/40 border border-purple-500/40 text-xs text-purple-200 font-bold flex items-center justify-center gap-2">
                                <CheckCircle2 size={16} className="text-purple-300 shrink-0" />
                                <span>{finalSummary}</span>
                            </div>
                            <div className="text-[11px] text-slate-400">공연 장면이 추억 앨범에 저장되었습니다.</div>
                            <button
                                onClick={onClose}
                                className="w-full py-2.5 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-black text-sm"
                            >
                                교정으로 돌아가기
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ElementaryFestivalModal;
