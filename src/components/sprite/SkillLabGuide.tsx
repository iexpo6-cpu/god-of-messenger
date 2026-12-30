import React from 'react';

/** 스킬 이펙트 개조실을 처음 열 때(또는 ❓ 도움말을 누를 때) 보여 주는 짧은 안내. 한 번 닫으면 다시 자동으로 뜨지 않는다. */
export const SKILL_LAB_GUIDE_KEY = 'skillLabGuideSeen_v1';

interface Props {
    open: boolean;
    onClose: () => void;
    onGoPerform: () => void;
}

const STEPS: { no: string; title: string; body: string }[] = [
    {
        no: '1',
        title: '꾸밀 사람과 스킬 고르기',
        body: '위쪽(또는 왼쪽) 목록에서 대상과 스킬을 누릅니다. 이름 옆 동작●·이펙트● 는 이미 꾸민 스킬입니다.'
    },
    {
        no: '2',
        title: '🎬 합쳐 보기에서 프리셋 누르기',
        body: '신력 계통과 성격을 고르면 이펙트·위치·크기가 한 번에 들어갑니다. 아래 무대에서 바로 재생되고, 전투에서도 똑같이 나옵니다. 이것만으로 충분합니다.'
    },
    {
        no: '3',
        title: '마음에 안 들면 조금만 고치기',
        body: '이펙트가 놓일 자리와 터지는 순간(타격 칸)만 바꿔 보세요. 직접 그린 그림을 쓰고 싶을 때만 시전 동작·프레임 이펙트 제작 탭을 씁니다.'
    }
];

const SkillLabGuide: React.FC<Props> = ({ open, onClose, onGoPerform }) => {
    if (!open) return null;
    return (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-sm" role="dialog" aria-label="스킬 꾸미기 도움말">
            <div className="w-full max-w-lg rounded-2xl border border-cyan-400 bg-white shadow-[0_0_40px_rgba(6,182,212,.25)] overflow-hidden">
                <div className="px-4 sm:px-5 py-3 border-b border-cyan-400 bg-gradient-to-b from-cyan-500/10 to-transparent">
                    <h3 className="text-base sm:text-lg font-black text-cyan-700">스킬 꾸미기, 처음이라면 3단계</h3>
                    <p className="text-xs sm:text-sm text-[#5b6a82] mt-0.5">모든 스킬을 꾸밀 필요는 없습니다. 자주 쓰는 스킬 몇 개만 해도 전투가 달라 보입니다.</p>
                </div>
                <ol className="px-4 sm:px-5 py-3 space-y-3">
                    {STEPS.map(s => (
                        <li key={s.no} className="flex gap-3">
                            <span className="shrink-0 w-7 h-7 rounded-full bg-cyan-600 text-white text-sm font-black flex items-center justify-center">{s.no}</span>
                            <div className="min-w-0">
                                <div className="text-sm font-black text-[#2b3648]">{s.title}</div>
                                <p className="text-xs sm:text-sm text-[#3d4b61] leading-relaxed mt-0.5">{s.body}</p>
                            </div>
                        </li>
                    ))}
                </ol>
                <div className="px-4 sm:px-5 py-2 text-xs text-[#6b7a90]">다시 보려면 위쪽 탭 줄 끝의 ❓ 도움말을 누르세요.</div>
                <div className="px-4 sm:px-5 pb-4 flex flex-wrap justify-end gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-[#e3e8ef] border border-[#c3cdda] text-[#2b3648] hover:text-white active:scale-95 transition-all"
                    >
                        닫기
                    </button>
                    <button
                        type="button"
                        onClick={() => { onGoPerform(); onClose(); }}
                        className="px-4 py-2 rounded-xl text-xs sm:text-sm font-black bg-cyan-600 text-white border border-cyan-400 hover:bg-cyan-500 active:scale-95 transition-all"
                    >
                        합쳐 보기로 가기
                    </button>
                </div>
            </div>
        </div>
    );
};

export default SkillLabGuide;
