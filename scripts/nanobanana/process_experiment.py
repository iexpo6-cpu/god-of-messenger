"""
Nano Banana 파츠 실험 결과 분석.

입력: <lab>/outputs/00_base.png 와 파츠 이미지들(hair_*.png, top_*.png, helmet_*.png ...)
출력:
  <lab>/processed/<name>.png     배경 제거 + 144x192로 정렬한 시트
  <lab>/parts/<name>.png         기본 몸과 달라진 부분만 남긴 투명 파츠 (144x192)
  <lab>/preview/<name>.png       [기본 | 결과 | 추출 파츠 | 기본+파츠] 비교 이미지 (4배 확대)
  <lab>/preview/combo.png        헤어 + 상의 + 투구 파츠를 기본 몸에 겹친 조합 미리보기
  <lab>/report.md                파츠별 점검 결과

사용법:
  python -I scripts/nanobanana/process_experiment.py --lab art-lab/nanobanana-test
"""
import argparse
import glob
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import BG, CANVAS_H, CANVAS_W, CELL, MARGIN_X, MARGIN_Y, SHEET_H, SHEET_W  # noqa: E402

KEY_TOLERANCE = 90       # 마젠타 배경으로 볼 색 거리
CHANGE_THRESHOLD = 60    # 기본 몸과 "달라졌다"고 볼 색 거리
MAX_SHIFT = 3            # 캐릭터 위치 이동 검사 범위(px)


def dist(a, b) -> float:
    return ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2) ** 0.5


def normalize(path: str) -> tuple[Image.Image, str]:
    """제미나이 결과를 참고 캔버스 크기로 줄이고 마젠타 배경을 지운 뒤 시트 영역(144x192)만 잘라낸다."""
    src = Image.open(path).convert('RGB')
    note = ''
    ratio_src = src.width / src.height
    ratio_ref = CANVAS_W / CANVAS_H
    if abs(ratio_src - ratio_ref) > 0.02:
        note = f'가로세로 비율이 다름({src.width}x{src.height}) - 늘려서 맞춤'
    small = src.resize((CANVAS_W, CANVAS_H), Image.BOX)
    rgba = Image.new('RGBA', small.size)
    px_in = small.load()
    px_out = rgba.load()
    for y in range(small.height):
        for x in range(small.width):
            c = px_in[x, y]
            if dist(c, BG) <= KEY_TOLERANCE or (c[0] > 180 and c[2] > 180 and c[1] < 110):
                px_out[x, y] = (0, 0, 0, 0)
            else:
                px_out[x, y] = c + (255,)
    # 가장자리 분홍 테두리 제거: 투명 픽셀과 맞닿은, 마젠타 기운(R·B가 G보다 크게 높음)이 강한 픽셀을 지운다
    for _ in range(2):
        clear = []
        for y in range(small.height):
            for x in range(small.width):
                c = px_out[x, y]
                if c[3] == 0:
                    continue
                magenta_ish = c[0] - c[1] > 60 and c[2] - c[1] > 60 and abs(c[0] - c[2]) < 70
                if not magenta_ish:
                    continue
                if any(
                    0 <= x + dx < small.width and 0 <= y + dy < small.height and px_out[x + dx, y + dy][3] == 0
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
                ):
                    clear.append((x, y))
        for x, y in clear:
            px_out[x, y] = (0, 0, 0, 0)
    sheet = rgba.crop((MARGIN_X, MARGIN_Y, MARGIN_X + SHEET_W, MARGIN_Y + SHEET_H))
    return sheet, note


def best_shift(base: Image.Image, other: Image.Image) -> tuple[int, int, float]:
    """기본 몸의 불투명 픽셀 기준으로 가장 잘 겹치는 이동량(dx, dy)과 그때 일치율을 찾는다."""
    bp, op = base.load(), other.load()
    pts = [(x, y) for y in range(0, SHEET_H, 2) for x in range(0, SHEET_W, 2) if bp[x, y][3] > 0]
    best = (0, 0, -1.0)
    for dy in range(-MAX_SHIFT, MAX_SHIFT + 1):
        for dx in range(-MAX_SHIFT, MAX_SHIFT + 1):
            same = 0
            for x, y in pts:
                xx, yy = x + dx, y + dy
                if 0 <= xx < SHEET_W and 0 <= yy < SHEET_H and op[xx, yy][3] > 0 and dist(bp[x, y], op[xx, yy]) < CHANGE_THRESHOLD:
                    same += 1
            score = same / max(1, len(pts))
            if score > best[2]:
                best = (dx, dy, score)
    return best


def extract_part(base: Image.Image, other: Image.Image) -> tuple[Image.Image, dict]:
    bp, op = base.load(), other.load()
    part = Image.new('RGBA', (SHEET_W, SHEET_H), (0, 0, 0, 0))
    pp = part.load()
    changed = [[False] * SHEET_W for _ in range(SHEET_H)]
    base_opaque = removed = kept = 0
    for y in range(SHEET_H):
        for x in range(SHEET_W):
            b, o = bp[x, y], op[x, y]
            if b[3] > 0:
                base_opaque += 1
            if o[3] == 0:
                if b[3] > 0:
                    removed += 1  # 기본 몸이 지워진 픽셀 (파츠 방식으로는 표현 불가)
                continue
            if b[3] == 0 or dist(b, o) >= CHANGE_THRESHOLD:
                changed[y][x] = True
                pp[x, y] = o
            elif b[3] > 0:
                kept += 1
    # 주변에 바뀐 픽셀이 거의 없는 외톨이 변화 = 다시 그리면서 생긴 잡음
    speckle = 0
    for y in range(SHEET_H):
        for x in range(SHEET_W):
            if not changed[y][x]:
                continue
            n = sum(
                1
                for dy in (-1, 0, 1)
                for dx in (-1, 0, 1)
                if (dx or dy) and 0 <= x + dx < SHEET_W and 0 <= y + dy < SHEET_H and changed[y + dy][x + dx]
            )
            if n <= 1:
                speckle += 1
                pp[x, y] = (0, 0, 0, 0)
    total_changed = sum(row.count(True) for row in changed)
    per_cell = []
    for r in range(4):
        row = []
        for c in range(3):
            row.append(sum(1 for y in range(r * CELL, (r + 1) * CELL) for x in range(c * CELL, (c + 1) * CELL) if changed[y][x]))
        per_cell.append(row)
    return part, {
        'base_opaque': base_opaque,
        'kept_ratio': kept / max(1, base_opaque),
        'removed': removed,
        'changed': total_changed,
        'speckle': speckle,
        'per_cell': per_cell,
    }


def checker(size: tuple[int, int], cell: int = 4) -> Image.Image:
    im = Image.new('RGBA', size, (60, 64, 80, 255))
    px = im.load()
    for y in range(size[1]):
        for x in range(size[0]):
            if ((x // cell) + (y // cell)) % 2:
                px[x, y] = (75, 80, 98, 255)
    return im


def strip(images: list[Image.Image], scale: int = 3) -> Image.Image:
    w, h = SHEET_W, SHEET_H
    out = Image.new('RGBA', (w * len(images) + 4 * (len(images) - 1), h), (20, 20, 28, 255))
    for i, im in enumerate(images):
        tile = checker((w, h))
        tile.alpha_composite(im)
        out.paste(tile, (i * (w + 4), 0))
    return out.resize((out.width * scale, out.height * scale), Image.NEAREST)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--lab', required=True)
    args = ap.parse_args()
    outputs = os.path.join(args.lab, 'outputs')
    base_path = os.path.join(outputs, '00_base.png')
    if not os.path.isfile(base_path):
        print('outputs/00_base.png 가 없습니다.', file=sys.stderr)
        return 1
    for d in ('processed', 'parts', 'preview'):
        os.makedirs(os.path.join(args.lab, d), exist_ok=True)

    base, base_note = normalize(base_path)
    base.save(os.path.join(args.lab, 'processed', '00_base.png'))
    lines = ['# Nano Banana 파츠 실험 결과', '', f'- 기본 몸: {base_note or "정상"}', '']
    lines += ['| 파츠 | 위치 이동 | 몸 일치율* | 지워진 몸 픽셀 | 바뀐 픽셀 | 잡음 픽셀 | 판정 |', '|---|---|---|---|---|---|---|']
    parts = {}
    for path in sorted(glob.glob(os.path.join(outputs, '*.png'))):
        name = os.path.splitext(os.path.basename(path))[0]
        if name == '00_base':
            continue
        sheet, note = normalize(path)
        sheet.save(os.path.join(args.lab, 'processed', f'{name}.png'))
        dx, dy, overlap = best_shift(base, sheet)
        part, m = extract_part(base, sheet)
        part.save(os.path.join(args.lab, 'parts', f'{name}.png'))
        parts[name] = part
        combined = base.copy()
        combined.alpha_composite(part)
        strip([base, sheet, part, combined]).save(os.path.join(args.lab, 'preview', f'{name}.png'))
        empty_cells = sum(1 for row in m['per_cell'] for v in row if v == 0)
        ok = (dx, dy) == (0, 0) and m['speckle'] / max(1, m['changed']) < 0.1 and m['removed'] < m['base_opaque'] * 0.05 and empty_cells == 0
        verdict = '통과' if ok else '실패'
        reasons = []
        if (dx, dy) != (0, 0):
            reasons.append(f'캐릭터가 ({dx},{dy})px 이동')
        if empty_cells:
            reasons.append(f'파츠가 없는 프레임 {empty_cells}개')
        if m['removed'] >= m['base_opaque'] * 0.05:
            reasons.append('기본 몸 일부가 지워짐')
        if m['speckle'] / max(1, m['changed']) >= 0.1:
            reasons.append('잡음이 많음(몸 전체를 다시 그림)')
        if note:
            reasons.append(note)
        lines.append(
            f"| {name} | ({dx},{dy}) | {m['kept_ratio']:.0%} | {m['removed']} | {m['changed']} | {m['speckle']} | {verdict}{' - ' + ', '.join(reasons) if reasons else ''} |"
        )

    # 조합 미리보기: 각 종류에서 첫 번째 파츠를 겹친다
    combo = base.copy()
    used = []
    for prefix in ('top_', 'hair_', 'helmet_'):
        name = next((n for n in sorted(parts) if n.startswith(prefix)), None)
        if name:
            combo.alpha_composite(parts[name])
            used.append(name)
    strip([base, combo]).save(os.path.join(args.lab, 'preview', 'combo.png'))

    lines += [
        '',
        '* 몸 일치율: 기본 몸의 불투명 픽셀 중 결과에서도 거의 같은 색으로 남은 비율. 옷·헤어가 덮는 부분은 당연히 바뀌므로 100%가 아니어도 정상.',
        '',
        f'조합 미리보기(preview/combo.png): {" + ".join(used) if used else "(파츠 없음)"}',
        '',
        '판정 기준: 위치 이동 없음, 12프레임 모두에 파츠 있음, 기본 몸이 지워진 픽셀 5% 미만, 잡음 10% 미만',
    ]
    with open(os.path.join(args.lab, 'report.md'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines))
    print('\n'.join(lines))
    return 0


if __name__ == '__main__':
    sys.exit(main())
