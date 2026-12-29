"""학교 뼈대: 광장 1 · 교정 1 (초급·중급·고급 공용) · 강의실 4 (복도·무예·비전·신성).
사용: blender -b --factory-startup -P school3d.py -- <출력 폴더> [이름 ...]

건물과 가구의 밑자리는 illustratedSchoolMaps.ts 의 막힘 칸과 같게 두어 게임 좌표를 그대로 쓴다.
좌표: (u, gy, z). 게임 그림에서는 (u, gy - z) 에 보인다."""
import math
import os
import sys

_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sky_gate.py'), encoding='utf-8').read()
exec(_src.split('def common():')[0])
# 맵은 지금보다 K배 크게 쓴다 (인물·카메라는 그대로). 그림 해상도를 K배로 뽑고, 게임에 넣을 때 칸 좌표도 K배 한다
K = 1.3
exec(_src[_src.index('def render(name, build):'):_src.index('for key, fn in')]
     .replace('resolution_x, scene.render.resolution_y = W, H', 'resolution_x, scene.render.resolution_y = round(W * K), round(H * K)'))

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


def plaza():
    face([(0, 0, 0), (W, 0, 0), (W, H, 0), (0, H, 0)], 'ground')
    hub = (14.0 * S, 12.8 * S)
    for end, w in (((6.8 * S, 9.6 * S), 92), ((14 * S, 8.4 * S), 120), ((21.2 * S, 10.2 * S), 96), ((14.1 * S, 20 * S), 120), ((0, 14.5 * S), 56), ((28 * S, 14.8 * S), 56)):
        paving(end, hub, w, .5 + w / 1000)
    circle(*hub, 5.2 * S, 'road', 1.0)
    circle(*hub, 3.4 * S, 'stone', 1.2)
    circle(*hub, 3.0 * S, 'road', 1.4)
    # 초급: 작은 학사
    house(T(1.9, 3.0, 8.9, 9.2), floors=1, wall_h=104, rise=104)
    # 중급: 가운데 본관 + 시계탑
    house(T(10.6, 1.6, 17.5, 8.0), floors=2, rise=96, gables=(-.3, 0, .3), chimney=False)
    tower(14 * S, 5.0 * S, 36, 176, cap=76)
    halo(14 * S, 5.0 * S + 26, 142, 20, 5, key='glow')
    # 고급: 첨탑이 선 큰 학관
    house(T(19.4, 3.0, 27.4, 9.7), floors=3, rise=104, gables=(-.22, .22), chimney=False)
    tower(19.9 * S, 9.2 * S, 40, 300, cap=130)
    tower(26.9 * S, 9.2 * S, 40, 300, cap=130)
    tower(23.4 * S, 5.2 * S, 40, 180, cap=90)
    fountain(14 * S, 12.6 * S, 66)
    for r in (T(10.8, 10.1, 12.2, 10.9), T(15.8, 10.1, 16.9, 10.9), T(9.2, 14.6, 10.4, 15.4), T(17.6, 14.6, 18.8, 15.4)):
        bench(r)
    for u, gy in ((11.9, 9.6), (16.1, 9.6), (9.4, 12.6), (18.6, 12.6), (12.2, 15.6), (15.8, 15.6)):
        lamp(u * S, gy * S)
    for u, gy, s in ((7.0, 14.9, 1.3), (21.0, 14.9, 1.3), (1.0, 2.0, 1.2), (.8, 16.2, 1.2), (27.2, 2.6, 1.2), (27.2, 16.0, 1.2), (24.8, 18.4, 1.0),
                     (9.6, 2.4, .9), (18.4, 2.2, .9), (1.4, 11.4, 1.0), (26.6, 11.6, 1.0), (3.4, 1.4, .9), (6.4, 1.2, .8)):
        tree(u * S, gy * S, s)
    for x0, x1, gy in ((0, 5.6, 19.9), (5.6, 8.0, 19.8), (8.0, 9.9, 19.3), (9.9, 12.9, 18.7), (15.3, 18.4, 18.7), (18.4, 22.0, 19.4), (22.0, 28, 19.9)):
        stone_wall(x0 * S, x1 * S, gy * S)
    gate_arch(14.1 * S, 18.4 * S, 78)


def campus():
    face([(0, 0, 0), (W, 0, 0), (W, H, 0), (0, H, 0)], 'ground')
    hub = (15.1 * S, 9.0 * S)
    doors = dict(Office=(6.4, 8.0), Classroom=(16.0, 6.6), Library=(23.3, 7.6), Training=(6.1, 16.2), Club=(15.0, 16.6), Dormitory=(24.0, 16.6))
    for k, (x, y) in doors.items():
        paving((x * S, y * S), hub, 76, .5 + len(k) / 1000)
    paving((15.1 * S, 20 * S), (15.1 * S, 16.4 * S), 118, .7)
    paving(doors['Training'], doors['Club'], 64, .62)
    paving(doors['Club'], doors['Dormitory'], 64, .63)
    circle(*hub, 4.0 * S, 'road', 1.0)
    circle(*hub, 2.7 * S, 'ground', 1.2)
    circle(*hub, 1.9 * S, 'road', 1.4)
    fountain(15.1 * S, 9.0 * S, 62)
    # 행정실: 시계탑
    house(T(1.8, 1.6, 8.3, 7.5), floors=2, rise=90)
    tower(2.8 * S, 6.9 * S, 34, 250, cap=92)
    # 강의동: 종탑과 세 박공
    house(T(11.3, 0.4, 18.3, 6.3), floors=2, wall_h=132, rise=84, gables=(-.3, 0, .3), chimney=False)
    tower(14.8 * S, 3.4 * S, 28, 138, cap=50)
    # 도서관: 둥근 지붕
    house(T(21.3, 1.6, 28.8, 7.2), floors=2, rise=70, gables=(0,), chimney=False)
    round_(25.05 * S, 4.6 * S, 80, 178, z0=130, key='wall', sides=12)
    dome(25.05 * S, 4.6 * S, 86, 178)
    # 수련장: 낮은 도장과 앞마당 허수아비
    house(T(1.0, 9.4, 8.1, 14.6), floors=1, wall_h=96, rise=92)
    for u in (1.6, 2.7, 3.8):
        round_(u * S, 15.6 * S, 7, 52, sides=6, key='wood')
        box(u * S - 20, u * S + 20, 15.6 * S + 3, 44, z0=36, thick=6, key='wood')
        dome(u * S, 15.6 * S, 11, 52, key='road', steps=3)
    # 동아리관: 두 박공
    house(T(10.9, 10.9, 18.8, 15.8), floors=1, wall_h=100, rise=80, gables=(-.26, .26), chimney=True)
    for i, u in enumerate(range(int(11.4 * S), int(18.4 * S), 52)):  # 깃발 줄
        face([(u, 15.8 * S, 118), (u + 22, 15.8 * S, 118), (u + 11, 15.8 * S, 92)], ('roof', 'glow', 'water')[i % 3])
    # 기숙사: 긴 3층
    house(T(21.9, 9.9, 29.6, 15.9), floors=3, rise=78, gables=(-.28, .28))
    for u, gy, s in ((.6, 3.0, 1.1), (.8, 7.6, 1.1), (9.6, 2.0, .9), (19.8, 2.0, .9), (29.4, 8.6, 1.1), (9.6, 7.4, .8), (20.4, 7.4, .8), (.7, 17.4, 1.2), (2.8, 18.0, 1.0), (27.6, 17.8, 1.2), (29.2, 18.6, 1.0)):
        tree(u * S, gy * S, s)
    for u, gy in ((11.6, 8.0), (18.6, 8.0), (11.6, 10.8), (18.6, 10.8), (13.4, 16.8), (16.8, 16.8)):
        lamp(u * S, gy * S)
    for x, y in ((12.6, 9.4), (17.6, 9.4)):
        bench(T(x - .6, y - .4, x + .6, y))
    stone_wall(0, 13.9 * S, 19.4 * S)
    stone_wall(16.3 * S, W, 19.4 * S)
    gate_arch(15.1 * S, 19.0 * S, 72)


# ───────────────────────── 강의실 (18x13칸, 1칸 64px) ─────────────────────────

def planks(x0, x1, y0, y1, step=34, z=.5):
    y = y0
    i = 0
    while y < y1:
        flat([(x0, y), (x1, y), (x1, min(y1, y + step - 3)), (x0, min(y1, y + step - 3))], 'ground' if i % 3 else 'wood', z)
        y += step
        i += 1


def room_shell(back=4.4, side=1.4, windows_key='glow', exit_l=7.2, exit_r=10.8):
    """바닥, 뒷벽(기둥·보·높은 창), 양옆 벽, 앞의 낮은 벽과 문"""
    face([(0, 0, 0), (W, 0, 0), (W, H, 0), (0, H, 0)], 'rock')
    face([(side * S, back * S, .2), (W - side * S, back * S, .2), (W - side * S, 11.3 * S, .2), (side * S, 11.3 * S, .2)], 'ground')
    planks(side * S + 6, W - side * S - 6, back * S + 8, 11.2 * S)
    wy = back * S - 16
    box(side * S, W - side * S, wy, 214, thick=24, key='wall')
    box(side * S, W - side * S, wy + 6, 74, thick=6, key='wood')
    box(side * S, W - side * S, wy + 8, 222, z0=204, thick=14, key='wood')
    for u in range(int(side * S), int(W - side * S) + 1, int((W - 2 * side * S) / 6)):
        box(u - 10, u + 10, wy + 12, 222, thick=16, key='wood')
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


def martial():
    room_shell(back=4.4, side=1.4, exit_l=7.2, exit_r=10.8)
    wy = 4.4 * S - 2
    board(9 * S, wy)
    for u in (5.2, 12.8):  # 문파 깃발
        face([(u * S - 26, wy, 190), (u * S + 26, wy, 190), (u * S + 26, wy, 96), (u * S, wy, 70), (u * S - 26, wy, 96)], 'roof')
    for u in (2.8, 15.2):
        for i in range(5):  # 벽에 건 창
            box(u * S - 46 + i * 22, u * S - 40 + i * 22, wy + 4, 186, z0=40, thick=4, key='wood')
            cone(u * S - 43 + i * 22, wy + 4, 9, 186, 214, key='stone', sides=4)
    block(T(10.3, 4.2, 11.3, 5.0), 62, 'wood')  # 교탁
    for r in (T(1.6, 4.8, 3.2, 6.6), T(1.6, 7.0, 3.2, 8.6), T(14.9, 9.0, 16.4, 11.0)):
        shelf(r, 90, 'stone')
    for x, y in ((2.4, 9.6), (2.6, 10.8), (15.4, 4.9), (16.0, 6.0)):
        barrel(x, y)
    for x, y in ((3.9, 6.4), (3.9, 8.2), (14.1, 5.8), (14.2, 7.4), (14.1, 8.8)):  # 허수아비
        round_(x * S, y * S, 9, 76, sides=6, key='wood')
        box(x * S - 26, x * S + 26, y * S + 3, 58, z0=48, thick=6, key='wood')
        dome(x * S, y * S, 14, 72, key='road', steps=3)
    for r in (T(3.4, 9.4, 4.9, 10.6), T(5.2, 9.4, 6.7, 10.6), T(12.7, 9.4, 13.8, 10.6)):
        desk(r, 30, items=False)
    ring = [(5.0 * S, 5.6 * S), (13.0 * S, 5.6 * S), (13.4 * S, 8.8 * S), (4.6 * S, 8.8 * S)]  # 대련장 선
    for a, b in zip(ring, ring[1:] + ring[:1]):
        paving(a, b, 8, 1.2)
    circle(9 * S, 7.2 * S, 1.3 * S, 'road', 1.3)
    circle(9 * S, 7.2 * S, 1.1 * S, 'ground', 1.4)


def arcane():
    room_shell(back=4.4, side=1.4, windows_key='water', exit_l=7.2, exit_r=10.8)
    wy = 4.4 * S - 2
    board(9 * S, wy, 230)
    for u in (3.0, 6.0):
        tall_window(u * S, wy, key='water')
    box(12.2 * S, 14.9 * S, 4.9 * S, 110, thick=64, key='stone')  # 벽난로
    face([(12.8 * S, 4.9 * S + 2, 6), (14.3 * S, 4.9 * S + 2, 6), (14.3 * S, 4.9 * S + 2, 66), (13.55 * S, 4.9 * S + 2, 88), (12.8 * S, 4.9 * S + 2, 66)], 'rock')
    shard(13.55 * S, 4.9 * S + 6, 26, 62, z0=6)
    box(12.7 * S, 14.4 * S, 4.6 * S, 262, z0=110, thick=44, key='stone')
    flat([(6.4 * S, 4.4 * S), (11.6 * S, 4.4 * S), (11.6 * S, 6.0 * S), (6.4 * S, 6.0 * S)], 'stone', 1.0)
    box(7.6 * S, 8.3 * S, 5.4 * S, 58, thick=28, key='wood')  # 교탁
    desk(T(9.0, 4.4, 10.8, 5.7), 40)
    shelf(T(3.0, 4.4, 4.9, 5.4), 132)
    shelf(T(1.4, 8.0, 2.6, 10.0), 118)
    shelf(T(15.4, 8.0, 16.6, 10.0), 118)
    for x, y in ((2.75, 6.8), (15.6, 6.6)):  # 큰 솥
        dome(x * S, y * S, 36, 6, key='rock', steps=3)
        round_(x * S, y * S, 40, 42, z0=28, key='rock')
        round_(x * S, y * S, 32, 44, z0=38, key='water')
    for r in (T(4.3, 8.1, 6.4, 9.3), T(8.0, 8.1, 10.0, 9.3), T(11.7, 8.1, 13.8, 9.3)):
        desk(r)
    for x, y, r in ((1.9, 10.6, 20), (3.0, 10.8, 16), (15.2, 10.6, 20), (16.4, 10.8, 18)):
        barrel(x, y, r)
    for rr, wid, key, z in ((150, 8, 'water', 1.5), (104, 6, 'glow', 1.6)):  # 바닥의 마법진
        circle(9 * S, 7.0 * S, rr, key, z)
        circle(9 * S, 7.0 * S, rr - wid, 'wood', z + .05)


def divine():
    room_shell(back=4.4, side=1.4, exit_l=7.2, exit_r=10.8)
    wy = 4.4 * S - 2
    for u in (2.6, 3.7, 14.3, 15.4):
        tall_window(u * S, wy, z0=84, h=112)
    board(9 * S, wy, 210, 104, 84)
    halo(9 * S, wy + 4, 208, 62, 10)
    rays(9 * S, wy + 3, 208, 64, 96, 12)
    for u in (5.25, 12.75):  # 큰 돌기둥
        round_(u * S, 4.3 * S, 40, 16, key='stone')
        round_(u * S, 4.3 * S, 30, 226, z0=16, key='stone')
        round_(u * S, 4.3 * S, 40, 242, z0=226, key='stone')
    for i, (x0, x1, y1) in enumerate(((6.0, 11.8, 5.8), (6.4, 11.4, 5.5))):  # 2단 제단
        box(x0 * S, x1 * S, y1 * S, 14 * (i + 1), z0=14 * i, thick=(y1 - 4.2) * S, key='stone')
    box(8.5 * S, 9.7 * S, 5.2 * S, 86, z0=28, thick=30, key='wood')
    shard(9.1 * S, 5.0 * S, 10, 34, z0=86)
    for x in (6.9, 11.1):
        round_(x * S, 5.1 * S, 6, 82, z0=28, sides=6, key='glow')
        shard(x * S, 5.1 * S, 7, 22, z0=82)
    flat([(7.6 * S, 5.8 * S), (10.4 * S, 5.8 * S), (10.4 * S, 11.1 * S), (7.6 * S, 11.1 * S)], 'roof', 1.2)
    flat([(7.9 * S, 5.8 * S), (10.1 * S, 5.8 * S), (10.1 * S, 11.1 * S), (7.9 * S, 11.1 * S)], 'road', 1.3)
    for x in (3.6, 14.25):
        round_(x * S, 5.6 * S, 26, 12, key='stone')
        round_(x * S, 5.6 * S, 10, 80, z0=12, key='stone')
        shard(x * S, 5.6 * S, 18, 46, z0=78)
    for y in (7.0, 8.6, 10.2):
        for x in (2.3, 15.7):
            desk(T(x - .55, y - .7, x + .55, y), 40, items=False)
    for r in (T(4.5, 8.8, 6.9, 10.3), T(11.1, 8.8, 13.4, 10.3)):
        desk(r, 34)
    for r in (T(4.5, 7.0, 6.9, 7.9), T(11.1, 7.0, 13.4, 7.9)):
        bench(r)


def hall():
    """강의실 복도 27x18칸: 위 3칸, 아래 좌·우, 가운데 현관 복도"""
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
    for u in (3.0, 5.2, 7.4, 19.6, 21.8, 24.0):
        tall_window(u * S, 1.8 * S + 3, z0=30, h=54)
    board(13.5 * S, 1.8 * S + 4, 200, 34, 62)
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
    # 윗방: 왼쪽 연금, 가운데 교실, 오른쪽 온실
    shelf(T(1.3, 2.0, 2.4, 6.2), 92)
    for x, y in ((4.4, 3.2), (6.6, 3.2)):
        dome(x * S, y * S, 28, 4, key='rock', steps=3)
        round_(x * S, y * S, 30, 32, z0=20, key='water')
    desk(T(3.4, 4.6, 6.8, 5.8), 34)
    for y in (3.9, 5.6):
        for x in (10.4, 12.6, 14.8):
            desk(T(x, y - .9, x + 1.6, y), 28)
    for x in (19.0, 21.2, 23.4):
        for y in (3.4, 5.4):
            box(x * S, (x + 1.3) * S, y * S, 26, thick=44, key='wood')
            for i in range(3):
                dome((x + .25 + i * .4) * S, y * S - 20, 16, 26, key='leaf', steps=3)
    for x, y in ((4.4, 13.8), (6.8, 15.2)):  # 둥근 탁자
        round_(x * S, y * S, 40, 32, z0=24, key='wood')
        shard(x * S, y * S, 9, 30, z0=32)
    shelf(T(1.3, 12.0, 2.4, 16.4), 80)
    shelf(T(24.6, 12.0, 25.7, 16.4), 80)
    for x in (19.2, 22.0):
        for y in (13.6, 15.8):
            desk(T(x, y - .9, x + 1.8, y), 28)
    for r in (T(9.6, 11.7, 11.4, 13.3), T(16.2, 12.0, 17.8, 15.0)):
        shelf(r, 70)
    for x, y in ((2.1, 8.0), (24.9, 8.0), (2.1, 10.6), (24.9, 10.6), (11.0, 16.4), (16.0, 16.4)):
        round_(x * S, y * S, 16, 30, key='rock', sides=8)
        dome(x * S, y * S, 24, 26, key='leaf', steps=3)
    for r in (T(9.9, 10.3, 11.8, 10.9), T(15.5, 10.3, 17.4, 10.9), T(7.2, 10.3, 8.9, 10.9), T(18.1, 10.3, 19.8, 10.9)):
        bench(r)
    gate_arch(13.5 * S, 17.6 * S, 80)


# 이름: (그리는 함수, 가로, 세로, 1칸 px, 색)
SCENES = dict(
    plaza=(plaza, 1680, 1200, 60, OUTDOOR),
    campus=(campus, 1800, 1200, 60, OUTDOOR),
    classroom_hall=(hall, 1728, 1152, 64, INDOOR),
    classroom_martial=(martial, 1152, 832, 64, INDOOR),
    classroom_arcane=(arcane, 1152, 832, 64, INDOOR),
    classroom_divine=(divine, 1152, 832, 64, INDOOR),
)

for _name in (sys.argv[sys.argv.index('--') + 2:] or list(SCENES)):
    _fn, W, H, S, _pal = SCENES[_name]
    PALETTE[_name] = _pal
    render(_name, _fn)
