import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Trash2, Upload } from 'lucide-react';
import { getCachedRpgSpriteImage, loadRpgSpriteImage, readFileAsDataUrl } from '../../services/rpgSpriteManifest';
import { ATTACK_MS, HURT_MS, poseFrameOf } from '../../services/unitMotion';
import { getMonsterArt, monsterFrameOf, monsterLookSheetUrl, MONSTER_SHEET_FRAMES } from '../../services/monsterSheets';
import { getStageArt } from '../../utils/stageCanvasKit';
import { getLpcActionPose } from '../../services/lpcCompositeService';
import { attackPrompt, buildPoseReference, convertPoseSheet, CustomPose, hurtPrompt, poseGridOf, POSE_KINDS, POSE_KIND_LABELS, WEAPON_POSES, weaponPrompt } from '../../services/poseImport';

interface Props {
    name: string;
    /** 지금 적용돼 있는 걷기 스프라이트 주소 */
    spriteUrl: string;
    pose?: CustomPose;
    onChange: (pose: CustomPose | undefined, what: string) => void;
}

/** 올리는 칸: 공격, 피격, 무기 하나 */
type Kind = 'attack' | 'hurt' | (typeof WEAPON_POSES)[number]['kind'];

const COUNTS = Array.from({ length: 13 }, (_, i) => i + 4);

/** 몬스터 외형은 3×4 걷기 그림이 없어, 동작 띠로 같은 모양을 만들어 크기 기준·참고 그림으로 쓴다 */
const monsterWalkSheet = async (url: string): Promise<HTMLImageElement | null> => {
    const strip = new Image();
    strip.src = `${((import.meta as any).env?.BASE_URL || '/').replace(/\/$/, '')}${url}`;
    await strip.decode();
    const cell = strip.naturalHeight;
    const c = document.createElement('canvas');
    c.width = cell * 3;
    c.height = cell * 4;
    const ctx = c.getContext('2d')!;
    for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 3; col++) {
            ctx.save();
            ctx.translate((col + (row === 1 ? 1 : 0)) * cell, row * cell);
            if (row === 1) ctx.scale(-1, 1);
            ctx.drawImage(strip, col * cell, 0, cell, cell, 0, 0, cell, cell);
            ctx.restore();
        }
    }
    const img = new Image();
    img.src = c.toDataURL('image/png');
    await img.decode();
    return img;
};

const loadWalk = (spriteUrl: string) => {
    const monster = monsterLookSheetUrl(spriteUrl);
    return monster ? monsterWalkSheet(monster) : loadRpgSpriteImage(spriteUrl);
};

const PoseUploadSection: React.FC<Props> = ({ name, spriteUrl, pose, onChange }) => {
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [copied, setCopied] = useState('');
    const [count, setCount] = useState(4);
    /** 올리고 볼 대상 */
    const [slot, setSlot] = useState<Kind>('attack');
    const canvasRef = useRef<HTMLCanvasElement>(null);

    // 왼쪽은 공격, 오른쪽은 피격을 되풀이해 보여 준다
    useEffect(() => {
        let raf = 0;
        const loop = (now: number) => {
            const ctx = canvasRef.current?.getContext('2d');
            if (ctx) {
                ctx.clearRect(0, 0, 320, 120);
                ctx.imageSmoothingEnabled = false;
                const t = now % 1400;
                const shown: CustomPose = { ...getLpcActionPose(spriteUrl), ...pose };
                const monsterUrl = monsterLookSheetUrl(spriteUrl);
                const monster = monsterUrl ? getMonsterArt(monsterUrl, 96) : null;
                [
                    poseFrameOf(spriteUrl, t, { start: 200, angle: 0, ranged: false, ...(slot !== 'attack' && slot !== 'hurt' ? { weapon: slot } : {}) }, undefined, shown),
                    poseFrameOf(spriteUrl, t, undefined, { start: 200, angle: Math.PI }, shown)
                ].forEach((p, i) => {
                    const art = p && getStageArt(p.url);
                    const x = 80 + i * 160;
                    if (p && art) {
                        const pw = art.width / p.count;
                        ctx.save();
                        ctx.translate(x, 0);
                        if (p.flip) ctx.scale(-1, 1);
                        ctx.drawImage(art, p.frame * pw, 0, pw, art.height, -96, 12, 192, 96);
                        ctx.restore();
                    } else if (monster) {
                        // 올린 그림이 없으면 몬스터의 공격·피격 동작을 보여 준다
                        const move = i === 0
                            ? monsterFrameOf(t, { start: 200, angle: 0, ranged: false }, undefined, undefined, false)
                            : monsterFrameOf(t, undefined, { start: 200, angle: Math.PI }, undefined, false);
                        const fw = monster.width / MONSTER_SHEET_FRAMES;
                        ctx.save();
                        ctx.translate(x, 0);
                        if (move?.flip) ctx.scale(-1, 1);
                        ctx.drawImage(monster, (move?.frame ?? 0) * fw, 0, fw, monster.height, -56, 6, 112, 112);
                        ctx.restore();
                    } else if (!monsterUrl) {
                        // 색을 바꾼 외형도 바뀐 색으로 보이게 공통 로더의 그림을 쓴다
                        const walk = getCachedRpgSpriteImage(spriteUrl);
                        if (walk) ctx.drawImage(walk, walk.width / 3, walk.height / 2, walk.width / 3, walk.height / 4, x - 48, 12, 96, 96);
                    }
                });
            }
            raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(raf);
    }, [spriteUrl, pose, slot]);

    const slotLabel = (k: Kind) => (k === 'attack' ? '공격' : k === 'hurt' ? '피격' : WEAPON_POSES.find(w => w.kind === k)!.label);
    const uploadedOf = (k: Kind) => (k === 'attack' || k === 'hurt' ? pose?.[k] : pose?.weapons?.[k]);

    const upload = async (kind: Kind, file?: File) => {
        if (!file) return;
        setError('');
        setBusy(true);
        try {
            const walk = await loadWalk(spriteUrl);
            if (!walk) throw new Error('지금 쓰는 스프라이트를 읽지 못했습니다.');
            const { cols, rows } = poseGridOf(count);
            const [strip] = await convertPoseSheet(await readFileAsDataUrl(file), rows, walk, cols, count);
            const next: CustomPose = { ...pose, frames: { ...pose?.frames, [kind]: count } };
            if (kind === 'attack' || kind === 'hurt') next[kind] = strip;
            else next.weapons = { ...pose?.weapons, [kind]: strip };
            onChange(next, slotLabel(kind));
        } catch (err: any) {
            setError(err?.message || '동작 그림을 바꾸지 못했습니다.');
        } finally {
            setBusy(false);
        }
    };

    const copy = async (id: string, text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(id);
            setTimeout(() => setCopied(''), 1800);
        } catch {
            setError('복사하지 못했습니다. 프롬프트 글을 직접 선택해 복사해 주세요.');
        }
    };

    const saveReference = async () => {
        const walk = await loadWalk(spriteUrl);
        if (!walk) return;
        const a = document.createElement('a');
        a.href = buildPoseReference(walk);
        a.download = `${name}_참고그림.png`;
        a.click();
    };

    return (
        <div className="bg-[#070b16]/75 border border-amber-500/30 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-sm font-black text-amber-300">⚔️ 공격·피격 동작 그림</span>
                <span className="text-[11px] text-slate-400">외형을 먼저 적용한 뒤 올리세요. 외형을 바꾸면 올린 동작 그림은 지워집니다.</span>
            </div>

            <div className="flex justify-center">
                <div className="text-center">
                    <canvas ref={canvasRef} width={320} height={120} className="w-80 max-w-full rounded-xl bg-[#0c1324]" />
                    <div className="flex justify-around text-xs font-bold text-slate-300 mt-1">
                        <span>공격{pose?.attack ? ' (올린 그림)' : ''}</span>
                        <span>피격{pose?.hurt ? ' (올린 그림)' : ''}</span>
                    </div>
                </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
                {(['attack', 'hurt', ...WEAPON_POSES.map(w => w.kind)] as Kind[]).map(k => (
                    <button key={k} type="button" onClick={() => setSlot(k)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${slot === k ? 'bg-amber-600 border-amber-400 text-white' : 'bg-[#0c1324] border-amber-200/15 text-slate-300'}`}>
                        {slotLabel(k)}{uploadedOf(k) ? ` ✓${pose?.frames?.[k] || 4}` : ''}
                    </button>
                ))}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
                <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    칸 수
                    <select value={count} onChange={e => setCount(Number(e.target.value))} className="bg-[#0c1324] border border-amber-200/25 rounded-lg px-2 py-1 text-white">
                        {COUNTS.map(n => <option key={n} value={n}>{n}칸</option>)}
                    </select>
                </label>
                <label className={`px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-black cursor-pointer flex items-center gap-1.5 ${busy ? 'opacity-50 pointer-events-none' : ''}`}>
                    <Upload size={12} /> {slotLabel(slot)} 그림 올리기 ({poseGridOf(count).cols}칸×{poseGridOf(count).rows}줄)
                    <input type="file" accept="image/png,image/webp,image/jpeg" className="hidden"
                        onChange={e => { upload(slot, e.target.files?.[0]); e.target.value = ''; }} />
                </label>
                {(pose?.attack || pose?.hurt || pose?.kinds || pose?.weapons) && (
                    <button type="button" onClick={() => onChange(undefined, '')} className="px-3 py-1.5 rounded-lg bg-[#16203a] text-slate-300 text-xs font-bold flex items-center gap-1">
                        <Trash2 size={12} /> 동작 그림 지우기
                    </button>
                )}
            </div>
            {slot !== 'attack' && slot !== 'hurt' && <p className="text-[11px] text-slate-400">무기 그림은 손에 무기까지 그려서 올립니다. 올린 무기는 게임 무기를 덧그리지 않습니다.</p>}
            {pose?.kinds && (
                <p className="text-[11px] text-emerald-300 font-bold">
                    무기별 동작 적용됨: {POSE_KINDS.filter(k => pose.kinds?.[k]).map(k => POSE_KIND_LABELS[k]).join(' · ')} (그 외 무기는 위의 공격 그림)
                </p>
            )}
            {busy && <p className="text-xs text-cyan-300 font-bold">배경을 지우고 크기를 맞추는 중입니다.</p>}
            {error && <p className="text-xs text-rose-400 font-bold">{error}</p>}

            <div className="space-y-2 border-t border-white/10 pt-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-xs font-black text-slate-200">추천 프롬프트 (참고 그림을 첨부하고 붙여 넣으세요)</span>
                    <button type="button" onClick={saveReference} className="text-xs font-bold text-cyan-300 flex items-center gap-1">
                        <Download size={12} /> 참고 그림 저장
                    </button>
                </div>
                {[{
                    id: `${slot}_${count}`,
                    label: `${slotLabel(slot)} · ${count}칸`,
                    text: slot === 'attack' ? attackPrompt(count) : slot === 'hurt' ? hurtPrompt(count) : weaponPrompt(slot, count)
                }].map(p => (
                    <div key={p.id} className="bg-[#0c1324] border border-amber-200/15 rounded-xl p-2.5">
                        <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-xs font-bold text-amber-200">{p.label}</span>
                            <button type="button" onClick={() => copy(p.id, p.text)} className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-500 text-white text-xs font-black flex items-center gap-1">
                                {copied === p.id ? <Check size={12} /> : <Copy size={12} />} {copied === p.id ? '복사됨' : '복사'}
                            </button>
                        </div>
                        <p className="text-[11px] leading-relaxed text-slate-400 select-text max-h-16 overflow-y-auto">{p.text}</p>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default PoseUploadSection;
