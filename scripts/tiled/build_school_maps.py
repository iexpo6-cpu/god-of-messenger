"""
학원(SchoolCampusCanvas) 야외 배경 맵 4장을 만든다.

- school_plaza.tmj            : 학교 광장 (28x20)
- school_campus_elementary.tmj: 초급 교정 (26x18)
- school_campus_middle.tmj    : 중급 교정 (30x20)
- school_campus_high.tmj      : 고급 교정 (34x22)

건물 그림·NPC·출입 로직은 SchoolCampusCanvas 코드가 그대로 그린다.
이 맵은 바닥(돌바닥+잔디)·담장·조경만 담당하므로, 건물 자리·출입문·NPC 자리는 비워 둔다.
(좌표는 SchoolCampusCanvas.tsx의 buildingSlots / campusBuildings / plazaStudents / campusStudents와 맞춰야 한다)

실행 순서: build_starter_tileset.py -> build_lpc_tileset.py -> build_school_maps.py
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_starter_tileset import OUT, STARTER_TILESET_REF, MapBuilder  # noqa: E402
from build_lpc_tileset import (  # noqa: E402
    LPC_BASE_FIRSTGID,
    LPC_TERRAIN_FIRSTGID,
    PATTERNS,
    TILESETS,
    lpc_prop,
    tg,
)

LAYERS = ("ground", "lawn", "decor", "above", "collision")
GRASS = (21, 0)  # LPC 풀 덧칠 묶음


def new_map(w: int, h: int) -> MapBuilder:
    ids = json.loads((TILESETS / "starter_ids.json").read_text(encoding="utf-8"))
    return MapBuilder(
        ids, w, h,
        layer_names=LAYERS,
        tilesets=[
            STARTER_TILESET_REF,
            {"firstgid": LPC_TERRAIN_FIRSTGID, "source": "tilesets/lpc_terrain.tsj"},
            {"firstgid": LPC_BASE_FIRSTGID, "source": "tilesets/lpc_base.tsj"},
        ],
    )


def pave(m: MapBuilder) -> None:
    """바닥 전체를 기존 게임의 광장 돌바닥(starter eu_plaza)으로"""
    m.fill("ground", 0, 0, m.w - 1, m.h - 1, "eu_plaza")


def paint_lawn(m: MapBuilder, lawn: set[tuple[int, int]]) -> None:
    """잔디 칸 집합을 LPC 풀 덧칠로. 꼭짓점은 주변 네 칸이 모두 잔디(또는 맵 밖)일 때만 잔디 -> 길 폭이 줄지 않는다."""
    def is_lawn(x: int, y: int) -> bool:
        if x < 0 or y < 0 or x >= m.w or y >= m.h:
            return True
        return (x, y) in lawn

    bx, by = GRASS
    for y in range(m.h):
        for x in range(m.w):
            corners = []
            for cx, cy in ((x, y), (x + 1, y), (x + 1, y + 1), (x, y + 1)):
                corners.append(int(all(is_lawn(cx + dx, cy + dy) for dx in (-1, 0) for dy in (-1, 0))))
            pat = tuple(corners)
            if pat == (0, 0, 0, 0):
                continue
            if pat == (1, 1, 1, 1):
                v = ((x * 73856093) ^ (y * 19349663)) % 13  # 줄무늬가 생기지 않게 흩뿌림
                gid = tg(bx + v % 3, by + 5) if v < 2 else tg(bx + 1, by + 3)
            else:
                dx, dy = PATTERNS.get(pat, (1, 3))
                gid = tg(bx + dx, by + dy)
            m.put_gid("lawn", x, y, gid)


def border_wall(m: MapBuilder, gate: range) -> None:
    for x in range(m.w):
        m.put("decor", x, 0, "eu_wall")
        if x not in gate:
            m.put("decor", x, m.h - 1, "eu_wall")
    for y in range(m.h):
        m.put("decor", 0, y, "eu_wall")
        m.put("decor", m.w - 1, y, "eu_wall")


def rect_cells(x0: float, y0: float, x1: float, y1: float) -> set[tuple[int, int]]:
    """실수 좌표 사각형이 걸치는 칸들"""
    return {(x, y) for x in range(math.floor(x0), math.ceil(x1)) for y in range(math.floor(y0), math.ceil(y1))}


class Placer:
    """건물·길·NPC 자리를 피해서 소품을 놓는다"""

    def __init__(self, m: MapBuilder, reserved: set[tuple[int, int]]):
        self.m = m
        self.taken = set(reserved)

    def try_place(self, fn, x: int, y: int, w: int, h: int, pad: int = 0) -> bool:
        if x < 1 or y < 0 or x + w > self.m.w - 1 or y + h > self.m.h - 1:
            return False
        cells = {(cx, cy) for cx in range(x - pad, x + w + pad) for cy in range(y, y + h)}
        if cells & self.taken:
            return False
        fn(self.m, x, y)
        self.taken |= cells
        return True


def pine(m, x, y):
    lpc_prop(m, x, y, 30, 0, 2, 5, 3)


def round_tree(m, x, y):
    lpc_prop(m, x, y, 29, 28, 3, 4, 3)


def small_tree(m, x, y):
    lpc_prop(m, x, y, 27, 29, 2, 3, 2)


def bush(m, x, y):
    lpc_prop(m, x, y, 24, 12, 3, 3, 1)


def lantern(m, x, y):
    m.prop(x, y, "lantern_post")


def flowers(m: MapBuilder, cells: list[tuple[int, int]], lawn: set[tuple[int, int]], taken: set[tuple[int, int]]) -> None:
    for i, (x, y) in enumerate(cells):
        if (x, y) in lawn and (x, y) not in taken:
            # 네 이웃이 다 잔디인 칸에만 (경계 덧칠과 겹치지 않게)
            if all((x + dx, y + dy) in lawn for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                m.put_gid("lawn", x, y, tg(21 + i % 3, 11))


def npc_reserve(points: list[tuple[float, float]], r: int = 2) -> set[tuple[int, int]]:
    """NPC 중심(칸 단위 tx+0.5) 주변 r칸 (돌아다니는 범위 1.15칸 + 여유)"""
    out = set()
    for (tx, ty) in points:
        cx, cy = tx + 0.5, ty + 0.5
        for x in range(math.floor(cx - r), math.ceil(cx + r)):
            for y in range(math.floor(cy - r), math.ceil(cy + r)):
                out.add((x, y))
    return out


# ---------------------------------------------------------------- 광장


def build_plaza() -> dict:
    W, H = 28, 20
    m = new_map(W, H)
    pave(m)
    gate = range(W // 2 - 1, W // 2 + 2)  # 13~15 (코드의 출구 칸)

    # 학부 건물 3채 (buildingSlots): tx, ty, tw, th
    buildings = [(3, 2.5, 5, 5), (11.5, 2, 5, 5), (20, 2.5, 5, 5)]
    paved: set[tuple[int, int]] = set()
    paved |= rect_cells(2, 8, 26, 11)  # 건물 앞 산책로 (8~10줄)
    paved |= rect_cells(12, 8, 16, H)  # 정문으로 가는 중앙 대로 (12~15칸)
    for (tx, ty, tw, th) in buildings:
        door_x = tx + tw / 2
        paved |= rect_cells(door_x - 1.5, ty + th - 0.5, door_x + 1.5, 8)  # 현관 앞
    building_cells = set()
    for (tx, ty, tw, th) in buildings:
        building_cells |= rect_cells(tx, ty, tx + tw, ty + th)

    lawn = {(x, y) for x in range(W) for y in range(H)} - paved
    paint_lawn(m, lawn)
    border_wall(m, gate)

    students = [(5.5, 11.5), (8.5, 13.5), (12.2, 10.5), (16.5, 12.8), (20.5, 11.2), (22.8, 14.0),
                (13.5, 12.2), (16.5, 10.2), (10.5, 11.8)]
    reserved = building_cells | paved | npc_reserve(students)
    reserved |= rect_cells(12, 16, 16, H)  # 플레이어 등장 위치(14, 17.5) 주변
    pl = Placer(m, reserved)

    # 건물 사이·모서리 소나무
    for x in (1, 9, 18, 25):
        pl.try_place(pine, x, 1, 2, 5)
    # 아래쪽 잔디: 나무와 덤불
    for (fn, x, y, w, h) in [
        (round_tree, 1, 12, 3, 4), (pine, 1, 14, 2, 5), (round_tree, 24, 15, 3, 4), (pine, 25, 11, 2, 5),
        (bush, 8, 16, 3, 3), (bush, 17, 16, 3, 3), (small_tree, 5, 15, 2, 3), (small_tree, 21, 16, 2, 3),
    ]:
        pl.try_place(fn, x, y, w, h)
    # 정문 기둥·등은 SchoolCampusCanvas 코드가 출구 위에 그린다.
    # (예전 lantern_post는 덤불 자리를 덮어써서 덤불이 잘리고 반쪽 문처럼 보였다)
    flowers(m, [(3, 9), (4, 17), (6, 13), (7, 17), (19, 17), (20, 14), (23, 13), (24, 9), (2, 11), (9, 15), (18, 15)],
            lawn, pl.taken)
    return m.to_tmj({"displayName": "학교 광장"})


# ---------------------------------------------------------------- 학부 교정


def build_campus(c: int, r: int, label: str) -> dict:
    m = new_map(c, r)
    pave(m)
    gate = range(c // 2 - 1, c // 2 + 2)

    low_ty = math.floor(r * 0.56)
    # campusBuildings: 위 3채 ty 2.5, 아래 3채 ty floor(r*0.56), 크기 4.5x3.5
    xs = [3, math.floor(c / 2) - 2, c - 7.5]
    buildings = [(x, 2.5) for x in xs] + [(x, low_ty) for x in xs]
    bw, bh = 4.5, 3.5
    up_door_row = math.floor(2.5 + bh + 0.4)  # 6
    low_door_row = math.floor(low_ty + bh + 0.4)

    paved: set[tuple[int, int]] = set()
    paved |= rect_cells(c / 2 - 2, 1, c / 2 + 2, r)  # 중앙 대로 4칸
    paved |= rect_cells(2, up_door_row, c - 2, up_door_row + 3)  # 위 건물 앞 산책로 3줄
    paved |= rect_cells(2, low_door_row, c - 2, low_door_row + 2)  # 아래 건물 앞 산책로 2줄
    building_cells = set()
    for (tx, ty) in buildings:
        building_cells |= rect_cells(tx, ty, tx + bw, ty + bh)
        door_x = tx + bw / 2
        paved |= rect_cells(door_x - 1.5, ty + bh - 0.5, door_x + 1.5, ty + bh + 1)

    lawn = {(x, y) for x in range(c) for y in range(r)} - paved
    paint_lawn(m, lawn)
    border_wall(m, gate)

    students = [
        (math.floor(c * 0.25), math.floor(r * 0.45)), (math.floor(c * 0.75), math.floor(r * 0.45)),
        (math.floor(c * 0.35), math.floor(r * 0.85)), (math.floor(c * 0.65), math.floor(r * 0.85)),
        (math.floor(c * 0.16), math.floor(r * 0.46)), (math.floor(c * 0.84), math.floor(r * 0.46)),
        (math.floor(c * 0.82), math.floor(r * 0.86)), (math.floor(c * 0.18), math.floor(r * 0.86)),
    ]
    reserved = building_cells | paved | npc_reserve(students)
    reserved |= rect_cells(c / 2 - 2, r - 4, c / 2 + 2, r)  # 플레이어 등장 위치
    pl = Placer(m, reserved)

    # 위 건물 사이 틈: 소나무 / 작은 나무
    gaps_up = []
    for a, b in zip(xs, xs[1:]):
        gaps_up.append((math.ceil(a + bw), math.floor(b)))
    gaps_up = [(1, math.floor(xs[0]))] + gaps_up + [(math.ceil(xs[-1] + bw), c - 1)]
    for g0, g1 in gaps_up:
        width = g1 - g0
        if width >= 2:
            pl.try_place(pine, g0 + (width - 2) // 2, 1, 2, 5)
    # 아래 건물 사이 틈: 덤불 / 둥근 나무
    for g0, g1 in gaps_up:
        width = g1 - g0
        if width >= 3:
            if not pl.try_place(round_tree, g0 + (width - 3) // 2, low_ty - 1, 3, 4):
                pl.try_place(bush, g0 + (width - 3) // 2, low_ty, 3, 3)
        elif width >= 2:
            pl.try_place(small_tree, g0, low_ty, 2, 3)
    # 맨 아래 잔디 줄
    bottom_y = low_door_row + 2
    for x in range(2, c - 3, 5):
        pl.try_place(bush, x, bottom_y, 3, 3)
    # 정문 기둥·등은 코드가 그린다 (lantern_post 제거)
    flower_spots = [(x, y) for x in range(2, c - 2, 3) for y in (up_door_row - 1, low_door_row - 1, r - 2)]
    flowers(m, flower_spots, lawn, pl.taken)
    return m.to_tmj({"displayName": label})


# ---------------------------------------------------------------- 실내 (18x13)
# 가구·NPC·문은 코드(roomContent)가 그린다. 여기서는 바닥·벽·칸막이·벽 장식·화분만.
# 칸막이 위치는 SchoolCampusCanvas.tsx의 getInteriorPartitionType과 같아야 한다.

ROOM_W, ROOM_H = 18, 13
WALL_TOP = (25, 5)  # lpc_base 어두운 벽 윗면
SCONCE = (26, 22)  # lpc_base 작은 벽 촛대


def bg(x: int, y: int) -> int:
    return LPC_BASE_FIRSTGID + y * 32 + x


def partition(kind: str, c: int, r: int) -> str | None:
    """getInteriorPartitionType 그대로 옮김: 'wall' | 'doorway' | None"""
    if c <= 0 or c >= 17 or r <= 0 or r >= 12:
        return None
    if kind in ("classroom_hall", "dorm_hall"):
        if c in (5, 11) and 1 <= r <= 4:
            return "wall"
        if r == 4:
            return "doorway" if c in (3, 8, 9, 14) else "wall"
        if c in (5, 11) and 6 <= r <= 9:
            return "wall"
        if r in (6, 9):
            return "doorway" if c in (3, 8, 9, 14) else "wall"
    if kind == "club_hall":
        if c in (5, 11) and 1 <= r <= 4:
            return "wall"
        if r == 4:
            return "doorway" if c in (3, 8, 9, 14) else "wall"
        if c in (7, 10) and 6 <= r <= 9:
            return "wall"
        if r in (6, 9) and (c <= 7 or c >= 10):
            return "doorway" if c in (4, 13) else "wall"
    return None


ROOM_STYLES = {
    # kind: (바닥, 벽, 통로/카펫, 표시 이름)
    "office": ("wood_floor", "wood_wall", "crimson_carpet", "교무실"),
    "library": ("royal_marble", "royal_wall", "royal_carpet", "대도서관"),
    "training": ("cobble_floor", "stone_wall", "slate_floor", "실전 연무장"),
    "classroom": ("wood_floor", "wood_wall", "crimson_carpet", "과목 강의실"),
    "classroom_hall": ("wood_floor", "wood_wall", "marble_floor", "강의동 복도"),
    "dorm_hall": ("wood_floor", "wood_wall", "royal_marble", "기숙사 복도"),
    "dorm_room": ("wood_floor", "wood_wall", "royal_carpet", "기숙사 방"),
    "club_hall": ("wood_floor", "wood_wall", "cobble_floor", "동아리동 복도"),
    "club_room": ("wood_floor", "wood_wall", "crimson_carpet", "동아리실"),
}


def build_room(kind: str) -> dict:
    floor, wall, accent, label = ROOM_STYLES[kind]
    W, H = ROOM_W, ROOM_H
    m = new_map(W, H)
    gate = range(W // 2 - 1, W // 2 + 2)  # 8~10
    m.fill("ground", 0, 0, W - 1, H - 1, floor)

    # 바닥 무늬 (카펫 타일은 세로 길 모양이라 가운데 2칸 세로로만 깐다. 출구 라벨 x=9.0 기준)
    if kind in ("office", "classroom", "library", "club_room"):
        m.fill("ground", 8, 1, 9, H - 1, accent)
    elif kind == "dorm_room":
        m.fill("ground", 8, 9, 9, H - 1, accent)  # 책상 앞까지
    elif kind == "training":
        m.fill("ground", 6, 4, 11, 8, accent)  # 대련장
    elif kind in ("classroom_hall", "dorm_hall"):
        m.fill("ground", 1, 5, W - 2, 5, accent)  # 가운데 복도
        m.fill("ground", 1, 10, W - 2, H - 2, accent)  # 아래 복도
    elif kind == "club_hall":
        m.fill("ground", 1, 5, W - 2, 5, accent)
        m.fill("ground", 8, 6, 9, 9, accent)  # 가운데 세로 복도
        m.fill("ground", 1, 10, W - 2, H - 2, accent)
    if kind.endswith("_hall"):
        m.fill("ground", gate.start, H - 1, gate.stop - 1, H - 1, accent)  # 복도 바닥이 출구까지

    # 바깥 벽: 위는 벽면, 옆·아래는 벽 윗면
    for x in range(W):
        m.put("decor", x, 0, wall)
        if x not in gate:
            m.put_gid("decor", x, H - 1, bg(*WALL_TOP))
    for y in range(1, H):
        m.put_gid("decor", 0, y, bg(*WALL_TOP))
        m.put_gid("decor", W - 1, y, bg(*WALL_TOP))
    # 바닥 윗면 타일은 충돌 속성이 없으니 collision 레이어로 막는다
    for y in range(H):
        for x in range(W):
            if (x in (0, W - 1) or y in (0, H - 1)) and not (y == H - 1 and x in gate):
                m.put("collision", x, y, "collision")

    # 칸막이: 가로로 이어진 칸은 벽면, 세로로만 이어진 칸은 벽 윗면
    for y in range(H):
        for x in range(W):
            if partition(kind, x, y) != "wall":
                continue
            horiz = partition(kind, x - 1, y) == "wall" or partition(kind, x + 1, y) == "wall"
            if horiz:
                m.put("decor", x, y, wall)
            else:
                m.put_gid("decor", x, y, bg(*WALL_TOP))
            m.put("collision", x, y, "collision")

    # 위쪽 벽 촛대 (가운데 칠판·책장 자리는 피함)
    for x in (3, 6, 11, 14):
        m.put_gid("above", x, 0, bg(*SCONCE))

    # 아래 양쪽 구석 화분 / 연무장은 화로
    corner = "royal_brazier" if kind == "training" else "potted_plant"
    m.prop(1, H - 3, corner)
    m.prop(W - 3, H - 3, corner)
    return m.to_tmj({"displayName": label})


def main() -> None:
    for kind in ROOM_STYLES:
        (OUT / f"school_room_{kind}.tmj").write_text(json.dumps(build_room(kind), ensure_ascii=False), encoding="utf-8")
    (OUT / "school_plaza.tmj").write_text(json.dumps(build_plaza(), ensure_ascii=False), encoding="utf-8")
    for key, (c, r, label) in {
        "elementary": (26, 18, "초급 교정"),
        "middle": (30, 20, "중급 교정"),
        "high": (34, 22, "고급 교정"),
    }.items():
        (OUT / f"school_campus_{key}.tmj").write_text(json.dumps(build_campus(c, r, label), ensure_ascii=False), encoding="utf-8")
    print("school maps ->", OUT)


if __name__ == "__main__":
    main()
