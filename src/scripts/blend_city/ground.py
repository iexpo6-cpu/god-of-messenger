"""바닥 그림. 사용: python ground.py <layout.json> <out.png> <hanok|gable|flat>"""
import json, sys, random, os
from PIL import Image, ImageDraw, ImageFilter
L = json.load(open(sys.argv[1])); OUT, FAM = sys.argv[2], sys.argv[3]; random.seed(3)
GRASS = (196, 168, 118) if FAM == 'flat' else (112, 142, 66)
X0, Y0, W, H = -200, -600, L['w'] + 400, L['h'] + 720
im = Image.new('RGB', (W, H), GRASS); d = ImageDraw.Draw(im)
P = lambda x, y: (x - X0, y - Y0)
for _ in range(5000):
    x, y = random.randrange(W), random.randrange(H); r = random.randrange(3, 12); g = random.randrange(-12, 12); d.ellipse((x - r, y - r, x + r, y + r), fill=(GRASS[0] + g, GRASS[1] + g, GRASS[2] + g // 2))
road = Image.new('L', (W, H), 0); q = ImageDraw.Draw(road); C = tuple(L['center']); R = L['plaza']
def line(pts, w):
    q.line([P(*p) for p in pts], fill=255, width=w, joint='curve')
    for p in pts: a = P(*p); q.ellipse((a[0] - w / 2, a[1] - w / 2, a[0] + w / 2, a[1] + w / 2), fill=255)
for pts, wd in L['roads']: line(pts, int(wd))
road = road.filter(ImageFilter.GaussianBlur(3)); im.paste(Image.new('RGB', (W, H), (168, 134, 92) if FAM == 'flat' else (196, 170, 122)), (0, 0), road); d = ImageDraw.Draw(im)
def disc(r, c): a = P(*C); d.ellipse((a[0] - r, a[1] - r, a[0] + r, a[1] + r), fill=c)
a = P(*C); d.rectangle((a[0] - 58, a[1], a[0] + 58, a[1] + L['h'] - C[1]), fill=(170, 164, 148))
for yy in range(0, L['h'] - C[1], 14): d.line((a[0] - 58, a[1] + yy, a[0] + 58, a[1] + yy), fill=(140, 134, 120), width=2)
disc(R + 8, (120, 114, 100)); disc(R, (168, 162, 146))
import math
for r in range(70, R, 20):
    a = P(*C); d.ellipse((a[0] - r, a[1] - r, a[0] + r, a[1] + r), outline=(132, 126, 112), width=2)
    n = max(8, int(r / 4.4))
    for i in range(n):
        t = 2 * math.pi * i / n + r; d.line((a[0] + math.cos(t) * r, a[1] + math.sin(t) * r, a[0] + math.cos(t) * (r + 20), a[1] + math.sin(t) * (r + 20)), fill=(132, 126, 112), width=2)
import itertools
def sky_ground():
    g = Image.new('RGB', (W, H), (150, 196, 236)); e = ImageDraw.Draw(g)
    w, h = L['w'], L['h']; ry = L['rampart'][0]
    edge = [(-30, 150), (120, 112), (430, 130), (640, 96), (w - 640, 96), (w - 430, 130), (w - 120, 112), (w + 30, 150), (w + 30, ry - 20), (w - 90, ry + 22), (-90 + 180, ry + 22), (-30, ry - 20)]
    e.polygon([P(x, y + 26) for x, y in edge], fill=(150, 128, 108))
    e.polygon([P(*q) for q in edge], fill=(232, 228, 214))
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).polygon([P(*q) for q in edge], fill=255)
    t = g.copy(); k = ImageDraw.Draw(t)
    for yy in range(0, H, 34):
        k.line((0, yy, W, yy), fill=(208, 202, 186), width=2)
        for xx in range((yy // 34 % 2) * 30, W, 60): k.line((xx, yy, xx, yy + 34), fill=(208, 202, 186), width=2)
    for pts, wd in L['roads']:
        k.line([P(*p) for p in pts], fill=(214, 184, 112), width=int(wd) + 8, joint='curve'); k.line([P(*p) for p in pts], fill=(244, 238, 220), width=int(wd) - 6, joint='curve')
    a = P(*C)
    for r, c in ((R + 14, (214, 184, 112)), (R + 4, (240, 235, 220)), (R - 22, (214, 184, 112)), (R - 28, (236, 230, 214)), (R - 70, (214, 184, 112)), (R - 76, (240, 235, 220))):
        k.ellipse((a[0] - r, a[1] - r, a[0] + r, a[1] + r), fill=c)
    for i in range(16):
        an = 2 * math.pi * i / 16; k.line((a[0], a[1], a[0] + math.cos(an) * (R - 30), a[1] + math.sin(an) * (R - 30)), fill=(214, 184, 112), width=3)
    g.paste(t, (0, 0), m)
    return g
if FAM == 'sky':
    sky_ground().save(OUT); sys.exit()
for x, y in L['fields']:
    a = P(x, y); d.rectangle((a[0], a[1], a[0] + 100, a[1] + 44), fill=(120, 92, 60))
    for r in range(4): [d.ellipse((a[0] + 6 + q * 12, a[1] + 4 + r * 11, a[0] + 13 + q * 12, a[1] + 10 + r * 11), fill=(86, 128, 58)) for q in range(8)]
im.save(OUT)
