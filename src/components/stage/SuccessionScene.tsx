/**
 * 가문 승계 장면. 'farewell'은 달빛 언덕에서 선대를 배웅하는 장면(후계자를 고르기 전),
 * 'crowning'은 원로가 가문의 인장을 새 가주에게 건네는 즉위식이다.
 * 누르면 다음 대사로, '건너뛰기'나 Esc는 장면 전체를 넘긴다.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Character } from '../../types';
import { SpriteDirection, resolveEntityRpgSprite } from '../../services/rpgSpriteManifest';
import { clamp01, drawGlow, drawStageBackdrop, drawStagePerson, drawStageText, easeOut, getStageArt, STAGE_FONT, useStageLoop } from '../../utils/stageCanvasKit';

interface Props {
    mode: 'farewell' | 'crowning';
    /** 'farewell'은 선대(고인), 'crowning'은 승계를 마친 새 가주 */
    character: Character;
    predecessorName: string;
    predecessor?: Character;
    skillName?: string;
    onFinish: () => void;
}

interface Beat { speaker?: string; text: string }

const BEAT_MS = 2800;
/** 곁에 서는 가족·동료 자리 (가운데 기준): [x, y, 바라보는 쪽] */
const SPOTS: Array<[number, number, SpriteDirection]> = [
    [-205, 556, 'right'], [205, 556, 'left'], [-285, 596, 'right'], [285, 596, 'left'], [-130, 520, 'right'], [130, 520, 'left']
];

const spriteOf = (who: any, at: any) => resolveEntityRpgSprite(who, at?.region, at?.nation).url;

const SuccessionScene: React.FC<Props> = ({ mode, character, predecessorName, predecessor, skillName, onFinish }) => {
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const startRef = useRef(0);
    const doneRef = useRef(false);
    const finishRef = useRef(onFinish);
    finishRef.current = onFinish;
    const [beat, setBeat] = useState(0);
    const beatStartRef = useRef(0);

    // 장면 중에 캐릭터 정보가 바뀌어도 처음 모습 그대로 이어 간다
    const [scene] = useState(() => {
        const loc = character.currentLocation;
        const family = (character.companions || []).filter(c => c && !(c as any).isDead && !(c as any).isMonster).slice(0, SPOTS.length);
        const beats: Beat[] = mode === 'farewell'
            ? [
                { text: `${predecessorName}의 긴 여정이 여기서 멈춘다.` },
                family.length
                    ? { speaker: family[0].name, text: '…편히 쉬세요. 남은 일은 저희가 잇겠습니다.' }
                    : { text: '곁을 지키는 이는 아무도 없다. 바람만이 언덕을 스친다.' },
                { text: '한 줄기 빛이 밤하늘로 떠오른다.' }
            ]
            : [
                { text: `전대 가주 ${predecessorName}의 장례가 끝난 이튿날, 가문의 사당에 향이 피어오른다.` },
                { speaker: '가문의 원로', text: `${predecessorName} 님의 뜻에 따라, 오늘부터 ${character.name} 님을 이 가문의 주인으로 모십니다.` },
                { text: '선대가 쓰던 가문의 인장이 새 주인의 손에 놓인다.' },
                ...(skillName ? [{ text: `대대로 내려온 가문의 비기 [${skillName}] — 피를 타고 이어진다.` }] : []),
                { speaker: character.name, text: '선대께서 지켜 온 이름, 이제 제가 짊어지겠습니다.' },
                { text: `새 가주 ${character.name} 즉위.` }
            ];
        return {
            beats,
            sealBeat: 2,
            skillBeat: skillName ? 3 : -1,
            heroUrl: spriteOf(mode === 'farewell' ? predecessor || character : character, loc),
            elderUrl: spriteOf({ name: '가문의 원로', gender: 'male', age: '70세', race: '인간' }, loc),
            family: family.map(c => ({ name: c.name, url: spriteOf(c, loc) }))
        };
    });

    const end = useCallback(() => {
        if (doneRef.current) return;
        doneRef.current = true;
        finishRef.current();
    }, []);
    const next = useCallback(() => {
        if (beat + 1 >= scene.beats.length) end();
        else setBeat(beat + 1);
    }, [beat, end, scene.beats.length]);

    useEffect(() => {
        beatStartRef.current = 0;
        const timer = window.setTimeout(next, BEAT_MS);
        const onKey = (e: KeyboardEvent) => {
            e.preventDefault();
            e.stopImmediatePropagation();
            if (e.repeat) return;
            if (e.key === 'Escape') end();
            else if (e.key === ' ' || e.key === 'Enter') next();
        };
        window.addEventListener('keydown', onKey, true);
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener('keydown', onKey, true);
        };
    }, [next, end]);

    useStageLoop(boxRef, canvasRef, (ctx, view, now) => {
        if (!startRef.current) startRef.current = now;
        if (!beatStartRef.current) beatStartRef.current = now;
        const t = now - startRef.current;
        const p = clamp01((now - beatStartRef.current) / 1400);
        const squeeze = Math.min(1, (view.hw - 45) / 325);
        const farewell = mode === 'farewell';

        drawStageBackdrop(ctx, view, farewell ? 'scene_moon_hill.webp' : 'scene_prophet_room.webp');
        ctx.fillStyle = farewell ? 'rgba(8, 12, 34, 0.38)' : 'rgba(30, 16, 4, 0.18)';
        ctx.fillRect(-view.hw, view.top, view.hw * 2, 720 - view.top);

        // 곁의 가족·동료: 처음에 양옆에서 걸어 들어온다
        const arrive = easeOut(clamp01(t / 1500));
        const people = scene.family.map((c, i) => {
            const [sx, y, dir] = SPOTS[i];
            const x = sx * squeeze + (1 - arrive) * Math.sign(sx) * 160;
            return { y, paint: () => drawStagePerson(ctx, c.url, x, y, dir, arrive < 1, now, { size: 140, alpha: arrive }) };
        });

        if (farewell) {
            // 선대는 언덕 가운데 누워 있고, 마지막에 빛이 되어 떠오른다
            const rise = beat >= 2 ? easeOut(clamp01((now - beatStartRef.current) / 2400)) : 0;
            people.push({
                y: 580,
                paint: () => {
                    drawGlow(ctx, 0, 552, 190, now, 0.7);
                    drawStagePerson(ctx, scene.heroUrl, 62, 558, 'down', false, now, { size: 150, rot: -Math.PI / 2, alpha: 1 - rise * 0.75, noShadow: true });
                }
            });
            people.sort((a, b) => a.y - b.y).forEach(i => i.paint());
            if (beat >= 2) {
                const y = 508 - rise * 370;
                drawGlow(ctx, 0, y, 120 + rise * 80, now, 2.2);
                for (let i = 0; i < 16; i++) {
                    const q = (t / 1600 + i / 16) % 1;
                    drawGlow(ctx, Math.sin(i * 2.4 + t / 700) * 46, y + q * 160, 9, now, 2 * (1 - q), '220, 235, 255');
                }
            }
        } else {
            const seal = scene.sealBeat;
            const elderX = -88 * squeeze;
            const heroX = 88 * squeeze;
            const step = easeOut(clamp01(t / 2200));
            people.push({ y: 572, paint: () => drawStagePerson(ctx, scene.elderUrl, elderX, 572, 'right', false, now, { size: 152 }) });
            people.push({
                y: 574,
                // 새 가주는 아래쪽에서 걸어 올라와 원로와 마주 선다
                paint: () => drawStagePerson(ctx, scene.heroUrl, heroX, 574 + (1 - step) * 90, step < 1 ? 'up' : 'left', step < 1, now, { size: 162 })
            });
            if (beat >= seal) drawGlow(ctx, heroX, 488, 170, now, 1.3);
            people.sort((a, b) => a.y - b.y).forEach(i => i.paint());

            // 인장: 원로의 손에서 새 가주에게 포물선으로 건너간다
            const move = beat > seal ? 1 : beat === seal ? easeOut(p) : 0;
            if (beat >= 1) {
                const sx = elderX + 30 + (heroX - elderX - 30) * move;
                const sy = 496 - Math.sin(move * Math.PI) * 90 - move * 80;
                drawGlow(ctx, sx, sy, 55, now, 1.6, '255, 214, 110');
                ctx.save();
                ctx.font = `30px ${STAGE_FONT}`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('👑', sx, sy);
                ctx.restore();
            }
            if (scene.skillBeat >= 0 && beat >= scene.skillBeat) {
                for (let i = 0; i < 10; i++) {
                    const a = t / 500 + (i / 10) * Math.PI * 2;
                    drawGlow(ctx, heroX + Math.cos(a) * 68, 493 + Math.sin(a) * 26 - ((t / 14 + i * 11) % 60), 16, now, 2.4, '150, 190, 255');
                }
            }
            if (beat === scene.beats.length - 1) {
                for (let i = 0; i < 40; i++) {
                    const q = (t / 2600 + i * 0.137) % 1;
                    ctx.fillStyle = ['#ffd766', '#fff3d6', '#f29ab2'][i % 3];
                    ctx.fillRect(((i * 97) % 100 / 50 - 1) * view.hw + Math.sin(t / 300 + i) * 14, view.top + q * (660 - view.top), 7, 11);
                }
            }
        }

        scene.family.forEach((c, i) => drawStageText(ctx, SPOTS[i][0] * squeeze, SPOTS[i][1] + 24, c.name, { size: 15 }));
        drawStageText(ctx, 0, view.top + 54, farewell ? '배웅' : '가문 승계', { size: 34, color: '#ffe9c4' });
        const portrait = getStageArt(character.visualUrl || '');
        if (!farewell && portrait && beat === scene.beats.length - 1) {
            ctx.save();
            ctx.globalAlpha = p;
            ctx.beginPath();
            ctx.roundRect(-65, view.top + 84, 130, 130, 16);
            ctx.clip();
            ctx.drawImage(portrait, -65, view.top + 84, 130, (130 * portrait.height) / portrait.width);
            ctx.restore();
        }
    });

    const line = scene.beats[beat];
    return (
        <div className="fixed inset-0 z-[1001] bg-black select-none cursor-pointer animate-in fade-in duration-700" onClick={next} role="dialog" aria-label={mode === 'farewell' ? '선대 배웅' : '가문 승계식'}>
            <div ref={boxRef} className="absolute inset-x-0 top-0 bottom-32 sm:bottom-0">
                <canvas ref={canvasRef} className="block w-full h-full" />
            </div>
            <button
                type="button"
                onClick={e => { e.stopPropagation(); end(); }}
                className="absolute top-3 right-3 px-3 py-1.5 rounded-lg bg-black/60 border border-white/25 text-xs font-bold text-white/85"
            >
                건너뛰기
            </button>
            <div className="absolute bottom-3 inset-x-3 mx-auto max-w-2xl rounded-2xl bg-black/75 border border-amber-500/40 px-5 py-3 text-center pointer-events-none">
                {line.speaker && <div className="text-xs font-black text-amber-400 mb-1">{line.speaker}</div>}
                <div className="text-sm sm:text-base font-bold text-white leading-relaxed">{line.text}</div>
                <div className="text-[10px] text-white/50 mt-1">누르면 다음으로</div>
            </div>
        </div>
    );
};

export default SuccessionScene;
