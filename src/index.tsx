// 그림 서버 연결을 먼저 끝낸 뒤 게임을 불러온다 (그래야 첫 그림부터 그쪽에서 받는다).
// 게임 쪽 import는 bootstrap.tsx에 그대로 두어야 한다: 여기서 섞어 부르면 모듈 실행 순서가 바뀌어 빌드본이 멈춘다.
import { ensureAssetCdn } from './services/assetCdn';

ensureAssetCdn().then(() => import('./bootstrap')).catch((error) => {
  // 게임 파일을 받지 못하면 리액트가 뜨기 전이라 복구 화면도 없다: 최소한의 안내를 직접 그린다
  console.error('게임을 불러오지 못했습니다', error);
  const root = document.getElementById('root');
  if (!root) return;
  root.innerHTML = '<div style="padding:32px 16px;text-align:center;font-family:sans-serif;color:#e2e8f0;background:#0b1020;min-height:100vh">'
    + '<p>게임을 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시작해 주세요.</p>'
    + '<button type="button" onclick="location.reload()" style="border:0;border-radius:10px;padding:12px 24px;font-weight:800;color:#fff;background:#e11d48">다시 시작</button></div>';
});
