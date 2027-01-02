"""신화 보스의 12칸 동작 원본(초록 배경, 가로 4 x 세로 3)을 게임용 띠로 바꾼다.

출력: public/assets/visuals/mythic_motion/hd/<코드>_<동작>.webp (600x500 칸 12개).
가운데 400x400 이 기존 4칸 띠의 한 칸과 같은 자리라서 화면에 같은 크기로 보이고, 좌우와 위 100px 는 날개·무기·이펙트 여유다.
칸 경계로 자르지 않고 그림 덩어리를 통째로 따내므로 검·이펙트가 잘리지 않는다.
인자: src 폴더, 작업 폴더(<보스 코드>/raw_<동작>.png). 보스 폴더에 replace.json {"동작": {"칸": 대신할 칸}} (0부터) 이 있으면 잘못 그려진 칸을 다른 칸으로 바꾼다.
grid.json {"동작": [가로, 세로]} 는 4x3 이 아닌 원본의 배열이다.
"""
import json
import os
import sys
from collections import deque

import numpy as np
from PIL import Image, ImageFilter

src, root = sys.argv[1:3]
VIS = os.path.join(src, 'public', 'assets', 'visuals', 'mythic_motion')
OUT = os.path.join(VIS, 'hd')
CW, CH, TOP = 600, 500, 100
COLS, ROWS = 4, 3
# 동작 -> (기존 띠, 줄). 스킬 줄은 b 띠에서 등장(0) 다음인데, 스킬이 5개 미만이면 각성 줄이 하나 끼어 있다
FIXED = {'idle': ('a', 0), 'walk': ('a', 1), 'attack': ('a', 2), 'hit': ('a', 4)}

def components(mask):
    h, w = mask.shape
    m = mask.tolist()
    seen = [[False] * w for _ in range(h)]
    out = []
    for y in range(h):
        for x in range(w):
            if not m[y][x] or seen[y][x]:
                continue
            seen[y][x] = True
            stack, pts = [(y, x)], []
            while stack:
                cy, cx = stack.pop()
                pts.append((cy, cx))
                for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                    if 0 <= ny < h and 0 <= nx < w and m[ny][nx] and not seen[ny][nx]:
                        seen[ny][nx] = True
                        stack.append((ny, nx))
            out.append(np.array(pts))
    return out


def body(alpha):
    """가는 무기·이펙트를 깎고 남은 몸통의 (위, 아래, 가로 중심)"""
    small = Image.fromarray(((alpha > 128) * 255).astype(np.uint8)).resize((alpha.shape[1] // 4, alpha.shape[0] // 4), Image.BOX)
    core = np.asarray(small.point(lambda v: 255 if v > 128 else 0).filter(ImageFilter.MinFilter(3))) > 0
    parts = components(core)
    if not parts:
        raise ValueError('no body')
    p = max(parts, key=len)
    return p[:, 0].min() * 4, (p[:, 0].max() + 1) * 4, float(np.median(p[:, 1])) * 4


def cut(path, COLS=COLS, ROWS=ROWS, central=False):
    rgb = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    bg = np.median(np.concatenate([rgb[:8].reshape(-1, 3), rgb[-8:].reshape(-1, 3)]), axis=0)
    high = tuple(bool(v > 150) for v in bg)
    if high not in ((False, True, False), (True, False, True), (False, False, True)):
        raise ValueError(f'background is not green/magenta/blue: {bg}')
    dist = np.sqrt(((rgb - bg) ** 2).sum(axis=2))
    alpha = np.clip((dist - 70) / 60, 0, 1) * 255
    alpha = np.asarray(Image.fromarray(alpha.astype(np.uint8)).filter(ImageFilter.MinFilter(3))).astype(np.float32)
    # 남은 배경 물 빼기. 초록은 몸에 초록이 없을 때만 고르므로 전체를, 마젠타·파랑은 가장자리만 누른다
    r, g, b = rgb[..., 0].copy(), rgb[..., 1].copy(), rgb[..., 2].copy()
    if high == (False, True, False):
        rgb[..., 1] = np.minimum(g, np.maximum(r, b) + 6)
    else:
        solid = Image.fromarray(((alpha > 200) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(9))
        edge = (alpha > 0) & (np.asarray(solid) == 0)
        if high == (True, False, True):
            over = np.maximum(0, np.minimum(r, b) - g - 6) * edge
            rgb[..., 0], rgb[..., 2] = r - over, b - over
        else:
            rgb[..., 2] = np.where(edge, np.minimum(b, np.maximum(r, g) + 6), b)
    rgba = np.dstack([rgb, alpha]).clip(0, 255).astype(np.uint8)
    H, W = alpha.shape
    f = max(1, round(W / 700))
    small = Image.fromarray(((alpha > 100) * 255).astype(np.uint8)).resize((W // f, H // f), Image.BOX).point(lambda v: 255 if v > 60 else 0)
    sw, sh = small.size
    # 칸마다 몸통(가장 큰 심지)에서 출발해 동시에 번진다. 큰 이펙트가 옆 칸 몸에 닿아도 중간에서 갈린다
    mask = np.asarray(small) > 0
    cell_of = lambda p: min(ROWS - 1, int(p[:, 0].mean() / sh * ROWS)) * COLS + min(COLS - 1, int(p[:, 1].mean() / sw * COLS)) + 1
    seeds = {}
    core = np.asarray(small.filter(ImageFilter.MinFilter(5))) > 0
    if central:  # 옆 칸과 붙어 심지가 하나로 합쳐진 원본: 칸 가운데 부분에서만 출발점을 찾는다
        for r in range(ROWS):
            for c in range(COLS):
                x0, x1 = int((c + 0.2) * sw / COLS), int((c + 0.8) * sw / COLS)
                y0, y1 = int((r + 0.2) * sh / ROWS), int((r + 0.8) * sh / ROWS)
                parts = components(core[y0:y1, x0:x1])
                if parts:
                    seeds[r * COLS + c + 1] = max(parts, key=len) + (y0, x0)
    else:
        for p in components(core):
            i = cell_of(p)
            if i not in seeds or len(p) > len(seeds[i]):
                seeds[i] = p
    label = np.zeros((sh, sw), np.int32)
    queue = deque()
    for i, p in seeds.items():
        label[p[:, 0], p[:, 1]] = i
        queue.extend((int(y), int(x)) for y, x in p)
    while queue:
        y, x = queue.popleft()
        for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= ny < sh and 0 <= nx < sw and mask[ny, nx] and not label[ny, nx]:
                label[ny, nx] = label[y, x]
                queue.append((ny, nx))
    # 몸에서 떨어져 있는 조각은 놓인 칸의 것이다
    for p in components(mask & (label == 0)):
        if len(p) >= 4:
            label[p[:, 0], p[:, 1]] = cell_of(p)
    grown = np.asarray(Image.fromarray(label.astype(np.uint8), 'L').filter(ImageFilter.MaxFilter(5)))
    label = np.where(label > 0, label, grown)
    full = np.asarray(Image.fromarray(label.astype(np.uint8), 'L').resize((W, H), Image.NEAREST))
    frames = []
    for i in range(COLS * ROWS):
        mask = (full == i + 1) & (alpha > 0)
        if mask.sum() < (W / COLS) * (H / ROWS) * 0.04:
            raise ValueError(f'empty cell {i + 1}')
        ys, xs = np.nonzero(mask)
        tile = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1].copy()
        tile[..., 3] = np.where(mask[ys.min():ys.max() + 1, xs.min():xs.max() + 1], tile[..., 3], 0)
        top, bottom, cx = body(np.where(mask, alpha, 0))
        frames.append(dict(img=Image.fromarray(tile, 'RGBA'), x=xs.min(), y=ys.min(), top=top, bottom=bottom, cx=cx,
                           cell_x=(i % COLS + 0.5) * W / COLS, row=i // COLS))
    return frames


def pack(code, work):
    rows_b = Image.open(os.path.join(VIS, f'{code}_b.webp')).width // 1600
    first_skill = 1 if rows_b >= 6 else 2  # 스킬 5개(임페리얼)만 6줄, 나머지는 3개 이하
    actions = dict(FIXED, **{f'cast{i}': ('b', first_skill + i) for i in range(rows_b - first_skill)})
    made = []
    for key, (sheet, row) in actions.items():
        raw = os.path.join(work, f'raw_{key}.png')
        if not os.path.exists(raw):
            continue
        try:
            one(code, work, key, sheet, row, raw)
            made.append(key)
        except ValueError as e:
            print(f'FAIL {code} {key}: {e}')
    print(code, 'made', made)


def one(code, work, key, sheet, row, raw):
    old = Image.open(os.path.join(VIS, f'{code}_{sheet}.webp')).convert('RGBA').crop((row * 1600, 0, row * 1600 + 400, 400))
    o_top, o_bottom, o_cx = body(np.asarray(old)[..., 3])
    grid = os.path.join(work, 'grid.json')  # {"동작": [가로, 세로]} : AI가 다른 배열로 그린 원본
    cols, rows = json.load(open(grid)).get(key, (COLS, ROWS)) if os.path.exists(grid) else (COLS, ROWS)
    try:
        frames = cut(raw, cols, rows)
    except ValueError as e:
        if not str(e).startswith('empty cell'):
            raise
        frames = cut(raw, cols, rows, central=True)
        print(f'{code} {key}: cells touched, split from cell centres')    # 생성기의 ✦ 표시가 마지막 칸에 얹히므로 바로 앞 칸으로 대신한다 (모든 동작이 처음 자세로 돌아오며 끝난다)
    frames[-1] = frames[-2]
    swap = os.path.join(work, 'replace.json')
    if os.path.exists(swap):
        for bad, good in json.load(open(swap)).get(key, {}).items():
            frames[int(bad)] = frames[good]
    first = frames[0]
    scale = (o_bottom - o_top) / (first['bottom'] - first['top'])
    base = {r: float(np.median([f['bottom'] for f in frames if f['row'] == r])) for r in {f['row'] for f in frames}}
    shift = (o_cx - 200) - (first['cx'] - first['cell_x']) * scale
    strip = Image.new('RGBA', (CW * len(frames), CH))
    clipped = 0
    # 검 끝 등이 발 아래로 넘치면 그 동작 전체를 같은 만큼 올린다
    over = max(o_bottom + (f['y'] - base[f['row']] + f['img'].height) * scale for f in frames) - (CH - TOP)
    lift = max(0, over)
    for i, f in enumerate(frames):
        im = f['img']
        w, h = max(1, round(im.width * scale)), max(1, round(im.height * scale))
        x = round(CW / 2 + shift + (f['x'] - f['cell_x']) * scale)
        y = round(TOP + o_bottom - lift + (f['y'] - base[f['row']]) * scale)
        if x < 0 or y < 0 or x + w > CW or y + h > CH:
            clipped += 1
        tile = Image.new('RGBA', (CW, CH))
        tile.paste(im.resize((w, h), Image.LANCZOS), (x, y))
        strip.paste(tile, (i * CW, 0))
    strip.save(os.path.join(OUT, f'{code}_{key}.webp'), quality=88, method=4)
    print(f'{code} {key}: scale {scale:.2f}, frames past the cell {clipped}')


def write_list():
    have = {}
    for name in sorted(os.listdir(OUT)):
        code, key = name[:-5].rsplit('_', 1)
        have.setdefault(code, []).append(key)
    path = os.path.join(src, 'services', 'bossSheetList.ts')
    with open(path, encoding='utf-8', newline='') as fp:
        text = fp.read()
    nl = '\r\n' if '\r\n' in text else '\n'
    start = text.index('export const MYTHIC_HD')
    end = text.index('};', start) + 2
    body_ = ''.join(f"    '{c}': [{', '.join(repr(k) for k in ks)}],{nl}" for c, ks in have.items())
    text = text[:start] + 'export const MYTHIC_HD: Readonly<Record<string, readonly string[]>> = {' + nl + body_ + '};' + text[end:]
    with open(path, 'w', encoding='utf-8', newline='') as fp:
        fp.write(text)


def main():
    os.makedirs(OUT, exist_ok=True)
    for code in sys.argv[3:] or sorted(os.listdir(root)):
        pack(code, os.path.join(root, code))
    write_list()


if __name__ == '__main__':
    main()
