"""학교 그림: 뼈대를 밑그림으로 전체 한 장을 칠한 뒤 4조각을 선명하게 다시 그려 잇는다 (제미나이 웹).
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
    m = Image.open(master).convert('RGB')
    if indoor:  # 강의실은 나눠 다시 그리지 않고 한 장을 그대로 쓴다
        m.save(out)
        say(f'OK {name} single')
        return
    TH = max(round(OH * .56), round(OW * .56 * 9 / 16)) // 9 * 9
    TW = TH * 16 // 9
    XS, YS = [0, OW - TW], [0, OH - TH]
    N = [(i, j) for j in (0, 1) for i in (0, 1)]
    for i, j in N:
        tile = f'{D}/paint/{name}_{i}{j}.png'
        if os.path.exists(tile):
            continue
        box = (XS[i], YS[j], XS[i] + TW, YS[j] + TH)
        r, c = f'{D}/paint/{name}_{i}{j}_draft.png', f'{D}/paint/{name}_{i}{j}_clay.png'
        m.crop(box).save(r)
        clay.crop(box).save(c)
        prompt = ('첨부 그림 두 장은 큰 게임 지도의 같은 조각입니다. 첫 번째는 완성 밑그림(해상도가 낮음), 두 번째는 3D 배치 뼈대입니다.\n'
                  f'첫 번째 그림을 같은 구도·같은 색·같은 사물로, 선명하고 정교하게 다시 그려 주세요. 주제: {theme}.\n'
                  '- 모든 물체의 위치·크기·윤곽을 한 치도 옮기지 않습니다. 확대·축소·자르기를 하지 않고, 가장자리에서 잘린 물체는 잘린 그대로 둡니다.\n'
                  '- 새 건물·가구·인물·동물·글자·테두리·워터마크를 더하지 않습니다. 첫 번째 그림과 같은 가로 16:9 이미지 한 장으로 만들어 주세요.')
        im = ask(f'sch_{name}_{i}{j}', prompt, [r, c], f'{D}/paint/{name}_{i}{j}_raw.png')
        if im is not None:
            fit(m.crop(box), unstar(im).resize((TW, TH), Image.LANCZOS), f'{name} {i}{j}').save(tile)
    if not all(os.path.exists(f'{D}/paint/{name}_{i}{j}.png') for i, j in N):
        return
    tiles = {(i, j): np.asarray(Image.open(f'{D}/paint/{name}_{i}{j}.png').convert('RGB'), float) for i, j in N}
    ox, oy = TW - XS[1], TH - YS[1]
    # 조각 사이 밝기 맞추기 (겹친 곳 평균이 같아지게)
    eq, rhs = [[1] * 4], [np.zeros(3)]
    for n, (i, j) in enumerate(N):
        for b, ax in (((i + 1, j), 0), ((i, j + 1), 1)):
            if b not in tiles:
                continue
            p, q = (tiles[i, j][:, TW - ox:], tiles[b][:, :ox]) if ax == 0 else (tiles[i, j][TH - oy:], tiles[b][:oy])
            row = [0] * 4
            row[n], row[N.index(b)] = 1, -1
            eq.append(row)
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
    for n, (i, j) in enumerate(N):
        w = ramp(TH, oy if j else 0, 0 if j else oy)[:, None] * ramp(TW, ox if i else 0, 0 if i else ox)[None]
        w = np.maximum(w, 1e-6)[..., None]
        acc[YS[j]:YS[j] + TH, XS[i]:XS[i] + TW] += tiles[i, j] * g[n] * w
        wt[YS[j]:YS[j] + TH, XS[i]:XS[i] + TW] += w
    Image.fromarray(np.clip(acc / wt, 0, 255).astype('uint8')).save(out)
    say(f'OK {name} joined')


for it in items():
    paint(*it)
left = [it[0] for it in items() if not os.path.exists(f'{D}/paint/{it[0]}.png')]
json.dump(jobs, open(f'{WEBDIR}/jobs_tin_school.json', 'w', encoding='utf-8'), ensure_ascii=False)
say(f'jobs {len(jobs)} left {len(left)}')
raise SystemExit(3 if left else 0)
