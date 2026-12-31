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
            <div className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] w-full max-w-lg bg-[#cfd9e6]   rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                <div className="bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] border-b border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.55)] p-4   flex items-center justify-between    ">
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-xl border bg-amber-100 border-amber-400 text-amber-700"><Plane size={18} /></div>
                        <div>
                            <div className="text-[10px] font-bold text-[#3d4b61]">고급학교 {state.grade}학년</div>
                            <h3 className="text-base font-black text-white [text-shadow:0_1px_0_#173a66]">수학여행</h3>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-1.5 text-[#5b6a82] hover:text-[#2b3648] rounded-lg bg-white"><X size={18} /></button>
                </div>
                <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
                    {step === 'setup' && (
                        <>
                            {state.done ? (
                                <div className="text-xs text-amber-700">
                                    수학여행은 이미 다녀왔습니다. ({state.trip?.nation} {state.trip?.city}, 견문 {state.trip?.insight}/7)
                                </div>
                            ) : !state.eligible ? (
                                <div className="text-xs text-amber-700">수학여행은 고급학교 2학년부터 갈 수 있습니다.</div>
                            ) : (
                                <>
                                    <div className="p-4 rounded-xl bg-gradient-to-br from-sky-50 to-amber-50 border border-[#c3cdda] text-center space-y-1">
                                        <div className="text-[11px] text-sky-700 font-bold">이번 수학여행 행선지</div>
                                        <div className="text-2xl font-black text-[#2b3648]">✈ {dest.nation} · {dest.city}</div>
                                        <div className="text-[11px] text-[#3d4b61]">명소: {dest.landmark}</div>
                                    </div>
                                    <p className="text-xs text-[#3d4b61] leading-relaxed">
                                        반 친구들, 담임 선생님과 함께 버스를 타고 이웃 나라 수도에 갑니다. 그 도시를 직접 걸어 다니며 상업지구 특산품 거리와 거리를 구경하고,
                                        거주지구에서 현지 학생을 만나고, 학교 지구에서 현지 고급학교를 견학하고, 도시 거리에서 기념사진을 찍으세요. 다 둘러봤으면 🚌 버스 집합. 재학 중 한 번뿐입니다.
                                    </p>
                                    <div className="text-[11px] text-[#5b6a82]">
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
                            <div className="text-base font-black text-[#2b3648]">수학여행 다녀왔습니다!</div>
                            <div className="p-3.5 rounded-xl bg-white border border-[#c3cdda] text-xs text-[#2b3648] font-bold flex items-center justify-center gap-2">
                                <CheckCircle2 size={16} className="text-amber-700 shrink-0" />
                                <span>{summary}</span>
                            </div>
                            <button onClick={onClose} className="w-full py-2.5 rounded-xl bg-[#e3e8ef] hover:bg-slate-600 text-[#2b3648] font-black text-sm">교정으로 돌아가기</button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SchoolTripModal;
