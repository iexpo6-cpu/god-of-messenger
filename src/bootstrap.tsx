import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import AppErrorBoundary from './components/AppErrorBoundary';
import { installGameDialog } from './components/GameDialogHost';
import { initPerfMode } from './services/perfMode';
import { installMetalSkin } from './components/common/metalSkin';
import { initGlobalImageCache } from './services/imageCacheService';

// 초고속 로컬 이미지 캐싱 시스템 가동 (몬스터, 아이템, 전투 프레임 전체 자동 고속화)
if (typeof window !== 'undefined') {
  initGlobalImageCache();
}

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
installGameDialog();
installMetalSkin();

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
} else if (devTester === 'map') {
  import('./dev/MapTester').then(({ default: MapTester }) => {
    root.render(<MapTester />);
  });
} else if (devTester === 'lab') {
  import('./dev/LabTester').then(({ default: LabTester }) => {
    root.render(<LabTester />);
  });
} else if (devTester === 'bg3') {
  import('./dev/Bg3Tester').then(({ default: Bg3Tester }) => {
    root.render(<Bg3Tester />);
  });
} else if (devTester === 'bag') {
  import('./dev/BagTester').then(({ default: BagTester }) => {
    root.render(<BagTester />);
  });
} else if (devTester === 'action') {
  import('./dev/ActionTester').then(({ default: ActionTester }) => {
    root.render(<ActionTester />);
  });
} else if (devTester === 'rig') {
  import('./dev/RigTester').then(({ default: RigTester }) => {
    root.render(<RigTester />);
  });
} else if (devTester === 'walkcheck') {
  import('./dev/WalkCheckTester').then(({ default: WalkCheckTester }) => {
    root.render(<WalkCheckTester />);
  });
} else if ((import.meta as any).env.DEV && new URLSearchParams(window.location.search).has('crash')) {
  const Crash = (): never => { throw new Error('복구 화면 시험용 오류'); };
  root.render(<AppErrorBoundary><Crash /></AppErrorBoundary>);
} else {
  root.render(
    <React.StrictMode>
      <AppErrorBoundary>
        <App />
      </AppErrorBoundary>
    </React.StrictMode>
  );
}
