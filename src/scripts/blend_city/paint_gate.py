"""신계 성문 뼈대를 Gemini API로 칠한다 (유료, 2K 1장에 약 0.1달러).
사용: python paint_gate.py <뼈대 폴더> <화풍 견본> <yang|yin|abode> ...
<뼈대 폴더>/sky_<종류>.png → sky_<종류>_raw.png(받은 그대로), sky_<종류>_paint.png(1440x960, 뼈대에 맞춤)."""
import base64, io, json, os, sys, time, urllib.error, urllib.request
import numpy as np
from PIL import Image, ImageFilter, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
D, STYLE_REF = sys.argv[1:3]
ns = {}
exec(open(HERE + '/paint_sky.py', encoding='utf-8').read().split('def paint(t):')[0], ns)
part, say, URL, KEY = ns['part'], ns['say'], ns['URL'], ns['KEY']
tin = open(HERE + '/paint_tin.py', encoding='utf-8').read()
exec(tin[tin.index('def edges('):tin.index('# 마계 영지 안: 영지 이름')])

THEME = dict(
    yang='양의 기운의 성전 관문: 흰 대리석과 황금 둥근 지붕, 성문 위의 거대한 태양 고리와 햇살, 맑은 낮 하늘과 흰 구름, 따뜻한 빛. 신목은 황금빛 잎',
    yin='음의 기운의 성전 관문: 짙은 남보라 돌과 뾰족한 첨탑, 성문 위의 거대한 초승달, 별이 뜬 밤하늘, 은은한 보랏빛. 신목은 빛나는 수정 가지의 은빛 나무',
    abode='절대신 신의 거처의 관문: 가장 웅장한 순백 대리석과 금 장식, 거대한 황금 날개와 이중 후광, 옅은 새벽 하늘과 구름바다, 천사의 분위기. 신목은 흰 빛의 나무')


def prompt(kind):
    return ('첨부한 첫 번째 그림은 게임 지도의 3D 배치 뼈대입니다. 하늘에 떠 있는 섬 위의 신전 도시 바깥, 성문 앞입니다.\n'
            '이 뼈대를 밑그림으로 삼아 고급스러운 2D 게임 배경 그림으로 완성해 주세요. 주제: ' + THEME[kind] + '.\n'
            '- 모든 건물·길·광장·기둥·나무·계단의 위치, 크기, 윤곽을 그대로 지키고 새 건물을 더하지 않습니다.\n'
            '- 위 가운데는 도시로 들어가는 큰 성문과 성벽입니다. 왼쪽 아래 바위 언덕의 어두운 아치는 던전 입구입니다. '
            '오른쪽 아래 둥근 신목 숲과 아치는 성스러운 사냥터 입구입니다. 두 입구가 한눈에 구별되게 그립니다.\n'
            '- 비행선, 배, 선착장, 차원문, 아래쪽 문, 울타리는 그리지 않습니다. 섬 바깥은 하늘과 구름만 그립니다.\n'
            '- 두 번째 그림은 화풍 견본입니다. 채색 방식만 따르고 배치는 가져오지 않습니다. 사람·동물·글자·표지판·테두리·워터마크는 넣지 않습니다.\n'
            '첫 번째 그림과 같은 구도의 가로 3:2 이미지 한 장으로 만들어 주세요.')


for kind in sys.argv[3:]:
    clay = Image.open(f'{D}/sky_{kind}.png').convert('RGB')
    raw = f'{D}/sky_{kind}_raw.png'
    if not os.path.exists(raw):
        parts = [{'text': prompt(kind)}, part(f'{D}/sky_{kind}.png', 1440), part(STYLE_REF, 1440)]
        body = {'contents': [{'parts': parts}], 'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': {'aspectRatio': '3:2', 'imageSize': '2K'}}}
        for _ in range(3):
            try:
                req = urllib.request.Request(URL, data=json.dumps(body).encode(), headers={'Content-Type': 'application/json', 'x-goog-api-key': KEY})
                res = json.load(urllib.request.urlopen(req, timeout=100))
                data = [p.get('inlineData') or p.get('inline_data') for c in res.get('candidates', []) for p in c.get('content', {}).get('parts', [])]
                data = [d for d in data if d]
                if data:
                    Image.open(io.BytesIO(base64.b64decode(data[0]['data']))).convert('RGB').save(raw)
                    break
                print('no image', kind)
            except urllib.error.HTTPError as e:
                msg = e.read().decode('utf-8', 'replace')[:300].replace('\n', ' ')
                print(f'http {e.code} {kind}: {msg}')
                if e.code in (400, 401, 402, 403) or 'depleted' in msg or 'billing' in msg.lower():
                    raise SystemExit(2)
                time.sleep(20)
    if os.path.exists(raw):
        im = Image.open(raw).convert('RGB').resize(clay.size, Image.LANCZOS)
        fit(clay, im, kind).save(f'{D}/sky_{kind}_paint.png')
        print('OK', kind)
