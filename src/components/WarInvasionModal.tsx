import React, { useState } from 'react';
import { Character, Enemy } from '../types';
import { generateProceduralEnemy } from '../utils';
import { Sword, X, Shield, Users } from 'lucide-react';
import { ResultData } from './ActionResultModal';
import WarTacticsModal from './WarTacticsModal';
import TheaterScene from './stage/TheaterScene';
import { buildTheater } from '../services/theaterScripts';

/** 이미 본 침공 장면 (같은 침공 창이 다시 열려도 또 틀지 않는다) */
const seenInvasions = new Set<string>();

interface WarInvasionModalProps {
  character: Character;
  pendingInvasions: string[];
  onClose: () => void;
  onUpdateCharacter: (newChar: Character, logMsg?: string) => void;
  onSetResultModalData?: (data: ResultData) => void;
  onBattle: (enemies: Enemy[], type: string, source?: string, city?: string, nation?: string) => void;
}

export const WarInvasionModal: React.FC<WarInvasionModalProps> = ({
  character,
  pendingInvasions,
  onClose,
  onUpdateCharacter,
  onSetResultModalData,
  onBattle,
}) => {
  const [selectedNation, setSelectedNation] = useState<string>(pendingInvasions[0] || '');
  const [isWarTacticsOpen, setIsWarTacticsOpen] = useState(false);

  const sceneKey = `${character.name}|${character.currentDate}|${pendingInvasions?.join(',')}`;
  const [introDone, setIntroDone] = useState(() => seenInvasions.has(sceneKey));
  const [intro] = useState(() => buildTheater(character, { kind: 'invasion', nation: pendingInvasions?.[0] || '' }));

  if (!pendingInvasions || pendingInvasions.length === 0) {
    return null;
  }

  const activeNation = selectedNation || pendingInvasions[0];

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
    onClose();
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

    const nextList = pendingInvasions.filter(n => n !== nation);
    if (nextList.length > 0) {
      setSelectedNation(nextList[0]);
    } else {
      onClose();
    }
  };

  if (!introDone) {
    return (
      <TheaterScene
        script={intro}
        onDone={() => {
          seenInvasions.add(sceneKey);
          setIntroDone(true);
        }}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in">
      {isWarTacticsOpen && (
        <WarTacticsModal
          isOpen={isWarTacticsOpen}
          mode="defense"
          targetNation={activeNation}
          character={character}
          onClose={() => setIsWarTacticsOpen(false)}
          onUpdateCharacter={(newChar, msg) => {
            onUpdateCharacter(newChar, msg);
          }}
          onVictory={(occGain, _isVassal, prevOcc, newOcc, rankName) => {
            if (onSetResultModalData) {
              onSetResultModalData({
                type: 'success',
                title: '전술 방어전 대승리!',
                message: `${activeNation} 침공 부대와 적장을 완벽히 격퇴하고 전선 점유율을 확보했습니다!`,
                items: [
                  { label: '적용 계급 규정', after: rankName },
                  { label: '전선 점유율 상승', after: `+${occGain}% 상승!` },
                  { label: '현재 전선 점유율', before: `${prevOcc}%`, after: `${newOcc}%` }
                ],
                theater: { kind: 'invasionRepelled', nation: activeNation }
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
          <button onClick={onClose} aria-label="닫기" className="absolute right-2 top-2 rounded-md bg-black/50 p-2 text-white hover:bg-black/80">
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
            onClick={() => setIsWarTacticsOpen(true)}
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
        </div>
      </div>
    </div>
  );
};