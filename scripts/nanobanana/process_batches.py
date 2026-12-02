"""
제미나이로 만든 2x2(4명) 결과를 게임용 144x192 시트 4장으로 만들고 검수·등록한다.

처리 순서 (회차 이미지마다)
  1. 참고 캔버스 크기(336x448)로 줄이고 마젠타 배경·분홍 테두리 제거
  2. 4개 구역으로 나눔 (각 구역 = 시트 + 여백)
  3. 12프레임 각각에서 캐릭터 본체(가장 큰 덩어리 + 붙어 있는 조각)만 남기고,
     워터마크(✦) 같은 작은 외톨이 점과 이웃 프레임에서 넘어온 부분은 버림
  4. 캐릭터를 48px 칸의 가운데·발 위치(아래 2px 여백)에 맞춰 다시 배치. 너무 크면 46px 안으로 축소
  5. 검수: 빈 프레임, 너무 작은 프레임, 프레임끼리 크기 차이가 큰 경우 실패 처리

사용법:
  python -I scripts/nanobanana/process_batches.py --lab art-lab/nanobanana-batches --batches scripts/nanobanana/batches.json
  (검수 통과분을 게임에 넣으려면 --register --sprites src/public/assets/visuals/sprites --catalog src/data/generatedSprites.ts)
"""
import argparse
import json
import os
import shutil
import sys
from collections import deque

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import BG, CANVAS_H, CANVAS_W, CELL, MARGIN_X, MARGIN_Y, SHEET_H, SHEET_W  # noqa: E402

KEY_TOLERANCE = 90
TARGET_BOTTOM = CELL - 2      # 발 아래 여백 2px (기존 MV 시트와 동일)
MAX_SIZE = CELL - 2           # 캐릭터 최대 가로·세로
MIN_AREA = 120                # 프레임 하나에 이보다 적은 픽셀이면 빈 프레임으로 봄
SPECK_MAX = 12                # 이보다 작은 외톨이 덩어리는 잡음/워터마크로 봄


def dist(a, b) -> float:
    return ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2) ** 0.5


def key_background(img: Image.Image) -> Image.Image:
    rgba = Image.new('RGBA', img.size)
    pi, po = img.load(), rgba.load()
    for y in range(img.height):
        for x in range(img.width):
            c = pi[x, y]
            if dist(c, BG) <= KEY_TOLERANCE or (c[0] > 180 and c[2] > 180 and c[1] < 110):
                po[x, y] = (0, 0, 0, 0)
            else:
                po[x, y] = c + (255,)
    for _ in range(2):  # 분홍 테두리 제거
        clear = []
        for y in range(img.height):
            for x in range(img.width):
                c = po[x, y]
                if c[3] == 0 or not (c[0] - c[1] > 60 and c[2] - c[1] > 60 and abs(c[0] - c[2]) < 70):
                    continue
                if any(0 <= x + dx < img.width and 0 <= y + dy < img.height and po[x + dx, y + dy][3] == 0
                       for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    clear.append((x, y))
        for x, y in clear:
            po[x, y] = (0, 0, 0, 0)
    return rgba


def remove_corner_watermark(img: Image.Image, size: int = 28) -> None:
    """이미지 오른쪽 아래 구석 영역 안에 통째로 들어 있는 작은 덩어리(제미나이 워터마크 ✦)를 지운다.
    캐릭터처럼 구석 밖으로 이어지는 덩어리는 건드리지 않는다."""
    box = (img.width - size, img.height - size, img.width, img.height)
    px = img.load()
    for pts, b in components(img, (box[0] - 6, box[1] - 6, box[2], box[3])):
        if b[0] >= box[0] and b[1] >= box[1] and len(pts) < 120:
            for x, y in pts:
                px[x, y] = (0, 0, 0, 0)


def components(img: Image.Image, box: tuple) -> list:
    """box 안의 불투명 픽셀 덩어리(8방향 연결) 목록: [(픽셀목록, (x0,y0,x1,y1))]"""
    x0, y0, x1, y1 = box
    px = img.load()
    seen = set()
    comps = []
    for y in range(y0, y1):
        for x in range(x0, x1):
            if (x, y) in seen or px[x, y][3] == 0:
                continue
            q = deque([(x, y)])
            seen.add((x, y))
            pts = []
            while q:
                cx, cy = q.popleft()
                pts.append((cx, cy))
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        nx, ny = cx + dx, cy + dy
                        if x0 <= nx < x1 and y0 <= ny < y1 and (nx, ny) not in seen and px[nx, ny][3] > 0:
                            seen.add((nx, ny))
                            q.append((nx, ny))
            xs = [p[0] for p in pts]
            ys = [p[1] for p in pts]
            comps.append((pts, (min(xs), min(ys), max(xs) + 1, max(ys) + 1)))
    return comps


def extract_frame(quad: Image.Image, row: int, col: int) -> tuple:
    """구역 이미지에서 (row, col) 프레임의 캐릭터를 48x48 칸으로 다시 맞춰 돌려준다."""
    cx0 = MARGIN_X + col * CELL
    cy0 = MARGIN_Y + row * CELL
    win = (max(0, cx0 - 10), max(0, cy0 - 16), min(quad.width, cx0 + CELL + 10), min(quad.height, cy0 + CELL + 8))
    comps = components(quad, win)
    # 칸 중심 영역과 겹치는 가장 큰 덩어리를 본체로 본다
    center = (cx0 + 8, cy0 + 4, cx0 + CELL - 8, cy0 + CELL - 2)

    def overlaps(b, c):
        return not (b[2] <= c[0] or b[0] >= c[2] or b[3] <= c[1] or b[1] >= c[3])

    main = max((c for c in comps if overlaps(c[1], center)), key=lambda c: len(c[0]), default=None)
    if not main or len(main[0]) < MIN_AREA // 2:
        return None, 0
    mb = main[1]
    keep = list(main[0])
    for pts, b in comps:
        if pts is main[0]:
            continue
        # 탐색 창의 위·아래 경계에 걸친 덩어리는 이웃 행 캐릭터(머리·발)가 잘려 들어온 것이므로 버린다
        if b[1] <= win[1] or b[3] >= win[3]:
            continue
        # 본체와 맞닿아 있거나 아주 가까운 조각만 같은 캐릭터로 본다 (무기, 떨어진 머리카락 등)
        near = not (b[2] < mb[0] - 2 or b[0] > mb[2] + 2 or b[3] < mb[1] - 2 or b[1] > mb[3] + 2)
        if near and len(pts) > SPECK_MAX // 3:
            keep.extend(pts)
    xs = [p[0] for p in keep]
    ys = [p[1] for p in keep]
    bx0, by0, bx1, by1 = min(xs), min(ys), max(xs) + 1, max(ys) + 1
    piece = Image.new('RGBA', (bx1 - bx0, by1 - by0), (0, 0, 0, 0))
    qp, pp = quad.load(), piece.load()
    for x, y in keep:
        pp[x - bx0, y - by0] = qp[x, y]
    w, h = piece.size
    scale = min(1.0, MAX_SIZE / w, MAX_SIZE / h)
    if scale < 1.0:
        piece = piece.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.NEAREST)
    cell = Image.new('RGBA', (CELL, CELL), (0, 0, 0, 0))
    cell.alpha_composite(piece, ((CELL - piece.width) // 2, TARGET_BOTTOM - piece.height))
    return cell, len(keep)


def signature(cell: Image.Image) -> list:
    """프레임 비교용 특징값: 회색 바탕에 얹어 12x12로 줄인 색상"""
    bg = Image.new('RGBA', cell.size, (128, 128, 128, 255))
    bg.alpha_composite(cell)
    small = bg.convert('RGB').resize((12, 12), Image.BOX)
    return [v for px in small.getdata() for v in px]


def sig_dist(a: list, b: list) -> float:
    return sum(abs(x - y) for x, y in zip(a, b)) / len(a)


def repair_frames(cells: list) -> list:
    """
    같은 행의 3프레임 중 혼자 동떨어진 프레임(예: 아래 방향 줄에 뒷모습)을 찾아 고친다.
    - 아래/위 방향 줄: 반대쪽 걸음 프레임을 좌우 반전해서 대체
    - 왼쪽/오른쪽 방향 줄: 정지 프레임(가운데)으로 대체
    반환: 수리 내역 문자열 목록
    """
    notes = []
    sigs = [[signature(c) if c else None for c in row] for row in cells]
    for r in range(4):
        row = sigs[r]
        if any(s is None for s in row):
            continue
        opposite = 3 - r if r in (0, 3) else None  # 아래<->위
        for i in range(3):
            j, k = [x for x in range(3) if x != i]
            dij, dik, djk = sig_dist(row[i], row[j]), sig_dist(row[i], row[k]), sig_dist(row[j], row[k])
            lonely = dij > 14 and dik > 14 and dij > 1.6 * djk and dik > 1.6 * djk
            wrong_dir = False
            if opposite is not None and all(s is not None for s in sigs[opposite]) and i != 1:
                # 기준은 같은 줄의 정지 프레임(가운데). AI가 정지 프레임은 거의 틀리지 않는다.
                # 걸음 프레임이 정지 프레임보다 반대 방향(앞<->뒤) 프레임과 더 닮았으면 방향을 잘못 그린 것.
                d_stand = sig_dist(row[i], row[1])
                d_opp = min(sig_dist(row[i], s) for s in sigs[opposite])
                wrong_dir = d_opp < d_stand * 0.9
            if not (lonely or wrong_dir):
                continue
            if r in (0, 3):
                src = 2 - i if i != 1 else 0
                cells[r][i] = cells[r][src].transpose(Image.FLIP_LEFT_RIGHT) if i != 1 else cells[r][src]
                how = f'{src + 1}열 좌우반전' if i != 1 else f'{src + 1}열 복사'
            else:
                src = 1 if i != 1 else 0
                cells[r][i] = cells[r][src]
                how = f'{src + 1}열 복사'
            sigs[r][i] = signature(cells[r][i])
            notes.append(f'{r + 1}행 {i + 1}열 ← {how}')
            break  # 한 행에서 하나만 고친다
    return notes


def column_runs(quad: Image.Image) -> list:
    """원본 구역에서 열마다 세로 방향 캐릭터 덩어리들의 높이 목록 (정상이면 키 40px 안팎 4개).
    후광·깃털 장식이 윗줄 발에 닿으면 두 덩어리가 하나로 붙어 개수가 줄 수 있다."""
    alpha = quad.split()[3].load()
    result = []
    for col in range(3):
        x0 = MARGIN_X + col * CELL + 6
        x1 = MARGIN_X + (col + 1) * CELL - 6
        filled = [any(alpha[x, y] > 0 for x in range(x0, x1)) for y in range(quad.height)]
        runs, run, gap = [], 0, 99
        for f in filled + [False] * 4:
            if f:
                run += 1
                gap = 0
            else:
                gap += 1
                if run and gap >= 2:
                    if run >= 12:
                        runs.append(run)
                    run = 0
        result.append(runs)
    return result


def build_sheet(quad: Image.Image) -> tuple:
    sheet = Image.new('RGBA', (SHEET_W, SHEET_H), (0, 0, 0, 0))
    problems = []
    runs = column_runs(quad)
    # 4개보다 많거나, 정상 키(약 40px)보다 훨씬 짧은 찌그러진 조각이 있으면 칸 배치가 흐트러진 것
    if any(len(r) > 4 or any(h < 30 for h in r) for r in runs):
        problems.append(f'칸 배치가 흐트러짐 (열별 덩어리 높이 {runs})')
    cells = [[None] * 3 for _ in range(4)]
    areas = []
    for r in range(4):
        for c in range(3):
            cell, area = extract_frame(quad, r, c)
            if cell is None or area < MIN_AREA:
                problems.append(f'{r + 1}행 {c + 1}열 프레임 비어 있음')
                continue
            cells[r][c] = cell
            areas.append((area, r, c))
    if areas:
        # 칸 배치가 흐트러져 찌그러진 캐릭터가 본체에 붙으면 그 프레임만 픽셀 수가 크게 늘어난다
        med = sorted(a for a, _, _ in areas)[len(areas) // 2]
        odd = [f'{r + 1}행{c + 1}열' for a, r, c in areas if a > med * 1.22 or a < med * 0.78]
        if odd:
            problems.append(f'칸 배치가 흐트러짐 (크기가 튀는 프레임: {", ".join(odd)})')
    notes = repair_frames(cells) if not problems else []
    heights = []
    for r in range(4):
        for c in range(3):
            if cells[r][c] is None:
                continue
            bb = cells[r][c].getbbox()
            heights.append(bb[3] - bb[1])
            sheet.alpha_composite(cells[r][c], (c * CELL, r * CELL))
    if heights:
        med = sorted(heights)[len(heights) // 2]
        odd = [h for h in heights if h < med * 0.8 or h > med * 1.25]
        if odd:
            problems.append(f'프레임 크기 불일치 (키 {min(heights)}~{max(heights)}px, 기준 {med}px) — 칸 배치가 흐트러졌을 가능성')
        if med < 24:
            problems.append(f'캐릭터가 너무 작음 (키 {med}px)')
    return sheet, problems, notes


def checker(size, cell=4):
    im = Image.new('RGBA', size, (60, 64, 80, 255))
    px = im.load()
    for y in range(size[1]):
        for x in range(size[0]):
            if ((x // cell) + (y // cell)) % 2:
                px[x, y] = (75, 80, 98, 255)
    return im


def write_catalog(path: str, batches: dict, sprites_dir: str) -> int:
    """등록된(파일이 있는) 생성 시트만 모아 TS 목록 파일을 다시 쓴다."""
    items = []
    for b in batches['batches']:
        for ch in b['characters']:
            if os.path.isfile(os.path.join(sprites_dir, f"{ch['key']}.png")):
                items.append(ch)
    lines = [
        '// 자동 생성 파일: scripts/nanobanana/process_batches.py --register 가 만든다. 직접 고치지 마세요.',
        '// 제미나이(Nano Banana)로 만든 완성형 캐릭터 시트 목록 (assets/visuals/sprites/<key>.png)',
        "import type { RpgSpriteCatalogItem } from '../services/rpgSpriteManifest';",
        '',
        'export const GENERATED_SPRITE_CATALOG: RpgSpriteCatalogItem[] = [',
    ]
    for ch in items:
        lines.append(
            f"    {{ key: '{ch['key']}', regionKey: '{ch['regionKey']}', gender: '{ch['gender']}', label: '{ch['label']}', tag: '{ch['tag']}' }},"
        )
    lines += ['];', '']
    with open(path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines))
    return len(items)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--lab', required=True)
    ap.add_argument('--batches', required=True)
    ap.add_argument('--register', action='store_true')
    ap.add_argument('--sprites')
    ap.add_argument('--catalog')
    args = ap.parse_args()
    with open(args.batches, encoding='utf-8') as f:
        batches = json.load(f)
    for d in ('processed', 'preview'):
        os.makedirs(os.path.join(args.lab, d), exist_ok=True)

    report = ['# 완성형 시트 처리 결과', '', '| 회차 | 위치 | 캐릭터 | 판정 |', '|---|---|---|---|']
    passed = []
    for batch in batches['batches']:
        src_path = os.path.join(args.lab, 'outputs', f"{batch['id']}.png")
        if not os.path.isfile(src_path):
            continue
        src = Image.open(src_path).convert('RGB')
        note = ''
        if abs(src.width / src.height - (CANVAS_W * 2) / (CANVAS_H * 2)) > 0.02:
            note = f' (비율 다름 {src.width}x{src.height})'
        keyed = key_background(src.resize((CANVAS_W * 2, CANVAS_H * 2), Image.BOX))
        remove_corner_watermark(keyed)
        sheets = []
        for i, ch in enumerate(batch['characters']):
            qx, qy = (i % 2) * CANVAS_W, (i // 2) * CANVAS_H
            quad = keyed.crop((qx, qy, qx + CANVAS_W, qy + CANVAS_H))
            sheet, problems, notes = build_sheet(quad)
            sheet.save(os.path.join(args.lab, 'processed', f"{ch['key']}.png"))
            sheets.append(sheet)
            pos = ['왼쪽 위', '오른쪽 위', '왼쪽 아래', '오른쪽 아래'][i]
            fixed = f" (자동 수리: {', '.join(notes)})" if notes else ''
            if problems:
                report.append(f"| {batch['id']} | {pos} | {ch['label']} | ❌ {', '.join(problems)}{note} |")
            else:
                report.append(f"| {batch['id']} | {pos} | {ch['label']} | ✅ 통과{fixed}{note} |")
                passed.append(ch)
        prev = Image.new('RGBA', (SHEET_W * 4 + 12, SHEET_H), (20, 20, 28, 255))
        for i, sh in enumerate(sheets):
            t = checker((SHEET_W, SHEET_H))
            t.alpha_composite(sh)
            prev.paste(t, (i * (SHEET_W + 4), 0))
        prev.resize((prev.width * 2, prev.height * 2), Image.NEAREST).save(os.path.join(args.lab, 'preview', f"{batch['id']}.png"))

    if args.register:
        if not args.sprites or not args.catalog:
            print('--register 에는 --sprites 와 --catalog 가 필요합니다.', file=sys.stderr)
            return 1
        for ch in passed:
            shutil.copyfile(os.path.join(args.lab, 'processed', f"{ch['key']}.png"), os.path.join(args.sprites, f"{ch['key']}.png"))
        total = write_catalog(args.catalog, batches, args.sprites)
        report += ['', f'게임 등록: 이번 {len(passed)}장 추가, 전체 생성 시트 {total}장']

    with open(os.path.join(args.lab, 'report.md'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(report))
    print(f'passed {len(passed)}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
