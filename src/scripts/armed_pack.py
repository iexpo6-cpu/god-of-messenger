"""무기 든 인물의 무기별 띠(3456x288)를 인물당 묶음 시트 2장(3456x1728, 6줄)으로 합친다.

그림 서버의 파일 수 한도(20,000개) 때문이다. 줄 순서는 services/armedSprites.ts 의 ARMED_ROWS 와 같아야 한다.
띠가 있으면 기존 시트의 해당 줄을 덮어쓰고 띠를 지운다. 끝에 data/armedSprites.ts 를 다시 쓴다.
새 그림은 '띠 만들기 -> armed_normalize.py -> 이 스크립트' 순서로 만든다.
인자: src 폴더
"""
import io
import os
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from PIL import Image

CW, CH, CELLS = 384, 288, 9
SETS = {'a': ['sword', 'spear', 'axe', 'blunt', 'staff', 'grimoire'],
        'b': ['bow', 'crossbow', 'thrown', 'firearm', 'heavy', 'energy']}
KINDS = {k for v in SETS.values() for k in v}


def pack(job):
    folder, name = job
    have, done = [], []
    for s, kinds in SETS.items():
        path = os.path.join(folder, f'{name}_{s}.webp')
        strips = {k: os.path.join(folder, f'{name}_{k}.webp') for k in kinds}
        new = {k: p for k, p in strips.items() if os.path.exists(p)}
        if os.path.exists(path):
            sheet = Image.open(path).convert('RGBA')
        else:
            sheet = Image.new('RGBA', (CW * CELLS, CH * len(kinds)))
        if new:
            for k, p in new.items():
                sheet.paste(Image.open(p).convert('RGBA'), (0, kinds.index(k) * CH))
            sheet.save(path + '.tmp', 'WEBP', quality=92, method=4)
            # 저장한 시트의 줄이 원본 띠와 같은지 확인한 뒤에 띠를 지운다
            saved = np.asarray(Image.open(path + '.tmp').convert('RGBA'))
            for k, p in new.items():
                a = np.asarray(Image.open(p).convert('RGBA')).astype(np.int16)
                y = kinds.index(k) * CH
                b = saved[y:y + CH].astype(np.int16)
                mask = a[..., 3] > 200
                if np.abs(a[..., 3] - b[..., 3]).mean() > 2 or (mask.any() and np.abs(a - b)[mask][:, :3].mean() > 8):
                    raise ValueError(f'{name}_{k}: packed row differs from strip')
            os.replace(path + '.tmp', path)
            done += list(new.values())
        alpha = np.asarray(sheet)[..., 3]
        have += [k for i, k in enumerate(kinds) if alpha[i * CH:(i + 1) * CH].any()]
    return name, sorted(have), done


if __name__ == '__main__':
    src = sys.argv[1]
    folder = os.path.join(src, 'public', 'assets', 'visuals', 'armed')
    names = sorted({f[:-5].rsplit('_', 1)[0] for f in os.listdir(folder)
                    if f.endswith('.webp') and f[:-5].rsplit('_', 1)[1] in KINDS | set(SETS)})
    with ProcessPoolExecutor(6) as pool:
        result = list(pool.map(pack, [(folder, n) for n in names]))
    # 전부 확인된 뒤에 지운다
    removed = [p for _, _, done in result for p in done]
    for p in removed:
        os.remove(p)
    lines = ['/** 무기를 넣어 그린 인물과 무기. 그림은 묶음 시트(armed/<인물>_a|b.webp)에 있다. scripts/armed_pack.py 가 만든다 */',
             'export const ARMED_SPRITES: Record<string, string[]> = {']
    lines += [f"    '{n}': [{', '.join(repr(k) for k in v)}]," for n, v, _ in result]
    io.open(os.path.join(src, 'data', 'armedSprites.ts'), 'w', encoding='utf-8', newline='\n').write('\n'.join(lines + ['};', '']))
    size = sum(os.path.getsize(os.path.join(folder, f)) for f in os.listdir(folder)) / 1e6
    print(f'people {len(result)}, packed strips {len(removed)}, files {len(os.listdir(folder))}, total {size:.1f}MB')
