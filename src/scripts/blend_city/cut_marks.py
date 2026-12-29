"""이름표 마크 시트(4x4, 마젠타 배경)를 잘라 public/assets/visuals/marks/<코드>.webp 로 저장하고
services/markList.ts 를 다시 쓴다. 사용: python cut_marks.py <시트 폴더> <src>"""
import json
import os
import sys
import numpy as np
from PIL import Image

W, R = sys.argv[1], sys.argv[2]
out = f'{R}/public/assets/visuals/marks'
os.makedirs(out, exist_ok=True)
done, bad, tiles = [], [], []
for n, sheet in enumerate(json.load(open(f'{W}/sheets.json', encoding='utf-8'))):
    path = f'{W}/sheet_{n}.png'
    if not os.path.exists(path):
        bad.append(f'sheet {n} missing')
        continue
    a = np.asarray(Image.open(path).convert('RGB')).astype(float)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    # 마젠타 = 빨강·파랑이 높고 초록이 낮다. 가장자리는 부분 투명 + 분홍 기 빼기
    m = np.minimum(r, b) - g
    alpha = np.clip((170 - m) / 110, 0, 1)
    spill = np.clip(np.minimum(r, b) - g - 20, 0, None) * (alpha < .98)
    rgb = np.dstack([r - spill, g, b - spill]).clip(0, 255)
    im = Image.fromarray(np.dstack([rgb, alpha * 255]).astype('uint8'), 'RGBA')
    cw, ch = im.width / 4, im.height / 4
    for i, (emoji, name) in enumerate(sheet):
        x, y = i % 4, i // 4
        cell = im.crop((round(x * cw), round(y * ch), round((x + 1) * cw), round((y + 1) * ch)))
        box = cell.getchannel('A').point(lambda v: 255 if v > 90 else 0).getbbox()
        if not box:
            bad.append(f'{n}:{i} {name} empty')
            continue
        part = cell.crop(box)
        side = max(part.size)
        sq = Image.new('RGBA', (side, side))
        sq.paste(part, ((side - part.width) // 2, (side - part.height) // 2))
        code = f'{ord(emoji[0]):x}'
        if i == 15 and code in done:
            continue  # 마지막 칸(별 표시)으로는 앞서 만든 것을 덮지 않는다
        sq = sq.resize((72, 72), Image.LANCZOS)
        sq.save(f'{out}/{code}.webp', quality=92, method=6)
        if code not in done:
            done.append(code)
        tiles.append(sq)
with open(f'{R}/services/markList.ts', 'w', encoding='utf-8', newline='\n') as f:
    f.write('// scripts/blend_city/cut_marks.py 가 만든다 (이름표 마크 그림이 있는 글자 코드)\n')
    f.write('export const MARK_CODES: string[] = ' + json.dumps(done) + ';\n')
view = Image.new('RGBA', (16 * 80, (len(tiles) + 15) // 16 * 80), (15, 23, 42, 255))
for i, t in enumerate(tiles):
    view.alpha_composite(t, (i % 16 * 80 + 4, i // 16 * 80 + 4))
view.save(f'{W}/view.png')
print('saved', len(done), 'bad', bad)
