import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Character, SimpleStudent } from '../types';
import { Trophy, Flag, Users, Zap, Shield, Swords, X, CheckCircle2 } from 'lucide-react';
import EventSceneStage from './EventSceneStage';
import ElementaryBackdrop from './ElementaryBackdrop';
import { applySportsDayResult, buildSportsDayScene } from '../services/elementaryEventService';
import type { EventSceneScript } from '../services/choiceEventScenes';

interface Props {
    character: Character;
    onClose: () => void;
    onUpdateCharacter: (nextChar: Character, logMsg: string) => void;
}

type Step = 'setup' | 'relay' | 'gourd' | 'spar' | 'ceremony' | 'done';

const ElementarySportsDayModal: React.FC<Props> = ({ character, onClose, onUpdateCharacter }) => {
    const classmates = useMemo(
        () => (character.schoolData?.classmates || []).filter(c => !c.isDead && !c.isEternalRival),
        [character.schoolData?.classmates]
    );
    const [step, setStep] = useState<Step>('setup');
    const [team, setTeam] = useState<'청군' | '백군'>('청군');
    const [partnerIds, setPartnerIds] = useState<string[]>(() => classmates.slice(0, 2).map(c => c.id));
    const [scores, setScores] = useState<{ relay: number; gourd: number; spar: number }>({ relay: 0, gourd: 0, spar: 0 });
    const [eventLog, setEventLog] = useState<string>('');
    const [ceremonyScript, setCeremonyScript] = useState<EventSceneScript | null>(null);
    const [finalSummary, setFinalSummary] = useState<string>('');

    // 1종목: 이어달리기 타이밍 바
    const [barPos, setBarPos] = useState<number>(10);
    const barDirRef = useRef<1 | -1>(1);
    const agi = character.stats?.agi || 10;
    const greenHalfWidth = Math.min(20, 10 + Math.floor(agi / 5));

    useEffect(() => {
        if (step !== 'relay') return;
        const id = window.setInterval(() => {
            setBarPos(prev => {
                let next = prev + barDirRef.current * 3.4;
                if (next >= 98) {
                    next = 98;
                    barDirRef.current = -1;
                } else if (next <= 2) {
                    next = 2;
                    barDirRef.current = 1;
                }
                return next;
            });
        }, 25);
        return () => window.clearInterval(id);
    }, [step]);

    // 2종목: 박 터뜨리기 (5초 클릭커)
    const [gourdHp, setGourdHp] = useState<number>(100);
    const [gourdTime, setGourdTime] = useState<number>(5.0);
    const gourdEndedRef = useRef<boolean>(false);

    useEffect(() => {
        if (step !== 'gourd') return;
        gourdEndedRef.current = false;
        setGourdHp(100);
        setGourdTime(5.0);
        const id = window.setInterval(() => {
            setGourdTime(prev => {
                const next = Math.max(0, +(prev - 0.1).toFixed(1));
                if (next <= 0 && !gourdEndedRef.current) {
                    gourdEndedRef.current = true;
                    window.clearInterval(id);
                    setGourdHp(curHp => {
                        const pts = curHp <= 0 ? 40 : curHp <= 35 ? 25 : 15;
                        setScores(s => ({ ...s, gourd: pts }));
                        setEventLog(curHp <= 0 ? '박이 화려하게 터지며 색종이가 쏟아졌습니다! (+40점)' : `박에 금이 갔습니다! (+${pts}점)`);
                        setStep('spar');
                        return curHp;
                    });
                }
                return next;
            });
        }, 100);
        return () => window.clearInterval(id);
    }, [step]);

    const togglePartner = (id: string) => {
        setPartnerIds(prev => {
            if (prev.includes(id)) return prev.filter(x => x !== id);
            if (prev.length >= 2) return [prev[1], id];
            return [...prev, id];
        });
    };

    const handleRelayStop = () => {
        const dist = Math.abs(barPos - 50);
        const pts = dist <= greenHalfWidth ? 40 : dist <= greenHalfWidth + 14 ? 25 : 15;
        setScores(s => ({ ...s, relay: pts }));
        setEventLog(
            pts >= 40
                ? '완벽한 바통 터치! 폭발적인 스퍼트로 1위로 결승선을 통과했습니다! (+40점)'
                : pts >= 25
                    ? '안정적인 바통 터치로 2위를 기록했습니다! (+25점)'
                    : '조금 엇박자가 났지만 끝까지 완주했습니다! (+15점)'
        );
        setStep('gourd');
    };

    const handleThrowBeanbag = () => {
        if (gourdEndedRef.current) return;
        const str = character.stats?.str || 10;
        const ctrl = character.stats?.ctrl || 10;
        const dmg = 6 + Math.floor((str + ctrl) / 8);
        setGourdHp(prev => {
            const next = Math.max(0, prev - dmg);
            if (next <= 0 && !gourdEndedRef.current) {
                gourdEndedRef.current = true;
                setScores(s => ({ ...s, gourd: 40 }));
                setEventLog('박이 통쾌하게 터졌습니다! (+40점)');
                setStep('spar');
            }
            return next;
        });
    };

    const handleSparTactic = (tactic: 'charge' | 'coop' | 'feint') => {
        const str = character.stats?.str || 10;
        const def = character.stats?.def || 10;
        const partnerBonus = partnerIds.length * 4;
        const base = tactic === 'coop' ? 24 + partnerBonus : tactic === 'charge' ? 20 + Math.floor(str / 4) : 22 + Math.floor((agi + def) / 6);
        const roll = Math.floor(Math.random() * 14);
        const sparPts = base + roll >= 32 ? 40 : 25;
        const nextScores = { ...scores, spar: sparPts };
        setScores(nextScores);

        const total = nextScores.relay + nextScores.gourd + sparPts;
        const won = total >= 85;

        const chosenPartners: SimpleStudent[] = classmates.filter(c => partnerIds.includes(c.id));
        const { nextChar, summary } = applySportsDayResult(character, { team, partnerIds, won });
        setFinalSummary(summary);
        onUpdateCharacter(nextChar, `[초급 가을 운동회] ${summary}`);
        setCeremonyScript(buildSportsDayScene(nextChar, chosenPartners, team, won));
        setStep('ceremony');
    };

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
        <div className="fixed inset-0 z-[1050] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm">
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
                    {eventLog && step !== 'setup' && step !== 'done' && (
                        <div className="p-3 rounded-xl bg-indigo-950/50 border border-indigo-500/30 text-xs text-indigo-200 font-medium">
                            {eventLog}
                        </div>
                    )}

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
                                onClick={() => setStep('relay')}
                                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-sm shadow-lg"
                            >
                                🏃 운동회 개회! (1종목 이어달리기)
                            </button>
                        </>
                    )}

                    {step === 'relay' && (
                        <div className="space-y-4">
                            <div className="text-sm font-black text-white">1종목: 청백 이어달리기</div>
                            <p className="text-xs text-slate-300">움직이는 바가 중앙 녹색 구간에 들어왔을 때 <strong>배턴 터치!</strong>를 누르세요.</p>
                            <div className="relative h-8 rounded-full bg-slate-900 border border-white/15 overflow-hidden">
                                <div
                                    className="absolute top-0 bottom-0 bg-emerald-500/40 border-x border-emerald-400"
                                    style={{ left: `${50 - greenHalfWidth}%`, width: `${greenHalfWidth * 2}%` }}
                                />
                                <div
                                    className="absolute top-1 bottom-1 w-2.5 -ml-1.25 rounded-full bg-amber-300 shadow-[0_0_10px_#fcd34d]"
                                    style={{ left: `${barPos}%` }}
                                />
                            </div>
                            <button
                                onClick={handleRelayStop}
                                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm"
                            >
                                ⚡ 배턴 터치!
                            </button>
                        </div>
                    )}

                    {step === 'gourd' && (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <div className="text-sm font-black text-white">2종목: 박 터뜨리기</div>
                                <span className="text-xs font-bold text-amber-300">남은 시간: {gourdTime.toFixed(1)}초</span>
                            </div>
                            <div className="p-4 rounded-xl bg-slate-900/90 border border-white/10 text-center space-y-2">
                                <div className="text-3xl">{gourdHp > 50 ? '🎈' : gourdHp > 0 ? '💥' : '🎉'}</div>
                                <div className="text-xs font-bold text-slate-300">박 내구도: {gourdHp}%</div>
                                <div className="w-full h-3 rounded-full bg-slate-800 overflow-hidden">
                                    <div className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all" style={{ width: `${gourdHp}%` }} />
                                </div>
                            </div>
                            <button
                                onClick={handleThrowBeanbag}
                                className="w-full py-3.5 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-[0.98] text-white font-black text-sm"
                            >
                                🎯 콩주머니 던지기! (연타)
                            </button>
                        </div>
                    )}

                    {step === 'spar' && (
                        <div className="space-y-3">
                            <div className="text-sm font-black text-white">3종목: 청백 팀 협동 모의 대련</div>
                            <p className="text-xs text-slate-300">마지막 종목! 우리 팀 전술을 선택하세요.</p>
                            <div className="grid grid-cols-1 gap-2">
                                <button
                                    onClick={() => handleSparTactic('charge')}
                                    className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 hover:border-rose-400 text-left flex items-center gap-3"
                                >
                                    <Swords size={18} className="text-rose-400 shrink-0" />
                                    <div>
                                        <div className="text-xs font-bold text-white">정면 돌파 전술</div>
                                        <div className="text-[10px] text-slate-400">STR 기반의 힘찬 돌격</div>
                                    </div>
                                </button>
                                <button
                                    onClick={() => handleSparTactic('coop')}
                                    className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/40 hover:border-emerald-400 text-left flex items-center gap-3"
                                >
                                    <Users size={18} className="text-emerald-400 shrink-0" />
                                    <div>
                                        <div className="text-xs font-bold text-white">학우와 협동 연계</div>
                                        <div className="text-[10px] text-slate-400">선택한 반 친구들과 호흡을 맞춰 협공</div>
                                    </div>
                                </button>
                                <button
                                    onClick={() => handleSparTactic('feint')}
                                    className="p-3 rounded-xl bg-sky-950/50 border border-sky-500/40 hover:border-sky-400 text-left flex items-center gap-3"
                                >
                                    <Shield size={18} className="text-sky-400 shrink-0" />
                                    <div>
                                        <div className="text-xs font-bold text-white">수비 후 페인트 역습</div>
                                        <div className="text-[10px] text-slate-400">AGI·DEF 기반의 빈틈 노리기</div>
                                    </div>
                                </button>
                            </div>
                        </div>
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
