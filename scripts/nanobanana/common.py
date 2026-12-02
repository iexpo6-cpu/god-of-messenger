"""
Nano Banana(제미나이 이미지) 실험용 공통 설정.

참고 이미지 규격
  - 게임 시트: 144x192 (48px 칸 3열 x 4행, 행 순서: 아래/왼쪽/오른쪽/위)
  - 참고 캔버스: 시트 둘레에 여백(가로 12px, 세로 16px)을 두고 마젠타(#FF00FF) 배경에 배치 -> 168x224
    여백은 제미나이 앱 워터마크(오른쪽 아래)가 스프라이트에 겹치지 않게 하기 위함
  - 4배 확대(최근접) -> 672x896 (가로:세로 3:4 유지)
"""
SHEET_W, SHEET_H = 144, 192
CELL = 48
MARGIN_X, MARGIN_Y = 12, 16
CANVAS_W, CANVAS_H = SHEET_W + MARGIN_X * 2, SHEET_H + MARGIN_Y * 2
SCALE = 4
BG = (255, 0, 255)
