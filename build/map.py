"""Draw the trip's street map: overview land, streets and water around each group of places, routed walking legs.

Run through npm run map. Arguments: trip.json, output geo.json, key.
Sources: Natural Earth 10m land (public domain), OpenStreetMap through Overpass (ODbL), FOSSGIS OSRM foot routing.
Answers are cached in cache/, so a second run is quick. Only coordinates of places are sent.
"""
import hashlib, json, math, os, sys, time, urllib.parse, urllib.request
from shapely.geometry import LineString, Point, Polygon, box, shape
from shapely.ops import polygonize, unary_union

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, "cache")
UA = "trip-app-kit-map/1.0"
MAX_SPAN = 0.30   # degrees; a wider group of places is drawn without streets
DETAIL_SPAN = 0.07  # small streets are drawn only around the sights, inside this span
OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]


def fetch(urls, data=None, tag=""):
    urls = [urls] if isinstance(urls, str) else urls
    key = hashlib.sha1((urls[0] + (data or "")).encode()).hexdigest()[:16]
    path = os.path.join(CACHE, f"{tag}-{key}.json")
    if os.path.exists(path):
        return json.load(open(path, encoding="utf-8"))
    for attempt in range(6):
        try:
            req = urllib.request.Request(urls[attempt % len(urls)], data=data.encode() if data else None, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=180) as r:
                body = json.loads(r.read())
            if body.get("remark", "").startswith("runtime error"):
                raise RuntimeError(body["remark"])  # Overpass reports a timeout inside a normal answer
            json.dump(body, open(path, "w", encoding="utf-8"))
            time.sleep(1.2)
            return body
        except Exception as e:  # noqa: BLE001
            print("  retry", tag, e, file=sys.stderr)
            time.sleep(6 * (attempt + 1))
    raise RuntimeError(f"could not fetch {tag}")


def overpass(bb, minor):
    b = ",".join(f"{x:.5f}" for x in bb)
    m = ",".join(f"{x:.5f}" for x in minor)
    q = f"""[out:json][timeout:120];
(
way["natural"="coastline"]({b});
way["highway"~"^(motorway|trunk|primary|secondary|tertiary)$"]({b});
way["highway"~"^(residential|pedestrian|living_street|unclassified)$"]({m});
way["leisure"~"^(park|garden)$"]({b});
way["natural"="beach"]({b});
way["waterway"="river"]({b});
way["natural"="water"]({b});
relation["natural"="water"]({b});
);
out geom;"""
    return fetch(OVERPASS, "data=" + urllib.parse.quote(q), "streets")


def r5(c):
    return [round(c[1], 5), round(c[0], 5)]  # (lon,lat) -> [lat,lon]


def ring_out(ring):
    pts = [r5(c) for c in ring.coords]
    out = [pts[0]]
    for p in pts[1:]:
        if p != out[-1]:
            out.append(p)
    return out


def polys_out(geom, tol, min_area=0.0):
    out = []
    if geom.is_empty:
        return out
    geoms = geom.geoms if hasattr(geom, "geoms") else [geom]
    for g in geoms:
        if g.geom_type != "Polygon":
            continue
        g = g.simplify(tol, preserve_topology=True)
        if g.is_empty or g.area < min_area:
            continue
        rings = [ring_out(g.exterior)] + [ring_out(i) for i in g.interiors if Polygon(i).area > min_area]
        out.append(rings)
    return out


def lines_out(lines, tol, clip=None):
    out = []
    for ln in lines:
        if clip is not None:
            ln = ln.intersection(clip)
        if ln.is_empty:
            continue
        for g in (ln.geoms if hasattr(ln, "geoms") else [ln]):
            if g.geom_type != "LineString":
                continue
            g = g.simplify(tol)
            pts = [r5(c) for c in g.coords]
            if len(pts) >= 2:
                out.append(pts)
    return out


def build_land(coast_ways, bb):
    s, w, n, e = bb
    bx = box(w, s, e, n)
    if not coast_ways:
        return bx
    clipped = [ln.intersection(bx) for ln in coast_ways]
    net = unary_union([bx.boundary] + [c for c in clipped if not c.is_empty])
    faces = list(polygonize(net))
    votes = [[0, 0] for _ in faces]  # land, water
    # OSM coastline: land is on the left of the way direction.
    for ln in coast_ways:
        cs = list(ln.coords)
        step = max(1, len(cs) // 60)
        for i in range(0, len(cs) - 1, step):
            (x1, y1), (x2, y2) = cs[i], cs[i + 1]
            dx, dy = x2 - x1, y2 - y1
            L = math.hypot(dx, dy)
            if L == 0:
                continue
            mx, my = (x1 + x2) / 2, (y1 + y2) / 2
            off = min(L * 0.25, 3e-5)
            lp = Point(mx - dy / L * off, my + dx / L * off)
            rp = Point(mx + dy / L * off, my - dx / L * off)
            for k, f in enumerate(faces):
                if f.contains(lp):
                    votes[k][0] += 1
                elif f.contains(rp):
                    votes[k][1] += 1
    land = [f for f, v in zip(faces, votes) if v[0] > v[1]]
    return unary_union(land) if land else Polygon()


def coords(geometry):
    return [(p["lon"], p["lat"]) for p in geometry or [] if p]


def poly(cs):
    p = Polygon(cs)
    return p if p.is_valid else p.buffer(0)


def water_relation(el, bx):
    """A lake or wide river mapped as many joined ways. Overpass cuts geometry to nothing outside the query, so close
    the outer rings with the edge of the drawn box only when they do not close by themselves."""
    outer = [LineString(c) for c in (coords(m.get("geometry")) for m in el.get("members", []) if m.get("role") != "inner") if len(c) > 1]
    inner = [LineString(c) for c in (coords(m.get("geometry")) for m in el.get("members", []) if m.get("role") == "inner") if len(c) > 1]
    if not outer:
        return Polygon()
    area = unary_union([f for f in polygonize(unary_union(outer))])
    holes = unary_union([f for f in polygonize(unary_union(inner))]) if inner else Polygon()
    return area.difference(holes).intersection(bx)


def build_area(name, bb, minor):
    data = overpass(bb, minor)
    s, w, n, e = bb
    bx = box(w, s, e, n)
    coast, major, small, parks, beaches, rivers, water = [], [], [], [], [], [], []
    for el in data["elements"]:
        t = el.get("tags", {})
        if el.get("type") == "relation":
            water.append(water_relation(el, bx))
            continue
        cs = coords(el.get("geometry"))
        if len(cs) < 2:
            continue
        ring = len(cs) >= 4 and cs[0] == cs[-1]
        if t.get("natural") == "coastline":
            coast.append(LineString(cs))
        elif t.get("highway") in ("motorway", "trunk", "primary", "secondary", "tertiary"):
            major.append(LineString(cs))
        elif "highway" in t:
            if t.get("area") != "yes":
                small.append(LineString(cs))
        elif t.get("waterway") == "river":
            rivers.append(LineString(cs))
        elif ring and t.get("natural") == "water":
            water.append(poly(cs))
        elif ring and t.get("natural") == "beach":
            beaches.append(poly(cs))
        elif ring and t.get("leisure") in ("park", "garden"):
            parks.append(poly(cs))
    land = build_land(coast, bb)
    lake = unary_union(water).intersection(bx) if water else Polygon()
    # A river's middle line is drawn as a thick stroke only where its real banks are not mapped.
    rivers = [x for x in (ln.difference(lake.buffer(0.0002)) for ln in rivers) if not x.is_empty] if not lake.is_empty else rivers
    out = {
        "bbox": [round(x, 5) for x in bb],
        "land": polys_out(land, 0.00002, 2e-9),
        "water": polys_out(lake, 0.00003, 3e-8),
        "parks": polys_out(unary_union(parks).intersection(bx) if parks else Polygon(), 0.00003, 1.2e-7),
        "beach": polys_out(unary_union(beaches).intersection(bx) if beaches else Polygon(), 0.00003, 4e-8),
        "river": lines_out(rivers, 0.00003, bx),
        "major": lines_out(major, 0.00003, bx),
        "minor": lines_out(small, 0.00004, box(minor[1], minor[0], minor[3], minor[2])),
    }
    print(f"  {name}: " + ", ".join(f"{k} {len(v)}" for k, v in out.items() if k != "bbox") + f", land share {land.area / bx.area:.2f}")
    return out


def hav(a, b):
    p1, p2 = math.radians(a[0]), math.radians(b[0])
    h = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(b[1] - a[1]) / 2) ** 2
    return 2 * 6371000 * math.asin(math.sqrt(h))


def around(pts, pad):
    """(south, west, north, east) around the points, padded in degrees of latitude."""
    la, lo = [p[0] for p in pts], [p[1] for p in pts]
    px = pad / max(0.2, math.cos(math.radians(sum(la) / len(la))))
    return (min(la) - pad, min(lo) - px, max(la) + pad, max(lo) + px)


def framed(bb):
    """Grow a box towards the shape of a phone screen and of a desktop map, so streets reach the edge of both."""
    s, w, n, e = bb
    c = max(0.2, math.cos(math.radians((s + n) / 2)))
    h, wd = n - s, (e - w) * c
    dy, dx = max(0, 1.5 * wd - h) / 2, max(0, 1.1 * h - wd) / 2 / c
    return (s - dy, w - dx, n + dy, e + dx)


def groups(places):
    """Places within 12 km of each other share one street map, so a day trip gets its own."""
    out = []
    for p in places:
        g = next((g for g in out if hav(g[0]["ll"], p["ll"]) < 12000), None)
        g.append(p) if g else out.append([p])
    return out


def overview_land(centers):
    path = os.path.join(CACHE, "ne_10m_land.geojson")
    if not os.path.exists(path):
        print("  downloading the world outline (about 10 MB, once)")
        urllib.request.urlretrieve("https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_land.geojson", path + ".part")
        os.replace(path + ".part", path)
    s, w, n, e = around(centers, 6)
    bx = box(max(-180, w), max(-85, s), min(180, e), min(85, n))
    span = max(e - w, n - s)
    parts = [g.intersection(bx) for g in (shape(f["geometry"]) for f in json.load(open(path, encoding="utf-8"))["features"]) if g.intersects(bx)]
    land = unary_union(parts)
    out = []
    for g in land.geoms if hasattr(land, "geoms") else [land]:
        g = g.simplify(span / 5000, preserve_topology=True)
        if g.area >= (span / 1500) ** 2:
            out.append([[[round(c[1], 3), round(c[0], 3)] for c in g.exterior.coords]])
    return out


def routes(trip):
    out = {}
    for d in trip["days"]:
        for o in d.get("options") or []:
            places, st = trip["areas"][d["area"]]["places"], o["steps"]
            for a, b in zip(st, st[1:]):
                key = f"{d['area']}|{a['p']}>{b['p']}"
                if b["by"] != "walk" or a["p"] == b["p"] or key in out:
                    continue
                A, B = places[a["p"]]["ll"], places[b["p"]]["ll"]
                crow = hav(A, B)
                straight = {"m": round(crow * 1.3), "g": [A, B], "est": 1}
                try:
                    rt = fetch(f"https://routing.openstreetmap.de/routed-foot/route/v1/foot/{A[1]},{A[0]};{B[1]},{B[0]}?overview=full&geometries=geojson", None, "walk")["routes"][0]
                except (RuntimeError, KeyError, IndexError):
                    out[key] = straight
                    continue
                # A huge detour means the router snapped to the wrong side of a harbour or a fence.
                if rt["distance"] > max(4 * crow, crow + 1500):
                    print(f"  detour rejected, drawn straight: {key}")
                    out[key] = straight
                    continue
                pts = [r5(c) for c in LineString(rt["geometry"]["coordinates"]).simplify(0.00003).coords] if len(rt["geometry"]["coordinates"]) > 1 else []
                out[key] = {"m": round(rt["distance"]), "g": [A] + pts + [B]}
    return out


def main():
    trip_file, out_file, key = sys.argv[1:4]
    os.makedirs(CACHE, exist_ok=True)
    trip = json.load(open(trip_file, encoding="utf-8"))
    centers = [a["center"] for a in trip["areas"].values()] + [p for t in trip.get("track") or [] for p in t["pts"]]
    geo = {"key": key, "land": overview_land(centers), "areas": {}, "routes": routes(trip)}
    for aid, a in trip["areas"].items():
        for i, g in enumerate(groups(list(a["places"].values()))):
            sights = [p["ll"] for p in g if not p.get("hub")] or [p["ll"] for p in g]
            bb, near = around([p["ll"] for p in g], 0.008), around(sights, 0.005)
            wide = framed(bb)
            if max(wide[2] - wide[0], wide[3] - wide[1]) <= MAX_SPAN:
                bb = wide
            if max(bb[2] - bb[0], bb[3] - bb[1]) > MAX_SPAN:
                print(f"  {aid}: too spread out for a street map; pins and lines only")
                continue
            if max(near[2] - near[0], near[3] - near[1]) > DETAIL_SPAN * 2:
                lat, lon = sorted(p[0] for p in sights)[len(sights) // 2], sorted(p[1] for p in sights)[len(sights) // 2]
                near = (lat - DETAIL_SPAN / 2, lon - DETAIL_SPAN / 2, lat + DETAIL_SPAN / 2, lon + DETAIL_SPAN / 2)
            elif bb == wide:
                near = framed(near)
            name = f"{aid}{i or ''}"
            try:
                geo["areas"][name] = build_area(name, bb, near)
            except RuntimeError as e:
                sys.exit(f"map: {name}: {e}. OpenStreetMap's servers are probably busy: run npm run map again, it carries on where it stopped.")
    json.dump(geo, open(out_file, "w", encoding="utf-8"), separators=(",", ":"), ensure_ascii=False)
    print(f"{out_file}: {os.path.getsize(out_file) // 1024} KB, {len(geo['areas'])} street maps, {len(geo['routes'])} walking legs")


if __name__ == "__main__":
    main()
