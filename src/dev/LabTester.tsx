import React, { useEffect, useState } from 'react';
import { INITIAL_CHARACTER } from '../constants';
import { Character } from '../types';
import { GameStorage } from '../storage';
import { getSaveSlotKey } from '../utils';
import SkillVfxCustomLabModal from '../components/SkillVfxCustomLabModal';
import BaseModal from '../components/BaseModal';
import MapModal from '../components/MapModal';
import AlchemyModal from '../components/AlchemyModal';
import { CompanionStatusModal } from '../components/CompanionStatusModal';
import ResidentQuickCard from '../components/base/ResidentQuickCard';
import { createArtificialHuman, makeEmptyArtificialForm } from '../services/artificialHumanService';
import FacilityInteriorCanvas from '../components/FacilityInteriorCanvas';
import SpriteTransmutePanel from '../components/SpriteTransmutePanel';
import { ARMED_SPRITES } from '../data/armedSprites';
import MessengerViewer, { MESSENGERS } from './MessengerViewer';

/**
 * 스킬 커스텀 개조실 점검용 (?tester=lab&level=5)
 * - 기본: 가짜 캐릭터로 개조실만 바로 연다 (기지까지 가지 않고 탭별 오류 확인)
 * - ?slot=0 : 이 브라우저에 저장된 세이브 슬롯의 캐릭터로 연다 (실제 데이터에서만 나는 오류 재현용, 저장은 하지 않음)
 */
// 합쳐 보기 점검용 예시 이펙트: 제미나이로 만든 시트를 8프레임으로 자른 것 (assets/visuals/fx/)
const fxFrames = (name: string, ms: number) => Array.from({ length: 8 }, (_, i) => ({
    id: `${name}_${i + 1}`, imageUrl: `/assets/visuals/fx/${name}_${i + 1}.webp`, x: 0, y: 0, width: 256, height: 256, duration: ms, blendMode: 'screen' as const
}));
const fxAnim = (name: string, ms: number, extra: Record<string, unknown> = {}) => ({
    enabled: true, frames: fxFrames(name, ms), loopCount: 1, playbackSpeed: 1, playMode: 'target', renderMode: 'frame_only', ...extra
});

const makeFake = (): Character => ({
    ...(INITIAL_CHARACTER as Character),
    id: 'lab_tester',
    name: '테스터',
    // 저장 동작(위치·타격 칸 설정 등)을 시험할 수 있게 기지 자원을 넉넉히 둔다
    base: {
        ...((INITIAL_CHARACTER as any).base || {}),
        resources: { ...(((INITIAL_CHARACTER as any).base || {}).resources || {}), manaCrystal: 300, magicCrystal: 99, shinryoku_flower: 30, wood: 999, stone: 999, iron: 999, food: 999 },
        // ?art=N : 인공개조시설이 이미 N레벨로 설치된 상태로 시작 (없으면 미설치)
        facilityLevels: { ...(((INITIAL_CHARACTER as any).base || {}).facilityLevels || {}), ...(Number(new URLSearchParams(window.location.search).get('art')) > 0 ? { artificial_lab: Number(new URLSearchParams(window.location.search).get('art')) } : {}) },
        // 기지를 현재 도시에 둔다 (기지 출발 비행선 감면 시험용)
        location: (INITIAL_CHARACTER as any).currentLocation || { region: '아시아', nation: '대한민국', city: '서울' },
        // ?type=airfield 일 때 완공된 비행장을 기지에 둔다 (기지 창 시험용)
        layout: (() => {
            const params = new URLSearchParams(window.location.search);
            const type = params.get('type');
            const lv = Number(params.get('level') || 3);
            const baseLayout = ((INITIAL_CHARACTER as any).base || {}).layout || [];
            if (type === 'airfield') return [...baseLayout, { id: 'fac_airfield_1', type: 'airfield', level: lv, x: 2, y: 2, width: 5, height: 4 }];
            if (type === 'alchemy') return [...baseLayout, { id: 'fac_alchemy_1', type: 'alchemy', level: lv, x: 2, y: 2, width: 3, height: 3 }];
            return baseLayout;
        })(),
    },
    // 인공인간 시험: ?view=alchemy&type=alchemy&level=5
    // ?view=map&station=none&region=신계&nation=..&city=.. : 그 도시에서 지도를 열었을 때 확인
    ...(new URLSearchParams(window.location.search).get('region') ? (() => { const p = new URLSearchParams(window.location.search); return { level: 999, currentLocation: { region: p.get('region')!, nation: p.get('nation') || '', city: p.get('city') || '' } }; })() : {}),
    money: new URLSearchParams(window.location.search).get('view') === 'alchemy' || new URLSearchParams(window.location.search).get('view') === 'resident' ? 99999999 : (INITIAL_CHARACTER as any).money,
    skills: [
        { name: '시험 베기', description: '시험용 단일 공격', type: 'active', manaCost: 10, level: 1, frameAnimation: fxAnim('fx_slash', 60, { anchor: 'travel', hitFrame: 3 }) },
        { name: '시험 통합 베기', description: '시전 동작+이펙트를 한 그림으로 만든 통합 프레임 시험', type: 'active', manaCost: 15, level: 1, frameAnimation: fxAnim('fx_combo', 90, { combined: true, hitFrame: 5 }) },
        { name: '시험 폭발', description: '시험용 범위 공격', type: 'active', manaCost: 30, level: 1, frameAnimation: fxAnim('fx_burst', 75) },
        { name: '시험 치유', description: '시험용 회복', type: 'active', manaCost: 20, level: 1, frameAnimation: fxAnim('fx_heal', 90, { anchor: 'caster' }) },
    ],
} as any as Character);

// ?tester=lab&view=sprite : 스프라이트 변경 화면. 주인공(도트) + 무기를 그려 넣은 인물 + LPC 인물을 바꿔 가며 본다
const LPC_PARTS = [['body'], ['heads_human_male'], ['hair_plain'], ['torso_clothes_longsleeve', '#3b5b8c'], ['legs_pants', '#4a3a2c'], ['feet_boots_basic', '#3a2a20']];
const makeSpriteFake = (): Character => {
    const base: any = makeFake();
    const weapon = (weaponType: string, name: string) => ({ weapon: { id: `tester_${weaponType}`, name, weaponType } });
    const companion = (id: string, name: string, extra: Record<string, unknown>) => ({ ...base, id, name, companions: [], inactiveCompanions: [], level: 20, ...extra });
    return {
        ...base,
        rpgSpriteKey: 'europe_male',
        equipment: weapon('Sword', '시험 검'),
        // 몬스터 외형은 신의 사자 13명만 열어 둔다
        bestiary: Object.fromEntries(MESSENGERS.map(([, name]) => [name, { defeatedCount: 100 }])),
        companions: [
            companion('tester_armed', '무기 그림 인물', { rpgSpriteKey: Object.keys(ARMED_SPRITES)[0], equipment: weapon('Spear', '시험 창') }),
            companion('tester_lpc', 'LPC 인물', {
                rpgSpriteKey: undefined, equipment: weapon('Axe', '시험 도끼'),
                lpcAppearance: { bodyType: 'male', skinColor: '#f9d5ba', hairColor: '#7c4526', parts: LPC_PARTS.map(([partId, color]) => ({ partId, color })) }
            })
        ],
        inactiveCompanions: []
    } as Character;
};

export default function LabTester() {
    const q = new URLSearchParams(window.location.search);
    const level = Number(q.get('level') || 5);
    const slot = q.get('slot');
    const [character, setCharacter] = useState<Character | null>(slot === null ? (q.get('view') === 'sprite' ? makeSpriteFake() : makeFake()) : null);
    const [note, setNote] = useState('');
    const [open, setOpen] = useState(true);
    const [statusName, setStatusName] = useState<string | null>(null);

    useEffect(() => {
        if (slot === null) return;
        (async () => {
            try {
                const data: any = await GameStorage.get(getSaveSlotKey(Number(slot)));
                if (data?.character) {
                    setCharacter(data.character as Character);
                    setNote(`슬롯 ${slot} · ${data.character.name} Lv.${data.character.level}`);
                } else {
                    setNote(`슬롯 ${slot}에 세이브가 없습니다`);
                }
            } catch (e: any) {
                setNote(`불러오기 실패: ${e?.message || e}`);
            }
        })();
    }, [slot]);

    if (q.get('view') === 'messengers') return <MessengerViewer />;

    if (q.get('view') === 'sprite') {
        return (
            <div className="w-screen h-screen overflow-y-auto bg-[#05080f] text-white p-3">
                <div className="max-w-5xl mx-auto space-y-3">
                    <div className="text-sm text-slate-300">개조실 · 스프라이트 변경 시험 (저장되지 않음) {note}</div>
                    {character && <SpriteTransmutePanel character={character} onUpdateCharacter={(c, msg) => { setCharacter(c); setNote(msg || ''); }} />}
                </div>
            </div>
        );
    }

    return (
        <div className="w-screen h-screen bg-slate-900 text-white p-4">
            <button className="px-3 py-1 bg-cyan-700 rounded" onClick={() => setOpen(true)}>개조실 열기</button>
            <span className="ml-3 text-sm text-slate-300">{note}</span>
            {open && character && q.get('view') === 'interior' && (
                // ?view=interior : 기지 시설 내부 맵(실제 캐릭터 데이터)을 바로 열어 들어갈 때 나는 오류를 재현
                <FacilityInteriorCanvas
                    character={character}
                    facility={{
                        id: 'fac_skill_vfx_lab', instanceId: 'fac_skill_vfx_lab_1', facilityType: q.get('type') || 'skill_vfx_lab',
                        label: '시설', subLabel: '', level: level, tileX: 0, tileY: 0, tileW: 6, tileH: 6, doorX: 0, doorY: 0,
                        underConstruction: false, iconText: '🏛️', accentColor: '#22d3ee', assignedNames: []
                    } as any}
                    onExitToBase={() => setOpen(false)}
                    onOpenBaseModal={(s?: string) => setNote(`시설 창 열기: ${s || ''}`)}
                    onUpdateCharacter={(c: Character) => setCharacter(c)}
                />
            )}
            {open && character && q.get('view') === 'base' && (
                // ?view=base : 기지 창을 연구소 시설로 바로 열어 "입장" 버튼 경로까지 확인
                <BaseModal
                    {...(new Proxy({}, { get: () => () => {} }) as any)}
                    character={character}
                    onClose={() => setOpen(false)}
                    initialSubModal={{ type: q.get('type') || 'skill_vfx_lab' }}
                    onBoardAirship={() => setNote('비행선 탑승 호출됨 (실제 게임에서는 기지 창이 닫히고 비행선 지도가 열립니다)')}
                    onUpdateCharacter={(c: Character) => setCharacter(c)}
                />
            )}
            {q.get('view') === 'alchemy' && character && (
                <div style={{ position: 'fixed', top: 8, right: 64, zIndex: 99999 }} className="flex flex-col gap-1 items-end">
                    <span className="text-[11px] bg-black/70 px-2 py-1 rounded">거주·파티 동료 {(character.companions || []).length + (character.inactiveCompanions || []).length}명</span>
                    {[...(character.companions || []).map(c => ({ c, where: '파티' })), ...(character.inactiveCompanions || []).map(c => ({ c, where: '기지 거주' }))].map(({ c, where }) => (
                        <button key={c.name} className="px-2 py-1 text-xs bg-purple-700 rounded" onClick={() => setStatusName(c.name)}>{c.name} · {c.race} · {where} → 상태 창</button>
                    ))}
                </div>
            )}
            {character && statusName && (() => {
                const comp = [...(character.companions || []), ...(character.inactiveCompanions || [])].find(c => c.name === statusName);
                return comp ? (
                    <CompanionStatusModal
                        {...(new Proxy({}, { get: () => () => {} }) as any)}
                        character={character}
                        companion={comp}
                        playerInventory={[]}
                        onClose={() => setStatusName(null)}
                        onUpdateCharacter={(c: Character) => setCharacter(c)}
                    />
                ) : null;
            })()}            {open && character && q.get('view') === 'resident' && (() => {
                // ?view=resident : 기지 거주자 카드 시험 (인공인간 '리라'를 만들어 카드로 연다)
                const comp = [...(character.companions || []), ...(character.inactiveCompanions || [])].find(c => c.name === '리라');
                if (!comp) {
                    const res = createArtificialHuman(character, { ...makeEmptyArtificialForm(), name: '리라', lifeMana: 40 });
                    if ('error' in res) return <div>{res.error}</div>;
                    setTimeout(() => setCharacter(res.character), 0);
                    return null;
                }
                const resident: any = { id: comp.id, name: comp.name, role: '거주자', activityBubble: '', spriteUrl: '', px: 0, py: 0, homePx: 0, homePy: 0, dir: 'down', walkFrame: 0, animTimer: 0, wanderTimer: 0, targetPx: null, targetPy: null, companionRef: comp };
                return <ResidentQuickCard resident={resident} character={character} onUpdateCharacter={(c: Character) => setCharacter(c)} onClose={() => setOpen(false)} />;
            })()}            {open && character && q.get('view') === 'alchemy' && (
                // ?view=alchemy&type=alchemy&level=5 : 연금술 실험실 창(인공인간 탭 포함)
                <AlchemyModal
                    character={character}
                    instanceId="fac_alchemy_1"
                    initialTab="artificial"
                    onClose={() => setOpen(false)}
                    onUpdateCharacter={(c: Character, msg?: string) => { setCharacter(c); setNote(msg || ''); }}
                />
            )}
            {open && character && q.get('view') === 'map' && (
                // ?view=map&type=airfield : 기지 비행장에서 탑승한 비행선 지도(기지 도시 출발) 확인
                <MapModal
                    isOpen
                    onClose={() => setOpen(false)}
                    character={character}
                    onTravel={(dest, cost, days, mins) => setNote(`이동 요청: ${dest.city} · ${cost.toLocaleString()}G · ${mins ?? days}`)}
                    initialStation={q.get('station') === 'none' ? undefined : 'airship'}
                    onOpenDungeon={() => setNote('던전 입장 요청')}
                    onOpenHuntingGround={() => setNote('사냥터 입장 요청')}
                />
            )}
            {open && character && q.get('view') !== 'base' && q.get('view') !== 'interior' && q.get('view') !== 'map' && q.get('view') !== 'alchemy' && q.get('view') !== 'resident' && (
                <SkillVfxCustomLabModal
                    isOpen={open}
                    onClose={() => setOpen(false)}
                    character={character}
                    onUpdateCharacter={(c) => setCharacter(c)}
                    facilityLevel={level}
                />
            )}
        </div>
    );
}
