"""
이미 만든 LPC 걷기 파츠(manifest.json)에 공격(slash)·피격(hurt) 동작 띠를 더한다.

출력: 걷기 파일 옆에 <이름>.act.png (896x56 = 112x56 칸 8개: 0~3 공격, 4~7 피격), 그리고 actions.json
      actions.json 값: 's' 공격 있음, 'h' 피격 있음

사용법:
  python -I scripts/lpc/build_lpc_actions.py --src <LPC 저장소 경로> --out src/public/assets/lpc
"""
import argparse
import glob
import json
import os
import re

from PIL import Image

FRAME = 64
SLASH_FRAMES = (0, 1, 4, 5)   # 준비, 뒤로 젖힘, 내지름, 마무리
HURT_FRAMES = (1, 2, 3, 4)    # 정면으로 비틀거리다 주저앉음 (LPC 피격은 한 방향뿐)
RIGHT_ROW = 3                 # LPC 행 순서: 위, 왼쪽, 아래, 오른쪽


def safe_id(text: str) -> str:
    return re.sub(r'[^a-z0-9_]+', '_', text.lower()).strip('_')


def find_sheet(base: str, anim: str, variant: str):
    if variant == 'default':
        single = os.path.join(base, anim + '.png')
        if os.path.isfile(single):
            return single
    for f in glob.glob(os.path.join(base, anim, '*.png')):
        if safe_id(os.path.splitext(os.path.basename(f))[0]) == variant:
            return f
    return None


def paste_frames(out: Image.Image, path: str, row: int, frames, first: int) -> bool:
    img = Image.open(path).convert('RGBA')
    if img.width != FRAME * 6 or img.height < FRAME * (row + 1):
        return False  # 큰 칸을 쓰는 무기 등은 건너뛴다
    drawn = False
    for k, col in enumerate(frames):
        cell = img.crop((col * FRAME, row * FRAME + 8, (col + 1) * FRAME, (row + 1) * FRAME))
        if cell.getbbox():
            drawn = True
        # 걷기 합성(가운데 56x56 자르기)과 발 위치·중심이 같도록 놓는다
        out.paste(cell, ((first + k) * 112 + 24, 0))
    return drawn


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', required=True)
    ap.add_argument('--out', required=True)
    args = ap.parse_args()
    with open(os.path.join(args.out, 'manifest.json'), encoding='utf-8') as f:
        manifest = json.load(f)
    defs = {}
    for p in glob.glob(os.path.join(args.src, 'sheet_definitions', '**', '*.json'), recursive=True):
        with open(p, encoding='utf-8') as f:
            try:
                defs[safe_id(os.path.basename(p)[:-5])] = json.load(f)
            except ValueError:
                pass

    actions, total, missing_def = {}, 0, set()
    for part in manifest['parts']:
        defn = defs.get(part['id'])
        if not defn:
            missing_def.add(part['id'])
        for layer in part['layers']:
            for body, variants in layer['files'].items():
                for variant, rel in variants.items():
                    total += 1
                    if not defn:
                        continue
                    m = re.search(r'__(layer_\d+)', os.path.basename(rel))
                    sheet_dir = (defn.get(m.group(1) if m else 'layer_1') or {}).get(body)
                    if not sheet_dir:
                        continue
                    base = os.path.join(args.src, 'spritesheets', sheet_dir)
                    out = Image.new('RGBA', (896, 56), (0, 0, 0, 0))
                    flags = ''
                    slash = find_sheet(base, 'slash', variant)
                    if slash and paste_frames(out, slash, RIGHT_ROW, SLASH_FRAMES, 0):
                        flags += 's'
                    hurt = find_sheet(base, 'hurt', variant)
                    if hurt and paste_frames(out, hurt, 0, HURT_FRAMES, 4):
                        flags += 'h'
                    if flags:
                        out.save(os.path.join(args.out, rel[:-4] + '.act.png'), optimize=True)
                        actions[rel] = flags

    with open(os.path.join(args.out, 'actions.json'), 'w', encoding='utf-8') as f:
        json.dump(actions, f, separators=(',', ':'))
    both = sum(1 for v in actions.values() if v == 'sh')
    print(f'walk files={total} act={len(actions)} both={both} missing_def={len(missing_def)}')
    by_slot = {}
    for part in manifest['parts']:
        rels = [r for l in part['layers'] for v in l['files'].values() for r in v.values()]
        s = by_slot.setdefault(part['slot'], [0, 0])
        s[1] += 1
        s[0] += all(actions.get(r) == 'sh' for r in rels)
    print(', '.join(f'{k}={a}/{b}' for k, (a, b) in sorted(by_slot.items())))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
