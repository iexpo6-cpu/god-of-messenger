import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Trash2, Upload } from 'lucide-react';
import { loadRpgSpriteImage, readFileAsDataUrl } from '../../services/rpgSpriteManifest';
import { ARMED_ATTACK_MS, castMotionMs, heldMotionOf, weaponFxKind } from '../../services/weaponFxService';
import { poseFrameOf } from '../../services/unitMotion';
import { getStageArt } from '../../utils/stageCanvasKit';
import { getLpcActionPose } from '../../services/lpcCompositeService';
import { buildPoseReference, CAST_MAX_COLS, CAST_MAX_FRAMES, CAST_MAX_ROWS, castPosePrompts, convertPoseSheet, CustomPose } from '../../services/poseImport';

interface Props {
    /** 캐릭터 이름 (저장 파일 이름에 쓴다) */
    name: string;
    skillName: string;
    /** 지금 적용돼 있는 걷기 스프라이트 주소 */
    spriteUrl: string;
    /** 인물의 개조실 동작 그림(있으면 기본 동작 미리보기에 반영) */
    entity?: any;
    /** 올려 둔 시전 동작 띠 */
    castPose?: string;
    castFrames?: number;
    disabled?: boolean;
    onChange: (castPose: string | undefined, frames?: number) => void;
}

const SkillCastPoseSection: React.FC<Props> = ({ name, skillName, spriteUrl, entity, castPose, castFrames, disabled, onChange }) => {
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    // 저장돼 있는 것은 칸 수뿐이라, 다음에 올릴 격자는 그 수가 나누어지는 모양으로 되살린다
    const [grid, setGrid] = useState(() => {
        const n = castFrames || 4;
        let rows = 1;
        if (n > CAST_MAX_COLS) for (let r = Math.floor(Math.sqrt(n)); r > 1; r--) if (n % r === 0 && n / r <= CAST_MAX_COLS) { rows = r; break; }
        return { cols: Math.min(CAST_MAX_COLS, Math.ceil(n / rows)), rows };
    });
    const { cols, rows } = grid;
    const count = cols * rows;
    const gridLabel = rows === 1 ? `가로 ${cols}칸` : `${cols}칸×${rows}줄 = ${count}칸`;
    const [copied, setCopied] = useState('');
    const canvasRef = useRef<HTMLCanvasElement>(null);

    // 왼쪽은 기본 동작(든 무기의 공격), 오른쪽은 이 스킬의 시전 동작을 되풀이해 보여 준다
    useEffect(() => {
        let raf = 0;
        const weapon = entity ? weaponFxKind(entity) || undefined : undefined;
        const loop = (now: number) => {
            const ctx = canvasRef.current?.getContext('2d');
            if (ctx) {
                ctx.clearRect(0, 0, 320, 120);
                ctx.imageSmoothingEnabled = false;
                const castMs = castMotionMs(castFrames || 4);
                const t = now % Math.max(1600, castMs + 700);
                const shown: CustomPose = { ...getLpcActionPose(spriteUrl), ...entity?.customPose };
                const base = { start: 200, angle: 0, ranged: false, ...(weapon ? { style: heldMotionOf(weapon), ms: ARMED_ATTACK_MS, weapon } : {}) };
                [
                    poseFrameOf(spriteUrl, t, base, undefined, shown),
                    castPose ? poseFrameOf(spriteUrl, t, { ...base, castPose, castFrames: castFrames || 4, ms: castMs }, undefined, shown) : null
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
                    } else {
                        const walk = getStageArt(spriteUrl);
                        if (walk) ctx.drawImage(walk, walk.width / 3, walk.height / 2, walk.width / 3, walk.height / 4, x - 48, 12, 96, 96);
                    }
                });
            }
            raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(raf);
    }, [spriteUrl, castPose, castFrames, entity]);

    const upload = async (file?: File) => {
        if (!file) return;
        setError('');
        setBusy(true);
        try {
            const walk = await loadRpgSpriteImage(spriteUrl);
            if (!walk) throw new Error('지금 쓰는 스프라이트를 읽지 못했습니다.');
            const [strip] = await convertPoseSheet(await readFileAsDataUrl(file), rows, walk, cols, count);
            onChange(strip, count);
        } catch (err: any) {
            setError(err?.message || '시전 동작 그림을 바꾸지 못했습니다.');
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

    const save = (href: string, file: string) => {
        const a = document.createElement('a');
        a.href = href;
        a.download = file;
        a.click();
    };

    // 걷기 스프라이트 원본 (PNG)
    const saveSprite = async () => {
        const walk = await loadRpgSpriteImage(spriteUrl);
        if (!walk) { setError('지금 쓰는 스프라이트를 읽지 못했습니다.'); return; }
        const c = document.createElement('canvas');
        c.width = walk.naturalWidth;
        c.height = walk.naturalHeight;
        c.getContext('2d')!.drawImage(walk, 0, 0);
        save(c.toDataURL('image/png'), `${name}_스프라이트.png`);
    };

    // 그림 생성 도구에 첨부할 참고 그림 (마젠타 바탕에 크게 키운 스프라이트)
    const saveReference = async () => {
        const walk = await loadRpgSpriteImage(spriteUrl);
        if (!walk) { setError('지금 쓰는 스프라이트를 읽지 못했습니다.'); return; }
        save(buildPoseReference(walk), `${name}_참고그림.png`);
    };

    // 올려 둔 시전 동작 띠
    const saveCastPose = () => {
        if (castPose) save(castPose, `${name}_${skillName}_시전동작.webp`);
    };

    return (
        <div className="bg-[#070b16]/75 border border-fuchsia-500/30 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-sm font-black text-fuchsia-300">🎭 [{skillName}] 시전 동작</span>
                <span className="text-xs text-slate-400">올리지 않으면 이 인물의 일반 무기 공격 동작 그대로 씁니다.</span>
            </div>

            <div className="flex justify-center">
                <div className="text-center">
                    <canvas ref={canvasRef} width={320} height={120} className="w-80 max-w-full rounded-xl bg-[#0c1324]" />
                    <div className="flex justify-around text-xs font-bold text-slate-300 mt-1">
                        <span>기본 동작 (무기 공격)</span>
                        <span>{castPose ? '시전 동작 (올린 그림)' : '시전 동작 (미등록)'}</span>
                    </div>
                </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
                {([['가로', 'cols', CAST_MAX_COLS], ['세로', 'rows', CAST_MAX_ROWS]] as const).map(([label, key, max]) => (
                    <label key={key} className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
                        {label}
                        <select
                            value={grid[key]}
                            onChange={e => setGrid(g => ({ ...g, [key]: Number(e.target.value) }))}
                            className="px-2 py-1 rounded-md bg-[#0c1324] border border-white/15 text-white text-xs"
                        >
                            {Array.from({ length: max }, (_, i) => i + 1)
                                .filter(v => v * (key === 'cols' ? rows : cols) <= CAST_MAX_FRAMES)
                                .map(v => <option key={v} value={v}>{v}</option>)}
                        </select>
                    </label>
                ))}
                <label className={`px-3 py-1.5 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-xs font-black cursor-pointer flex items-center gap-1.5 ${busy || disabled ? 'opacity-50 pointer-events-none' : ''}`}>
                    <Upload size={12} /> 시전 동작 올리기 ({gridLabel})
                    <input
                        type="file"
                        accept="image/png,image/webp,image/jpeg"
                        className="hidden"
                        onChange={e => { upload(e.target.files?.[0]); e.target.value = ''; }}
                    />
                </label>
                {castPose && (
                    <>
                        <button type="button" disabled={disabled} onClick={() => onChange(undefined)} className="px-3 py-1.5 rounded-lg bg-[#16203a] text-slate-300 text-xs font-bold flex items-center gap-1 disabled:opacity-50">
                            <Trash2 size={12} /> 기본 동작으로 되돌리기
                        </button>
                        <button type="button" onClick={saveCastPose} className="px-3 py-1.5 rounded-lg bg-[#16203a] text-cyan-300 text-xs font-bold flex items-center gap-1">
                            <Download size={12} /> 올린 동작 저장
                        </button>
                    </>
                )}
            </div>
            {busy && <p className="text-xs text-cyan-300 font-bold">배경을 지우고 크기를 맞추는 중입니다.</p>}
            {error && <p className="text-xs text-rose-400 font-bold">{error}</p>}
            <p className="text-xs text-slate-500 leading-relaxed">
                가로 1~8, 세로 1~6(모두 40칸까지)에서 고릅니다. 올린 그림의 격자를 위 숫자와 같게 맞추면, 왼쪽에서 오른쪽, 위에서 아래 순서로 재생됩니다. 8칸이 넘으면 동작 시간이 그만큼 길어집니다. 오른쪽을 보는 그림이어야 하고 배경은 한 가지 색으로 두세요.
                외형(스프라이트)을 바꾸면 동작이 어울리지 않을 수 있으니 다시 올려 주세요.
            </p>

            <div className="space-y-2 border-t border-white/10 pt-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-xs font-black text-slate-200">1. 이 인물의 스프라이트 내려받기</span>
                    <div className="flex items-center gap-3">
                        <button type="button" onClick={saveSprite} className="text-xs font-bold text-cyan-300 flex items-center gap-1">
                            <Download size={12} /> 스프라이트 원본
                        </button>
                        <button type="button" onClick={saveReference} className="text-xs font-bold text-cyan-300 flex items-center gap-1">
                            <Download size={12} /> 참고 그림 (생성용)
                        </button>
                    </div>
                </div>
                <span className="text-xs font-black text-slate-200 block">2. 추천 프롬프트 · {gridLabel} (참고 그림을 첨부하고 붙여 넣으세요)</span>
                {castPosePrompts(cols, rows).map(p => (
                    <div key={p.id} className="bg-[#0c1324] border border-amber-200/15 rounded-xl p-2.5">
                        <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-xs font-bold text-amber-200">{p.label}</span>
                            <button type="button" onClick={() => copy(p.id, p.text)} className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-500 text-white text-xs font-black flex items-center gap-1">
                                {copied === p.id ? <Check size={12} /> : <Copy size={12} />} {copied === p.id ? '복사됨' : '복사'}
                            </button>
                        </div>
                        <p className="text-xs leading-relaxed text-slate-400 select-text max-h-16 overflow-y-auto">{p.text}</p>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default SkillCastPoseSection;
