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
POOL = {k: tuple(bytes.fromhex(v)) for k, v in dict(light='fff2b0', flora='7ad8b0', flame='ff5a10', ocean='38c0f0', thunder='f8e860', moon='8a6cf0',
    wind='a8d0ff', ice='b0ecff', steel='50b0ff', earth='78d868', abyss='a040ff', void='d8e0ff', abode='bfe8ff',
    mg_magye='ff5a1a', mg_bloodmoon='c8101c', mg_carnage='98201a', mg_chronopol='30d0d0', mg_delirium='b030e8', mg_endrasil='8a30d8', mg_infernos='ff6a08', mg_necropolis='30c8c0', mg_noctia='2a60d8', mg_nulbarion='08080c', mg_seraphiel='141418', mg_venomgarden='6ae010').items()}
def sky_ground():
    SKYC, ROCK, FLOOR, LINE, ROAD, TRIM = {
        'sky_sun': ((232, 120, 60), (120, 52, 36), (240, 214, 160), (212, 176, 122), (250, 232, 184), (190, 84, 40)),
        'sky_light': ((158, 190, 240), (160, 140, 108), (218, 208, 180), (196, 184, 152), (240, 226, 176), (222, 184, 90)),
        'sky_flora': ((150, 206, 196), (96, 74, 48), (150, 184, 98), (126, 164, 82), (232, 224, 188), (84, 128, 52)),
        'sky_flame': ((84, 30, 28), (44, 20, 18), (96, 66, 60), (66, 44, 40), (146, 96, 72), (232, 96, 24)),
        'sky_ocean': ((70, 140, 196), (40, 86, 120), (196, 232, 236), (160, 210, 220), (232, 250, 250), (40, 132, 184)),
        'sky_thunder': ((76, 74, 116), (60, 54, 66), (206, 200, 184), (176, 170, 158), (240, 232, 196), (214, 166, 20)),
        'sky_moon': ((30, 22, 58), (40, 32, 60), (128, 120, 164), (104, 96, 138), (186, 180, 214), (112, 70, 190)),
        'sky_wind': ((150, 166, 190), (86, 92, 108), (206, 214, 222), (178, 188, 200), (234, 240, 246), (86, 110, 160)),
        'sky_ice': ((112, 164, 226), (84, 124, 164), (196, 220, 244), (162, 196, 230), (176, 222, 250), (110, 176, 224)),
        'sky_steel': ((150, 158, 176), (64, 66, 74), (148, 152, 160), (116, 120, 130), (184, 188, 196), (168, 122, 46)),
        'sky_earth': ((222, 176, 120), (108, 72, 42), (206, 172, 124), (176, 142, 98), (232, 208, 164), (140, 96, 44)),
        'sky_abyss': ((18, 10, 30), (22, 14, 30), (78, 68, 96), (58, 50, 74), (112, 96, 138), (140, 40, 220)),
        'sky_void': ((112, 112, 122), (40, 40, 46), (222, 222, 224), (186, 186, 192), (244, 244, 246), (44, 44, 52)),
        'sky_abode': ((104, 162, 234), (150, 132, 104), (220, 216, 202), (192, 186, 168), (244, 228, 180), (214, 178, 84)),
        'sky_mg_magye': ((92, 24, 24), (30, 20, 22), (92, 82, 84), (68, 60, 64), (122, 108, 108), (140, 36, 32)),
        'sky_mg_bloodmoon': ((104, 16, 22), (28, 14, 18), (84, 72, 80), (62, 52, 60), (112, 94, 100), (150, 24, 36)),
        'sky_mg_carnage': ((126, 76, 66), (44, 28, 24), (112, 92, 84), (84, 68, 62), (140, 116, 104), (128, 48, 36)),
        'sky_mg_chronopol': ((28, 60, 76), (24, 34, 40), (96, 112, 112), (70, 86, 88), (140, 150, 134), (184, 146, 60)),
        'sky_mg_delirium': ((64, 28, 92), (30, 18, 40), (90, 78, 104), (68, 56, 82), (122, 100, 138), (148, 56, 176)),
        'sky_mg_endrasil': ((34, 22, 52), (24, 18, 30), (80, 76, 90), (58, 54, 68), (108, 96, 122), (96, 58, 140)),
        'sky_mg_infernos': ((168, 56, 16), (44, 20, 12), (100, 76, 66), (72, 52, 44), (142, 100, 76), (220, 90, 20)),
        'sky_mg_necropolis': ((60, 98, 100), (32, 44, 44), (132, 138, 128), (102, 108, 100), (160, 164, 150), (56, 130, 124)),
        'sky_mg_noctia': ((16, 24, 66), (18, 20, 40), (76, 84, 118), (56, 62, 94), (108, 116, 154), (78, 96, 190)),
        'sky_mg_nulbarion': ((182, 186, 190), (40, 40, 44), (104, 104, 110), (80, 80, 86), (134, 134, 140), (52, 52, 58)),
        'sky_mg_seraphiel': ((112, 112, 120), (50, 48, 52), (146, 142, 136), (116, 112, 108), (178, 170, 150), (150, 130, 80)),
        'sky_mg_venomgarden': ((86, 108, 36), (30, 36, 18), (92, 98, 76), (68, 74, 56), (124, 132, 96), (108, 148, 36)),
    }[FAM]
    g = Image.new('RGB', (W, H), SKYC); e = ImageDraw.Draw(g)
    w, h = L['w'], L['h']; ry = L['rampart'][0]
    edge = [(-30, 150), (120, 112), (430, 130), (640, 96), (w - 640, 96), (w - 430, 130), (w - 120, 112), (w + 30, 150), (w + 30, ry - 20), (w - 90, ry + 22), (-90 + 180, ry + 22), (-30, ry - 20)]
    if FAM == 'sky_abode' or w > 2000: edge = [(x, 24 if y in (96, 112, 130) else y) for x, y in edge]  # 대회랑이 설 뒤쪽 땅
    e.polygon([P(x, y + 26) for x, y in edge], fill=ROCK)
    e.polygon([P(*q) for q in edge], fill=FLOOR)
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).polygon([P(*q) for q in edge], fill=255)
    t = g.copy(); k = ImageDraw.Draw(t)
    for yy in range(0, H, 34):
        k.line((0, yy, W, yy), fill=LINE, width=2)
        for xx in range((yy // 34 % 2) * 30, W, 60): k.line((xx, yy, xx, yy + 34), fill=LINE, width=2)
    for pts, wd in L['roads']:
        k.line([P(*p) for p in pts], fill=TRIM, width=int(wd) + 8, joint='curve'); k.line([P(*p) for p in pts], fill=ROAD, width=int(wd) - 6, joint='curve')
    a = P(*C)
    for r, c in ((R + 14, TRIM), (R + 4, ROAD), (R - 22, TRIM), (R - 28, FLOOR), (R - 70, TRIM), (R - 76, ROAD)):
        k.ellipse((a[0] - r, a[1] - r, a[0] + r, a[1] + r), fill=c)
    for i in range(16):
        an = 2 * math.pi * i / 16; k.line((a[0], a[1], a[0] + math.cos(an) * (R - 30), a[1] + math.sin(an) * (R - 30)), fill=TRIM, width=3)
    for pts in L.get('pools', []):  # 신전 안의 빛의 못
        q = [P(*p) for p in pts]; k.polygon(q, fill=POOL.get(FAM[4:], (255, 176, 66))); k.line(q + q[:1], fill=TRIM, width=16, joint='curve')
    g.paste(t, (0, 0), m)
    return g
if FAM.startswith('sky_'):
    sky_ground().save(OUT); sys.exit()
for x, y in L['fields']:
    a = P(x, y); d.rectangle((a[0], a[1], a[0] + 100, a[1] + 44), fill=(120, 92, 60))
    for r in range(4): [d.ellipse((a[0] + 6 + q * 12, a[1] + 4 + r * 11, a[0] + 13 + q * 12, a[1] + 10 + r * 11), fill=(86, 128, 58)) for q in range(8)]
im.save(OUT)
