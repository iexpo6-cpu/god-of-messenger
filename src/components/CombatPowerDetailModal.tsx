import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Character, Companion, CombatStyle, SkillType } from '../types';
import { calculateFinalStats, calculateTotalStats, getUnlockedCombatStylesList } from '../utils';
import { COMBAT_STYLE_CONFIG } from '../constants';
import { getCombatStyleSkillSet } from '../combatStyleSkills';
import { getCompanionCP, getCompanionPureCP } from '../services/companionGrowthService';
import { X, Zap, Sparkles, Activity, ChevronDown, ChevronUp, BookOpen, ShieldAlert } from 'lucide-react';
import { GAME_PANEL, GAME_HEAD, GAME_CLOSE } from './common/gameWindow';

interface Props {
  entity: Character | Companion;
  onClose: () => void;
}

export const CombatPowerDetailModal: React.FC<Props> = ({ entity, onClose }) => {
  const [showPassiveDetail, setShowPassiveDetail] = useState(false);
  const [showBuffDetail, setShowBuffDetail] = useState(false);

  if (!entity) return null;

  const name = entity.name || '알 수 없음';
  const level = entity.level || 1;
  const race = entity.race || '인간';
  const classType = (entity as any).classType || (entity as any).job || '모험가';
  const shinryokuType = entity.shinryokuType || '미개방';
  const battleRole = (entity as any).battleRole || '역할없음';

  // 1. Total CP and Pure CP calculation
  const totalCp = getCompanionCP(entity);
  const pureCp = getCompanionPureCP(entity);
  const equipmentBuffDifference = Math.max(0, totalCp - pureCp);

  // 2. Base vs Final Stats calculation
  const { finalStats, buffBonus } = calculateFinalStats(entity);
  const { bonus: equipStats } = calculateTotalStats(entity);

  // Pure base stats (without equipment and buffs)
  const baseStats = {
    str: Math.max(1, finalStats.str - (equipStats.str || 0) - (buffBonus.str || 0)),
    agi: Math.max(1, finalStats.agi - (equipStats.agi || 0) - (buffBonus.agi || 0)),
    int: Math.max(1, finalStats.int - (equipStats.int || 0) - (buffBonus.int || 0)),
    wis: Math.max(1, finalStats.wis - (equipStats.wis || 0) - (buffBonus.wis || 0)),
    def: Math.max(1, finalStats.def - (equipStats.def || 0) - (buffBonus.def || 0)),
    ctrl: Math.max(1, finalStats.ctrl - (equipStats.ctrl || 0) - (buffBonus.ctrl || 0)),
  };

  // Passive skills list (일반 패시브 스킬 + 전투 계열 장착/보유 패시브 스킬 통합)
  const regularPassives = (entity.skills || []).filter(
    (s) => s && (s.type === SkillType.PASSIVE || (s.type as any) === 'PASSIVE' || (s.type as any) === '패시브')
  );

  const stylePassives: any[] = [];
  if (entity.combatStyle && COMBAT_STYLE_CONFIG[entity.combatStyle as CombatStyle]) {
    const styleTier = COMBAT_STYLE_CONFIG[entity.combatStyle as CombatStyle]?.tier || 1;
    const skillSet = getCombatStyleSkillSet(entity.combatStyle as CombatStyle, styleTier);
    if (skillSet?.equippedPassive) {
      stylePassives.push({
        name: `[전투계열 장착] ${skillSet.equippedPassive.name}`,
        description: skillSet.equippedPassive.description,
        isStylePassive: true
      });
    }
  }

  const unlockedStyles = getUnlockedCombatStylesList(entity);
  unlockedStyles.forEach((st) => {
    if (COMBAT_STYLE_CONFIG[st as CombatStyle]) {
      const stTier = COMBAT_STYLE_CONFIG[st as CombatStyle]?.tier || 1;
      const stSet = getCombatStyleSkillSet(st as CombatStyle, stTier);
      if (stSet?.learnedPassive) {
        stylePassives.push({
          name: `[전투계열 보유] ${stSet.learnedPassive.name}`,
          description: stSet.learnedPassive.description,
          isStylePassive: true
        });
      }
    }
  });

  const passiveSkills = [...regularPassives, ...stylePassives];

  // Active status buffs list
  const activeBuffs = (entity.statusEffects || []).filter(
    (s) => s && s.name && s.name !== 'None'
  );

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm text-[#2b3648] animate-fadeIn">
      <div 
        className={`${GAME_PANEL} w-full max-w-md !p-3 space-y-3 max-h-[90vh] overflow-y-auto custom-scrollbar relative`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 모달 헤더 */}
        <div className={`${GAME_HEAD} flex items-center justify-between px-2.5 py-2`}>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-100 text-amber-700 border border-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.2)]">
              <Zap size={18} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-[#fff] flex items-center gap-1.5">
                <span>{name}</span>
                <span className="text-xs font-mono text-[#fff] font-normal">Lv.{level}</span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${
                  battleRole === '딜러' 
                    ? 'bg-rose-100 text-rose-700 border-rose-400' 
                    : battleRole === '탱커'
                    ? 'bg-blue-100 text-blue-700 border-blue-400'
                    : battleRole === '서포터'
                    ? 'bg-emerald-100 text-emerald-700 border-emerald-400'
                    : 'bg-white text-[#5b6a82] border-[#c3cdda]'
                }`}>
                  {battleRole}
                </span>
              </h3>
              <p className="text-[11px] text-[#fff] font-medium">
                {race} • {classType} • 신력: {shinryokuType}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={GAME_CLOSE}
          >
            <X size={14} className="stroke-[4]" />
          </button>
        </div>

        {/* 전투력 비교 요약 카드 */}
        <div className="grid grid-cols-2 gap-2.5">
          {/* 순수 전투력 */}
          <div className="bg-gradient-to-br from-emerald-50 to-[#eef1f6] border border-emerald-400 rounded-xl p-3 flex flex-col justify-between">
            <span className="text-[10px] sm:text-[11px] font-bold text-emerald-700 flex items-center gap-1">
              <Sparkles size={12} className="text-emerald-700" />
              순수 전투력
            </span>
            <div className="mt-1">
              <span className="text-lg sm:text-xl font-black text-emerald-700 font-mono">
                {pureCp.toLocaleString()}
              </span>
              <span className="text-[9px] text-emerald-700 block mt-0.5 font-medium">
                장비/탈것/버프 제외 순수 스탯
              </span>
            </div>
          </div>

          {/* 종합 전투력 */}
          <div className="bg-gradient-to-br from-amber-50 to-[#eef1f6] border border-amber-400 rounded-xl p-3 flex flex-col justify-between">
            <span className="text-[10px] sm:text-[11px] font-bold text-amber-700 flex items-center gap-1">
              <Zap size={12} className="text-amber-700" />
              종합 전투력
            </span>
            <div className="mt-1">
              <span className="text-lg sm:text-xl font-black text-amber-700 font-mono">
                {totalCp.toLocaleString()}
              </span>
              <span className="text-[9px] text-amber-700 block mt-0.5 font-medium">
                장비/버프/승마 합산
              </span>
            </div>
          </div>
        </div>

        {/* 순수 기본 스탯 섹션 (STR, AGI, INT, WIS, DEF, CTRL) */}
        <div className="space-y-1.5">
          <span className="text-xs font-bold text-[#3d4b61] block flex items-center gap-1.5">
            <Activity size={13} className="text-amber-700" />
            순수 기본 능력치
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            <div className="bg-white border border-[#c3cdda] rounded-xl p-2 text-center">
              <div className="text-[10px] font-bold text-[#5b6a82]">STR</div>
              <div className="font-mono font-extrabold text-emerald-700 text-sm mt-0.5">{baseStats.str}</div>
            </div>
            <div className="bg-white border border-[#c3cdda] rounded-xl p-2 text-center">
              <div className="text-[10px] font-bold text-[#5b6a82]">AGI</div>
              <div className="font-mono font-extrabold text-emerald-700 text-sm mt-0.5">{baseStats.agi}</div>
            </div>
            <div className="bg-white border border-[#c3cdda] rounded-xl p-2 text-center">
              <div className="text-[10px] font-bold text-[#5b6a82]">INT</div>
              <div className="font-mono font-extrabold text-emerald-700 text-sm mt-0.5">{baseStats.int}</div>
            </div>
            <div className="bg-white border border-[#c3cdda] rounded-xl p-2 text-center">
              <div className="text-[10px] font-bold text-[#5b6a82]">WIS</div>
              <div className="font-mono font-extrabold text-emerald-700 text-sm mt-0.5">{baseStats.wis}</div>
            </div>
            <div className="bg-white border border-[#c3cdda] rounded-xl p-2 text-center">
              <div className="text-[10px] font-bold text-[#5b6a82]">DEF</div>
              <div className="font-mono font-extrabold text-emerald-700 text-sm mt-0.5">{baseStats.def}</div>
            </div>
            <div className="bg-white border border-[#c3cdda] rounded-xl p-2 text-center">
              <div className="text-[10px] font-bold text-[#5b6a82]">CTRL</div>
              <div className="font-mono font-extrabold text-emerald-700 text-sm mt-0.5">{baseStats.ctrl}</div>
            </div>
          </div>
        </div>

        {/* 전투력 보너스 & 구성 세부 항목 */}
        <div className="space-y-2">
          <div className="bg-white border border-[#c3cdda] rounded-xl p-3 space-y-2.5 text-xs">
            {/* 장비 및 승마 보너스 */}
            <div className="flex justify-between items-center pb-2 border-b border-[#c3cdda]">
              <span className="text-[#3d4b61] font-medium">장비 및 승마 보너스</span>
              <span className="font-mono font-bold text-amber-700">
                +{equipmentBuffDifference > 0 ? equipmentBuffDifference.toLocaleString() : 0} 전투력
              </span>
            </div>

            {/* 패시브 스킬 항목 */}
            <div className="pb-2 border-b border-[#c3cdda] space-y-1.5">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-1.5 text-[#3d4b61] font-medium">
                  <BookOpen size={13} className="text-purple-700" />
                  <span>패시브 스킬</span>
                  <span className="text-[10px] font-bold text-purple-700 bg-purple-100 border border-purple-400 px-1.5 py-0.5 rounded-md">
                    {passiveSkills.length}개
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPassiveDetail(!showPassiveDetail)}
                  className="flex items-center gap-1 text-[11px] text-purple-700 hover:text-purple-700 bg-purple-100 hover:bg-purple-100 border border-purple-400 px-2 py-0.5 rounded-lg transition"
                >
                  <span>{showPassiveDetail ? '접기' : '자세히 보기'}</span>
                  {showPassiveDetail ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                </button>
              </div>

              {showPassiveDetail && (
                <div className="mt-2 space-y-1.5 max-h-40 overflow-y-auto custom-scrollbar pr-1 pt-1">
                  {passiveSkills.length === 0 ? (
                    <div className="text-[11px] text-[#6b7a90] italic p-2 bg-[#eef1f6] rounded-lg text-center">
                      적용 중인 패시브 스킬이 없습니다.
                    </div>
                  ) : (
                    passiveSkills.map((skill, idx) => (
                      <div key={skill.id || skill.name || idx} className="bg-[#eef1f6] border border-purple-400 rounded-lg p-2 space-y-0.5">
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-purple-700 text-[11px] flex items-center gap-1">
                            <span>{skill.name}</span>
                            {skill.isStylePassive && (
                              <span className="text-[9px] font-bold text-amber-700 bg-amber-100 border border-amber-400 px-1 rounded">
                                전투계열
                              </span>
                            )}
                          </span>
                          {skill.level && (
                            <span className="text-[10px] text-purple-700 font-mono">Lv.{skill.level}</span>
                          )}
                        </div>
                        {skill.description && (
                          <p className="text-[10px] text-[#5b6a82] leading-tight">{skill.description}</p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* 활성 상태 버프 항목 */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-1.5 text-[#3d4b61] font-medium">
                  <ShieldAlert size={13} className="text-cyan-700" />
                  <span>활성 상태 버프</span>
                  <span className="text-[10px] font-bold text-cyan-700 bg-cyan-100 border border-cyan-400 px-1.5 py-0.5 rounded-md">
                    {activeBuffs.length}개
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBuffDetail(!showBuffDetail)}
                  className="flex items-center gap-1 text-[11px] text-cyan-700 hover:text-cyan-700 bg-cyan-100 hover:bg-cyan-100 border border-cyan-400 px-2 py-0.5 rounded-lg transition"
                >
                  <span>{showBuffDetail ? '접기' : '자세히 보기'}</span>
                  {showBuffDetail ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                </button>
              </div>

              {showBuffDetail && (
                <div className="mt-2 space-y-1.5 max-h-40 overflow-y-auto custom-scrollbar pr-1 pt-1">
                  {activeBuffs.length === 0 ? (
                    <div className="text-[11px] text-[#6b7a90] italic p-2 bg-[#eef1f6] rounded-lg text-center">
                      적용 중인 버프가 없습니다.
                    </div>
                  ) : (
                    activeBuffs.map((buff, idx) => (
                      <div key={buff.name + idx} className="bg-[#eef1f6] border border-cyan-400 rounded-lg p-2 space-y-0.5">
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-cyan-700 text-[11px]">{buff.name}</span>
                          {buff.duration !== undefined && (
                            <span className="text-[10px] text-cyan-700 font-mono">남은 기간: {buff.duration}</span>
                          )}
                        </div>
                        {buff.effect && (
                          <p className="text-[10px] text-[#5b6a82] leading-tight">{buff.effect}</p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 순수 전투력 설명 안내 */}
        <div className="bg-white border border-[#c3cdda] rounded-xl px-3 py-2 text-[11px] text-[#3d4b61] leading-relaxed">
          <p><strong>순수 전투력</strong> = 기본 능력치 + 패시브 스킬 (장비·탈것·버프 제외)</p>
          <p>역할(딜러·탱커·서포터)마다 중요한 능력치를 더 크게 칩니다.</p>
        </div>

        {/* 닫기 버튼 */}
        <div className="pt-1">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl shadow-lg transition-all active:scale-98"
          >
            확인
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default CombatPowerDetailModal;

