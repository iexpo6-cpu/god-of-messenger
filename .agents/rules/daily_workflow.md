---
description: 매일 아침 8시 데일리 루틴 및 배포 트리거 자동화 규칙
trigger: always_on
---

# 신의 사자 RPG 데일리 파이프라인 및 배포 규칙

## 1. 매일 아침 오전 8시 데일리 루틴
1. **보고서 작성**:
   - `brainstormer`를 가동하여 신규 콘텐츠/개선 아이디어를 도출합니다.
   - `qa-inspector`를 가동하여 현재 코드베이스의 빌드 상태 및 논리/밸런스 오류를 검수합니다.
   - 두 서브에이전트의 결과를 취합하여 [일일 종합 점검 보고서]를 생성합니다.
2. **적용자(/grill-me) 질의응답**:
   - `feature-integrator`(적용자)가 취합된 문제점과 아이디어를 바탕으로 사용자에게 한 번에 한 가지씩 질문(`ask_question`)을 던져 수정할 내용과 스펙을 인터뷰합니다.
   - 절대로 임의로 먼저 코드를 바꾸지 않고, 사용자의 응답과 합의를 통해 수정 사항을 확정하고 반영합니다.
3. **로컬 테스터 선가동**:
   - 적용자의 코드 수정 및 빌드 검증이 끝나면 반드시 `local-tester`를 먼저 가동합니다.
   - 사용자에게 로컬 테스트 URL과 검증 체크리스트를 전달하여 직접 플레이해보실 수 있도록 합니다.

## 2. 배포 트리거 및 빌드 동기화 규칙
- **배포 주체 원칙 (안티그래비티 전담)**: GitHub(`origin/main`) 배포는 사용자의 수동 작업이 아니라 **안티그래비티(메인 에이전트 또는 `deployer` 서브에이전트)가 직접 수행하는 역할**입니다. 사용자에게 `node scripts/build_and_sync.cjs`나 `git add`/`commit`/`push` 실행을 요청하거나 수동 절차를 위임하지 않으며, 배포 지시가 오면 빌드 동기화부터 커밋·푸시·커밋 해시 보고까지 끝까지 직접 완료합니다.
- **금지 사항**: 사용자의 명시적인 승인 또는 **"배포"** 지시 없이 코드를 GitHub 푸시하거나 배포하지 않습니다.
- **트리거**: 사용자가 채팅창에 **"배포"**라고 입력하거나 배포를 지시할 때에만 안티그래비티(`deployer` 서브에이전트 포함)가 가동되어 **오직 GitHub 원격 저장소(`origin/main`) 빌드 동기화·커밋 & 푸시만** 직접 진행합니다. (Firebase 등 외부 호스팅 배포는 절대 수행하지 않습니다.)
- **배포 후 로컬 테스터 정리**: `deployer`의 배포(`origin/main` 푸시)가 완료되면 가동 중이던 `local-tester` 에이전트 및 로컬 프리뷰 서버는 가동 해제(종료)합니다.
- **그림 서버(Cloudflare Pages)**: 배포 전에 `docs/asset-cdn.md`를 읽습니다. `src/asset-cdn.json`의 `url`이 채워져 있으면 `build_and_sync.cjs`가 그림을 그림 서버에 올리고 `dist/assets/visuals`·`dist/maps`를 지우는 것이 정상이며, 아래 2-1번의 `dist` 배치 규칙은 적용하지 않습니다. 업로드 실패 경고가 나오면 사용자에게 알립니다.
- **배경 이미지 및 빌드 산출물 동기화 필수 원칙 (엄수)**:
  1. GitHub Pages는 프로젝트 루트(`/`)를 기준으로 정적 사이트를 호스팅하므로, 빌드 시 `dist/` 폴더뿐만 아니라 **프로젝트 루트의 `index.html`, `assets/`, `maps/` 등 `dist/`의 모든 최상위 폴더·파일을 100% 동일하게 최신 번들로 동기화**해야 합니다. (실행 스크립트: `node scripts/build_and_sync.cjs`)
  2. 신규 배경 이미지 및 일러스트 에셋 추가 시:
     - `public/assets/visuals/`와 루트 `assets/visuals/`, `dist/assets/visuals/` 3곳에 누락 없이 동시 배치되어야 합니다.
     - `src/services/cityBackgroundManifest.ts` 매니페스트에 등록하고 `CityMapBoard.tsx`의 안전 리졸버를 거쳐 GitHub Pages 서브패스(`/god-of-messenger/`)에서도 404 없이 로드되도록 해야 합니다.
  3. GitHub Pages의 Jekyll 파서 간섭을 방지하기 위해 루트 및 `dist/`에 `.nojekyll` 파일이 항상 유지되어야 합니다.
