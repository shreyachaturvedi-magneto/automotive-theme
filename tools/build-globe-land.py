#!/usr/bin/env python3
"""Build assets/globe-land.json (360x180 1-bit land mask) from Natural Earth 110m land polygons."""

import base64
import json
import os
import sys
import urllib.request

SOURCE_URL = (
    "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_land.geojson"
)
CACHE_PATH = "/tmp/ne_110m_land.geojson"
OUT_PATH = os.path.join(os.path.dirname(__file__), "..", "assets", "globe-land.json")

WIDTH = 360
HEIGHT = 180


def point_in_ring(x: float, y: float, ring: list[list[float]]) -> bool:
    inside = False
    n = len(ring)
    if n < 3:
        return False
    x1, y1 = ring[0][0], ring[0][1]
    for i in range(1, n + 1):
        x2, y2 = ring[i % n][0], ring[i % n][1]
        if (y1 > y) != (y2 > y):
            x_intersect = (x2 - x1) * (y - y1) / (y2 - y1) + x1
            if x < x_intersect:
                inside = not inside
        x1, y1 = x2, y2
    return inside


def point_in_polygon(x: float, y: float, rings: list[list[list[float]]]) -> bool:
    if not rings or not point_in_ring(x, y, rings[0]):
        return False
    for hole in rings[1:]:
        if point_in_ring(x, y, hole):
            return False
    return True


def load_geojson() -> dict:
    if os.path.exists(CACHE_PATH):
        with open(CACHE_PATH, encoding="utf-8") as f:
            return json.load(f)
    try:
        with urllib.request.urlopen(SOURCE_URL, timeout=15) as resp:
            raw = resp.read().decode("utf-8")
        return json.loads(raw)
    except Exception as exc:
        print(f"ERROR: Could not download Natural Earth 110m land data: {exc}", file=sys.stderr)
        sys.exit(1)


def main() -> None:
    geojson = load_geojson()
    polygons: list[tuple[tuple[float, float, float, float], list[list[list[float]]]]] = []

    for feature in geojson.get("features", []):
        geom = feature.get("geometry") or {}
        gtype = geom.get("type")
        coords = geom.get("coordinates") or []
        polys = [coords] if gtype == "Polygon" else coords if gtype == "MultiPolygon" else []
        for poly in polys:
            if not poly or not poly[0]:
                continue
            xs = [pt[0] for pt in poly[0]]
            ys = [pt[1] for pt in poly[0]]
            polygons.append(((min(xs), min(ys), max(xs), max(ys)), poly))

    packed = bytearray(WIDTH * HEIGHT // 8)
    land_cells = 0

    # Row 0 = lat 89.5 (north) down to row 179 = lat -89.5 (south)
    # Col 0 = lon -179.5 (west) across to col 359 = lon 179.5 (east)
    for row in range(HEIGHT):
        lat = 89.5 - row
        for col in range(WIDTH):
            lon = -179.5 + col
            is_land = False
            for (min_x, min_y, max_x, max_y), poly in polygons:
                if min_x <= lon <= max_x and min_y <= lat <= max_y:
                    if point_in_polygon(lon, lat, poly):
                        is_land = True
                        break
            if is_land:
                bit_index = row * WIDTH + col
                packed[bit_index >> 3] |= 1 << (7 - (bit_index & 7))
                land_cells += 1

    payload = {
        "version": 1,
        "width": WIDTH,
        "height": HEIGHT,
        "encoding": "base64-bitmask",
        "data": base64.b64encode(bytes(packed)).decode("ascii"),
    }

    out_abs = os.path.abspath(OUT_PATH)
    with open(out_abs, "w", encoding="utf-8") as f:
        json.dump(payload, f, separators=(",", ":"))
        f.write("\n")

    size = os.path.getsize(out_abs)
    print(f"Wrote {out_abs} ({size} bytes, {land_cells} land cells)")


if __name__ == "__main__":
    main()
