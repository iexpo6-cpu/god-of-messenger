import React from 'react';
import { SimpleStudent } from '../types';
import { getStudentProfileAnalysis, StudentProfileAnalysis, getMentoringCooldown } from '../services/studentMentoringService';
import { X, User, Heart, Sparkles, BookOpen, ShieldAlert, Award, Dumbbell, Brain, Compass, Wind } from 'lucide-react';

interface Props {
    student: SimpleStudent;
    currentDate?: string;
    onClose: () => void;
    onOpenAdvice: (student: SimpleStudent) => void;
    onOpenPraise: (student: SimpleStudent) => void;
    onOpenScold: (student: SimpleStudent) => void;
}

export const StudentDetailModal: React.FC<Props> = ({
    student,
    currentDate,
    onClose,
    onOpenAdvice,
    onOpenPraise,
    onOpenScold
}) => {
    const analysis: StudentProfileAnalysis = getStudentProfileAnalysis(student);
    const cd = getMentoringCooldown(student, currentDate);
    const stats = student.stats || {};
    const str = stats.str || 10;
    const def = stats.def || 10;
    const agi = stats.agi || 10;
    const int = stats.int || 10;
    const wis = stats.wis || 10;

    return (
        <div id="student-detail-overlay" className="game-overlay fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
            <div 
                id="student-detail-container"
                className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] bg-[#cfd9e6]   rounded-2xl w-full max-w-md max-h-[90vh] flex flex-col  overflow-hidden animate-in fade-in zoom-in-95 duration-150"
            >
                {/* 헤더 */}
                <div className="bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] border-b border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.55)] flex items-center justify-between px-5 py-3.5   ">
                    <div className="flex items-center space-x-2">
                        <BookOpen size={18} className="text-amber-700" />
                        <h3 className="font-bold text-base text-white [text-shadow:0_1px_0_#173a66]">학생 상세 정보</h3>
                    </div>
                    <button
                        id="student-detail-close-btn"
                        onClick={onClose}
                        className="shrink-0 w-7 h-6 flex items-center justify-center rounded-md border border-[#7a2417] bg-gradient-to-b from-[#ff9a7d] to-[#d9432a] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.55)] cursor-pointer"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* 본문 스크롤 영역 */}
                <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-[#3d4b61] text-xs sm:text-sm">
                    {/* 상단 기본 프로필 */}
                    <div className="flex items-center gap-4 bg-[#eef1f6] p-3.5 rounded-xl border border-[#c3cdda]">
                        <div className="w-16 h-16 rounded-2xl bg-[#e3e8ef] border border-[#c3cdda] overflow-hidden shrink-0 shadow-inner">
                            <img
                                src={student.visualUrl}
                                alt={student.name}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                            />
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                                <h4 className="font-bold text-base text-[#2b3648] truncate">{student.name}</h4>
                                <span className="text-[11px] font-bold text-amber-700 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-full">
                                    {student.age}
                                </span>
                            </div>
                            <p className="text-[11px] text-[#5b6a82] mt-0.5">
                                {student.gender} • {student.race} • {student.nation}
                            </p>
                            <div className="flex items-center gap-2 mt-2">
                                <span className="text-[11px] text-pink-700 font-bold flex items-center bg-pink-100 px-2 py-0.5 rounded border border-pink-300">
                                    <Heart size={12} className="mr-1 fill-pink-400" /> {student.affection}
                                </span>
                                <span className="text-[11px] text-blue-700 font-bold bg-blue-100 px-2 py-0.5 rounded border border-blue-300">
                                    레벨 {student.level}
                                </span>
                                {student.isRival && (
                                    <span className="text-[11px] text-red-700 font-bold bg-red-100 px-2 py-0.5 rounded border border-red-300">
                                        라이벌
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* 전투 계열 상태 배너 (유년기 학생이므로 미설정) */}
                    <div className="bg-[#eef1f6] border border-[#c3cdda] p-3 rounded-xl flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <ShieldAlert size={16} className="text-[#5b6a82]" />
                            <span className="text-xs font-bold text-[#3d4b61]">전투 계열</span>
                        </div>
                        <span className="text-xs font-semibold text-emerald-700 bg-emerald-100 border border-emerald-300 px-2.5 py-1 rounded-full">
                            미설정 (유년기 수련생)
                        </span>
                    </div>

                    {/* 능력치 그리드 */}
                    <div className="bg-[#eef1f6] border border-[#c3cdda] p-3.5 rounded-xl space-y-2.5">
                        <div className="flex items-center justify-between text-xs font-bold text-[#5b6a82] mb-1 border-b border-[#c3cdda] pb-1.5">
                            <span>기초 훈련 능력치</span>
                            <span className="text-[10px] text-[#6b7a90]">지속적인 교관 지도로 성장 가능</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <div className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-lg border border-[#c3cdda]">
                                <span className="flex items-center text-[#5b6a82] text-xs font-medium"><Dumbbell size={13} className="mr-1.5 text-red-700"/>근력</span>
                                <span className="font-bold text-[#2b3648] text-xs">{str}</span>
                            </div>
                            <div className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-lg border border-[#c3cdda]">
                                <span className="flex items-center text-[#5b6a82] text-xs font-medium"><ShieldAlert size={13} className="mr-1.5 text-blue-700"/>방어</span>
                                <span className="font-bold text-[#2b3648] text-xs">{def}</span>
                            </div>
                            <div className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-lg border border-[#c3cdda]">
                                <span className="flex items-center text-[#5b6a82] text-xs font-medium"><Wind size={13} className="mr-1.5 text-emerald-700"/>민첩</span>
                                <span className="font-bold text-[#2b3648] text-xs">{agi}</span>
                            </div>
                            <div className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-lg border border-[#c3cdda]">
                                <span className="flex items-center text-[#5b6a82] text-xs font-medium"><Brain size={13} className="mr-1.5 text-purple-700"/>지능</span>
                                <span className="font-bold text-[#2b3648] text-xs">{int}</span>
                            </div>
                            <div className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-lg border border-[#c3cdda] col-span-2">
                                <span className="flex items-center text-[#5b6a82] text-xs font-medium"><Compass size={13} className="mr-1.5 text-amber-700"/>지혜 & 직관</span>
                                <span className="font-bold text-[#2b3648] text-xs">{wis}</span>
                            </div>
                        </div>
                    </div>

                    {/* 학생의 성향 및 현재 고민 */}
                    <div className="bg-amber-100 border border-amber-300 p-3.5 rounded-xl space-y-2">
                        <div className="flex items-center gap-1.5 text-amber-700 font-bold text-xs">
                            <Sparkles size={14} />
                            <span>성향 및 훈련 고민</span>
                        </div>
                        <div className="bg-white p-2.5 rounded-lg border border-amber-300">
                            <span className="text-[11px] font-bold text-amber-700 block mb-1">
                                [{analysis.disposition}]
                            </span>
                            <p className="text-xs text-[#2b3648] font-medium leading-relaxed">
                                "{analysis.worryTitle}"
                            </p>
                            <p className="text-[11px] text-[#5b6a82] mt-1 leading-normal">
                                {analysis.worryDetail}
                            </p>
                        </div>
                    </div>

                    {/* 교관 지도 가이드 / 추천 조언 */}
                    <div className="bg-blue-100 border border-blue-300 p-3.5 rounded-xl space-y-1.5">
                        <div className="flex items-center gap-1.5 text-blue-700 font-bold text-xs">
                            <Compass size={14} />
                            <span>추천 지도 방향: <span className="text-blue-700">{analysis.recommendedCategoryName}</span></span>
                        </div>
                        <p className="text-xs text-[#3d4b61] leading-relaxed bg-white p-2.5 rounded-lg border border-blue-300">
                            💡 {analysis.adviceTip}
                        </p>
                    </div>
                </div>

                {/* 하단 액션 버튼 바 */}
                <div className="p-4 border-t border-[#c3cdda] bg-[#eef1f6] flex flex-col gap-2 shrink-0">
                    <div className="grid grid-cols-3 gap-2">
                        <button
                            id="student-action-advice-btn"
                            disabled={!cd.canMentor}
                            onClick={() => {
                                onClose();
                                onOpenAdvice(student);
                            }}
                            className={`py-2.5 px-2 font-bold rounded-xl text-xs transition-colors flex items-center justify-center gap-1 ${
                                cd.canMentor
                                    ? 'bg-blue-600 hover:bg-blue-500 text-white cursor-pointer'
                                    : 'bg-[#e3e8ef] text-[#6b7a90] border border-[#c3cdda] cursor-not-allowed'
                            }`}
                        >
                            <Compass size={15} /> {cd.canMentor ? '조언하기' : `조언 (D-${cd.daysRemaining})`}
                        </button>
                        <button
                            id="student-action-praise-btn"
                            disabled={!cd.canMentor}
                            onClick={() => {
                                onClose();
                                onOpenPraise(student);
                            }}
                            className={`py-2.5 px-2 font-bold rounded-xl text-xs transition-colors flex items-center justify-center gap-1 ${
                                cd.canMentor
                                    ? 'bg-amber-600 hover:bg-amber-500 text-white cursor-pointer'
                                    : 'bg-[#e3e8ef] text-[#6b7a90] border border-[#c3cdda] cursor-not-allowed'
                            }`}
                        >
                            <Award size={15} /> {cd.canMentor ? '칭찬하기' : `칭찬 (D-${cd.daysRemaining})`}
                        </button>
                        <button
                            id="student-action-scold-btn"
                            onClick={() => {
                                onClose();
                                onOpenScold(student);
                            }}
                            className="py-2.5 px-2 bg-rose-700 hover:bg-rose-600 text-white font-bold rounded-xl text-xs transition-colors flex items-center justify-center gap-1 cursor-pointer"
                        >
                            <ShieldAlert size={15} /> 훈계하기
                        </button>
                    </div>
                    {!cd.canMentor && (
                        <p className="text-center text-[10px] text-amber-700 font-medium">
                            ※ 최근 지도 완료: 조언과 칭찬은 7일에 1회만 가능합니다. ({cd.daysRemaining}일 후 가능)
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
};
