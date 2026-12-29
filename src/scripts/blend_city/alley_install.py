"""alley3d.py 가 만든 color.png, base.png 를 게임에 넣는다. 사용: python alley_install.py <렌더 폴더> <src>"""
import os
import sys
import numpy as np
from PIL import Image

d, r = sys.argv[1], sys.argv[2]
out = f'{r}/public/maps/district/belt'
os.makedirs(out, exist_ok=True)
Image.open(d + '/color.png').save(f'{out}/res_back_alley.webp', quality=90, method=6)
b = np.asarray(Image.open(d + '/base.png').convert('RGBA'))
v = (b[..., 0].astype(int) << 8) | b[..., 1]
v[b[..., 3] < 128] = 0
Image.fromarray(np.dstack([v >> 8, v & 255, np.zeros_like(v), np.full_like(v, 255)]).astype('uint8'), 'RGBA').save(f'{out}/res_back_alley_base.png', optimize=True)
print('installed')