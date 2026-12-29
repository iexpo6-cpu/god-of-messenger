"""배포 폴더(dist)의 용량을 화질 손실 없이 줄인다. 원본(src/public)은 건드리지 않는다.

1. 게임 코드(dist의 js) 어디에도 이름이 없는 그림 폴더는 배포본에서 뺀다. 코드에 연결되면 자동으로 다시 들어간다.
2. PNG는 무손실 WebP로 다시 담는다. 코드의 경로를 바꾸지 않으려고 파일 이름은 .png 그대로 둔다
   (브라우저는 확장자가 아니라 내용을 보고 그림을 읽는다). 픽셀이 똑같은지 확인하고, 더 작아질 때만 바꾼다.

사용: python scripts/optimize_deploy_images.py <dist 폴더> [캐시 폴더]
"""
import glob
import hashlib
import io
import os
import shutil
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from functools import partial

from PIL import Image

# (코드에서 찾을 글자, 배포본에서 뺄 폴더)
OPTIONAL_DIRS = [
    ('boss_motion', 'assets/visuals/boss_motion'),
    ('mythic_motion', 'assets/visuals/mythic_motion'),
    ('assets/props/srpg', 'assets/props/srpg'),
]


def drop_unused(dist):
    code = ''
    for path in glob.glob(os.path.join(dist, '**', '*.js'), recursive=True):
        with open(path, encoding='utf-8', errors='ignore') as fh:
            code += fh.read()
    if not code:
        print('  js 파일이 없어 폴더 제외는 건너뜁니다')
        return
    for needle, folder in OPTIONAL_DIRS:
        target = os.path.join(dist, folder)
        if needle not in code and os.path.isdir(target):
            size = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(target) for f in fs)
            shutil.rmtree(target)
            print(f'  제외: {folder} ({size / 1e6:.0f}MB, 코드에서 쓰지 않음)')


def recompress(cache, path):
    """줄어든 바이트 수를 돌려준다"""
    with open(path, 'rb') as fh:
        data = fh.read()
    if data[:8] != b'\x89PNG\r\n\x1a\n':
        return 0
    cached = os.path.join(cache, hashlib.md5(data).hexdigest()) if cache else None
    if cached and os.path.exists(cached):
        with open(cached, 'rb') as fh:
            out = fh.read()
    else:
        img = Image.open(io.BytesIO(data))
        # 움직이는 PNG와 16비트 그림은 WebP로 옮기면 내용이 달라지므로 그대로 둔다
        if getattr(img, 'is_animated', False) or img.mode not in ('1', 'L', 'LA', 'P', 'RGB', 'RGBA'):
            return 0
        rgba = img.convert('RGBA')
        buf = io.BytesIO()
        rgba.save(buf, 'WEBP', lossless=True, exact=True, method=4, icc_profile=img.info.get('icc_profile'))
        out = buf.getvalue()
        if Image.open(io.BytesIO(out)).convert('RGBA').tobytes() != rgba.tobytes():
            return 0
        if cached:
            with open(cached, 'wb') as fh:
                fh.write(out)
    if len(out) >= len(data):
        return 0
    replace_file(path, out)
    return len(data) - len(out)


def replace_file(path, out):
    """임시 파일에 다 쓴 뒤 바꿔 넣는다. 윈도우에서 백신 등이 잠깐 잡고 있으면 다시 시도하고, 실패해도 원본은 그대로다"""
    tmp = path + '.tmp'
    try:
        for attempt in range(5):
            try:
                with open(tmp, 'wb') as fh:
                    fh.write(out)
                os.replace(tmp, path)
                return
            except OSError:
                if attempt == 4:
                    raise
                time.sleep(0.5 * (attempt + 1))
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)


def try_recompress(cache, path):
    """(줄어든 바이트, 실패 내용). 한 파일이 실패해도 나머지는 계속 압축한다"""
    try:
        return recompress(cache, path), None
    except OSError as err:
        return 0, f'{path}: {err}'


def main():
    dist = sys.argv[1]
    cache = sys.argv[2] if len(sys.argv) > 2 else None
    if cache:
        os.makedirs(cache, exist_ok=True)
    drop_unused(dist)
    files = glob.glob(os.path.join(glob.escape(dist), '**', '*.png'), recursive=True)
    with ProcessPoolExecutor() as pool:
        results = list(pool.map(partial(try_recompress, cache), files, chunksize=16))
    saved = sum(n for n, _ in results)
    failed = [err for _, err in results if err]
    print(f'  PNG {len(files)}개 무손실 압축: {saved / 1e6:.0f}MB 절약')
    if failed:
        print(f'  압축하지 못해 원본 그대로 둔 파일 {len(failed)}개:')
        for err in failed[:10]:
            print(f'    {err}')


if __name__ == '__main__':
    main()
