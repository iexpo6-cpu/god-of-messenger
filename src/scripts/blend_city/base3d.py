"""기지 그림(1024x1024)에 맞춘 성벽·탑 뼈대. 바닥은 눕히지 않고 벽과 탑만 높인다.
사용: blender -b --factory-startup -P base3d.py -- <그림.png> <출력 폴더>

뼈대 좌표: (u, gy, z) — u 가로, gy 바닥에 닿는 그림의 세로 줄, z 높이.
원본 그림에서는 (u, v = gy - z) 에 보인다. 게임 그림은 (u, gy - z * TALL) 에 놓는다."""
import math
import sys
import bmesh
import bpy
from mathutils import Vector

ART, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
W = H = 1024
PAD = 90          # 높아진 지붕이 올라갈 위쪽 여백
TALL = 1.55       # 높이를 이만큼 올린다

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
img = bpy.data.images.load(ART)


def material(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    t = n.new('ShaderNodeTexImage')
    t.image = img
    t.extension = 'EXTEND'
    n.active = t
    return m


MAT = material('art')
SOLIDS = []       # 면 목록: [(u, gy, z), ...]


def box(u0, u1, gy0, gy1, h):
    """gy0 = 뒤, gy1 = 앞"""
    top = [(u0, gy0, h), (u1, gy0, h), (u1, gy1, h), (u0, gy1, h)]
    front = [(u0, gy1, 0), (u1, gy1, 0), (u1, gy1, h), (u0, gy1, h)]
    SOLIDS.append([front, top])


def tower(cx, cy, r, h, apex=0, depth=.6, sides=8):
    ring = [(cx + r * math.cos(a), cy + r * depth * math.sin(a)) for a in [math.pi * (2 * i + 1) / sides for i in range(sides)]]
    faces = []
    for i in range(sides):
        (a, b), (c, d) = ring[i], ring[(i + 1) % sides]
        if b + d >= 2 * cy - 1:      # 앞쪽 면만
            faces.append([(a, b, 0), (c, d, 0), (c, d, h), (a, b, h)])
    if apex:
        eave = [(cx + (p - cx) * 1.1, cy + (q - cy) * 1.1, h) for p, q in ring]
        for i in range(sides):
            faces.append([eave[i], eave[(i + 1) % sides], (cx, cy, apex)])
    else:
        faces.append([(p, q, h) for p, q in ring])
    SOLIDS.append(faces)


# 북쪽·남쪽 성벽, 좌우 성벽
box(150, 874, 148, 188, 46)
box(150, 414, 909, 944, 55)
box(610, 874, 909, 944, 55)
box(98, 134, 190, 935, 46)
box(890, 926, 190, 935, 46)
# 북쪽 망루, 좌우 망루
for cx in (390, 646):
    tower(cx, 178, 31, 66, depth=.7)
for cx in (115, 910):
    tower(cx, 436, 38, 55, depth=.7)
    tower(cx, 670, 38, 55, depth=.7)
# 성문: 양쪽 사각 탑과 가운데
box(413, 468, 912, 954, 100)
box(556, 612, 912, 954, 100)
box(468, 556, 912, 944, 93)
# 네 모서리 탑 (뾰족 지붕)
for cx in (115, 909):
    tower(cx, 184, 39, 88, apex=136)
    tower(cx, 930, 39, 88, apex=137)


def add(name, pts, place, uv_of):
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')
    f = bm.faces.new([bm.verts.new(place(p)) for p in pts])
    for loop, p in zip(f.loops, pts):
        u, v = uv_of(p)
        loop[uv].uv = (u / W, 1 - v / H)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(MAT)
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    return o


def clear():
    for o in list(scene.collection.objects):
        bpy.data.objects.remove(o)


def build(place):
    clear()
    ground = [(0, 0, 0), (W, 0, 0), (W, H, 0), (0, H, 0)]
    add('ground', ground, place, lambda p: (p[0], p[1]))
    for i, faces in enumerate(SOLIDS):
        for k, pts in enumerate(faces):
            add(f's{i}_{k}', pts, place, lambda p: (p[0], p[1] - p[2]))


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

# 1) 뼈대: 진짜 3D 를 비스듬히 본 것
build(lambda p: Vector((p[0], -p[1], p[2] if p[2] else 0)))
shade.light = 'STUDIO'
shade.color_type = 'SINGLE'
shade.single_color = (.62, .62, .66)
shade.show_object_outline = True
shade.show_cavity = True
scene.render.resolution_x = scene.render.resolution_y = 1024
camera(Vector((W / 2 + 500, -H - 850, 1150)), Vector((W / 2, -H / 2 - 30, 0)), lens=52)
scene.render.filepath = f'{OUT}/clay.png'
bpy.ops.render.render(write_still=True)

# 2) 게임 그림: 바닥은 그대로, 높이만 TALL 배. 앞(gy 큰) 것이 위에 덮인다
build(lambda p: Vector((p[0], -(p[1] - p[2] * TALL), p[1] + p[2] if p[2] else 0)))
shade.light = 'FLAT'
shade.color_type = 'TEXTURE'
shade.show_object_outline = False
shade.show_cavity = False
scene.render.resolution_x, scene.render.resolution_y = W, H + PAD
camera(Vector((W / 2, -(H - PAD) / 2, 5000)), Vector((W / 2, -(H - PAD) / 2, 0)), ortho=H + PAD)
scene.render.filepath = f'{OUT}/tall.png'
bpy.ops.render.render(write_still=True)
