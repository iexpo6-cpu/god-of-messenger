"""무기 든 인물 띠(384x288 x 9칸)의 인물 크기를 통일한다.

서기·걷기는 서로 다른 생성 그림이라, 시트 묶음(무기 a/b x 동작/걷기)마다 인물이 다른 크기로 그려졌다.
묶음마다 곧게 선 칸의 '머리 꼭대기에서 바닥선까지'를 재서 걷기 그림(sprites)의 키에 맞춘다.
발은 변환(convert)에서 이미 바닥선에 맞췄으므로 그 선을 축으로 크기만 바꾼다.
머리 둘레 폭만 재므로 옆으로 뻗은 무기는 끼지 않고, 위로 솟은 무기는 여러 무기의 가운데값이 걸러 낸다.
인자: src 폴더 [--dry] [--out 폴더] [인물 키 ...]
"""
import glob, json, os, sys
import numpy as np
from PIL import Image

CW, CH, BASE_UP = 384, 288, 96
SET_A = ['sword', 'spear', 'axe', 'blunt', 'staff', 'grimoire']
# 묶음 시트(<인물>_a|b.webp)는 건드리지 않고 무기별 띠만 다룬다
KINDS = SET_A + ['bow', 'crossbow', 'thrown', 'firearm', 'heavy', 'energy']
# 곧게 선 칸: 동작 시트는 서기·복귀, 걷기 시트는 4칸 모두
UPRIGHT = {'act': (0, 4), 'walk': (5, 6, 7, 8)}
HALF_HEAD = 30


def walk_ref(vis, name):
    """걷기 그림 옆모습의 키, 바닥, 머리 중심(192 칸 기준)"""
    im = Image.open(os.path.join(vis, 'sprites', name + '.png')).convert('RGBA')
    fw, fh = im.width // 3, im.height // 4
    cell = im.crop((fw, fh * 2, fw * 2, fh * 3))
    k = 192 / fh
    a = np.asarray(cell.resize((round(fw * k), 192), Image.NEAREST))[..., 3] > 128
    ys = np.nonzero(a)[0]
    top, bottom = ys.min(), ys.max() + 1
    hx = np.nonzero(a[top:top + max(1, (bottom - top) // 3)])[1]
    return bottom - top, bottom, (hx.min() + hx.max()) / 2 - a.shape[1] / 2


def person(vis, out, name, dry):
    folder = os.path.join(vis, 'armed')
    strips = {os.path.basename(p)[len(name) + 1:-5]: Image.open(p).convert('RGBA') for p in glob.glob(os.path.join(folder, f'{name}_*.webp')) if os.path.basename(p)[len(name) + 1:-5] in KINDS}
    ref_h, ref_bottom, head_off = walk_ref(vis, name)
    floor = int(BASE_UP + ref_bottom)
    center = int(CW / 2 + head_off)
    group_of = lambda kind, i: ('a' if kind in SET_A else 'b', 'walk' if i >= 5 else 'act')

    heights = {}
    for kind, strip in strips.items():
        for family, cells in UPRIGHT.items():
            for i in cells:
                a = np.asarray(strip.crop((i * CW, 0, (i + 1) * CW, CH)))[..., 3] > 128
                ys = np.nonzero(a[:, center - HALF_HEAD:center + HALF_HEAD])[0]
                if ys.size:
                    heights.setdefault(group_of(kind, i), []).append(floor - int(ys.min()))
    tall = {g: float(np.median(v)) for g, v in heights.items()}

    def ratio(g):
        r = float(ref_h) / tall.get(g, float(ref_h))
        # 3.5% 안쪽은 그대로 두어 다시 압축하지 않는다
        return 1.0 if abs(r - 1) < 0.035 else min(1.3, max(0.75, r))

    info = {'name': name, 'ref': round(float(ref_h)), 'height': {f'{g[0]}-{g[1]}': round(v) for g, v in sorted(tall.items())},
            'scale': {f'{g[0]}-{g[1]}': round(ratio(g), 3) for g in sorted(tall)}, 'clipped': 0}
    if dry:
        return info
    for kind, strip in strips.items():
        ratios = [ratio(group_of(kind, i)) for i in range(9)]
        if all(r == 1.0 for r in ratios) and out == folder:
            continue
        result = Image.new('RGBA', strip.size)
        for i, k in enumerate(ratios):
            src = strip.crop((i * CW, 0, (i + 1) * CW, CH))
            # 가로는 칸 가운데, 세로는 바닥선을 축으로 키우고 줄인다
            x, y = round(CW / 2 - CW / 2 * k), round(floor - floor * k)
            tile = Image.new('RGBA', (CW, CH))
            tile.paste(src.resize((round(CW * k), round(CH * k)), Image.LANCZOS), (x, y))
            box = src.getbbox()
            if box and (box[0] * k + x < -2 or box[2] * k + x > CW + 2 or box[1] * k + y < -2 or box[3] * k + y > CH + 2):
                info['clipped'] += 1
            result.paste(tile, (i * CW, 0))
        result.save(os.path.join(out, f'{name}_{kind}.webp'), quality=90, method=4)
    return info


if __name__ == '__main__':
    args = sys.argv[1:]
    src = args.pop(0)
    dry = '--dry' in args
    args = [a for a in args if a != '--dry']
    vis = os.path.join(src, 'public', 'assets', 'visuals')
    out = os.path.join(vis, 'armed')
    if '--out' in args:
        i = args.index('--out')
        out = args[i + 1]
        del args[i:i + 2]
        os.makedirs(out, exist_ok=True)
    for name in args or sorted({os.path.basename(p)[:-5].rsplit('_', 1)[0] for p in glob.glob(os.path.join(vis, 'armed', '*.webp')) if os.path.basename(p)[:-5].rsplit('_', 1)[1] in KINDS}):
        print(json.dumps(person(vis, out, name, dry)), flush=True)
