"""Convierte Catastro, OSM y relieve en los sectores que carga el juego (web/datos/). Uso: convertir.py [id de tramo]"""
import collections, json, math, pathlib, re, sys, zlib
import mapbox_earcut, numpy as np, tifffile
from shapely import make_valid
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import polygonize, unary_union
from shapely.strtree import STRtree
from geo import utm

RAIZ = pathlib.Path(__file__).resolve().parent.parent
CRUDO, SALIDA = RAIZ / "datos/crudo", RAIZ / "web/datos"
CFG = json.loads((RAIZ / "datos/tramos.json").read_text(encoding="utf8"))
OX, OY, OZ = CFG["origen"]
LADO = CFG["sector"]
BAJO, PLANTA = 3.8, 3.05  # alturas supuestas: el Catastro da plantas, no metros
ANCHO = {"primary": 9, "secondary": 8, "tertiary": 7, "residential": 5.5, "unclassified": 5.5, "living_street": 5, "service": 4}


def partes(g):
    return [p for p in getattr(g, "geoms", [g]) if isinstance(p, Polygon) and p.area > 0.5]


def limpio(g):
    return g if g.is_valid else unary_union(partes(make_valid(g)) or [Polygon()])


# ---------- relieve ----------
class Relieve:
    """MDT de 5 m. Viene redondeado a metros: se suaviza para quitar los escalones."""

    def __init__(self):
        with tifffile.TiffFile(CRUDO / "mdt.tif") as f:
            p = f.pages[0]
            z = p.asarray().astype(float)
            self.paso = p.tags[33550].value[0]
            self.x0, self.y0 = p.tags[33922].value[3:5]
        k = np.exp(-0.5 * (np.arange(-5, 6) / 1.8) ** 2)
        k /= k.sum()
        z = np.pad(z, 5, mode="edge")
        z = np.apply_along_axis(np.convolve, 0, z, k, "valid")
        self.z = np.apply_along_axis(np.convolve, 1, z, k, "valid")

    def __call__(self, x, y):
        c, f = (x - self.x0) / self.paso - 0.5, (self.y0 - y) / self.paso - 0.5
        i, j = int(f), int(c)
        a, b = f - i, c - j
        z = self.z
        return (z[i, j] * (1 - a) + z[i + 1, j] * a) * (1 - b) + (z[i, j + 1] * (1 - a) + z[i + 1, j + 1] * a) * b


# ---------- catastro ----------
def anillo(txt):
    v = list(map(float, txt.split()))
    return list(zip(v[::2], v[1::2]))


def poligonos(gml):
    for parche in re.findall(r"<gml:PolygonPatch>(.*?)</gml:PolygonPatch>", gml, re.S):
        r = [anillo(t) for t in re.findall(r"<gml:posList[^>]*>([^<]*)", parche)]
        if r and len(r[0]) > 3:
            yield limpio(Polygon(r[0], [h for h in r[1:] if len(h) > 3]))


def elementos(fichero, etiqueta, caja):
    """Trocea el GML por elemento y descarta pronto lo que queda fuera de la caja."""
    texto = (CRUDO / "catastro" / fichero).read_text(encoding="latin1")
    for m in re.finditer(rf"<bu-ext2d:{etiqueta} gml:id=\"ES\.SDGC\.BU\.([^\"]+)\">(.*?)</bu-ext2d:{etiqueta}>", texto, re.S):
        p = re.search(r"<gml:posList[^>]*>\s*([\d.]+) ([\d.]+)", m[2])
        if p and caja[0] - 150 < float(p[1]) < caja[2] + 150 and caja[1] - 150 < float(p[2]) < caja[3] + 150:
            yield m[1], m[2]


def leer_catastro(caja):
    marco, fichas, cuerpos = box(*caja), {}, collections.defaultdict(list)
    for rc, t in elementos("A.ES.SDGC.BU.42900.building.gml", "Building", caja):
        fin = re.search(r"<bu-core2d:end>(\d{4})", t)
        uso = re.search(r"<bu-ext2d:currentUse>([^<]*)", t)
        fichas[rc] = {"anyo": int(fin[1]) if fin else 0, "uso": uso[1] if uso else ""}
    for ident, t in elementos("A.ES.SDGC.BU.42900.buildingpart.gml", "BuildingPart", caja):
        n = re.search(r"numberOfFloorsAboveGround>(\d+)<", t)
        if not n or int(n[1]) < 1:
            continue
        for p in poligonos(t):
            if p.area > 0.5 and marco.contains(p.representative_point()):
                cuerpos[ident.rsplit("_part", 1)[0], int(n[1])].append(p)
    # los cuerpos de un edificio con las mismas plantas se funden en uno
    return fichas, {k: limpio(unary_union([p.buffer(0.03, join_style=2) for p in v]).buffer(-0.03, join_style=2)) for k, v in cuerpos.items()}


# ---------- edificios ----------
def triangulos(p):
    r = [np.array(c.coords[:-1]) for c in (p.exterior, *p.interiors)]
    v = np.vstack(r)
    return v, mapbox_earcut.triangulate_float64(v, np.cumsum([len(a) for a in r]).astype(np.uint32))


def tejado(p, z, plantas, sale):
    """Faldones hacia dentro y cumbrera plana: desde la calle se lee como un tejado a varias aguas."""
    if sale:
        for d in (3.5, 2.2):
            dentro = [q for q in partes(p.buffer(-d, join_style=2)) if q.area > 4]
            if dentro:
                sube = d * 0.42
                for q in dentro:
                    yield q, z + sube, z + sube
                corona = p.difference(unary_union(dentro))
                bordes = unary_union([q.boundary for q in dentro]).buffer(0.02)
                for q in partes(corona):
                    yield q, z, (bordes, z + sube)
                return
    yield p, z, z


def edificios(fichas, cuerpos, suelo):
    refs = {}
    for (rc, n), g in cuerpos.items():
        refs.setdefault(rc, []).extend(suelo(x, y) for p in partes(g) for x, y in p.exterior.coords)
    refs = {rc: (min(v), sum(v) / len(v)) for rc, v in refs.items()}
    claves = list(cuerpos)
    techo = [refs[rc][1] + BAJO + (n - 1) * PLANTA for rc, n in claves]
    geos = [cuerpos[k] for k in claves]
    arbol = STRtree(geos)
    manzanas = unary_union([g.buffer(0.15, join_style=2) for g in geos])
    patios = STRtree(pat) if (pat := [Polygon(h) for m in partes(manzanas) for h in m.interiors if Polygon(h).area < 450]) else None

    for i, (rc, n) in enumerate(claves):
        g, (zmin, zref), zt = geos[i], refs[rc], techo[i]
        muros, tejas, choque = [], [], []
        vecinos = [j for j in arbol.query(g.buffer(0.4)) if j != i]
        puntos = [c for j in vecinos for q in partes(geos[j]) for a in (q.exterior, *q.interiors) for c in a.coords]
        for p in partes(g):
            p = orient(p.simplify(0.05))
            for a in (p.exterior, *p.interiors):
                for (x1, y1), (x2, y2) in zip(a.coords, a.coords[1:]):
                    largo = math.hypot(x2 - x1, y2 - y1)
                    if largo < 0.05:
                        continue
                    ux, uy = (x2 - x1) / largo, (y2 - y1) / largo
                    # se corta el muro donde empieza o acaba un edificio pegado
                    cortes = {0.0, largo}
                    for px, py in puntos:
                        s = (px - x1) * ux + (py - y1) * uy
                        if 0.3 < s < largo - 0.3 and abs((py - y1) * ux - (px - x1) * uy) < 0.3:
                            cortes.add(round(s, 2))
                    cortes = sorted(cortes)
                    tramos = []
                    for s0, s1 in zip(cortes, cortes[1:]):
                        m = (s0 + s1) / 2
                        q = Point(x1 + ux * m + uy * 0.3, y1 + uy * m - ux * 0.3)
                        tapa = max((j for j in vecinos if geos[j].contains(q)), key=lambda j: techo[j], default=None)
                        if tapa is None:
                            tipo, base = ("p" if patios and any(patios.geometries[k].contains(q) for k in patios.query(q)) else "c"), zmin - 1.5
                        else:
                            tipo, base = ("p" if claves[tapa][0] == rc else "m"), techo[tapa]
                        if tapa is not None and base >= zt - 0.2:
                            continue
                        if tramos and tramos[-1][2:] == (tipo, base) and abs(tramos[-1][1] - s0) < 0.01:
                            tramos[-1] = (tramos[-1][0], s1, tipo, base)
                        else:
                            tramos.append((s0, s1, tipo, base))
                    for s0, s1, tipo, base in tramos:
                        e = (x1 + ux * s0, y1 + uy * s0, x1 + ux * s1, y1 + uy * s1)
                        muros.append([tipo, *(round(v, 2) for v in (e[0] - OX, e[1] - OY, e[2] - OX, e[3] - OY, base - OZ))])
                        if base < zref + 1:
                            choque.append(muros[-1][1:5])
            for q, zf, zc in tejado(p, zt, n, n > 1 and p.area > 30):
                v, idx = triangulos(q)
                if isinstance(zc, tuple):
                    zs = [zc[1] if zc[0].contains(Point(a)) else zf for a in v]
                else:
                    zs = [zf] * len(v)
                tejas.append([[round(float(c), 2) for a, z in zip(v, zs) for c in (a[0] - OX, a[1] - OY, z - OZ)], idx.tolist()])
        c = g.representative_point()
        yield (c.x, c.y), {"rc": rc, "n": n, **fichas.get(rc, {"anyo": 0, "uso": ""}), "s": zlib.crc32(rc.encode()) % 1000,
                           "z": round(zref - OZ, 2), "t": round(zt - OZ, 2), "m": muros, "r": tejas, "k": choque, "p": int(n > 1 and g.area > 30)}


# ---------- suelo ----------
def suelo_osm(caja):
    marco = box(*caja).buffer(20)
    capas, arboles = collections.defaultdict(list), []
    for e in json.loads((CRUDO / "osm.json").read_text(encoding="utf8"))["elements"]:
        t = e.get("tags", {})
        if e["type"] == "node":
            if t.get("natural") == "tree":
                arboles.append(utm(e["lat"], e["lon"]))
            continue
        lineas = [e] if e["type"] == "way" else [m for m in e.get("members", []) if m.get("role") != "inner"]
        lineas = [[utm(p["lat"], p["lon"]) for p in w["geometry"] if p] for w in lineas if w.get("geometry")]
        lineas = [c for c in lineas if len(c) > 1]
        if not lineas or "tunnel" in t:
            continue
        via = t.get("highway")
        if via in ANCHO and t.get("area") != "yes":
            capas["asfalto" if t.get("surface") not in ("sett", "paving_stones", "cobblestone") else "adoquin"] += [LineString(c).buffer(ANCHO[via] / 2) for c in lineas]
        elif via == "pedestrian":  # lo peatonal manda sobre el asfalto que lo cruza
            capas["peatonal"] += [LineString(c).buffer(3.5) for c in lineas]
        elif t.get("leisure") in ("park", "garden") or t.get("landuse") in ("grass", "forest", "meadow") or t.get("natural") in ("wood", "scrub", "grassland"):
            capas["hierba"] += [limpio(p) for p in polygonize(unary_union([LineString(c) for c in lineas]))]
    peatonal = unary_union(capas.pop("peatonal", []))
    capas["asfalto"] = [unary_union(capas["asfalto"]).difference(peatonal)]
    return {k: limpio(unary_union(v).intersection(marco)) for k, v in capas.items()}, [a for a in arboles if marco.contains(Point(a))]


def convertir(tramo):
    caja, suelo = tramo["caja"], Relieve()
    sectores = {}

    def sector(x, y):
        c = f"{math.floor((x - OX) / LADO)}_{math.floor((y - OY) / LADO)}"
        return sectores.setdefault(c, {"edificios": [], "suelo": {}, "arboles": []})

    for i in range(math.floor((caja[0] - OX) / LADO), math.ceil((caja[2] - OX) / LADO)):
        for j in range(math.floor((caja[1] - OY) / LADO), math.ceil((caja[3] - OY) / LADO)):
            sector(OX + i * LADO + 1, OY + j * LADO + 1)
    fichas, cuerpos = leer_catastro(caja)
    for (x, y), e in edificios(fichas, cuerpos, suelo):
        sector(x, y)["edificios"].append(e)
    capas, arboles = suelo_osm(caja)
    ocupado = unary_union(list(cuerpos.values()))
    for clave, s in sectores.items():
        i, j = map(int, clave.split("_"))
        celda = box(OX + i * LADO - 1, OY + j * LADO - 1, OX + (i + 1) * LADO + 1, OY + (j + 1) * LADO + 1)
        for tipo, g in capas.items():
            v = [[[round(c, 2) for x, y in a.coords for c in (x - OX, y - OY)] for a in (p.exterior, *p.interiors)] for p in partes(g.intersection(celda))]
            if v:
                s["suelo"][tipo] = v
    for x, y in arboles:
        if caja[0] < x < caja[2] and caja[1] < y < caja[3] and not ocupado.contains(Point(x, y)):
            sector(x, y)["arboles"].append([round(x - OX, 2), round(y - OY, 2)])

    SALIDA.mkdir(parents=True, exist_ok=True)
    for viejo in SALIDA.glob("*"):
        viejo.unlink()
    for clave, s in sectores.items():
        (SALIDA / f"s{clave}.json").write_text(json.dumps(s, separators=(",", ":")), encoding="utf8", newline="\n")
    # relieve: rejilla regular de 5 m, en centímetros sobre el origen
    paso, x0, y0 = 5, caja[0] - 100, caja[1] - 100
    nx, ny = (caja[2] - caja[0] + 200) // paso + 1, (caja[3] - caja[1] + 200) // paso + 1
    z = np.array([[suelo(x0 + c * paso, y0 + f * paso) - OZ for c in range(nx)] for f in range(ny)])
    (np.round(z * 100).astype("<i2")).tofile(SALIDA / "relieve.bin")
    p = tramo["paseo"]
    indice = {"tramo": tramo["nombre"], "lado": LADO, "bajo": BAJO, "planta": PLANTA, "sectores": sorted(sectores),
              "relieve": {"x0": x0 - OX, "y0": y0 - OY, "paso": paso, "nx": nx, "ny": ny},
              "paseo": [p[0] - OX, p[1] - OY, p[2] - OX, p[3] - OY]}
    (SALIDA / "indice.json").write_text(json.dumps(indice, ensure_ascii=False, separators=(",", ":")), encoding="utf8", newline="\n")
    ne = len({e["rc"] for s in sectores.values() for e in s["edificios"]})
    print(f"{tramo['nombre']}: {ne} edificios, {len(cuerpos)} cuerpos, {sum(len(s['arboles']) for s in sectores.values())} árboles, "
          f"{len(sectores)} sectores, {sum(f.stat().st_size for f in SALIDA.glob('*')) / 1024:.0f} KB")
    print("suelo", {k: round(g.area) for k, g in capas.items()}, "alturas", f"{z.min() + OZ:.1f}-{z.max() + OZ:.1f} m")
    print("plantas", dict(sorted(collections.Counter(n for _, n in cuerpos).items())))


if __name__ == "__main__":
    pedido = sys.argv[1] if len(sys.argv) > 1 else CFG["tramos"][-1]["id"]
    convertir(next(t for t in CFG["tramos"] if t["id"] == pedido))
