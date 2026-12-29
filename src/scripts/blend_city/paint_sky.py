"""신계 신전을 Gemini API로 한 장씩 칠한다 (유료, 2K 한 장에 약 0.1달러).
사용: python paint_sky.py <작업 폴더> <원본 그림 폴더> <화풍 견본 그림> <신전...>
<작업 폴더>/sky_<신전>_sky/clay.png → <작업 폴더>/paint/sky_<신전>.png (2220x952). 이미 있으면 건너뛴다.
키는 환경 변수 GEMINI_API_KEY 에서만 읽고 화면·파일에 남기지 않는다."""
import base64, glob, io, json, os, sys, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

W, ART, STYLE_REF = sys.argv[1], sys.argv[2], sys.argv[3]
URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image:generateContent'
KEY = os.environ['GEMINI_API_KEY']

# 신전: (설명, 수호 신수 원본, 신의 사자 원본)
T = {
    'sun': ('태양의 신전: 붉은 기와와 황금, 타오르는 불꽃, 거대한 태양, 노을빛 하늘', '썬 레드 블레이즈 드래곤', '엘클'),
    'light': ('광휘의 성소: 순백 대리석과 연금색, 눈부신 빛줄기, 흰 깃털 날개, 맑은 하늘', '화이트 엔젤 페가수스', '줄리엣'),
    'flora': ('초화의 성초: 세계수, 꽃과 덩굴로 덮인 지붕, 초록과 분홍, 이끼 낀 돌', '그래스 그린 베히모스', '태스크 슈카인'),
    'flame': ('화염의 성화: 검붉은 화산암, 용암이 흐르는 바닥 선, 곳곳의 성화, 어두운 붉은 하늘', '레드 플레임 라이온', '라 페르난데스'),
    'ocean': ('해수의 성수전: 푸른 조개 지붕, 물결 장식, 흐르는 물과 폭포, 청록빛', '오션 블루 레비아탄', '오션 레이크'),
    'thunder': ('전격의 성전: 남색 지붕과 황금 피뢰침, 번개, 먹구름 하늘', '라이트닝 썬더 울프', '권율'),
    'moon': ('월광의 성: 보랏빛 밤하늘, 거대한 달, 초승달 장식, 은빛 석재', '블랙 다크 문 드래곤', '최원한'),
    'wind': ('질풍의 질풍전: 회청색 석재, 소용돌이 지붕, 회오리바람, 흐린 폭풍 하늘', '그레이 허리케이너크스', '블랙 스톰'),
    'ice': ('빙결의 빙궁: 얼음 수정 지붕, 눈, 고드름, 하늘빛과 흰색', '아이스 블리자드 베어', '이케 블리자더'),
    'steel': ('강철의 강성: 강철판 성채, 톱니바퀴, 황동 장식, 푸른 동력 빛', '메탈 스틸 골렘', '퍼스트 스틸스'),
    'earth': ('지령의 궁궐: 황토색 사암 계단식 지붕, 초록 수정, 떠다니는 바위', '지령 현무', '원지원'),
    'abyss': ('암연의 심연: 검보라 석재, 뾰족 첨탑, 보랏빛 불꽃, 칠흑 하늘', '블랙 다크 케르베로스', '네오 다크 볼튼'),
    'void': ('무의 궁궐: 먹빛 기와와 흰 벽, 태극 문양, 수묵화 같은 안개', '무극의 환영', '홍길동'),
    'abode': ('신의 거처: 절대신 엘라의 가장 광활한 신전. 순백 대리석과 황금, 끝없이 이어지는 대회랑, 거대한 천사 날개 조각, 후광, 하늘색 둥근 지붕. 뒤편 하늘은 밋밋한 단색이 아니라 황금빛 뭉게구름 바다와 동상 뒤에서 사방으로 퍼지는 빛줄기', None, '절대신 엘라'),
}


def find(folder, name):
    key = name.replace(' ', '')
    c = [p for p in glob.glob(f'{ART}/{folder}/*') if os.path.basename(p).replace(' ', '').startswith(key)]
    if not c:
        raise FileNotFoundError(f'{folder}/{name}')
    return sorted(c, key=len)[0]


def part(path, size):
    im = Image.open(path).convert('RGB')
    im.thumbnail((size, size), Image.LANCZOS)
    b = io.BytesIO()
    im.save(b, 'JPEG', quality=92)
    return {'inline_data': {'mime_type': 'image/jpeg', 'data': base64.b64encode(b.getvalue()).decode()}}


def say(msg):
    line = time.strftime('%H:%M:%S') + ' sky ' + msg
    print(line, flush=True)
    with open(W + '/paint.log', 'a', encoding='utf-8') as f:
        f.write(line + '\n')


def paint(t):
    out = f'{W}/paint/sky_{t}.png'
    if os.path.exists(out):
        return
    desc, beast, hero = T[t]
    parts = [{'text': (
        '첨부한 첫 번째 그림은 게임 지도의 3D 배치 뼈대입니다. 하늘에 떠 있는 신의 사자의 신전 섬입니다.\n'
        f'이 뼈대를 밑그림으로 삼아 고급스러운 게임 배경 그림으로 완성해 주세요. 주제: {desc}.\n'
        '규칙:\n'
        '- 구도와 모든 건물·길·광장·난간·동상·장식의 위치, 크기, 윤곽을 그대로 지킵니다. 옮기거나 확대하거나 자르지 않습니다. 새 건물을 더하지 않습니다.\n'
        '- 단순한 도형은 정교한 신전 건축(기둥머리, 부조, 처마 장식, 조각상, 빛)으로 바꿉니다. 주변 건물도 화려하게 그립니다.\n'
        '- 섬 바깥은 구름바다와 하늘이며, 땅·산·숲을 그리지 않습니다. 섬이 하늘에 둥둥 떠 있는 느낌이 나게 합니다.\n'
        + ('- 대신전 위의 큰 조형은 절대신 엘라의 거대한 황금 동상 하나뿐입니다(세 번째 그림이 아니라 두 번째 그림의 모습). 다른 인물상이나 짐승은 그리지 않습니다. 광장 가운데는 빛의 샘입니다.\n' if beast is None else
           '- 대신전 위의 큰 조형은 두 번째 그림의 수호 신수를 본뜬 조각상입니다. 광장 가운데 동상은 세 번째 그림의 신의 사자 모습(머리, 갑옷·옷, 무기, 색)을 따릅니다.\n')
        + '- 마지막에 첨부한 그림은 화풍 견본입니다. 채색 방식과 선의 느낌만 따르고, 그 안의 건물과 색·배치는 가져오지 않습니다.\n'
        '- 살아 있는 사람·글자·테두리·워터마크는 넣지 않습니다.')}, part(f'{W}/sky_{t}_sky/clay.png', 2220)]
    if beast:
        parts.append(part(find('일반보스', beast), 768))
    parts.append(part(find('신화보스', hero), 768))
    parts.append(part(STYLE_REF, 1024))
    body = {'contents': [{'parts': parts}], 'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': {'aspectRatio': '21:9', 'imageSize': '2K'}}}
    for _ in range(3):
        try:
            req = urllib.request.Request(URL, data=json.dumps(body).encode(), headers={'Content-Type': 'application/json', 'x-goog-api-key': KEY})
            res = json.load(urllib.request.urlopen(req, timeout=420))
            for c in res.get('candidates', []):
                for p in c.get('content', {}).get('parts', []):
                    d = p.get('inlineData') or p.get('inline_data')
                    if d:
                        im = Image.open(io.BytesIO(base64.b64decode(d['data']))).convert('RGB')
                        say(f'OK {t} {im.size}')
                        im.resize((2220, 952), Image.LANCZOS).save(out)
                        return
            say(f'no image {t}: {json.dumps(res, ensure_ascii=False)[:200]}')
        except urllib.error.HTTPError as e:
            msg = e.read().decode('utf-8', 'replace')[:300].replace('\n', ' ')
            say(f'http {e.code} {t}: {msg}')
            if e.code in (400, 401, 403) or 'depleted' in msg or 'billing' in msg.lower():
                return
            time.sleep(60 if e.code == 429 else 20)
        except Exception as e:  # 시간 초과·끊김
            say(f'error {t}: {str(e)[:160]}')
            time.sleep(20)
    say('FAIL ' + t)


os.makedirs(W + '/paint', exist_ok=True)
with ThreadPoolExecutor(3) as ex:
    list(ex.map(paint, sys.argv[4:]))
