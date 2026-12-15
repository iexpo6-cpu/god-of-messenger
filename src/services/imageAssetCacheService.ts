/**
 * IndexedDB 기반 커스텀 이미지(Base64) 로컬 영구 캐시 서비스
 * - hash -> data:image/... 매핑을 캐싱하여 Google Drive 중복 다운로드를 방지합니다.
 */

const DB_NAME = 'shinryoku_image_cache';
const STORE_NAME = 'images';
const DB_VERSION = 1;

const memoryFallback = new Map<string, string>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

const openImageCacheDB = (): Promise<IDBDatabase | null> => {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    if (dbPromise) return dbPromise;

    dbPromise = new Promise((resolve) => {
        try {
            const req = indexedDB.open(DB_NAME, DB_VERSION);
            req.onupgradeneeded = () => {
                const db = req.result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME);
                }
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => resolve(null);
        } catch {
            resolve(null);
        }
    });
    return dbPromise;
};

export const getCachedImageByHash = async (hash: string): Promise<string | null> => {
    if (!hash) return null;
    if (memoryFallback.has(hash)) return memoryFallback.get(hash) || null;

    const db = await openImageCacheDB();
    if (!db) return null;

    return new Promise((resolve) => {
        try {
            const tx = db.transaction(STORE_NAME, 'readonly');
            const store = tx.objectStore(STORE_NAME);
            const req = store.get(hash);
            req.onsuccess = () => {
                const val = typeof req.result === 'string' ? req.result : null;
                if (val) memoryFallback.set(hash, val);
                resolve(val);
            };
            req.onerror = () => resolve(null);
        } catch {
            resolve(null);
        }
    });
};

/** 이미지를 저장소에 쓴다. 디스크에 실제로 기록됐을 때만 true (메모리 사본만 남았으면 false) */
export const setCachedImageByHash = async (hash: string, dataUrl: string): Promise<boolean> => {
    if (!hash || !dataUrl) return false;
    memoryFallback.set(hash, dataUrl);

    const db = await openImageCacheDB();
    if (!db) return false;

    return new Promise<boolean>((resolve) => {
        try {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            const store = tx.objectStore(STORE_NAME);
            store.put(dataUrl, hash);
            tx.oncomplete = () => resolve(true);
            tx.onerror = () => resolve(false);
            tx.onabort = () => resolve(false);
        } catch {
            resolve(false);
        }
    });
};

/**
 * 해시들 중 IndexedDB에 실제로 없는 것을 돌려준다 (메모리 사본은 보지 않는다).
 * 가벼운 세이브를 저장하기 전에 "이미지가 정말 영구 저장됐는지" 확인하고, 없는 것만 새로 쓰는 용도.
 */
export const listMissingPersisted = async (hashes: string[]): Promise<string[]> => {
    if (!hashes.length) return [];
    const db = await openImageCacheDB();
    if (!db) return [...hashes];

    return new Promise<string[]>((resolve) => {
        try {
            const tx = db.transaction(STORE_NAME, 'readonly');
            const store = tx.objectStore(STORE_NAME);
            const missing: string[] = [];
            let left = hashes.length;
            let settled = false;
            const done = () => { if (!settled) { settled = true; resolve(missing); } };
            hashes.forEach((h) => {
                const req = store.count(h);
                req.onsuccess = () => {
                    if (!req.result) missing.push(h);
                    if (--left === 0) done();
                };
                req.onerror = () => { missing.push(h); if (--left === 0) done(); };
            });
            tx.onabort = () => { if (!settled) { settled = true; resolve([...hashes]); } };
        } catch {
            resolve([...hashes]);
        }
    });
};
export const getCachedImagesBatch = async (hashes: string[]): Promise<Record<string, string>> => {
    const result: Record<string, string> = {};
    if (!hashes.length) return result;

    await Promise.all(
        hashes.map(async (h) => {
            const found = await getCachedImageByHash(h);
            if (found) result[h] = found;
        })
    );
    return result;
};

/** 여러 장을 쓴다. 하나라도 디스크에 기록하지 못하면 false */
export const setCachedImagesBatch = async (map: Record<string, string>): Promise<boolean> => {
    const entries = Object.entries(map);
    if (!entries.length) return true;
    const results = await Promise.all(entries.map(([h, v]) => setCachedImageByHash(h, v)));
    return results.every(Boolean);
};
