// 그림 서버 연결을 먼저 끝낸 뒤 게임을 불러온다 (그래야 첫 그림부터 그쪽에서 받는다).
// 게임 쪽 import는 bootstrap.tsx에 그대로 두어야 한다: 여기서 섞어 부르면 모듈 실행 순서가 바뀌어 빌드본이 멈춘다.
import { ensureAssetCdn } from './services/assetCdn';

ensureAssetCdn().then(() => import('./bootstrap'));
