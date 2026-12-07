/**
 * 이야기 장면 설정: 전체 켜기/끄기, 종류별 끄기, 빠른 진행.
 * 설정은 scenePreferences(localStorage)에 바로 저장되며, 다음에 뜨는 장면부터 적용된다.
 */
import React, { useEffect, useState } from 'react';
import { Clapperboard } from 'lucide-react';
import { getScenePrefs, SCENE_CATEGORY_LABEL, SceneCategory, setScenePrefs, subscribeScenePrefs } from '../../services/scenePreferences';

const Toggle: React.FC<{ on: boolean; onChange: (v: boolean) => void; onLabel?: string; offLabel?: string; disabled?: boolean }> = ({
    on,
    onChange,
    onLabel = '켜기',
    offLabel = '끄기',
    disabled,
}) => (
    <div className={`flex bg-slate-900 rounded-lg p-0.5 border border-slate-800 shrink-0 ${disabled ? 'opacity-40 pointer-events-none' : ''}`}>
        <button type="button" onClick={() => onChange(true)} className={`px-3 py-1 text-[10px] font-bold rounded ${on ? 'bg-amber-600 text-white' : 'text-slate-500 hover:text-slate-300'}`}>
            {onLabel}
        </button>
        <button type="button" onClick={() => onChange(false)} className={`px-3 py-1 text-[10px] font-bold rounded ${!on ? 'bg-slate-800 text-amber-300' : 'text-slate-500 hover:text-slate-300'}`}>
            {offLabel}
        </button>
    </div>
);

const SceneSettingsPanel: React.FC = () => {
    const [prefs, setPrefs] = useState(getScenePrefs);
    useEffect(() => subscribeScenePrefs(setPrefs), []);

    return (
        <div className="p-2.5 bg-slate-950 border border-slate-800/90 rounded-xl space-y-2 pt-2">
            <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`p-1.5 rounded-lg border shrink-0 ${prefs.enabled ? 'bg-amber-950/60 border-amber-500/30 text-amber-400' : 'bg-slate-900 border-slate-700 text-slate-500'}`}>
                        <Clapperboard size={15} />
                    </div>
                    <div className="min-w-0">
                        <span className="text-xs font-bold text-slate-200 block truncate">이야기 장면 연출</span>
                        <span className="text-[10px] text-slate-400 block truncate">
                            {prefs.enabled ? '사건마다 인물이 등장하는 장면을 보여 줍니다' : '장면 없이 결과만 보여 줍니다'}
                        </span>
                    </div>
                </div>
                <Toggle on={prefs.enabled} onChange={v => setScenePrefs({ enabled: v })} />
            </div>

            <div className={`space-y-1.5 pl-2 border-l-2 border-slate-800 ${prefs.enabled ? '' : 'opacity-40'}`}>
                {(Object.keys(SCENE_CATEGORY_LABEL) as SceneCategory[]).map(cat => (
                    <div key={cat} className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                            <span className="text-[11px] font-bold text-slate-300 block truncate">{SCENE_CATEGORY_LABEL[cat].label}</span>
                            <span className="text-[9px] text-slate-500 block truncate">{SCENE_CATEGORY_LABEL[cat].desc}</span>
                        </div>
                        <Toggle
                            on={prefs.categories[cat] !== false}
                            onChange={v => setScenePrefs({ categories: { ...prefs.categories, [cat]: v } })}
                            onLabel="보기"
                            offLabel="숨김"
                            disabled={!prefs.enabled}
                        />
                    </div>
                ))}
                <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                        <span className="text-[11px] font-bold text-slate-300 block truncate">빠른 진행</span>
                        <span className="text-[9px] text-slate-500 block truncate">인물이 바로 등장하고 대사가 자동으로 넘어갑니다</span>
                    </div>
                    <Toggle on={prefs.fast} onChange={v => setScenePrefs({ fast: v })} disabled={!prefs.enabled} />
                </div>
                <p className="text-[9px] text-slate-500">
                    결혼·탄생·죽음·항복 같은 큰 사건은 종류별 숨김과 상관없이 보여 주고, 가문 연대기의 '추억 앨범'에 남습니다.
                </p>
            </div>
        </div>
    );
};

export default SceneSettingsPanel;
