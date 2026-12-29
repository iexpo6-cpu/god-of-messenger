"""학교 그림: 뼈대를 밑그림으로 한 장씩 칠한다 (제미나이 웹).
사용: python paint_school.py <뼈대 폴더> <웹 작업 폴더> <문화권>...
그릴 것이 남으면 <웹 작업 폴더>/jobs_tin_school.json 에 적고 코드 3으로 끝난다. 웹 작업자가 그린 뒤 다시 실행한다.
결과: <뼈대 폴더>/paint/<이름>.png (이름 = europe_plaza, europe_campus_high, classroom_arcane …)"""
import json, os, sys, time
import numpy as np
from PIL import Image, ImageFilter, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
D, WEBDIR = sys.argv[1:3]
CULTURES = sys.argv[3:]
os.makedirs(D + '/paint', exist_ok=True)


def say(m):
    print(time.strftime('%H:%M:%S'), m, flush=True)


# 뼈대에 맞춰 어긋남을 되돌리는 함수와 별 지우기는 신전 칠하기와 같은 것을 쓴다
_tin = open(HERE + '/paint_tin.py', encoding='utf-8').read()
exec(_tin[_tin.index('def edges(im):'):_tin.index('# 마계 영지 안')])
exec(_tin[_tin.index('def unstar(im):'):_tin.index('def master_prompt():')])

CULTURE = dict(europe='중세 유럽', southern_europe='남유럽', northern_europe='북유럽', east_asia='동아시아', south_asia='남아시아', arid='중동 사막',
               africa='아프리카', americas='아메리카', sylvanar='숲의 엘프', feraldia='수인족', abyssalon='마계')
LEVEL = dict(elementary='초급 학교 (아담하고 밝고 따뜻한 분위기)', middle='중급 학교 (단정하고 격식 있는 분위기)', high='고급 학교 (웅장하고 권위 있는 분위기)')
ROOM = dict(
    hall='강의실이 모인 학교 건물 안: 위쪽 세 방(왼쪽 연금 실습실, 가운데 교실, 오른쪽 온실), 가운데 복도, 아래 양옆 휴게실과 교실, 가운데 현관',
    martial='무예 강의실: 가운데 대련장, 창 걸이, 허수아비 목인, 무기 진열대, 통',
    arcane='비전 마법 강의실: 가운데 마법진, 벽난로, 가마솥, 책장, 실험 책상, 푸른 빛',
    divine='신성 강의실: 제단과 태양 문장, 돌기둥, 가운데 붉은 길, 책상과 긴 의자, 촛대')


def items():
    out = []
    for c in CULTURES:
        if c == 'rooms':
            out += [(f'classroom_{r}', f'classroom_{r}', f'public/maps/school/in_classroom_{r}.webp', ROOM[r], True) for r in ROOM]
            continue
        out.append((f'{c}_plaza', 'plaza', f'public/maps/school/{c}_plaza.webp', f'{CULTURE[c]} 양식의 학교들이 모인 광장', False))
        out += [(f'{c}_campus_{lv}', 'campus', f'public/maps/school/{c}_campus_{lv}.webp', f'{CULTURE[c]} 양식의 {LEVEL[lv]} 교정', False) for lv in LEVEL]
    return out


jobs = []


def ask(key, prompt, files, raw):
    if os.path.exists(raw):
        return Image.open(raw).convert('RGB')
    jobs.append(dict(id=key, files=[os.path.abspath(f) for f in files], prompt=prompt, ratio=1.778, out=os.path.abspath(raw)))
    return None


def paint(name, clay_name, ref, theme, indoor):
    out = f'{D}/paint/{name}.png'
    if os.path.exists(out):
        return
    clay = Image.open(f'{D}/sky_{clay_name}.png').convert('RGB')
    OW, OH = clay.size
    PW = round(OH * 16 / 9)
    PX = (PW - OW) // 2
    master = f'{D}/paint/{name}_master.png'
    if not os.path.exists(master):
        pad, style = f'{D}/paint/{name}_pad.png', f'{D}/paint/{name}_style.png'
        Image.fromarray(np.pad(np.asarray(clay), ((0, 0), (PX, PW - OW - PX), (0, 0)), mode='reflect')).resize((2000, 1125), Image.LANCZOS).save(pad)
        Image.open(ref).convert('RGB').save(style)
        prompt = ('첨부한 첫 번째 그림은 게임 지도의 3D 배치 뼈대입니다. 이 뼈대를 밑그림으로 삼아 고급스러운 게임 배경 그림으로 완성해 주세요. 주제: ' + theme + '.\n'
                  + ('- 실내입니다. 벽·바닥·문·가구·진열대·장식의 위치, 크기, 윤곽을 그대로 지키고 새 가구를 더하지 않습니다.\n' if indoor else
                     '- 모든 건물·길·광장·분수·나무·가로등·긴 의자·담장·정문의 위치, 크기, 윤곽을 그대로 지키고 새 건물을 더하지 않습니다.\n'
                     '- 건물은 뼈대의 자리와 크기를 지키되 지붕·벽·창의 모양은 주제의 문화권 양식으로 정교하게 그립니다.\n')
                  + '- 시점은 뼈대와 똑같이 위에서 비스듬히 내려다보는 게임 지도 시점입니다. 빈 바닥은 자연스러운 바닥 무늬와 작은 풀·돌로만 채웁니다.\n'
                  '- 두 번째 그림은 같은 곳의 지금 그림입니다. 색감·재질·문화 양식과 채색 방식만 따르고 배치는 가져오지 않습니다.\n'
                  '- 사람·동물·글자·테두리·워터마크는 넣지 않습니다. 첫 번째 그림과 같은 구도의 가로 16:9 이미지 한 장으로 만들어 주세요.')
        im = ask(f'sch_{name}_m', prompt, [pad, style], f'{D}/paint/{name}_master_raw.png')
        if im is None:
            return
        fit(clay, unstar(im).resize((PW, OH), Image.LANCZOS).crop((PX, 0, PX + OW, OH)), name + ' master').save(master)
    Image.open(master).convert('RGB').save(out)  # 조각으로 나눠 다시 그리지 않고 한 장을 그대로 쓴다
    say(f'OK {name}')


for it in items():
    paint(*it)
left = [it[0] for it in items() if not os.path.exists(f'{D}/paint/{it[0]}.png')]
json.dump(jobs, open(f'{WEBDIR}/jobs_tin_school.json', 'w', encoding='utf-8'), ensure_ascii=False)
say(f'jobs {len(jobs)} left {len(left)}')
raise SystemExit(3 if left else 0)
