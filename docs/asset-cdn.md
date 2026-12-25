# 그림 서버(Cloudflare Pages)와 배포

GitHub Pages는 게시 사이트가 1GB를 넘을 수 없다. 그래서 그림(`assets/visuals`, `maps`)만 Cloudflare Pages에 둔다.
게임 코드는 그대로 GitHub Pages에 있다.

- 그림 서버: https://god-of-messenger-assets.pages.dev/ (프로젝트 `god-of-messenger-assets`, 무료, 누구나 볼 수 있음)
- 설정: `src/asset-cdn.json`. `url`을 `""`로 두면 꺼지고 예전처럼 그림까지 `dist`에 담는다.

## 배포 (Antigravity)
평소처럼 `node scripts/build_and_sync.cjs` 후 커밋·푸시한다. 스크립트가 알아서
1. 빌드한 그림을 그림 서버에 올리고 (`wrangler pages deploy`, 바뀐 파일만 전송),
2. 그림을 받아 확인한 뒤,
3. `dist/assets/visuals`와 `dist/maps`를 뺀다.

- `⚠️ 그림 서버에 올리지 못해…`가 나오면 그림이 `dist`에 남은 것이다. **크기가 1GB를 넘는지 확인하고 사용자에게 알린다.**
- `dist/`에 그림이 없는 것이 정상이다. "3곳에 동시 배치" 규칙을 맞추려고 `dist`에 다시 복사하지 않는다.
- 루트의 `assets/`, `maps/`는 건드리지 않는다. GitHub Pages는 `.github/workflows/deploy.yml`에 따라 `dist`를 게시한다(저장소 설정의 Pages Source가 GitHub Actions일 때). 루트를 게시하는 설정이라면 크기가 줄지 않으니 확인한다.
- 첫 배포 뒤에는 게임을 열어 그림이 나오는지, 개발자 도구 네트워크에서 그림 주소가 `pages.dev`인지 본다.
- 그림 서버에는 올리는 시점의 `dist` 그림 전체가 그대로 게시된다. 그래서 그림을 일부만 올리는 명령을 따로 실행하지 않는다.

## 로그인
이 PC에는 Wrangler 로그인이 되어 있다. 풀렸다면 사용자에게 알리고, 사용자가 다음을 실행해 허용한다.
```powershell
npx wrangler@4 login --scopes account:read user:read pages:write
```
토큰은 저장소에 넣지 않는다.

## 한도
사이트당 파일 20,000개, 파일당 25MB (2026-12 기준 그림 약 11,000개). 넘게 되면 프로젝트를 하나 더 만들어 폴더를 나누고
`publish_assets.cjs`와 `asset-sw.js`가 주소 두 개를 쓰도록 고친다.

## 알아둘 점
- 서비스 워커를 못 쓰는 브라우저(일부 앱 안의 브라우저)에서는 `dist`에서 뺀 그림이 보이지 않는다.
- 그림을 같은 이름으로 바꾸면 브라우저에 저장된 옛 그림이 하루까지 보일 수 있다.
