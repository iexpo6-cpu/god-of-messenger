"""
무기별 공격 모션 시트 생성을 위한 참고 이미지(4배 확대, 64x64 셀 여유 간격, #FF00FF 배경) 생성기.

사용법:
  python scripts/nanobanana/make_weapon_refs.py --sprite job_knight_male --weapon Sword
  python scripts/nanobanana/make_weapon_refs.py --sprite job_knight_male --quad Sword Spear Axe Shield
"""
import argparse
import os
import sys
from PIL import Image

BG = (255, 0, 255)
SRC_CELL = 48
DST_CELL = 64
CELL_PAD_X = (DST_CELL - SRC_CELL) // 2  # 8px left/right
CELL_PAD_Y = 12  # 12px top, 4px bottom (original bottom margin 2px + 4px = 6px)
SHEET_W = DST_CELL * 3  # 192
SHEET_H = DST_CELL * 4  # 256
OUTER_X = 24
OUTER_Y = 32
CANVAS_W = SHEET_W + OUTER_X * 2  # 240 (exact 3:4)
CANVAS_H = SHEET_H + OUTER_Y * 2  # 320
SCALE = 4


def build_spaced_sheet(src_path: str) -> Image.Image:
    src = Image.open(src_path).convert('RGBA')
    sw, sh = src.size
    sc_w, sc_h = sw // 3, sh // 4
    canvas = Image.new('RGBA', (CANVAS_W, CANVAS_H), BG + (255,))

    for r in range(4):
        for c in range(3):
            cell = src.crop((c * sc_w, r * sc_h, (c + 1) * sc_w, (r + 1) * sc_h))
            if (sc_w, sc_h) != (SRC_CELL, SRC_CELL):
                cell = cell.resize((SRC_CELL, SRC_CELL), Image.NEAREST)
            dx = OUTER_X + c * DST_CELL + CELL_PAD_X
            dy = OUTER_Y + r * DST_CELL + CELL_PAD_Y
            canvas.alpha_composite(cell, (dx, dy))
    return canvas


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--sprite', required=True, help='Sprite key without .png (e.g., job_knight_male)')
    ap.add_argument('--weapon', help='Single weapon name (e.g., Sword)')
    ap.add_argument('--quad', nargs=4, help='4 weapon names for 2x2 grid')
    ap.add_argument('--sprites-dir', default='src/public/assets/visuals/sprites')
    ap.add_argument('--out-dir', default='art-lab/weapon-motions/refs')
    args = ap.parse_args()

    src_path = os.path.join(args.sprites_dir, f'{args.sprite}.png')
    if not os.path.exists(src_path):
        print(f'ERROR: sprite not found: {src_path}', file=sys.stderr)
        return 1

    os.makedirs(args.out_dir, exist_ok=True)
    single_canvas = build_spaced_sheet(src_path)

    if args.quad:
        grid = Image.new('RGBA', (CANVAS_W * 2, CANVAS_H * 2), BG + (255,))
        for i in range(4):
            qx = (i % 2) * CANVAS_W
            qy = (i // 2) * CANVAS_H
            grid.alpha_composite(single_canvas, (qx, qy))
        out_img = grid.convert('RGB').resize((grid.width * SCALE, grid.height * SCALE), Image.NEAREST)
        tag = '_'.join(args.quad)
        out_path = os.path.join(args.out_dir, f'{args.sprite}__QUAD_{tag}.png')
    else:
        weapon = args.weapon or 'Weapon'
        out_img = single_canvas.convert('RGB').resize(
            (single_canvas.width * SCALE, single_canvas.height * SCALE), Image.NEAREST
        )
        out_path = os.path.join(args.out_dir, f'{args.sprite}__{weapon}.png')

    out_img.save(out_path)
    print(f'Saved {out_path} ({out_img.size[0]}x{out_img.size[1]})')
    return 0


if __name__ == '__main__':
    sys.exit(main())
