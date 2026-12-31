import React, { useEffect, useMemo, useState } from 'react';
import { Character } from '../types';
import { WEAPON_TYPE_KOREAN } from '../constants';
import { getScenePrefs } from '../services/scenePreferences';
import TrainingStage, { TrainingRolls } from './stage/TrainingStage';

export interface TrainingReportData {
    type: 'exp' | 'stat' | 'mastery';
    targetName: string;
    trainingCount: number;
    baseGain: number | string;
    trainerMultiplier: number;
    hasTrainerBonus: boolean;
    trainerBranchName?: string;
    finalGainText: string;
    details: {
        label: string;
        value: string;
        color?: string;
    }[];
    resourcesSpent: {
        name: string;
        amount: number | string;
    }[];
    remainingCount: number;
    /** 아래는 훈련 장면용 */
    targetId?: string;
    trainerName?: string;
    statKey?: string;
    weaponType?: string;
    rolls?: TrainingRolls;
}

interface TrainingReportModalProps {
    data: TrainingReportData | null;
    character: Character;
    onClose: () => void;
}

const TITLE = { exp: '경험치 훈련', stat: '능력치 훈련', mastery: '무기 숙련도 훈련' };
/** 장면과 큰 글씨에 이미 나온 항목은 상세 내역에서 뺀다 */
const SHOWN = /^(훈련 판정 결과|최종 |훈련 대상)/;

const TrainingReportModalComponent: React.FC<TrainingReportModalProps> = ({ data, character, onClose }) => {
    const [finished, setFinished] = useState(() => !getScenePrefs().enabled);
    // 훈련 직후의 인물 정보가 바뀌어도 장면은 이어지게 처음 값으로 고정한다
    const cast = useMemo(() => {
        const all: any[] = [...(character.companions || []), ...(character.inactiveCompanions || [])];
        const isPlayer = !data?.targetId || data.targetId === 'player' || data.targetId === character.name;
        const trainer = data?.trainerName && data.trainerName !== '미배치'
            ? all.find(c => c.name === data.trainerName) || (data.trainerName === character.name ? character : null)
            : null;
        const trainee = isPlayer ? character : all.find(c => c.id === data?.targetId) || character;
        return { trainee, trainer: trainer === trainee ? null : trainer };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [data]);
    useEffect(() => setFinished(!getScenePrefs().enabled), [data]);

    if (!data) return null;
    const rolls = data.rolls || { great: 0, success: 1, fail: 0 };
    const weaponKr = data.weaponType ? (WEAPON_TYPE_KOREAN as any)[data.weaponType] || data.weaponType : '';
    const gainText = data.weaponType ? data.finalGainText.replace(data.weaponType, weaponKr) : data.finalGainText.replace('MAXHP', '최대 HP').replace('MAXMP', '최대 MP');
    const gainShort = gainText.replace(/\s*\(.*\)\s*$/, '');

    return (
        <div className="game-overlay fixed inset-0 z-[1100] flex items-center justify-center bg-black/90 p-2 sm:p-4">
            <div className="w-full max-w-5xl max-h-[96vh] flex flex-col overflow-hidden rounded-lg border border-[#6b5a3c] bg-[#1b1714]">
                <div className="relative w-full aspect-[4/3] sm:aspect-video min-h-0 shrink overflow-hidden bg-[#2a2430]">
                    <TrainingStage
                        character={character}
                        trainee={cast.trainee}
                        trainer={cast.trainer}
                        type={data.type}
                        statKey={data.statKey}
                        weaponType={data.weaponType}
                        rolls={rolls}
                        gainText={gainShort}
                        finished={finished}
                        onFinish={() => setFinished(true)}
                    />
                    <div className="absolute inset-x-0 top-0 pt-3 pb-8 text-center pointer-events-none bg-gradient-to-b from-black/70 to-transparent">
                        <div className="text-xl sm:text-3xl font-black text-white leading-tight">{TITLE[data.type]}</div>
                        <div className="text-xs sm:text-sm text-[#e9dcc0]">{data.trainingCount.toLocaleString()}회</div>
                    </div>
                </div>

                <div className="p-3 sm:p-4 space-y-3 overflow-y-auto shrink-0 max-h-[56vh] sm:max-h-[50vh]">
                    {!finished ? (
                        <button
                            type="button"
                            onClick={() => setFinished(true)}
                            className="w-full py-3 rounded-md bg-[#332c26] hover:bg-[#42392f] text-[#e9dcc0] text-sm font-bold"
                        >
                            결과 바로 보기
                        </button>
                    ) : (
                        <>
                            <div>
                                <div className="text-sm text-[#cbbda0]">{data.targetName}</div>
                                <div className="text-lg sm:text-2xl font-black text-[#ffcf5a]">{gainText}</div>
                            </div>
                            <div className="grid grid-cols-3 gap-2 text-center">
                                {([['대성공', rolls.great, 'text-[#ffcf5a]'], ['성공', rolls.success, 'text-[#b9e6a2]'], ['실패', rolls.fail, 'text-[#cbbda0]']] as const).map(([label, n, color]) => (
                                    <div key={label} className="rounded-md bg-[#2a231d] py-2">
                                        <div className={`text-xl sm:text-2xl font-black ${color}`}>{n.toLocaleString()}</div>
                                        <div className="text-xs sm:text-sm text-[#e9dcc0]">{label}</div>
                                    </div>
                                ))}
                            </div>
                            <div className="grid sm:grid-cols-2 gap-x-8 gap-y-1 text-sm">
                                {data.details.filter(d => !SHOWN.test(d.label)).map(d => (
                                    <div key={d.label} className="flex justify-between gap-3">
                                        <span className="text-[#cbbda0]">{d.label}</span>
                                        <span className="font-bold text-white text-right">{data.weaponType && d.value === data.weaponType ? weaponKr : d.value.replace('MAXHP', '최대 HP').replace('MAXMP', '최대 MP')}</span>
                                    </div>
                                ))}
                                <div className="flex justify-between gap-3">
                                    <span className="text-[#cbbda0]">쓴 자원</span>
                                    <span className="font-bold text-white text-right">{data.resourcesSpent.map(r => `${r.name} ${r.amount}`).join(', ') || '없음'}</span>
                                </div>
                                <div className="flex justify-between gap-3">
                                    <span className="text-[#cbbda0]">오늘 남은 횟수</span>
                                    <span className="font-bold text-white text-right">{data.remainingCount}회</span>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={onClose}
                                className="w-full py-3 rounded-md bg-[#b23a2b] hover:bg-[#c94636] text-white text-base sm:text-lg font-black"
                            >
                                확인
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export const TrainingReportModal = React.memo(TrainingReportModalComponent, (a, b) => a.data === b.data);
