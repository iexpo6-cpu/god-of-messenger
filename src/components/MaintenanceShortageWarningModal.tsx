import React from 'react';
import { AlertTriangle, Coins, ShieldAlert, Calendar, Users, Home, ArrowRight, X } from 'lucide-react';
import { MaintenanceProjectionResult } from '../services/maintenanceValidationService';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    result: MaintenanceProjectionResult | null;
    activityTitle?: string;
}

export const MaintenanceShortageWarningModal: React.FC<Props> = ({
    isOpen,
    onClose,
    onConfirm,
    result,
    activityTitle = "시간 건너뛰기"
}) => {
    if (!isOpen || !result) return null;

    const {
        currentGold,
        totalRequiredGold,
        shortageAmount,
        totalDays,
        dailyMilitaryFee,
        totalMilitaryFee,
        totalSoldiers,
        monthlyBaseFee,
        passedFirstDays,
        totalBaseFee,
        unpaidMaintenance,
        warnings
    } = result;

    return (
        <div 
            className="game-overlay fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={onClose}
        >
            <div 
                className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] bg-[#cfd9e6]   rounded-2xl w-full max-w-md overflow-hidden  flex flex-col max-h-[92vh]"
                onClick={e => e.stopPropagation()}
            >
                {/* 헤더 */}
                <div className="bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] border-b border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.55)] p-3.5 sm:p-4      border-amber-500/30 flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-amber-100 border border-amber-400 flex items-center justify-center text-amber-700 shrink-0">
                            <AlertTriangle size={20} className="animate-pulse" />
                        </div>
                        <div>
                            <h2 className="text-sm sm:text-base font-bold text-white [text-shadow:0_1px_0_#173a66] leading-tight">
                                유지비 잔액 부족 경고
                            </h2>
                            <p className="text-[11px] text-white [text-shadow:0_1px_0_#173a66]">
                                {activityTitle} 진행 시 골드 소진 위험
                            </p>
                        </div>
                    </div>
                    <button 
                        type="button"
                        onClick={onClose}
                        className="shrink-0 w-7 h-6 flex items-center justify-center rounded-md border border-[#7a2417] bg-gradient-to-b from-[#ff9a7d] to-[#d9432a] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.55)] cursor-pointer"
                        title="닫기"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* 본문 스크롤 영역 */}
                <div className="p-3.5 sm:p-4 overflow-y-auto space-y-3.5 text-xs text-[#3d4b61]">
                    {/* 상단 요약 카드 */}
                    <div className="p-3 bg-red-100 border border-red-400 rounded-xl space-y-2">
                        <div className="flex items-center justify-between font-bold">
                            <span className="text-red-700 flex items-center gap-1.5">
                                <ShieldAlert size={14} /> 예상 부족 골드
                            </span>
                            <span className="text-red-700 font-mono text-sm sm:text-base">
                                -{shortageAmount.toLocaleString()} G
                            </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-red-300 text-[11px]">
                            <div>
                                <span className="text-[#5b6a82] block">현재 보유 골드</span>
                                <span className="text-amber-700 font-mono font-bold">{currentGold.toLocaleString()} G</span>
                            </div>
                            <div className="text-right">
                                <span className="text-[#5b6a82] block">필요 총 유지비</span>
                                <span className="text-red-700 font-mono font-bold">{totalRequiredGold.toLocaleString()} G</span>
                            </div>
                        </div>
                    </div>

                    {/* 건너뛰는 기간 및 포함 정산일 */}
                    <div className="p-3 bg-[#eef1f6] border border-[#c3cdda] rounded-xl space-y-2">
                        <div className="flex items-center justify-between text-[11px]">
                            <span className="text-[#5b6a82] flex items-center gap-1">
                                <Calendar size={13} className="text-indigo-700" /> 경과 예정 기간
                            </span>
                            <span className="text-[#2b3648] font-bold font-mono">
                                {totalDays > 0 ? `${totalDays}일` : "당일 시간 경과"}
                            </span>
                        </div>

                        {passedFirstDays.length > 0 && (
                            <div className="p-2 bg-indigo-100 border border-indigo-400 rounded-lg">
                                <span className="text-[10px] text-indigo-700 font-bold block mb-1">
                                    기간 중 통과하는 월간 정산일 (매월 1일)
                                </span>
                                <div className="flex flex-wrap gap-1">
                                    {passedFirstDays.map(d => (
                                        <span key={d} className="px-2 py-0.5 bg-indigo-100 text-indigo-700 rounded text-[10px] font-mono font-semibold">
                                            {d}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* 세부 유지비 분석 */}
                    <div className="space-y-1.5">
                        <span className="text-[11px] font-bold text-[#5b6a82] block px-0.5">
                            기간 내 예상 지출 상세
                        </span>

                        {totalSoldiers > 0 && (
                            <div className="p-2.5 bg-[#e3e8ef] border border-[#c3cdda] rounded-xl flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Users size={14} className="text-blue-700" />
                                    <div>
                                        <span className="text-[#2b3648] font-medium block">부대 유지비</span>
                                        <span className="text-[10px] text-[#5b6a82]">
                                            부대원 {totalSoldiers}명 × 하루 10,000G
                                        </span>
                                    </div>
                                </div>
                                <span className="font-mono text-[#2b3648] font-bold">
                                    {totalMilitaryFee.toLocaleString()} G
                                </span>
                            </div>
                        )}

                        {passedFirstDays.length > 0 && totalBaseFee > 0 && (
                            <div className="p-2.5 bg-[#e3e8ef] border border-[#c3cdda] rounded-xl flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Home size={14} className="text-emerald-700" />
                                    <div>
                                        <span className="text-[#2b3648] font-medium block">기지 월간 유지비</span>
                                        <span className="text-[10px] text-[#5b6a82]">
                                            월 1회 정산 × {passedFirstDays.length}회차
                                        </span>
                                    </div>
                                </div>
                                <span className="font-mono text-[#2b3648] font-bold">
                                    {totalBaseFee.toLocaleString()} G
                                </span>
                            </div>
                        )}

                        {unpaidMaintenance > 0 && (
                            <div className="p-2.5 bg-red-100 border border-red-400 rounded-xl flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Coins size={14} className="text-amber-700" />
                                    <div>
                                        <span className="text-red-700 font-medium block">기존 미납액</span>
                                        <span className="text-[10px] text-red-700">
                                            이전 체납 누적금
                                        </span>
                                    </div>
                                </div>
                                <span className="font-mono text-red-700 font-bold">
                                    {unpaidMaintenance.toLocaleString()} G
                                </span>
                            </div>
                        )}
                    </div>

                    {/* 체납 불이익 안내 경고문 */}
                    <div className="p-3 bg-amber-100 border border-amber-400 rounded-xl space-y-1.5">
                        <span className="text-[11px] font-bold text-amber-700 flex items-center gap-1">
                            <ShieldAlert size={13} /> 발생 가능한 체납 불이익
                        </span>
                        <ul className="space-y-1 text-[11px] text-[#3d4b61] pl-3 list-disc list-outside marker:text-amber-700">
                            {warnings.length > 0 ? (
                                warnings.map((w, idx) => (
                                    <li key={idx} className="leading-relaxed">{w}</li>
                                ))
                            ) : (
                                <li className="leading-relaxed">
                                    골드가 바닥나면 부대원들의 사기 및 충성도가 깎이고, 기지 시설의 생산량이 줄어들거나 가동이 일시 중단될 수 있습니다.
                                </li>
                            )}
                        </ul>
                    </div>
                </div>

                {/* 하단 버튼 (모바일 터치 최적화) */}
                <div className="p-3 sm:p-4 border-t border-[#c3cdda] bg-[#eef1f6] flex flex-col sm:flex-row gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex-1 py-2.5 px-4 rounded-xl font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg transition-colors min-h-[44px] flex items-center justify-center gap-1.5 text-xs sm:text-sm order-1 sm:order-2"
                    >
                        취소하고 돌아가기
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            onClose();
                            onConfirm();
                        }}
                        className="py-2.5 px-4 rounded-xl font-bold bg-[#e3e8ef] hover:bg-red-100 hover:text-red-700 text-[#5b6a82] border border-[#c3cdda] hover:border-red-400 transition-colors min-h-[44px] flex items-center justify-center gap-1.5 text-xs order-2 sm:order-1"
                    >
                        그래도 계속 진행하기
                    </button>
                </div>
            </div>
        </div>
    );
};

export default MaintenanceShortageWarningModal;
