"""신계 성전 13곳의 성문 뼈대 (성전마다 다른 모습). 자리(성문·던전·성스러운 사냥터)는 sky_gate.py 와 같다.
사용: blender -b --factory-startup -P sky_gate13.py -- <출력 폴더> [이름 ...]  → sky_<이름>.png"""
import math
import os
import sys

_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sky_gate.py'), encoding='utf-8').read()
exec(_src.split('def yang():')[0])
exec(_src[_src.index('def render(name, build):'):_src.index('for key, fn in')])


def pal(ground, road, rock, wall, roof, glow, sky, **more):
    d = dict(ground=ground, road=road, rock=rock, wall=wall, roof=roof, glow=glow, sky=sky,
             leaf=roof, water=(.20, .55, .80), dark=(.08, .08, .12))
    d.update(more)
    return d


# 이름: (색, 탑 모양, 성벽 모양, 성문 위 상징, 신목 모양)
TEMPLES = dict(
    sun=(pal((.93, .80, .60), (.98, .90, .70), (.55, .30, .18), (.96, .86, .66), (.80, .22, .12), (1, .72, .12), (.92, .52, .30), leaf=(.90, .50, .10)), 'dome', 'flame', 'sun', 'leafy'),
    light=(pal((.95, .95, .98), (1, .99, .94), (.62, .66, .78), (1, 1, 1), (.90, .80, .50), (1, .96, .72), (.52, .74, .98), leaf=(.99, .99, .90)), 'spire', 'columns', 'wings', 'leafy'),
    flora=(pal((.46, .66, .36), (.80, .78, .66), (.34, .30, .22), (.82, .84, .74), (.24, .52, .24), (.98, .55, .72), (.62, .84, .92), leaf=(.30, .62, .28)), 'canopy', 'vines', 'worldtree', 'blossom'),
    flame=(pal((.22, .14, .14), (.38, .24, .22), (.12, .07, .07), (.34, .20, .20), (.48, .08, .06), (1, .42, .06), (.22, .04, .04)), 'horn', 'spikes', 'flame', 'fire'),
    ocean=(pal((.70, .88, .88), (.86, .95, .93), (.18, .40, .50), (.88, .97, .98), (.12, .46, .72), (.36, .94, .94), (.40, .74, .88), leaf=(.20, .66, .66)), 'shell', 'waves', 'shell', 'coral'),
    thunder=(pal((.56, .58, .68), (.72, .73, .80), (.20, .20, .30), (.66, .68, .80), (.14, .18, .46), (1, .90, .20), (.20, .22, .34)), 'rod', 'rods', 'bolt', 'charged'),
    moon=(PALETTE['yin'] | dict(leaf=(.62, .60, .92), water=(.2, .2, .5), dark=(.05, .05, .1)), 'spire', 'arches', 'moon', 'crystal'),
    wind=(pal((.66, .72, .74), (.80, .84, .86), (.34, .40, .44), (.78, .83, .86), (.30, .48, .54), (.70, .96, .90), (.52, .60, .68)), 'twist', 'vanes', 'swirl', 'windy'),
    ice=(pal((.86, .94, .99), (.94, .98, 1), (.36, .56, .78), (.82, .92, .99), (.42, .72, .96), (.66, .94, 1), (.58, .72, .90)), 'crystal', 'icicles', 'snow', 'crystal'),
    steel=(pal((.46, .47, .50), (.62, .60, .56), (.24, .24, .28), (.54, .56, .62), (.66, .48, .20), (.24, .80, 1), (.42, .46, .54), leaf=(.50, .58, .66)), 'chimney', 'rivets', 'gear', 'metal'),
    earth=(pal((.78, .60, .36), (.86, .72, .48), (.46, .30, .16), (.84, .66, .40), (.56, .38, .18), (.34, .86, .46), (.80, .70, .56), leaf=(.30, .60, .30)), 'step', 'blocks', 'rocks', 'crystal'),
    abyss=(pal((.17, .12, .23), (.30, .22, .40), (.08, .05, .12), (.26, .18, .36), (.12, .06, .20), (.78, .24, 1), (.03, .02, .07), leaf=(.40, .12, .52)), 'gothic', 'spikes', 'eye', 'fire'),
    void=(pal((.84, .84, .82), (.93, .93, .90), (.30, .30, .32), (.95, .95, .93), (.16, .17, .20), (.55, .60, .66), (.74, .76, .77), leaf=(.34, .40, .38)), 'tile', 'palace', 'taiji', 'pine'),
)
for _k, _v in TEMPLES.items():
    PALETTE[_k] = _v[0]

L, R_ = 597, 843  # 성문 두 탑의 가운데
GY = 382          # 성문 밑자리
C = 720


def tile_roof(cx, gy, half, z, rise, key='roof'):
    e, r = half * 1.25, half * .6
    face([(cx - e, gy + 10, z + 14), (cx - e * .8, gy + 10, z), (cx + e * .8, gy + 10, z), (cx + e, gy + 10, z + 14), (cx + r, gy - 24, z + rise), (cx - r, gy - 24, z + rise)], key)
    face([(cx - r, gy - 24, z + rise), (cx + r, gy - 24, z + rise), (cx + e, gy - 56, z + 14), (cx - e, gy - 56, z + 14)], key)


def tower(style, cx):
    if style == 'dome':
        round_(cx, GY, 56, 180); round_(cx, GY, 66, 196, z0=180, key='roof'); dome(cx, GY, 48, 196); shard(cx, GY, 10, 48, z0=236)
    elif style == 'spire':
        round_(cx, GY, 44, 214, sides=8); round_(cx, GY, 54, 228, z0=214, key='roof', sides=8); cone(cx, GY, 48, 228, 336, sides=8)
        shard(cx, GY + 30, 8, 30, z0=150)
    elif style == 'canopy':
        round_(cx, GY, 52, 170, sides=10); dome(cx, GY, 74, 160, key='leaf', steps=4)
        for dx, z in ((-50, 130), (46, 150), (0, 214)):
            dome(cx + dx, GY + 16, 26, z, key='leaf', steps=3); shard(cx + dx, GY + 40, 7, 16, z0=z)
    elif style == 'horn':
        box(cx - 50, cx + 50, GY + 8, 178, thick=60);
        for s in (-1, 1):
            face([(cx + s * 50, GY + 8, 178), (cx + s * 78, GY + 8, 290), (cx + s * 22, GY + 8, 178)], 'roof')
        for dx, h in ((-18, 62), (16, 86), (0, 108)):
            shard(cx + dx, GY + 6, 14, h, key='glow', z0=178)
    elif style == 'shell':
        round_(cx, GY, 54, 170); dome(cx, GY, 64, 170)
        for i in range(7):
            t = math.pi * (.12 + i * .127)
            face([(cx, GY + 44, 176), (cx + 66 * math.cos(t - .09), GY + 44, 176 + 74 * math.sin(t - .09)), (cx + 66 * math.cos(t + .09), GY + 44, 176 + 74 * math.sin(t + .09))], 'wall' if i % 2 else 'roof')
    elif style == 'rod':
        box(cx - 46, cx + 46, GY + 8, 196, thick=56); pyramid_(cx, GY + 8, 58, 196, 254)
        round_(cx, GY - 14, 5, 340, z0=240, key='glow', sides=6)
        for z in (284, 310):
            halo(cx, GY - 12, z, 16, 5)
    elif style == 'twist':
        z = 0
        for i, r in enumerate((56, 48, 40, 32, 24)):
            round_(cx + (10 if i % 2 else -10), GY, r, z + 46, z0=z, sides=10, key='wall' if i % 2 == 0 else 'roof'); z += 46
        cone(cx, GY, 30, z, z + 66, key='roof')
        halo(cx, GY + 40, 150, 84, 8, a0=math.radians(-20), a1=math.radians(200))
    elif style == 'crystal':
        round_(cx, GY, 50, 120, sides=6)
        shard(cx, GY, 44, 230, key='roof', z0=110)
        for s in (-1, 1):
            shard(cx + s * 44, GY + 14, 22, 140, key='glow', z0=90)
    elif style == 'chimney':
        box(cx - 52, cx + 52, GY + 8, 186, thick=62)
        box(cx - 60, cx + 60, GY + 14, 206, z0=186, thick=74, key='roof')
        for dx in (-30, 24):
            round_(cx + dx, GY - 22, 14, 290, z0=206, sides=8, key='rock')
            round_(cx + dx, GY - 22, 18, 298, z0=282, sides=8, key='roof')
        for z in (60, 130):
            halo(cx, GY + 10, z, 22, 8, key='glow')
    elif style == 'step':
        z = 0
        for i, w in enumerate((62, 50, 38, 26)):
            box(cx - w, cx + w, GY + 8 - i * 6, z + 56 - i * 6, z0=z, thick=60 - i * 10); z += 56 - i * 6
            box(cx - w - 8, cx + w + 8, GY + 12 - i * 6, z + 8, z0=z, thick=66 - i * 10, key='roof'); z += 8
        shard(cx, GY - 8, 16, 58, z0=z)
    elif style == 'gothic':
        box(cx - 42, cx + 42, GY + 8, 210, thick=54); pyramid_(cx, GY + 8, 48, 210, 336)
        for s in (-1, 1):
            round_(cx + s * 46, GY + 12, 10, 184, sides=5, key='roof'); cone(cx + s * 46, GY + 12, 14, 184, 262, sides=5)
        shard(cx, GY + 14, 12, 56, z0=132)
    else:  # tile: 흰 벽과 먹빛 기와 누각
        box(cx - 46, cx + 46, GY + 8, 140, thick=54)
        tile_roof(cx, GY + 8, 62, 140, 40)
        box(cx - 34, cx + 34, GY, 222, z0=172, thick=40)
        tile_roof(cx, GY + 2, 48, 222, 44)


def pyramid_(cx, gy, half, z0, apex):
    pts = [(cx - half, gy + 6), (cx + half, gy + 6), (cx + half, gy - 56), (cx - half, gy - 56)]
    for i in range(4):
        (a, b), (c, d) = pts[i], pts[(i + 1) % 4]
        face([(a, b, z0), (c, d, z0), (cx, gy - 25, apex)], 'roof')


def walls(style):
    for u0, u1 in ((236, 540), (900, 1208)):
        if style == 'columns':
            box(u0, u1, GY, 60)
            for u in range(u0 + 18, u1 - 6, 44):
                round_(u, GY + 4, 9, 116, sides=8)
            box(u0, u1, GY + 6, 132, z0=116, key='roof')
        elif style == 'palace':
            box(u0, u1, GY, 76); tile_roof((u0 + u1) / 2, GY, (u1 - u0) / 2.5, 76, 30)
        elif style == 'arches':
            box(u0, u1, GY, 84, key='wall')
            for u in range(u0 + 16, u1 - 10, 40):
                cone(u, GY + 4, 12, 84, 136, key='roof', sides=6)
        else:
            box(u0, u1, GY, 74)
            for i, u in enumerate(range(u0 + 16, u1 - 10, 46)):
                if style == 'flame':
                    round_(u, GY + 4, 10, 98, sides=6, key='roof'); shard(u, GY + 6, 9, 34, z0=98)
                elif style == 'vines':
                    dome(u, GY + 8, 22, 58 + (i % 2) * 14, key='leaf', steps=3)
                elif style == 'spikes':
                    cone(u, GY, 15, 74, 134 + (i % 2) * 22, key='roof', sides=5)
                elif style == 'waves':
                    halo(u, GY + 6, 72, 26, 9, key='roof', a0=0, a1=math.pi)
                elif style == 'rods':
                    round_(u, GY, 5, 140, sides=6, key='roof'); shard(u, GY, 8, 22, z0=140)
                elif style == 'vanes':
                    round_(u, GY, 5, 124, sides=6); face([(u, GY + 4, 122), (u + 34, GY + 4, 134), (u, GY + 4, 104)], 'roof')
                elif style == 'icicles':
                    shard(u, GY + 2, 14, 66 + (i % 3) * 22, z0=56)
                elif style == 'rivets':
                    box(u - 13, u + 13, GY + 8, 104, thick=20, key='roof'); halo(u, GY + 12, 46, 9, 4, key='glow')
                else:  # blocks
                    box(u - 16, u + 16, GY + 2, 96 + (i % 2) * 18, z0=74)


def emblem(kind):
    cz = 236
    if kind == 'sun':
        halo(C, GY + 4, cz, 72, 72, key='glow'); halo(C, GY + 6, cz, 96, 14, key='roof'); rays(C, GY + 5, cz, 98, 150, 12)
    elif kind == 'wings':
        wings(C, GY + 6, 216, 176); halo(C, GY + 4, 272, 62, 12); rays(C, GY + 3, 272, 66, 104, 16)
    elif kind == 'worldtree':
        round_(C, GY - 70, 34, 250, sides=8, key='rock')
        for dx, z, r in ((-96, 180, 62), (98, 190, 62), (0, 214, 86)):
            dome(C + dx, GY - 70, r, z - 30, key='leaf', steps=4)
        for dx, z in ((-70, 216), (60, 244), (8, 268), (100, 220)):
            shard(C + dx, GY - 20, 11, 22, z0=z)
    elif kind == 'flame':
        for dx, h, r in ((-44, 92, 24), (42, 104, 24), (0, 160, 40), (-18, 110, 20), (22, 96, 20)):
            shard(C + dx, GY + 4 + abs(dx) * .1, r, h, z0=170)
        halo(C, GY + 8, 190, 66, 14, key='roof', a0=math.radians(200), a1=math.radians(340))
    elif kind == 'shell':
        for i in range(11):
            t = math.pi * (.04 + i * .092)
            face([(C, GY + 6, 176), (C + 118 * math.cos(t - .08), GY + 6, 176 + 118 * math.sin(t - .08)), (C + 118 * math.cos(t + .08), GY + 6, 176 + 118 * math.sin(t + .08))], 'roof' if i % 2 else 'wall')
        halo(C, GY + 9, 204, 26, 26, key='glow')
    elif kind == 'bolt':
        halo(C, GY + 4, cz, 92, 11, key='roof')
        face([(C + 24, GY + 8, cz + 108), (C - 44, GY + 8, cz - 8), (C - 6, GY + 8, cz - 4), (C - 30, GY + 8, cz - 104), (C + 46, GY + 8, cz + 22), (C + 6, GY + 8, cz + 18)], 'glow')
    elif kind == 'moon':
        halo(C, GY + 4, 250, 86, 30, a0=math.radians(115), a1=math.radians(385)); halo(C + 24, GY + 6, 268, 30, 30, key='wall')
    elif kind == 'swirl':
        for i, r in enumerate((100, 74, 50, 28)):
            halo(C, GY + 4 + i, cz, r, 11, key='glow' if i % 2 == 0 else 'roof', a0=math.radians(i * 70), a1=math.radians(i * 70 + 265))
    elif kind == 'snow':
        for i in range(6):
            t = math.pi * i / 3
            for rr, key in ((104, 'glow'), (64, 'roof')):
                face([(C - 9 * math.sin(t), GY + 6, cz + 9 * math.cos(t)), (C + rr * math.cos(t), GY + 6, cz + rr * math.sin(t)), (C + 9 * math.sin(t), GY + 6, cz - 9 * math.cos(t))], key)
        halo(C, GY + 8, cz, 30, 9, key='wall')
    elif kind == 'gear':
        halo(C, GY + 4, cz, 80, 26, key='roof')
        for i in range(12):
            t = 2 * math.pi * i / 12
            face([(C + rr * math.cos(t + d), GY + 5, cz + rr * math.sin(t + d)) for rr, d in ((76, -.13), (104, -.09), (104, .09), (76, .13))], 'roof')
        halo(C, GY + 8, cz, 30, 30, key='glow')
    elif kind == 'rocks':
        for dx, z, r, h in ((0, 214, 44, 96), (-86, 190, 24, 52), (90, 204, 26, 58), (-36, 312, 18, 38), (44, 318, 16, 34)):
            shard(C + dx, GY + 4, r, h, key='rock', z0=z - 40)
        shard(C, GY + 30, 17, 62, z0=196)
    elif kind == 'eye':
        face([(C - 110, GY + 4, cz), (C - 40, GY + 4, cz + 52), (C + 40, GY + 4, cz + 52), (C + 110, GY + 4, cz), (C + 40, GY + 4, cz - 52), (C - 40, GY + 4, cz - 52)], 'wall')
        halo(C, GY + 6, cz, 44, 44, key='glow'); halo(C, GY + 8, cz, 17, 17, key='dark')
        rays(C, GY + 3, cz, 60, 140, 8, key='roof')
    elif kind == 'taiji':
        halo(C, GY + 4, cz, 88, 88, key='wall', a0=0, a1=math.pi); halo(C, GY + 4, cz, 88, 88, key='dark', a0=math.pi, a1=2 * math.pi)
        halo(C - 44, GY + 6, cz, 44, 44, key='dark', a0=0, a1=math.pi); halo(C + 44, GY + 6, cz, 44, 44, key='wall', a0=math.pi, a1=2 * math.pi)
        halo(C, GY + 9, cz, 96, 9, key='roof')


def grove(kind):
    """성스러운 사냥터: 성전마다 다른 신목"""
    cx, gy = 1140, 688
    round_(cx, gy - 40, 178, 5, key='road')
    for i, (dx, dy, h, r) in enumerate(((-168, -40, 80, 46), (-104, -104, 104, 54), (0, -130, 126, 66), (108, -102, 98, 54), (170, -36, 76, 46))):
        x, y = cx + dx, gy + dy
        round_(x, y, 8, h, key='rock', sides=6)
        if kind in ('leafy', 'blossom'):
            for ex, dz, rr in ((-20, 0, .72), (22, 6, .66), (0, 26, 1.0)):
                dome(x + ex, y, r * rr, h + dz - 8, key='leaf', steps=3)
            if kind == 'blossom':
                for ex, dz in ((-22, 14), (18, 30), (4, 6)):
                    shard(x + ex, y + r * .7, 8, 16, z0=h + dz)
        elif kind == 'pine':
            for j in range(3):
                cone(x, y, r * (1 - j * .2), h - 40 + j * 30, h + 14 + j * 30, key='leaf', sides=8)
        elif kind == 'coral':
            for ex, hh in ((-24, .7), (20, .9), (0, 1.2)):
                round_(x + ex, y, 9, h + 20 * hh, z0=h - 40, key='leaf', sides=6); dome(x + ex, y, 14, h + 20 * hh, key='glow', steps=2)
        elif kind == 'fire':
            for ex, hh in ((-18, .6), (16, .8), (0, 1.1)):
                shard(x + ex, y + 2, r * .34, r * 1.6 * hh, z0=h - 14)
        elif kind == 'crystal':
            for ex, hh in ((-18, .5), (16, .75), (0, 1.0)):
                shard(x + ex, y + 2, r * .3, r * 1.5 * hh + 26, z0=h - 16)
        elif kind == 'charged':
            for ex, dz in ((-1, 0), (1, 16), (0, 40)):
                face([(x, y + 4, h + dz - 20), (x + ex * 40 + 4, y + 4, h + dz + 26), (x + ex * 16, y + 4, h + dz + 22), (x + ex * 36, y + 4, h + dz + 62), (x - 8, y + 4, h + dz + 18), (x + 8, y + 4, h + dz + 14)], 'glow' if dz else 'leaf')
        elif kind == 'windy':
            for j, dz in enumerate((0, 24, 46)):
                halo(x + 8 * j, y + j, h + dz, r - j * 10, 10, key='leaf', a0=math.radians(20), a1=math.radians(250))
        else:  # metal
            halo(x, y + 4, h + 14, r * .8, 12, key='roof')
            for t in range(8):
                a = 2 * math.pi * t / 8
                face([(x + rr * math.cos(a + d), y + 5, h + 14 + rr * math.sin(a + d)) for rr, d in ((r * .75, -.2), (r * 1.05, -.1), (r * 1.05, .1), (r * .75, .2))], 'roof')
            halo(x, y + 6, h + 14, 12, 12, key='glow')
    for s in (-1, 1):
        x = cx + s * 76
        round_(x, gy + 6, 15, 138, sides=8); shard(x, gy + 6, 13, 46, z0=138)
    halo(cx, gy + 4, 112, 90, 14, key='roof', a0=0, a1=math.pi)
    halo(cx, gy + 3, 214, 24, 7)
    for u, gy_ in ((cx - 150, gy + 56), (cx + 152, gy + 50), (cx - 40, gy - 40), (cx + 46, gy - 30)):
        shard(u, gy_, 10, 38, z0=4)


def ground_art(name):
    """성전마다 다른 바닥 장식 (길을 막지 않는 빈 땅에)"""
    def line(pts, key, w):
        for a, b in zip(pts, pts[1:]):
            road_key(a, b, w, key)

    def road_key(p0, p1, w, key):
        dx, dy = p1[0] - p0[0], p1[1] - p0[1]
        n = math.hypot(dx, dy) or 1
        ox, oy = -dy / n * w / 2, dx / n * w / 2
        face([(p0[0] + ox, p0[1] + oy, 1.6), (p1[0] + ox, p1[1] + oy, 1.6), (p1[0] - ox, p1[1] - oy, 1.6), (p0[0] - ox, p0[1] - oy, 1.6)], key)

    if name in ('flame', 'ocean', 'thunder', 'abyss'):
        key = dict(flame='glow', ocean='water', thunder='glow', abyss='glow')[name]
        w = 26 if name == 'ocean' else 9
        for pts in (((150, 440), (290, 480), (380, 540), (480, 512)), ((1290, 450), (1150, 500), (1040, 470), (940, 530)),
                    ((470, 760), (540, 800), (520, 870)), ((900, 760), (940, 830), (1010, 866))):
            line(pts, key, w)
    elif name in ('light', 'sun', 'moon', 'void'):
        for cx, cy in ((420, 500), (1010, 500), (520, 790), (920, 790)):
            halo_flat(cx, cy, 58, 'glow' if name != 'void' else 'roof')
    elif name in ('flora', 'earth', 'ice', 'steel', 'wind'):
        for i, (u, gy) in enumerate(((170, 450), (460, 470), (990, 470), (1290, 500), (500, 800), (930, 800), (110, 560), (1340, 620))):
            if name == 'flora':
                dome(u, gy, 24, 0, key='leaf', steps=2); shard(u + 20, gy + 10, 8, 18, z0=4)
            elif name == 'ice':
                shard(u, gy, 17, 54 + i % 3 * 14, key='roof', z0=0)
            elif name == 'earth':
                round_(u, gy, 24 + i % 3 * 6, 20 + i % 3 * 10, sides=6, key='rock'); shard(u, gy, 9, 28, z0=20)
            elif name == 'steel':
                round_(u, gy, 26, 9, sides=12, key='roof'); round_(u, gy, 9, 34, sides=8, key='glow')
            else:
                halo_flat(u, gy, 34, 'glow')


def halo_flat(cx, cy, r, key):
    outer, inner = ring_pts(cx, cy, r, .55, 24), ring_pts(cx, cy, r * .72, .55, 24)
    for i in range(24):
        j = (i + 1) % 24
        face([(*outer[i], 1.6), (*outer[j], 1.6), (*inner[j], 1.6), (*inner[i], 1.6)], key)


def scene_of(name):
    _, tstyle, wstyle, mark, trees = TEMPLES[name]

    def build():
        common()
        ground_art(name)
        walls(wstyle)
        for cx in (L, R_):
            tower(tstyle, cx)
        box(655, 677, GY + 12, 162)
        box(763, 785, GY + 14, 162)
        box(655, 785, GY + 14, 190, z0=146, key='roof' if tstyle in ('tile', 'chimney') else 'wall')
        emblem(mark)
        kind = 'yin' if name in ('moon', 'ice', 'steel', 'abyss', 'flame') else 'yang'
        dungeon(kind)
        grove(trees)
    return build


for _name in (sys.argv[sys.argv.index('--') + 2:] or list(TEMPLES)):
    render(_name, scene_of(_name))
