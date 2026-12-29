"""지금 뒷골목 그림에 맞춘 뼈대를 만들고, 그 그림을 그대로 비춰 입혀 게임 시점으로 렌더한다 (color.png, base.png).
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
    tex.extension = 'MIRROR'
    n.active = tex
    return m


ART_MAT = material('art', True)

# 게임 시점: 바닥은 그림의 0.6배로 눕고 높이는 그대로 (services/beltView.ts 와 같은 좌표)
GP = math.asin(.6 * SIN)
ZK = COS / math.cos(GP)
# 위로 갈수록 화면 바깥쪽으로 벌어지게: 바닥 좌표는 그대로 두고 건물 안쪽 옆면이 보인다
LEAN = .42
RISE = 157


def game(p):
    return Vector((p.x + LEAN * p.z * COS * (p.x - W / 2) / W, p.y, p.z * ZK))


dark = img.copy()
dark.pixels = [c * (.62 if i % 4 != 3 else 1) for i, c in enumerate(img.pixels)]
dark.pack()


# 앞을 가리는 것은 낮춰 세운다 (무늬는 원래 높이 그대로 눌러 입힌다)
SQUASH = {'w_mid_r': .4, 'w_low_l': .4, 'pillar': .55, 'side_r': .5, 'side_l': .6, 'f_left': .75, 'f_left2': .75, 'f_right': .75, 'f_right_wing': .75}


def mesh(name, faces, uvs=None, mats=None):
    sq = SQUASH.get(name, 1)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')
    for n, pts in enumerate(faces):
        f = bm.faces.new([bm.verts.new(game(Vector((p.x, p.y, p.z * sq)))) for p in pts])
        f.material_index = mats[n] if mats else 0
        src = uvs[n] if uvs and uvs[n] else pts
        for loop, p in zip(f.loops, src):
            loop[uv].uv = screen(p)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(ART_MAT)
    me.materials.append(DARK_MAT)
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    return o


dm = material('dark', True)
dm.node_tree.nodes.active.image = dark
DARK_MAT = dm


def prism(name, a, b, depth):
    """앞면 윤곽 a(3D 점들)를 뒤로 depth 만큼 민 기둥"""
    back = [p + Vector((0, depth, 0)) for p in a]
    faces, uvs, mats = [a, back[::-1]], [None, None], [0, 0]
    u0, u1 = min(p.x for p in a), max(p.x for p in a)
    front = a[0].y
    for i in range(len(a)):
        j = (i + 1) % len(a)
        q = [a[i], back[i], back[j], a[j]]
        faces.append(q)
        if abs(a[i].x - a[j].x) < 1:
            # 옆면은 원래 그림에 없다: 같은 물체의 앞면 무늬를 어둡게 빌려 쓴다
            span = max(u1 - u0 - 8, 20)
            uvs.append([Vector((u0 + 4 + min((p.y - front) * SIN, span), front, p.z)) for p in q])
            mats.append(1)
        else:
            uvs.append(None)
            mats.append(0)
    mesh(name, faces, uvs, mats)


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
house('f_left', 270, 620, 1150, 1010, 872, 810)
house('f_left2', -40, 300, 1150, 1010, 955, 930)
house('f_right', 1022, 1330, 1150, 975, 803, 715)
wall('f_right_wing', 1300, 1530, 1080, 940, 180)
# 아치 속 안벽과 맨 뒤 배경
mesh('arch_back', [[at(730, 205, 205), at(894, 205, 205), at(894, 40, 205), at(730, 40, 205)]])
mesh('backdrop', [[at(-200, 165, 165), at(W + 200, 165, 165), at(W + 200, -60, 165), at(-200, -60, 165)]])


cam = bpy.data.cameras.new('game')
cam.type = 'ORTHO'
cam.ortho_scale = W
cam.clip_end = 30000
o = bpy.data.objects.new('game', cam)
scene.collection.objects.link(o)
total = H * .6 + RISE
d = Vector((0, -math.cos(GP), math.sin(GP)))
o.location = Vector((W / 2, total / 2 / math.sin(GP), 0)) + d * 8000
o.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
scene.camera = o
OW = 1620  # 게임에서 1.5배로 깔리므로 원본 해상도 그대로
scene.render.resolution_x, scene.render.resolution_y = OW, round(total * OW / W)
scene.render.film_transparent = True
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'Standard'

# 색
scene.render.engine = 'BLENDER_WORKBENCH'
shade = scene.display.shading
shade.light = 'FLAT'
shade.color_type = 'TEXTURE'
scene.render.filepath = f'{OUT}/color.png'
bpy.ops.render.render(write_still=True)

# 가림 정보: 서 있는 것의 픽셀마다 "밑단의 그림 y(1080x720 기준)"를 R*256+G 로
bm_ = bpy.data.materials.new('base')
bm_.use_nodes = True
nt = bm_.node_tree
nt.nodes.clear()
N, L = nt.nodes.new, nt.links.new


def calc(op, a, b=None):
    n = N('ShaderNodeMath')
    n.operation = op
    for k, v in enumerate((a, b)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            n.inputs[k].default_value = v
        else:
            L(v, n.inputs[k])
    return n.outputs[0]


sep = N('ShaderNodeSeparateXYZ')
L(N('ShaderNodeNewGeometry').outputs['Position'], sep.inputs[0])
foot = calc('ROUND', calc('MULTIPLY', calc('SUBTRACT', H, calc('MULTIPLY', sep.outputs['Y'], SIN)), OW / W))
foot = calc('MULTIPLY', foot, calc('GREATER_THAN', sep.outputs['Z'], 1.5))
foot = calc('MAXIMUM', foot, 0)
col = N('ShaderNodeCombineColor')
L(calc('DIVIDE', calc('FLOOR', calc('DIVIDE', foot, 256)), 255), col.inputs[0])
L(calc('DIVIDE', calc('MODULO', foot, 256), 255), col.inputs[1])
em = N('ShaderNodeEmission')
L(col.outputs[0], em.inputs[0])
L(em.outputs[0], N('ShaderNodeOutputMaterial').inputs[0])
for ob in scene.collection.objects:
    if ob.type == 'MESH':
        for k in range(len(ob.data.materials)):
            ob.data.materials[k] = bm_
scene.render.engine = 'CYCLES'
scene.cycles.samples = 1
scene.cycles.filter_width = .01
scene.cycles.use_denoising = False
scene.render.dither_intensity = 0
scene.view_settings.view_transform = 'Raw'
scene.render.filepath = f'{OUT}/base.png'
bpy.ops.render.render(write_still=True)