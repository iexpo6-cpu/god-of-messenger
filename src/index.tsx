import React from 'react';
import ReactDOM from 'react-dom/client';
import { ensureAssetCdn } from './services/assetCdn';
import { initPerfMode } from './services/perfMode';
import { initGlobalImageCache } from './services/imageCacheService';

// 브라우저의 무해한 ResizeObserver 순환 알림 경고 필터링
if (typeof window !== 'undefined') {
  const originalErrorHandler = window.onerror;
  window.onerror = (message, source, lineno, colno, error) => {
    if (typeof message === 'string' && (message.includes('ResizeObserver') || message.includes('undelivered notifications'))) {
      return true;
    }
    if (originalErrorHandler) {
      return originalErrorHandler(message, source, lineno, colno, error);
    }
    return false;
  };

  window.addEventListener('error', (e) => {
    if (e.message && (e.message.includes('ResizeObserver') || e.message.includes('undelivered notifications'))) {
      e.stopImmediatePropagation();
      e.preventDefault();
    }
  });
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
initPerfMode();

// 개발 서버 전용 테스터 (?tester=school / ?tester=bg3) — 배포 빌드에서는 이 분기가 통째로 빠진다
const devTester = (import.meta as any).env.DEV ? new URLSearchParams(window.location.search).get('tester') : null;
if (devTester === 'school') {
  import('./dev/SchoolTester').then(({ default: SchoolTester }) => {
    root.render(<SchoolTester />);
  });
} else if (devTester === 'city') {
  import('./dev/CityTester').then(({ default: CityTester }) => {
    root.render(<CityTester />);
  });
} else if (devTester === 'slaves') {
import('./dev/SlaveMarketTester').then(({ default: SlaveMarketTester }) => {
root.render(<SlaveMarketTester />);
});
} else if (devTester === 'halls') {
  import('./dev/RaceHallTester').then(({ default: RaceHallTester }) => {
    root.render(<RaceHallTester />);
  });
} else if (devTester === 'lab') {
  import('./dev/LabTester').then(({ default: LabTester }) => {
    root.render(<LabTester />);
  });
} else if (devTester === 'bg3') {
  import('./dev/Bg3Tester').then(({ default: Bg3Tester }) => {
    root.render(<Bg3Tester />);
  });
} else if (devTester === 'walkcheck') {
  import('./dev/WalkCheckTester').then(({ default: WalkCheckTester }) => {
    root.render(<WalkCheckTester />);
  });
} else {
  // 그림 서버를 쓰면 그 연결이 끝난 뒤에 게임을 불러온다 (그래야 첫 그림부터 그쪽에서 받는다)
  ensureAssetCdn().then(async () => {
    initGlobalImageCache(); // 몬스터, 아이템, 전투 프레임 미리 받기
    const { default: App } = await import('./App');
    root.render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );
  });
}