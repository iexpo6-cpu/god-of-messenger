"""9개 배치(등급 × 지붕) 렌더 후 조각으로 자른다. 동시에 3개. 사용: python render.py <repo> <작업 폴더>"""
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
R, W = sys.argv[1] + '/scripts/blend_city', sys.argv[2]
BL = r'C:\Program Files\Blender Foundation\Blender 5.1\blender.exe'
subprocess.run([sys.executable, R + '/layouts.py', W], check=True)

def one(job):
    tier, fam = job
    d = f'{W}/{fam}_{tier}'; os.makedirs(d, exist_ok=True)
    lay = f'{W}/layout_{tier}.json'; L = json.load(open(lay))
    if not os.path.exists(d + '/base.png'):
        subprocess.run([sys.executable, R + '/ground.py', lay, d + '/ground.png', fam], check=True)
        log = subprocess.run([BL, '-b', '--factory-startup', '-P', R + '/scene.py', '--', lay, d, fam], capture_output=True, text=True, errors='replace')
        if not os.path.exists(d + '/base.png'):
            return f'FAIL {fam}_{tier}: ' + (log.stdout + log.stderr)[-600:]
    t = L['tiles']; c = Image.open(d + '/clay.png').convert('RGB')
    for j, y in enumerate(t['ys']):
        for i, x in enumerate(t['xs']):
            c.crop((x, y, x + t['tw'], y + t['th'])).save(f'{d}/clay_{i}{j}.png')
    return f'ok {fam}_{tier} {c.size}'

jobs = [(t, f) for t in ('town', 'city', 'capital') for f in ('hanok', 'gable', 'flat')]
with ThreadPoolExecutor(3) as ex:
    for msg in ex.map(one, jobs):
        print(msg, flush=True)
