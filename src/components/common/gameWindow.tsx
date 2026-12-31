/**
 * 가방·스탯·장비·동료 창이 같이 쓰는 창 모양 (어두운 금속판, 금색 제목)
 */
import React from 'react';
import { X, BarChart2, Shield, Backpack, User } from 'lucide-react';
import { Bg3MetalStyle } from '../bg3/Bg3Hud';

export const GAME_WINDOW = 'flex flex-col overflow-hidden pointer-events-auto select-none relative metal-panel text-slate-200';

/** 가운데 뜨는 모달용 틀·제목줄·본문·닫기 버튼 */
export const GAME_PANEL = 'metal-panel text-slate-200';
export const GAME_HEAD = 'border-b border-[#c9973f]/70 bg-black/30 text-[#f3c969]';
export const GAME_BODY = '';
export const GAME_CLOSE = 'shrink-0 w-7 h-6 flex items-center justify-center text-slate-300 hover:text-white active:translate-y-px cursor-pointer';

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
    className={`${onMouseDown ? 'cursor-move ' : ''}shrink-0 flex items-center justify-between gap-2 border-b border-[#c9973f]/70 bg-black/30 px-2 py-1.5`}
  >
    <div className="flex items-center gap-1.5 min-w-0">
      <span className="shrink-0 text-[#f3c969]">{icon}</span>
      <h2 className="text-[13px] font-black text-[#f3c969] tracking-wide truncate">{title}</h2>
      {children}
    </div>
    <button
      type="button"
      onClick={onClose}
      aria-label={`${title} 닫기`}
      title="닫기"
      className="shrink-0 w-7 h-6 flex items-center justify-center text-slate-300 hover:text-white active:translate-y-px cursor-pointer"
    >
      <X size={14} className="stroke-[3]" />
    </button>
  </div>
);

/** 제목줄 옆의 작은 흰 표시 (개수, 레벨 등) */
export const GameBadge: React.FC<{ children: React.ReactNode; warn?: boolean }> = ({ children, warn }) => (
  <span className={`shrink-0 rounded-full border px-1.5 text-[10px] font-black font-mono ${warn ? 'bg-rose-950/80 text-rose-300 border-rose-500 animate-pulse' : 'bg-black/60 text-amber-200 border-[#6b5229]'}`}>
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
    <Bg3MetalStyle />
    {PANELS.map(({ key, label, Icon }) => (
      <button
        key={key}
        type="button"
        onClick={() => onChange(key)}
        data-on={active === key}
        className="bg3m bg3m-sm flex-1 shrink-0 flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-black cursor-pointer"
      >
        <Icon size={11} />
        <span>{label}</span>
      </button>
    ))}
  </div>
);
