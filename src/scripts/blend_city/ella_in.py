# scene.py 가 exec 로 실행한다 (배치에 ella 가 있을 때). 신의 거처(엘라 성소) 전용 뼈대.
# 왼쪽은 해(금빛 낮), 오른쪽은 달(은빛 밤). 건물은 가운데 '각성의 제단' 하나이고, 형상은 절대신 엘라 동상뿐이다.
CX, CY = 1046, 330      # 제단 중심 (게임 px)
PX, PY, PR = 1046, 790, 262  # 해·달 광장

silver, navy = col('c4cce4'), col('2c3466')
ivory, goldm = col('f4ecd8'), col('e6bc50')
sunlit, moonlit = col('ffd860', True), col('9cc4ff', True)
water_l, water_r = col('ffe9a0', True), col('3a6ad8', True)
foam = col('f4fbff', True)


def side(x):
    """x 자리의 (돌, 테, 빛) 재료"""
    return (ivory, goldm, sunlit) if x < CX else (silver, col('8e9cc8'), moonlit)


def column(x, y, z0, z1, r, base):
    st, tr, _ = side(x)
    cyl(x, y, r + 5, z0, z0 + 10, tr, base, n=14)
    cyl(x, y, r, z0 + 10, z1 - 12, st, base, r * .85, 14)
    cyl(x, y, r + 4, z1 - 12, z1, tr, base, r + 8, 14)


def lamp(x, y, h, base):
    st, tr, lt = side(x)
    cyl(x, y, 12, 0, 10, tr, base, n=12); cyl(x, y, 6, 10, h, st, base, 4.5, 10)
    cyl(x, y, 7, h, h + 9, tr, base, 15, 12)
    if x < CX: flame(x, y, h + 9, 14, base)
    else: ball(x, y, h + 22, 12, lt, base, 1.2)


def altar():
    """각성의 제단: 앞이 트인 원형 열주 + 높은 천구 돔 + 그 안의 거대한 엘라 동상."""
    b = CY + 150
    for i in range(4):  # 둥근 기단 4단
        r = 290 - i * 24
        for s_, st in ((-1, ivory), (1, silver)):
            a0, a1 = (math.pi / 2, math.pi * 1.5) if s_ < 0 else (-math.pi / 2, math.pi / 2)
            top = [(CX + math.cos(a0 + (a1 - a0) * k / 24) * r, CY + math.sin(a0 + (a1 - a0) * k / 24) * r * .62, (i + 1) * 13) for k in range(25)]
            low = [(x, y, i * 13) for x, y, _ in top]
            mesh(top, [tuple(range(25))], st, b)
            mesh(top + low, [(k, k + 1, k + 26, k + 25) for k in range(24)], goldm if s_ < 0 else col('8e9cc8'), b)
    Z = 52
    for i in range(7):  # 정면 계단
        box(CX - 96 - i * 9, CY + 138 + i * 17, CX + 96 + i * 9, CY + 156 + i * 17, 0, Z - i * 7.5, ivory, CY + 156 + i * 17)
    box(CX - 30, CY + 140, CX + 30, CY + 262, 4, 6, col('2a3a78'), CY + 262)
    R, H = 200, 318
    for deg in (158, 196, 228, 254, 286, 312, 344, 22):  # 열주: 정면은 비워 동상이 보이게
        a = math.radians(deg); x, y = CX + math.cos(a) * R, CY + math.sin(a) * R * .62
        column(x, y, Z, Z + H, 15, max(y + 20, CY - 40))
    ring = [(CX + math.cos(a) * R, CY + math.sin(a) * R * .62, Z + H + 8) for a in (math.pi * (.94 + 1.12 * k / 32) for k in range(33))]
    for p, q in zip(ring, ring[1:]): tube([p, q], 9, 9, goldm, max(p[1], q[1]), .9)
    top = (CX, CY, Z + H + 168)
    for deg in (180, 216, 252, 288, 324, 360):  # 뒤쪽만 덮는 돔: 앞은 열어 동상이 보인다
        a = math.radians(deg)
        pts = [(CX + math.cos(a) * R * math.cos(t), CY + math.sin(a) * R * .62 * math.cos(t), Z + H + 8 + 160 * math.sin(t)) for t in (math.pi / 2 * k / 10 for k in range(11))]
        for p, q in zip(pts, pts[1:]): tube([p, q], 5, 4, silver if math.cos(a) > .01 else goldm, b, .9)
    ball(*top, 24, goldm, b, 1.0); cyl(CX, CY, 6, top[2] + 16, top[2] + 62, goldm, b, .6)
    ball(CX, CY, top[2] + 66, 10, sunlit, b, 1.0)
    # 동상 받침과 천구의 고리
    cyl(CX, CY, 92, Z, Z + 24, ivory, b, n=32); cyl(CX, CY, 96, Z + 24, Z + 30, goldm, b, n=32)
    cyl(CX, CY, 70, Z + 30, Z + 52, silver, b, n=32)
    ella(CX, CY + 16, Z + 52, b, 2.0)


def great_wings():
    """제단 뒤의 거대한 날개: 왼쪽은 금빛, 오른쪽은 은빛."""
    for s_, m1, m2 in ((-1, col('fff0c0'), col('f4d070')), (1, col('e8f0ff'), col('a8b8e8'))):
        for d in (0, 4.5):
            wing(CX + s_ * 190, 150 + d, 250, s_, 330 - d * 6, m1, CY - 180, 10 + d)
            wing(CX + s_ * 210, 164 + d, 170, s_, 260 - d * 6, m2, CY - 180, -8 + d)


def colonnades():
    """제단에서 양옆으로 휘어 나가는 회랑."""
    for s_ in (-1, 1):
        pts = []
        for k in range(8):
            a = math.radians(192 + k * 8.2)
            x = CX + s_ * math.cos(a) * 690
            y = 640 + math.sin(a) * 470
            pts.append((x, y))
        for x, y in pts: column(x, y, 0, 196, 13, y + 14)
        st, tr, _ = side(pts[0][0])
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            tube([(x0, y0, 204), (x1, y1, 204)], 13, 13, st, max(y0, y1), .7)
            tube([(x0, y0, 222), (x1, y1, 222)], 5, 5, tr, max(y0, y1), .9)
        for x, y in pts[::2]: ball(x, y, 240, 11, side(x)[2], y + 14, 1.0)


def arch(x, y, moon):
    """해의 문 / 달의 문."""
    st, tr, lt = side(x)
    for s_ in (-1, 1): column(x + s_ * 76, y, 0, 168, 16, y + 20)
    pts = [(x + math.cos(t) * 76, y, 168 + math.sin(t) * 66) for t in (math.pi * k / 16 for k in range(17))]
    for p, q in zip(pts, pts[1:]): tube([p, q], 12, 12, st, y + 20, .7)
    # 정면에서 보이는 표식
    if moon:
        arc(x, y + 8, 272, 30, 9, moonlit, y + 20, math.radians(130), math.radians(420), 30, True)
    else:
        sun(x, y + 8, 272, 30, y + 20, 12, 1.55)
    for s_ in (-1, 1): wing(x + s_ * 30, y + 6, 236, s_, 72, col('fffaf0') if not moon else col('dce6ff'), y + 20, 8)


def tree(x, y, m1, m2, base):
    cyl(x, y, 9, 0, 46, col('7a5a44'), base, 6)
    for dx, z, r, m in ((0, 92, 40, m1), (-32, 68, 28, m2), (32, 70, 28, m2), (0, 124, 24, m2)):
        ball(x + dx, y, z, r, m, base, .85)


def basin(x, y, water, r=92):
    """위쪽 연못에서 떨어지는 폭포."""
    st, tr, _ = side(x)
    cyl(x, y, r, 0, 62, st, y + r * .6, n=24); cyl(x, y, r + 5, 62, 70, tr, y + r * .6, n=24); cyl(x, y, r - 10, 70, 71, water, y + r * .6, n=24)
    poly([(x - 26, y + r + 6, 70), (x + 26, y + r + 6, 70), (x + 40, y + r + 12, 0), (x - 40, y + r + 12, 0)], foam, y + r + 14)
    for i in range(9): ball(x + random.uniform(-44, 44), y + r + 20 + random.uniform(-6, 12), 6, random.uniform(9, 17), foam, y + r + 34, .5)


def precinct():
    great_wings()
    colonnades()
    altar()
    # 광장 가운데: 해와 달의 표식은 바닥 그림이 맡고, 둘레에 등만 세운다
    for deg in (48, 132, 228, 312):
        a = math.radians(deg); x, y = PX + math.cos(a) * (PR + 24), PY + math.sin(a) * (PR + 24)
        lamp(x, y, 54, y + 16)
    basin(360, 120, water_l); basin(1732, 120, water_r)
    arch(300, 950, False); arch(1792, 950, True)
    for s_ in (-1, 1):  # 입구 양옆 기둥
        x = PX + s_ * 120
        column(x, 1086, 0, 176, 18, 1108)
        if s_ < 0: flame(x, 1086, 176, 20, 1108)
        else: ball(x, 1086, 198, 20, moonlit, 1108, 1.1)
    for x, y in ((120, 330), (250, 470), (110, 600), (390, 610), (500, 1040), (690, 1070)):
        tree(x, y, col('f0b830'), col('ffd860'), y + 8)
    for x, y in ((1972, 330), (1842, 470), (1982, 600), (1702, 610), (1592, 1040), (1402, 1070)):
        tree(x, y, col('dce8ff'), col('a8bcf0'), y + 8)
    for x, y in ((470, 700), (470, 892), (170, 700), (170, 892), (820, 1090), (640, 480)):
        lamp(x, y, 46, y + 14); lamp(2 * CX - x, y, 46, y + 14)


def sky_setting():
    ry = L['rampart'][0]; gx = L['gate'][0]
    for a, c in ((40, gx - 170), (gx + 170, L['w'] - 40)):  # 섬 앞 가장자리 난간
        st, tr, _ = side((a + c) / 2)
        box(a, ry - 8, c, ry, 24, 31, tr, ry); n = int((c - a) / 34)
        for i in range(n + 1): cyl(a + (c - a) * i / n, ry - 4, 5, 0, 24, st, ry)
    for i in range(46): cloud(random.uniform(-150, L['w'] + 150), random.uniform(-430, -40), -30, random.uniform(26, 50), 0)
    for i in range(30): cloud(-100 + i * (L['w'] + 200) / 29, L['h'] + random.uniform(20, 60), -10, random.uniform(30, 48), 0)
    for x, y, r, z in ((180, -190, 62, 70), (L['w'] - 180, -190, 62, 70)):  # 떠 있는 작은 섬
        rock = col('968468')
        cyl(x, y, 3, z - r * 1.4, z, rock, 0, r * .95, 9); cyl(x, y, r, z, z + 9, goldm, 0, n=18)
        for i in range(6): a = 2 * math.pi * i / 6; cyl(x + math.cos(a) * r * .55, y + math.sin(a) * r * .55, 4, z + 9, z + 52, side(x)[0], 0)
        ball(x, y, z + 52, r * .66, side(x)[0], 0, .6); ball(x, y, z + 52 + r * .5, 8, side(x)[2], 0, 1.0)
