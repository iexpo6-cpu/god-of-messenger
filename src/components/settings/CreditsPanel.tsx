import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import { loadLpcManifest, LpcCredit, getLpcAssetUrl } from '../../services/lpcPartsService';

/**
 * 설정 > 크레딧 탭.
 * LPC 파츠는 CC-BY / CC-BY-SA / OGA-BY 라이선스라 저작자 표기가 필수다.
 * 목록은 assets/lpc/manifest.json 의 credits 에서 읽는다 (scripts/lpc/build_lpc_parts.py 가 생성).
 */
const CreditsPanel: React.FC = () => {
    const [credits, setCredits] = useState<LpcCredit[] | null>(null);
    const [source, setSource] = useState('');
    const [error, setError] = useState('');
    const [query, setQuery] = useState('');

    useEffect(() => {
        let alive = true;
        loadLpcManifest()
            .then(m => {
                if (!alive) return;
                setCredits(m.credits);
                setSource(m.source);
            })
            .catch(err => alive && setError(err?.message || '크레딧을 불러오지 못했습니다.'));
        return () => {
            alive = false;
        };
    }, []);

    // 같은 저작자 묶음은 한 번만 보여 주고, 해당 파츠 경로를 모아 표시
    const grouped = useMemo(() => {
        if (!credits) return [];
        const map = new Map<string, { authors: string[]; licenses: Set<string>; urls: Set<string>; files: string[] }>();
        for (const c of credits) {
            const key = c.authors.join(', ') || '(저작자 미상)';
            const g = map.get(key) || { authors: c.authors, licenses: new Set(), urls: new Set(), files: [] };
            c.licenses.forEach(l => g.licenses.add(l));
            c.urls.forEach(u => g.urls.add(u));
            g.files.push(c.file || c.id);
            map.set(key, g);
        }
        const q = query.trim().toLowerCase();
        return Array.from(map.entries())
            .map(([key, g]) => ({ key, ...g }))
            .filter(g => !q || g.key.toLowerCase().includes(q) || g.files.some(f => f.toLowerCase().includes(q)))
            .sort((a, b) => b.files.length - a.files.length);
    }, [credits, query]);

    return (
        <div className="space-y-3 animate-in fade-in duration-150">
            <section className="bg-slate-900/50 border border-slate-800/90 rounded-xl p-3.5 sm:p-4 space-y-2 text-xs text-slate-300 leading-relaxed">
                <h3 className="font-bold text-sm text-slate-100">캐릭터 파츠 저작자 표기</h3>
                <p>
                    LPC 파츠 커스텀에 쓰이는 캐릭터 이미지는 Liberated Pixel Cup(LPC) 공동체 에셋을 이 게임의 3×4 시트 형식으로 변환한 것입니다.
                    각 파츠는 아래 저작자의 작품이며, 표시된 라이선스(CC0, CC-BY, CC-BY-SA, OGA-BY) 중 하나로 사용합니다.
                    CC-BY-SA 파츠를 합성한 캐릭터 이미지에도 같은 라이선스가 적용됩니다.
                </p>
                <div className="flex flex-wrap gap-3 text-[11px]">
                    {source && (
                        <a href={source} target="_blank" rel="noreferrer" className="text-cyan-300 hover:text-cyan-200 flex items-center gap-1">
                            <ExternalLink size={11} /> LPC 캐릭터 생성기 저장소
                        </a>
                    )}
                    <a href={getLpcAssetUrl('CREDITS.md')} target="_blank" rel="noreferrer" className="text-cyan-300 hover:text-cyan-200 flex items-center gap-1">
                        <ExternalLink size={11} /> 전체 크레딧 문서 (CREDITS.md)
                    </a>
                </div>
            </section>

            {error && <p className="text-[11px] text-rose-400 font-bold">{error}</p>}
            {!credits && !error && <p className="text-[11px] text-slate-400">크레딧을 불러오는 중...</p>}

            {credits && (
                <>
                    <label className="flex items-center gap-2 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs">
                        <Search size={13} className="text-slate-500" />
                        <input
                            value={query}
                            onChange={e => setQuery(e.target.value)}
                            placeholder="저작자 또는 파츠 이름으로 찾기"
                            className="flex-1 bg-transparent outline-none text-slate-200"
                        />
                        <span className="text-[10px] text-slate-500">{grouped.length}명/팀</span>
                    </label>
                    <div className="space-y-1.5 max-h-[50vh] overflow-y-auto custom-scrollbar pr-1">
                        {grouped.map(g => (
                            <div key={g.key} className="bg-slate-900/60 border border-slate-800 rounded-lg p-2.5 text-[11px] space-y-1">
                                <div className="font-bold text-slate-100">{g.key}</div>
                                <div className="text-amber-300">{Array.from(g.licenses).join(' · ')}</div>
                                <div className="text-slate-400 break-all">
                                    파츠 {g.files.length}개: {g.files.slice(0, 6).join(', ')}
                                    {g.files.length > 6 ? ` 외 ${g.files.length - 6}개` : ''}
                                </div>
                                {Array.from(g.urls).slice(0, 3).map(u => (
                                    <a key={u} href={u} target="_blank" rel="noreferrer" className="block text-cyan-400 hover:text-cyan-300 truncate">
                                        {u}
                                    </a>
                                ))}
                            </div>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
};

export default CreditsPanel;
