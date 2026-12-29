"""등급별 배치. 배치 단위 1 = 게임 1.3px. 같은 등급의 도시는 문화권이 달라도 이 배치를 같이 쓴다.
사용: python layouts.py <작업 폴더>  →  layout_<tier>.json"""
import json, os, sys
D = sys.argv[1]; os.makedirs(D, exist_ok=True)

def H(x, f, w, d, wall=50, roof=46, kind='tile', **k):
    return dict(x=x, front=f, w=w, d=d, wall=wall, roof=roof, kind=kind, **k)

def capital():
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'layout.json'), encoding='utf-8') as f:
        L = json.load(f)
    L['roads'] = [[[[-200, 560], [2300, 560]], 84], [[[-200, 850], [2300, 850]], 74], [[[-200, 285], [700, 285]], 46], [[[1390, 285], [2300, 285]], 46],
                  [[L['center'], [1046, 1500]], 70], [[[-200, 1050], [2300, 1050]], 36], [[[225, 100], [225, 1060]], 34], [[[475, 100], [480, 1060]], 34],
                  [[[1620, 100], [1625, 1060]], 34], [[[1868, 100], [1868, 1060]], 34], [[[760, 330], [1332, 330]], 70]]
    L['fields'] = [[520, 330], [30, 300], [1520, 330], [1930, 306], [30, 900], [1930, 900]]
    L['steps'] = [[836, 262, 1256, 296, 6], [1000, 296, 1092, 308, 3]]
    L['npc'] = [[330, 480], [760, 470], [1300, 480], [1770, 480], [880, 420], [1210, 420], [1180, 680], [900, 640], [600, 470], [120, 480], [500, 770], [1500, 770]]
    L['tiles'] = {'xs': [0, 1044, 2088], 'ys': [0, 544], 'tw': 1176, 'th': 784}
    L['cols'], L['rows'] = 68, 38
    return L

def small(cols, rows, rise, out, xs, houses, plaza, trees, blossoms, bushes, lamps, stalls, barrels, benches, towers, fences, fields):
    w, h = round(cols * 40 / 1.3), round(rows * 40 / 1.3)
    cx = w // 2
    center = [cx, 420]
    roads = [[[[-200, 248], [w + 200, 248]], 40], [[[-200, 446], [w + 200, 446]], 56], [[[-200, 650], [w + 200, 650]], 30], [[center, [cx, h + 300]], 56]]
    roads += [[[[hs['x'] - hs['w'] / 2, hs['front'] + 20], [hs['x'] + hs['w'] / 2, hs['front'] + 20]], 30] for hs in houses[1:]]
    main = houses[0]
    return dict(scale=1.3, w=w, h=h, rise=rise, out=out, center=center, plaza=plaza, fountain=center, houses=houses, doors=len(houses), corr=[],
                trees=trees, blossoms=blossoms, bushes=bushes, lamps=lamps, walls=[], fences=fences, barrels=barrels, benches=benches, stalls=stalls,
                gate=[cx, h - 46, 150], rampart=[h - 46, 30, 30], gatehouse=False, towers=towers, roads=roads, fields=fields,
                steps=[[cx - 90, main['front'], cx + 90, main['front'] + 22, 6]],
                npc=[[cx - 110, 330], [cx + 110, 330], [cx - 160, 470], [cx + 160, 470], [cx - 60, 545], [cx + 70, 540], [170, 450], [w - 170, 450], [cx, 300], [220, 260], [w - 220, 260], [cx + 110, 640]],
                tiles={'xs': xs, 'ys': [0], 'tw': 1176, 'th': 784}, cols=cols, rows=rows)

LOW = dict(wall=34, roof=30)

def front(x, f, w, kind='tile'):
    return H(x, f, w, 62, LOW['wall'], LOW['roof'], kind)

def town():
    hs = [H(431, 218, 210, 100, 56, 58), H(140, 194, 150, 74), H(722, 194, 150, 74), H(122, 404, 144, 72, 46, 44, 'thatch'), H(740, 404, 144, 72, 48, 44),
          front(108, 612, 134), front(262, 618, 120), front(600, 618, 120, 'thatch'), front(754, 612, 134)]
    return small(28, 24, 132, [1176, 784], [0], hs, 100,
                 [[34, 280, 80, 30], [284, 170, 76, 28], [578, 170, 76, 28], [828, 280, 80, 30], [34, 500, 76, 28], [828, 500, 76, 28]],
                 [[268, 330, 80, 32], [594, 330, 80, 32]], [[322, 224, 12], [540, 224, 12], [40, 660, 13], [822, 660, 13]],
                 [[320, 476], [542, 476], [250, 290], [612, 290]], [[214, 450, 0], [648, 450, 1]], [[200, 214], [662, 214], [214, 404]],
                 [[358, 420], [504, 420]], [34, 828], [[196, 300, 70, 6, 18], [596, 300, 70, 6, 18]], [[34, 232], [748, 232]])

def city():
    hs = [H(892, 222, 260, 104, 60, 62, red=1)]
    hs += [H(x, 196, 156, 76) for x in (130, 326, 522, 1262, 1458, 1654)]
    hs += [H(x, 404, 152, 74, 50, 46, k) for x, k in ((122, 'thatch'), (326, 'tile'), (526, 'tile'), (1258, 'tile'), (1458, 'tile'), (1662, 'thatch'))]
    hs += [front(x, 614, 140, k) for x, k in ((128, 'tile'), (332, 'thatch'), (536, 'tile'), (1248, 'tile'), (1452, 'thatch'), (1656, 'tile'))]
    return small(58, 24, 187, [2220, 784], [0, 1044], hs, 134,
                 [[28, 280, 80, 30], [228, 280, 76, 28], [424, 280, 76, 28], [1360, 280, 76, 28], [1556, 280, 76, 28], [1756, 280, 80, 30], [30, 500, 76, 28], [1756, 500, 76, 28], [756, 620, 76, 28], [1028, 620, 76, 28]],
                 [[720, 336, 84, 34], [1064, 336, 84, 34], [430, 500, 80, 32], [1356, 500, 80, 32]],
                 [[752, 228, 13], [1032, 228, 13], [40, 668, 13], [1745, 668, 13], [228, 506, 12], [1556, 506, 12]],
                 [[748, 476], [1036, 476], [226, 300], [1558, 300], [780, 640], [1004, 640]],
                 [[228, 452, 1], [428, 448, 0], [1358, 448, 1], [1558, 452, 0]], [[228, 214], [424, 404], [1360, 214], [1556, 404]],
                 [[814, 420], [970, 420], [892, 552]], [34, 590, 1195, 1751], [[216, 320, 70, 6, 18], [1500, 320, 70, 6, 18]], [[640, 232], [1060, 232]])

def sky():
    # 신계: 도시 배치에 대신전 폭만 넓히고, 위쪽 하늘을 늘린 21:9 한 장
    L = city()
    L['houses'][0].update(w=520, d=140)
    return dict(L, rise=323, out=[2220, 952], tiles={'xs': [0], 'ys': [0], 'tw': 2220, 'th': 952})

def skyc():
    # 신계 큰 신전(태양·월광·거처): 수도 배치에서 복도·담장을 걷고 대신전을 넓힘. 6조각
    L = capital()
    L['houses'][0].update(w=560, d=140)
    return dict(L, corr=[], walls=[], gatehouse=False, rise=303, out=[3264, 1568], tiles={'xs': [0, 1044, 2088], 'ys': [0, 686], 'tw': 1176, 'th': 882})

def tin():
    # 신전 안: 건물 7채(이름은 게임의 신전 건물 id), 빛의 못, 수도 크기 6조각
    L = skyc()
    hs = [H(x, f, w, d, id=i) for i, x, f, w, d in (
        ('grand_altar', 1046, 318, 500, 150), ('guardian_sanctum', 430, 384, 270, 120), ('knight_barracks', 1610, 372, 300, 120),
        ('reception_hall', 318, 650, 380, 110), ('foreign_pavilion', 1832, 728, 232, 140), ('divine_forge', 420, 1030, 260, 110),
        ('elemental_shrine', 1642, 996, 290, 190))]
    c = [1046, 690]
    mirror = lambda p: [2092 - p[0], p[1]]
    pool = [[[612, 462], [800, 462], [848, 510], [848, 560], [736, 590], [612, 540]], [[612, 800], [736, 764], [848, 804], [848, 866], [790, 916], [612, 916]]]
    pools = pool + [[mirror(q) for q in p][::-1] for p in pool]
    roads = [[[c, [1046, 1500]], 120], [[c, [1046, 330]], 130], [[c, [430, 430]], 56], [[c, [1662, 430]], 56], [[[320, 726], [1772, 732]], 64],
             [[c, [470, 1028]], 56], [[c, [1622, 1028]], 56]]
    lamps = [[x, y] for x in (960, 1132) for y in (470, 900, 1010)]
    trees = [[x, y, 0, 0] for x in (70, 2022) for y in (270, 520, 820, 1060)]
    return dict(L, precinct=True, houses=hs, doors=7, center=c, fountain=c, plaza=218, roads=roads, pools=pools, lamps=lamps, trees=trees,
                blossoms=[[x, y, 0, 0] for x, y in ((206, 500), (1886, 500), (206, 840), (1886, 840), (730, 1050), (1362, 1050))], bushes=[],
                stalls=[], barrels=[], benches=[], fences=[], fields=[], towers=[], steps=[])

for name, fn in (('capital', capital), ('city', city), ('town', town), ('sky', sky), ('skyc', skyc), ('tin', tin)):
    with open(f'{D}/layout_{name}.json', 'w', encoding='utf-8') as f:
        json.dump(fn(), f)
    print(name, 'ok')
