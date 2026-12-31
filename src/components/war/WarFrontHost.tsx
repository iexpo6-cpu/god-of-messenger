import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Character, DiplomaticStatus } from '../../types';
import { OPEN_WAR_FRONT_EVENT, WarFrontRequest } from '../../utils/warFrontEvents';
import { getActiveWarFronts, getVassalRelations } from '../../services/cityAccessService';
import { Flame, Crown, X } from 'lucide-react';

const FrontlineModal = lazy(() => import('../FrontlineModal'));
const WarTacticsModal = lazy(() => import('../WarTacticsModal'));

interface Props {
    character: Character;
    onUpdateCharacter: (newChar: Character, logMsg: string) => void;
}

type HostState =
    | { kind: 'closed' }
    | { kind: 'picker' }
    | { kind: 'frontline'; nation: string }
    | { kind: 'raid'; nation: string };

interface VictoryResult {
    nation: string;
    occGain: number;
    isVassalized: boolean;
    prevOcc: number;
    newOcc: number;
    rankName: string;
}

/**
 * 전선 상황실·거점 습격 전술판을 화면 어디서든 띄우는 호스트.
 * 도시 성문 / 도보 탐험 필드 아군 진지 / 군사 구역 작전 게시판이 requestOpenWarFront()로 요청한다.
 * 지도 창(MapModal, z-200) 위에서도 보이도록 z-[260] 층에 그린다.
 */
const WarFrontHost: React.FC<Props> = ({ character, onUpdateCharacter }) => {
    const [state, setState] = useState<HostState>({ kind: 'closed' });
    const [victory, setVictory] = useState<VictoryResult | null>(null);

    useEffect(() => {
        const handler = (e: Event) => {
            const req = ((e as CustomEvent<WarFrontRequest>).detail || {}) as WarFrontRequest;
            if (!req.nation) {
                setState({ kind: 'picker' });
                return;
            }
            setState(req.view === 'raid' ? { kind: 'raid', nation: req.nation } : { kind: 'frontline', nation: req.nation });
        };
        window.addEventListener(OPEN_WAR_FRONT_EVENT, handler);
        return () => window.removeEventListener(OPEN_WAR_FRONT_EVENT, handler);
    }, []);

    if (state.kind === 'closed' && !victory) return null;

    const fronts = getActiveWarFronts(character);
    const vassals = getVassalRelations(character);

    return (
        <div className="fixed inset-0 z-[260]">
            <Suspense fallback={<div className="absolute inset-0 bg-black/70" />}>
                {state.kind === 'picker' && (
                    <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
                        <div className="w-full max-w-md bg-[#0c1324] border border-red-600/50 rounded-2xl p-5 space-y-3 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)]">
                            <div className="flex items-center justify-between">
                                <h3 className="text-base font-black text-red-300 flex items-center gap-2">
                                    <Flame size={18} /> 전선 작전 게시판
                                </h3>
                                <button onClick={() => setState({ kind: 'closed' })} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#16203a]">
                                    <X size={16} />
                                </button>
                            </div>
                            {fronts.length === 0 && vassals.length === 0 ? (
                                <p className="text-xs text-slate-400 py-6 text-center">현재 교전 중이거나 속국 관계인 나라가 없습니다.</p>
                            ) : (
                                <div className="space-y-2">
                                    {fronts.map(f => (
                                        <button
                                            key={f.nation}
                                            onClick={() => setState({ kind: 'frontline', nation: f.nation })}
                                            className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-red-950/60 border border-red-700/60 hover:border-red-400 text-left"
                                        >
                                            <span className="text-sm font-bold text-white">⚔️ {f.nation}</span>
                                            <span className="text-xs font-mono text-red-300">점유율 {f.occupation}%</span>
                                        </button>
                                    ))}
                                    {vassals.map(v => (
                                        <button
                                            key={v.nation}
                                            onClick={() => setState({ kind: 'frontline', nation: v.nation })}
                                            className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-amber-950/40 border border-amber-700/50 hover:border-amber-400 text-left"
                                        >
                                            <span className="text-sm font-bold text-white flex items-center gap-1.5">
                                                <Crown size={14} className="text-amber-400" /> {v.nation}
                                            </span>
                                            <span className="text-xs text-amber-300">
                                                {v.status === DiplomaticStatus.VASSAL_OWNER ? '우리 속국' : '우리가 속국'}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {state.kind === 'frontline' && (
                    <FrontlineModal
                        character={character}
                        targetNation={state.nation}
                        onClose={() => setState({ kind: 'closed' })}
                        onAttack={() => setState({ kind: 'raid', nation: state.nation })}
                        onUpdateCharacter={onUpdateCharacter}
                    />
                )}

                {state.kind === 'raid' && (
                    <WarTacticsModal
                        isOpen
                        mode="invasion"
                        targetNation={state.nation}
                        character={character}
                        onClose={() => setState({ kind: 'closed' })}
                        onUpdateCharacter={(c, msg) => onUpdateCharacter(c, msg || '')}
                        onVictory={(occGain, isVassalized, prevOcc, newOcc, rankName) =>
                            setVictory({ nation: state.nation, occGain, isVassalized, prevOcc, newOcc, rankName })
                        }
                    />
                )}
            </Suspense>

            {victory && (
                <div className="game-overlay absolute inset-0 z-[300] bg-black/80 flex items-center justify-center p-4">
                    <div className="w-full max-w-sm bg-[#0c1324] border border-amber-500/60 rounded-2xl p-5 text-center space-y-3 shadow-[0_0_50px_rgba(251,191,36,.12),0_30px_80px_rgba(0,0,0,.7)]">
                        <div className="text-3xl">{victory.isVassalized ? '🏛️' : '🚩'}</div>
                        <h3 className="text-lg font-black text-amber-300">
                            {victory.isVassalized ? '국가 정벌 완수 (속국 복속)' : '거점 전술 습격 대승리!'}
                        </h3>
                        <p className="text-xs text-slate-300 leading-relaxed">
                            {victory.isVassalized
                                ? `${victory.nation}의 총사령관을 굴복시켜 속국으로 복속시켰습니다!`
                                : `${victory.nation}의 거점 방어선과 적장을 격파해 전선 점유율을 얻었습니다!`}
                        </p>
                        <div className="text-xs space-y-1 bg-[#070b16]/70 rounded-xl p-3 text-left">
                            <div className="flex justify-between"><span className="text-slate-400">적용 계급 규정</span><span className="text-white font-bold">{victory.rankName}</span></div>
                            <div className="flex justify-between"><span className="text-slate-400">점유율 상승</span><span className="text-emerald-300 font-bold">+{victory.occGain}%</span></div>
                            <div className="flex justify-between"><span className="text-slate-400">현재 점유율</span><span className="text-white font-bold">{victory.prevOcc}% → {victory.newOcc}%</span></div>
                        </div>
                        <button
                            onClick={() => setVictory(null)}
                            className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-slate-950 font-black text-sm"
                        >
                            확인
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default WarFrontHost;
