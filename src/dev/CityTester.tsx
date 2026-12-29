/**
 * 도시 테스터 (개발 서버 전용): http://localhost:3010/?tester=city&region=신계&nation=신계&city=태양의 사자의 성전&tier=Town
 * 저장 데이터 없이 임시 캐릭터로 원하는 지역·도시의 도시 캔버스(CityRpgCanvas)를 바로 연다.
 * 그림 맵 점검용이며, 시설 입장·전투·이동은 로그로만 남고 아무것도 저장하지 않는다.
 */
import React, { useMemo, useState } from 'react';
import CityRpgCanvas from '../components/CityRpgCanvas';
import DistrictRpgCanvas from '../components/DistrictRpgCanvas';
import FactionCompoundCanvas from '../components/FactionCompoundCanvas';
import RaceHubCanvas from '../components/RaceHubCanvas';
import OutskirtsRpgCanvas from '../components/OutskirtsRpgCanvas';
import RegionalAdminCanvas from '../components/RegionalAdminCanvas';
import OverlandExploreCanvas from '../components/map/OverlandExploreCanvas';
import SportsDayCanvas from '../components/school/SportsDayCanvas';
import FestivalStageCanvas from '../components/school/FestivalStageCanvas';
import ClubLeagueCanvas from '../components/school/ClubLeagueCanvas';
import FieldPracticeCanvas from '../components/school/FieldPracticeCanvas';
import ChallengeLobbyCanvas from '../components/ChallengeLobbyCanvas';
import { buildLeagueBracket } from '../services/middleSchoolEventService';
import FacilityInteriorCanvas from '../components/FacilityInteriorCanvas';
import { CityGateOutskirtsCanvas } from '../components/map/CityGateOutskirtsCanvas';
import BaseRpgCanvas from '../components/BaseRpgCanvas';
import CriminalResolutionFlow from '../components/CriminalResolutionFlow';
import TempleRpgCanvas from '../components/TempleRpgCanvas';
import MagyeDominionCanvas from '../components/MagyeDominionCanvas';
import { INITIAL_CHARACTER, INITIAL_BASE, TIER_DISTRICTS } from '../constants';
import type { Character, CityTier, DistrictType } from '../types';
import { getRandomEncounterAt, EncounterPlace } from '../services/randomEncounterService';
import { getPersonLocation } from '../utils/personLocation';

const CityTester: React.FC = () => {
    const q = new URLSearchParams(window.location.search);
    const region = q.get('region') || '신계';
    const nation = q.get('nation') || '신계';
    const city = q.get('city') || '신의 거처';
    const tier = (q.get('tier') as CityTier) || 'Town';
    const [log, setLog] = useState<string[]>([]);
    const push = (m: string) => setLog(prev => [m, ...prev].slice(0, 6));

    const character = useMemo<Character>(() => {
        const base = INITIAL_CHARACTER as Character;
        // ?fac=airfield:5,artificial_lab:3 : 기지 시험 화면에 시설을 레벨까지 지정해 세운다
        const facQ = (new URLSearchParams(window.location.search).get('fac') || '').split(',').filter(Boolean);
        let baseData: any = base.base;
        if (facQ.length) {
            const seed: any = base.base || INITIAL_BASE;
            const grid = Math.max(seed.gridSize || 3, 5);
            const layout = [...(seed.layout || [])];
            const used = new Set(layout.map((f: any) => `${f.x},${f.y}`));
            facQ.forEach(spec => {
                const [type, lv] = spec.split(':');
                for (let y = 0; y < grid; y++) {
                    for (let x = 0; x < grid; x++) {
                        if (used.has(`${x},${y}`) || layout.some((f: any) => f.type === type)) continue;
                        used.add(`${x},${y}`);
                        layout.push({ id: `${type}_tester`, type, level: Number(lv) || 1, x, y, width: 1, height: 1 } as any);
                    }
                }
            });
            baseData = { ...seed, gridSize: grid, layout };
        }
        // ?size=40 : 기지 시험 화면의 영지를 그 크기로
        const sizeQ = Number(new URLSearchParams(window.location.search).get('size') || 0);
        if (sizeQ) baseData = { ...(baseData || INITIAL_BASE), mapWidth: sizeQ, mapHeight: sizeQ };
        const ch = {
            ...base,
            id: 'city_tester',
            name: '테스터',
            level: 60,
            base: baseData,
            // ?job=태양의 사자 : 시험 캐릭터에 직업을 줘서 신전 시설에 들어가 보게 한다
            ...(q.get('job') ? { job: q.get('job') as any } : {}),
            currentLocation: { region, nation, city } as any,
        } as Character;

        // ?encplace=gate|outskirts|temple : 그 장소에 우연한 만남이 생기는 날짜와 인연(한유진)을 자동으로 맞춘다
        const encPlace = q.get('encplace') as EncounterPlace | null;
        if (encPlace) {
            const loc = { region, nation, city };
            let friend: any = null;
            for (let i = 0; i < 6000 && !friend; i++) {
                const cand: any = encPlace === 'temple'
                    ? { id: `enc_friend_${i}`, name: '한유진', gender: '여성', race: '인간', origin: 'Temple', originName: '양의 기운의 성전', level: 12 }
                    : { id: `enc_friend_${i}`, name: '한유진', gender: '여성', race: '인간', nation, level: 12 };
                const l = getPersonLocation(cand, ch);
                if (l.nation === nation && l.city === city) friend = cand;
            }
            if (friend) {
                const withFriend = {
                    ...ch,
                    socialNetwork: [friend],
                    base: { ...(ch.base || {}), templeVisitors: { [city]: [friend] } } as any,
                } as Character;
                for (let d = 0; d < 1200; d++) {
                    const date = new Date(Date.UTC(2000, 2, 2 + d)).toISOString().slice(0, 10);
                    const probe = { ...withFriend, currentDate: date } as Character;
                    if (getRandomEncounterAt(probe, loc as any, encPlace)) return probe;
                }
            }
        }
        return ch;
    }, [region, nation, city]);

    // ?tester=city&view=district&district=Commercial&region=유럽&nation=영국&city=런던 : 상점 지구 캔버스
    const view = q.get('view');
    const districtKind = (q.get('district') as 'Commercial' | 'Residential' | 'RoyalCourt') || 'Commercial';

    const districts = TIER_DISTRICTS[(q.get('tier') || 'Town') as keyof typeof TIER_DISTRICTS] as DistrictType[];

    return (
        <div style={{ position: 'fixed', inset: 0, background: '#000' }}>
            {view === 'challengelobby' ? (
                <ChallengeLobbyCanvas
                    character={character}
                    mode={(q.get('mode') as any) || 'abyss_tower'}
                    title="무한 심연의 탑 로비"
                    subtitle="심연의 시련을 마주할 도전자들이 모이는 전당"
                    cheerText="도전자여, 심연의 끝을 증명하라!"
                    npcs={[
                        { id: 'boss_1', name: '심연의 수호자', role: '탑 관리자', tx: 12, ty: 5, dir: 'down', gender: 'male', dialogue: '준비가 되었다면 도전하라.', kind: 'boss', actionLabel: '도전 시작', onAction: () => push('도전 시작') },
                        { id: 'challenger_1', name: '카일', role: '도전자', tx: 8, ty: 9, dir: 'right', gender: 'male', dialogue: '이번엔 100층을 넘기겠다.', kind: 'challenger' },
                    ]}
                    onClose={() => push('로비 닫기')}
                />
            ) : view === 'sportsday' ? (
                <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
                    <SportsDayCanvas
                        character={character}
                        team="청군"
                        partners={[]}
                        opponents={[]}
                        onFinish={() => push('운동회 종료')}
                    />
                </div>
            ) : view === 'festival' ? (
                <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
                    <FestivalStageCanvas
                        character={character}
                        kind={(q.get('kind') as 'music' | 'play' | 'magic') || 'play'}
                        partner={null}
                        onFinish={() => push('학예회 종료')}
                    />
                </div>
            ) : view === 'clubleague' ? (
                <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
                    <ClubLeagueCanvas
                        character={character}
                        partners={[]}
                        bracket={buildLeagueBracket(character)}
                        onFinish={() => push('동아리 대항전 종료')}
                    />
                </div>
            ) : view === 'fieldpractice' ? (
                <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
                    <FieldPracticeCanvas
                        character={character}
                        onFinish={() => push('교외 현장 실습 종료')}
                    />
                </div>
            ) : view === 'racehub' ? (
                // ?tester=city&view=racehub&kind=elf|beast|demon
                <RaceHubCanvas
                    character={character}
                    kind={(q.get('kind') as 'elf' | 'beast' | 'demon') || 'elf'}
                    region={region}
                    nation={nation}
                    city={city}
                    onExitToCity={() => push('도시 광장으로 나감')}
                    onUpdateCharacter={() => push('캐릭터 변경(저장 안 함)')}
                />
            ) : view === 'base' ? (
                // ?tester=city&view=base&region=아시아&nation=대한민국&city=서울 (기지 캔버스, 저장 안 함)
                <BaseRpgCanvas
                    character={character}
                    onExitToCity={() => push('도시로 나감')}
                    onOpenBaseModal={(sub) => push(`기지 메뉴: ${sub ?? ''}`)}
                    onUpdateCharacter={() => push('캐릭터 변경(저장 안 함)')}
                />
            ) : view === 'criminal' ? (
                // ?tester=city&view=criminal : 수배범 처분 흐름(관아 지하 감옥 → 처분 창)
                <CriminalResolutionFlow
                    character={character}
                    criminal={{
                        id: 'crim_tester_1',
                        name: '붉은 칼날 바르칸',
                        title: '피의 도살자',
                        nation: '대한민국',
                        gender: '남성',
                        infamy: 320,
                        level: 45,
                        shinryokuType: '화염',
                        classType: '검사',
                        description: '마을 세 곳을 불태운 악명 높은 현상범',
                        rewardGold: 50000,
                        rewardExp: 8000,
                        rewardReputation: 120,
                        skills: []
                    } as any}
                    onClose={() => push('처분 창 닫힘')}
                    onUpdateCharacter={() => push('캐릭터 변경(저장 안 함)')}
                />
            ) : view === 'gate' ? (
                // ?tester=city&view=gate&region=아시아&nation=대한민국&city=서울 (도시 외곽 성문 허브)
                <CityGateOutskirtsCanvas
                    character={character}
                    region={region}
                    nation={nation}
                    city={city}
                    onBackToCity={() => push('도시로 귀환')}
                    onEnterOverland={() => push('도보 탐험 필드로')}
                    onBoardTransport={(kind) => push(`탑승: ${kind}`)}
                    onExitToAtlas={() => push('세계지도로')}
                    onOpenHuntingGround={() => push('사냥터')}
                    onOpenDungeon={() => push('던전')}
                    onUpdateCharacter={() => push('캐릭터 변경(저장 안 함)')}
                />
            ) : view === 'outskirts' ? (
                // ?tester=city&view=outskirts&region=신계&nation=신계&city=...
                <OutskirtsRpgCanvas
                    character={character}
                    region={region}
                    nation={nation}
                    city={city}
                    onExitToCity={() => push('도시로 귀환')}
                    onEnterField={(id, lo, hi) => push(`사냥터 입장: ${id} (Lv ${lo}~${hi})`)}
                    onUpdateCharacter={() => push('캐릭터 변경(저장 안 함)')}
                />
            ) : view === 'overland' ? (
                // ?tester=city&view=overland&region=유럽&nation=영국&city=런던 (도보탐험 필드)
                <OverlandExploreCanvas
                    character={character}
                    region={region}
                    nation={nation}
                    onArriveCity={() => push('도시 도착')}
                    onApplyExploreDelta={() => push('탐험 보상(저장 안 함)')}
                    onTriggerBattle={() => push('전투 시작')}
                    onExitToAtlas={() => push('세계지도로')}
                />
            ) : view === 'facility' ? (
                // ?tester=city&view=facility&type=workshop&level=1 (기지 시설 내부)
                <FacilityInteriorCanvas
                    character={character}
                    facility={{
                        id: `fac_${q.get('type') || 'workshop'}`,
                        instanceId: `fac_${q.get('type') || 'workshop'}_1`,
                        facilityType: q.get('type') || 'workshop',
                        label: q.get('type') || 'workshop',
                        subLabel: '',
                        level: Number(q.get('level') || '1'),
                        tileX: 0, tileY: 0, tileW: 2, tileH: 2, doorX: 0, doorY: 0,
                        underConstruction: false,
                        iconText: '🛠️',
                        accentColor: '#eab308',
                        assignedNames: []
                    } as any}
                    onExitToBase={() => push('시설 나감')}
                    onOpenBaseModal={(s?: string) => push(`시설 창 열기: ${s || ''}`)}
                />
            ) : view === 'admin' ? (
                // ?tester=city&view=admin&capital=1
                <RegionalAdminCanvas
                    character={character}
                    region={region}
                    nation={nation}
                    city={city}
                    isCapital={q.get('capital') === '1'}
                    onUpdateCharacter={() => push('캐릭터 변경(저장 안 함)')}
                    onClose={() => push('행정청 나감')}
                />
            ) : view === 'faction' ? (
                <FactionCompoundCanvas
                    character={character}
                    kind={q.get('kind') === 'Military' ? 'Military' : 'Mercenary'}
                    region={region}
                    nation={nation}
                    city={city}
                    onExitToCity={() => push('도시 광장으로 나감')}
                    onUpdateCharacter={() => push('캐릭터 변경(저장 안 함)')}
                />
            ) : view === 'temple' ? (
                // ?tester=city&view=temple&region=신계&nation=신계&city=태양의 사자의 성전 : 신계 신전 캔버스
                <TempleRpgCanvas
                    character={character}
                    region={region}
                    nation={nation}
                    city={city}
                    onExitToCity={() => push('신전 밖으로 나감')}
                    onUpdateCharacter={() => push('캐릭터 변경(저장 안 함)')}
                    onAction={(a: string) => push(`행동: ${a}`)}
                />
            ) : view === 'domain' ? (
                // ?tester=city&view=domain&region=마계&nation=마계&city=블러드문 : 마계 영지 캔버스
                <MagyeDominionCanvas
                    character={character}
                    region={region}
                    nation={nation}
                    city={city}
                    onExitToCity={() => push('영지 밖으로 나감')}
                    onUpdateCharacter={() => push('캐릭터 변경(저장 안 함)')}
                    onAction={(a: string) => push(`행동: ${a}`)}
                />
            ) : view === 'district' ? (
                <DistrictRpgCanvas
                    character={character}
                    district={districtKind}
                    region={region}
                    nation={nation}
                    city={city}
                    tier={tier}
                    onExitToCity={() => push('도시 광장으로 나감')}
                    onUpdateCharacter={() => push('캐릭터 변경(저장 안 함)')}
                />
            ) : (
            <CityRpgCanvas
                character={character}
                region={region}
                nation={nation}
                city={city}
                tier={tier}
                activeDistricts={districts}
                hasBaseInCurrentLocation={false}
                isElfNation={false}
                isBeastNation={false}
                isDemonNation={false}
                canOpenTranscendentArena={city === '신의 거처'}
                canOpenAbyssTower={city === '임페리얼'}
                timePeriod="morning"
                timeLabel="아침"
                currentTime="09:00"
                isMythicBoss={false}
                onEnterCity={(d, h) => push(`시설 입장: ${String(d)}${h ? ' (사냥터)' : ''}`)}
                onOpenDungeon={() => push('던전 열기')}
                onOpenMap={() => push('월드맵 열기 (성문)')}
                onOpenTranscendentArena={() => push('초월 아레나')}
                onOpenAbyssTower={() => push('무한 심연 탑')}
            />
            )}
            <div
                id="city-tester-log"
                style={{ position: 'fixed', left: 8, top: 8, color: '#fde68a', font: '12px monospace', background: 'rgba(0,0,0,.6)', padding: 6, borderRadius: 6, zIndex: 9999, pointerEvents: 'none' }}
            >
                {city} / {tier} {log.map((l, i) => (<div key={i}>{l}</div>))}
            </div>
        </div>
    );
};

export default CityTester;
