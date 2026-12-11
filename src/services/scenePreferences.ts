/**
 * 이야기 장면(EventSceneStage) 설정 · 분류 · 중요도 · 추억 앨범.
 * - 설정: 장면 전체 끄기, 종류별 끄기(소식·편지 / 동료 사이 연애·다툼 / 일상 반복), 빠른 진행
 * - 중요도: 대기열에서 큰 사건(죽음·탄생·결혼·항복 등)을 먼저, 일상 장면은 뒤로·넘치면 버림
 * - 추억 앨범: 큰 장면은 캐릭터별로 브라우저에 저장해 두고 가문 연대기에서 다시 본다
 * 게임 수치·저장 데이터는 건드리지 않는다 (설정·앨범은 localStorage).
 */
import type { EventSceneScript } from './choiceEventScenes';

// ───────────── 분류 ─────────────
export type SceneCategory = 'news' | 'romance' | 'routine';

export const SCENE_CATEGORY_LABEL: Record<SceneCategory, { label: string; desc: string }> = {
    news: { label: '소식 · 편지', desc: '옛 인연의 근황, 라이벌 소문, 우편 배달부의 편지' },
    romance: { label: '동료 사이 연애 · 다툼', desc: '동료끼리 썸·연인·이별·불화·라이벌' },
    routine: { label: '일상 반복 장면', desc: '휴식·파견 귀환·훈련·요리·강화·선물·여관 등 자주 보는 장면' },
};

const CATEGORY_IDS: Record<SceneCategory, string[]> = {
    news: ['connection_news', 'letters', 'mil_briefing', 'rival_rumor'],
    romance: ['comp_flirt', 'comp_breakup', 'comp_feud', 'comp_rival'],
    routine: [
        'dispatch_return', 'troop_training', 'cooking', 'home_chef', 'home_keeper', 'home_luxury', 'gift', 'sparring',
        'skill_research', 'craft', 'forge', 'enhance', 'inn', 'school_tea', 'school_boardgame', 'school_cleaning',
        'school_party', 'club', 'base_interaction', 'base_party', 'vassal_tax', 'magye_extract', 'divine_gift',
        'temple_blessing', 'escort_depart', 'dungeon_treasure', 'appt', 'encounter', 'lecture', 'child', 'hatch',
        'merc_salary', 'merc_training', 'merc_captain_gift', 'merc_captain_glare',
        'mil_salary', 'mil_unrest', 'mil_life', 'rest',
    ],
};

/** 큰 사건: 대기열 맨 앞으로, 버리지 않으며, 추억 앨범에 남긴다 */
const MAJOR_IDS = [
    'companion_death', 'dispatch_dead', 'family_birth', 'family_succession', 'wedding', 'nation_surrender',
    'coming_of_age', 'awakening', 'divine_apotheosis', 'divine_immortal', 'divine_light', 'divine_general',
    'career_enlist', 'career_discharge', 'career_merc_group', 'war_invasion_win', 'war_temple_win', 'war_revolt_win',
    'comp_love', 'rival_execute', 'rival_awaken', 'magye_rebellion', 'vice_captain', 'abyss_seal_broken', 'home_expand',
    'diplo_truce', 'diplo_war', 'magye_war', 'conquest_mercy', 'school_advance',
    'mil_invasion', 'mil_uprising_win', 'mil_uprising_lose',
];

/** 대본 id에서 생성 시각 꼬리(_1712345678901 또는 _1712345678901_123)를 뗀 기본 id */
export const sceneBaseId = (s: EventSceneScript): string => String(s?.eventId || '').replace(/_\d{10,}(_\d+)?$/, '');

const matches = (base: string, ids: string[]) => ids.some(id => base === id || base.startsWith(`${id}_`));

export const sceneCategoryOf = (s: EventSceneScript): SceneCategory | null => {
    const base = sceneBaseId(s);
    if (matches(base, MAJOR_IDS)) return null;
    return (Object.keys(CATEGORY_IDS) as SceneCategory[]).find(c => matches(base, CATEGORY_IDS[c])) || null;
};

export const isMajorScene = (s: EventSceneScript): boolean => matches(sceneBaseId(s), MAJOR_IDS);

/** 0 = 큰 사건, 1 = 보통, 2 = 소식·일상 */
export const scenePriority = (s: EventSceneScript): number => (isMajorScene(s) ? 0 : sceneCategoryOf(s) ? 2 : 1);

// ───────────── 설정 ─────────────
export type ScenePrefs = {
    enabled: boolean;
    categories: Record<SceneCategory, boolean>;
    /** 빠른 진행: 인물 등장을 줄이고 대사를 자동으로 넘긴다 */
    fast: boolean;
};

const PREFS_KEY = 'scenePrefs_v1';
const DEFAULT_PREFS: ScenePrefs = { enabled: true, categories: { news: true, romance: true, routine: true }, fast: false };

const readPrefs = (): ScenePrefs => {
    try {
        const raw = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
        if (!raw) return DEFAULT_PREFS;
        return { ...DEFAULT_PREFS, ...raw, categories: { ...DEFAULT_PREFS.categories, ...(raw.categories || {}) } };
    } catch {
        return DEFAULT_PREFS;
    }
};

let prefs: ScenePrefs = typeof localStorage !== 'undefined' ? readPrefs() : DEFAULT_PREFS;
const prefListeners = new Set<(p: ScenePrefs) => void>();

export const getScenePrefs = (): ScenePrefs => prefs;

export const setScenePrefs = (patch: Partial<ScenePrefs>) => {
    prefs = { ...prefs, ...patch, categories: { ...prefs.categories, ...(patch.categories || {}) } };
    try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
        /* 저장 공간이 없어도 이번 실행 동안은 유지 */
    }
    prefListeners.forEach(fn => fn(prefs));
};

export const subscribeScenePrefs = (fn: (p: ScenePrefs) => void) => {
    prefListeners.add(fn);
    return () => {
        prefListeners.delete(fn);
    };
};

/** 설정상 이 장면을 보여 줄지 (선택지가 걸린 이벤트도 장면만 건너뛰고 흐름은 이어진다) */
export const isSceneAllowed = (s: EventSceneScript): boolean => {
    if (!prefs.enabled) return false;
    const cat = sceneCategoryOf(s);
    return !cat || prefs.categories[cat] !== false;
};

// ───────────── 대기열 정리 ─────────────
/** 한 번에 기다리게 둘 장면 수 (지금 재생 중인 것 제외) */
export const MAX_PENDING_SCENES = 6;

/**
 * 재생 중인 장면(queue[0])은 그대로 두고, 새 장면을 중요도 순서에 맞춰 끼워 넣는다.
 * - 설정에서 끈 장면은 넣지 않는다
 * - 소식·일상 장면은 같은 종류가 이미 기다리고 있으면 넣지 않는다
 * - 기다리는 장면이 넘치면 중요도가 낮은 것부터 버린다 (큰 사건은 버리지 않는다)
 */
export const enqueueScene = (
    queue: EventSceneScript[],
    s: EventSceneScript,
    /** 몰려서 밀려난 장면 (설정으로 숨긴 장면은 포함하지 않는다) */
    onDrop?: (dropped: EventSceneScript) => void
): EventSceneScript[] => {
    if (!isSceneAllowed(s)) return queue;
    const pr = scenePriority(s);
    const base = sceneBaseId(s);
    const [head, ...pending] = queue;
    if (pr === 2 && pending.some(p => sceneBaseId(p) === base)) {
        onDrop?.(s);
        return queue;
    }
    const at = pending.findIndex(p => scenePriority(p) > pr);
    const nextPending = at === -1 ? [...pending, s] : [...pending.slice(0, at), s, ...pending.slice(at)];
    while (nextPending.length > MAX_PENDING_SCENES) {
        let drop = -1;
        for (let i = nextPending.length - 1; i >= 0; i--) {
            if (scenePriority(nextPending[i]) === 2) { drop = i; break; }
        }
        if (drop === -1) {
            for (let i = nextPending.length - 1; i >= 0; i--) {
                if (scenePriority(nextPending[i]) === 1) { drop = i; break; }
            }
        }
        if (drop === -1) break;
        const [dropped] = nextPending.splice(drop, 1);
        onDrop?.(dropped);
    }
    return head ? [head, ...nextPending] : nextPending;
};

// ───────────── 밀려난 장면 요약 ─────────────
/** 요약 장면에 한 줄씩 적을 최대 개수 (나머지는 "그 밖에 N건") */
const DIGEST_MAX_LINES = 8;

/** 장면의 마지막 해설 줄(보통 결과 문장)을 한 줄 요약으로 쓴다 */
const digestLineOf = (s: EventSceneScript): string => {
    const lastNarr = [...(s.lines || [])].reverse().find(l => l.speaker === 'narrator' && l.text)?.text || '';
    const summary = lastNarr.replace(/\s+/g, ' ').trim();
    const short = summary.length > 46 ? `${summary.slice(0, 45)}…` : summary;
    return `${s.emoji || '•'} ${s.title}${short ? ` — ${short}` : ''}`;
};

/**
 * 장면이 몰려 대기열에서 밀려난 소식들을 한 장면으로 모아 보여 준다.
 * 같은 종류가 여러 번 밀렸으면 "×N"으로 묶는다.
 */
export const buildMissedDigestScene = (missed: EventSceneScript[]): EventSceneScript | null => {
    if (!missed.length) return null;
    const groups: { s: EventSceneScript; count: number }[] = [];
    missed.forEach(s => {
        const g = groups.find(x => sceneBaseId(x.s) === sceneBaseId(s) && x.s.title === s.title);
        if (g) g.count += 1;
        else groups.push({ s, count: 1 });
    });
    const shown = groups.slice(0, DIGEST_MAX_LINES);
    const rest = groups.slice(DIGEST_MAX_LINES).reduce((n, g) => n + g.count, 0);
    return {
        eventId: `missed_digest_${Date.now()}`,
        emoji: '📰',
        title: '그동안의 소식',
        actors: [],
        lines: [
            { speaker: 'narrator', text: `한꺼번에 일이 몰려 미처 챙겨 보지 못한 소식이 ${missed.length}건 있다.` },
            ...shown.map(g => ({ speaker: 'narrator', text: `${digestLineOf(g.s)}${g.count > 1 ? ` (×${g.count})` : ''}` })),
            ...(rest > 0 ? [{ speaker: 'narrator', text: `…그 밖에도 ${rest}건의 소소한 일이 있었다.` }] : []),
        ],
    };
};

// ───────────── 추억 앨범 ─────────────
/*
 * 앨범은 브라우저(localStorage)에 바로 기록하고, 바뀔 때마다 캐릭터 데이터(character.sceneAlbum)에도
 * 옮겨 두어 저장 파일(로컬·클라우드·자동 저장)에 함께 실린다.
 * 다른 기기에서 저장을 불러오면 character.sceneAlbum을 브라우저 앨범에 합친다.
 * 지운 장면은 따로 기록해 두어, 예전 저장을 불러와도 다시 살아나지 않게 한다.
 */
export type AlbumEntry = { id: string; savedAt: number; gameDate?: string; script: EventSceneScript };
const ALBUM_MAX = 60;
const REMOVED_MAX = 200;
const albumKey = (charId?: string) => `sceneAlbum_${charId || 'default'}`;
const removedKey = (charId?: string) => `sceneAlbumRemoved_${charId || 'default'}`;

const readList = <T,>(key: string): T[] => {
    try {
        const list = JSON.parse(localStorage.getItem(key) || '[]');
        return Array.isArray(list) ? list : [];
    } catch {
        return [];
    }
};

export const loadSceneAlbum = (charId?: string): AlbumEntry[] => readList<AlbumEntry>(albumKey(charId));

const albumListeners = new Set<(charId: string | undefined, list: AlbumEntry[]) => void>();
/** 앨범이 바뀌면 알려 준다 (캐릭터 데이터에 옮겨 담아 저장 파일에 싣기 위해) */
export const subscribeSceneAlbum = (fn: (charId: string | undefined, list: AlbumEntry[]) => void) => {
    albumListeners.add(fn);
    return () => {
        albumListeners.delete(fn);
    };
};

const writeAlbum = (charId: string | undefined, list: AlbumEntry[]) => {
    try {
        localStorage.setItem(albumKey(charId), JSON.stringify(list));
    } catch {
        /* 저장 공간이 꽉 차도 캐릭터 데이터 쪽으로는 넘긴다 */
    }
    albumListeners.forEach(fn => fn(charId, list));
};

/** 저장 파일이 무거워지지 않도록 인물 정보는 스프라이트를 그리는 데 필요한 것만 남긴다 */
const SPRITE_KEYS = ['id', 'name', 'gender', 'race', 'region', 'nation', 'role', 'appearance', 'rpgSpriteKey', 'customSpriteUrl', 'spriteRecolor', 'lpcAppearance', 'equipment'];
const isHugeDataUrl = (v: any) => typeof v === 'string' && v.startsWith('data:') && v.length > 4000;
const slimScript = (s: EventSceneScript): EventSceneScript => ({
    ...s,
    actors: (s.actors || []).map(a => {
        const sprite: any = {};
        SPRITE_KEYS.forEach(k => {
            const v = (a.sprite as any)?.[k];
            if (v === undefined || isHugeDataUrl(v)) return;
            // 장비는 외형 판단에 쓰이는 짧은 값(이름·종류·등급 등)만, 능력치 묶음·그림은 뺀다
            if (k === 'equipment' && v && typeof v === 'object') {
                sprite.equipment = Object.fromEntries(
                    Object.entries(v).map(([slot, it]: [string, any]) => [
                        slot,
                        it && typeof it === 'object'
                            ? Object.fromEntries(Object.entries(it).filter(([, x]) => ['number', 'boolean'].includes(typeof x) || (typeof x === 'string' && x.length <= 200)))
                            : it,
                    ])
                );
                return;
            }
            sprite[k] = v;
        });
        const monster = a.monster ? { icon: a.monster.icon, image: isHugeDataUrl(a.monster.image) ? undefined : a.monster.image } : undefined;
        return { ...a, sprite, ...(monster ? { monster } : {}) };
    }),
});

/** 큰 장면만 남긴다. 같은 날 같은 장면(대본 id·제목)은 한 번만. */
export const recordSceneToAlbum = (charId: string | undefined, gameDate: string | undefined, s: EventSceneScript) => {
    if (!s || !isMajorScene(s)) return;
    const list = loadSceneAlbum(charId);
    if (list.some(e => e.script?.eventId === s.eventId && e.script?.title === s.title && e.gameDate === gameDate)) return;
    const savedAt = Date.now();
    list.unshift({ id: `${s.eventId}__${savedAt}`, savedAt, gameDate, script: slimScript(s) });
    writeAlbum(charId, list.slice(0, ALBUM_MAX));
};

export const removeSceneFromAlbum = (charId: string | undefined, id: string) => {
    try {
        const removed = readList<string>(removedKey(charId));
        localStorage.setItem(removedKey(charId), JSON.stringify([id, ...removed.filter(r => r !== id)].slice(0, REMOVED_MAX)));
    } catch {
        /* 무시 */
    }
    writeAlbum(charId, loadSceneAlbum(charId).filter(e => e.id !== id));
};

const sameIds = (a: AlbumEntry[], b: AlbumEntry[]) => a.length === b.length && a.every((e, i) => e.id === b[i]?.id);

/**
 * 저장 파일에 실린 앨범(character.sceneAlbum)과 브라우저 앨범을 합친다.
 * 합친 결과가 저장 파일 쪽과 다르면 돌려준다 (캐릭터 데이터를 갱신하라는 뜻), 같으면 null.
 */
export const syncSceneAlbumWithSave = (charId: string | undefined, saved: AlbumEntry[] | undefined): AlbumEntry[] | null => {
    const local = loadSceneAlbum(charId);
    const removed = new Set(readList<string>(removedKey(charId)));
    const byId = new Map<string, AlbumEntry>();
    [...local, ...(Array.isArray(saved) ? saved : [])].forEach(e => {
        if (e?.id && e.script && !removed.has(e.id) && !byId.has(e.id)) byId.set(e.id, e);
    });
    const merged = [...byId.values()].sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0)).slice(0, ALBUM_MAX);
    if (!sameIds(merged, local)) {
        try {
            localStorage.setItem(albumKey(charId), JSON.stringify(merged));
        } catch {
            /* 무시 */
        }
    }
    return sameIds(merged, Array.isArray(saved) ? saved : []) ? null : merged;
};
