import numpy as np
from PIL import Image

P = 0.62  # 별 모양 오목 정도 (|x|^P+|y|^P<=R^P)


def star_mask(R, size, cx, cy, soft=1.0):
    """size x size 배열에 중심 (cx,cy) 반지름 R 별 마스크(0~1) 생성."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    dx = np.abs(xx - cx) / R
    dy = np.abs(yy - cy) / R
    v = dx ** P + dy ** P  # 1이면 경계
    # 경계 근처 부드럽게
    edge = soft / R
    m = np.clip((1.0 - v) / (edge * 2.0) + 0.5, 0, 1)
    return m


def box_blur(a, k):
    # 간단한 박스 블러 (누적합)
    k = int(k) | 1
    pad = k // 2
    ap = np.pad(a, ((pad, pad), (pad, pad)), mode='edge')
    c = np.cumsum(np.cumsum(ap, 0), 1)
    c = np.pad(c, ((1, 0), (1, 0)))
    s = c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]
    return s / (k * k)


def lum(arr):
    return (0.299 * arr[..., 0] + 0.587 * arr[..., 1] + 0.114 * arr[..., 2]).astype(np.float32)


def corr_fft(img, tmpl):
    """img 와 tmpl 의 상호상관 (같은 크기 map, 템플릿은 좌상단 정렬)."""
    H, W = img.shape
    h, w = tmpl.shape
    fh, fw = H + h, W + w
    A = np.fft.rfft2(img, (fh, fw))
    B = np.fft.rfft2(tmpl[::-1, ::-1], (fh, fw))
    r = np.fft.irfft2(A * B, (fh, fw))
    return r[h - 1:H, w - 1:W]  # valid


def detect(arr, region_frac=0.34, radii=None):
    """우하단 영역에서 별 워터마크를 찾는다. (score, cx, cy, R) 반환 (좌표는 전체 이미지 기준)."""
    H, W = arr.shape[:2]
    rw, rh = int(W * region_frac), int(H * region_frac)
    x0, y0 = W - rw, H - rh
    L = lum(arr[y0:, x0:])
    # 고주파(배경 제거)
    hp = L - box_blur(L, 41)
    best = (-1e9, 0, 0, 0)
    if radii is None:
        radii = [14, 18, 22, 27, 33, 40, 48]
    for R in radii:
        size = int(R * 2 * 1.9) | 1
        c = size // 2
        inner = star_mask(R, size, c, c, soft=1.0)
        outer = star_mask(R * 1.7, size, c, c, soft=1.0)  # 링 바깥
        ring = np.clip(outer - star_mask(R * 1.15, size, c, c, soft=1.0), 0, 1)
        t = inner / max(inner.sum(), 1e-6) - ring / max(ring.sum(), 1e-6)
        if size > min(L.shape):
            continue
        sc = corr_fft(hp, t.astype(np.float32))
        iy, ix = np.unravel_index(np.argmax(sc), sc.shape)
        v = sc[iy, ix]
        if v > best[0]:
            best = (float(v), int(ix + c + x0), int(iy + c + y0), R)
    return best
