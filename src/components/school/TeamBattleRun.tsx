/**
 * 팀 전투 수행평가 (고급학교)
 *  - 3웨이브를 BG3 전투장(Bg3ArenaCanvas)에서 턴제 전투로 격파
 *  - 웨이브마다 리더가 작전(집중 공격·방어 진형·돌격)을 정한다
 *    · 3학년(플레이어 리더): 적 구성을 보고 직접 고름 → 상황에 맞는 작전이면 팀워크 점수
 *    · 1·2학년(팀원): 3학년 선배가 정한 작전을 따르고, 팀원이 안 쓰러지게 지키면 팀워크 점수
 *  - 체력은 웨이브 사이에 이어지고, 쓰러진 팀원은 다음 웨이브에서 빠진다
 * 시험용 복사본으로 진행하며 실제 캐릭터의 체력·물품은 바뀌지 않는다.
 */
import React, { useMemo, useState } from 'react';
import { Character, Companion, Enemy } from '../../types';
import Bg3ArenaCanvas, { Bg3BattleResult } from '../bg3/Bg3ArenaCanvas';
import { calculateFinalStats } from '../../utils';
import {
    ExamTactic,
    makeExamEnemies,
    recommendedTactic,
    ROLE_INFO,
    roleOfBattleRole,
    TACTIC_INFO,
    withTactic
} from '../../services/examPartyService';
import type { TeamBattleOutcome } from '../../services/highSchoolBattleService';

interface Props {
    character: Character;
    party: Companion[];
    leader: 'player' | 'npc';
    onFinish: (o: TeamBattleOutcome) => void;
}

const WAVES = 3;
const maxHpOf = (e: Character | Companion) => Math.max(1, Math.floor(calculateFinalStats(e as any)?.finalStats?.maxHp || e.stats?.maxHp || 100));

// 수행평가는 던전 토벌보다 조금 어렵게: 마물 레벨 +10%p, 1웨이브부터 3마리 이상, 마지막 웨이브는 정예 + 3마리
const TB = 0.1;
const buildWave = (char: Character, wave: number): Enemy[] =>
    wave === 0 ? makeExamEnemies(char, 'normal', 1, TB) : wave === 1 ? makeExamEnemies(char, 'normal', 2, TB) : [...makeExamEnemies(char, 'elite', 0, TB), ...makeExamEnemies(char, 'normal', 1, TB).slice(0, 3)];

const TeamBattleRun: React.FC<Props> = ({ character, party, leader, onFinish }) => {
    const playerLeads = leader === 'player';
    const npcLeader = playerLeads ? null : party[0];
    const [wave, setWave] = useState(0);
    const [enemies, setEnemies] = useState<Enemy[]>(() => buildWave(character, 0));
    const [phase, setPhase] = useState<'brief' | 'battle' | 'end'>('brief');
    const [tactic, setTactic] = useState<ExamTactic | null>(null);
    const [playerHp, setPlayerHp] = useState(() => maxHpOf(character));
    const [hps, setHps] = useState<Record<string, number>>(() => Object.fromEntries(party.map(c => [c.id, maxHpOf(c)])));
    const [teamwork, setTeamwork] = useState(() => {
        // 역할 균형: 플레이어 포함 탱커·딜러·서포터가 모두 있으면 +6
        const roles = new Set([roleOfBattleRole(character.battleRole as any), ...party.map(c => roleOfBattleRole(c.battleRole as any))]);
        return roles.has('tank') && roles.has('dealer') && roles.has('support') ? 6 : 0;
    });
    const [log, setLog] = useState<string[]>([]);
    const [seq, setSeq] = useState(0);

    const alive = party.filter(c => (hps[c.id] ?? 0) > 0);
    const partyRatio = (playerHp / maxHpOf(character) + alive.reduce((a, c) => a + (hps[c.id] || 0) / maxHpOf(c), 0)) / (1 + Math.max(1, alive.length));
    const waveInfo = { count: enemies.length, hasElite: enemies.some(e => e.name.startsWith('[정예]')) };
    const recommended = recommendedTactic(waveInfo, partyRatio);
    // NPC 리더는 상황에 맞는 작전을 고른다
    const npcTactic = recommended;

    const battleChar = useMemo(
        () => withTactic({ ...character, stats: { ...character.stats, hp: playerHp } as any }, playerLeads ? tactic : npcTactic),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [character, playerHp, tactic, npcTactic, playerLeads, seq]
    );
    const battleParty = useMemo(
        () => alive.map(c => withTactic({ ...c, stats: { ...c.stats, hp: hps[c.id] } as any }, playerLeads ? tactic : npcTactic)),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [alive.map(c => c.id).join('|'), hps, tactic, npcTactic, playerLeads, seq]
    );

    const startWave = () => {
        if (playerLeads && !tactic) return;
        if (playerLeads && tactic === recommended) setTeamwork(t => t + 3);
        setSeq(n => n + 1);
        setPhase('battle');
    };

    const onBattleEnd = (r: Bg3BattleResult) => {
        if (!r.isVictory) {
            setPhase('end');
            onFinish({ wavesCleared: wave, survivors: 0, teamwork, knockedOut: true });
            return;
        }
        const nextHps: Record<string, number> = { ...hps };
        alive.forEach(c => { nextHps[c.id] = Math.max(0, Math.floor(r.companionFinalHps?.[c.id] ?? 0)); });
        const downs = alive.filter(c => (nextHps[c.id] ?? 0) <= 0);
        let tw = teamwork;
        if (!playerLeads && downs.length === 0) tw += 3; // 선배 지시 아래 아무도 쓰러지지 않음
        setTeamwork(tw);
        setHps(nextHps);
        setPlayerHp(Math.max(1, Math.floor(r.playerFinalHp || 1)));
        setLog(l => [...l, `${wave + 1}웨이브 격파 (${r.turns}턴)${downs.length ? ` · ${downs.map(d => d.name).join(', ')} 이탈` : ''}`]);
        if (wave + 1 >= WAVES) {
            setPhase('end');
            onFinish({ wavesCleared: WAVES, survivors: party.filter(c => (nextHps[c.id] ?? 0) > 0).length, teamwork: tw, knockedOut: false });
            return;
        }
        setWave(wave + 1);
        setEnemies(buildWave(character, wave + 1));
        setTactic(null);
        setPhase('brief');
    };

    if (phase === 'battle') {
        return (
            <div className="fixed inset-0 z-[1100] bg-black">
                <Bg3ArenaCanvas
                    key={seq}
                    character={battleChar}
                    companions={battleParty}
                    enemies={enemies}
                    title={`팀 전투 수행평가 · ${wave + 1}/${WAVES} 웨이브`}
                    subtitle={`작전: ${TACTIC_INFO[(playerLeads ? tactic : npcTactic) || 'focus'].emoji} ${TACTIC_INFO[(playerLeads ? tactic : npcTactic) || 'focus'].label}`}
                    region={character.currentLocation?.region}
                    nation={character.currentLocation?.nation}
                    city={character.currentLocation?.city}
                    arenaTier="skirmish"
                    canFlee
                    onUpdateCharacter={() => {}}
                    onComplete={onBattleEnd}
                    onRetreat={() => onBattleEnd({ isVictory: false, isRetreat: true, turns: 0, playerFinalHp: playerHp, companionFinalHps: {}, defeatedEnemyCount: 0 })}
                />
            </div>
        );
    }

    const hpBar = (hp: number, max: number) => (
        <div className="h-1.5 bg-[#e3e8ef] rounded mt-0.5"><div className={`h-1.5 rounded ${hp > 0 ? 'bg-emerald-400' : 'bg-slate-600'}`} style={{ width: `${Math.max(0, Math.min(100, (hp / max) * 100))}%` }} /></div>
    );

    return (
        <div className="fixed inset-0 z-[1080] bg-[#0b1220] flex items-center justify-center p-3">
            <div className="border-2 border-[#2c4a73] p-[3px] shadow-[inset_0_0_0_2px_#f4f8fd,0_18px_50px_rgba(0,0,0,.65)] w-full max-w-lg bg-[#cfd9e6]   rounded-2xl shadow-2xl p-4 sm:p-5 space-y-3 max-h-[92vh] overflow-y-auto">
                <div className="flex items-center justify-between">
                    <div className="text-base font-black text-white">⚔ 팀 전투 수행평가 · {Math.min(wave + 1, WAVES)} / {WAVES} 웨이브</div>
                    <div className="text-[11px] text-orange-700 font-bold">팀워크 {Math.min(16, teamwork)}/16</div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                    <div className="p-2 rounded-xl bg-amber-100 border border-amber-400 text-xs">
                        <div className="font-bold text-amber-700 truncate">{playerLeads ? '👑 ' : ''}{character.name} (나){roleOfBattleRole(character.battleRole as any) ? ` · ${ROLE_INFO[roleOfBattleRole(character.battleRole as any)!].label}` : ''}</div>
                        {hpBar(playerHp, maxHpOf(character))}
                    </div>
                    {party.map((c, i) => {
                        const r = roleOfBattleRole(c.battleRole as any) || 'dealer';
                        const hp = hps[c.id] ?? 0;
                        return (
                            <div key={c.id} className={`p-2 rounded-xl border text-xs ${hp > 0 ? 'bg-white border-[#c3cdda]' : 'bg-[#eef1f6] border-[#c3cdda] opacity-60'}`}>
                                <div className="font-bold text-[#2b3648] truncate">{!playerLeads && i === 0 ? '👑 ' : ''}{ROLE_INFO[r].emoji} {c.name} <span className={`${ROLE_INFO[r].color} font-normal`}>{ROLE_INFO[r].label}</span></div>
                                {hp > 0 ? hpBar(hp, maxHpOf(c)) : <div className="text-[10px] text-[#6b7a90]">이탈</div>}
                            </div>
                        );
                    })}
                </div>

                <div className="p-3 rounded-xl bg-red-100 border border-red-400 text-xs space-y-1">
                    <div className="font-bold text-red-700">이번 웨이브 적 ({enemies.length})</div>
                    <div className="text-[#3d4b61]">{enemies.map(e => `${e.name} Lv${e.level}`).join(' · ')}</div>
                </div>

                {playerLeads ? (
                    <div className="space-y-2">
                        <div className="text-xs font-bold text-[#2b3648]">👑 리더 작전 선택 — 상황에 맞는 작전이면 팀워크 +3</div>
                        <div className="grid grid-cols-3 gap-2">
                            {(Object.keys(TACTIC_INFO) as ExamTactic[]).map(t => (
                                <button
                                    key={t}
                                    onClick={() => setTactic(t)}
                                    className={`p-2 rounded-xl border text-left ${tactic === t ? 'bg-orange-100 border-orange-300 text-[#2b3648]' : 'bg-white border-[#c3cdda] text-[#3d4b61]'}`}
                                >
                                    <div className="text-sm font-black">{TACTIC_INFO[t].emoji} {TACTIC_INFO[t].label}</div>
                                    <div className="text-[10px] text-[#3d4b61]">{TACTIC_INFO[t].desc}</div>
                                    <div className="text-[10px] text-[#6b7a90] mt-0.5">좋을 때: {TACTIC_INFO[t].goodWhen}</div>
                                </button>
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className="p-3 rounded-xl bg-sky-100 border border-sky-400 text-xs space-y-1">
                        <div><b className="text-sky-700">👑 {npcLeader?.name} 선배</b>: "{TACTIC_INFO[npcTactic].emoji} {TACTIC_INFO[npcTactic].label}으로 간다! {TACTIC_INFO[npcTactic].goodWhen.replace(' 때', '')} 땐 이게 맞아."</div>
                        <div className="text-[#5b6a82]">작전 효과: {TACTIC_INFO[npcTactic].desc} · 이번 웨이브에서 팀원이 아무도 쓰러지지 않으면 팀워크 +3</div>
                    </div>
                )}

                {log.length > 0 && <div className="text-[11px] text-[#5b6a82] space-y-0.5">{log.map((l, i) => <div key={i}>✓ {l}</div>)}</div>}

                <button
                    disabled={playerLeads && !tactic}
                    onClick={startWave}
                    className={`w-full py-3 rounded-xl font-black text-sm ${playerLeads && !tactic ? 'bg-[#e3e8ef] !text-[#6b7a90] text-[#6b7a90]' : 'bg-gradient-to-r from-orange-500 to-rose-500 text-white'}`}
                >
                    {playerLeads && !tactic ? '작전을 골라 주세요' : `${wave + 1}웨이브 전투 시작`}
                </button>
            </div>
        </div>
    );
};

export default TeamBattleRun;
