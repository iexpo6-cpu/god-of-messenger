/**
 * 끼임·막힘 자동 점검 화면 (개발 서버 전용): http://localhost:3010/?tester=walkcheck&illus=on
 * 열면 바로 모든 그림 지도를 검사하고 결과를 보여 준다. 자동화용으로 window.__walkcheck 에도 결과를 남긴다.
 * 검사 규칙은 walkCheck.ts 참고.
 */
import React, { useEffect, useState } from 'react';
import { runAllWalkChecks, type WalkReport } from './walkCheck';

declare global {
    interface Window {
        __walkcheck?: { done: boolean; report?: WalkReport; error?: string };
    }
}

const WalkCheckTester: React.FC = () => {
    const [report, setReport] = useState<WalkReport | null>(null);
    const [error, setError] = useState('');
    const [onlyErrors, setOnlyErrors] = useState(false);

    useEffect(() => {
        window.__walkcheck = { done: false };
        // 화면이 먼저 뜨도록 한 박자 늦춰 실행한다
        const t = window.setTimeout(() => {
            try {
                const r = runAllWalkChecks();
                window.__walkcheck = { done: true, report: r };
                setReport(r);
            } catch (e: any) {
                const msg = String(e?.message || e);
                window.__walkcheck = { done: true, error: msg };
                setError(msg);
            }
        }, 50);
        return () => window.clearTimeout(t);
    }, []);

    const issues = report ? report.issues.filter(i => !onlyErrors || i.severity === 'error') : [];

    return (
        <div className="w-screen h-screen overflow-auto bg-[#070b16] text-slate-200 p-4 text-sm">
            <div className="flex flex-wrap items-center gap-3 mb-3">
                <span className="text-base font-bold text-amber-300">🧭 끼임·막힘 자동 점검</span>
                {!report && !error && <span className="text-slate-400">검사 중…</span>}
                {report && (
                    <>
                        <span className={report.selfTestOk ? 'text-emerald-300' : 'text-rose-300 font-bold'} title={report.selfTest.join('\n')}>
                            자체 시험 {report.selfTestOk ? '통과' : '실패'}
                        </span>
                        <span>지도 {report.scenarios}종</span>
                        <span className={report.errors ? 'text-rose-300 font-bold' : 'text-emerald-300 font-bold'}>오류 {report.errors}</span>
                        <span className="text-amber-200">경고 {report.warnings}</span>
                        <label className="flex items-center gap-1 text-xs text-slate-300">
                            <input type="checkbox" checked={onlyErrors} onChange={e => setOnlyErrors(e.target.checked)} /> 오류만 보기
                        </label>
                    </>
                )}
            </div>
            {error && <div className="text-rose-300">검사 중 오류: {error}</div>}
            {report && (
                <table className="mb-4 text-xs border border-white/10">
                    <thead>
                        <tr className="bg-white/5">
                            <th className="px-2 py-1 text-left">종류</th>
                            <th className="px-2 py-1">지도 수</th>
                            <th className="px-2 py-1">오류</th>
                            <th className="px-2 py-1">경고</th>
                        </tr>
                    </thead>
                    <tbody>
                        {Object.entries(report.byFamily).map(([k, v]) => (
                            <tr key={k} className="border-t border-white/10">
                                <td className="px-2 py-1">{k}</td>
                                <td className="px-2 py-1 text-center">{v.scenarios}</td>
                                <td className={`px-2 py-1 text-center ${v.errors ? 'text-rose-300 font-bold' : ''}`}>{v.errors}</td>
                                <td className="px-2 py-1 text-center">{v.warnings}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
            {report && issues.length === 0 && <div className="text-emerald-300">표시할 문제가 없습니다.</div>}
            <ul className="space-y-1">
                {issues.map((i, n) => (
                    <li key={n} className={i.severity === 'error' ? 'text-rose-200' : 'text-amber-100'}>
                        <b>[{i.severity === 'error' ? '오류' : '경고'}]</b> {i.scenario} · {i.label} — {i.detail}
                    </li>
                ))}
            </ul>
        </div>
    );
};

export default WalkCheckTester;
