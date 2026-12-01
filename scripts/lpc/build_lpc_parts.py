"""
LPC(Liberated Pixel Cup) 파츠를 이 게임의 쯔꾸르 MV식 3x4 시트로 변환하고 파츠 목록(manifest)을 만든다.

입력: Universal-LPC-Spritesheet-Character-Generator 저장소 (sheet_definitions/, spritesheets/**/walk*)
출력:
  <out>/<type>/<part_id>/<body>[__<layer>][__<variant>].png   (192x256, 64px 칸 3열 x 4행)
  <out>/manifest.json                                         (파츠 목록 + 출처/라이선스)

변환 규칙
  - LPC 걷기 시트: 576x256, 9프레임 x 4방향(위, 왼쪽, 아래, 오른쪽), 0번 프레임이 정지 자세
  - 게임 시트: 3프레임(왼발, 정지, 오른발) x 4방향(아래, 왼쪽, 오른쪽, 위)
  - 허용 라이선스(CC0, CC-BY, CC-BY-SA, OGA-BY) 중 하나라도 있는 파츠만 사용. GPL만 있는 파츠는 제외.

사용법:
  python -I scripts/lpc/build_lpc_parts.py --src <LPC 저장소 경로> --out src/public/assets/lpc
"""
import argparse
import glob
import json
import os
import re
import shutil
import sys

from PIL import Image

FRAME = 64
LPC_COLS = 9
SRC_FRAMES = (2, 0, 6)          # 왼발(걷기 2번), 정지(0번), 오른발(걷기 6번)
SRC_ROWS = (2, 1, 3, 0)         # 게임 순서(아래, 왼쪽, 오른쪽, 위)에 대응하는 LPC 행
BODY_TYPES = ('male', 'female')

ALLOWED_LICENSE = re.compile(r'^(CC0|CC-BY(-SA)? [34]\.0\+?|OGA-BY [34]\.0\+?)$')

# 게임에 넣을 LPC type_name -> 게임 파츠 슬롯
TYPE_TO_SLOT = {
    'body': 'body',
    'head': 'head',
    'ears': 'race',
    'horns': 'race',
    'accessory': 'race',
    'wings': 'race',
    'tail': 'race',
    'eyebrows': 'face',
    'hair': 'hair',
    'ponytail': 'hair',
    'updo': 'hair',
    'beard': 'beard',
    'mustache': 'beard',
    'clothes': 'torso',
    'vest': 'torso',
    'jacket': 'torso',
    'armour': 'armor',
    'chainmail': 'armor',
    'shoulders': 'armor',
    'arms': 'hands',
    'gloves': 'hands',
    'bracers': 'hands',
    'legs': 'legs',
    'shoes': 'feet',
    'hat': 'head_gear',
    'visor': 'head_gear',
    'cape': 'cape',
    'belt': 'accessory',
    'necklace': 'accessory',
    'weapon': 'weapon',
    'shield': 'shield',
}

# 사람용 기본 체형만 쓰는 몸 정의(해골/좀비 제외)
BODY_DEF_ALLOW = {'body'}


def safe_id(text: str) -> str:
    return re.sub(r'[^a-z0-9_]+', '_', text.lower()).strip('_')


def convert_walk_sheet(src_path: str) -> Image.Image | None:
    img = Image.open(src_path).convert('RGBA')
    if img.width < FRAME * LPC_COLS or img.height < FRAME * 4:
        return None
    out = Image.new('RGBA', (FRAME * 3, FRAME * 4), (0, 0, 0, 0))
    for dst_row, src_row in enumerate(SRC_ROWS):
        for dst_col, src_col in enumerate(SRC_FRAMES):
            box = (src_col * FRAME, src_row * FRAME, (src_col + 1) * FRAME, (src_row + 1) * FRAME)
            out.paste(img.crop(box), (dst_col * FRAME, dst_row * FRAME))
    if out.getbbox() is None:
        return None  # 완전히 투명한 시트
    return out


def pick_licenses(credits: list) -> tuple[list, bool]:
    """정의에 달린 출처 정보를 정리하고, 모든 출처가 허용 라이선스를 하나 이상 갖는지 돌려준다."""
    cleaned = []
    ok = True
    for c in credits or []:
        lics = [l.strip() for l in c.get('licenses', []) if l and l.strip()]
        allowed = [l for l in lics if ALLOWED_LICENSE.match(l)]
        if not allowed:
            ok = False
        cleaned.append({
            'file': c.get('file', ''),
            'authors': [a.strip() for a in c.get('authors', []) if a and a.strip()],
            'licenses': allowed,
            'urls': [u.strip() for u in c.get('urls', []) if u and u.strip()],
            'notes': (c.get('notes') or '').strip(),
        })
    return cleaned, ok and bool(cleaned)


def layer_keys(defn: dict) -> list:
    keys = [k for k in defn.keys() if re.fullmatch(r'layer_\d+', k)]
    return sorted(keys, key=lambda k: int(k.split('_')[1]))


def find_walk_files(sheets_dir: str, rel: str) -> dict:
    """{'': single.png} 또는 {'blue': .../walk/blue.png, ...}"""
    base = os.path.join(sheets_dir, rel)
    single = os.path.join(base, 'walk.png')
    if os.path.isfile(single):
        return {'': single}
    files = sorted(glob.glob(os.path.join(base, 'walk', '*.png')))
    return {os.path.splitext(os.path.basename(f))[0]: f for f in files}


def write_credits_md(path: str, manifest: dict) -> None:
    """사람이 읽는 저작자 표기 문서. LPC 라이선스(CC-BY, CC-BY-SA, OGA-BY)는 저작자 표기가 필수다."""
    lines = [
        '# LPC 캐릭터 파츠 저작자 표기 (Credits)',
        '',
        '이 폴더의 캐릭터 파츠 이미지는 Liberated Pixel Cup(LPC) 에셋을 이 게임의 3x4 시트 형식으로 변환한 것입니다.',
        f"원본: {manifest['source']}",
        '',
        '각 파츠는 아래에 적힌 라이선스 중 하나로 사용합니다. 변환된 이미지와 이를 합성한 캐릭터 스프라이트에도',
        '같은 라이선스(CC-BY-SA는 동일조건변경허락)가 적용됩니다. 코드에는 적용되지 않습니다.',
        '',
    ]
    for c in manifest['credits']:
        lines.append(f"## {c['id']}")
        if c['authors']:
            lines.append(f"- 저작자: {', '.join(c['authors'])}")
        lines.append(f"- 라이선스: {', '.join(c['licenses'])}")
        for u in c['urls']:
            lines.append(f"- 출처: {u}")
        if c['notes']:
            lines.append(f"- 비고: {c['notes']}")
        lines.append('')
    with open(path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines))


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', required=True, help='LPC 생성기 저장소 경로')
    ap.add_argument('--out', required=True, help='출력 폴더 (예: src/public/assets/lpc)')
    args = ap.parse_args()

    defs_dir = os.path.join(args.src, 'sheet_definitions')
    sheets_dir = os.path.join(args.src, 'spritesheets')
    if not os.path.isdir(defs_dir) or not os.path.isdir(sheets_dir):
        print('LPC 저장소 경로가 올바르지 않습니다.', file=sys.stderr)
        return 1

    if os.path.isdir(args.out):
        # 이 스크립트가 만든 폴더(manifest.json 존재)이거나 빈 폴더일 때만 비우고 다시 만든다
        if os.listdir(args.out) and not os.path.isfile(os.path.join(args.out, 'manifest.json')):
            print(f'출력 폴더가 비어 있지 않고 LPC 파츠 폴더도 아닙니다: {args.out}', file=sys.stderr)
            return 1
        shutil.rmtree(args.out)
    os.makedirs(args.out)

    parts = []
    credits_by_file: dict = {}
    skipped = {'license': 0, 'no_walk': 0, 'empty': 0}

    for def_path in sorted(glob.glob(os.path.join(defs_dir, '**', '*.json'), recursive=True)):
        name = os.path.basename(def_path)
        if name.startswith('meta_'):
            continue
        try:
            with open(def_path, encoding='utf-8') as f:
                defn = json.load(f)
        except (OSError, ValueError):
            continue

        type_name = defn.get('type_name', '')
        slot = TYPE_TO_SLOT.get(type_name)
        if not slot:
            continue
        if 'walk' not in (defn.get('animations') or ['walk']):
            skipped['no_walk'] += 1
            continue
        part_name = str(defn.get('name') or name[:-5])
        if type_name == 'body' and part_name not in ('Body Color',):
            continue  # 해골/좀비 몸은 제외

        credits, license_ok = pick_licenses(defn.get('credits', []))
        if not license_ok:
            skipped['license'] += 1
            continue

        part_id = safe_id(name[:-5])
        part_dir = os.path.join(args.out, slot, part_id)
        layers_out = []
        for lk in layer_keys(defn):
            layer = defn[lk]
            files_out = {}
            for body in BODY_TYPES:
                rel = layer.get(body)
                if not rel:
                    continue
                walk_files = find_walk_files(sheets_dir, rel)
                variants = {}
                for variant, src_file in walk_files.items():
                    sheet = convert_walk_sheet(src_file)
                    if sheet is None:
                        skipped['empty'] += 1
                        continue
                    stem = body + (f'__{lk}' if lk != 'layer_1' else '') + (f'__{safe_id(variant)}' if variant else '')
                    os.makedirs(part_dir, exist_ok=True)
                    out_file = os.path.join(part_dir, stem + '.png')
                    sheet.save(out_file, optimize=True)
                    variants[safe_id(variant) if variant else 'default'] = os.path.relpath(out_file, args.out).replace('\\', '/')
                if variants:
                    files_out[body] = variants
            if files_out:
                layers_out.append({'zPos': int(layer.get('zPos', 0)), 'files': files_out})

        if not layers_out:
            skipped['no_walk'] += 1
            continue

        credit_ids = []
        for c in credits:
            key = c['file'] or part_id
            credits_by_file.setdefault(key, c)
            credit_ids.append(key)

        recolors = defn.get('recolors') or {}
        parts.append({
            'id': part_id,
            'slot': slot,
            'lpcType': type_name,
            'name': part_name,
            'bodyTypes': sorted({b for l in layers_out for b in l['files'].keys()}),
            'layers': layers_out,
            'tintable': bool(recolors),
            'material': recolors.get('material') if isinstance(recolors, dict) else None,
            'credits': credit_ids,
        })

    manifest = {
        'version': 1,
        'source': 'https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator',
        'frame': {'width': FRAME, 'height': FRAME, 'cols': 3, 'rows': 4, 'rowOrder': ['down', 'left', 'right', 'up']},
        'parts': parts,
        'credits': [dict(id=k, **v) for k, v in sorted(credits_by_file.items())],
    }
    with open(os.path.join(args.out, 'manifest.json'), 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, separators=(',', ':'))

    write_credits_md(os.path.join(args.out, 'CREDITS.md'), manifest)

    by_slot: dict = {}
    for p in parts:
        by_slot[p['slot']] = by_slot.get(p['slot'], 0) + 1
    png_count = sum(len(v) for p in parts for l in p['layers'] for v in l['files'].values())
    print(f"parts={len(parts)} pngs={png_count} credits={len(credits_by_file)} skipped={skipped}")
    print('by slot:', ', '.join(f'{k}={v}' for k, v in sorted(by_slot.items())))
    return 0


if __name__ == '__main__':
    sys.exit(main())
