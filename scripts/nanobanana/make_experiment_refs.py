"""
Nano Banana 파츠 실험용 참고 이미지를 만든다.

사용법:
  python -I scripts/nanobanana/make_experiment_refs.py --sheet src/public/assets/visuals/sprites/europe_male.png --out art-lab/nanobanana-test
결과:
  <out>/refs/ref_original.png   제미나이 앱에 올릴 참고 이미지 (672x896, 마젠타 배경 + 여백)
  <out>/outputs/                 제미나이에서 받은 결과를 저장할 폴더
"""
import argparse
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import BG, CANVAS_H, CANVAS_W, MARGIN_X, MARGIN_Y, SCALE, SHEET_H, SHEET_W  # noqa: E402


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--sheet', required=True)
    ap.add_argument('--out', required=True)
    args = ap.parse_args()

    sheet = Image.open(args.sheet).convert('RGBA')
    if sheet.size != (SHEET_W, SHEET_H):
        sheet = sheet.resize((SHEET_W, SHEET_H), Image.NEAREST)

    canvas = Image.new('RGBA', (CANVAS_W, CANVAS_H), BG + (255,))
    canvas.alpha_composite(sheet, (MARGIN_X, MARGIN_Y))
    big = canvas.convert('RGB').resize((CANVAS_W * SCALE, CANVAS_H * SCALE), Image.NEAREST)

    os.makedirs(os.path.join(args.out, 'refs'), exist_ok=True)
    os.makedirs(os.path.join(args.out, 'outputs'), exist_ok=True)
    out_path = os.path.join(args.out, 'refs', 'ref_original.png')
    big.save(out_path)
    print(f'saved {out_path} {big.size}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
