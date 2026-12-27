/**
 * 실시간 전투 시험판 (개발 서버 전용): http://localhost:3010/?tester=action
 * 저장 슬롯이나 내보낸 .sav 파일의 내 캐릭터로 방 3개를 돈다. 마지막 방은 보스. 저장 데이터는 바꾸지 않는다.
 * &look=주인공그림키,동료그림키 (시험 캐릭터에만 적용)
 */
import React, { useCallback, useEffect, useState } from 'react';
import ActionArena from '../components/action/ActionArena';
import { DEFAULT_KIT, DEPTH, makeFighter, type Fighter, type World } from '../services/actionCombat';
import { enemyFighter, enemyPool, heroParty, listSaves, loadSave, readSaveFile, rememberHeroes, type SlotInfo } from '../services/actionHero';
import { getRpgSpriteUrlByKey, RPG_SPRITE_CATALOG } from '../services/rpgSpriteManifest';
import { SEASONAL_BOSSES } from '../mythicbossmonsters';
import { bossSheetOf } from '../services/bossSheets';
import type { Character } from '../types';

const look = (new URLSearchParams(window.location.search).get('look') || '').split(',').filter(Boolean);
const spriteOf = (i: number) => getRpgSpriteUrlByKey(look[i] || (RPG_SPRITE_CATALOG[i] as any)?.key || (RPG_SPRITE_CATALOG[i] as any)?.id);

const testParty = (): Fighter[] => [
    makeFighter({ id: 'me', name: '테스터', team: 'ally', role: 'player', hp: 600, power: 26, speed: 340, reach: 76, size: 86, spriteUrl: spriteOf(0), weapon: 'sword', kit: DEFAULT_KIT }),
    makeFighter({ id: 'friend', name: '동료', team: 'ally', role: 'companion', hp: 500, power: 14, speed: 300, size: 82, kit: DEFAULT_KIT, spriteUrl: spriteOf(1), weapon: 'spear' })
];

const ActionTester: React.FC = () => {
    const [run, setRun] = useState<{ character: Character | null; seq: number } | null>(null);
    const [saves, setSaves] = useState<SlotInfo[] | null>(null);
    const [notice, setNotice] = useState('');

    useEffect(() => { listSaves().then(setSaves, () => setSaves([])); }, []);

    const character = run?.character || null;
    const createRoom = useCallback((room: number, allies?: Fighter[]): World => {
        const party = allies ?? (character ? heroParty(character) : testParty());
        if (!allies && character) rememberHeroes(party, character);
        party.forEach((f, i) => Object.assign(f, { x: 190 - i * 80, y: DEPTH * [0.45, 0.78, 0.15][i], z: 0, vz: 0, face: 1, act: undefined, queued: undefined, push: 0, stunUntil: 0, invulnUntil: 0, ready: {}, comboUntil: 0, nextThink: 0, hurtAt: undefined, hp: Math.max(f.hp, f.maxHp * 0.3) }));
        const pool = enemyPool(character?.level || 8);
        const enemy = (i: number, role: 'monster' | 'boss', over: Omit<Partial<Fighter>, 'role'> = {}) => {
            const data = pool[i % pool.length];
            const base = { id: `${role}${room}_${i}`, role, speed: 135 + (i % 3) * 25, reach: 60, size: 84, y: DEPTH * ((i * 0.37 + 0.15) % 1), nextThink: 700 + i * 240, ...over };
            if (character) return enemyFighter(party, data, base);
            return makeFighter({ name: data.name, visualUrl: (data as any).visualUrl, team: 'enemy', hp: role === 'boss' ? 6500 : 230 + room * 50, power: role === 'boss' ? 34 : 16 + room * 3, ...base });
        };
        const enemies = room === 0
            ? [0, 1, 2, 3].map(i => enemy(i, 'monster', { x: 900 + i * 220 }))
            : room === 1
                ? [0, 1, 2, 3, 4, 5].map(i => enemy(i, 'monster', { x: 860 + i * 230 }))
                : [enemy(2, 'monster', { x: 1050 }), enemy(3, 'monster', { x: 1300 })];
        if (room === 2) {
            const data = Object.values(SEASONAL_BOSSES).find(b => bossSheetOf((b as any).visualUrl)) as any;
            const boss = enemy(0, 'boss', { speed: 130, reach: 115, size: 220, x: 1800, y: DEPTH / 2, nextThink: 1800 });
            if (data) Object.assign(boss, { name: data.name, visualUrl: data.visualUrl });
            enemies.push(boss);
        }
        return { fighters: [...party, ...enemies], popups: [], sparks: [], rings: [], room, rooms: 3, shake: 0, freeze: 0, slow: 0, flash: 0, now: 0, hits: 0, hitsUntil: 0 };
    }, [character]);

    const begin = (who: Character | null) => { setNotice(''); setRun({ character: who, seq: Date.now() }); };

    if (run) {
        return (
            <div className="w-screen h-screen">
                <ActionArena key={run.seq} createRoom={createRoom} onExit={() => setRun(null)} />
            </div>
        );
    }

    const option = 'w-full px-4 py-3 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-left font-bold';
    return (
        <div className="min-h-screen bg-[#070b16] text-slate-100 flex items-center justify-center p-5">
            <div className="w-full max-w-sm space-y-2">
                <h1 className="text-xl font-black text-amber-300">실시간 전투 시험</h1>
                <p className="text-xs text-slate-400">저장 데이터는 읽기만 합니다.</p>
                {saves === null && <p className="text-sm text-slate-400">저장 슬롯을 확인하는 중…</p>}
                {saves?.map(s => (
                    <button key={s.num} className={option} onClick={() => loadSave(s.num).then(c => c ? begin(c) : setNotice('캐릭터를 읽지 못했습니다.'), () => setNotice('캐릭터를 읽지 못했습니다.'))}>
                        {s.name} <span className="text-xs text-slate-400">Lv.{s.level} · 슬롯 {s.num}</span>
                    </button>
                ))}
                <label className={`${option} block cursor-pointer`}>
                    저장 파일(.sav) 불러오기
                    <input
                        type="file"
                        accept=".sav,.txt"
                        className="hidden"
                        onChange={e => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            file.text().then(readSaveFile).then(c => c ? begin(c) : setNotice('파일에서 캐릭터를 찾지 못했습니다.'), () => setNotice('읽을 수 없는 파일입니다.'));
                        }}
                    />
                </label>
                <button className={option} onClick={() => begin(null)}>시험 캐릭터로 시작</button>
                {notice && <p className="text-sm text-rose-300">{notice}</p>}
            </div>
        </div>
    );
};

export default ActionTester;
