"""유럽 성문 그림(1440x960)에 맞춘 뼈대.
사용: blender -b --factory-startup -P gate3d.py -- <출력 폴더>

좌표: (u, gy, z) — u 가로, gy 바닥에 닿는 그림의 세로 줄, z 높이. 그림에서는 (u, gy - z) 에 보인다."""
import math
import sys
import bpy
from mathutils import Vector

OUT = sys.argv[sys.argv.index('--') + 1]
W, H = 1440, 960

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
SOLIDS = []   # 면 목록: [(u, gy, z), ...]


def prism(foot, z, z0=0):
    """바닥 다각형을 z0 에서 z 까지 세운다"""
    n = len(foot)
    for i in range(n):
        (a, b), (c, d) = foot[i], foot[(i + 1) % n]
        SOLIDS.append([(a, b, z0), (c, d, z0), (c, d, z), (a, b, z)])
    SOLIDS.append([(a, b, z) for a, b in foot])


def wall(p0, p1, z, thick=34):
    """앞 밑단 선 p0-p1 에서 뒤로 thick 만큼 두꺼운 벽"""
    prism([p0, p1, (p1[0], p1[1] - thick), (p0[0], p0[1] - thick)], z)


def round_(cx, cy, r, z, z0=0, depth=.55, sides=12, apex=0):
    ring = [(cx + r * math.cos(2 * math.pi * i / sides), cy + r * depth * math.sin(2 * math.pi * i / sides)) for i in range(sides)]
    prism(ring, z, z0)
    if apex:
        for i in range(sides):
            (a, b), (c, d) = ring[i], ring[(i + 1) % sides]
            SOLIDS.append([(a, b, z), (c, d, z), (cx, cy, apex)])


# 성문: 둥근 탑 둘과 가운데 벽(아치 구멍)
for cx, cy in ((755, 228), (972, 232)):
    round_(cx, cy, 50, 190)
    round_(cx, cy, 58, 212, z0=190)          # 총안 테두리
prism([(803, 238), (824, 240), (824, 210), (803, 210)], 160)
prism([(902, 242), (924, 244), (924, 214), (902, 214)], 160)
prism([(824, 240), (902, 242), (902, 212), (824, 210)], 160, z0=92)
# 성벽
wall((400, 82), (706, 232), 112)
wall((1020, 246), (1128, 254), 112)
wall((1128, 254), (1420, 92), 112)
# 왼쪽 비행선 탑: 돌 기단, 나무 탑, 위 원판
prism([(6, 420), (140, 508), (330, 510), (440, 436), (440, 350), (300, 290), (100, 292), (6, 350)], 48)
for dx, dy in ((-55, -12), (55, -12), (-55, 22), (55, 22)):
    round_(208 + dx, 385 + dy, 8, 248, z0=48, sides=6)
round_(208, 390, 78, 262, z0=232)
round_(208, 390, 7, 330, z0=262, sides=6)
for u in (292, 376):
    round_(u, 420, 8, 270 if u == 376 else 200, z0=48, sides=6)
# 선착장 석축과 나무 다리
prism([(895, 690), (1035, 772), (1280, 640), (1150, 562)], 62)
prism([(1032, 800), (1105, 842), (1215, 784), (1340, 852), (1442, 800), (1280, 704), (1200, 744), (1160, 724)], 14)
prism([(1228, 604), (1262, 604), (1262, 584), (1228, 584)], 130, z0=62)
# 아래 돌문: 기둥 둘과 윗돌
for u in (598, 728):
    prism([(u - 13, 830), (u + 13, 830), (u + 13, 808), (u - 13, 808)], 106)
prism([(611, 826), (715, 826), (715, 810), (611, 810)], 122, z0=98)
# 낮은 돌담
wall((482, 778), (586, 830), 34, 20)
wall((742, 818), (905, 726), 34, 20)
wall((200, 612), (330, 656), 30, 18)
# 차원문
for u in (205, 298):
    prism([(u - 13, 800), (u + 13, 800), (u + 13, 778), (u - 13, 778)], 118)
prism([(192, 798), (311, 798), (311, 780), (192, 780)], 150, z0=110)
for u, gy in ((78, 852), (137, 730), (222, 900), (330, 862), (372, 786), (80, 772)):
    round_(u, gy, 14, 52, sides=6, apex=70)
# 가로등
for u, gy in ((757, 318), (895, 332), (690, 420), (864, 428), (591, 545), (753, 578), (1030, 552), (991, 642)):
    round_(u, gy, 4, 62, sides=6)
    round_(u, gy, 10, 76, z0=62, sides=6)


def add(name, pts):
    me = bpy.data.meshes.new(name)
    me.from_pydata([Vector(p) for p in pts], [], [list(range(len(pts)))])
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)


def build(place):
    for o in list(scene.collection.objects):
        bpy.data.objects.remove(o)
    add('ground', [place(p) for p in ((0, 0, 0), (W, 0, 0), (W, H, 0), (0, H, 0))])
    for i, pts in enumerate(SOLIDS):
        add(f's{i}', [place(p) for p in pts])


def camera(loc, look, ortho=None, lens=None):
    c = bpy.data.cameras.new('c')
    o = bpy.data.objects.new('c', c)
    scene.collection.objects.link(o)
    c.clip_end = 30000
    if ortho:
        c.type = 'ORTHO'
        c.ortho_scale = ortho
    else:
        c.lens = lens
    o.location = loc
    o.rotation_euler = (look - loc).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = o


scene.render.engine = 'BLENDER_WORKBENCH'
scene.view_settings.view_transform = 'Standard'
shade = scene.display.shading
shade.light = 'STUDIO'
shade.color_type = 'SINGLE'
shade.single_color = (.62, .62, .66)
shade.show_object_outline = True
shade.show_cavity = True

# 1) 비스듬히 본 뼈대 (진짜 3D)
build(lambda p: Vector((p[0], -p[1] * 1.3, p[2])))
scene.render.resolution_x, scene.render.resolution_y = 1440, 960
camera(Vector((W / 2 + 560, -H * 1.3 - 900, 1250)), Vector((W / 2, -H * .62, 0)), lens=50)
scene.render.filepath = f'{OUT}/clay.png'
bpy.ops.render.render(write_still=True)

# 2) 그림과 같은 시점 (그림 위에 겹쳐 맞춤을 확인)
build(lambda p: Vector((p[0], -(p[1] - p[2]), p[1] + p[2] if p[2] else 0)))
scene.render.film_transparent = True
camera(Vector((W / 2, -H / 2, 5000)), Vector((W / 2, -H / 2, 0)), ortho=W)
bpy.data.objects.remove(scene.collection.objects['ground'])
scene.render.filepath = f'{OUT}/front.png'
bpy.ops.render.render(write_still=True)
