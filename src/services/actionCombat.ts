/**
 * 실시간 횡스크롤 전투(시험판)의 규칙. 화면과 무관하게 상태만 바꾼다.
 * x 는 가로, z 는 맨 아래 바닥에서의 높이. y 는 화면의 바닥선이고 모두 같다.
 */
import type { WeaponFxKind } from './weaponFxService';
import type { WeaponArt } from './weaponArtImport';

export const ROOM_WIDTH = 2600;
/** 맨 아래 바닥선. 화면에서의 세로 자리를 정한다 */
export const GROUND = 146;
/** 같은 층에 있다고 보는 높이 차 */
const LEVEL = 62;
/** 밟고 설 수 있는 발판. 점프 한 번에 한 층(95)씩 오른다 */
export const PLATFORMS = [
    { x: 340, w: 420, h: 95 },
    { x: 700, w: 340, h: 190 },
    { x: 1180, w: 440, h: 95 },
    { x: 1780, w: 500, h: 95 },
    { x: 2040, w: 300, h: 190 }
];
/** 그 자리에서 발밑에 있는 가장 높은 디딜 곳 */
export const surfaceBelow = (x: number, z: number) => PLATFORMS.reduce((top, p) => x >= p.x && x <= p.x + p.w && p.h <= z + 0.5 && p.h > top ? p.h : top, 0);
const GRAVITY = 1700;
/** 같은 방향을 이만큼 누르고 있으면 달린다 */
const RUN_AFTER = 650;

export type Team = 'ally' | 'enemy';
/** 누르는 칸. s1~s3 에 무엇이 들어가는지는 싸움꾼마다 다르다 */
import { formatCompactKorean as unit } from '../utils/dateFormat';
import type { ClassTier, Item, Skill } from '../types';
import type { Bg3StatusEffect } from './bg3ArenaEngine';
import type { Bg3TacticSettings } from './bg3Tactics';
import { bossMaxPhase } from './bg3BossPhase';
import { absorb, addStatus, afterHit, applySupport, castBuff, bossPattern, clampPhase, companionOrders, inTelegraph, lay, raisePhase, revive, rooted, scaleDamage, tickRules, type Timer, type Pool, type Status , has } from './actionRules';
import { BOND_IDS, chargeBond, guardStance, mountStrike, onHit, summon, turnTick, useItem } from './actionExtras';
import { isAttackSkillWithBuff } from '../utils/finalClassSkillHelper';

export type SkillId = 'attack' | 'dodge' | 'jump' | `s${number}`;
export type SkillForm = 'rush' | 'spin' | 'blast' | 'heal' | 'buff' | 'blink' | 'item' | 'summon';
export interface Slot {
    name: string; form: SkillForm; mp: number; cooldown: number;
    /** 회복: 최대 HP 의 비율 */
    heal?: number;
    /** 소모품: 채워 주는 양과 남은 개수 */
    restore?: { hp: number; mp: number };
    count?: number;
    /** 순간이동: 도착한 자리의 적에게 피해 */
    strikes?: boolean;
    /** 지금 무기로는 쓸 수 없다 */
    locked?: boolean;
    /** 신력 계통 (상성·지면) */
    element?: string;
    /** 맞은 상대에게 거는 상태이상 */
    statuses?: Bg3StatusEffect[];
    /** 아군에게 두르는 보호막 (최대 HP 비율), 상태이상 해제, 부활 (HP 비율) */
    shield?: number;
    cleanse?: boolean;
    revive?: number;
    /** 버튼 그림을 고를 원래 스킬이나 아이템 */
    source?: { skill?: Skill; item?: Item };
}

export const DEFAULT_KIT: Partial<Record<SkillId, Slot>> = {
    s1: { name: '돌진베기', form: 'rush', mp: 8, cooldown: 4000 },
    s2: { name: '회전베기', form: 'spin', mp: 12, cooldown: 6000 },
    s3: { name: '신력폭발', form: 'blast', mp: 25, cooldown: 10000 }
};
const BASIC: Record<'attack' | 'dodge' | 'jump', { mp: number; cooldown: number }> = { attack: { mp: 0, cooldown: 0 }, dodge: { mp: 0, cooldown: 1100 }, jump: { mp: 0, cooldown: 0 } };
const JUMP_SPEED = 620;
/** 이 높이 위로 뜨면 바닥을 치는 공격은 닿지 않는다 */
const CLEAR_HEIGHT = 40;
export const costOf = (f: Fighter, id: SkillId): { mp: number; cooldown: number } | undefined => id === 'attack' || id === 'dodge' || id === 'jump' ? BASIC[id] : f.kit?.[id];
/** 게임 계산식이 없을 때의 배수 */
const FORM_POWER: Record<SkillForm, number> = { rush: 1.8, spin: 2.1, blast: 3.4, heal: 0, buff: 0, blink: 2, item: 0, summon: 0 };

export interface Telegraph {
    /** ring: 가운데가 안전 · row: 가로 띠 · column: 세로 기둥 */
    kind: 'circle' | 'line' | 'ring' | 'row' | 'column';
    inner?: number;
    x: number;
    y: number;
    z: number;
    /** 원: 반지름. 줄: 길이(방향은 face) */
    size: number;
    face: 1 | -1;
    start: number;
    ms: number;
}

export interface Fighter {
    id: string;
    name: string;
    team: Team;
    role: 'player' | 'companion' | 'monster' | 'boss';
    x: number;
    y: number;
    face: 1 | -1;
    hp: number;
    maxHp: number;
    mp: number;
    maxMp: number;
    power: number;
    /** 예고 공격에 묻어 오는 상태이상 */
    patternStatuses?: Bg3StatusEffect[];
    /** 스킬 연출에 쓰는 원래 인물의 설정 */
    fxOwner?: { shinryokuType?: string; classTier?: ClassTier; weaponFxColor?: string; customElementFx?: any };
    /** 원거리 무기 (평타가 멀리 닿는다) */
    ranged?: boolean;
    kit?: Partial<Record<SkillId, Slot>>;
    /** 게임의 피해 계산. 있으면 power 대신 쓴다 */
    calc?: (target: Fighter, slot: SkillId) => { damage: number; crit?: boolean };
    /** 버프로 공격력이 오른 상태가 끝나는 때 */
    buffUntil?: number;
    timers?: Record<string, Timer>;
    /** 이 싸움에서 쓰는 원래 인물의 복사본과, 버프가 바뀐 뒤 능력치를 다시 읽는 함수 */
    entity?: any;
    /** 바닥에서의 높이와 오르는 속도 */
    z: number;
    vz: number;
    /** 발이 떨어져 있다 */
    air?: boolean;
    /** 맞아서 떠오른 상태 (내려올 때까지 못 움직인다) */
    launched?: boolean;
    /** 발판을 통과해 내려가는 중 */
    dropUntil?: number;
    /** 먼저 눌러 둔 입력 */
    queued?: { id: SkillId; until: number };
    /** 한 방향으로 달리기 시작한 때 */
    runFrom?: number;
    runDir?: number;
    running?: boolean;
    speed: number;
    reach: number;
    /** 그림 크기와 몸통 너비 */
    size: number;
    visualUrl?: string;
    spriteUrl?: string;
    /** 손에 든 무기 */
    weapon?: WeaponFxKind;
    /** 장착 무기의 등급 그림과 올린 그림 */
    weaponGrade?: number;
    weaponArt?: WeaponArt;
    walking: boolean;
    /** 지금 하는 동작. until 까지는 다른 행동을 못 한다 */
    act?: { kind: 'attack' | 'skill' | 'windup' | 'dodge'; skill?: SkillId; form?: SkillForm; start: number; until: number; hitAt?: number; done?: boolean; combo?: number };
    hurtAt?: number;
    stunUntil: number;
    invulnUntil: number;
    ready: Partial<Record<SkillId, number>>;
    combo: number;
    comboUntil: number;
    /** 밀려나는 속도 */
    push: number;
    telegraphs?: Telegraph[];
    nextThink: number;
    element?: string;
    statuses?: Status[];
    shield?: number;
    /** 마나 쉴드 비율, 패시브 피해 감소·흡혈·반사 (%) */
    manaShield?: number;
    dmgReduce?: number;
    lifesteal?: number;
    reflect?: number;
    breakGauge?: number;
    maxBreak?: number;
    brokenUntil?: number;
    affinityAt?: number;
    /** 지면에 의한 이동 배율 */
    slow?: number;
    /** 이동 스킬을 배워야 달릴 수 있다 */
    noRun?: boolean;
    tactics?: Bg3TacticSettings;
    /** 불멸 환생을 확인할 원래 인물의 복사본 */
    lifeEntity?: object;
    boost?: number;
    phasePending?: boolean;
    patternTurn?: number;

    diedAt?: number;
    phase: number;
    /** 탈것 몬스터와 다음 협공 시각 */
    mount?: any;
    mountUrl?: string;
    mountAt?: number;
    /** 소환수: 부른 사람과 사라지는 때 */
    summonedBy?: string;
    summonUntil?: number;
    /** 방어 태세 */
    guarding?: boolean;
    guardAt?: number;
    /** 불사 옵션을 이미 썼다 */
    undied?: boolean;
    /** 피해 계산에 쓰는 주인공 */
    owner?: any;
    /** 몬스터가 다음에 자기 기술을 쓸 수 있는 때 */
    skillAt?: number;
}

export interface Popup { x: number; y: number; text: string; color: string; born: number; big?: boolean }
export interface Spark { x: number; y: number; born: number; big: boolean }
export interface Ring { x: number; y: number; r: number; born: number; color: string }

export interface World {
    fighters: Fighter[];
    popups: Popup[];
    sparks: Spark[];
    rings: Ring[];
    room: number;
    rooms: number;
    shake: number;
    /** 타격 순간 잠깐 멈추는 시간 */
    freeze: number;
    now: number;
    /** 마지막 일격의 느린 화면 (남은 시간) */
    slow: number;
    flash: number;
    hits: number;
    /** 다음 태그를 할 수 있는 때 */
    tagReady?: number;
    hitsUntil: number;
    result?: 'win' | 'lose';
    surfaces: Pool[];
    surfaceTick: number;
    /** 이번 방에서 동료가 이미 건 강화 */
    buffed: Set<string>;
    /** 주인공이 마지막으로 때린 적 */
    focus?: string;
    /** 턴 패시브가 다음에 도는 때, 타격 옵션의 간격 */
    turnAt?: number;
    hooked?: Record<string, number>;
    /** 동료별 인연 게이지 */
    bond?: Record<string, number>;
    /** 탈것이 튀어 나가는 연출 */
    dashes?: { url?: string; from: number; to: number; z: number; born: number }[];
}

export interface Input { vx: number; vy: number; run?: boolean; pressed: Set<SkillId> }

export type Sound = 'slash' | 'hit' | 'crit' | 'blunt' | 'magic' | 'down' | 'miss';

export const makeFighter = (f: Partial<Fighter> & Pick<Fighter, 'id' | 'name' | 'team' | 'role' | 'hp' | 'power'>): Fighter => ({
    x: 200, y: GROUND, z: 0, telegraphs: [], vz: 0, face: f.team === 'enemy' ? -1 : 1, mp: f.maxMp ?? 100, maxMp: 100, speed: 240, reach: 72, size: 84,
    walking: false, stunUntil: 0, invulnUntil: 0, ready: {}, combo: 0, comboUntil: 0, push: 0, nextThink: 0, phase: 1,
    ...f, maxHp: f.maxHp ?? f.hp
});

/** 인연 기술이면 상대 동료의 id */
const bondPartner = (w: World, id: SkillId) => BOND_IDS.includes(id) ? Object.keys(w.bond || {})[BOND_IDS.indexOf(id)] ?? '' : undefined;
const alive = (w: World, team: Team) => w.fighters.filter(f => f.team === team && f.hp > 0);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const cleared = (w: World) => alive(w, 'enemy').length === 0;
/** 보스 해방 단계 수: 일반 1, 신의 사자·제너럴 2, 마신·절대신 3 */
export const phasesOf = (name: string, visualUrl?: string, data?: unknown) => bossMaxPhase({ team: 'enemy', isBoss: true, name, visualUrl, sourceEntity: data } as any);

const hurt = (w: World, from: Fighter, to: Fighter, slot: SkillId, mult: number, push: number, play: (s: Sound) => void, lift = 0) => {
    if (to.hp <= 0 || w.now < to.invulnUntil) return false;
    if (from.team === 'enemy' && to.z - from.z > CLEAR_HEIGHT) return false;
    const real = from.calc?.(to, slot);
    const crit = real ? !!real.crit : from.team === 'ally' && Math.random() < 0.18;
    const form = slot === 'attack' || slot === 'dodge' || slot === 'jump' ? undefined : from.kit?.[slot]?.form;
    const base = real ? real.damage * (form ? 1 : mult) : from.power * (form ? FORM_POWER[form] : mult) * (crit ? 1.7 : 1);
    const ruled = scaleDamage(w, from, to, slot, base * (0.9 + Math.random() * 0.2) * ((from.buffUntil || 0) > w.now ? 1.3 : 1));
    const damage = absorb(w, to, ruled.damage);
    const before = to.hp;
    let next = Math.max(0, to.hp - damage);
    if (to.role === 'boss') next = clampPhase(to, next);
    to.hp = next;
    to.hurtAt = w.now;
    if (from.role === 'player') w.focus = to.id;
    // 때리기 직전의 적은 경직되지 않는다 (피해야 한다)
    const armed = to.team === 'enemy' && to.act?.kind === 'windup' && !!to.act.hitAt && w.now > (to.act.start + to.act.hitAt) / 2;
    const boss = to.role === 'boss' || armed;
    // 보스는 경직되지 않는다. 주인공 쪽은 약한 공격에 동작이 끊기지 않고, 큰 공격에만 잠깐 밀린다
    if (!boss && (to.team === 'enemy' || push > 200)) {
        to.stunUntil = w.now + (to.team === 'enemy' ? 340 : 120);
        to.act = undefined;
        to.telegraphs = [];
        to.push = push * from.face;
        // 띄우기: 공중의 적은 맞을 때마다 조금 다시 뜬다
        if (to.team === 'enemy' && (to.air || lift)) { to.vz = to.air ? Math.max(to.vz, 260) : lift; to.air = true; to.launched = true; }
    }
    if (to.team === 'ally') to.invulnUntil = w.now + 450;
    w.popups.push({ x: to.x, y: to.y - to.z - to.size * 0.75, text: unit(damage), color: to.team === 'ally' ? '#fca5a5' : crit ? '#fde047' : '#ffffff', born: w.now, big: crit });
    w.sparks.push({ x: to.x, y: to.y - to.z - to.size * 0.35, born: w.now, big: crit || push > 200 });
    if (from.role === 'player') {
        if (crit || push > 200) w.flash = Math.max(w.flash, 0.18);
        w.hits = w.now < w.hitsUntil ? w.hits + 1 : 1;
        w.hitsUntil = w.now + 2000;
        w.freeze = Math.max(w.freeze, crit || push > 200 ? 55 : 24);
    }
    if (crit || push > 200 || to.role === 'player') w.shake = Math.max(w.shake, crit ? 9 : 6);
    play(crit ? 'crit' : 'hit');
    afterHit(w, from, to, slot, before - to.hp, ruled);
    onHit(w, from, to, before - to.hp, crit);
    if (to.role === 'player') chargeBond(w, 3);
    if (from.team === 'ally' && to.hp > 0) {
        const extra = mountStrike(w, from, to);
        if (extra) {
            let left = Math.max(0, to.hp - absorb(w, to, extra));
            if (to.role === 'boss') left = clampPhase(to, left);
            w.popups.push({ x: to.x, y: to.y - to.z - to.size * 1.05, text: unit(to.hp - left), color: '#34d399', born: w.now, big: true });
            to.hp = left;
        }
    }
    if (to.hp === 0 && !revive(w, to)) {
        to.diedAt = w.now; to.act = undefined; to.telegraphs = [];
        // 쓰러지며 뒤로 날아간다
        if (to.role !== 'boss') { to.push = 520 * from.face; to.vz = Math.max(to.vz, 420); to.air = true; to.launched = true; }
        else { w.slow = 900; w.flash = 0.7; w.shake = 22; }
        play('down');
    }
    return true;
};

/** 앞쪽 직사각 범위의 상대 */
const inFront = (a: Fighter, b: Fighter, reach: number, lane = LEVEL) => {
    const dx = (b.x - a.x) * a.face;
    const body = b.size * 0.22;
    return dx > -24 - body && dx < reach + body && Math.abs(b.z - a.z) <= lane;
};

const usable = (w: World, f: Fighter, id: SkillId) => {
    const cost = costOf(f, id);
    const slot = f.kit?.[id];
    const wasted = slot?.form === 'item' && !!slot.restore && !(slot.restore.hp && f.hp < f.maxHp) && !(slot.restore.mp && f.mp < f.maxMp);
    if (id !== 'attack' && id !== 'dodge' && id !== 'jump' && slot?.form !== 'item' && has(f, '침묵')) return false;
    const partner = bondPartner(w, id);
    if (partner !== undefined && (w.bond?.[partner] || 0) < 100) return false;
    return !!cost && !wasted && !slot?.locked && slot?.count !== 0 && (f.ready[id] || 0) <= w.now && f.mp >= cost.mp;
};

const start = (w: World, f: Fighter, skill: SkillId, play: (s: Sound) => void): boolean => {
    if (!usable(w, f, skill)) return false;
    const cost = costOf(f, skill)!;
    if (rooted(f) && (skill === 'dodge' || f.kit?.[skill]?.form === 'rush' || f.kit?.[skill]?.form === 'blink')) return false;
    f.ready[skill] = w.now + cost.cooldown;
    f.mp -= cost.mp;
    if (skill === 'attack') {
        f.combo = w.now < f.comboUntil ? (f.combo % 3) + 1 : 1;
        const last = f.combo === 3;
        f.act = { kind: 'attack', start: w.now, hitAt: w.now + 80, until: w.now + (last ? 320 : 200), combo: f.combo };
        f.comboUntil = w.now + 620;
        play('slash');
    } else if (skill === 'dodge') {
        f.act = { kind: 'dodge', skill, start: w.now, until: w.now + 260 };
        f.invulnUntil = w.now + 340;
        play('miss');
    } else {
        const slot = f.kit![skill]!;
        const form = slot.form;
        const slow = form === 'blast' || form === 'heal' || form === 'buff';
        f.act = { kind: 'skill', skill, form, start: w.now, hitAt: w.now + (slow ? 180 : 80), until: w.now + (form === 'item' ? 160 : slow ? 400 : 300) };
        if (form === 'rush') f.invulnUntil = w.now + 300;
        const partner = bondPartner(w, skill);
        if (partner !== undefined) {
            w.bond![partner] = 0;
            w.flash = Math.max(w.flash, 0.4);
            w.popups.push({ x: f.x, y: f.y - f.z - f.size * 1.3, text: `인연! ${slot.name}`, color: '#f9a8d4', born: w.now, big: true });
        }
        if (form === 'item') {
            slot.count = (slot.count || 0) - 1;
            w.rings.push({ x: f.x, y: f.y - f.z, r: 70, born: w.now, color: '#4ade80' });
        }
        if (form === 'item' && f.entity && slot.source?.item) useItem(w, f, slot.source.item);
        else if (form === 'item') {
            f.hp = Math.min(f.maxHp, f.hp + (slot.restore?.hp || 0));
            f.mp = Math.min(f.maxMp, f.mp + (slot.restore?.mp || 0));
            const text = [slot.restore?.hp && `HP +${unit(slot.restore.hp)}`, slot.restore?.mp && `MP +${unit(slot.restore.mp)}`].filter(Boolean).join(' ');
            w.popups.push({ x: f.x, y: f.y - f.z - f.size * 0.8, text, color: '#86efac', born: w.now });
        }
        if (form === 'blink') {
            w.rings.push({ x: f.x, y: f.y - f.z, r: 80, born: w.now, color: '#a78bfa' });
            f.x = clamp(f.x + f.face * 300, 40, ROOM_WIDTH - 40);
            f.invulnUntil = w.now + 350;
            w.rings.push({ x: f.x, y: f.y - f.z, r: 120, born: w.now, color: '#a78bfa' });
        }
        play(slow || form === 'blink' ? 'magic' : 'slash');
    }
    if (f.team === 'ally' && skill !== 'dodge' && !f.summonedBy && bondPartner(w, skill) === undefined) chargeBond(w, skill === 'attack' ? 2 : 8);
    return true;
};

const strike = (w: World, f: Fighter, play: (s: Sound) => void) => {
    const foes = alive(w, f.team === 'ally' ? 'enemy' : 'ally');
    const act = f.act!;
    if (act.kind === 'attack') {
        const last = act.combo === 3;
        const hit = foes.filter(t => f.ranged
            ? (t.x - f.x) * f.face > -20 && (t.x - f.x) * f.face < 460 && Math.abs(t.z - f.z) <= LEVEL
            : inFront(f, t, f.reach + (last ? 20 : 0)));
        // 원거리는 가장 가까운 하나만, 셋째 타는 꿰뚫는다
        (f.ranged && !last ? [nearest(f, hit)].filter(Boolean) as Fighter[] : hit)
            .forEach(t => hurt(w, f, t, 'attack', last ? 1.6 : 1, last ? 300 : 70, play, last ? 560 : 0));
    } else if (act.form === 'spin') {
        w.rings.push({ x: f.x, y: f.y - f.z, r: 170, born: w.now, color: '#7dd3fc' });
        foes.filter(t => Math.hypot(t.x - f.x, (t.z - f.z) * 1.4) < 170 + t.size * 0.2).forEach(t => hurt(w, f, t, act.skill!, 1, 260, play, 620));
    } else if (act.form === 'blast') {
        const x = clamp(f.x + f.face * 230, 0, ROOM_WIDTH);
        w.rings.push({ x, y: f.y - f.z, r: 210, born: w.now, color: '#fbbf24' });
        w.shake = Math.max(w.shake, 14);
        w.flash = Math.max(w.flash, 0.3);
        foes.filter(t => Math.hypot(t.x - x, (t.z - f.z) * 1.4) < 210 + t.size * 0.2).forEach(t => hurt(w, f, t, act.skill!, 1, 420, play, 500));
    } else if (act.form === 'blink') {
        if (f.kit![act.skill!]!.strikes) foes.filter(t => Math.hypot(t.x - f.x, (t.z - f.z) * 1.4) < 150 + t.size * 0.2).forEach(t => hurt(w, f, t, act.skill!, 1, 240, play, 450));
    } else if (act.form === 'buff') {
        applySupport(w, f, act.skill!);
        castBuff(w, f, act.skill!);
        for (const a of alive(w, f.team)) {
            w.rings.push({ x: a.x, y: a.y - a.z, r: 70, born: w.now, color: '#fbbf24' });
        }
    } else if (act.form === 'summon') {
        const skill = f.kit![act.skill!]!.source?.skill;
        if (skill) summon(w, f, skill);
    } else if (act.form === 'heal') {
        applySupport(w, f, act.skill!);
        castBuff(w, f, act.skill!);
        const rate = f.kit![act.skill!]!.heal || 0.25;
        for (const a of alive(w, f.team)) {
            const up = Math.min(a.maxHp - a.hp, Math.round(a.maxHp * rate));
            a.hp += up;
            w.popups.push({ x: a.x, y: a.y - a.z - a.size * 0.8, text: `+${unit(up)}`, color: '#86efac', born: w.now });
            w.rings.push({ x: a.x, y: a.y - a.z, r: 70, born: w.now, color: '#4ade80' });
        }
    }
};

/** 적의 예고가 끝났을 때 */
const land = (w: World, f: Fighter, t: Telegraph, play: (s: Sound) => void) => {
    const power = t.kind === 'line' ? 1.5 : t.kind === 'circle' ? 1.8 : 1.6;
    alive(w, 'ally').filter(a => inTelegraph(t, a)).forEach(a => {
        if (hurt(w, f, a, 'attack', power, 300, play)) f.patternStatuses?.forEach(s => addStatus(w, a, s));
    });
    const y = t.y - t.z;
    if (t.kind === 'line') { f.x = clamp(t.x + t.face * t.size * 0.85, 40, ROOM_WIDTH - 40); f.air = true; }
    else {
        w.rings.push({ x: t.x, y, r: t.kind === 'column' ? 110 : t.size, born: w.now, color: '#f87171' });
        w.shake = Math.max(w.shake, 10);
        if (f.element && t.kind === 'circle') lay(w, t.x, t.z, f.element);
    }
    play('blunt');
};

const move = (f: Fighter, vx: number, dt: number, boost = 1) => {
    f.walking = Math.abs(vx) > 0.15;
    if (!f.walking) return;
    if (rooted(f)) { f.walking = false; return; }
    f.x = clamp(f.x + clamp(vx, -1, 1) * f.speed * (f.slow ?? 1) * boost * dt / 1000, 40, ROOM_WIDTH - 40);
    f.face = vx > 0 ? 1 : -1;
};

const jump = (f: Fighter) => { f.vz = JUMP_SPEED; f.air = true; };
/** 발판 위에서 아래층으로 뛰어내린다 */
const drop = (w: World, f: Fighter) => { f.dropUntil = w.now + 220; f.z -= 2; f.vz = -60; f.air = true; };
const distance = (a: Fighter, b: Fighter) => Math.hypot(a.x - b.x, a.z - b.z);

/** 상대가 다른 층에 있으면 그쪽으로 오르내린다. 오르내릴 일이 있으면 true */
const climb = (w: World, f: Fighter, target: Fighter, dt: number) => {
    if (f.air || target.air) return false;
    if (target.z < f.z - LEVEL) {
        drop(w, f);
        return true;
    }
    if (target.z <= f.z + LEVEL) return false;
    // 뛰어서 닿는 발판 가운데 상대 쪽에 가장 가까운 것
    const reach = f.z + JUMP_SPEED * JUMP_SPEED / (2 * GRAVITY) - 4;
    const steps = PLATFORMS.filter(p => p.h > f.z + 1 && p.h <= reach);
    const off = (p: typeof PLATFORMS[number]) => Math.abs(clamp(target.x, p.x + 30, p.x + p.w - 30) - f.x);
    const next = steps.sort((a, b) => off(a) - off(b))[0];
    if (!next) return false;
    const goal = clamp(f.x, next.x + 30, next.x + next.w - 30);
    if (Math.abs(goal - f.x) < 8) { jump(f); f.walking = false; }
    else move(f, clamp((goal - f.x) / 40, -1, 1), dt);
    return true;
};

const nearest = (from: Fighter, list: Fighter[]) =>
    list.reduce<Fighter | undefined>((best, f) => !best || distance(f, from) < distance(best, from) ? f : best, undefined);

/** 주인공에게서 이 거리 안의 적만 동료가 맡는다 */
const ENGAGE = 420;

/** 차례대로 간격을 두고 뒤따른다. 주인공이 걸으면 등 뒤로, 서 있으면 지금 있는 쪽에 선다 */
const follow = (f: Fighter, lead: Fighter, rank: number, dt: number) => {
    const space = 90 + rank * 85;
    const side = lead.walking ? -lead.face : Math.sign(f.x - lead.x) || -lead.face;
    const d = lead.x + side * space - f.x;
    if (Math.abs(d) < (f.walking ? 8 : 40)) { f.walking = false; f.face = lead.face; return; }
    // 뒤처지면 서둘러 따라붙는다
    move(f, clamp(d / 50, -1, 1), dt, Math.abs(d) > 180 ? 1.9 : 1.15);
};

const think = (w: World, f: Fighter, dt: number, play: (s: Sound) => void) => {
    const foes = alive(w, f.team === 'ally' ? 'enemy' : 'ally');
    const lead = w.fighters.find(o => o.role === 'player');
    const orders = f.role === 'companion' ? companionOrders(w, f, id => usable(w, f, id)) : undefined;
    // 동료는 예고 범위에서 먼저 빠져나온다
    if (orders?.avoid) {
        const danger = alive(w, 'enemy').flatMap(e => e.telegraphs || []).find(t => inTelegraph(t, f, 20));
        // 원과 기둥은 옆으로 빠지고(고리는 안쪽으로), 가로로 쓸고 가는 것은 뛰어넘는다
        if (danger) {
            if (danger.kind === 'circle' || danger.kind === 'column') return move(f, Math.sign(f.x - danger.x) || 1, dt);
            if (danger.kind === 'ring') return move(f, Math.sign(danger.x - f.x) || 1, dt);
            if (!f.air && !rooted(f) && w.now - danger.start > danger.ms - 260) jump(f);
            f.walking = false;
            return;
        }
    }
    // 지원 기술은 적과 떨어져 있어도 쓴다
    const form = orders?.skill && f.kit![orders.skill]!.form;
    if ((form === 'heal' || form === 'buff') && w.now >= f.nextThink) {
        const needed = form === 'heal' ? alive(w, f.team).some(a => a.hp < a.maxHp) || w.fighters.some(a => a.team === f.team && a.hp <= 0) : !f.timers?.[f.kit![orders!.skill!]!.name];
        if (needed && start(w, f, orders!.skill!, play)) { f.walking = false; f.nextThink = w.now + 420; return; }
    }
    // 주인공 곁: 4m(128) 밖으로 나가지 않는다
    if (orders?.move === 'guard' && lead) {
        if (climb(w, f, lead, dt)) return;
        if (Math.abs(lead.x - f.x) > 128) return move(f, Math.sign(lead.x - f.x), dt);
    }
    let target = orders?.target || nearest(f, foes);
    // 동료는 주인공 근처의 적만 상대한다. 멀리 있는 적에게 혼자 달려가지 않고 뒤따른다
    const rank = f.role === 'companion' ? w.fighters.filter(o => o.role === 'companion' && o.hp > 0).indexOf(f) : 0;
    if (f.role === 'companion' && lead && target && Math.abs(target.x - lead.x) > ENGAGE) target = undefined;
    if (!target) {
        if (f.role !== 'companion' || !lead) { f.walking = false; return; }
        if (climb(w, f, lead, dt)) return;
        follow(f, lead, rank, dt);
        return;
    }
    const dx = target.x - f.x;
    const dz = target.z - f.z;
    if (w.now >= f.nextThink && f.role === 'boss') {
        if (Math.random() < 0.55) {
            f.face = dx >= 0 ? 1 : -1;
            // 돌진과 단계별 예고 공격을 섞는다
            f.telegraphs = Math.random() < 0.3
                ? [{ kind: 'line', x: f.x, y: target.y, z: target.z, size: 420, face: f.face, start: w.now, ms: f.phase > 1 ? 750 : 950 }]
                : bossPattern(w, f, target);
            if (f.telegraphs[0].kind === 'line' && f.z !== target.z) { f.z = target.z; f.air = true; f.vz = 0; }
            const longest = Math.max(...f.telegraphs.map(t => t.ms));
            f.act = { kind: 'windup', start: w.now, until: w.now + longest + 500 };
            f.walking = false;
            f.nextThink = w.now + longest + (f.phase > 1 ? 1500 : 2200);
            return;
        }
        f.nextThink = w.now + 900;
    }
    // 거리 유지: 원거리 동료는 닿는 한도에서 멀리 선다
    // 동료끼리 같은 자리에 서지 않게 차례대로 조금씩 물러선다
    const gap = (orders?.move === 'keep' && f.ranged ? 360 : f.reach * 0.75 + target.size * 0.2) + rank * 46;
    if (orders?.move !== 'hold' && climb(w, f, target, dt)) return;
    if (Math.abs(dx) <= gap + 14 && Math.abs(dz) <= LEVEL) {
        f.face = dx >= 0 ? 1 : -1;
        f.walking = false;
        if (f.team === 'ally') {
            if (w.now >= f.nextThink) {
                const attackSkill = orders?.skill && !['heal', 'buff'].includes(f.kit![orders.skill]!.form) ? orders.skill : undefined;
                start(w, f, attackSkill || 'attack', play);
                f.nextThink = w.now + 420;
            }
        } else if (w.now >= f.nextThink) {
            // 때리기 전에 몸을 움츠려 알린다
            const wind = f.role === 'boss' ? 420 : 520;
            const ids = (Object.keys(f.kit || {}) as SkillId[]).filter(id => usable(w, f, id));
            const own = ids.length && w.now >= (f.skillAt || 0) && Math.random() < 0.4 ? ids[Math.floor(Math.random() * ids.length)] : undefined;
            if (own) {
                f.skillAt = w.now + 6000;
                f.mp -= f.kit![own]!.mp;
                f.ready[own] = w.now + f.kit![own]!.cooldown;
                w.popups.push({ x: f.x, y: f.y - f.z - f.size, text: f.kit![own]!.name, color: '#fca5a5', born: w.now, big: true });
            }
            f.act = { kind: 'windup', skill: own, start: w.now, hitAt: w.now + wind, until: w.now + wind + 300 };
            f.nextThink = w.now + 1500 + Math.random() * 900;
        }
        return;
    }
    if (orders?.move === 'hold') { f.walking = false; f.face = dx >= 0 ? 1 : -1; return; }
    // 옆에 서서 때리도록 상대의 좌우를 노린다
    const side = dx >= 0 ? -1 : 1;
    const gx = target.x + side * gap - f.x;
    move(f, Math.abs(gx) < 6 ? 0 : clamp(gx / 40, -1, 1), dt);
    f.face = dx >= 0 ? 1 : -1;
};

/**
 * 조종하는 인물을 동료와 바꾼다. 바뀐 쪽은 알아서 싸운다.
 * id 를 안 주면 다음 차례의 살아 있는 동료.
 */
export const tag = (w: World, id: string | undefined, play: (s: Sound) => void): boolean => {
    const allies = w.fighters.filter(f => f.team === 'ally' && !f.summonedBy);
    const at = allies.findIndex(f => f.role === 'player');
    const cur = allies[at];
    const order = allies.map((_, i) => allies[(at + i + 1) % allies.length]).filter(f => f !== cur && f.hp > 0);
    const next = id ? order.find(f => f.id === id) : order[0];
    // 쓰러져서 바꾸는 것은 기다리지 않는다
    if (!next || (cur.hp > 0 && (w.tagReady || 0) > w.now)) return false;
    cur.role = 'companion';
    next.role = 'player';
    for (const f of [cur, next]) Object.assign(f, { queued: undefined, running: false, runDir: 0, nextThink: w.now + 300 });
    next.invulnUntil = Math.max(next.invulnUntil, w.now + 500);
    w.tagReady = w.now + 1200;
    w.rings.push({ x: next.x, y: next.y - next.z, r: 90, born: w.now, color: '#38bdf8' });
    w.popups.push({ x: next.x, y: next.y - next.z - next.size, text: '태그!', color: '#7dd3fc', born: w.now });
    play('magic');
    return true;
};

export const step = (w: World, input: Input, realDt: number, play: (s: Sound) => void) => {
    const player = w.fighters.find(f => f.role === 'player')!;
    for (const id of input.pressed) if (id !== 'dodge' && id !== 'jump') player.queued = { id: player.queued && id === 'attack' && player.queued.id !== 'attack' && player.queued.until > w.now ? player.queued.id : id, until: w.now + 240 };
    if (w.freeze > 0) { w.freeze -= realDt; return; }
    let dt = realDt;
    if (w.slow > 0) { w.slow -= realDt; dt *= 0.28; }
    w.flash = Math.max(0, w.flash - realDt * 0.0025);
    w.now += dt;
    w.shake = Math.max(0, w.shake - dt * 0.04);
    w.popups = w.popups.filter(p => w.now - p.born < 750);
    w.sparks = w.sparks.filter(p => w.now - p.born < 220);
    w.rings = w.rings.filter(p => w.now - p.born < 380);
    tickRules(w);
    turnTick(w);
    if (w.dashes) w.dashes = w.dashes.filter(d => w.now - d.born < 420);
    for (const f of w.fighters) {
        if (f.team === 'ally' && f.hp > 0) f.mp = Math.min(f.maxMp, f.mp + f.maxMp * dt * 0.00006);
        f.y = GROUND;
        // 발판 끝을 벗어나면 떨어진다
        if (!f.air && surfaceBelow(f.x, f.z) < f.z - 0.5) f.air = true;
        if (f.air) {
            f.vz -= GRAVITY * dt / 1000;
            const next = f.z + f.vz * dt / 1000;
            // 내려올 때만 발판에 걸린다. 올라갈 때와 뛰어내릴 때는 통과한다
            const floor = f.vz <= 0 && !((f.dropUntil || 0) > w.now) ? surfaceBelow(f.x, f.z) : 0;
            if (f.vz <= 0 && next <= floor) {
                f.z = floor;
                f.vz = 0;
                f.air = false;
                // 띄워진 적만 착지 뒤에 잠깐 굳는다
                if (f.launched && f.hp > 0 && f.team === 'enemy') f.stunUntil = w.now + 320;
                f.launched = false;
            } else f.z = next;
        }
        if (f.push) {
            f.x = clamp(f.x + f.push * dt / 1000, 40, ROOM_WIDTH - 40);
            f.push = Math.abs(f.push) < 8 ? 0 : f.push * Math.pow(0.001, dt / 1000 * 1.6);
        }
        if (f.hp <= 0) continue;
        if (f.phasePending) { raisePhase(w, f); play('magic'); }
        if (f.telegraphs?.length) {
            const due = f.telegraphs.filter(t => w.now - t.start >= t.ms);
            if (due.length) {
                f.telegraphs = f.telegraphs.filter(t => w.now - t.start < t.ms);
                due.forEach(t => land(w, f, t, play));
            }
        }
        if (w.now < f.stunUntil || f.launched) { f.walking = false; f.running = false; continue; }
        const act = f.act;
        if (act) {
            if (act.hitAt && !act.done && w.now >= act.hitAt) {
                act.done = true;
                if (act.kind === 'windup') {
                    const form = act.skill ? f.kit?.[act.skill]?.form : undefined;
                    if (form === 'buff' || form === 'heal' || form === 'summon') strike(w, { ...f, act: { ...act, kind: 'skill', form } } as Fighter, play);
                    else {
                        // 원거리 기술은 멀리까지 닿는다
                        const reach = form === 'blast' ? 420 : f.reach + (form ? 30 : 0);
                        alive(w, 'ally').filter(t => inFront(f, t, reach, LEVEL)).forEach(t => hurt(w, f, t, act.skill || 'attack', 1, 110, play));
                    }
                } else {
                    strike(w, f, play);
                    // 공격 기술에 붙은 버프는 쓴 사람에게 건다 (BG3 전투의 복합 스킬)
                    const skill = act.kind === 'skill' && act.skill ? f.kit?.[act.skill]?.source?.skill : undefined;
                    if (skill && act.form !== 'buff' && act.form !== 'heal' && isAttackSkillWithBuff(skill)) castBuff(w, f, act.skill!, true);
                }
            }
            if (act.skill === 'dodge' && !rooted(f)) f.x = clamp(f.x + f.face * 620 * dt / 1000, 40, ROOM_WIDTH - 40);
            if (act.form === 'rush' && w.now - act.start < 260) {
                f.x = clamp(f.x + f.face * 900 * dt / 1000, 40, ROOM_WIDTH - 40);
                for (const t of alive(w, 'enemy')) {
                    if (inFront(f, t, 40, LEVEL + 8) && (t.hurtAt === undefined || t.hurtAt < act.start)) hurt(w, f, t, act.skill!, 1, 220, play, 380);
                }
            }
            if (w.now >= act.until) f.act = undefined;
        }
        if (f.role === 'player') {
            // 점프: 뛴 채로 움직이고 때릴 수 있고, 바닥을 치는 공격을 넘는다
            if (input.pressed.has('jump') && !f.air && !rooted(f) && f.act?.skill !== 'dodge') {
                // 아래를 누른 채 뛰면 발판에서 내려간다
                if (input.vy > 0.5 && f.z > 0) drop(w, f);
                else jump(f);
                play('miss');
            }
            // 회피는 다른 동작을 끊을 수 있고, 평타는 앞 타격 뒤에 이어 칠 수 있다
            if (input.pressed.has('dodge') && f.act?.skill !== 'dodge') { if (start(w, f, 'dodge', play)) continue; }
            // 타격이 나간 뒤에는 다음 동작이나 이동으로 바로 끊을 수 있다
            const free = !f.act || (!!f.act.done && f.act.kind !== 'dodge');
            if (free) {
                if (Math.abs(input.vx) > 0.2) f.face = input.vx > 0 ? 1 : -1;
                const q = f.queued && f.queued.until > w.now ? f.queued.id : undefined;
                // 평타끼리는 간격을 둔다. 기술과 회피는 바로 끊고 나간다
                const tooSoon = q === 'attack' && f.act?.kind === 'attack' && w.now - f.act.start < 180;
                if (q && !tooSoon && usable(w, f, q)) {
                    // 기술은 보고 있는 방향 그대로 나간다. 평타만 돌아선다
                    if (q === 'attack' && Math.abs(input.vx) <= 0.2) {
                        // 방향을 누르지 않고 치면 가까운 적 쪽으로 돌아선다
                        const near = nearest(f, alive(w, 'enemy').filter(t => Math.abs(t.x - f.x) < (f.ranged ? 460 : 220) && Math.abs(t.z - f.z) < 70));
                        if (near) f.face = near.x >= f.x ? 1 : -1;
                    }
                    f.queued = undefined;
                    if (start(w, f, q, play)) { f.walking = false; f.running = false; continue; }
                }
            }
            if (f.act?.done && f.act.kind !== 'dodge' && w.now - (f.act.hitAt || 0) > 50 && input.vx) f.act = undefined;
            // 휘두르는 중에도 천천히 움직인다
            if (f.act && f.act.kind !== 'dodge' && f.act.form !== 'rush') move(f, input.vx, dt, 0.45);
            guardStance(w, f, !f.act && !f.air && input.vy > 0.5 && Math.abs(input.vx) < 0.3);
            if (!f.act) {
                const dir = Math.abs(input.vx) > 0.5 ? Math.sign(input.vx) : 0;
                if (dir !== f.runDir) { f.runDir = dir; f.runFrom = w.now; }
                f.running = !f.noRun && !!dir && !f.air && (!!input.run || w.now - (f.runFrom || 0) > RUN_AFTER);
                move(f, input.vx, dt, f.running ? 1.65 : 1);
            } else f.running = false;
        } else if (!f.act) think(w, f, dt, play);
    }
    // 조종하던 인물이 쓰러지면 남은 동료로 넘어가고, 모두 쓰러지면 끝
    const lead = w.fighters.find(f => f.role === 'player')!;
    if (lead.hp <= 0 && !tag(w, undefined, play)) w.result = 'lose';
    else if (cleared(w) && w.room === w.rooms - 1 && w.slow <= 0) w.result = 'win';
};
