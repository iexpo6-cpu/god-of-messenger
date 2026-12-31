import React, { useState } from 'react';
import { Character, SimpleStudent } from '../types';
import TheaterScene from './stage/TheaterScene';
import type { TheaterScript } from './stage/TheaterScene';
import { buildTheater } from '../services/theaterScripts';
import { 
    ADVICE_OPTIONS, 
    PRAISE_OPTIONS, 
    AdviceOption, 
    PraiseOption, 
    InteractionFeedbackResult,
    getStudentProfileAnalysis, 
    executeAdviceInteraction, 
    executePraiseInteraction, 
    executeScoldInteraction,
    StudentProfileAnalysis
} from '../services/studentMentoringService';
import { X, Sparkles, Compass, Award, ShieldAlert, CheckCircle, MessageSquareQuote } from 'lucide-react';

interface Props {
    character?: Character;
    student: SimpleStudent;
    initialMode: 'advice' | 'praise' | 'scold';
    currentDate?: string;
    onClose: () => void;
    onApplyResult: (result: InteractionFeedbackResult) => void;
}

export const StudentAdviceModal: React.FC<Props> = ({
    character,
    student,
    initialMode,
    currentDate,
    onClose,
    onApplyResult
}) => {
    const [mode, setMode] = useState<'advice' | 'praise' | 'scold' | 'feedback'>(initialMode);
    const [feedback, setFeedback] = useState<InteractionFeedbackResult | null>(null);

    const [scene, setScene] = useState<TheaterScript | null>(null);

    const analysis: StudentProfileAnalysis = getStudentProfileAnalysis(student);
    const play = (talk: 'advice' | 'praise' | 'scold', mine: string, res: InteractionFeedbackResult) =>
        character && setScene(buildTheater(character, { kind: 'studentTalk', student, mode: talk, worry: analysis.worryDetail, mine, reply: res.dialogue, gains: res.statChanges }));

    // 훈계 모드로 바로 들어온 경우 즉시 실행
    React.useEffect(() => {
        if (initialMode === 'scold') {
            const res = executeScoldInteraction(student, currentDate);
            setFeedback(res);
            play('scold', '정신 차려라! 전장에서 졸면 다시는 눈을 못 뜬다!', res);
            setMode('feedback');
        }
    }, [initialMode, student, currentDate]);

    const handleSelectAdvice = (option: AdviceOption) => {
        const res = executeAdviceInteraction(student, option, currentDate);
        setFeedback(res);
        setMode('feedback');
        play('advice', option.quote, res);
    };

    const handleSelectPraise = (option: PraiseOption) => {
        const res = executePraiseInteraction(student, option, currentDate);
        setFeedback(res);
        setMode('feedback');
        play('praise', option.quote, res);
    };

    const handleConfirmFeedback = () => {
        if (feedback) {
            onApplyResult(feedback);
        }
        onClose();
    };

    if (scene) return <TheaterScene script={scene} onDone={() => setScene(null)} />;

    return (
        <div id="student-advice-overlay" className="game-overlay fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
            <div 
                id="student-advice-container"
                className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] bg-[#cfd9e6]   rounded-2xl w-full max-w-md max-h-[90vh] flex flex-col  overflow-hidden animate-in fade-in zoom-in-95 duration-150"
            >
                {/* 헤더 */}
                <div className="bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] border-b border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.55)] flex items-center justify-between px-5 py-3.5   ">
                    <div className="flex items-center space-x-2">
                        {mode === 'advice' && <Compass size={18} className="text-blue-700" />}
                        {mode === 'praise' && <Award size={18} className="text-amber-700" />}
                        {mode === 'feedback' && <CheckCircle size={18} className="text-emerald-700" />}
                        <h3 className="font-bold text-base text-white [text-shadow:0_1px_0_#173a66]">
                            {mode === 'advice' && '교관의 맞춤형 조언'}
                            {mode === 'praise' && '따뜻한 칭찬과 격려'}
                            {mode === 'feedback' && (feedback?.reactionTitle || '지도 결과')}
                        </h3>
                    </div>
                    <button
                        id="student-advice-close-btn"
                        onClick={onClose}
                        className="shrink-0 w-7 h-6 flex items-center justify-center rounded-md border border-[#7a2417] bg-gradient-to-b from-[#ff9a7d] to-[#d9432a] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.55)] cursor-pointer"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* 본문 스크롤 영역 */}
                <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-[#3d4b61]">
                    {/* 상단 학생 요약 바 */}
                    <div className="flex items-center gap-3 bg-[#eef1f6] p-3 rounded-xl border border-[#c3cdda]">
                        <div className="w-12 h-12 rounded-xl bg-[#e3e8ef] border border-[#c3cdda] overflow-hidden shrink-0">
                            <img
                                src={student.visualUrl}
                                alt={student.name}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                            />
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                                <span className="font-bold text-sm text-[#2b3648] truncate">{student.name}</span>
                                <span className="text-[11px] font-semibold text-amber-700 bg-amber-100 px-2 py-0.5 rounded">
                                    {student.age}
                                </span>
                            </div>
                            <p className="text-[11px] text-[#5b6a82] truncate mt-0.5">
                                성격: {student.personality} • 호감도: ♥ {student.affection}
                            </p>
                        </div>
                    </div>

                    {/* 조언 선택 모드 */}
                    {mode === 'advice' && (
                        <div className="space-y-3">
                            {/* 학생의 고민 요약 안내 */}
                            <div className="bg-blue-100 border border-blue-300 p-3 rounded-xl space-y-1">
                                <div className="flex items-center gap-1.5 text-blue-700 font-bold text-xs">
                                    <Sparkles size={14} />
                                    <span>학생의 현재 훈련 고민</span>
                                </div>
                                <p className="text-xs text-[#2b3648] font-medium">
                                    "{analysis.worryTitle}"
                                </p>
                                <p className="text-[11px] text-[#5b6a82] leading-normal">
                                    {analysis.worryDetail}
                                </p>
                                <p className="text-[10px] text-blue-700 font-semibold pt-1">
                                    💡 힌트: {analysis.adviceTip}
                                </p>
                            </div>

                            <p className="text-xs font-bold text-[#3d4b61] pt-1">전수할 조언을 선택하세요:</p>

                            <div className="space-y-2">
                                {ADVICE_OPTIONS.map((opt) => (
                                    <button
                                        key={opt.id}
                                        onClick={() => handleSelectAdvice(opt)}
                                        className="w-full text-left p-3 rounded-xl bg-[#eef1f6] border border-[#c3cdda] hover:border-blue-400 hover:bg-[#e3e8ef] transition-all group flex flex-col gap-1.5"
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="font-bold text-xs text-blue-700 group-hover:text-blue-700 flex items-center">
                                                <Compass size={13} className="mr-1.5 text-blue-700" />
                                                {opt.title}
                                            </span>
                                            <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
                                                {opt.statGainDesc}
                                            </span>
                                        </div>
                                        <p className="text-[11px] text-[#5b6a82] group-hover:text-[#2b3648] italic leading-relaxed">
                                            {opt.quote}
                                        </p>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* 칭찬 선택 모드 */}
                    {mode === 'praise' && (
                        <div className="space-y-3">
                            <p className="text-xs font-bold text-[#3d4b61]">건넬 칭찬의 방식을 선택하세요:</p>

                            <div className="space-y-2">
                                {PRAISE_OPTIONS.map((opt) => (
                                    <button
                                        key={opt.id}
                                        onClick={() => handleSelectPraise(opt)}
                                        className="w-full text-left p-3 rounded-xl bg-[#eef1f6] border border-[#c3cdda] hover:border-amber-400 hover:bg-[#e3e8ef] transition-all group flex flex-col gap-1.5"
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="font-bold text-xs text-amber-700 group-hover:text-amber-700 flex items-center">
                                                <Award size={13} className="mr-1.5 text-amber-700" />
                                                {opt.title}
                                            </span>
                                            <span className="text-[10px] font-semibold text-amber-700 bg-amber-100 px-2 py-0.5 rounded border border-amber-300">
                                                {opt.statGainDesc}
                                            </span>
                                        </div>
                                        <p className="text-[11px] text-[#5b6a82] group-hover:text-[#2b3648] italic leading-relaxed">
                                            {opt.quote}
                                        </p>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* 피드백(반응 대사) 모드 */}
                    {mode === 'feedback' && feedback && (
                        <div className="space-y-4">
                            {/* 반응 대사 말풍선 */}
                            <div className="bg-[#eef1f6] border border-[#c3cdda] p-4 rounded-2xl relative shadow-inner space-y-2">
                                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700">
                                    <MessageSquareQuote size={15} />
                                    <span>{student.name}의 반응</span>
                                </div>
                                <div className="text-xs sm:text-sm text-[#2b3648] font-medium leading-relaxed whitespace-pre-line bg-white p-3 rounded-xl border border-[#c3cdda]">
                                    {feedback.dialogue}
                                </div>
                            </div>

                            {/* 능력치 및 관계 변화 박스 */}
                            <div className="bg-emerald-100 border border-emerald-300 p-3.5 rounded-xl space-y-2">
                                <div className="flex items-center justify-between text-xs font-bold text-emerald-700">
                                    <span className="flex items-center"><Sparkles size={14} className="mr-1"/> 지도 효과 및 성장</span>
                                    <span className="text-[10px] text-emerald-700">{feedback.summary}</span>
                                </div>
                                <div className="flex flex-wrap gap-1.5 pt-1">
                                    {feedback.statChanges.map((change, idx) => (
                                        <span
                                            key={idx}
                                            className="text-xs font-bold text-emerald-700 bg-emerald-100 border border-emerald-400 px-2.5 py-1 rounded-lg"
                                        >
                                            {change}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* 하단 버튼 바 */}
                <div className="p-4 border-t border-[#c3cdda] bg-[#eef1f6] flex justify-end gap-2 shrink-0">
                    {mode === 'feedback' ? (
                        <button
                            id="student-advice-confirm-btn"
                            onClick={handleConfirmFeedback}
                            className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-sm transition-colors flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-950/50"
                        >
                            <CheckCircle size={16} /> 확인 및 지도 완료
                        </button>
                    ) : (
                        <button
                            id="student-advice-cancel-btn"
                            onClick={onClose}
                            className="w-full py-2.5 bg-[#e3e8ef] hover:bg-[#e3e8ef] text-[#3d4b61] font-bold rounded-xl text-xs transition-colors"
                        >
                            닫기
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};
