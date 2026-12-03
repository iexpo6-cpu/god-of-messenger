"""
LPC Tile Atlas(OpenGameArt, CC-BY-SA 3.0 / GPL 3.0)를 Tiled 타일셋으로 만들고 샘플 마을을 그린다.

- src/public/maps/tilesets/lpc_terrain.png / lpc_base.png : 원본 아틀라스 (32px, 32x32칸)
- lpc_terrain.tsj : 지형 브러시(Wang corner set) + 충돌 속성
- lpc_base.tsj    : 건물·소품 (속성 없음, 충돌은 collision 레이어로 칠한다)
- sample_village.tmj : LPC 지형으로 그린 샘플 마을

실행 순서: python scripts/tiled/build_starter_tileset.py  (starter 타일셋·신전)
          python scripts/tiled/build_lpc_tileset.py      (LPC 타일셋·마을)
크레딧: src/public/maps/tilesets/LPC_ATTRIBUTION.txt, CREDITS.md
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_starter_tileset import OUT, STARTER_TILESET_REF, TS, MapBuilder  # noqa: E402

TILESETS = OUT / "tilesets"
ATLAS_COLS = 32
STARTER_COUNT = 96  # starter.tsj tilecount (8x12)
LPC_TERRAIN_FIRSTGID = 1 + STARTER_COUNT
LPC_BASE_FIRSTGID = LPC_TERRAIN_FIRSTGID + ATLAS_COLS * ATLAS_COLS


def tid(x: int, y: int) -> int:
    return y * ATLAS_COLS + x


# LPC 표준 지형 묶음(3칸 x 6칸) 왼쪽 위 좌표
# overlay: 바깥이 투명 (다른 바닥 위에 덧칠)
# pair   : 바깥이 다른 지형으로 채워져 있음 (outside 색 = 2)
OVERLAY_BLOCKS = [
    ("풀", "#4caf50", 21, 0),
    ("꽃밭", "#a3e635", 21, 6),
    ("진한 풀", "#166534", 6, 24),
    ("흙길", "#d6a35c", 15, 0),
    ("진흙", "#7c4a2d", 18, 0),
    ("붉은 흙", "#8b3a2a", 3, 26),
    ("모래", "#facc15", 0, 9),
    ("용암", "#f97316", 15, 6),
    ("자갈", "#374151", 18, 6),
]
PAIR_BLOCKS = [
    # (이름, 안쪽 지형, 바깥 지형, x, y, 채움줄이 바깥 지형인지)
    ("연못", ("물", "#0ea5e9"), ("물가 풀", "#22c55e"), 6, 9, False),
    ("모래섬", ("모래", "#facc15"), ("바다", "#0369a1"), 3, 9, True),
]

# (TL, TR, BR, BL) -> 묶음 안 상대 좌표
PATTERNS = {
    (0, 0, 1, 0): (0, 2), (0, 0, 1, 1): (1, 2), (0, 0, 0, 1): (2, 2),
    (0, 1, 1, 0): (0, 3), (1, 1, 1, 1): (1, 3), (1, 0, 0, 1): (2, 3),
    (0, 1, 0, 0): (0, 4), (1, 1, 0, 0): (1, 4), (1, 0, 0, 0): (2, 4),
    (1, 1, 0, 1): (1, 0), (1, 1, 1, 0): (2, 0), (1, 0, 1, 1): (1, 1), (0, 1, 1, 1): (2, 1),
}

# 충돌 타일 (지형 아틀라스 좌표)
SOLID_TERRAIN = set()
SOLID_TERRAIN |= {tid(x, 14) for x in (3, 4, 5, 6, 7, 8)}  # 물 채움
SOLID_TERRAIN |= {tid(7, 12)}  # 연못 가운데
SOLID_TERRAIN |= {tid(x, 17) for x in (21, 22, 23)}  # 물
SOLID_TERRAIN |= {tid(x, 11) for x in (15, 16, 17)}  # 용암 채움
SOLID_TERRAIN |= {tid(30, 4), tid(31, 4)}  # 소나무 밑동
SOLID_TERRAIN |= {tid(30, 31)}  # 둥근 나무 밑동
SOLID_TERRAIN |= {tid(27, 31), tid(28, 31)}  # 작은 나무 밑동
SOLID_TERRAIN |= {tid(x, y) for x in (24, 25, 26, 27, 28, 29) for y in (13, 14)}  # 덤불
SOLID_TERRAIN |= {tid(x, 22) for x in (26, 27, 28, 29)}  # 갈색 바위
SOLID_TERRAIN |= {tid(x, 24) for x in (27, 28)}  # 검은 바위


def wangid(tl: int, tr: int, br: int, bl: int) -> list[int]:
    # Tiled 순서: top, top-right, right, bottom-right, bottom, bottom-left, left, top-left
    return [0, tr, 0, br, 0, bl, 0, tl]


def build_wangsets() -> list[dict]:
    sets = []
    for name, color, bx, by in OVERLAY_BLOCKS:
        tiles = []
        for pat, (dx, dy) in PATTERNS.items():
            tiles.append({"tileid": tid(bx + dx, by + dy), "wangid": wangid(*pat)})
        for dx in range(3):  # 채움 변형
            tiles.append({"tileid": tid(bx + dx, by + 5), "wangid": wangid(1, 1, 1, 1)})
        sets.append({
            "name": name,
            "class": "",
            "tile": tid(bx + 1, by + 3),
            "type": "corner",
            "colors": [{"name": name, "class": "", "color": color, "tile": tid(bx + 1, by + 3), "probability": 1}],
            "wangtiles": tiles,
        })
    for name, inner, outer, bx, by, fill_is_outer in PAIR_BLOCKS:
        tiles = []
        for pat, (dx, dy) in PATTERNS.items():
            tiles.append({"tileid": tid(bx + dx, by + dy), "wangid": wangid(*[1 if v else 2 for v in pat])})
        fill = 2 if fill_is_outer else 1
        for dx in range(3):
            tiles.append({"tileid": tid(bx + dx, by + 5), "wangid": wangid(fill, fill, fill, fill)})
        sets.append({
            "name": name,
            "class": "",
            "tile": tid(bx + 1, by + 3),
            "type": "corner",
            "colors": [
                {"name": inner[0], "class": "", "color": inner[1], "tile": tid(bx + 1, by + 3), "probability": 1},
                {"name": outer[0], "class": "", "color": outer[1], "tile": tid(bx, by + 2), "probability": 1},
            ],
            "wangtiles": tiles,
        })
    return sets


def write_tilesets() -> None:
    terrain = {
        "type": "tileset",
        "version": "1.10",
        "tiledversion": "1.11.0",
        "name": "lpc_terrain",
        "image": "lpc_terrain.png",
        "imagewidth": 1024,
        "imageheight": 1024,
        "tilewidth": TS,
        "tileheight": TS,
        "tilecount": ATLAS_COLS * ATLAS_COLS,
        "columns": ATLAS_COLS,
        "margin": 0,
        "spacing": 0,
        "properties": [{"name": "license", "type": "string", "value": "CC-BY-SA 3.0 / GPL 3.0 (LPC) - LPC_ATTRIBUTION.txt"}],
        "tiles": [
            {"id": t, "properties": [{"name": "collides", "type": "bool", "value": True}]}
            for t in sorted(SOLID_TERRAIN)
        ],
        "wangsets": build_wangsets(),
    }
    base = {
        "type": "tileset",
        "version": "1.10",
        "tiledversion": "1.11.0",
        "name": "lpc_base",
        "image": "lpc_base.png",
        "imagewidth": 1024,
        "imageheight": 1024,
        "tilewidth": TS,
        "tileheight": TS,
        "tilecount": ATLAS_COLS * ATLAS_COLS,
        "columns": ATLAS_COLS,
        "margin": 0,
        "spacing": 0,
        "properties": [{"name": "license", "type": "string", "value": "CC-BY-SA 3.0 / GPL 3.0 (LPC) - LPC_ATTRIBUTION.txt"}],
    }
    (TILESETS / "lpc_terrain.tsj").write_text(json.dumps(terrain, ensure_ascii=False, indent=1), encoding="utf-8")
    (TILESETS / "lpc_base.tsj").write_text(json.dumps(base, ensure_ascii=False, indent=1), encoding="utf-8")


# ---------------------------------------------------------------- 샘플 마을


def tg(x: int, y: int) -> int:
    """지형 아틀라스 좌표 -> 맵 gid"""
    return LPC_TERRAIN_FIRSTGID + tid(x, y)


class CornerMask:
    def __init__(self, w: int, h: int):
        self.w = w
        self.h = h
        self.c = [[0] * (w + 1) for _ in range(h + 1)]

    def rect(self, x0: int, y0: int, x1: int, y1: int) -> "CornerMask":
        """칸 (x0..x1, y0..y1)을 칠한다 (꼭짓점 기준)"""
        for y in range(max(0, y0), min(self.h, y1 + 1) + 1):
            for x in range(max(0, x0), min(self.w, x1 + 1) + 1):
                self.c[y][x] = 1
        return self

    def corners(self, x: int, y: int) -> tuple[int, int, int, int]:
        return (self.c[y][x], self.c[y][x + 1], self.c[y + 1][x + 1], self.c[y + 1][x])


def paint_overlay(m: MapBuilder, layer: str, mask: CornerMask, bx: int, by: int, seed: int = 0) -> None:
    for y in range(m.h):
        for x in range(m.w):
            pat = mask.corners(x, y)
            if pat == (0, 0, 0, 0):
                continue
            if pat == (1, 1, 1, 1):
                gid = tg(bx + (x * 7 + y * 3 + seed) % 3, by + 5) if (x * 13 + y * 7 + seed) % 5 == 0 else tg(bx + 1, by + 3)
            else:
                dx, dy = PATTERNS.get(pat, (1, 3))  # 대각선 모양은 없으므로 채움으로
                gid = tg(bx + dx, by + dy)
            m.put_gid(layer, x, y, gid)


def paint_pair(m: MapBuilder, layer: str, mask: CornerMask, bx: int, by: int) -> list[tuple[int, int]]:
    """안쪽 지형(1)을 칠하고, 네 꼭짓점이 모두 안쪽인 칸 목록을 돌려준다"""
    full = []
    for y in range(m.h):
        for x in range(m.w):
            pat = mask.corners(x, y)
            if pat == (0, 0, 0, 0):
                continue
            dx, dy = PATTERNS.get(pat, (1, 3))
            m.put_gid(layer, x, y, tg(bx + dx, by + dy))
            if pat == (1, 1, 1, 1):
                full.append((x, y))
    return full


def lpc_prop(m: MapBuilder, x: int, y: int, sx: int, sy: int, w: int, h: int, above_rows: int) -> None:
    """지형 아틀라스의 (sx, sy)부터 w x h칸 소품. 위쪽 above_rows줄은 캐릭터 위(above)."""
    for dy in range(h):
        for dx in range(w):
            layer = "above" if dy < above_rows else "decor"
            m.put_gid(layer, x + dx, y + dy, tg(sx + dx, sy + dy))


def pine(m: MapBuilder, x: int, y: int) -> None:
    lpc_prop(m, x, y, 30, 0, 2, 5, 3)


def round_tree(m: MapBuilder, x: int, y: int) -> None:
    lpc_prop(m, x, y, 29, 28, 3, 4, 3)


def small_tree(m: MapBuilder, x: int, y: int) -> None:
    lpc_prop(m, x, y, 27, 29, 2, 3, 2)


def bush(m: MapBuilder, x: int, y: int) -> None:
    lpc_prop(m, x, y, 24, 12, 3, 3, 1)


def rock(m: MapBuilder, x: int, y: int) -> None:
    lpc_prop(m, x, y, 26, 21, 2, 2, 0)


def build_village() -> dict:
    ids = json.loads((TILESETS / "starter_ids.json").read_text(encoding="utf-8"))
    W, H = 30, 20
    m = MapBuilder(
        ids, W, H,
        layer_names=("ground", "path", "decor", "above", "collision"),
        tilesets=[
            STARTER_TILESET_REF,
            {"firstgid": LPC_TERRAIN_FIRSTGID, "source": "tilesets/lpc_terrain.tsj"},
            {"firstgid": LPC_BASE_FIRSTGID, "source": "tilesets/lpc_base.tsj"},
        ],
    )
    # 바닥: 풀 채움(변형 섞기)
    for y in range(H):
        for x in range(W):
            v = (x * 13 + y * 7) % 6
            m.put_gid("ground", x, y, tg(21 + v % 3, 5) if v < 2 else tg(22, 3))

    # 연못 (물 + 물가 풀). 네 꼭짓점이 다 물인 칸은 못 지나간다
    pond = CornerMask(W, H).rect(3, 3, 7, 6)
    for (x, y) in paint_pair(m, "ground", pond, 6, 9):
        m.put("collision", x, y, "collision")

    # 흙길 + 광장
    path = CornerMask(W, H)
    path.rect(14, 4, 15, H - 1)
    path.rect(5, 10, 24, 11)
    path.rect(11, 7, 18, 13)
    paint_overlay(m, "path", path, 15, 0)
    # 꽃 (경계 없는 꽃 타일을 바닥에 흩뿌림)
    for i, (x, y) in enumerate([(1, 8), (2, 8), (1, 9), (3, 9), (2, 10), (21, 13), (22, 13), (21, 14), (6, 16), (7, 17), (25, 16), (26, 17)]):
        m.put_gid("ground", x, y, tg(21 + i % 3, 11))

    # 신전 건물 (starter 돌벽) - 문은 (14~15, 3)
    m.fill("decor", 11, 1, 18, 3, "stone_wall")
    m.put("decor", 14, 3, None)
    m.put("decor", 15, 3, None)
    m.fill("path", 14, 3, 15, 3, "royal_carpet")

    # 나무·덤불·바위 (LPC)
    for (x, y) in [(1, -2), (8, -2), (20, -2), (26, -2), (0, 12), (27, 13), (4, 14), (23, 14)]:
        pine(m, x, y)
    round_tree(m, 26, 7)
    small_tree(m, 9, 4)
    small_tree(m, 1, 17)
    bush(m, 8, 15)
    bush(m, 18, 16)
    rock(m, 5, 12)

    # starter 소품
    m.prop(22, 9, "well")
    m.prop(9, 7, "lantern_post")
    m.prop(19, 7, "lantern_post")
    m.prop(17, 14, "notice_board")
    m.prop(24, 4, "treasure_chest")
    m.prop(11, 15, "crate")

    # 이벤트 오브젝트
    m.point("spawn", "from_outskirts", 14.5, H - 2, dir="up")
    m.point("spawn", "from_shrine", 14.5, 5)
    m.obj("warp", "to_outskirts", 14, H - 1, TS * 2, TS, target="@return", label="외곽으로")
    m.obj("warp", "to_shrine", 14, 3, TS * 2, TS, map="sample_shrine", spawn="entrance", label="신전 안으로")
    m.point("npc", "마을 소녀", 12, 9, role="주민", gender="female",
            dialog="어서 와요! 이 마을은 Tiled로 그린 첫 번째 맵이래요.\n위쪽 신전에도 들어가 보세요.")
    m.point("npc", "경비병", 16.5, 17, role="경비병", gender="male", dir="up",
            dialog="외곽으로 돌아가려면 남쪽 입구로 나가면 됩니다.")
    m.obj("sign", "안내판", 17, 14, TS * 2, TS * 2, text="【안내】\n북쪽: 바람의 신전\n남쪽: 도시 외곽")
    m.obj("chest", "보물상자", 24, 4, TS * 2, TS * 2, chestId="sample_village_chest_1", gold=100)
    return m.to_tmj({"displayName": "바람결 마을 (샘플)"})


def main() -> None:
    write_tilesets()
    (OUT / "sample_village.tmj").write_text(json.dumps(build_village(), ensure_ascii=False), encoding="utf-8")
    print("LPC tilesets + sample_village ->", OUT)


if __name__ == "__main__":
    main()
