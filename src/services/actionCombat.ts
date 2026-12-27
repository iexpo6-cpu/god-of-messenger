/**
 * 실시간 벨트스크롤 전투(시험판)의 규칙. 화면과 무관하게 상태만 바꾼다.
 * x 는 가로, y 는 바닥의 깊이(0 = 뒤, DEPTH = 앞).
 */
import type { WeaponFxKind } from './weaponFxService';

export const ROOM_WIDTH = 1500;
export const DEPTH = 170;
/** 같은 줄에 있다고 보는 깊이 차 */
const LANE = 34;

export type Team = 'ally' | 'enemy';
export type SkillId = 'attack' | 'rush' | 'spin' | 'blast' | 'dodge';

export const SKILLS: Record<SkillId, { name: string; key: string; cooldown: number; mp: number }> = {
    attack: { name: '평타', key: 'J', cooldown: 0, mp: 0 },
    rush: { name: '돌진베기', key: 'K', cooldown: 4000, mp: 8 },
    spin: { name: '회전베기', key: 'L', cooldown: 6000, mp: 12 },
    blast: { name: '신력폭발', key: 'I', cooldown: 10000, mp: 25 },
    dodge: { name: '회피', key: 'Space', cooldown: 1100, mp: 0 }
};

export interface Telegraph {
    kind: 'circle' | 'line';
    x: number;
    y: number;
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
    power: number;
    speed: number;
    reach: number;
    /** 그림 크기와 몸통 너비 */
    size: number;
    visualUrl?: string;
    spriteUrl?: string;
    /** 손에 든 무기 */
    weapon?: WeaponFxKind;
    walking: boolean;
    /** 지금 하는 동작. until 까지는 다른 행동을 못 한다 */
    act?: { kind: 'attack' | 'skill' | 'windup' | 'dodge'; skill?: SkillId; start: number; until: number; hitAt?: number; done?: boolean; combo?: number };
    hurtAt?: number;
    stunUntil: number;
    invulnUntil: number;
    ready: Partial<Record<SkillId, number>>;
    combo: number;
    comboUntil: number;
    /** 밀려나는 속도 */
    push: number;
    telegraph?: Telegraph;
    nextThink: number;
    diedAt?: number;
    phase: number;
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
    hits: number;
    hitsUntil: number;
    result?: 'win' | 'lose';
}

export interface Input { vx: number; vy: number; pressed: Set<SkillId> }

export type Sound = 'slash' | 'hit' | 'crit' | 'blunt' | 'magic' | 'down' | 'miss';

export const makeFighter = (f: Partial<Fighter> & Pick<Fighter, 'id' | 'name' | 'team' | 'role' | 'hp' | 'power'>): Fighter => ({
    x: 200, y: DEPTH / 2, face: f.team === 'enemy' ? -1 : 1, mp: 100, speed: 210, reach: 80, size: 110,
    walking: false, stunUntil: 0, invulnUntil: 0, ready: {}, combo: 0, comboUntil: 0, push: 0, nextThink: 0, phase: 1,
    ...f, maxHp: f.maxHp ?? f.hp
});

const alive = (w: World, team: Team) => w.fighters.filter(f => f.team === team && f.hp > 0);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const cleared = (w: World) => alive(w, 'enemy').length === 0;

const hurt = (w: World, from: Fighter, to: Fighter, amount: number, push: number, play: (s: Sound) => void) => {
    if (to.hp <= 0 || w.now < to.invulnUntil) return false;
    const crit = from.team === 'ally' && Math.random() < 0.18;
    const damage = Math.max(1, Math.round(amount * (0.9 + Math.random() * 0.2) * (crit ? 1.7 : 1)));
    to.hp = Math.max(0, to.hp - damage);
    to.hurtAt = w.now;
    // 때리기 직전의 적은 경직되지 않는다 (피해야 한다)
    const armed = to.team === 'enemy' && to.act?.kind === 'windup' && !!to.act.hitAt && w.now > (to.act.start + to.act.hitAt) / 2;
    const boss = to.role === 'boss' || armed;
    // 보스는 경직되지 않는다. 주인공은 연타에 갇히지 않게 맞은 뒤 잠깐 무적
    if (!boss) {
        to.stunUntil = w.now + (to.team === 'enemy' ? 340 : 220);
        to.act = undefined;
        to.telegraph = undefined;
        to.push = push * from.face;
    }
    if (to.team === 'ally') to.invulnUntil = w.now + 450;
    w.popups.push({ x: to.x, y: to.y - to.size * 0.75, text: String(damage), color: to.team === 'ally' ? '#fca5a5' : crit ? '#fde047' : '#ffffff', born: w.now, big: crit });
    w.sparks.push({ x: to.x, y: to.y - to.size * 0.35, born: w.now, big: crit || push > 200 });
    if (from.role === 'player') {
        w.hits = w.now < w.hitsUntil ? w.hits + 1 : 1;
        w.hitsUntil = w.now + 2000;
        w.freeze = Math.max(w.freeze, crit || push > 200 ? 90 : 45);
    }
    if (crit || push > 200 || to.role === 'player') w.shake = Math.max(w.shake, crit ? 9 : 6);
    play(crit ? 'crit' : 'hit');
    if (to.hp === 0) { to.diedAt = w.now; to.act = undefined; to.telegraph = undefined; play('down'); }
    return true;
};

/** 앞쪽 직사각 범위의 상대 */
const inFront = (a: Fighter, b: Fighter, reach: number, lane = LANE) => {
    const dx = (b.x - a.x) * a.face;
    const body = b.size * 0.22;
    return dx > -24 - body && dx < reach + body && Math.abs(b.y - a.y) <= lane;
};

const start = (w: World, f: Fighter, skill: SkillId, play: (s: Sound) => void): boolean => {
    if ((f.ready[skill] || 0) > w.now || f.mp < SKILLS[skill].mp) return false;
    f.ready[skill] = w.now + SKILLS[skill].cooldown;
    f.mp -= SKILLS[skill].mp;
    if (skill === 'attack') {
        f.combo = w.now < f.comboUntil ? (f.combo % 3) + 1 : 1;
        const last = f.combo === 3;
        f.act = { kind: 'attack', start: w.now, hitAt: w.now + 110, until: w.now + (last ? 420 : 260), combo: f.combo };
        f.comboUntil = w.now + 620;
        play('slash');
    } else if (skill === 'dodge') {
        f.act = { kind: 'dodge', skill, start: w.now, until: w.now + 260 };
        f.invulnUntil = w.now + 340;
        play('miss');
    } else {
        const ms = skill === 'blast' ? 620 : 460;
        f.act = { kind: 'skill', skill, start: w.now, hitAt: w.now + (skill === 'blast' ? 300 : 120), until: w.now + ms };
        if (skill === 'rush') f.invulnUntil = w.now + 300;
        play(skill === 'blast' ? 'magic' : 'slash');
    }
    return true;
};

const strike = (w: World, f: Fighter, play: (s: Sound) => void) => {
    const foes = alive(w, f.team === 'ally' ? 'enemy' : 'ally');
    const act = f.act!;
    if (act.kind === 'attack') {
        const last = act.combo === 3;
        foes.filter(t => inFront(f, t, f.reach + (last ? 20 : 0))).forEach(t => hurt(w, f, t, f.power * (last ? 1.6 : 1), last ? 420 : 90, play));
    } else if (act.skill === 'spin') {
        w.rings.push({ x: f.x, y: f.y, r: 150, born: w.now, color: '#7dd3fc' });
        foes.filter(t => Math.hypot(t.x - f.x, (t.y - f.y) * 1.8) < 150 + t.size * 0.2).forEach(t => hurt(w, f, t, f.power * 2.1, 380, play));
    } else if (act.skill === 'blast') {
        const x = clamp(f.x + f.face * 210, 0, ROOM_WIDTH);
        w.rings.push({ x, y: f.y, r: 190, born: w.now, color: '#fbbf24' });
        w.shake = Math.max(w.shake, 12);
        foes.filter(t => Math.hypot(t.x - x, (t.y - f.y) * 1.6) < 190 + t.size * 0.2).forEach(t => hurt(w, f, t, f.power * 3.4, 460, play));
    }
};

/** 적의 예고가 끝났을 때 */
const land = (w: World, f: Fighter, play: (s: Sound) => void) => {
    const t = f.telegraph!;
    f.telegraph = undefined;
    const power = f.power * (t.kind === 'circle' ? 1.8 : 1.5);
    alive(w, 'ally').filter(a => t.kind === 'circle'
        ? Math.hypot(a.x - t.x, (a.y - t.y) * 1.6) < t.size
        : (a.x - t.x) * t.face > -30 && (a.x - t.x) * t.face < t.size && Math.abs(a.y - t.y) < 38
    ).forEach(a => hurt(w, f, a, power, 300, play));
    if (t.kind === 'circle') { w.rings.push({ x: t.x, y: t.y, r: t.size, born: w.now, color: '#f87171' }); w.shake = Math.max(w.shake, 10); }
    else f.x = clamp(t.x + t.face * t.size * 0.85, 40, ROOM_WIDTH - 40);
    play('blunt');
};

const move = (f: Fighter, vx: number, vy: number, dt: number) => {
    const len = Math.hypot(vx, vy);
    f.walking = len > 0.15;
    if (!f.walking) return;
    const k = f.speed * dt / 1000 / Math.max(1, len);
    f.x = clamp(f.x + vx * k, 40, ROOM_WIDTH - 40);
    f.y = clamp(f.y + vy * k * 0.7, 0, DEPTH);
    if (Math.abs(vx) > 0.1) f.face = vx > 0 ? 1 : -1;
};

const nearest = (from: Fighter, list: Fighter[]) =>
    list.reduce<Fighter | undefined>((best, f) => !best || Math.hypot(f.x - from.x, f.y - from.y) < Math.hypot(best.x - from.x, best.y - from.y) ? f : best, undefined);

const think = (w: World, f: Fighter, dt: number, play: (s: Sound) => void) => {
    const foes = alive(w, f.team === 'ally' ? 'enemy' : 'ally');
    // 동료는 예고 범위에서 먼저 빠져나온다
    if (f.role === 'companion') {
        const danger = alive(w, 'enemy').map(e => e.telegraph).find(t => t && (t.kind === 'circle'
            ? Math.hypot(f.x - t.x, (f.y - t.y) * 1.6) < t.size + 20
            : (f.x - t.x) * t.face > -30 && (f.x - t.x) * t.face < t.size && Math.abs(f.y - t.y) < 48));
        if (danger) return move(f, danger.kind === 'circle' ? Math.sign(f.x - danger.x) || 1 : 0, f.y >= danger.y && f.y < DEPTH - 20 || f.y < 40 ? 1 : -1, dt);
    }
    const target = nearest(f, foes);
    if (!target) {
        const lead = w.fighters.find(o => o.role === 'player');
        if (f.role === 'companion' && lead && Math.abs(lead.x - f.x) > 110) return move(f, Math.sign(lead.x - f.x), Math.sign(lead.y - f.y) * 0.5, dt);
        f.walking = false;
        return;
    }
    const dx = target.x - f.x;
    const dy = target.y - f.y;
    if (w.now >= f.nextThink && f.role === 'boss') {
        const angry = f.phase > 1;
        if (Math.random() < 0.5) {
            f.telegraph = Math.random() < 0.5
                ? { kind: 'circle', x: target.x, y: target.y, size: angry ? 190 : 140, face: f.face, start: w.now, ms: angry ? 800 : 1050 }
                : { kind: 'line', x: f.x, y: target.y, size: 420, face: dx >= 0 ? 1 : -1, start: w.now, ms: angry ? 700 : 950 };
            f.face = dx >= 0 ? 1 : -1;
            if (f.telegraph.kind === 'line') f.y = target.y;
            f.act = { kind: 'windup', start: w.now, until: w.now + f.telegraph.ms + 500 };
            f.walking = false;
            f.nextThink = w.now + (angry ? 2200 : 3200);
            return;
        }
        f.nextThink = w.now + 900;
    }
    const gap = f.reach * 0.75 + target.size * 0.2;
    if (Math.abs(dx) <= gap + 14 && Math.abs(dy) <= LANE * 0.6) {
        f.face = dx >= 0 ? 1 : -1;
        f.walking = false;
        if (f.team === 'ally') {
            if (w.now >= f.nextThink) {
                const skill: SkillId = foes.filter(t => Math.hypot(t.x - f.x, t.y - f.y) < 150).length >= 3 && start(w, f, 'spin', play) ? 'spin' : 'attack';
                if (skill === 'attack') start(w, f, 'attack', play);
                f.nextThink = w.now + 420;
            }
        } else if (w.now >= f.nextThink) {
            // 때리기 전에 몸을 움츠려 알린다
            const wind = f.role === 'boss' ? 420 : 520;
            f.act = { kind: 'windup', start: w.now, hitAt: w.now + wind, until: w.now + wind + 300 };
            f.nextThink = w.now + 1500 + Math.random() * 900;
        }
        return;
    }
    // 옆에 서서 때리도록 상대의 좌우를 노린다
    const side = dx >= 0 ? -1 : 1;
    const gx = target.x + side * gap - f.x;
    move(f, Math.abs(gx) < 6 ? 0 : clamp(gx / 40, -1, 1), Math.abs(dy) < 6 ? 0 : clamp(dy / 30, -1, 1), dt);
    f.face = dx >= 0 ? 1 : -1;
};

export const step = (w: World, input: Input, dt: number, play: (s: Sound) => void) => {
    if (w.freeze > 0) { w.freeze -= dt; return; }
    w.now += dt;
    w.shake = Math.max(0, w.shake - dt * 0.04);
    w.popups = w.popups.filter(p => w.now - p.born < 750);
    w.sparks = w.sparks.filter(p => w.now - p.born < 220);
    w.rings = w.rings.filter(p => w.now - p.born < 380);
    for (const f of w.fighters) {
        if (f.team === 'ally') f.mp = Math.min(100, f.mp + dt * 0.008);
        if (f.hp <= 0) continue;
        if (f.push) {
            f.x = clamp(f.x + f.push * dt / 1000, 40, ROOM_WIDTH - 40);
            f.push = Math.abs(f.push) < 8 ? 0 : f.push * Math.pow(0.001, dt / 1000 * 1.6);
        }
        if (f.role === 'boss' && f.phase === 1 && f.hp < f.maxHp / 2) {
            f.phase = 2;
            f.speed *= 1.35;
            f.invulnUntil = w.now + 1200;
            f.telegraph = undefined;
            f.act = { kind: 'windup', start: w.now, until: w.now + 1200 };
            f.nextThink = w.now + 1200;
            w.shake = 16;
            w.rings.push({ x: f.x, y: f.y, r: 320, born: w.now, color: '#c084fc' });
            w.popups.push({ x: f.x, y: f.y - f.size, text: '각성!', color: '#c084fc', born: w.now, big: true });
            play('magic');
        }
        if (f.telegraph && w.now - f.telegraph.start >= f.telegraph.ms) land(w, f, play);
        if (w.now < f.stunUntil) { f.walking = false; continue; }
        const act = f.act;
        if (act) {
            if (act.hitAt && !act.done && w.now >= act.hitAt) {
                act.done = true;
                if (act.kind === 'windup') {
                    alive(w, 'ally').filter(t => inFront(f, t, f.reach, LANE)).forEach(t => hurt(w, f, t, f.power, 110, play));
                } else strike(w, f, play);
            }
            if (act.skill === 'dodge') f.x = clamp(f.x + f.face * 620 * dt / 1000, 40, ROOM_WIDTH - 40);
            if (act.skill === 'rush' && w.now - act.start < 260) {
                f.x = clamp(f.x + f.face * 900 * dt / 1000, 40, ROOM_WIDTH - 40);
                for (const t of alive(w, 'enemy')) {
                    if (inFront(f, t, 40, LANE + 8) && (t.hurtAt === undefined || t.hurtAt < act.start)) hurt(w, f, t, f.power * 1.8, 260, play);
                }
            }
            if (w.now >= act.until) f.act = undefined;
        }
        if (f.role === 'player') {
            // 회피는 다른 동작을 끊을 수 있고, 평타는 앞 타격 뒤에 이어 칠 수 있다
            if (input.pressed.has('dodge') && f.act?.skill !== 'dodge') { if (start(w, f, 'dodge', play)) continue; }
            const free = !f.act || (f.act.kind === 'attack' && f.act.done);
            if (free) {
                if (Math.abs(input.vx) > 0.2) f.face = input.vx > 0 ? 1 : -1;
                // 대기 중인 기술을 눌렀으면 함께 누른 다음 것(평타)이 나간다
                const wanted = (['blast', 'spin', 'rush', 'attack'] as SkillId[]).find(s => input.pressed.has(s) && (f.ready[s] || 0) <= w.now && f.mp >= SKILLS[s].mp);
                if (wanted && Math.abs(input.vx) <= 0.2) {
                    // 방향을 누르지 않고 치면 가까운 적 쪽으로 돌아선다
                    const near = nearest(f, alive(w, 'enemy').filter(t => Math.abs(t.x - f.x) < 220 && Math.abs(t.y - f.y) < 60));
                    if (near) f.face = near.x >= f.x ? 1 : -1;
                }
                if (wanted && start(w, f, wanted, play)) { f.walking = false; continue; }
            }
            if (!f.act) move(f, input.vx, input.vy, dt);
            else f.walking = false;
        } else if (!f.act) think(w, f, dt, play);
    }
    const player = w.fighters.find(f => f.role === 'player')!;
    if (player.hp <= 0) w.result = 'lose';
    else if (cleared(w) && w.room === w.rooms - 1) w.result = 'win';
};
