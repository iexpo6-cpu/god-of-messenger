/**
 * 실시간 전투 시험판 (개발 서버 전용): http://localhost:3010/?tester=action
 * 저장 데이터와 상관없이 주인공 1명, 동료 1명으로 방 3개를 돈다. 마지막 방은 보스.
 * &look=주인공그림키,동료그림키
 */
import React, { useCallback, useState } from 'react';
import ActionArena from '../components/action/ActionArena';
import { DEPTH, makeFighter, type Fighter, type World } from '../services/actionCombat';
import { getRpgSpriteUrlByKey, RPG_SPRITE_CATALOG } from '../services/rpgSpriteManifest';
import { SEASONAL_BOSSES } from '../mythicbossmonsters';
import { bossSheetOf } from '../services/bossSheets';
import { monsterSheetUrl } from '../services/monsterSheets';
import { generateProceduralEnemy } from '../utils/enemyGeneration';

const look = (new URLSearchParams(window.location.search).get('look') || '').split(',').filter(Boolean);
const spriteOf = (i: number) => getRpgSpriteUrlByKey(look[i] || (RPG_SPRITE_CATALOG[i] as any)?.key || (RPG_SPRITE_CATALOG[i] as any)?.id);

/** 동작 시트가 있는 몬스터만 고른다 */
const monsterArt = (): { name: string; visualUrl: string }[] => {
    const found = new Map<string, string>();
    for (let i = 0; i < 400 && found.size < 6; i++) {
        const e: any = generateProceduralEnemy(1 + (i % 20));
        if (monsterSheetUrl(e.visualUrl)) found.set(e.name, e.visualUrl);
    }
    return [...found].map(([name, visualUrl]) => ({ name, visualUrl }));
};

const ActionTester: React.FC = () => {
    const [seq, setSeq] = useState(0);
    const createRoom = useCallback((room: number, allies?: Fighter[]): World => {
        const party = allies ?? [
            makeFighter({ id: 'me', name: '테스터', team: 'ally', role: 'player', hp: 600, power: 26, speed: 250, reach: 88, size: 118, spriteUrl: spriteOf(0), weapon: 'sword' }),
            makeFighter({ id: 'friend', name: '동료', team: 'ally', role: 'companion', hp: 500, power: 14, speed: 215, size: 112, spriteUrl: spriteOf(1), weapon: 'spear' })
        ];
        party.forEach((f, i) => Object.assign(f, { x: 150 - i * 70, y: DEPTH * (i ? 0.75 : 0.45), face: 1, act: undefined, push: 0, stunUntil: 0, invulnUntil: 0, ready: {}, comboUntil: 0, nextThink: 0, hurtAt: undefined, hp: Math.max(f.hp, f.maxHp * 0.3) }));
        const kinds = monsterArt();
        const monster = (i: number, x: number) => makeFighter({
            id: `m${room}_${i}`, name: kinds[i % kinds.length].name, visualUrl: kinds[i % kinds.length].visualUrl,
            team: 'enemy', role: 'monster', hp: 230 + room * 50, power: 16 + room * 3, speed: 95 + (i % 3) * 18, reach: 66, size: 112,
            x, y: DEPTH * ((i * 0.37 + 0.15) % 1), nextThink: 700 + i * 260
        });
        const enemies = room === 0
            ? [0, 1, 2, 3].map(i => monster(i, 620 + i * 150))
            : room === 1
                ? [0, 1, 2, 3, 4, 5].map(i => monster(i + 1, 560 + i * 140))
                : [monster(2, 700), monster(3, 820)];
        if (room === 2) {
            const data = Object.values(SEASONAL_BOSSES).find(b => bossSheetOf((b as any).visualUrl)) as any;
            enemies.push(makeFighter({ id: 'boss', name: data?.name || '던전의 주인', visualUrl: data?.visualUrl, team: 'enemy', role: 'boss', hp: 6500, power: 34, speed: 90, reach: 120, size: 250, x: 1050, y: DEPTH / 2, nextThink: 1800 }));
        }
        return { fighters: [...party, ...enemies], popups: [], sparks: [], rings: [], room, rooms: 3, shake: 0, freeze: 0, now: 0, hits: 0, hitsUntil: 0 };
    }, []);

    return (
        <div className="w-screen h-screen">
            <ActionArena key={seq} createRoom={createRoom} onExit={() => setSeq(n => n + 1)} />
        </div>
    );
};

export default ActionTester;
