import React, { useLayoutEffect, useRef, useState } from 'react';
import { Character, Enemy, JobType } from '../types';
import { isMessengerJob } from '../messengerofgodvisual';
import { generateProceduralEnemy } from '../utils';
import { Sword, X, Shield, Users } from 'lucide-react';
import { ResultData } from './ActionResultModal';
import WarTacticsModal from './WarTacticsModal';
import TheaterScene, { type TheaterScript } from './stage/TheaterScene';
import { buildTheater } from '../services/theaterScripts';

interface WarInvasionModalProps {
  character: Character;
  pendingInvasions: string[];
  /** 전투 중에는 창도 표시도 감춘다 */
  enabled?: boolean;
  onUpdateCharacter: (newChar: Character, logMsg?: string) => void;
  onSetResultModalData?: (data: ResultData) => void;
  onBattle: (enemies: Enemy[], type: string, source?: string, city?: string, nation?: string) => void;
}

export const WarInvasionModal: React.FC<WarInvasionModalProps> = ({
  character,
  pendingInvasions,
  enabled = true,
  onUpdateCharacter,
  onSetResultModalData,
  onBattle,
}) => {
  const [selectedNation, setSelectedNation] = useState<string>(pendingInvasions[0] || '');
  // 전술 방어전 상대. 이긴 뒤 침공 목록이 바뀌어도 상대가 바뀌지 않게 따로 기억한다
  const [tacticsNation, setTacticsNation] = useState<string | null>(null);
  // 창을 닫아도 침공은 남는다. 화면 왼쪽 표시를 눌러 다시 연다
  const [hidden, setHidden] = useState(false);
  const [intro, setIntro] = useState<TheaterScript | null>(null);
  const known = useRef<string[]>([]);

  // 새로운 나라가 쳐들어오면 닫아 둔 창도 다시 열고 침공 장면부터 보여 준다
  useLayoutEffect(() => {
    const newcomer = pendingInvasions.find(n => !known.current.includes(n));
    known.current = pendingInvasions;
    if (!newcomer) return;
    setSelectedNation(newcomer);
    setIntro(buildTheater(character, { kind: 'invasion', nation: newcomer }));
    setHidden(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingInvasions]);

  if (!pendingInvasions || pendingInvasions.length === 0) {
    return null;
  }

  const activeNation = pendingInvasions.includes(selectedNation) ? selectedNation : pendingInvasions[0];
  // 월말 점유율 하락은 군인과 신의 사자에게만 적용된다 (timePassage의 규칙과 같다)
  const losesAtMonthEnd = character.job === JobType.SOLDIER || isMessengerJob(character.job);

  // 방어 직접 참전 전투 개시
  const handleDirectBattle = (nation: string) => {
    // 적군 소대 생성 (수도/전선 수준의 적 3~4명)
    const avgLevel = Math.max(10, character.level || 20);
    const enemies: Enemy[] = [
      generateProceduralEnemy(avgLevel + 5, `${nation} 정예 장교`),
      generateProceduralEnemy(avgLevel, `${nation} 침공 부사관`),
      generateProceduralEnemy(avgLevel, `${nation} 침공 보병`),
      generateProceduralEnemy(avgLevel - 2, `${nation} 지원 궁수`),
    ];

    // pendingInvasions 목록에서 해당 국가 제거
    const updatedChar = { ...character };
    if (updatedChar.militaryData?.pendingInvasions) {
      updatedChar.militaryData.pendingInvasions = updatedChar.militaryData.pendingInvasions.filter(
        n => n !== nation
      );
    }
    onUpdateCharacter(updatedChar, `[전쟁 방어전 출전] ${nation} 침공군과의 직접 전투에 돌입합니다.`);

    onBattle(enemies, 'military_defense', `${nation} 침공군`, character.currentLocation?.city || '수도', nation);
    setHidden(true);
  };

  // 군대 위임 및 후퇴 (점유율 하락)
  const handleDelegateOrRetreat = (nation: string) => {
    const updatedChar = { ...character };
    let prevOcc = 0;
    let newOcc = 0;

    if (updatedChar.militaryData?.diplomacy?.[nation]) {
      const rel = { ...updatedChar.militaryData.diplomacy[nation] };
      prevOcc = rel.occupation || 0;
      newOcc = Math.max(-100, prevOcc - 10);
      rel.occupation = newOcc;
      updatedChar.militaryData.diplomacy[nation] = rel;
    }

    if (updatedChar.militaryData?.pendingInvasions) {
      updatedChar.militaryData.pendingInvasions = updatedChar.militaryData.pendingInvasions.filter(
        n => n !== nation
      );
    }

    onUpdateCharacter(
      updatedChar,
      `[전쟁 방치] ${nation}의 침공 방어를 포기하여 전선 점유율이 10% 하락했습니다.`
    );

    if (onSetResultModalData) {
      onSetResultModalData({
        type: 'destroy',
        title: '방어 포기 — 전선 점유율 하락',
        message: `${nation} 침공 부대의 공격을 방치하고 후퇴했습니다. 전선 지배력이 감퇴했습니다.`,
        items: [
          { label: '전선 점유율', before: `${prevOcc}%`, after: `${newOcc}% (-10%)` },
          { label: '침공 세력', after: nation }
        ],
        theater: { kind: 'invasionRetreat', nation, loss: prevOcc - newOcc }
      });
    }

  };

  if (!enabled) return null;

  if (intro) return <TheaterScene script={intro} onDone={() => setIntro(null)} />;

  if (hidden) {
    return (
      <button
        onClick={() => setHidden(false)}
        className="fixed left-0 top-[38%] z-[45] flex items-center gap-1.5 rounded-r-md border border-l-0 border-[#8a3a2c] bg-[#b23a2b] py-2.5 pl-2 pr-3 text-sm font-black text-white shadow-lg hover:bg-[#c94636]"
      >
        <Sword size={16} /> 침공 {pendingInvasions.length}
      </button>
    );
  }

  return (
    <div className="game-overlay fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in">
      {tacticsNation && (
        <WarTacticsModal
          isOpen
          mode="defense"
          targetNation={tacticsNation}
          character={character}
          onClose={() => setTacticsNation(null)}
          onUpdateCharacter={(newChar, msg) => {
            onUpdateCharacter(newChar, msg);
          }}
          onVictory={(occGain, _isVassal, prevOcc, newOcc, rankName) => {
            if (onSetResultModalData) {
              onSetResultModalData({
                type: 'success',
                title: '전술 방어전 대승리!',
                message: `${tacticsNation} 침공 부대와 적장을 완벽히 격퇴하고 전선 점유율을 확보했습니다!`,
                items: [
                  { label: '적용 계급 규정', after: rankName },
                  { label: '전선 점유율 상승', after: `+${occGain}% 상승!` },
                  { label: '현재 전선 점유율', before: `${prevOcc}%`, after: `${newOcc}%` }
                ],
                theater: { kind: 'invasionRepelled', nation: tacticsNation }
              });
            }
          }}
        />
      )}
      <div className="relative flex w-full max-w-3xl max-h-[94vh] flex-col overflow-hidden rounded-lg border border-[#8a3a2c] bg-[#1b1714] text-[#e9dcc0] shadow-2xl">
        <div className="relative w-full aspect-video min-h-[170px] shrink overflow-hidden bg-[#2a2430]">
          <img src={`${(import.meta as any).env?.BASE_URL || "./"}assets/visuals/scene_mil_wall.webp`} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1b1714] via-transparent to-black/40" />
          <div className="absolute inset-x-0 bottom-0 px-5 pb-4 text-center">
            <h2 className="text-3xl sm:text-4xl font-black text-white">{activeNation} 침공</h2>
            <p className="mt-1 text-base text-[#e9dcc0]">적군이 성벽 앞까지 왔습니다. 방어를 포기하면 전선 점유율이 10% 떨어집니다.</p>
          </div>
          <button onClick={() => setHidden(true)} aria-label="나중에 대응" className="absolute right-2 top-2 rounded-md bg-black/50 p-2 text-white hover:bg-black/80">
            <X size={22} />
          </button>
        </div>

        <div className="shrink-0 space-y-2.5 p-4 sm:p-5">
          {pendingInvasions.length > 1 && (
            <div className="flex flex-wrap gap-2 pb-1">
              {pendingInvasions.map(nat => (
                <button
                  key={nat}
                  onClick={() => setSelectedNation(nat)}
                  className={`rounded-md px-4 py-2 text-base font-bold ${activeNation === nat ? 'bg-[#ffcf5a] text-[#2a1c08]' : 'bg-[#332c26] text-[#cbbda0] hover:bg-[#443a31]'}`}
                >
                  {nat}
                </button>
              ))}
            </div>
          )}
          <button
            onClick={() => setTacticsNation(activeNation)}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-[#b23a2b] py-3.5 text-lg font-black text-white hover:bg-[#c94636]"
          >
            <Users size={20} /> 동료를 모아 총력 방어
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button onClick={() => handleDirectBattle(activeNation)} className="flex items-center justify-center gap-2 rounded-md bg-[#332c26] py-3 text-base font-bold hover:bg-[#443a31]">
              <Sword size={18} /> 턴제 전투로 출전
            </button>
            <button onClick={() => handleDelegateOrRetreat(activeNation)} className="flex items-center justify-center gap-2 rounded-md bg-[#332c26] py-3 text-base font-bold hover:bg-[#443a31]">
              <Shield size={18} /> 방어 포기 (−10%)
            </button>
          </div>
          <p className="text-center text-sm text-[#cbbda0]">
            창을 닫아도 침공은 사라지지 않습니다.{losesAtMonthEnd && ' 이번 달 안에 막지 않으면 점유율이 떨어집니다.'}
          </p>
        </div>
      </div>
    </div>
  );
};