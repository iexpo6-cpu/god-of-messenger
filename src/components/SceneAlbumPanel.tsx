/**
 * 추억 앨범 — 지금까지 본 큰 장면(결혼·탄생·죽음·항복·성인식 등)을 다시 본다.
 * 장면은 캐릭터별로 브라우저에 저장된다 (scenePreferences).
 */
import { gameConfirm } from '../services/gameDialog';
import React, { useMemo, useState } from 'react';
import { Character } from '../types';
import EventSceneStage from './EventSceneStage';
import { AlbumEntry, loadSceneAlbum, removeSceneFromAlbum } from '../services/scenePreferences';

const SceneAlbumPanel: React.FC<{ character: Character }> = ({ character }) => {
    const charId = (character as any)?.id;
    const [version, setVersion] = useState(0);
    // 저장 파일의 앨범이 브라우저 앨범에 합쳐지면(character.sceneAlbum 변화) 다시 읽는다
    const album = useMemo(() => loadSceneAlbum(charId), [charId, version, character?.sceneAlbum]);
    const [playing, setPlaying] = useState<AlbumEntry | null>(null);

    return (
        <div className="max-w-4xl mx-auto space-y-4 animate-in fade-in duration-200">
            {playing && (
                <EventSceneStage
                    key={playing.id}
                    script={playing.script}
                    character={character}
                    onDone={() => setPlaying(null)}
                    finishLabel="앨범으로"
                    approachText="그날의 기억이 떠오른다…"
                    zIndex={1300}
                    replay
                />
            )}
            <div className="bg-[#eef1f6] p-3 rounded-xl border border-[#c3cdda] text-[11px] text-[#5b6a82]">
                결혼·탄생·이별·항복·성인식처럼 인생의 큰 장면이 자동으로 남습니다. 카드를 누르면 그날의 장면을 다시 볼 수 있어요. (이 브라우저에 저장, 최근 60장)
            </div>
            {album.length === 0 ? (
                <div className="text-center py-16 text-[#6b7a90] text-sm">
                    <div className="text-4xl mb-2 opacity-40">🎞️</div>
                    아직 앨범에 남은 장면이 없습니다.
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {album.map(e => (
                        <div
                            key={e.id}
                            className="group relative p-3 rounded-xl bg-[#eef1f6] border border-[#c3cdda] hover:border-amber-400 cursor-pointer transition-colors"
                            onClick={() => setPlaying(e)}
                        >
                            <div className="flex items-start gap-3">
                                <div className="text-3xl leading-none shrink-0">{e.script.emoji}</div>
                                <div className="min-w-0 flex-1">
                                    <div className="text-sm font-bold text-amber-700 truncate">{e.script.title}</div>
                                    <div className="text-[10px] text-[#6b7a90] mt-0.5">{e.gameDate || '날짜 미상'}</div>
                                    <div className="text-[11px] text-[#5b6a82] mt-1 line-clamp-2">
                                        {e.script.lines.find(l => l.speaker !== 'narrator')?.text || e.script.lines[0]?.text}
                                    </div>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={async ev => {
                                    ev.stopPropagation();
                                    if (!(await gameConfirm(`'${e.script.title}' 장면을 앨범에서 지울까요?`))) return;
                                    removeSceneFromAlbum(charId, e.id);
                                    setVersion(v => v + 1);
                                }}
                                className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 px-1.5 py-0.5 rounded bg-white border border-[#c3cdda] text-[10px] text-[#5b6a82] hover:text-rose-700"
                            >
                                지우기
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default SceneAlbumPanel;
