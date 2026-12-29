"""신계 도시 외곽(성문) 뼈대 3종: 양의 기운 / 음의 기운 / 신의 거처.
사용: blender -b --factory-startup -P sky_gate.py -- <출력 폴더>

신계에는 성문(도시로 돌아가기), 성스러운 사냥터, 던전 입구만 둔다 (비행선·선착장·차원문·아래 문 없음).
게임 칸은 24x16(60px): 성문 (12, 6.9) · 던전 (5, 11.6) · 성스러운 사냥터 (19, 11.6).
좌표: (u, gy, z). 게임 그림에서는 (u, gy - z) 에 보인다. 화면 1440x960."""
import math
import sys
import bpy
from mathutils import Vector

OUT = sys.argv[sys.argv.index('--') + 1]
W, H = 1440, 960
FACES = []   # (점 목록, 색)

PALETTE = {
    'yang': dict(ground=(.93, .88, .72), road=(.99, .96, .86), rock=(.62, .52, .34), wall=(.98, .95, .86), roof=(.95, .66, .16), glow=(1, .86, .3), sky=(.45, .68, .93)),
    'yin': dict(ground=(.30, .30, .44), road=(.46, .46, .62), rock=(.16, .14, .24), wall=(.40, .38, .56), roof=(.20, .17, .38), glow=(.62, .50, 1), sky=(.05, .05, .13)),
    'abode': dict(ground=(.90, .92, .98), road=(1, .99, .94), rock=(.56, .60, .76), wall=(.99, .99, 1), roof=(.88, .72, .36), glow=(1, .93, .62), sky=(.62, .72, .96)),
}
P = PALETTE['yang']


# 성문 무리는 옮기고(DX, DY) 높이를 줄여(ZS) 가운데에 지붕과 후광까지 들게 한다
DX, DY, ZS = 0, 0, 1.0


def face(pts, key):
    FACES.append(([(u + DX, gy + DY, z * ZS) for u, gy, z in pts], P[key]))


def prism(foot, z, z0=0, key='wall', top=None):
    n = len(foot)
    for i in range(n):
        (a, b), (c, d) = foot[i], foot[(i + 1) % n]
        face([(a, b, z0), (c, d, z0), (c, d, z), (a, b, z)], key)
    face([(a, b, z) for a, b in foot], top or key)


def box(u0, u1, gy, z, z0=0, thick=30, key='wall'):
    prism([(u0, gy), (u1, gy), (u1, gy - thick), (u0, gy - thick)], z, z0, key)


def ring_pts(cx, cy, r, depth=.55, sides=16, phase=0):
    return [(cx + r * math.cos(2 * math.pi * i / sides + phase), cy + r * depth * math.sin(2 * math.pi * i / sides + phase)) for i in range(sides)]


def round_(cx, cy, r, z, z0=0, key='wall', depth=.55, sides=16, top=None):
    prism(ring_pts(cx, cy, r, depth, sides), z, z0, key, top)


def cone(cx, cy, r, z0, apex, key='roof', sides=12):
    ring = ring_pts(cx, cy, r, .55, sides)
    for i in range(sides):
        (a, b), (c, d) = ring[i], ring[(i + 1) % sides]
        face([(a, b, z0), (c, d, z0), (cx, cy, apex)], key)


def dome(cx, cy, r, z0, key='roof', steps=5):
    prev, pz = ring_pts(cx, cy, r), z0
    for s in range(1, steps + 1):
        a = s / steps * math.pi / 2
        ring = ring_pts(cx, cy, max(2, r * math.cos(a)))
        z = z0 + r * .9 * math.sin(a)
        for i in range(16):
            j = (i + 1) % 16
            face([(*prev[i], pz), (*prev[j], pz), (*ring[j], z), (*ring[i], z)], key)
        prev, pz = ring, z


def halo(cx, gy, cz, r, width, key='glow', a0=0, a1=2 * math.pi, sides=40):
    """세워 둔 고리(원형·초승달·후광)"""
    for i in range(sides):
        t0, t1 = a0 + (a1 - a0) * i / sides, a0 + (a1 - a0) * (i + 1) / sides
        face([(cx + rr * math.cos(t), gy, cz + rr * math.sin(t)) for rr, t in ((r, t0), (r, t1), (r - width, t1), (r - width, t0))], key)


def rays(cx, gy, cz, r0, r1, n, key='glow'):
    for i in range(n):
        t = 2 * math.pi * i / n
        d = .09
        face([(cx + r0 * math.cos(t - d), gy, cz + r0 * math.sin(t - d)), (cx + r1 * math.cos(t), gy, cz + r1 * math.sin(t)),
              (cx + r0 * math.cos(t + d), gy, cz + r0 * math.sin(t + d))], key)


def wings(cx, gy, cz, span, key='wall'):
    """양옆으로 펼친 깃 날개"""
    for side in (-1, 1):
        for i in range(7):
            a = math.radians(62 - i * 13)
            length = span * (1 - i * .07)
            tip = (cx + side * (40 + length * math.cos(a)), cz + length * math.sin(a))
            face([(cx + side * 30, gy - i, cz + 20 - i * 12), (tip[0], gy - i, tip[1]), (cx + side * 40, gy - i, cz - 14 - i * 12)], key)


def shard(cx, cy, r, h, key='glow', z0=0):
    mid = z0 + h * .6
    ring = ring_pts(cx, cy, r, .55, 6)
    for i in range(6):
        (a, b), (c, d) = ring[i], ring[(i + 1) % 6]
        face([(a, b, mid), (c, d, mid), (cx, cy, z0 + h)], key)
        face([(c, d, mid), (a, b, mid), (cx, cy, z0)], key)


def island(outline, depth=95):
    """하늘에 뜬 땅: 윗면과 아래로 좁아지는 바위"""
    n = len(outline)
    mx, my = sum(p[0] for p in outline) / n, sum(p[1] for p in outline) / n
    for i in range(n):
        (a, b), (c, d) = outline[i], outline[(i + 1) % n]
        low = depth * (1.0 if i % 2 else .55)
        e = ((a + c) / 2 * .93 + mx * .07, (b + d) / 2 * .93 + my * .07, -low)
        face([(a, b, 0), (c, d, 0), e], 'rock')
    face([(a, b, 0) for a, b in outline], 'ground')


def flat(pts, key='road', z=.6):
    face([(a, b, z) for a, b in pts], key)


def road(p0, p1, width, z=.6):
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    n = math.hypot(dx, dy) or 1
    ox, oy = -dy / n * width / 2, dx / n * width / 2
    flat([(p0[0] + ox, p0[1] + oy), (p1[0] + ox, p1[1] + oy), (p1[0] - ox, p1[1] - oy), (p0[0] - ox, p0[1] - oy)], 'road', z)


def common():
    """세 곳이 같이 쓰는 땅과 길"""
    island([(30, 300), (250, 236), (520, 262), (720, 246), (930, 260), (1190, 240), (1410, 320), (1400, 520), (1430, 700),
            (1310, 850), (1080, 892), (880, 846), (720, 900), (540, 850), (330, 890), (90, 840), (38, 640), (14, 460)])
    center = (720, 590)
    road((720, 380), center, 132, z=.7)
    road(center, (300, 704), 88, z=.65)
    road(center, (1140, 704), 88, z=.62)
    road(center, (720, 850), 70, z=.6)
    flat(ring_pts(*center, 160, .6, 24), 'road', 1.2)
    for u, gy in ((636, 486), (804, 486), (545, 655), (895, 655), (636, 712), (804, 712)):
        round_(u, gy, 5, 56, sides=6)
        shard(u, gy, 11, 34, z0=56)


def steps(cx, gy, half, n=3):
    for i in range(n):
        box(cx - half - i * 22, cx + half + i * 22, gy + i * 20, (n - i) * 8, thick=20, key='road')


def rock_mound(cx, cy):
    """던전이 파고든 바위 언덕"""
    for dx, dy, r, h in ((-108, -26, 72, 112), (108, -26, 72, 104), (-52, -60, 80, 168), (56, -62, 80, 150), (0, -82, 86, 196)):
        ring = ring_pts(cx + dx, cy + dy, r, .55, 7, dx * .03)
        for i in range(7):
            (a, b), (c, d) = ring[i], ring[(i + 1) % 7]
            face([(a, b, 0), (c, d, 0), (cx + dx + (8 if i % 2 else -6), cy + dy, h)], 'rock')


def mouth(cx, gy, half, h):
    """어두운 입구와 안쪽 빛"""
    arch = [(cx - half, gy, 0)] + [(cx - half * math.cos(math.pi * i / 10), gy, h - half + half * math.sin(math.pi * i / 10)) for i in range(11)] + [(cx + half, gy, 0)]
    FACES.append(([(a, b, c) for a, b, c in arch], (.04, .03, .07)))
    halo(cx, gy + 1, h - half, half + 13, 15, a0=0, a1=math.pi)
    shard(cx, gy + 2, half * .22, h * .42, z0=h * .2)


def dungeon(kind):
    cx, gy = 290, 690
    rock_mound(cx, gy)
    mouth(cx, gy, 58, 128)
    for s_ in (-1, 1):
        x = cx + s_ * 92
        round_(x, gy + 6, 17, 132, sides=8)
        if kind == 'yang':
            dome(x, gy + 6, 23, 132, steps=3)
        elif kind == 'yin':
            cone(x, gy + 6, 24, 132, 206, sides=6)
        else:
            dome(x, gy + 6, 23, 132, steps=3)
            shard(x, gy + 6, 9, 40, z0=158)
    steps(cx, gy + 24, 62)


def tree(cx, cy, trunk, crown, kind):
    round_(cx, cy, 8, trunk, key='rock', sides=6)
    if kind == 'yin':
        for dx, h in ((-18, .5), (16, .75), (0, 1.0)):
            shard(cx + dx, cy + 2, crown * .3, crown * 1.5 * h + 26, z0=trunk - 16)
        return
    key = 'roof' if kind == 'yang' else 'wall'
    for dx, dz, r in ((-20, 0, .72), (22, 6, .66), (0, 26, 1.0)):
        dome(cx + dx, cy, crown * r, trunk + dz - 8, key=key, steps=3)


def hunting(kind):
    """성스러운 사냥터: 신목이 둘러선 숲 입구"""
    cx, gy = 1140, 688
    round_(cx, gy - 40, 178, 5, key='road')
    for dx, dy, h, r in ((-168, -40, 80, 46), (-104, -104, 104, 54), (0, -130, 126, 66), (108, -102, 98, 54), (170, -36, 76, 46)):
        tree(cx + dx, gy + dy, h, r, kind)
    for s_ in (-1, 1):
        x = cx + s_ * 76
        round_(x, gy + 6, 15, 138, sides=8)
        shard(x, gy + 6, 13, 46, z0=138)
    halo(cx, gy + 4, 112, 90, 14, a0=0, a1=math.pi)
    halo(cx, gy + 3, 214, 24, 7)
    for u, gy_ in ((cx - 150, gy + 56), (cx + 152, gy + 50), (cx - 40, gy - 40), (cx + 46, gy - 30)):
        shard(u, gy_, 10, 38, z0=4)


def yang():
    global DX, DY, ZS
    common()
    # 태양 성문: 둥근 지붕 탑 둘, 높은 아치 위의 햇살 고리
    DX, DY, ZS = -143, 150, 1.0
    for cx in (740, 986):
        round_(cx, 232, 58, 190)
        round_(cx, 232, 68, 206, z0=190, key='roof')
        dome(cx, 232, 50, 206)
        shard(cx, 232, 10, 56, z0=250)
    box(798, 820, 244, 170)
    box(906, 928, 246, 170)
    box(798, 928, 246, 196, z0=150)
    halo(863, 248, 236, 92, 16)
    rays(863, 249, 236, 92, 138, 16)
    for u0, u1 in ((380, 690), (1040, 1350)):
        box(u0, u1, 232, 70)
        for u in range(u0 + 20, u1, 52):
            round_(u, 236, 10, 112)
            dome(u, 236, 13, 112, steps=3)
    DX, DY, ZS = 0, 0, 1.0
    dungeon('yang')
    hunting('yang')


def yin():
    global DX, DY, ZS
    common()
    # 달 성문: 뾰족한 첨탑 둘, 위에 초승달
    DX, DY, ZS = -143, 150, 1.0
    for cx in (740, 986):
        round_(cx, 232, 46, 226, sides=8)
        round_(cx, 232, 58, 242, z0=226, key='roof', sides=8)
        cone(cx, 232, 54, 242, 372, sides=8)
        for side in (-1, 1):
            round_(cx + side * 50, 244, 9, 196, key='roof', sides=6)
            cone(cx + side * 50, 244, 13, 196, 264, key='glow', sides=6)
    box(786, 816, 244, 168)
    box(910, 940, 246, 168)
    for a, b, z in ((786, 863, 232), (940, 863, 232)):
        face([(a, 247, 150), (b, 247, z), (b, 247, z - 40), (a, 247, 120)], 'roof')
    halo(863, 249, 292, 74, 26, a0=math.radians(115), a1=math.radians(385))
    for u0, u1 in ((370, 682), (1046, 1360)):
        box(u0, u1, 232, 82, key='roof')
        for u in range(u0 + 14, u1, 40):
            cone(u, 236, 12, 82, 134, key='wall', sides=6)
    DX, DY, ZS = 0, 0, 1.0
    dungeon('yin')
    hunting('yin')
    for u, gy, h, z in ((470, 520, 60, 70), (970, 500, 74, 92), (1350, 800, 52, 46), (90, 780, 66, 60)):
        shard(u, gy, 18, h, z0=z)     # 떠다니는 수정


def abode():
    global DX, DY, ZS
    common()
    # 신의 거처: 가장 크고 겹겹인 성문, 날개와 큰 후광
    DX, DY, ZS = -143, 150, .77
    for cx, r, z in ((712, 56, 208), (1014, 56, 208), (624, 34, 150), (1102, 34, 150)):
        round_(cx, 232, r, z)
        round_(cx, 232, r * 1.16, z + 16, z0=z, key='roof')
        dome(cx, 232, r * .82, z + 16)
        cone(cx, 232, r * .2, z + 16 + r * .7, z + 16 + r * 2.1, key='glow')
    box(770, 802, 246, 190)
    box(924, 956, 248, 190)
    box(770, 956, 248, 222, z0=166)
    box(806, 920, 246, 262, z0=222, key='roof')
    dome(863, 232, 62, 262)
    halo(863, 214, 318, 122, 18)
    halo(863, 215, 318, 92, 7)
    wings(863, 219, 262, 200)
    for u0, u1 in ((370, 590), (1136, 1356)):
        box(u0, u1, 232, 64)
        for u in range(u0 + 18, u1, 44):
            round_(u, 236, 9, 118, sides=8)
        box(u0, u1, 238, 134, z0=118, key='roof')
    for i, (half, gy, z) in enumerate(((150, 276, 26), (176, 302, 14), (204, 326, 6))):
        box(863 - half, 863 + half, gy, z, thick=26, key='road')
    DX, DY, ZS = 0, 0, 1.0
    dungeon('abode')
    hunting('abode')

def render(name, build):
    global P, FACES
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    P, FACES = PALETTE[name], []
    build()
    # 게임에서 보이는 그대로: 화면 위치 (u, gy - z), 앞에 있고 높은 것이 위
    for i, (pts, col) in enumerate(FACES):
        me = bpy.data.meshes.new(f'f{i}')
        me.from_pydata([Vector((u, -(gy - z), gy + z)) for u, gy, z in pts], [], [list(range(len(pts)))])
        o = bpy.data.objects.new(f'f{i}', me)
        o.color = (*col, 1)
        scene.collection.objects.link(o)
    c = bpy.data.cameras.new('c')
    c.type, c.ortho_scale, c.clip_end = 'ORTHO', W, 30000
    cam = bpy.data.objects.new('c', c)
    cam.location = (W / 2, -H / 2, 6000)
    scene.collection.objects.link(cam)
    scene.camera = cam
    scene.world = bpy.data.worlds.new('w')
    scene.world.color = P['sky']
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.view_settings.view_transform = 'Standard'
    shade = scene.display.shading
    shade.light, shade.color_type = 'STUDIO', 'OBJECT'
    shade.show_object_outline = True
    shade.show_cavity = True
    scene.render.resolution_x, scene.render.resolution_y = W, H
    scene.render.filepath = f'{OUT}/sky_{name}.png'
    bpy.ops.render.render(write_still=True)


for key, fn in (('yang', yang), ('yin', yin), ('abode', abode)):
    render(key, fn)
