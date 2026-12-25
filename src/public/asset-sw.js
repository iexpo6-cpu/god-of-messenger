// 그림(assets/visuals, maps) 요청만 그림 서버(R2)로 돌린다. 실패하면 원래 주소로 다시 받는다.
// 등록은 services/assetCdn.ts가 하고, 그림 서버 주소는 ?cdn= 으로 받는다.
const CDN = new URL(self.location.href).searchParams.get('cdn');

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
    const request = event.request;
    if (!CDN || request.method !== 'GET') return;
    const url = new URL(request.url);
    const scope = new URL(self.registration.scope).pathname;
    if (url.origin !== self.location.origin || !url.pathname.startsWith(scope)) return;
    const path = url.pathname.slice(scope.length);
    if (!/^(assets\/visuals|maps)\//.test(path)) return;
    event.respondWith(
        fetch(CDN + path, { mode: 'cors', credentials: 'omit' })
            .then(response => (response.ok ? response : fetch(request)))
            .catch(() => fetch(request))
    );
});
