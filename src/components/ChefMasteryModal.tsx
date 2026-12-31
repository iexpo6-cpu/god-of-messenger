import React from 'react';
import { Character, Companion, JobType } from '../types';
import { ChefHat, X, ChevronUp, Star, Search, Coins, TrendingUp } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    character: Character;
    onUpdateCharacter: (newChar: Character, logMsg: string) => void;
};

const ChefMasteryModalComponent: React.FC<Props> = ({ isOpen, onClose, character, onUpdateCharacter }) => {
    if (!isOpen) return null;

    // 요리사 직업군 동료 찾기
    const assignedIds = character.base?.multiAssignments ? Object.values(character.base.multiAssignments).flat() : [];
    
    const chefs = (character.companions || []).filter(c => c.job === JobType.CHEF);
    const inactiveChefs = (character.inactiveCompanions || []).filter(c => c.job === JobType.CHEF);
    const allChefs = [...chefs, ...inactiveChefs].sort((a, b) => {
        const lvA = a.professions?.cooking?.level || 1;
        const lvB = b.professions?.cooking?.level || 1;
        return lvB - lvA;
    });

    const getRankInfo = (level: number) => {
        if (level >= 100) return { label: '전설 요리사', color: 'text-amber-700', bg: 'bg-amber-100', border: 'border-amber-400' };
        if (level >= 80) return { label: '명인 요리사', color: 'text-amber-700', bg: 'bg-amber-400/10', border: 'border-amber-400' };
        if (level >= 60) return { label: '장인 요리사', color: 'text-orange-700', bg: 'bg-orange-100', border: 'border-orange-400' };
        if (level >= 40) return { label: '숙련 요리사', color: 'text-red-700', bg: 'bg-red-100', border: 'border-red-400' };
        if (level >= 20) return { label: '일반 요리사', color: 'text-blue-700', bg: 'bg-blue-100', border: 'border-blue-400' };
        return { label: '견습 요리사', color: 'text-[#5b6a82]', bg: 'bg-[#e3e8ef]', border: 'border-[#c3cdda]' };
    };

    const handlePromote = (chefId: string) => {
        // Now automatic via cooking, but maybe we can add a manual "Rank Up" button 
        // if level is capped (e.g. every 20 levels)?
        // For now, following user's request to make it purely via cooking, 
        // but they mentioned "관리하고 승급할수있는 시스템".
        // Let's interpret "승급" as Rank Up when EXP is full, or just visual.
        // The user specifically disliked the gold cost.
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
                        <div className="p-4 bg-gradient-to-br from-orange-500 to-red-600 rounded-2xl text-white shadow-lg shadow-orange-500/20">
                            <ChefHat size={32} />
                        </div>
                        <div>
                            <h2 className="text-2xl font-black text-white [text-shadow:0_1px_0_#173a66] tracking-tight">수석 요리사 명부</h2>
                            <p className="text-white [text-shadow:0_1px_0_#173a66] text-sm font-medium mt-1">기지 내 요리사들의 숙련도와 등급을 관리합니다</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                        <button onClick={onClose} className="bg-[#e3e8ef] hover:bg-[#e3e8ef] text-[#5b6a82] p-2.5 rounded-full transition-colors"><X size={20} /></button>
                    </div>
                </div>
                
                {/* Content */}
                <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                    {allChefs.length === 0 ? (
                        <div className="h-64 flex flex-col items-center justify-center text-[#8d99ab] gap-4">
                            <div className="p-6 bg-white rounded-full grayscale opacity-50">
                                <Search size={40} />
                            </div>
                            <p className="font-medium">요리사 직업을 가진 동료를 찾을 수 없습니다</p>
                        </div>
                    ) : (
                        <div className="grid gap-4">
                            {allChefs.map(chef => {
                                const cooking = chef.professions?.cooking || { level: 1, exp: 0, maxExp: 100 };
                                const level = cooking.level;
                                const rank = getRankInfo(level);
                                const isAssigned = assignedIds.includes(chef.id);
                                
                                const expPercent = Math.min(100, (cooking.exp / (cooking.maxExp || 100)) * 100);

                                return (
                                    <motion.div 
                                        key={chef.id} 
                                        layout
                                        className="bg-white p-5 rounded-2xl border border-[#c3cdda] hover:border-[#c3cdda] transition-all flex items-center justify-between group"
                                    >
                                        <div className="flex items-center gap-5 flex-1">
                                            <div className="relative">
                                                <div className="w-16 h-16 bg-[#e3e8ef] rounded-2xl flex items-center justify-center text-3xl shadow-inner border border-[#c3cdda] overflow-hidden">
                                                    {chef.visualUrl ? <img src={chef.visualUrl} alt="" className="w-full h-full object-cover" /> : '👨‍🍳'}
                                                </div>
                                                {isAssigned && (
                                                    <div className="absolute -top-2 -right-2 bg-green-500 w-4 h-4 rounded-full border-2 border-[#c3cdda] shadow-sm" title="배치됨" />
                                                )}
                                            </div>
                                            <div className="flex-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-extrabold text-[#2b3648] text-lg">{chef.name}</span>
                                                    <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold uppercase tracking-wider ${rank.bg} ${rank.color} ${rank.border} border`}>
                                                        {rank.label}
                                                    </span>
                                                </div>
                                                
                                                <div className="mt-3 space-y-1.5">
                                                    <div className="flex justify-between items-center text-[10px] font-bold">
                                                        <span className="text-[#5b6a82]">숙련도 Lv.{level}</span>
                                                        <span className="text-[#6b7a90]">{Math.floor(cooking.exp)} / {cooking.maxExp} EXP</span>
                                                    </div>
                                                    <div className="h-1.5 w-full bg-[#e3e8ef] rounded-full overflow-hidden border border-[#c3cdda]">
                                                        <motion.div 
                                                            initial={{ width: 0 }}
                                                            animate={{ width: `${expPercent}%` }}
                                                            className="h-full bg-gradient-to-r from-orange-500 to-amber-400 shadow-[0_0_10px_rgba(249,115,22,0.3)]"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="ml-6 flex flex-col items-end gap-2">
                                            {isAssigned ? (
                                                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-green-100 text-green-700 rounded-lg border border-green-400">
                                                    <TrendingUp size={12} />
                                                    <span className="text-[10px] font-black italic">ACTIVE</span>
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
                        ※ 요리사는 기지 요리 시설에 배치된 상태에서 요리를 완료할 때마다 숙련도(EXP)를 획득합니다.<br/>
                        숙련도가 일정 수치에 도달하면 자동으로 숙련 레벨이 상승하며, 더 높은 품질의 요리를 만들 수 있습니다.
                    </p>
                </div>
            </motion.div>
        </div>
    );
};

export const ChefMasteryModal = React.memo(ChefMasteryModalComponent, (prev, next) => {
    if (!prev.isOpen && !next.isOpen) return true;
    return false;
});

export default ChefMasteryModal;
