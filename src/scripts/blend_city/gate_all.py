"""지구·판타지 도시 외곽(성문) 뼈대 11종.
사용: blender -b --factory-startup -P gate_all.py -- <출력 폴더> [이름 ...]

성문·비행선 탑·차원문·아래 문·선착장 자리는 지금 그림(gate_<이름>.webp)과 같게 두어 게임 좌표를 그대로 쓴다."""
import math
import os
import sys

_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sky_gate.py'), encoding='utf-8').read()
exec(_src.split('def common():')[0])
exec(_src[_src.index('def render(name, build):'):_src.index('for key, fn in')])

GREEN = dict(ground=(.46, .56, .30), road=(.74, .66, .50), rock=(.44, .40, .34), wall=(.72, .70, .66), roof=(.28, .34, .46), glow=(.35, .85, .95), sky=(.46, .56, .30), water=(.16, .48, .60), leaf=(.20, .42, .18), wood=(.42, .28, .16))


def pal(**kw):
    base = dict(GREEN, **kw)
    base['sky'] = base['ground']
    return base


# 이름: (색, 성문 모양, 비행선 탑 모양, 나무 모양, 아래 문 모양)
STYLES = dict(
    europe=(pal(), 'round', 'crane', 'oak', 'stone'),
    southern_europe=(pal(wall=(.90, .86, .76), roof=(.74, .34, .20), ground=(.56, .60, .34)), 'tile', 'lighthouse', 'cypress', 'stone'),
    northern_europe=(pal(ground=(.90, .93, .97), road=(.66, .64, .62), rock=(.52, .54, .60), wall=(.40, .27, .17), roof=(.30, .22, .18), leaf=(.20, .36, .30)), 'timber', 'watch', 'pine', 'wood'),
    east_asia=(pal(wall=(.70, .68, .64), roof=(.20, .22, .28), glow=(.80, .20, .16)), 'pavilion', 'pagoda', 'pine', 'tiled'),
    arid=(pal(ground=(.90, .74, .46), road=(.82, .66, .44), rock=(.66, .48, .28), wall=(.80, .58, .34), roof=(.86, .66, .20), glow=(.20, .60, .72), leaf=(.24, .48, .20)), 'arab', 'dome', 'palm', 'adobe'),
    south_asia=(pal(wall=(.72, .46, .26), roof=(.90, .70, .24), road=(.76, .62, .44), leaf=(.16, .46, .20)), 'temple', 'gold', 'palm', 'adobe'),
    africa=(pal(ground=(.74, .42, .24), road=(.84, .58, .38), rock=(.56, .28, .18), wall=(.66, .34, .20), roof=(.84, .66, .32), leaf=(.34, .46, .18)), 'mud', 'thatch', 'acacia', 'thatch'),
    americas=(pal(ground=(.76, .48, .30), road=(.84, .66, .46), rock=(.62, .26, .16), wall=(.60, .28, .20), roof=(.38, .24, .14), leaf=(.24, .42, .22)), 'fort', 'watch', 'cactus', 'wood'),
    sylvanar=(pal(ground=(.36, .58, .34), road=(.82, .84, .80), wall=(.90, .93, .94), roof=(.52, .72, .82), glow=(.30, .80, 1), leaf=(.18, .50, .34)), 'elf', 'spire', 'great', 'stone'),
    feraldia=(pal(ground=(.72, .60, .30), road=(.74, .66, .50), rock=(.50, .44, .36), wall=(.46, .28, .16), roof=(.90, .86, .72), glow=(.95, .45, .15)), 'bone', 'tent', 'pine', 'wood'),
    abyssalon=(pal(ground=(.18, .16, .20), road=(.32, .29, .33), rock=(.10, .09, .12), wall=(.20, .18, .24), roof=(.10, .09, .14), glow=(.95, .16, .42), water=(.07, .16, .24), leaf=(.62, .10, .34)), 'dark', 'keep', 'crystal', 'dark'),
)
for _k, _v in STYLES.items():
    PALETTE[_k] = _v[0]

GL, GR = (755, 228), (972, 232)  # 성문 두 탑의 밑자리


def gable(cx, gy, half, z, rise, key='roof', depth=46, lift=0):
    """팔작·맞배 지붕: 앞으로 내려온 처마와 용마루"""
    e, r = half * 1.18, half * .62
    face([(cx - e, gy + 10, z + lift), (cx - e * .8, gy + 10, z), (cx + e * .8, gy + 10, z), (cx + e, gy + 10, z + lift), (cx + r, gy - depth / 2, z + rise), (cx - r, gy - depth / 2, z + rise)], key)
    face([(cx - r, gy - depth / 2, z + rise), (cx + r, gy - depth / 2, z + rise), (cx + e, gy - depth, z + lift), (cx - e, gy - depth, z + lift)], key)
    for s in (-1, 1):
        face([(cx + s * e, gy + 10, z + lift), (cx + s * e, gy - depth, z + lift), (cx + s * r, gy - depth / 2, z + rise)], key)


def pyramid(cx, gy, half, z0, apex, key='roof'):
    pts = [(cx - half, gy + 6), (cx + half, gy + 6), (cx + half, gy - 46), (cx - half, gy - 46)]
    for i in range(4):
        (a, b), (c, d) = pts[i], pts[(i + 1) % 4]
        face([(a, b, z0), (c, d, z0), (cx, gy - 20, apex)], key)


def merlons(u0, u1, gy, z, step=30, key='wall'):
    for u in range(int(u0) + 6, int(u1) - 10, step):
        box(u, u + 16, gy, z + 18, z0=z, thick=20, key=key)


def stakes(p0, p1, z, step=17, key='wall', tip='roof'):
    """통나무 방책"""
    n = max(1, int(math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / step))
    for i in range(n + 1):
        u, gy = p0[0] + (p1[0] - p0[0]) * i / n, p0[1] + (p1[1] - p0[1]) * i / n
        h = z + (i % 3) * 6
        round_(u, gy, 9, h, sides=6, key=key)
        cone(u, gy, 9, h, h + 22, key=tip, sides=6)


def rampart(p0, p1, z, key='wall', cren=True):
    """비스듬한 성벽"""
    foot = [p0, p1, (p1[0], p1[1] - 34), (p0[0], p0[1] - 34)]
    prism(foot, z, key=key)
    if cren:
        n = max(1, int(math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / 34))
        for i in range(n + 1):
            u, gy = p0[0] + (p1[0] - p0[0]) * i / n, p0[1] + (p1[1] - p0[1]) * i / n
            box(u - 8, u + 8, gy, z + 18, z0=z, thick=18, key=key)


WALLS = [((400, 90), (706, 232), 100), ((1020, 246), (1128, 254), 100), ((1128, 254), (1420, 100), 100)]


def arch_gate(z=150, key='wall'):
    box(800, 826, 244, z, thick=40, key=key)
    box(900, 926, 246, z, thick=40, key=key)
    box(826, 900, 244, z, z0=100, thick=40, key=key)
    # 열린 문 안의 어둠과 창살
    face([(826, 220, 0), (900, 222, 0), (900, 222, 100), (826, 220, 100)], 'rock')
    for u in range(836, 900, 14):
        face([(u, 224, 40), (u + 4, 224, 40), (u + 4, 224, 100), (u, 224, 100)], 'wood')


def gate(kind):
    global ZS
    # 높은 성문은 지붕이 화면 안에 들게 높이만 줄인다 (밑자리는 그대로)
    ZS = dict(pavilion=.66, temple=.68, arab=.8, elf=.74, mud=.76, fort=.8, timber=.76, bone=.8, dark=.76, tile=.82).get(kind, .86)
    stone_walls = kind not in ('timber', 'bone')
    for p0, p1, z in WALLS:
        if kind in ('timber', 'bone'):
            stakes(p0, p1, z - 12)
        else:
            rampart(p0, p1, z + (20 if kind == 'dark' else 0), cren=kind not in ('pavilion', 'elf', 'dark', 'temple'))
    if kind == 'round':
        for cx, cy in (GL, GR):
            round_(cx, cy, 50, 190)
            round_(cx, cy, 60, 212, z0=190)
            for u in range(cx - 50, cx + 40, 30):
                box(u, u + 14, cy + 26, 228, z0=212, thick=14)
        arch_gate(160)
        merlons(820, 906, 244, 160)
    elif kind == 'tile':
        for cx, cy in (GL, GR):
            box(cx - 48, cx + 48, cy + 10, 200, thick=56)
            pyramid(cx, cy + 10, 60, 200, 262)
        arch_gate(170)
        gable(863, 244, 62, 170, 46)
        for u in (640, 1070):
            box(u - 34, u + 34, 176, 168, thick=40)
            pyramid(u, 176, 42, 168, 214)
    elif kind == 'timber':
        for cx, cy in (GL, GR):
            box(cx - 38, cx + 38, cy + 8, 150, key='wall', thick=46)
            box(cx - 48, cx + 48, cy + 14, 188, z0=150, thick=56, key='wood')
            gable(cx, cy + 14, 50, 188, 52)
            shard(cx, cy + 18, 10, 30, z0=150)
        arch_gate(150, 'wood')
        gable(863, 246, 60, 150, 78, depth=54)
        for s in (-1, 1):  # 용머리
            face([(863 + s * 52, 250, 196), (863 + s * 98, 250, 252), (863 + s * 74, 250, 190)], 'wood')
    elif kind == 'pavilion':
        box(708, 1018, 244, 108, thick=60)
        for u in (800, 866, 932):
            face([(u - 22, 245, 0), (u + 22, 245, 0), (u + 22, 245, 58), (u, 245, 78), (u - 22, 245, 58)], 'rock')
        for u in range(736, 1004, 33):
            box(u - 5, u + 5, 236, 176, z0=108, thick=10, key='glow')
        box(742, 984, 214, 172, z0=108, thick=20, key='wood')
        gable(863, 238, 150, 176, 40, depth=70, lift=16)
        box(778, 948, 222, 252, z0=206, thick=30, key='glow')
        gable(863, 232, 108, 252, 52, depth=60, lift=18)
    elif kind == 'arab':
        for cx, cy in (GL, GR):
            box(cx - 46, cx + 46, cy + 8, 212, thick=58)
            merlons(cx - 50, cx + 52, cy + 10, 212, step=24)
        arch_gate(186)
        box(820, 906, 247, 176, z0=108, thick=4, key='glow')
        cone(863, 248, 40, 112, 156, key='rock')
        merlons(806, 924, 246, 186, step=24)
        for u in (640, 1078):
            box(u - 30, u + 30, 182, 150, thick=40)
            merlons(u - 32, u + 34, 184, 150, step=22)
    elif kind == 'temple':
        for cx, cy, h in ((755, 230, 1.0), (972, 234, 1.0), (863, 226, 1.5)):
            z = 0
            for i, w in enumerate((46, 36, 27, 19)):
                nz = z + (60 if i == 0 else 30) * h
                if i or cx != 863:
                    box(cx - w, cx + w, cy + 6 - i * 3, nz, z0=z, thick=40 - i * 7)
                    box(cx - w - 7, cx + w + 7, cy + 10 - i * 3, nz + 8, z0=nz, thick=46 - i * 7, key='roof')
                z = nz + 8
            cone(cx, cy - 12, 14, z, z + 54 * h)
        arch_gate(150)
    elif kind == 'mud':
        for cx, cy in (GL, GR, (640, 176), (1085, 252)):
            h = 180 if cx in (755, 972) else 140
            round_(cx, cy, 46, h * .5, sides=10)
            round_(cx, cy, 38, h, z0=h * .5, sides=10)
            cone(cx, cy, 58, h, h + 66)
            for i in range(6):
                u = cx - 42 + i * 17
                box(u, u + 6, cy + 30, h - 24, z0=h - 32, thick=8, key='wood')
        arch_gate(150)
        box(796, 930, 248, 168, z0=150, thick=46, key='wood')
    elif kind == 'fort':
        for cx, cy in (GL, GR):
            box(cx - 36, cx + 36, cy + 8, 130, thick=48)
            for u in (cx - 30, cx + 24):
                box(u, u + 6, cy + 8, 208, z0=130, thick=6, key='wood')
            box(cx - 44, cx + 44, cy + 14, 170, z0=150, thick=56, key='wood')
            pyramid(cx, cy + 14, 52, 208, 250)
            face([(cx - 34, cy + 9, 10), (cx - 26, cy + 9, 10), (cx + 34, cy + 9, 126), (cx + 26, cy + 9, 126)], 'wood')
        arch_gate(146)
        merlons(806, 924, 246, 146, step=26)
    elif kind == 'elf':
        for cx, r, h in ((755, 34, 196), (972, 34, 196), (706, 20, 150), (1022, 20, 150), (560, 24, 128), (1180, 24, 128)):
            cy = 232 if 600 < cx < 1100 else 190
            round_(cx, cy, r, h, sides=8)
            cone(cx, cy, r * 1.2, h, h + r * 3.2, sides=8)
            shard(cx, cy + r * .6, 9, 44, z0=h * .45)
        for s in (-1, 1):
            face([(863 + s * 72, 244, 0), (863 + s * 46, 244, 0), (863 + s * 46, 244, 130), (863, 244, 196), (863, 244, 232), (863 + s * 74, 244, 150)], 'wall')
        shard(863, 248, 15, 62, z0=208)
        halo(863, 242, 130, 56, 8, a0=0, a1=math.pi)
        for u, gy in ((470, 130), (1270, 180), (615, 205), (1105, 232)):  # 거목
            round_(u, gy, 18, 170, sides=8, key='wood')
            dome(u, gy, 62, 150, key='leaf', steps=3)
    elif kind == 'bone':
        for cx, cy in (GL, GR):
            round_(cx, cy, 40, 168, sides=8, key='wall')
            for i in range(3):
                x = cx + (i - 1) * 30
                face([(x - 8, cy + 24, 160), (x + (i - 1) * 26, cy + 24, 250), (x + 8, cy + 24, 160)], 'roof')
        arch_gate(146, 'wood')
        dome(863, 252, 52, 146, key='roof', steps=3)  # 짐승 머리뼈
        for s in (-1, 1):
            face([(863 + s * 34, 268, 172), (863 + s * 118, 268, 250), (863 + s * 56, 268, 168)], 'roof')
            face([(863 + s * 12, 270, 148), (863 + s * 22, 270, 108), (863 + s * 30, 270, 150)], 'roof')
            shard(863 + s * 20, 272, 8, 20, z0=166)
    elif kind == 'dark':
        for cx, cy, h in ((755, 228, 226), (972, 232, 226), (650, 182, 172), (1080, 250, 172), (540, 134, 158), (1270, 184, 158)):
            box(cx - 34, cx + 34, cy + 8, h, thick=44)
            pyramid(cx, cy + 8, 40, h, h + 78)
            for s in (-1, 1):
                cone(cx + s * 34, cy + 12, 9, h - 20, h + 44, sides=5)
            shard(cx, cy + 14, 9, 42, z0=h * .5)
        arch_gate(170)
        cone(863, 248, 40, 170, 252, sides=6)
        shard(863, 252, 15, 48, z0=176)
    ZS = 1.0


def airship(kind):
    cx, gy = 222, 410
    deck = [(6, 420), (140, 508), (330, 510), (440, 436), (440, 350), (300, 290), (100, 292), (6, 350)]
    prism(deck, 48, key='rock', top='road')
    if kind in ('crane', 'watch', 'tent', 'thatch'):
        for dx, dy in ((-55, -12), (55, -12), (-55, 22), (55, 22)):
            round_(cx - 14 + dx, gy - 25 + dy, 9, 236, z0=48, sides=6, key='wood')
        for z in (110, 172):
            box(cx - 74, cx + 46, gy + 2, z + 10, z0=z, thick=8, key='wood')
        round_(cx - 14, gy - 20, 82, 250, z0=232, key='wood')
        if kind == 'crane':
            round_(cx - 14, gy - 20, 8, 322, z0=250, sides=6, key='wood')
            cone(cx - 14, gy - 20, 44, 290, 334)
        elif kind == 'watch':
            box(cx - 60, cx + 32, gy - 2, 300, z0=250, thick=40, key='wood')
            pyramid(cx - 14, gy - 2, 66, 300, 356)
        elif kind == 'tent':
            cone(cx - 14, gy - 20, 92, 262, 352, sides=8)
            shard(cx - 14, gy - 20, 8, 34, z0=348, key='wood')
        else:
            for dx in (-50, 22):
                box(cx + dx - 3, cx + dx + 3, gy - 12, 292, z0=250, thick=6, key='wood')
            cone(cx - 14, gy - 20, 96, 290, 350)
    elif kind == 'lighthouse':
        round_(cx - 14, gy - 20, 52, 140, z0=48)
        round_(cx - 14, gy - 20, 40, 232, z0=140)
        round_(cx - 14, gy - 20, 62, 246, z0=232)
        round_(cx - 14, gy - 20, 30, 292, z0=246)
        cone(cx - 14, gy - 20, 50, 292, 346)
    elif kind == 'pagoda':
        z = 48
        for w in (70, 56, 42):
            box(cx - 14 - w * .7, cx - 14 + w * .7, gy, z + 54, z0=z, thick=44, key='glow')
            gable(cx - 14, gy + 2, w, z + 54, 28, lift=14)
            z += 74
        cone(cx - 14, gy - 22, 9, z - 6, z + 54, key='wall')
    elif kind == 'dome':
        box(cx - 66, cx + 38, gy, 150, z0=48, thick=60)
        merlons(cx - 72, cx + 46, gy + 4, 150, step=24)
        round_(cx - 14, gy - 28, 34, 244, z0=150, sides=8)
        round_(cx - 14, gy - 28, 46, 256, z0=244, sides=8)
        dome(cx - 14, gy - 28, 38, 256)
        cone(cx - 14, gy - 28, 8, 286, 330)
    elif kind == 'gold':
        box(cx - 70, cx + 42, gy, 110, z0=48, thick=60)
        for u in (cx - 62, cx - 20, cx + 30):
            round_(u, gy - 4, 8, 196, z0=110, sides=6)
        pyramid(cx - 14, gy + 6, 78, 196, 240)
        pyramid(cx - 14, gy + 2, 52, 224, 272)
        cone(cx - 14, gy - 20, 14, 262, 336)
    elif kind == 'spire':
        round_(cx - 14, gy - 20, 56, 170, z0=48, sides=10)
        for i in range(14):  # 나선 계단
            a = math.pi * (.15 + i * .14)
            u, y = cx - 14 + 74 * math.cos(a), gy - 20 + 40 * math.sin(a)
            round_(u, y, 13, 56 + i * 11, z0=48 + i * 11, key='wood', sides=6)
        round_(cx - 14, gy - 20, 80, 222, z0=206)
        for u in (cx - 56, cx + 28):
            round_(u, gy - 4, 7, 286, z0=222, sides=6)
        cone(cx - 14, gy - 20, 64, 282, 372, sides=8)
        shard(cx - 14, gy + 16, 14, 58, z0=228)
    elif kind == 'keep':
        round_(cx - 14, gy - 20, 58, 214, z0=48, sides=8)
        round_(cx - 14, gy - 20, 76, 232, z0=214, sides=8)
        for i in range(6):
            a = 2 * math.pi * i / 6
            cone(cx - 14 + 68 * math.cos(a), gy - 20 + 38 * math.sin(a), 10, 232, 282, sides=5)
        round_(cx - 14, gy - 20, 8, 316, z0=232, sides=6, key='wood')
        shard(cx - 14, gy + 20, 13, 50, z0=130)
    # 비행선을 매는 팔과 계단
    box(cx + 30, cx + 150, gy + 4, 214 if kind != 'keep' else 228, z0=202, thick=12, key='wood')
    round_(cx + 144, gy + 6, 8, 214, z0=48, sides=6, key='wood')
    for i in range(5):
        box(318 + i * 16, 396 + i * 16, 506 + i * 2 - i * 8, 48 - i * 9, thick=16, key='road')


def tree(kind, u, gy, s=1.0):
    if kind == 'crystal':
        for dx, h in ((-14, .6), (12, .8), (0, 1.1)):
            shard(u + dx * s, gy, 11 * s, 74 * h * s, key='leaf')
        return
    if kind == 'cactus':
        round_(u, gy, 9 * s, 68 * s, sides=6, key='leaf')
        for side, z in ((-1, 26), (1, 36)):
            box(min(u, u + side * 22 * s), max(u, u + side * 22 * s), gy + 2, (z + 8) * s, z0=z * s, thick=6, key='leaf')
            round_(u + side * 22 * s, gy, 6 * s, (z + 30) * s, z0=z * s, sides=6, key='leaf')
        return
    round_(u, gy, 6 * s, 36 * s, sides=6, key='wood')
    if kind == 'pine':
        for i in range(3):
            cone(u, gy, (30 - i * 6) * s, (20 + i * 22) * s, (62 + i * 22) * s, key='leaf', sides=8)
    elif kind == 'cypress':
        cone(u, gy, 17 * s, 14 * s, 112 * s, key='leaf', sides=8)
    elif kind == 'palm':
        round_(u, gy, 5 * s, 82 * s, sides=6, key='wood')
        for i in range(6):
            a = 2 * math.pi * i / 6
            face([(u, gy + 4, 88 * s), (u + 44 * s * math.cos(a), gy + 4 + 22 * math.sin(a), 70 * s), (u + 22 * s * math.cos(a + .5), gy + 4 + 12 * math.sin(a + .5), 92 * s)], 'leaf')
    elif kind == 'acacia':
        round_(u, gy, 5 * s, 58 * s, sides=6, key='wood')
        round_(u, gy, 46 * s, 74 * s, z0=56 * s, key='leaf')
    else:
        r = 34 if kind == 'great' else 27
        dome(u, gy, r * s, 30 * s, key='leaf', steps=3)


TREES = [(30, 650), (84, 700), (30, 760), (64, 930), (176, 948), (350, 700), (402, 752), (442, 668), (52, 585), (1180, 214), (1262, 246), (1344, 214),
         (1402, 330), (1322, 392), (428, 200), (372, 236), (1070, 470), (640, 690), (828, 660), (400, 880), (470, 915)]


def ground_and_roads():
    face([(0, 0, 0), (W, 0, 0), (W, H, 0), (0, H, 0)], 'ground')
    flat([(1440, 520), (1282, 596), (1330, 650), (1180, 742), (1040, 792), (906, 884), (880, 960), (1440, 960)], 'water', .3)
    center = (770, 525)
    road((863, 232), center, 108, z=.9)
    for end, w in (((250, 420), 70), ((666, 830), 76), ((260, 800), 54), ((1080, 690), 82), ((1440, 420), 66)):
        road(center, end, w, z=.6 + w / 1000)
    road((666, 830), (640, 960), 74, z=.55)
    flat(ring_pts(*center, 128, .6, 24), 'road', 1.2)


def lower_gate(kind):
    for u in (598, 728):
        box(u - 14, u + 14, 830, 106, thick=22, key='wood' if kind in ('wood', 'thatch') else 'wall')
    if kind == 'tiled':
        box(576, 750, 828, 122, z0=100, thick=18, key='wood')
        gable(663, 832, 74, 122, 38, lift=14)
    elif kind == 'thatch':
        box(584, 742, 828, 118, z0=104, thick=18, key='wood')
        gable(663, 832, 66, 118, 34)
    elif kind == 'wood':
        box(568, 758, 828, 124, z0=108, thick=18, key='wood')
    else:
        halo(663, 826, 92, 66, 16, key='wood' if kind == 'dark' else 'wall', a0=0, a1=math.pi)
        for u in (598, 728):
            if kind == 'dark':
                cone(u, 830, 16, 106, 162, sides=5)
            elif kind == 'adobe':
                merlons(u - 20, u + 24, 832, 106, step=20)
            else:
                pyramid(u, 830, 20, 106, 136, key='wall')
    for p0, p1 in (((482, 778), (586, 830)), ((742, 818), (905, 726))):
        if kind in ('wood', 'thatch'):
            stakes(p0, p1, 34, step=19, key='wood', tip='wood')
        else:
            rampart(p0, p1, 34, cren=False)


def europe_extras():
    """지금 유럽 그림의 볼거리: 개울, 절벽 턱, 울타리, 기중기, 통, 계선탑 계단, 큰 나무 숲"""
    stream = [(1010, 300), (1085, 350), (1090, 415), (1150, 455), (1180, 520), (1250, 560), (1340, 600)]
    for a, b in zip(stream, stream[1:]):
        road_as(a, b, 40, 'rock', .35)
        road_as(a, b, 24, 'water', .4)
    for u in (1120, 1150):  # 개울 위 나무 다리
        box(u - 16, u + 16, 448 + (u - 1120) // 2, 8, thick=34, key='wood')
    for p0, p1 in (((520, 440), (740, 366)), ((962, 520), (1110, 478)), ((710, 670), (790, 772)), ((476, 232), (700, 290))):
        n = max(1, int(math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / 34))
        for i in range(n + 1):
            u, gy = p0[0] + (p1[0] - p0[0]) * i / n, p0[1] + (p1[1] - p0[1]) * i / n
            box(u - 3, u + 3, gy, 28, thick=6, key='wood')
        for z in (14, 24):
            face([(p0[0], p0[1], z), (p1[0], p1[1], z), (p1[0], p1[1], z + 4), (p0[0], p0[1], z + 4)], 'wood')
    for u, gy, r, h in ((30, 260, 46, 40), (120, 268, 40, 30), (470, 262, 52, 34), (560, 300, 38, 24), (1010, 270, 36, 30), (1300, 350, 54, 36),
                        (1410, 560, 40, 30), (900, 900, 46, 40), (960, 930, 36, 26), (860, 870, 26, 18), (690, 300, 24, 14), (330, 560, 22, 14)):
        round_(u, gy, r, h, sides=7, key='rock')
    # 선착장 기중기와 통
    round_(1108, 786, 10, 196, z0=14, sides=6, key='wood')
    face([(1108, 790, 210), (1176, 790, 168), (1176, 790, 156), (1108, 790, 190)], 'wood')
    box(1173, 1177, 792, 164, z0=82, thick=3, key='wood')
    for u, gy, z0 in ((1000, 742, 54), (1024, 752, 54), (1062, 726, 54), (1180, 668, 54), (1056, 806, 14), (74, 448, 48), (100, 462, 48), (130, 472, 48)):
        round_(u, gy, 13, z0 + 28, z0=z0, sides=10, key='wood')
    # 계선탑의 나선 계단과 팔
    for i in range(12):
        a = math.pi * (1.05 - i * .11)
        round_(208 + 72 * math.cos(a), 388 + 36 * math.sin(a), 13, 58 + i * 15, z0=48 + i * 15, key='wood', sides=6)
    box(262, 386, 410, 272, z0=260, thick=10, key='wood')
    round_(384, 412, 8, 262, z0=48, sides=6, key='wood')
    # 빽빽한 숲 (왼쪽 아래, 오른쪽 위)
    for i, (u, gy) in enumerate(((24, 560), (90, 600), (140, 660), (36, 720), (110, 760), (20, 830), (150, 870), (40, 900), (240, 940), (330, 930), (400, 700), (470, 760),
                                 (1300, 190), (1370, 170), (1420, 230), (1290, 300), (60, 190), (130, 140), (30, 110), (1420, 120))):
        for dx, dz, r in ((-22, 0, 30), (20, 6, 27), (0, 30, 34)):
            dome(u + dx, gy, r, 22 + dz + (i % 3) * 4, key='leaf', steps=3)


def road_as(p0, p1, w, key, z):
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    n = math.hypot(dx, dy) or 1
    ox, oy = -dy / n * w / 2, dx / n * w / 2
    face([(p0[0] + ox, p0[1] + oy, z), (p1[0] + ox, p1[1] + oy, z), (p1[0] - ox, p1[1] - oy, z), (p0[0] - ox, p0[1] - oy, z)], key)


def scene_of(name):
    _, gkind, akind, tkind, bkind = STYLES[name]

    def build():
        ground_and_roads()
        gate(gkind)
        airship(akind)
        lower_gate(bkind)
        # 뒤의 도시 지붕
        if name not in ('sylvanar', 'abyssalon', 'feraldia', 'americas'):
            for u, gy in ((560, 58), (650, 70), (760, 62), (980, 70), (1090, 80), (1200, 66), (1320, 56)):
                box(u - 34, u + 34, gy, 46, thick=34)
                gable(u, gy, 36, 46, 30, depth=34)
        # 협곡·바위
        if name in ('americas', 'feraldia', 'africa', 'abyssalon'):
            for u, gy, r, h in ((60, 120, 90, 96), (190, 80, 80, 72), (1370, 110, 96, 110), (1420, 250, 60, 70), (452, 300, 34, 34), (1300, 470, 30, 30)):
                round_(u, gy, r, h, sides=7, key='rock')
        for i, (u, gy) in enumerate(TREES):
            tree(tkind, u, gy, .85 + (i * 7 % 5) * .08)
        # 차원문
        round_(252, 815, 80, 12, key='road')
        for u in (210, 294):
            box(u - 12, u + 12, 800, 112, thick=22)
        halo(252, 797, 108, 58, 18, a0=0, a1=math.pi)
        halo(252, 796, 86, 40, 40, key='glow')
        for u, gy in ((78, 852), (137, 730), (222, 900), (330, 862), (372, 786), (80, 772)):
            shard(u, gy, 15, 66, key='glow' if gkind in ('elf', 'dark') else 'rock')
        # 선착장 석축, 창고, 나무 다리
        prism([(895, 690), (1035, 772), (1280, 640), (1150, 562)], 54, key='rock', top='road')
        prism([(1032, 800), (1105, 842), (1215, 784), (1340, 852), (1440, 800), (1280, 704), (1200, 744), (1160, 724)], 14, key='wood')
        for u, gy in ((1105, 848), (1215, 790), (1338, 856), (1432, 802), (1280, 708)):
            round_(u, gy, 8, 34, sides=6, key='wood')
        box(1188, 1262, 640, 112, z0=54, thick=30, key='wood')
        gable(1225, 642, 44, 112, 30)
        for u, gy in ((1010, 690), (1042, 708), (1120, 640), (1152, 622)):
            box(u - 12, u + 12, gy, 76, z0=54, thick=18, key='wood')
        # 길가 등
        for u, gy in ((757, 318), (895, 332), (690, 420), (864, 428), (591, 545), (753, 578), (1030, 552), (991, 642)):
            round_(u, gy, 4, 58, sides=6, key='wood')
            shard(u, gy, 9, 24, z0=56)
        if name == 'europe':
            europe_extras()
    return build


for _name in (sys.argv[sys.argv.index('--') + 2:] or list(STYLES)):
    render(_name, scene_of(_name))
