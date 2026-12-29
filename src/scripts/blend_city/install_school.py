"""칠한 학교 그림을 게임에 넣고, 막힘·가림을 블렌더 뼈대(school3d.py) 좌표에서 만든다. 블렌더는 필요 없다.
사용: python install_school.py <뼈대 폴더> [문화권 ...] [rooms]     (src 에서 실행)
  그림: <폴더>/paint/<이름>.png → public/maps/school/*.webp
  결과: public/maps/school/occ/*, services/schoolWideData.ts, <폴더>/paint/check_*.png (빨강 막힘, 하늘색 가림)"""
import json
import os
import sys
import types

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
D = sys.argv[1]
ASK = sys.argv[2:]
OUT = 'public/maps/school'
TS = 'services/schoolWideData.ts'

for _n in ('bpy', 'mathutils'):
    sys.modules[_n] = types.ModuleType(_n)
sys.modules['mathutils'].Vector = tuple
sys.argv = ['x', '--', D]
ns = {'__file__': os.path.join(HERE, 'school3d.py')}
_src = open(os.path.join(HERE, 'school3d.py'), encoding='utf-8').read()
exec(_src[:_src.index('for _name in (sys.argv')], ns)
K = ns['K']

SOLIDS = []  # (바닥 점들, 밑 높이, 윗 높이)
_prism = ns['prism']


def prism(foot, z, z0=0, key='wall', top=None):
    SOLIDS.append(([(u + ns['DX'], gy + ns['DY']) for u, gy in foot], z0 * ns['ZS'], z * ns['ZS']))
    _prism(foot, z, z0, key, top)


ns['prism'] = prism


def table_like(name, back):
    """책상·긴 의자는 상판이 얇아 위 규칙에 안 걸리므로 차지하는 자리를 통째로 막는다"""
    draw = ns[name]

    def solid(r, *a, **kw):
        x0, y0, x1, y1 = r
        dx, dy = ns['DX'], ns['DY']
        SOLIDS.append(([(x0 + dx, y1 - back + dy), (x1 + dx, y1 - back + dy), (x1 + dx, y1 + dy), (x0 + dx, y1 + dy)], 0, 30))
        draw(r, *a, **kw)

    ns[name] = solid


table_like('desk', 36)
table_like('bench', 24)


def scene(name):
    fn, w, h, s, pal = ns['SCENES'][name]
    ns['W'], ns['H'], ns['S'], ns['S0'] = round(w * K), round(h * K), s, s
    ns['DX'], ns['DY'], ns['ZS'] = 0, 0, 1.0
    ns['P'] = pal
    ns['FACES'], SOLIDS[:] = [], []
    fn()
    return ns['W'], ns['H'], s


# 건물·방 바깥처럼 뼈대의 물체만으로는 안 정해지는 막힘 (넓히기 전 칸 좌표 → K배)
def room_bounds(cols=18):
    return [(0, 0, cols, 4.4), (0, 4.4, 1.4, 13), (cols - 1.4, 4.4, cols, 13), (0, 11.1, 7.2, 13), (10.8, 11.1, cols, 13)]


BOUNDS = dict(
    plaza=[], campus=[],
    classroom_hall=[(0, 0, 27, 7.4), (0, 7.4, 1.6, 18), (25.4, 7.4, 27, 18), (0, 10.9, 8.9, 18), (17.9, 10.9, 27, 18),
                    (8.9, 16.9, 12.2, 18), (14.8, 16.9, 17.9, 18)],
    classroom_martial=room_bounds(), classroom_arcane=room_bounds(), classroom_divine=room_bounds())
# 걸어서 닿아야 하는 자리 (넓힌 뒤 칸): 시작 자리
START = dict(plaza=(21.0, 17.55 * K), campus=(22.0, 28.0), classroom_hall=(20.0, 15.8 * K),
             classroom_martial=(13.0, 10.8 * K), classroom_arcane=(13.0, 10.8 * K), classroom_divine=(13.0, 10.8 * K))


def geometry(name):
    """(막힘 사각형 px[x,y,w,h], 걷기 격자, 가림 깊이 그림)"""
    W, H, s = scene(name)
    cell = s / 4  # 1/4칸 (뼈대 그림 px)
    blk = Image.new('L', (W, H), 0)
    g = ImageDraw.Draw(blk)
    for foot, z0, z in SOLIDS:
        if z0 <= 45 and z - z0 >= 12 and z >= 20:
            g.polygon(foot, fill=255)
    for x0, y0, x1, y1 in BOUNDS[name]:
        g.rectangle((x0 * s * K, y0 * s * K, x1 * s * K - 1, y1 * s * K - 1), fill=255)
    cols, rows = int(np.ceil(W / cell)), int(np.ceil(H / cell))
    grid = np.asarray(blk.resize((cols, rows), Image.BOX), float) > 255 * .4
    rects, used = [], np.zeros_like(grid)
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
            rects.append([x * 10, y * 10, (x1 - x) * 10, (y1 - y) * 10])  # 게임 px (1칸 40, 1/4칸 10)

    depth = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(depth)
    indoor = name.startswith('classroom')
    side = 1.4 * s * K
    items = []
    for pts, _ in ns['FACES']:
        zs = [z for _, _, z in pts]
        if max(zs) <= 40 or min(zs) < 0:
            continue
        if indoor and (all(u <= side + 2 for u, _, _ in pts) or all(u >= W - side - 2 for u, _, _ in pts)):
            continue  # 옆벽은 사람 앞을 가리지 않는다
        base = max(gy for _, gy, _ in pts)
        items.append((sum(gy + z for _, gy, z in pts) / len(pts), base, pts))
    for _, base, pts in sorted(items, key=lambda i: i[0]):
        b = max(0, min(H - 1, int(base)))
        d.polygon([(u, gy - z) for u, gy, z in pts], fill=(b >> 8, b & 255, 0, 255))
    return rects, grid, depth


def reachable(grid):
    def walk(start):
        s = (int(start[1] * 4), int(start[0] * 4))
        seen, stack = {s}, [s]
        while stack:
            y, x = stack.pop()
            for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= ny < grid.shape[0] and 0 <= nx < grid.shape[1] and (ny, nx) not in seen and not grid[ny, nx]:
                    seen.add((ny, nx))
                    stack.append((ny, nx))
        return seen
    return walk


# 그림이 뼈대보다 크게 그려진 곳을 그 그림에만 더 막는다 (게임 px [x, y, w, h])
EXTRA = dict(europe_plaza=[[1130, 250, 120, 300]], southern_europe_plaza=[[30, 420, 160, 120]], east_asia_plaza=[[50, 420, 140, 120]], abyssalon_campus_elementary=[[680, 290, 70, 80], [1022, 290, 95, 80]], abyssalon_campus_middle=[[680, 290, 70, 80], [1022, 290, 95, 80], [1150, 290, 70, 80]])  # 고급 학관 왼쪽에 덧붙여 그려진 별채


def install(stem, clay_name, geo):
    rects, grid, depth = geo
    art = Image.open(f'{D}/paint/{stem.replace("in_", "", 1) if stem.startswith("in_") else stem}.png').convert('RGB')
    art.save(f'{OUT}/{stem}.webp', quality=86, method=6)
    depth.save(f'{OUT}/occ/{stem}_depth.png', optimize=True)
    a = np.asarray(depth)[..., 3]
    Image.fromarray(np.dstack([np.full(a.shape + (3,), 255, 'uint8'), a]), 'RGBA').save(f'{OUT}/occ/{stem}.png', optimize=True)
    look = art.resize(depth.size)
    look = Image.composite(Image.new('RGB', depth.size, (0, 220, 255)), look, Image.fromarray((a > 0).astype('uint8') * 60))
    mask = Image.fromarray((grid * 110).astype('uint8')).resize(depth.size, Image.NEAREST)
    Image.composite(Image.new('RGB', depth.size, (255, 0, 0)), look, mask).save(f'{D}/paint/check_{stem}.png')
    print('installed', stem, 'rects', len(rects))


prev = {}
if os.path.exists(TS):
    body = open(TS, encoding='utf-8').read()
    prev = json.loads(body[body.index('/*json*/') + 8:body.index('/*end*/')])
groups = set(prev.get('groups', []))
rooms = prev.get('rooms', False)
blocks = prev.get('blocks', {})

for c in ASK:
    if c == 'rooms':
        for r in ('hall', 'martial', 'arcane', 'divine'):
            geo = geometry(f'classroom_{r}')
            install(f'in_classroom_{r}', f'classroom_{r}', geo)
            blocks[f'in_classroom_{r}'] = geo[0]
        rooms = True
        continue
    for kind, stems in (('plaza', [f'{c}_plaza']), ('campus', [f'{c}_campus_{lv}' for lv in ('elementary', 'middle', 'high')])):
        if not all(os.path.exists(f'{D}/paint/{s}.png') for s in stems):
            raise SystemExit(f'not painted yet: {stems}')
        geo = geometry(kind)
        for s in stems:
            install(s, kind, geo)
        blocks[kind] = geo[0]
        for s in stems:
            if s in EXTRA:
                blocks[s] = geo[0] + EXTRA[s]
    groups.add(c)

data = dict(k=K, groups=sorted(groups), rooms=rooms, blocks=blocks)
with open(TS, 'w', encoding='utf-8', newline='\n') as f:
    f.write('// 자동 생성: scripts/blend_city/install_school.py — 넓힌 학교 그림의 배율·적용 문화권·막힘 (px, 1칸 40)\n')
    f.write('export const SCHOOL_WIDE: { k: number; groups: string[]; rooms: boolean; blocks: Record<string, number[][]> } =\n')
    f.write('/*json*/' + json.dumps(data, separators=(',', ':')) + '/*end*/;\n')
print('groups', data['groups'], 'rooms', rooms)
