"""큰 신계 신전(6조각) 밑그림과 조각 작업 목록.
사용: python paint_big.py <작업 폴더> <원본 그림 폴더> <화풍 견본> <신전...>
1) 뼈대 전체를 Gemini API로 한 번 칠해 paint/master_<신전>.png (배치에 맞춰 보정)
2) 조각마다 뼈대 조각 + 밑그림 조각을 잘라 jobs_big.json 을 만든다. 조각은 paint_api.py 방식이나 웹 작업자가 그린다."""
import io, json, os, sys, base64, time, urllib.request, urllib.error
import numpy as np
from PIL import Image, ImageFilter, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
W, ART, STYLE_REF = sys.argv[1], sys.argv[2], sys.argv[3]
THEMES = sys.argv[4:]
# paint_sky.py 의 주제·원본 찾기·첨부 함수를 그대로 쓴다 (칠하는 부분 앞까지만 실행)
src = open(HERE + '/paint_sky.py', encoding='utf-8').read().split('def paint(t):')[0]
ns = {}
exec(src, ns)
T, find, part, say, URL, KEY = ns['T'], ns['find'], ns['part'], ns['say'], ns['URL'], ns['KEY']
L = json.load(open(W + '/layout_skyc.json'))
OW, OH = L['out']
XS, YS, TW, TH = L['tiles']['xs'], L['tiles']['ys'], L['tiles']['tw'], L['tiles']['th']
PW = round(OH * 21 / 9)  # 21:9 로 맞추려 좌우에 덧댄 폭
PX = (PW - OW) // 2


def padded(path):
    a = np.asarray(Image.open(path).convert('RGB'))
    return Image.fromarray(np.pad(a, ((0, 0), (PX, PW - OW - PX), (0, 0)), mode='reflect'))


def ask(parts, ratio, size):
    body = {'contents': [{'parts': parts}], 'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': {'aspectRatio': ratio, 'imageSize': size}}}
    for _ in range(3):
        try:
            req = urllib.request.Request(URL, data=json.dumps(body).encode(), headers={'Content-Type': 'application/json', 'x-goog-api-key': KEY})
            res = json.load(urllib.request.urlopen(req, timeout=420))
            for c in res.get('candidates', []):
                for p in c.get('content', {}).get('parts', []):
                    d = p.get('inlineData') or p.get('inline_data')
                    if d:
                        return Image.open(io.BytesIO(base64.b64decode(d['data']))).convert('RGB')
            say('no image (big)')
        except urllib.error.HTTPError as e:
            msg = e.read().decode('utf-8', 'replace')[:300].replace('\n', ' ')
            say(f'http {e.code} (big): {msg}')
            if e.code in (400, 401, 403) or 'depleted' in msg or 'billing' in msg.lower():
                return None
            time.sleep(60 if e.code == 429 else 20)
        except Exception as e:
            say(f'error (big): {str(e)[:160]}')
            time.sleep(20)
    return None


def edges(im):
    g = ImageOps.equalize(im.convert('L')).filter(ImageFilter.GaussianBlur(1.5))
    gy, gx = np.gradient(np.asarray(g, float))
    return np.minimum(np.hypot(gx, gy), 14)


def scaled(im, sx, sy):
    w, h = round(im.width * sx), round(im.height * sy)
    out = im.copy()
    out.paste(im.resize((w, h), Image.LANCZOS), ((im.width - w) // 2, (im.height - h) // 2))
    return out


def fit(clay, im):
    """그림이 뼈대보다 조금 작게 그려지는 일이 잦아, 배율과 밀림을 찾아 되돌린다."""
    S = (OW // 3, OH // 3)
    c = edges(clay.resize(S))
    a = c - c.mean()
    FA, sd = np.fft.rfft2(a), a.std()
    small = im.resize(S, Image.LANCZOS)

    def score(sx, sy):
        b = edges(scaled(small, sx, sy))
        b = b - b.mean()
        m = np.fft.irfft2(np.fft.rfft2(b) * np.conj(FA), b.shape) / (sd * b.std() * b.size + 1e-9)
        return max((float(m[y, x]), x, y, sx, sy) for y in range(-14, 15) for x in range(-14, 15))

    k = max(score(v, v) for v in (.94, .96, .98, 1.0, 1.02, 1.04, 1.06, 1.08, 1.1, 1.12, 1.14, 1.16))[3]
    s, x, y, sx, sy = max(score(k + i, k + j) for i in (-.02, -.01, 0, .01, .02) for j in (-.02, -.01, 0, .01, .02))
    a = np.asarray(scaled(im, sx, sy))
    x, y = x * 3, y * 3
    say(f'master fit score {s:.3f} scale {sx:.2f},{sy:.2f} shift {x},{y}')
    return Image.fromarray(a[np.clip(np.arange(im.height) + y, 0, im.height - 1)][:, np.clip(np.arange(im.width) + x, 0, im.width - 1)])


def master(t):
    out = f'{W}/paint/master_{t}.png'
    if os.path.exists(out):
        return Image.open(out).convert('RGB')
    desc, beast, hero = T[t]
    clay = f'{W}/sky_{t}_skyc/clay.png'
    pad = padded(clay)
    buf = f'{W}/sky_{t}_skyc/clay_pad.png'
    pad.save(buf)
    parts = [{'text': (
        '첨부한 첫 번째 그림은 게임 지도의 3D 배치 뼈대입니다. 하늘에 떠 있는 신의 사자의 거대한 신전 섬입니다.\n'
        f'이 뼈대를 밑그림으로 삼아 고급스러운 게임 배경 그림으로 완성해 주세요. 주제: {desc}.\n'
        '- 모든 건물·길·광장·동상의 위치, 크기, 윤곽을 그대로 지키고 새 건물을 더하지 않습니다.\n'
        '- 단순한 도형은 정교한 신전 건축으로 바꿉니다. 섬 바깥은 구름바다와 하늘만 그립니다.\n'
        + ('- 대신전 위의 큰 조형은 두 번째 그림 모습의 절대신 황금 동상 하나뿐입니다. 광장 가운데는 빛의 샘입니다.\n' if beast is None else
           '- 대신전 위의 큰 조형은 두 번째 그림의 수호 신수 조각상, 광장 가운데 동상은 세 번째 그림의 신의 사자 모습입니다.\n')
        + '- 마지막 그림은 화풍 견본입니다. 채색 방식만 따릅니다. 살아 있는 사람·글자·워터마크는 넣지 않습니다.')}, part(buf, 2400)]
    if beast:
        parts.append(part(find('일반보스', beast), 768))
    parts.append(part(find('신화보스', hero), 768))
    parts.append(part(STYLE_REF, 1024))
    im = ask(parts, '21:9', '2K')
    if im is None:
        raise SystemExit('master failed: ' + t)
    im = im.resize((PW, OH), Image.LANCZOS).crop((PX, 0, PX + OW, OH))
    im = fit(Image.open(clay).convert('RGB'), im)
    im.save(out)
    say('OK master ' + t)
    return im


jobs = json.load(open(W + '/jobs_big.json', encoding='utf-8')) if os.path.exists(W + '/jobs_big.json') else []
jobs = [j for j in jobs if j['theme'] not in THEMES]
for t in THEMES:
    m = master(t)
    clay = Image.open(f'{W}/sky_{t}_skyc/clay.png').convert('RGB')
    for j, y in enumerate(YS):
        for i, x in enumerate(XS):
            box = (x, y, x + TW, y + TH)
            c, r = f'{W}/sky_{t}_skyc/clay_{i}{j}.png', f'{W}/sky_{t}_skyc/draft_{i}{j}.png'
            clay.crop(box).save(c)
            m.crop(box).save(r)
            jobs.append(dict(id=f'sky_{t}_skyc_{i}{j}', theme=t, clay=c, ref=r, out=f'{W}/paint/big_{t}_{i}{j}.png', ratio=round(TW / TH, 3),
                             prompt=('첨부 그림 두 장은 큰 게임 지도의 같은 조각입니다. 첫 번째는 완성 밑그림(해상도가 낮음), 두 번째는 3D 배치 뼈대입니다.\n'
                                     f'첫 번째 그림을 같은 구도·같은 색·같은 사물로, 선명하고 정교하게 다시 그려 주세요. 주제: {T[t][0].split(". 뒤편")[0]}.\n'
                                     + ('- 이 조각은 땅과 건물입니다. 밑그림에 없는 구름·안개·빛줄기·광채를 새로 넣지 않습니다.\n' if j else '') +
                                     '-모든 물체의 위치·크기·윤곽을 한 치도 옮기지 않습니다. 확대·축소·자르기를 하지 않고, 가장자리에서 잘린 물체는 잘린 그대로 둡니다.\n'
                                     '- 새 건물·인물·동물·글자·테두리·워터마크를 더하지 않습니다.\n'
                                     '첫 번째 그림과 같은 가로 4:3 이미지 한 장으로 만들어 주세요.')))
json.dump(jobs, open(W + '/jobs_big.json', 'w', encoding='utf-8'), ensure_ascii=False)
print('tiles', len(jobs))

# PAINT 환경 변수에 적은 신전의 조각은 API로 바로 칠한다 (나머지는 웹 작업자 몫)
API = [j for j in jobs if j['theme'] in os.environ.get('PAINT', '').split(',') and not os.path.exists(j['out'])]


def tile(j):
    im = ask([{'text': j['prompt']}, part(j['ref'], 1200), part(j['clay'], 1200)], '4:3', '1K')
    if im is None:
        say('FAIL ' + j['id'])
        return
    im.save(j['out'])
    say(f"OK {j['id']} {im.size}")


from concurrent.futures import ThreadPoolExecutor
with ThreadPoolExecutor(3) as ex:
    list(ex.map(tile, API))
