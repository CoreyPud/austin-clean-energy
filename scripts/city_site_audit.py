"""Site audit for the City facilities map: for each facility, measures everything on City-owned land
within 500 ft of its address point — buildings, parking lots and open land — from City of Austin GIS
layers, then saves a Google Solar reading for each City-owned building of 2,000 sq ft or more.
Follow with scripts/city_site_roofs.ts, which turns the readings into buildable panel counts.

Usage: GOOGLE_SOLAR_API_KEY=... python3 scripts/city_site_audit.py <work dir> [owners.json]
owners.json is an export of tcad_properties rows ({pid_int, py_owner_name}) for the tax parcels at
facilities missing from the City-owned parcel layer; without it those facilities get no site audit.
Needs: pip install shapely pyproj requests
"""
import csv, json, os, sys, time
from concurrent.futures import ThreadPoolExecutor
import requests
from pyproj import Transformer
from shapely.geometry import shape, Point
from shapely.ops import transform, unary_union
import warnings; warnings.filterwarnings('ignore', category=DeprecationWarning)
from shapely.validation import make_valid

WORK = sys.argv[1]
OWNERS = {o["pid_int"]: o["py_owner_name"] or "" for o in json.load(open(sys.argv[2]))} if len(sys.argv) > 2 else {}
def is_city(owner): return "CITY OF AUSTIN" in owner.upper() or owner.upper().startswith("AUSTIN CITY")
CSV = "public/data/city-facilities-2026.csv"
GIS = "https://services.arcgis.com/0L95CJ0VTaxqcmED/arcgis/rest/services"
LAYERS = {
    "parcels": "BOUNDARIES_city_of_austin_parcel",   # City-owned parcel boundaries
    "cover": "PLANNINGCADASTRE_impervious_cover_2025",  # buildings, parking and other built surfaces
    "trees": "tree_canopy_2022",
    "tcad": "EXTERNAL_tcad_parcel",  # county tax parcels, used where the City-owned layer has no parcel
}
RADIUS_FT = 500
ON_PARCEL_FT = 60          # address points often sit at the street edge of the parcel
MIN_BUILDING_SQFT = 2000   # same minimum as the commercial roof-surface rule
MIN_PARKING_SQFT = 5000
MIN_OPEN_SQFT = 21780      # half an acre
PARKING = {"Paved Parking", "Unpaved Parking"}

to_ft = Transformer.from_crs(4326, 2277, always_xy=True).transform
to_ll = Transformer.from_crs(2277, 4326, always_xy=True).transform
os.makedirs(f"{WORK}/gis", exist_ok=True); os.makedirs(f"{WORK}/raw", exist_ok=True)

def fetch_layer(i, key, lat, lon):
    path = f"{WORK}/gis/{i}_{key}.json"
    if os.path.exists(path): return
    feats, offset = [], 0
    while True:
        for attempt in range(5):
            try:
                r = requests.get(f"{GIS}/{LAYERS[key]}/FeatureServer/0/query", timeout=90, params={
                    "geometry": f"{lon},{lat}", "geometryType": "esriGeometryPoint", "inSR": 4326,
                    "distance": 25 if key == "tcad" else 160, "units": "esriSRUnit_Meter", "spatialRel": "esriSpatialRelIntersects",
                    "outFields": {"cover": "OBJECTID,FEATURE", "tcad": "PROP_ID"}.get(key, "OBJECTID"), "f": "geojson",
                    "resultOffset": offset, "resultRecordCount": 1000})
                d = r.json()
                if "features" in d: break
            except Exception: pass
            time.sleep(2 + attempt * 3)
        else: raise RuntimeError(f"GIS query failed: {i} {key}")
        feats += d["features"]
        if not d.get("exceededTransferLimit") and not d.get("properties", {}).get("exceededTransferLimit"): break
        offset += len(d["features"])
    json.dump(feats, open(path, "w"))

def geoms(i, key):
    out = []
    for f in json.load(open(f"{WORK}/gis/{i}_{key}.json")):
        if not f.get("geometry"): continue
        g = make_valid(transform(to_ft, shape(f["geometry"])))
        out.append((f["properties"], g))
    return out

def polys(g):
    return [p for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon" and not p.is_empty]

rows = list(csv.DictReader(open(CSV, newline="", encoding="utf-8")))
located = [(i, r) for i, r in enumerate(rows) if r["lat"] and r["lon"]]
with ThreadPoolExecutor(6) as ex:
    list(ex.map(lambda a: fetch_layer(*a), [(i, k, r["lat"], r["lon"]) for i, r in located for k in LAYERS]))
print("GIS layers fetched", flush=True)

claimed, sites, seen_buildings = None, {}, set()
for i, r in located:
    pt = Point(*to_ft(float(r["lon"]), float(r["lat"])))
    parcels = unary_union([g for _, g in geoms(i, "parcels")]) if geoms(i, "parcels") else None
    site = {"on_city_parcel": False, "basis": "", "buildings": [], "parking_sqft": 0, "open_land_sqft": 0, "site_sqft": 0, "counted_under": None}
    sites[i] = site
    site["basis"] = "city"
    if parcels is None or parcels.distance(pt) > ON_PARCEL_FT:
        # Not in the City-owned layer (it omits many utility sites): use the tax parcel at the address.
        tax = geoms(i, "tcad")
        at = [t for t in tax if t[1].distance(pt) == 0] or sorted([t for t in tax if t[1].distance(pt) <= ON_PARCEL_FT], key=lambda t: t[1].distance(pt))[:1]
        site["owner"] = "; ".join(sorted({OWNERS.get(p.get("PROP_ID"), "") for p, _ in at} - {""}))
        # Only parcels the tax roll lists under the City count; leased or unlisted sites keep one building.
        at = [g for p, g in at if is_city(OWNERS.get(p.get("PROP_ID"), ""))]
        if not at: site["basis"] = ""; continue
        parcels, site["basis"] = unary_union(at), "tcad"
    site["on_city_parcel"] = site["basis"] == "city"
    full = parcels.intersection(pt.buffer(RADIUS_FT, 64))
    mine = full if claimed is None else full.difference(claimed)
    if claimed is not None and claimed.distance(pt) == 0 and (mine.is_empty or mine.distance(pt) > 0):
        # another facility at this address already counted this land
        site["counted_under"] = next(j for j, s in sites.items() if s.get("_full") is not None and s["_full"].distance(pt) == 0)
    site["_full"] = full
    claimed = full if claimed is None else unary_union([claimed, full])
    if mine.is_empty: continue
    site["site_sqft"] = round(mine.area)
    cover = geoms(i, "cover")
    # The building at the address point is read first, so it is never lost to a footprint mismatch.
    site["buildings"].append({"id": f"main{i}", "lat": float(r["lat"]), "lon": float(r["lon"]), "sqft": 0})
    trees = unary_union([g for _, g in geoms(i, "trees")]) if geoms(i, "trees") else None
    for props, g in cover:
        if props.get("FEATURE") != "Structure" or g.area < MIN_BUILDING_SQFT: continue
        rp = g.representative_point()
        if not mine.contains(rp) or props["OBJECTID"] in seen_buildings: continue
        seen_buildings.add(props["OBJECTID"])
        lon, lat = to_ll(rp.x, rp.y)
        site["buildings"].append({"id": props["OBJECTID"], "lat": lat, "lon": lon, "sqft": round(g.area),
                                  })
    lots = [g for p, g in cover if p.get("FEATURE") in PARKING]
    if lots:
        lot = unary_union(lots).intersection(mine)
        if trees is not None: lot = lot.difference(trees)
        lot = lot.buffer(-5).buffer(5)
        site["parking_sqft"] = round(sum(p.area for p in polys(lot) if p.area >= MIN_PARKING_SQFT))
    built = unary_union([g for _, g in cover]).buffer(10) if cover else None
    land = mine if built is None else mine.difference(built)
    if trees is not None: land = land.difference(trees.buffer(10))
    land = land.buffer(-25).buffer(25)
    site["open_land_sqft"] = round(sum(p.area for p in polys(land) if p.area >= MIN_OPEN_SQFT))

KEY = os.environ["GOOGLE_SOLAR_API_KEY"]
def reading(b):
    path = f"{WORK}/raw/{b['id']}.json"
    if os.path.exists(path): return
    for attempt in range(4):
        try:
            r = requests.get("https://solar.googleapis.com/v1/buildingInsights:findClosest", timeout=60,
                             params={"location.latitude": b["lat"], "location.longitude": b["lon"], "key": KEY})
            if r.status_code in (200, 404): json.dump(r.json() if r.status_code == 200 else {}, open(path, "w")); return
        except Exception: pass
        time.sleep(2 + attempt * 3)
    json.dump({}, open(path, "w"))
todo = [b for s in sites.values() for b in s["buildings"]]
print("buildings to read", len(todo), flush=True)
with ThreadPoolExecutor(5) as ex: list(ex.map(reading, todo))
for s in sites.values():
    full = s.pop("_full", None)
    for b in s["buildings"]:
        c = json.load(open(f"{WORK}/raw/{b['id']}.json")).get("center")
        # A reading counts only when Google's building sits on this facility's own parcels.
        b["accept"] = bool(c and full is not None and full.buffer(15).contains(Point(*to_ft(c["longitude"], c["latitude"]))))
json.dump({"names": [r["name"] for r in rows], "sites": sites}, open(f"{WORK}/sites.json", "w"))
print("done", {b: sum(s["basis"] == b for s in sites.values()) for b in ("city", "tcad", "")})
