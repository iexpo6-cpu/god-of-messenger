"""성문 외곽 11종의 막힘·가림을 블렌더 뼈대(gate_all.py) 좌표에서 만들고, 칠한 그림을 게임에 넣는다.
사용: python gate_bl.py <칠한 그림 폴더> [이름 ...]   (src 에서 실행, 블렌더 불필요)
  그림: <폴더>/sky_<이름>_raw.png 가 있으면 1440x960 webp 로 넣는다.
  결과: occ/gate_<이름>.png · _depth.png, services/cityGateBlenderBlocks.ts, <폴더>/check_<이름>.png (겹쳐 보기)"""
import json
import math
import os
import shutil
import sys
import types

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
D = sys.argv[1]
ONLY = sys.argv[2:]
OUT = 'public/maps/city_gate'
W, H, CELL = 1440, 960, 15  # 막힘 한 칸 = 1/4 타일

for _n in ('bpy', 'mathutils'):
    sys.modules[_n] = types.ModuleType(_n)
sys.modules['mathutils'].Vector = tuple
sys.argv = ['x', '--', D]
ns = {'__file__': os.path.join(HERE, 'gate_all.py')}
_src = open(os.path.join(HERE, 'gate_all.py'), encoding='utf-8').read()
exec(_src[:_src.index('for _name in (sys.argv')], ns)

SOLIDS = []  # (바닥 점들, 밑 높이, 윗 높이, 옆면 색, 윗면 색)
_prism, _cone, _dome, _shard, _ring = ns['prism'], ns['cone'], ns['dome'], ns['shard'], ns['ring_pts']


def moved(pts):
    return [(u + ns['DX'], gy + ns['DY']) for u, gy in pts]


def prism(foot, z, z0=0, key='wall', top=None):
    SOLIDS.append((moved(foot), z0 * ns['ZS'], z * ns['ZS'], key, top or key))
    _prism(foot, z, z0, key, top)


def cone(cx, cy, r, z0, apex, key='roof', sides=12):
    SOLIDS.append((moved(_ring(cx, cy, r * .8, .55, 10)), z0 * ns['ZS'], apex * ns['ZS'], key, key))
    _cone(cx, cy, r, z0, apex, key, sides)


def dome(cx, cy, r, z0, key='roof', steps=5):
    if key == 'leaf':
        SOLIDS.append((moved(_ring(cx, cy, r * .6, .55, 10)), 0 if z0 < 45 else z0, z0 + r, key, key))
    _dome(cx, cy, r, z0, key, steps)


def shard(cx, cy, r, h, key='glow', z0=0):
    SOLIDS.append((moved(_ring(cx, cy, r, .55, 6)), z0 * ns['ZS'], (z0 + h) * ns['ZS'], key, key))
    _shard(cx, cy, r, h, key, z0)


ns.update(prism=prism, cone=cone, dome=dome, shard=shard)


def top_of(s):
    foot, _, z, _, _ = s
    return [(u, gy - z) for u, gy in foot]


def is_platform(s):
    return s[4] == 'road' and s[3] == 'rock' and s[2] > 30 and s[1] == 0


# 비행선 축대로 오르는 계단 (그림 좌표)
STAIRS = [(330, 420), (452, 420), (480, 505), (372, 530), (330, 505)]

# 석축에서 나무 선착장으로 내려가는 계단. 계단이 그려진 그림만 연다
DOCK_STAIRS = [(1076, 692), (1176, 624), (1246, 694), (1122, 760)]
OPEN = [STAIRS]


def dungeon_spot(blk, road, alpha):
    """던전 입구 건물(그림 좌표로 너비 132, 자리 위 110)이 길·물체·막힘을 덮지 않는 자리"""
    img = Image.new('L', (W, H), 0)
    g = ImageDraw.Draw(img)
    for pts, _ in road:
        g.polygon([(u, gy - z) for u, gy, z in pts], fill=255)
    for poly in OPEN:
        g.polygon(poly, fill=255)
    used = blk | (np.asarray(img) > 0) | (alpha > 0)
    best = None
    for x in np.arange(7.0, 12.01, .2):
        for y in np.arange(4.8, 9.61, .2):
            px, py = int(x * 60), int(y * 60)
            bad = used[py - 110:py + 16, px - 66:px + 67].mean()
            score = (round(float(bad), 2), (x - DUNGEON_WANT[0]) ** 2 + (y - DUNGEON_WANT[1]) ** 2)
            if best is None or score < best[0]:
                best = (score, [round(float(x), 2), round(float(y), 2)])
    return best[1], best[0][0]


def unstar(path):
    """제미나이 웹 그림 오른쪽 아래의 별 표시를 걷어낸다 (원본은 .star 로 남긴다)"""
    if os.path.exists(path + '.star'):
        return
    shutil.copy(path, path + '.star')
    k = np.asarray(Image.open(os.path.join(HERE, 'gemini_star.png')), float)[..., None] / 255
    n = k.shape[0] // 2
    im = Image.open(path).convert('RGB')
    w, h = im.size
    box = (w - 120 - n, h - 120 - n, w - 120 + n, h - 120 + n)
    a = np.asarray(im.crop(box), float)
    im.paste(Image.fromarray(np.clip((a - 255 * k) / (1 - k), 0, 255).round().astype('uint8')), box)
    im.save(path)


def blocked_image(faces):
    img = Image.new('L', (W, H), 0)
    g = ImageDraw.Draw(img)
    platforms = [s for s in SOLIDS if is_platform(s)]
    # 성벽 너머와 화면 가장자리
    g.polygon([(0, 0), (W, 0), (W, 100), (1128, 254), (1020, 246), (706, 232), (400, 90), (0, 60)], fill=255)
    g.rectangle((0, 0, W - 1, H - 1), outline=255, width=14)
    for pts, _ in faces['water']:
        g.polygon([(u, gy) for u, gy, _ in pts], fill=255)
    for s in platforms:
        g.polygon(s[0], fill=255)
        g.polygon(top_of(s), fill=255)
    # 걷는 바닥: 축대 윗면, 나무 선착장, 다리
    for s in platforms:
        g.polygon(top_of(s), fill=0)
        g.line(top_of(s) + top_of(s)[:1], fill=255, width=12)
    for s in SOLIDS:
        foot, z0, z, key, top = s
        if key == 'wood' and z0 == 0 and z <= 20 and len(foot) >= 4:
            g.polygon(top_of(s), fill=0)
    # 길은 축대 뒤 가장자리를 지나 올라간다
    for pts, key in faces['road']:
        g.polygon([(u, gy) for u, gy, _ in pts], fill=0)
    # 비행선 축대 앞 계단
    g.polygon([(318, 440), (420, 440), (476, 500), (382, 520), (318, 500)], fill=0)
    # 서 있는 것들: 밑자리만 막는다. 머리 위(상인방·지붕·팔)는 지나다닌다
    for s in SOLIDS:
        foot, z0, z, key, top = s
        if is_platform(s) or z0 > 60 or z - z0 < 12 or (key == 'wood' and z <= 20) or key == 'road':
            continue
        poly = [(u, gy - z0) for u, gy in foot]
        g.polygon(poly, fill=255, outline=255, width=1)
    # 울타리 가로대
    for pts, key in faces['rail']:
        a, b = pts[0], pts[1]
        g.line([(a[0], a[1]), (b[0], b[1])], fill=255, width=14)
    # 계단은 맨 마지막에 통째로 연다 (축대 가장자리 띠나 다른 물체가 입구를 가로막지 않게)
    for poly in OPEN:
        g.polygon(poly, fill=0)
    return np.asarray(img) > 0


def rects(grid):
    """막힌 칸을 사각형으로 합친다. 단위는 24x16 타일"""
    out, used = [], np.zeros_like(grid)
    rows, cols = grid.shape
    for y in range(rows):
        for x in range(cols):
            if not grid[y, x] or used[y, x]:
                continue
            x1 = x
            while x1 < cols and grid[y, x1] and not used[y, x1]:
                x1 += 1
            y1 = y + 1
            while y1 < rows and grid[y1, x:x1].all() and not used[y1, x:x1].any():
                y1 += 1
            used[y:y1, x:x1] = True
            out.append((x / 4, y / 4, x1 / 4, y1 / 4))
    return out


def occlusion():
    depth = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    g = ImageDraw.Draw(depth)
    flat_platform = [set((round(u), round(gy)) for u, gy in s[0]) for s in SOLIDS if is_platform(s)]
    items = []
    for pts, _ in ns['FACES']:
        zs = [z for _, _, z in pts]
        if max(zs) <= 40 or min(zs) < 0:
            continue
        ground = {(round(u), round(gy)) for u, gy, _ in pts}
        if any(ground <= p for p in flat_platform) and max(zs) <= 60:
            continue
        base = max(gy for _, gy, _ in pts) - (min(zs) if min(zs) <= 60 else 0)
        items.append((base, sum(gy + z for _, gy, z in pts) / len(pts), pts))
    for base, _, pts in sorted(items, key=lambda i: i[1]):
        b = max(0, min(H - 1, int(base)))
        g.polygon([(u, gy - z) for u, gy, z in pts], fill=(b >> 8, b & 255, 0, 255))
    for poly in OPEN:
        g.polygon(poly, fill=(0, 0, 0, 0))  # 계단 위에서는 가려지지 않는다
    return depth


def reach(grid, start, goal, radius):
    """시작 자리에서 목표 자리의 radius(타일) 안까지 걸어갈 수 있는가"""
    cell = lambda p: (int(p[1] * 4), int(p[0] * 4))
    s = cell(start)
    seen, stack, best = {s}, [s], 99.0
    while stack:
        y, x = stack.pop()
        best = min(best, math.hypot((x + .5) / 4 - goal[0], (y + .5) / 4 - goal[1]))
        for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= ny < grid.shape[0] and 0 <= nx < grid.shape[1] and (ny, nx) not in seen and not grid[ny, nx]:
                seen.add((ny, nx))
                stack.append((ny, nx))
    return best <= radius, round(best, 1)


# 24x16 기준 자리 (illustratedAreaMaps.ts 와 같다)
SPAWN = [12.0, 5.4]
SPOTS = dict(city_gate=[14.35, 4.4], airship=[5.2, 5.2], ship=[18.2, 11.0], portal=[3.4, 13.4], overland=[11.8, 14.3], hunting=[20.2, 7.2])
DUNGEON_WANT = (10.0, 5.6)  # 성문 왼쪽 성벽 앞 흙바닥. 그림마다 아무것도 안 가리는 가장 가까운 자리를 고른다

ts_path = 'services/cityGateBlenderBlocks.ts'
json_path = os.path.join(HERE, 'gate_bl_blocks.json')
done = json.load(open(json_path, encoding='utf-8')) if os.path.exists(json_path) else {}
spot_path = os.path.join(HERE, 'gate_bl_dungeon.json')
DUNGEON = json.load(open(spot_path, encoding='utf-8')) if os.path.exists(spot_path) else {}

for name in ONLY or list(ns['STYLES']):
    ns['FACES'], SOLIDS[:] = [], []
    ns['P'] = ns['PALETTE'][name]
    OPEN[:] = [STAIRS] if name in ('europe', 'arid', 'africa') else [STAIRS, DOCK_STAIRS]
    ns['scene_of'](name)()
    by_color = {ns['P'][k]: k for k in ('water', 'road')}
    faces = dict(water=[], road=[], rail=[])
    for pts, color in ns['FACES']:
        key = by_color.get(color)
        flat_low = max(z for _, _, z in pts) <= 2
        if key and flat_low:
            faces[key].append((pts, key))
        if color == ns['P'].get('wood') and len(pts) == 4 and pts[0][2] == pts[1][2] and 10 <= pts[0][2] <= 26 and pts[2][2] - pts[1][2] == 4:
            faces['rail'].append((pts, 'rail'))
    blk = blocked_image(faces)
    grid = blk.reshape(H // CELL, CELL, W // CELL, CELL).mean(axis=(1, 3)) > .45
    depth = occlusion()
    spot, bad = dungeon_spot(blk, faces['road'], np.asarray(depth)[..., 3])
    DUNGEON[name] = spot
    print(name, 'dungeon', spot, 'covered', bad)
    # 시작 자리와 발밑 자리는 비워 둔다
    for x, y in [SPAWN] + list(SPOTS.values()) + [spot]:
        grid[max(0, int((y - .25) * 4)):int((y + .25) * 4) + 1, max(0, int((x - .25) * 4)):int((x + .25) * 4) + 1] = False
    done[name] = rects(grid)
    far = []
    for spot, p in list(SPOTS.items()) + [('dungeon', DUNGEON[name])]:
        ok, d = reach(grid, SPAWN, p, 1.5)
        if not ok:
            far.append(f'{spot}({d})')
    depth.save(f'{OUT}/occ/gate_{name}_depth.png', optimize=True)
    a = np.asarray(depth)[..., 3]
    Image.fromarray(np.dstack([np.full((H, W, 3), 255, 'uint8'), a]), 'RGBA').save(f'{OUT}/occ/gate_{name}.png', optimize=True)
    raw = f'{D}/sky_{name}_raw.png'
    art = f'{OUT}/gate_{name}.webp'
    if os.path.exists(raw):
        unstar(raw)
        Image.open(raw).convert('RGB').resize((W, H), Image.LANCZOS).save(art, quality=90, method=6)
    look = Image.open(art).convert('RGB').resize((W, H))
    tint = Image.new('RGB', (W, H), (255, 0, 0))
    mask = np.kron(grid, np.ones((CELL, CELL))).astype('uint8') * 90
    look = Image.composite(tint, look, Image.fromarray(mask))
    look = Image.composite(Image.new('RGB', (W, H), (0, 220, 255)), look, Image.fromarray((a > 0).astype('uint8') * 70))
    look.save(f'{D}/check_{name}.png')
    print(name, 'rects', len(done[name]), 'art', os.path.exists(raw), 'far', ' '.join(far) or '-')

json.dump(done, open(json_path, 'w', encoding='utf-8'), separators=(',', ':'))
json.dump(DUNGEON, open(spot_path, 'w', encoding='utf-8'), separators=(',', ':'))
with open(ts_path, 'w', encoding='utf-8', newline='\n') as f:
    f.write("// 자동 생성: scripts/blend_city/gate_bl.py — 블렌더 뼈대 좌표에서 뽑은 성문 외곽 막힘 (24x16 타일, 1/4칸 단위)\n")
    f.write("import { AreaRect } from './illustratedAreaMaps';\n\n")
    f.write('const R = (x0: number, y0: number, x1: number, y1: number): AreaRect => ({ x0, y0, x1, y1 });\n\n')
    f.write('export const CITY_GATE_BLENDER_BLOCKS: Readonly<Record<string, AreaRect[]>> = {\n')
    for name, rs in done.items():
        f.write(f"    {name}: [{', '.join('R(%g, %g, %g, %g)' % tuple(r) for r in rs)}],\n")
    f.write('};\n')
    f.write('\n/** 던전 입구 자리: 그림마다 길과 물체를 덮지 않는 곳 */\n')
    f.write('export const CITY_GATE_BLENDER_DUNGEON: Readonly<Record<string, [number, number]>> = {\n')
    for name, (x, y) in DUNGEON.items():
        f.write(f'    {name}: [{x:g}, {y:g}],\n')
    f.write('};\n')
