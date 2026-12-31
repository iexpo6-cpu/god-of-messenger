import React, { useState, useMemo } from 'react';
import { Character, CapturedMonster, JobType, MonsterStage } from '../types';
import { 
  calculateMonsterArenaDailyLimit, 
  getAssignedArenaBreeder 
} from '../services/monsterArenaService';
import { Swords, X, AlertCircle } from 'lucide-react';
import MonsterArenaStage, { ArenaFighter } from './stage/MonsterArenaStage';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  character: Character;
  instanceId?: string;
  onUpdateCharacter: (newChar: Character, logMsg: string) => void;
  onFacilityUpgrade?: (facilityId: string, instanceId?: string) => void;
}

export const MonsterArenaModal: React.FC<Props> = ({
  isOpen,
  onClose,
  character,
  instanceId,
  onUpdateCharacter,
  onFacilityUpgrade
}) => {
  const [selectedMonsterAId, setSelectedMonsterAId] = useState<string | null>(null);
  const [selectedMonsterBId, setSelectedMonsterBId] = useState<string | null>(null);
  const [match, setMatch] = useState<{ key: number; winner: 0 | 1 } | null>(null);
  const [matchEnded, setMatchEnded] = useState(false);
  const [matchResult, setMatchResult] = useState<{
    winnerName: string;
    loserName: string;
    logText: string;
    gainA: string;
    gainB: string;
  } | null>(null);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);

  // 현재 투기장 시설 인스턴스 확인
  const currentInstance = useMemo(() => {
    if (instanceId) {
      return character.base?.layout?.find(inst => inst.id === instanceId);
    }
    return character.base?.layout?.find(inst => inst.type === 'monster_arena');
  }, [character.base?.layout, instanceId]);

  const facilityLevel = currentInstance?.level || 1;

  // 전체 투기장 시설 개수 및 레벨에 따른 일일 수련 횟수 상한
  const { dailyLimit, facilityCount } = useMemo(() => {
    const instances = character.base?.layout?.filter(inst =>
      inst.type === 'monster_arena' && !inst.underConstruction && (inst.level || 0) > 0
    ) || [];
    const limit = calculateMonsterArenaDailyLimit(character);
    return { dailyLimit: limit, facilityCount: instances.length };
  }, [character]);

  const todayCount = character.base?.dailyCounts?.['monster_arena'] || 0;
  const remainingCount = Math.max(0, dailyLimit - todayCount);

  // 해당 투기장 시설에 "직접 배치된 사육사"만 지도 사육사로 인정
  const instructorBreeder = useMemo(() => {
    return getAssignedArenaBreeder(character, currentInstance?.id);
  }, [character, currentInstance]);

  // 사육사 지도 보너스 계수
  const breederBonus = useMemo(() => {
    if (!instructorBreeder) {
      return {
        name: '미배치',
        level: 0,
        multiplier: 0,
        text: '지도 사육사 미배치: 기지에서 몬스터 수련 투기장에 사육사를 직접 배치해야 수련이 가능합니다.'
      };
    }
    const lv = instructorBreeder.professions?.breeding?.level || (instructorBreeder as any).breederLevel || 1;
    // 시설에 직접 배치된 사육사 숙련도 레벨 및 시설 레벨에 따른 배수 (1.2배 ~ 2.5배)
    const multiplier = Math.min(2.5, 1.1 + (lv * 0.015) + (facilityLevel * 0.05));
    return {
      name: instructorBreeder.name,
      level: lv,
      multiplier,
      text: `전담 사육사 [${instructorBreeder.name}] 직접 상주 (숙련도 Lv.${lv}) ➔ 모의 대전 지도 배수 ${multiplier.toFixed(2)}배`
    };
  }, [instructorBreeder, facilityLevel]);

  // 사육소에서 훈련 가능한 성장한 몬스터 목록 (알 제외)
  const availableMonsters = useMemo(() => {
    return (character.base?.capturedMonsters || []).filter(m => m.stage !== MonsterStage.EGG);
  }, [character.base?.capturedMonsters]);

  const monsterA = useMemo(() => {
    return availableMonsters.find(m => m.id === selectedMonsterAId) || availableMonsters[0] || null;
  }, [availableMonsters, selectedMonsterAId]);

  const monsterB = useMemo(() => {
    if (selectedMonsterBId) {
      return availableMonsters.find(m => m.id === selectedMonsterBId) || null;
    }
    return availableMonsters.find(m => m.id !== monsterA?.id) || null;
  }, [availableMonsters, selectedMonsterBId, monsterA]);

  // 모의 대전 시작
  const handleStartSparring = () => {
    setWarningMessage(null);

    // 1. 해당 시설 사육사 배치 필수 검사
    if (!instructorBreeder) {
      setWarningMessage('해당 몬스터 수련 투기장 시설에 사육사를 먼저 직접 배치해야 지도 및 모의 대전을 진행할 수 있습니다.');
      return;
    }

    // 2. 일일 수련 가능 횟수 검사
    if (remainingCount <= 0) {
      setWarningMessage(`오늘의 투기장 수련 횟수를 모두 소진했습니다. (${todayCount}/${dailyLimit}회, 자정에 초기화됩니다)`);
      return;
    }

    if (!monsterA) return;

    // 포만감 검사 (최소 10% 필요)
    if ((monsterA.hunger || 0) < 10) {
      setWarningMessage(`${monsterA.name}의 기력(포만감)이 부족합니다. (최소 10% 필요, 현재: ${monsterA.hunger || 0}%) 먹이를 먼저 급여하세요.`);
      return;
    }

    const newChar = JSON.parse(JSON.stringify(character)) as Character;
    if (!newChar.base) return;

    const captured = newChar.base.capturedMonsters || [];
    const targetA = captured.find(m => m.id === monsterA.id);
    if (!targetA) return;

    const targetB = monsterB ? captured.find(m => m.id === monsterB.id) : null;
    const mult = breederBonus.multiplier;

    // 모의 대전 승패 산출
    const cpA = ((targetA.stats?.str || 10) * 2) + ((targetA.stats?.def || 10) * 1.5) + (targetA.level || 1) * 20;
    const cpB = targetB ? (((targetB.stats?.str || 10) * 2) + ((targetB.stats?.def || 10) * 1.5) + (targetB.level || 1) * 20) : cpA * 0.9;

    const aWon = cpA >= cpB ? Math.random() < 0.65 : Math.random() < 0.35;
    const winner = aWon ? targetA : (targetB || targetA);
    const loser = aWon ? (targetB || targetA) : targetA;

    // 성장치 계산
    const winnerStatGain = Math.max(1, Math.floor(3 * mult));
    const winnerHpGain = Math.max(10, Math.floor(25 * mult));
    const loserStatGain = Math.max(1, Math.floor(2 * mult));
    const loserHpGain = Math.max(5, Math.floor(15 * mult));

    // 승자 스탯 성장
    winner.stats = winner.stats || { hp: 100, maxHp: 100, mp: 50, maxMp: 50, str: 10, int: 10, wis: 10, def: 10, agi: 10, ctrl: 10 };
    winner.stats.str += winnerStatGain;
    winner.stats.def += Math.max(1, Math.floor(winnerStatGain * 0.7));
    winner.stats.maxHp += winnerHpGain;
    winner.stats.hp = winner.stats.maxHp;
    winner.currentExp = (winner.currentExp || 0) + Math.floor(100 * mult);
    winner.affection = Math.min(100, (winner.affection || 0) + 3);

    const gainWinnerMsg = `근력 +${winnerStatGain}, 방어 +${Math.max(1, Math.floor(winnerStatGain * 0.7))}, 체력 +${winnerHpGain}, 경험치 +${Math.floor(100 * mult)}`;

    let gainLoserMsg = '';
    if (targetB && targetB.id !== winner.id) {
      targetB.stats = targetB.stats || { hp: 100, maxHp: 100, mp: 50, maxMp: 50, str: 10, int: 10, wis: 10, def: 10, agi: 10, ctrl: 10 };
      targetB.stats.str += loserStatGain;
      targetB.stats.maxHp += loserHpGain;
      targetB.stats.hp = targetB.stats.maxHp;
      targetB.currentExp = (targetB.currentExp || 0) + Math.floor(60 * mult);
      targetB.affection = Math.min(100, (targetB.affection || 0) + 2);
      gainLoserMsg = `근력 +${loserStatGain}, 체력 +${loserHpGain}, 경험치 +${Math.floor(60 * mult)}`;
    }

    // 포만감 소모
    targetA.hunger = Math.max(0, (targetA.hunger || 50) - 10);
    if (targetB) targetB.hunger = Math.max(0, (targetB.hunger || 50) - 10);

    // 일일 수련 횟수 카운트 1 증가
    newChar.base.dailyCounts = newChar.base.dailyCounts || {};
    newChar.base.dailyCounts['monster_arena'] = (newChar.base.dailyCounts['monster_arena'] || 0) + 1;

    const log = `[몬스터 투기장] 전담 사육사 [${instructorBreeder.name}]의 지도 아래 ${targetA.name}와(과) ${targetB ? targetB.name : '환영 마수'}의 모의 대전 종료! (승자: ${winner.name}, 오늘 진행: ${todayCount + 1}/${dailyLimit}회)`;
    onUpdateCharacter(newChar, log);

    setMatchEnded(false);
    setMatch({ key: Date.now(), winner: winner.id === targetA.id ? 0 : 1 });
    setMatchResult({
      winnerName: winner.name,
      loserName: loser.name,
      logText: `${winner.name}이(가) 치열한 공방 끝에 기세를 제압하여 판정승을 거두었습니다!`,
      gainA: targetA.id === winner.id ? gainWinnerMsg : gainLoserMsg,
      gainB: targetB ? (targetB.id === winner.id ? gainWinnerMsg : gainLoserMsg) : ''
    });
  };

// 경기 화면이 다시 만들어지지 않도록, 싸우는 둘은 고른 몬스터가 바뀔 때만 새로 만든다
  const left: ArenaFighter | null = monsterA && { id: monsterA.id, name: monsterA.name, level: monsterA.level || 1, url: monsterA.visualUrl };
  const right: ArenaFighter = monsterB
    ? { id: monsterB.id, name: monsterB.name, level: monsterB.level || 1, url: monsterB.visualUrl }
    : { id: 'phantom', name: '환영 마수', level: monsterA?.level || 1, url: monsterA?.visualUrl, phantom: true };

  const backToReady = () => {
    setMatch(null);
    setMatchEnded(false);
    setMatchResult(null);
  };

  if (!isOpen) return null;

  const fighting = !!match && !matchEnded;
  const blockReason = !instructorBreeder
    ? '사육사를 이 시설에 먼저 배치해야 합니다'
    : remainingCount <= 0
      ? '오늘 수련을 모두 마쳤습니다'
      : '';

  const renderPicker = (side: 'a' | 'b') => {
    const m = side === 'a' ? monsterA : monsterB;
    return (
      <label className="flex-1 min-w-0 block">
        <span className={`block text-xs font-bold mb-1 ${side === 'a' ? 'text-[#9cc4ff]' : 'text-[#ffaba0]'}`}>
          {side === 'a' ? '내보낼 몬스터' : '상대'}
        </span>
        <select
          value={m?.id || ''}
          onChange={e => {
            if (side === 'b') {
              setSelectedMonsterBId(e.target.value || 'phantom');
              return;
            }
            setSelectedMonsterAId(e.target.value);
            if (e.target.value === monsterB?.id) setSelectedMonsterBId(null); // 같은 몬스터끼리 붙지 않게
          }}
          className="w-full text-sm sm:text-base font-bold p-2.5 rounded-md bg-[#2a231d] border border-[#6b5a3c] text-white"
        >
          {side === 'b' && <option value="">환영 마수</option>}
          {availableMonsters.filter(o => side === 'a' || o.id !== monsterA?.id).map(o => (
            <option key={o.id} value={o.id}>{o.name} Lv.{o.level || 1}</option>
          ))}
        </select>
        {m && (
          <span className="block mt-1 text-xs text-[#cbbda0]">
            {m.rank || 'C'}급 · 근력 {m.stats?.str || 10} · 방어 {m.stats?.def || 10} · 체력 {m.stats?.maxHp || 100} · 포만감 {m.hunger || 0}%
          </span>
        )}
      </label>
    );
  };

  return (
    <div className="game-overlay fixed inset-0 z-[200] flex items-center justify-center bg-black/90 p-2 sm:p-4">
      <div className="w-full max-w-5xl max-h-[96vh] flex flex-col overflow-hidden rounded-lg border border-[#6b5a3c] bg-[#1b1714]">
        <div className="relative w-full aspect-[4/3] sm:aspect-video min-h-0 shrink overflow-hidden bg-[#2a2430]">
          {left ? (
            <MonsterArenaStage
              character={character}
              left={left}
              right={right}
              breeder={instructorBreeder}
              match={match}
              skipped={matchEnded}
              onFinish={() => setMatchEnded(true)}
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
              <p className="text-lg font-black text-white">경기에 나갈 몬스터가 없습니다</p>
              <p className="mt-2 text-sm text-[#cbbda0]">몬스터 사육소에서 알을 부화시키거나 야생 몬스터를 포획해 보세요.</p>
            </div>
          )}
          {!match && (
            <div className="absolute inset-x-0 top-0 pt-3 pb-8 px-12 text-center pointer-events-none bg-gradient-to-b from-black/70 to-transparent">
              <div className="text-xl sm:text-3xl font-black text-white leading-tight">몬스터 투기장 <span className="text-[#ffcf5a]">Lv.{facilityLevel}</span></div>
              <div className="text-xs sm:text-sm text-[#e9dcc0]">오늘 남은 수련 {remainingCount}회 / {dailyLimit}회</div>
            </div>
          )}
          {!fighting && (
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="absolute top-2 right-2 p-2 rounded-md bg-black/50 hover:bg-black/80 text-white"
            >
              <X size={22} />
            </button>
          )}
        </div>

        <div className="p-3 sm:p-4 overflow-y-auto space-y-3">
          {warningMessage && (
            <div className="px-3 py-2 rounded-md bg-[#5a211a] text-sm font-bold text-[#ffd9d2] flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span className="flex-1">{warningMessage}</span>
              <button type="button" onClick={() => setWarningMessage(null)} className="underline shrink-0">확인</button>
            </div>
          )}

          {fighting ? (
            <button
              type="button"
              onClick={() => setMatchEnded(true)}
              className="w-full py-3 rounded-md bg-[#332c26] hover:bg-[#42392f] text-[#e9dcc0] text-sm font-bold"
            >
              결과 바로 보기
            </button>
          ) : match && matchResult ? (
            <>
              <div className="text-lg sm:text-xl font-black text-[#ffcf5a]">{matchResult.winnerName} 승리!</div>
              <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1 text-sm text-[#e9dcc0]">
                {monsterA && matchResult.gainA && <div><b className="text-white">{monsterA.name}</b> {matchResult.gainA}</div>}
                {monsterB && matchResult.gainB && <div><b className="text-white">{monsterB.name}</b> {matchResult.gainB}</div>}
              </div>
              <button
                type="button"
                onClick={backToReady}
                className="w-full py-3 rounded-md bg-[#b23a2b] hover:bg-[#c94636] text-white text-base sm:text-lg font-black"
              >
                다음 경기 준비
              </button>
            </>
          ) : left ? (
            <>
              <div className="flex gap-3">
                {renderPicker('a')}
                {renderPicker('b')}
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <p className="flex-1 text-xs sm:text-sm text-[#cbbda0]">
                  {instructorBreeder
                    ? `${breederBonus.name} 사육사의 지도로 성장 ${breederBonus.multiplier.toFixed(2)}배 · 한 경기마다 포만감 10% 소모`
                    : '기지에서 이 투기장에 사육사를 배치하면 수련할 수 있습니다.'}
                </p>
                {onFacilityUpgrade && currentInstance && (
                  <button
                    type="button"
                    onClick={() => onFacilityUpgrade('monster_arena', currentInstance.id)}
                    className="px-4 py-3 rounded-md bg-[#332c26] hover:bg-[#42392f] text-[#e9dcc0] text-sm font-bold whitespace-nowrap"
                  >
                    시설 증축
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={handleStartSparring}
                disabled={!!blockReason}
                className="w-full py-3 rounded-md bg-[#b23a2b] hover:bg-[#c94636] disabled:bg-[#332c26] disabled:text-[#8d8069] text-white text-base sm:text-lg font-black flex items-center justify-center gap-2"
              >
                <Swords size={18} />
                {blockReason || '경기 시작'}
              </button>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default MonsterArenaModal;
