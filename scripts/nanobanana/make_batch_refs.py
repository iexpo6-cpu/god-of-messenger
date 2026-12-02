"""
한 번에 4명(2x2)씩 생성할 회차별 참고 이미지와 프롬프트 안내를 만든다.

사용법:
  python -I scripts/nanobanana/make_batch_refs.py --batches scripts/nanobanana/batches.json \
      --sprites src/public/assets/visuals/sprites --out art-lab/nanobanana-batches
결과:
  <out>/refs/<회차>.png    제미나이에 올릴 참고 이미지 (2x2 배치, 마젠타 배경, 4배 확대)
  <out>/outputs/           결과 저장 폴더 (<회차>.png 로 저장)
  <out>/README.md          회차별 프롬프트와 저장 이름 안내
"""
import argparse
import json
import os
import re
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import BG, CANVAS_H, CANVAS_W, MARGIN_X, MARGIN_Y, SCALE, SHEET_H, SHEET_W  # noqa: E402

POSITIONS = ['Top-left', 'Top-right', 'Bottom-left', 'Bottom-right']
POSITIONS_KO = ['왼쪽 위', '오른쪽 위', '왼쪽 아래', '오른쪽 아래']

PROMPT_HEAD = (
    "This image contains FOUR pixel-art RPG Maker MV character sprite sheets arranged in a 2x2 grid on a solid magenta (#FF00FF) background. "
    "Each sheet is 3 columns x 4 rows of walking frames (row 1 facing down, row 2 facing left, row 3 facing right, row 4 facing up).\n"
    "Redraw each of the four sheets as a completely NEW character described below. Keep EXACTLY the same image size, the same 2x2 arrangement, "
    "the same position, size, pose and walking frame of every sprite, the same chibi proportions, dark outline and pixel-art style of the original sheets. "
    "Every frame of one sheet must show the same character. Keep the solid magenta background and the empty margins between and around the sheets. "
    "Do not add any text, labels, borders, grid lines or watermark.\n"
)


def pick_reference(sprites_dir: str, region: str, gender: str, used: set) -> str:
    """같은 지역·성별의 기존 공식 시트를 고른다 (없으면 유럽/아시아 같은 성별). 같은 회차 안에서는 겹치지 않게."""
    files = sorted(os.listdir(sprites_dir))

    def candidates(reg: str):
        pat = re.compile(rf'^{re.escape(reg)}_{gender}(_\d+)?\.png$')
        out = []
        for f in files:
            if not pat.match(f):
                continue
            with Image.open(os.path.join(sprites_dir, f)) as im:
                if im.size == (SHEET_W, SHEET_H):
                    out.append(f)
        return out

    for reg in (region, 'europe', 'asia'):
        for f in candidates(reg):
            if f not in used:
                used.add(f)
                return os.path.join(sprites_dir, f)
    fallback = candidates('europe')[0]
    return os.path.join(sprites_dir, fallback)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--batches', required=True)
    ap.add_argument('--sprites', required=True)
    ap.add_argument('--out', required=True)
    args = ap.parse_args()

    with open(args.batches, encoding='utf-8') as f:
        data = json.load(f)
    os.makedirs(os.path.join(args.out, 'refs'), exist_ok=True)
    os.makedirs(os.path.join(args.out, 'outputs'), exist_ok=True)

    readme = [
        '# 완성형 캐릭터 시트 생성 안내 (한 번에 4명)',
        '',
        '## 하는 방법 (회차마다 반복)',
        '1. 제미나이 앱(gemini.google.com)에서 **새 채팅**을 엽니다. 가능하면 Pro / 사고(Thinking) 모델로 이미지를 만듭니다.',
        '2. 해당 회차의 참고 이미지 `refs/<회차>.png` 를 올립니다.',
        '3. 아래 회차별 프롬프트 상자를 **통째로 복사**해서 붙여 넣고 생성합니다.',
        '4. 결과를 **다운로드 버튼(원본 크기)**으로 받아 `outputs/<회차>.png` 로 저장합니다. (예: `outputs/b01.png`)',
        '5. 칸이 크게 흐트러졌거나 캐릭터가 4명이 아니면 한 번 더 생성해서 나은 쪽을 저장하세요.',
        '',
        '여러 회차를 저장한 뒤 알려 주시면, 제가 한꺼번에 잘라서 보정·검수하고 게임에 등록합니다.',
        '',
    ]
    for batch in data['batches']:
        used: set = set()
        canvas = Image.new('RGBA', (CANVAS_W * 2, CANVAS_H * 2), BG + (255,))
        for i, ch in enumerate(batch['characters']):
            ref = Image.open(pick_reference(args.sprites, ch['regionKey'], ch['gender'], used)).convert('RGBA')
            qx, qy = (i % 2) * CANVAS_W, (i // 2) * CANVAS_H
            canvas.alpha_composite(ref, (qx + MARGIN_X, qy + MARGIN_Y))
        big = canvas.convert('RGB').resize((canvas.width * SCALE, canvas.height * SCALE), Image.NEAREST)
        big.save(os.path.join(args.out, 'refs', f"{batch['id']}.png"))

        prompt = PROMPT_HEAD + '\n'.join(f"{POSITIONS[i]}: {ch['desc']}." for i, ch in enumerate(batch['characters']))
        readme += [
            f"## {batch['id']} — {batch['group']}",
            '',
            '| 위치 | 캐릭터 |',
            '|---|---|',
            *[f"| {POSITIONS_KO[i]} | {ch['label']} |" for i, ch in enumerate(batch['characters'])],
            '',
            f"참고 이미지: `refs/{batch['id']}.png` → 저장 이름: `outputs/{batch['id']}.png`",
            '',
            '```',
            prompt,
            '```',
            '',
        ]
    with open(os.path.join(args.out, 'README.md'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(readme))
    print(f"{len(data['batches'])} batches written to {args.out} ({big.size[0]}x{big.size[1]} each)")
    return 0


if __name__ == '__main__':
    sys.exit(main())
