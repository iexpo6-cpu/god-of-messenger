import sys, os, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import wmlib

HALF = 48
HP = int(os.environ.get('WM_HP','0'))
WIDTHS = [36, 40, 44, 48, 53, 58, 64, 70]  # 별 폭(px, 원본 해상도)


def load_template():
    al = np.load(os.path.join(HERE, 'alpha.npy')).astype(np.float32)
    yy, xx = np.mgrid[-HALF:HALF + 1, -HALF:HALF + 1].astype(np.float32)
    rr = np.hypot(xx, yy)
    t = al * (rr < 29)
    # 별 안쪽 값이 거의 일정하므로 모양만 쓰고 값은 중앙값으로 정리
    shape = (t > 0.15).astype(np.float32)
    # 가장자리는 부드럽게
    soft = np.clip((t - 0.05) / 0.2, 0, 1)
    soft = np.minimum(soft, 1.0)
    inside = t[(t > 0.2) & (rr < 18)]
    a0 = float(np.median(inside)) if inside.size else 0.35
    T = soft * a0
    return T[HALF - 30:HALF + 31, HALF - 30:HALF + 31], a0


T_FULL, A0 = load_template()
SHAPE_W = 47.0  # 학습 이미지에서 별 폭


def resized_template(width):
    s = width / SHAPE_W
    n = int(round(T_FULL.shape[0] * s)) | 1
    im = Image.fromarray(T_FULL).resize((n, n), Image.BILINEAR)
    return np.asarray(im).astype(np.float32)


def ncc_maps(img3, T):
    """img3: HxWx3 float. 반환: 채널 평균 NCC 맵 (T 크기만큼 보정된 위치 = 중심)."""
    h, w = T.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    c = (h - 1) / 2.0
    disc = (np.hypot(xx - c, yy - c) <= c).astype(np.float32)
    n = disc.sum()
    T0 = (T - (T * disc).sum() / n) * disc
    den_t = np.sqrt((T0 ** 2).sum())
    out = None
    bsum = None
    for ch in range(3):
        I = img3[..., ch]
        num = wmlib.corr_fft(I, T0)
        s1 = wmlib.corr_fft(I, disc)
        s2 = wmlib.corr_fft(I * I, disc)
        var = np.maximum(s2 - s1 * s1 / n, 25.0)
        v = num / (den_t * np.sqrt(var))
        beta = num / (den_t * den_t * np.maximum(255.0 - s1 / n, 8.0))
        out = v if out is None else out + v
        bsum = beta if bsum is None else bsum + beta
    ncc = out / 3.0
    beta = bsum / 3.0
    sc = ncc * np.clip(1.0 - np.abs(beta - 1.0) / 0.6, 0.0, 1.0)
    return sc, int(c)


def detect(path, ds=1, maxn=4, thr=0.35):
    im = Image.open(path).convert('RGB')
    W, H = im.size
    if ds > 1:
        im = im.resize((W // ds, H // ds), Image.BOX)
    a = np.asarray(im).astype(np.float32)
    if HP:
        a = np.stack([a[..., k] - wmlib.box_blur(a[..., k], HP) for k in range(3)], -1) + 128.0
    maps = []
    for wd in WIDTHS:
        T = resized_template(wd / ds)
        if HP:
            T = T - wmlib.box_blur(T, max(3, int(HP / ds)) | 1)
            T = T - T.min() + 0.0
        m, c = ncc_maps(a, T)
        maps.append((wd, m, c))
    found = []
    for _ in range(maxn):
        top = (-1e9, None)
        for wd, m, c in maps:
            iy, ix = np.unravel_index(np.argmax(m), m.shape)
            if m[iy, ix] > top[0]:
                top = (float(m[iy, ix]), (wd, int(ix + c), int(iy + c)))
        if top[0] < thr:
            break
        wd, x, y = top[1]
        found.append((round(top[0], 3), x * ds, y * ds, wd))
        for wd2, m, c in maps:
            ya, yb = max(0, y - c - 30), max(0, y - c + 30)
            xa, xb = max(0, x - c - 30), max(0, x - c + 30)
            m[ya:yb, xa:xb] = -1e9
    return W, H, found


if __name__ == '__main__':
    print('A0', A0)
    for p in sys.argv[1:]:
        W, H, f = detect(p, ds=1, thr=0.15)
        print(os.path.basename(p), W, H, f)
