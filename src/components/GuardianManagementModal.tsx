
import React, { useState, useEffect } from 'react';
import { Character, Enemy, Stats, Companion, ClassTier, JobType } from '../types';
import { X, Shield, Sword, Heart, Target, Sparkles, UserPlus, Zap, Activity, Brain, User, AlertCircle, CheckCircle, Info, Loader2, Coins, Flame, Gem, Package, TrendingUp } from 'lucide-react';
import ActionResultModal, { ResultData } from './ActionResultModal';
import { BossData } from '../bossMonsters';
import { assignRandomCombatStyle } from '../utils';
import { GUARDIAN_MAX_STAGE, GUARDIAN_STAGE_COST, guardianStageOf, guardianScaleOf, guardianStatMult } from '../services/guardianGrowth';

interface Props {
    character: Character;
    bossData: BossData;
    onClose: () => void;
    onUpdateCharacter: (newChar: Character, logMsg: string) => void;
    materialName?: string; 
    messengerName?: string;
}

const MAX_TRAIN_COUNT = 100;

const GuardianManagementModal: React.FC<Props> = ({ character, bossData, onClose, onUpdateCharacter, materialName, messengerName }) => {
    const [resultData, setResultData] = useState<ResultData | null>(null);
    const [isProcessing, setIsProcessing] = useState(false);

    const guardianId = `${bossData.name}_${character.currentLocation?.nation}`;
    const localGuardian = character.base?.guardianData?.[guardianId] || {
        level: bossData.level,
        stats: {
            hp: bossData.level * 10000,
            maxHp: bossData.level * 10000,
            mp: bossData.level * 2000,
            maxMp: bossData.level * 2000,
            str: Math.floor(bossData.level * 50),
            int: Math.floor(bossData.level * 50),
            wis: bossData.level * 100,
            def: bossData.level * 100,
            agi: Math.floor(bossData.level * 25),
            ctrl: bossData.level * 100
        },
        affection: 100,
        trainCount: 0 
    };

    // 정식 동료 영입 여부 판별
    const isRecruited = character.companions.some(c => c.name.includes(bossData.name)) || 
                      character.inactiveCompanions?.some(c => c.name.includes(bossData.name));

    const trainCount = localGuardian.trainCount || 0;
    const successRate = 20 + (MAX_TRAIN_COUNT - trainCount) * 0.8;
    const growthStage = guardianStageOf(localGuardian as any);
    const nextCost = growthStage < GUARDIAN_MAX_STAGE ? GUARDIAN_STAGE_COST[growthStage + 1] : null;
    const essenceName = materialName || '사자의 정수';
    const essenceHave = character.inventory.filter(i => i.name === essenceName).length;
    const manaHave = character.base?.resources?.manaCrystal || 0;

    // 성체화: 재료만 있으면 확실히 한 단계 성장 (실패 없음) — 몸집이 커지고 모든 능력치 +10%
    const handleGrowStage = () => {
        if (isRecruited || !nextCost || !character.base) return;
        const missing: string[] = [];
        if (manaHave < nextCost.mana) missing.push(`마정석 ${(nextCost.mana - manaHave).toLocaleString()}개`);
        if (essenceHave < nextCost.essence) missing.push(` ${nextCost.essence - essenceHave}개`);
        if (missing.length > 0) {
            setResultData({ type: 'warning', title: '재료 부족', message: '성체화에는 마정석과 정수가 필요합니다.', items: missing.map(m => ({ label: '부족', after: m })) });
            return;
        }
        const newChar = JSON.parse(JSON.stringify(character)) as Character;
        if (!newChar.base) return;
        if (!newChar.base.resources) newChar.base.resources = {} as any;
        newChar.base.resources.manaCrystal = (newChar.base.resources.manaCrystal || 0) - nextCost.mana;
        let toRemove = nextCost.essence;
        newChar.inventory = newChar.inventory.filter(item => {
            if (toRemove > 0 && item.name === essenceName) { toRemove--; return false; }
            return true;
        });
        const ratio = guardianStatMult(growthStage + 1) / guardianStatMult(growthStage);
        const newStats = { ...localGuardian.stats } as Stats;
        (Object.keys(newStats) as (keyof Stats)[]).forEach(k => {
            const v = newStats[k];
            if (typeof v === 'number') (newStats as any)[k] = Math.floor(v * ratio);
        });
        if (!newChar.base.guardianData) newChar.base.guardianData = {};
        newChar.base.guardianData[guardianId] = { ...localGuardian, stats: newStats, growthStage: growthStage + 1 } as any;
        onUpdateCharacter(newChar, `[수호수 성체화] ${bossData.name}이(가) ${growthStage + 1}단계로 자라 몸집이 커지고 모든 능력치가 늘어났습니다.`);
        setResultData({
            type: 'success',
            title: '성체화 성공!',
            message: `의 몸집이 한층 커지고 힘이 깃들었습니다.`,
            items: [
                { label: '성체화 단계', before: `/${GUARDIAN_MAX_STAGE}`, after: `/${GUARDIAN_MAX_STAGE}` },
                { label: '크기', before: `×${guardianScaleOf(growthStage)}`, after: `×${guardianScaleOf(growthStage + 1)}` },
                { label: '능력치 보너스', after: `+${(growthStage + 1) * 10}%` }
            ]
        });
    };

    const handleTrainStat = (statKey: keyof Stats) => {
        if (isRecruited) return;
        if (trainCount >= MAX_TRAIN_COUNT) {
            alert("이미 최대 성장 한도(100회)에 도달했습니다.");
            return;
        }

        const costMana = 50;
        const currentMana = character.base?.resources.manaCrystal || 0;
        
        const materialIdx = materialName ? character.inventory.findIndex(i => i.name === materialName) : -1;

        const missing = [];
        if (currentMana < costMana) missing.push(`마정석 ${costMana - currentMana}개`);
        if (materialName && materialIdx === -1) missing.push(`${materialName} 1개`);

        if (missing.length > 0) {
            setResultData({ 
                type: 'warning', 
                title: '재료 부족', 
                message: '성장을 위해 마정석과 사자의 정수가 모두 필요합니다.', 
                items: missing.map(m => ({ label: '부족', after: m })) 
            });
            return;
        }

        const newChar = JSON.parse(JSON.stringify(character)) as Character;
        if (!newChar.base) return;
        if (!newChar.base.resources) newChar.base.resources = {} as any;
        newChar.base.resources.manaCrystal = (newChar.base.resources.manaCrystal || 0) - costMana;
        
        if (materialIdx !== -1) {
            let removed = false;
            newChar.inventory = newChar.inventory.filter(item => {
                if (!removed && item.name === materialName) {
                    removed = true;
                    return false;
                }
                return true;
            });
        }

        const roll = Math.random() * 100;
        const isSuccess = roll < successRate;

        if (isSuccess) {
            const boost = Math.floor(localGuardian.level * 0.5) + 10;
            const newStats = { ...localGuardian.stats };
            newStats[statKey] = (newStats[statKey] || 0) + boost;
            if (statKey === 'maxHp') newStats.hp = (newStats.hp || 0) + boost;
            if (statKey === 'maxMp') newStats.mp = (newStats.mp || 0) + boost;

            if (!newChar.base.guardianData) newChar.base.guardianData = {};
            newChar.base.guardianData[guardianId] = { 
                ...localGuardian, 
                stats: newStats, 
                trainCount: trainCount + 1 
            };

            const logMsg = `[수호수 성장] ${materialName || '사자의 정수'}와 마정석을 사용하여 ${bossData.name}의 ${statKey.toUpperCase()}가 ${boost} 상승했습니다. (성공)`;
            onUpdateCharacter(newChar, logMsg);
            
            setResultData({
                type: 'success',
                title: '성장 성공!',
                message: '사자의 정수와 마력이 조화를 이루어 수호수가 강력해졌습니다.',
                items: [
                    { label: statKey.toUpperCase(), after: `+${boost}` },
                    { label: '성장 횟수', before: `${trainCount}/100`, after: `${trainCount + 1}/100` },
                    { label: '확률', after: `${successRate.toFixed(1)}%` }
                ],
                theater: { kind: 'guardianTrain', name: bossData.name, image: bossData.visualUrl, success: true, label: `${({ maxHp: '생명력', maxMp: '마력', str: '물리 공격력', int: '마법 공격력', def: '방어력', agi: '민첩', wis: '지혜', ctrl: '통제력' } as Record<string, string>)[statKey] || statKey} +${boost}` }
            });
        } else {
            const logMsg = `[수호수 성장] ${bossData.name}의 능력치 강화에 실패했습니다. (확률: ${successRate.toFixed(1)}%)`;
            onUpdateCharacter(newChar, logMsg);
            
            setResultData({
                type: 'failure',
                title: '성장 실패',
                message: '마력이 불안정하여 정수가 흩어졌습니다. 재료만 소모되었습니다.',
                items: [{ label: '성공 확률', after: `${successRate.toFixed(1)}%` }],
                theater: { kind: 'guardianTrain', name: bossData.name, image: bossData.visualUrl, success: false, label: '' }
            });
        }
    };

    const handleCommunion = () => {
        if (isRecruited) return;
        const costFaith = 10;
        if ((character.faith || 0) < costFaith) {
            setResultData({ 
                type: 'warning', 
                title: '신앙심 부족', 
                message: '신의 뜻을 전달할 신앙심이 부족합니다.', 
                items: [{ label: '필요 신앙심', after: `${costFaith}` }] 
            });
            return;
        }

        const newChar = JSON.parse(JSON.stringify(character)) as Character;
        newChar.faith = (newChar.faith || 0) - costFaith;

        const boost = 5;
        const newAffection = Math.min(200, localGuardian.affection + boost);

        if (!newChar.base) newChar.base = { level: 0, resources: {} as any, residents: [], facilities: [], assignments: {}, storage: [], facilityLevels: {}, dailyCounts: {}, elementalShards: {}, capturedMonsters: [], gridSize: 2, layout: [] };
        if (!newChar.base.guardianData) newChar.base.guardianData = {};
        newChar.base.guardianData[guardianId] = { 
            ...localGuardian, 
            affection: newAffection 
        };

        const logMsg = `[수호수 관리] 신앙심을 소모하여 ${bossData.name}와 정신적으로 교감했습니다.`;
        onUpdateCharacter(newChar, logMsg);

        setResultData({ 
            type: 'info', 
            title: '정신적 교감', 
            message: '사자의 의지가 수호수에게 전달되어 깊은 유대감을 형성했습니다.', 
            items: [
                { label: '친밀도', before: localGuardian.affection, after: newAffection }, 
                { label: '소모 신앙심', after: `${costFaith}` }
            ],
            theater: { kind: 'guardianBond', name: bossData.name, image: bossData.visualUrl }
        });
    };

    const handleRecruit = () => {
        if (isRecruited) return;
        if (localGuardian.affection < 150) {
            setResultData({ 
                type: 'warning', 
                title: '유대감 부족', 
                message: '수호수와의 유대감이 부족합니다. (친밀도 150 이상 필요)', 
                items: [{ label: '현재 친밀도', after: localGuardian.affection }] 
            });
            return;
        }

        setIsProcessing(true);
        setTimeout(() => {
            const newChar = JSON.parse(JSON.stringify(character)) as Character;
            const newCompanion: Companion = {
                id: `guardian_${guardianId}`,
                name: `[수호수] ${bossData.name}`,
                age: "측정 불가",
                gender: "무성",
                race: "몬스터",
                appearance: bossData.description,
                personality: "충직함",
                classType: "성전 수호자",
                job: JobType.UNEMPLOYED, 
                level: localGuardian.level,
                currentExp: 0,
                maxExp: localGuardian.level * 1000,
                statPoints: 0,
                classTier: ClassTier.FINAL,
                shinryokuType: bossData.shinryokuType,
                stats: { ...localGuardian.stats },
                skills: bossData.skills,
                equipment: {},
                inventory: [],
                affection: 100,
                loyalty: 100,
                isMonster: true,
                monsterData: {
                    ...localGuardian,
                    id: `guardian_${guardianId}`,
                    name: bossData.name,
                    hp: localGuardian.stats.hp,
                    maxHp: localGuardian.stats.maxHp,
                    statusEffects: [],
                    isTamed: true,
                    capturedDate: character.currentDate || '',
                    rank: 'SSS',
                    visualUrl: bossData.visualUrl
                } as any
            };

            const preppedCompanion = assignRandomCombatStyle(newCompanion, true, true);
            if (newChar.companions.length < 5) {
                newChar.companions.push(preppedCompanion);
            } else {
                if (!newChar.inactiveCompanions) newChar.inactiveCompanions = [];
                newChar.inactiveCompanions.push(preppedCompanion);
            }

            onUpdateCharacter(newChar, `[영입] 성전의 수호수 ${bossData.name}가 정식으로 당신의 여정에 합류했습니다.`);
            setResultData({
                type: 'success',
                title: '영입 대성공',
                message: `${bossData.name}이(가) 당신의 권능을 인정하고 곁을 지키기로 맹세했습니다.`,
                items: [{ label: '영입 대상', after: bossData.name }, { label: '등급', after: '신성수' }],
                theater: { kind: 'guardianJoin', name: bossData.name, image: bossData.visualUrl }
            });
            setIsProcessing(false);
        }, 120);
    };

    const allStatsList: { k: keyof Stats, l: string, i: any, c: string }[] = [
        { k: 'maxHp', l: 'HP (최대 생명력)', i: Heart, c: 'text-rose-700' },
        { k: 'maxMp', l: 'MP (최대 마력)', i: Gem, c: 'text-cyan-700' },
        { k: 'str', l: 'STR (물리 공격력)', i: Sword, c: 'text-red-700' },
        { k: 'int', l: 'INT (마법 공격력)', i: Zap, c: 'text-purple-700' },
        { k: 'def', l: 'DEF (방어력)', i: Shield, c: 'text-green-700' },
        { k: 'agi', l: 'AGI (민첩성)', i: Activity, c: 'text-yellow-700' },
        { k: 'wis', l: 'WIS (지혜)', i: Brain, c: 'text-blue-700' },
        { k: 'ctrl', l: 'CTRL (통제력)', i: Target, c: 'text-emerald-700' }
    ];

    return (
        <div className="game-overlay fixed inset-0 z-[110] flex items-center justify-center bg-black/90 backdrop-blur-sm p-3 sm:p-4 animate-in fade-in">
            {resultData && <ActionResultModal data={resultData} onClose={() => setResultData(null)} />}

            <div className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] bg-[#cfd9e6] border-2  w-full max-w-5xl h-[90vh] md:h-[88vh] rounded-3xl  flex flex-col overflow-hidden relative">
                <div className="bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] border-b border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.55)] p-4 sm:p-6  border-indigo-900/50 bg-indigo-950/20 flex justify-between items-center shrink-0">
                    <div className="flex items-center min-w-0">
                        <Target size={28} className="text-indigo-700 mr-3 shrink-0 animate-pulse" />
                        <div className="min-w-0">
                            <h2 className="text-lg sm:text-2xl font-bold text-white [text-shadow:0_1px_0_#173a66] font-cinzel truncate">수호수 관리</h2>
                            <p className="text-xs text-white [text-shadow:0_1px_0_#173a66] font-bold tracking-wider truncate">
                                {bossData.name} - {isRecruited ? '정식 동료 합류 상태' : '성전 대기 상태'}
                            </p>
                        </div>
                    </div>
                    <button onClick={onClose} className="text-[#6b7a90] hover:text-[#2b3648] p-2 rounded-full hover:bg-[#e3e8ef] transition-colors shrink-0"><X size={24} /></button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 bg-white custom-scrollbar">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        
                        <div className="lg:col-span-1 space-y-5">
                            <div className="aspect-square rounded-2xl overflow-hidden border-2 border-indigo-400 shadow-2xl relative group max-w-sm mx-auto lg:max-w-none">
                                <img src={bossData.visualUrl} alt="Guardian" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" style={{ transform: `scale(${1 + (guardianScaleOf(growthStage) - 1) * 0.3})`, transformOrigin: 'center 70%' }} />
                                <div className="absolute inset-0 bg-gradient-to-t from-white to-transparent"></div>
                                <div className="absolute bottom-4 left-4 right-4">
                                    <span className="text-[10px] text-indigo-700 font-bold bg-indigo-100 px-2 py-0.5 rounded border border-indigo-300">레벨 {localGuardian.level}</span>
                                    <h3 className="text-lg sm:text-xl font-bold text-[#2b3648] mt-1 truncate">{bossData.name}</h3>
                                </div>
                            </div>

                            <div className="bg-[#eef1f6] p-4 rounded-2xl border border-amber-400 space-y-3">
                                <div className="flex justify-between items-center">
                                    <span className="text-xs text-amber-700 font-bold">성체화 (크기·능력치)</span>
                                    <span className="text-xs font-mono text-[#2b3648]">{growthStage} / {GUARDIAN_MAX_STAGE}</span>
                                </div>
                                <div className="flex gap-1">
                                    {Array.from({ length: GUARDIAN_MAX_STAGE }).map((_, i) => (
                                        <div key={i} className={`h-2 flex-1 rounded-full border border-[#c3cdda] ${i < growthStage ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]' : 'bg-white'}`}></div>
                                    ))}
                                </div>
                                <div className="flex justify-between text-[10px] text-[#5b6a82]">
                                    <span>크기 ×{guardianScaleOf(growthStage)}</span>
                                    <span>능력치 +{growthStage * 10}%</span>
                                </div>
                                {nextCost ? (
                                    <>
                                        <div className="text-[10px] text-[#3d4b61] space-y-0.5">
                                            <div className={manaHave >= nextCost.mana ? 'text-purple-700' : 'text-red-700'}>마정석 {manaHave.toLocaleString()} / {nextCost.mana.toLocaleString()}</div>
                                            <div className={essenceHave >= nextCost.essence ? 'text-amber-700' : 'text-red-700'}>{essenceName} {essenceHave} / {nextCost.essence}</div>
                                            <div className="text-[#6b7a90]">다음: 크기 ×{guardianScaleOf(growthStage + 1)} · 능력치 +{(growthStage + 1) * 10}% (실패 없음)</div>
                                        </div>
                                        <button onClick={handleGrowStage} disabled={isRecruited} className={`w-full py-2.5 rounded-xl font-bold text-xs border ${isRecruited ? 'bg-[#eef1f6] !text-[#6b7a90] text-[#9aa6b8] border-[#c3cdda] cursor-not-allowed' : 'bg-gradient-to-r from-amber-700 to-amber-500 text-white border-amber-400 hover:scale-[1.02] active:scale-95'}`}>
                                            {growthStage + 1}단계로 성체화
                                        </button>
                                    </>
                                ) : (
                                    <div className="text-center text-xs font-bold text-amber-700">최종 단계에 도달했습니다</div>
                                )}
                            </div>

                            <div className="bg-[#eef1f6] p-4 rounded-2xl border border-indigo-400 space-y-3">
                                <div className="flex justify-between items-center">
                                    <span className="text-xs text-indigo-700 font-bold">성장 진행도</span>
                                    <span className="text-xs font-mono text-[#2b3648]">{trainCount} / {MAX_TRAIN_COUNT}</span>
                                </div>
                                <div className="h-2 bg-white rounded-full overflow-hidden border border-[#c3cdda]">
                                    <div className="h-full bg-indigo-500 transition-all duration-500 shadow-[0_0_10px_rgba(99,102,241,0.5)]" style={{ width: `${(trainCount / MAX_TRAIN_COUNT) * 100}%` }}></div>
                                </div>
                                <div className="flex justify-between items-center pt-1">
                                    <span className="text-[10px] text-[#6b7a90]">성공 확률</span>
                                    <span className={`text-xs font-bold ${successRate > 70 ? 'text-green-700' : successRate > 40 ? 'text-yellow-700' : 'text-red-700'}`}>{successRate.toFixed(1)}%</span>
                                </div>
                            </div>

                            <div className="bg-[#eef1f6] p-4 rounded-2xl border border-[#c3cdda] space-y-3 shadow-inner">
                                <div className="flex justify-between items-center">
                                    <span className="text-xs text-[#5b6a82] font-bold">친밀도</span>
                                    <span className="text-sm font-bold text-pink-700">{localGuardian.affection} / 200</span>
                                </div>
                                <div className="h-2 bg-white rounded-full overflow-hidden border border-[#c3cdda]">
                                    <div className="h-full bg-pink-600 transition-all duration-500 shadow-[0_0_10px_rgba(219,39,119,0.5)]" style={{ width: `${(localGuardian.affection / 200) * 100}%` }}></div>
                                </div>
                            </div>

                            <button 
                                onClick={handleRecruit}
                                disabled={isProcessing || localGuardian.affection < 150 || isRecruited}
                                className={`w-full py-3.5 rounded-xl font-bold text-xs sm:text-sm shadow-lg transition-all flex items-center justify-center gap-2 ${isRecruited ? 'bg-green-100 text-green-700 border border-green-400 cursor-default' : localGuardian.affection >= 150 ? 'bg-gradient-to-r from-amber-700 to-amber-500 text-white hover:scale-105 active:scale-95' : 'bg-[#e3e8ef] !text-[#6b7a90] text-[#8d99ab] cursor-not-allowed border border-[#c3cdda]'}`}
                            >
                                {isProcessing ? <Loader2 size={18} className="animate-spin"/> : isRecruited ? <CheckCircle size={18}/> : <UserPlus size={18}/>}
                                {isRecruited ? "이미 합류한 상태" : "정식 동료로 영입"}
                            </button>
                        </div>

                        <div className="lg:col-span-2 space-y-6">
                            {/* 8개 능력치 모두 표시되는 성장 훈련 섹션 */}
                            <div className={`bg-[#eef1f6] p-4 sm:p-6 rounded-2xl border border-[#c3cdda] space-y-4 relative ${isRecruited ? 'opacity-50' : ''}`}>
                                <div className="flex justify-between items-center border-b border-[#c3cdda] pb-3 flex-wrap gap-2">
                                    <h4 className="font-bold text-[#2b3648] flex items-center text-sm sm:text-base">
                                        <Activity size={18} className="mr-2 text-indigo-700"/> 수호수 성장 훈련 (모든 능력치)
                                    </h4>
                                    <div className="flex items-center gap-3 bg-white px-3 py-1 rounded-lg border border-[#c3cdda] text-[10px] text-[#5b6a82] font-bold">
                                        <span>필요 자원:</span>
                                        <div className="flex items-center text-purple-700"><Gem size={10} className="mr-0.5"/>50</div>
                                        <div className="flex items-center text-amber-700"><Package size={10} className="mr-0.5"/>1</div>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[320px] overflow-y-auto custom-scrollbar pr-1">
                                    {allStatsList.map(s => {
                                        const currentVal = (localGuardian.stats[s.k as keyof Stats] || 0);
                                        return (
                                            <div key={s.k} className="flex justify-between items-center p-2.5 bg-white rounded-xl border border-[#c3cdda] group hover:border-indigo-400 transition-all">
                                                <div className="flex items-center min-w-0 pr-2">
                                                    <s.i size={16} className={`${s.c} mr-2 shrink-0`}/>
                                                    <div className="flex flex-col min-w-0">
                                                        <span className="text-[11px] text-[#3d4b61] font-bold truncate">{s.l}</span>
                                                        <span className="text-xs font-mono font-bold text-indigo-700">
                                                            {currentVal.toLocaleString()}
                                                        </span>
                                                    </div>
                                                </div>
                                                <button 
                                                    onClick={() => handleTrainStat(s.k as keyof Stats)}
                                                    disabled={trainCount >= MAX_TRAIN_COUNT || isRecruited}
                                                    className={`px-3 py-1.5 rounded-lg border text-[10px] font-bold transition-colors shrink-0 ${trainCount >= MAX_TRAIN_COUNT || isRecruited ? 'bg-[#eef1f6] text-[#9aa6b8] border-[#c3cdda] cursor-not-allowed' : 'bg-indigo-100 hover:bg-indigo-100 text-indigo-700 border-indigo-400 shadow-sm'}`}
                                                >
                                                    {trainCount >= MAX_TRAIN_COUNT ? "한도 도달" : "성장 시도"}
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>

                                {isRecruited && (
                                    <div className="absolute inset-0 bg-[#eef1f6] flex items-center justify-center rounded-2xl backdrop-blur-[1px]">
                                        <div className="bg-white border border-amber-400 p-3 rounded-lg flex items-center gap-2">
                                            <Info size={14} className="text-amber-700" />
                                            <span className="text-[10px] text-[#2b3648] font-bold">동료 상태에서는 파티 메뉴에서 성장시키세요.</span>
                                        </div>
                                    </div>
                                )}
                                <p className="text-[10px] text-[#6b7a90] italic">* 마정석 50개와 {materialName || '사자의 정수'} 1개가 소모됩니다.</p>
                            </div>

                            {/* 교감 섹션 (신의 사자와의 교감) */}
                            <div className={`bg-[#eef1f6] p-5 sm:p-6 rounded-2xl border border-[#c3cdda] space-y-4 relative ${isRecruited ? 'opacity-50' : ''}`}>
                                <h4 className="font-bold text-[#2b3648] flex items-center border-b border-[#c3cdda] pb-2 text-sm sm:text-base">
                                    <Heart size={18} className="mr-2 text-pink-700"/> 
                                    {messengerName ? `신의 사자 (${messengerName})와의 교감` : '신의 사자와의 교감'}
                                </h4>
                                <div className="flex flex-col items-center justify-center space-y-3 py-3">
                                    <Sparkles size={40} className="text-amber-700 animate-pulse" />
                                    <p className="text-xs text-[#5b6a82] text-center leading-relaxed">
                                        "신의 사자의 의지를 수호수에게 직접 전달하여<br/>영적인 연결 고리를 강화합니다."
                                    </p>
                                    <button 
                                        onClick={handleCommunion}
                                        disabled={isRecruited}
                                        className={`px-8 py-2.5 rounded-xl font-bold text-xs transition-all shadow-md ${isRecruited ? 'bg-[#e3e8ef] text-[#8d99ab] border-[#c3cdda] cursor-not-allowed' : 'bg-pink-100 hover:bg-pink-100 text-pink-700 border border-pink-400 active:scale-95'}`}
                                    >
                                        정신적 교감 수행 (신앙심 10 소모)
                                    </button>
                                </div>
                                {isRecruited && (
                                    <div className="absolute inset-0 bg-[#eef1f6] flex items-center justify-center rounded-2xl backdrop-blur-[1px]">
                                        <div className="bg-white border border-pink-400 p-3 rounded-lg flex items-center gap-2">
                                            <Heart size={14} className="text-pink-700" />
                                            <span className="text-[10px] text-[#2b3648] font-bold">합류한 동료와는 대화로 교감하세요.</span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* 전체 능력치 오버뷰 */}
                            <div className="bg-[#eef1f6] p-4 sm:p-5 rounded-2xl border border-indigo-300">
                                <h4 className="text-xs font-bold text-indigo-700 uppercase tracking-widest mb-3 flex items-center">
                                    <Brain size={14} className="mr-2"/> 수호수 전체 능력치 개요
                                </h4>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                    {allStatsList.map(s => (
                                        <div key={s.k} className="p-2.5 bg-white rounded-xl border border-[#c3cdda] text-center">
                                            <span className="text-[10px] text-[#5b6a82] block font-bold">{s.l.split(' ')[0]}</span>
                                            <span className="text-xs font-bold text-indigo-700 font-mono">
                                                {(localGuardian.stats[s.k as keyof Stats] || 0).toLocaleString()}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="p-4 border-t border-[#c3cdda] bg-[#eef1f6] flex flex-wrap justify-between items-center gap-3 shrink-0">
                    <div className="flex flex-wrap gap-2.5 items-center">
                        <div className="flex items-center text-xs text-purple-700 font-mono bg-white px-3 py-1.5 rounded-full border border-[#c3cdda]">
                            <Gem size={14} className="mr-1.5"/> 마정석: {(character.base?.resources?.manaCrystal || 0).toLocaleString()}
                        </div>
                        <div className="flex items-center text-xs text-orange-700 font-mono bg-white px-3 py-1.5 rounded-full border border-[#c3cdda]">
                            <Package size={14} className="mr-1.5"/> {materialName || '사자의 정수'}: {character.inventory.filter(i => i.name === materialName).length}
                        </div>
                        <div className="flex items-center text-xs text-amber-700 font-mono bg-white px-3 py-1.5 rounded-full border border-[#c3cdda]">
                            <Flame size={14} className="mr-1.5"/> 신앙심: {(character.faith || 0).toLocaleString()}
                        </div>
                    </div>
                    <button onClick={onClose} className="px-6 py-2 bg-[#e3e8ef] hover:bg-[#e3e8ef] text-[#3d4b61] rounded-lg font-bold text-xs transition-colors">닫기</button>
                </div>
            </div>
        </div>
    );
};

export default GuardianManagementModal;
