/**
 * 실시간 전투 시험판 (개발 서버 전용): http://localhost:3010/?tester=action
 * 저장 슬롯이나 내보낸 .sav 파일의 내 캐릭터로 방 3개를 돈다. 마지막 방은 보스. 저장 데이터는 바꾸지 않는다.
 * &look=주인공그림키,동료그림키 (시험 캐릭터에만 적용)
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import ActionArena from '../components/action/ActionArena';
import { DEFAULT_KIT, GROUND, makeFighter, phasesOf, type Fighter, type World } from '../services/actionCombat';
import { clearBuffs } from '../services/actionRules';
import { enemyFighter, enemyPool, heroParty, listSaves, loadSave, readSaveFile, rememberHeroes, type SlotInfo } from '../services/actionHero';
import { getRpgSpriteUrlByKey, RPG_SPRITE_CATALOG } from '../services/rpgSpriteManifest';
import { SEASONAL_BOSSES } from '../mythicbossmonsters';
import { bossSheetOf } from '../services/bossSheets';
import { isRangedWeaponFx, loadWeaponFx, type WeaponFxKind } from '../services/weaponFxService';
import { loadRpgSpriteImage } from '../services/rpgSpriteManifest';
import type { Character } from '../types';

const look = (new URLSearchParams(window.location.search).get('look') || '').split(',').filter(Boolean);
/** 무기 12종을 든 그림이 모두 있는 인물 */
const ARMED_PEOPLE = ['pt_flg3zd95', 'pt_5xxtrqyp', 'pt_tbl55bbg', 'pt_nq7gh30f', 'pt_gqxwx1d3', 'pt_vwv5vzqy', 'pt_xf8ssbrg', 'pt_tx7mdtvr'];
const spriteOf = (i: number) => getRpgSpriteUrlByKey(look[i] || ARMED_PEOPLE[i]);
const WEAPONS: [WeaponFxKind, string][] = [
    ['sword', '검'], ['spear', '창'], ['axe', '도끼'], ['blunt', '둔기'], ['staff', '지팡이'], ['grimoire', '마도서'],
    ['bow', '활'], ['crossbow', '석궁'], ['thrown', '투척'], ['firearm', '총'], ['heavy', '화포'], ['energy', '에너지']
];

/** 시험 캐릭터의 기술: 상성·상태이상·지면·보호막·정화를 볼 수 있게 */
const testKit: typeof DEFAULT_KIT = {
    s1: { ...DEFAULT_KIT.s1!, element: '무기강화계', statuses: [{ name: '출혈', kind: 'dot', turns: 2, dotRatio: 0.06, color: '#f43f5e' }] },
    s2: { ...DEFAULT_KIT.s2!, element: '해수계' },
    s3: { ...DEFAULT_KIT.s3!, element: '전격계', statuses: [{ name: '화상', kind: 'dot', turns: 2, dotRatio: 0.06, color: '#f97316' }] },
    s4: { name: '치유의 빛', form: 'heal', mp: 20, cooldown: 12000, heal: 0.25, shield: 0.2, cleanse: true }
};
const BOSS_WANTED = new URLSearchParams(window.location.search).get('boss');

const testParty = (): Fighter[] => [
    makeFighter({ id: 'me', name: '테스터', team: 'ally', role: 'player', hp: 600, power: 26, speed: 340, reach: 76, size: 86, spriteUrl: spriteOf(0), weapon: 'sword', kit: testKit, element: '전격계', maxBreak: 4 }),
    makeFighter({ id: 'friend', name: '동료', team: 'ally', role: 'companion', hp: 500, power: 14, speed: 300, size: 82, kit: testKit, spriteUrl: spriteOf(1), weapon: 'spear', element: '해수계', maxBreak: 4, tactics: { currentTactics: '힐/지원 집중' } })
];

const ActionTester: React.FC = () => {
    const [run, setRun] = useState<{ character: Character | null; seq: number } | null>(null);
    const [saves, setSaves] = useState<SlotInfo[] | null>(null);
    const [notice, setNotice] = useState('');

    useEffect(() => { listSaves().then(setSaves, () => setSaves([])); }, []);

    const character = run?.character || null;
    // 시험 캐릭터는 싸우는 중에도 무기와 인물을 바꿔 볼 수 있다
    const partyRef = useRef<Fighter[]>([]);
    const [weapon, setWeapon] = useState(0);
    const [person, setPerson] = useState(0);
    const dress = (party: Fighter[], w: number, p: number) => party.forEach((f, i) => {
        const kind = WEAPONS[(w + i) % WEAPONS.length][0];
        const url = getRpgSpriteUrlByKey(look[i] || ARMED_PEOPLE[(p + i) % ARMED_PEOPLE.length]);
        Object.assign(f, { weapon: kind, ranged: isRangedWeaponFx(kind), reach: kind === 'spear' ? 94 : 76, spriteUrl: url });
        loadWeaponFx(kind);
        if (url) loadRpgSpriteImage(url);
    });
    const createRoom = useCallback((room: number, allies?: Fighter[]): World => {
        const party = allies ?? (character ? heroParty(character) : testParty());
        if (!allies && character) rememberHeroes(party, character);
        party.forEach(clearBuffs);
        partyRef.current = party;
        party.forEach((f, i) => Object.assign(f, { x: 190 - i * 80, y: GROUND, z: 0, vz: 0, air: false, launched: false, face: 1, act: undefined, queued: undefined, push: 0, stunUntil: 0, invulnUntil: 0, ready: {}, comboUntil: 0, nextThink: 0, hurtAt: undefined, hp: Math.max(f.hp, f.maxHp * 0.3) }));
        const pool = enemyPool(character?.level || 8);
        const enemy = (i: number, role: 'monster' | 'boss', over: Omit<Partial<Fighter>, 'role'> = {}) => {
            const data = pool[i % pool.length];
            const base = { id: `${role}${room}_${i}`, role, speed: 135 + (i % 3) * 25, reach: 60, size: 84, y: GROUND, nextThink: 700 + i * 240, ...over };
            if (character) return enemyFighter(party, data, base);
            return makeFighter({ name: data.name, visualUrl: (data as any).visualUrl, team: 'enemy', element: i % 2 ? '해수계' : '화염계', maxBreak: role === 'boss' ? 5 : 3, hp: role === 'boss' ? 6500 : 230 + room * 50, power: role === 'boss' ? 34 : 16 + room * 3, ...base });
        };
        const enemies = room === 0
            ? [0, 1, 2, 3].map(i => enemy(i, 'monster', { x: 900 + i * 220 }))
            : room === 1
                ? [0, 1, 2, 3, 4, 5].map(i => enemy(i, 'monster', { x: 860 + i * 230 }))
                : [enemy(2, 'monster', { x: 1050 }), enemy(3, 'monster', { x: 1300 })];
        if (room === 2) {
            // &boss=이름 으로 고른다. 안 주면 해방 단계가 가장 많은 보스
            const list = (Object.values(SEASONAL_BOSSES) as any[]).filter(b => bossSheetOf(b.visualUrl));
            const data = (BOSS_WANTED && list.find(b => b.name.includes(BOSS_WANTED)))
                || [...list].sort((a, b) => phasesOf(b.name, b.visualUrl, b) - phasesOf(a.name, a.visualUrl, a))[0];
            const boss = enemy(0, 'boss', { speed: 130, reach: 115, size: 220, x: 1800, y: GROUND, nextThink: 1800 });
            if (data) Object.assign(boss, { name: data.name, visualUrl: data.visualUrl });
            enemies.push(boss);
        }
        return { fighters: [...party, ...enemies], popups: [], sparks: [], rings: [], room, rooms: 3, shake: 0, freeze: 0, slow: 0, flash: 0, now: 0, hits: 0, hitsUntil: 0, surfaces: [], surfaceTick: 0, buffed: new Set<string>() };
    }, [character]);

    const begin = (who: Character | null) => { setNotice(''); setWeapon(0); setPerson(0); setRun({ character: who, seq: Date.now() }); };

    if (run) {
        return (
            <div className="relative w-screen h-screen">
                <ActionArena key={run.seq} createRoom={createRoom} onExit={() => setRun(null)} />
                {!character && (
                    <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-30 flex gap-1.5">
                        <button
                            tabIndex={-1}
                            onPointerDown={e => { e.preventDefault(); const next = (weapon + 1) % WEAPONS.length; setWeapon(next); dress(partyRef.current, next, person); }}
                            className="px-3 py-1.5 rounded-lg bg-black/70 border border-amber-400/60 text-xs font-bold text-amber-200 whitespace-nowrap select-none touch-none"
                        >무기: {WEAPONS[weapon][1]} ▶</button>
                        <button
                            tabIndex={-1}
                            onPointerDown={e => { e.preventDefault(); const next = (person + 1) % ARMED_PEOPLE.length; setPerson(next); dress(partyRef.current, weapon, next); }}
                            className="px-3 py-1.5 rounded-lg bg-black/70 border border-sky-400/60 text-xs font-bold text-sky-200 whitespace-nowrap select-none touch-none"
                        >인물 바꾸기</button>
                    </div>
                )}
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
