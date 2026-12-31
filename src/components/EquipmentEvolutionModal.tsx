import React, { useState } from 'react';
import { Item, ItemRarity, Character } from '../types';
import { calculateItemCPDelta } from '../utils';
import { getScenePrefs } from '../services/scenePreferences';
import ForgeStage from './stage/ForgeStage';

interface EquipmentEvolutionModalProps {
  prevItem: Item;
  nextItem: Item;
  character?: Character;
  onClose: () => void;
}

const RARITY_RGB: Record<string, string> = {
  [ItemRarity.NORMAL]: '190, 198, 210',
  [ItemRarity.MAGIC]: '110, 225, 130',
  [ItemRarity.RARE]: '105, 170, 255',
  [ItemRarity.EPIC]: '195, 130, 255',
  [ItemRarity.UNIQUE]: '255, 125, 190',
  [ItemRarity.LEGENDARY]: '255, 215, 70',
  [ItemRarity.MYTHTIC]: '255, 165, 50'
};
const rgb = (rarity: string) => RARITY_RGB[rarity] || RARITY_RGB[ItemRarity.NORMAL];

export const EquipmentEvolutionModal: React.FC<EquipmentEvolutionModalProps> = ({ prevItem, nextItem, character, onClose }) => {
  const [finished, setFinished] = useState(() => !getScenePrefs().enabled);
  const cp = character ? calculateItemCPDelta(prevItem, nextItem, character) : null;

  return (
    <div className="game-overlay fixed inset-0 z-[200] flex items-center justify-center bg-black/90 p-2 sm:p-4 animate-in fade-in">
      <div className="flex w-full max-w-5xl max-h-[96vh] flex-col overflow-hidden rounded-xl border-2 border-[#6b5a3c] bg-[#1b1714] text-[#e9dcc0] shadow-2xl">
        <div className="relative w-full aspect-[4/3] sm:aspect-video min-h-0 shrink">
          <ForgeStage
            prevItem={prevItem}
            nextItem={nextItem}
            character={character}
            prevColor={rgb(prevItem.rarity)}
            nextColor={rgb(nextItem.rarity)}
            finished={finished}
            onFinish={() => setFinished(true)}
          />
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          {finished ? (
            <>
              <div className="text-lg font-black">
                <span style={{ color: `rgb(${rgb(prevItem.rarity)})` }}>{prevItem.rarity}</span>
                <span className="mx-2 text-[#cbbda0]">→</span>
                <span style={{ color: `rgb(${rgb(nextItem.rarity)})` }}>{nextItem.rarity}</span>
                {cp && (
                  <div className="mt-1 text-sm font-bold text-[#cbbda0]">
                    전투력 {cp.oldCP.toLocaleString()} → {cp.newCP.toLocaleString()}{' '}
                    <span className={cp.diff >= 0 ? 'text-[#9fd98a]' : 'text-[#ff9b86]'}>({cp.diff >= 0 ? '+' : ''}{cp.diff.toLocaleString()})</span>
                  </div>
                )}
              </div>
              <button type="button" onClick={onClose} className="rounded-md bg-[#b23a2b] px-10 py-3 text-lg font-black text-white hover:bg-[#c94636]">확인</button>
            </>
          ) : (
            <>
              <div className="text-lg font-black">{prevItem.name} 승급 중</div>
              <button type="button" onClick={() => setFinished(true)} className="rounded-md bg-[#332c26] px-5 py-3 text-sm font-bold hover:bg-[#453b32]">건너뛰기</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
