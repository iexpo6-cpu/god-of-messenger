/**
 * 그림을 따로 둔 서버(Cloudflare Pages)에서 받아 오게 하는 서비스 워커를 켠다.
 * asset-cdn.json의 url이 비어 있으면 아무것도 하지 않는다. 설정 방법은 docs/asset-cdn.md.
 */
import config from '../asset-cdn.json';

export const ensureAssetCdn = async (): Promise<void> => {
    if (!('serviceWorker' in navigator)) return;
    // 개발 서버에서는 쓰지 않는다. 방금 바꾼 그림 대신 배포돼 있는 옛 그림이 보인다
    if (!config.url || (import.meta as any).env?.DEV) {
        // 껐다면 전에 등록한 워커를 지운다 (남아 있으면 계속 그림 서버로 돌린다)
        navigator.serviceWorker.getRegistrations()
            .then(list => list.filter(r => r.active?.scriptURL.includes('asset-sw.js')).forEach(r => r.unregister()))
            .catch(() => {});
        return;
    }
    try {
        const base = (import.meta as any).env?.BASE_URL || './';
        const cdn = config.url.replace(/\/?$/, '/');
        await navigator.serviceWorker.register(`${base}asset-sw.js?cdn=${encodeURIComponent(cdn)}`);
        await navigator.serviceWorker.ready;
        // 처음 방문이면 워커가 이 화면을 맡을 때까지 잠깐 기다린다 (그 전에 받은 그림은 돌려지지 않는다)
        if (!navigator.serviceWorker.controller) {
            await new Promise<void>(resolve => {
                navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true });
                window.setTimeout(resolve, 3000);
            });
        }
    } catch (e) {
        console.warn('그림 서버 연결을 건너뜁니다', e);
    }
};
