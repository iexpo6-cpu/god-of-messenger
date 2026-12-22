import React, { useEffect, useState } from 'react';
import { INITIAL_CHARACTER } from '../constants';
import { Character } from '../types';
import { GameStorage } from '../storage';
import { getSaveSlotKey } from '../utils';
import SkillVfxCustomLabModal from '../components/SkillVfxCustomLabModal';
import BaseModal from '../components/BaseModal';
import FacilityInteriorCanvas from '../components/FacilityInteriorCanvas';

/**
 * 스킬 커스텀 개조실 점검용 (?tester=lab&level=5)
 * - 기본: 가짜 캐릭터로 개조실만 바로 연다 (기지까지 가지 않고 탭별 오류 확인)
 * - ?slot=0 : 이 브라우저에 저장된 세이브 슬롯의 캐릭터로 연다 (실제 데이터에서만 나는 오류 재현용, 저장은 하지 않음)
 */
// 합쳐 보기 점검용 샘플 이펙트: 오른쪽을 향한 빛줄기가 점점 커졌다 사라지는 6프레임
const sampleFrames = () => Array.from({ length: 6 }, (_, i) => {
    const w = 60 + i * 34;
    const a = i < 4 ? 1 : 1 - (i - 3) * 0.35;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="128" viewBox="0 0 256 128"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#22d3ee" stop-opacity="0"/><stop offset="0.7" stop-color="#a5f3fc"/><stop offset="1" stop-color="#fff"/></linearGradient></defs><path d="M${128 - w / 2} 64 Q${128} ${64 - 30} ${128 + w / 2} 64 Q${128} ${64 + 30} ${128 - w / 2} 64Z" fill="url(#g)" opacity="${a}"/></svg>`;
    return { id: `f${i}`, imageUrl: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`, x: 0, y: 0, width: 256, height: 128, duration: 70 };
});

const makeFake = (): Character => ({
    ...(INITIAL_CHARACTER as Character),
    id: 'lab_tester',
    name: '테스터',
    // 저장 동작(위치·타격 칸 설정 등)을 시험할 수 있게 기지 자원을 넉넉히 둔다
    base: { ...((INITIAL_CHARACTER as any).base || {}), resources: { ...(((INITIAL_CHARACTER as any).base || {}).resources || {}), manaCrystal: 99, shinryoku_flower: 0 } },
    skills: [
        { name: '시험 베기', description: '시험용 단일 공격', type: 'active', manaCost: 10, level: 1, frameAnimation: { enabled: true, frames: sampleFrames(), loopCount: 1, playbackSpeed: 1, playMode: 'target', renderMode: 'frame_only' } },
        { name: '시험 폭발', description: '시험용 범위 공격', type: 'active', manaCost: 30, level: 1 },
        { name: '시험 치유', description: '시험용 회복', type: 'active', manaCost: 20, level: 1 },
    ],
} as any as Character);

export default function LabTester() {
    const q = new URLSearchParams(window.location.search);
    const level = Number(q.get('level') || 5);
    const slot = q.get('slot');
    const [character, setCharacter] = useState<Character | null>(slot === null ? makeFake() : null);
    const [note, setNote] = useState('');
    const [open, setOpen] = useState(true);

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
                    initialSubModal={{ type: 'skill_vfx_lab' }}
                    onUpdateCharacter={(c: Character) => setCharacter(c)}
                />
            )}
            {open && character && q.get('view') !== 'base' && q.get('view') !== 'interior' && (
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
