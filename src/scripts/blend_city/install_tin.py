"""칠한 신전 안뜰 그림(paint/tin_<주제>.png)을 게임에 넣는다.
사용: python install_tin.py <repo> <작업 폴더> <주제> [<주제> ...]
public/maps/sacred/belt/ 에 그림·깊이 지도를 넣고 services/blendSacredData.ts 를 다시 만든다."""
import json, os, sys, glob
import numpy as np
from PIL import Image

R, W = sys.argv[1], sys.argv[2]
OUT = R + '/public/maps/sacred/belt'
os.makedirs(OUT, exist_ok=True)
L = json.load(open(W + '/layout_tin.json', encoding='utf-8'))
K, TILE = L['scale'], 48

def art_name(t):
    if not t.startswith('mg_'):
        return 'temple_shingye' if t == 'abode' else 'temple_shingye_' + t
    return 'domain_magye' if t == 'mg_magye' else 'domain_magye_' + t[3:]


def base_name(t):
    return 'shingye' if t == 'abode' else t


for t in sys.argv[3:]:
    Image.open(f'{W}/paint/tin_{t}.png').convert('RGB').save(f'{OUT}/{art_name(t)}.webp', quality=86, method=6)
    size = (L['out'][0] // 2, L['out'][1] // 2)
    a = np.asarray(Image.open(f'{W}/sky_{t}_tin/base.png').convert('RGB').resize(size, Image.NEAREST)).astype(int)
    v = np.where(a[..., 2] > 127, np.round(((a[..., 0] << 8) | a[..., 1]) * K).astype(int), 0)
    Image.fromarray(np.dstack([v >> 8, v & 255, np.zeros_like(v)]).astype('uint8')).save(f'{OUT}/base_{base_name(t)}.png', optimize=True)
    print('art', t)

cell = lambda v: round(v * K / TILE, 2)
H = {h['id']: h for h in L['houses']}
BLOCKS = []


def block(x0, y0, x1, y1):
    BLOCKS.append([cell(x0), cell(y0), cell(x1), cell(y1)])


def around(x, y, rx, ry):
    block(x - rx, y - ry, x + rx, y + ry)


def props():
    """신전 안뜰의 장식 (temple_in.py)"""
    # 건물 (temple_in.py 가 세우는 자리와 같다)
    h = H['grand_altar']
    for s in (-1, 1):
        around(h['x'] + s * (h['w'] / 2 + 34), h['front'] - 10, 14, 12)  # 오벨리스크
        block(h['x'] + s * 100 - 22, h['front'], h['x'] + s * 100 + 22, h['front'] + 44)  # 계단 옆
        around(h['x'] + s * 210, 452, 34, 26)  # 사자 동상
    h = H['guardian_sanctum']
    for s in (-1, 1):
        around(h['x'] + s * (h['w'] / 2 + 6), h['front'] + 40, 36, 24)  # 신수 석상
    h = H['knight_barracks']
    for s in (-1, 1):
        around(h['x'] + s * (h['w'] / 2 + 42), h['front'] + 20, 26, 10)  # 창 거치대
    h = H['reception_hall']
    for s in (-1, 1):
        around(h['x'] + s * 48, h['front'] + 30, 13, 10)
    h = H['divine_forge']
    around(h['x'] + h['w'] * .26, h['front'] + 20, 32, 12)  # 모루
    around(h['x'] - h['w'] * .42 + 13, h['front'] + 16, 28, 12)  # 통
    for s in (-1, 1):
        around(L['gate'][0] + s * 92, L['rampart'][0] - 34, 22, 16)  # 문 기둥


def domain_props():
    """마계 영지의 장식 (magye_in.py)"""
    for s in (-1, 1):
        around(H['grand_altar']['x'] + s * 210, 452, 34, 28)  # 마수 석상
        h = H['guardian_sanctum']
        around(h['x'] + s * (h['w'] / 2 + 14), h['front'] + 40, 32, 26)  # 우리 옆 석상
        h = H['knight_barracks']
        around(h['x'] + s * (h['w'] / 2 + 44), h['front'] + 21, 26, 10)  # 창 거치대
        h = H['reception_hall']
        for dx in (132, 176):
            around(h['x'] + s * dx, h['front'] - h['d'] / 2 + 16, 22, 14)  # 곁 수정
        around(L['gate'][0] + s * 96, L['rampart'][0] - 34, 24, 18)  # 문 첨탑
    h = H['divine_forge']
    around(h['x'] + h['w'] * .28, h['front'] + 20, 32, 12)  # 모루


def inside(x, y, poly):
    hit = False
    for (xi, yi), (xj, yj) in zip(poly, poly[1:] + poly[:1]):
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            hit = not hit
    return hit


def blocks(extra):
    BLOCKS.clear()
    for h in L['houses']:
        block(h['x'] - h['w'] / 2 - 6, h['front'] - h['d'], h['x'] + h['w'] / 2 + 6, h['front'] + 4)
    extra()
    fx, fy = L['fountain']
    for dy, half in ((-84, 40), (-62, 72), (-36, 92), (-12, 100), (12, 100), (36, 92), (62, 72), (84, 40)):
        block(fx - half, fy + dy - 13, fx + half, fy + dy + 13)
    for poly in L['pools']:  # 못은 가로 띠로 나눠 막는다
        ys = [p[1] for p in poly]
        for y in range(int(min(ys)), int(max(ys)), 16):
            xs = [x for x in range(int(min(p[0] for p in poly)), int(max(p[0] for p in poly)) + 1, 4) if inside(x, y + 8, poly)]
            if xs:
                block(min(xs), y, max(xs), min(y + 16, max(ys)))
    for x, y in L['lamps']:
        around(x, y, 8, 8)
    for x, y, *_ in L['trees'] + L['blossoms']:
        around(x, y, 14, 10)
    return list(BLOCKS)


TEMPLE_BLOCKS, DOMAIN_BLOCKS = blocks(props), blocks(domain_props)
gx, ry = L['gate'][0], L['rampart'][0]
fx, fy = L['fountain']

FLOOR = [(190, 130), (L['w'] - 190, 130), (L['w'] - 46, 250), (L['w'] - 46, ry - 46), (46, ry - 46), (46, 250)]
ORDER = ['grand_altar', 'guardian_sanctum', 'knight_barracks', 'reception_hall', 'foreign_pavilion', 'divine_forge', 'elemental_shrine']
spots = []
for n, i in enumerate(ORDER):
    h = H[i]
    door_y = h['front'] + (96 if n == 0 else 40)
    spots.append(dict(tx=cell(h['x'] - h['w'] / 2), ty=cell(h['front'] - h['d']), w=cell(h['w']), h=cell(h['d'] + 4),
                      # 수호의 성소 정문은 앞의 접견전 지붕에 가려서, 지붕 옆 보이는 자리에 선다
                      doorTx=round(cell(h['x'] + (185 if n == 1 else 0)) - .5, 2), doorTy=round(cell(door_y) - .5, 2)))

found = lambda kind: sorted(os.path.basename(p)[len(kind) + 1:-5] for p in glob.glob(f'{OUT}/{kind}_*.webp'))
themes, domains = found('temple'), found('domain')
arr = lambda v: json.dumps(v, separators=(', ', ': '))
ts = """// 자동 생성 파일 (scripts/blend_city/install_tin.py). 블렌더 배치에 색을 입힌 신전 안뜰 (벨트스크롤 시점).
// 좌표는 칸(48px). 그림은 눕힌 화면 그대로라서 깊이 지도(base)와 함께 쓴다.

export const BLEND_SACRED = {
    cols: %s, rows: %s,
    /** 바닥 윗변보다 위로 솟은 높이 (월드 px) */
    rise: %d,
    zoom: 2.4,
    floor: %s as [number, number][],
    /** [x0, y0, x1, y1] */
    blocks: %s,
    domainBlocks: %s,
    /** 건물 순서: 대제단·수호·병영·접견·누각·대장간·정령 */
    spots: %s,
    spawn: %s as [number, number],
    fountain: %s as [number, number, number]
};

/** 그림이 있는 도시 문화권 키 */
export const BLEND_SACRED_TEMPLES: ReadonlySet<string> = new Set<string>(%s);
export const BLEND_SACRED_DOMAINS: ReadonlySet<string> = new Set<string>(%s);
""" % (cell(L['w']), cell(L['h']), round(L['rise'] * K), arr([[cell(x), cell(y)] for x, y in FLOOR]), arr(TEMPLE_BLOCKS), arr(DOMAIN_BLOCKS), arr(spots),
       arr([round(cell(gx) - .5, 2), round(cell(ry - 80) - .5, 2)]), arr([cell(fx), cell(fy), cell(86)]),
       arr(themes), arr(domains))
open(R + '/services/blendSacredData.ts', 'w', encoding='utf-8', newline='\n').write(ts)
print('installed', len(themes), 'temples', len(domains), 'domains, blocks', len(TEMPLE_BLOCKS), len(DOMAIN_BLOCKS))
