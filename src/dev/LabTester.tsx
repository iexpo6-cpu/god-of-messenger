import React, { useState } from 'react';
import { INITIAL_CHARACTER } from '../constants';
import { Character } from '../types';
import SkillVfxCustomLabModal from '../components/SkillVfxCustomLabModal';

/**
 * 스킬 커스텀 개조실 점검용 (?tester=lab&level=5)
 * 가짜 캐릭터로 개조실만 바로 열어, 기지까지 가지 않고 화면·오류를 확인한다.
 */
export default function LabTester() {
    const level = Number(new URLSearchParams(window.location.search).get('level') || 5);
    const [character, setCharacter] = useState<Character>({
        ...(INITIAL_CHARACTER as Character),
        id: 'lab_tester',
        name: '테스터',
        skills: [
            { name: '시험 베기', description: '시험용 단일 공격', type: 'active', manaCost: 10, level: 1 },
            { name: '시험 폭발', description: '시험용 범위 공격', type: 'active', manaCost: 30, level: 1 },
            { name: '시험 치유', description: '시험용 회복', type: 'active', manaCost: 20, level: 1 },
        ],
    } as any as Character);
    const [open, setOpen] = useState(true);
    return (
        <div className="w-screen h-screen bg-slate-900 text-white p-4">
            <button className="px-3 py-1 bg-cyan-700 rounded" onClick={() => setOpen(true)}>개조실 열기</button>
            {open && (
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
