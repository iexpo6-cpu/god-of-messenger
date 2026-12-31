/**
 * 합동 던전 토벌 (고급학교 기말고사 과제)
 *  - 던전 모달과 같은 격자 던전(DungeonRpgCanvas)을 2층까지 탐사
 *  - 마물과 마주치면 BG3 전투장(Bg3ArenaCanvas)에서 팀원과 함께 턴제 전투
 *  - 체력은 전투가 끝나도 이어지고, 쓰러진 팀원은 시험 끝까지 빠진다
 *  - 보물 상자 자리엔 교관이 숨겨 둔 평가 표식, 성소에선 팀 체력 회복
 *  - 2층 보스를 쓰러뜨리면 합격
 * 시험용 복사본으로 진행하며 실제 캐릭터의 체력·물품은 바뀌지 않는다.
 */
import React, { useMemo, useState } from 'react';
import { Character, Companion, Enemy } from '../../types';
import DungeonRpgCanvas from '../DungeonRpgCanvas';
import Bg3ArenaCanvas, { Bg3BattleResult } from '../bg3/Bg3ArenaCanvas';
import {
    GridDungeonState,
    GridTile,
    generateGridDungeonFloor,
    revealFogOfWar,
    stepDungeonMonsterPatrol,
    updateTileIdentifications
} from '../../services/gridDungeonEngine';
import { calculateFinalStats } from '../../utils';
import { makeExamEnemies, ROLE_INFO, roleOfBattleRole } from '../../services/examPartyService';
import type { DungeonOutcome } from '../../services/highSchoolBattleService';

interface Props {
    character: Character;
    party: Companion[];
    onFinish: (o: DungeonOutcome) => void;
}

const FLOORS = 2;

/** 시험용으로 마물·정예 수를 줄인 층 생성 (floor 0 → 일반층, floor 1 → 보스층) */
const buildExamFloor = (nation: string, city: string, floor: number): GridDungeonState => {
    // 일반 던전 3층 구조에서 2·3층(보스층)을 가져다 쓴다
    const g = generateGridDungeonFloor(nation, city, floor + 1, false, undefined, { torchBonus: 1 });
    let enemies = 0;
    let elites = 0;
    let chests = 0;
    g.tiles.forEach(row =>
        row.forEach(t => {
            if (t.content === 'enemy' && ++enemies > 3) t.content = undefined;
            if (t.content === 'miniboss' && ++elites > 1) t.content = undefined;
            if (t.content === 'chest') {
                if (++chests > 2) t.content = undefined;
                else { t.name = '평가 표식'; t.description = '교관이 숨겨 둔 평가 표식입니다. 찾으면 가산점!'; t.treasureData = undefined; }
            }
            if (t.content === 'rune_stone') t.content = undefined;
            if (t.propType === 'rescue_survivor' || t.propType === 'merchant') t.propType = undefined;
        })
    );
    return { ...g, currentFloor: floor, maxFloors: FLOORS, totalRunesRequired: 0, activeRunesCount: 0 };
};

const maxHpOf = (e: Character | Companion) => Math.max(1, Math.floor(calculateFinalStats(e as any)?.finalStats?.maxHp || e.stats?.maxHp || 100));

const ExamDungeonRun: React.FC<Props> = ({ character, party, onFinish }) => {
    const nation = character.currentLocation?.nation || '대한민국';
    const city = character.currentLocation?.city || '서울';
    const [grid, setGrid] = useState<GridDungeonState>(() => {
        const g = buildExamFloor(nation, city, 0);
        revealFogOfWar(g.tiles, g.playerPos.x, g.playerPos.y, g.torchRadius);
        updateTileIdentifications(g.tiles, g.playerPos.x, g.playerPos.y);
        return g;
    });
    const [selectedTile, setSelectedTile] = useState<GridTile | null>(null);
    const [playerHp, setPlayerHp] = useState(() => maxHpOf(character));
    const [hps, setHps] = useState<Record<string, number>>(() => Object.fromEntries(party.map(c => [c.id, maxHpOf(c)])));
    const [battle, setBattle] = useState<{ enemies: Enemy[]; kind: 'normal' | 'elite' | 'boss'; tiles: Array<{ x: number; y: number }> } | null>(null);
    const [battleSeq, setBattleSeq] = useState(0);
    const [notice, setNotice] = useState<{ title: string; desc: string } | null>({
        title: '🗝 합동 던전 토벌 시작',
        desc: '교관: "시험 던전은 2층이다. 1층 계단을 찾아 내려가 2층의 보스를 쓰러뜨려라. 숨겨 둔 평가 표식을 찾으면 가산점. 위험하면 언제든 포기해도 된다."'
    });
    const [won, setWon] = useState(0);
    const [markers, setMarkers] = useState(0);
    const [ended, setEnded] = useState(false);

    const alive = party.filter(c => (hps[c.id] ?? 0) > 0);
    const examChar = useMemo<Character>(
        () => ({ ...character, companions: alive, stats: { ...character.stats, hp: playerHp } as any }),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [character, playerHp, alive.map(c => c.id).join('|')]
    );
    const battleParty = useMemo(() => alive.map(c => ({ ...c, stats: { ...c.stats, hp: hps[c.id] } as any })), [alive, hps]);

    const finish = (bossDown: boolean, knockedOut: boolean) => {
        if (ended) return;
        setEnded(true);
        onFinish({ battlesWon: won, bossDown, survivors: alive.length, markers, knockedOut });
    };

    const startBattle = (kind: 'normal' | 'elite' | 'boss', tiles: Array<{ x: number; y: number }>) => {
        setBattle({ enemies: makeExamEnemies(character, kind, grid.currentFloor), kind, tiles });
        setBattleSeq(n => n + 1);
    };

    const onMoveToTile = (tx: number, ty: number) => {
        if (battle || notice || ended) return;
        const { width, height, playerPos, tiles } = grid;
        if (tx < 0 || ty < 0 || tx >= width || ty >= height) return;
        const target = tiles[ty][tx];
        if (target.type === 'wall') return;
        const dx = Math.abs(tx - playerPos.x);
        const dy = Math.abs(ty - playerPos.y);
        if (dx > 1 || dy > 1 || (dx === 0 && dy === 0)) { setSelectedTile(target); return; }

        const newTiles = tiles.map(r => r.map(t => ({ ...t })));
        revealFogOfWar(newTiles, tx, ty, grid.torchRadius);
        stepDungeonMonsterPatrol(newTiles, { x: tx, y: ty });
        updateTileIdentifications(newTiles, tx, ty);
        const next: GridDungeonState = { ...grid, tiles: newTiles, playerPos: { x: tx, y: ty } };
        const here = newTiles[ty][tx];
        setGrid(next);
        setSelectedTile(here);

        if (here.content === 'boss' && !here.isCleared) { startBattle('boss', [{ x: tx, y: ty }]); return; }
        const kindOf = (t: GridTile) => (t.content === 'miniboss' ? 'elite' : 'normal') as 'elite' | 'normal';
        if ((here.content === 'enemy' || here.content === 'miniboss') && !here.isCleared) { startBattle(kindOf(here), [{ x: tx, y: ty }]); return; }
        for (const [ox, oy] of [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            const a = newTiles[ty + oy]?.[tx + ox];
            if (a && !a.isCleared && (a.content === 'enemy' || a.content === 'miniboss')) { startBattle(kindOf(a), [{ x: a.x, y: a.y }]); return; }
        }
        if (here.content === 'chest' && !here.isCleared) {
            here.isCleared = true;
            here.name = '회수한 평가 표식';
            setMarkers(m => m + 1);
            setNotice({ title: '📜 평가 표식 발견!', desc: '교관이 숨겨 둔 평가 표식을 찾았다. (가산점)' });
            return;
        }
        if (here.content === 'shrine' && !here.isCleared) {
            here.isCleared = true;
            here.name = '사용한 치유의 샘';
            setPlayerHp(hp => Math.min(maxHpOf(character), hp + Math.round(maxHpOf(character) * 0.5)));
            setHps(prev => Object.fromEntries(party.map(c => [c.id, (prev[c.id] ?? 0) > 0 ? Math.min(maxHpOf(c), prev[c.id] + Math.round(maxHpOf(c) * 0.5)) : 0])));
            setNotice({ title: '⛲ 치유의 샘', desc: '샘물을 마시고 팀 전원의 체력을 회복했다. (쓰러진 팀원은 돌아오지 않는다)' });
        }
    };

    const onFloorChange = (target: number) => {
        if (battle || notice || ended) return;
        if (target <= grid.currentFloor) { setNotice({ title: '⬆ 올라가는 계단', desc: '시험 중에는 위층으로 돌아갈 수 없다.' }); return; }
        if (target >= FLOORS) return;
        const g = buildExamFloor(nation, city, target);
        revealFogOfWar(g.tiles, g.playerPos.x, g.playerPos.y, g.torchRadius);
        updateTileIdentifications(g.tiles, g.playerPos.x, g.playerPos.y);
        setGrid(g);
        setSelectedTile(null);
        setNotice({ title: '⚠ 2층 · 보스층', desc: '가장 안쪽 방에 시험 보스가 기다리고 있다. 체력을 확인하고 나아가자.' });
    };

    const onBattleEnd = (r: Bg3BattleResult) => {
        if (!battle) return;
        if (!r.isVictory) {
            setBattle(null);
            setNotice({ title: r.isRetreat ? '🏳 후퇴' : '💥 팀 전멸', desc: '교관이 개입해 팀을 구조했다. 시험은 여기서 끝난다.' });
            setEnded(true);
            onFinish({ battlesWon: won, bossDown: false, survivors: 0, markers, knockedOut: true });
            return;
        }
        const nextHps: Record<string, number> = { ...hps };
        alive.forEach(c => { nextHps[c.id] = Math.max(0, Math.floor(r.companionFinalHps?.[c.id] ?? 0)); });
        setHps(nextHps);
        setPlayerHp(Math.max(1, Math.floor(r.playerFinalHp || 1)));
        const newTiles = grid.tiles.map(row => row.map(t => ({ ...t })));
        battle.tiles.forEach(p => { const t = newTiles[p.y]?.[p.x]; if (t) { t.isCleared = true; t.content = battle.kind === 'boss' ? t.content : undefined; } });
        setGrid({ ...grid, tiles: newTiles });
        const kind = battle.kind;
        setBattle(null);
        if (kind === 'boss') {
            const survivors = party.filter(c => (nextHps[c.id] ?? 0) > 0).length;
            setEnded(true);
            onFinish({ battlesWon: won, bossDown: true, survivors, markers, knockedOut: false });
            return;
        }
        setWon(w => w + 1);
        const downs = alive.filter(c => (nextHps[c.id] ?? 0) <= 0).map(c => c.name);
        if (downs.length) setNotice({ title: '🩹 팀원 이탈', desc: `${downs.join(', ')}이(가) 쓰러져 교관에게 맡겼다. 남은 팀원과 계속 진행한다.` });
    };

    const bar = (name: string, hp: number, max: number, tag: string, key: string) => (
        <div key={key} className="min-w-[92px]">
            <div className="text-[10px] font-bold text-slate-200 truncate">{tag} {name}</div>
            <div className="h-1.5 bg-slate-800 rounded"><div className={`h-1.5 rounded ${hp > 0 ? 'bg-emerald-400' : 'bg-slate-600'}`} style={{ width: `${Math.max(0, Math.min(100, (hp / max) * 100))}%` }} /></div>
        </div>
    );

    return (
        <div className="fixed inset-0 z-[1080] bg-[#05070d] flex flex-col">
            <div className="shrink-0 flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 bg-[#0c1324] border-b border-rose-400/25">
                <span className="text-xs font-black text-rose-100">🗝 합동 던전 토벌 · {grid.currentFloor + 1}층 / {FLOORS}층</span>
                <span className="text-[11px] text-slate-300">⚔ 전투 승리 {won} · 📜 표식 {markers}</span>
                <div className="flex items-center gap-2">
                    {bar(character.name, playerHp, maxHpOf(character), '👑', 'me')}
                    {party.map(c => bar(c.name, hps[c.id] ?? 0, maxHpOf(c), ROLE_INFO[roleOfBattleRole(c.battleRole as any) || 'dealer'].emoji, c.id))}
                </div>
                <button onClick={() => finish(false, false)} className="ml-auto px-2.5 py-1 rounded-lg bg-slate-700 text-white text-[11px] font-bold">🏳 포기하고 귀환</button>
            </div>
            <div className="relative flex-1 min-h-0 flex flex-col">
                <DungeonRpgCanvas
                    gridState={grid}
                    character={examChar}
                    selectedTile={selectedTile}
                    isSeasonalBoss={false}
                    bossName="시험 보스"
                    isPaused={Boolean(battle || notice || ended)}
                    onMoveToTile={onMoveToTile}
                    onSelectTile={t => setSelectedTile(t)}
                    onTriggerFloorChange={onFloorChange}
                    onExitDungeon={() => setNotice({ title: '🚪 입구', desc: '던전을 나가려면 상단의 「포기하고 귀환」을 누르세요.' })}
                />
                {notice && !battle && (
                    <div className="game-overlay absolute inset-0 z-[60] flex items-center justify-center bg-black/55 p-4">
                        <div className="w-full max-w-md bg-[#0c1324]/95 border border-rose-400/40 rounded-2xl p-5 shadow-2xl space-y-3 text-center">
                            <div className="text-lg font-black text-rose-100">{notice.title}</div>
                            <p className="text-xs text-slate-300 leading-relaxed">{notice.desc}</p>
                            {!ended && (
                                <button onClick={() => setNotice(null)} className="w-full py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 text-white font-black text-sm">
                                    계속
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </div>
            {battle && (
                <div className="fixed inset-0 z-[1100] bg-black">
                    <Bg3ArenaCanvas
                        key={battleSeq}
                        character={examChar}
                        companions={battleParty}
                        enemies={battle.enemies}
                        title={battle.kind === 'boss' ? '시험 보스 토벌' : battle.kind === 'elite' ? '정예 마물 조우' : '마물 조우'}
                        subtitle={`합동 던전 토벌 · ${grid.currentFloor + 1}층`}
                        region={character.currentLocation?.region}
                        nation={nation}
                        city={city}
                        arenaTier={battle.kind === 'boss' ? 'boss' : 'skirmish'}
                        canFlee
                        onUpdateCharacter={() => {}}
                        onComplete={onBattleEnd}
                        onRetreat={() => onBattleEnd({ isVictory: false, isRetreat: true, turns: 0, playerFinalHp: playerHp, companionFinalHps: {}, defeatedEnemyCount: 0 })}
                    />
                </div>
            )}
        </div>
    );
};

export default ExamDungeonRun;
