"""칠한 엘라 성소 그림을 게임에 넣는다.
사용: python install_ella.py <repo> <작업 폴더>
<작업 폴더>/paint/tin_ella.png 와 sky_ella_tin/base.png → public/maps/sacred/belt/, services/blendEllaData.ts.
그림이 아직 없으면 좌표 파일만 만든다. 좌표는 ella_in.py 의 배치와 같은 값이다."""
import json, math, os, sys
import numpy as np
from PIL import Image

R, W = sys.argv[1], sys.argv[2]
OUT = R + '/public/maps/sacred/belt'
L = json.load(open(R + '/scripts/blend_city/layout_ella.json', encoding='utf-8'))
K, TILE = L['scale'], 48
CX, CY, PX, PY, PR = 1046, 400, 1046, 848, 232
cell = lambda v: round(v * K / TILE, 2)

def erase_star(im):
    """오른쪽 길에 남은 제미나이 별 표시를 같은 높이의 왼쪽 무늬로 덮는다."""
    x0, y0, x1, y1 = 3098, 1204, 3238, 1346
    a = np.asarray(im, float)
    pad = 16
    ring = np.ones((y1 - y0 + 2 * pad, x1 - x0 + 2 * pad), bool)
    ring[pad:-pad, pad:-pad] = False
    cut = lambda dx: a[y0 - pad:y1 + pad, x0 - pad - dx:x1 + pad - dx]
    dx = min(range(150, 420), key=lambda d: np.abs(cut(d) - cut(0))[ring].mean())
    yy, xx = np.mgrid[y0:y1, x0:x1]
    edge = np.minimum.reduce([xx - x0, x1 - 1 - xx, yy - y0, y1 - 1 - yy])
    m = Image.fromarray((np.clip(edge / 6, 0, 1) * 255).astype('uint8'))
    im.paste(im.crop((x0 - dx, y0, x1 - dx, y1)), (x0, y0), m)


painted = f'{W}/paint/tin_ella.png'
if os.path.exists(painted):
    im = Image.open(painted).convert('RGB')
    erase_star(im)
    im.save(f'{OUT}/ella_sanctum.webp', quality=86, method=6)
    size = (L['out'][0] // 2, L['out'][1] // 2)
    a = np.asarray(Image.open(f'{W}/sky_ella_tin/base.png').convert('RGB').resize(size, Image.NEAREST)).astype(int)
    v = np.where(a[..., 2] > 127, np.round(((a[..., 0] << 8) | a[..., 1]) * K).astype(int), 0)
    Image.fromarray(np.dstack([v >> 8, v & 255, np.zeros_like(v)]).astype('uint8')).save(f'{OUT}/base_ella.png', optimize=True)
    print('art installed')

B = []  # 게임 px 가 아닌 배치 px 사각형 [x0, y0, x1, y1]


def around(x, y, rx, ry):
    B.append((x - rx, y - ry, x + rx, y + ry))


def rows(inside, x0, y0, x1, y1, step=16):
    """모양 안쪽을 가로 띠로 나눠 막는다."""
    for y in range(int(y0), int(y1), step):
        run = None
        for x in range(int(x0), int(x1) + 5, 4):
            hit = x <= x1 and inside(x, y + step / 2)
            if hit and run is None:
                run = x
            if not hit and run is not None:
                B.append((run, y, x - 4, y + step))
                run = None


# 제단 기단(타원)과 정면 대계단
rows(lambda x, y: ((x - CX) / 330) ** 2 + ((y - CY) / 192) ** 2 <= 1, CX - 330, CY - 192, CX + 330, CY + 192)
B.append((CX - 130 - 7 * 13, CY + 130, CX + 130 + 7 * 13, CY + 147 + 7 * 16))
for s in (-1, 1):
    around(CX + s * 375, CY - 20, 72, 40)  # 쌍탑
    around(CX + s * 196, CY + 180, 18, 14)  # 계단 옆 화톳불
    around(CX + s * 259, CY + 270, 18, 14)
    for k in range(7):  # 회랑 기둥
        a = math.radians(192 + k * 7.6)
        around(CX + s * math.cos(a) * 800, 660 + math.sin(a) * 440, 22, 16)
    around(PX + s * 120, 1086, 24, 16)  # 입구 기둥
for ax in (300, 1792):  # 해의 문 · 달의 문
    for s in (-1, 1):
        around(ax + s * 76, 950, 22, 16)
for x in (180, 1912):  # 폭포 못
    around(x, 140, 100, 70)
for x, y in ((470, 720), (470, 912), (170, 720), (170, 912), (820, 1090)):
    around(x, y, 14, 10); around(2 * CX - x, y, 14, 10)
for deg in (48, 132, 228, 312):
    a = math.radians(deg)
    around(PX + math.cos(a) * (PR + 24), PY + math.sin(a) * (PR + 24), 14, 10)
for x, y in ((120, 330), (250, 470), (110, 600), (390, 610), (500, 1040), (690, 1070),
             (1972, 330), (1842, 470), (1982, 600), (1702, 610), (1592, 1040), (1402, 1070)):
    around(x, y, 20, 14)


def pool(x, y):
    r = math.hypot(x - PX, y - PY)
    d = math.degrees(math.atan2(y - PY, x - PX)) % 360
    return PR + 46 <= r <= PR + 170 and any(a <= d <= b for a, b in ((128, 170), (190, 232), (308, 350), (10, 52)))


rows(pool, PX - PR - 170, PY - PR - 170, PX + PR + 170, PY + PR + 170)

# 색칠하면서 커진 물 (완성 그림 좌표로 잰 것 → 배치 좌표)
WATER = [
    [(652, 896), (941, 798), (1127, 876), (1324, 1010), (1334, 1093), (1199, 1215), (662, 1215), (641, 1010)],
    [(1975, 1010), (2140, 834), (2327, 809), (2596, 907), (2616, 1215), (2047, 1215), (1965, 1093)],
    [(1127, 1312), (1375, 1480), (1220, 1560)],
    [(1892, 1476), (2058, 1320), (2130, 1330), (2100, 1486)],
]


def in_poly(x, y, poly):
    hit = False
    for (xi, yi), (xj, yj) in zip(poly, poly[1:] + poly[:1]):
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            hit = not hit
    return hit


for poly in WATER:
    S = L['out'][0] / L['w']  # 그림 px / 배치 px
    q = [(x / S, (y / S - L['rise']) / .6) for x, y in poly]
    xs, ys = [p[0] for p in q], [p[1] for p in q]
    rows(lambda x, y: in_poly(x, y, q), min(xs), min(ys), max(xs), max(ys))

FLOOR = [(46, 190), (190, 120), (L['w'] - 190, 120), (L['w'] - 46, 190), (L['w'] - 46, 1100), (46, 1100)]
SPAWN = (CX, 1050)
DOOR = (CX, CY + 345)
NPC = dict(
    ella_priest_1=(1180, 700), ella_priest_2=(912, 700), ella_priest_3=(1160, 790),
    ella_guard_1=(975, 1080), ella_guard_2=(1117, 1080),
    ella_guard_3=(300, 1010), ella_guard_4=(1792, 1010),
    ella_pilgrim_1=(640, 800), ella_pilgrim_2=(1450, 800),
    ella_pilgrim_3=(880, 990), ella_pilgrim_4=(1212, 990), ella_pilgrim_5=(CX, 800))

blocked = lambda x, y: any(x0 <= x <= x1 and y0 <= y <= y1 for x0, y0, x1, y1 in B)
for name, p in dict(NPC, spawn=SPAWN, door=DOOR).items():
    if blocked(*p):
        print('BLOCKED SPOT', name, p)

# 처음 자리에서 모든 인물·문까지 걸어갈 수 있는지
from collections import deque
G = 12
seen = {(SPAWN[0] // G, SPAWN[1] // G)}
q = deque(seen)
while q:
    i, j = q.popleft()
    for n in ((i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)):
        x, y = n[0] * G, n[1] * G
        if n not in seen and 46 <= x <= L['w'] - 46 and 120 <= y <= 1100 and not blocked(x, y):
            seen.add(n)
            q.append(n)
for name, p in dict(NPC, door=DOOR).items():
    if not any((p[0] // G + a, p[1] // G + b) in seen for a in (-2, -1, 0, 1, 2) for b in (-2, -1, 0, 1, 2)):
        print('UNREACHABLE', name, p)

arr = lambda v: json.dumps(v, separators=(', ', ': '))
tile = lambda p: [round(cell(p[0]) - .5, 2), round(cell(p[1]) - .5, 2)]
ts = """// 자동 생성 파일 (scripts/blend_city/install_ella.py). 신의 거처(엘라 성소)의 벨트스크롤 그림 정의.
// 좌표는 칸(48px).

export const BLEND_ELLA = {
    cols: %s, rows: %s,
    rise: %d,
    zoom: 1.1,
    floor: %s as [number, number][],
    /** [x0, y0, x1, y1] */
    blocks: %s,
    /** 각성의 제단: 이름표 영역과 문 앞 자리 */
    altar: %s,
    spawn: %s as [number, number],
    fountain: %s as [number, number, number],
    npc: %s as Record<string, [number, number]>
};
""" % (cell(L['w']), cell(L['h']), round(L['rise'] * K),
       arr([[cell(x), cell(y)] for x, y in FLOOR]),
       arr([[cell(v) for v in r] for r in B]),
       arr(dict(tx=cell(CX - 250), ty=cell(330), w=cell(500), h=cell(310), doorTx=tile(DOOR)[0], doorTy=tile(DOOR)[1])),
       arr(tile(SPAWN)), arr([cell(PX), cell(PY), cell(86)]), arr({k: tile(v) for k, v in NPC.items()}))
open(R + '/services/blendEllaData.ts', 'w', encoding='utf-8', newline='\n').write(ts)
print('data written, blocks', len(B))
