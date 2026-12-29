"""완성된 조각을 이어 붙여 public/maps/city/blend/ 에 넣고 services/blendCityData.ts 를 만든다.
사용: python install.py <repo> <작업 폴더>. 뼈대와 어긋난 조각은 rejected/ 로 옮겨 다시 그리게 한다(조각당 1번)."""
import json, os, sys, glob, shutil
import numpy as np
from PIL import Image, ImageFilter
R, W = sys.argv[1], sys.argv[2]
OUT = R + '/public/maps/city/blend'; MIN = float(os.environ.get('MIN_SCORE', '0.12'))
os.makedirs(W + '/rejected', exist_ok=True)
jobs = json.load(open(W + '/jobs.json', encoding='utf-8'))
if os.path.exists(W + '/jobs_gpt.json'):
    jobs += [dict(j, gpt=True) for j in json.load(open(W + '/jobs_gpt.json', encoding='utf-8'))]
if os.path.exists(W + '/jobs_api.json'):
    jobs += [dict(j, api=True) for j in json.load(open(W + '/jobs_api.json', encoding='utf-8'))]
LAY = {t: json.load(open(f'{W}/layout_{t}.json')) for t in ('town', 'city', 'capital', 'sky', 'skyc')}

def edges(a):
    a = np.asarray(Image.fromarray(a.astype('uint8')).convert('L').filter(ImageFilter.GaussianBlur(2)), float)
    gy, gx = np.gradient(a); return np.minimum(np.hypot(gx, gy), 12)

WM = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/wm.json'))

def clean(im):
    """제미나이 별 표시 되돌리기 (wm.py 에서 맞춘 모양·진하기, 1248x832 기준)"""
    cx, cy, R, p, al = WM; k = 1 if im.size == (1152, 864) else im.width / 1248; R *= k; N = int(R) + 6  # 4:3 웹 그림(1152x864)은 별의 자리·크기가 3:2와 같다
    X, Y = im.width - round(120 * k), im.height - round(120 * k)
    a = np.asarray(im, float).copy(); y, x = np.mgrid[0:2 * N, 0:2 * N] + .5
    m = sum(((np.abs(x + dx - N - cx * k) / R) ** p + (np.abs(y + dy - N - cy * k) / R) ** p <= 1) for dx in (-.25, .25) for dy in (-.25, .25)) / 4
    q = al * m[..., None]; s = a[Y - N:Y + N, X - N:X + N]
    a[Y - N:Y + N, X - N:X + N] = np.clip((s - 255 * q) / (1 - q), 0, 255)
    return Image.fromarray(a.astype('uint8'))

def shift(A, B):
    a, b = A - A.mean(), B - B.mean()
    c = np.fft.ifft2(np.fft.fft2(b) * np.conj(np.fft.fft2(a))).real / (a.std() * b.std() * a.size + 1e-9)
    return max((c[y, x], x, y) for y in range(-20, 21) for x in range(-20, 21))

sets = {}
for j in jobs:
    sets.setdefault(j['id'].rsplit('_', 1)[0], []).append(j)

def ramp(size, lo, hi, F=40):
    v = np.ones(size); k = np.arange(size)
    if lo: v = np.minimum(v, np.clip((k - lo / 2 + F / 2) / F, 0, 1))
    if hi: v = np.minimum(v, np.clip((size - hi / 2 + F / 2 - k) / F, 0, 1))
    return v

def join(key, items):
    tier = key.rsplit('_', 1)[1]; t = LAY[tier]['tiles']; TW, TH, XS, YS = t['tw'], t['th'], t['xs'], t['ys']
    tiles = {}
    for j in items:
        tag = j['id'].rsplit('_', 1)[1]; i, k = int(tag[0]), int(tag[1])
        cl = np.asarray(Image.open(j['clay']).convert('RGB'), float)
        im = Image.open(j['out']).convert('RGB')
        if not (j.get('gpt') or j.get('api')): im = clean(im)  # ChatGPT·API 그림에는 별 표시가 없다
        a = np.asarray(im.resize((TW, TH), Image.LANCZOS), float)
        s, x, y = shift(edges(cl), edges(a))
        mark = f"{W}/rejected/{j['id']}.png"
        if j.get('gpt'):
            x, y = 0, 0  # 촘촘한 그림은 계산이 안 먹힌다. 자리는 뼈대 그대로 두고 눈으로 확인한다
        elif j.get('api') and s < MIN:
            x, y = 0, 0
        elif s < MIN and not os.path.exists(mark):
            shutil.move(j['out'], mark); print('reject', j['id'], round(float(s), 3)); return None
        tiles[i, k] = a[np.clip(np.arange(TH) + y, 0, TH - 1)][:, np.clip(np.arange(TW) + x, 0, TW - 1)]  # 밀린 자리는 가장자리로 채운다
        print('  ', j['id'], 'score', round(float(s), 2), 'shift', (x, y))
    N = list(tiles); eq, rhs = [[1] * len(N)], [np.zeros(3)]
    for (i, k) in N:
        for (b, ax) in (((i + 1, k), 0), ((i, k + 1), 1)):
            if b not in tiles: continue
            if ax == 0: o = XS[i] + TW - XS[b[0]]; p, q = tiles[i, k][:, TW - o:], tiles[b][:, :o]
            else: o = YS[k] + TH - YS[b[1]]; p, q = tiles[i, k][TH - o:], tiles[b][:o]
            r = [0] * len(N); r[N.index((i, k))] = 1; r[N.index(b)] = -1; eq.append(r); rhs.append(np.log(q.mean((0, 1)) + 1) - np.log(p.mean((0, 1)) + 1))
    g = np.exp(np.linalg.lstsq(np.array(eq, float), np.array(rhs), rcond=None)[0])
    w_all, h_all = XS[-1] + TW, YS[-1] + TH
    acc, wt = np.zeros((h_all, w_all, 3)), np.zeros((h_all, w_all, 1))
    for n, (i, k) in enumerate(N):
        ox = XS[0] + TW - XS[1] if len(XS) > 1 else 0; oy = YS[0] + TH - YS[1] if len(YS) > 1 else 0
        w = ramp(TH, oy if k else 0, oy if k < len(YS) - 1 else 0)[:, None] * ramp(TW, ox if i else 0, ox if i < len(XS) - 1 else 0)[None]
        w = np.maximum(w, 1e-6)[..., None]
        acc[YS[k]:YS[k] + TH, XS[i]:XS[i] + TW] += tiles[i, k] * g[n] * w; wt[YS[k]:YS[k] + TH, XS[i]:XS[i] + TW] += w
    return Image.fromarray(np.clip(acc / wt, 0, 255).astype('uint8'))

def base_png(fam, tier):
    L = LAY[tier]; K = L['scale']; size = (L['out'][0] // 2, L['out'][1] // 2)
    b = Image.open(f'{W}/{fam}_{tier}/base.png').convert('RGB').resize(size, Image.NEAREST)
    a = np.asarray(b).astype(int); v = np.where(a[..., 2] > 127, np.round(((a[..., 0] << 8) | a[..., 1]) * K).astype(int), 0)
    Image.fromarray(np.dstack([v >> 8, v & 255, np.zeros_like(v)]).astype('uint8')).save(f'{OUT}/base_{fam}_{tier}.png', optimize=True)

have = {}
for key, items in sorted(sets.items()):
    name = key[:-5] if key.startswith('sacred_') else key
    tier = key.rsplit('_', 1)[1]; fam = items[0]['clay'].split('/')[-2].rsplit('_', 1)[0]
    dst = f'{OUT}/{name}_belt.webp'
    if os.path.exists(dst):
        have[name] = (tier, fam); continue
    if True:
        if not all(os.path.exists(j['out']) for j in items): continue
        print(key); im = join(key, items)
        if im is None: continue
        im.save(dst, quality=84, method=6)
    have[name] = (tier, fam)
# 신계 신전: 신전마다 뼈대·가림 정보가 따로. 옛 신계 그림을 덮어쓴다
SKY = {t: 'sacred_shingye_' + t for t in ('sun', 'light', 'flora', 'flame', 'ocean', 'thunder', 'moon', 'wind', 'ice', 'steel', 'earth', 'abyss', 'void')}
SKY['abode'] = 'sacred_shingye'
ALIGN = json.load(open(W + '/align.json')) if os.path.exists(W + '/align.json') else {}
BIG = json.load(open(W + '/jobs_big.json', encoding='utf-8')) if os.path.exists(W + '/jobs_big.json') else []


def scaled(im, f):
    """칠한 그림이 뼈대보다 작게 나온 만큼 가운데 기준으로 키우고 밀림을 되돌린다 (align.json)."""
    w, h = round(im.width * f['sx']), round(im.height * f['sy'])
    out = im.copy(); out.paste(im.resize((w, h), Image.LANCZOS), ((im.width - w) // 2, (im.height - h) // 2))
    a = np.asarray(out); x, y = f['x'] * 2, f['y'] * 2  # align.py 는 절반 크기에서 잰다
    return Image.fromarray(a[np.clip(np.arange(im.height) + y, 0, im.height - 1)][:, np.clip(np.arange(im.width) + x, 0, im.width - 1)])


for t, name in SKY.items():
    big = [j for j in BIG if j['theme'] == t]
    if big:  # 수도 크기 6조각
        if all(os.path.exists(j['out']) for j in big):
            items = [dict(j, id=f"{name}_skyc_{j['id'].rsplit('_', 1)[1]}", api=Image.open(j['out']).size != (1152, 864)) for j in big]  # 웹에서 그린 조각은 별 표시를 지운다
            join(name + '_skyc', items).save(f'{OUT}/{name}_belt.webp', quality=84, method=6)
            base_png('sky_' + t, 'skyc')
            have[name] = ('skyc', 'sky_' + t)
        continue
    src = f'{W}/paint/sky_{t}.png'
    if os.path.exists(src):
        scaled(Image.open(src).convert('RGB'), ALIGN.get(t, dict(sx=1, sy=1, x=0, y=0))).save(f'{OUT}/{name}_belt.webp', quality=84, method=6)
        base_png('sky_' + t, 'sky')
        have[name] = ('sky', 'sky_' + t)

for tier, fam in {v for v in have.values()}:
    if not os.path.exists(f'{OUT}/base_{fam}_{tier}.png'): base_png(fam, tier)

def layout_ts(tier):
    L = LAY[tier]; K = L['scale']; hs = L['houses']
    B = [(0, 0, L['w'], 112 if tier in ('sky', 'skyc') else 30)]  # sky: 섬 뒤쪽은 구름
    gx, _, gw = L['gate']; ry = L['rampart'][0]
    B += [(0, ry - 46, gx - gw // 2, 93), (gx + gw // 2, ry - 46, L['w'] - gx - gw // 2, 93), (gx - gw // 2, ry - 18, gw, 65)]
    for h in hs:
        B.append((h['x'] - h['w'] / 2 - 6, h['front'] - h['d'], h['w'] + 12, h['d'] + 4))
        if h.get('awning'): B.append((h['x'] - h['w'] * .25 - 40, h['front'], 80, 34))
    for x, y, w, d, _ in L['corr'] + L['walls'] + L['fences']: B.append((x, y - d, w, d + 2))
    for x, y, *_ in L['trees'] + L['blossoms'] + L['barrels']: B.append((x - 9, y - 7, 18, 14))
    for x, y in L['lamps']: B.append((x - 4, y - 4, 8, 8))
    for x, y in L['benches']: B.append((x - 22, y - 6, 44, 12))
    for x, y, _ in L['stalls']: B.append((x - 40, y - 26, 80, 32))
    x, y = L['fountain']; B += [(x - 62, y - 26, 124, 52), (x - 46, y - 46, 92, 92), (x - 26, y - 60, 52, 120)]
    tile = lambda x, y: '{ tx: %d, ty: %d }' % (x * K // 40, y * K // 40)
    if tier in ('capital', 'skyc'):
        doors = [tile(h['x'], h['front'] + (40 if h['front'] == 262 else 24)) for h in hs[:L['doors']] + hs[14:21]]
        gate, spawn = tile(1046, 1066), '{ tx: 34, ty: 22 }'
    else:
        doors = [tile(h['x'], h['front'] + (40 if n == 0 else 24)) for n, h in enumerate(hs)]
        gate, spawn = tile(gx, ry - 56), tile(L['center'][0] + 40, L['center'][1] + 100)
    return """    %s: {
        cols: %d, rows: %d, srcW: %d, srcH: %d, rise: %d, exactBlocks: true,
        blocks: [%s],
        doors: [%s],
        gate: %s, spawn: %s,
        npcSpots: [%s]
    }""" % (tier, L['cols'], L['rows'], L['w'], L['h'], round(L['rise'] * K),
            ', '.join('[%d, %d, %d, %d]' % tuple(round(v) for v in b) for b in B), ', '.join(doors), gate, spawn, ', '.join(tile(*q) for q in L['npc']))

rows = []
for name, (tier, fam) in sorted(have.items()):
    rows.append(f"    '{name}': {{ tier: '{tier}', image: 'maps/city/blend/{name}_belt.webp', base: 'maps/city/blend/base_{fam}_{tier}.png' }},")
ts = """// 자동 생성 파일 (scripts/blend_city). 블렌더 배치에 제미나이로 색을 입힌 도시 그림 목록과 등급별 배치.
// 좌표는 배치 단위(1 = 1.3px). 같은 등급은 문화권이 달라도 배치가 같다.
export type BlendTier = 'capital' | 'city' | 'town' | 'sky' | 'skyc';

interface Spot { tx: number; ty: number }

export interface BlendTierLayout {
    cols: number; rows: number; srcW: number; srcH: number; rise: number; exactBlocks: true;
    /** [x, y, w, h] */
    blocks: number[][];
    doors: Spot[]; gate: Spot; spawn: Spot; npcSpots: Spot[];
}

export const BLEND_TIERS: Record<BlendTier, BlendTierLayout> = {
%s
};

/** 키: <문화권>_<등급>, 신계·마계는 sacred_<문화권키> */
export const BLEND_CITY_ART: Record<string, { tier: BlendTier; image: string; base: string }> = {
%s
};
""" % (',\n'.join(layout_ts(t) for t in ('capital', 'city', 'town', 'sky', 'skyc')), '\n'.join(rows))
open(R + '/services/blendCityData.ts', 'w', encoding='utf-8', newline='\n').write(ts)
print('installed', len(have), 'of', len(sets))
