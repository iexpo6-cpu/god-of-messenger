"""바닥 그림: 풀·흙길·돌 광장. 게임 좌표로 그린다 (x -200..1320, y -600..760)"""
import json, sys, random, os
from PIL import Image, ImageDraw, ImageFilter
D = os.path.dirname(os.path.abspath(__file__)); L = json.load(open(D + '/layout.json')); random.seed(3)
X0, Y0, W, H = -200, -600, L['w'] + 400, L['h'] + 720
im = Image.new('RGB', (W, H), (112, 142, 66)); d = ImageDraw.Draw(im)
P = lambda x, y: (x - X0, y - Y0)
for _ in range(5000):
    x, y = random.randrange(W), random.randrange(H); r = random.randrange(3, 12); g = random.randrange(-12, 12); d.ellipse((x - r, y - r, x + r, y + r), fill=(112 + g, 142 + g, 66 + g // 2))
road = Image.new('L', (W, H), 0); q = ImageDraw.Draw(road); C = tuple(L['center']); R = L['plaza']
def line(pts, w):
    q.line([P(*p) for p in pts], fill=255, width=w, joint='curve')
    for p in pts: a = P(*p); q.ellipse((a[0] - w / 2, a[1] - w / 2, a[0] + w / 2, a[1] + w / 2), fill=255)
line([(-200, 450), (2000, 450)], 74); line([C, (800, 1200)], 60); line([(-200, 790), (2000, 790)], 60); line([(150, -100), (330, 240), (520, 420)], 56); line([(1450, -100), (1280, 240), (1080, 420)], 56); line([(200, 640), (420, 640), (620, 560)], 50); line([(1400, 640), (1180, 640), (980, 560)], 50); line([(600, 250), (1000, 250)], 60)
for h in L['houses'][1:]: line([(h['x'] - h['w'] / 2, h['front'] + 24), (h['x'] + h['w'] / 2, h['front'] + 24)], 40)
road = road.filter(ImageFilter.GaussianBlur(3)); im.paste(Image.new('RGB', (W, H), (196, 170, 122)), (0, 0), road); d = ImageDraw.Draw(im)
def disc(r, c): a = P(*C); d.ellipse((a[0] - r, a[1] - r, a[0] + r, a[1] + r), fill=c)
a = P(800, 440); d.rectangle((a[0] - 58, a[1], a[0] + 58, a[1] + 380), fill=(170, 164, 148))
for yy in range(0, 380, 14): d.line((a[0] - 58, a[1] + yy, a[0] + 58, a[1] + yy), fill=(140, 134, 120), width=2)
disc(R + 8, (120, 114, 100)); disc(R, (168, 162, 146))
import math
for r in range(70, R, 20):
    a = P(*C); d.ellipse((a[0] - r, a[1] - r, a[0] + r, a[1] + r), outline=(132, 126, 112), width=2)
    n = max(8, int(r / 4.4))
    for i in range(n):
        t = 2 * math.pi * i / n + r; d.line((a[0] + math.cos(t) * r, a[1] + math.sin(t) * r, a[0] + math.cos(t) * (r + 20), a[1] + math.sin(t) * (r + 20)), fill=(132, 126, 112), width=2)
im.save(D + '/ground.png')
