"""학교 뼈대: 광장 1 · 교정 1 (초급·중급·고급 공용) · 강의실 4 (복도·무예·비전·신성).
사용: blender -b --factory-startup -P school3d.py -- <출력 폴더> [이름 ...]

건물과 가구의 밑자리는 illustratedSchoolMaps.ts 의 막힘 칸과 같게 두어 게임 좌표를 그대로 쓴다.
좌표: (u, gy, z). 게임 그림에서는 (u, gy - z) 에 보인다."""
import math
import os
import sys

_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sky_gate.py'), encoding='utf-8').read()
exec(_src.split('def common():')[0])
import contextlib

exec(_src[_src.index('def render(name, build):'):_src.index('for key, fn in')])

# 맵을 가로·세로 K배로 넓힌다. 건물·가구·나무의 크기는 그대로 두고 사이 간격과 길·바닥만 늘어난다.
# 게임에 넣을 때 칸 수는 K배, 물체의 막힘 칸은 크기를 두고 자리만 K배 옮긴다
K = 1.3
S0 = 60  # 1칸의 그림 px


@contextlib.contextmanager
def at(x, y):
    """(x, y)칸에 있던 물체를 크기 그대로 넓어진 맵의 같은 자리로 옮겨 그린다"""
    global DX, DY, S
    old = DX, DY, S
    DX, DY, S = x * S0 * (K - 1), y * S0 * (K - 1), S0
    try:
        yield
    finally:
        DX, DY, S = old


@contextlib.contextmanager
def stretched():
    """길·바닥·벽처럼 맵과 함께 늘어나는 것"""
    global S
    old, S = S, S0 * K
    try:
        yield
    finally:
        S = old


def moved(x, y, ax, ay):
    """(ax, ay)에 묶인 물체와 함께 옮겨 간 점 (px)"""
    return (x + ax * (K - 1)) * S0, (y + ay * (K - 1)) * S0

OUTDOOR = dict(ground=(.46, .57, .31), road=(.80, .74, .60), rock=(.42, .39, .34), wall=(.90, .85, .72), roof=(.72, .30, .18),
               glow=(.98, .80, .34), sky=(.46, .57, .31), water=(.22, .58, .74), leaf=(.20, .44, .19), wood=(.45, .29, .16), stone=(.66, .64, .60))
INDOOR = dict(ground=(.55, .36, .20), road=(.70, .66, .58), rock=(.24, .21, .20), wall=(.88, .82, .68), roof=(.55, .20, .14),
              glow=(1, .76, .30), sky=(.08, .07, .07), water=(.26, .62, .70), leaf=(.22, .46, .22), wood=(.36, .21, .11), stone=(.62, .60, .56))

S = 60  # 1칸의 그림 px


def T(x0, y0, x1, y1):
    return x0 * S, y0 * S, x1 * S, y1 * S


def block(r, z, key='wood', z0=0, inset=0.0):
    """막힘 칸 하나를 밑자리로 하는 상자"""
    x0, y0, x1, y1 = r
    i = inset * S
    box(x0 + i, x1 - i, y1 - i, z, z0=z0, thick=(y1 - y0) - i * 2, key=key)


def gable(x0, x1, y0, y1, z, rise, key='roof'):
    """용마루가 가로인 맞배지붕"""
    mid = (y0 + y1) / 2
    face([(x0, y1, z), (x1, y1, z), (x1 - 18, mid, z + rise), (x0 + 18, mid, z + rise)], key)
    face([(x0 + 18, mid, z + rise), (x1 - 18, mid, z + rise), (x1, y0, z), (x0, y0, z)], key)
    for a, b in ((x0, x0 + 18), (x1, x1 - 18)):
        face([(a, y1, z), (b, mid, z + rise), (a, y0, z)], key)


def front_gable(cx, half, gy, z, rise, depth=70):
    """정면 박공 (현관 위 세모 지붕)"""
    face([(cx - half, gy, z), (cx + half, gy, z), (cx, gy, z + rise)], 'wall')
    for s in (-1, 1):
        face([(cx + s * (half + 14), gy + 6, z - 6), (cx, gy + 6, z + rise + 14), (cx, gy - depth, z + rise + 14), (cx + s * (half + 14), gy - depth, z - 6)], 'roof')


def windows(x0, x1, gy, z0, h=34, step=62, key='glow'):
    n = max(1, int((x1 - x0) // step))
    w = (x1 - x0) / n
    for i in range(n):
        u = x0 + w * (i + .5)
        face([(u - 13, gy + 2, z0), (u + 13, gy + 2, z0), (u + 13, gy + 2, z0 + h), (u, gy + 2, z0 + h + 12), (u - 13, gy + 2, z0 + h)], 'wood')
        face([(u - 9, gy + 3, z0 + 4), (u + 9, gy + 3, z0 + 4), (u + 9, gy + 3, z0 + h - 2), (u - 9, gy + 3, z0 + h - 2)], key)


def door(cx, gy, w=56, h=78):
    face([(cx - w / 2, gy + 3, 0), (cx + w / 2, gy + 3, 0), (cx + w / 2, gy + 3, h - 18), (cx, gy + 3, h), (cx - w / 2, gy + 3, h - 18)], 'wood')
    for i, dz in enumerate((8, 4)):  # 계단
        box(cx - w / 2 - 22 + i * 8, cx + w / 2 + 22 - i * 8, gy + 30 - i * 12, dz + i * 4, thick=14, key='stone')


def tower(cx, gy, r, h, cap=90, key='wall'):
    round_(cx, gy, r, h, sides=8, key=key)
    round_(cx, gy, r + 8, h + 12, z0=h, sides=8, key='stone')
    cone(cx, gy, r + 14, h + 12, h + 12 + cap, sides=8)
    face([(cx - 9, gy + r * .55 + 2, h - 52), (cx + 9, gy + r * .55 + 2, h - 52), (cx + 9, gy + r * .55 + 2, h - 22), (cx - 9, gy + r * .55 + 2, h - 22)], 'glow')


def house(r, floors=2, wall_h=None, rise=92, gables=(0.0,), chimney=True):
    """밑자리 r 에 서는 건물: 돌 기단, 벽, 창, 맞배지붕, 현관 박공"""
    x0, y0, x1, y1 = r
    cx = (x0 + x1) / 2
    front = y1 - 26
    depth = min((y1 - y0) * .55, 170)
    h = wall_h or 62 * floors + 14
    box(x0 + 8, x1 - 8, front + 8, 22, thick=depth + 16, key='stone')
    box(x0 + 18, x1 - 18, front, h, z0=22, thick=depth, key='wall')
    for f in range(floors):
        z = 34 + 62 * f
        box(x0 + 16, x1 - 16, front + 3, z + 52, z0=z + 46, thick=4, key='wood')
        windows(x0 + 34, x1 - 34, front, z, h=30)
    for u in (x0 + 18, x1 - 26):
        box(u, u + 8, front + 4, h, z0=22, thick=6, key='wood')
    gable(x0 + 4, x1 - 4, front - depth - 14, front + 16, h, rise)
    for k in gables:
        front_gable(cx + k * (x1 - x0), 48, front + 18, h - 4, 66)
    door(cx, front + 4)
    if chimney:
        box(x1 - 70, x1 - 46, front - depth / 2, h + rise + 34, z0=h, thick=20, key='stone')


def tree(u, gy, s=1.0):
    round_(u, gy, 9 * s, 52 * s, sides=6, key='wood')
    for dx, z, r in ((-24, 40, 32), (22, 48, 30), (0, 66, 38)):
        dome(u + dx * s, gy, r * s, z * s, key='leaf', steps=3)


def lamp(u, gy):
    round_(u, gy, 5, 74, sides=6, key='rock')
    shard(u, gy, 10, 24, z0=72)


def bench(r):
    x0, y0, x1, y1 = r
    box(x0, x1, y1, 16, thick=18, key='wood')
    box(x0, x1, y1 - 18, 34, z0=16, thick=6, key='wood')


def paving(p0, p1, w, z=.6):
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    n = math.hypot(dx, dy) or 1
    ox, oy = -dy / n * w / 2, dx / n * w / 2
    flat([(p0[0] + ox, p0[1] + oy), (p1[0] + ox, p1[1] + oy), (p1[0] - ox, p1[1] - oy), (p0[0] - ox, p0[1] - oy)], 'road', z)


def circle(cx, cy, r, key, z, depth=.62):
    flat(ring_pts(cx, cy, r, depth, 32), key, z)


def fountain(cx, cy, r):
    round_(cx, cy + 14, r, 24, key='stone', depth=.6)
    round_(cx, cy + 14, r - 14, 26, key='water', depth=.6)
    round_(cx, cy + 8, 14, 76, key='stone')
    round_(cx, cy + 8, 34, 84, z0=76, key='stone')
    shard(cx, cy + 8, 11, 44, z0=84, key='water')


def stone_wall(x0, x1, gy, z=44):
    box(x0, x1, gy, z, thick=26, key='stone')
    for u in range(int(x0) + 4, int(x1) - 14, 86):
        box(u, u + 20, gy + 4, z + 20, thick=34, key='stone')


def gate_arch(cx, gy, half):
    for s in (-1, 1):
        box(cx + s * half - 20, cx + s * half + 20, gy + 6, 100, thick=40, key='stone')
        cone(cx + s * half, gy - 14, 32, 100, 138, sides=4)
    halo(cx, gy - 8, 74, half - 4, 16, key='stone', a0=0, a1=math.pi)


def scatter_trees(items):
    for x, y, s in items:
        with at(x, y):
            tree(x * S0, y * S0, s)


def lamps(points):
    for x, y in points:
        with at(x, y):
            lamp(x * S0, y * S0)


def benches(rects):
    for x0, y0, x1, y1 in rects:
        with at((x0 + x1) / 2, y1):
            bench(T(x0, y0, x1, y1))


def plaza():
    face([(0, 0, 0), (W, 0, 0), (W, H, 0), (0, H, 0)], 'ground')
    hub = (14.0 * S0 * K, 12.8 * S0 * K)
    for end, w in ((moved(6.8, 9.6, 5.4, 9.2), 92), (moved(14, 8.4, 14.05, 8.0), 120), (moved(21.2, 10.2, 23.4, 9.7), 96),
                   ((14.1 * S0 * K, H), 120), ((0, 14.5 * S0 * K), 56), ((W, 14.8 * S0 * K), 56)):
        paving(end, hub, w, .5 + w / 1000)
    circle(*hub, 5.2 * S0 * K, 'road', 1.0)
    circle(*hub, 3.4 * S0 * K, 'stone', 1.2)
    circle(*hub, 3.0 * S0 * K, 'road', 1.4)
    with at(5.4, 9.2):  # 초급: 작은 학사
        house(T(1.9, 3.0, 8.9, 9.2), floors=1, wall_h=104, rise=104)
    with at(14.05, 8.0):  # 중급: 가운데 본관 + 시계탑
        house(T(10.6, 1.6, 17.5, 8.0), floors=2, rise=96, gables=(-.3, 0, .3), chimney=False)
        tower(14 * S, 5.0 * S, 36, 176, cap=76)
        halo(14 * S, 5.0 * S + 26, 142, 20, 5, key='glow')
    with at(23.4, 9.7):  # 고급: 첨탑이 선 큰 학관
        house(T(19.4, 3.0, 27.4, 9.7), floors=3, rise=104, gables=(-.22, .22), chimney=False)
        tower(19.9 * S, 9.2 * S, 40, 300, cap=130)
        tower(26.9 * S, 9.2 * S, 40, 300, cap=130)
        tower(23.4 * S, 5.2 * S, 40, 180, cap=90)
    with at(14.0, 12.8):
        fountain(14 * S, 12.6 * S, 66)
    benches(((10.8, 10.1, 12.2, 10.9), (15.8, 10.1, 16.9, 10.9), (9.2, 14.6, 10.4, 15.4), (17.6, 14.6, 18.8, 15.4)))
    lamps(((11.9, 9.6), (16.1, 9.6), (9.4, 12.6), (18.6, 12.6), (12.2, 15.6), (15.8, 15.6)))
    scatter_trees(((7.0, 14.9, 1.3), (21.0, 14.9, 1.3), (1.0, 2.0, 1.2), (.8, 16.2, 1.2), (27.2, 2.6, 1.2), (27.2, 16.0, 1.2), (24.8, 18.4, 1.0),
                   (9.6, 2.4, .9), (18.4, 2.2, .9), (1.4, 11.4, 1.0), (26.6, 11.6, 1.0), (3.4, 1.4, .9), (6.4, 1.2, .8),
                   (4.0, 12.0, 1.0), (24.0, 12.4, 1.0), (3.2, 16.0, .9), (10.0, 17.0, .8), (19.6, 16.6, .8), (12.2, 2.0, .8)))
    with stretched():
        for x0, x1, gy in ((0, 5.6, 19.9), (5.6, 8.0, 19.8), (8.0, 9.9, 19.3), (9.9, 12.9, 18.7), (15.3, 18.4, 18.7), (18.4, 22.0, 19.4), (22.0, 28, 19.9)):
            stone_wall(x0 * S, x1 * S, gy * S)
    with at(14.1, 18.4):
        gate_arch(14.1 * S, 18.4 * S, 100)


def campus():
    face([(0, 0, 0), (W, 0, 0), (W, H, 0), (0, H, 0)], 'ground')
    hub = (15.1 * S0 * K, 9.0 * S0 * K)
    # 건물 앞 문 자리: (문, 건물의 기준점)
    doors = dict(Office=((6.4, 8.0), (5.05, 7.5)), Classroom=((16.0, 6.6), (14.8, 6.3)), Library=((23.3, 7.6), (25.05, 7.2)),
                 Training=((6.1, 16.2), (4.55, 15.4)), Club=((15.0, 16.6), (14.85, 16.0)), Dormitory=((24.0, 16.6), (25.75, 15.9)))
    pts = {k: moved(*d, *a) for k, (d, a) in doors.items()}
    for k, p in pts.items():
        paving(p, hub, 76, .5 + len(k) / 1000)
    paving((15.1 * S0 * K, H), pts['Club'], 118, .7)
    paving(pts['Training'], pts['Club'], 64, .62)
    paving(pts['Club'], pts['Dormitory'], 64, .63)
    circle(*hub, 4.4 * S0 * K, 'road', 1.0)
    circle(*hub, 2.7 * S0 * K, 'ground', 1.2)
    circle(*hub, 1.9 * S0 * K, 'road', 1.4)
    with at(15.1, 9.0):
        fountain(15.1 * S, 9.0 * S, 62)
    with at(5.05, 7.5):  # 행정실: 시계탑
        house(T(1.8, 1.6, 8.3, 7.5), floors=2, rise=90)
        tower(2.8 * S, 6.9 * S, 34, 250, cap=92)
    with at(14.8, 6.3):  # 강의동: 종탑과 세 박공
        house(T(11.3, 0.4, 18.3, 6.3), floors=2, wall_h=132, rise=84, gables=(-.3, 0, .3), chimney=False)
        tower(14.8 * S, 3.4 * S, 28, 138, cap=50)
    with at(25.05, 7.2):  # 도서관: 둥근 지붕
        house(T(21.3, 1.6, 28.8, 7.2), floors=2, rise=70, gables=(0,), chimney=False)
        round_(25.05 * S, 4.6 * S, 80, 178, z0=130, key='wall', sides=12)
        dome(25.05 * S, 4.6 * S, 86, 178)
    with at(4.55, 15.4):  # 수련장: 낮은 도장과 앞마당 허수아비
        house(T(1.0, 9.4, 8.1, 14.6), floors=1, wall_h=96, rise=92)
        for u in (1.6, 2.7, 3.8):
            round_(u * S, 15.6 * S, 7, 52, sides=6, key='wood')
            box(u * S - 20, u * S + 20, 15.6 * S + 3, 44, z0=36, thick=6, key='wood')
            dome(u * S, 15.6 * S, 11, 52, key='road', steps=3)
    with at(14.85, 16.0):  # 동아리관: 두 박공과 깃발
        house(T(10.9, 10.9, 18.8, 15.8), floors=1, wall_h=100, rise=80, gables=(-.26, .26), chimney=True)
        for i, u in enumerate(range(int(11.4 * S), int(18.4 * S), 52)):
            face([(u, 15.8 * S, 118), (u + 22, 15.8 * S, 118), (u + 11, 15.8 * S, 92)], ('roof', 'glow', 'water')[i % 3])
    with at(25.75, 15.9):  # 기숙사: 긴 3층
        house(T(21.9, 9.9, 29.6, 15.9), floors=3, rise=78, gables=(-.28, .28))
    scatter_trees(((.6, 3.0, 1.1), (.8, 7.6, 1.1), (9.6, 2.0, .9), (19.8, 2.0, .9), (29.4, 8.6, 1.1), (9.6, 7.4, .8), (20.4, 7.4, .8),
                   (.7, 17.4, 1.2), (2.8, 18.0, 1.0), (27.6, 17.8, 1.2), (29.2, 18.6, 1.0),
                   (9.4, 16.8, .9), (20.6, 16.8, .9), (9.2, 11.6, .8), (20.6, 11.4, .8)))
    lamps(((11.6, 8.0), (18.6, 8.0), (11.6, 10.8), (18.6, 10.8), (13.4, 16.8), (16.8, 16.8)))
    benches(((12.0, 9.0, 13.2, 9.4), (17.0, 9.0, 18.2, 9.4)))
    with stretched():
        stone_wall(0, 13.9 * S, 19.4 * S)
        stone_wall(16.3 * S, 30 * S, 19.4 * S)
    with at(15.1, 19.0):
        gate_arch(15.1 * S, 19.0 * S, 94)

# ───────────────────────── 강의실 (18x13칸, 1칸 64px) ─────────────────────────

def planks(x0, x1, y0, y1, step=34, z=.5):
    y = y0
    i = 0
    while y < y1:
        flat([(x0, y), (x1, y), (x1, min(y1, y + step - 3)), (x0, min(y1, y + step - 3))], 'ground' if i % 3 else 'wood', z)
        y += step
        i += 1


def room_shell(back=4.4, side=1.4, windows_key='glow', exit_l=7.2, exit_r=10.8):
    with stretched():
        _shell(back, side, windows_key, exit_l, exit_r)


def _shell(back, side, windows_key, exit_l, exit_r):
    """바닥, 뒷벽(기둥·보·높은 창), 양옆 벽, 앞의 낮은 벽과 문"""
    face([(0, 0, 0), (W, 0, 0), (W, H, 0), (0, H, 0)], 'rock')
    face([(side * S, back * S, .2), (W - side * S, back * S, .2), (W - side * S, 11.3 * S, .2), (side * S, 11.3 * S, .2)], 'ground')
    planks(side * S + 6, W - side * S - 6, back * S + 8, 11.2 * S)
    global ZS
    wy = back * S - 16
    ZS = 1.3  # 넓어진 만큼 뒷벽도 높여 위쪽이 비지 않게
    box(side * S, W - side * S, wy, 214, thick=24, key='wall')
    box(side * S, W - side * S, wy + 6, 74, thick=6, key='wood')
    box(side * S, W - side * S, wy + 8, 222, z0=204, thick=14, key='wood')
    for u in range(int(side * S), int(W - side * S) + 1, int((W - 2 * side * S) / 6)):
        box(u - 10, u + 10, wy + 12, 222, thick=16, key='wood')
    ZS = 1.0
    for s, x in ((1, 0), (-1, W - side * S)):
        box(x, x + side * S, 11.3 * S, 96, thick=11.3 * S - wy + 24, key='wall')
        box(x, x + side * S, 11.3 * S + 2, 104, z0=96, thick=11.3 * S - wy + 24, key='roof')
        for y in (5.6, 7.6, 9.6):
            u = x + side * S / 2
            face([(u - 20, y * S + 30, 105), (u + 20, y * S + 30, 105), (u + 20, y * S - 40, 105), (u - 20, y * S - 40, 105)], windows_key)
    for x0, x1 in ((0, exit_l * S), (exit_r * S, W)):
        box(x0, x1, 12.4 * S, 46, thick=1.1 * S, key='stone')
    for x in (exit_l, exit_r):
        box(x * S - 14, x * S + 14, 12.4 * S, 96, thick=40, key='wood')
    flat([(exit_l * S, 11.1 * S), (exit_r * S, 11.1 * S), (exit_r * S, H), (exit_l * S, H)], 'road', .8)


def board(cx, gy, w=250, z0=92, h=92):
    face([(cx - w / 2 - 10, gy, z0 - 10), (cx + w / 2 + 10, gy, z0 - 10), (cx + w / 2 + 10, gy, z0 + h + 10), (cx - w / 2 - 10, gy, z0 + h + 10)], 'wood')
    face([(cx - w / 2, gy + 2, z0), (cx + w / 2, gy + 2, z0), (cx + w / 2, gy + 2, z0 + h), (cx - w / 2, gy + 2, z0 + h)], 'leaf')


def tall_window(u, gy, z0=92, h=88, key='glow'):
    face([(u - 30, gy, z0 - 8), (u + 30, gy, z0 - 8), (u + 30, gy, z0 + h), (u, gy, z0 + h + 34), (u - 30, gy, z0 + h)], 'wood')
    face([(u - 22, gy + 2, z0), (u + 22, gy + 2, z0), (u + 22, gy + 2, z0 + h - 4), (u, gy + 2, z0 + h + 22), (u - 22, gy + 2, z0 + h - 4)], key)
    box(u - 2, u + 2, gy + 4, z0 + h + 16, z0=z0, thick=2, key='wood')


def shelf(r, h=130, goods='glow'):
    """낮은 진열장: 윗면에 물건을 줄지어 놓아 위에서도 알아보게"""
    x0, y0, x1, y1 = r
    top = min(h, 64)
    block(r, top, 'wood', inset=.04)
    y, i = y1 - 18, 0
    while y > y0 + 14:
        for u in range(int(x0) + 16, int(x1) - 8, 26):
            kind = (goods, 'road', 'water', 'leaf')[(i + u // 26) % 4]
            shard(u, y, 8, 24, key=kind, z0=top)
        y -= 30
        i += 1

def desk(r, h=36, items=True):
    x0, y0, x1, y1 = r
    for u in (x0 + 8, x1 - 14):
        box(u, u + 6, y1 - 6, h - 8, thick=6, key='wood')
    box(x0 + 2, x1 - 2, y1 - 4, h, z0=h - 8, thick=(y1 - y0) * .6, key='wood')
    if items:
        box(x0 + 22, x0 + 56, y1 - 20, h + 5, z0=h, thick=20, key='road')
        shard(x1 - 24, y1 - 22, 6, 24, z0=h)
    box((x0 + x1) / 2 - 18, (x0 + x1) / 2 + 18, y1 + 26, 20, thick=18, key='wood')


def barrel(x, y, r=20, h=40):
    round_(x * S, y * S, r, h, key='wood', sides=10)
    round_(x * S, y * S, r + 2, h * .7, z0=h * .6, key='rock', sides=10)


def on(r, fn, *a, **kw):
    """막힘 칸 r 의 가구를 크기 그대로 옮겨 그린다"""
    with at((r[0] + r[2]) / 2 / S0, r[3] / S0):
        fn(r, *a, **kw)


def spot(points, fn):
    for x, y in points:
        with at(x, y):
            fn(x * S0, y * S0)


def dummy(u, gy):
    round_(u, gy, 9, 76, sides=6, key='wood')
    box(u - 26, u + 26, gy + 3, 58, z0=48, thick=6, key='wood')
    dome(u, gy, 14, 72, key='road', steps=3)


def cauldron(u, gy):
    dome(u, gy, 36, 6, key='rock', steps=3)
    round_(u, gy, 40, 42, z0=28, key='rock')
    round_(u, gy, 32, 44, z0=38, key='water')


def keg(r=20):
    return lambda u, gy: barrel(u / S, gy / S, r)


def martial():
    room_shell(back=4.4, side=1.4, exit_l=7.2, exit_r=10.8)
    wy = 4.4 * S0 - 2
    with at(9, 4.4):
        board(9 * S, wy)
    for x in (5.2, 12.8):  # 문파 깃발
        with at(x, 4.4):
            face([(x * S - 26, wy, 190), (x * S + 26, wy, 190), (x * S + 26, wy, 96), (x * S, wy, 70), (x * S - 26, wy, 96)], 'roof')
    for x in (2.8, 15.2):  # 벽에 건 창
        with at(x, 4.4):
            for i in range(5):
                box(x * S - 46 + i * 22, x * S - 40 + i * 22, wy + 4, 186, z0=40, thick=4, key='wood')
                cone(x * S - 43 + i * 22, wy + 4, 9, 186, 214, key='stone', sides=4)
    on(T(10.3, 4.2, 11.3, 5.0), block, 62, 'wood')  # 교탁
    for r in (T(1.6, 4.8, 3.2, 6.6), T(1.6, 7.0, 3.2, 8.6), T(14.9, 9.0, 16.4, 11.0)):
        on(r, shelf, 90, 'stone')
    for p in ((2.4, 9.6), (2.6, 10.8), (15.4, 4.9), (16.0, 6.0)):
        spot((p,), keg())
    spot(((3.9, 6.4), (3.9, 8.2), (14.1, 5.8), (14.2, 7.4), (14.1, 8.8)), dummy)
    for r in (T(3.4, 9.4, 4.9, 10.6), T(5.2, 9.4, 6.7, 10.6), T(12.7, 9.4, 13.8, 10.6)):
        on(r, desk, 30, items=False)
    with stretched():  # 대련장은 방과 함께 넓어진다
        ring = [(5.0 * S, 5.6 * S), (13.0 * S, 5.6 * S), (13.4 * S, 8.8 * S), (4.6 * S, 8.8 * S)]
        for a, b in zip(ring, ring[1:] + ring[:1]):
            paving(a, b, 8, 1.2)
        circle(9 * S, 7.2 * S, 1.3 * S, 'road', 1.3)
        circle(9 * S, 7.2 * S, 1.1 * S, 'ground', 1.4)


def arcane():
    room_shell(back=4.4, side=1.4, windows_key='water', exit_l=7.2, exit_r=10.8)
    wy = 4.4 * S0 - 2
    with at(9, 4.4):
        board(9 * S, wy, 230)
    for x in (3.0, 6.0):
        with at(x, 4.4):
            tall_window(x * S, wy, key='water')
    with at(13.55, 4.9):  # 벽난로
        box(12.2 * S, 14.9 * S, 4.9 * S, 110, thick=64, key='stone')
        face([(12.8 * S, 4.9 * S + 2, 6), (14.3 * S, 4.9 * S + 2, 6), (14.3 * S, 4.9 * S + 2, 66), (13.55 * S, 4.9 * S + 2, 88), (12.8 * S, 4.9 * S + 2, 66)], 'rock')
        shard(13.55 * S, 4.9 * S + 6, 26, 62, z0=6)
        box(12.7 * S, 14.4 * S, 4.6 * S, 262, z0=110, thick=44, key='stone')
    with stretched():
        flat([(6.4 * S, 4.4 * S), (11.6 * S, 4.4 * S), (11.6 * S, 6.0 * S), (6.4 * S, 6.0 * S)], 'stone', 1.0)
    with at(8, 5.4):  # 교탁
        box(7.6 * S, 8.3 * S, 5.4 * S, 58, thick=28, key='wood')
    on(T(9.0, 4.4, 10.8, 5.7), desk, 40)
    on(T(3.0, 4.4, 4.9, 5.4), shelf, 132)
    on(T(1.4, 8.0, 2.6, 10.0), shelf, 118)
    on(T(15.4, 8.0, 16.6, 10.0), shelf, 118)
    spot(((2.75, 6.8), (15.6, 6.6)), cauldron)
    for r in (T(4.3, 8.1, 6.4, 9.3), T(8.0, 8.1, 10.0, 9.3), T(11.7, 8.1, 13.8, 9.3)):
        on(r, desk)
    for x, y, rr in ((1.9, 10.6, 20), (3.0, 10.8, 16), (15.2, 10.6, 20), (16.4, 10.8, 18)):
        spot(((x, y),), keg(rr))
    with at(9, 7.0):  # 바닥의 마법진
        for rr, wid, key, z in ((190, 8, 'water', 1.5), (132, 6, 'glow', 1.6)):
            circle(9 * S, 7.0 * S, rr, key, z)
            circle(9 * S, 7.0 * S, rr - wid, 'wood', z + .05)


def divine():
    room_shell(back=4.4, side=1.4, exit_l=7.2, exit_r=10.8)
    wy = 4.4 * S0 - 2
    for x in (2.6, 3.7, 14.3, 15.4):
        with at(x, 4.4):
            tall_window(x * S, wy, z0=84, h=112)
    with at(9, 4.4):
        board(9 * S, wy, 210, 104, 84)
        halo(9 * S, wy + 4, 208, 62, 10)
        rays(9 * S, wy + 3, 208, 64, 96, 12)
    for x in (5.25, 12.75):  # 큰 돌기둥
        with at(x, 4.4):
            round_(x * S, 4.3 * S, 40, 16, key='stone')
            round_(x * S, 4.3 * S, 30, 226, z0=16, key='stone')
            round_(x * S, 4.3 * S, 40, 242, z0=226, key='stone')
    with at(8.9, 5.8):  # 2단 제단
        for i, (x0, x1, y1) in enumerate(((6.0, 11.8, 5.8), (6.4, 11.4, 5.5))):
            box(x0 * S, x1 * S, y1 * S, 14 * (i + 1), z0=14 * i, thick=(y1 - 4.2) * S, key='stone')
        box(8.5 * S, 9.7 * S, 5.2 * S, 86, z0=28, thick=30, key='wood')
        shard(9.1 * S, 5.0 * S, 10, 34, z0=86)
        for x in (6.9, 11.1):
            round_(x * S, 5.1 * S, 6, 82, z0=28, sides=6, key='glow')
            shard(x * S, 5.1 * S, 7, 22, z0=82)
    with stretched():  # 가운데 붉은 길
        flat([(7.6 * S, 5.8 * S), (10.4 * S, 5.8 * S), (10.4 * S, 11.1 * S), (7.6 * S, 11.1 * S)], 'roof', 1.2)
        flat([(7.9 * S, 5.8 * S), (10.1 * S, 5.8 * S), (10.1 * S, 11.1 * S), (7.9 * S, 11.1 * S)], 'road', 1.3)
    for x in (3.6, 14.25):
        with at(x, 5.6):
            round_(x * S, 5.6 * S, 26, 12, key='stone')
            round_(x * S, 5.6 * S, 10, 80, z0=12, key='stone')
            shard(x * S, 5.6 * S, 18, 46, z0=78)
    for y in (7.0, 8.6, 10.2):
        for x in (2.3, 15.7):
            on(T(x - .55, y - .7, x + .55, y), desk, 40, items=False)
    for r in (T(4.5, 8.8, 6.9, 10.3), T(11.1, 8.8, 13.4, 10.3)):
        on(r, desk, 34)
    for r in (T(4.5, 7.0, 6.9, 7.9), T(11.1, 7.0, 13.4, 7.9)):
        on(r, bench)


def hall():
    """강의실 복도 27x18칸: 위 3칸, 아래 좌·우, 가운데 현관 복도"""
    with stretched():
        hall_shell()
    wy = 1.8 * S0 + 3
    for x in (3.0, 5.2, 7.4, 19.6, 21.8, 24.0):
        with at(x, 1.8):
            tall_window(x * S, wy, z0=30, h=54)
    with at(13.5, 1.8):
        board(13.5 * S, wy + 1, 200, 34, 62)
    # 윗방: 왼쪽 연금, 가운데 교실, 오른쪽 온실
    on(T(1.3, 2.0, 2.4, 6.2), shelf, 92)
    spot(((4.4, 3.2), (6.6, 3.2)), cauldron)
    on(T(3.4, 4.6, 6.8, 5.8), desk, 34)
    for y in (3.9, 5.6):
        for x in (10.4, 12.6, 14.8):
            on(T(x, y - .9, x + 1.6, y), desk, 28)
    for x in (19.0, 21.2, 23.4):
        for y in (3.4, 5.4):
            with at(x + .65, y):
                box(x * S, (x + 1.3) * S, y * S, 26, thick=44, key='wood')
                for i in range(3):
                    dome((x + .25 + i * .4) * S, y * S - 20, 16, 26, key='leaf', steps=3)
    for x, y in ((4.4, 13.8), (6.8, 15.2)):  # 둥근 탁자
        with at(x, y):
            round_(x * S, y * S, 40, 32, z0=24, key='wood')
            shard(x * S, y * S, 9, 30, z0=32)
    on(T(1.3, 12.0, 2.4, 16.4), shelf, 80)
    on(T(24.6, 12.0, 25.7, 16.4), shelf, 80)
    for x in (19.2, 22.0):
        for y in (13.6, 15.8):
            on(T(x, y - .9, x + 1.8, y), desk, 28)
    for r in (T(9.6, 11.7, 11.4, 13.3), T(16.2, 12.0, 17.8, 15.0)):
        on(r, shelf, 70)
    for x, y in ((2.1, 8.0), (24.9, 8.0), (2.1, 10.6), (24.9, 10.6), (11.0, 16.4), (16.0, 16.4)):
        with at(x, y):
            round_(x * S, y * S, 16, 30, key='rock', sides=8)
            dome(x * S, y * S, 24, 26, key='leaf', steps=3)
    for r in (T(9.9, 10.3, 11.8, 10.9), T(15.5, 10.3, 17.4, 10.9), T(7.2, 10.3, 8.9, 10.9), T(18.1, 10.3, 19.8, 10.9)):
        on(r, bench)
    with at(13.5, 17.6):
        gate_arch(13.5 * S, 17.6 * S, 104)


def hall_shell():
    face([(0, 0, 0), (W, 0, 0), (W, H, 0), (0, H, 0)], 'rock')
    face([(1.2 * S, 1.6 * S, .2), (25.8 * S, 1.6 * S, .2), (25.8 * S, 17.2 * S, .2), (1.2 * S, 17.2 * S, .2)], 'ground')
    planks(1.3 * S, 25.7 * S, 1.8 * S, 7.2 * S, 30, .4)
    planks(1.3 * S, 8.8 * S, 11.2 * S, 17.0 * S, 30, .4)
    planks(18.0 * S, 25.7 * S, 11.2 * S, 17.0 * S, 30, .4)
    flat([(1.6 * S, 7.6 * S), (25.4 * S, 7.6 * S), (25.4 * S, 10.8 * S), (1.6 * S, 10.8 * S)], 'road', 1.0)
    flat([(12.2 * S, 10.8 * S), (14.8 * S, 10.8 * S), (14.8 * S, 18 * S), (12.2 * S, 18 * S)], 'road', 1.1)
    for x in (5.4, 13.5, 21.6):
        circle(x * S, 9.2 * S, 1.2 * S, 'stone', 1.3)
        circle(x * S, 9.2 * S, .9 * S, 'road', 1.4)
    # 바깥 벽
    box(1.0 * S, 26.0 * S, 1.8 * S, 120, thick=26, key='wall')
    box(1.0 * S, 26.0 * S, 1.9 * S, 130, z0=118, thick=30, key='wood')
    for x in (0.6, 25.8):
        box(x * S, (x + .6) * S, 17.6 * S, 70, thick=16 * S, key='roof')
    # 방 사이 벽과 문
    for x in (9.0, 18.0):
        box(x * S - 10, x * S + 10, 7.3 * S, 84, thick=5.6 * S, key='wall')
        box(x * S - 12, x * S + 12, 7.3 * S + 2, 92, z0=84, thick=5.6 * S, key='wood')
    for a, b in ((1.2, 3.9), (6.1, 9.0), (9.0, 12.4), (14.6, 18.0), (18.0, 20.9), (23.1, 25.8)):
        box(a * S, b * S, 7.4 * S, 54, thick=18, key='wall')
        box(a * S, b * S, 7.4 * S + 2, 62, z0=54, thick=22, key='roof')
    for a, b in ((1.2, 3.9), (6.1, 8.9), (17.9, 20.9), (23.1, 25.8)):
        box(a * S, b * S, 11.3 * S, 30, thick=18, key='wall')
        box(a * S, b * S, 11.3 * S + 2, 38, z0=30, thick=22, key='roof')
    for x in (8.9, 17.9):
        box(x * S - 10, x * S + 10, 17.2 * S, 54, thick=6.1 * S, key='wall')
    for x in (3.9, 6.1, 12.4, 14.6, 20.9, 23.1):
        box(x * S - 8, x * S + 8, 7.4 * S + 4, 100, thick=24, key='wood')
    for a, b in ((0.6, 12.2), (14.8, 26.4)):
        box(a * S, b * S, 17.8 * S, 34, thick=36, key='stone')


# 이름: (그리는 함수, 넓히기 전 가로, 세로, 1칸 px, 색)
SCENES = dict(
    plaza=(plaza, 1680, 1200, 60, OUTDOOR),
    campus=(campus, 1800, 1200, 60, OUTDOOR),
    classroom_hall=(hall, 1728, 1152, 64, INDOOR),
    classroom_martial=(martial, 1152, 832, 64, INDOOR),
    classroom_arcane=(arcane, 1152, 832, 64, INDOOR),
    classroom_divine=(divine, 1152, 832, 64, INDOOR),
)

for _name in (sys.argv[sys.argv.index('--') + 2:] or list(SCENES)):
    _fn, _w, _h, S, _pal = SCENES[_name]
    W, H, S0 = round(_w * K), round(_h * K), S
    PALETTE[_name] = _pal
    render(_name, _fn)
