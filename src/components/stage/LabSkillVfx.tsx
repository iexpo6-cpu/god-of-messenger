/**
 * 스킬 연마 장면 위에 그 스킬의 전투 애니메이션을 반복해서 보여 준다.
 * 전투에서 쓰는 CombatVFXOverlay를 그대로 쓰므로 직접 만든 프레임 애니메이션도 똑같이 나온다.
 */
import React, { useEffect, useRef, useState } from 'react';
import { CombatVFXOverlay, CombatVFXData } from '../CombatVFX';
import { ClassTier, Skill } from '../../types';

/** 한 번 재생하는 시간 (전투와 같은 계산) */
const playTime = (skill: Skill): number => {
    const anim = skill.frameAnimation?.enabled ? skill.frameAnimation : undefined;
    const base = skill.tier === ClassTier.FINAL ? 1300 : skill.tier === ClassTier.LAST ? 1000 : 900;
    if (!anim?.frames?.length) return base;
    const count = anim.frames.length;
    const sum = anim.frames.reduce((acc: number, f: any) => {
        const raw = f.duration || 70;
        return acc + (count >= 36 && raw >= 50 ? 18 : count >= 16 && raw >= 65 ? 32 : raw);
    }, 0);
    const loops = anim.loopCount === 0 ? 1 : Math.min(3, anim.loopCount || 1);
    return Math.max(base, Math.round((sum * loops) / (anim.playbackSpeed || 1)) + 180);
};

const LabSkillVfx: React.FC<{ skill: Skill; shinryokuType?: string }> = ({ skill, shinryokuType }) => {
    const boxRef = useRef<HTMLDivElement>(null);
    const [round, setRound] = useState(0);
    const [box, setBox] = useState<{ w: number; h: number } | null>(null);
    const duration = playTime(skill);

    useEffect(() => {
        const el = boxRef.current;
        if (el) setBox({ w: el.clientWidth, h: el.clientHeight });
        const timer = window.setInterval(() => setRound(n => n + 1), duration + 150);
        return () => window.clearInterval(timer);
    }, [duration]);

    let vfx: CombatVFXData | null = null;
    if (box) {
        vfx = {
            id: `lab_vfx_${round}`,
            shinryokuType: (skill as any).shinryokuType || shinryokuType || '',
            tier: skill.tier,
            isAoe: false,
            skillName: skill.name,
            duration,
            vfxTheme: skill.vfxTheme,
            vfxColor: skill.vfxColor,
            vfxShape: skill.vfxShape,
            vfxScale: (skill as any).vfxScale,
            frameAnimation: skill.frameAnimation?.enabled ? skill.frameAnimation : undefined,
            targetScreenPos: { x: box.w / 2, y: box.h * 0.62 },
            vfxPixelSize: Math.round(Math.min(box.h * 0.85, box.w * 0.7))
        };
    }

    return (
        <div ref={boxRef} className="absolute inset-0 pointer-events-none">
            {vfx && <CombatVFXOverlay key={round} vfx={vfx} />}
        </div>
    );
};

export default LabSkillVfx;
