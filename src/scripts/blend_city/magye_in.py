# sky.py 가 exec 로 실행한다 (THEME 이 mg_ 로 시작할 때: 마계 영지 안). 상징·장식을 영지 것으로 바꾸고 건물 7채를 정의한다.
# 건물 자리는 신계 신전과 같고(temple_in.py), 게임의 영지 건물 id 순서를 따른다.
D_ = THEME[3:]
black = mat('mblack', srgb('17141c'))
bone = mat('mbone', srgb('d8d0bc'))


def skull(x, y, z, s, base):
    ball(x, y, z + s * .25, s, bone, base, .85); box(x - s * .55, y - s * .4, x + s * .55, y + s * .5, z - s * .8, z - s * .2, bone, base)
    for q in (-1, 1): ball(x + q * s * .42, y + s * .9, z + s * .2, s * .28, black, base, 1.0)


def horn(x, y, z, s, side, m, base):
    tube([(x, y, z), (x + side * s * .9, y, z + s * .5), (x + side * s * 1.2, y, z + s * 1.5)], s * .34, s * .04, m, base, .5)


def eye(x, y, z, r, base):
    poly([(x - r * 1.6, y, z), (x - r * .6, y, z + r * .8), (x + r * .6, y, z + r * .8), (x + r * 1.6, y, z), (x + r * .6, y, z - r * .8), (x - r * .6, y, z - r * .8)], bone, base)
    disc(x, y + 1.5, z, r * .62, orange, base); disc(x, y + 3, z, r * .24, black, base)


def emblem(x, y, z, r, base, big=False):
    """영지의 상징."""
    t = D_
    if t == 'magye':
        disc(x, y, z, r * .8, red2, base, 8); eye(x, y + 2, z, r * .42, base)
        for q in (-1, 1): horn(x + q * r * .6, y, z + r * .4, r, q, black, base)
    elif t == 'bloodmoon':
        disc(x, y, z, r * 1.15, orange, base); disc(x - r * .3, y + 1, z + r * .2, r * .22, red, base); arc(x, y + 2, z, r * 1.3, r * .2, red2, base, math.radians(140), math.radians(400), 40, True)
    elif t == 'carnage':
        disc(x, y, z, r * .6, red, base, 6)
        for q in (-1, 1):
            tube([(x - q * r * 1.1, y + 2, z - r * 1.1), (x + q * r * 1.2, y + 2, z + r * 1.2)], r * .11, r * .07, bone, base, .9)
            tube([(x - q * r * .95, y + 3, z - r * .45), (x - q * r * .45, y + 3, z - r * .95)], r * .09, r * .09, gold, base, .9)
    elif t == 'chronopol':
        for i in range(12):
            a = i * math.pi / 6; c, q = math.cos(a), math.sin(a); w_ = r * .17
            poly([(x + c * r - q * w_, y, z + q * r + c * w_), (x + c * r * 1.35 - q * w_ * .7, y, z + q * r * 1.35 + c * w_ * .7), (x + c * r * 1.35 + q * w_ * .7, y, z + q * r * 1.35 - c * w_ * .7), (x + c * r + q * w_, y, z + q * r - c * w_)], gold, base)
        disc(x, y + 1, z, r * 1.05, gold, base); disc(x, y + 2, z, r * .84, bone, base)
        tube([(x, y + 4, z), (x, y + 4, z + r * .7)], r * .07, r * .04, black, base, .9); tube([(x, y + 4, z), (x + r * .5, y + 4, z - r * .1)], r * .09, r * .05, black, base, .9)
    elif t == 'delirium':
        for k_ in range(2): spiral(x, y - 1, z, r * 1.5, r * .09, red if k_ else orange, base, 1.8 + k_ * .5, 50)
        eye(x, y + 3, z, r * .62, base)
    elif t == 'endrasil':
        tube([(x, y, z - r), (x, y, z + r * .2)], r * .34, r * .2, black, base, .5)
        for q, dx, dz in ((-1, 1.5, .9), (1, 1.6, .7), (-1, .9, 1.6), (1, .7, 1.7), (1, .1, 1.3)):
            tube([(x, y, z), (x + q * r * dx * .6, y, z + r * dz * .6), (x + q * r * dx, y, z + r * dz)], r * .14, r * .03, black, base, .5); ball(x + q * r * dx, y + 2, z + r * dz, r * .16, orange, base, 1.0)
    elif t == 'infernos':
        for q, m, dy in ((1.55, orange, 0), (1.05, yellow, 1.5)):
            poly([(x + u * r * q, y + dy, z + v * r * q - r * .2) for u, v in ((0, -.85), (.75, -.45), (.85, .25), (.45, .1), (.55, .85), (.12, .55), (0, 1.55), (-.28, .7), (-.62, 1.0), (-.6, .15), (-.9, .35), (-.75, -.45))], m, base)
    elif t == 'necropolis':
        arc(x, y - 1, z, r * 1.35, r * .1, orange, base); skull(x, y, z, r * .85, base)
    elif t == 'noctia':
        disc(x, y, z, r * .85, col('10163a'), base); arc(x, y + 2, z, r * 1.05, r * .34, yellow, base, math.radians(120), math.radians(380), 40, True)
        for dx, dz, q in ((-1.6, .9, .34), (1.5, 1.1, .26), (1.65, -.5, .2)): star(x + dx * r, y, z + dz * r, r * q, 4, .25, yellow, base)
    elif t == 'nulbarion':
        arc(x, y, z, r * 1.25, r * .1, marble, base); arc(x, y + 1, z, r * .98, r * .06, yellow, base); disc(x, y + 2, z, r * .85, col('04040a'), base)
        for i in range(7): a = i * 2.4; crystal(x + math.cos(a) * r * 1.6, y, z + math.sin(a) * r * 1.3, r * .14, r * .5, marble, base)
    elif t == 'seraphiel':
        for q in (-1, 1): wing(x + q * r * .3, y, z - r * .2, q, r * 2.1, black, base, 8)
        arc(x, y + 3, z + r * .2, r * .8, r * .1, yellow, base, .5, 5.6, 34)
    else:  # venomgarden
        for i in range(8):
            a = 2 * math.pi * i / 8; c, q = math.cos(a), math.sin(a)
            poly([(x + c * r * .3, y, z + q * r * .3), (x + math.cos(a - .3) * r, y, z + math.sin(a - .3) * r), (x + c * r * 1.55, y, z + q * r * 1.55), (x + math.cos(a + .3) * r, y, z + math.sin(a + .3) * r)], red if i % 2 else red2, base)
        disc(x, y + 2, z, r * .6, orange, base); disc(x, y + 3, z, r * .3, yellow, base)


def ornament(x, y, z, s, base):
    t = D_
    if t == 'magye': crystal(x, y, z, s * .42, s * 2.0, orange, base); horn(x - s * .3, y, z, s * .8, -1, black, base); horn(x + s * .3, y, z, s * .8, 1, black, base)
    elif t == 'bloodmoon': ball(x, y, z + s, s * .6, orange, base, 1.0); arc(x, y + 2, z + s, s * .95, s * .14, red2, base, math.radians(140), math.radians(400), 20, True)
    elif t == 'carnage':
        for q, h_ in ((-.6, 1.4), (0, 2.1), (.6, 1.3)): cyl(x + q * s, y, s * .12, z, z + s * h_, black, base, s * .08, 6); cyl(x + q * s, y, s * .26, z + s * h_, z + s * (h_ + .7), bone, base, .3, 4)
        flame(x, y, z, s * .5, base)
    elif t == 'chronopol': emblem(x, y, z + s, s * .62, base)
    elif t == 'delirium': ball(x, y, z + s, s * .7, red2, base, 1.0); eye(x, y + s * .75, z + s, s * .36, base)
    elif t == 'endrasil':
        for dx, q in ((-.55, .7), (.4, 1.0)): cyl(x + dx * s, y, s * .16, z, z + s * q * 1.1, bone, base, s * .12, 8); ball(x + dx * s, y, z + s * q * 1.2, s * q * .55, orange, base, .55)
    elif t == 'infernos': flame(x, y, z, s * 1.15, base)
    elif t == 'necropolis': skull(x, y, z + s * .8, s * .62, base); flame(x, y - s * .4, z + s * 1.3, s * .45, base)
    elif t == 'noctia': arc(x, y, z + s, s * .75, s * .24, yellow, base, math.radians(120), math.radians(380), 18, True)
    elif t == 'nulbarion': ball(x, y, z + s * 1.1, s * .5, black, base, 1.0); arc(x, y + 2, z + s * 1.1, s * .85, s * .1, marble, base)
    elif t == 'seraphiel':
        for q in (-1, 1): wing(x, y, z + s * .5, q, s * 1.5, black, base, 6)
        ball(x, y, z + s * .7, s * .28, yellow, base, 1.0)
    else:
        ball(x, y, z + s * .8, s * .55, orange, base, 1.0)
        for q in (-1, 1): tube([(x, y, z), (x + q * s * .7, y, z + s * .6), (x + q * s * .5, y, z + s * 1.6)], s * .16, s * .03, red, base, .5)


def gargoyle(x, y, z, b, q=1.0):
    """뿔과 날개가 있는 마수 석상."""
    n0 = len(objs); m = col('3a3542')
    for s in (-1, 1):
        wing(x + s * 14, y - 8, z + 46, s, 62, black, b, 16); horn(x + s * 12, y + 18, z + 88, 18, s, bone, b)
        ball(x + s * 20, y + 6, z + 16, 15, m, b, 1.1); tube([(x + s * 14, y + 16, z + 44), (x + s * 20, y + 26, z)], 8, 7, m, b, .6)
    ball(x, y, z + 38, 27, m, b, 1.2); ball(x, y + 14, z + 76, 18, m, b, 1.0); ball(x, y + 28, z + 70, 9, m, b, .8)
    for s in (-1, 1): ball(x + s * 8, y + 30, z + 82, 3.6, orange, b, 1.0)
    if q != 1.0: grow(n0, x, y, q, q, q)


def spire(x, y, r, z0, h, m, base):
    cyl(x, y, r, z0, z0 + h * .62, m, base, r * .8, 8); cyl(x, y, r * 1.12, z0 + h * .62, z0 + h * .66, gold, base, r * 1.12, 8); cyl(x, y, r * .86, z0 + h * .66, z0 + h, red, base, 1, 8)


def pedestal(x, y, r, h, base):
    cyl(x, y, r, 0, h, marble, base, r * .8, 8); cyl(x, y, r * .92, h, h + 6, gold, base, r * .92, 8)


def obsidian_throne(h):
    """흑요석 왕좌: 뾰족탑이 솟은 거대한 성전."""
    x, f, w, d = h['x'], h['front'], h['w'], h['d']; b = f; k = f - d
    steps_base(x, w, f, k, b, 4); z = 36
    box(x - 36, f - 21, x + 36, f - 18, z, z + 84, black, b); colonnade(x, w, f, k, z, 96, 14, b, 9); z += 107
    colonnade(x, w * .7, f - 30, k + 6, z, 60, 10, b); z += 71
    box(x - 90, k + 12, x + 90, f - 56, z, z + 56, marble, b)
    for s in (-1, 1):
        spire(x + s * 72, f - 62, 22, z, 140, marble, b); spire(x + s * w * .33, f - 44, 26, 107, 190, marble, b); spire(x + s * (w / 2 + 30), f - 16, 30, 0, 250, marble, b)
        horn(x + s * 34, f - 56, z + 56, 56, s, bone, b)
        for j in (1, 3):
            px = x + s * (j * 62 + 8); poly([(px - 13, f + 2, 118), (px + 13, f + 2, 118), (px + 13, f + 2, 56), (px, f + 2, 42), (px - 13, f + 2, 56)], red, b); emblem(px, f + 5, 90, 8, b)
    emblem(x, f - 40, z + 110, 52, b, True)
    for i in range(5): box(x - 66 - i * 7, f + i * 13, x + 66 + i * 7, f + 14 + i * 13, 0, 36 - i * 7, marble, b)
    box(x - 16, f, x + 16, f + 66, 36, 37, red2, b)


def abyss_beast_pen(h):
    """심연 마수 우리: 쇠창살 우리와 가시 지붕, 양옆 마수 석상."""
    x, f, w, d = h['x'], h['front'], h['w'], h['d']; b = f; k = f - d
    box(x - w / 2, k, x + w / 2, f, 0, 14, marble, b); box(x - w / 2 + 6, k + 4, x + w / 2 - 6, f - 30, 14, 92, black, b)
    for i in range(15): px = x - w / 2 + 8 + (w - 16) * i / 14; cyl(px, f - 6, 3.2, 14, 92, col('9a9aa8'), b, 3.2, 6); cyl(px, f - 6, 4.5, 118, 134, bone, b, .3, 4)
    box(x - w / 2 - 4, k - 4, x + w / 2 + 4, f + 2, 92, 118, marble, b); box(x - w / 2 - 5, f + 1, x + w / 2 + 5, f + 4, 102, 110, gold, b)
    for q in (-40, 0, 40):
        for s in (-1, 1): ball(x + q + s * 5, f - 22, 48 + abs(q) * .2, 3.8, orange, b, 1.0)
    emblem(x, f + 6, 154, 24, b)
    for s in (-1, 1):
        px, py = x + s * (w / 2 + 14), f + 40
        pedestal(px, py, 30, 30, py); gargoyle(px, py, 36, py, .9)


def war_command(h):
    """심연 전쟁사령부: 가시 흉벽의 요새, 뿔 달린 탑, 깃발."""
    x, f, w, d = h['x'], h['front'], h['w'], h['d']; b = f; k = f - d
    box(x - w / 2, k, x + w / 2, f, 0, 100, marble, b); box(x - w / 2 - 4, k - 4, x + w / 2 + 4, f + 4, 100, 108, gold, b)
    for i in range(10): px = x - w / 2 + i * w / 10; cyl(px + w / 20, f - 3, 9, 108, 138, black, b, .5, 4)
    box(x - 34, f - 1, x + 34, f + 2, 0, 60, black, b); arc(x, f + 3, 60, 36, 6, bone, b, 0, math.pi)
    for i in range(7): px = x - 30 + i * 10; tube([(px, f + 4, 0), (px, f + 4, 60)], 1.6, 1.6, col('9a9aa8'), b, .9)
    for s in (-1, 1):
        tx = x + s * (w / 2 - 4); spire(tx, f - 30, 40, 0, 250, marble, b); horn(tx - s * 6, f - 30, 156, 40, s, bone, b)
        bx = x + s * 92; poly([(bx - 17, f + 3, 92), (bx + 17, f + 3, 92), (bx + 17, f + 3, 34), (bx, f + 3, 18), (bx - 17, f + 3, 34)], red, b); emblem(bx, f + 6, 62, 11, b)
        rx = x + s * (w / 2 + 44); box(rx - 24, f + 18, rx + 24, f + 24, 30, 36, black, f + 24)
        for i in range(5): cyl(rx - 18 + i * 9, f + 21, 2, 0, 76, black, f + 24); cyl(rx - 18 + i * 9, f + 21, 5, 76, 92, bone, f + 24, .4)


def extraction_tower(h):
    """마력 추출탑: 빛나는 큰 수정을 쇠 발톱이 감싼 탑과 관."""
    x, f, w, d = h['x'], h['front'], h['w'], h['d']; b = f; cy = f - d / 2
    box(x - w / 2, cy - 46, x + w / 2, f, 0, 14, marble, b)
    cyl(x, cy, 76, 14, 70, marble, b, 62, 8); cyl(x, cy, 68, 70, 80, gold, b, 68, 8)
    crystal(x, cy, 80, 36, 118, orange, b)
    for s in (-1, 1):
        tube([(x + s * 66, cy + 20, 70), (x + s * 80, cy + 24, 120), (x + s * 34, cy + 30, 168)], 10, 3, black, b, .5)
        for j, (dx, q) in enumerate(((132, 1.0), (176, .72))):
            px = x + s * dx; cyl(px, cy + 16, 24 - j * 4, 14, 30, marble, b, n=8); crystal(px, cy + 16, 30, 18 * q, 104 * q, orange, b)
        tube([(x + s * 70, f - 12, 44), (x + s * 132, f - 8, 26)], 7, 7, col('7a6a50'), b, .6)
    emblem(x, f + 8, 52, 17, b)


def torture_overseer(h):
    """고문 감독관의 감시탑: 3층 팔각 누각, 뾰족 처마와 늘어진 쇠사슬, 꼭대기의 감시 눈."""
    x, f, w, d = h['x'], h['front'], h['w'], h['d']; b = f; cy = f - d / 2
    cyl(x, cy, w * .52, 0, 14, marble, b, n=8); z = 14
    for r in (w * .34, w * .26, w * .19):
        for j in range(8): a = 2 * math.pi * (j + .5) / 8; cyl(x + math.cos(a) * r, cy + math.sin(a) * r, 6, z, z + 52, black, b)
        cyl(x, cy, r * .52, z, z + 52, marble, b, n=8)
        cyl(x, cy, r * 1.36, z + 52, z + 58, gold, b, n=8); cyl(x, cy, r * 1.32, z + 58, z + 84, red, b, r * .66, 8)
        for j in range(8):
            a = 2 * math.pi * j / 8; px, py = x + math.cos(a) * r * 1.34, cy + math.sin(a) * r * 1.34
            cyl(px, py, 4, z + 58, z + 76, bone, b, .3, 4)
            if j in (1, 2, 3):
                for i in range(5): ball(px, py, z + 50 - i * 8, 3, col('9a9aa8'), b, 1.2)
        z += 80
    eye(x, cy + 16, z + 34, 20, b); horn(x - 30, cy, z + 8, 30, -1, black, b); horn(x + 30, cy, z + 8, 30, 1, black, b)


def abyss_forge(h):
    """심연 대장간: 검은 작업장, 굴뚝 두 개, 큰 화덕, 모루."""
    x, f, w, d = h['x'], h['front'], h['w'], h['d']; b = f; k = f - d
    box(x - w / 2, k, x + w / 2, f - 26, 0, 84, black, b)
    for s in (-1, 1): cyl(x + s * (w / 2 - 14), f - 8, 9, 0, 84, marble, b)
    mesh([(x - w / 2 - 10, f, 84), (x + w / 2 + 10, f, 84), (x, f, 140), (x - w / 2 - 10, k, 84), (x + w / 2 + 10, k, 84), (x, k, 140)], [(0, 1, 2), (3, 4, 5), (0, 2, 5, 3), (1, 2, 5, 4), (0, 1, 4, 3)], red2, b)
    for s in (-1, 1): tube([(x + s * (w / 2 + 10), f + 1, 86), (x, f + 1, 142)], 4, 4, gold, b, .9)
    for q in (.2, -.36):
        box(x + w * q, k + 8, x + w * q + 34, k + 44, 84, 168, marble, b); flame(x + w * q + 17, k + 26, 168, 14, b)
    box(x - w * .3, f - 27, x + w * .04, f - 24, 6, 66, orange, b); arc(x - w * .13, f - 22, 62, w * .19, 8, bone, b, 0, math.pi)
    for q in (-1, 1): ball(x - w * .13 + q * 24, f - 18, 96, 6, yellow, b, .8)
    emblem(x, f + 6, 108, 13, b)
    ax, ay = x + w * .28, f + 20
    box(ax - 12, ay - 9, ax + 12, ay + 9, 0, 22, black, ay + 9); box(ax - 30, ay - 11, ax + 26, ay + 11, 22, 36, col('5a5e6a'), ay + 11)


def abyss_rift_gate(h):
    """심연의 문: 원형 단 위의 큰 소용돌이 고리, 둘레의 수정."""
    x, f, w, d = h['x'], h['front'], h['w'], h['d']; cy = f - d / 2; R = w * .46; b = cy + R
    cyl(x, cy, R, 0, 9, marble, b, n=28); cyl(x, cy, R * .8, 9, 16, gold, b, n=28); cyl(x, cy, R * .74, 16, 18, black, b, n=28)
    z = 100
    disc(x, cy, z, 66, col('0c0614'), cy + 6); spiral(x, cy + 3, z, 62, 7, orange, cy + 6, 2.6, 80); spiral(x, cy + 6, z, 40, 4, yellow, cy + 6, 2.0, 50)
    arc(x, cy + 8, z, 74, 12, marble, cy + 6, 0, 2 * math.pi, 48); arc(x, cy + 10, z, 87, 4, gold, cy + 6)
    for i in range(10): a = 2 * math.pi * i / 10; crystal(x + math.cos(a) * 90, cy + 6, z + math.sin(a) * 90, 7, 22, black, cy + 6)
    for i in range(6):
        a = 2 * math.pi * (i + .5) / 6; px, py = x + math.cos(a) * R * .98, cy + math.sin(a) * R * .98
        cyl(px, py, 16, 0, 28, marble, py + 16, n=8); crystal(px, py, 28, 13, 54, orange, py + 16)


MG = (obsidian_throne, abyss_beast_pen, war_command, extraction_tower, torture_overseer, abyss_forge, abyss_rift_gate)


def mg_precinct():
    for h, build in zip(L['houses'], MG): build(h)
    x, y = L['fountain']; b = y + 70
    cyl(x, y, 86, 0, 20, marble, b, n=32); cyl(x, y, 89, 20, 25, gold, b, n=32); cyl(x, y, 76, 25, 26, orange, b, n=32)
    cyl(x, y, 30, 20, 60, black, b, 20, 8); crystal(x, y, 60, 26, 130, red, b)
    emblem(x, y + 16, 222, 26, b)
    for i in range(8): a = 2 * math.pi * i / 8; brazier(x + math.cos(a) * 88, y + math.sin(a) * 88, 22, 9, y + math.sin(a) * 88 + 9)
    for s in (-1, 1):
        px, py = x + s * 210, 452
        pedestal(px, py, 34, 40, py + 34); gargoyle(px, py, 46, py + 34, 1.15)
    for poly_ in L['pools']:
        for (ax, ay), (cx_, cy_) in zip(poly_, poly_[1:] + poly_[:1]):
            tube([(ax, ay, 5), (cx_, cy_, 5)], 6, 6, marble, max(ay, cy_), .4)
    gx, ry = L['gate'][0], L['rampart'][0]
    for s in (-1, 1): spire(gx + s * 96, ry - 34, 22, 0, 220, marble, ry); horn(gx + s * 74, ry - 34, 176, 34, -s, bone, ry)
    box(gx - 100, ry - 46, gx + 100, ry - 22, 150, 172, black, ry); emblem(gx, ry - 14, 208, 26, ry)
