import React from 'react';
import { Clock, Moon, ShieldAlert, ArrowRight, X, Sparkles, Store } from 'lucide-react';
import { StandardFacilityType, getFacilityOperatingState } from '../services/facilityOperatingService';

interface FacilityClosedModalProps {
    isOpen: boolean;
    onClose: () => void;
    facilityType: StandardFacilityType;
    currentTime?: string;
    onGoToBackAlley?: () => void;
}

export const FacilityClosedModal: React.FC<FacilityClosedModalProps> = ({
    isOpen,
    onClose,
    facilityType,
    currentTime,
    onGoToBackAlley
}) => {
    if (!isOpen) return null;

    const state = getFacilityOperatingState(facilityType, currentTime);

    let facilityTitle = '시설';
    switch (facilityType) {
        case 'Commercial': facilityTitle = '일반 상점 및 시장'; break;
        case 'Military': facilityTitle = '국가 군사 사령부'; break;
        case 'Mercenary': facilityTitle = '용병 길드 접수처'; break;
        case 'Academic': facilityTitle = '학교 및 학술원'; break;
        case 'Imperial': facilityTitle = '성전 및 공식 집무실'; break;
    }

    return (
        <div className="game-overlay fixed inset-0 z-[120] flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 xs:p-4 animate-in fade-in duration-200">
            <div className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] w-full max-w-md bg-[#cfd9e6] border-2  rounded-3xl  flex flex-col overflow-hidden text-slate-100">
                {/* 상단 헤더 */}
                <div className="bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] border-b border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.55)] relative p-5      border-indigo-500/30 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-indigo-100 border border-indigo-400 flex items-center justify-center text-indigo-700 shadow-inner">
                            <Moon size={22} className="animate-pulse" />
                        </div>
                        <div>
                            <span className="text-[10px] font-bold text-amber-700 px-2 py-0.5 rounded-full bg-amber-100 border border-amber-400 inline-block mb-0.5">
                                {state.statusLabel}
                            </span>
                            <h3 className="text-base sm:text-lg font-black text-white [text-shadow:0_1px_0_#173a66] leading-tight">
                                {facilityTitle}
                            </h3>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="shrink-0 w-7 h-6 flex items-center justify-center rounded-md border border-[#7a2417] bg-gradient-to-b from-[#ff9a7d] to-[#d9432a] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.55)] cursor-pointer"
                        aria-label="닫기"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* 본문 안내 */}
                <div className="p-5 space-y-4 text-xs sm:text-sm">
                    {/* 시간 현황 카드 */}
                    <div className="p-3.5 rounded-2xl bg-white border border-[#c3cdda] flex items-center justify-between">
                        <div className="flex items-center gap-2 text-[#3d4b61] font-semibold">
                            <Clock size={16} className="text-amber-700" />
                            <span>현재 시각</span>
                        </div>
                        <span className="font-mono font-black text-amber-700 text-sm bg-[#eef1f6] px-2.5 py-1 rounded-lg border border-[#c3cdda]">
                            {currentTime || '22:00'}
                        </span>
                    </div>

                    {/* 영업 시간 비교 배너 */}
                    <div className="p-3.5 rounded-2xl bg-white border border-[#c3cdda] space-y-2">
                        <div className="flex items-center justify-between text-[11px] sm:text-xs">
                            <span className="text-[#5b6a82] font-medium">주간 정규 영업 시간</span>
                            <span className="font-bold text-emerald-700">08:00 ~ 20:00 (정상 영업)</span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] sm:text-xs pt-1.5 border-t border-[#c3cdda]">
                            <span className="text-[#5b6a82] font-medium">심야 폐쇄 시간대</span>
                            <span className="font-bold text-rose-700">22:00 ~ 04:00 (시설 마감)</span>
                        </div>
                    </div>

                    {/* 안내 메시지 문구 */}
                    <div className="p-3.5 rounded-2xl bg-indigo-100 border border-indigo-300 text-[#3d4b61] leading-relaxed space-y-2">
                        <p className="flex items-start gap-2">
                            <ShieldAlert size={16} className="text-amber-700 shrink-0 mt-0.5" />
                            <span>{state.guideMessage}</span>
                        </p>
                    </div>

                    {/* 심야 암시장 추천 배너 */}
                    {state.isNightPrime && (
                        <div className="p-4 rounded-2xl bg-gradient-to-br from-purple-50 via-white to-red-50 border border-purple-400 space-y-2">
                            <div className="flex items-center gap-2">
                                <Sparkles size={16} className="text-amber-700 animate-spin" />
                                <span className="font-black text-[#2b3648] text-xs sm:text-sm">
                                    심야 특별 구역 활성화
                                </span>
                            </div>
                            <p className="text-[11px] sm:text-xs text-purple-700 leading-relaxed">
                                심야 시간대(22:00 ~ 04:00)에는 어두운 뒷골목에서 <strong className="text-amber-700">심야 암시장</strong>과 <strong className="text-amber-700">밀수꾼</strong>이 개장하여 전설의 잠재력 각성 영약, 칠흑의 만병통치약, 대량의 마정석 및 마석을 은밀히 판매합니다.
                            </p>
                        </div>
                    )}
                </div>

                {/* 하단 버튼 그룹 */}
                <div className="p-4 bg-white border-t border-[#c3cdda] flex flex-col sm:flex-row gap-2">
                    {state.isNightPrime && onGoToBackAlley && (
                        <button
                            onClick={() => {
                                onClose();
                                onGoToBackAlley();
                            }}
                            className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-purple-700 hover:from-purple-600 to-red-700 hover:to-red-600 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-purple-950/50 transition-all active:scale-95"
                        >
                            <span>뒷골목 암시장 바로가기</span>
                            <ArrowRight size={16} />
                        </button>
                    )}
                    <button
                        onClick={onClose}
                        className="py-3 px-5 rounded-xl bg-[#e3e8ef] hover:bg-[#e3e8ef] text-[#3d4b61] hover:text-white font-bold text-xs sm:text-sm transition-colors"
                    >
                        확인
                    </button>
                </div>
            </div>
        </div>
    );
};

export default FacilityClosedModal;
