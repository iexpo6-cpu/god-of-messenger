"""칠한 신계 성문 3종을 게임에 넣는다: 그림(webp)과, 뼈대 좌표에서 바로 만든 가림 마스크·밑단 깊이 지도.
사용: python sky_gate_install.py <칠한 그림 폴더>   (src 에서 실행, 블렌더 불필요)"""
import math
import os
import sys
import types
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
D = sys.argv[1]
OUT = 'public/maps/city_gate'

# sky_gate.py 의 도형 함수만 가져온다 (블렌더 모듈은 빈 것으로 대신)
for name in ('bpy', 'mathutils'):
    sys.modules[name] = types.ModuleType(name)
sys.modules['mathutils'].Vector = tuple
sys.argv = ['x', '--', D]
src = open(HERE + '/sky_gate.py', encoding='utf-8').read()
ns = {}
exec(src[:src.index('def render(name, build):')], ns)

for kind in ('yang', 'yin', 'abode'):
    ns['FACES'], ns['P'] = [], ns['PALETTE'][kind]
    ns[kind]()
    W, H = ns['W'], ns['H']
    depth = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    g = ImageDraw.Draw(depth)
    # 뒤에 있는 것부터 그린다. 바닥·계단처럼 낮은 것은 가리지 않는다
    faces = [pts for pts, _ in ns['FACES'] if max(z for _, _, z in pts) > 40 and min(z for _, _, z in pts) >= 0]
    for pts in sorted(faces, key=lambda p: sum(gy + z for _, gy, z in p) / len(p)):
        base = int(max(gy for _, gy, _ in pts))
        g.polygon([(u, gy - z) for u, gy, z in pts], fill=(base >> 8, base & 255, 0, 255))
    name = f'gate_shingye_{kind}'
    Image.open(f'{D}/sky_{kind}_paint.png').convert('RGB').save(f'{OUT}/{name}.webp', quality=90, method=6)
    depth.save(f'{OUT}/occ/{name}_depth.png', optimize=True)
    a = np.asarray(depth)[..., 3]
    mask = np.dstack([np.full((H, W, 3), 255, 'uint8'), a])
    Image.fromarray(mask, 'RGBA').save(f'{OUT}/occ/{name}.png', optimize=True)
    print('installed', name, round(float((a > 0).mean()), 3))
