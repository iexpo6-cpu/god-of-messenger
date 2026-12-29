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
        json.dump(jobs, open(f'{W}/jobs_tin_{t}.json', 'w', encoding='utf-8'), ensure_ascii=False)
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


# 마계 영지 안: 영지 이름(mg_<이름>) → 그림 주제
MG = dict(
    magye='마왕의 영지: 검은 돌 고딕 건축, 붉은 용암빛, 뿔 달린 눈 문장, 검붉은 하늘',
    bloodmoon='블러드문 영지: 검은 돌 고딕 건축, 핏빛 거대한 달, 진홍 수정, 붉은 밤하늘',
    carnage='카니지 영지: 녹슨 붉은 돌의 전쟁 요새, 교차한 검 문장, 마른 피 같은 탁한 붉은색, 먼지 낀 하늘',
    chronopol='크로노폴 영지: 청록 지붕과 황동 톱니바퀴, 거대한 시계, 번개, 청록빛 하늘',
    delirium='딜리리움 영지: 보라와 자홍의 환각 소용돌이, 눈 문양, 몽환적인 보랏빛 하늘',
    endrasil='엔드라실 영지: 검보라 죽은 세계수와 뿌리, 보랏빛 열매 빛, 어두운 보라 하늘',
    infernos='인페르노스 영지: 타오르는 주황 불꽃, 용암 폭포, 그을린 검은 돌, 불타는 하늘',
    necropolis='네크로폴리스 영지: 청회색 묘지 석재, 해골 조각, 유령 같은 청록 불꽃, 안개 낀 하늘',
    noctia='녹티아 영지: 짙은 남색 밤, 초승달과 별, 푸른 수정, 밤하늘',
    nulbarion='눌바리온 영지: 무채색의 허무, 검은 구멍과 금 간 석재, 깨진 조각, 창백한 회색 하늘',
    seraphiel='세라피엘 영지: 타락 천사, 검은 깃털 날개 조각, 바랜 금빛 후광, 잿빛 하늘',
    venomgarden='베놈가든 영지: 맹독의 정원, 녹색 독 웅덩이, 덩굴과 독꽃, 탁한 녹색 하늘')

DOMAIN = t.startswith('mg_')
ELLA = t == 'ella'  # 신의 거처(엘라 성소): 뼈대는 ella_in.py
desc, beast, hero = (MG[t[3:]], None, None) if DOMAIN else T['abode'] if ELLA else T[t]
if ELLA:
    desc, beast = '절대신 엘라의 성소. 왼쪽 절반은 해가 비치는 금빛 대리석의 낮, 오른쪽 절반은 별이 뜬 은청색 대리석의 밤, 가장 웅장하고 신성한 천상의 신전', None


def unstar(im):
    """제미나이 웹 조각(1344x756)의 별은 늘 같은 자리의 반투명 흰색이라, 겹친 만큼을 계산으로 되돌린다."""
    if im.size != (1344, 756):
        return im
    k = np.asarray(Image.open(HERE + '/gemini_star.png'), float)[..., None] / 255
    n = k.shape[0] // 2
    box = (1224 - n, 636 - n, 1224 + n, 636 + n)
    p = np.asarray(im.crop(box), float)
    out = im.copy()
    out.paste(Image.fromarray(np.clip((p - 255 * k) / (1 - k), 0, 255).round().astype('uint8')), box)
    return out


def master_prompt():
    head = ('첨부한 첫 번째 그림은 게임 지도의 3D 배치 뼈대입니다. ')
    tail = ('- 마지막 그림은 화풍 견본입니다. 채색 방식만 따르고 배치는 가져오지 않습니다. 살아 있는 사람·글자·워터마크는 넣지 않습니다.\n'
            '첫 번째 그림과 같은 구도의 가로 21:9 이미지 한 장으로 만들어 주세요.')
    keep = ('이 뼈대를 밑그림으로 삼아 고급스러운 게임 배경 그림으로 완성해 주세요. 주제: ' + desc + '.\n'
            '- 모든 건물·길·광장·못·문·동상의 위치, 크기, 윤곽을 그대로 지키고 새 건물을 더하지 않습니다.\n')
    if ELLA:
        return (head + '하늘에 떠 있는 절대신의 신전입니다.\n' + keep +
                '- 가운데 높은 기단의 거대한 동상 하나만 두 번째 그림의 절대신 모습으로 그립니다. 뒤의 둥근 광배와 빛살, 황금과 은빛의 거대한 날개, 양옆의 높은 쌍탑(왼쪽 해, 오른쪽 달), '
                '2층 회랑, 해의 문과 달의 문, 바닥의 해·달 태극 광장과 푸른 못·금빛 못을 뼈대 그대로 정교하게 그립니다. 다른 사람 형상이나 동상은 만들지 않습니다. 섬 바깥은 왼쪽 노을 하늘, 오른쪽 별밤, 구름만 그립니다.\n' + tail)
    if DOMAIN:
        return (head + '판타지 게임의 마계 영주가 다스리는 영지 "안뜰"입니다.\n' + keep +
                '- 건물 일곱 채는 저마다 다른 모양 그대로 정교하게 그립니다: 위 가운데 뾰족탑의 흑요석 왕좌 성전, 쇠창살의 마수 우리, 가시 흉벽의 전쟁사령부, '
                '큰 수정을 쇠 발톱이 감싼 마력 추출탑, 꼭대기에 눈이 있는 3층 감시탑, 화덕과 굴뚝의 대장간, 소용돌이 고리의 심연의 문.\n'
                '- 뿔과 날개가 있는 석상은 마수 석상입니다. 섬 바깥은 하늘과 구름, 떠 있는 바위섬만 그립니다. 잔혹하거나 피가 흐르는 표현은 넣지 않습니다.\n' + tail)
    if t == 'abode':
        return (head + '하늘에 떠 있는 절대신의 신전 "안뜰"입니다.\n' + keep +
                '- 건물 일곱 채는 저마다 다른 모양 그대로 정교하게 그립니다. 뒤의 긴 대회랑과 날개 조각도 그대로 둡니다. 섬 바깥은 구름바다와 하늘만 그립니다.\n'
                '- 위 가운데 대신전 위의 큰 동상 하나만 두 번째 그림의 절대신 모습으로 그립니다. 다른 사람 형상은 만들지 않습니다.\n' + tail)
    return (head + '하늘에 떠 있는 신의 사자의 신전 "안뜰"입니다.\n' + keep +
            '- 건물 일곱 채는 저마다 다른 모양 그대로 정교하게 그립니다: 위 가운데 대신전, 신수 석상이 있는 둥근 지붕 성소, 흉벽과 탑의 기사단 병영, '
            '긴 열주의 접견전, 3층 팔각 누각, 굴뚝과 화덕의 대장간, 여덟 빛깔 수정의 원형 제단.\n'
            '- 섬 바깥은 구름바다와 하늘만 그립니다.\n'
            '- 짐승 조각상은 두 번째 그림의 수호 신수, 사람 모습의 동상 두 개는 세 번째 그림의 신의 사자 모습입니다.\n' + tail)


def master():
    out = f'{W}/paint/tin_master_{t}.png'
    if os.path.exists(out):
        return Image.open(out).convert('RGB')
    a = np.asarray(clay)
    buf = D + '/clay_pad.png'
    Image.fromarray(np.pad(a, ((0, 0), (PX, PW - OW - PX), (0, 0)), mode='reflect')).save(buf)
    files = ([(buf, 2400)] + ([(find('일반보스', beast), 768)] if beast else [])
             + ([(find('신화보스', hero), 768)] if hero else []) + [(STYLE_REF, 1600)])
    im = ask(master_prompt(), files, '21:9', f'{W}/paint/tin_master_{t}_raw.png')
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
    im = unstar(im)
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
joined = Image.fromarray(np.clip(acc / wt, 0, 255).astype('uint8'))
joined.save(f'{W}/paint/tin_{t}.png')
say(f'OK tin {t} joined')
