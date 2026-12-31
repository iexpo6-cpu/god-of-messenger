/** 커스텀 개조실: 이펙트 그림(무기 공격 효과 · 오라 · 속성 효과)을 올려 바꾼다 */
import React, { useState } from 'react';
import { FxArt, convertFxArt, readImageFile } from '../services/customFx';

interface Props {
    title: string;
    /** 어떤 그림을 올리면 되는지 */
    help: string;
    /** 그림 생성 도구에 붙여 넣을 추천 문구 */
    prompt: string;
    saved?: FxArt;
    /** 위의 미리보기에 저장 전 그림을 보여 준다 */
    onPreview: (art: FxArt | null) => void;
    onSave: (art?: FxArt) => void;
}

const button = 'px-3 py-2 rounded-lg border text-xs font-bold bg-[#0c1324] border-white/15 text-slate-200 hover:bg-[#16203a]';

const FxArtEditor: React.FC<Props> = ({ title, help, prompt, saved, onPreview, onSave }) => {
    const [source, setSource] = useState<HTMLCanvasElement | null>(null);
    const [frames, setFrames] = useState(0);
    const [result, setResult] = useState<FxArt | null>(null);
    const [error, setError] = useState('');
    const [copied, setCopied] = useState(false);

    const convert = (image: HTMLCanvasElement, count: number) => {
        setFrames(count);
        try {
            const art = convertFxArt(image, count);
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
            convert(image, 0);
        } catch (err) {
            setError((err as Error).message);
        }
    };

    const close = () => {
        setSource(null);
        setResult(null);
        setError('');
        onPreview(null);
    };

    const copy = () => {
        navigator.clipboard?.writeText(prompt).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
        }).catch(() => setError('복사하지 못했습니다. 문구를 직접 선택해 복사해 주세요.'));
    };

    const shown = result || (!source ? saved : undefined);

    return (
        <div className="pt-3 border-t border-white/10 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-slate-200 mr-1">{title}</span>
                <label className="px-3 py-2 rounded-lg border text-xs font-bold cursor-pointer bg-amber-600 border-amber-300 text-slate-950">
                    그림 올리기
                    <input type="file" accept="image/*" className="hidden" onChange={pick} />
                </label>
                {saved && !source && <button type="button" className={button} onClick={() => onSave(undefined)}>원래 효과로</button>}
            </div>
            <p className="text-xs text-slate-400">{help}</p>
            {error && <p className="text-xs text-rose-300 font-bold">{error}</p>}

            {shown && (
                <div className="rounded-lg border border-white/15 p-3 flex justify-center bg-black">
                    <img src={shown.url} alt={`등록할 ${title}`} className="max-h-32 max-w-full object-contain" />
                </div>
            )}

            {source && (
                <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-300">
                        칸 수
                        <select
                            className="bg-[#0c1324] border border-white/15 rounded-lg px-2 py-2 text-slate-200"
                            value={frames}
                            onChange={e => convert(source, Number(e.target.value))}
                        >
                            <option value={0}>자동{result && !frames ? ` (${result.frames})` : ''}</option>
                            {[1, 2, 3, 4, 5, 6, 8, 10, 12].map(n => <option key={n} value={n}>{n}칸</option>)}
                        </select>
                    </label>
                    <button
                        type="button" disabled={!result}
                        className="px-4 py-2 rounded-lg border text-sm font-bold bg-emerald-600 border-emerald-300 text-slate-950 disabled:opacity-35"
                        onClick={() => { if (!result) return; onSave(result); close(); }}
                    >
                        이 그림으로 바꾸기
                    </button>
                    <button type="button" className={button} onClick={close}>취소</button>
                </div>
            )}

            <div className="rounded-lg border border-white/10 bg-[#0c1324] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-300">추천 생성 문구</span>
                    <button type="button" className={button} onClick={copy}>{copied ? '복사됨' : '복사'}</button>
                </div>
                <p className="text-xs text-slate-300 select-text leading-relaxed">{prompt}</p>
            </div>
        </div>
    );
};

export default FxArtEditor;
