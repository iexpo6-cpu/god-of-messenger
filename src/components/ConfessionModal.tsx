import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Heart, HeartCrack, User } from 'lucide-react';
import { Character, Companion, RelationType } from '../types';
import { SceneIntroGate } from './EventSceneStage';
import { buildConfessionScene } from '../services/socialStageScenes';

interface Props {
  character: Character;
  companionId: string;
  onRespond: (accepted: boolean) => void;
}

// 동료가 머뭇거리며 다가와 마음을 털어놓는 장면 뒤에 수락/거절 창을 연다
export const ConfessionModal: React.FC<Props> = props => {
  const { character, companionId } = props;
  const companion = [...character.companions, ...(character.inactiveCompanions || [])].find(c => c.id === companionId);
  if (!companion) return null;
  return (
    <SceneIntroGate key={companionId} build={() => buildConfessionScene(character, companion)} character={character} finishLabel="대답하기" approachText="누군가 조용히 다가온다…">
      <ConfessionBody {...props} />
    </SceneIntroGate>
  );
};

const ConfessionBody: React.FC<Props> = ({ character, companionId, onRespond }) => {
  const companion = [...character.companions, ...(character.inactiveCompanions || [])].find(c => c.id === companionId);

  if (!companion) return null;

  return (
    <AnimatePresence>
      <div className="game-overlay fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9 }}
          className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] bg-[#cfd9e6] border-2  rounded-2xl p-6 max-w-sm w-full  shadow-pink-900/20 text-center"
        >
          <div className="w-20 h-20 mx-auto rounded-full bg-[#e3e8ef] border-2 border-pink-400 overflow-hidden mb-4 shadow-lg flex items-center justify-center relative">
            {companion.visualUrl ? (
                <img src={companion.visualUrl} alt={companion.name} className="w-full h-full object-cover" />
            ) : (
                <User size={32} className="text-[#5b6a82]" />
            )}
            <div className="absolute -bottom-1 -right-1 bg-pink-500 text-white rounded-full p-1 animate-bounce">
                <Heart size={14} className="fill-white" />
            </div>
          </div>
          
          <h2 className="text-xl font-bold text-pink-700 mb-2">{companion.name}의 고백</h2>
          <p className="text-[#3d4b61] text-sm leading-relaxed mb-6">
            "{character.name}님... 오랫동안 마음에 담아두었던 말이 있습니다. 저와 연인이 되어 주시겠습니까?"
          </p>

          <div className="flex gap-3">
            <button
              onClick={() => onRespond(true)}
              className="flex-1 py-2 bg-pink-600 hover:bg-pink-500 text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-colors shadow-lg shadow-pink-900/50"
            >
              <Heart size={16} className="fill-white" /> 수락하기
            </button>
            <button
              onClick={() => onRespond(false)}
              className="flex-1 py-2 bg-[#e3e8ef] hover:bg-[#e3e8ef] text-[#3d4b61] rounded-xl font-medium flex items-center justify-center gap-2 border border-[#c3cdda] transition-colors"
            >
              <HeartCrack size={16} /> 거절하기
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
