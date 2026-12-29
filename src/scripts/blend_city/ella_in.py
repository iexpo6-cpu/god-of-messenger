# scene.py 가 exec 로 실행한다 (배치에 ella 가 있을 때). 신의 거처(엘라 성소) 전용 뼈대.
# 왼쪽은 해(금빛 낮), 오른쪽은 달(은빛 밤). 건물은 가운데 '각성의 제단' 하나이고, 형상은 절대신 엘라 동상뿐이다.
CX, CY = 1046, 400      # 제단 중심 (게임 px)
PX, PY, PR = 1046, 848, 232  # 해·달 광장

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


def spire(x, y, h, moon):
    """제단 양옆의 높은 탑: 3단으로 좁아지며 꼭대기에 해 / 달."""
    st, tr, lt = side(x); b = y + 60; z = 0
    for r, hh in ((62, h * .42), (48, h * .26), (36, h * .18)):
        cyl(x, y, r, z, z + 14, tr, b, n=12)
        cyl(x, y, r * .5, z + 14, z + hh, st, b, n=12)
        for i in range(8):
            a = math.tau * i / 8; column(x + math.cos(a) * r * .82, y + math.sin(a) * r * .5, z + 14, z + hh, 6.5, b)
        cyl(x, y, r + 8, z + hh, z + hh + 14, tr, b, n=12)
        z += hh + 14
    cyl(x, y, 30, z, z + 74, st, b, 3, 12); cyl(x, y, 4, z + 60, z + 104, tr, b, 2, 8)
    if moon: arc(x, y + 6, z + 128, 24, 8, moonlit, b, math.radians(130), math.radians(420), 26, True)
    else: sun(x, y + 6, z + 128, 22, b, 12, 1.6)


def altar():
    """각성의 제단: 높은 기단 + 뒤를 감싸는 거대한 열주 후진 + 쌍탑 + 광배를 진 초대형 엘라 동상."""
    b = CY + 150
    for i in range(6):  # 둥근 기단 6단
        r = 330 - i * 22
        for s_, st in ((-1, ivory), (1, silver)):
            a0, a1 = (math.pi / 2, math.pi * 1.5) if s_ < 0 else (-math.pi / 2, math.pi / 2)
            top = [(CX + math.cos(a0 + (a1 - a0) * k / 24) * r, CY + math.sin(a0 + (a1 - a0) * k / 24) * r * .58, (i + 1) * 15) for k in range(25)]
            low = [(x, y, i * 15) for x, y, _ in top]
            mesh(top, [tuple(range(25))], st, b)
            mesh(top + low, [(k, k + 1, k + 26, k + 25) for k in range(24)], goldm if s_ < 0 else col('8e9cc8'), b)
    Z = 90
    for i in range(8):  # 넓은 정면 대계단
        box(CX - 130 - i * 13, CY + 130 + i * 16, CX + 130 + i * 13, CY + 147 + i * 16, 0, Z - i * 11, ivory, CY + 147 + i * 16)
    box(CX - 44, CY + 132, CX + 44, CY + 300, 3, 5, col('2a3a78'), CY + 300)
    for s_ in (-1, 1):  # 계단 옆 화톳불 기둥
        for y, h in ((CY + 180, 120), (CY + 270, 80)): lamp(CX + s_ * (196 + (y - CY - 180) * .7), y, h, y + 16)
    # 뒤를 감싸는 열주 후진 (2층)
    R, H = 250, 300
    degs = (180, 208, 236, 304, 332, 360)
    for deg in degs:
        a = math.radians(deg); x, y = CX + math.cos(a) * R, CY + math.sin(a) * R * .58
        column(x, y, Z, Z + H, 17, CY - 40)
    for a0, a1 in ((180, 236), (304, 360)):
        pts = [(CX + math.cos(math.radians(a0 + (a1 - a0) * k / 8)) * R, CY + math.sin(math.radians(a0 + (a1 - a0) * k / 8)) * R * .58) for k in range(9)]
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            tube([(x0, y0, Z + H + 10), (x1, y1, Z + H + 10)], 15, 15, side((x0 + x1) / 2)[0], CY - 40, .7)
            tube([(x0, y0, Z + H + 30), (x1, y1, Z + H + 30)], 6, 6, goldm, CY - 40, .9)
        for x, y in pts[::4]: column(x, y, Z + H + 34, Z + H + 110, 9, CY - 40); ball(x, y, Z + H + 124, 14, side(x)[2], CY - 40, 1.0)
    spire(CX - 375, CY - 20, 470, False); spire(CX + 375, CY - 20, 470, True)
    # 광배: 뒤로 퍼지는 빛살
    yb, zc = CY - 70, Z + 325
    for i in range(32):
        a = math.tau * i / 32; r1 = 250 if i % 2 == 0 else 200; w = .045
        c = col('ffd860', True) if math.cos(a) < 0 else col('a8ccff', True)
        poly([(CX + math.cos(a - w) * 120, yb, zc + math.sin(a - w) * 120), (CX + math.cos(a) * r1, yb, zc + math.sin(a) * r1), (CX + math.cos(a + w) * 120, yb, zc + math.sin(a + w) * 120)], c, CY - 40)
    arc(CX, yb, zc, 214, 6, goldm, CY - 40, n=90)
    # 동상 받침
    cyl(CX, CY, 122, Z, Z + 26, ivory, b, n=32); cyl(CX, CY, 127, Z + 26, Z + 33, goldm, b, n=32)
    cyl(CX, CY, 98, Z + 33, Z + 56, silver, b, n=32)
    ella(CX, CY + 24, Z + 56, b, 2.55)


def great_wings():
    """제단 뒤의 거대한 날개 두 쌍: 왼쪽은 금빛, 오른쪽은 은빛."""
    for s_, m1, m2 in ((-1, col('fff0c0'), col('f4d070')), (1, col('e8f0ff'), col('a8b8e8'))):
        for d in (0, 3.7, 7.4):
            wing(CX + s_ * 330, 250 + d, 270, s_, 430 - d * 7, m1, CY - 130, -4 + d)
            wing(CX + s_ * 350, 268 + d, 150, s_, 360 - d * 7, m2, CY - 130, -22 + d)


def colonnades():
    """제단에서 양옆으로 휘어 나가는 2층 회랑."""
    for s_ in (-1, 1):
        pts = []
        for k in range(7):
            a = math.radians(192 + k * 7.6)
            pts.append((CX + s_ * math.cos(a) * 800, 660 + math.sin(a) * 440))
        st, tr, lt = side(pts[0][0])
        for x, y in pts: column(x, y, 0, 190, 15, y + 14); column(x, y, 214, 292, 9, y + 14)
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            for z, r, m in ((200, 14, st), (218, 5, tr), (300, 11, st), (316, 5, tr)):
                tube([(x0, y0, z), (x1, y1, z)], r, r, m, max(y0, y1), .7)
        for x, y in pts[::2]: ball(x, y, 340, 13, lt, y + 14, 1.0); cyl(x, y, 3, 318, 330, tr, y + 14)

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
    basin(180, 140, water_l); basin(1912, 140, water_r)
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
    for x, y in ((470, 720), (470, 912), (170, 700), (170, 892), (820, 1090)):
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
