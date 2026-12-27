"""Cuenta edificios, vías, árboles y comercios de cada zona (datos/zonas.json) en el volcado de OSM."""
import collections, json, math, pathlib, sys
sys.stdout.reconfigure(encoding="utf8")
raiz = pathlib.Path(__file__).resolve().parent.parent
zonas = json.loads((raiz / "datos/zonas.json").read_text(encoding="utf8"))["zonas"]
osm = json.loads((raiz / "datos/crudo/osm.json").read_text(encoding="utf8"))["elements"]

def centro(e):
    if "lat" in e:
        return e["lat"], e["lon"]
    b = e.get("bounds")
    return ((b["minlat"] + b["maxlat"]) / 2, (b["minlon"] + b["maxlon"]) / 2) if b else None

cuenta = collections.defaultdict(collections.Counter)
for e in osm:
    p, t = centro(e), e.get("tags", {})
    z = p and next((z["id"] for z in zonas if z["caja"][0] <= p[0] < z["caja"][2] and z["caja"][1] <= p[1] < z["caja"][3]), None)
    if not z:
        continue
    for clase, si in (("edificios", "building" in t), ("con_plantas", "building" in t and "building:levels" in t),
                      ("vias", "highway" in t and e["type"] == "way"), ("arboles", t.get("natural") == "tree"), ("comercios", "shop" in t)):
        cuenta[z][clase] += si
for z in zonas:
    s, o, n, e = z["caja"]
    ancho, alto = (e - o) * 111320 * math.cos(math.radians(s)), (n - s) * 111320
    print(f"Fase {z['fase']} {z['nombre']}: {ancho:.0f} x {alto:.0f} m, {dict(cuenta[z['id']])}")
