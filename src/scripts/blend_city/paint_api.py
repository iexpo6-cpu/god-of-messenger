"""Gemini API 로 도시 그림을 칠한다 (유료). 사용: python paint_api.py <작업 폴더> [장수]
작업은 <작업 폴더>/jobs_api.json. 키는 환경 변수 GEMINI_API_KEY 에서만 읽고 화면·파일에 남기지 않는다."""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from PIL import Image

W = sys.argv[1]
LIMIT = int(sys.argv[2]) if len(sys.argv) > 2 else 10 ** 6
MODEL = 'gemini-3.1-flash-image'
URL = f'https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent'
KEY = os.environ['GEMINI_API_KEY']
NOTE = '\n뼈대의 위쪽 숲 너머(하늘·먼 배경)에는 건물이나 지붕을 새로 그리지 않습니다. 나무·바위·땅·하늘만 그립니다.'


def say(msg):
    line = time.strftime('%H:%M:%S') + ' api ' + msg
    print(line, flush=True)
    with open(W + '/paint.log', 'a', encoding='utf-8') as f:
        f.write(line + '\n')


def part(path):
    with open(path, 'rb') as f:
        return {'inline_data': {'mime_type': 'image/png', 'data': base64.b64encode(f.read()).decode()}}


def paint(job):
    body = {'contents': [{'parts': [{'text': job['prompt'] + NOTE}, part(job['clay']), part(job['ref'])]}],
            'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': {'aspectRatio': '3:2', 'imageSize': '1K'}}}
    req = urllib.request.Request(URL, data=json.dumps(body).encode(), headers={'Content-Type': 'application/json', 'x-goog-api-key': KEY})
    res = json.load(urllib.request.urlopen(req, timeout=300))
    for c in res.get('candidates', []):
        for p in c.get('content', {}).get('parts', []):
            data = p.get('inlineData') or p.get('inline_data')
            if data:
                Image.open(io.BytesIO(base64.b64decode(data['data']))).convert('RGB').save(job['out'])
                return None
    return json.dumps(res, ensure_ascii=False)[:200]


jobs = json.load(open(W + '/jobs_api.json', encoding='utf-8'))
made = fails = 0
for job in jobs:
    if made >= LIMIT or fails >= 8 or os.path.exists(W + '/STOP_API'):
        break
    if os.path.exists(job['out']):
        continue
    for attempt in range(4):
        try:
            why = paint(job)
            if why is None:
                made += 1; fails = 0
                say('OK ' + job['id'])
                break
            fails += 1
            say(f"no image {job['id']}: {why}")
        except urllib.error.HTTPError as e:
            msg = e.read().decode('utf-8', 'replace')[:300].replace('\n', ' ')
            say(f"http {e.code} {job['id']}: {msg}")
            if e.code in (400, 401, 403) or 'depleted' in msg or 'billing' in msg.lower():
                open(W + '/STOP_API', 'w').write(str(e.code))
                sys.exit(1)
            fails += 1
            time.sleep(60 if e.code == 429 else 20)
        except Exception as e:  # 시간 초과·끊김
            fails += 1
            say(f"error {job['id']}: {str(e)[:160]}")
            time.sleep(20)
say(f'END made {made}')
