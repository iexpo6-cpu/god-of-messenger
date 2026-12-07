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
    news: { label: '소식 · 편지', desc: '옛 인연의 근황, 우편 배달부의 편지' },
    romance: { label: '동료 사이 연애 · 다툼', desc: '동료끼리 썸·연인·이별·불화·라이벌' },
    routine: { label: '일상 반복 장면', desc: '파견 귀환·훈련·요리·강화·선물·여관 등 자주 보는 장면' },
};

const CATEGORY_IDS: Record<SceneCategory, string[]> = {
    news: ['connection_news', 'letters'],
    romance: ['comp_flirt', 'comp_breakup', 'comp_feud', 'comp_rival'],
    routine: [
        'dispatch_return', 'troop_training', 'cooking', 'home_chef', 'home_keeper', 'home_luxury', 'gift', 'sparring',
        'skill_research', 'craft', 'forge', 'enhance', 'inn', 'school_tea', 'school_boardgame', 'school_cleaning',
        'school_party', 'club', 'base_interaction', 'base_party', 'vassal_tax', 'magye_extract', 'divine_gift',
        'temple_blessing', 'escort_depart', 'dungeon_treasure', 'appt', 'encounter', 'lecture', 'child', 'hatch',
    ],
};

/** 큰 사건: 대기열 맨 앞으로, 버리지 않으며, 추억 앨범에 남긴다 */
const MAJOR_IDS = [
    'companion_death', 'dispatch_dead', 'family_birth', 'family_succession', 'wedding', 'nation_surrender',
    'coming_of_age', 'awakening', 'divine_apotheosis', 'divine_immortal', 'divine_light', 'divine_general',
    'career_enlist', 'career_discharge', 'career_merc_group', 'war_invasion_win', 'war_temple_win', 'war_revolt_win',
    'comp_love', 'rival_execute', 'magye_rebellion', 'vice_captain', 'abyss_seal_broken', 'home_expand',
    'diplo_truce', 'diplo_war', 'magye_war', 'conquest_mercy', 'school_advance',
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
export const enqueueScene = (queue: EventSceneScript[], s: EventSceneScript): EventSceneScript[] => {
    if (!isSceneAllowed(s)) return queue;
    const pr = scenePriority(s);
    const base = sceneBaseId(s);
    const [head, ...pending] = queue;
    if (pr === 2 && pending.some(p => sceneBaseId(p) === base)) return queue;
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
        nextPending.splice(drop, 1);
    }
    return head ? [head, ...nextPending] : nextPending;
};

// ───────────── 추억 앨범 ─────────────
export type AlbumEntry = { id: string; savedAt: number; gameDate?: string; script: EventSceneScript };
const ALBUM_MAX = 60;
const albumKey = (charId?: string) => `sceneAlbum_${charId || 'default'}`;

export const loadSceneAlbum = (charId?: string): AlbumEntry[] => {
    try {
        const list = JSON.parse(localStorage.getItem(albumKey(charId)) || '[]');
        return Array.isArray(list) ? list : [];
    } catch {
        return [];
    }
};

/** 큰 장면만 남긴다. 같은 날 같은 장면(대본 id·제목)은 한 번만. */
export const recordSceneToAlbum = (charId: string | undefined, gameDate: string | undefined, s: EventSceneScript) => {
    if (!s || !isMajorScene(s)) return;
    try {
        const list = loadSceneAlbum(charId);
        if (list.some(e => e.script?.eventId === s.eventId && e.script?.title === s.title && e.gameDate === gameDate)) return;
        const savedAt = Date.now();
        list.unshift({ id: `${s.eventId}__${savedAt}`, savedAt, gameDate, script: s });
        localStorage.setItem(albumKey(charId), JSON.stringify(list.slice(0, ALBUM_MAX)));
    } catch {
        /* 저장 공간이 꽉 차면 앨범만 건너뛴다 */
    }
};

export const removeSceneFromAlbum = (charId: string | undefined, id: string) => {
    try {
        const list = loadSceneAlbum(charId).filter(e => e.id !== id);
        localStorage.setItem(albumKey(charId), JSON.stringify(list));
    } catch {
        /* 무시 */
    }
};
