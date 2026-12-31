/**
 * 고급학교 수학여행 창: 행선지 안내 → 행선지 도시 견학(실제 도시 캔버스) → 결과
 */
import React, { useState } from 'react';
import { Character } from '../types';
import { Plane, X, CheckCircle2 } from 'lucide-react';
import SchoolTripTour from './school/SchoolTripTour';
import { applySchoolTripResult, getSchoolTripState, pickTripDestination, TripDestination } from '../services/highSchoolEventService';

interface Props {
    character: Character;
    onClose: () => void;
    onUpdateCharacter: (nextChar: Character, logMsg: string) => void;
}

const SchoolTripModal: React.FC<Props> = ({ character, onClose, onUpdateCharacter }) => {
    const state = getSchoolTripState(character);
    const [dest] = useState<TripDestination>(() => pickTripDestination(character));
    const [step, setStep] = useState<'setup' | 'play' | 'done'>('setup');
    const [summary, setSummary] = useState('');

    if (step === 'play') {
        return (
            <SchoolTripTour
                character={character}
                dest={dest}
                onUpdateCharacter={onUpdateCharacter}
                onFinish={o => {
                    const r = applySchoolTripResult(character, o);
                    onUpdateCharacter(r.nextChar, `[고급 수학여행] ${r.summary}`);
                    setSummary(r.summary);
                    setStep('done');
                }}
            />
        );
    }

    return (
        <div className="game-overlay fixed inset-0 z-[1050] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm">
            <div className="w-full max-w-lg bg-[#0c1324] border border-amber-400/30 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                <div className="p-4 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-amber-950 via-[#0c1324] to-sky-950/60">
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-xl border bg-amber-500/20 border-amber-400/40 text-amber-300"><Plane size={18} /></div>
                        <div>
                            <div className="text-[10px] font-bold text-slate-300">고급학교 {state.grade}학년</div>
                            <h3 className="text-base font-black text-white">수학여행</h3>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-white rounded-lg bg-white/5"><X size={18} /></button>
                </div>
                <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
                    {step === 'setup' && (
                        <>
                            {state.done ? (
                                <div className="text-xs text-amber-300">
                                    수학여행은 이미 다녀왔습니다. ({state.trip?.nation} {state.trip?.city}, 견문 {state.trip?.insight}/7)
                                </div>
                            ) : !state.eligible ? (
                                <div className="text-xs text-amber-300">수학여행은 고급학교 2학년부터 갈 수 있습니다.</div>
                            ) : (
                                <>
                                    <div className="p-4 rounded-xl bg-gradient-to-br from-sky-900/50 to-amber-900/30 border border-white/10 text-center space-y-1">
                                        <div className="text-[11px] text-sky-200 font-bold">이번 수학여행 행선지</div>
                                        <div className="text-2xl font-black text-white">✈ {dest.nation} · {dest.city}</div>
                                        <div className="text-[11px] text-slate-300">명소: {dest.landmark}</div>
                                    </div>
                                    <p className="text-xs text-slate-300 leading-relaxed">
                                        반 친구들, 담임 선생님과 함께 버스를 타고 이웃 나라 수도에 갑니다. 그 도시를 직접 걸어 다니며 상업지구 특산품 거리와 거리를 구경하고,
                                        거주지구에서 현지 학생을 만나고, 학교 지구에서 현지 고급학교를 견학하고, 도시 거리에서 기념사진을 찍으세요. 다 둘러봤으면 🚌 버스 집합. 재학 중 한 번뿐입니다.
                                    </p>
                                    <div className="text-[11px] text-slate-400">
                                        보상: 견문(교류·특산품·사진, 최대 7)에 따라 WIS·INT 영구 상승과 평판, 특산품 아이템, 현지 학생 친구
                                    </div>
                                    <button onClick={() => setStep('play')} className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-sm">
                                        🚌 수학여행 출발!
                                    </button>
                                </>
                            )}
                        </>
                    )}
                    {step === 'done' && (
                        <div className="space-y-4 text-center py-2">
                            <div className="text-base font-black text-white">수학여행 다녀왔습니다!</div>
                            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 text-xs text-slate-100 font-bold flex items-center justify-center gap-2">
                                <CheckCircle2 size={16} className="text-amber-300 shrink-0" />
                                <span>{summary}</span>
                            </div>
                            <button onClick={onClose} className="w-full py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-black text-sm">교정으로 돌아가기</button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SchoolTripModal;
