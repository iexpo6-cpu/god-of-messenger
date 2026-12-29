"""뒷골목 소품 시트(4x4, 마젠타 배경)에서 등 1개와 빨래 6개를 잘라 public/assets/visuals/alley/ 에 저장.
사용: python cut_alley.py <시트 png> <src>"""
import os
import sys
import numpy as np
from PIL import Image

sheet, R = sys.argv[1], sys.argv[2]
out = f'{R}/public/assets/visuals/alley'
os.makedirs(out, exist_ok=True)
a = np.asarray(Image.open(sheet).convert('RGB')).astype(float)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
alpha = np.clip((170 - (np.minimum(r, b) - g)) / 110, 0, 1)
spill = np.clip(np.minimum(r, b) - g - 20, 0, None) * (alpha < .98)
im = Image.fromarray(np.dstack([(r - spill).clip(0, 255), g, (b - spill).clip(0, 255), alpha * 255]).astype('uint8'), 'RGBA')
cw, ch = im.width / 4, im.height / 4
# 칸 번호: 0 등, 2~7 빨래
for name, i in [('lantern', 0)] + [(f'cloth{k}', k + 2) for k in range(6)]:
    x, y = i % 4, i // 4
    cell = im.crop((round(x * cw), round(y * ch), round((x + 1) * cw), round((y + 1) * ch)))
    box = cell.getchannel('A').point(lambda v: 255 if v > 90 else 0).getbbox()
    part = cell.crop(box)
    part.thumbnail((96, 96), Image.LANCZOS)
    part.save(f'{out}/{name}.webp', quality=92, method=6)
    print(name, part.size)
