"""새 맵 그림 자동 점검.

  python -I scripts/assetcheck/check_maps.py [--all | 파일...] [--root 워크트리] [--write-baseline]

기본은 git 에서 바뀐(수정·새로 추가된) 맵 그림만 검사한다. --all 은 전체(수 분 걸림).
검사 항목
  1. 제미나이 별(✦) 워터마크가 남아 있는지 (이미 알려진 곳은 known_stars.txt 에 있어 건너뛴다)
  2. 가림 마스크 파일이 그림과 같은 크기인지
  3. 마스크 파일은 있는데 게임 코드의 마스크 목록(Set)에 이름이 없는지 / 목록에는 있는데 파일이 없는지
오류가 있으면 종료 코드 1. 경고(마스크가 없는 그림 등)는 종료 코드에 영향 없다.
검사 대상 폴더: src/public/maps/**, src/public/assets/visuals/base_maps/** (occ, tilesets 폴더는 제외)
"""
import sys, os, re, glob, json, subprocess
from multiprocessing import Pool

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import wmlib  # noqa: E402
import ncc  # noqa: E402

DS = 2
WIDTHS = [40, 48, 58, 68]
HPK = 11
STAR_SCORE = 0.5  # 이 값 이상이면 별로 본다 (실제 별은 0.5 이상, 그림 속 비슷한 모양은 대부분 그보다 낮다)
IMG_EXT = ('.webp', '.png', '.jpg', '.jpeg')
SCAN_DIRS = ['src/public/maps', 'src/public/assets/visuals/base_maps']


def star_score(path):
    """그림에서 가장 별 같은 자리의 점수. (점수, x, y) 를 돌려준다."""
    try:
        im = Image.open(path).convert('RGB')
        W, H = im.size
        a = np.asarray(im.resize((W // DS, H // DS), Image.BOX)).astype(np.float32)
        ahp = np.stack([a[..., k] - wmlib.box_blur(a[..., k], HPK) for k in range(3)], -1) + 128.0
        best = (0.0, 0, 0)
        for wd in WIDTHS:
            T = ncc.resized_template(wd / DS)
            Thp = T - wmlib.box_blur(T, HPK)
            Thp = Thp - Thp.min()
            lp, c = ncc.ncc_maps(a, T)
            hp, _ = ncc.ncc_maps(ahp, Thp)
            comb = np.sqrt(np.maximum(lp, 0) * np.maximum(hp, 0))
            iy, ix = np.unravel_index(np.argmax(comb), comb.shape)
            if comb[iy, ix] > best[0]:
                best = (float(comb[iy, ix]), int((ix + c) * DS), int((iy + c) * DS))
        return path, best, None
    except Exception as e:  # 읽을 수 없는 그림은 오류로 알린다
        return path, None, str(e)


def rel_of(root, p):
    return os.path.relpath(p, root).replace(os.sep, '/')


def is_target(rel):
    low = rel.lower()
    if not low.endswith(IMG_EXT):
        return False
    if '/occ/' in low or '/tilesets/' in low:
        return False
    return any(low.startswith(d + '/') for d in SCAN_DIRS)


def changed_files(root):
    out = subprocess.run(['git', '-C', root, 'status', '--porcelain', '--untracked-files=all', '--'] + SCAN_DIRS,
                         capture_output=True, text=True, encoding='utf-8').stdout
    files = []
    for line in out.splitlines():
        rel = line[3:].strip().strip('"')
        if ' -> ' in rel:
            rel = rel.split(' -> ')[-1]
        if is_target(rel) and os.path.exists(os.path.join(root, rel)):
            files.append(rel)
    return sorted(set(files))


def all_files(root):
    files = []
    for d in SCAN_DIRS:
        for p in glob.glob(os.path.join(root, d.replace('/', os.sep), '**', '*'), recursive=True):
            rel = rel_of(root, p)
            if is_target(rel):
                files.append(rel)
    return sorted(files)


# 마스크 목록(Set) -> 마스크 파일 위치 규칙
# (서비스 파일, Set 이름, 이름을 마스크 파일 경로로 바꾸는 함수)
PUB = 'src/public/'
SETS = [
    ('illustratedSchoolMaps.ts', 'SCHOOL_OCC_KEYS', lambda k: [f'{PUB}maps/school/occ/{k}.png', f'{PUB}maps/school/occ/{k}_depth.png']),
    ('illustratedDistrictMaps.ts', 'DISTRICT_OCC_KEYS', lambda k: [f'{PUB}maps/district/occ/{k}.png', f'{PUB}maps/district/occ/{k}_depth.png']),
    ('illustratedFactionMaps.ts', 'FACTION_OCC_KEYS', lambda k: [f'{PUB}maps/faction/occ/{k}.png', f'{PUB}maps/faction/occ/{k}_depth.png']),
    ('illustratedAreaMaps.ts', 'AREA_OCC_KEYS', lambda k: [f'{PUB}maps/{k.split("/")[0]}/occ/{k.split("/")[1]}.png', f'{PUB}maps/{k.split("/")[0]}/occ/{k.split("/")[1]}_depth.png']),
    ('illustratedAreaMaps.ts', 'CITY_GATE_OCC_GROUPS', lambda k: [f'{PUB}maps/city_gate/occ/gate_{k}.png', f'{PUB}maps/city_gate/occ/gate_{k}_depth.png']),
    ('illustratedBaseMaps.ts', 'BASE_OCC_KEYS', lambda k: [f'{PUB}assets/visuals/base_maps/occ/base_{k}.png', f'{PUB}assets/visuals/base_maps/occ/base_{k}_depth.png']),
    ('illustratedCityMaps.ts', 'CULTURE_OCC_MASKS', lambda k: [f'{PUB}maps/city/occ/{k}.png']),
    ('illustratedFacilityMaps.ts', 'FACILITY_OCC_MASKS', lambda k: [f'{PUB}maps/facility/occ/{k}.png']),
]


def parse_set(src, name):
    m = re.search(r'export const ' + name + r'\b[^=]*=\s*new Set<string>\(\[(.*?)\]\)', src, re.S)
    if not m:
        return None
    return re.findall(r"'([^']+)'", m.group(1))


def check_registration(root):
    """마스크 목록(Set)과 실제 마스크 파일이 서로 맞는지 본다. (오류 목록, 경고 목록)"""
    errors, warns = [], []
    registered_files = set()
    for svc, name, to_files in SETS:
        p = os.path.join(root, 'src', 'services', svc)
        if not os.path.exists(p):
            warns.append(f'{svc} 없음 (점검 건너뜀)')
            continue
        keys = parse_set(open(p, encoding='utf-8').read(), name)
        if keys is None:
            warns.append(f'{svc} 에서 {name} 를 못 찾음 (이름이 바뀌었으면 check_maps.py 의 SETS 를 고친다)')
            continue
        for k in keys:
            for f in to_files(k):
                registered_files.add(f)
                if f.endswith('_depth.png') and name in ('CULTURE_OCC_MASKS', 'FACILITY_OCC_MASKS'):
                    continue
                if not os.path.exists(os.path.join(root, f)):
                    errors.append(f'{name} 에 "{k}" 가 있는데 파일이 없음: {f}')
    # 파일은 있는데 목록에 없는 마스크 (신전·신계 도시 등 다른 방식으로 켜지는 폴더는 제외)
    skip = ('maps/sacred/occ/', 'maps/city/occ/sacred_', 'maps/city/occ_')
    for d in SCAN_DIRS:
        for p in glob.glob(os.path.join(root, d.replace('/', os.sep), '**', 'occ', '*.png'), recursive=True):
            rel = rel_of(root, p)
            if any(s in rel for s in skip) or rel.endswith('_depth.png'):
                continue
            if rel not in registered_files:
                warns.append(f'마스크 파일이 있지만 목록에 없음(게임이 안 씀): {rel}')
    return errors, warns


def check_mask_sizes(root, rels):
    errors, warns = [], []
    for rel in rels:
        folder, name = os.path.split(rel)
        stem = os.path.splitext(name)[0]
        for suffix in ('', '_depth'):
            mp = os.path.join(root, folder.replace('/', os.sep), 'occ', stem + suffix + '.png')
            if not os.path.exists(mp):
                continue
            try:
                ms = Image.open(mp).size
                gs = Image.open(os.path.join(root, rel.replace('/', os.sep))).size
            except Exception as e:
                errors.append(f'{rel}: 마스크를 읽을 수 없음 ({e})')
                continue
            if ms != gs:
                # 1~2픽셀 차이는 게임이 마스크를 그림 크기에 맞춰 늘려 쓰므로 눈에 안 띈다 (경고만)
                if abs(ms[0] - gs[0]) <= 2 and abs(ms[1] - gs[1]) <= 2:
                    warns.append(f'{rel}: 마스크 크기 {ms} 가 그림 크기 {gs} 와 1~2픽셀 다름 ({stem + suffix}.png)')
                else:
                    errors.append(f'{rel}: 마스크 크기 {ms} 가 그림 크기 {gs} 와 다름 ({stem + suffix}.png)')
    return errors, warns


def main():
    args = sys.argv[1:]
    root = os.getcwd()
    if '--root' in args:
        i = args.index('--root')
        root = args[i + 1]
        del args[i:i + 2]
    write_base = '--write-baseline' in args
    if write_base:
        args.remove('--write-baseline')
    do_all = '--all' in args or write_base
    if '--all' in args:
        args.remove('--all')
    known_path = os.path.join(HERE, 'known_stars.txt')
    known = set(l.strip() for l in open(known_path, encoding='utf-8')) if os.path.exists(known_path) else set()
    if args:
        rels = [a.replace('\\', '/') for a in args]
    elif do_all:
        rels = all_files(root)
    else:
        rels = changed_files(root)
    print(f'검사할 그림 {len(rels)}장' + ('' if do_all or args else ' (바뀐 것만, 전체는 --all)'))
    errors, warns = [], []
    stars = []
    if rels:
        with Pool(min(7, os.cpu_count() or 4)) as pool:
            for path, best, err in pool.imap_unordered(star_score, [os.path.join(root, r.replace('/', os.sep)) for r in rels], chunksize=2):
                rel = rel_of(root, path)
                if err:
                    errors.append(f'{rel}: 그림을 읽을 수 없음 ({err})')
                elif best[0] >= STAR_SCORE:
                    stars.append((rel, best))
    stars.sort()
    if write_base:
        open(known_path, 'w', encoding='utf-8').write('\n'.join(r for r, _ in stars) + '\n')
        print(f'알려진 별 {len(stars)}곳을 known_stars.txt 에 기록했다.')
    else:
        for rel, (sc, x, y) in stars:
            if rel in known:
                continue
            errors.append(f'{rel}: 제미나이 별 워터마크가 남아 있는 듯함 (점수 {sc:.2f}, 위치 {x},{y})')
    e1, w1 = check_mask_sizes(root, rels)
    errors += e1
    warns += w1
    e2, w2 = check_registration(root)
    errors += e2
    warns += w2
    for w in warns:
        print('경고:', w)
    for e in errors:
        print('오류:', e)
    print(f'결과: 오류 {len(errors)}, 경고 {len(warns)}' + (f', 알려진 별 {len([1 for r, _ in stars if r in known])}곳은 건너뜀' if known and not write_base else ''))
    sys.exit(1 if errors else 0)


if __name__ == '__main__':
    main()
