import React, { useState, useMemo } from 'react';
import { Character, Companion } from '../types';
import { 
  isEligibleChildStudent, 
  calculateChildAcademyCapacity, 
  ChildAcademyTrainee,
  getChildAcademyTraineeLiveProgress,
  advanceChildAcademyTime
} from '../services/childAcademyService';
import { getAbsoluteMinutes } from '../services/trainingService';
import { getYear } from '../utils';
import { X } from 'lucide-react';
import ChildAcademyStage, { AcademyPupil, ACADEMY_SEATS } from './stage/ChildAcademyStage';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  character: Character;
  instanceId?: string;
  onUpdateCharacter: (newChar: Character, logMsg: string) => void;
  onFacilityUpgrade?: (facilityId: string, instanceId?: string) => void;
}

const STAT_NAME_KR: Record<ChildAcademyTrainee['targetStat'], string> = {
  str: 'STR',
  int: 'INT',
  def: 'DEF',
  agi: 'AGI',
  wis: 'WIS',
  ctrl: 'CTRL',
  maxHp: 'HP',
  maxMp: 'MP'
};

const STAT_OPTIONS: { key: ChildAcademyTrainee['targetStat']; desc: string }[] = [
  { key: 'str', desc: '근력과 최대 체력이 오릅니다.' },
  { key: 'int', desc: '지능과 최대 마나가 오릅니다.' },
  { key: 'def', desc: '방어력과 최대 체력이 오릅니다.' },
  { key: 'agi', desc: '민첩이 오릅니다.' },
  { key: 'wis', desc: '지혜와 최대 마나가 오릅니다.' },
  { key: 'ctrl', desc: '통제력과 학업 성취도가 오릅니다.' },
  { key: 'maxHp', desc: '최대 체력이 크게 오릅니다.' },
  { key: 'maxMp', desc: '최대 마나가 크게 오릅니다.' },
];

export const ChildAcademyModal: React.FC<Props> = ({
  isOpen,
  onClose,
  character,
  instanceId,
  onUpdateCharacter,
  onFacilityUpgrade
}) => {
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const [selectedStat, setSelectedStat] = useState<ChildAcademyTrainee['targetStat']>('str');
  const [resultMessage, setResultMessage] = useState<string | null>(null);
  /** 방금 한 특별 지도 (교실에서 훈장이 다가가는 장면) */
  const [lesson, setLesson] = useState<{ key: number; childId: string; text: string } | null>(null);

  // 현재 유년 서당 인스턴스 확인
  const currentInstance = useMemo(() => {
    if (instanceId) {
      return character.base?.layout?.find(inst => inst.id === instanceId);
    }
    return character.base?.layout?.find(inst => inst.type === 'child_academy');
  }, [character.base?.layout, instanceId]);

  const facilityLevel = currentInstance?.level || 1;

  // 전체 유년 서당 개수 및 레벨에 따른 정원 계산
  const { totalCapacity, facilityCount } = useMemo(() => {
    const instances = character.base?.layout?.filter(inst =>
      inst.type === 'child_academy' && !inst.underConstruction && (inst.level || 0) > 0
    ) || [];
    const count = instances.length;
    const capacity = calculateChildAcademyCapacity(character.base);
    return { totalCapacity: capacity, facilityCount: count };
  }, [character.base]);

  // 교육 담당자(스승/훈장) 확인 - 시설에 배치된 동료
  const teacherCompanion = useMemo(() => {
    if (!currentInstance) return null;
    const assignedIds = [
      ...(character.base?.multiAssignments?.[currentInstance.id] || []),
      ...(character.base?.assignments?.[currentInstance.id] ? [character.base.assignments[currentInstance.id]] : [])
    ].filter(Boolean) as string[];

    if (assignedIds.length === 0) return null;
    const teacherId = assignedIds[0];
    if (teacherId === 'player') return character;

    const allComps = [...(character.companions || []), ...(character.inactiveCompanions || [])];
    return allComps.find(c => c.id === teacherId) || null;
  }, [character, currentInstance]);

  // 대기 동료 중 20세 미만 & 전투 훈련 미진행 & 미파견 동료만 수강 대상으로 엄격 필터링
  const eligibleChildren = useMemo(() => {
    const inactiveComps = character.inactiveCompanions || [];
    return inactiveComps.filter(c => isEligibleChildStudent(c, character));
  }, [character]);

  // 현재 등록된 자동 훈련 학생 명단
  const trainees: ChildAcademyTrainee[] = useMemo(() => {
    return (character.base as any)?.childAcademyTrainees || [];
  }, [character.base]);

  // 스승 스탯 및 보너스 정보
  const teacherStats = useMemo(() => {
    if (!teacherCompanion) {
      return {
        name: '미배치',
        job: '없음',
        cp: 0,
        bonusRate: 1.0,
        specialtyText: '스승 미배치: 기지에서 담당 훈장을 배치하면 자동 훈련이 활성화됩니다.'
      };
    }

    const stats = teacherCompanion.stats || { str: 10, int: 10, def: 10, agi: 10, wis: 10, ctrl: 10 };
    const statSum = (stats.str || 0) + (stats.int || 0) + (stats.def || 0) + (stats.agi || 0) + (stats.wis || 0) + (stats.ctrl || 0);
    const cp = (teacherCompanion as any).combatPower || Math.floor(statSum * 2.5 + (teacherCompanion.level || 1) * 30);
    const bonusRate = Math.min(5.0, 1.0 + Math.floor(cp / 1000) * 0.35 + (facilityLevel * 0.35));

    const job = teacherCompanion.job || teacherCompanion.classType || '전사';
    let specialtyText = '균형 잡힌 전수';
    if (/마법|사제|성직|학자|연금/i.test(job)) {
      specialtyText = '지혜와 마도 학문 특화 (지능, 마나 성장 가산)';
    } else if (/기사|전사|검사|투사|무투/i.test(job)) {
      specialtyText = '강인한 무예와 신체 특화 (근력, 체력, 방어 성장 가산)';
    } else if (/도적|궁수|암살|사냥/i.test(job)) {
      specialtyText = '민첩한 기예와 순발력 특화 (민첩 성장 가산)';
    } else if (/군주|지휘|상인|사육/i.test(job)) {
      specialtyText = '리더십과 통솔력 특화 (통제 성장 가산)';
    }

    return {
      name: teacherCompanion.name,
      job,
      cp,
      bonusRate,
      specialtyText
    };
  }, [teacherCompanion, facilityLevel]);

  // 모달 오픈 또는 게임 시간 변경 시 유년 서당 주간 훈련 시간 자동 동기화
  React.useEffect(() => {
    if (isOpen && character.base?.layout) {
      const curDate = character.currentDate || '2000-03-02';
      const curTime = character.currentTime || '08:00';
      const curAbsMin = getAbsoluteMinutes(curDate, curTime);
      const res = advanceChildAcademyTime(character, 0, curAbsMin);
      const currentListStr = JSON.stringify((character.base as any)?.childAcademyTrainees || []);
      const updatedListStr = JSON.stringify((res.updatedCharacter.base as any)?.childAcademyTrainees || []);
      if (currentListStr !== updatedListStr) {
        onUpdateCharacter(res.updatedCharacter, res.logs[0] || '[유년 서당] 훈련 진행도가 최신 시각으로 동기화되었습니다.');
      }
    }
  }, [isOpen, character.currentDate, character.currentTime]);

  // 학생 등록/목표 스탯 지정 (전투훈련소 로직과 동일하게 훈련 시작 시간 및 절대 시각 연동)
  const handleRegisterOrUpdateTrainee = (childId: string, targetStat: ChildAcademyTrainee['targetStat']) => {
    if (!childId) return;

    const existingIndex = trainees.findIndex(t => t.companionId === childId);
    if (existingIndex === -1 && trainees.length >= totalCapacity) {
      setResultMessage(`정원이 초과되었습니다. (현재 수강 정원: ${totalCapacity}명) 서당을 증축하거나 새 서당을 건설하세요.`);
      return;
    }

    const newChar = JSON.parse(JSON.stringify(character)) as Character;
    if (!newChar.base) return;

    const currentTrainees: ChildAcademyTrainee[] = (newChar.base as any).childAcademyTrainees || [];
    const curDate = newChar.currentDate || '2000-03-02';
    const curTime = newChar.currentTime || '08:00';
    const curAbsMin = getAbsoluteMinutes(curDate, curTime);

    const childComp = eligibleChildren.find(c => c.id === childId);
    const childName = childComp ? childComp.name : '학동';
    const statName = STAT_NAME_KR[targetStat] || targetStat;

    if (existingIndex >= 0) {
      currentTrainees[existingIndex].targetStat = targetStat;
      if (!currentTrainees[existingIndex].startDate) {
        currentTrainees[existingIndex].startDate = curDate;
      }
      if (!currentTrainees[existingIndex].startTime) {
        currentTrainees[existingIndex].startTime = curTime;
      }
      if (!currentTrainees[existingIndex].lastTrainedAbsMinutes) {
        currentTrainees[existingIndex].lastTrainedAbsMinutes = curAbsMin;
      }
      (newChar.base as any).childAcademyTrainees = currentTrainees;
      onUpdateCharacter(newChar, `[유년 서당] '${childName}'의 목표 능력치를 [${statName}]으로 변경했습니다.`);
      setResultMessage(`'${childName}'의 목표 육성 능력치가 변경되었습니다.`);
    } else {
      currentTrainees.push({
        companionId: childId,
        targetStat,
        startDate: curDate,
        startTime: curTime,
        lastTrainedAbsMinutes: curAbsMin,
        accumulatedMinutes: 0,
        accumulatedDays: 0,
        totalHoursTrained: 0
      });
      (newChar.base as any).childAcademyTrainees = currentTrainees;
      onUpdateCharacter(newChar, `[유년 서당] '${childName}'을(를) 서당에 입학 등록했습니다. (시작: ${curDate} ${curTime}, 목표: ${statName})`);
      setResultMessage(`'${childName}'이(가) 유년 서당에 등록되었습니다. 훈련 시작 시간부터 주간 활동 시간 동안 8시간을 채우면 능력치가 성장하고 서신함에 보고서가 도착합니다.`);
    }
  };

  // 학생 등록 해제
  const handleRemoveTrainee = (childId: string) => {
    const newChar = JSON.parse(JSON.stringify(character)) as Character;
    if (!newChar.base) return;

    const currentTrainees: ChildAcademyTrainee[] = (newChar.base as any).childAcademyTrainees || [];
    const childComp = eligibleChildren.find(c => c.id === childId);
    const childName = childComp ? childComp.name : '학동';

    (newChar.base as any).childAcademyTrainees = currentTrainees.filter(t => t.companionId !== childId);
    onUpdateCharacter(newChar, `[유년 서당] '${childName}'의 수강 등록을 해제했습니다.`);
    setResultMessage(`'${childName}'의 수강 등록이 해제되었습니다.`);
  };

  // 즉시 1회 특별 지도 수업
  const handleInstantLesson = (childId: string) => {
    if (!teacherCompanion) return;
    const newChar = JSON.parse(JSON.stringify(character)) as Character;
    const targetComp = (newChar.companions || []).find(c => c.id === childId) ||
      (newChar.inactiveCompanions || []).find(c => c.id === childId);
    if (!targetComp) return;

    const mult = teacherStats.bonusRate;
    const gain = Math.max(1, Math.floor(2 * mult));
    const hpGain = Math.max(5, Math.floor(15 * mult));

    targetComp.stats = targetComp.stats || { hp: 100, maxHp: 100, mp: 50, maxMp: 50, str: 10, int: 10, wis: 10, def: 10, agi: 10, ctrl: 10 };

    if (selectedStat === 'str') {
      targetComp.stats.str += gain;
      targetComp.stats.maxHp += hpGain;
      targetComp.stats.hp = targetComp.stats.maxHp;
    } else if (selectedStat === 'int') {
      targetComp.stats.int += gain;
      targetComp.stats.maxMp += hpGain;
      targetComp.stats.mp = targetComp.stats.maxMp;
    } else if (selectedStat === 'def') {
      targetComp.stats.def += gain;
      targetComp.stats.maxHp += Math.floor(hpGain * 0.7);
      targetComp.stats.hp = targetComp.stats.maxHp;
    } else if (selectedStat === 'agi') {
      targetComp.stats.agi += gain;
    } else if (selectedStat === 'wis') {
      targetComp.stats.wis = (targetComp.stats.wis || 10) + gain;
      targetComp.stats.maxMp += Math.floor(hpGain * 0.7);
      targetComp.stats.mp = targetComp.stats.maxMp;
    } else if (selectedStat === 'ctrl') {
      targetComp.stats.ctrl += gain;
      if (targetComp.childData) targetComp.childData.academicScore = (targetComp.childData.academicScore || 0) + 10;
    } else if (selectedStat === 'maxHp') {
      targetComp.stats.maxHp += hpGain * 2;
      targetComp.stats.hp = targetComp.stats.maxHp;
    } else if (selectedStat === 'maxMp') {
      targetComp.stats.maxMp += hpGain * 2;
      targetComp.stats.mp = targetComp.stats.maxMp;
    }

    targetComp.currentExp = (targetComp.currentExp || 0) + Math.floor(50 * mult);
    targetComp.affection = Math.min(100, (targetComp.affection || 0) + 3);

    onUpdateCharacter(newChar, `[유년 서당] 스승 [${teacherStats.name}]이 '${targetComp.name}'에게 특별 개인지도를 진행했습니다.`);
    const big = selectedStat === 'maxHp' || selectedStat === 'maxMp';
    setLesson(prev => ({ key: (prev?.key || 0) + 1, childId, text: `+${big ? hpGain * 2 : gain} ${STAT_NAME_KR[selectedStat]}` }));
    setResultMessage(`'${targetComp.name}'에게 특별 개인지도를 실시했습니다. (스승 지도 배수 ${mult.toFixed(2)}배 적용)`);
  };

  const curYear = getYear(character.currentDate || '2000-01-01');
  const ageOf = (c: Companion) =>
    typeof c.birthYear === 'number' ? curYear - c.birthYear : typeof c.age === 'number' ? c.age : parseInt(String(c.age || '0'), 10);

  const pupils: AcademyPupil[] = useMemo(() => eligibleChildren.map(c => {
    const t = trainees.find(x => x.companionId === c.id);
    return {
      id: c.id,
      name: c.name,
      age: ageOf(c),
      entity: c,
      enrolled: !!t,
      stat: t ? STAT_NAME_KR[t.targetStat] : undefined,
      percent: t ? getChildAcademyTraineeLiveProgress(t, character.currentDate, character.currentTime, !!teacherCompanion).progressPercent : 0
    };
  }), [eligibleChildren, trainees, character.currentDate, character.currentTime, teacherCompanion, curYear]);

  if (!isOpen) return null;

  const child = eligibleChildren.find(c => c.id === selectedChildId) || eligibleChildren[0];
  const trainee = child ? trainees.find(t => t.companionId === child.id) : undefined;
  const live = trainee ? getChildAcademyTraineeLiveProgress(trainee, character.currentDate, character.currentTime, !!teacherCompanion) : null;
  const pickChild = (id: string) => {
    setSelectedChildId(id);
    const t = trainees.find(x => x.companionId === id);
    if (t) setSelectedStat(t.targetStat);
  };
  const statValue = (c: Companion, key: ChildAcademyTrainee['targetStat']) =>
    (c.stats as any)?.[key] || (key === 'maxHp' ? 100 : key === 'maxMp' ? 50 : 10);

  return (
    <div className="game-overlay fixed inset-0 z-[200] flex items-center justify-center bg-black/90 p-2 sm:p-4">
      <div className="w-full max-w-5xl max-h-[96vh] flex flex-col overflow-hidden rounded-lg border border-[#6b5a3c] bg-[#1b1714]">
        <div className="relative w-full aspect-[4/3] sm:aspect-video shrink min-h-[190px] overflow-hidden bg-[#2a2430]">
          <ChildAcademyStage
            character={character}
            pupils={pupils}
            teacher={teacherCompanion}
            selectedId={child?.id}
            lesson={lesson}
            onSelect={pickChild}
          />
          <div className="absolute left-0 top-0 p-3 sm:p-4 pointer-events-none [text-shadow:0_2px_4px_rgba(0,0,0,0.95),0_0_12px_rgba(0,0,0,0.8)]">
            <div className="text-xl sm:text-3xl font-black text-white leading-tight">유년 서당 <span className="text-[#ffcf5a]">Lv.{facilityLevel}</span></div>
            <div className="text-xs sm:text-sm text-[#e9dcc0]">
              학생 {trainees.length}명 / 정원 {totalCapacity}명{facilityCount > 1 ? ` (서당 ${facilityCount}채)` : ''}
            </div>
            <div className={`text-xs sm:text-sm font-bold ${teacherCompanion ? 'text-[#b9e6a2]' : 'text-[#ffb3a6]'}`}>
              {teacherCompanion ? `${teacherStats.name} 훈장 · 성장 ${teacherStats.bonusRate.toFixed(2)}배` : '훈장이 없어 수업이 멈춰 있습니다'}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="absolute top-2 right-2 p-2 rounded-md bg-black/50 hover:bg-black/80 text-white"
          >
            <X size={22} />
          </button>
        </div>

        <div className="p-3 sm:p-4 space-y-3 overflow-y-auto shrink-0 max-h-[56vh] sm:max-h-[50vh]">
          {resultMessage && (
            <div className="px-3 py-2 rounded-md bg-[#2f4a2a] text-sm font-bold text-[#e2f5d6] flex items-center gap-2">
              <span className="flex-1">{resultMessage}</span>
              <button type="button" onClick={() => setResultMessage(null)} className="underline shrink-0">확인</button>
            </div>
          )}
          {!teacherCompanion && (
            <p className="text-sm text-[#ffd9d2]">기지에서 이 서당에 담당자를 배치하면 수업이 시작됩니다. 훈장이 강할수록 최대 5배까지 빨리 자랍니다.</p>
          )}

          {!child ? (
            <div className="py-6 text-center">
              <p className="text-base font-black text-white">배울 수 있는 아이가 없습니다</p>
              <p className="mt-1 text-sm text-[#cbbda0]">대기 동료 중 20세 미만이고, 전투 훈련이나 파견 중이 아닌 아이만 다닐 수 있습니다.</p>
            </div>
          ) : (
            <>
              {(eligibleChildren.length > 1) && (
                <div className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
                  {eligibleChildren.map(c => {
                    const on = c.id === child.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => pickChild(c.id)}
                        className={`shrink-0 px-3 py-2 rounded-md text-sm font-bold ${on ? 'bg-[#ffcf5a] text-[#2a1e0c]' : 'bg-[#332c26] hover:bg-[#42392f] text-[#e9dcc0]'}`}
                      >
                        {c.name}{trainees.some(t => t.companionId === c.id) ? '' : ' (미등록)'}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-lg sm:text-xl font-black text-white">{child.name}</span>
                <span className="text-sm text-[#cbbda0]">
                  {ageOf(child)}세 · 호감도 {child.affection || 0}%
                  {child.childData?.parentNames?.length ? ` · 부모 ${child.childData.parentNames.join(', ')}` : ''}
                </span>
                {trainee && (
                  <button type="button" onClick={() => handleRemoveTrainee(child.id)} className="ml-auto text-sm font-bold text-[#ffb3a6] underline">
                    수강 해제
                  </button>
                )}
              </div>

              {live && (
                <div>
                  <div className="flex justify-between text-sm text-[#e9dcc0]">
                    <span className="font-bold">
                      {STAT_NAME_KR[trainee!.targetStat]} 수업 {teacherCompanion ? `${live.currentHours}시간 ${live.currentMinutesRem}분 / 8시간` : '멈춤'}
                    </span>
                    <span className="text-[#cbbda0]">지금까지 {trainee!.totalHoursTrained || (trainee!.accumulatedDays ? trainee!.accumulatedDays * 8 : 0)}시간</span>
                  </div>
                  <div className="mt-1 h-3 rounded-sm bg-[#0f0c0a] overflow-hidden">
                    <div className={`h-full ${teacherCompanion ? 'bg-[#7ecb5f]' : 'bg-[#6d665b]'}`} style={{ width: `${live.progressPercent}%` }} />
                  </div>
                  <p className="mt-1 text-xs text-[#cbbda0]">
                    {teacherCompanion ? `${live.remainingHours}시간 ${live.remainingMinutesRem > 0 ? `${live.remainingMinutesRem}분 ` : ''}더 배우면 능력치가 오르고 서신함에 보고서가 옵니다. (22시~6시는 쉽니다)` : ''}
                    {trainee!.lastGainDetail ? ` 지난 성과: ${trainee!.lastGainDetail}` : ''}
                  </p>
                </div>
              )}

              <div>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                  {STAT_OPTIONS.map(opt => {
                    const on = selectedStat === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setSelectedStat(opt.key)}
                        className={`py-2 rounded-md text-center ${on ? 'bg-[#ffcf5a] text-[#2a1e0c]' : 'bg-[#2a231d] hover:bg-[#3a3129] text-[#e9dcc0]'}`}
                      >
                        <span className="block text-sm font-black">{STAT_NAME_KR[opt.key]}</span>
                        <span className="block text-xs font-bold opacity-80">{statValue(child, opt.key).toLocaleString()}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-xs sm:text-sm text-[#cbbda0]">{STAT_OPTIONS.find(o => o.key === selectedStat)?.desc}</p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() => handleRegisterOrUpdateTrainee(child.id, selectedStat)}
                  className="flex-1 py-3 rounded-md bg-[#b23a2b] hover:bg-[#c94636] text-white text-base font-black"
                >
                  {trainee ? `${STAT_NAME_KR[selectedStat]} 수업으로 바꾸기` : '서당에 입학시키기'}
                </button>
                <button
                  type="button"
                  onClick={() => handleInstantLesson(child.id)}
                  disabled={!teacherCompanion}
                  className="flex-1 py-3 rounded-md bg-[#332c26] hover:bg-[#42392f] disabled:text-[#8d8069] text-white text-base font-black"
                >
                  특별 지도 1회
                </button>
                {onFacilityUpgrade && currentInstance && (
                  <button
                    type="button"
                    onClick={() => onFacilityUpgrade('child_academy', currentInstance.id)}
                    className="px-5 py-3 rounded-md bg-[#332c26] hover:bg-[#42392f] text-[#e9dcc0] text-sm font-bold whitespace-nowrap"
                  >
                    시설 증축
                  </button>
                )}
              </div>
              {eligibleChildren.length > ACADEMY_SEATS && <p className="text-xs text-[#cbbda0]">교실 그림에는 {ACADEMY_SEATS}명까지만 보입니다.</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ChildAcademyModal;