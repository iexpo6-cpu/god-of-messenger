# 신계 신전 뼈대. scene.py가 exec로 불러 같은 전역(mat, mesh, box, cyl, ball, L ...)을 쓴다.
# THEME: 신전 이름. 집·문·분수·가로수 자리는 도시 배치 그대로라 게임의 막힘·문 좌표가 맞는다.
#        대리석     장식      지붕      지붕어둠  빛1       빛2       구름
PAL = {
    'sun':     ('f3e7cc', 'e0ae3c', 'b8321f', '7d1d16', 'ff7a1a', 'ffd23c', 'fff0dc'),
    'light':   ('e6dcc4', 'e8c45a', 'f0dc9a', 'c8a860', 'fff0a8', 'ffffff', 'ffffff'),
    'flora':   ('e8ecd4', 'c8a23c', '3f7d34', '24522a', '8fe04a', 'ffb0d0', 'f2ffe8'),
    'flame':   ('5a3a34', 'd8802a', '8a1e10', '3a1210', 'ff4a0a', 'ffb020', '7a4a42'),
    'ocean':   ('e4f4f8', '6fc4d0', '1c5f9e', '123a68', '2fb8ff', 'c8f8ff', 'e8fbff'),
    'thunder': ('ece8da', 'e8c020', '3a3f6e', '22264a', 'ffd400', 'fff8a0', 'b8b8d0'),
    'moon':    ('c9c4dc', 'b8bcd0', '3a2266', '1e1238', '9a5cff', 'eef0ff', '8a7cb0'),
    'wind':    ('dfe4ea', '8fa0b8', '46546e', '262e40', '6a8cff', 'e0f0ff', 'cfd8e4'),
    'ice':     ('d6e8f6', 'a8d8f0', '6aaede', '3a7ab0', '8fe0ff', 'ffffff', 'ffffff'),
    'steel':   ('b8bcc4', 'c89a40', '4a505c', '2a2e36', '40b0ff', 'ff9a30', 'd8dce4'),
    'earth':   ('d8bc90', 'b8862c', '7a5230', '4a3020', '58c850', 'ffd070', 'f0dcc0'),
    'abyss':   ('4a4258', '8a6ab8', '1c1428', '0e0a16', '9a30ff', 'ff3040', '5a4a70'),
    'void':    ('e8e8ea', '8a8a94', '26262c', '101014', 'b8c8ff', 'ffffff', 'a8a8b0'),
    'abode':   ('e8e2d0', 'e6c45c', '7aa6d8', '4a72a8', 'ffe488', 'ffffff', 'ffffff'),
    # 마계 영지 안 (magye_in.py)
    'mg_magye': ('5c5660', '8a3a34', '6a1418', '3a0a10', 'ff3a1a', 'ff9a40', '6a2a2a'),
    'mg_bloodmoon': ('524a56', '9a2a34', '701020', '400812', 'ff2a30', 'ff8a80', '7a2a30'),
    'mg_carnage': ('6a5c58', '8a5040', '6a2a22', '3a1612', 'd8402a', 'e8a070', '7a5248'),
    'mg_chronopol': ('5a6468', 'c89a44', '1c5a66', '10343c', '40e0e0', 'ffe49a', '3a6a72'),
    'mg_delirium': ('5a5064', '9a50a8', '4a1a6a', '2a0c42', 'd040ff', 'ff9ae8', '6a4a80'),
    'mg_endrasil': ('504a5c', '6a4a8a', '34184e', '1e0c30', 'a050ff', 'c8a0ff', '4a3a60'),
    'mg_infernos': ('5a4640', 'd0701c', '8a1c08', '4a0e04', 'ff5a06', 'ffc030', '9a3a1a'),
    'mg_necropolis': ('74807c', '5a9a90', '1e4a48', '102c2a', '50e8d0', 'd0fff4', '6a9a94'),
    'mg_noctia': ('4a5070', '7080c0', '1c2460', '0e1238', '5a80ff', 'e0ecff', '3a4a80'),
    'mg_nulbarion': ('6a6a70', '9a9aa0', '2a2a30', '141418', 'c8c8d4', 'ffffff', '9a9aa4'),
    'mg_seraphiel': ('8a8688', 'b8a468', '3a363e', '1e1c22', 'e8c860', 'fff4c0', 'a8a4a8'),
    'mg_venomgarden': ('565c4a', '7aa030', '2a4a12', '16280a', '8aff20', 'e8ff80', '6a8a3a'),
}[THEME]
marble, gold = mat('marble', srgb(PAL[0])), mat('gold', srgb(PAL[1]))
red, red2 = mat('sred', srgb(PAL[2])), mat('sred2', srgb(PAL[3]))
orange, yellow = mat('forange', srgb(PAL[4]), True), mat('fyellow', srgb(PAL[5]), True)
skin, hair = mat('skin', srgb('e8b98e')), mat('hair', srgb('3a2016'))
def col(h, emit=False): return mat(('e' if emit else 'c') + h, srgb(h), emit)
mat('striped', srgb(PAL[2]))  # 노점 천막도 신전 색

BIG = L['w'] > 2000  # 수도 크기

def grow(n0, x, y, a, b, c):
    """n0 이후에 만든 물체를 (x, y, 바닥) 중심으로 키운다."""
    for ob, _ in objs[n0:]:
        sx, sy, sz = ob.scale; lx, ly, lz = ob.location
        ob.scale = (sx * a, sy * b, sz * c); ob.location = (lx * a + x / S * (1 - a), ly * b - y / S * (1 - b), lz * c)

def tube(pts, r0, r1, m, base, step=.35):
    """pts=[(x,y,z)...] 를 따라 굵기가 r0→r1로 변하는 몸통."""
    n = len(pts) - 1
    for i in range(n):
        a, b_ = pts[i], pts[i + 1]; q0 = r0 + (r1 - r0) * i / n; q1 = r0 + (r1 - r0) * (i + 1) / n
        k = max(2, int(math.dist(a, b_) / max(3.0, min(q0, q1) * step)))
        for j in range(k):
            t = j / k; ball(*(a[c] + (b_[c] - a[c]) * t for c in range(3)), q0 + (q1 - q0) * t, m, base, 1.0)

def tri(a, b_, c, m, base):
    mesh([a, b_, c], [(0, 1, 2)], m, base)

def flame(x, y, z, s, base):
    cyl(x, y, s * .62, z, z + s * 1.7, orange, base, .4, 7)
    for dx, q in ((-.42, .9), (.45, 1.15)): cyl(x + dx * s, y, s * .34, z, z + s * q, orange, base, .4, 6)
    cyl(x, y + s * .5, s * .34, z, z + s, yellow, base, .4, 7)

def brazier(x, y, h, s, base):
    cyl(x, y, s * .55, 0, h, red2, base, s * .35, 8); cyl(x, y, s * .5, h, h + s * .7, gold, base, s, 12); ornament(x, y, h + s * .7, s, base)

def disc(x, y, z, r, m, base, n=48):
    """정면을 보는 둥근 판."""
    mesh([(x + math.cos(2 * math.pi * i / n) * r, y, z + math.sin(2 * math.pi * i / n) * r) for i in range(n)], [tuple(range(n))], m, base)

def sun(x, y, z, r, base, rays=16, long=1.45):
    disc(x, y, z, r, orange, base); disc(x, y + 1.5, z, r * .72, yellow, base); disc(x, y + 3, z, r * .48, mat('fwhite', srgb('fff0b0'), True), base)
    for i in range(rays * 2):
        a = math.pi * i / rays; R = r * (long if i % 2 == 0 else 1 + (long - 1) * .55); w = math.pi / rays * .7
        tri((x + math.cos(a - w) * r * .98, y - 1, z + math.sin(a - w) * r * .98), (x + math.cos(a) * R, y - 1, z + math.sin(a) * R), (x + math.cos(a + w) * r * .98, y - 1, z + math.sin(a + w) * r * .98), yellow if i % 2 else gold, base)

def steps_base(x, w, f, k, base, layers):
    for i in range(layers):
        q = 14 * (layers - 1 - i)
        box(x - w / 2 - q, k - q, x + w / 2 + q, f + q, i * 9, i * 9 + 9, marble, base); box(x - w / 2 - q, f + q - 2, x + w / 2 + q, f + q + 1, i * 9 + 6, i * 9 + 9, gold, base)

def colonnade(x, w, f, k, z, wa, n, base, r=7):
    box(x - w / 2 + 16, k + 6, x + w / 2 - 16, f - 20, z, z + wa, red, base)
    for i in range(n):
        px = x - w / 2 + 8 + (w - 16) * i / (n - 1)
        cyl(px, f - 8, r, z, z + wa, marble, base, r - 1); box(px - r - 2, f - 16, px + r + 2, f, z + wa - 6, z + wa, gold, base); box(px - r - 1, f - 15, px + r + 1, f - 1, z, z + 5, gold, base)
    box(x - w / 2 - 6, k - 2, x + w / 2 + 6, f + 4, z + wa, z + wa + 11, marble, base); box(x - w / 2 - 8, f + 3, x + w / 2 + 8, f + 6, z + wa + 3, z + wa + 8, gold, base)

def obelisk(x, y, h, s, base, z=0):
    box(x - s, y - s, x + s, y + s, z, z + 8, gold, base); cyl(x, y, s * .75, z + 8, z + h, marble, base, s * .42, 4)
    cyl(x, y, s * .5, z + h, z + h + s, gold, base, .5, 4); emblem(x, y + s, z + h + s * 2.1, s * .85, base)

def poly(pts, m, base):
    mesh(pts, [tuple(range(len(pts)))], m, base)

def star(x, y, z, r, n, q, m, base, rot=math.pi / 2):
    poly([(x + math.cos(rot + math.pi * i / n) * (r if i % 2 == 0 else r * q), y, z + math.sin(rot + math.pi * i / n) * (r if i % 2 == 0 else r * q)) for i in range(n * 2)], m, base)

def arc(x, y, z, R, r, m, base, a0=0, a1=2 * math.pi, n=40, taper=False):
    for i in range(n + 1):
        t = i / n; a = a0 + (a1 - a0) * t
        ball(x + math.cos(a) * R, y, z + math.sin(a) * R, r * (.2 + math.sin(math.pi * t) if taper else 1), m, base, 1.0)

def spiral(x, y, z, R, r, m, base, turns=2.4, n=70):
    for i in range(n):
        t = i / n; a = t * turns * 2 * math.pi
        ball(x + math.cos(a) * R * t, y, z + math.sin(a) * R * t, r * (.3 + t), m, base, 1.0)

def crystal(x, y, z, w, h, m, base):
    cyl(x, y, w * .5, z, z + h * .65, m, base, w, 6); cyl(x, y, w, z + h * .65, z + h, m, base, .4, 6)

def bolt(x, y, z, s, m, base, tilt=0):
    pts = [(0, 0), (.5, 1.1), (.12, 1.05), (.62, 2.3), (-.42, .9), (-.02, .95)]
    poly([(x + (u + v * tilt) * s, y, z + v * s) for u, v in pts], m, base)

def emblem(x, y, z, r, base, big=False):
    """그 신전의 상징."""
    t = THEME
    if t == 'sun': return sun(x, y, z, r, base, 16 if big else 9, 1.5 if big else 1.7)
    if t == 'light':
        star(x, y, z, r * 1.7, 4, .24, yellow, base); star(x, y + 1, z, r * 1.25, 8, .5, gold, base, 0); disc(x, y + 2, z, r * .7, yellow, base); arc(x, y + 3, z, r * .92, r * .07, gold, base)
    elif t == 'flora':
        for i in range(10):
            a = 2 * math.pi * i / 10; c, q = math.cos(a), math.sin(a)
            poly([(x + c * r * .3, y + (i % 2), z + q * r * .3), (x + math.cos(a - .28) * r * .95, y + (i % 2), z + math.sin(a - .28) * r * .95), (x + c * r * 1.45, y + (i % 2), z + q * r * 1.45), (x + math.cos(a + .28) * r * .95, y + (i % 2), z + math.sin(a + .28) * r * .95)], red if i % 2 else col('6aa83a'), base)
        disc(x, y + 3, z, r * .55, yellow, base); disc(x, y + 4, z, r * .3, orange, base)
    elif t == 'flame':
        for q, m, dy in ((1.5, orange, 0), (1.05, yellow, 1.5)):
            poly([(x + u * r * q, y + dy, z + v * r * q - r * .2) for u, v in ((0, -.85), (.75, -.45), (.85, .25), (.45, .1), (.55, .85), (.12, .55), (0, 1.55), (-.28, .7), (-.62, 1.0), (-.6, .15), (-.9, .35), (-.75, -.45))], m, base)
    elif t == 'ocean':
        disc(x, y, z, r, red, base); spiral(x, y + 2, z, r * .95, r * .09, orange, base); arc(x, y + 3, z, r * 1.05, r * .1, gold, base)
    elif t == 'thunder':
        disc(x, y, z, r * .85, red, base); arc(x, y + 1, z, r * .9, r * .09, gold, base)
        for a in range(6):
            q = a * math.pi / 3 + .5; bolt(x + math.cos(q) * r * 1.15, y - 1, z + math.sin(q) * r * 1.15 - r * .5, r * .42, orange if a % 2 else yellow, base)
        bolt(x, y + 3, z - r * .75, r * .66, yellow, base)
    elif t == 'moon':
        disc(x, y, z, r, yellow, base); disc(x - r * .28, y + .8, z + r * .3, r * .22, col('c8c8e0', True), base); disc(x + r * .3, y + .8, z - r * .25, r * .15, col('c8c8e0', True), base)
        arc(x, y + 2, z, r * 1.22, r * .2, orange, base, math.radians(150), math.radians(390), 46, True)
    elif t == 'wind':
        for k_ in range(3):
            a = k_ * 2 * math.pi / 3; arc(x + math.cos(a) * r * .45, y, z + math.sin(a) * r * .45, r * .75, r * .17, yellow if k_ == 0 else orange if k_ == 1 else gold, base, a - .6, a + 3.3, 30, True)
        disc(x, y + 2, z, r * .3, yellow, base)
    elif t == 'ice':
        star(x, y, z, r * 1.5, 6, .28, orange, base); star(x, y + 1, z, r * .95, 6, .5, yellow, base, 0)
        for i in range(6):
            a = math.pi / 2 + i * math.pi / 3; bx, bz = x + math.cos(a) * r, z + math.sin(a) * r
            for s_ in (-1, 1): tri((bx, y + 2, bz), (bx + math.cos(a + s_ * .9) * r * .45, y + 2, bz + math.sin(a + s_ * .9) * r * .45), (bx + math.cos(a) * r * .2, y + 2, bz + math.sin(a) * r * .2), yellow, base)
    elif t == 'steel':
        for i in range(12):
            a = i * math.pi / 6; c, q = math.cos(a), math.sin(a); w_ = r * .17
            poly([(x + c * r * .9 - q * w_, y, z + q * r * .9 + c * w_), (x + c * r * 1.3 - q * w_ * .7, y, z + q * r * 1.3 + c * w_ * .7), (x + c * r * 1.3 + q * w_ * .7, y, z + q * r * 1.3 - c * w_ * .7), (x + c * r * .9 + q * w_, y, z + q * r * .9 - c * w_)], gold, base)
        disc(x, y + 1, z, r, gold, base); disc(x, y + 2, z, r * .72, red, base); disc(x, y + 3, z, r * .38, orange, base)
    elif t == 'earth':
        disc(x, y, z, r * 1.15, gold, base, 6); disc(x, y + 1, z, r * .9, red, base, 6); disc(x, y + 2, z, r * .55, orange, base, 4)
    elif t == 'abyss':
        star(x, y, z, r * 1.6, 9, .55, red2, base); arc(x, y + 1, z, r * 1.0, r * .13, orange, base); disc(x, y + 2, z, r * .72, col('12081e'), base); disc(x, y + 3, z, r * .2, yellow, base)
    elif t == 'void':
        disc(x, y, z, r, col('f4f4f4', True), base)
        poly([(x + math.cos(a) * r, y + .6, z + math.sin(a) * r) for a in (math.pi / 2 + math.pi * i / 24 for i in range(25))], col('101014'), base)
        disc(x, y + 1.2, z + r / 2, r / 2, col('101014'), base); disc(x, y + 1.6, z - r / 2, r / 2, col('f4f4f4', True), base)
        disc(x, y + 2.2, z + r / 2, r * .14, col('f4f4f4', True), base); disc(x, y + 2.6, z - r / 2, r * .14, col('101014'), base); arc(x, y + 3, z, r * 1.08, r * .07, gold, base)
    else:
        arc(x, y, z, r * 1.45, r * .08, gold, base); arc(x, y + 1, z, r * 1.05, r * .1, yellow, base); star(x, y + 2, z, r * 1.25, 12, .55, yellow, base); disc(x, y + 3, z, r * .5, gold, base)

def ornament(x, y, z, s, base):
    """화로·처마 위의 장식 (태양 신전의 불꽃 자리)."""
    t = THEME
    if t in ('sun', 'flame', 'abyss', 'abode'): return flame(x, y, z, s, base)
    if t == 'light': ball(x, y, z + s, s * .55, yellow, base, 1.0); arc(x, y + 2, z + s, s * .9, s * .1, gold, base)
    elif t == 'flora':
        for dx, dz, q, m in ((0, .7, .75, red), (-.6, .45, .5, col('6aa83a')), (.6, .45, .5, col('6aa83a'))): ball(x + dx * s, y, z + dz * s, s * q, m, base)
        for dx, dz in ((-.4, 1.1), (.45, 1.0), (0, .75)): ball(x + dx * s, y + s * .7, z + dz * s, s * .2, yellow, base)
    elif t == 'ocean':
        ball(x, y, z + s * .6, s * .65, orange, base, 1.0)
        for dx, h_ in ((-.75, 1.5), (0, 2.0), (.75, 1.4)): cyl(x + dx * s, y, s * .2, z + s * .5, z + s * h_, orange, base, .3, 6); ball(x + dx * s, y, z + s * h_, s * .17, yellow, base, 1.0)
    elif t == 'thunder': bolt(x, y, z, s * .95, yellow, base); ball(x, y, z, s * .4, orange, base, 1.0)
    elif t == 'moon': arc(x, y, z + s * .95, s * .75, s * .24, yellow, base, math.radians(140), math.radians(400), 18, True); ball(x, y, z + s * .9, s * .28, orange, base, 1.0)
    elif t == 'wind':
        for i, q in enumerate((.3, .5, .72, .95)): arc(x, y, z + s * (.3 + i * .45), s * q, s * .13, orange if i % 2 else yellow, base, i, i + 4.6, 16)
    elif t == 'ice':
        crystal(x, y, z, s * .42, s * 2.1, orange, base)
        for dx, q in ((-.6, 1.2), (.65, 1.4)): crystal(x + dx * s, y, z, s * .26, s * q, yellow, base)
    elif t == 'steel':
        cyl(x, y, s * .45, z, z + s * .5, red2, base, s * .45, 8)
        star(x, y, z + s * 1.1, s * .85, 9, .72, gold, base); disc(x, y + 1, z + s * 1.1, s * .3, orange, base, 10)
    elif t == 'earth':
        crystal(x, y, z, s * .4, s * 1.8, orange, base)
        for dx, q in ((-.65, .8), (.6, 1.0)): box(x + dx * s - s * .3, y - s * .3, x + dx * s + s * .3, y + s * .3, z, z + s * q, red, base)
    elif t == 'void':
        ball(x, y, z + s, s * .5, yellow, base, 1.0); spiral(x, y + 2, z + s, s * .95, s * .09, orange, base, 1.6, 30)

def ella(x, y, z, b, q=1.6):
    """절대신 엘라 동상: 금관, 흰 긴 머리, 넓은 소매, 양손의 불·물 구슬, 뒤의 우주 고리."""
    n0 = len(objs)
    robe, gd, white, face = col('f2ead6'), col('e6b840'), col('f8f6ee'), col('eec4a0')
    fire, water = col('ff7a1a', True), col('3ab8ff', True)
    for i in range(48):  # 우주 고리: 왼쪽은 불, 오른쪽은 물
        a = math.pi * 2 * i / 48; ball(x + math.cos(a) * 66, y - 20, z + 112 + math.sin(a) * 66, 7, fire if math.cos(a) < 0 else water, b, 1.0)
    cyl(x, y, 40, z, z + 70, robe, b, 13, 16); cyl(x, y, 41, z + 2, z + 9, gd, b, 40, 16)
    tri((x - 9, y + 36, z + 8), (x, y + 17, z + 68), (x + 9, y + 36, z + 8), white, b)
    cyl(x, y, 13, z + 66, z + 102, gd, b, 18, 12)
    for c_, dx, dz in (('ff5a5a', -5, 0), ('5ab8ff', 5, 0), ('8fe06a', 0, -7), ('ffe060', 0, 7)): ball(x + dx, y + 17, z + 86 + dz, 4.5, col(c_, True), b, 1.0)
    for s_ in (-1, 1):
        h_ = (x + s_ * 62, y + 16, z + 96)
        tube([(x + s_ * 16, y + 2, z + 98), (x + s_ * 38, y + 8, z + 86), h_], 8, 5, robe, b, .6); ball(*h_, 6, face, b, 1.0)
        poly([(x + s_ * 18, y + 1, z + 100), (x + s_ * 56, y + 8, z + 92), (x + s_ * 48, y + 4, z + 44), (x + s_ * 22, y, z + 62)], robe, b)
        ball(x + s_ * 21, y + 3, z + 101, 10, gd, b, .8); tri((x + s_ * 22, y + 4, z + 106), (x + s_ * 40, y + 4, z + 126), (x + s_ * 30, y + 4, z + 100), gd, b)
        orb = fire if s_ < 0 else water
        ball(h_[0] + s_ * 8, y + 22, z + 116, 15, orb, b, 1.0); spiral(h_[0] + s_ * 8, y + 32, z + 116, s_ * 26, 3, orb, b, 1.6, 26)
    for dx in (-13, 0, 13): tube([(x + dx * .5, y - 8, z + 122), (x + dx * 2, y - 11, z + 72)], 8, 5, white, b, .5)
    ball(x, y + 2, z + 117, 12, face, b, 1.1); ball(x, y - 2, z + 124, 13.5, white, b, .85)
    for dx, h_ in ((-13, 14), (-6, 22), (0, 34), (6, 22), (13, 14)): tri((x + dx - 4, y + 9, z + 127), (x + dx * 1.4, y + 9, z + 127 + h_), (x + dx + 4, y + 9, z + 127), gd, b)
    for ob, _ in objs[n0:]:
        ob.scale = (q, q, q); ob.location = (x / S * (1 - q), -y / S * (1 - q), z / S * (1 - q))

def cloister():
    """신의 거처: 섬 전체 폭으로 뻗은 대회랑과 탑 (가장 광활한 신전)."""
    w_, f, k = L['w'], 70 if BIG else 104, 30 if BIG else 56
    g = 330 if BIG else 250
    for x0, x1 in ((24, w_ / 2 - g), (w_ / 2 + g, w_ - 24)):
        box(x0, k - 8, x1, f + 8, 0, 12, marble, f); box(x0 + 10, k, x1 - 10, f - 26, 12, 152, red, f)
        n = int((x1 - x0) / 34)
        for i in range(n + 1): px = x0 + 6 + (x1 - x0 - 12) * i / n; cyl(px, f - 8, 6.5, 12, 152, marble, f, 5.5); box(px - 8, f - 15, px + 8, f - 1, 145, 154, gold, f)
        box(x0 - 4, k - 4, x1 + 4, f + 2, 154, 170, marble, f); box(x0 - 5, f + 1, x1 + 5, f + 4, 158, 165, gold, f)
        for i in range(4):
            px = x0 + (x1 - x0) * (i + .5) / 4; cyl(px, k + 20, 30, 170, 196, marble, f, n=18); ball(px, k + 20, 196, 34, red, f, 1.0); arc(px, k + 22, 254, 17, 3.5, yellow, f); cyl(px, k + 20, 3, 228, 244, gold, f)
    for px in (28, w_ / 2 - g, w_ / 2 + g, w_ - 28):
        cyl(px, k + 24, 26, 0, 240, marble, f, 22, 16); cyl(px, k + 24, 30, 232, 244, gold, f, n=16); cyl(px, k + 24, 26, 244, 318, red, f, .5, 16); ball(px, k + 24, 322, 7, yellow, f, 1.0)
        for s_ in (-1, 1): wing(px + s_ * 20, k + 24, 222, s_, 62, marble, f, 8)

def backdrop(x, y, z, b):
    """대신전 뒤의 거대한 상징."""
    t = THEME
    if t == 'sun': return sun(x, y, z, 128, b, 16, 1.5)
    if t == 'abode':
        for s_ in (-1, 1):
            wing(x + s_ * 70, y - 8, z - 8, s_, 330, col('fff6dc'), b, 6); wing(x + s_ * 84, y + 2, z - 62, s_, 250, marble, b, -14)
        arc(x, y - 12, z + 34, 150, 7, gold, b, n=64); arc(x, y - 14, z + 34, 182, 3.5, yellow, b, n=90)
        return
    if t == 'flora':  # 세계수
        tube([(x, y, z - 90), (x + 6, y, z + 30)], 40, 24, col('6b4a2c'), b)
        for s_ in (-1, 1): tube([(x, y, z), (x + s_ * 90, y, z + 66), (x + s_ * 150, y, z + 74)], 17, 7, col('6b4a2c'), b)
        for dx, dz, q in ((0, 100, 92), (-105, 82, 66), (105, 86, 66), (-185, 62, 48), (185, 60, 48), (-52, 130, 56), (58, 134, 54)):
            ball(x + dx, y - 14, z + dz, q, red if dx % 2 else col('5e9c36'), b, .8)
        for i in range(34): ball(x + random.uniform(-200, 200), y + 45, z + random.uniform(50, 160), 6, yellow, b)
        return
    if t == 'ocean':  # 솟는 해일
        for s_ in (-1, 1):
            spiral(x + s_ * 190, y, z + 40, s_ * 92, 17, orange, b, 1.7, 60)
            tube([(x + s_ * 80, y - 4, z - 90), (x + s_ * 200, y - 4, z - 40), (x + s_ * 272, y - 4, z + 46)], 34, 14, red, b)
    if t == 'thunder':
        for dx, q, tl in ((-250, 62, -.25), (-150, 84, -.1), (150, 84, .1), (250, 62, .25)): bolt(x + dx, y - 6, z - 70, q, yellow if abs(dx) < 200 else orange, b, tl)
    if t == 'ice':
        for dx, w_, h_ in ((-262, 24, 170), (-206, 34, 250), (-140, 26, 200), (140, 26, 200), (206, 34, 250), (262, 24, 170)): crystal(x + dx, y - 10, z - 95, w_, h_, orange if dx % 4 else marble, b)
    if t == 'wind':
        for s_ in (-1, 1):
            for i in range(9): arc(x + s_ * (205 + i * 5), y, z - 90 + i * 27, 24 + i * 9, 7, marble if i % 2 else orange, b, i * .7, i * .7 + 5, 22)
    if t in ('earth', 'steel'):
        for s_ in (-1, 1):
            for j, h_ in enumerate((190, 140)):
                px = x + s_ * (165 + j * 82); box(px - 34, y - 36, px + 34, y - 6, z - 100, z - 100 + h_, red if t == 'earth' else red2, b); box(px - 40, y - 40, px + 40, y - 2, z - 100 + h_, z - 88 + h_, gold, b)
    emblem(x, y, z + (20 if t in ('moon', 'void', 'abode') else 0), 112, b, True)

def roof(x, w, f, k, z, ro, b):
    """신전마다 다른 지붕."""
    t = THEME; cy = (k + f) / 2; X0, X1, Y0, Y1 = x - w / 2 - 12, x + w / 2 + 12, k - 4, f + 8
    def hip(X0, X1, Y0, Y1, z, h_, m, lift=0):
        yy = (Y0 + Y1) / 2; q = (X1 - X0) * .2
        mesh([(X0, Y0, z + lift), (X1, Y0, z + lift), (X1, Y1, z + lift), (X0, Y1, z + lift), (X0 + q, yy, z + h_), (X1 - q, yy, z + h_), ((X0 + X1) / 2, yy, z)],
             [(0, 1, 5, 4), (3, 2, 5, 4), (0, 3, 4), (1, 2, 5), (0, 1, 6), (1, 2, 6), (2, 3, 6), (3, 0, 6)], m, b)
        tube([(X0 + q, yy + 2, z + h_), (X1 - q, yy + 2, z + h_)], 3.5, 3.5, gold, b, .9)
    def gable(rr, m):
        mesh([(X0, Y1, z), (X1, Y1, z), (x, Y1, z + rr), (X0, Y0, z), (X1, Y0, z), (x, Y0, z + rr)], [(0, 1, 2), (3, 4, 5), (0, 2, 5, 3), (1, 2, 5, 4), (0, 1, 4, 3)], m, b)
        for s_ in (-1, 1):
            tube([(x + s_ * (w / 2 + 12), f + 9, z + 2), (x, f + 9, z + rr + 2)], 3.5, 3.5, gold, b, .9)
            tri((x + s_ * (w / 2 + 4), f + 9, z + 2), (x + s_ * (w / 2 + 26), f + 9, z + 30), (x + s_ * (w / 2 - 14), f + 9, z + 10), gold, b)
        emblem(x, f + 11, z + rr * .42, 10, b)
    if t in ('sun', 'light'): gable(ro * (.9 if t == 'sun' else 1.05), red)
    elif t == 'abode':
        box(X0 + 6, Y0, X1 - 6, Y1 - 6, z, z + 9, marble, b)
        for dx, q in ((-w * .3, .17), (w * .3, .17), (0, .28)): ball(x + dx, cy, z + 9, w * q, red, b, 1.0); cyl(x + dx, cy, 4, z + 9 + w * q * .9, z + 9 + w * q * 1.5, gold, b, .5)
        arc(x, cy + 4, z + w * .5, 16, 3.5, yellow, b)
        for s_ in (-1, 1): wing(x + s_ * w * .1, f + 6, z + 14, s_, w * .34, col('fff6dc'), b, 6)
    elif t == 'flora':
        hip(X0, X1, Y0, Y1, z, ro * .7, red, 6)
        for i in range(9): ball(x + random.uniform(-w * .38, w * .38), cy + random.uniform(-14, 14), z + ro * .55, random.uniform(14, 24), red if i % 2 else col('6aa83a'), b)
        for i in range(8): ball(x + random.uniform(-w * .45, w * .45), f + 9, z + random.uniform(2, 20), 4.5, yellow, b)
    elif t == 'flame':
        hip(X0, X1, Y0, Y1, z, ro * .8, red)
        for dx, q in ((-w * .28, .8), (0, 1.35), (w * .28, .8)): cyl(x + dx, cy, 17, z + 10, z + ro * q + 14, red2, b, 2, 4); flame(x + dx, cy, z + ro * q + 8, 8, b)
    elif t == 'ocean':
        ball(x, cy, z, w * .46, red, b, .55)
        for i in range(-2, 3): arc(x + i * w * .19, f + 10, z + 4, w * .095, 3.5, gold, b, 0, math.pi, 12)
        arc(x, cy, z + w * .3, 13, 5, orange, b, .3, 4.6, 20, True)
    elif t == 'thunder':
        cyl(x, cy, w * .5, z, z + ro * 1.15, red, b, 3, 4); cyl(x, cy, 3, z + ro, z + ro * 1.6, gold, b, 2); ball(x, cy, z + ro * 1.65, 7, yellow, b, 1.0)
        for s_ in (-1, 1): bolt(x + s_ * w * .34, f + 10, z + 4, 20, yellow, b, s_ * .2)
    elif t == 'moon':
        hip(X0 - 8, X1 + 8, Y0, Y1, z, ro * .6, red, 14); box(x - w * .22, cy - 15, x + w * .22, cy + 15, z + ro * .3, z + ro * .85, marble, b)
        hip(x - w * .34, x + w * .34, cy - 26, cy + 26, z + ro * .8, ro * .55, red, 11); ornament(x, cy, z + ro * 1.3, 13, b)
    elif t == 'wind':
        for i in range(4): cyl(x, cy, w * (.46 - i * .1), z + i * ro * .32, z + (i + 1) * ro * .34, red if i % 2 == 0 else marble, b, w * (.34 - i * .1), 18)
        arc(x, cy + w * .2, z + ro * .8, w * .34, 4, orange, b, -.4, 3.6, 30, True)
    elif t == 'ice':
        box(X0 + 6, Y0, X1 - 6, Y1, z, z + 8, marble, b)
        for dx, wd, h_ in ((-.38, 12, 1.0), (-.2, 18, 1.4), (0, 23, 2.0), (.2, 18, 1.4), (.38, 12, 1.0)): crystal(x + dx * w, cy + 6, z + 6, wd, ro * h_ * .85, orange if dx else red, b)
    elif t == 'steel':
        box(X0 + 4, Y0, X1 - 4, Y1 - 4, z, z + ro * .6, red, b)
        for i in range(8): px = X0 + 4 + (X1 - X0 - 24) * i / 7; box(px, Y1 - 12, px + 16, Y1 - 4, z + ro * .6, z + ro * .6 + 14, red2, b)
        emblem(x, Y1 + 1, z + ro * .34, 15, b)
        for s_ in (-1, 1): cyl(x + s_ * w * .3, cy, 9, z + ro * .6, z + ro * 1.25, red2, b, 7); ball(x + s_ * w * .3, cy, z + ro * 1.3, 8, yellow, b, 1.0)
    elif t == 'earth':
        for i in range(3):
            q = i * w * .11; box(X0 + q, Y0 + i * 8, X1 - q, Y1 - i * 8, z + i * ro * .3, z + (i + 1) * ro * .3, red if i % 2 == 0 else marble, b); box(X0 + q, Y1 - i * 8 - 1, X1 - q, Y1 - i * 8 + 2, z + (i + 1) * ro * .3 - 5, z + (i + 1) * ro * .3, gold, b)
        crystal(x, cy, z + ro * .9, 11, 34, orange, b)
    elif t == 'abyss':
        hip(X0, X1, Y0, Y1, z, ro * .55, red)
        for dx, q in ((-w * .4, 1.2), (-w * .2, .8), (0, 1.8), (w * .2, .8), (w * .4, 1.2)): cyl(x + dx, cy, 11, z + 6, z + ro * q + 10, red2, b, .5, 4); ball(x + dx, cy, z + ro * q + 12, 4.5, orange, b, 1.0)
    elif t == 'void':  # 먹빛 기와지붕
        hip(X0 - 8, X1 + 8, Y0, Y1, z, ro, red, 16)
        for i in range(11): px = X0 + (X1 - X0) * i / 10; tube([(px, Y1 + 1, z + 14), (x + (px - x) * .62, cy + 10, z + ro * .86)], 2.2, 2.2, red2, b, .9)

def wing(x, y, z, s, size, m, base, up=0):
    for j in range(8):
        a = math.radians(-22 + up + j * 11); R = size * (1 - abs(j - 4) * .07); yy = y + j * .7
        poly([(x, yy, z - 9), (x + s * 14, yy, z + 15), (x + s * math.cos(a) * R, yy, z + math.sin(a) * R + 7), (x + s * math.cos(a) * R * 1.04, yy, z + math.sin(a) * R - 9)], m, base)

def head_front(hx, hy, hz, r, m, b, ears='point', eye=None, snout=None):
    ball(hx, hy, hz, r, m, b, .95); ball(hx, hy + r * .8, hz - r * .35, r * .55, snout or m, b, .75); ball(hx, hy + r * 1.3, hz - r * .2, r * .17, col('16100c'), b, 1.0)
    for s_ in (-1, 1):
        ball(hx + s_ * r * .4, hy + r * .93, hz + r * .18, r * .13, eye or yellow, b, 1.0)
        if ears == 'point': tri((hx + s_ * r * .35, hy, hz + r * .7), (hx + s_ * r * .95, hy, hz + r * 1.6), (hx + s_ * r * .95, hy, hz + r * .25), m, b)
        elif ears == 'round': ball(hx + s_ * r * .72, hy - 4, hz + r * .8, r * .32, m, b, 1.0)
    for dx in (-.28, .28): tri((hx + dx * r - 4, hy + r * 1.22, hz - r * .55), (hx + dx * r + 4, hy + r * 1.22, hz - r * .55), (hx + dx * r, hy + r * 1.22, hz - r * .9), marble if THEME != 'abyss' else col('e8e8f0'), b)

def sitting(x, y, z, b, m, chest, claw):
    for s_ in (-1, 1):
        ball(x + s_ * 62, y - 4, z + 36, 38, m, b, 1.1); ball(x + s_ * 76, y + 34, z + 10, 19, m, b, .7)
        tube([(x + s_ * 30, y + 22, z + 86), (x + s_ * 34, y + 46, z + 16)], 21, 16, m, b); ball(x + s_ * 34, y + 54, z + 11, 19, m, b, .65)
        for q in (-9, 0, 9): cyl(x + s_ * 34 + q, y + 68, 4.5, z + 1, z + 13, claw, b, .4, 5)
    ball(x, y - 6, z + 70, 56, m, b, 1.15); ball(x, y + 24, z + 82, 34, chest, b, 1.2)

def beast(x, y, z, b):
    t = THEME
    if t == 'sun': return dragon(x, y, z, b)
    if t == 'moon': return dragon(x, y, z, b, ('3c1c66', '241040', '2a1a40', 'a898d8'), 'c070ff')
    if t == 'flame':  # 레드 플레임 라이온
        fur = col('d8420e'); sitting(x, y, z, b, fur, col('ff9a2a'), col('2a140c'))
        tube([(x + 60, y - 20, z + 24), (x + 150, y - 6, z + 30), (x + 176, y, z + 110)], 11, 6, fur, b); flame(x + 176, y, z + 108, 22, b)
        for i in range(22):
            a = 2 * math.pi * i / 22; R = 86 if i % 2 == 0 else 68; m_ = orange if i % 2 == 0 else yellow
            tri((x + math.cos(a - .24) * 38, y + 30, z + 158 + math.sin(a - .24) * 38), (x + math.cos(a) * R, y + 24, z + 158 + math.sin(a) * R), (x + math.cos(a + .24) * 38, y + 30, z + 158 + math.sin(a + .24) * 38), m_, b)
        ball(x, y + 30, z + 156, 52, col('a82a08'), b, 1.0); head_front(x, y + 48, z + 156, 37, fur, b, 'round', yellow, col('ff9a2a'))
        for i in range(6): ball(x - 66 - i * 22, y + 76 + i * 2, z + 142 - i * 6, 6 + i * 3.5, yellow if i < 3 else orange, b, .8)
    elif t == 'thunder':  # 라이트닝 썬더 울프
        fur = col('e8b81c'); sitting(x, y, z, b, fur, col('fff2c8'), col('3a2a10'))
        for i in range(17):
            a = math.pi * (-.1 + 1.2 * i / 16); tri((x + math.cos(a) * 44, y - 12, z + 92 + math.sin(a) * 50), (x + math.cos(a) * 108, y - 16, z + 92 + math.sin(a) * 106), (x + math.cos(a + .2) * 44, y - 12, z + 92 + math.sin(a + .2) * 50), fur if i % 2 else yellow, b)
        tube([(x - 56, y - 22, z + 30), (x - 150, y - 16, z + 70), (x - 172, y - 12, z + 150)], 26, 6, fur, b)
        head_front(x, y + 40, z + 162, 38, fur, b, 'point', orange if False else col('6ad8ff', True), col('fff2c8'))
        for dx, q in ((-118, 34), (112, 40), (-60, 22), (70, 24)): bolt(x + dx, y + 30, z + 100 + abs(dx) % 40, q, yellow, b, dx / 500)
    elif t == 'ice':  # 아이스 블리자드 베어
        fur = col('eef6fc'); sitting(x, y, z, b, fur, col('ffffff'), col('6aa8d8'))
        for dx, dz, w_, h_ in ((-92, 72, 16, 74), (-60, 116, 19, 96), (-20, 140, 14, 70), (24, 142, 14, 76), (62, 114, 19, 98), (94, 70, 16, 72)): crystal(x + dx, y - 20, z + dz, w_, h_, orange, b)
        head_front(x, y + 40, z + 158, 44, fur, b, 'round', col('2a70ff', True), col('dceefa'))
        for i in range(6): ball(x - 14 - i * 22, y + 92 + i * 2, z + 132 - i * 11, 8 + i * 4, yellow if i % 2 else orange, b, .75)
    elif t == 'abyss':  # 블랙 다크 케르베로스
        fur = col('241c30'); sitting(x, y, z, b, fur, col('33283f'), col('b8a8d0'))
        for s_ in (-1, 1):
            tube([(x + s_ * 26, y + 4, z + 104), (x + s_ * 98, y + 30, z + 140)], 30, 22, fur, b); head_front(x + s_ * 108, y + 36, z + 150, 30, fur, b, 'point', yellow)
            for i in range(5): ball(x + s_ * (124 + i * 22), y + 72, z + 128 - i * 15, 7 + i * 4, orange, b, .8)
        tube([(x, y + 6, z + 112), (x, y + 30, z + 168)], 34, 26, fur, b); head_front(x, y + 40, z + 180, 36, fur, b, 'point', yellow)
        for i in range(13): a = math.pi * i / 12; flame(x + math.cos(a) * 120, y - 34, z + 66 + math.sin(a) * 128, 15, b)
    elif t == 'wind':  # 그레이 허리케이너크스
        sc_ = col('3a4050'); sitting(x, y, z, b, sc_, col('6a7488'), col('c8d8f0'))
        for i in range(12):
            a = math.pi * (.05 + .9 * i / 11); tri((x + math.cos(a) * 48, y - 16, z + 88 + math.sin(a) * 56), (x + math.cos(a) * 116, y - 22, z + 96 + math.sin(a) * 108), (x + math.cos(a + .2) * 48, y - 16, z + 88 + math.sin(a + .2) * 56), col('232838'), b)
        tube([(x + 60, y - 14, z + 30), (x + 160, y + 20, z + 20), (x + 214, y + 30, z + 92)], 27, 6, sc_, b)
        tube([(x, y + 6, z + 108), (x - 4, y + 40, z + 164)], 32, 24, sc_, b); head_front(x - 6, y + 46, z + 170, 34, sc_, b, 'point', orange)
        tube([(x - 6, y + 70, z + 164), (x - 6, y + 104, z + 150)], 17, 11, sc_, b)
        for s_ in (-1, 1): tube([(x + s_ * 22, y + 40, z + 196), (x + s_ * 56, y + 26, z + 228), (x + s_ * 66, y + 20, z + 262)], 8, 1.5, col('c8d8f0'), b, .6)
        ball(x, y + 58, z + 90, 13, orange, b, 1.0)
    elif t == 'light':  # 화이트 엔젤 페가수스
        w_, mane = col('fbfbff'), col('f0d890')
        for s_ in (-1, 1): wing(x + s_ * 30, y - 24, z + 128, s_, 215, w_, b, 14); tube([(x + s_ * 30, y - 8, z + 58), (x + s_ * 46, y + 4, z + 26), (x + s_ * 40, y - 2, z + 4)], 17, 8, w_, b); ball(x + s_ * 40, y, z + 6, 11, gold, b, .8)
        ball(x, y - 6, z + 80, 48, w_, b, 1.15)
        for s_ in (-1, 1): tube([(x + s_ * 24, y + 24, z + 72), (x + s_ * 46, y + 58, z + 70), (x + s_ * 36, y + 66, z + 30)], 13, 7, w_, b); ball(x + s_ * 36, y + 68, z + 26, 10, gold, b, .8)
        tube([(x, y + 6, z + 108), (x + 10, y + 26, z + 160), (x, y + 44, z + 190)], 27, 18, w_, b)
        tube([(x + 22, y, z + 108), (x + 34, y + 16, z + 166), (x + 14, y + 36, z + 208)], 12, 7, mane, b); tube([(x - 46, y - 10, z + 52), (x - 112, y + 6, z + 40), (x - 140, y + 16, z + 8)], 15, 5, mane, b)
        ball(x, y + 52, z + 194, 23, w_, b, 1.05); tube([(x - 2, y + 62, z + 188), (x - 12, y + 86, z + 166)], 17, 11, w_, b)
        for s_ in (-1, 1): tri((x + s_ * 6, y + 52, z + 210), (x + s_ * 22, y + 52, z + 236), (x + s_ * 22, y + 52, z + 204), w_, b); ball(x + s_ * 12 - 4, y + 74, z + 196, 4, col('3a6ad8', True), b, 1.0)
        cyl(x, y + 60, 6, z + 212, z + 262, gold, b, .4, 8)
    elif t == 'abode':  # 신성 가디언 엘라핌 (육익)
        w_ = col('fff2cc')
        for s_ in (-1, 1):
            for up, size, zz in ((34, 232, 150), (2, 205, 122), (-30, 166, 96)): wing(x + s_ * 20, y - 20 - zz * .02, z + zz, s_, size, w_ if up else marble, b, up)
        figure(x, y + 8, z + 14, b, dict(armor='e8ecf4', cape='f8f4e8', trim='e6c45c', hair='f4f0e8', dress=True, halo=True, weapon='staff', glow='ffe488', sc=1.55))
    elif t == 'flora':  # 그래스 그린 베히모스
        hide, leafy = col('2c4a1c'), col('a8d850')
        for s_ in (-1, 1):
            ball(x + s_ * 80, y - 2, z + 126, 46, hide, b, 1.0); tube([(x + s_ * 84, y + 16, z + 118), (x + s_ * 112, y + 48, z + 26)], 30, 26, hide, b); ball(x + s_ * 112, y + 56, z + 20, 32, col('5a4028'), b, .65)
            for q in (-18, 0, 18): cyl(x + s_ * 112 + q, y + 84, 6, z + 4, z + 20, marble, b, .4, 5)
            ball(x + s_ * 44, y - 24, z + 34, 34, hide, b, 1.0)
        ball(x, y - 12, z + 104, 74, hide, b, .95)
        for i in range(40): ball(x + random.uniform(-112, 112), y + random.uniform(-10, 34), z + random.uniform(112, 186), random.uniform(10, 20), leafy if i % 3 else hide, b)
        head_front(x, y + 62, z + 124, 37, hide, b, 'none', col('d8ff4a', True), col('8a9a4a'))
        for s_ in (-1, 1): tube([(x + s_ * 26, y + 60, z + 146), (x + s_ * 70, y + 56, z + 172), (x + s_ * 76, y + 50, z + 214)], 12, 2, col('d8c8a0'), b, .6)
        ball(x, y + 66, z + 70, 16, col('d8ff4a', True), b, 1.0)
    elif t == 'earth':  # 지령 현무
        shell, skin_ = col('8a5a28'), col('6a7a40')
        ball(x, y - 30, z + 76, 126, shell, b, .82)
        for dx, dz, r in ((0, 130, 34), (-58, 108, 30), (58, 108, 30), (-92, 62, 27), (92, 62, 27), (-36, 62, 30), (36, 62, 30)):
            yy = y - 30 + math.sqrt(max(0, 126 ** 2 - dx * dx - ((dz - 76) / .82) ** 2)) + 3
            disc(x + dx, yy, z + dz, r, gold, b, 6); disc(x + dx, yy + 2, z + dz, r * .76, col('a87838'), b, 6)
        for s_ in (-1, 1):
            tube([(x + s_ * 70, y + 40, z + 56), (x + s_ * 126, y + 66, z + 20)], 28, 24, skin_, b)
            for q in (-13, 0, 13): cyl(x + s_ * 126 + q, y + 92, 5, z + 2, z + 18, marble, b, .4, 5)
        tube([(x, y + 56, z + 46), (x, y + 96, z + 100)], 27, 24, skin_, b); head_front(x, y + 100, z + 108, 31, skin_, b, 'none', col('ffb020', True))
        for dx, dz, r in ((-176, 150, 18), (-204, 78, 12), (180, 160, 16), (208, 96, 11), (-136, 196, 9), (140, 204, 10)): ball(x + dx, y, z + dz, r, col('8a6a48'), b, .85)
    elif t == 'ocean':  # 오션 블루 레비아탄
        sk, belly, fin = col('1c5a9a'), col('bfe8f4'), col('35c8e8')
        coil = [(x - 190, y + 30, z + 20), (x - 130, y + 40, z + 80), (x - 70, y + 20, z + 16), (x + 10, y - 10, z + 34), (x + 90, y - 16, z + 110), (x + 40, y - 8, z + 160), (x - 26, y + 14, z + 150), (x - 20, y + 36, z + 196)]
        tube(coil, 14, 30, sk, b, .3)
        for i, (px, py, pz) in enumerate(coil[1:-1]): tri((px - 16, py - 6, pz + 20), (px, py - 6, pz + 62), (px + 16, py - 6, pz + 20), fin, b)
        for i in range(8): ball(x - 20 + i * 1.5, y + 62 - i * 2, z + 180 - i * 13, 13, belly, b, .7)
        hx, hy, hz = x - 24, y + 50, z + 212
        ball(hx, hy, hz, 34, sk, b, .95); tube([(hx - 14, hy + 16, hz - 4), (hx - 46, hy + 36, hz - 14)], 20, 11, sk, b); tube([(hx - 12, hy + 14, hz - 26), (hx - 36, hy + 30, hz - 38)], 10, 6, col('12406e'), b)
        for s_ in (-1, 1):
            ball(hx + s_ * 13 - 6, hy + 33, hz + 7, 5.5, col('8ff8ff', True), b, .8)
            for j in range(3): tri((hx + s_ * 24, hy, hz + 16 - j * 16), (hx + s_ * (84 - j * 8), hy - 8, hz + 34 - j * 22), (hx + s_ * 24, hy, hz - 2 - j * 16), fin, b)
            tube([(hx + s_ * 14, hy, hz + 24), (hx + s_ * 34, hy - 10, hz + 66)], 9, 1.5, belly, b, .6)
        for i in range(5): ball(hx - 56 - i * 21, hy + 42 + i * 3, hz - 26 - i * 13, 8 + i * 4, yellow if i < 2 else orange, b, .75)
    elif t == 'steel':  # 메탈 스틸 골렘
        st, dk, glow = col('9aa2b0'), col('50586a'), col('40b0ff', True)
        for s_ in (-1, 1):
            box(x + s_ * 30 - 22, y - 16, x + s_ * 30 + 22, y + 34, z, z + 66, dk, b); box(x + s_ * 30 - 27, y - 18, x + s_ * 30 + 27, y + 42, z, z + 20, st, b)
            box(x + s_ * 96 - 36, y - 24, x + s_ * 96 + 36, y + 30, z + 140, z + 200, st, b); box(x + s_ * 122 - 23, y - 10, x + s_ * 122 + 23, y + 32, z + 74, z + 140, dk, b)
            box(x + s_ * 130 - 34, y - 6, x + s_ * 130 + 34, y + 54, z + 18, z + 84, st, b)
            for q in (-18, 4): box(x + s_ * 130 + q, y + 52, x + s_ * 130 + q + 14, y + 62, z + 22, z + 46, dk, b)
            crystal(x + s_ * 104, y, z + 198, 13, 52, glow, b)
        box(x - 40, y - 16, x + 40, y + 30, z + 62, z + 96, dk, b); box(x - 62, y - 24, x + 62, y + 36, z + 94, z + 182, st, b)
        disc(x, y + 39, z + 140, 24, dk, b, 6); disc(x, y + 41, z + 140, 16, glow, b, 6)
        box(x - 30, y - 8, x + 30, y + 40, z + 180, z + 228, st, b); box(x - 22, y + 40, x + 22, y + 44, z + 200, z + 210, glow, b); tri((x - 8, y + 20, z + 228), (x, y + 20, z + 262), (x + 8, y + 20, z + 228), gold, b)
    elif t == 'void':  # 무극의 환영
        smoke, pale = col('2a2a34'), col('dcdce8', True)
        tube([(x + 120, y - 10, z + 8), (x + 30, y + 20, z - 4), (x - 70, y + 10, z + 22), (x - 30, y - 6, z + 66), (x, y, z + 110)], 5, 42, smoke, b, .28)
        ball(x, y, z + 130, 48, smoke, b, 1.15)
        for s_ in (-1, 1):
            tube([(x + s_ * 34, y + 8, z + 148), (x + s_ * 100, y + 30, z + 108), (x + s_ * 144, y + 52, z + 124)], 22, 12, smoke, b); ball(x + s_ * 156, y + 58, z + 132, 21, pale, b, 1.0); spiral(x + s_ * 156, y + 70, z + 132, s_ * 40, 4, pale, b, 1.8, 36)
        for i in range(18):
            a = math.pi * (-.1 + 1.2 * i / 17); tube([(x + math.cos(a) * 34, y - 14, z + 188 + math.sin(a) * 28), (x + math.cos(a) * 88, y - 18, z + 196 + math.sin(a + .2) * 62)], 12, 1.5, pale if i % 3 == 0 else smoke, b)
        ball(x, y + 14, z + 190, 31, smoke, b, 1.0)
        for s_ in (-1, 1): ball(x + s_ * 12, y + 44, z + 194, 6, pale, b, .7)
        ball(x, y + 46, z + 130, 11, pale, b, 1.0)

def figure(x, y, z, b, o):
    """신의 사자 동상. z는 발밑, o['sc']는 배율."""
    q = o.get('sc', 1.0); n0 = len(objs)
    armor, cape, trim, hr = col(o['armor']), col(o['cape']), col(o['trim']), col(o['hair'])
    glow = col(o['glow'], True); face = col(o.get('skin', 'e8b98e'))
    mesh([(x - 17, y - 10, z + 100), (x + 17, y - 10, z + 100), (x + 44, y - 14, z + 8), (x + 16, y - 14, z + 26), (x, y - 14, z + 4), (x - 16, y - 14, z + 26), (x - 44, y - 14, z + 8)], [(0, 1, 2, 3, 4, 5, 6)], cape, b)
    if o.get('dress'):
        cyl(x, y, 30, z, z + 64, armor, b, 14, 14); cyl(x, y, 31, z + 2, z + 7, trim, b, 30, 14)
        tri((x - 6, y + 27, z + 8), (x, y + 17, z + 62), (x + 6, y + 27, z + 8), trim, b)
    else:
        for s_ in (-1, 1):
            tube([(x + s_ * 9, y, z + 56), (x + s_ * 14, y + 2, z + 8)], 8, 6, cape if o.get('softleg') else armor, b, .6); box(x + s_ * 14 - 8, y - 4, x + s_ * 14 + 8, y + 12, z, z + 9, trim, b); ball(x + s_ * 12, y + 5, z + 30, 7, trim, b, 1.4)
            tri((x + s_ * 3, y + 10, z + 64), (x + s_ * 24, y + 8, z + 28), (x + s_ * 13, y + 10, z + 66), cape, b)
    cyl(x, y, 13, z + 56, z + 100, armor, b, 19, 10); ball(x, y + 16, z + 82, 8, glow, b, 1.2); cyl(x, y, 15, z + 58, z + 63, trim, b, 15, 10)
    hands = []
    for s_ in (-1, 1):
        if not o.get('dress'): ball(x + s_ * 23, y + 2, z + 99, 13, trim, b, .85); tri((x + s_ * 24, y + 3, z + 104), (x + s_ * 42, y + 3, z + 122), (x + s_ * 32, y + 3, z + 98), trim, b)
        h_ = (x + s_ * 34, y + 20, z + 68 + s_ * 6); tube([(x + s_ * 22, y + 4, z + 94), (x + s_ * 30, y + 12, z + 70), h_], 6.5, 5, armor, b, .6); ball(*h_, 6, face, b, 1.0); hands.append(h_)
    ball(x, y + 2, z + 114, 12, face, b, 1.1); ball(x, y - 2, z + 121, 13, hr, b, .85)
    st = o.get('style', 'short')
    if st == 'long': tube([(x, y - 8, z + 116), (x, y - 11, z + 62)], 15, 11, hr, b, .5)
    if st == 'bob': ball(x - 8, y, z + 111, 9, hr, b, 1.2); ball(x + 8, y, z + 111, 9, hr, b, 1.2)
    if st == 'hood': ball(x, y - 6, z + 118, 17, cape, b, 1.1)
    if st == 'mohawk': tri((x - 4, y + 4, z + 128), (x, y + 4, z + 148), (x + 4, y + 4, z + 128), hr, b)
    if st == 'gat': cyl(x, y, 27, z + 126, z + 129, col('141418'), b, 27, 18); cyl(x, y, 11, z + 129, z + 145, col('141418'), b, 10, 14)
    if o.get('halo'): arc(x, y + 1, z + 142, 15, 2.6, glow, b)
    l, r = hands
    def blade(p, e, w_, m):
        tube([p, e], 3, 3, trim, b, .9); dx, dz = e[0] - p[0], e[2] - p[2]; d = math.hypot(dx, dz); nx, nz = -dz / d * w_, dx / d * w_
        poly([(p[0] + dx * .2 + nx, p[1] + 3, p[2] + dz * .2 + nz), (e[0] + nx * .5, e[1] + 3, e[2] + nz * .5), (e[0] + dx * .1, e[1] + 3, e[2] + dz * .1), (e[0] - nx * .5, e[1] + 3, e[2] - nz * .5), (p[0] + dx * .2 - nx, p[1] + 3, p[2] + dz * .2 - nz)], m, b)
    def shield(c, m):
        disc(c[0], c[1] + 6, c[2], 24, trim, b, 6); disc(c[0], c[1] + 8, c[2], 18, m, b, 6); disc(c[0], c[1] + 10, c[2], 7, glow, b, 8)
    wp = o['weapon']
    if wp == 'spear': blade((x - 62, y + 24, z + 40), (x + 66, y + 24, z + 112), 9, glow)
    elif wp == 'sword': blade((r[0] - 4, r[1] + 4, r[2] - 6), (x - 66, y + 26, z + 22), 9, glow)
    elif wp == 'swords': blade(l, (l[0] - 44, l[1], l[2] - 46), 8, glow); blade(r, (r[0] + 44, r[1], r[2] - 46), 8, glow)
    elif wp == 'staff':
        tube([(r[0] + 8, r[1], z + 4), (r[0] + 2, r[1], z + 150)], 3, 3, trim, b, .9); arc(r[0] + 1, r[1] + 3, z + 160, 13, 3, trim, b); ball(r[0] + 1, r[1] + 3, z + 160, 7, glow, b, 1.0)
    elif wp == 'umbrella':
        tube([(l[0] - 6, l[1], z + 4), (l[0] - 6, l[1], z + 158)], 3, 3, trim, b, .9); ball(l[0] - 6, l[1], z + 160, 36, glow, b, .42); cyl(l[0] - 6, l[1], 3, z + 170, z + 188, trim, b, .4)
    elif wp == 'bow':
        arc(r[0] - 14, r[1] + 6, r[2], 44, 4.5, col('6b4a2c'), b, -1.3, 1.3, 30, True); tube([(r[0] - 2, r[1] + 6, r[2] - 43), (r[0] - 2, r[1] + 6, r[2] + 43)], 1.2, 1.2, glow, b, 1.0); blade((x - 40, y + 26, r[2]), (r[0] + 34, r[1] + 6, r[2]), 5, glow)
    elif wp == 'gun':
        tube([(x - 8, y + 24, z + 74), (x - 58, y + 34, z + 82)], 11, 8, col('2a2438'), b, .5); ball(x - 8, y + 30, z + 76, 9, glow, b, 1.0)
        for i in range(4): ball(x - 70 - i * 15, y + 36, z + 83 + (i % 2) * 7, 4 + i * 2, glow, b, 1.0)
    elif wp == 'hammer':
        tube([(l[0], l[1], l[2] - 26), (l[0] - 16, l[1], z + 148)], 3.5, 3.5, trim, b, .9); box(l[0] - 40, l[1] - 12, l[0] + 6, l[1] + 12, z + 138, z + 164, col('50586a'), b); box(l[0] - 34, l[1] + 12, l[0], l[1] + 14, z + 146, z + 156, glow, b); shield(r, armor)
    elif wp == 'swordshield': blade(l, (l[0] - 38, l[1], l[2] - 52), 8, glow); shield(r, col('4a7a3a'))
    elif wp == 'orbs':
        for h_ in hands: ball(h_[0], h_[1] + 8, h_[2], 12, glow, b, 1.0); spiral(h_[0], h_[1] + 22, h_[2], 27, 3, glow, b, 1.8, 30)
    if q != 1.0:
        for ob, _ in objs[n0:]:
            ob.scale = (q, q, q); ob.location = (x / S * (1 - q), -y / S * (1 - q), z / S * (1 - q))

HERO = {
    'sun': dict(armor='d99a2b', cape='c22a18', trim='f0c040', hair='3a2016', weapon='spear', glow='ff8a20', wings='ff8a20'),
    'light': dict(armor='f8f6f0', cape='f4ecd8', trim='e8c45a', hair='b87838', style='long', dress=True, weapon='staff', glow='fff0a8', wings='fff8e0', halo=True),
    'flora': dict(armor='4a7a30', cape='2e5a28', trim='a89040', hair='3a6a30', weapon='bow', glow='a8ff5a'),
    'flame': dict(armor='3a2420', cape='b8281a', trim='c87830', hair='f0b848', style='long', weapon='sword', glow='ff5a10'),
    'ocean': dict(armor='2a5a88', cape='1c426e', trim='a8dce8', hair='2850b0', style='bob', dress=True, weapon='umbrella', glow='a8f0ff'),
    'thunder': dict(armor='f4f2ea', cape='f4f2ea', trim='e0b830', hair='2a1c14', style='mohawk', weapon='sword', glow='fff060'),
    'moon': dict(armor='1c1a24', cape='14121c', trim='a8b0c8', hair='141018', style='long', weapon='swords', glow='d8e0ff'),
    'wind': dict(armor='262a34', cape='1c2028', trim='5a6a88', hair='141014', skin='7a5038', weapon='orbs', glow='8ac0ff'),
    'ice': dict(armor='e8f6fc', cape='b8dcf0', trim='8fc8e8', hair='a8d8f0', style='hood', dress=True, weapon='gun', glow='b8f0ff'),
    'steel': dict(armor='a8b0bc', cape='7a2030', trim='d0a848', hair='8a5a30', weapon='hammer', glow='50c0ff', sc=1.45),
    'earth': dict(armor='7a5030', cape='4a3020', trim='c89838', hair='2a1c14', weapon='swordshield', glow='68e060'),
    'abyss': dict(armor='241c34', cape='140e20', trim='7a5ab8', hair='120c18', style='long', weapon='gun', glow='b050ff'),
    'void': dict(armor='f0f0f4', cape='2a3a6a', trim='8a9ac0', hair='141418', style='gat', dress=True, weapon='sword', glow='c8e0ff'),
    'abode': dict(armor='fffdf6', cape='fff4d8', trim='e6c45c', hair='f8ecc0', style='long', dress=True, weapon='orbs', glow='ffe488', wings='fff6da', halo=True),
}

def grand(h):
    x, f = h['x'], h['front']; b = f; k = f - 140; cy = (k + f) / 2
    steps_base(x, 500, f, k, b, 4); z = 36
    colonnade(x, 500, f, k, z, 92, 14, b, 9); box(x - 34, f - 21, x + 34, f - 18, z, z + 78, dark, b)
    emblem(x, f + 8, z + 100, 20, b)
    for s_ in (-1, 1):
        for j in (1, 3):
            px = x + s_ * (j * 58 + 14); poly([(px - 12, f + 2, z + 88), (px + 12, f + 2, z + 88), (px + 12, f + 2, z + 34), (px, f + 2, z + 22), (px - 12, f + 2, z + 34)], red, b)
            emblem(px, f + 4, z + 64, 7, b)
    z += 103
    colonnade(x, 380, f - 30, k + 4, z, 56, 11, b); z += 67
    backdrop(x, k + 4, z + 86, b)
    if THEME == 'abode': ella(x, cy - 4, z, b)
    else: beast(x, cy - 4, z, b)
    for s_ in (-1, 1):
        obelisk(x + s_ * 226, f - 40, 116, 17, b, 139)
        obelisk(x + s_ * 286, f - 6, 196, 21, b)
        ornament(x + s_ * 176, f - 44, z, 20, b)

def temple(h):
    if h is L['houses'][0]:
        n0 = len(objs); grand(h)
        if BIG: grow(n0, h['x'], h['front'], 1.15, 1, .86)
        return
    x, f, w, d = h['x'], h['front'], h['w'], h['d']; b = f; k = f - d; wa = h['wall'] + 6; ro = h['roof']; cy = (k + f) / 2
    steps_base(x, w, f, k, b, 2); z = 18
    box(x - 15, f - 21, x + 15, f - 18, z, z + wa - 10, dark, b); colonnade(x, w, f, k, z, wa, 6, b); z += wa + 11
    for s_ in (-1, 1):
        px = x + s_ * (w / 2 - 8); cyl(px, f - 8, 6, z, z + 12, gold, b, 11, 10); ornament(px, f - 8, z + 12, 11, b)
    if h['kind'] == 'thatch':  # 둥근 사당
        r = min(w * .27, d * .6); cyl(x, cy, r, z, z + r * .55, marble, b, n=24)
        for i in range(10): a = math.pi * i / 9; cyl(x + math.cos(a) * r, cy + math.sin(a) * r, 3.5, z, z + r * .55, gold, b)
        emblem(x, cy - r * .9, z + r * 1.3, r * .8, b)
        ball(x, cy, z + r * .55, r * 1.04, red, b, .95); cyl(x, cy, 5, z + r * 1.45, z + r * 2.0, gold, b, .5)
    else: roof(x, w, f, k, z, ro, b)

def centerpiece(x, y):
    n0 = len(objs); statue(x, y)
    if BIG: grow(n0, x, y, 1.45, 1.45, 1.45)

def statue(x, y):
    """분수 자리: 단 위의 신의 사자 동상."""
    b = y + 60
    if THEME == 'abode':
        water = col('bfe8ff', True)
        cyl(x, y, 62, 0, 18, marble, b, n=28); cyl(x, y, 63, 18, 21, gold, b, n=28); cyl(x, y, 54, 21, 22, water, b, n=28)
        cyl(x, y, 9, 18, 60, marble, b); cyl(x, y, 30, 58, 66, gold, b, 14, 20); cyl(x, y, 26, 66, 67, water, b, n=20); cyl(x, y, 5, 66, 92, marble, b)
        ball(x, y, 108, 16, yellow, b, 1.0); arc(x, y + 2, 108, 27, 3, gold, b)
        for s_ in (-1, 1): wing(x + s_ * 14, y - 2, 100, s_, 50, marble, b, 10)
        return
    o = HERO[THEME]
    cyl(x, y, 62, 0, 16, marble, b, n=28); cyl(x, y, 63, 16, 19, gold, b, n=28); cyl(x, y, 54, 19, 20, red2, b, n=28)
    for i in range(12): a = 2 * math.pi * i / 12; ornament(x + math.cos(a) * 46, y + math.sin(a) * 46, 20, 9, b)
    cyl(x, y, 30, 16, 52, marble, b, 24, 8); cyl(x, y, 28, 52, 58, gold, b, n=8); z = 58
    emblem(x, y - 24, z + 112, 30, b)
    if o.get('wings'):
        for s_ in (-1, 1): wing(x + s_ * 8, y - 18, z + 92, s_, 94, col(o['wings'], THEME == 'sun'), b, 6)
    figure(x, y, z, b, o)

def dragon(x, y, z, b, cols=('c9481c', 'a92416', 'b8321f', 'e0ae3c'), breath=None):
    """썬 레드 블레이즈 드래곤: 펼친 날개, 왼쪽으로 뿜는 불길, 두 손의 불덩이."""
    mem, body, red, gold = (col(c) for c in cols); red2 = body; fire = col(breath, True) if breath else None
    for s in (-1, 1):  # 날개
        sh = (x + s * 34, y - 22, z + 118); el = (x + s * 110, y - 26, z + 208); wr = (x + s * 178, y - 28, z + 238)
        tips = [(x + s * 300, y - 30, z + 252), (x + s * 292, y - 30, z + 170), (x + s * 236, y - 30, z + 104), (x + s * 160, y - 30, z + 66), (x + s * 74, y - 30, z + 56)]
        for i in range(len(tips) - 1):
            mid = tuple((tips[i][c] + tips[i + 1][c]) / 2 * .8 + wr[c] * .2 for c in range(3))
            tri(wr, tips[i], mid, mem if i % 2 == 0 else red, b); tri(wr, mid, tips[i + 1], red if i % 2 == 0 else mem, b)
        tri(wr, tips[-1], sh, red2, b)
        tube([sh, el, wr], 12, 7, body, b)
        for t in tips[:4]: tube([(wr[0], wr[1] + 2, wr[2]), (t[0], t[1] + 2, t[2])], 4.5, 1.5, gold, b, .8)
        tri((wr[0] - 6, wr[1], wr[2]), (wr[0] + s * 16, wr[1], wr[2] + 42), (wr[0] + 6, wr[1], wr[2]), gold, b)
    tube([(x + 26, y - 6, z + 26), (x + 120, y + 36, z + 8), (x + 196, y + 54, z + 6), (x + 238, y + 50, z + 40)], 26, 5, body, b)  # 꼬리
    tri((x + 232, y + 50, z + 34), (x + 270, y + 50, z + 74), (x + 246, y + 50, z + 30), gold, b)
    for s in (-1, 1):  # 뒷다리
        ball(x + s * 46, y + 8, z + 34, 34, body, b, 1.1); tube([(x + s * 56, y + 22, z + 30), (x + s * 66, y + 46, z + 8)], 17, 13, body, b)
        for q in (-13, 0, 13): cyl(x + s * 66 + q, y + 60, 6, z - 2, z + 14, gold, b, .5, 6)
    ball(x, y, z + 72, 52, body, b, 1.25)
    for i in range(6):  # 가슴 비늘
        zz = z + 116 - i * 18; w = 25 - abs(i - 1.5) * 3
        mesh([(x - w, y + 54, zz), (x, y + 58, zz + 9), (x + w, y + 54, zz), (x, y + 58, zz - 16)], [(0, 1, 2, 3)], gold if i % 2 else yellow, b)
    for s in (-1, 1):  # 팔과 불덩이
        tube([(x + s * 42, y + 16, z + 104), (x + s * 88, y + 40, z + 62), (x + s * 130, y + 58, z + 78)], 20, 13, body, b)
        for j in range(3): tri((x + s * (46 + j * 12), y + 30, z + 118 - j * 7), (x + s * (74 + j * 17), y + 30, z + 150 - j * 12), (x + s * (64 + j * 12), y + 30, z + 104 - j * 7), gold, b)
        ox = x + s * 146; emblem(ox, y + 70, z + 108, 22, b)
        for q in (-12, 0, 12): cyl(ox + q, y + 68, 4, z + 78, z + 94, gold, b, .5, 6)
    tube([(x, y + 10, z + 112), (x + 8, y + 30, z + 156), (x - 6, y + 48, z + 186)], 30, 22, body, b)  # 목
    hx, hy, hz = x - 16, y + 58, z + 196
    ball(hx, hy, hz, 31, body, b, .95); tube([(hx - 18, hy + 8, hz - 2), (hx - 58, hy + 14, hz - 8)], 19, 10, body, b)
    tube([(hx - 14, hy + 8, hz - 22), (hx - 48, hy + 14, hz - 34)], 10, 6, red2, b)
    for i in range(4): tri((hx - 26 - i * 9, hy + 26, hz - 14), (hx - 30 - i * 9, hy + 26, hz - 27), (hx - 34 - i * 9, hy + 26, hz - 15), marble, b)
    for s in (-1, 1):
        ball(hx + s * 13 - 6, hy + 29, hz + 6, 5.5, yellow, b, .8)
        tube([(hx + s * 18, hy, hz + 20), (hx + s * 44, hy - 8, hz + 46), (hx + s * 52, hy - 14, hz + 78)], 10, 1.5, gold, b, .6)
        for j in range(3): tri((hx + s * 24, hy, hz + 8 - j * 13), (hx + s * (58 - j * 5), hy - 6, hz + 16 - j * 16), (hx + s * 22, hy, hz - 4 - j * 13), gold, b)
    for i in range(7):  # 왼쪽 아래로 뿜는 불길
        t = i / 6; ball(hx - 70 - 95 * t, hy + 20 + 8 * t, hz - 24 - 44 * t, 7 + 17 * t, fire or (yellow if i < 3 else orange), b, .75)

if THEME.startswith('mg_'): exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'magye_in.py'), encoding='utf-8').read())

# 가로수·꽃나무·덤불·가로등 자리에는 태양 장식을 세운다
for x_, y_, h_, r_ in L['trees']: obelisk(x_, y_, 56, 10, y_ + 6)
for x_, y_, h_, r_ in L['blossoms']: brazier(x_, y_, 26, 22, y_ + 6)
for x_, y_, r_ in L['bushes']: brazier(x_, y_, 6, 10, y_ + 6)
for x_, y_ in L['lamps']: brazier(x_, y_, 46, 12, y_ + 3)
L['trees'] = L['blossoms'] = L['bushes'] = L['lamps'] = []

def cloud(x, y, z, r, base):
    c = mat('cloud', srgb(PAL[6]))
    for dx, dy, s in ((0, 0, 1), (-.9, .15, .7), (.95, .1, .75), (-1.65, .3, .45), (1.7, .25, .42), (.35, -.35, .65)):
        ball(x + dx * r, y + dy * r, z, r * s, c, base, .42)

def islet(x, y, r, z):
    rock = col(PAL[3])
    cyl(x, y, 3, z - r * 1.5, z, rock, 0, r * .95, 9); cyl(x, y, r, z, z + 9, gold, 0, n=18); cyl(x, y, r * .8, z + 9, z + 13, marble, 0, n=18)
    for i in range(3): tri((x - r * .5 + i * r * .5 - 5, y, z - 4), (x - r * .5 + i * r * .5, y, z - r * (1.1 + .5 * (i == 1))), (x - r * .5 + i * r * .5 + 5, y, z - 4), red2, 0)
    for i in range(6): a = 2 * math.pi * i / 6; cyl(x + math.cos(a) * r * .5, y + math.sin(a) * r * .5, 4, z + 13, z + 52, marble, 0)
    ball(x, y, z + 52, r * .6, mats['sred'], 0, .6); emblem(x, y + r * .3, z + 52 + r * .72, r * .24, 0)
    cloud(x + r * .3, y + 10, z - r * 1.5, r * .6, 0)

def sky_setting():
    global red
    red = mats['sred']  # scene.py가 가로등 색으로 다시 묶은 것을 되돌린다
    gx, gy, gw = L['gate']; ry = L['rampart'][0]
    if THEME == 'abode': cloister()
    for a, c in ((40, gx - gw / 2), (gx + gw / 2, L['w'] - 40)):  # 섬 가장자리 난간
        box(a, ry - 8, c, ry, 24, 30, gold, ry); n = int((c - a) / 34)
        for i in range(n + 1): cyl(a + (c - a) * i / n, ry - 4, 5, 0, 24, marble, ry)
        for i in range(0, n + 1, 5): ornament(a + (c - a) * i / n, ry - 4, 30, 9, ry)
    for s in (-1, 1): obelisk(gx + s * 62, ry - 20, 92, 17, ry)  # 태양의 문
    for i in range(60): cloud(random.uniform(-150, L['w'] + 150), random.uniform(-430, 20), -30, random.uniform(30, 56), 0)
    for i in range(30): cloud(-100 + i * (L['w'] + 200) / 29, L['h'] + random.uniform(20, 60), -10, random.uniform(30, 48), 0)
    for x_, y_, r_, z_ in ((150, -170, 80, 60), (440, -270, 52, 90), (L['w'] - 440, -260, 58, 92), (L['w'] - 150, -160, 76, 56)): islet(x_, y_, r_, z_)
