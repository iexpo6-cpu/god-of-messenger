/** 커스텀 개조실의 오라 탭: 인물별로 오라 모양·색을 바꾸거나 끈다 */
import React, { useRef, useState } from 'react';
import { Character, Companion } from '../types';
import { AURA_LIST, AuraStyle, classRank, drawAura, getAuraImage, isAuraDisabled } from '../services/auraService';
import { resolveEntityRpgSprite } from '../services/rpgSpriteManifest';
import { drawStagePerson, useStageLoop } from '../utils/stageCanvasKit';

interface Props {
    character: Character;
    onUpdateCharacter: (newChar: Character, log?: string) => void;
}

const COLORS = ['#ff3b3b', '#ff9d2e', '#ffe14d', '#4dff88', '#3fe0ff', '#3f7bff', '#b14dff', '#ff5fc8', '#ffffff'];

const AuraLabPanel: React.FC<Props> = ({ character, onUpdateCharacter }) => {
    const [targetId, setTargetId] = useState('player');
    const boxRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const people: Array<{ id: string; entity: any }> = [
        { id: 'player', entity: character },
        ...[...(character.companions || []), ...(character.inactiveCompanions || [])]
            .filter(c => !(c as any).isMonster && !(c as any).monsterData)
            .map(c => ({ id: c.id, entity: c }))
    ];
    const target = (people.find(p => p.id === targetId) || people[0]).entity;
    const rank = classRank(target.classTier);
    const style: AuraStyle = target.auraStyle || {};
    const art = AURA_LIST.find(a => a.id === style.art && a.rank <= rank)?.id || AURA_LIST[Math.max(0, rank - 1)].id;
    const sprite = resolveEntityRpgSprite(target, character.currentLocation?.region, character.currentLocation?.nation).url;

    useStageLoop(boxRef, canvasRef, (ctx, view, now) => {
        ctx.fillStyle = '#090b16';
        ctx.fillRect(-view.hw, view.top, view.hw * 2, 720 - view.top);
        const image = rank && !style.off ? getAuraImage(art, style.color) : null;
        if (image) drawAura(ctx, image, 0, 590, 540, now);
        drawStagePerson(ctx, sprite, 0, 590, 'down', false, now, { size: 230 });
    });

    const save = (next: AuraStyle) => {
        const patch = (c: Companion) => (c.id === target.id ? { ...c, auraStyle: next } : c);
        onUpdateCharacter(
            targetId === 'player'
                ? { ...character, auraStyle: next }
                : { ...character, companions: (character.companions || []).map(patch), inactiveCompanions: (character.inactiveCompanions || []).map(patch) },
            `[커스텀 개조실] ${target.name}의 오라를 변경했습니다.`
        );
    };

    const chip = (on: boolean) => `px-3 py-2 rounded-lg border text-xs font-bold transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${on ? 'bg-amber-600 border-amber-300 text-slate-950' : 'bg-[#0c1324] border-white/15 text-slate-200 hover:bg-[#16203a]'}`;

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
                {people.map(p => (
                    <button key={p.id} type="button" className={chip(p.id === targetId)} onClick={() => setTargetId(p.id)}>
                        {p.entity.name}
                    </button>
                ))}
            </div>

            <div ref={boxRef} className="relative w-full aspect-video rounded-xl overflow-hidden border border-white/10">
                <canvas ref={canvasRef} className="block w-full h-full" aria-label="오라 미리보기" />
            </div>

            {isAuraDisabled() && <p className="text-xs text-rose-300 font-bold">게임 설정에서 오라가 꺼져 있어 전투에서는 보이지 않습니다.</p>}
            {!rank ? (
                <p className="text-sm text-slate-400">클래스를 해방하면 오라가 생깁니다.</p>
            ) : (
                <>
                    <div className="flex flex-wrap gap-2 items-center">
                        <button type="button" className={chip(!style.off)} onClick={() => save({ ...style, off: false })}>오라 켜기</button>
                        <button type="button" className={chip(!!style.off)} onClick={() => save({ ...style, off: true })}>오라 끄기</button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {AURA_LIST.map(a => (
                            <button key={a.id} type="button" disabled={a.rank > rank} className={chip(a.id === art)} onClick={() => save({ ...style, off: false, art: a.id })}>
                                {a.label} <span className="opacity-70">({a.tier}{a.rank > rank ? ' 해방 필요' : ''})</span>
                            </button>
                        ))}
                    </div>
                    <div className="flex flex-wrap gap-2 items-center">
                        <button type="button" className={chip(!style.color)} onClick={() => save({ ...style, off: false, color: undefined })}>원래 색</button>
                        {COLORS.map(c => (
                            <button
                                key={c}
                                type="button"
                                aria-label={`오라 색 ${c}`}
                                onClick={() => save({ ...style, off: false, color: c })}
                                className={`w-9 h-9 rounded-full border-2 ${style.color === c ? 'border-amber-300 scale-110' : 'border-white/20'}`}
                                style={{ backgroundColor: c }}
                            />
                        ))}
                        <input
                            type="color"
                            aria-label="오라 색 직접 고르기"
                            value={style.color || '#3fe0ff'}
                            onChange={e => save({ ...style, off: false, color: e.target.value })}
                            className="w-10 h-9 rounded bg-transparent cursor-pointer"
                        />
                    </div>
                </>
            )}
        </div>
    );
};

export default AuraLabPanel;
