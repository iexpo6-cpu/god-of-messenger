import React from 'react';
import { createPortal } from 'react-dom';
import { X, AlertTriangle, DollarSign, Trash2 } from 'lucide-react';

interface Props {
  isOpen: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
  onClose: () => void;
  type: 'sell' | 'discard';
  isAlert?: boolean;
}

const ConfirmModal: React.FC<Props> = ({ isOpen, title, message, onConfirm, onClose, type, isAlert = false }) => {
  if (!isOpen) return null;

  const isSell = type === 'sell';
  const theme = isSell 
    ? { color: 'text-blue-700', border: 'border-blue-600', bg: 'bg-blue-100', icon: DollarSign }
    : { color: 'text-red-700', border: 'border-red-600', bg: 'bg-red-100', icon: Trash2 };

  const Icon = theme.icon;

  return createPortal(
    <div className="game-overlay fixed inset-0 z-[1000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 font-sans animate-in fade-in duration-200">
      <div className={`border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] bg-[#cfd9e6]  w-full max-w-sm rounded-xl  overflow-hidden`}>
        <div className={`bg-gradient-to-b from-[#8fc2f2] via-[#4d8bd3] to-[#2f66a8] border-b border-[#2c5488] shadow-[inset_0_1px_0_rgba(255,255,255,.55)] p-4  flex justify-between items-center`}>
          <h3 className="font-bold flex items-center text-white [text-shadow:0_1px_0_#173a66]">
            <Icon size={18} className="mr-2"/> {title}
          </h3>
          <button onClick={onClose} className="shrink-0 w-7 h-6 flex items-center justify-center rounded-md border border-[#7a2417] bg-gradient-to-b from-[#ff9a7d] to-[#d9432a] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.55)] cursor-pointer">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 text-center">
          <AlertTriangle size={48} className={`mx-auto mb-4 ${theme.color}`} />
          <p className="text-[#2b3648] text-sm leading-relaxed">{message}</p>
        </div>

        <div className="p-4 border-t flex gap-3 bg-[#eef1f6]">
          {!isAlert && (
            <button onClick={onClose} className="flex-1 py-3 bg-[#e3e8ef] text-[#3d4b61] rounded-lg font-bold transition-colors">취소</button>
          )}
          <button 
            onClick={() => { onConfirm(); onClose(); }} 
            className={`flex-1 py-3 rounded-lg font-bold shadow-lg transition-all text-white ${isSell ? 'bg-blue-700 hover:bg-blue-600' : 'bg-red-700 hover:bg-red-600'}`}
          >
            확인
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ConfirmModal;
