"""지금 뒷골목 그림에 맞춘 뼈대를 만들고, 그 그림을 그대로 비춰 입힌다.
사용: blender -b --factory-startup -P alley3d.py -- <그림.png> <출력 폴더>

좌표는 그림을 1620x1080 으로 놓고 잰 값 (u 가로, v 세로).
그림의 카메라를 '내려다보는 각 PITCH 의 평행 투영'으로 보고, 화면 좌표를 3D 로 되돌린다."""
import math
import sys
import bmesh
import bpy
from mathutils import Vector

ART, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
W, H = 1620, 1080
P = math.radians(55)
SIN, COS = math.sin(P), math.cos(P)


def ground(u, v):
    """화면의 (u, v) 가 바닥일 때의 3D 자리"""
    return Vector((u, (H - v) / SIN, 0))


def at(u, v, foot):
    """밑단이 foot 줄인 세운 면 위의 (u, v)"""
    g = ground(u, foot)
    g.z = (foot - v) / COS
    return g


def screen(p):
    return (p.x / W, (p.y * SIN + p.z * COS) / H)


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
img = bpy.data.images.load(ART)


def material(name, textured):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    tex = n.new('ShaderNodeTexImage')
    tex.image = img
    tex.extension = 'EXTEND'
    n.active = tex
    return m


ART_MAT = material('art', True)


def mesh(name, faces):
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')
    for pts in faces:
        f = bm.faces.new([bm.verts.new(p) for p in pts])
        for loop, p in zip(f.loops, pts):
            loop[uv].uv = screen(p)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(ART_MAT)
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    return o


def prism(name, a, b, depth):
    """앞면 윤곽 a(3D 점들)를 뒤로 depth 만큼 민 기둥"""
    back = [p + Vector((0, depth, 0)) for p in a]
    faces = [a, back[::-1]]
    for i in range(len(a)):
        j = (i + 1) % len(a)
        faces.append([a[i], back[i], back[j], a[j]])
    mesh(name, faces)


def wall(name, u0, u1, foot, top, thick=34):
    """top 은 앞면 윗선의 v"""
    prism(name, [at(u0, foot, foot), at(u1, foot, foot), at(u1, top, foot), at(u0, top, foot)], None, thick)


def house(name, u0, u1, foot, eave, apex, back):
    """박공이 앞을 보는 집. back = 지붕 마루 뒤끝의 화면 v"""
    mid = (u0 + u1) / 2
    front = [at(u0, foot, foot), at(u1, foot, foot), at(u1, eave, foot), at(mid, apex, foot), at(u0, eave, foot)]
    depth = max((apex - back) / SIN, 40)
    prism(name, front, None, depth)


def run(name, u0, u1, vfar, vnear, height):
    """앞뒤로 뻗은 담 (vfar, vnear = 바닥선의 뒤끝·앞끝 v)"""
    a = [ground(u0, vnear), ground(u1, vnear)]
    top = [p + Vector((0, 0, height / COS)) for p in a]
    prism(name, [a[0], a[1], top[1], top[0]], None, (vnear - vfar) / SIN)


# 바닥
mesh('ground', [[ground(-200, H + 200), ground(W + 200, H + 200), ground(W + 200, 150), ground(-200, 150)]])

# 뒤쪽 집
house('h_left', 0, 268, 350, 185, 30, -40)
house('h_chimney', 345, 676, 482, 285, 95, 0)
wall('chimney', 455, 545, 484, 62, 50)
house('h_right', 948, 1205, 280, 165, 25, -40)
wall('chimney2', 1062, 1124, 282, 4, 40)
# 안쪽 아치 건물: 양 기둥 + 위쪽
wall('arch_l', 678, 736, 272, 0, 70)
wall('arch_r', 888, 946, 272, 0, 70)
prism('arch_top', [at(736, 135, 272), at(888, 135, 272), at(888, 0, 272), at(736, 0, 272)], None, 70)
# 좌우 끝 집 (옆으로 선 것)
house('h_east', 1425, 1640, 548, 300, 120, 40)
house('h_west', -20, 236, 785, 520, 330, 270)
wall('far_l', 272, 400, 340, 70, 40)
wall('far_r', 1210, 1430, 278, 20, 40)
# 담장
wall('w_up_r', 945, 1412, 448, 282)
wall('w_mid_r', 950, 1496, 634, 535)
wall('w_up_l', 220, 640, 655, 488)
wall('w_low_l', 135, 606, 902, 802)
wall('pillar', 604, 662, 968, 788, 56)
run('side_r', 956, 1012, 634, 975, 92)
run('side_l', 640, 676, 482, 660, 82)
# 통·상자
for i, (u0, v0, u1, v1) in enumerate([(688, 440, 742, 520), (678, 526, 730, 610), (874, 314, 922, 376), (888, 378, 930, 436),
                                      (896, 763, 962, 845), (914, 872, 966, 942), (660, 845, 714, 918), (1038, 418, 1098, 488),
                                      (446, 620, 575, 694), (578, 622, 632, 690)]):
    mid = v1 - (v1 - v0) * .38
    wall(f'prop{i}', u0, u1, v1, mid, (mid - v0) / SIN)
# 앞쪽 집 (화면 아래로 벽이 이어진다)
house('f_left', 270, 620, 1180, 960, 822, 760)
house('f_left2', -40, 300, 1180, 960, 905, 880)
house('f_right', 1022, 1330, 1180, 900, 728, 640)
wall('f_right_wing', 1300, 1530, 1080, 900, 180)


def camera(pitch, yaw, lens, name):
    cam = bpy.data.cameras.new(name)
    o = bpy.data.objects.new(name, cam)
    scene.collection.objects.link(o)
    target = ground(W / 2, H / 2)
    d = Vector((math.sin(yaw) * math.cos(pitch), -math.cos(yaw) * math.cos(pitch), math.sin(pitch)))
    if lens:
        cam.lens = lens
        cam.sensor_width = 36
        dist = W * lens / 36
    else:
        cam.type = 'ORTHO'
        cam.ortho_scale = W
        dist = 4000
    cam.clip_end = 20000
    o.location = target + d * dist
    o.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = o
    return o


scene.render.engine = 'BLENDER_WORKBENCH'
scene.render.resolution_x, scene.render.resolution_y = W, H
scene.view_settings.view_transform = 'Standard'
shade = scene.display.shading
scene.world = bpy.data.worlds.new('w')
scene.world.color = (0.02, 0.02, 0.05)


def render(name, pitch, yaw=0, lens=None, clay=False):
    camera(math.radians(pitch), math.radians(yaw), lens, name)
    shade.light = 'STUDIO' if clay else 'FLAT'
    shade.color_type = 'SINGLE' if clay else 'TEXTURE'
    shade.single_color = (0.62, 0.62, 0.66)
    shade.show_object_outline = clay
    shade.show_cavity = clay
    scene.render.filepath = f'{OUT}/{name}.png'
    bpy.ops.render.render(write_still=True)


render('clay_match', 55, clay=True)       # 그림과 같은 시점의 뼈대
render('clay_turn', 45, 18, 60, clay=True)  # 옆에서 본 뼈대
render('art_match', 55)                    # 같은 시점에 그림을 입힌 것 (원본과 같아야 한다)
render('art_low', 40, 0, 60)               # 낮은 시점 + 원근
render('art_turn', 45, 14, 60)             # 옆으로 돌린 시점
