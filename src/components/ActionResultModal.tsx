import React, { useRef, useState } from 'react';
import type { EventSceneScript } from '../services/choiceEventScenes';
import EventSceneStage from './EventSceneStage';
import TheaterScene, { type TheaterScript } from './stage/TheaterScene';
import { TheaterRequest, buildTheater } from '../services/theaterScripts';
import { useCharacterContext } from '../context/GameContext';
import { CheckCircle2, XCircle, AlertTriangle, ArrowRight, ShieldAlert, Sparkles, TrendingUp, HelpCircle } from 'lucide-react';

export interface ResultData {
    type: 'success' | 'failure' | 'destroy' | 'info' | 'levelup' | 'warning';
    title: string;
    message: string;
    items?: { label: string, before?: string | number, after: string | number, color?: string, isMastery?: boolean }[];
    continueText?: string;
    cancelText?: string;
    /** 결과 창보다 먼저 재생할 연출 (인물이 걸어와 대사를 주고받는다) */
    stage?: EventSceneScript | null;
    /** 결과 창보다 먼저 재생할 전체 화면 장면 (전쟁 결말·투옥·의식 등) */
    theater?: TheaterRequest | null;
}

interface Props {
    data: ResultData | null;
    onClose: () => void;
    onContinue?: () => void;
}

const ActionResultModal: React.FC<Props> = ({ data, onClose, onContinue }) => {
    const { character } = useCharacterContext();
    // 같은 연출을 두 번 틀지 않도록, 이미 본 대본을 기억한다
    const [playedStage, setPlayedStage] = useState<EventSceneScript | null>(null);
    const [playedTheater, setPlayedTheater] = useState<TheaterRequest | null>(null);
    // 장면 도중 화면이 다시 그려져도 대사가 바뀌지 않게, 대본은 한 번만 만든다
    const made = useRef<{ th: TheaterRequest; script: TheaterScript } | null>(null);
    if (!data) return null;
    if (data.theater && character && playedTheater !== data.theater) {
        const th = data.theater;
        if (made.current?.th !== th) made.current = { th, script: buildTheater(character, th) };
        return <TheaterScene script={made.current!.script} onDone={() => setPlayedTheater(th)} />;
    }
    if (data.stage && character && playedStage !== data.stage) {
        const st = data.stage;
        return (
            <EventSceneStage
                key={st.eventId}
                script={st}
                character={character}
                onDone={() => setPlayedStage(st)}
                finishLabel="결과 보기"
                approachText="장면이 시작된다…"
                zIndex={1010}
            />
        );
    }

    const config = {
        success: { 
            color: 'text-emerald-700', 
            border: 'border-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.2)]', 
            bg: 'from-emerald-50 via-white to-[#eef1f6]', 
            icon: CheckCircle2,
            accentBg: 'bg-emerald-100 border-emerald-400'
        },
        failure: { 
            color: 'text-rose-700', 
            border: 'border-rose-400 shadow-[0_0_30px_rgba(244,63,94,0.2)]', 
            bg: 'from-rose-50 via-white to-[#eef1f6]', 
            icon: XCircle,
            accentBg: 'bg-rose-100 border-rose-400'
        },
        destroy: { 
            color: 'text-red-700', 
            border: 'border-red-400 shadow-[0_0_35px_rgba(220,38,38,0.3)]', 
            bg: 'from-red-50 via-white to-[#eef1f6]', 
            icon: ShieldAlert,
            accentBg: 'bg-red-100 border-red-400'
        },
        info: { 
            color: 'text-indigo-700', 
            border: 'border-indigo-400 shadow-[0_0_30px_rgba(99,102,241,0.2)]', 
            bg: 'from-indigo-50 via-white to-[#eef1f6]', 
            icon: TrendingUp,
            accentBg: 'bg-indigo-100 border-indigo-400'
        },
        levelup: { 
            color: 'text-amber-700', 
            border: 'border-amber-400 shadow-[0_0_35px_rgba(245,158,11,0.3)]', 
            bg: 'from-amber-50 via-white to-[#eef1f6]', 
            icon: Sparkles,
            accentBg: 'bg-amber-100 border-amber-400'
        },
        warning: { 
            color: 'text-yellow-700', 
            border: 'border-yellow-400 shadow-[0_0_30px_rgba(234,179,8,0.2)]', 
            bg: 'from-yellow-50 via-white to-[#eef1f6]', 
            icon: AlertTriangle,
            accentBg: 'bg-yellow-100 border-yellow-400'
        },
    };

    const style = config[data.type] || config.info;
    const Icon = style.icon;

    return (
        <div className="game-overlay fixed inset-0 z-[1000] flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-in fade-in duration-200">
            <div className={`w-full max-w-sm bg-gradient-to-b ${style.bg} border rounded-2xl overflow-hidden shadow-2xl transition-all scale-100 ${style.border}`}>
                
                {/* Header Section */}
                <div className="p-5 sm:p-6 text-center border-b border-[#c3cdda] relative overflow-hidden">
                    {/* Decorative glow in background */}
                    <div className="absolute inset-0 bg-radial-gradient from-white/5 to-transparent pointer-events-none" />
                    
                    <div className="flex justify-center mb-4">
                        <div className={`p-4 rounded-full ${style.accentBg} border flex items-center justify-center shadow-inner relative group`}>
                            {/* Outer pulsing ring */}
                            <span className="absolute inset-0 rounded-full bg-current opacity-10 animate-ping" />
                            <Icon size={40} className={`${style.color} drop-shadow-[0_0_10px_rgba(0,0,0,0.5)]`} />
                        </div>
                    </div>
                    
                    <h2 className={`text-xl sm:text-2xl font-black ${style.color} tracking-tight mb-1.5`}>
                        {data.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#3d4b61] font-medium whitespace-pre-wrap leading-relaxed max-w-[280px] mx-auto">
                        {data.message}
                    </p>
                </div>

                {/* Items & Stats Section */}
                {data.items && data.items.length > 0 && (
                    <div className="px-5 sm:px-6 py-4 bg-[#eef1f6]">
                        <div className="bg-[#eef1f6] rounded-xl border border-[#c3cdda] p-3.5 space-y-2.5 max-h-56 overflow-y-auto custom-scrollbar shadow-inner">
                            {data.items.map((item, idx) => {
                                const hasChange = item.before !== undefined;
                                const isPositive = hasChange && (Number(item.after) > Number(item.before));
                                const isValueOnly = !hasChange && typeof item.after === 'string' && (item.after.startsWith('+') || item.after.startsWith('-'));

                                return (
                                    <div key={idx} className="flex justify-between items-center text-xs py-1.5 border-b border-[#c3cdda] last:border-0">
                                        <span className="text-[#5b6a82] font-bold shrink-0">{item.label}</span>
                                        <div className="flex items-center gap-1.5 font-mono text-right min-w-0">
                                            {item.before !== undefined && (
                                                <>
                                                    <span className="text-[#6b7a90] font-semibold truncate max-w-[80px]">{item.before}</span>
                                                    <ArrowRight size={10} className="text-[#8d99ab] shrink-0" />
                                                </>
                                            )}
                                            <span className={`font-black truncate max-w-[120px] ${
                                                item.color ? item.color :
                                                isValueOnly ? (item.after.toString().startsWith('+') ? 'text-emerald-700 text-sm' : 'text-rose-700') :
                                                hasChange ? (isPositive ? 'text-emerald-700' : 'text-rose-700') : 
                                                style.color
                                            }`}>
                                                {item.after}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Footer Buttons Section */}
                <div className="p-4 bg-[#eef1f6] border-t border-[#c3cdda] flex gap-2">
                    <button 
                        onClick={onClose}
                        className="flex-1 py-3 px-4 bg-white hover:bg-[#e3e8ef] border border-[#c3cdda] hover:border-[#c3cdda] text-[#3d4b61] rounded-xl font-bold transition-all active:scale-[0.98] text-xs sm:text-sm"
                    >
                        {data.cancelText || (onContinue ? '취소' : '닫기')}
                    </button>
                    {onContinue && (
                        <button 
                            onClick={onContinue}
                            className={`flex-1 py-3 px-4 rounded-xl font-black text-white shadow-lg transition-all active:scale-[0.98] text-xs sm:text-sm ${
                                data.type === 'destroy' || data.type === 'failure' 
                                ? 'bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 border border-red-400' 
                                : data.type === 'warning'
                                ? 'bg-gradient-to-r from-amber-600 to-yellow-600 hover:from-amber-500 hover:to-yellow-500 border border-amber-400'
                                : 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 border border-purple-400'
                            }`}
                        >
                            {data.continueText || '계속하기'}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ActionResultModal;
