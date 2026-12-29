import bpy, json, math, os, random, bmesh, sys
# blender -b --factory-startup -P scene.py -- <layout.json> <출력 폴더(ground.png 있음)> <hanok|gable|flat>
LAYOUT, D, FAM = sys.argv[sys.argv.index('--') + 1:]; L = json.load(open(LAYOUT)); S = 100.0; random.seed(5)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
mats = {}
def mat(name, rgb, emit=False):
    if name in mats: return mats[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; n.clear(); o = n.new('ShaderNodeOutputMaterial')
    s = n.new('ShaderNodeEmission' if emit else 'ShaderNodeBsdfDiffuse'); s.inputs['Color'].default_value = (*rgb, 1); m.node_tree.links.new(s.outputs[0], o.inputs[0]); mats[name] = m; return m
srgb = lambda h: tuple(((int(h[i:i + 2], 16) / 255) ** 2.2) for i in (0, 2, 4))
objs = []  # (물체, 밑단 y)
def mesh(verts, faces, m, base, smooth=False):
    """verts: 게임 좌표 (x, y, 높이)"""
    me = bpy.data.meshes.new('m'); me.from_pydata([(x / S, -y / S, z / S) for x, y, z in verts], [], faces); me.update()
    b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free()
    o = bpy.data.objects.new('o', me); me.materials.append(m); sc.collection.objects.link(o)
    if smooth:
        for p in me.polygons: p.use_smooth = True
    objs.append((o, base)); return o
def box(x0, y0, x1, y1, z0, z1, m, base):
    v = [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
    return mesh(v, [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], m, base)
def cyl(x, y, r, z0, z1, m, base, r2=None, n=14):
    r2 = r if r2 is None else r2; v = [(x + math.cos(2 * math.pi * i / n) * q, y + math.sin(2 * math.pi * i / n) * q, z) for q, z in ((r, z0), (r2, z1)) for i in range(n)]
    return mesh(v, [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], m, base)
def ball(x, y, z, r, m, base, flat=.8):
    n, k = 14, 8; v = []
    for j in range(k + 1):
        t = math.pi * j / k
        for i in range(n): a = 2 * math.pi * i / n; w = r * (1 + random.uniform(-.06, .06)); v.append((x + math.sin(t) * math.cos(a) * w, y + math.sin(t) * math.sin(a) * w, z + math.cos(t) * w * flat))
    return mesh(v, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(k) for i in range(n)], m, base, True)
wood, plaster, dark = mat('wood', srgb('6b4528')), mat('plaster', srgb('d9c49a')), mat('dark', srgb('3b2718'))
redw, green = mat('redw', srgb('8e3b2c')), mat('green', srgb('3d6b58'))
tile, thatch, stone = mat('tile', srgb('3f4654')), mat('thatch', srgb('c9a75a')), mat('stone', srgb('a39b88'))
mat('gtile', srgb('8a4436'))
if FAM == 'flat': mat('flatwall', srgb('d8bd8e'))
leaf, leaf2, cloth = mat('leaf', srgb('4f7a35')), mat('leaf2', srgb('5f8a40')), mat('cloth', srgb('dcc8a0'))
def house(h):
    x, f, w, d, wa, ro = h['x'], h['front'], h['w'], h['d'], h['wall'], h['roof']; b = f; k = f - d
    box(x - w / 2 - 6, k - 4, x + w / 2 + 6, f + 4, 0, 8, stone, b); box(x - w / 2, k, x + w / 2, f, 8, 8 + wa, plaster, b)
    wood = mats['redw'] if h.get('red') else mats['wood']
    n = 7 if h.get('red') else 5
    for i in range(n): px = x - w / 2 + w * i / (n - 1); box(px - 3, f - 2, px + 3, f + 2, 8, 8 + wa, wood, b)
    box(x - w / 2, f - 1, x + w / 2, f + 2, 8 + wa - 6, 8 + wa, wood, b); box(x - 15, f - 1, x + 15, f + 2.5, 8, 8 + wa - 8, dark, b)
    for s in (-1, 1): box(x + s * w * .32 - 13, f - 1, x + s * w * .32 + 13, f + 2.5, 26, 8 + wa - 12, dark, b)
    if h.get('two'):
        box(x - w / 2 - 6, f - 2, x + w / 2 + 6, f + 9, 44, 48, wood, b); box(x - w / 2 - 6, f + 6, x + w / 2 + 6, f + 9, 58, 61, wood, b)
        for i in range(9): px = x - w / 2 - 4 + (w + 8) * i / 8; box(px - 1.5, f + 6, px + 1.5, f + 9, 44, 61, wood, b)
        for s in (-1, 0, 1): box(x + s * w * .3 - 12, f - 1, x + s * w * .3 + 12, f + 2.5, 60, 82, dark, b)
    o = 20; z = 8 + wa - 4; X0, X1, Y0, Y1 = x - w / 2 - o, x + w / 2 + o, k - o, f + o; cy = (k + f) / 2
    if FAM == 'gable':
        # 박공지붕 + 굴뚝
        rr = ro * 1.15
        mesh([(X0, Y0, z), (X1, Y0, z), (X1, Y1, z), (X0, Y1, z), (X0 + 14, cy, z + rr), (X1 - 14, cy, z + rr)], [(0, 1, 5, 4), (3, 2, 5, 4), (0, 3, 4), (1, 2, 5), (0, 1, 2, 3)], mat('thatch' if h['kind'] == 'thatch' else 'gtile'), b)
        box(x + w * .26, cy - 12, x + w * .26 + 15, cy + 2, z, z + rr + 14, stone, b)
        if h.get('red') or h.get('tier') == 2:
            box(x - 24, cy - 14, x + 24, cy + 26, z, z + rr + 34, mats['plaster'], b); cyl(x, cy + 6, 34, z + rr + 34, z + rr + 92, mat('gtile'), b, 1, 6)
    elif FAM == 'flat':
        # 평지붕 + 난간, 큰 집은 돔
        box(X0 + 8, Y0 + 8, X1 - 8, Y1 - 8, z, z + 12, mats['plaster'], b)
        for bx0, by0, bx1, by1 in ((X0 + 8, Y0 + 8, X1 - 8, Y0 + 16), (X0 + 8, Y1 - 16, X1 - 8, Y1 - 8), (X0 + 8, Y0 + 8, X0 + 16, Y1 - 8), (X1 - 16, Y0 + 8, X1 - 8, Y1 - 8)):
            box(bx0, by0, bx1, by1, z + 12, z + 22, stone, b)
        if h.get('red') or h.get('tier') == 2 or h['kind'] == 'thatch':
            r = min(w, d) * (.34 if h.get('red') or h.get('tier') == 2 else .26); ball(x, cy, z + 14, r, mat('dome', srgb('3f8f8a')), b, .9); cyl(x, cy, 2.5, z + 14 + r * .8, z + 14 + r * 1.3, dark, b)
    elif h['kind'] == 'tile':
        # 팔작지붕: 처마가 살짝 들린 두 단
        def roof(X0, X1, Y0, Y1, z, ro, w, d):
            mx, my = w * .22, d * .26; z1 = z + ro * .45
            v = [(X0, Y0, z + 9), (x, Y0, z), (X1, Y0, z + 9), (X1, Y1, z + 9), (x, Y1, z), (X0, Y1, z + 9), (X0 + mx, Y0 + my, z1), (X1 - mx, Y0 + my, z1), (X1 - mx, Y1 - my, z1), (X0 + mx, Y1 - my, z1), (X0 + mx, cy, z + ro), (X1 - mx, cy, z + ro)]
            mesh(v, [(0, 1, 7, 6), (1, 2, 7), (2, 3, 8, 7), (3, 4, 8), (4, 5, 9, 8), (5, 0, 6, 9), (6, 7, 11, 10), (8, 9, 10, 11), (7, 8, 11), (9, 6, 10), (0, 1, 2, 3, 4, 5)], mat('tile', None), b)
            box(X0 + mx - 3, cy - 4, X1 - mx + 3, cy + 4, z + ro - 3, z + ro + 5, mat('dark', None), b)
        if h.get('tier') == 2:
            roof(X0, X1, Y0, Y1, z, ro * .55, w, d); q = .62; W2, D2 = w * q, d * q; z2 = z + ro * .28
            box(x - W2 / 2, cy - D2 / 2, x + W2 / 2, cy + D2 / 2, z2, z2 + 46, mats['green'], b)
            for i in range(7): px = x - W2 / 2 + W2 * i / 6; box(px - 3, cy + D2 / 2 - 2, px + 3, cy + D2 / 2 + 2, z2, z2 + 46, wood, b)
            roof(x - W2 / 2 - 24, x + W2 / 2 + 24, cy - D2 / 2 - 22, cy + D2 / 2 + 22, z2 + 42, ro, W2, D2)
        else: roof(X0, X1, Y0, Y1, z, ro, w, d)
    else:
        v, F = [], []; n = 10; rings = [(1.0, 0), (.96, .3), (.82, .62), (.6, .86), (.3, 1.0)]
        for q, t in rings:
            for i in range(4 * n):
                a = 2 * math.pi * i / (4 * n); e = 4; c, s = math.cos(a), math.sin(a); r = (abs(c) ** e + abs(s) ** e) ** (-1 / e)
                v.append((x + c * r * (w / 2 + o) * (.45 + .55 * q), cy + s * r * (d / 2 + o) * q, z + ro * t))
        N = 4 * n
        for j in range(len(rings) - 1): F += [(j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i) for i in range(N)]
        F += [tuple(range(N)), tuple(range(N * (len(rings) - 1), N * len(rings)))]; mesh(v, F, mat('thatch', None), b, True)
    if h.get('awning'):
        ax = x - w * .25; mesh([(ax - 38, f, 54), (ax + 38, f, 54), (ax + 42, f + 34, 40), (ax - 42, f + 34, 40)], [(0, 1, 2, 3)], cloth, b + 34)
        for s in (-38, 38): box(ax + s - 2, f + 30, ax + s + 2, f + 34, 0, 41, wood, b + 34)
        box(ax - 34, f + 12, ax + 34, f + 30, 0, 18, wood, b + 34)
_mat = mat
def mat(name, rgb=None, emit=False): return mats[name] if name in mats else _mat(name, rgb, emit)
def temple(h):
    x, f, w, d = h['x'], h['front'], h['w'], h['d']; b = f; k = f - d
    main = h.get('red'); wa = h['wall'] + (22 if main else 6); ro = h['roof']
    marble, gold = mat('marble', srgb('eeeadc')), mat('gold', srgb('d8b04a'))
    roofm = mat('sroof', srgb('6f9fc8')); dome = mat('sdome', srgb('e0bb55'))
    box(x - w / 2 - 8, k - 6, x + w / 2 + 8, f + 6, 0, 8, marble, b); box(x - w / 2 - 3, k - 2, x + w / 2 + 3, f + 3, 8, 15, marble, b)
    box(x - w / 2 + 14, k + 6, x + w / 2 - 14, f - 16, 15, 15 + wa, marble, b); box(x - 15, f - 17, x + 15, f - 14, 15, 15 + wa - 10, dark, b)
    n = 8 if main else 6
    for i in range(n):
        px = x - w / 2 + 8 + (w - 16) * i / (n - 1)
        cyl(px, f - 6, 6, 15, 15 + wa, marble, b, 5); box(px - 8, f - 13, px + 8, f + 1, 15 + wa - 5, 15 + wa, gold, b)
    z = 15 + wa; box(x - w / 2 - 6, k - 2, x + w / 2 + 6, f + 6, z, z + 9, marble, b); box(x - w / 2 - 7, f + 5, x + w / 2 + 7, f + 7, z + 3, z + 6, gold, b)
    z += 9; cy = (k + f) / 2
    if main or h['kind'] == 'thatch':
        r = min(w * .28, d * .62) * (1.25 if main else 1)
        cyl(x, cy, r, z, z + r * .55, marble, b, n=24)
        for i in range(10): a = math.pi * i / 9; cyl(x + math.cos(a) * r, cy + math.sin(a) * r, 3.5, z, z + r * .55, gold, b)
        ball(x, cy, z + r * .55, r * 1.04, dome, b, 1.0); cyl(x, cy, 4, z + r * 1.5, z + r * 2.1, gold, b, .5)
        if main:
            for s in (-1, 1):
                ox = x + s * (w / 2 - 18); cyl(ox, cy, 16, z, z + 34, marble, b); ball(ox, cy, z + 34, 17, dome, b, 1.0); cyl(ox, cy, 2.5, z + 48, z + 70, gold, b, .5)
                for j in range(5):  # 지붕 위 날개
                    bx = x + s * (r + 8 + j * 15); mesh([(bx - s * 8, cy, z), (bx + s * 20, cy, z + 58 - j * 9), (bx + s * 12, cy, z - 2)], [(0, 1, 2)], marble, b)
    else:
        rr = ro * .8
        mesh([(x - w / 2 - 10, f + 8, z), (x + w / 2 + 10, f + 8, z), (x, f + 8, z + rr), (x - w / 2 - 10, k - 4, z), (x + w / 2 + 10, k - 4, z), (x, k - 4, z + rr)],
             [(0, 1, 2), (3, 4, 5), (0, 2, 5, 3), (1, 2, 5, 4), (0, 1, 4, 3)], roofm, b)
        mesh([(x - w * .3, f + 9, z + 5), (x + w * .3, f + 9, z + 5), (x, f + 9, z + rr * .68)], [(0, 1, 2)], marble, b)
        cyl(x, f + 6, 6, z + rr - 2, z + rr + 14, gold, b, .5)
def cloud(x, y, z, r, base):
    c = mat('cloud', srgb('ffffff'))
    for dx, dy, s in ((0, 0, 1), (-.9, .15, .7), (.95, .1, .75), (-1.65, .3, .45), (1.7, .25, .42), (.35, -.35, .65)):
        ball(x + dx * r, y + dy * r, z, r * s, c, base, .42)
def islet(x, y, r, z):
    rock, grass = mat('rock', srgb('8d7b70')), mat('leaf2')
    cyl(x, y, 3, z - r * 1.5, z, rock, 0, r * .95, 9); cyl(x, y, r, z, z + 9, grass, 0, n=18); cyl(x, y, r * .72, z + 9, z + 14, mat('marble', srgb('eeeadc')), 0, n=18)
    for i in range(6): a = 2 * math.pi * i / 6; cyl(x + math.cos(a) * r * .5, y + math.sin(a) * r * .5, 4, z + 14, z + 56, mat('marble'), 0)
    ball(x, y, z + 56, r * .62, mat('sdome', srgb('e0bb55')), 0, .6); cyl(x, y, 3, z + 56 + r * .3, z + 56 + r * .75, mat('gold', srgb('d8b04a')), 0, .5)
    cloud(x + r * .3, y + 10, z - r * 1.4, r * .6, 0)
SKY = FAM == 'sky'
for h in L['houses']: (temple if SKY else house)(h)
x, y = L['fountain']; water = mat('water', srgb('7fc4d8'))
cyl(x, y, 62, 0, 18, stone, y + 60, n=28); cyl(x, y, 54, 18, 19, water, y + 60, n=28); cyl(x, y, 9, 18, 60, stone, y + 60); cyl(x, y, 12, 44, 50, stone, y + 60, 32); cyl(x, y, 29, 50, 51, water, y + 60); cyl(x, y, 5, 50, 80, stone, y + 60); cyl(x, y, 6, 74, 79, stone, y + 60, 17); cyl(x, y, 4, 80, 96, water, y + 60, 1)
for x, y, w, d, h in L['corr']:
    box(x, y - d, x + w, y, 0, h, plaster, y)
    for i in range(9): px = x + w * i / 8; box(px - 2.5, y - 1, px + 2.5, y + 2, 0, h, mats['redw'], y)
    mesh([(x - 8, y - d - 10, h), (x + w + 8, y - d - 10, h), (x + w + 8, y + 10, h), (x - 8, y + 10, h), (x - 8, y - d / 2, h + 22), (x + w + 8, y - d / 2, h + 22)], [(0, 1, 5, 4), (3, 2, 5, 4), (0, 3, 4), (1, 2, 5), (0, 1, 2, 3)], tile, y)
for x0, y0, x1, y1, zz in L['steps']: box(x0, y0, x1, y1, 0, zz, stone, 0)
gx, gy, gw = L['gate']; ry, rd, rh = L['rampart']
for a, c in (() if SKY else ((-20, gx - gw / 2), (gx + gw / 2, L['w'] + 20))):
    box(a, ry - rd, c, ry, 0, rh, stone, ry); n = int((c - a) / 26)
    for i in range(n): px = a + (c - a) * i / n; box(px, ry - 5, px + 14, ry, rh, rh + 9, stone, ry)
for x in ([] if SKY else L['towers']): cyl(x, ry - 16, 30, 0, rh + 26, stone, ry, 28, 18); [cyl(x + math.cos(t * .785) * 25, ry - 16 + math.sin(t * .785) * 25, 5, rh + 26, rh + 36, stone, ry, n=6) for t in range(8)]
for s_ in (() if SKY else (-1, 1)): box(gx + s_ * gw / 2 if s_ < 0 else gx + 36, ry - 44, gx - 36 if s_ < 0 else gx + gw / 2, ry + 4, 0, 70, stone, ry)
SKY or box(gx - 36, ry - 44, gx + 36, ry + 4, 52, 70, stone, ry); SKY or box(gx - 36, ry - 20, gx + 36, ry - 16, 0, 52, mat('gdoor', srgb('7a2e24')), ry)
if L.get('gatehouse', True):
    n0 = len(objs); house(dict(x=gx, front=ry - 4, w=130, d=34, wall=30, roof=44, kind='tile', red=1))
    for o, _ in objs[n0:]: o.location.z = 70 / S
    for i in range(n0, len(objs)): objs[i] = (objs[i][0], ry)
for x, y, h, r in L['trees']: cyl(x, y, 7, 0, h * .6, wood, y + 6, 5); ball(x, y, h * .75, r, leaf, y + 6); ball(x - r * .45, y + 4, h * .58, r * .7, leaf2, y + 6); ball(x + r * .45, y + 4, h * .6, r * .7, leaf, y + 6)
pink, pink2 = mat('pink', srgb('e9a9b8')), mat('pink2', srgb('f2c3cd'))
for x, y, h, r in L['blossoms']: cyl(x, y, 7, 0, h * .6, wood, y + 6, 5); ball(x, y, h * .78, r, pink, y + 6); ball(x - r * .45, y + 4, h * .6, r * .7, pink2, y + 6); ball(x + r * .45, y + 4, h * .62, r * .7, pink, y + 6)
red_ = mat('red_', srgb('c8553d')); striped = mat('striped', srgb('b9584a'))
for x, y, c in L['stalls']:
    mesh([(x - 40, y - 26, 50), (x + 40, y - 26, 50), (x + 44, y + 6, 36), (x - 44, y + 6, 36)], [(0, 1, 2, 3)], striped if c else cloth, y + 4)
    for q in (-38, 38): box(x + q - 2, y - 26, x + q + 2, y - 22, 0, 50, wood, y + 4); box(x + q - 2, y, x + q + 2, y + 4, 0, 38, wood, y + 4)
    box(x - 34, y - 16, x + 34, y, 0, 16, wood, y + 4); [ball(x - 24 + q * 16, y - 8, 18, 6, (red_ if q % 2 else leaf2), y + 4) for q in range(4)]
for x, y, r in L['bushes']: ball(x, y, r * .5, r, leaf2, y + r * .6, .8)
red, blue = mat('red', srgb('c43a35')), mat('blue', srgb('3a62b8'))
for x, y in L['lamps']: box(x - 3, y - 3, x + 3, y + 3, 0, 84, wood, y + 3); box(x - 3, y - 2, x + 20, y + 2, 76, 80, wood, y + 3); cyl(x + 16, y, 6, 62, 74, red, y + 3); cyl(x + 16, y, 6, 52, 62, blue, y + 3)
for x, y, w, d, h in L['walls']: box(x, y - d, x + w, y, 0, h, stone, y); box(x - 4, y - d - 4, x + w + 4, y + 4, h, h + 8, tile, y)
for x, y, w, d, h in L['fences']:
    for i in range(6): px = x + w * i / 5; box(px - 2, y - 4, px + 2, y, 0, h + 4, wood, y)
    for z in (8, h - 4): box(x, y - 3, x + w, y - 1, z, z + 4, wood, y)
for x, y in L['barrels']: cyl(x, y, 9, 0, 20, wood, y + 8)
for x, y in L['benches']: box(x - 22, y - 6, x + 22, y + 6, 10, 14, wood, y + 6); [box(x + s - 2, y - 5, x + s + 2, y + 5, 0, 10, wood, y + 6) for s in (-16, 16)]
if SKY:
    marble, gold = mat('marble', srgb('eeeadc')), mat('gold', srgb('d8b04a'))
    for a, c in ((40, gx - gw / 2), (gx + gw / 2, L['w'] - 40)):  # 섬 가장자리 난간
        box(a, ry - 8, c, ry, 24, 30, marble, ry); n = int((c - a) / 34)
        for i in range(n + 1): cyl(a + (c - a) * i / n, ry - 4, 5, 0, 24, marble, ry)
    for s in (-1, 1):  # 빛의 문
        px = gx + s * 52; cyl(px, ry - 20, 13, 0, 112, marble, ry, 11); ball(px, ry - 20, 124, 13, gold, ry, 1.0)
    for i in range(13): a = math.pi * i / 12; ball(gx + math.cos(a) * 52, ry - 20, 112 + math.sin(a) * 40, 7, gold, ry, 1.0)
    for i in range(46): cloud(random.uniform(-150, L['w'] + 150), random.uniform(-230, 20), -20, random.uniform(34, 62), 0)
    for i in range(30): cloud(-100 + i * (L['w'] + 200) / 29, L['h'] + random.uniform(20, 60), -10, random.uniform(30, 48), 0)
    for x, y, r, z in ((150, -60, 70, 46), (470, -120, 46, 70), (L['w'] / 2, -170, 90, 60), (L['w'] - 470, -110, 50, 76), (L['w'] - 160, -55, 68, 42)): islet(x, y, r, z)
for i in range(0 if SKY else int((L['w'] + 240) / 42) + 2): x = -120 + i * 42 + random.uniform(-10, 10); y = -60 - random.uniform(0, 70); r = random.uniform(30, 44); ball(x, y, r * .9, r, leaf if i % 2 else leaf2, y + 6, 1.1)
hill = mat('hill', srgb('7f9a86'))
for x, r in ((L['w'] * q, r) for q, r in (() if SKY else ((.03, 400), (.3, 500), (.6, 480), (.89, 430)))): ball(x, -560, -40, r, hill, 0, .55)
# 바닥
g = mesh([(-200, -600, 0), (L['w'] + 200, -600, 0), (L['w'] + 200, L['h'] + 120, 0), (-200, L['h'] + 120, 0)], [(0, 1, 2, 3)], mat('leaf'), 0)
m = bpy.data.materials.new('ground'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); bs = nt.nodes.new('ShaderNodeBsdfDiffuse'); tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = bpy.data.images.load(D + '/ground.png')
nt.links.new(tx.outputs[0], bs.inputs[0]); nt.links.new(bs.outputs[0], out.inputs[0]); g.data.materials.clear(); g.data.materials.append(m)
uv = g.data.uv_layers.new()
for lp in g.data.loops: v = g.data.vertices[lp.vertex_index].co; uv.data[lp.index].uv = ((v.x * S + 200) / (L['w'] + 400), (v.y * S + L['h'] + 120) / (L['h'] + 720))
# 카메라: 바닥이 0.6배로 눕는 각도
e = math.asin(.6); cy = (L['w'] * L['out'][1] / L['out'][0] / 2 - L['rise']) / .6; cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = L['w'] / S; cam.clip_end = 200; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co)
co.location = (L['w'] / 2 / S, -cy / S - math.cos(e) * 60, math.sin(e) * 60); co.rotation_euler = (math.pi / 2 - e, 0, 0); sc.camera = co
sun = bpy.data.lights.new('s', 'SUN'); sun.energy = 3.4; sun.angle = .05; so = bpy.data.objects.new('s', sun); so.rotation_euler = (math.radians(42), math.radians(-28), 0); sc.collection.objects.link(so)
wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.55, .72, .9, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = .75
r = sc.render; r.resolution_x, r.resolution_y = L['out']; r.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 16; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'
r.filepath = D + '/clay.png'; bpy.ops.render.render(write_still=True)
# 가림 정보: 물체마다 밑단 y(게임 px)를 색으로. 바닥·언덕은 0
sc.view_settings.view_transform = 'Raw'; sc.cycles.samples = 1; sc.cycles.use_denoising = False; sc.cycles.pixel_filter_type = 'BOX'; sc.cycles.filter_width = .01; wd.node_tree.nodes['Background'].inputs[1].default_value = 0; r.image_settings.color_depth = '8'; r.dither_intensity = 0
for o, base in objs:
    v = max(0, round(base)) if o is not g else 0; mm = bpy.data.materials.new('id'); mm.use_nodes = True; n = mm.node_tree.nodes; n.clear(); ou = n.new('ShaderNodeOutputMaterial'); em = n.new('ShaderNodeEmission'); em.inputs[0].default_value = ((v >> 8) / 255, (v & 255) / 255, 1 if v else 0, 1); mm.node_tree.links.new(em.outputs[0], ou.inputs[0]); o.data.materials.clear(); o.data.materials.append(mm)
r.filepath = D + '/base.png'; bpy.ops.render.render(write_still=True)
