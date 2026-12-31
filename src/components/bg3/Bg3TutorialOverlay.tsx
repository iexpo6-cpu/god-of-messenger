import React, { useEffect, useState } from 'react';

/**
 * 안내는 새로 만든 캐릭터의 첫 전투에서만 뜬다.
 * 캐릭터를 만들 때 예약해 두고, 안내가 한 번 뜨면 예약을 지운다.
 */
const tutorialKey = (name: string) => `shinryoku_bg3_tutorial_pending_${name}`;

export const reserveBg3Tutorial = (name: string) => {
    try {
        localStorage.setItem(tutorialKey(name), '1');
    } catch {}
};

export const isBg3TutorialReserved = (name: string): boolean => {
    try {
        return Boolean(localStorage.getItem(tutorialKey(name)));
    } catch {
        return false;
    }
};

export const clearBg3Tutorial = (name: string) => {
    try {
        localStorage.removeItem(tutorialKey(name));
    } catch {}
};

const buildSteps = (canFlee: boolean) => [
    {
        icon: '⚔️',
        title: '턴제 전투입니다',
        lines: ['위쪽 순서대로 한 명씩 행동합니다.', '내 차례(NOW)일 때만 조작할 수 있고, 서두를 필요는 없습니다.']
    },
    {
        icon: '👣',
        title: '이동',
        lines: ['바닥을 누르면 그 자리로 걸어갑니다.', '한 턴에 갈 수 있는 거리는 정해져 있고, 아래쪽에 남은 거리(m)가 표시됩니다.']
    },
    {
        icon: '🎯',
        title: '공격과 스킬',
        lines: ['사거리 안의 적을 누르면 기본 공격을 합니다.', '"스킬"을 누르고 대상을 고르면 스킬을 씁니다. 공격·스킬·방어는 주행동이라 턴마다 하나만 합니다.']
    },
    {
        icon: '🧪',
        title: '아이템과 방어',
        lines: ['"아이템"으로 회복약을 씁니다. 공격하기 전에 먼저 쓰세요.', '"방어"는 공격 대신 태세를 갖춰 받는 피해를 줄입니다.']
    },
    {
        icon: '⏭️',
        title: '턴 종료',
        lines: ['할 일을 마치면 오른쪽 아래 "턴 종료"(Space)를 누릅니다.', '오른쪽 위 "자동"을 켜면 알아서 싸우고, "고속"은 연출을 빠르게 합니다.']
    },
    ...(canFlee
        ? [{
              icon: '🏃',
              title: '위험하면 도망',
              lines: ['전장 아래쪽의 도망 구역까지 이동하면 "도망" 버튼이 켜집니다.', '민첩이 높을수록 성공하기 쉽습니다.']
          }]
        : [])
];

const Bg3TutorialOverlay: React.FC<{ canFlee: boolean; onClose: () => void }> = ({ canFlee, onClose }) => {
    const [step, setStep] = useState(0);
    const steps = buildSteps(canFlee);
    const cur = steps[step];
    const last = step === steps.length - 1;

    // 안내를 보는 동안에는 전투 단축키(Space 턴 종료 등)가 먹지 않게 먼저 가로챈다
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            e.stopPropagation();
            e.preventDefault();
            if (e.repeat) return;
            if (e.key === 'Escape') onClose();
            else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
                if (last) onClose();
                else setStep(s => s + 1);
            } else if (e.key === 'ArrowLeft') setStep(s => Math.max(0, s - 1));
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [last, onClose]);

    return (
        <div className="game-overlay absolute inset-0 z-[120] flex items-center justify-center bg-black/70 p-4">
            <div role="dialog" aria-label="전투 안내" className="w-full max-w-md rounded-2xl border border-amber-400/50 bg-[#0c1324] shadow-2xl p-5 space-y-3">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
                    <span>첫 전투 안내 {step + 1} / {steps.length}</span>
                    <button type="button" onClick={onClose} className="px-2 py-1 rounded-md hover:bg-white/10 text-slate-300 cursor-pointer">
                        건너뛰기
                    </button>
                </div>
                <div className="flex items-center gap-3">
                    <span className="text-3xl">{cur.icon}</span>
                    <h3 className="text-lg font-black text-amber-200">{cur.title}</h3>
                </div>
                <div className="space-y-1.5 min-h-[72px]">
                    {cur.lines.map(line => (
                        <p key={line} className="text-sm leading-relaxed text-slate-200">{line}</p>
                    ))}
                </div>
                <div className="flex gap-2 pt-1">
                    <button
                        type="button"
                        onClick={() => setStep(s => s - 1)}
                        disabled={step === 0}
                        className="px-4 py-2 rounded-xl bg-[#16203a] text-slate-200 text-sm font-bold disabled:opacity-30 cursor-pointer disabled:cursor-default"
                    >
                        이전
                    </button>
                    <button
                        type="button"
                        onClick={() => (last ? onClose() : setStep(s => s + 1))}
                        className="flex-1 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-black cursor-pointer"
                    >
                        {last ? '전투 시작' : '다음'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default Bg3TutorialOverlay;
