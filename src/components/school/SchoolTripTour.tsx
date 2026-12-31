/**
 * 고급학교 수학여행 — 행선지 도시를 실제 도시 캔버스(CityMapBoard)로 걸어 다니며 견학
 *  - 상업지구에 처음 들어가면 특산품 거리 (특산품 최대 3개)
 *  - 거주지구에 처음 들어가면 현지 학생과 만남 (연락처 교환 → 친구)
 *  - 학교 지구에 들어가면 현지 고급학교 견학 (둘러보기만, 학교 활동은 하지 않음)
 *  - 도시 거리에서 📸 기념사진
 *  - 🚌 집합 버튼으로 여행 종료
 * 여행 중 상점 이용 등 실제 변화는 저장하되 현재 위치는 원래 도시로 유지한다.
 */
import React, { useMemo, useRef, useState } from 'react';
import { Character, SimpleStudent } from '../../types';
import CityMapBoard from '../CityMapBoard';
import IncidentStage from './incident/IncidentStage';
import { buildTripIncident, TRIP_SCENES, TripSceneId } from './incident/tripScenes';
import { getIncidentCheckChance } from '../../services/schoolIncidentService';
import { generateName, getRaceByNation } from '../../utils';
import type { SchoolTripOutcome, TripDestination } from '../../services/highSchoolEventService';
import { specialtyArt } from '../../services/highSchoolEventService';

interface Props {
    character: Character;
    dest: TripDestination;
    onUpdateCharacter: (nextChar: Character, logMsg: string) => void;
    onFinish: (o: SchoolTripOutcome) => void;
}

const DISTRICT_NAME: Record<string, string> = {
    Commercial: '상업지구',
    Residential: '거주지구',
    Academic: '현지 학교',
    Mercenary: '용병 길드',
    Military: '군 주둔지',
    RoyalCourt: '왕궁',
    Outskirts: '성 밖 사냥터',
    Gate: '성문 밖',
    Tiled: '다른 지역'
};

const SchoolTripTour: React.FC<Props> = ({ character, dest, onUpdateCharacter, onFinish }) => {
    const homeLoc = character.currentLocation;
    const tripChar = useMemo<Character>(
        () => ({ ...character, currentLocation: { ...(character.currentLocation as any), region: dest.region, nation: dest.nation, city: dest.city } }),
        [character, dest]
    );
    const local = useMemo<SimpleStudent>(() => {
        const female = Math.random() < 0.5;
        return {
            id: `trip_local_${Date.now()}`,
            name: generateName(dest.nation, female ? 'female' : 'male'),
            gender: female ? 'female' : 'male',
            race: getRaceByNation(dest.nation),
            level: 30 + Math.floor(Math.random() * 15),
            affection: 0,
            memories: [`${dest.nation} ${dest.city} 거주지구에 사는 고급학교 학생`]
        } as unknown as SimpleStudent;
    }, [dest]);
    const mates = (character.schoolData?.classmates || []).filter(c => !c.isDead).slice(0, 2).map(c => c.name);

    const [visited, setVisited] = useState<string[]>([]);
    const [inDistrict, setInDistrict] = useState<string | null>(null);
    const [souvenirs, setSouvenirs] = useState<string[]>([]);
    const [friend, setFriend] = useState<SimpleStudent | null>(null);
    const [photo, setPhoto] = useState(false);
    const [event, setEvent] = useState<'market' | 'local' | 'school' | 'photo' | 'gather' | null>(null);
    const [pickSouvenir, setPickSouvenir] = useState<string[]>([]);
    /** 지금 보고 있는 장면. 끝나면 이어지는 창을 연다 */
    const [scene, setScene] = useState<TripSceneId | null>(null);
    const [photoGood, setPhotoGood] = useState<boolean | null>(null);
    const bonusRef = useRef(0);
    const thief = useMemo(() => ({ name: '소매치기', gender: 'male', age: '14세', race: getRaceByNation(dest.nation) }), [dest]);
    const mateInfo = (character.schoolData?.classmates || []).find(c => !c.isDead) || { id: undefined, name: '짝꿍' };
    const [showList, setShowList] = useState(true);
    const [toast, setToast] = useState<string | null>(null);
    const toastTimer = useRef<number | null>(null);

    const showToast = (msg: string) => {
        setToast(msg);
        if (toastTimer.current) window.clearTimeout(toastTimer.current);
        toastTimer.current = window.setTimeout(() => setToast(null), 2600);
    };

    const outcome = (): SchoolTripOutcome => ({
        dest,
        bonusRep: bonusRef.current,
        locals: Math.min(3, visited.length + (friend ? 1 : 0)),
        souvenirs,
        photo,
        friend
    });

    const takePhoto = () => {
        if (photo) return;
        setScene('photo');
        setPhoto(true);
    };

    const resolveScene = (id: TripSceneId, optionIdx: number, forced?: boolean) => {
        const def = TRIP_SCENES[id];
        const played = !!def.script.games?.[optionIdx];
        const passed = forced ?? (!played || Math.random() < getIncidentCheckChance(character, 'agi'));
        const bonus = played && passed ? def.bonus : 0;
        bonusRef.current += bonus;
        if (id === 'photo') setPhotoGood(played ? passed : null);
        return {
            character,
            resultText: !played ? def.pass : passed ? def.success : def.fail,
            effectText: bonus ? `평판 +${bonus} (돌아가서 반영)` : '',
            tone: (bonus ? 'positive' : 'neutral') as 'positive' | 'neutral',
            passed,
            taskLogs: [] as string[]
        };
    };

    const endScene = () => {
        const id = scene;
        setScene(null);
        if (id === 'bus') onFinish(outcome());
        else if (id) setEvent(id);
    };

    const checklist = [
        { done: visited.includes('Commercial'), text: '🏪 상업지구 특산품 거리' },
        { done: visited.includes('Residential'), text: `🏠 거주지구에서 현지 학생 만나기${friend ? ' ✓친구' : ''}` },
        { done: visited.includes('Academic'), text: '🏫 현지 고급학교 견학' },
        { done: souvenirs.length > 0, text: `🎁 특산품 ${souvenirs.length}/3` },
        { done: photo, text: '📸 도시 거리에서 기념사진' }
    ];
    const insight = Math.min(3, visited.length + (friend ? 1 : 0)) + souvenirs.length + (photo ? 1 : 0);

    return (
        <div className="fixed inset-0 z-[1080] bg-[#0b1220] flex flex-col">
            <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 bg-[#0c1324] border-b border-amber-400/20">
                <span className="text-[11px] sm:text-xs font-black text-amber-100 truncate">
                    ✈ 수학여행 · {dest.nation} {dest.city}{inDistrict ? ` · ${DISTRICT_NAME[inDistrict] || inDistrict}` : ''}
                </span>
                <div className="shrink-0 flex items-center gap-1.5">
                    <button onClick={() => setShowList(v => !v)} className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-amber-400/40 text-amber-100 text-[11px] font-black">
                        📋 견문 {insight}/7 {showList ? '▴' : '▾'}
                    </button>
                    <button
                        onClick={() => (inDistrict ? showToast('기념사진은 도시 거리(구역 밖)에서 찍을 수 있어요.') : takePhoto())}
                        disabled={photo}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black ${photo ? 'bg-slate-800 text-slate-500' : 'bg-sky-500 text-white'}`}
                    >
                        {photo ? '📸 완료' : '📸 기념사진'}
                    </button>
                    <button onClick={() => setEvent('gather')} className="px-3 py-1.5 rounded-lg bg-yellow-400 text-slate-950 text-[11px] font-black">
                        🚌 버스 집합
                    </button>
                </div>
            </div>
            <div className="relative flex-1 min-h-0 flex flex-col">
                <CityMapBoard
                    character={tripChar}
                    pauseEncounters
                    onEnterCity={() => showToast('수학여행 일정에 없는 곳이에요.')}
                    onOpenDungeon={() => showToast('수학여행 중에는 던전에 갈 수 없어요.')}
                    onOpenMap={() => setEvent('gather')}
                    onUpdateCharacter={(n, msg) => onUpdateCharacter({ ...n, currentLocation: homeLoc } as Character, msg)}
                    tripMode={{
                        allowedDistricts: ['Commercial', 'Residential', 'Academic'],
                        onEnterDistrict: d => {
                            setInDistrict(d);
                            setShowList(false);
                            if (visited.includes(d)) return;
                            setVisited(v => [...v, d]);
                            if (d === 'Commercial') { setPickSouvenir(dest.specialties.slice(0, 3).map(s => s.name)); setScene('market'); }
                            if (d === 'Residential') setScene('local');
                            if (d === 'Academic') setEvent('school');
                        },
                        onReturnToCity: () => setInDistrict(null),
                        onBlocked: d => showToast(`선생님: "${DISTRICT_NAME[d] || '그곳'}은(는) 수학여행 일정에 없어! 상업지구·거주지구·학교를 둘러보자."`)
                    }}
                />

                {/* 수학여행 체크리스트 */}
                {showList && <div className="absolute top-2 right-2 z-[60] w-56 bg-slate-950/88 border border-amber-400/30 rounded-xl p-2.5 text-[11px] space-y-1 shadow-xl">
                    <div className="font-black text-amber-200">✈ {dest.city} 견학 · 견문 {insight}/7</div>
                    {checklist.map((c, i) => (
                        <div key={i} className={c.done ? 'text-emerald-300' : 'text-slate-300'}>{c.done ? '✅' : '⬜'} {c.text}</div>
                    ))}
                    <button onClick={() => setShowList(false)} className="mt-1 w-full py-1 rounded-lg bg-slate-800 text-slate-300 font-bold">닫기</button>
                </div>}

                {toast && (
                    <div className="absolute top-14 left-1/2 -translate-x-1/2 z-[70] max-w-[90%] px-4 py-2 rounded-xl bg-slate-900/95 border border-amber-400/40 text-xs font-bold text-amber-100 shadow-xl text-center">
                        {toast}
                    </div>
                )}

                {scene && (
                    <IncidentStage
                        key={scene}
                        character={character}
                        incident={buildTripIncident(scene, character.name, mateInfo, scene === 'market' ? thief.name : local.name)}
                        script={TRIP_SCENES[scene].script}
                        guest={scene === 'market' ? thief : (local as any)}
                        onResolve={(i, p) => resolveScene(scene, i, p)}
                        onClose={endScene}
                    />
                )}

                {event && (
                    <div className="game-overlay absolute inset-0 z-[90] flex items-center justify-center bg-black/55 p-4">
                        <div className="w-full max-w-md bg-[#0c1324]/95 border border-amber-400/40 rounded-2xl p-5 shadow-2xl space-y-3">
                            {event === 'market' && (
                                <>
                                    <div className="text-lg font-black text-amber-200 text-center">🏪 {dest.city} 상업지구 · 특산품 거리</div>
                                    <p className="text-xs text-slate-300 text-center">"수학여행 왔구나! 하나씩 맛보고 가렴." 상인들이 특산품을 내밉니다. (최대 3개)</p>
                                    <div className="grid grid-cols-2 gap-2">
                                        {dest.specialties.map(sp => {
                                            const on = pickSouvenir.includes(sp.name);
                                            return (
                                                <button
                                                    key={sp.name}
                                                    onClick={() => setPickSouvenir(p => (on ? p.filter(x => x !== sp.name) : p.length >= 3 ? p : [...p, sp.name]))}
                                                    className={`p-2.5 rounded-xl border text-left text-xs ${on ? 'bg-amber-500/20 border-amber-400 text-amber-50' : 'bg-white/5 border-white/10 text-slate-300'}`}
                                                >
                                                    <img src={specialtyArt(sp.name)} alt="" className="w-16 h-16 mx-auto object-contain drop-shadow" />
                                                    <div className="font-bold">{sp.name}{on ? ' ✓' : ''}</div>
                                                    <div className="text-[10px] text-slate-400">{sp.desc}</div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <button
                                        onClick={() => { setSouvenirs(pickSouvenir); setEvent(null); showToast(`🎁 특산품 ${pickSouvenir.length}개를 받았다! 상점도 자유롭게 구경해 보자.`); }}
                                        className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-sm"
                                    >
                                        특산품 받기 ({pickSouvenir.length}/3)
                                    </button>
                                </>
                            )}
                            {event === 'local' && (
                                <>
                                    <div className="text-lg font-black text-sky-200 text-center">🏠 {dest.city} 거주지구</div>
                                    <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-xs text-slate-200 space-y-1.5">
                                        <div><b className="text-sky-200">{local.name}</b>: "{dest.greeting} 혹시 {homeLoc?.nation || '이웃 나라'}에서 수학여행 온 학생이야?"</div>
                                        <div><b className="text-amber-200">{character.name}</b>: "응, {homeLoc?.city || '우리 도시'}에서 왔어. 여기 사람들은 어떻게 지내?"</div>
                                        <div><b className="text-sky-200">{local.name}</b>: "이 골목이 우리 동네야. 저녁엔 다들 광장에 나와서 놀아. 다음에 또 오면 내가 안내해 줄게!"</div>
                                    </div>
                                    <div className="flex gap-2">
                                        <button onClick={() => { setEvent(null); showToast(`${local.name}에게 손을 흔들고 헤어졌다.`); }} className="flex-1 py-2.5 rounded-xl bg-slate-700 text-white font-bold text-xs">
                                            인사만 하고 헤어지기
                                        </button>
                                        <button
                                            onClick={() => { setFriend(local); setEvent(null); showToast(`📱 ${local.name}와 연락처를 교환했다!`); }}
                                            className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 text-white font-black text-xs"
                                        >
                                            📱 연락처 교환
                                        </button>
                                    </div>
                                </>
                            )}
                            {event === 'school' && (
                                <>
                                    <div className="text-lg font-black text-emerald-200 text-center">🏫 {dest.city} 레귤러스 학교 지구</div>
                                    <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-xs text-slate-200 space-y-1.5">
                                        <div><b className="text-emerald-200">안내 위원</b>: "{homeLoc?.nation || '이웃 나라'}에서 온 수학여행단이죠? 환영합니다! 오늘은 고급학교를 자유롭게 둘러보셔도 돼요."</div>
                                        <div><b className="text-amber-200">담임 선생님</b>: "수업 중인 교실엔 함부로 들어가지 말고, 구경만 하는 거다. 우리 학교랑 뭐가 다른지 잘 봐 둬!"</div>
                                    </div>
                                    <div className="text-[11px] text-slate-400 text-center">고급학교 건물로 들어가 교정을 둘러보세요. 견학 중이라 수업·동아리 활동은 할 수 없습니다.</div>
                                    <button onClick={() => setEvent(null)} className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-sm">견학 시작</button>
                                </>
                            )}
                            {event === 'photo' && (
                                <>
                                    <div className="text-lg font-black text-sky-200 text-center">{photoGood === true ? '📸 인생 사진!' : photoGood === false ? '📸 엉망이지만 재밌는 사진' : '📸 찰칵!'}</div>
                                    <div className="p-4 rounded-xl bg-gradient-to-br from-sky-900/60 to-amber-900/40 border-4 border-white/80 text-center space-y-1">
                                        <div className="text-3xl">🏙</div>
                                        <div className="text-sm font-black text-white">{dest.city} · {dest.landmark}</div>
                                        <div className="text-[11px] text-slate-200">{[character.name, ...mates, '담임 선생님'].join(' · ')}</div>
                                        <div className="text-[10px] text-slate-400">{character.currentDate} 고급학교 수학여행</div>
                                    </div>
                                    <button onClick={() => setEvent(null)} className="w-full py-2.5 rounded-xl bg-sky-500 text-white font-black text-sm">계속 둘러보기</button>
                                </>
                            )}
                            {event === 'gather' && (
                                <>
                                    <div className="text-lg font-black text-yellow-200 text-center">🚌 버스 집합</div>
                                    <p className="text-xs text-slate-300 text-center">선생님: "자, 다들 버스 앞으로 모여! 수학여행을 마치고 돌아간다."</p>
                                    <div className="text-[11px] text-slate-400 text-center">현재 견문 {insight}/7 · 집합하면 다시 돌아올 수 없습니다.</div>
                                    <div className="flex gap-2">
                                        <button onClick={() => setEvent(null)} className="flex-1 py-2.5 rounded-xl bg-slate-700 text-white font-bold text-xs">조금 더 둘러보기</button>
                                        <button onClick={() => { setEvent(null); setScene('bus'); }} className="flex-1 py-2.5 rounded-xl bg-yellow-400 text-slate-950 font-black text-xs">집합해서 돌아가기</button>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default SchoolTripTour;
