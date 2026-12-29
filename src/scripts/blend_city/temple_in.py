# scene.py 가 exec 로 실행한다 (배치에 precinct 가 있을 때). 신전 안: 건물 7채가 저마다 다른 모양.
# sky.py 의 재료·도형(steps_base, colonnade, roof, ornament, emblem, dragon, figure ...)을 그대로 쓴다.


def hall(h, cols=8, wa=78, layers=3):
    x, f, w, d = h['x'], h['front'], h['w'], h['d']; b = f; k = f - d
    steps_base(x, w, f, k, b, layers); z = 9 * layers
    box(x - 26, f - 21, x + 26, f - 18, z, z + wa - 12, dark, b)
    colonnade(x, w, f, k, z, wa, cols, b, 9)
    return x, f, w, d, b, k, z + wa + 11


def wide_roof(x, w, f, k, z, ro, b, n):
    """긴 건물의 지붕. 둥글거나 뾰족한 지붕은 통째로 얹으면 덩어리가 되어, 작은 지붕 여러 개로 나눈다."""
    if THEME not in ('ocean', 'thunder', 'wind', 'abode'):
        return roof(x, w, f, k, z, ro, b)
    box(x - w / 2 - 12, k - 4, x + w / 2 + 12, f + 8, z, z + 10, marble, b)
    for i in range(n):
        roof(x - w / 2 + w * (i + .5) / n, w / n - 14, f - 6, k + 6, z + 10, ro * .7, b)


def banner(px, y, z, b, w=13, hh=62):
    poly([(px - w, y, z + hh), (px + w, y, z + hh), (px + w, y, z + 12), (px, y, z), (px - w, y, z + 12)], red, b)
    emblem(px, y + 3, z + hh * .6, w * .6, b)


def grand_altar(h):
    """대제단: 가장 큰 신전. 정면 큰 계단, 2층 열주, 지붕 위 거대한 태양."""
    x, f, w, d, b, k, z = hall(h, 16, 100, 4)
    for s in (-1, 1):
        for j in (1, 2, 3): banner(x + s * (j * 62 + 8), f + 2, 44, b, 14, 74)
    colonnade(x, w * .76, f - 30, k + 6, z, 62, 12, b); z += 73
    colonnade(x, w * .44, f - 52, k + 16, z, 46, 7, b); z += 57
    if THEME == 'sun': sun(x, k + 30, z + 92, 62, b, 20, 1.55)
    elif THEME == 'abode': n0 = len(objs); ella(x, k + 40, z / .85, b); grow(n0, x, k + 40, .85, .85, .85)
    else: emblem(x, k + 30, z + 96, 54, b, True)
    ball(x, (f + k) / 2 - 6, z - 4, 34, gold, b, .9); ornament(x, (f + k) / 2 - 6, z + 24, 14, b)
    for s in (-1, 1):
        obelisk(x + s * (w / 2 + 34), f - 10, 210, 22, b)
        obelisk(x + s * w * .36, f - 36, 96, 16, b, 120)
    for i in range(5):  # 정면으로 내려오는 큰 계단
        box(x - 66 - i * 7, f + i * 13, x + 66 + i * 7, f + 14 + i * 13, 0, 36 - i * 7, marble, b)
    box(x - 16, f, x + 16, f + 66, 36, 37, red2, b)


def guardian_sanctum(h):
    """수호의 성소: 둥근 지붕 사당, 입구 양옆에 썬 드래곤 석상."""
    x, f, w, d, b, k, z = hall(h, 6, 70)
    cy = (f + k) / 2
    cyl(x, cy, w * .2, z, z + 30, marble, b, n=24)
    ball(x, cy, z + 30, w * .21, red, b, .85); ornament(x, cy, z + 30 + w * .17, 15, b)
    emblem(x, f + 8, z - 4, 22, b)
    for s in (-1, 1):
        px, py = x + s * (w / 2 + 6), f + 44
        cyl(px, py, 40, 0, 34, marble, py, n=8); cyl(px, py, 43, 34, 40, gold, py, n=8)
        if THEME == 'abode':  # 거처에는 엘라 말고는 형상을 두지 않는다: 천사의 날개 조각
            for q in (-1, 1): wing(px + q * 4, py, 52, q, 62, marble, py, 14)
            ball(px, py, 74, 13, yellow, py, 1.0)
        else: n0 = len(objs); beast(px, py, 40 / .3, py); grow(n0, px, py, .3, .3, .3)


def knight_barracks(h):
    """기사단 병영: 흉벽이 있는 성채, 양옆 탑, 붉은 깃발, 창 거치대."""
    x, f, w, d = h['x'], h['front'], h['w'], h['d']; b = f; k = f - d
    box(x - w / 2, k, x + w / 2, f, 0, 96, marble, b); box(x - w / 2 - 4, k - 4, x + w / 2 + 4, f + 4, 96, 104, gold, b)
    for i in range(11): px = x - w / 2 + i * w / 11; box(px, f - 8, px + w / 22, f + 2, 104, 122, red, b)
    box(x - 34, f - 1, x + 34, f + 2, 0, 58, dark, b); arc(x, f + 3, 58, 36, 5, gold, b, 0, math.pi)
    for s in (-1, 1):
        tx = x + s * (w / 2 - 4)
        cyl(tx, f - 30, 38, 0, 150, marble, b, n=10); cyl(tx, f - 30, 46, 150, 160, gold, b, n=10); cyl(tx, f - 30, 46, 160, 232, red, b, 2, 10)
        ornament(tx, f - 30, 232, 12, b)
        banner(x + s * 96, f + 3, 20, b, 18, 72)
        rx = x + s * (w / 2 + 42)  # 창 거치대
        box(rx - 24, f + 18, rx + 24, f + 24, 30, 36, dark, f + 24)
        for i in range(5): cyl(rx - 18 + i * 9, f + 21, 2, 0, 74, dark, f + 24); cyl(rx - 18 + i * 9, f + 21, 4.5, 74, 88, gold, f + 24, .5)


def reception_hall(h):
    """접견전: 옆으로 긴 열주 회랑과 낮은 맞배지붕, 붉은 융단."""
    x, f, w, d, b, k, z = hall(h, 11, 66, 2)
    wide_roof(x, w, f, k, z, 46, b, 4)
    box(x - 24, f, x + 24, f + 74, 0, 3, red2, b)
    for s in (-1, 1): brazier(x + s * 48, f + 30, 34, 13, f + 30)


def foreign_pavilion(h):
    """이방의 누각: 3층 팔각 누각, 층마다 들린 처마."""
    x, f, w, d = h['x'], h['front'], h['w'], h['d']; b = f; cy = f - d / 2
    cyl(x, cy, w * .52, 0, 14, marble, b, n=8); cyl(x, cy, w * .54, 14, 18, gold, b, n=8); z = 18
    for i, r in enumerate((w * .34, w * .25, w * .17)):
        for j in range(8): a = 2 * math.pi * (j + .5) / 8; cyl(x + math.cos(a) * r, cy + math.sin(a) * r, 6, z, z + 54, red2, b)
        cyl(x, cy, r * .52, z, z + 54, marble, b, n=8)
        cyl(x, cy, r * 1.36, z + 54, z + 60, gold, b, n=8); cyl(x, cy, r * 1.32, z + 60, z + 84, red, b, r * .72, 8)
        z += 80
    ornament(x, cy, z + 8, 24, b)


def divine_forge(h):
    """신성 대장간: 검은 돌 작업장, 높은 굴뚝, 타오르는 화덕, 모루."""
    x, f, w, d = h['x'], h['front'], h['w'], h['d']; b = f; k = f - d
    soot = col('5a4038')
    box(x - w / 2, k, x + w / 2, f - 26, 0, 84, soot, b)
    for s in (-1, 1): cyl(x + s * (w / 2 - 14), f - 8, 9, 0, 84, dark, b)
    wide_roof(x, w, f, k, 84, 54, b, 3)
    box(x + w * .22, k + 8, x + w * .22 + 40, k + 48, 84, 164, soot, b); box(x + w * .22 - 4, k + 4, x + w * .22 + 44, k + 52, 164, 172, gold, b)
    for i in range(4): ball(x + w * .22 + 23 + i * 9, k + 24, 190 + i * 20, 11 + i * 3, col('b9aaa4'), b, .9)
    box(x - w * .32, f - 27, x + w * .02, f - 24, 8, 64, col('ff8a1e', True), b); arc(x - w * .15, f - 22, 62, w * .18, 7, gold, b, 0, math.pi)
    flame(x - w * .15, f - 18, 8, 22, b)
    ax, ay = x + w * .26, f + 20  # 모루
    box(ax - 12, ay - 9, ax + 12, ay + 9, 0, 22, dark, ay + 9); box(ax - 30, ay - 11, ax + 26, ay + 11, 22, 36, col('6a6e78'), ay + 11)
    for q in (0, 26): cyl(x - w * .42 + q, f + 16, 12, 0, 28, wood, f + 24); cyl(x - w * .42 + q, f + 16, 12.5, 12, 15, gold, f + 24)


def elemental_shrine(h):
    """정령의 제단: 지붕 없는 원형 제단, 여덟 빛깔 수정."""
    x, f, w, d = h['x'], h['front'], h['w'], h['d']; cy = f - d / 2; R = w * .46
    cyl(x, cy, R, 0, 9, marble, cy + R, n=28); cyl(x, cy, R * .8, 9, 16, gold, cy + R, n=28); cyl(x, cy, R * .74, 16, 18, marble, cy + R, n=28)
    cyl(x, cy, 34, 18, 34, gold, cy + 34, n=8); emblem(x, cy + 6, 70, 26, cy + 34)
    for i, c in enumerate(('ff4a2a', '3aa0ff', '46d06a', 'ffd23a', 'b060ff', '8ff0ff', 'f4f4ff', 'ff8a1e')):
        a = 2 * math.pi * (i + .5) / 8; px, py = x + math.cos(a) * R * .98, cy + math.sin(a) * R * .98
        cyl(px, py, 17, 0, 30, marble, py + 17, n=8); cyl(px, py, 19, 30, 36, gold, py + 17, n=8)
        crystal(px, py, 36, 15, 56, col(c, True), py + 17)


# 빛의 못 색 (ground.py 의 POOL 과 같다)
POOL = dict(light='fff2b0', flora='7ad8b0', flame='ff5a10', ocean='38c0f0', thunder='f8e860', moon='8a6cf0', wind='a8d0ff',
            ice='b0ecff', steel='50b0ff', earth='78d868', abyss='a040ff', void='d8e0ff', abode='bfe8ff')


BUILD = dict(grand_altar=grand_altar, guardian_sanctum=guardian_sanctum, knight_barracks=knight_barracks, reception_hall=reception_hall,
             foreign_pavilion=foreign_pavilion, divine_forge=divine_forge, elemental_shrine=elemental_shrine)


def precinct():
    if THEME.startswith('mg_'): return mg_precinct()
    for h in L['houses']: BUILD[h['id']](h)
    x, y = L['fountain']; b = y + 70
    lava = col('ffb03a' if THEME == 'sun' else POOL[THEME], True)  # 가운데: 신전의 샘
    cyl(x, y, 86, 0, 20, marble, b, n=32); cyl(x, y, 89, 20, 25, gold, b, n=32); cyl(x, y, 76, 25, 26, lava, b, n=32)
    cyl(x, y, 26, 20, 58, marble, b, 18, 10); cyl(x, y, 40, 58, 66, gold, b, 46, 16)
    obelisk(x, y, 104, 30, b, 66)
    if THEME == 'sun': sun(x, y + 14, 214, 26, b, 16, 1.5)
    else: emblem(x, y + 14, 214, 28, b)
    for i in range(8): a = 2 * math.pi * i / 8; brazier(x + math.cos(a) * 88, y + math.sin(a) * 88, 22, 9, y + math.sin(a) * 88 + 9)
    for s in (-1, 1):  # 대제단 계단 앞, 태양의 사자 동상 한 쌍
        px, py = x + s * 210, 452
        cyl(px, py, 34, 0, 40, marble, py + 34, 27, 8); cyl(px, py, 31, 40, 46, gold, py + 34, n=8)
        if THEME == 'abode':
            for q in (-1, 1): wing(px + q * 5, py, 56, q, 54, marble, py + 34, 16)
            ball(px, py, 84, 15, yellow, py + 34, 1.0)
        else: n0 = len(objs); figure(px, py, 46 / .7, py + 34, HERO[THEME]); grow(n0, px, py, .7, .7, .7)
    for poly_ in L['pools']:  # 빛의 못 가장자리 돌
        for (ax, ay), (cx_, cy_) in zip(poly_, poly_[1:] + poly_[:1]):
            tube([(ax, ay, 5), (cx_, cy_, 5)], 6, 6, marble, max(ay, cy_), .4)
    gx, ry = L['gate'][0], L['rampart'][0]  # 태양의 문 (아치)
    for s in (-1, 1): cyl(gx + s * 92, ry - 34, 20, 0, 150, marble, ry, n=12); cyl(gx + s * 92, ry - 34, 24, 150, 162, gold, ry, n=12)
    box(gx - 118, ry - 52, gx + 118, ry - 18, 162, 186, marble, ry); box(gx - 122, ry - 56, gx + 122, ry - 14, 186, 194, gold, ry)
    emblem(gx, ry - 14, 224, 30, ry)
