"""그림과 뼈대의 윤곽 어긋남을 구역별로 잰다 (상호상관). 가로 1600 기준 px"""
import sys, os
import numpy as np
from PIL import Image, ImageFilter
D = os.path.dirname(os.path.abspath(__file__)); name = sys.argv[1]
im = Image.open(f'{D}/{name}.png').convert('RGB'); print(name, im.size, round(im.width / im.height, 3))
W, H = 1600, 686
def edges(i):
    a = np.asarray(i.convert('L').filter(ImageFilter.GaussianBlur(2)), float); gy, gx = np.gradient(a); e = np.hypot(gx, gy); return np.minimum(e, 12)
cl = Image.open(f'{D}/clay.png').convert('RGB').resize((W, H)); pt = im.resize((W, H), Image.LANCZOS)
A, B = edges(cl), edges(pt); n, m = 8, 4; out = []
for j in range(m):
    row = []
    for i in range(n):
        s = np.s_[j * H // m:(j + 1) * H // m, i * W // n:(i + 1) * W // n]; a, b = A[s], B[s]; a = a - a.mean(); b = b - b.mean()
        c = np.fft.ifft2(np.fft.fft2(b) * np.conj(np.fft.fft2(a))).real / (a.std() * b.std() * a.size); R = 24
        best = max(((c[dy, dx], dx, dy) for dy in range(-R, R + 1) for dx in range(-R, R + 1))); row.append((best[1], best[2], round(float(best[0]), 2))); out.append(best)
    print(row)
good = [o for o in out if o[0] > .2]; print('구역', len(good), '/', len(out), '평균 어긋남', round(float(np.mean([np.hypot(o[1], o[2]) for o in good])), 1) if good else None)
ov = np.asarray(pt).copy(); ov[A > 9] = (255, 0, 80); Image.fromarray(ov).save(f'{D}/{name}_ov.png')
