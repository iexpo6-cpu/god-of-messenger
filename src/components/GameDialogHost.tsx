import React, { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import ReactDOM from 'react-dom/client';
import { closeGameDialog, gameAlert, getGameDialog, subscribeGameDialog } from '../services/gameDialog';

// 창이 뜨자마자 누르고 있던 키·연타로 닫히지 않도록 잠깐 입력을 받지 않는다
const INPUT_GRACE_MS = 250;

const GameDialogHost: React.FC = () => {
  const dialog = useSyncExternalStore(subscribeGameDialog, getGameDialog);
  const okRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const openedAt = useRef(0);

  const answer = (ok: boolean) => {
    if (performance.now() - openedAt.current < INPUT_GRACE_MS) return;
    closeGameDialog(ok);
  };

  useLayoutEffect(() => {
    if (!dialog) return;
    openedAt.current = performance.now();
    // 확인창은 실수로 진행되지 않도록 취소에 먼저 초점을 둔다
    (dialog.kind === 'confirm' ? cancelRef : okRef).current?.focus();
  }, [dialog?.id]);

  // 창이 떠 있는 동안 키 입력이 뒤쪽 게임(이동·전투 단축키)에 가지 않게 먼저 가로챈다
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!getGameDialog()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (e.key === 'Escape') answer(false);
      else if (e.key === 'Enter' || e.key === ' ') (document.activeElement === cancelRef.current ? answer(false) : answer(true));
      else if (['Tab', 'ArrowLeft', 'ArrowRight'].includes(e.key) && cancelRef.current) {
        (document.activeElement === cancelRef.current ? okRef : cancelRef).current?.focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  if (!dialog) return null;
  const isConfirm = dialog.kind === 'confirm';

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black/70 p-4" style={{ zIndex: 2147483000 }}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-describedby="game-dialog-message"
        className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] w-full max-w-sm rounded-2xl border-2  bg-[#cfd9e6] p-4 shadow-2xl shadow-black/60"
      >
        <div className="mb-2 text-[11px] font-black tracking-[0.3em] text-amber-700">{isConfirm ? '확인' : '알림'}</div>
        <p id="game-dialog-message" className="max-h-[55vh] overflow-y-auto whitespace-pre-wrap break-keep text-sm leading-relaxed text-[#2b3648]">
          {dialog.message}
        </p>
        <div className="mt-4 flex gap-2">
          {isConfirm && (
            <button
              ref={cancelRef}
              type="button"
              onClick={() => answer(false)}
              className="flex-1 rounded-xl border border-[#c3cdda] bg-[#e3e8ef] py-2.5 text-sm font-bold text-[#3d4b61] outline-none hover:bg-[#e3e8ef] focus:ring-2 focus:ring-amber-300"
            >
              취소
            </button>
          )}
          <button
            ref={okRef}
            type="button"
            onClick={() => answer(true)}
            className="flex-1 rounded-xl bg-amber-500 py-2.5 text-sm font-black text-slate-950 outline-none hover:bg-amber-400 focus:ring-2 focus:ring-amber-100"
          >
            확인
          </button>
        </div>
      </div>
    </div>
  );
};

/** 게임 화면과 따로 띄워 두고, 기존 alert() 호출이 모두 이 창을 쓰게 한다. */
export const installGameDialog = () => {
  const host = document.createElement('div');
  document.body.appendChild(host);
  // 창을 누른 것이 뒤쪽의 '바깥을 누르면 닫기' 처리에 전달되지 않게 한다
  ['mousedown', 'mouseup', 'click', 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'wheel']
    .forEach(type => host.addEventListener(type, e => e.stopPropagation(), { passive: true }));
  // 전체 화면 중에는 그 안에 있어야 보인다
  document.addEventListener('fullscreenchange', () => (document.fullscreenElement ?? document.body).appendChild(host));
  ReactDOM.createRoot(host).render(<GameDialogHost />);
  window.alert = gameAlert;
};
