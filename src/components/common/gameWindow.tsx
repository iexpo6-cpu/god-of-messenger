/**
 * 가방·스탯·장비·동료 창이 같이 쓰는 창 모양 (파란 제목줄, 밝은 테두리, 볼록한 버튼)
 */
import React from 'react';
import { X, BarChart2, Shield, Backpack, User } from 'lucide-react';

export const GAME_WINDOW = 'flex flex-col overflow-hidden pointer-events-auto select-none relative rounded-xl border-2 border-[#2c4a73] bg-[#cfd9e6] text-[#2b3648] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)]';

/** 가운데 뜨는 모달용 틀·제목줄·본문·닫기 버튼 */
export const GAME_PANEL = 'rounded-xl border-2 border-[#2c4a73] bg-[#cfd9e6] text-[#2b3648] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)]';
export const GAME_HEAD = 'rounded-t-lg border border-[#2c5488] bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.55)]';
export const GAME_BODY = 'rounded-b-lg border border-[#9fb0c6] bg-[#f7f8fa]';
export const GAME_CLOSE = 'shrink-0 w-7 h-6 flex items-center justify-center rounded-md border border-[#7a2417] bg-gradient-to-b from-[#ff9a7d] to-[#d9432a] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.55)] active:translate-y-px cursor-pointer';

export const GameTitleBar: React.FC<{
  title: string;
  icon: React.ReactNode;
  onClose: () => void;
  onMouseDown?: (e: React.MouseEvent) => void;
  onTouchStart?: (e: React.TouchEvent) => void;
  children?: React.ReactNode;
}> = ({ title, icon, onClose, onMouseDown, onTouchStart, children }) => (
  <div
    onMouseDown={onMouseDown}
    onTouchStart={onTouchStart}
    className={`${onMouseDown ? 'cursor-move ' : ''}shrink-0 flex items-center justify-between gap-2 rounded-t-lg border border-[#2c5488] bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] px-2 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,.55)]`}
  >
    <div className="flex items-center gap-1.5 min-w-0">
      <span className="shrink-0 text-white drop-shadow-[0_1px_0_#173a66]">{icon}</span>
      <h2 className="text-[13px] font-black text-white tracking-wide truncate [text-shadow:0_1px_0_#173a66,0_0_3px_#173a66]">{title}</h2>
      {children}
    </div>
    <button
      type="button"
      onClick={onClose}
      aria-label={`${title} 닫기`}
      title="닫기"
      className="shrink-0 w-7 h-6 flex items-center justify-center rounded-md border border-[#7a2417] bg-gradient-to-b from-[#ff9a7d] to-[#d9432a] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.55)] active:translate-y-px cursor-pointer"
    >
      <X size={14} className="stroke-[4]" />
    </button>
  </div>
);

/** 제목줄 옆의 작은 흰 표시 (개수, 레벨 등) */
export const GameBadge: React.FC<{ children: React.ReactNode; warn?: boolean }> = ({ children, warn }) => (
  <span className={`shrink-0 rounded-full border px-1.5 text-[10px] font-black font-mono ${warn ? 'bg-[#ffd9d4] text-[#b4231a] border-[#b4231a] animate-pulse' : 'bg-white/90 text-[#2c4a73] border-[#2c5488]'}`}>
    {children}
  </span>
);

export type GamePanel = 'stats' | 'equip' | 'inventory' | 'companion';

const PANELS = [
  { key: 'stats', label: '스탯', Icon: BarChart2 },
  { key: 'equip', label: '장비창', Icon: Shield },
  { key: 'inventory', label: '가방', Icon: Backpack },
  { key: 'companion', label: '동료', Icon: User },
] as const;

export const GameNav: React.FC<{ active: GamePanel; onChange: (panel: GamePanel) => void }> = ({ active, onChange }) => (
  <div className="shrink-0 flex items-center gap-1 overflow-x-auto no-scrollbar px-1.5 py-1.5">
    {PANELS.map(({ key, label, Icon }) => (
      <button
        key={key}
        type="button"
        onClick={() => onChange(key)}
        className={`flex-1 shrink-0 flex items-center justify-center gap-1 rounded-md border px-2 py-1 text-[11px] font-black shadow-[inset_0_1px_0_rgba(255,255,255,.7),0_1px_0_rgba(0,0,0,.2)] active:translate-y-px cursor-pointer ${
          active === key
            ? 'border-[#a4560c] bg-gradient-to-b from-[#ffd27a] to-[#f08c1d] text-[#4a2400]'
            : 'border-[#8796ab] bg-gradient-to-b from-white to-[#cdd5e0] text-[#3d4b61] hover:brightness-105'
        }`}
      >
        <Icon size={11} />
        <span>{label}</span>
      </button>
    ))}
  </div>
);
