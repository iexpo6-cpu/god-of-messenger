# 그림 서버(Cloudflare R2) 설정과 배포

GitHub Pages는 게시 사이트가 1GB를 넘을 수 없다. 그래서 그림(`assets/visuals`, `maps`)만 R2에 둘 수 있게 해 두었다.
`src/asset-cdn.json`의 `url`이 비어 있으면 **꺼진 상태**이며, 예전과 똑같이 배포된다.

## 처음 한 번 (사용자가 직접)
1. Cloudflare 가입, R2 버킷 만들기.
2. 버킷에 **직접 소유한 도메인**(예: `img.내도메인.com`)을 연결한다. 기본 `r2.dev` 주소는 개발용이라 속도 제한이 있어 쓰지 않는다.
3. 버킷 CORS 정책:
   ```json
   [{ "AllowedOrigins": ["*"], "AllowedMethods": ["GET", "HEAD"], "AllowedHeaders": ["*"] }]
   ```
4. [rclone](https://rclone.org/s3/#cloudflare-r2)을 설치하고 `rclone config`로 R2 원격을 만든다. 키는 rclone 설정에만 두고 저장소에 넣지 않는다.
5. `src/asset-cdn.json`을 채운다.
   ```json
   { "url": "https://img.내도메인.com/", "remote": "r2:버킷이름" }
   ```

## 배포 (Antigravity)
평소처럼 `node scripts/build_and_sync.cjs` 후 커밋·푸시한다. 설정이 채워져 있으면 스크립트가 알아서
1. 바뀐 그림만 R2에 올리고 (`rclone copy`, 첫 번째는 전부라 오래 걸린다),
2. 그림 하나를 받아 확인한 뒤,
3. `dist/assets/visuals`와 `dist/maps`를 지운다.

- `⚠️ 그림 서버에 올리지 못해…`가 나오면 그림이 `dist`에 남은 것이다. **크기가 1GB를 넘는지 확인하고 사용자에게 알린다.**
- 설정을 켠 뒤에는 `dist/`에 그림이 없는 것이 정상이다. "3곳에 동시 배치" 규칙을 맞추려고 `dist`에 다시 복사하지 않는다.
- 루트의 `assets/`, `maps/`는 건드리지 않는다. GitHub Pages는 `.github/workflows/deploy.yml`에 따라 `dist`를 게시한다(저장소 설정의 Pages Source가 GitHub Actions일 때). 루트를 게시하는 설정이라면 크기가 줄지 않으니 확인한다.
- 첫 배포 뒤에는 게임을 열어 그림이 나오는지, 개발자 도구 네트워크에서 그림 주소가 그림 서버인지 본다.

## 되돌리기
`url`을 `""`로 바꾸고 다시 빌드·배포한다.

## 알아둘 점
- 서비스 워커를 못 쓰는 브라우저(일부 앱 안의 브라우저)에서는 `dist`에서 뺀 그림이 보이지 않는다.
- 그림을 같은 이름으로 바꾸면 브라우저에 저장된 옛 그림이 잠시 보일 수 있다.
