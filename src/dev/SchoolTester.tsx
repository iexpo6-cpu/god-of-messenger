/**
 * 학교 테스터 (개발 서버 전용): http://localhost:3000/?tester=school
 * 저장 데이터 없이 테스트 학생으로 학교 광장·교정을 바로 열어 본다.
 * - 학부(초급·중급·고급)·학년·시작 위치(광장/교정)·시간대를 바꿔 학생 배치를 확인
 * - 교류·대련 등으로 바뀐 캐릭터는 이 화면 안에서만 유지되고 저장되지 않는다
 */
import React, { useMemo, useState } from 'react';
import SchoolCampusCanvas from '../components/SchoolCampusCanvas';
import { INITIAL_CHARACTER } from '../constants';
import { generateClassmates } from '../utils';
import type { Character } from '../types';

type Tier = 'Elementary' | 'Middle' | 'High';
const TIER_LABEL: Record<Tier, string> = { Elementary: '초급', Middle: '중급', High: '고급' };
const TIER_BASE_AGE: Record<Tier, number> = { Elementary: 10, Middle: 13, High: 16 };
const TIER_LEVEL: Record<Tier, number> = { Elementary: 5, Middle: 20, High: 38 };
const TIMES = ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '22:00'];

const makeTester = (tier: Tier, grade: number, time: string): Character => {
    const base = INITIAL_CHARACTER as Character;
    const year = parseInt(String(base.currentDate || '1000-03-02').slice(0, 4), 10) || 1000;
    const nation = base.currentLocation?.nation || base.nation;
    return {
        ...base,
        id: 'school_tester',
        name: '테스터',
        age: `${TIER_BASE_AGE[tier] + grade}세`,
        level: TIER_LEVEL[tier] + (grade - 1) * 5,
        currentTime: time,
        schoolData: {
            tier,
            grade,
            classNumber: 1,
            semester: 1,
            examsPassed: 0,
            classmates: generateClassmates(nation, 14, tier, grade, [], 1, undefined, false, year),
            rank: 15,
            reputation: 0,
            isGraduated: false,
            schoolName: `${base.currentLocation?.city || ''} ${TIER_LABEL[tier]} 레귤러스`,
            midtermPassed: false,
            finalPassed: false,
        } as any,
    } as Character;
};

/** 주소 인자로 특정 장면을 바로 연다: ?tester=school&region=유럽&nation=프랑스&city=파리&scene=in_dorm_hall&tier=Middle */
const URL_Q = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
const SCENE_PARAM = URL_Q.get('scene');
const URL_LOC = URL_Q.get('nation')
    ? { region: URL_Q.get('region') || '유럽', nation: URL_Q.get('nation') as string, city: URL_Q.get('city') || '파리' }
    : null;
const URL_TIER = (URL_Q.get('tier') as Tier | null) || null;

const sceneToState = (scene: string | null, tier: Tier) => {
    const base = { charId: 'school_tester', tier: null as Tier | null, room: null as string | null, dormRoom: null as any, clubRoom: null as string | null, classRoomSubject: null as string | null };
    if (!scene || scene === 'plaza') return base;
    base.tier = tier;
    if (scene === 'campus') return base;
    const clubs: Record<string, string> = { melee: '근접 무기부', ranged: '원거리 무기부', magic: '마법 공학부', council: '학생회', disc: '선도부' };
    switch (scene) {
        case 'in_office': return { ...base, room: 'Office' };
        case 'in_training': return { ...base, room: 'Training' };
        case 'in_library': return { ...base, room: 'Library' };
        case 'in_classroom_hall': return { ...base, room: 'Classroom' };
        case 'in_classroom_martial': return { ...base, room: 'Classroom', classRoomSubject: 'Combat' };
        case 'in_classroom_arcane': return { ...base, room: 'Classroom', classRoomSubject: 'Magic' };
        case 'in_classroom_divine': return { ...base, room: 'Classroom', classRoomSubject: 'Divine' };
        case 'in_dorm_hall': return { ...base, room: 'Dormitory' };
        case 'in_dorm_room_m': return { ...base, room: 'Dormitory', dormRoom: { gender: '남성', grade: 1, label: '남자 기숙사 1학년' } };
        case 'in_dorm_room_f': return { ...base, room: 'Dormitory', dormRoom: { gender: '여성', grade: 1, label: '여자 기숙사 1학년' } };
        case 'in_club_hall': return { ...base, room: 'Club' };
        default:
            if (scene.startsWith('in_club_')) return { ...base, room: 'Club', clubRoom: clubs[scene.replace('in_club_', '')] || null };
            return base;
    }
};

const SchoolTester: React.FC = () => {
    // 처음 한 번만, 주소의 장면 인자를 저장 상태로 써서 캔버스가 그 장면으로 열리게 한다
    useState(() => {
        if (SCENE_PARAM) {
            try {
                sessionStorage.setItem('shinryoku_school_campus_state', JSON.stringify(sceneToState(SCENE_PARAM, URL_TIER || 'Elementary')));
            } catch {}
        }
        return 0;
    });
    const [tier, setTier] = useState<Tier>(URL_TIER || 'Elementary');
    const [grade, setGrade] = useState(1);
    const [start, setStart] = useState<'plaza' | 'campus'>('plaza');
    const [time, setTime] = useState('10:00');
    const [seq, setSeq] = useState(0);
    const [character, setCharacter] = useState<Character>(() => makeTester('Elementary', 1, '10:00'));
    const [log, setLog] = useState<string[]>([]);

    const loc = URL_LOC || character.currentLocation || { region: '아시아', nation: '대한민국', city: '서울' };

    /** 설정을 바꾸면 테스트 학생을 새로 만들고 시작 위치로 다시 연다 */
    const reload = (next: { tier?: Tier; grade?: number; start?: 'plaza' | 'campus'; time?: string }) => {
        const t = next.tier ?? tier;
        const g = next.grade ?? grade;
        const s = next.start ?? start;
        const tm = next.time ?? time;
        setTier(t);
        setGrade(g);
        setStart(s);
        setTime(tm);
        try {
            sessionStorage.setItem(
                'shinryoku_school_campus_state',
                JSON.stringify({ charId: 'school_tester', tier: s === 'campus' ? t : null, room: null, dormRoom: null, clubRoom: null, classRoomSubject: null })
            );
        } catch {}
        setCharacter(makeTester(t, g, tm));
        setSeq(n => n + 1);
    };

    const classmatePreview = useMemo(
        () => (character.schoolData?.classmates || []).slice(0, 6).map(c => `${c.name}(${c.age})`).join(', '),
        [character.schoolData?.classmates]
    );

    const btn = (active: boolean) =>
        `px-2 py-1 rounded text-xs font-bold border ${active ? 'bg-indigo-600 border-indigo-400 text-white' : 'bg-[#16203a] border-amber-200/25 text-slate-300 hover:bg-slate-700'}`;

    return (
        <div className="w-screen h-screen flex flex-col bg-[#070b16] text-slate-200">
            <div className="flex flex-wrap items-center gap-3 px-3 py-2 border-b border-white/10 bg-[#0c1324]">
                <span className="text-sm font-bold text-amber-300">🧪 학교 테스터</span>
                <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-400">학부</span>
                    {(Object.keys(TIER_LABEL) as Tier[]).map(t => (
                        <button key={t} className={btn(tier === t)} onClick={() => reload({ tier: t })}>
                            {TIER_LABEL[t]}
                        </button>
                    ))}
                </div>
                <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-400">학년</span>
                    {[1, 2, 3].map(g => (
                        <button key={g} className={btn(grade === g)} onClick={() => reload({ grade: g })}>
                            {g}학년
                        </button>
                    ))}
                </div>
                <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-400">시작</span>
                    <button className={btn(start === 'plaza')} onClick={() => reload({ start: 'plaza' })}>광장</button>
                    <button className={btn(start === 'campus')} onClick={() => reload({ start: 'campus' })}>교정</button>
                </div>
                <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-400">시간</span>
                    {TIMES.map(tm => (
                        <button key={tm} className={btn(time === tm)} onClick={() => reload({ time: tm })}>
                            {tm}
                        </button>
                    ))}
                </div>
                <span className="text-[11px] text-slate-400 truncate">
                    테스터 {character.age} · 반 친구: {classmatePreview}
                </span>
            </div>
            <div className="flex-1 min-h-0 flex relative">
                <SchoolCampusCanvas
                    key={seq}
                    character={character}
                    region={loc.region}
                    nation={loc.nation}
                    city={loc.city}
                    onExitToCity={() => reload({ start: 'plaza' })}
                    onUpdateCharacter={(c, msg) => {
                        setCharacter(c);
                        if (msg) setLog(l => [msg, ...l].slice(0, 5));
                    }}
                    onAction={a => setLog(l => [`(행동) ${a}`, ...l].slice(0, 5))}
                    onStartBattle={(_e, type, source) => setLog(l => [`(전투 시작 — 테스터에선 생략) ${source || type || ''}`, ...l].slice(0, 5))}
                />
                {log.length > 0 && (
                    <div className="absolute bottom-2 left-2 max-w-md bg-black/80 border border-amber-200/15 rounded p-2 text-[11px] space-y-0.5 pointer-events-none">
                        {log.map((l, i) => (
                            <div key={i} className={i === 0 ? 'text-slate-100' : 'text-slate-500'}>{l}</div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default SchoolTester;
