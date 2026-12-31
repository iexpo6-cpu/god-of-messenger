import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { SpriteDirection } from '../services/rpgSpriteManifest';
import { isBlinkUnlocked, isDashUnlocked, subscribeDashUnlock, triggerDash } from '../services/canvasDash';

export interface DpadVector {
    vx: number;
    vy: number;
    dir: SpriteDirection | null;
}

export type DpadSizePreset = 'small' | 'medium' | 'large';
export type DpadOpacityPreset = 'solid' | 'translucent';

interface UnifiedCanvasDpadProps {
    dpadDirRef?: React.MutableRefObject<SpriteDirection | null>;
    dpadVectorRef?: React.MutableRefObject<{ vx: number; vy: number }>;
    onInteract: () => void;
}

/** 모든 캔버스 공통 D패드 위치 — 캔버스별로 바꾸지 않습니다(겹치는 UI는 각 캔버스에서 D패드를 피해 배치). */
const DPAD_POSITION_CLASS = 'bottom-4 left-4';

const SIZE_CLASSES: Record<DpadSizePreset, string> = {
    small: 'w-28 h-28',
    medium: 'w-36 h-36 sm:w-40 sm:h-40',
    large: 'w-44 h-44 sm:w-48 sm:h-48',
};

const readDpadSettings = (): { visible: boolean; size: DpadSizePreset; opacity: DpadOpacityPreset } => {
    try {
        const visible = localStorage.getItem('shinryoku_show_dpad') !== 'false';
        const rawSize = localStorage.getItem('shinryoku_dpad_size');
        const size: DpadSizePreset = rawSize === 'small' || rawSize === 'large' ? rawSize : 'medium';
        const rawOp = localStorage.getItem('shinryoku_dpad_opacity');
        const opacity: DpadOpacityPreset = rawOp === 'translucent' ? 'translucent' : 'solid';
        return { visible, size, opacity };
    } catch {
        return { visible: true, size: 'medium', opacity: 'solid' };
    }
};

interface JoystickProps {
    /** 끄는 방향. 손을 떼면 (0, 0). 길이는 0 또는 1 */
    onVector: (vx: number, vy: number) => void;
    /** 가운데를 끌지 않고 톡 눌렀을 때 */
    onTap?: () => void;
    tapLabel?: string;
    className?: string;
    children?: React.ReactNode;
}

/** 가운데 동그라미를 끌어서 움직이는 조이스틱 */
export const Joystick: React.FC<JoystickProps> = ({ onVector, onTap, tapLabel, className = '', children }) => {
    const baseRef = useRef<HTMLDivElement>(null);
    const pointerRef = useRef<number | null>(null);
    const startRef = useRef({ x: 0, y: 0, t: 0, center: false, moved: false });
    const [knob, setKnob] = useState<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false });

    const update = (clientX: number, clientY: number) => {
        const el = baseRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const dx = clientX - (rect.left + rect.width / 2);
        const dy = clientY - (rect.top + rect.height / 2);
        const dist = Math.hypot(dx, dy);
        const reach = rect.width * 0.3;
        const k = dist > reach ? reach / dist : 1;
        setKnob({ x: dx * k, y: dy * k, active: true });
        if (Math.hypot(clientX - startRef.current.x, clientY - startRef.current.y) > rect.width * 0.1) startRef.current.moved = true;
        // 가운데를 막 누른 동안에는 움직이지 않는다(톡 누르기와 구분)
        if (dist < rect.width * 0.12) {
            onVector(0, 0);
            return;
        }
        // 거의 가로·세로로 끌면 곧게 간다
        let vx = dx / dist;
        let vy = dy / dist;
        if (Math.abs(vx) < 0.25) vx = 0;
        if (Math.abs(vy) < 0.25) vy = 0;
        const len = Math.hypot(vx, vy) || 1;
        onVector(vx / len, vy / len);
    };

    const end = (e: React.PointerEvent, tapped: boolean) => {
        if (e.pointerId !== pointerRef.current) return;
        pointerRef.current = null;
        setKnob({ x: 0, y: 0, active: false });
        onVector(0, 0);
        const st = startRef.current;
        if (tapped && st.center && !st.moved && Date.now() - st.t < 500) onTap?.();
    };

    return (
        <div
            ref={baseRef}
            onPointerDown={e => {
                if ((e.target as HTMLElement).closest('[data-joystick-button="true"]')) return;
                e.preventDefault();
                const rect = e.currentTarget.getBoundingClientRect();
                const fromCenter = Math.hypot(e.clientX - (rect.left + rect.width / 2), e.clientY - (rect.top + rect.height / 2));
                pointerRef.current = e.pointerId;
                startRef.current = { x: e.clientX, y: e.clientY, t: Date.now(), center: fromCenter < rect.width * 0.24, moved: false };
                try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                    // ignore
                }
                update(e.clientX, e.clientY);
            }}
            onPointerMove={e => { if (e.pointerId === pointerRef.current) update(e.clientX, e.clientY); }}
            onPointerUp={e => end(e, true)}
            onPointerCancel={e => end(e, false)}
            style={{ touchAction: 'none' }}
            className={`select-none cursor-pointer ${className}`}
        >
            <div className="absolute inset-0 rounded-full border-2 border-[#8a6a32] bg-[#0b1120]/55 shadow-[inset_0_0_0_3px_rgba(255,226,150,.18),0_6px_18px_rgba(0,0,0,.6)]" />
            {(['top-[6%] left-1/2 -translate-x-1/2', 'bottom-[6%] left-1/2 -translate-x-1/2 rotate-180', 'left-[6%] top-1/2 -translate-y-1/2 -rotate-90', 'right-[6%] top-1/2 -translate-y-1/2 rotate-90']).map(pos => (
                <span key={pos} className={`absolute ${pos} pointer-events-none w-0 h-0 border-x-[6px] border-x-transparent border-b-[8px] border-b-[#2c4a73]/80`} />
            ))}
            <div
                role={onTap ? 'button' : undefined}
                aria-label={tapLabel}
                className={`absolute left-[28%] top-[28%] w-[44%] h-[44%] rounded-full flex items-center justify-center border-2 border-[#c9973f] bg-gradient-to-b from-[#3a4560] via-[#1c2438] to-[#0b1120] text-white text-xs font-black shadow-[inset_0_2px_0_rgba(255,255,255,.55),0_4px_10px_rgba(0,0,0,.45)] [text-shadow:0_1px_0_#173a66] ${knob.active ? 'brightness-110' : 'transition-transform duration-150'}`}
                style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
            >
                {tapLabel}
            </div>
            {children}
        </div>
    );
};

export const UnifiedCanvasDpad: React.FC<UnifiedCanvasDpadProps> = ({
    dpadDirRef,
    dpadVectorRef,
    onInteract,
}) => {
    const [settings, setSettings] = useState(readDpadSettings);
    const canDash = useSyncExternalStore(subscribeDashUnlock, isDashUnlocked);
    const canBlink = useSyncExternalStore(subscribeDashUnlock, isBlinkUnlocked);

    useEffect(() => {
        const sync = () => setSettings(readDpadSettings());
        window.addEventListener('shinryoku-canvas-controls-change', sync);
        window.addEventListener('storage', sync);
        return () => {
            window.removeEventListener('shinryoku-canvas-controls-change', sync);
            window.removeEventListener('storage', sync);
            if (dpadVectorRef) dpadVectorRef.current = { vx: 0, vy: 0 };
            if (dpadDirRef) dpadDirRef.current = null;
        };
    }, [dpadDirRef, dpadVectorRef]);

    const applyVector = useCallback(
        (vx: number, vy: number) => {
            if (dpadVectorRef) {
                dpadVectorRef.current = { vx, vy };
            }
            if (dpadDirRef) {
                if (vx === 0 && vy === 0) {
                    dpadDirRef.current = null;
                } else if (Math.abs(vx) > Math.abs(vy)) {
                    dpadDirRef.current = vx < 0 ? 'left' : 'right';
                } else {
                    dpadDirRef.current = vy < 0 ? 'up' : 'down';
                }
            }
        },
        [dpadDirRef, dpadVectorRef]
    );

    if (!settings.visible) return null;

    const opacityClass = settings.opacity === 'translucent' ? 'opacity-60' : 'opacity-95';

    return (
        <Joystick
            onVector={applyVector}
            onTap={onInteract}
            tapLabel="확인"
            className={`absolute z-20 ${SIZE_CLASSES[settings.size]} ${opacityClass} ${DPAD_POSITION_CLASS}`}
        >
            {/* 조이스틱을 끈 채 다른 손가락으로 눌러도 되도록 click 이 아니라 pointerdown 에서 발동 */}
            {canDash && <button
                type="button"
                data-joystick-button="true"
                aria-label={canBlink ? '순간이동' : '돌진'}
                onPointerDown={e => { e.preventDefault(); e.stopPropagation(); triggerDash(); }}
                className={`${canBlink ? 'bg-sky-600 active:bg-sky-500 border-sky-200' : 'bg-rose-600 active:bg-rose-500 border-rose-200'} absolute -top-1 -right-1 w-[30%] h-[30%] rounded-full border-2 active:scale-95 flex items-center justify-center text-center leading-tight text-white text-[11px] font-black shadow-lg cursor-pointer`}
            >
                {canBlink ? <span>순간<br />이동</span> : '돌진'}
            </button>}
        </Joystick>
    );
};

export default UnifiedCanvasDpad;
