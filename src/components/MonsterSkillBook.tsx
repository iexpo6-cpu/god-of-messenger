import React, { useState, useEffect } from 'react';
import { Companion, SkillType, SkillTarget, ClassTier, MonsterStage, Skill, Character } from '../types';
import { X, Zap, Sword, Shield, Skull, BookOpen, Sparkles, Brain, CheckCircle2, Award, ChevronRight, RefreshCw, Flame, Check, ArrowRightLeft } from 'lucide-react';
import { SHINRYOKU_UI_CONFIG } from '../constants';
import { getSkillElement } from './SkillBook';
import { checkAndApplyMonsterAutoSkills, MONSTER_STAGE_SKILLS, getShinryokuSkillCategory, learnMonsterSkillForStage, MonsterStageSkillDef } from '../services/monsterGrowth';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  monster: Companion;
  onLearnSkill?: (data: { name: string, type?: SkillType, description?: string, powerRatio?: number, mpCost?: number, formulaOverride?: string, targetType?: SkillTarget }, tier: string) => void;
  character?: Character;
  onUpdateCharacter?: (newChar: Character, logMsg?: string) => void;
  onUpdateCompanion?: (updatedMonster: Companion) => void;
}

const SKILL_TYPE_ICONS: Record<string, any> = {
  [SkillType.PHYSICAL]: Sword,
  [SkillType.MAGIC]: Zap,
  [SkillType.BUFF]: Shield,
  [SkillType.DEBUFF]: Skull,
  [SkillType.PASSIVE]: BookOpen,
};

const SKILL_TYPE_KOREAN: Record<string, string> = {
  [SkillType.PHYSICAL]: '물리 공격',
  [SkillType.MAGIC]: '마법 공격',
  [SkillType.BUFF]: '강화 효과',
  [SkillType.DEBUFF]: '약화 효과',
  [SkillType.PASSIVE]: '지속 효과',
};

const STAGE_ORDER: MonsterStage[] = [
  MonsterStage.BABY,
  MonsterStage.CHILD,
  MonsterStage.ADULT,
  MonsterStage.PERFECT,
  MonsterStage.ULTIMATE,
  MonsterStage.SUPER_ULTIMATE
];

export const MonsterSkillBook: React.FC<Props> = ({ 
  isOpen, 
  onClose, 
  monster, 
  onLearnSkill, 
  character,
  onUpdateCharacter,
  onUpdateCompanion 
}) => {
  const [currentMonster, setCurrentMonster] = useState<Companion>(monster);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const [activeStageTab, setActiveStageTab] = useState<MonsterStage | 'ALL'>('ALL');

  useEffect(() => {
    if (monster) {
      setCurrentMonster(monster);
    }
  }, [monster]);

  if (!isOpen) return null;

  const currentStageName = currentMonster.monsterData?.stage || currentMonster.classType || '성장기';
  const shinryokuCategory = getShinryokuSkillCategory(currentMonster.shinryokuType);
  const stageSkillDefs = MONSTER_STAGE_SKILLS[shinryokuCategory] || MONSTER_STAGE_SKILLS.default;
  const shinryokuConfig = SHINRYOKU_UI_CONFIG[currentMonster.shinryokuType || '무속성'] || SHINRYOKU_UI_CONFIG.default;

  // 전체 성장 스킬을 등급(단계)별로 그룹화
  const groupedSkills: Record<string, MonsterStageSkillDef[]> = {};
  STAGE_ORDER.forEach(stage => {
    groupedSkills[stage] = [];
  });
  stageSkillDefs.forEach(def => {
    if (!groupedSkills[def.stage]) groupedSkills[def.stage] = [];
    groupedSkills[def.stage].push(def);
  });

  const syncUpdatedMonster = (updated: Companion, logMsg: string) => {
    setCurrentMonster(updated);
    if (onUpdateCompanion) {
      onUpdateCompanion(updated);
    }
    if (character && onUpdateCharacter) {
      const newChar: Character = JSON.parse(JSON.stringify(character));
      let found = false;
      if (newChar.companions) {
        const idx = newChar.companions.findIndex(c => c.id === updated.id);
        if (idx >= 0) {
          newChar.companions[idx] = updated;
          found = true;
        }
      }
      if (!found && newChar.inactiveCompanions) {
        const idx = newChar.inactiveCompanions.findIndex(c => c.id === updated.id);
        if (idx >= 0) {
          newChar.inactiveCompanions[idx] = updated;
          found = true;
        }
      }
      if (!found && newChar.base?.capturedMonsters) {
        const idx = newChar.base.capturedMonsters.findIndex((m: any) => m.id === updated.id);
        if (idx >= 0) {
          newChar.base.capturedMonsters[idx] = { ...newChar.base.capturedMonsters[idx], ...updated };
          found = true;
        }
      }
      onUpdateCharacter(newChar, logMsg);
    }
  };

  // 등급별 자동 검사 및 보유 스킬 갱신 (등급별 1개 엄수)
  const handleCheckAutoSkills = () => {
    const { updatedCompanion, newlyLearned } = checkAndApplyMonsterAutoSkills(currentMonster);
    if (newlyLearned.length > 0) {
      const msg = `새로운 성장 스킬 ${newlyLearned.length}개 (${newlyLearned.join(', ')})를 습득했습니다!`;
      syncUpdatedMonster(updatedCompanion, `[시스템] ${currentMonster.name} 성장 스킬 자동 갱신: ${newlyLearned.join(', ')}`);
      setNoticeMessage(msg);
    } else {
      setNoticeMessage('현재 달성한 각 등급별로 스킬이 이미 1개씩 장착되어 있습니다.');
    }
    setTimeout(() => setNoticeMessage(null), 4000);
  };

  // 개별 스킬 선택 습득 / 교체 실행
  const handleSelectSkill = (def: MonsterStageSkillDef) => {
    if (currentMonster.level < def.minLevel) {
      setNoticeMessage(`레벨이 부족합니다. (필요 레벨: Lv.${def.minLevel})`);
      setTimeout(() => setNoticeMessage(null), 3000);
      return;
    }

    const { updatedCompanion, replacedSkillName } = learnMonsterSkillForStage(currentMonster, def);
    let logMsg = `[시스템] ${currentMonster.name} 스킬 습득: ${def.skill.name} (${def.stage})`;
    let userNotice = `[${def.stage}] ${def.skill.name} 스킬을 습득하여 장착했습니다!`;
    if (replacedSkillName && replacedSkillName !== def.skill.name) {
      logMsg = `[시스템] ${currentMonster.name} 스킬 교체: ${replacedSkillName} -> ${def.skill.name} (${def.stage})`;
      userNotice = `[${def.stage}] 기존 스킬 (${replacedSkillName})을 [${def.skill.name}](으)로 교체 장착했습니다!`;
    }

    syncUpdatedMonster(updatedCompanion, logMsg);
    setNoticeMessage(userNotice);
    setTimeout(() => setNoticeMessage(null), 4000);
  };

  return (
    <div className="game-overlay fixed inset-0 z-[220] flex items-center justify-center bg-black/90 backdrop-blur-sm p-2 sm:p-4 animate-in fade-in duration-300">
      <div className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] bg-[#cfd9e6]   w-full max-w-4xl h-[92vh] sm:h-[86vh] rounded-2xl  flex flex-col relative overflow-hidden">
        
        {/* Header */}
        <div className="bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] border-b border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.55)] p-3 sm:p-4  border-red-900/30 bg-red-950/20 flex justify-between items-center shrink-0">
            <div className="flex items-center">
                <Skull size={24} className="text-red-700 mr-2.5 sm:mr-3 shrink-0" />
                <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base sm:text-lg font-bold text-white [text-shadow:0_1px_0_#173a66] font-cinzel">야생의 본능 & 몬스터 성장 스킬북</h2>
                      <span className={`text-[10px] px-2 py-0.5 rounded font-bold border flex items-center gap-1 ${shinryokuConfig.bg} ${shinryokuConfig.text} ${shinryokuConfig.border}`}>
                        <Sparkles size={10} />
                        <span>신력 계통: {currentMonster.shinryokuType || '무속성'} ({shinryokuCategory})</span>
                      </span>
                    </div>
                    <p className="text-xs text-white [text-shadow:0_1px_0_#173a66] mt-0.5">
                      {currentMonster.name} ({currentStageName} • Lv.{currentMonster.level})
                      <span className="ml-2 text-white [text-shadow:0_1px_0_#173a66] text-[11px]">※ 각 성장 등급당 1개의 스킬을 선택 장착할 수 있습니다.</span>
                    </p>
                </div>
            </div>
            <button onClick={onClose} className="shrink-0 w-7 h-6 flex items-center justify-center rounded-md border border-[#7a2417] bg-gradient-to-b from-[#ff9a7d] to-[#d9432a] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.55)] cursor-pointer">
                <X size={22} />
            </button>
        </div>

        {noticeMessage && (
          <div className="bg-emerald-100 border-b border-emerald-300 text-emerald-700 text-xs px-4 py-2.5 font-bold flex items-center justify-between animate-in fade-in">
            <span className="flex items-center gap-1.5"><CheckCircle2 size={14} className="text-emerald-700 shrink-0"/> {noticeMessage}</span>
            <button onClick={() => setNoticeMessage(null)} className="text-emerald-700 text-xs hover:underline shrink-0 ml-2">닫기</button>
          </div>
        )}

        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
            {/* Left: Current Learned Skills */}
            <div className="w-full md:w-5/12 p-3 sm:p-4 overflow-y-auto custom-scrollbar border-b md:border-b-0 md:border-r border-[#c3cdda] bg-white flex flex-col">
                <div className="flex justify-between items-center mb-3 shrink-0">
                  <h3 className="text-xs sm:text-sm font-bold text-[#2b3648] flex items-center">
                      <Sparkles size={14} className="mr-1.5 text-amber-700"/> 현재 장착 스킬 ({currentMonster.skills?.length || 0})
                  </h3>
                  <button 
                    onClick={handleCheckAutoSkills}
                    className="min-h-[36px] px-2.5 py-1 bg-red-100 hover:bg-red-100 border border-red-300 text-red-700 text-[11px] font-bold rounded-lg transition-all flex items-center gap-1 shadow-sm active:scale-95"
                  >
                    <RefreshCw size={12} />
                    <span>성장 스킬 점검</span>
                  </button>
                </div>
                
                <div className="space-y-2.5 flex-1">
                    {!currentMonster.skills || currentMonster.skills.length === 0 ? (
                        <div className="text-center py-10 text-[#6b7a90] border border-dashed border-[#c3cdda] rounded-xl p-4">
                            <p className="text-xs font-bold text-[#5b6a82]">장착된 스킬이 없습니다.</p>
                            <p className="text-[11px] text-[#6b7a90] mt-1">우측 로드맵에서 원하는 스킬을 선택하거나 [성장 스킬 점검] 버튼을 누르세요.</p>
                        </div>
                    ) : (
                        currentMonster.skills.map((skill, idx) => {
                            const Icon = SKILL_TYPE_ICONS[skill.type] || Sword;
                            const skillTypeKo = SKILL_TYPE_KOREAN[skill.type] || '일반 공격';
                            // 어느 등급 스킬인지 찾기
                            const matchedDef = stageSkillDefs.find(d => d.skill.name === skill.name);
                            return (
                                <div key={idx} className="bg-[#eef1f6] p-3 rounded-xl border border-[#c3cdda] hover:border-red-400 transition-all">
                                    <div className="flex justify-between items-start mb-1.5">
                                        <div className="flex items-center">
                                            <div className="p-1.5 bg-white rounded-lg border border-[#c3cdda] text-[#5b6a82] mr-2 group-hover:text-red-700 transition-colors">
                                                <Icon size={15} />
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <h4 className="text-xs sm:text-sm font-bold text-[#2b3648]">{skill.name}</h4>
                                                    {matchedDef && (
                                                      <span className="text-[9px] px-1.5 py-0.5 rounded font-bold bg-amber-100 text-amber-700 border border-amber-300">
                                                        {matchedDef.stage}
                                                      </span>
                                                    )}
                                                    {skill.type !== SkillType.BUFF && skill.type !== SkillType.DEBUFF && skill.type !== SkillType.PASSIVE && (() => {
                                                        const elem = getSkillElement(skill, currentMonster.shinryokuType);
                                                        const elemCfg = SHINRYOKU_UI_CONFIG[elem] || SHINRYOKU_UI_CONFIG.default;
                                                        return (
                                                            <span className={`text-[9px] px-1.5 py-0.2 rounded font-bold border flex items-center gap-0.5 ${elemCfg.bg} ${elemCfg.text} ${elemCfg.border}`}>
                                                                <Sparkles size={8} />
                                                                <span>속성: {elem}</span>
                                                            </span>
                                                        );
                                                    })()}
                                                </div>
                                                <span className="text-[10px] text-[#5b6a82] flex items-center gap-1 mt-0.5 font-medium">
                                                    <span>{skillTypeKo}</span>
                                                    <span>•</span>
                                                    <span>마나 소모 {(skill.type === SkillType.PASSIVE || (skill.type as string) === '패시브') ? 0 : skill.mpCost}</span>
                                                </span>
                                            </div>
                                        </div>
                                        <span className="text-[10px] font-mono bg-white px-2 py-0.5 rounded border border-[#c3cdda] text-[#5b6a82]">Lv.{skill.level}</span>
                                    </div>
                                    <p className="text-[11px] text-[#3d4b61] italic mb-1.5 pl-1.5 border-l-2 border-[#c3cdda]">"{skill.description}"</p>
                                    <div className="bg-white px-2 py-1 rounded text-[10px] font-mono text-amber-700 flex items-center">
                                        <Brain size={10} className="mr-1 shrink-0"/> 공식: {skill.effectFormula}
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            </div>

            {/* Right: Stage Growth System Roadmap with 1-Skill-Per-Grade Selection */}
            <div className="w-full md:w-7/12 p-3 sm:p-4 flex flex-col bg-[#eef1f6] relative overflow-y-auto custom-scrollbar">
                <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/black-scales.png')] opacity-20 pointer-events-none"></div>
                
                <div className="flex items-center justify-between mb-2 z-10 shrink-0">
                  <h3 className="text-xs sm:text-sm font-bold text-red-700 flex items-center">
                      <Award size={16} className="mr-1.5 text-red-700"/> {shinryokuCategory} 계통 성장 로드맵
                  </h3>
                  <span className="text-[10px] font-bold text-[#5b6a82] bg-white px-2 py-0.5 rounded border border-[#c3cdda]">
                    등급별 1개 장착 제한
                  </span>
                </div>

                {/* 단계 필터 버튼 */}
                <div className="flex gap-1 overflow-x-auto pb-2 mb-2 z-10 custom-scrollbar shrink-0">
                  <button
                    onClick={() => setActiveStageTab('ALL')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                      activeStageTab === 'ALL'
                        ? 'bg-red-100 text-[#2b3648] border border-red-700'
                        : 'bg-white text-[#5b6a82] hover:text-[#2b3648] border border-[#c3cdda]'
                    }`}
                  >
                    전체 등급
                  </button>
                  {STAGE_ORDER.map(stage => (
                    <button
                      key={stage}
                      onClick={() => setActiveStageTab(stage)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                        activeStageTab === stage
                          ? 'bg-red-100 text-[#2b3648] border border-red-700'
                          : 'bg-white text-[#5b6a82] hover:text-[#2b3648] border border-[#c3cdda]'
                      }`}
                    >
                      {stage}
                    </button>
                  ))}
                </div>

                <div className="space-y-4 z-10 flex-1">
                  {STAGE_ORDER.filter(stage => activeStageTab === 'ALL' || activeStageTab === stage).map(stage => {
                    const stageDefs = groupedSkills[stage] || [];
                    if (stageDefs.length === 0) return null;

                    // 현재 이 등급에 장착된 스킬이 있는지 확인
                    const equippedSkillInStage = currentMonster.skills?.find(s => 
                      stageDefs.some(d => d.skill.name === s.name)
                    );

                    return (
                      <div key={stage} className="p-3 rounded-2xl bg-white border border-[#c3cdda] space-y-2.5">
                        <div className="flex items-center justify-between border-b border-[#c3cdda] pb-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black px-2 py-0.5 rounded-lg bg-amber-100 text-amber-700 border border-amber-300">
                              {stage}
                            </span>
                            <span className="text-[11px] text-[#5b6a82] font-medium">
                              (선택 가능 스킬 {stageDefs.length}종 중 1개 장착)
                            </span>
                          </div>
                          {equippedSkillInStage ? (
                            <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                              <CheckCircle2 size={13} /> {equippedSkillInStage.name} 장착 중
                            </span>
                          ) : (
                            <span className="text-[11px] text-amber-700 font-bold">
                              미장착 상태
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-1 gap-2">
                          {stageDefs.map((def, idx) => {
                            const isUnlocked = currentMonster.level >= def.minLevel;
                            const isEquipped = currentMonster.skills?.some(s => s.name === def.skill.name);
                            const Icon = SKILL_TYPE_ICONS[def.skill.type] || Sword;
                            const skillTypeKo = SKILL_TYPE_KOREAN[def.skill.type] || '공격';

                            return (
                              <div 
                                key={idx}
                                className={`p-3 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                                  isEquipped 
                                    ? 'bg-emerald-100 border-emerald-400 text-[#2b3648] shadow-sm' 
                                    : isUnlocked
                                      ? 'bg-[#eef1f6] border-[#c3cdda] hover:border-red-400 text-[#2b3648]'
                                      : 'bg-[#eef1f6] border-[#c3cdda] text-[#8d99ab] opacity-50'
                                }`}
                              >
                                <div className="space-y-1 flex-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <div className={`p-1 rounded-lg ${isEquipped ? 'bg-emerald-100 text-emerald-700' : 'bg-white text-red-700'}`}>
                                      <Icon size={14} />
                                    </div>
                                    <span className="text-xs font-black text-[#2b3648]">{def.skill.name}</span>
                                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white text-[#5b6a82] border border-[#c3cdda]">
                                      필요 Lv.{def.minLevel}
                                    </span>
                                    <span className="text-[10px] text-[#5b6a82]">
                                      {skillTypeKo} • 마나 {(def.skill.type === SkillType.PASSIVE || (def.skill.type as string) === '패시브') ? 0 : def.skill.mpCost}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-[#3d4b61] italic">{def.skill.description}</p>
                                  <p className="text-[10px] font-mono text-amber-700">공식: {def.skill.effectFormula}</p>
                                </div>

                                <div className="shrink-0 flex items-center justify-end">
                                  {isEquipped ? (
                                    <div className="px-3 py-1.5 bg-emerald-100 border border-emerald-600 text-emerald-700 font-bold text-xs rounded-xl flex items-center gap-1">
                                      <Check size={14} />
                                      <span>장착 중</span>
                                    </div>
                                  ) : isUnlocked ? (
                                    <button
                                      onClick={() => handleSelectSkill(def)}
                                      className="min-h-[40px] px-3.5 py-1.5 bg-red-100 hover:bg-red-100 active:scale-95 border border-red-700 text-[#2b3648] font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all shadow-md"
                                    >
                                      {equippedSkillInStage ? (
                                        <>
                                          <ArrowRightLeft size={13} />
                                          <span>이 스킬로 교체</span>
                                        </>
                                      ) : (
                                        <>
                                          <Sparkles size={13} />
                                          <span>스킬 습득</span>
                                        </>
                                      )}
                                    </button>
                                  ) : (
                                    <span className="text-[11px] font-mono text-[#8d99ab] px-2 py-1 rounded bg-white">
                                      Lv.{def.minLevel} 필요
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 pt-3 border-t border-[#c3cdda] z-10 shrink-0">
                  <button 
                    onClick={handleCheckAutoSkills}
                    className="w-full min-h-[44px] py-2.5 bg-gradient-to-r from-red-50 to-rose-50 hover:from-red-800 hover:to-rose-800 border border-red-700 text-[#2b3648] font-bold text-xs sm:text-sm rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 active:scale-98"
                  >
                    <Sparkles size={16} />
                    <span>성장 스킬 검사 및 보유 스킬 갱신 (등급별 자동 선택)</span>
                  </button>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default MonsterSkillBook;
