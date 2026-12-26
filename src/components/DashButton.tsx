import React from 'react';
import { triggerDash } from '../services/canvasDash';

/** D패드가 없는 (눌러서 이동하는) 캔버스용 돌진 버튼. D패드 자리와 같은 왼쪽 아래에 둔다. */
export const DashButton: React.FC = () => (
    <button
        type="button"
        aria-label="돌진"
        onPointerDown={e => { e.preventDefault(); e.stopPropagation(); triggerDash(); }}
        onClick={e => e.stopPropagation()}
        style={{ touchAction: 'none' }}
        className="absolute bottom-4 left-4 z-20 w-16 h-16 rounded-2xl bg-rose-600/90 active:bg-rose-500 active:scale-95 border border-rose-300 text-white text-sm font-black shadow-lg select-none"
    >
        돌진
    </button>
);
