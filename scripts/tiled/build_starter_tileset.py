"""
Tiled용 시작 타일셋(32px)과 샘플 맵을 만든다.

- 프로젝트에 이미 있는 타일·소품 이미지를 32px 격자 한 장(starter.png)으로 모은다.
- starter.tsj : Tiled 외부 타일셋 (충돌 속성 포함)
- sample_shrine.tmj : 실내 샘플 맵 (마을은 build_lpc_tileset.py)

실행: python scripts/tiled/build_starter_tileset.py
결과: src/public/maps/ 아래에 생성 (기존 파일 덮어씀)
"""
from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "src" / "public" / "assets" / "visuals" / "city_tiles"
PROPS = ASSETS / "interior_props"
TERRAIN = ASSETS / "terrain"
OUT = ROOT / "src" / "public" / "maps"
TS = 32
COLS = 8

# (이름, 경로, 충돌 여부)
TERRAIN_TILES: list[tuple[str, Path | None, bool]] = [
    ("grass", PROPS / "hunt_tile_grass.png", False),
    ("trail", PROPS / "hunt_tile_trail.png", False),
    ("elf_grass", PROPS / "hunt_tile_elf.png", False),
    ("savanna", PROPS / "hunt_tile_savanna.png", False),
    ("asia_grass", PROPS / "hunt_tile_asia.png", False),
    ("divine_ground", PROPS / "hunt_tile_divine.png", False),
    ("magye_ground", PROPS / "hunt_tile_magye.png", False),
    ("abyss_ground", PROPS / "hunt_tile_abyss.png", False),
    ("eu_ground", TERRAIN / "europe" / "ground.png", False),
    ("eu_road", TERRAIN / "europe" / "road.png", False),
    ("eu_plaza", TERRAIN / "europe" / "plaza.png", False),
    ("eu_royal_road", TERRAIN / "europe" / "royal_road.png", False),
    ("eu_wall", TERRAIN / "europe" / "wall.png", True),
    ("eu_water", TERRAIN / "europe" / "water.png", True),
    ("ea_ground", TERRAIN / "east_asia" / "ground.png", False),
    ("ea_road", TERRAIN / "east_asia" / "road.png", False),
    ("ea_plaza", TERRAIN / "east_asia" / "plaza.png", False),
    ("ea_wall", TERRAIN / "east_asia" / "wall.png", True),
    ("ea_water", TERRAIN / "east_asia" / "water.png", True),
    ("desert_ground", TERRAIN / "desert" / "ground.png", False),
    ("desert_road", TERRAIN / "desert" / "road.png", False),
    ("wood_floor", PROPS / "interior_tile_wood.png", False),
    ("marble_floor", PROPS / "interior_tile_marble.png", False),
    ("cobble_floor", PROPS / "interior_tile_cobble.png", False),
    ("slate_floor", PROPS / "interior_tile_slate.png", False),
    ("stone_wall", PROPS / "interior_tile_stone_wall.png", True),
    ("wood_wall", PROPS / "interior_tile_wood_wall.png", True),
    ("crimson_carpet", PROPS / "interior_tile_crimson_carpet.png", False),
    ("royal_carpet", PROPS / "royal_tile_carpet.png", False),
    ("royal_marble", PROPS / "royal_tile_marble.png", False),
    ("royal_wall", PROPS / "royal_tile_wall.png", True),
    ("collision", None, True),  # 충돌 레이어용 표시 타일 (게임에서는 그리지 않음)
]

# 2x2 칸(64px) 소품: 아래 두 칸은 충돌, 위 두 칸은 캐릭터 위(above) 레이어용
PROP_TILES: list[tuple[str, Path]] = [
    ("tree", PROPS / "hunt_prop_tree.png"),
    ("spirit_tree", PROPS / "hunt_prop_spirit_tree.png"),
    ("rock", PROPS / "hunt_prop_rock.png"),
    ("ruin_pillar", PROPS / "hunt_prop_ruin_pillar.png"),
    ("treasure_chest", PROPS / "treasure_chest.png"),
    ("lantern_post", PROPS / "lantern_post.png"),
    ("notice_board", PROPS / "notice_board.png"),
    ("well", PROPS / "watering_well.png"),
    ("crate", PROPS / "crate.png"),
    ("potted_plant", PROPS / "house_potted_plant.png"),
    ("camp", PROPS / "hunt_prop_camp.png"),
    ("gravestone", PROPS / "interior_gravestone.png"),
    ("memorial_altar", PROPS / "interior_memorial_altar.png"),
    ("royal_brazier", PROPS / "royal_brazier.png"),
    ("bookshelf", PROPS / "bookshelf.png"),
    ("royal_pillar", PROPS / "royal_pillar.png"),
]


def load_square(path: Path, size: int) -> Image.Image:
    im = Image.open(path).convert("RGBA")
    return im.resize((size, size), Image.LANCZOS)


def load_prop(path: Path, box: int) -> Image.Image:
    im = Image.open(path).convert("RGBA")
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    im.thumbnail((box, box), Image.LANCZOS)
    canvas = Image.new("RGBA", (box, box), (0, 0, 0, 0))
    canvas.paste(im, ((box - im.width) // 2, box - im.height), im)
    return canvas


def collision_marker() -> Image.Image:
    im = Image.new("RGBA", (TS, TS), (239, 68, 68, 110))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, TS - 1, TS - 1], outline=(239, 68, 68, 255))
    d.line([4, 4, TS - 5, TS - 5], fill=(255, 255, 255, 220), width=2)
    d.line([TS - 5, 4, 4, TS - 5], fill=(255, 255, 255, 220), width=2)
    return im


def build_tileset() -> dict[str, int]:
    terrain_rows = (len(TERRAIN_TILES) + COLS - 1) // COLS
    prop_rows = ((len(PROP_TILES) + COLS // 2 - 1) // (COLS // 2)) * 2
    rows = terrain_rows + prop_rows
    sheet = Image.new("RGBA", (COLS * TS, rows * TS), (0, 0, 0, 0))
    ids: dict[str, int] = {}
    tile_props: list[dict] = []

    for i, (name, path, solid) in enumerate(TERRAIN_TILES):
        tile = collision_marker() if path is None else load_square(path, TS)
        sheet.paste(tile, ((i % COLS) * TS, (i // COLS) * TS))
        ids[name] = i
        props = []
        if solid:
            props.append({"name": "collides", "type": "bool", "value": True})
        if path is None:
            props.append({"name": "hidden", "type": "bool", "value": True})
        if props:
            tile_props.append({"id": i, "properties": props})

    per_row = COLS // 2
    for j, (name, path) in enumerate(PROP_TILES):
        img = load_prop(path, TS * 2)
        bx = (j % per_row) * 2
        by = terrain_rows + (j // per_row) * 2
        sheet.paste(img, (bx * TS, by * TS))
        for dy in range(2):
            for dx in range(2):
                tid = (by + dy) * COLS + (bx + dx)
                ids[f"{name}_{'t' if dy == 0 else 'b'}{'l' if dx == 0 else 'r'}"] = tid
                if dy == 1:
                    tile_props.append({"id": tid, "properties": [{"name": "collides", "type": "bool", "value": True}]})

    (OUT / "tilesets").mkdir(parents=True, exist_ok=True)
    sheet.save(OUT / "tilesets" / "starter.png")
    tsj = {
        "type": "tileset",
        "version": "1.10",
        "tiledversion": "1.11.0",
        "name": "starter",
        "image": "starter.png",
        "imagewidth": sheet.width,
        "imageheight": sheet.height,
        "tilewidth": TS,
        "tileheight": TS,
        "tilecount": COLS * rows,
        "columns": COLS,
        "margin": 0,
        "spacing": 0,
        "tiles": sorted(tile_props, key=lambda t: t["id"]),
    }
    (OUT / "tilesets" / "starter.tsj").write_text(json.dumps(tsj, ensure_ascii=False, indent=1), encoding="utf-8")
    (OUT / "tilesets" / "starter_ids.json").write_text(json.dumps(ids, ensure_ascii=False, indent=1), encoding="utf-8")
    return ids


# ---------------------------------------------------------------- 샘플 맵


STARTER_TILESET_REF = {"firstgid": 1, "source": "tilesets/starter.tsj"}
DEFAULT_LAYERS = ("ground", "decor", "above", "collision")


class MapBuilder:
    def __init__(self, ids: dict[str, int], w: int, h: int, layer_names=DEFAULT_LAYERS, tilesets=None):
        self.ids = ids
        self.w = w
        self.h = h
        self.layer_names = tuple(layer_names)
        self.tilesets = tilesets or [STARTER_TILESET_REF]
        self.layers: dict[str, list[int]] = {n: [0] * (w * h) for n in self.layer_names}
        self.objects: list[dict] = []
        self.next_obj = 1

    def gid(self, name: str) -> int:
        return self.ids[name] + 1  # starter firstgid = 1

    def put(self, layer: str, x: int, y: int, name: str | None) -> None:
        self.put_gid(layer, x, y, 0 if name is None else self.gid(name))

    def put_gid(self, layer: str, x: int, y: int, gid: int) -> None:
        if 0 <= x < self.w and 0 <= y < self.h:
            self.layers[layer][y * self.w + x] = gid

    def get_gid(self, layer: str, x: int, y: int) -> int:
        return self.layers[layer][y * self.w + x]

    def fill(self, layer: str, x0: int, y0: int, x1: int, y1: int, name: str) -> None:
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.put(layer, x, y, name)

    def prop(self, x: int, y: int, name: str) -> None:
        """2x2 소품: (x, y)가 왼쪽 위. 위 칸은 above, 아래 칸은 decor(충돌 속성 포함)."""
        self.put("above", x, y, f"{name}_tl")
        self.put("above", x + 1, y, f"{name}_tr")
        self.put("decor", x, y + 1, f"{name}_bl")
        self.put("decor", x + 1, y + 1, f"{name}_br")

    def obj(self, type_: str, name: str, x: float, y: float, w: float = TS, h: float = TS, **props) -> None:
        typed = []
        for k, v in props.items():
            t = "bool" if isinstance(v, bool) else "int" if isinstance(v, int) else "float" if isinstance(v, float) else "string"
            typed.append({"name": k, "type": t, "value": v})
        o = {
            "id": self.next_obj,
            "name": name,
            "type": type_,
            "x": x * TS,
            "y": y * TS,
            "width": w,
            "height": h,
            "rotation": 0,
            "visible": True,
        }
        if w == 0 and h == 0:
            o["point"] = True
        if typed:
            o["properties"] = typed
        self.objects.append(o)
        self.next_obj += 1

    def point(self, type_: str, name: str, tx: float, ty: float, **props) -> None:
        self.obj(type_, name, tx + 0.5, ty + 0.5, 0, 0, **props)

    def to_tmj(self, props: dict) -> dict:
        layers = []
        lid = 1
        for name in self.layer_names:
            layers.append({
                "id": lid,
                "name": name,
                "type": "tilelayer",
                "x": 0,
                "y": 0,
                "width": self.w,
                "height": self.h,
                "opacity": 0.5 if name == "collision" else 1,
                "visible": True,
                "data": self.layers[name],
            })
            lid += 1
        layers.append({
            "id": lid,
            "name": "events",
            "type": "objectgroup",
            "draworder": "topdown",
            "opacity": 1,
            "visible": True,
            "x": 0,
            "y": 0,
            "objects": self.objects,
        })
        return {
            "type": "map",
            "version": "1.10",
            "tiledversion": "1.11.0",
            "orientation": "orthogonal",
            "renderorder": "right-down",
            "infinite": False,
            "width": self.w,
            "height": self.h,
            "tilewidth": TS,
            "tileheight": TS,
            "nextlayerid": lid + 1,
            "nextobjectid": self.next_obj,
            "properties": [{"name": k, "type": "string", "value": v} for k, v in props.items()],
            "tilesets": self.tilesets,
            "layers": layers,
        }


def build_shrine(ids: dict[str, int]) -> dict:
    W, H = 16, 12
    m = MapBuilder(ids, W, H)
    m.fill("ground", 0, 0, W - 1, H - 1, "marble_floor")
    m.fill("ground", 7, 2, 8, H - 1, "royal_carpet")
    for x in range(W):
        m.put("decor", x, 0, "stone_wall")
        m.put("decor", x, 1, "stone_wall")
        if x not in (7, 8):
            m.put("decor", x, H - 1, "stone_wall")
    for y in range(H):
        m.put("decor", 0, y, "stone_wall")
        m.put("decor", W - 1, y, "stone_wall")
    m.prop(7, 2, "memorial_altar")
    for (x, y) in [(2, 3), (12, 3), (2, 7), (12, 7)]:
        m.prop(x, y, "royal_pillar")
    m.prop(4, 2, "royal_brazier")
    m.prop(10, 2, "royal_brazier")
    m.prop(1, 9, "bookshelf")

    m.point("spawn", "entrance", 7.5, H - 2)
    m.obj("warp", "to_village", 7, H - 1, TS * 2, TS, map="sample_village", spawn="from_shrine", label="마을로")
    m.point("npc", "신관", 7.5, 5, role="신관", gender="male", eventId="sample_shrine_blessing",
            dialog="바람의 신께서 그대를 지켜보고 계십니다.")
    return m.to_tmj({"displayName": "바람의 신전 (샘플)"})


def main() -> None:
    ids = build_tileset()
    # 샘플 마을(sample_village)은 LPC 타일셋을 쓰므로 build_lpc_tileset.py에서 만든다
    (OUT / "sample_shrine.tmj").write_text(json.dumps(build_shrine(ids), ensure_ascii=False), encoding="utf-8")
    print("tileset tiles:", len(ids), "->", OUT)


if __name__ == "__main__":
    main()
