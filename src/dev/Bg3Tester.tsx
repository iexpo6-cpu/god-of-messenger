/**
 * BG3 전투 테스터 (개발 서버 전용): http://localhost:3010/?tester=bg3
 * 저장 데이터 없이 테스트 캐릭터로 BG3 전투장을 바로 열어 타격 이펙트·컷신을 반복 확인한다.
 * - 적 수·적 레벨을 바꾸거나 '다시 시작'으로 새 전투를 연다
 * - 전투 결과는 이 화면 안에서만 기록되고 저장되지 않는다
 */
import React, { useState } from 'react';
import Bg3ArenaCanvas from '../components/bg3/Bg3ArenaCanvas';
import { INITIAL_CHARACTER } from '../constants';
import { SEASONAL_BOSSES } from '../mythicbossmonsters';
import { generateProceduralEnemy } from '../utils/enemyGeneration';
import { ClassTier, CombatStyle, SkillType } from '../types';
import type { Character, Enemy, Skill } from '../types';
import { FX_PRESETS, buildPresetAnimation } from '../services/skillFxPresets';

// ?tester=bg3&boss=마신 임페리얼&bosshp=600 → 첫 번째 적을 그 이름의 보스로 (단계 전환 확인용)
const bossQuery = new URLSearchParams(window.location.search);
const makeEnemies = (count: number, level: number): Enemy[] =>
    Array.from({ length: count }, (_, i) => {
        // ?tester=bg3&monster=겨울 여신 페르히타,광산 코볼트 → 그 이름의 몬스터를 차례로 내보낸다
        const named = (bossQuery.get('monster') || '').split(',').filter(Boolean);
        const e: any = { ...generateProceduralEnemy(level, named[i % named.length]), id: `tester_enemy_${Date.now()}_${i}` };
        // ?tester=bg3&foe=pt_euro_m124,pt_asia_m104 → 적이 그 인물 모습으로 나온다 (첫째는 검, 둘째부터는 창잡이 계열)
        const foe = (bossQuery.get('foe') || '').split(',').filter(Boolean)[i];
        if (foe) Object.assign(e, { name: foe, npcLook: { id: e.id, name: foe, gender: 'male', rpgSpriteKey: foe }, ...(i === 0 ? { equipment: { weapon: { id: 'foe_weapon', name: '장검', type: 'Weapon' } } } : { combatStyle: CombatStyle.SPEARMAN }) });
        const boss = bossQuery.get('boss');
        if (i > 0 || !boss) return e as Enemy;
        const hp = Number(bossQuery.get('bosshp')) || 600;
        // 실제 게임과 같은 보스 그림
        const data = Object.values(SEASONAL_BOSSES).find(b => b.name === boss || b.name.endsWith(boss));
        return { ...e, visualUrl: data?.visualUrl || e.visualUrl, name: boss, isBoss: true, hp, maxHp: hp, stats: { ...e.stats, hp, maxHp: hp } } as Enemy;
    });

const makeCharacter = (): Character => {
    const base = INITIAL_CHARACTER as Character;
    // &video=1 → 모든 기술에 이펙트 영상을 단다 (영상 재생 화면 확인용)
    const picked = fxSkills.length > 0 ? fxSkills : kit.length > 0 ? kit : base.skills;
    const skills = bossQuery.get('video') ? picked.map(k => ({ ...k, videoUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' })) : picked;
    // 보스 시험에서는 버틸 수 있게 능력치를 올린다
    const stats: any = new URLSearchParams(window.location.search).get('boss')
        ? { ...base.stats, str: 400, agi: 2000, vit: 3000, def: 800, hp: 90000, maxHp: 90000 }
        : base.stats;
    return { ...base, id: 'bg3_tester', name: '테스터', currentTime: bossQuery.get('time') || '14:00', rpgSpriteKey: lpcWeapons.length ? undefined : look[0], ...lpcLook, equipment: armed(base, 0), skills, stats } as Character;
};

// ?tester=bg3&look=npc_soldier_asia,npc_civil_smith → 첫 번째는 주인공, 나머지는 동료 외형
// &weapons=Spear,Sword → 같은 순서로 장착할 무기 종류
const query = new URLSearchParams(window.location.search);
// &lpc=Sword,Spear,Staff → LPC 파츠 캐릭터가 그 무기를 들고 나온다 (첫 번째가 주인공)
const lpcWeapons = (query.get('lpc') || '').split(',').filter(Boolean);
const look = lpcWeapons.length ? lpcWeapons.map(w => `lpc_${w}`) : (query.get('look') || '').split(',').filter(Boolean);
const weapons = lpcWeapons.length ? lpcWeapons : (query.get('weapons') || '').split(',').filter(Boolean);
const lpcLook = lpcWeapons.length
    ? { lpcAppearance: { bodyType: 'male' as const, skinColor: '#f9d5ba', hairColor: '#7c4526', parts: [['body'], ['heads_human_male'], ['hair_plain'], ['torso_clothes_longsleeve', '#3b5b8c'], ['legs_pants', '#4a3a2c'], ['feet_boots_basic', '#3a2a20']].map(([partId, color]) => ({ partId, color })) } }
    : {};
function armed(base: any, i: number) {
    return weapons[i] ? { ...base.equipment, weapon: { id: `tester_weapon_${i}`, name: weapons[i], weaponType: weapons[i] } } : base.equipment;
}
// &fx=earth_slash,moon_bolt,sun_burst,body_buff → 연구소 프리셋을 입힌 스킬 목록을 주인공 스킬로 쓴다 (전투에서 프리셋 재생 확인용)
const fxSkills: Skill[] = (query.get('fx') || '').split(',').filter(Boolean).map((id, i) => {
    const preset = FX_PRESETS.find(p => p.id === id);
    if (!preset) return null;
    const isBuff = preset.form === 'buff';
    return {
        id: `tester_fx_${i}`,
        name: preset.label,
        description: `프리셋 시험: ${preset.label}`,
        tier: ClassTier.FIRST,
        type: isBuff ? SkillType.BUFF : SkillType.MAGIC,
        targetType: preset.form === 'burst' ? 'aoe' : undefined,
        mpCost: 1,
        level: 1,
        maxLevel: 1,
        currentMastery: 0,
        effectFormula: isBuff ? 'MaxHP 10% 회복' : 'INT*1.0',
        powerRatio: 100,
        frameAnimation: buildPresetAnimation(preset)
    } as Skill;
}).filter((s): s is Skill => !!s);
// &grade=last 를 더하면 컷신이 나오는 라스트 등급이 된다
// &kit=1 → 모두에게 전술 시험용 기술(단일·범위·약화·회복·강화·MP회복)을 준다
const kit: Skill[] = !query.get('kit') ? [] : ([
    ['강타', SkillType.PHYSICAL, 5], ['폭발', SkillType.MAGIC, 20, { targetType: 'aoe' }], ['약화', SkillType.DEBUFF, 8],
    ['치유', SkillType.HEAL, 10], ['강화', SkillType.BUFF, 10], ['정신회복', SkillType.BUFF, 6, { buffEffects: [{ type: 'MP_RECOV', value: 30 }] }]
] as Array<[string, SkillType, number, Partial<Skill>?]>).map(([name, type, mpCost, extra], i) => ({
    id: `tester_kit_${i}`, name, description: name, tier: query.get('grade') === 'last' ? ClassTier.LAST : ClassTier.FIRST, illustrationUrl: query.get('grade') === 'last' ? '/assets/visuals/portraits/afri_f34.jpg' : undefined, type, mpCost, level: 1, maxLevel: 1, currentMastery: 0,
    effectFormula: type === SkillType.HEAL ? 'MaxHP 20% 회복' : 'INT*1.0', powerRatio: 100, ...extra
} as Skill));
// &tactics=움직임:노릴 적:전술:스킬 방식 (동료 순서대로, 비우면 기본값)
const tacticOf = (i: number) => {
    const [tacticsMovement, tacticsTarget, currentTactics, tacticsSkillFocus] = (query.get('tactics') || '').split(',')[i]?.split(':') || [];
    return { tacticsMovement: tacticsMovement || undefined, tacticsTarget: tacticsTarget || undefined, currentTactics: currentTactics || undefined, tacticsSkillFocus: tacticsSkillFocus || undefined };
};
const allies = look.slice(1).map((key, i) => ({
    ...(INITIAL_CHARACTER as any), id: `tester_ally_${i}`, name: key.replace(/^npc_/, ''), rpgSpriteKey: lpcWeapons.length ? undefined : key, ...lpcLook, companions: [],
    equipment: armed(INITIAL_CHARACTER, i + 1),
    ...tacticOf(i),
    ...(kit.length ? { skills: kit } : {}),
    // 보스 시험에서는 동료도 버틸 수 있게
    ...(query.get('boss') ? { stats: { ...(INITIAL_CHARACTER as any).stats, str: 400, agi: 2000, vit: 3000, def: 800, hp: 90000, maxHp: 90000 } } : {})
}));

const Bg3Tester: React.FC = () => {
    const [enemyCount, setEnemyCount] = useState(3);
    const [enemyLevel, setEnemyLevel] = useState(1);
    const [seq, setSeq] = useState(0);
    const [character, setCharacter] = useState<Character>(makeCharacter);
    const [enemies, setEnemies] = useState<Enemy[]>(() => makeEnemies(3, 1));
    const [log, setLog] = useState<string[]>([]);

    const restart = (next: { count?: number; level?: number } = {}) => {
        const c = next.count ?? enemyCount;
        const l = next.level ?? enemyLevel;
        setEnemyCount(c);
        setEnemyLevel(l);
        setCharacter(makeCharacter());
        setEnemies(makeEnemies(c, l));
        setSeq(n => n + 1);
    };

    const btn = (active: boolean) =>
        `px-2 py-1 rounded-lg text-xs font-bold border ${active ? 'bg-amber-300 border-amber-100 text-slate-950' : 'bg-white/5 border-white/15 text-slate-300 hover:bg-white/10'}`;

    const loc = query.get('region') ? { region: query.get('region')!, nation: query.get('nation') || '', city: '' } : character.currentLocation || { region: '아시아', nation: '대한민국', city: '서울' };

    return (
        <div className="w-screen h-screen flex flex-col bg-[#070b16] text-slate-200">
            <div className="flex flex-wrap items-center gap-3 px-3 py-2 border-b border-white/10 bg-[#0c1324] relative z-[500]">
                <span className="text-sm font-bold text-amber-300">🧪 BG3 전투 테스터</span>
                <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-400">적 수</span>
                    {[1, 2, 3, 5].map(n => (
                        <button key={n} className={btn(enemyCount === n)} onClick={() => restart({ count: n })}>{n}</button>
                    ))}
                </div>
                <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-400">적 레벨</span>
                    {[1, 10, 30].map(l => (
                        <button key={l} className={btn(enemyLevel === l)} onClick={() => restart({ level: l })}>Lv{l}</button>
                    ))}
                </div>
                <button className={btn(false)} onClick={() => restart()}>다시 시작</button>
                {log[0] && <span className="text-[11px] text-slate-400 truncate">{log[0]}</span>}
            </div>
            <div className="flex-1 min-h-0 relative">
                <Bg3ArenaCanvas
                    key={seq}
                    character={character}
                    companions={allies}
                    enemies={enemies}
                    title="테스트 전투"
                    subtitle="BG3 이펙트 확인용"
                    region={loc.region}
                    nation={loc.nation}
                    city={loc.city}
                    canFlee
                    arenaTheme={(query.get('theme') as any) || undefined}
                    isOneOnOne={query.get('theme') === 'tournament'}
                    crowdKey={query.get('crowd') || undefined}
                    arenaTier={(bossQuery.get('tier') as any) || (bossQuery.get('boss') ? 'boss' : 'skirmish')}
                weather={(bossQuery.get('weather') as any) || undefined}
                    onUpdateCharacter={c => setCharacter(c)}
                    onComplete={r => setLog(l => [`전투 끝: ${r.isVictory ? '승리' : '패배'} · ${r.turns}턴`, ...l].slice(0, 5))}
                    onRetreat={() => setLog(l => ['후퇴', ...l].slice(0, 5))}
                />
            </div>
        </div>
    );
};

export default Bg3Tester;
