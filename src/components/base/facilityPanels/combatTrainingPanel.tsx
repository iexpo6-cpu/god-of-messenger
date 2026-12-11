/**
 * 기지 시설 상세 창의 '전투 훈련장' 화면.
 * BaseModal.tsx의 renderFacilityOverlay에서 본문을 그대로 옮긴 함수다. 바깥 변수는 같은 이름으로 ctx에서 받는다.
 */
import { calculateEstimatedEndAbsMinutes, formatAbsMinutesToDateTime, getAbsoluteMinutes, getActiveTrainingMinutes, getCombatTrainingEfficiencyBonus, getCombatTrainingTrainerInfo, getUnifiedCombatTrainingData } from '../../../services/trainingService';
import { type Character, CombatStyle, Companion, WeaponType } from '../../../types';
import { getCompanionCP, getCompanionPureCP } from '../../../services/companionGrowthService';
import { COMBAT_STYLE_CHANGE_COST, COMBAT_STYLE_CONFIG, WEAPON_TYPE_KOREAN } from '../../../constants';
import { Activity, ArrowUpDown, Award, Clock, Filter, Info, Lock, Search, Swords, Target, Trash2, TrendingUp, User, UserCheck, Users, X } from 'lucide-react';
import React from 'react';
import CombatYardStage from '../../stage/CombatYardStage';
import { type ResultData } from '../../ActionResultModal';

export interface RenderCombatTrainingPanelContext {
  character: Character;
  onUpdateCharacter: (newChar: Character, logMsg: string, dailyReport?: any) => void;
  selectedInstanceId: string;
  combatStyleTargetId: string;
  trainingSearchQuery: string;
  setTrainingSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  trainingSortOption: "custom" | "name" | "level" | "affection" | "loyalty" | "cp" | "pureCp";
  setTrainingSortOption: React.Dispatch<React.SetStateAction<"custom" | "name" | "level" | "affection" | "loyalty" | "cp" | "pureCp">>;
  traineeSearchQuery: string;
  setTraineeSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  traineeSortOption: "name" | "cp" | "pureCp" | "default" | "levelDesc" | "levelAsc" | "days" | "target";
  setTraineeSortOption: React.Dispatch<React.SetStateAction<"name" | "cp" | "pureCp" | "default" | "levelDesc" | "levelAsc" | "days" | "target">>;
  traineeTargetFilter: "all" | "exp" | "weapon" | "skill" | "stat";
  setTraineeTargetFilter: React.Dispatch<React.SetStateAction<"all" | "exp" | "weapon" | "skill" | "stat">>;
  setIsCombatTrainingReportOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setResultOverlay: React.Dispatch<React.SetStateAction<{ show: boolean; data: ResultData | null; onContinue?: () => void; }>>;
  isCompanionDispatched: (compId: string) => boolean;
  addTrainee: (compId: string) => void;
  removeTrainee: (compId: string) => void;
  updateTraineeTarget: (compId: string, targetStat: "exp" | "str" | "int" | "agi" | "wis" | "def" | "ctrl" | "maxHp" | "maxMp" | "weapon" | "skill") => void;
  updateTraineeWeapon: (compId: string, weaponType: WeaponType) => void;
  updateTraineeSkill: (compId: string, skillName: string) => void;
  renderHeader: () => React.JSX.Element;
}

export function renderCombatTrainingPanel(ctx: RenderCombatTrainingPanelContext) {
  const {
    character, onUpdateCharacter, selectedInstanceId, combatStyleTargetId, trainingSearchQuery, setTrainingSearchQuery,
    trainingSortOption, setTrainingSortOption, traineeSearchQuery, setTraineeSearchQuery, traineeSortOption, setTraineeSortOption,
    traineeTargetFilter, setTraineeTargetFilter, setIsCombatTrainingReportOpen, setResultOverlay, isCompanionDispatched, addTrainee,
    removeTrainee, updateTraineeTarget, updateTraineeWeapon, updateTraineeSkill, renderHeader,
  } = ctx;
            const unified = getUnifiedCombatTrainingData(character);
            const trainingData = { trainees: unified.trainees, recentReports: unified.recentReports };
            const maxTrainees = unified.maxTrainees;
            const facilityCount = unified.facilityCount;
            const effectiveLevel = unified.bestFacilityLevel;
            
            const allCompsForLookup = [...character.companions, ...(character.inactiveCompanions || [])]
                .filter(c => !c.isDead && !c.isMonster);
            
            // [MODIFIED] 통합 훈련소 최고 효율 관리자 또는 현재 선택 인스턴스 담당자
            const currentAssigneeId = character.base?.assignments?.[selectedInstanceId || ''];
            const currentAssignee = allCompsForLookup.find(c => c.id === currentAssigneeId);
            const manager = unified.bestManager || currentAssignee;
            const managerId = manager ? ('id' in manager ? manager.id : 'player') : currentAssigneeId;
            
            // 효율성 계산 (트레이너 등급에 따른 보너스 연동)
            const efficiencyBonus = getCombatTrainingEfficiencyBonus(manager);
            const trainerInfo = getCombatTrainingTrainerInfo(manager);
            const baseGain = 10 * effectiveLevel;
            const finalGain = Math.floor(baseGain * (1 + efficiencyBonus));
            const expDaily = finalGain * 5;
            const statDaily = Math.max(0.1, finalGain / 10);

            // [MODIFIED] 훈련 가능한 후보 (대기명단/유휴 상태인 거주민만, 활성 파티원은 절대 불가)
            const activePartyIds = new Set(character.companions.map(c => c.id));
            const idleCandidates = (character.inactiveCompanions || [])
                .filter(c => !c.isDead && !c.isMonster && !isCompanionDispatched(c.id) && !activePartyIds.has(c.id));

            const validInactiveCompanions = character.inactiveCompanions || [];
            // 파티원이 되었거나 대기명단에 없는 대원은 자동 제외
            const trainees = (trainingData.trainees || []).filter(t => 
                validInactiveCompanions.some(c => c.id === t.companionId && !c.isDead && !c.isMonster) && !activePartyIds.has(t.companionId)
            );
            const traineesComps = trainees.map(t => ({
                ...t,
                companion: validInactiveCompanions.find(c => c.id === t.companionId)
            })).filter((t): t is typeof t & { companion: Companion } => !!t.companion);

            // [NEW] 검색 및 정렬이 적용된 훈련 가능한 후보 동료 목록
            const filteredAndSortedCandidates = idleCandidates
                .filter(c => {
                    const isAlreadyTrainee = trainees.some(t => t.companionId === c.id);
                    const isManager = c.id === managerId;
                    if (isAlreadyTrainee || isManager) return false;

                    if (!trainingSearchQuery) return true;
                    return c.name.toLowerCase().includes(trainingSearchQuery.toLowerCase());
                })
                .sort((a, b) => {
                    if (trainingSortOption === 'name') {
                        return a.name.localeCompare(b.name, 'ko');
                    }
                    if (trainingSortOption === 'level') {
                        return b.level - a.level;
                    }
                    if (trainingSortOption === 'affection') {
                        return (b.affection || 0) - (a.affection || 0);
                    }
                    if (trainingSortOption === 'loyalty') {
                        return (b.loyalty || 0) - (a.loyalty || 0);
                    }
                    if (trainingSortOption === 'cp') {
                        return getCompanionCP(b) - getCompanionCP(a);
                    }
                    if (trainingSortOption === 'pureCp') {
                        return getCompanionPureCP(b) - getCompanionPureCP(a);
                    }
                    return 0; // custom (기본) 순
                });

            // 전투 계열 대상 목록 (플레이어 + 커스텀 동료만 변경 가능)
            const customCompanions = allCompsForLookup.filter(c => c.isCustom);
            const styleTargets: { id: string; name: string; level: number; combatStyle?: CombatStyle; isPlayer?: boolean; isCustom?: boolean; entity: any }[] = [
                { id: 'player', name: character.name, level: character.level, combatStyle: character.combatStyle, isPlayer: true, entity: character },
                ...customCompanions.map(c => ({
                    id: c.id,
                    name: c.name,
                    level: c.level,
                    combatStyle: c.combatStyle,
                    isCustom: true,
                    entity: c
                }))
            ];

            const currentStyleTarget = styleTargets.find(t => t.id === combatStyleTargetId) || styleTargets[0];
            const currentSelectedStyle = currentStyleTarget?.combatStyle ? COMBAT_STYLE_CONFIG[currentStyleTarget.combatStyle] : null;

            const handleSelectCombatStyle = (newStyle: CombatStyle) => {
                const styleInfo = COMBAT_STYLE_CONFIG[newStyle];
                const changeCost = COMBAT_STYLE_CHANGE_COST[styleInfo.tier] || 10000;

                if (character.money < changeCost) {
                    setResultOverlay({
                        show: true,
                        data: {
                            type: 'failure',
                            title: '골드 부족',
                            message: `계열 변경/전직을 위해서는 ${changeCost.toLocaleString()}G가 필요합니다.`,
                            items: []
                        }
                    });
                    return;
                }

                const newChar = { ...character };
                newChar.money -= changeCost; // 차감

                if (combatStyleTargetId === 'player') {
                    newChar.combatStyle = newStyle;
                    onUpdateCharacter(
                        newChar,
                        `[전투 계열] ${character.name}의 전투 계열을 [${styleInfo.label}] 계열로 변경하였습니다. (비용: ${changeCost.toLocaleString()}G)`
                    );
                } else {
                    let updated = false;
                    newChar.companions = newChar.companions.map(c => {
                        if (c.id === combatStyleTargetId) {
                            updated = true;
                            return { ...c, combatStyle: newStyle };
                        }
                        return c;
                    });
                    if (!updated && newChar.inactiveCompanions) {
                        newChar.inactiveCompanions = newChar.inactiveCompanions.map(c => {
                            if (c.id === combatStyleTargetId) {
                                return { ...c, combatStyle: newStyle };
                            }
                            return c;
                        });
                    }
                    onUpdateCharacter(
                        newChar,
                        `[전투 계열] ${currentStyleTarget.name}의 전투 계열을 [${styleInfo.label}] 계열로 변경하였습니다. (비용: ${changeCost.toLocaleString()}G)`
                    );
                }

                setResultOverlay({
                    show: true,
                    data: {
                        type: 'success',
                        title: '전투 계열 변경 완료',
                        message: `${currentStyleTarget.name}의 전투 계열이 [${styleInfo.label}] 계열로 설정되었습니다.\n특화 무기 장착 시 공격력 추가 보너스가 적용됩니다.`,
                        items: [
                            { label: '대상', after: currentStyleTarget.name },
                            { label: '소모 비용', after: `${changeCost.toLocaleString()}G` },
                            { label: '전투 계열', after: styleInfo.label },
                            { label: '특화 무기', after: styleInfo.specialtyText }
                        ]
                    }
                });
            };

            const TRAINING_STAT_LABELS: Record<string, string> = {
                exp: '경험치',
                str: '근력',
                int: '지능',
                agi: '민첩',
                wis: '지혜',
                def: '방어',
                ctrl: '제어',
                maxHp: '체력',
                maxMp: '마나',
                weapon: '무기',
                skill: '스킬'
            };

            // [NEW] 훈련 중인 대원 정렬 및 검색, 분류 필터
            const filteredAndSortedTrainees = traineesComps
                .filter(tc => {
                    // 목표 분류 필터
                    if (traineeTargetFilter === 'exp' && tc.targetStat !== 'exp') return false;
                    if (traineeTargetFilter === 'weapon' && tc.targetStat !== 'weapon') return false;
                    if (traineeTargetFilter === 'skill' && tc.targetStat !== 'skill') return false;
                    if (traineeTargetFilter === 'stat' && (tc.targetStat === 'exp' || tc.targetStat === 'weapon' || tc.targetStat === 'skill')) return false;

                    // 검색 필터
                    if (!traineeSearchQuery.trim()) return true;
                    const query = traineeSearchQuery.trim().toLowerCase();
                    const compNameMatch = tc.companion.name.toLowerCase().includes(query);
                    const targetStatLabel = TRAINING_STAT_LABELS[tc.targetStat] || '';
                    const statMatch = targetStatLabel.toLowerCase().includes(query);
                    const skillMatch = tc.targetSkillName ? tc.targetSkillName.toLowerCase().includes(query) : false;
                    const weaponTypeKo = tc.targetWeaponType ? (WEAPON_TYPE_KOREAN[tc.targetWeaponType as WeaponType] || '') : '';
                    const weaponMatch = tc.targetWeaponType ? (tc.targetWeaponType.toLowerCase().includes(query) || weaponTypeKo.toLowerCase().includes(query)) : false;

                    return compNameMatch || statMatch || skillMatch || weaponMatch;
                })
                .sort((a, b) => {
                    if (traineeSortOption === 'name') {
                        return a.companion.name.localeCompare(b.companion.name, 'ko');
                    }
                    if (traineeSortOption === 'levelDesc') {
                        return b.companion.level - a.companion.level;
                    }
                    if (traineeSortOption === 'levelAsc') {
                        return a.companion.level - b.companion.level;
                    }
                    if (traineeSortOption === 'cp') {
                        return getCompanionCP(b.companion) - getCompanionCP(a.companion);
                    }
                    if (traineeSortOption === 'pureCp') {
                        return getCompanionPureCP(b.companion) - getCompanionPureCP(a.companion);
                    }
                    if (traineeSortOption === 'days') {
                        return (b.totalDaysTrained || 0) - (a.totalDaysTrained || 0);
                    }
                    if (traineeSortOption === 'target') {
                        const targetOrder: Record<string, number> = {
                            exp: 1,
                            weapon: 2,
                            skill: 3,
                            str: 4,
                            def: 5,
                            agi: 6,
                            int: 7,
                            wis: 8,
                            ctrl: 9,
                            maxHp: 10,
                            maxMp: 11
                        };
                        const orderA = targetOrder[a.targetStat] || 99;
                        const orderB = targetOrder[b.targetStat] || 99;
                        if (orderA !== orderB) return orderA - orderB;
                        return a.companion.name.localeCompare(b.companion.name, 'ko');
                    }
                    return 0; // 기본 등록 순
                });

            return (
                <div className="flex flex-col h-full bg-[#070b16] overflow-hidden">
                    {renderHeader()}
                    
                    <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4">
                        <>
                                <CombatYardStage character={character} trainees={traineesComps} manager={manager} />
                                {/* [NEW] 전투 훈련소 통합 운영 안내 배너 */}
                                <div className="bg-gradient-to-r from-rose-950/60 via-[#0c1324] to-indigo-950/60 border border-rose-500/40 rounded-xl p-3.5 shadow-md flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0">
                                            <Target size={20} />
                                        </div>
                                        <div>
                                            <div className="text-sm font-bold text-slate-100 flex items-center gap-2">
                                                <span>통합 전투 훈련소</span>
                                                <span className="text-[10px] px-2 py-0.5 bg-rose-900/60 text-rose-300 rounded-full border border-rose-700/60 font-bold">
                                                    총 {facilityCount}개소 통합 운영
                                                </span>
                                            </div>
                                            <div className="text-[11px] text-slate-400 mt-0.5">
                                                {facilityCount > 1 
                                                    ? `어느 전투 훈련소에서 접속하든 동일하게 통합 관리되며, 훈련 정원이 ${maxTrainees}명으로 확장되었습니다.`
                                                    : `전투 훈련소를 추가로 건설하면 어디서든 통합 운영되며 훈련 참여 인원이 계속 증가합니다.`}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="text-right shrink-0 bg-[#070b16]/60 px-3 py-1.5 rounded-lg border border-white/10">
                                        <div className="text-[9px] text-slate-400">총 훈련 정원</div>
                                        <div className="text-sm font-bold text-rose-300 font-mono">
                                            {trainees.length} / {maxTrainees}명
                                        </div>
                                    </div>
                                </div>

                                {/* Manager Information Section (Read-only representation of facility assignee) */}
                                <div className="bg-[#0c1324] border border-amber-200/15 rounded-xl p-4 shadow-lg shadow-black/20">
                                    <h4 className="text-sm font-bold text-amber-500 flex items-center gap-1.5 uppercase tracking-wider mb-3">
                                        <UserCheck size={16} className="text-amber-400"/> 시설 관리자
                                    </h4>
                                    
                                    {manager ? (
                                        <div className="flex items-center gap-3 bg-[#070b16]/50 p-3 rounded-lg border border-white/10 animate-in fade-in slide-in-from-left-2 transition-all">
                                            <div className="w-10 h-10 rounded-full bg-amber-900/30 border border-amber-700/50 flex items-center justify-center text-amber-500">
                                                <User size={20}/>
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="text-sm font-bold text-slate-100 flex items-center gap-2 flex-wrap">
                                                    {manager.name}
                                                    <span className="text-[10px] bg-[#16203a] px-1.5 py-0.5 rounded text-amber-400 border border-amber-200/15">Lv.{manager.level}</span>
                                                    <span className="text-[10px] bg-indigo-900/60 text-indigo-300 border border-indigo-700/60 px-1.5 py-0.5 rounded font-bold">{trainerInfo.label}</span>
                                                    <span className="text-[10px] bg-amber-950/80 text-amber-300 border border-amber-600/60 px-1.5 py-0.5 rounded font-mono font-bold">
                                                        전투력 {getCompanionCP(manager).toLocaleString()} <span className="text-emerald-400 font-semibold">(순수 {getCompanionPureCP(manager).toLocaleString()})</span>
                                                    </span>
                                                </div>
                                                <div className="text-[10px] text-slate-400 mt-0.5">
                                                    트레이너 담당자 배치로 훈련 효율이 <span className="text-amber-400 font-bold">+{trainerInfo.bonusPercent}%</span> 향상되었습니다.
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="text-center py-6 border-2 border-dashed border-white/10 rounded-lg">
                                            <p className="text-[10px] text-slate-500 mb-2 leading-relaxed">
                                                상단 [인원 배치]를 통해 트레이너를 담당자로 지정하면<br/>트레이너 등급에 따라 훈련 효율이 추가 상승합니다.
                                            </p>
                                        </div>
                                    )}
                                </div>

                                {/* Efficiency Summary Card */}
                                <div className="bg-[#0c1324] border border-amber-200/15 rounded-xl p-4 shadow-lg shadow-black/20">
                                    <div className="flex items-center justify-between mb-3">
                                        <h4 className="text-sm font-bold text-indigo-400 flex items-center gap-1.5 uppercase tracking-wider">
                                            <TrendingUp size={16} className="text-indigo-400"/> 훈련 효율 보고서
                                        </h4>
                                        <button
                                            onClick={() => setIsCombatTrainingReportOpen(true)}
                                            className="px-3 py-1.5 bg-gradient-to-r from-cyan-950 to-blue-950 hover:from-cyan-900 hover:to-blue-900 text-cyan-200 border border-cyan-500/60 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-md active:scale-95 min-h-[36px]"
                                        >
                                            <Award size={14} className="text-cyan-400" />
                                            <span>훈련 상세 결과 보고서</span>
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="bg-[#070b16] p-3 rounded-lg border border-white/10">
                                            <div className="text-[9px] text-slate-400 uppercase font-bold mb-1">기본 효율 ({effectiveLevel}단계)</div>
                                            <div className="text-lg font-bold text-slate-200">{baseGain} <span className="text-[10px] text-slate-400 font-normal">포인트</span></div>
                                        </div>
                                        <div className="bg-[#070b16] p-3 rounded-lg border border-white/10">
                                            <div className="text-[9px] text-amber-400 uppercase font-bold mb-1">담당자 보너스</div>
                                            <div className="text-lg font-bold text-amber-400 flex items-baseline gap-1">
                                                +{trainerInfo.bonusPercent}%
                                                <span className="text-[9px] text-slate-500 font-normal">({trainerInfo.label})</span>
                                            </div>
                                        </div>
                                        <div className="col-span-2 bg-indigo-900/20 p-3 rounded-lg border border-indigo-500/30">
                                            <div className="flex justify-between items-center mb-2">
                                                <span className="text-[10px] font-bold text-indigo-300 uppercase">일일 예상 성장률</span>
                                                <span className="text-[10px] px-1.5 py-0.5 bg-indigo-500 text-white rounded font-bold">가동 중</span>
                                            </div>
                                            <div className="flex gap-4">
                                                <div className="flex-1">
                                                    <div className="text-[9px] text-slate-400 mb-0.5">일일 경험치</div>
                                                    <div className="text-sm font-bold text-cyan-400">+{expDaily.toLocaleString()} <span className="text-[10px] text-slate-400">/ 일</span></div>
                                                </div>
                                                <div className="w-px h-8 bg-[#16203a]"></div>
                                                <div className="flex-1">
                                                    <div className="text-[9px] text-slate-400 mb-0.5">집중 능력치</div>
                                                    <div className="text-sm font-bold text-emerald-400">+{statDaily.toFixed(2)} <span className="text-[10px] text-slate-400">/ 일</span></div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Recent Training Activity Feed (최근 훈련 진행 결과 보고) */}
                                <div className="bg-[#0c1324] border border-amber-200/15 rounded-xl p-4 shadow-lg shadow-black/20">
                                    <div className="flex items-center justify-between mb-2.5">
                                        <h4 className="text-sm font-bold text-cyan-400 flex items-center gap-1.5 uppercase tracking-wider">
                                            <Activity size={16} className="text-cyan-400"/> 최근 훈련 진행 결과 보고
                                        </h4>
                                        <span className="text-[10px] text-slate-400">
                                            {trainingData.recentReports && trainingData.recentReports.length > 0 
                                                ? `최근 ${trainingData.recentReports.length}건 기록됨` 
                                                : '기록 대기 중'}
                                        </span>
                                    </div>

                                    {trainingData.recentReports && trainingData.recentReports.length > 0 ? (
                                        <div className="space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar pr-1">
                                            {trainingData.recentReports.slice(0, 5).map((rep, rIdx) => (
                                                <div key={rIdx} className="bg-[#070b16]/80 border border-white/10 rounded-lg p-2 flex items-center justify-between gap-2 text-xs">
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <span className="w-2 h-2 rounded-full bg-cyan-400 shrink-0 animate-pulse"></span>
                                                        <div className="flex flex-col min-w-0">
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="font-bold text-slate-200 truncate">{rep.companionName}</span>
                                                                <span className="text-[10px] text-cyan-400 font-semibold">[{rep.targetStatLabel || rep.targetStat}]</span>
                                                                {rep.leveledUp && (
                                                                    <span className="text-[9px] font-bold text-amber-300 bg-amber-950/80 border border-amber-600 px-1 py-0.2 rounded">
                                                                        레벨업! Lv.{rep.currentLevel}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <span className="text-[10px] text-slate-400">
                                                                {typeof rep.date === 'string' ? rep.date : (rep.date ? `${(rep.date as any).year}년 ${(rep.date as any).month}월 ${(rep.date as any).day}일` : '최근 훈련')}
                                                            </span>
                                                        </div>
                                                    </div>
                                                    <div className="text-right shrink-0">
                                                        <span className="font-black text-emerald-400 text-xs">
                                                            +{rep.gain ? rep.gain.toLocaleString() : 0}
                                                        </span>
                                                        <div className="text-[9px] text-slate-500">
                                                            누적 +{rep.accumulatedGain ? rep.accumulatedGain.toLocaleString() : 0}
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="bg-[#070b16]/60 border border-white/10 rounded-lg p-3.5 text-center text-slate-400 text-xs">
                                            <p className="text-slate-400 font-medium">아직 일일 훈련 결과가 기록되지 않았습니다.</p>
                                            <p className="text-[11px] text-slate-500 mt-1">대원을 훈련에 배치하면 주간 시간(06:00 ~ 22:00) 동안 훈련 시간이 누적되며, 12시간을 채울 때마다 능력치가 상승하고 가문 서신이 발송됩니다.</p>
                                        </div>
                                    )}
                                </div>

                                {/* Trainees List Section */}
                                <div className="bg-[#0c1324] border border-amber-200/15 rounded-xl p-4 shadow-lg shadow-black/20 flex flex-col">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                                        <div className="flex items-center gap-2">
                                            <h4 className="text-sm font-bold text-cyan-400 flex items-center gap-1.5 uppercase tracking-wider">
                                                <Users size={16} className="text-cyan-400"/> 훈련 대원 ({trainees.length}/{maxTrainees})
                                            </h4>
                                            {trainees.length > 0 && (
                                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-950/80 text-cyan-300 border border-cyan-800/60 font-medium">
                                                    {filteredAndSortedTrainees.length}명 표시
                                                </span>
                                            )}
                                        </div>
                                        <div className="h-1.5 flex-1 max-w-xs sm:mx-3 bg-[#16203a] rounded-full overflow-hidden self-stretch sm:self-auto">
                                            <div 
                                                className="h-full bg-cyan-500 transition-all duration-500" 
                                                style={{ width: `${(trainees.length / maxTrainees) * 100}%` }}
                                            />
                                        </div>
                                    </div>

                                    {/* 훈련 대원 정렬 및 검색, 필터 컨트롤러 */}
                                    {trainees.length > 0 && (
                                        <div className="bg-[#070b16]/90 border border-white/10 rounded-xl p-2.5 mb-3.5 space-y-2">
                                            {/* 상단: 필터 탭 (전체, 경험치, 무기 숙련, 스킬 숙련, 능력치) */}
                                            <div className="flex items-center gap-1 overflow-x-auto pb-1 custom-scrollbar text-[11px]">
                                                <span className="text-[10px] text-slate-400 font-bold flex items-center gap-1 shrink-0 mr-1">
                                                    <Filter size={11} className="text-slate-400"/> 분류:
                                                </span>
                                                {[
                                                    { id: 'all', label: '전체' },
                                                    { id: 'exp', label: '경험치' },
                                                    { id: 'weapon', label: '무기 숙련' },
                                                    { id: 'skill', label: '스킬 숙련' },
                                                    { id: 'stat', label: '능력치' }
                                                ].map(tab => (
                                                    <button
                                                        key={tab.id}
                                                        onClick={() => setTraineeTargetFilter(tab.id as any)}
                                                        className={`px-2.5 py-1 rounded-lg font-bold shrink-0 transition-colors ${
                                                            traineeTargetFilter === tab.id
                                                                ? 'bg-cyan-600 text-white shadow-sm'
                                                                : 'bg-[#0c1324] text-slate-400 hover:text-slate-200 hover:bg-[#16203a]'
                                                        }`}
                                                    >
                                                        {tab.label}
                                                    </button>
                                                ))}
                                            </div>

                                            {/* 하단: 검색창 및 정렬 드롭다운 */}
                                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                                                <div className="relative flex-1">
                                                    <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
                                                    <input
                                                        type="text"
                                                        placeholder="훈련 대원 이름 또는 집중 목표 검색"
                                                        value={traineeSearchQuery}
                                                        onChange={(e) => setTraineeSearchQuery(e.target.value)}
                                                        className="w-full bg-[#0c1324] border border-amber-200/15 rounded-lg pl-8 pr-7 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                                                    />
                                                    {traineeSearchQuery && (
                                                        <button
                                                            onClick={() => setTraineeSearchQuery('')}
                                                            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 p-0.5"
                                                        >
                                                            <X size={12} />
                                                        </button>
                                                    )}
                                                </div>

                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    <ArrowUpDown size={13} className="text-cyan-400 shrink-0" />
                                                    <select
                                                        value={traineeSortOption}
                                                        onChange={(e) => setTraineeSortOption(e.target.value as any)}
                                                        aria-label="훈련 대원 정렬 기준"
                                                        className="bg-[#0c1324] border border-amber-200/15 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500 cursor-pointer"
                                                    >
                                                        <option value="default">기본 순</option>
                                                        <option value="name">이름 순</option>
                                                        <option value="cp">전투력 높은 순</option>
                                                        <option value="pureCp">순수 전투력 높은 순</option>
                                                        <option value="levelDesc">레벨 높은 순</option>
                                                        <option value="levelAsc">레벨 낮은 순</option>
                                                        <option value="days">훈련 일수 많은 순</option>
                                                        <option value="target">훈련 목표 순</option>
                                                    </select>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    <div className="space-y-3">
                                        {filteredAndSortedTrainees.map((tc) => {
                                            const comp = tc.companion;
                                            const isExp = tc.targetStat === 'exp';
                                            const isWeapon = tc.targetStat === 'weapon';
                                            const isSkill = tc.targetStat === 'skill';
                                            const expPct = isExp && comp && comp.maxExp ? Math.min(100, Math.round((comp.currentExp / comp.maxExp) * 100)) : 0;
                                            const currentStatVal = (!isExp && !isWeapon && !isSkill && comp) ? (comp.stats as any)[tc.targetStat] : null;

                                            // 무기 숙련도 정보 계산
                                            const currentWeaponType: WeaponType = tc.targetWeaponType || (comp?.equipment?.weapon?.weaponType as WeaponType) || 'Sword';
                                            const currentWeaponName = WEAPON_TYPE_KOREAN[currentWeaponType] || currentWeaponType;
                                            const weaponMasteryInfo = comp?.weaponMastery?.[currentWeaponType] || { level: 0, currentExp: 0 };
                                            const weaponReqExp = (weaponMasteryInfo.level + 4) * 10;
                                            const weaponPct = Math.min(100, Math.round((weaponMasteryInfo.currentExp / weaponReqExp) * 100));

                                            // 스킬 숙련도 정보 계산
                                            const compSkills = comp?.skills || [];
                                            const currentSkill = compSkills.find(s => s.name === tc.targetSkillName) || compSkills[0];
                                            const skillReqMastery = currentSkill ? 20 * (currentSkill.level + 4) : 100;
                                            const skillPct = currentSkill ? Math.min(100, Math.round(((currentSkill.currentMastery || 0) / skillReqMastery) * 100)) : 0;

                                            const gainUnit = (isExp || isWeapon) ? 'EXP' : isSkill ? '숙련도' : '';

                                            return (
                                                <div key={tc.companionId} className="bg-[#070b16] p-3 rounded-xl border border-white/10 hover:border-cyan-500/30 transition-all group space-y-2.5">
                                                    <div className="flex justify-between items-start">
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-9 h-9 rounded-lg bg-cyan-900/20 border border-cyan-800/30 flex items-center justify-center text-cyan-400 font-bold text-xs">
                                                                {comp?.name.charAt(0)}
                                                            </div>
                                                            <div>
                                                                <div className="text-xs font-bold text-slate-100 flex items-center gap-1.5 flex-wrap">
                                                                    <span>{comp?.name}</span>
                                                                    <span className="text-[10px] px-1.5 py-0.2 bg-[#16203a] text-amber-400 rounded border border-amber-200/15">
                                                                        Lv.{comp?.level}
                                                                    </span>
                                                                    <span className="text-[10px] px-1.5 py-0.2 bg-amber-950/80 text-amber-300 rounded border border-amber-600/60 font-mono font-bold flex items-center gap-1 shadow-sm">
                                                                        <Swords size={11} className="text-amber-400" />
                                                                        <span>전투력 {comp ? getCompanionCP(comp).toLocaleString() : 0}</span>
                                                                        <span className="text-emerald-400 font-semibold">(순수 {comp ? getCompanionPureCP(comp).toLocaleString() : 0})</span>
                                                                    </span>
                                                                </div>
                                                                <div className="text-[9px] text-slate-400">
                                                                    훈련 중 (시작: {tc.startDate}{tc.totalDaysTrained ? `, ${tc.totalDaysTrained}일차` : ''})
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <button 
                                                            onClick={() => removeTrainee(tc.companionId)} 
                                                            className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-900/20 rounded-md transition-colors"
                                                            title="훈련 중단"
                                                        >
                                                            <Trash2 size={14}/>
                                                        </button>
                                                    </div>

                                                    {/* 실시간 훈련 성과 게이지 및 수치 */}
                                                    {comp && (
                                                        <div className="bg-[#0c1324]/80 p-2 rounded-lg border border-white/10 text-[11px] space-y-1.5">
                                                            {isExp ? (
                                                                <>
                                                                    <div className="flex justify-between items-center text-slate-300">
                                                                        <span className="text-[10px] text-slate-400">경험치 진행도</span>
                                                                        <span className="font-bold text-cyan-300">
                                                                            {comp.currentExp.toLocaleString()} / {comp.maxExp.toLocaleString()} EXP ({expPct}%)
                                                                        </span>
                                                                    </div>
                                                                    <div className="w-full h-1.5 bg-[#070b16] rounded-full overflow-hidden">
                                                                        <div
                                                                            className="h-full bg-cyan-400 transition-all duration-300"
                                                                            style={{ width: `${expPct}%` }}
                                                                        />
                                                                    </div>
                                                                </>
                                                            ) : isWeapon ? (
                                                                <>
                                                                    <div className="flex justify-between items-center text-slate-300">
                                                                        <span className="text-[10px] text-orange-400 font-bold flex items-center gap-1">
                                                                            <span>[무기]</span>
                                                                            <span className="text-white">{currentWeaponName} Lv.{weaponMasteryInfo.level}</span>
                                                                        </span>
                                                                        <span className="font-bold text-orange-300">
                                                                            {weaponMasteryInfo.currentExp} / {weaponReqExp} EXP ({weaponPct}%)
                                                                        </span>
                                                                    </div>
                                                                    <div className="w-full h-1.5 bg-[#070b16] rounded-full overflow-hidden">
                                                                        <div
                                                                            className="h-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all duration-300"
                                                                            style={{ width: `${weaponPct}%` }}
                                                                        />
                                                                    </div>
                                                                </>
                                                            ) : isSkill ? (
                                                                currentSkill ? (
                                                                    <>
                                                                        <div className="flex justify-between items-center text-slate-300">
                                                                            <span className="text-[10px] text-violet-400 font-bold flex items-center gap-1">
                                                                                <span>[스킬]</span>
                                                                                <span className="text-white truncate max-w-[130px]">{currentSkill.name} Lv.{currentSkill.level}</span>
                                                                            </span>
                                                                            <span className="font-bold text-violet-300">
                                                                                {currentSkill.currentMastery || 0} / {skillReqMastery} ({skillPct}%)
                                                                            </span>
                                                                        </div>
                                                                        <div className="w-full h-1.5 bg-[#070b16] rounded-full overflow-hidden">
                                                                            <div
                                                                                className="h-full bg-gradient-to-r from-purple-500 to-violet-500 transition-all duration-300"
                                                                                style={{ width: `${skillPct}%` }}
                                                                            />
                                                                        </div>
                                                                    </>
                                                                ) : (
                                                                    <div className="text-[10px] text-slate-500 py-0.5">
                                                                        습득한 스킬이 없어 훈련을 진행할 수 없습니다.
                                                                    </div>
                                                                )
                                                            ) : (
                                                                <div className="flex justify-between items-center">
                                                                    <span className="text-[10px] text-slate-400">현재 {TRAINING_STAT_LABELS[tc.targetStat]}</span>
                                                                    <span className="font-bold text-emerald-400">
                                                                        {currentStatVal !== null ? currentStatVal : '-'}
                                                                    </span>
                                                                </div>
                                                            )}

                                                            {/* [NEW] 시작/예상종료 시각 기반 실시간 누적 훈련 시간 게이지 (O(1) 계산, 렉 제로) */}
                                                            {(() => {
                                                                const nowAbs = getAbsoluteMinutes(character.currentDate || '2000-03-02', character.currentTime || '08:00');
                                                                const baseLastMin = tc.lastTrainedAbsMinutes || (tc.startDate ? getAbsoluteMinutes(tc.startDate, tc.startTime || '08:00') : nowAbs);
                                                                const liveExtra = getActiveTrainingMinutes(baseLastMin, nowAbs);
                                                                const liveTotalAcc = ((tc.accumulatedMinutes || 0) + liveExtra) % 720;
                                                                const estEndAbs = tc.targetEndAbsMinutes || calculateEstimatedEndAbsMinutes(baseLastMin, Math.max(1, 720 - (tc.accumulatedMinutes || 0)));
                                                                const startLabel = `${tc.startDate || '-'} ${tc.startTime || ''}`.trim();
                                                                const endLabel = formatAbsMinutesToDateTime(estEndAbs);
                                                                const pct = Math.min(100, Math.round((liveTotalAcc / 720) * 100));
                                                                return (
                                                                    <div className="bg-[#070b16]/70 p-2 rounded-lg border border-white/10 text-[11px] space-y-1">
                                                                        <div className="flex justify-between items-center text-slate-300">
                                                                            <span className="text-[10px] text-amber-400 font-bold flex items-center gap-1">
                                                                                <Clock size={11} className="text-amber-400 shrink-0" />
                                                                                <span>누적 훈련 시간</span>
                                                                                <span className="text-[9px] text-slate-500 font-normal">(주간 06~22시)</span>
                                                                            </span>
                                                                            <span className="font-bold text-amber-300 text-[10px] font-mono">
                                                                                {Math.floor(liveTotalAcc / 60)}시간 {liveTotalAcc % 60}분 / 12시간 ({pct}%)
                                                                            </span>
                                                                        </div>
                                                                        <div className="w-full h-1.5 bg-[#070b16] rounded-full overflow-hidden border border-white/10">
                                                                            <div
                                                                                className="h-full bg-gradient-to-r from-amber-500 to-yellow-400 transition-all duration-300"
                                                                                style={{ width: `${pct}%` }}
                                                                            />
                                                                        </div>
                                                                        <div className="flex justify-between items-center text-[9px] text-slate-400 pt-0.5 font-mono">
                                                                            <span>시작: {startLabel}</span>
                                                                            <span className="text-cyan-300">예상 완료: {endLabel}</span>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })()}

                                                            <div className="grid grid-cols-2 gap-1.5 pt-0.5 text-[10px]">
                                                                <div className="bg-[#070b16]/60 px-2 py-1 rounded border border-white/10 flex justify-between">
                                                                    <span className="text-slate-400">최근 1회</span>
                                                                    <span className="font-bold text-cyan-400">
                                                                        {tc.lastGain ? `+${tc.lastGain.toLocaleString()} ${gainUnit}`.trim() : '대기 중'}
                                                                    </span>
                                                                </div>
                                                                <div className="bg-[#070b16]/60 px-2 py-1 rounded border border-white/10 flex justify-between">
                                                                    <span className="text-slate-400">누적 총합</span>
                                                                    <span className="font-bold text-amber-300">
                                                                        {tc.accumulatedGain ? `+${tc.accumulatedGain.toLocaleString()} ${gainUnit}`.trim() : '0'}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}
                                                    
                                                    <div className="flex flex-col gap-2 p-2 bg-[#0c1324]/50 rounded border border-white/10">
                                                        <span className="text-[9px] text-slate-400 font-bold uppercase tracking-tighter">훈련 집중 목표</span>
                                                        <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-11 gap-1">
                                                            {(['exp', 'str', 'int', 'agi', 'wis', 'def', 'ctrl', 'maxHp', 'maxMp', 'weapon', 'skill'] as const).map(stat => {
                                                                const isSelected = tc.targetStat === stat;
                                                                let activeClass = 'bg-cyan-700 text-white border-cyan-500 shadow-[0_0_8px_rgba(6,182,212,0.3)]';
                                                                if (stat === 'weapon') activeClass = 'bg-orange-700 text-white border-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.3)]';
                                                                if (stat === 'skill') activeClass = 'bg-violet-700 text-white border-violet-500 shadow-[0_0_8px_rgba(139,92,246,0.3)]';

                                                                return (
                                                                    <button 
                                                                        key={stat}
                                                                        onClick={() => updateTraineeTarget(tc.companionId, stat)}
                                                                        className={`text-[9px] py-1 rounded-md border font-bold transition-all ${isSelected ? activeClass : 'bg-[#070b16] text-slate-400 border-white/10 hover:text-slate-200 hover:border-amber-200/15'}`}
                                                                    >
                                                                        {TRAINING_STAT_LABELS[stat] || stat}
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>

                                                        {/* [NEW] 무기 훈련 시 지정 무기 선택 셀렉터 */}
                                                        {isWeapon && (
                                                            <div className="flex items-center gap-2 pt-1.5 border-t border-white/10">
                                                                <span className="text-[10px] font-bold text-orange-400 shrink-0">지정 무기:</span>
                                                                <select
                                                                    value={currentWeaponType}
                                                                    onChange={(e) => updateTraineeWeapon(tc.companionId, e.target.value as WeaponType)}
                                                                    className="flex-1 bg-[#070b16] border border-orange-500/40 text-orange-200 text-[11px] rounded px-2 py-1 focus:outline-none focus:border-orange-400"
                                                                >
                                                                    {Object.entries(WEAPON_TYPE_KOREAN).map(([wKey, wLabel]) => {
                                                                        const lv = comp?.weaponMastery?.[wKey as WeaponType]?.level || 0;
                                                                        return (
                                                                            <option key={wKey} value={wKey}>
                                                                                {wLabel} ({wKey}) - Lv.{lv}
                                                                            </option>
                                                                        );
                                                                    })}
                                                                </select>
                                                            </div>
                                                        )}

                                                        {/* [NEW] 스킬 훈련 시 지정 스킬 선택 셀렉터 */}
                                                        {isSkill && (
                                                            <div className="flex items-center gap-2 pt-1.5 border-t border-white/10">
                                                                <span className="text-[10px] font-bold text-violet-400 shrink-0">지정 스킬:</span>
                                                                {compSkills.length > 0 ? (
                                                                    <select
                                                                        value={currentSkill?.name || ''}
                                                                        onChange={(e) => updateTraineeSkill(tc.companionId, e.target.value)}
                                                                        className="flex-1 bg-[#070b16] border border-violet-500/40 text-violet-200 text-[11px] rounded px-2 py-1 focus:outline-none focus:border-violet-400"
                                                                    >
                                                                        {compSkills.map((s, sIdx) => (
                                                                            <option key={sIdx} value={s.name}>
                                                                                {s.name} (Lv.{s.level} / Max {s.maxLevel || 10})
                                                                            </option>
                                                                        ))}
                                                                    </select>
                                                                ) : (
                                                                    <span className="text-[10px] text-slate-500">습득한 스킬이 없습니다</span>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}

                                        {trainees.length > 0 && filteredAndSortedTrainees.length === 0 && (
                                            <div className="py-8 text-center bg-[#070b16]/60 rounded-xl border border-white/10 space-y-2">
                                                <p className="text-xs text-slate-400 font-medium">검색 및 분류 조건에 일치하는 훈련 대원이 없습니다.</p>
                                                <button
                                                    onClick={() => {
                                                        setTraineeSearchQuery('');
                                                        setTraineeTargetFilter('all');
                                                    }}
                                                    className="px-3 py-1 bg-[#16203a] hover:bg-slate-700 text-cyan-300 rounded-lg text-xs font-bold transition-colors"
                                                >
                                                    필터 초기화
                                                </button>
                                            </div>
                                        )}
                                        {trainees.length === 0 && (
                                            <div className="py-8 text-center bg-[#070b16]/40 rounded-xl border border-dashed border-white/10">
                                                <p className="text-xs text-slate-500 font-medium">현재 훈련 중인 대원이 없습니다.</p>
                                                <p className="text-[11px] text-slate-600 mt-1">하단의 추가 훈련 가능 목록에서 대원을 등록하여 성장을 시작하세요.</p>
                                            </div>
                                        )}

                                        {/* Add Trainee Slot */}
                                        {trainees.length < maxTrainees && (
                                            <div className="mt-4 pt-4 border-t border-white/10 animate-in fade-in slide-in-from-bottom-2">
                                                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-3">
                                                    <h5 className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1 shrink-0">
                                                        <Target size={12}/> 추가 훈련 가능 ({maxTrainees - trainees.length}자리 남음)
                                                    </h5>
                                                    
                                                    {/* 검색 및 정렬 컨트롤러 */}
                                                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                                                        {/* 검색 입력 */}
                                                        <input
                                                            type="text"
                                                            placeholder="이름 검색"
                                                            value={trainingSearchQuery}
                                                            onChange={(e) => setTrainingSearchQuery(e.target.value)}
                                                            className="bg-[#0c1324] border border-amber-200/15 rounded px-2 py-1 text-[10px] text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500 w-full sm:w-28"
                                                        />
                                                        {/* 정렬 셀렉터 */}
                                                        <select
                                                            value={trainingSortOption}
                                                            onChange={(e) => setTrainingSortOption(e.target.value as any)}
                                                            className="bg-[#0c1324] border border-amber-200/15 rounded px-2 py-1 text-[10px] text-slate-300 focus:outline-none focus:border-cyan-500 shrink-0 cursor-pointer"
                                                        >
                                                            <option value="custom">기본 순</option>
                                                            <option value="cp">전투력 순</option>
                                                            <option value="pureCp">순수 전투력 순</option>
                                                            <option value="name">이름 순</option>
                                                            <option value="level">레벨 순</option>
                                                            <option value="affection">호감도 순</option>
                                                            <option value="loyalty">충성도 순</option>
                                                        </select>
                                                    </div>
                                                </div>

                                                <div className="space-y-1 max-h-[150px] overflow-y-auto custom-scrollbar">
                                                    {filteredAndSortedCandidates.map(c => (
                                                        <button 
                                                            key={c.id} 
                                                            onClick={() => addTrainee(c.id)}
                                                            className="w-full flex items-center justify-between p-2.5 rounded-lg bg-[#16203a]/40 hover:bg-cyan-900/20 text-xs border border-amber-200/15 hover:border-cyan-500/50 transition-all group"
                                                        >
                                                            <div className="flex items-center gap-2 min-w-0 flex-wrap">
                                                                <span className="w-1.5 h-1.5 rounded-full bg-cyan-700 group-hover:bg-cyan-400 group-hover:animate-pulse transition-all shrink-0"></span>
                                                                <span className="text-slate-300 font-medium truncate">{c.name}</span>
                                                                <span className="text-[9px] bg-[#0c1324] px-1.5 py-0.5 rounded text-slate-400 font-mono shrink-0">Lv.{c.level}</span>
                                                                <span className="text-[9px] bg-amber-950/60 text-amber-300 px-1.5 py-0.5 rounded border border-amber-800/40 font-mono font-bold flex items-center gap-1 shrink-0">
                                                                    <Swords size={10} className="text-amber-400" />
                                                                    <span>전투력 {getCompanionCP(c).toLocaleString()}</span>
                                                                    <span className="text-emerald-400 font-semibold">(순수 {getCompanionPureCP(c).toLocaleString()})</span>
                                                                </span>
                                                                {(c.affection || 0) > 0 && (
                                                                    <span className="text-[9px] text-rose-400 shrink-0">♥{c.affection}</span>
                                                                )}
                                                                {(c.loyalty || 0) > 0 && (
                                                                    <span className="text-[9px] text-indigo-400 shrink-0">★{c.loyalty}</span>
                                                                )}
                                                            </div>
                                                            <span className="text-[10px] text-cyan-400 font-bold uppercase shrink-0">등록</span>
                                                        </button>
                                                    ))}
                                                    {filteredAndSortedCandidates.length === 0 && (
                                                        <div className="py-8 text-center bg-[#0c1324]/30 rounded-lg border border-white/10">
                                                            <p className="text-[10px] text-slate-500">
                                                                {trainingSearchQuery ? "검색 결과가 없습니다." : "등록 가능한 유휴 동료가 없습니다."}
                                                            </p>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                        
                                        {trainees.length >= maxTrainees && (
                                            <div className="mt-2 text-center p-3 rounded-lg bg-[#0c1324]/50 border border-white/10">
                                                <p className="text-[10px] text-slate-500 flex items-center justify-center gap-1">
                                                    <Lock size={10}/> 훈련 슬롯이 가득 찼습니다. 시설을 업그레이드하여 슬롯을 늘리세요.
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                
                                {/* Info tip */}
                                <div className="p-3 bg-indigo-900/10 border border-indigo-900/30 rounded-lg flex gap-3">
                                    <Info size={20} className="text-indigo-400 shrink-0"/>
                                    <p className="text-[10px] text-slate-400 leading-normal">
                                        훈련소에 등록된 동료는 매일 일정량의 경험치 또는 능력치가 상승합니다. <br/>
                                        <span className="text-indigo-300 font-bold">시설 레벨</span>과 <span className="text-amber-300 font-bold">관리자의 역량</span>에 따라 훈련 효율이 대폭 상향됩니다.
                                    </p>
                                </div>
                            </>
                    </div>
                </div>
            );
}
