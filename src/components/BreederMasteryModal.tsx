import React from 'react';
import { Character, Companion, JobType } from '../types';
import { getBreederDailyTrainingCount } from '../services/monsterTrainingLimitService';
import { Dog, X, Star, Search, TrendingUp } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    character: Character;
    onUpdateCharacter: (newChar: Character, logMsg: string) => void;
};

const BreederMasteryModalComponent: React.FC<Props> = ({ isOpen, onClose, character, onUpdateCharacter }) => {
    if (!isOpen) return null;

    // 사육사 직업군 동료 찾기
    const assignedIds = character.base?.multiAssignments ? Object.values(character.base.multiAssignments).flat() : [];
    
    const breeders = (character.companions || []).filter(c => c.job === JobType.BREEDER);
    const inactiveBreeders = (character.inactiveCompanions || []).filter(c => c.job === JobType.BREEDER);
    const allBreeders = [...breeders, ...inactiveBreeders].sort((a, b) => {
        const lvA = a.professions?.breeding?.level || 1;
        const lvB = b.professions?.breeding?.level || 1;
        return lvB - lvA;
    });

    const getRankInfo = (level: number) => {
        if (level >= 100) return { label: '전설 사육사', color: 'text-amber-700', bg: 'bg-amber-100', border: 'border-amber-400' };
        if (level >= 80) return { label: '명인 사육사', color: 'text-amber-700', bg: 'bg-amber-400/10', border: 'border-amber-400' };
        if (level >= 60) return { label: '장인 사육사', color: 'text-orange-700', bg: 'bg-orange-100', border: 'border-orange-400' };
        if (level >= 40) return { label: '숙련 사육사', color: 'text-red-700', bg: 'bg-red-100', border: 'border-red-400' };
        if (level >= 20) return { label: '일반 사육사', color: 'text-blue-700', bg: 'bg-blue-100', border: 'border-blue-400' };
        return { label: '견습 사육사', color: 'text-[#5b6a82]', bg: 'bg-[#e3e8ef]', border: 'border-[#c3cdda]' };
    };

    return (
        <div className="game-overlay fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] bg-[#cfd9e6] w-full max-w-2xl rounded-[2.5rem]   shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
            >
                {/* Header */}
                <div className="bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] border-b border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.55)] p-8   flex justify-between items-center  backdrop-blur-xl">
                    <div className="flex items-center gap-5">
                        <div className="p-4 bg-gradient-to-br from-red-500 to-amber-600 rounded-2xl text-white shadow-lg shadow-red-500/20">
                            <Dog size={32} />
                        </div>
                        <div>
                            <h2 className="text-2xl font-black text-white [text-shadow:0_1px_0_#173a66] tracking-tight">수석 사육사 명부</h2>
                            <p className="text-white [text-shadow:0_1px_0_#173a66] text-sm font-medium mt-1">기지 내 사육사들의 숙련도와 등급을 관리합니다</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                        <button onClick={onClose} className="bg-[#e3e8ef] hover:bg-[#e3e8ef] text-[#5b6a82] p-2.5 rounded-full transition-colors"><X size={20} /></button>
                    </div>
                </div>
                
                {/* Content */}
                <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                    {allBreeders.length === 0 ? (
                        <div className="h-64 flex flex-col items-center justify-center text-[#8d99ab] gap-4">
                            <div className="p-6 bg-white rounded-full grayscale opacity-50">
                                <Search size={40} />
                            </div>
                            <p className="font-medium">사육사 직업을 가진 동료를 찾을 수 없습니다</p>
                        </div>
                    ) : (
                        <div className="grid gap-4">
                            {allBreeders.map(breeder => {
                                const breeding = breeder.professions?.breeding || { level: 1, exp: 0, maxExp: 100 };
                                const level = breeding.level;
                                const rank = getRankInfo(level);
                                const isAssigned = assignedIds.includes(breeder.id);
                                
                                const expPercent = Math.min(100, (breeding.exp / (breeding.maxExp || 100)) * 100);
                                const trainingBonus = getBreederDailyTrainingCount(level);

                                return (
                                    <motion.div 
                                        key={breeder.id} 
                                        layout
                                        className="bg-white p-5 rounded-2xl border border-[#c3cdda] hover:border-[#c3cdda] transition-all flex items-center justify-between group"
                                    >
                                        <div className="flex items-center gap-5 flex-1">
                                            <div className="relative">
                                                <div className="w-16 h-16 bg-[#e3e8ef] rounded-2xl flex items-center justify-center text-3xl shadow-inner border border-[#c3cdda] overflow-hidden">
                                                    {breeder.visualUrl ? <img src={breeder.visualUrl} alt="" className="w-full h-full object-cover" /> : '👨‍🌾'}
                                                </div>
                                                {isAssigned && (
                                                    <div className="absolute -top-2 -right-2 bg-green-500 w-4 h-4 rounded-full border-2 border-[#c3cdda] shadow-sm" title="배치됨" />
                                                )}
                                            </div>
                                            <div className="flex-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="font-extrabold text-[#2b3648] text-lg">{breeder.name}</span>
                                                    <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold uppercase tracking-wider ${rank.bg} ${rank.color} ${rank.border} border`}>
                                                        {rank.label}
                                                    </span>
                                                    <span className="text-[10px] px-2 py-0.5 rounded-md font-bold bg-amber-100 text-amber-700 border border-amber-300">
                                                        일일 훈련 +{trainingBonus.dailyCount}회
                                                    </span>
                                                </div>
                                                
                                                <div className="mt-3 space-y-1.5">
                                                    <div className="flex justify-between items-center text-[10px] font-bold">
                                                        <span className="text-[#5b6a82]">숙련도 Lv.{level}</span>
                                                        <span className="text-[#6b7a90]">{Math.floor(breeding.exp)} / {breeding.maxExp} EXP</span>
                                                    </div>
                                                    <div className="h-1.5 w-full bg-[#e3e8ef] rounded-full overflow-hidden border border-[#c3cdda]">
                                                        <motion.div 
                                                            initial={{ width: 0 }}
                                                            animate={{ width: `${expPercent}%` }}
                                                            className="h-full bg-gradient-to-r from-red-500 to-amber-500 shadow-[0_0_10px_rgba(239,68,68,0.3)]"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="ml-6 flex flex-col items-end gap-2">
                                            {isAssigned ? (
                                                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-green-100 text-green-700 rounded-lg border border-green-400">
                                                    <TrendingUp size={12} />
                                                    <span className="text-[10px] font-black">배치 근무 중</span>
                                                </div>
                                            ) : (
                                                <div className="text-[10px] text-[#6b7a90] font-bold px-3 py-1.5 bg-[#e3e8ef] rounded-lg">
                                                    대기 중
                                                </div>
                                            )}
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </div>
                    )}
                </div>
                
                {/* Footer Tip */}
                <div className="p-6 bg-white border-t border-[#c3cdda]">
                    <p className="text-[10px] text-[#6b7a90] text-center leading-relaxed font-medium">
                        ※ 사육사는 몬스터 사육소 시설에 배치된 상태에서 부화, 관리, 훈련을 수행할 때마다 숙련도(EXP)를 획득합니다.<br/>
                        ※ 사육소 시설 개수(개당 3회) 및 사육사 인원수(최대 10명분)가 합산되어 적용되며, 몬스터 사육소 일일 훈련은 최대 100회로 제한됩니다.
                    </p>
                </div>
            </motion.div>
        </div>
    );
};

export const BreederMasteryModal = React.memo(BreederMasteryModalComponent, (prev, next) => {
    if (!prev.isOpen && !next.isOpen) return true;
    return false;
});

export default BreederMasteryModal;
