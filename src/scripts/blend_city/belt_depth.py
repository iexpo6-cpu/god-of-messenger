"""벨트 시점의 깊이 지도를 물체 단위로 직접 잡는다. 그림은 그대로 쓴다.
사용: python belt_depth.py <repo> [미리보기 폴더]   (git 의 원본 깊이 지도에서 한 번만 돌린다)

flat(x0,y0,x1,y1, foot)  물체 전체가 foot 줄에 서 있다
run(다각형, h, end)      앞뒤로 뻗은 담: 픽셀마다 h 만큼 아래가 밑단
low(다각형, k, end)      앞쪽 지붕: 다 세우면 골목을 덮으므로 k 만큼만 세운다"""
import sys
from collections import deque
import numpy as np
from PIL import Image, ImageDraw

R = sys.argv[1]
PREVIEW = sys.argv[2] if len(sys.argv) > 2 else None


def poly(size, pts, k):
    m = Image.new('L', size, 0)
    ImageDraw.Draw(m).polygon([(x * k, y * k) for x, y in pts], fill=255)
    return np.asarray(m) > 0


def box(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def preview(art, base, name):
    """services/beltView.ts 의 build() 를 흉내 낸다"""
    h, w = base.shape
    a = np.asarray(art.resize((w, h)))
    lean = .4
    rise = int(min(max(0, np.max(base * lean - np.arange(h)[:, None] * (base > 0))), h * .3)) + 1
    out = np.array(art.resize((w, int(h * .6) + rise)))
    out[:rise] = (60, 70, 100)
    out[rise:] = np.asarray(art.resize((w, out.shape[0] - rise)))
    ys, xs = np.nonzero(base)
    order = np.argsort(base[ys, xs], kind='stable')
    ys, xs = ys[order], xs[order]
    oy = np.round(ys - base[ys, xs] * lean).astype(int) + rise
    for d in (1, 0):
        t = np.clip(oy + d, 0, out.shape[0] - 1)
        out[t, xs] = a[ys, xs]
    Image.fromarray(out).save(f'{PREVIEW}/{name}.png')


def save(path, base, art, name):
    base = np.round(base).astype(int)
    h, w = base.shape
    base = np.where(base > np.arange(h)[:, None], base, 0)
    Image.fromarray(np.dstack([base >> 8, base & 255, np.zeros_like(base), np.where(base > 0, 255, 0)]).astype('uint8'), 'RGBA').save(path, optimize=True)
    if PREVIEW:
        preview(art, base, name)
    print('depth', name)


# ── 뒷골목: 좌표는 그림을 1.5배(1620x1080)로 놓고 잰 값 ──
def alley():
    occ = f'{R}/public/maps/district/occ/res_back_alley'
    art = Image.open(f'{R}/public/maps/district/res_back_alley.webp').convert('RGB')
    size, k = art.size, art.size[0] / 1620
    yy = np.mgrid[0:size[1], 0:size[0]][0].astype(float)
    base = np.zeros((size[1], size[0]))

    def flat(pts, foot):
        base[poly(size, pts, k)] = foot * k

    def run(pts, h, end):
        m = poly(size, pts, k)
        base[m] = np.minimum(yy[m] + h * k, end * k)

    def low(pts, part, end):
        m = poly(size, pts, k)
        base[m] = yy[m] + np.maximum(end * k - yy[m], 0) * part

    # 뒤쪽 집
    flat(box(270, 0, 420, 215), 340)
    flat(box(1205, 0, 1430, 270), 278)
    flat([(0, 60), (70, 0), (262, 0), (296, 75), (270, 110), (270, 350), (0, 350)], 350)
    flat([(335, 275), (470, 0), (678, 0), (678, 482), (400, 482), (400, 288)], 482)
    flat([(678, 0), (930, 0), (930, 272), (890, 272), (890, 175), (850, 138), (775, 138), (736, 175), (736, 272), (678, 272)], 272)
    flat([(922, 0), (1135, 0), (1216, 168), (1192, 172), (1192, 278), (945, 278)], 280)
    flat([(1418, 140), (1578, 28), (1620, 55), (1620, 505), (1495, 590), (1440, 545), (1392, 475), (1400, 300)], 545)
    flat([(0, 355), (48, 278), (212, 395), (228, 520), (252, 640), (238, 795), (135, 800), (0, 740)], 780)
    # 담장: 윗돌과 벽면을 한 덩어리로
    flat(box(943, 276, 1412, 448), 448)
    flat(box(950, 532, 1498, 634), 634)
    flat(box(218, 484, 640, 655), 655)
    flat(box(135, 796, 606, 902), 902)
    run([(952, 575), (1012, 625), (1012, 975), (968, 975), (952, 660)], 90, 975)
    run([(622, 478), (640, 412), (676, 412), (676, 662), (636, 662)], 80, 662)
    flat(box(603, 784, 662, 968), 968)
    # 통·상자
    for x0, y0, x1, y1 in [(688, 440, 742, 520), (678, 526, 730, 610), (874, 314, 922, 376), (888, 378, 930, 436),
                           (896, 763, 962, 845), (914, 872, 966, 942), (660, 845, 714, 918), (1038, 418, 1098, 488),
                           (446, 620, 575, 694), (578, 622, 632, 690)]:
        flat(box(x0, y0, x1, y1), y1)
    # 앞쪽 지붕
    low([(0, 902), (330, 902), (445, 818), (612, 915), (622, 1080), (0, 1080)], .3, 1080)
    low([(1012, 640), (1505, 640), (1532, 895), (1330, 900), (1330, 1080), (1015, 1080), (1022, 862), (1012, 840)], .3, 1080)
    low([(1525, 760), (1620, 720), (1620, 1080), (1525, 1080)], .3, 1080)
    save(occ + '_depth.png', base, art, 'res_back_alley')


# ── 종족 거점: 좌표는 그림을 720x480 으로 놓고 잰 값 (x0, y0, x1, y1, 밑단) ──
HUBS = {
    'race_elf': ([(40, 40, 238, 234, 232), (238, 0, 482, 205, 202), (488, 98, 678, 262, 260)], (264, 294, 462, 464, 462)),
    'race_beast': ([(40, 88, 244, 248, 238), (254, 10, 472, 192, 188), (494, 28, 694, 266, 262)], (262, 306, 464, 464, 462)),
    'race_demon': ([(40, 72, 228, 242, 236), (260, 0, 458, 196, 194), (494, 78, 688, 272, 266)], (258, 312, 464, 436, 434)),
}


def hub(name, rects, front):
    occ = f'{R}/public/maps/area/occ/{name}'
    art = Image.open(f'{R}/public/maps/area/{name}.webp').convert('RGB')
    m = np.asarray(Image.open(occ + '.png').convert('RGBA'))
    d = np.asarray(Image.open(occ + '_depth.png').convert('RGBA'))
    H, W = d.shape[:2]
    on = d[..., 3] > 127
    base = np.where(on, (d[..., 0].astype(int) << 8) | d[..., 1], 0).astype(float)
    k = W / 720
    # 따로 떨어진 작은 물체(나무·가로등·울타리)는 덩어리마다 밑단 하나
    seen = np.zeros_like(on)
    solid = on & (m[..., 0] > 127)
    for sy, sx in zip(*np.nonzero(solid)):
        if seen[sy, sx]:
            continue
        seen[sy, sx] = True
        q, px = deque([(sy, sx)]), []
        while q:
            y, x = q.popleft()
            px.append((y, x))
            for v, u in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= v < H and 0 <= u < W and solid[v, u] and not seen[v, u]:
                    seen[v, u] = True
                    q.append((v, u))
        if len(px) < H * W * .012:
            ys, xs = zip(*px)
            base[ys, xs] = max(ys) + 1

    def slab(x0, y0, x1, y1):
        return (slice(int(y0 * k), int(y1 * k)), slice(int(x0 * k), int(x1 * k)))

    # 위쪽 숲·성벽 띠는 눕혀 둔다: 세우면 하늘에 네모난 조각이 솟는다
    base[:int(120 * k)] = 0
    for x0, y0, x1, y1, foot in rects:
        s = slab(x0, y0, x1, y1)
        base[s] = np.where(on[s], foot * k, base[s])
    # 앞쪽 건물은 다 세우면 광장을 덮는다: 30% 만 세운다
    x0, y0, x1, y1, foot = front
    s = slab(x0, y0, x1, y1)
    yy = np.mgrid[0:H, 0:W][0][s]
    base[s] = np.where(on[s], yy + np.maximum(foot * k - yy, 0) * .3, base[s])
    save(occ + '_depth.png', base, art, name)


alley()
for n, (rects, front) in HUBS.items():
    hub(n, rects, front)
