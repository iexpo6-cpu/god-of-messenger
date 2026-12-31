import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useCharacterContext } from '../context/GameContext';
import { getScenePrefs } from '../services/scenePreferences';
import ActivityStage from './stage/ActivityStage';

interface ActivityProgressModalProps {
  isOpen: boolean;
  title: string;
  subtitle?: string;
  totalHours?: number;
  activityType?: 'tactical' | 'espionage' | 'patrol' | 'general';
  /** 장면이 도는 시간. 장면을 꺼 두었거나 빠른 진행이면 1.8초 */
  durationMs?: number;
  onComplete: () => void;
}

export const ActivityProgressModal: React.FC<ActivityProgressModalProps> = ({
  isOpen,
  title,
  subtitle,
  totalHours = 3,
  activityType = 'general',
  durationMs = 4800,
  onComplete,
}) => {
  const { character } = useCharacterContext();
  const [progress, setProgress] = useState(0);
  const doneRef = useRef(false);
  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    completeRef.current();
  };

  useEffect(() => {
    setProgress(0);
    if (!isOpen) return;
    doneRef.current = false;
    const prefs = getScenePrefs();
    const total = !prefs.enabled || prefs.fast ? Math.min(1800, durationMs) : durationMs;
    const startTime = Date.now();
    const interval = setInterval(() => {
      const ratio = Math.min(1, (Date.now() - startTime) / total);
      setProgress(ratio);
      if (ratio >= 1) {
        clearInterval(interval);
        finish();
      }
    }, 40);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, durationMs]);

  if (!isOpen) return null;
  const hour = Math.min(totalHours, Math.floor(progress * totalHours) + 1);

  return createPortal(
    <div className="game-overlay fixed inset-0 z-[999999] flex items-center justify-center bg-black/85 p-2 sm:p-4 animate-in fade-in duration-200" onClick={e => e.stopPropagation()}>
      <div className="flex w-full max-w-5xl max-h-[96vh] flex-col overflow-hidden rounded-xl border-2 border-[#6b5a3c] bg-[#1b1714] shadow-2xl">
        <div className="relative w-full aspect-[4/3] sm:aspect-video min-h-0 shrink">
          {character && <ActivityStage character={character} kind={activityType} title={title} progress={progress} />}
        </div>
        <div className="flex shrink-0 items-center gap-4 px-4 py-3 sm:px-6 sm:py-4 text-[#e9dcc0]">
          <div className="min-w-0 flex-1">
            <h3 className="text-lg sm:text-xl font-black text-[#ffcf5a]">{title}</h3>
            <p className="text-sm text-[#cbbda0]">{subtitle || '시간이 흐르고 있습니다.'}</p>
            <div className="mt-2 flex items-center gap-3">
              <div className="h-3 flex-1 overflow-hidden rounded bg-[#332c26]">
                <div className="h-full bg-[#e0a33c]" style={{ width: `${progress * 100}%` }} />
              </div>
              <span className="w-28 text-right text-sm font-bold">{hour} / {totalHours}시간째</span>
            </div>
          </div>
          <button type="button" onClick={finish} className="shrink-0 rounded-md bg-[#332c26] px-4 py-3 text-sm font-bold text-[#e9dcc0] hover:bg-[#453b32]">
            건너뛰기
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ActivityProgressModal;
