import React, { useMemo, useState } from 'react';
import { Character, SimpleStudent } from '../types';
import { Trophy, Flag, Users, Zap, X, CheckCircle2 } from 'lucide-react';
import EventSceneStage from './EventSceneStage';
import ElementaryBackdrop from './ElementaryBackdrop';
import SportsDayCanvas, { SportsDayScores } from './school/SportsDayCanvas';
import { applySportsDayResult, buildSportsDayScene } from '../services/elementaryEventService';
import { processTimeSkip } from '../services/timeEngine';
import type { EventSceneScript } from '../services/choiceEventScenes';

interface Props {
    character: Character;
    onClose: () => void;
    onUpdateCharacter: (nextChar: Character, logMsg: string) => void;
}

type Step = 'setup' | 'games' | 'ceremony' | 'done';

const ElementarySportsDayModal: React.FC<Props> = ({ character, onClose, onUpdateCharacter }) => {
    const classmates = useMemo(
        () => (character.schoolData?.classmates || []).filter(c => !c.isDead && !c.isEternalRival),
        [character.schoolData?.classmates]
    );
    const [step, setStep] = useState<Step>('setup');
    const [team, setTeam] = useState<'청군' | '백군'>('청군');
    const [partnerIds, setPartnerIds] = useState<string[]>(() => classmates.slice(0, 2).map(c => c.id));
    const [scores, setScores] = useState<{ relay: number; gourd: number; spar: number }>({ relay: 0, gourd: 0, spar: 0 });
    const [ceremonyScript, setCeremonyScript] = useState<EventSceneScript | null>(null);
    const [finalSummary, setFinalSummary] = useState<string>('');

    // 경기 중 부모가 다시 그려져도 같은 배열을 넘기도록 고정 (배열이 바뀌면 경기 화면이 다시 준비됨)
    const gamePartners = useMemo(() => classmates.filter(c => partnerIds.includes(c.id)), [classmates, partnerIds]);
    const gameOpponents = useMemo(() => classmates.filter(c => !partnerIds.includes(c.id) && !c.isRival), [classmates, partnerIds]);
    const gameRival = useMemo(() => classmates.find(c => c.isRival && !partnerIds.includes(c.id)) || null, [classmates, partnerIds]);

    const togglePartner = (id: string) => {
        setPartnerIds(prev => {
            if (prev.includes(id)) return prev.filter(x => x !== id);
            if (prev.length >= 2) return [prev[1], id];
            return [...prev, id];
        });
    };

    const handleGamesFinish = (final: SportsDayScores) => {
        setScores(final);
        const total = final.relay + final.gourd + final.spar;
        const won = total >= 85;
        const chosenPartners: SimpleStudent[] = classmates.filter(c => partnerIds.includes(c.id));
        const { nextChar, summary } = applySportsDayResult(character, { team, partnerIds, won });
        const { updatedCharacter, systemLogs } = processTimeSkip(nextChar, 1);
        setFinalSummary(summary);
        onUpdateCharacter(
            updatedCharacter,
            `[초급 가을 운동회] ${summary} (날짜 변경: ${updatedCharacter.currentDate})${systemLogs.length > 0 ? '\n' + systemLogs.slice(0, 1).join('\n') : ''}`
        );
        setCeremonyScript(buildSportsDayScene(updatedCharacter, chosenPartners, team, won));
        setStep('ceremony');
    };

    if (step === 'games') {
        return (
            <SportsDayCanvas
                character={character}
                team={team}
                partners={gamePartners}
                opponents={gameOpponents}
                rival={gameRival}
                onFinish={handleGamesFinish}
            />
        );
    }

    if (step === 'ceremony' && ceremonyScript) {
        return (
            <EventSceneStage
                script={ceremonyScript}
                character={character}
                onDone={() => setStep('done')}
                finishLabel="결과 보기"
                approachText="운동회 시상식이 시작된다…"
                zIndex={1100}
            />
        );
    }

    return (
        <div className="game-overlay fixed inset-0 z-[1050] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm">
            <div className="w-full max-w-lg bg-[#0c1324] border border-amber-400/30 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                <div className="p-4 bg-gradient-to-r from-sky-950 via-[#0c1324] to-amber-950/60 border-b border-white/10 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 bg-amber-500/20 border border-amber-400/40 rounded-xl text-amber-300">
                            <Flag size={18} />
                        </div>
                        <div>
                            <div className="text-[10px] font-bold text-amber-300 uppercase">초급학교 {character.schoolData?.grade || 1}학년 시즌 이벤트</div>
                            <h3 className="text-base font-black text-white">가을 대운동회 (청백전)</h3>
                        </div>
                    </div>
                    {step === 'setup' && (
                        <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-white rounded-lg bg-white/5">
                            <X size={18} />
                        </button>
                    )}
                </div>

                {/* 학교 운동장 비주얼 배너 */}
                <div className="relative h-24 sm:h-28 border-b border-white/10 overflow-hidden shrink-0">
                    <ElementaryBackdrop variant="sports_field" compact />
                    <div className="relative z-10 h-full flex items-end justify-between px-4 pb-2">
                        <span className="px-2 py-0.5 rounded-full bg-black/55 border border-white/20 text-[10px] font-bold text-amber-200">
                            🏟️ 초급학교 대운동장
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-black/55 border border-white/20 text-[10px] font-bold text-sky-200">
                            {team} · 합산 {scores.relay + scores.gourd + scores.spar}점
                        </span>
                    </div>
                </div>

                <div className="p-4 sm:p-5 overflow-y-auto space-y-4">

                    {step === 'setup' && (
                        <>
                            <div>
                                <div className="text-xs font-bold text-slate-300 mb-2">1. 소속 팀 선택</div>
                                <div className="grid grid-cols-2 gap-2.5">
                                    {(['청군', '백군'] as const).map(t => (
                                        <button
                                            key={t}
                                            onClick={() => setTeam(t)}
                                            className={`p-3 rounded-xl border font-bold text-sm transition-all ${
                                                team === t
                                                    ? t === '청군'
                                                        ? 'bg-sky-900/60 border-sky-400 text-sky-200'
                                                        : 'bg-slate-100/15 border-white text-white'
                                                    : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10'
                                            }`}
                                        >
                                            {t === '청군' ? '🔵 청군' : '⚪ 백군'}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <div className="text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5">
                                    <Users size={14} className="text-amber-300" />
                                    2. 함께 뛸 반 친구 선택 (최대 2명)
                                </div>
                                {classmates.length === 0 ? (
                                    <p className="text-xs text-slate-400">같은 반 친구가 없어 혼자 출전합니다.</p>
                                ) : (
                                    <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                                        {classmates.slice(0, 8).map(c => {
                                            const picked = partnerIds.includes(c.id);
                                            return (
                                                <button
                                                    key={c.id}
                                                    onClick={() => togglePartner(c.id)}
                                                    className={`p-2.5 rounded-xl border text-left text-xs transition-all ${
                                                        picked
                                                            ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                                                            : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                                                    }`}
                                                >
                                                    <div className="font-bold truncate">{c.name}</div>
                                                    <div className="text-[10px] text-slate-400">호감도 {c.affection || 0}</div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            <button
                                onClick={() => setStep('games')}
                                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-sm shadow-lg"
                            >
                                🏃 운동장으로 입장! (이어달리기 → 박 터뜨리기 → 기마전)
                            </button>
                        </>
                    )}


                    {step === 'done' && (
                        <div className="space-y-4 text-center py-2">
                            <Trophy size={40} className="mx-auto text-amber-400" />
                            <div className="text-base font-black text-white">가을 운동회 폐회!</div>
                            <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-xs text-emerald-200 font-bold flex items-center justify-center gap-2">
                                <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
                                <span>{finalSummary}</span>
                            </div>
                            <div className="text-[11px] text-slate-400 flex items-center justify-center gap-1">
                                <Zap size={12} className="text-amber-300" /> 시상식 장면이 추억 앨범에 저장되었습니다.
                            </div>
                            <button
                                onClick={onClose}
                                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm"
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

export default ElementarySportsDayModal;
