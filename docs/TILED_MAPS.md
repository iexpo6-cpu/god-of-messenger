# Tiled로 맵 만들기

쯔꾸르처럼 맵을 직접 그려서 게임에 새 장소를 추가하는 방법입니다.
맵은 무료 에디터 **Tiled**(https://www.mapeditor.org)로 그리고, 게임이 `.tmj` 파일을 읽어서 보여줍니다.

## 1. 처음 한 번만

1. Tiled를 설치합니다 (1.10 이상).
2. Tiled에서 **파일 → 열기**로 `src/public/maps/sample_village.tmj`를 열어 보세요.
   샘플 맵 두 장(`sample_village`, `sample_shrine`)이 규칙대로 만들어져 있어서, 복사해서 시작하면 가장 쉽습니다.

## 2. 새 맵 만들기

1. **파일 → 새로 만들기 → 새 맵**
   - 방향: 직각(Orthogonal)
   - 타일 레이어 형식: **CSV** (압축 형식은 지원하지 않음)
   - 타일 크기: **32 × 32 px** (게임에서는 40px로 확대해서 그려짐)
   - "무한" 체크 해제
2. **맵 → 외부 타일셋 추가**로 `src/public/maps/tilesets/` 안의 타일셋을 추가합니다.
   - `lpc_terrain.tsj` : 풀·흙·물·모래·용암 지형, 나무·덤불·바위·농작물 (지형 브러시 지원)
   - `lpc_base.tsj` : 건물 벽·지붕·문·창문·통·다리·성 외벽 등
   - `starter.tsj` : 게임 기존 그림을 모은 타일 (우물·안내판·상자·돌벽 등)과 충돌 표시용 빨간 X
3. `src/public/maps/` 폴더에 **JSON 맵 파일(.tmj)** 로 저장합니다. 예: `forest_path.tmj`
4. `src/data/tiledMaps.ts`의 `TILED_MAPS`에 한 줄 추가합니다.

```ts
{ id: 'forest_path', file: 'forest_path.tmj', name: '숲길' },
```

## 3. 레이어 규칙

| 레이어 이름 | 역할 |
|---|---|
| `ground` | 바닥 (풀, 길, 물, 바닥 타일) |
| `decor` | 벽, 소품 아래쪽 등 캐릭터보다 **아래**에 그릴 것 |
| `above` | 나무 윗부분, 지붕 등 캐릭터보다 **위**에 그릴 것 |
| `collision` | 막힌 칸 표시 전용. 아무 타일이나 칠하면 그 칸은 못 지나감 (게임에서는 안 보임). 타일셋의 빨간 X 타일을 쓰면 편합니다 |
| `events` (오브젝트 레이어) | 등장 위치·워프·NPC 등 (아래 4번) |

- 레이어 이름은 위와 다르게 지어도 됩니다. 이름이 `above`로 시작하거나 레이어 속성 `above = true`면 캐릭터 위, 레이어 속성 `collision = true`면 충돌 레이어로 취급합니다.
- 그룹 레이어도 쓸 수 있습니다.
- 타일셋에서 **`collides = true` 속성이 있는 타일**(벽·물·소품 아래 칸)은 어느 레이어에 놓아도 자동으로 막힙니다.
- 시작 타일셋의 소품(나무, 우물 등)은 2×2칸입니다. **위 두 칸은 `above`, 아래 두 칸은 `decor`** 에 놓으면 캐릭터가 나무 뒤로 지나가는 느낌이 납니다.

### 지형 브러시로 경계 자동 맞추기 (쯔꾸르 오토타일처럼)

`lpc_terrain` 타일셋에는 지형 세트(Terrain Sets)가 들어 있습니다: 풀, 꽃밭, 진한 풀, 흙길, 진흙, 붉은 흙, 모래, 용암, 자갈, 연못(물+물가 풀), 모래섬(모래+바다).

1. **보기 → 보기 및 도구 모음 → 지형 세트(Terrain Sets)** 창을 엽니다.
2. 원하는 지형(예: 흙길)을 고르고 칠하면 가장자리·모서리 타일이 자동으로 골라집니다.
3. **풀·흙길·모래 등은 바깥이 투명한 덧칠용**입니다. `ground` 레이어에 풀을 깔고, 그 위 레이어(샘플 마을의 `path`)에 흙길을 칠하세요.
4. **연못·모래섬은 두 지형이 한 세트**라서 `ground` 레이어에 바로 칠합니다. 물 한가운데는 자동으로 막히지만, 가장자리는 `collision` 레이어로 직접 막아 주세요.
5. LPC 지형은 대각선으로만 맞닿는 모양(체크무늬)이 없습니다. 칠할 때 대각선 모서리가 생기면 한 칸 더 칠해 주세요.

나무·덤불은 여러 칸짜리 그림입니다. **윗부분은 `above`, 밑동은 `decor`** 에 놓으면 캐릭터가 나무 뒤로 지나갑니다. 소나무·둥근 나무·작은 나무 밑동, 덤불, 바위, 물 가운데 칸에는 충돌 속성이 이미 들어 있습니다. `lpc_base`(건물)에는 충돌 속성이 없으니 벽은 `collision` 레이어로 막으세요.

## 4. 이벤트 오브젝트 (events 레이어)

오브젝트를 찍고, 오른쪽 속성창의 **클래스(Class)** 칸에 종류를 적습니다. (Tiled 1.9 이전은 "Type" 칸)
나머지 값은 **사용자 정의 속성**(+ 버튼)으로 추가합니다.

| 클래스 | 모양 | 속성 | 하는 일 |
|---|---|---|---|
| `spawn` | 점 | 이름(Name) = 등장 위치 이름, `dir`(down/left/right/up, 선택) | 다른 맵에서 이 이름으로 들어오면 여기서 시작 |
| `warp` | 사각형 | `map` = 이동할 맵 id, `spawn` = 그 맵의 spawn 이름, `label`(선택, 화면 표시) | 밟으면 화면이 어두워졌다가 이동 |
| `warp` (돌아가기) | 사각형 | `target` = `@return` | Tiled 맵을 떠나 들어왔던 기존 맵의 입구로 돌아감 |
| `npc` | 점 | 이름 = NPC 이름, `dialog` = 대사, `role`(경비병/상인/학자/용병/귀족/주민 등), `gender`(male/female), `spriteKey`(선택, 스프라이트 직접 지정), `race`·`region`·`nation`(선택), `dir`, `eventId`(선택) | Space로 대화. 외형은 역할·지역에 맞는 공식 스프라이트가 자동 배정 |
| `sign` | 사각형 | `text` = 내용 | Space로 읽기 |
| `chest` | 사각형 | `chestId` = 고유 이름(필수, 겹치면 안 됨), `gold` = 골드, `text`(선택) | 한 번만 열림. 연 기록은 세이브에 저장됨 |
| `event` | 사각형 | `eventId`, `trigger` = `action`(Space로 실행, 기본) 또는 `touch`(밟으면 실행) | 코드 이벤트 실행 |

- 대사는 **빈 줄** 또는 `|` 로 페이지를 나눕니다. 줄바꿈 한 번은 같은 페이지 안의 줄바꿈입니다.
- 오브젝트 속성 `blocks = true`를 주면 그 사각형이 막힌 칸이 됩니다.
- spawn은 워프 사각형 **밖**(한 칸 정도 떨어진 곳)에 두세요. 워프 안에서 시작하면 한 번 밖으로 나갔다가 다시 밟아야 작동합니다.

## 5. 복잡한 이벤트 (eventId)

조건 분기, 보상, 전투처럼 Tiled 속성으로 쓰기 어려운 것은 코드로 작성하고, Tiled에는 이름표(`eventId`)만 붙입니다.

`src/services/tiledEventRegistry.ts`의 `TILED_EVENTS`에 함수를 추가합니다.

```ts
my_event_id: ({ character, say, updateCharacter, warp, sendAction }) => {
    if (character.money < 100) {
        say('돈이 부족하군.');
        return;
    }
    updateCharacter({ ...character, money: character.money - 100 }, '통행료 100골드를 냈다');
    warp('forest_path', 'from_gate');
}
```

eventId가 등록되어 있지 않으면 일반 대사(dialog/text)가 나오고 콘솔에 경고가 찍힙니다.

## 6. 기존 맵에서 들어가는 입구

`src/data/tiledMaps.ts`의 `TILED_MAP_ENTRANCES`에 추가합니다. 지금은 **외곽 사냥터 입구(outskirts_hub)** 에만 입구를 놓을 수 있습니다.

```ts
{ host: 'outskirts_hub', tx: 13.5, ty: 11.5, mapId: 'forest_path', spawn: 'from_outskirts', label: '숲길', cities: ['런던'] },
```

- `tx`, `ty`: 외곽 허브(24×16칸)에서 입구 위치 (칸 단위, 13.5 = 13번 칸 한가운데)
- `cities`: 특정 도시에만 보이게 하려면 도시 이름 목록. 비우면 모든 도시에 나타남
- 맵에서 `target = @return` 워프를 밟으면 이 입구 바로 아래로 돌아옵니다.

## 7. 확인하기

`npm run dev`(개발 서버)로 실행하면 도시 화면 오른쪽 아래에 **🛠 Tiled: 맵 이름** 버튼이 나옵니다(개발 서버에서만 보임). 누르면 그 맵으로 바로 들어갑니다.
맵 파일을 저장한 뒤에는 브라우저를 새로고침하면 반영됩니다.

## 8. 타일셋 바꾸기·추가하기

- **LPC 타일셋 라이선스(CC-BY-SA 3.0 / GPL 3.0)**: 크레딧 표기가 필수입니다(`src/public/maps/tilesets/CREDITS.md`, `LPC_ATTRIBUTION.txt` — 지우지 마세요). LPC 타일 그림을 고쳐서 만든 그림은 같은 라이선스로 공개해야 합니다.
- 타일셋 정보와 샘플 맵은 스크립트로 다시 만들 수 있습니다. 직접 고친 샘플 맵은 덮어써지니 주의하세요.
  - `python scripts/tiled/build_starter_tileset.py` → `starter` 타일셋, 신전 샘플
  - `python scripts/tiled/build_lpc_tileset.py` → `lpc_terrain`/`lpc_base` 타일셋 정보, 마을 샘플 (starter 다음에 실행)
  - `python scripts/tiled/build_school_maps.py` → 학원 야외 배경 4장 (`school_plaza`, `school_campus_elementary/middle/high`)

### 학원 배경 맵

학교 광장과 초급·중급·고급 교정의 바닥·담장·나무는 `school_*.tmj`로 그립니다 (건물·NPC·출입문은 코드가 그림).
실내(교무실·도서관·연무장·강의실·기숙사·동아리실과 각 복도)는 `school_room_*.tmj`(18×13)로 바닥·벽·칸막이·화분을 그립니다. 가구·NPC·문은 코드가 그립니다.
Tiled로 직접 고쳐도 되지만 **맵 크기(칸 수)는 바꾸면 안 됩니다**(광장 28×20, 초급 26×18, 중급 30×20, 고급 34×22, 실내 18×13). 크기가 다르거나 파일을 못 읽으면 예전 바닥으로 그려집니다.
건물 자리, 출입문 앞, 맨 아래 정문(가운데 3칸)은 막지 마세요. 복도 칸막이 위치는 코드(`getInteriorPartitionType`)와 맞춰야 합니다.
- 다른 타일셋을 쓰려면 32px 격자 PNG를 `src/public/maps/tilesets/`에 넣고 Tiled에서 **새 타일셋 → 외부 파일(.tsj, JSON)** 로 저장하세요. `.tsx`(XML) 형식은 읽지 못합니다.
- 막혀야 하는 타일에는 타일셋 편집 화면에서 사용자 정의 속성 `collides`(bool) = true 를 주세요.
- "이미지 모음(Collection of Images)" 타일셋도 쓸 수 있습니다. 칸보다 큰 이미지는 칸의 왼쪽 아래에 맞춰 그려집니다.

## 지원하지 않는 것 (현재)

- 무한 맵, 아이소메트릭/육각형 맵, 압축된 레이어 데이터, `.tmx`/`.tsx`(XML) 파일
- 타일 애니메이션, 이미지 레이어, 타일 오브젝트(오브젝트 레이어에 타일 찍기)
- 보물상자의 아이템 보상 (지금은 골드만)
