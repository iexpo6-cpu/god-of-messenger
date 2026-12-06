import React, { useEffect, useRef, useState } from 'react';
import { Music, Volume1, Volume2, VolumeX } from 'lucide-react';
import {
  BGM_VOLUME_CHANGED_EVENT,
  getStoredBgmVolume,
  setStoredBgmVolume,
} from '../../services/bgmManager';

interface BgmVolumeControlProps {
  compact?: boolean;
  className?: string;
}

export const BgmVolumeControl: React.FC<BgmVolumeControlProps> = ({
  compact = false,
  className = '',
}) => {
  const [volume, setVolume] = useState<number>(() => getStoredBgmVolume());
  const lastNonZeroRef = useRef<number>(volume > 0 ? volume : 50);

  useEffect(() => {
    const sync = (e: Event) => {
      const custom = e as CustomEvent<number>;
      const next = typeof custom.detail === 'number' ? custom.detail : getStoredBgmVolume();
      setVolume(next);
      if (next > 0) lastNonZeroRef.current = next;
    };
    window.addEventListener(BGM_VOLUME_CHANGED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(BGM_VOLUME_CHANGED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const handleChange = (val: number) => {
    const clamped = setStoredBgmVolume(val);
    setVolume(clamped);
    if (clamped > 0) {
      lastNonZeroRef.current = clamped;
    }
  };

  const toggleMute = () => {
    if (volume === 0) {
      handleChange(lastNonZeroRef.current > 0 ? lastNonZeroRef.current : 50);
    } else {
      lastNonZeroRef.current = volume;
      handleChange(0);
    }
  };

  const Icon = volume === 0 ? VolumeX : volume < 50 ? Volume1 : Volume2;

  return (
    <div
      className={`flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/90 border border-slate-700/80 shadow-lg backdrop-blur-md ${className}`}
    >
      {!compact && <Music size={13} className="text-cyan-400 shrink-0" />}
      <button
        type="button"
        onClick={toggleMute}
        className={`p-1 rounded-full transition-colors cursor-pointer shrink-0 ${
          volume === 0
            ? 'text-rose-400 hover:bg-rose-950/60'
            : 'text-cyan-300 hover:bg-slate-800'
        }`}
        title={volume === 0 ? '배경음악 켜기' : '배경음악 음소거'}
      >
        <Icon size={15} />
      </button>
      <input
        type="range"
        min={0}
        max={100}
        value={volume}
        onChange={e => handleChange(parseInt(e.target.value, 10))}
        className="w-20 sm:w-24 accent-cyan-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
        aria-label="배경음악 음량"
      />
      <span className="text-[11px] font-bold font-mono text-slate-300 w-8 text-right shrink-0">
        {volume === 0 ? 'OFF' : `${volume}%`}
      </span>
    </div>
  );
};
