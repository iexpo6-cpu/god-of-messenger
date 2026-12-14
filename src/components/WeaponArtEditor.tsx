/** 커스텀 개조실: 손에 든 무기 그림을 직접 올려 바꾼다 (배경 지우기·세우기·칸 나누기는 자동) */
import React, { useMemo, useState } from 'react';
import { DEFAULT_WEAPON_ART_OPTIONS, WeaponArt, WeaponArtOptions, convertWeaponArt, readImageFile } from '../services/weaponArtImport';
import type { WeaponFxKind } from '../services/weaponFxService';

interface Props {
    kind: WeaponFxKind;
    saved?: WeaponArt;
    /** 위의 인물 미리보기에 저장 전 그림을 보여 준다 */
    onPreview: (art: WeaponArt | null) => void;
    onSave: (art?: WeaponArt) => void;
}

const LABELS: Record<WeaponFxKind, string> = {
    sword: '검', spear: '창', axe: '도끼', blunt: '둔기', knuckle: '너클', bow: '활', crossbow: '석궁',
    thrown: '투척', firearm: '총', heavy: '중화기', staff: '지팡이', energy: '에너지 총', grimoire: '마도서'
};

/** 길쭉하게 세울 필요가 없는 종류 */
const KEEP_ANGLE: WeaponFxKind[] = ['grimoire', 'crossbow', 'knuckle'];

const button = 'px-3 py-2 rounded-lg border text-xs font-bold bg-[#0c1324] border-white/15 text-slate-200 hover:bg-[#16203a]';

const WeaponArtEditor: React.FC<Props> = ({ kind, saved, onPreview, onSave }) => {
    const [source, setSource] = useState<HTMLCanvasElement | null>(null);
    const [options, setOptions] = useState<WeaponArtOptions>(DEFAULT_WEAPON_ART_OPTIONS);
    const [result, setResult] = useState<WeaponArt | null>(null);
    const [error, setError] = useState('');

    const convert = (image: HTMLCanvasElement, next: WeaponArtOptions) => {
        setOptions(next);
        try {
            const art = convertWeaponArt(image, next, !KEEP_ANGLE.includes(kind));
            setResult(art);
            setError('');
            onPreview(art);
        } catch (e) {
            setResult(null);
            setError((e as Error).message);
            onPreview(null);
        }
    };

    const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        try {
            const image = await readImageFile(file);
            setSource(image);
            convert(image, DEFAULT_WEAPON_ART_OPTIONS);
        } catch (err) {
            setError((err as Error).message);
        }
    };

    const original = useMemo(() => source?.toDataURL(), [source]);
    const picked = options.colors || [];

    /** 원본에서 누른 자리의 색을 배경색으로 더한다 */
    const pickColor = (e: React.MouseEvent<HTMLImageElement>) => {
        if (!source) return;
        const r = e.currentTarget.getBoundingClientRect();
        const x = Math.min(source.width - 1, Math.max(0, Math.floor((e.clientX - r.left) / r.width * source.width)));
        const y = Math.min(source.height - 1, Math.max(0, Math.floor((e.clientY - r.top) / r.height * source.height)));
        const [red, green, blue, alpha] = source.getContext('2d')!.getImageData(x, y, 1, 1).data;
        if (alpha < 16) return;
        change({ colors: [...picked, [red, green, blue]] });
    };

    const close = () => {
        setSource(null);
        setResult(null);
        setError('');
        onPreview(null);
    };

    const change = (patch: Partial<WeaponArtOptions>) => source && convert(source, { ...options, ...patch });
    const shown = result || (!source ? saved : undefined);

    return (
        <div className="pt-3 border-t border-white/10 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-slate-200 mr-1">손에 든 {LABELS[kind]} 그림</span>
                <label className="px-3 py-2 rounded-lg border text-xs font-bold cursor-pointer bg-amber-600 border-amber-300 text-slate-950">
                    그림 올리기
                    <input type="file" accept="image/*" className="hidden" onChange={pick} />
                </label>
                {saved && !source && <button type="button" className={button} onClick={() => onSave(undefined)}>원래 그림으로</button>}
            </div>
            <p className="text-xs text-slate-400">
                배경이 단색이면 자동으로 지워집니다. 여러 동작을 가로로 늘어놓은 그림은 공격할 때 차례로 넘어갑니다.
            </p>
            {error && <p className="text-xs text-rose-300 font-bold">{error}</p>}

            {shown && (
                <div
                    className="rounded-lg border border-white/15 p-3 flex justify-center"
                    style={{ background: 'repeating-conic-gradient(#2a3247 0% 25%, #1b2133 0% 50%) 0 0 / 20px 20px' }}
                >
                    <img src={shown.url} alt="변환된 무기 그림" className="max-h-44 max-w-full object-contain" />
                </div>
            )}

            {source && (
                <>
                    <div className="space-y-2">
                        <p className="text-xs font-bold text-amber-300">원본에서 지울 배경색을 눌러 뽑으세요. 여러 색을 차례로 뽑을 수 있습니다.</p>
                        <div
                            className="rounded-lg border border-white/15 p-2 flex justify-center"
                            style={{ background: 'repeating-conic-gradient(#2a3247 0% 25%, #1b2133 0% 50%) 0 0 / 20px 20px' }}
                        >
                            <img
                                src={original} alt="올린 원본 (누르면 색 뽑기)" onClick={pickColor} draggable={false}
                                className="block h-auto cursor-crosshair"
                                style={{ width: `min(100%, ${Math.round(224 * source.width / source.height)}px)`, imageRendering: source.height < 160 ? 'pixelated' : 'auto' }}
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-300">
                            {picked.length === 0 && <span>지금은 배경색을 자동으로 고릅니다.</span>}
                            {picked.map((c, i) => (
                                <button
                                    key={i} type="button" className={`${button} flex items-center gap-2`}
                                    aria-label={`뽑은 색 ${i + 1} 빼기`}
                                    onClick={() => change({ colors: picked.filter((_, j) => j !== i) })}
                                >
                                    <span className="w-5 h-5 rounded border border-white/40" style={{ background: `rgb(${c.join(',')})` }} />
                                    빼기
                                </button>
                            ))}
                            {picked.length > 0 && <button type="button" className={button} onClick={() => change({ colors: [] })}>자동으로</button>}
                        </div>
                    </div>

                    <label className="flex items-center gap-3 text-xs font-bold text-slate-300">
                        배경 지우기 강도
                        <input
                            type="range" min={10} max={120} value={options.tolerance} className="flex-1"
                            onChange={e => change({ tolerance: Number(e.target.value) })}
                        />
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                        <label className="flex items-center gap-2 text-xs font-bold text-slate-300">
                            칸 수
                            <select
                                className="bg-[#0c1324] border border-white/15 rounded-lg px-2 py-2 text-slate-200"
                                value={options.frames}
                                onChange={e => change({ frames: Number(e.target.value) })}
                            >
                                <option value={0}>자동{result && !options.frames ? ` (${result.frames})` : ''}</option>
                                {[1, 2, 3, 4, 6, 8].map(n => <option key={n} value={n}>{n}칸</option>)}
                            </select>
                        </label>
                        <button type="button" className={button} onClick={() => change({ turns: (options.turns + 1) % 4 })}>90도 돌리기</button>
                        <button type="button" className={button} onClick={() => change({ flip: !options.flip })}>좌우 뒤집기</button>
                    </div>
                    <p className="text-xs text-slate-400">칼끝·총구가 위를 향해야 동작이 자연스럽습니다.</p>
                    <div className="flex gap-2">
                        <button
                            type="button" disabled={!result}
                            className="px-4 py-2 rounded-lg border text-sm font-bold bg-emerald-600 border-emerald-300 text-slate-950 disabled:opacity-35"
                            onClick={() => { if (!result) return; onSave(result); close(); }}
                        >
                            이 그림으로 바꾸기
                        </button>
                        <button type="button" className={button} onClick={close}>취소</button>
                    </div>
                </>
            )}
        </div>
    );
};

export default WeaponArtEditor;
