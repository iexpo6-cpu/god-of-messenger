# 블렌더 벨트스크롤 도시맵

`<작업>` 은 저장소 밖 아무 폴더, `<src>` 는 저장소의 src.

1. `python -I render.py <src> <작업>` — 배치 9개(등급 3 x 지붕 3) 렌더와 조각 자르기
2. `python -I jobs.py <src> <작업>` — 그림 작업 목록 (있는 그림은 다시 만들지 않는다)
3. 작업자 실행 파일을 만들어 `ego-browser nodejs` 로 실행: `globalThis.PW = { work, name, accounts }; await import(paint.mjs)`
   - 봇 확인(sorry)이 뜨면 `<작업>/STOP` 을 쓰고 전부 멈춘다. 우회하지 않는다. 사용자가 푼 뒤 STOP 과 paint/*.lock 을 지우고 다시 실행.
4. `python -I install.py <src> <작업>` — 완성된 도시를 이어 붙여 public/maps/city/blend 와 services/blendCityData.ts 갱신
