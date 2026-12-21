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
const makeFake = (): Character => ({
    ...(INITIAL_CHARACTER as Character),
    id: 'lab_tester',
    name: '테스터',
    skills: [
        { name: '시험 베기', description: '시험용 단일 공격', type: 'active', manaCost: 10, level: 1 },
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
