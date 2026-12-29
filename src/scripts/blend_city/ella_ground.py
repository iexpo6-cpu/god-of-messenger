"""엘라 성소 바닥 그림. 사용: python ella_ground.py <layout.json> <out.png>"""
import json, math, random, sys
from PIL import Image, ImageDraw

L = json.load(open(sys.argv[1])); OUT = sys.argv[2]; random.seed(11)
X0, Y0, W, H = -200, -600, L['w'] + 400, L['h'] + 720
w, ry, MID = L['w'], L['rampart'][0], L['w'] / 2
P = lambda x, y: (x - X0, y - Y0)
half = lambda im_l, im_r: (im_l.paste(im_r.crop((int(MID - X0), 0, W, H)), (int(MID - X0), 0)), im_l)[1]


def sky():
    day, night = Image.new('RGB', (W, H), (246, 214, 150)), Image.new('RGB', (W, H), (26, 30, 74))
    mix = Image.new('L', (W, H), 0); m = ImageDraw.Draw(mix)
    for x in range(W):
        t = min(1, max(0, (x + X0 - MID + 260) / 520)); m.line((x, 0, x, H), fill=int(255 * t))
    s = Image.composite(night, day, mix); d = ImageDraw.Draw(s)
    for _ in range(900):
        x, y = random.uniform(MID - X0 + 80, W), random.uniform(0, H); r = random.choice((1, 1, 2, 3))
        d.ellipse((x - r, y - r, x + r, y + r), fill=(232, 238, 255))
    return s


def floor(base, line, road, trim):
    t = Image.new('RGB', (W, H), base); k = ImageDraw.Draw(t)
    for yy in range(0, H, 52):
        k.line((0, yy, W, yy), fill=line, width=2)
    for xx in range(0, W, 52):
        k.line((xx, 0, xx, H), fill=line, width=2)

    def path(pts, wd):
        k.line([P(*p) for p in pts], fill=trim, width=wd + 10, joint='curve'); k.line([P(*p) for p in pts], fill=road, width=wd - 6, joint='curve')

    path([(1046, 450), (1046, 1500)], 140)
    path([(-30, 790), (w + 30, 790)], 96)
    path([(1046, 790), (470, 500), (230, 420)], 58)
    path([(1046, 790), (1622, 500), (1862, 420)], 58)
    return t


# 광장 둘레의 물(반달 못). 가운데 다리 자리는 비운다
def sector(cx, cy, r0, r1, a0, a1, n=24):
    out = [(cx + math.cos(math.radians(a0 + (a1 - a0) * i / n)) * r1, cy + math.sin(math.radians(a0 + (a1 - a0) * i / n)) * r1) for i in range(n + 1)]
    out += [(cx + math.cos(math.radians(a1 - (a1 - a0) * i / n)) * r0, cy + math.sin(math.radians(a1 - (a1 - a0) * i / n)) * r0) for i in range(n + 1)]
    return out


PX, PY, PR = 1046, 790, 262
POOLS = [sector(PX, PY, PR + 46, PR + 170, a, b) for a, b in ((128, 170), (190, 232), (-52, -10), (10, 52))]
g = sky()
edge = [(-30, 60), (120, 24), (430, 40), (640, 16), (w - 640, 16), (w - 430, 40), (w - 120, 24), (w + 30, 60), (w + 30, ry - 20), (w - 90, ry + 22), (90, ry + 22), (-30, ry - 20)]
ImageDraw.Draw(g).polygon([P(x, y + 30) for x, y in edge], fill=(150, 132, 104))
mask = Image.new('L', (W, H), 0); ImageDraw.Draw(mask).polygon([P(*q) for q in edge], fill=255)
t = half(floor((240, 232, 210), (216, 204, 176), (250, 236, 188), (206, 160, 62)), floor((74, 84, 128), (100, 112, 160), (108, 122, 172), (196, 208, 244)))
k = ImageDraw.Draw(t)
for q in POOLS:
    left = q[0][0] < MID
    pts = [P(*p) for p in q]
    k.polygon(pts, fill=(255, 224, 120) if left else (44, 78, 176)); k.line(pts + pts[:1], fill=(206, 160, 62) if left else (196, 208, 244), width=16, joint='curve')

# 해·달 광장: 큰 태극 모양
a = P(PX, PY)


def disc(cx, cy, r, c):
    k.ellipse((a[0] + cx - r, a[1] + cy - r, a[0] + cx + r, a[1] + cy + r), fill=c)


GOLD, DAY, NIGHT, SILVER = (206, 160, 62), (252, 244, 220), (36, 46, 100), (200, 212, 246)
disc(0, 0, PR + 16, GOLD); disc(0, 0, PR, DAY)
k.pieslice((a[0] - PR, a[1] - PR, a[0] + PR, a[1] + PR), -90, 90, fill=NIGHT)
disc(0, -PR / 2, PR / 2, DAY); disc(0, PR / 2, PR / 2, NIGHT)
for r, c in ((PR - 10, GOLD), (PR - 34, None)):
    if c: k.ellipse((a[0] - r, a[1] - r, a[0] + r, a[1] + r), outline=c, width=5)
disc(0, -PR / 2, 46, (240, 186, 60))
for i in range(16):
    an = math.tau * i / 16
    k.polygon([(a[0] + math.cos(an - .1) * 50, a[1] - PR / 2 + math.sin(an - .1) * 50), (a[0] + math.cos(an) * 96, a[1] - PR / 2 + math.sin(an) * 96), (a[0] + math.cos(an + .1) * 50, a[1] - PR / 2 + math.sin(an + .1) * 50)], fill=(230, 170, 50))
disc(0, PR / 2, 54, SILVER); disc(24, PR / 2 - 14, 46, NIGHT)
for i in range(24):
    an = math.tau * i / 24
    k.line((a[0] + math.cos(an) * (PR - 34), a[1] + math.sin(an) * (PR - 34), a[0] + math.cos(an) * (PR - 12), a[1] + math.sin(an) * (PR - 12)), fill=GOLD, width=4)
g.paste(t, (0, 0), mask)
g.save(OUT)
