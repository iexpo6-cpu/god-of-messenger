import React, { useMemo, useState } from 'react';
import { Character, SimpleStudent } from '../types';
import { Sparkles, Music, Wand2, Theater, Users, X, CheckCircle2 } from 'lucide-react';
import EventSceneStage from './EventSceneStage';
import ElementaryBackdrop from './ElementaryBackdrop';
import FestivalStageCanvas from './school/FestivalStageCanvas';
import { applyFestivalResult, buildFestivalScene, FestivalKind, FestivalQuality } from '../services/elementaryEventService';
import { processTimeSkip } from '../services/timeEngine';
import type { EventSceneScript } from '../services/choiceEventScenes';

interface Props {
    character: Character;
    onClose: () => void;
    onUpdateCharacter: (nextChar: Character, logMsg: string) => void;
}

type Step = 'setup' | 'perform' | 'stage' | 'done';

const FESTIVAL_OPTIONS: { kind: FestivalKind; title: string; desc: string; icon: React.ReactNode }[] = [
    { kind: 'play', title: '영웅 연극 무대', desc: '초대 신의 사자 이야기를 극으로 꾸며 무대에 올립니다 (WIS·AGI)', icon: <Theater size={18} className="text-amber-700" /> },
    { kind: 'music', title: '합창 & 악기 연주', desc: '학우와 화음을 맞춰 아름다운 가을 선율을 들려줍니다 (WIS·CTRL)', icon: <Music size={18} className="text-sky-700" /> },
    { kind: 'magic', title: '미니 신력 시연회', desc: '기초 신력과 마법 불꽃으로 화려한 볼거리를 선보입니다 (INT·CTRL)', icon: <Wand2 size={18} className="text-purple-700" /> }
];

const ElementaryFestivalModal: React.FC<Props> = ({ character, onClose, onUpdateCharacter }) => {
    const classmates = useMemo(
        () => (character.schoolData?.classmates || []).filter(c => !c.isDead && !c.isEternalRival),
        [character.schoolData?.classmates]
    );
    const [step, setStep] = useState<Step>('setup');
    const [kind, setKind] = useState<FestivalKind>('play');
    const [partnerId, setPartnerId] = useState<string>(classmates[0]?.id || '');
    const [stageScript, setStageScript] = useState<EventSceneScript | null>(null);
    const [finalSummary, setFinalSummary] = useState<string>('');

    // 무대 완성도(0~100)를 기존 등급 계산의 무작위·연습 방향 몫 대신 넣는다
    const handleStageFinish = (perf: number) => {
        const statVal =
            kind === 'magic'
                ? character.stats?.int || 10
                : kind === 'music'
                    ? character.stats?.ctrl || 10
                    : character.stats?.wis || 10;
        const partner = classmates.find(c => c.id === partnerId) || null;
        const affBonus = (partner?.affection || 0) >= 30 ? 15 : 0;
        const score = statVal + affBonus + Math.round(perf * 0.28);
        const quality: FestivalQuality = score >= 36 ? 'S' : score >= 24 ? 'A' : 'B';

        const { nextChar, summary } = applyFestivalResult(character, {
            kind,
            partnerId: partner?.id,
            quality
        });
        const { updatedCharacter, systemLogs } = processTimeSkip(nextChar, 1);
        setFinalSummary(summary);
        onUpdateCharacter(
            updatedCharacter,
            `[초급 학예회] ${summary} (날짜 변경: ${updatedCharacter.currentDate})${systemLogs.length > 0 ? '\n' + systemLogs.slice(0, 1).join('\n') : ''}`
        );
        setStageScript(buildFestivalScene(updatedCharacter, partner, kind, quality));
        setStep('stage');
    };

    if (step === 'perform') {
        return (
            <FestivalStageCanvas
                character={character}
                kind={kind}
                partner={classmates.find(c => c.id === partnerId) || null}
                onFinish={handleStageFinish}
            />
        );
    }
    if (step === 'stage' && stageScript) {
        return (
            <EventSceneStage
                script={stageScript}
                character={character}
                onDone={() => setStep('done')}
                finishLabel="무대 마치기"
                approachText="학예회 막이 오른다…"
                zIndex={1100}
            />
        );
    }

    return (
        <div className="game-overlay fixed inset-0 z-[1050] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm">
            <div className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] w-full max-w-lg bg-[#cfd9e6]   rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                <div className="bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] border-b border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.55)] p-4       flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 bg-purple-100 border border-purple-400 rounded-xl text-purple-700">
                            <Sparkles size={18} />
                        </div>
                        <div>
                            <div className="text-[10px] font-bold text-white uppercase">초급학교 {character.schoolData?.grade || 1}학년 시즌 이벤트</div>
                            <h3 className="text-base font-black text-white [text-shadow:0_1px_0_#173a66]">가을 학예회 발표</h3>
                        </div>
                    </div>
                    {step === 'setup' && (
                        <button onClick={onClose} className="shrink-0 w-7 h-6 flex items-center justify-center rounded-md border border-[#7a2417] bg-gradient-to-b from-[#ff9a7d] to-[#d9432a] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.55)] cursor-pointer">
                            <X size={18} />
                        </button>
                    )}
                </div>

                {/* 학교 강당 무대 비주얼 배너 */}
                <div className="relative h-24 sm:h-28 border-b border-[#c3cdda] overflow-hidden shrink-0">
                    <ElementaryBackdrop variant="auditorium_stage" compact />
                    <div className="relative z-10 h-full flex items-end justify-between px-4 pb-2">
                        <span className="px-2 py-0.5 rounded-full bg-[#eef1f6] border border-amber-400 text-[10px] font-bold text-amber-700">
                            🎭 초급학교 대강당 특설 무대
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#eef1f6] border border-purple-400 text-[10px] font-bold text-purple-700">
                            {FESTIVAL_OPTIONS.find(o => o.kind === kind)?.title}
                        </span>
                    </div>
                </div>

                <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
                    {step === 'setup' && (
                        <>
                            <div>
                                <div className="text-xs font-bold text-[#3d4b61] mb-2">1. 발표 종목 선택</div>
                                <div className="space-y-2">
                                    {FESTIVAL_OPTIONS.map(opt => (
                                        <button
                                            key={opt.kind}
                                            onClick={() => setKind(opt.kind)}
                                            className={`w-full p-3 rounded-xl border text-left flex items-center gap-3 transition-all ${
                                                kind === opt.kind
                                                    ? 'bg-purple-100 border-purple-400 text-[#2b3648]'
                                                    : 'bg-white border-[#c3cdda] text-[#3d4b61] hover:bg-[#e3e8ef]'
                                            }`}
                                        >
                                            <div className="p-2 rounded-lg bg-[#eef1f6] shrink-0">{opt.icon}</div>
                                            <div>
                                                <div className="text-xs font-bold">{opt.title}</div>
                                                <div className="text-[10px] text-[#5b6a82] mt-0.5">{opt.desc}</div>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <div className="text-xs font-bold text-[#3d4b61] mb-2 flex items-center gap-1.5">
                                    <Users size={14} className="text-purple-700" />
                                    2. 함께 무대에 설 학우 선택
                                </div>
                                {classmates.length === 0 ? (
                                    <p className="text-xs text-[#5b6a82]">같은 반 친구가 없어 단독 무대로 진행합니다.</p>
                                ) : (
                                    <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
                                        {classmates.slice(0, 8).map(c => (
                                            <button
                                                key={c.id}
                                                onClick={() => setPartnerId(c.id)}
                                                className={`p-2.5 rounded-xl border text-left text-xs transition-all ${
                                                    partnerId === c.id
                                                        ? 'bg-amber-100 border-amber-400 text-amber-700'
                                                        : 'bg-white border-[#c3cdda] text-[#3d4b61] hover:bg-[#e3e8ef]'
                                                }`}
                                            >
                                                <div className="font-bold truncate">{c.name}</div>
                                                <div className="text-[10px] text-[#5b6a82]">호감도 {c.affection || 0}</div>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <button
                                onClick={() => setStep('perform')}
                                className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-400 hover:to-pink-400 text-white font-black text-sm shadow-lg"
                            >
                                🎬 무대에 오르기
                            </button>
                        </>
                    )}

                    {step === 'done' && (
                        <div className="space-y-4 text-center py-2">
                            <Sparkles size={40} className="mx-auto text-purple-700" />
                            <div className="text-base font-black text-[#2b3648]">학예회 발표 완료!</div>
                            <div className="p-3.5 rounded-xl bg-purple-100 border border-purple-400 text-xs text-purple-700 font-bold flex items-center justify-center gap-2">
                                <CheckCircle2 size={16} className="text-purple-700 shrink-0" />
                                <span>{finalSummary}</span>
                            </div>
                            <div className="text-[11px] text-[#5b6a82]">공연 장면이 추억 앨범에 저장되었습니다.</div>
                            <button
                                onClick={onClose}
                                className="w-full py-2.5 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-black text-sm"
                            >
                                교정으로 돌아가기
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ElementaryFestivalModal;
