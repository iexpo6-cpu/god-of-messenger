"""
LPC 파츠 전부(모든 종류·체형)를 '한 장에 묶은' 그림으로 만든다.

  --base : build_lpc_parts.py / build_lpc_actions.py 가 만든 낱장 폴더 (manifest.json 포함).
           여기 있는 파츠는 그 그림을 그대로 옮겨 담아, 이미 만들어 둔 캐릭터 모습이 바뀌지 않는다.
  --src  : Universal-LPC-Spritesheet-Character-Generator 저장소
  --out  : 비어 있는 출력 폴더

출력
  atlas/<슬롯>/<파츠>...webp      한 파츠·겹·체형의 색 변형 전부. 칸 192x256(걷기 3x4)
  atlas/<슬롯>/<파츠>....act.webp 같은 순서의 동작 띠. 한 줄 1792x56 = 베기·피격·찌르기·쏘기 각 4칸(112x56)
  manifest.json   files[체형][색] = "atlas/....webp#열,행,총열,총행"
  actions.json    위 주소 -> 있는 동작 (s 베기, h 피격, t 찌르기, b 쏘기)

사용법: python -I scripts/lpc/pack_lpc.py --base <낱장 폴더> --src <저장소> --out <출력>
"""
import argparse
import glob
import hashlib
import json
import math
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image

from build_lpc_parts import TYPE_TO_SLOT, convert_walk_sheet, find_walk_files, layer_keys, pick_licenses, safe_id, write_credits_md

BODIES = ('male', 'female', 'muscular', 'teen', 'pregnant', 'child')
WALK_W, WALK_H = 192, 256
STRIP_W, ACT_H = 448, 56
# 동작: (표시, 원본 폴더, 칸 수, 쓸 칸, 원본 행)
ANIMS = (
    ('s', 'slash', 6, (0, 1, 4, 5), 3),
    ('h', 'hurt', 6, (1, 2, 3, 4), 0),
    ('t', 'thrust', 8, (1, 3, 5, 6), 3),
    ('b', 'shoot', 13, (2, 6, 9, 12), 3),
)

# 새로 들어오는 종류의 게임 슬롯
EXTRA_SLOTS = {
    'face': ('eyes', 'expression', 'expression_crying', 'wrinkles', 'nose', 'facial_eyes', 'facial_mask'),
    'race': ('ears_inner', 'furry_ears', 'furry_ears_skin', 'fins', 'wings_dots', 'wings_edge'),
    'head_gear': ('hat_trim', 'hat_accessory', 'hat_overlay', 'hat_buckle', 'headcover', 'headcover_rune', 'bandana', 'bandana_overlay'),
    'torso': ('dress', 'dress_sleeves', 'dress_sleeves_trim', 'dress_trim', 'sleeves', 'jacket_trim', 'jacket_collar', 'jacket_pockets'),
    'legs': ('overalls', 'cargo'),
    'feet': ('socks', 'shoes_toe'),
    'hands': ('wrists', 'ring'),
    'armor': ('bauldron',),
    'cape': ('cape_trim',),
    'shield': ('shield_pattern', 'shield_trim', 'shield_paint'),
    'weapon': ('weapon_magic_crystal', 'ammo'),
    'etc': ('bandages', 'prosthesis_hand', 'prosthesis_leg', 'shadow', 'wheelchair', 'wound_arm', 'wound_brain',
            'wound_eye_left', 'wound_eye_right', 'wound_mouth', 'wound_ribs'),
    'accessory': ('charm', 'earrings', 'earring_left', 'earring_right', 'facial_left', 'facial_left_trim', 'facial_right',
                  'facial_right_trim', 'neck', 'sash', 'sash_tie', 'apron', 'backpack', 'backpack_straps', 'quiver', 'buckles',
                  'hairextl', 'hairextr', 'hairtie', 'hairtie_rune'),
}
SLOT_OF = dict(TYPE_TO_SLOT)
for _slot, _types in EXTRA_SLOTS.items():
    for _t in _types:
        SLOT_OF.setdefault(_t, _slot)


def anim_file(base_dir: str, anim: str, variant: str):
    if variant == 'default':
        single = os.path.join(base_dir, anim + '.png')
        if os.path.isfile(single):
            return single
    for f in glob.glob(os.path.join(base_dir, anim, '*.png')):
        if safe_id(os.path.splitext(os.path.basename(f))[0]) == variant:
            return f
    return None


def act_strip(base_dir: str, variant: str, anims):
    """원본에서 동작 띠(1792x56)를 만든다. 큰 칸을 쓰는 그림은 건너뛴다."""
    out = Image.new('RGBA', (STRIP_W * len(ANIMS), ACT_H), (0, 0, 0, 0))
    flags = ''
    for i, (flag, name, cols, frames, row) in enumerate(ANIMS):
        if flag not in anims:
            continue
        path = anim_file(base_dir, name, variant)
        if not path:
            continue
        img = Image.open(path).convert('RGBA')
        if img.width != 64 * cols or img.height < 64 * (row + 1):
            continue
        drawn = False
        for k, col in enumerate(frames):
            cell = img.crop((col * 64, row * 64 + 8, (col + 1) * 64, (row + 1) * 64))
            drawn = drawn or bool(cell.getbbox())
            out.paste(cell, (i * STRIP_W + k * 112 + 24, 0))
        if drawn:
            flags += flag
    return out, flags


class Packer:
    def __init__(self, out: str):
        self.out = out
        self.seen: dict = {}
        self.actions: dict = {}
        self.used: set = set()

    def add(self, stem: str, items: list) -> list:
        """items = [(걷기, 동작띠, 표시)]. 칸마다의 주소를 돌려준다. 같은 내용이면 이미 만든 것을 함께 쓴다."""
        h = hashlib.sha1()
        for walk, act, flags in items:
            h.update(walk.tobytes())
            h.update(act.tobytes())
            h.update(flags.encode())
        key = h.hexdigest()
        if key in self.seen:
            return self.seen[key]
        name, n = stem, 2
        while name in self.used:
            name, n = f'{stem}_{n}', n + 1
        self.used.add(name)
        cols = max(1, math.ceil(math.sqrt(len(items))))
        rows = math.ceil(len(items) / cols)
        sheet = Image.new('RGBA', (cols * WALK_W, rows * WALK_H), (0, 0, 0, 0))
        acts = Image.new('RGBA', (STRIP_W * len(ANIMS), len(items) * ACT_H), (0, 0, 0, 0))
        refs = []
        for i, (walk, act, flags) in enumerate(items):
            c, r = i % cols, i // cols
            sheet.paste(walk, (c * WALK_W, r * WALK_H))
            acts.paste(act, (0, i * ACT_H))
            ref = f'atlas/{name}.webp#{c},{r},{cols},{rows}'
            refs.append(ref)
            if flags:
                self.actions[ref] = flags
        path = os.path.join(self.out, 'atlas', name + '.webp')
        os.makedirs(os.path.dirname(path), exist_ok=True)
        sheet.save(path, lossless=True, method=4)
        if any(f for _, _, f in items):
            acts.save(path[:-5] + '.act.webp', lossless=True, method=4)
        self.seen[key] = refs
        return refs


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', required=True)
    ap.add_argument('--src', required=True)
    ap.add_argument('--out', required=True)
    args = ap.parse_args()
    if os.path.isdir(args.out) and os.listdir(args.out):
        print('출력 폴더가 비어 있지 않습니다.', file=sys.stderr)
        return 1
    sheets = os.path.join(args.src, 'spritesheets')
    with open(os.path.join(args.base, 'manifest.json'), encoding='utf-8') as f:
        base = json.load(f)
    with open(os.path.join(args.base, 'actions.json'), encoding='utf-8') as f:
        base_actions = json.load(f)
    base_parts = {p['id']: p for p in base['parts']}
    credits = {c['id']: {k: v for k, v in c.items() if k != 'id'} for c in base['credits']}

    defs = []
    for path in sorted(glob.glob(os.path.join(args.src, 'sheet_definitions', '**', '*.json'), recursive=True)):
        name = os.path.basename(path)
        if name.startswith('meta_'):
            continue
        with open(path, encoding='utf-8') as f:
            d = json.load(f)
        if isinstance(d, dict) and d.get('type_name'):
            defs.append((safe_id(name[:-5]), d))
    by_id = dict(defs)

    packer = Packer(args.out)
    parts, skipped, unknown = [], [], set()
    ids = [p['id'] for p in base['parts']] + [i for i, _ in defs if i not in base_parts]
    for part_id in ids:
        old = base_parts.get(part_id)
        d = by_id.get(part_id)
        slot = old['slot'] if old else SLOT_OF.get(d['type_name'])
        if not slot:
            unknown.add(d['type_name'])
            slot = 'accessory'
        new_credits, license_ok = pick_licenses(d.get('credits', [])) if d else ([], False)

        # 겹별로: 이미 있던 낱장 먼저, 그다음 새 체형
        layers = {}
        if old:
            for i, layer in enumerate(old['layers']):
                rel = next(iter(next(iter(layer['files'].values())).values()))
                m = re.search(r'__(layer_\d+)', os.path.basename(rel))
                layers[m.group(1) if m else 'layer_1'] = {'zPos': layer['zPos'], 'old': layer['files'], 'order': i}
        if d and license_ok:
            for n, lk in enumerate(layer_keys(d)):
                layers.setdefault(lk, {'zPos': int(d[lk].get('zPos', 0)), 'old': {}, 'order': 100 + n})

        out_layers, used_new = [], False
        for lk, info in sorted(layers.items(), key=lambda kv: kv[1]['order']):
            files_out = {}
            for body in BODIES:
                rel = (d or {}).get(lk, {}).get(body) if d else None
                src_dir = os.path.join(sheets, rel) if rel else None
                items, names = [], []
                if body in info['old']:
                    for variant, png in info['old'][body].items():
                        walk = Image.open(os.path.join(args.base, png)).convert('RGBA')
                        act = Image.new('RGBA', (STRIP_W * len(ANIMS), ACT_H), (0, 0, 0, 0))
                        flags = base_actions.get(png, '')
                        if flags:
                            act.paste(Image.open(os.path.join(args.base, png[:-4] + '.act.png')).convert('RGBA'), (0, 0))
                        if src_dir:
                            extra, more = act_strip(src_dir, variant, 'tb')
                            act.alpha_composite(extra)
                            flags += more
                        items.append((walk, act, flags))
                        names.append(variant)
                elif src_dir and license_ok:
                    for variant, path in find_walk_files(sheets, rel).items():
                        walk = convert_walk_sheet(path)
                        if walk is None:
                            continue
                        key = safe_id(variant) if variant else 'default'
                        act, flags = act_strip(src_dir, key, 'shtb')
                        items.append((walk, act, flags))
                        names.append(key)
                    used_new = used_new or bool(items)
                if items:
                    stem = f'{slot}/{part_id}' + (f'__{lk}' if lk != 'layer_1' else '') + f'__{body}'
                    files_out[body] = dict(zip(names, packer.add(stem, items)))
            if files_out:
                out_layers.append({'zPos': info['zPos'], 'files': files_out})

        if not out_layers:
            skipped.append(part_id)
            continue
        credit_ids = list(old['credits']) if old else []
        if used_new:
            for c in new_credits:
                key = c['file'] or part_id
                credits.setdefault(key, c)
                if key not in credit_ids:
                    credit_ids.append(key)
        recolors = (d or {}).get('recolors') or {}
        part = dict(old) if old else {
            'id': part_id,
            'slot': slot,
            'lpcType': d['type_name'],
            'name': str(d.get('name') or part_id),
            'tintable': bool(recolors),
            'material': recolors.get('material') if isinstance(recolors, dict) else None,
            'extra': True,
        }
        part['bodyTypes'] = [b for b in BODIES if any(b in l['files'] for l in out_layers)]
        part['layers'] = out_layers
        part['credits'] = credit_ids
        parts.append(part)

    manifest = {
        'version': 2,
        'source': base['source'],
        'frame': base['frame'],
        'parts': parts,
        'credits': [dict(id=k, **v) for k, v in sorted(credits.items())],
    }
    with open(os.path.join(args.out, 'manifest.json'), 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, separators=(',', ':'))
    with open(os.path.join(args.out, 'actions.json'), 'w', encoding='utf-8') as f:
        json.dump(packer.actions, f, separators=(',', ':'))
    write_credits_md(os.path.join(args.out, 'CREDITS.md'), manifest)
    total = sum(len(fs) for _, _, fs in os.walk(args.out))
    size = sum(os.path.getsize(os.path.join(r, n)) for r, _, fs in os.walk(args.out) for n in fs)
    print(f'parts={len(parts)} (new {sum(1 for p in parts if p.get("extra"))}) files={total} size={size / 1e6:.1f}MB')
    print(f'skipped={len(skipped)}', ' '.join(skipped))
    print('unknown types', sorted(unknown))
    return 0


if __name__ == '__main__':
    sys.exit(main())
