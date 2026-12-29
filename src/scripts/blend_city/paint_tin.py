"""신전 안(4조각)을 Gemini API로 칠해 한 장으로 잇는다 (유료, 2K 5장에 약 0.5달러).
사용: python paint_tin.py <작업 폴더> <원본 그림 폴더> <화풍 견본> <신전>
<작업 폴더>/sky_<신전>_tin/clay.png → paint/tin_<신전>.png. 이미 그린 밑그림·조각은 다시 그리지 않는다.
환경 변수 WEB=1 이면 API를 쓰지 않고, 그릴 것을 jobs_tin.json 에 적고 끝난다(코드 3). 웹 작업자가 그린 뒤 다시 실행한다."""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageFilter, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
W, ART, STYLE_REF, t = sys.argv[1:5]
WEB = os.environ.get('WEB') == '1'
if WEB:
    os.environ.setdefault('GEMINI_API_KEY', '')
src = open(HERE + '/paint_sky.py', encoding='utf-8').read().split('def paint(t):')[0]
ns = {}
exec(src, ns)
T, find, part, say, URL, KEY = ns['T'], ns['find'], ns['part'], ns['say'], ns['URL'], ns['KEY']
D = f'{W}/sky_{t}_tin'
clay = Image.open(D + '/clay.png').convert('RGB')
OW, OH = clay.size
TW, TH = 1760, 990  # 16:9 조각 2x2
XS, YS = [0, OW - TW], [0, OH - TH]
PW = round(OH * 21 / 9)
PX = (PW - OW) // 2


jobs = []


def ask(prompt, files, ratio, dst):
    """dst(원본 결과)가 있으면 그대로 읽는다. 없으면 API로 그리거나, WEB 이면 작업 목록에 올리고 None."""
    if os.path.exists(dst):
        return Image.open(dst).convert('RGB')
    if WEB:
        jobs.append(dict(id=os.path.basename(dst)[:-4], files=[os.path.abspath(f) for f, _ in files], prompt=prompt,
                         ratio=round(eval(ratio.replace(':', '/')), 3), out=dst))
        return None
    parts = [{'text': prompt}] + [part(f, n) for f, n in files]
    body = {'contents': [{'parts': parts}], 'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': {'aspectRatio': ratio, 'imageSize': '2K'}}}
    for _ in range(3):
        try:
            req = urllib.request.Request(URL, data=json.dumps(body).encode(), headers={'Content-Type': 'application/json', 'x-goog-api-key': KEY})
            res = json.load(urllib.request.urlopen(req, timeout=420))
            for c in res.get('candidates', []):
                for p in c.get('content', {}).get('parts', []):
                    d = p.get('inlineData') or p.get('inline_data')
                    if d:
                        im = Image.open(io.BytesIO(base64.b64decode(d['data']))).convert('RGB')
                        im.save(dst)
                        return im
            say('no image (tin)')
        except urllib.error.HTTPError as e:
            msg = e.read().decode('utf-8', 'replace')[:300].replace('\n', ' ')
            say(f'http {e.code} (tin): {msg}')
            if e.code in (400, 401, 402, 403) or 'depleted' in msg or 'billing' in msg.lower():
                return None
            time.sleep(60 if e.code == 429 else 20)
        except Exception as e:
            say(f'error (tin): {str(e)[:160]}')
            time.sleep(20)
    return None


def stop():
    if WEB and jobs:
        json.dump(jobs, open(W + '/jobs_tin.json', 'w', encoding='utf-8'), ensure_ascii=False)
        print('web jobs', [j['id'] for j in jobs])
        raise SystemExit(3)
    raise SystemExit('failed')


def edges(im):
    g = ImageOps.equalize(im.convert('L')).filter(ImageFilter.GaussianBlur(1.5))
    gy, gx = np.gradient(np.asarray(g, float))
    return np.minimum(np.hypot(gx, gy), 14)


def scaled(im, sx, sy):
    w, h = round(im.width * sx), round(im.height * sy)
    out = Image.new('RGB', im.size)
    out.paste(im.resize((w, h), Image.LANCZOS), ((im.width - w) // 2, (im.height - h) // 2))
    return out


def fit(ref, im, name):
    """뼈대보다 작거나 크게 그려진 배율과 밀림을 찾아 되돌린다."""
    S = (ref.width // 3, ref.height // 3)
    c = edges(ref.resize(S))
    a = c - c.mean()
    FA, sd = np.fft.rfft2(a), a.std()
    small = im.resize(S, Image.LANCZOS)

    def score(sx, sy):
        b = edges(scaled(small, sx, sy))
        b = b - b.mean()
        m = np.fft.irfft2(np.fft.rfft2(b) * np.conj(FA), b.shape) / (sd * b.std() * b.size + 1e-9)
        return max((float(m[y, x]), x, y, sx, sy) for y in range(-12, 13) for x in range(-12, 13))

    k = max(score(v, v) for v in (.96, .98, 1.0, 1.02, 1.04, 1.06, 1.08, 1.1, 1.12, 1.14, 1.16))[3]
    s, x, y, sx, sy = max(score(k + i, k + j) for i in (-.01, 0, .01) for j in (-.01, 0, .01))
    a = np.asarray(scaled(im, sx, sy))
    x, y = x * 3, y * 3
    say(f'{name} fit score {s:.3f} scale {sx:.2f},{sy:.2f} shift {x},{y}')
    return Image.fromarray(a[np.clip(np.arange(im.height) + y, 0, im.height - 1)][:, np.clip(np.arange(im.width) + x, 0, im.width - 1)])


desc, beast, hero = T[t]


def master():
    out = f'{W}/paint/tin_master_{t}.png'
    if os.path.exists(out):
        return Image.open(out).convert('RGB')
    a = np.asarray(clay)
    buf = D + '/clay_pad.png'
    Image.fromarray(np.pad(a, ((0, 0), (PX, PW - OW - PX), (0, 0)), mode='reflect')).save(buf)
    files = [(buf, 2400)] + ([(find('일반보스', beast), 768)] if beast else []) + [(find('신화보스', hero), 768), (STYLE_REF, 1600)]
    im = ask((
        '첨부한 첫 번째 그림은 게임 지도의 3D 배치 뼈대입니다. 하늘에 떠 있는 신의 사자의 신전 "안뜰"입니다.\n'
        f'이 뼈대를 밑그림으로 삼아 고급스러운 게임 배경 그림으로 완성해 주세요. 주제: {desc}.\n'
        '- 모든 건물·길·광장·못·문·동상의 위치, 크기, 윤곽을 그대로 지키고 새 건물을 더하지 않습니다.\n'
        '- 건물 일곱 채는 저마다 다른 모양 그대로 정교하게 그립니다: 위 가운데 대신전, 용 석상이 있는 둥근 지붕 성소, 흉벽과 탑의 기사단 병영, '
        '긴 열주의 접견전, 3층 팔각 누각, 굴뚝과 화덕의 대장간, 여덟 빛깔 수정의 원형 제단.\n'
        '- 섬 바깥은 구름바다와 하늘만 그립니다.\n'
        '- 용 조각상은 두 번째 그림의 수호 신수, 사람 모습의 동상 두 개는 세 번째 그림의 신의 사자 모습입니다.\n'
        '- 마지막 그림은 화풍 견본입니다. 채색 방식만 따르고 배치는 가져오지 않습니다. 살아 있는 사람·글자·워터마크는 넣지 않습니다.\n'
        '첫 번째 그림과 같은 구도의 가로 21:9 이미지 한 장으로 만들어 주세요.'), files, '21:9', f'{W}/paint/tin_master_{t}_raw.png')
    if im is None:
        stop()
    im = fit(clay, im.resize((PW, OH), Image.LANCZOS).crop((PX, 0, PX + OW, OH)), 'master')
    im.save(out)
    return im


m = master()


def tile(ij):
    i, j = ij
    out = f'{W}/paint/tin_{t}_{i}{j}.png'
    box = (XS[i], YS[j], XS[i] + TW, YS[j] + TH)
    c, r = f'{D}/clay_{i}{j}.png', f'{D}/draft_{i}{j}.png'
    clay.crop(box).save(c)
    m.crop(box).save(r)
    if os.path.exists(out):
        return
    im = ask((
        '첨부 그림 두 장은 큰 게임 지도의 같은 조각입니다. 첫 번째는 완성 밑그림(해상도가 낮음), 두 번째는 3D 배치 뼈대입니다.\n'
        f'첫 번째 그림을 같은 구도·같은 색·같은 사물로, 선명하고 정교하게 다시 그려 주세요. 주제: {desc}.\n'
        + ('- 이 조각은 땅과 건물입니다. 밑그림에 없는 구름·안개·빛줄기·광채를 새로 넣지 않습니다.\n' if j else '')
        + '- 모든 물체의 위치·크기·윤곽을 한 치도 옮기지 않습니다. 확대·축소·자르기를 하지 않고, 가장자리에서 잘린 물체는 잘린 그대로 둡니다.\n'
        '- 새 건물·인물·동물·글자·테두리·워터마크를 더하지 않습니다. 첫 번째 그림과 같은 가로 16:9 이미지 한 장으로 만들어 주세요.'),
        [(r, 1760), (c, 1760)], '16:9', f'{W}/paint/tin_{t}_{i}{j}_raw.png')
    if im is None:
        say(f'wait tin {t} {i}{j}')
        return
    fit(m.crop(box), im.resize((TW, TH), Image.LANCZOS), f'tile {i}{j}').save(out)


N = [(i, j) for j in (0, 1) for i in (0, 1)]
with ThreadPoolExecutor(3) as ex:
    list(ex.map(tile, N))
if not all(os.path.exists(f'{W}/paint/tin_{t}_{i}{j}.png') for i, j in N):
    stop()
tiles = {ij: np.asarray(Image.open(f'{W}/paint/tin_{t}_{ij[0]}{ij[1]}.png').convert('RGB'), float) for ij in N}
# 조각 사이 밝기·색 맞추기 (겹친 곳 평균이 같아지게)
eq, rhs = [[1] * 4], [np.zeros(3)]
for n, (i, j) in enumerate(N):
    for b, ax in (((i + 1, j), 0), ((i, j + 1), 1)):
        if b not in tiles:
            continue
        if ax == 0:
            o = TW - XS[1]
            p, q = tiles[i, j][:, TW - o:], tiles[b][:, :o]
        else:
            o = TH - YS[1]
            p, q = tiles[i, j][TH - o:], tiles[b][:o]
        r = [0] * 4
        r[n], r[N.index(b)] = 1, -1
        eq.append(r)
        rhs.append(np.log(q.mean((0, 1)) + 1) - np.log(p.mean((0, 1)) + 1))
g = np.exp(np.linalg.lstsq(np.array(eq, float), np.array(rhs), rcond=None)[0])


def ramp(size, lo, hi, F=60):
    v, k = np.ones(size), np.arange(size)
    if lo:
        v = np.minimum(v, np.clip((k - lo / 2 + F / 2) / F, 0, 1))
    if hi:
        v = np.minimum(v, np.clip((size - hi / 2 + F / 2 - k) / F, 0, 1))
    return v


acc, wt = np.zeros((OH, OW, 3)), np.zeros((OH, OW, 1))
ox, oy = TW - XS[1], TH - YS[1]
for n, (i, j) in enumerate(N):
    w = ramp(TH, oy if j else 0, 0 if j else oy)[:, None] * ramp(TW, ox if i else 0, 0 if i else ox)[None]
    w = np.maximum(w, 1e-6)[..., None]
    acc[YS[j]:YS[j] + TH, XS[i]:XS[i] + TW] += tiles[i, j] * g[n] * w
    wt[YS[j]:YS[j] + TH, XS[i]:XS[i] + TW] += w
Image.fromarray(np.clip(acc / wt, 0, 255).astype('uint8')).save(f'{W}/paint/tin_{t}.png')
say(f'OK tin {t} joined')
