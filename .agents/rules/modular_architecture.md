# 대형 파일 비대화 방지 및 모듈 분리 규칙

## 1. 직접 코드 추가 억제 대상 (대형 모놀리식 파일)
다음 파일들은 이미 비대하므로, **새로운 기능·로직·상수·UI 블록을 직접 추가하지 않는 것**을 원칙으로 합니다. (그 외 3,000줄 이상의 파일에도 동일하게 적용)
- `src/App.tsx`
- `src/utils.ts`
- `src/constants.ts`
- `src/hooks/useGame.ts`
- `src/components/BaseModal.tsx`
- `src/components/bg3/Bg3ArenaCanvas.tsx`
- `src/components/SkillBook.tsx`

## 2. 신규 구현 및 연결(Wiring) 원칙
1. **별도 모듈 우선 생성**:
   - 비즈니스 로직/계산/이벤트 처리 → `src/services/<domain>Service.ts` 또는 `src/utils/<topic>.ts`
   - 커스텀 훅/상태/키보드·타이머 리스너 → `src/hooks/use<Feature>.ts`
   - 신규 상수/데이터 테이블 → `src/data/` 또는 `src/constants/<topic>.ts`
   - UI 컴포넌트/서브 모달/패널 → `src/components/<domain>/<Component>.tsx`
2. **최소 연결(Minimal Wiring)**:
   - 위 대형 파일에는 새 모듈을 `import`하여 훅을 호출하거나 props/렌더를 연결하는 **최소한의 글루(glue) 코드만** 추가합니다.
   - 대형 파일에 20줄 이상의 신규 함수, 훅 본문, 상수 맵, 인라인 JSX 블록을 직접 작성하지 않습니다.
3. **기존 기능 수정 시**:
   - 버그 수정은 필요한 최소 범위만 수정합니다.
   - 기존 대형 파일 내 특정 기능을 확장할 때는 해당 단위를 별도 모듈로 분리(extract)한 뒤 연결하는 방향을 우선합니다.
