import React, { useState } from 'react';
import { Gauge } from 'lucide-react';
import { getPerfReport, getQualitySetting, isPerfStatsShown, setPerfStatsShown, setQualitySetting, QualitySetting } from '../services/perfMode';

const QUALITY: Array<{ id: QualitySetting; label: string }> = [
    { id: 'auto', label: '자동' },
    { id: 'high', label: '높음' },
    { id: 'low', label: '낮음' }
];

const HINT: Record<QualitySetting, string> = {
    auto: '태블릿·휴대폰은 낮음으로 시작, PC는 느려지면 낮춤',
    high: '모든 연출 표시 (태블릿은 전투가 느릴 수 있음)',
    low: '렉이 있을 때 (번짐·오라 끔, 30fps)'
};

const buttonClass = (on: boolean) =>
    `px-3 py-1 text-[10px] font-bold rounded ${on ? 'bg-emerald-600 text-white' : 'text-slate-500 hover:text-slate-300'}`;

/** 게임 설정 창의 그래픽 품질·성능 표시 줄 */
export const PerfSettingRows: React.FC = () => {
    const [quality, setQuality] = useState(getQualitySetting);
    const [stats, setStats] = useState(isPerfStatsShown);
    const [copied, setCopied] = useState(false);
    const copyReport = async () => {
        const text = getPerfReport();
        try { await navigator.clipboard.writeText(text); } catch {
            const area = document.createElement('textarea');
            area.value = text; document.body.appendChild(area); area.select();
            try { document.execCommand('copy'); } catch { /* 복사가 막힌 환경 */ }
            area.remove();
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
    };

    const changeQuality = (next: QualitySetting) => {
        setQualitySetting(next);
        setQuality(next);
    };
    const changeStats = (next: boolean) => {
        setPerfStatsShown(next);
        setStats(next);
    };

    return (
        <>
            <div className="p-2.5 bg-[#070b16] border border-white/10 rounded-xl flex items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="p-1.5 rounded-lg border shrink-0 bg-[#0c1324] border-amber-200/15 text-slate-400">
                        <Gauge size={15} />
                    </div>
                    <div className="min-w-0">
                        <span className="text-xs font-bold text-slate-200 block truncate">그래픽 품질</span>
                        <span className="text-[10px] text-slate-400 block truncate">{HINT[quality]}</span>
                    </div>
                </div>
                <div className="flex bg-[#0c1324] rounded-lg p-0.5 border border-white/10 shrink-0">
                    {QUALITY.map(q => (
                        <button key={q.id} type="button" onClick={() => changeQuality(q.id)} className={buttonClass(quality === q.id)}>
                            {q.label}
                        </button>
                    ))}
                </div>
            </div>
            <div className="p-2.5 bg-[#070b16] border border-white/10 rounded-xl flex items-center justify-between gap-3 pt-2">
                <div className="min-w-0">
                    <span className="text-xs font-bold text-slate-200 block truncate">성능 표시</span>
                    <span className="text-[10px] text-slate-400 block truncate">프레임 수·전투 시작·저장 시간 기록 (렉 원인 확인용)</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                    {stats && (
                        <button type="button" onClick={copyReport} className="px-2.5 py-1 text-[10px] font-bold rounded border border-emerald-500/40 text-emerald-300 hover:bg-emerald-900/30">
                            {copied ? "복사됨" : "기록 복사"}
                        </button>
                    )}
                    <div className="flex bg-[#0c1324] rounded-lg p-0.5 border border-white/10">
                        <button type="button" onClick={() => changeStats(true)} className={buttonClass(stats)}>켜기</button>
                        <button type="button" onClick={() => changeStats(false)} className={buttonClass(!stats)}>끄기</button>
                    </div>
                </div>
            </div>
        </>
    );
};
