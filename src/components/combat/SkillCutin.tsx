import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { isLowSpec } from '../../services/perfMode';

interface SkillCutinProps {
    url: string;
    skillName: string;
    attackerName?: string;
    /** 기술 등급 (예: 초월오의) */
    rank: string;
    /** 파이널·인연 기술은 금빛으로 더 크게 */
    grand: boolean;
    /** 적이 쓰는 기술은 왼쪽에서, 붉은 선으로 들어온다 */
    foe?: boolean;
    seconds: number;
    theme: { primary: string; accent: string; glow: string; icon: React.ElementType };
}

/** 들어옴 → 머묾 → 베이듯 닫힘. 전체 길이에 대한 비율 */
const T = [0, 0.12, 0.84, 1];

/**
 * 큰 기술을 쓸 때 나오는 컷신. 집중선과 기울어진 화면 위로 인물이 튀어나오고,
 * 기술 이름이 한 글자씩 내리꽂힌 뒤 한 줄기 빛으로 베이며 닫힌다.
 */
const SkillCutin: React.FC<SkillCutinProps> = ({ url, skillName, attackerName, rank, grand, foe, seconds, theme }) => {
    const low = isLowSpec();
    const line = foe ? '#fb7185' : grand ? '#fcd34d' : theme.accent;
    const side = foe ? -1 : 1;
    const Icon = theme.icon;
    /** 가로로 긴 그림은 틀을 넓혀 덜 잘리게 한다 */
    const [wide, setWide] = useState(false);
    const tr = { duration: seconds, times: T, ease: 'easeOut' as const };
    const letters = [...skillName];
    const nameSize = letters.length > 9 ? 'clamp(22px, 5vw, 50px)' : letters.length > 6 ? 'clamp(26px, 6.2vw, 62px)' : 'clamp(32px, 7.6vw, 78px)';

    const embers = useMemo(() => Array.from({ length: low ? 6 : 18 }, (_, i) => ({
        left: Math.random() * 100,
        size: 2 + Math.random() * 5,
        drift: (Math.random() - 0.5) * 120,
        delay: (i / 18) * seconds * 0.5
    })), [low, seconds]);

    // 가운데를 비운 집중선. 들쭉날쭉한 간격이어야 손으로 그린 느낌이 난다
    const burst = useMemo(() => {
        const stops: string[] = [];
        for (let a = 0; a < 360;) {
            const gap = 3 + Math.random() * 6, w = 0.4 + Math.random() * 1.5;
            stops.push(`transparent ${a}deg ${a + gap}deg`, `${line} ${a + gap}deg ${a + gap + w}deg`);
            a += gap + w;
        }
        return `conic-gradient(from 0deg at ${foe ? 32 : 68}% 50%, ${stops.join(',')})`;
    }, [line, foe]);

    const slant = foe ? 'polygon(0 0, 100% 16%, 100% 100%, 0 84%)' : 'polygon(0 16%, 100% 0, 100% 84%, 0 100%)';
    const shut = foe ? 'polygon(0 41%, 100% 58%, 100% 59%, 0 42%)' : 'polygon(0 58%, 100% 41%, 100% 42%, 0 59%)';
    // 인물 그림의 비스듬한 틀. 네모난 배경이 있는 초상화도 화면에 자연스럽게 앉는다
    const frame = foe ? 'polygon(0 0, 100% 0, 78% 100%, 0 100%)' : 'polygon(22% 0, 100% 0, 100% 100%, 0 100%)';

    return (
        <div className="absolute inset-0 z-40 pointer-events-none overflow-hidden" data-skill-cutin>
            <motion.div className="absolute inset-0 bg-[#02040c]" initial={{ opacity: 0 }} animate={{ opacity: [0, 0.78, 0.78, 0] }} transition={tr} />

            {/* 기울어진 화면 */}
            <motion.div
                className="absolute inset-x-0 top-1/2 h-[62%] min-h-[230px] max-h-[560px]"
                style={{ translateY: '-50%', filter: low ? undefined : `drop-shadow(0 0 26px ${theme.glow})` }}
                initial={{ opacity: 1 }}
                animate={{ opacity: [1, 1, 1, 0] }}
                transition={tr}
            >
                <motion.div
                    className="absolute inset-0 overflow-hidden"
                    initial={{ clipPath: shut }}
                    animate={{ clipPath: [shut, slant, slant, shut] }}
                    transition={tr}
                    style={{ background: line }}
                >
                    <div className="absolute inset-0 overflow-hidden" style={{ clipPath: 'inset(3px 0)' }}>
                        <div className="absolute inset-0" style={{ background: `linear-gradient(${foe ? 270 : 90}deg, #050816 0%, #0a1024 34%, ${theme.primary} 130%)` }} />
                        {/* 그림을 크게 흐려 깔아 색과 분위기를 잇는다 */}
                        {!low && (
                            <motion.img
                                src={url}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="absolute inset-0 w-full h-full object-cover opacity-30"
                                style={{ filter: 'blur(22px) saturate(1.6) brightness(.6)' }}
                                initial={{ scale: 1.5, x: side * 60 }}
                                animate={{ scale: 1.25, x: side * -60 }}
                                transition={{ duration: seconds, ease: 'linear' }}
                            />
                        )}
                        <motion.div
                            className="absolute inset-[-30%] opacity-45"
                            style={{ background: burst, WebkitMaskImage: `radial-gradient(circle at ${foe ? 32 : 68}% 50%, transparent 16%, #000 62%)`, maskImage: `radial-gradient(circle at ${foe ? 32 : 68}% 50%, transparent 16%, #000 62%)` }}
                            initial={{ scale: 1.35 }}
                            animate={{ scale: 1 }}
                            transition={{ duration: seconds, ease: 'easeOut' }}
                        />
                        {/* 속성 문양 */}
                        <motion.div
                            className={`absolute top-1/2 ${foe ? 'right-[8%]' : 'left-[8%]'}`}
                            style={{ translateY: '-50%', color: line }}
                            initial={{ rotate: side * -30, scale: 0.7, opacity: 0 }}
                            animate={{ rotate: side * 8, scale: 1.1, opacity: 0.16 }}
                            transition={{ duration: seconds, ease: 'easeOut' }}
                        >
                            <Icon size={300} strokeWidth={1} />
                        </motion.div>
                        <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(2,4,12,.45), transparent 28% 72%, rgba(2,4,12,.6))' }} />
                    </div>
                </motion.div>
            </motion.div>

            {/* 인물: 기울어진 화면보다 위아래로 크게 튀어나온다 */}
            <motion.div
                className={`absolute inset-y-[9%] ${foe ? 'left-0' : 'right-0'} ${wide ? 'w-[92%] sm:w-[66%]' : 'w-[80%] sm:w-[46%]'}`}
                style={{ filter: low ? undefined : `drop-shadow(0 0 22px ${theme.glow})` }}
                initial={{ x: `${side * 70}%`, opacity: 0 }}
                animate={{ x: [`${side * 70}%`, '0%', '0%', `${side * 45}%`], opacity: [0, 1, 1, 0] }}
                transition={tr}
            >
                <div className="absolute inset-0" style={{ clipPath: frame, background: line }}>
                    <div className={`absolute inset-y-0 ${foe ? 'left-0 right-[5px]' : 'right-0 left-[5px]'} overflow-hidden bg-[#0a1024]`} style={{ clipPath: frame }}>
                        <motion.img
                            src={url}
                            alt={skillName}
                            referrerPolicy="no-referrer"
                            onLoad={e => setWide(e.currentTarget.naturalWidth > e.currentTarget.naturalHeight * 1.15)}
                            className="absolute inset-0 w-full h-full object-cover object-[50%_18%]"
                            initial={{ scale: 1.22, x: side * 14 }}
                            animate={{ scale: 1.04, x: side * -10 }}
                            transition={{ duration: seconds, ease: 'easeOut' }}
                        />
                        {/* 기술 색을 입혀 배경이 밝은 초상화도 장면에 섞인다 */}
                        <div className="absolute inset-0 mix-blend-multiply" style={{ background: `linear-gradient(${foe ? 270 : 90}deg, ${theme.primary} 0%, transparent 55%)` }} />
                        <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(2,4,12,.25), transparent 25% 62%, rgba(2,4,12,.75))' }} />
                    </div>
                </div>
            </motion.div>

            {/* 불티 */}
            {embers.map((e, i) => (
                <motion.span
                    key={i}
                    className="absolute rounded-full"
                    style={{ left: `${e.left}%`, bottom: '16%', width: e.size, height: e.size, background: line, boxShadow: `0 0 ${e.size * 2}px ${theme.glow}` }}
                    initial={{ y: 0, x: 0, opacity: 0 }}
                    animate={{ y: -320, x: e.drift, opacity: [0, 1, 0] }}
                    transition={{ duration: seconds * 0.6, delay: e.delay, ease: 'easeOut' }}
                />
            ))}

            {/* 이름과 기술명 */}
            <motion.div
                className={`absolute top-[71%] sm:top-1/2 ${foe ? `left-[5%] right-[5%] ${wide ? 'sm:left-[52%]' : 'sm:left-[45%]'} sm:right-[3%] items-start text-left` : `left-[5%] right-[5%] sm:left-[3%] ${wide ? 'sm:right-[52%]' : 'sm:right-[45%]'} items-end text-right`} flex flex-col`}
                style={{ translateY: '-50%' }}
                initial={{ opacity: 1 }}
                animate={{ opacity: [1, 1, 1, 0], x: [0, 0, side * 10, side * -60] }}
                transition={tr}
            >
                <motion.div
                    className="flex items-center gap-2 text-xs sm:text-base font-black text-white tracking-wide"
                    style={{ textShadow: '0 2px 6px #000' }}
                    initial={{ x: side * -40, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ delay: seconds * 0.08, duration: 0.18 }}
                >
                    {attackerName && <span className="truncate max-w-[34vw]">{attackerName}</span>}
                    <span className="shrink-0 text-[10px] sm:text-xs px-1.5 py-px border" style={{ color: line, borderColor: line, background: 'rgba(2,4,12,.6)' }}>{rank}</span>
                </motion.div>
                <h2 className="font-black italic leading-[1.08] break-keep py-1" style={{ fontSize: nameSize }} aria-label={skillName}>
                    {letters.map((ch, i) => (
                        <motion.span
                            key={i}
                            aria-hidden
                            className="inline-block whitespace-pre"
                            style={{ color: '#fff', WebkitTextStroke: '1px rgba(2,4,12,.55)', textShadow: `0 3px 0 rgba(2,4,12,.85), 0 0 22px ${theme.glow}, 0 0 5px ${line}` }}
                            initial={{ scale: 2.6, opacity: 0, y: -18 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            transition={{ delay: seconds * 0.12 + i * Math.min(0.045, 0.32 / letters.length), duration: 0.16, ease: 'easeIn' }}
                        >
                            {ch}
                        </motion.span>
                    ))}
                </h2>
                <motion.div
                    className={`h-[3px] w-full ${foe ? 'origin-left' : 'origin-right'}`}
                    style={{ background: `linear-gradient(${foe ? 90 : 270}deg, ${line}, transparent)`, boxShadow: `0 0 10px ${theme.glow}` }}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ delay: seconds * 0.3, duration: 0.25, ease: 'easeOut' }}
                />
            </motion.div>

            {/* 닫히는 순간 화면을 가르는 빛 */}
            <motion.div
                className="absolute left-[-10%] w-[120%] top-1/2 h-[5px]"
                style={{ rotate: side * -6, background: `linear-gradient(90deg, transparent, ${line} 20%, #fff 50%, ${line} 80%, transparent)`, boxShadow: `0 0 26px 6px ${theme.glow}` }}
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: [0, 0, 1, 1], opacity: [0, 0, 1, 0] }}
                transition={{ duration: seconds, times: [0, 0.78, 0.86, 1], ease: 'easeOut' }}
            />
            <motion.div className="absolute inset-0 bg-white" initial={{ opacity: grand ? 0.6 : 0.38 }} animate={{ opacity: 0 }} transition={{ duration: 0.2, ease: 'easeOut' }} />
            {grand && !low && (
                <motion.div
                    className="absolute inset-0"
                    style={{ boxShadow: `inset 0 0 120px 20px ${line}66` }}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0, 1, 0.5, 0] }}
                    transition={tr}
                />
            )}
        </div>
    );
};

export default SkillCutin;
