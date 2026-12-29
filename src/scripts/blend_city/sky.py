# 신계 신전 뼈대. scene.py가 exec로 불러 같은 전역(mat, mesh, box, cyl, ball, L ...)을 쓴다.
# THEME: 신전 이름 (sun ...). 집·문·분수·가로수 자리는 도시 배치 그대로라 게임의 막힘·문 좌표가 맞는다.
marble, gold = mat('marble', srgb('f3e7cc')), mat('gold', srgb('e0ae3c'))
red, red2 = mat('sred', srgb('b8321f')), mat('sred2', srgb('7d1d16'))
orange, yellow = mat('forange', srgb('ff7a1a'), True), mat('fyellow', srgb('ffd23c'), True)
skin, hair = mat('skin', srgb('e8b98e')), mat('hair', srgb('3a2016'))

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
    cyl(x, y, s * .55, 0, h, red2, base, s * .35, 8); cyl(x, y, s * .5, h, h + s * .7, gold, base, s, 12); flame(x, y, h + s * .7, s, base)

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
    cyl(x, y, s * .5, z + h, z + h + s, gold, base, .5, 4); sun(x, y + s, z + h + s * 2.1, s * .85, base, 8, 1.7)

def dragon(x, y, z, b):
    """썬 레드 블레이즈 드래곤: 펼친 날개, 왼쪽으로 뿜는 불길, 두 손의 불덩이."""
    mem = mat('dmem', srgb('c9481c')); body = mat('dbody', srgb('a92416'))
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
        ox = x + s * 146; sun(ox, y + 70, z + 108, 22, b, 9, 1.6)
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
        t = i / 6; ball(hx - 70 - 95 * t, hy + 20 + 8 * t, hz - 24 - 44 * t, 7 + 17 * t, yellow if i < 3 else orange, b, .75)

def grand(h):
    x, f = h['x'], h['front']; b = f; k = f - 140; cy = (k + f) / 2
    steps_base(x, 500, f, k, b, 4); z = 36
    colonnade(x, 500, f, k, z, 92, 14, b, 9); box(x - 34, f - 21, x + 34, f - 18, z, z + 78, dark, b)
    sun(x, f + 8, z + 100, 20, b, 12, 1.8)
    for s in (-1, 1):
        for j in (1, 3):
            px = x + s * (j * 58 + 14); mesh([(px - 12, f + 2, z + 88), (px + 12, f + 2, z + 88), (px + 12, f + 2, z + 34), (px, f + 2, z + 22), (px - 12, f + 2, z + 34)], [(0, 1, 2, 3, 4)], red, b)
            disc(px, f + 3.5, z + 64, 8, gold, b, 20)
    z += 103
    colonnade(x, 380, f - 30, k + 4, z, 56, 11, b); z += 67
    sun(x, k + 4, z + 86, 128, b, 16, 1.5)
    dragon(x, cy - 4, z, b)
    for s in (-1, 1):
        obelisk(x + s * 226, f - 40, 116, 17, b, 139)
        obelisk(x + s * 286, f - 6, 196, 21, b)
        brazier(x + s * 170, f - 36, 24, 18, b) if False else flame(x + s * 176, f - 44, z, 20, b)

def temple(h):
    if h.get('red'): return grand(h)
    x, f, w, d = h['x'], h['front'], h['w'], h['d']; b = f; k = f - d; wa = h['wall'] + 6; ro = h['roof']; cy = (k + f) / 2
    steps_base(x, w, f, k, b, 2); z = 18
    box(x - 15, f - 21, x + 15, f - 18, z, z + wa - 10, dark, b); colonnade(x, w, f, k, z, wa, 6, b); z += wa + 11
    for s in (-1, 1):
        px = x + s * (w / 2 - 8); cyl(px, f - 8, 6, z, z + 12, gold, b, 11, 10); flame(px, f - 8, z + 12, 11, b)
    if h['kind'] == 'thatch':  # 둥근 태양 사당
        r = min(w * .27, d * .6); cyl(x, cy, r, z, z + r * .55, marble, b, n=24)
        for i in range(10): a = math.pi * i / 9; cyl(x + math.cos(a) * r, cy + math.sin(a) * r, 3.5, z, z + r * .55, gold, b)
        sun(x, cy - r * .9, z + r * 1.25, r * .95, b, 12, 1.4)
        ball(x, cy, z + r * .55, r * 1.04, red, b, .95); cyl(x, cy, 5, z + r * 1.45, z + r * 2.0, gold, b, .5)
    else:  # 붉은 지붕 + 태양 박공
        rr = ro * .9
        mesh([(x - w / 2 - 12, f + 8, z), (x + w / 2 + 12, f + 8, z), (x, f + 8, z + rr), (x - w / 2 - 12, k - 4, z), (x + w / 2 + 12, k - 4, z), (x, k - 4, z + rr)],
             [(0, 1, 2), (3, 4, 5), (0, 2, 5, 3), (1, 2, 5, 4), (0, 1, 4, 3)], red, b)
        for s in (-1, 1):
            tube([(x + s * (w / 2 + 12), f + 9, z + 2), (x, f + 9, z + rr + 2)], 3.5, 3.5, gold, b, .9)
            tri((x + s * (w / 2 + 4), f + 9, z + 2), (x + s * (w / 2 + 26), f + 9, z + 30), (x + s * (w / 2 - 14), f + 9, z + 10), gold, b)
        sun(x, f + 11, z + rr * .42, 10, b, 10, 1.8)

def centerpiece(x, y):
    """분수 자리: 화염 못 위의 엘클 동상 (화염 날개, 태양 창)."""
    b = y + 60; armor, cape = mat('armor', srgb('d99a2b')), mat('cape', srgb('c22a18'))
    cyl(x, y, 62, 0, 16, marble, b, n=28); cyl(x, y, 63, 16, 19, gold, b, n=28); cyl(x, y, 54, 19, 20, red2, b, n=28)
    for i in range(14): a = 2 * math.pi * i / 14; flame(x + math.cos(a) * 46, y + math.sin(a) * 46, 20, 9, b)
    cyl(x, y, 30, 16, 52, marble, b, 24, 8); cyl(x, y, 28, 52, 58, gold, b, n=8); z = 58
    sun(x, y - 24, z + 112, 34, b, 16, 1.5)
    for s in (-1, 1):  # 화염 날개
        for j in range(7):
            a = math.radians(-14 + j * 13); R = 92 - abs(j - 4) * 9; yy = y - 16 + j * .6
            tri((x + s * 8, yy, z + 84), (x + s * math.cos(a) * R, yy, z + 96 + math.sin(a) * R), (x + s * 10, yy, z + 104), orange if j % 2 else yellow, b)
    mesh([(x - 17, y - 10, z + 100), (x + 17, y - 10, z + 100), (x + 44, y - 14, z + 10), (x + 16, y - 14, z + 28), (x, y - 14, z + 6), (x - 16, y - 14, z + 28), (x - 44, y - 14, z + 10)], [(0, 1, 2, 3, 4, 5, 6)], cape, b)
    for s in (-1, 1):
        tube([(x + s * 9, y, z + 56), (x + s * 14, y + 2, z + 8)], 8, 6, cape, b, .6); box(x + s * 14 - 8, y - 4, x + s * 14 + 8, y + 12, z, z + 9, armor, b)
        ball(x + s * 12, y + 5, z + 30, 7, armor, b, 1.4)
        tri((x + s * 3, y + 10, z + 64), (x + s * 24, y + 8, z + 30), (x + s * 12, y + 10, z + 66), red, b)
    cyl(x, y, 13, z + 56, z + 100, armor, b, 19, 10); ball(x, y + 16, z + 82, 8, yellow, b, 1.2)
    for s in (-1, 1):
        ball(x + s * 23, y + 2, z + 99, 13, gold, b, .85); tri((x + s * 24, y + 3, z + 104), (x + s * 42, y + 3, z + 122), (x + s * 32, y + 3, z + 98), gold, b)
        tube([(x + s * 24, y + 4, z + 94), (x + s * 30, y + 12, z + 70), (x + s * 20, y + 20, z + 66 + s * 8)], 6.5, 5, cape, b, .6)
    ball(x, y + 2, z + 114, 12, skin, b, 1.1); ball(x, y - 2, z + 121, 13, hair, b, .85)
    a, e = (x - 62, y + 22, z + 40), (x + 66, y + 22, z + 110)
    tube([a, e], 3.5, 3.5, orange, b, .9)
    mesh([(e[0] - 4, y + 22, e[2] + 8), (e[0] + 52, y + 22, e[2] + 30), (e[0] + 10, y + 22, e[2] - 10)], [(0, 1, 2)], yellow, b)
    sun(e[0] - 14, y + 26, e[2] - 7, 9, b, 8, 1.8)

# 가로수·꽃나무·덤불·가로등 자리에는 태양 장식을 세운다
for x_, y_, h_, r_ in L['trees']: obelisk(x_, y_, 56, 10, y_ + 6)
for x_, y_, h_, r_ in L['blossoms']: brazier(x_, y_, 26, 22, y_ + 6)
for x_, y_, r_ in L['bushes']: brazier(x_, y_, 6, 10, y_ + 6)
for x_, y_ in L['lamps']: brazier(x_, y_, 46, 12, y_ + 3)
L['trees'] = L['blossoms'] = L['bushes'] = L['lamps'] = []

def cloud(x, y, z, r, base):
    c = mat('cloud', srgb('fff0dc'))
    for dx, dy, s in ((0, 0, 1), (-.9, .15, .7), (.95, .1, .75), (-1.65, .3, .45), (1.7, .25, .42), (.35, -.35, .65)):
        ball(x + dx * r, y + dy * r, z, r * s, c, base, .42)

def islet(x, y, r, z):
    rock = mat('rock', srgb('8a4a34'))
    cyl(x, y, 3, z - r * 1.5, z, rock, 0, r * .95, 9); cyl(x, y, r, z, z + 9, gold, 0, n=18); cyl(x, y, r * .8, z + 9, z + 13, marble, 0, n=18)
    for i in range(3): tri((x - r * .5 + i * r * .5 - 5, y, z - 4), (x - r * .5 + i * r * .5, y, z - r * (1.1 + .5 * (i == 1))), (x - r * .5 + i * r * .5 + 5, y, z - 4), orange, 0)
    for i in range(6): a = 2 * math.pi * i / 6; cyl(x + math.cos(a) * r * .5, y + math.sin(a) * r * .5, 4, z + 13, z + 52, marble, 0)
    ball(x, y, z + 52, r * .6, red, 0, .6); sun(x, y + r * .3, z + 52 + r * .62, r * .26, 0, 10, 1.7)
    cloud(x + r * .3, y + 10, z - r * 1.5, r * .6, 0)

def sky_setting():
    gx, gy, gw = L['gate']; ry = L['rampart'][0]
    for a, c in ((40, gx - gw / 2), (gx + gw / 2, L['w'] - 40)):  # 섬 가장자리 난간
        box(a, ry - 8, c, ry, 24, 30, gold, ry); n = int((c - a) / 34)
        for i in range(n + 1): cyl(a + (c - a) * i / n, ry - 4, 5, 0, 24, marble, ry)
        for i in range(0, n + 1, 5): flame(a + (c - a) * i / n, ry - 4, 30, 9, ry)
    for s in (-1, 1): obelisk(gx + s * 62, ry - 20, 92, 17, ry)  # 태양의 문
    for i in range(60): cloud(random.uniform(-150, L['w'] + 150), random.uniform(-430, 20), -30, random.uniform(30, 56), 0)
    for i in range(30): cloud(-100 + i * (L['w'] + 200) / 29, L['h'] + random.uniform(20, 60), -10, random.uniform(30, 48), 0)
    for x_, y_, r_, z_ in ((150, -170, 80, 60), (440, -270, 52, 90), (L['w'] - 440, -260, 58, 92), (L['w'] - 150, -160, 76, 56)): islet(x_, y_, r_, z_)
