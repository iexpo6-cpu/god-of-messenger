import React, { useState } from 'react';
import { Character, SimpleStudent, TournamentPostMatchData, JobType, CombatStyle } from '../types';
import { generateDefaultVisualUrl } from '../utils';
import { getTournamentOpponentGender } from '../utils/tournamentArenaView';
import { ARENA_QUOTES, TRANSCENDENT_QUOTES, WINNER_QUOTES, pickKnownOpponentLines } from '../services/tournamentAftermathService';
import { findTournamentEntrant } from '../services/tournamentBracketService';
import TournamentAftermathCanvas from './TournamentAftermathCanvas';

interface Props {
  data: TournamentPostMatchData;
  character: Character;
  onClose: () => void;
  onUpdateCharacter: (newChar: Character, logMsg: string) => void;
}

const TALK_POSITIVE_QUOTES = [
  "대단한 실력이시군요! 당신과 겨룰 수 있어서 큰 영광이었습니다. 다음에도 꼭 다시 대결하고 싶습니다.",
  "정말 멋진 승부였습니다. 당신의 움직임에서 배울 점이 많았습니다. 앞으로 지켜보겠습니다.",
  "분하지만 인정할 수밖에 없네요. 당신처럼 강한 상대를 만난 건 행운이었습니다.",
  "훌륭한 전투 감각입니다! 다음 대회에서도 멋진 활약을 기대하겠습니다."
];

const TALK_NEGATIVE_QUOTES = [
  "큭... 이번엔 방심했을 뿐입니다. 다음번엔 결코 이런 결과가 나오지 않을 겁니다.",
  "말 걸지 마십시오. 패배자에게 동정이라도 베풀 생각입니까? 다음엔 반드시 이깁니다.",
  "칫, 운이 좋았을 뿐이잖아! 다음 무대에서는 내가 널 반드시 꺾어주겠어.",
  "분하군요... 오늘의 치욕은 잊지 않겠습니다. 각오해 두는 게 좋을 겁니다."
];

export const TournamentPostMatchModal: React.FC<Props> = ({
  data,
  character,
  onClose,
  onUpdateCharacter
}) => {
  const [affectionDelta, setAffectionDelta] = useState<number>(0);
  const [bondRegistered, setBondRegistered] = useState<boolean>(false);
  const [updatedCharacter, setUpdatedCharacter] = useState<Character | null>(null);

  const rawName = data.opponent.name || '상대 선수';
  const cleanName = rawName.replace(/\[.*?\]\s*/g, '').replace(/^(초급|중급|상급|특급|달인|전설|신화|용병)\s*/g, '').trim();
  
  // 성별은 화면에 보이는 외형과 같은 기준(대진표 명단)을 쓴다
  const opponentGender = getTournamentOpponentGender(data.opponent.name, character) === 'female' ? '여성' : '남성';
  // 동료·라이벌·반 친구와 나의 분신은 이미 아는 사이라 전용 대사를 하고, 호감도나 인연 목록은 바꾸지 않는다
  const [knownLines] = useState(() => pickKnownOpponentLines(findTournamentEntrant(character, data.opponent.name), data.outcome || 'win'));
  const [talked, setTalked] = useState(false);
  const opponentRace = data.opponent.race || character.race || '인간';
  const opponentNation = data.opponent.nation || character.currentLocation?.nation || character.nation || '대한민국';

  const opponentVisual = data.opponent.visualUrl || generateDefaultVisualUrl(cleanName, opponentNation, opponentRace, opponentGender);

  const currentYear = parseInt((character.currentDate || '2000-01-01').substring(0, 4), 10) || 2000;

  const handleTalk = (): { quote: string; result?: string } => {
    setTalked(true);

    // 60% 대화가 잘 통함(상승+인연등록), 20% 어색함(변동 없음), 20% 말실수/갈등(호감도 하락)
    const roll = Math.random();
    const isSuccess = roll < 0.6;
    const isHostile = roll >= 0.8;
    const delta = isSuccess
      ? Math.floor(Math.random() * 11) + 5
      : isHostile
        ? -(Math.floor(Math.random() * 8) + 5)
        : 0;

    if (knownLines) {
      if (isSuccess || isHostile) {
        const knownDelta = isSuccess
          ? Math.floor(Math.random() * 4) + 3
          : -(Math.floor(Math.random() * 4) + 3);
        const newChar: Character = JSON.parse(JSON.stringify(character));
        if (!newChar.socialNetwork) newChar.socialNetwork = [];
        const idx = newChar.socialNetwork.findIndex(
          s => s.name === cleanName || (data.opponent.id && s.id === data.opponent.id)
        );
        if (idx !== -1) {
          const target = newChar.socialNetwork[idx];
          target.affection = Math.max(-100, Math.min(100, (target.affection || 0) + knownDelta));
          newChar.socialNetwork[idx] = target;
          setAffectionDelta(knownDelta);
          setUpdatedCharacter(newChar);
          return {
            quote: knownLines.closing,
            result: isSuccess
              ? `대화가 잘 통했다! 호감도 +${knownDelta}`
              : `분위기가 험악해졌다! 호감도 ${knownDelta}`
          };
        }
      }
      return { quote: knownLines.closing };
    }

    const lost = data.outcome === 'defeat';
    let quote: string;
    if (data.tournamentType === 'transcendent') {
      const lines = lost ? TRANSCENDENT_QUOTES.winner : TRANSCENDENT_QUOTES.beaten;
      quote = lines[Math.floor(Math.random() * lines.length)];
    } else {
      const pool = data.tournamentType === 'arena'
        ? (lost ? ARENA_QUOTES.winner : ARENA_QUOTES.beaten)
        : lost ? WINNER_QUOTES : { positive: TALK_POSITIVE_QUOTES, negative: TALK_NEGATIVE_QUOTES };
      const quotes = isSuccess ? pool.positive : pool.negative;
      quote = quotes[Math.floor(Math.random() * quotes.length)];
    }

    if (!isSuccess) {
      setAffectionDelta(delta);
      if (isHostile) {
        const newChar: Character = JSON.parse(JSON.stringify(character));
        if (!newChar.socialNetwork) newChar.socialNetwork = [];
        const existingIdx = newChar.socialNetwork.findIndex(
          s => s.name === cleanName || (data.opponent.id && s.id === data.opponent.id)
        );
        if (existingIdx !== -1) {
          const target = newChar.socialNetwork[existingIdx];
          target.affection = Math.max(-100, Math.min(100, (target.affection || 0) + delta));
          newChar.socialNetwork[existingIdx] = target;
          setUpdatedCharacter(newChar);
        }
        return { quote, result: `대화가 어긋나 분위기가 냉랭해졌다 (호감도 ${delta})` };
      }
      return { quote, result: '대화가 어색하게 끝났다 (인연 등록 안 됨)' };
    }

    setAffectionDelta(delta);

    // 대화가 잘 통했을 때만 인연 등록 처리 (socialNetwork에 isPastConnection: true)
    const newChar: Character = JSON.parse(JSON.stringify(character));
    if (!newChar.socialNetwork) newChar.socialNetwork = [];

    const existingIdx = newChar.socialNetwork.findIndex(
      s => s.name === cleanName || (data.opponent.id && s.id === data.opponent.id)
    );

    if (existingIdx !== -1) {
      const target = newChar.socialNetwork[existingIdx];
      target.affection = Math.max(-100, Math.min(100, (target.affection || 0) + delta));
      target.isPastConnection = true;
      if (opponentVisual) target.appearance = opponentVisual;
      newChar.socialNetwork[existingIdx] = target;
    } else {
      const newPastConnection: SimpleStudent = {
        id: data.opponent.id || `past_npc_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        name: cleanName,
        age: `${16 + Math.min(Math.floor(data.opponent.level / 10), 15)}세`,
        gender: opponentGender,
        race: opponentRace,
        nation: opponentNation,
        level: data.opponent.level || 10,
        personality: '호의적',
        appearance: opponentVisual,
        visualUrl: opponentVisual,
        stats: data.opponent.stats || {
          str: 20, def: 20, int: 20, agi: 20, wis: 20, ctrl: 20, hp: 200, maxHp: 200, mp: 100, maxMp: 100
        },
        affection: delta,
        shinryokuType: data.opponent.shinryokuType || '무속성',
        isPastConnection: true,
        classType: data.opponent.combatStyle || CombatStyle.SWORDSMAN,
        job: data.opponent.job || (data.tournamentType === 'school' ? JobType.STUDENT : JobType.MERCENARY),
        metYear: currentYear,
        chatHistory: [
          { role: 'model', text: quote }
        ],
        memories: [`${data.tournamentName} ${data.roundLabel}에서 대결 후 대화를 나누어 인연을 맺음.`]
      };
      newChar.socialNetwork.push(newPastConnection);
    }

    setBondRegistered(true);
    setUpdatedCharacter(newChar);
    return { quote, result: `대화가 잘 통했다! 호감도 +${delta} · 인연 목록에 등록` };
  };

  const handleLeave = () => {
    if (updatedCharacter) {
      const tag = bondRegistered ? ', 인연등록' : '';
      onUpdateCharacter(updatedCharacter, `[인연] '${cleanName}'와(과) 대화를 나누었습니다. (호감도 ${affectionDelta > 0 ? `+${affectionDelta}` : affectionDelta}${tag})`);
    } else {
      onUpdateCharacter(character, talked
        ? `[토너먼트] 경기를 마치고 '${cleanName}'와(과) 이야기를 나눈 뒤 경기장을 떠났습니다.`
        : `[토너먼트] 경기를 마치고 '${cleanName}'을(를) 뒤로한 채 경기장을 떠났습니다.`);
    }
    onClose();
  };

  // 경기장 안에서 직접 걸어가 이야기하는 장면으로 보여 준다 (학교 토너먼트 · 그랜드 아레나 · 초월 그랜드 아레나 공용)
  return (
    <TournamentAftermathCanvas
      character={character}
      data={data}
      knownLines={knownLines}
      onTalkOpponent={handleTalk}
      onLeave={handleLeave}
    />
  );
};
export default TournamentPostMatchModal;
