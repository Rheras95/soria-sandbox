"""Convierte Catastro, OSM y relieve en los sectores que carga el juego (web/datos/). Uso: convertir.py [id de tramo]"""
import collections, json, math, pathlib, re, sys, zlib
import mapbox_earcut, numpy as np, tifffile
from shapely import make_valid, prepare
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import linemerge, polygonize, unary_union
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
    cuerpos = {k: limpio(unary_union([p.buffer(0.03, join_style=2) for p in v]).buffer(-0.03, join_style=2)) for k, v in cuerpos.items()}
    # las rendijas de menos de metro y medio entre fincas son errores de dibujo: se las queda el vecino más bajo
    todo = unary_union(list(cuerpos.values()))
    cerca = todo.buffer(0.03)
    prepare(cerca)
    for g in partes(todo.buffer(0.75, join_style=2).buffer(-0.75, join_style=2).difference(todo)):
        borde = g.boundary
        if g.area > 0.02 and borde.intersection(cerca).length > 0.8 * borde.length:
            k = min((k for k, c in cuerpos.items() if c.distance(g) < 0.05), key=lambda k: k[1])
            cuerpos[k] = limpio(unary_union([cuerpos[k].buffer(0.02, join_style=2), g.buffer(0.02, join_style=2)]).buffer(-0.02, join_style=2))
    return fichas, cuerpos


# ---------- edificios ----------
FICHAS = json.loads((RAIZ / "datos/fichas.json").read_text(encoding="utf8"))["fichas"]
RUTA = LineString([(x + OX, y + OY) for x, y in json.loads((RAIZ / "pruebas/ruta-collado.json").read_text(encoding="utf8"))["puntos"]])


def triangulos(p):
    r = [np.array(c.coords[:-1]) for c in (p.exterior, *p.interiors)]
    v = np.vstack(r)
    return v, mapbox_earcut.triangulate_float64(v, np.cumsum([len(a) for a in r]).astype(np.uint32))


def lados(p):
    """Aristas con la normal hacia fuera a la derecha."""
    for a in (p.exterior, *p.interiors):
        for (x1, y1), (x2, y2) in zip(a.coords, a.coords[1:]):
            largo = math.hypot(x2 - x1, y2 - y1)
            if largo > 0.05:
                yield x1, y1, (x2 - x1) / largo, (y2 - y1) / largo, largo


def fondo(p):
    r = p.minimum_rotated_rectangle
    if not isinstance(r, Polygon):
        return 0
    c = r.exterior.coords
    return min(math.dist(c[0], c[1]), math.dist(c[1], c[2]))


PLAZA = Point(OX + 143, OY - 45)  # centro de la Plaza Mayor


def mira_ruta(x, y, nx, ny, alcance):
    """¿Da este muro al recorrido? Con alcance de plaza vale también mirar a la Plaza Mayor."""
    puntos = [RUTA.interpolate(RUTA.project(Point(x, y)))] + ([PLAZA] if alcance > 20 else [])
    return any((d := math.hypot(q.x - x, q.y - y)) < alcance and (q.x - x) * nx + (q.y - y) * ny > 0.35 * d for q in puntos)


def volumenes(cuerpos):
    """Pasa de «plantas» del Catastro a volúmenes [planta en que empieza, plantas que tiene].

    El Catastro dibuja aparte lo que vuela sobre la calle: la franja de los soportales y los miradores
    cuentan solo sus propias plantas, sin la baja, que está abierta."""
    por_rc = collections.defaultdict(list)
    for (rc, n), g in cuerpos.items():
        por_rc[rc].extend((n, orient(p.simplify(0.05))) for p in partes(g))
    calle = unary_union([g.buffer(0.15, join_style=2) for g in cuerpos.values()])
    calle = unary_union([p.exterior for p in partes(calle)])
    vol = []
    for rc, ps in por_rc.items():
        f = FICHAS.get(rc[:7], {})
        ps = [(min(n, f.get("tope", 99)) + (f.get("suma", 0) if n > 1 else 0), p) for n, p in ps]
        if "iguala" in f:
            ps = [(f["tope"] if n > 1 else n, p) for n, p in ps]
        maxn = max(n for n, _ in ps)
        todo = unary_union([p.buffer(0.02, join_style=2) for _, p in ps])
        abierto = todo.buffer(-1.45, join_style=2).buffer(1.46, join_style=2)
        dientes = Polygon()
        if abierto.area > 0.8 * todo.area:
            dientes = unary_union([d for d in partes(todo.difference(abierto)) if d.area > 0.6 and 0.3 < fondo(d) < 1.9 and d.distance(calle) < 0.4] or [Polygon()])
        planta0 = f.get("vu", 1)
        resto = []
        for n, p in ps:
            if any(p.contains(Point(x + OX, y + OY)) for x, y in f.get("vuela", [])):  # cuerpo colgado sobre la calle
                vol.append(dict(rc=rc, p=p, de=1, n=1, vuelo=1))
                continue
            if n < maxn and fondo(p) < 1.75 and p.distance(calle) < 0.4:
                vol.append(dict(rc=rc, p=p, de=planta0, n=n, vuelo=1))
                continue
            for d in partes(p.intersection(dientes)):
                if d.area > 0.6 and maxn > 1:
                    volado = f.get("sop", "-") != "-" and n == len(f["h"])
                    vol.append(dict(rc=rc, p=orient(d), de=1, n=max(1, n if volado else n - 1), vuelo=1))
                    p = p.difference(d.buffer(0.02, join_style=2))
            resto += [(n, orient(q.simplify(0.05))) for q in partes(p)]
        for n, p in resto:
            if f.get("sop", "-") != "-":
                otros = [q for m, q in resto if q is not p]
                frente = []
                for x, y, ux, uy, l in lados(p):
                    mx, my = x + ux * l / 2, y + uy * l / 2
                    a = f.get("lado")
                    if a and uy * a[0] - ux * a[1] < 0.8 or my - OY < f.get("ymin", -999):
                        continue
                    if l > 0.8 and calle.distance(Point(mx, my)) < 0.4 + 1.2 * (p.distance(dientes) < 0.1) and mira_ruta(mx, my, uy, -ux, f.get("al", 14)) and not any(q.contains(Point(mx + uy * 0.3, my - ux * 0.3)) for q in otros):
                        frente.append(LineString([(x, y), (x + ux * l, y + uy * l)]))
                linea = unary_union(frente) if frente else None
                if linea is not None and linea.length > 1.5:
                    franja = p
                    if p.area / linea.length > 6:
                        franja = p.intersection(linea.buffer(3.4, cap_style=2))
                        for q in partes(p.difference(franja.buffer(0.01, join_style=2))):
                            vol.append(dict(rc=rc, p=orient(q), de=0, n=n, vuelo=0))
                    for q in partes(franja):
                        vol.append(dict(rc=rc, p=orient(q), de=1, n=len(f["h"]), vuelo=0, frente=frente))
                    continue
            vol.append(dict(rc=rc, p=p, de=0, n=n, vuelo=0))
    for v in list(vol):  # la calle que cruza por debajo de un edificio
        if "paso" in FICHAS.get(v["rc"][:7], {}):
            hueco = LineString([(x + OX, y + OY) for x, y in FICHAS[v["rc"][:7]]["paso"]]).buffer(1.55, cap_style=2, join_style=2)
            dentro = [q for q in partes(v["p"].intersection(hueco)) if q.area > 0.5]
            if dentro:
                vol.remove(v)
                vol += [dict(v, p=orient(q), de=1, n=v["n"] - 1) for q in dentro]
                vol += [dict(v, p=orient(q)) for q in partes(v["p"].difference(hueco)) if q.area > 0.3]
    return vol


def tejado(v, tapado):
    """Triángulos del tejado. Las franjas pegadas a un cuerpo más alto llevan un solo faldón."""
    p, z = v["p"], v["zt"]
    if "techo" in v:
        for q in partes(v["techo"]):
            yield from tejado({**{k: v[k] for k in ("zt", "vuelo", "de", "n", "plana", "faldon")}, "p": q}, None)
        return
    if v["vuelo"] or p.area < 12 or v["plana"] or v["de"] + v["n"] < 2 and not v["faldon"]:
        yield p, lambda a: z
        return
    if tapado is not None and p.area / max(tapado.length, 1) < 7:
        libre = p.exterior.difference(tapado.buffer(0.35))
        if libre.length > 1:
            yield p, lambda a: z + min(1.6, 0.36 * libre.distance(Point(a)))
            return
    for d in (4.5, 3, 1.8):
        dentro = [q for q in partes(p.buffer(-d, join_style=2)) if q.area > 2]
        if dentro:
            sube, u = d * 0.42, unary_union(dentro)
            bordes = u.boundary.buffer(0.03)
            for q in dentro:
                yield q, lambda a: z + sube
            for q in partes(p.difference(u)):
                yield q, lambda a: z + sube if bordes.contains(Point(a)) else z
            return
    yield p, lambda a: z


def escalinatas(x, y, ux, uy, largo, cota, f, suelo, pisos):
    """Andén elevado con sus escaleras: por dónde se sube (pisos) y qué para (barandillas y pretiles)."""
    en = lambda s, d: (x + ux * s + uy * d, y + uy * s - ux * d)
    muro = lambda *p: [round(c, 2) for q in p for c in q]
    fondo, sale = 3.6, 2.5
    base = dict(o=[round(x, 2), round(y, 2)], u=[round(ux, 5), round(uy, 5)])
    pisos.append({**base, "s": [0, round(largo, 2)], "d": [-fondo, 0.12], "z": [round(cota, 2)] * 2})
    choque, previo = [muro(en(0, 0), en(0, -fondo)), muro(en(largo, 0), en(largo, -fondo))], 0
    for a, b in f["escaleras"]:
        abajo = min(suelo(*(c + o for c, o in zip(en(s, sale), (OX, OY)))) for s in (a, (a + b) / 2, b)) - OZ
        pisos.append({**base, "s": [a, b], "d": [0, sale], "z": [round(cota, 2), round(abajo, 2)]})
        choque += [muro(en(previo, 0.1), en(a, 0.1)), muro(en(a, 0), en(a, sale)), muro(en(b, 0), en(b, sale))]
        previo = b
    return choque + [muro(en(previo, 0.1), en(largo, 0.1))]


def edificios(fichas, cuerpos, suelo, pisos):
    refs = {}
    for (rc, n), g in cuerpos.items():
        refs.setdefault(rc, []).extend(suelo(x, y) for p in partes(g) for x, y in p.exterior.coords)
    for (rc, n), g in cuerpos.items():  # una torre se apoya en su sitio, no en la media de la finca
        if "suma" in FICHAS.get(rc[:7], {}) and n == max(m for r, m in cuerpos if r == rc):
            refs[rc] = [suelo(x, y) for p in partes(g) for x, y in p.exterior.coords]
    refs = {rc: (min(v), sum(v) / len(v)) for rc, v in refs.items()}
    vol = volumenes(cuerpos)
    alto = lambda k, f: f.get("hb", BAJO) + (k - 1) * f.get("hp", PLANTA) if k else 0  # cota del forjado k
    for v in vol:  # los monumentos se levantan sobre la plaza, no sobre la media del solar
        f = FICHAS.get(v["rc"][:7], {})
        if "alza" in f and v.get("frente"):
            l = max(v["frente"], key=lambda l: l.length)
            (x1, y1), (x2, y2) = l.coords[0], l.coords[-1]
            nx, ny = (y2 - y1) / l.length, (x1 - x2) / l.length
            cota = max(suelo(x1 + (x2 - x1) * k / 20 + nx, y1 + (y2 - y1) * k / 20 + ny) for k in range(21)) + f["alza"]
            refs[v["rc"]] = (refs[v["rc"]][0], cota)
    for v in vol:
        v["zmin"], v["z"] = refs[v["rc"]]
        f = FICHAS.get(v["rc"][:7], {})
        v["nave"] = "nave" in f and v["n"] == 1 and v["p"].area > 250
        v["plana"], v["faldon"] = "plana" in f, v["nave"] and "faldon" in f
        v["zt"] = v["z"] + (f["nave"] if v["nave"] else alto(v["de"] + v["n"], f))
        v["zb"] = v["z"] + alto(v["de"], f) if v["de"] else v["zmin"] - 1.5
    # en un monumento, el soportal y el cuerpo de detrás comparten tejado
    for rc in {v["rc"] for v in vol if "alza" in FICHAS.get(v["rc"][:7], {})}:
        cima = max(v["zt"] for v in vol if v["rc"] == rc)
        juntos = [v for v in vol if v["rc"] == rc and v["zt"] > cima - 0.1 and not v["vuelo"]]
        for v in juntos:
            v["techo"] = Polygon()
        juntos[0]["techo"] = unary_union([v["p"].buffer(0.05, join_style=2) for v in juntos])
    geos = [v["p"] for v in vol]
    arbol = STRtree(geos)
    manzanas = unary_union([g.buffer(0.15, join_style=2) for g in geos])
    patios = STRtree([Polygon(h) for m in partes(manzanas) for h in m.interiors if Polygon(h).area < 450])
    salida = {}
    for i, v in enumerate(vol):
        p, rc = v["p"], v["rc"]
        c = p.representative_point()
        e = salida.setdefault(rc, dict(pos=(c.x, c.y), rc=rc, **fichas.get(rc, {"anyo": 0, "uso": ""}), s=zlib.crc32(rc.encode()) % 1000,
                                       z=round(v["z"] - OZ, 2), v=[]))
        muros, choque, tapado = [], [], []
        vecinos = [j for j in arbol.query(p.buffer(0.4)) if j != i]
        for x, y, ux, uy, largo in lados(p):
            # se corta exactamente donde empieza o acaba cada volumen pegado
            guia = LineString([(x + uy * 0.1, y - ux * 0.1), (x + ux * largo + uy * 0.1, y + uy * largo - ux * 0.1)])
            pega, cortes = {}, {0.0, largo}
            for j in vecinos:
                corte = guia.intersection(geos[j])
                for g in getattr(corte, "geoms", [corte]):
                    if g.length > 0.03:
                        a, b = sorted((c[0] - guia.coords[0][0]) * ux + (c[1] - guia.coords[0][1]) * uy for c in (g.coords[0], g.coords[-1]))
                        a, b = 0.0 if a < 0.06 else round(a, 2), largo if b > largo - 0.06 else round(b, 2)
                        pega.setdefault(j, []).append((a, b))
                        cortes |= {a, b}
            cortes, tramos = sorted(cortes), []
            for s0, s1 in zip(cortes, cortes[1:]):
                m = (s0 + s1) / 2
                q = Point(x + ux * m + uy * 0.3, y + uy * m - ux * 0.3)
                pegados = [vol[j] for j, v2 in pega.items() if any(a <= m <= b for a, b in v2)]
                if any(w["zt"] > v["zt"] + 0.2 and w["rc"] == rc for w in pegados):
                    tapado.append(LineString([(x + ux * s0, y + uy * s0), (x + ux * s1, y + uy * s1)]))
                patio = any(patios.geometries[k].contains(q) for k in patios.query(q))
                # lo que queda a la vista: la altura del muro menos la de cada volumen pegado
                vista = [(v["zb"], v["zt"], "p" if patio else "c")]
                for w in pegados:
                    sig = []
                    for a, b, t in vista:
                        if w["zb"] > a + 0.05:
                            sig.append((a, min(b, w["zb"]), "s" if t == "c" and w["de"] and not w["vuelo"] else t))
                        if w["zt"] < b - 0.05:
                            sig.append((max(a, w["zt"]), b, "p" if w["rc"] == rc else "m"))
                    vista = [k for k in sig if k[1] - k[0] > 0.1]
                for a, b, t in vista:
                    if v["vuelo"] and t not in "ms":
                        t = "g"
                    for r in tramos:
                        if r[2:] == [t, a, b] and abs(r[1] - s0) < 0.01:
                            r[1] = s1
                            break
                    else:
                        tramos.append([s0, s1, t, a, b])
            for s0, s1, t, a, b in tramos:
                r = [round(k, 2) for k in (x + ux * s0 - OX, y + uy * s0 - OY, x + ux * s1 - OX, y + uy * s1 - OY, a - OZ, b - OZ)]
                mx, my = x + ux * (s0 + s1) / 2, y + uy * (s0 + s1) / 2
                muros.append([t, *r, int(t == "c" and mira_ruta(mx, my, uy, -ux, 14))])
                if a < v["z"] + 1:
                    choque.append(r[:4])
        tejas = []
        tapado = unary_union(tapado) if tapado else None
        for q, cota in tejado(v, tapado):
            pts, idx = triangulos(q)
            tejas.append([[round(float(c), 2) for a in pts for c in (a[0] - OX, a[1] - OY, cota(a) - OZ)], idx.tolist()])
        d = {"n": v["de"] + v["n"], "t": round(v["zt"] - OZ, 2), "m": muros, "r": tejas, "k": choque, "p": int(not v["vuelo"] and not v["plana"] and p.area >= 12 and (v["de"] + v["n"] > 1 or v["faldon"]))}
        if v["vuelo"]:
            d["g"] = 1
        if v["nave"]:
            d["nave"] = 1
        if v["de"]:  # techo visto desde abajo
            pts, idx = triangulos(p)
            d["b"] = [[round(float(c), 2) for a in pts for c in (a[0] - OX, a[1] - OY, v["zb"] - OZ)], idx.tolist()]
        if v.get("frente"):  # línea de pilares
            lin = unary_union([l.intersection(p.buffer(0.1)) for l in v["frente"]])
            lin = linemerge(lin) if hasattr(lin, "geoms") else lin
            d["s"] = []
            for l in getattr(lin, "geoms", [lin]):
                l = l.simplify(0.35)
                for (x1, y1), (x2, y2) in zip(l.coords, l.coords[1:]):
                    if math.dist((x1, y1), (x2, y2)) > 1.2:
                        if not mira_ruta((x1 + x2) / 2, (y1 + y2) / 2, y2 - y1, x1 - x2, 99):
                            x1, y1, x2, y2 = x2, y2, x1, y1
                        d["s"].append([round(k, 2) for k in (x1 - OX, y1 - OY, x2 - OX, y2 - OY)])
            for x1, y1, x2, y2 in d["s"]:  # los pilares también paran
                largo = math.dist((x1, y1), (x2, y2))
                f = FICHAS[rc[:7]]
                k, (m0, m1), a2 = f.get("arcos") or max(1, round(largo / 3.3)), f.get("margen", (0, 0)), f.get("pilar", .28)
                ux, uy = (x2 - x1) / largo, (y2 - y1) / largo
                for h in range(k + 1):
                    a = min(max(m0 + (largo - m0 - m1) * h / k, 0.28), largo - 0.28)
                    q = [(x1 + ux * (a + i) + uy * j, y1 + uy * (a + i) - ux * j) for i, j in ((-a2, 0), (a2, 0), (a2, -.55), (-a2, -.55), (-a2, 0))]
                    choque += [[round(c, 2) for c in (*q0, *q1)] for q0, q1 in zip(q, q[1:])]
                if "escaleras" in f and largo > 20:
                    choque += escalinatas(x1, y1, ux, uy, largo, v["z"] - OZ, f, suelo, pisos)
        e["v"].append(d)
    for rc, e in salida.items():
        if rc[:7] in FICHAS:
            e["f"] = FICHAS[rc[:7]]
        e["n"], e["t"] = max(v["n"] for v in e["v"]), max(v["t"] for v in e["v"])
        yield e.pop("pos"), e


# ---------- suelo ----------
def suelo_osm(caja):
    marco = box(*caja).buffer(20)
    capas, arboles, calles, publico = collections.defaultdict(list), [], [], []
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
        if via:
            publico += [LineString(c).buffer(9 if via in ANCHO else 6.5) for c in lineas]
        if t.get("place") == "square" or t.get("leisure") or t.get("amenity") == "parking" or t.get("landuse") == "grass":
            publico += [limpio(Polygon(c)) for c in lineas if len(c) > 3]
        if t.get("name") and (via or t.get("place") == "square"):
            calles += [[t["name"], [round(v, 1) for x, y in c for v in (x - OX, y - OY)]] for c in lineas if marco.intersects(LineString(c))]
        if via in ANCHO and t.get("area") != "yes":
            capas["asfalto" if t.get("surface") not in ("sett", "paving_stones", "cobblestone") else "adoquin"] += [LineString(c).buffer(ANCHO[via] / 2) for c in lineas]
        elif t.get("place") == "square" and len(lineas[0]) > 3 and lineas[0][0] == lineas[0][-1]:
            capas["peatonal"].append(limpio(Polygon(lineas[0])))
        elif via == "pedestrian":  # lo peatonal manda sobre el asfalto que lo cruza
            capas["peatonal"] += [LineString(c).buffer(3.5) for c in lineas]
        elif t.get("leisure") in ("park", "garden") or t.get("landuse") in ("grass", "forest", "meadow") or t.get("natural") in ("wood", "scrub", "grassland"):
            capas["hierba"] += [limpio(p) for p in polygonize(unary_union([LineString(c) for c in lineas]))]
    peatonal = unary_union(capas.pop("peatonal", []))
    for k in ("asfalto", "adoquin"):
        capas[k] = [unary_union(capas[k]).difference(peatonal)]
    return {k: limpio(unary_union(v).intersection(marco)) for k, v in capas.items()}, [a for a in arboles if marco.contains(Point(a))], calles, unary_union(publico)


def convertir(tramo):
    caja, suelo = tramo["caja"], Relieve()
    sectores, pisos, discos = {}, [], []

    def sector(x, y):
        c = f"{math.floor((x - OX) / LADO)}_{math.floor((y - OY) / LADO)}"
        return sectores.setdefault(c, {"edificios": [], "suelo": {}, "arboles": [], "tapias": [], "choque": []})

    for i in range(math.floor((caja[0] - OX) / LADO), math.ceil((caja[2] - OX) / LADO)):
        for j in range(math.floor((caja[1] - OY) / LADO), math.ceil((caja[3] - OY) / LADO)):
            sector(OX + i * LADO + 1, OY + j * LADO + 1)
    fichas, cuerpos = leer_catastro(caja)
    for (x, y), e in edificios(fichas, cuerpos, suelo, pisos):
        sector(x, y)["edificios"].append(e)
    capas, arboles, calles, publico = suelo_osm(caja)
    ocupado = unary_union(list(cuerpos.values()))
    publico = unary_union([publico, *(Polygon([(x + OX, y + OY) for x, y in z]) for z in tramo.get("publico", []))])
    # lo que ni es edificio ni está junto a una vía pública es finca privada: patio de tierra, cerrado con tapia
    libre = box(*caja).difference(ocupado.buffer(0.05, join_style=2))
    fincas = [q for q in partes(libre.difference(publico).buffer(-1.6, join_style=2).buffer(1.6, join_style=2).intersection(libre)) if q.area > 25]
    # un rincón pequeño abierto a la calle no es una finca, es acera
    fincas = [q for q in fincas if q.area > 130 or q.boundary.intersection(publico.buffer(0.3)).length < 0.3 * q.length]
    patios = [Polygon(h) for m in partes(ocupado.buffer(0.05, join_style=2)) for h in m.interiors]
    centro_calle = publico.buffer(-6)
    prepare(centro_calle)
    capas["finca"] = limpio(unary_union(fincas + [q for q in patios if not centro_calle.intersects(q)]))
    for k in ("asfalto", "adoquin"):
        capas["finca"] = limpio(capas["finca"].difference(capas[k]))
    calle = libre.difference(capas["finca"].buffer(0.02))
    for q in partes(capas["finca"]):
        linde = q.boundary.intersection(calle.buffer(0.1)).difference(box(*caja).boundary.buffer(1))
        linde = linemerge(linde) if hasattr(linde, "geoms") and all(g.geom_type == "LineString" for g in linde.geoms) else linde
        for l in getattr(linde, "geoms", [linde]):
            if l.geom_type != "LineString" or l.length < 0.6:
                continue
            for (x1, y1), (x2, y2) in zip((c := l.simplify(0.15).coords), c[1:]):
                n = max(1, math.ceil(math.dist((x1, y1), (x2, y2)) / 6))
                for k in range(n):  # a trozos, para que siga la cuesta
                    a, b = ((x1 + (x2 - x1) * f / n, y1 + (y2 - y1) * f / n) for f in (k, k + 1))
                    if any(math.hypot((a[0] + b[0]) / 2 - OX - x, (a[1] + b[1]) / 2 - OY - y) < r for x, y, r in tramo.get("sin_tapia", [])):
                        continue
                    m = [round(v, 2) for v in (a[0] - OX, a[1] - OY, b[0] - OX, b[1] - OY)]
                    s = sector((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
                    s["tapias"].append(m)
                    s["choque"].append(m)
    for x1, y1, x2, y2 in tramo.get("choques", []):
        sector((x1 + x2) / 2 + OX, (y1 + y2) / 2 + OY)["choque"].append([x1, y1, x2, y2])
    for tipo, mx, my in tramo.get("muebles", []):
        s = sector(mx + OX, my + OY)
        if tipo == "fuente":
            c, d = math.cos(-0.21), math.sin(-0.21)
            e = [(mx + c * a - d * b, my + d * a + c * b) for a, b in ((-5, -4), (5, -4), (5, 4), (-5, 4), (-5, -4))]
        else:
            r = {"tarta": 1.05, "gerardo": 0.7}[tipo]
            e = [(mx + r * math.cos(k * math.pi / 4), my + r * math.sin(k * math.pi / 4)) for k in range(9)]
        s["choque"] += [[round(v, 2) for v in (*a, *b)] for a, b in zip(e, e[1:])]
        if tipo == "tarta":  # gradas circulares por las que se puede subir
            base = suelo(mx + OX, my + OY) - OZ
            discos += [[mx, my, r, round(base + h, 2)] for r, h in ((4.9, 0.32), (4.3, 0.5), (2.35, 0.68), (1.85, 0.84))]
    for clave, s in sectores.items():
        i, j = map(int, clave.split("_"))
        celda = box(OX + i * LADO - 1, OY + j * LADO - 1, OX + (i + 1) * LADO + 1, OY + (j + 1) * LADO + 1)
        for tipo, g in capas.items():
            v = [[[round(c, 2) for x, y in a.coords for c in (x - OX, y - OY)] for a in (p.exterior, *p.interiors)] for p in partes(g.intersection(celda))]
            if v:
                s["suelo"][tipo] = v
    for x, y in arboles:
        if caja[0] < x < caja[2] and caja[1] < y < caja[3] and not ocupado.contains(Point(x, y)):
            s, u, v = sector(x, y), round(x - OX, 2), round(y - OY, 2)
            s["arboles"].append([u, v])
            e = [(u - .2, v - .2), (u + .2, v - .2), (u + .2, v + .2), (u - .2, v + .2), (u - .2, v - .2)]
            s["choque"] += [[round(k, 2) for k in (*a, *b)] for a, b in zip(e, e[1:])]

    SALIDA.mkdir(parents=True, exist_ok=True)
    for viejo in SALIDA.glob("*"):
        viejo.unlink()
    for clave, s in sectores.items():
        (SALIDA / f"s{clave}.json").write_text(json.dumps(s, separators=(",", ":")), encoding="utf8", newline="\n")
    # relieve: rejilla regular de 5 m, en centímetros sobre el origen
    paso, x0, y0 = 5, caja[0] - 100, caja[1] - 100
    nx, ny = (caja[2] - caja[0] + 200) // paso + 1, (caja[3] - caja[1] + 200) // paso + 1
    z = np.array([[suelo(x0 + c * paso, y0 + f * paso) - OZ for c in range(nx)] for f in range(ny)])
    (SALIDA / "relieve.json").write_text(json.dumps(np.round(z * 100).astype(int).ravel().tolist(), separators=(",", ":")), encoding="utf8", newline="\n")
    p = tramo["paseo"]
    indice = {"tramo": tramo["nombre"], "lado": LADO, "bajo": BAJO, "planta": PLANTA, "sectores": sorted(sectores),
              "relieve": {"x0": x0 - OX, "y0": y0 - OY, "paso": paso, "nx": nx, "ny": ny},
              "calles": calles, "muebles": tramo.get("muebles", []), "pisos": pisos, "discos": discos,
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
