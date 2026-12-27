"""Saca de web/datos el plano del juego (minimapa) y la red por la que anda la gente: web/datos/plano.json.

Uso: python herramientas/plano.py   (después de convertir.py)
"""
import json, math, pathlib
from shapely import STRtree, box
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

DATOS = pathlib.Path(__file__).resolve().parent.parent / "web/datos"
leer = lambda n: json.loads((DATOS / n).read_text(encoding="utf8"))
indice = leer("indice.json")
x0, y0, x1, y1 = indice["paseo"]
MARGEN, HOLGURA, TRAMO = 60, .55, 9  # metros: borde del plano, aire hasta el muro y largo máximo de tramo
marco = box(x0 - MARGEN, y0 - MARGEN, x1 + MARGEN, y1 + MARGEN)

huellas, zonas, muros = {}, {}, []
for clave in indice["sectores"]:
    s = leer(f"s{clave}.json")
    muros += s["choque"]
    for e in s["edificios"]:
        for v in e["v"]:
            muros += v["k"]
            for c, t in ([v["r"]] if v["r"] and isinstance(v["r"][0][0], (int, float)) else v["r"]):
                p = [(c[k], c[k + 1]) for k in range(0, len(c), 3)]
                huellas.setdefault(e["rc"], []).extend(Polygon([p[a] for a in t[k:k + 3]]) for k in range(0, len(t), 3))
    for capa, lista in s["suelo"].items():
        zonas.setdefault(capa, []).extend(Polygon(a[0], a[1:]) for a in ([[(q[k], q[k + 1]) for k in range(0, len(q), 2)] for q in p] for p in lista))


def anillos(g, tol):
    g = g.intersection(marco).simplify(tol)
    salida = []
    for p in getattr(g, "geoms", [g]):
        if p.geom_type == "Polygon" and p.area > 3:
            salida.append([[round(q, 1) for xy in a.coords[:-1] for q in xy] for a in (p.exterior, *p.interiors)])
    return salida


unir = lambda ps: unary_union([p.buffer(.03) for p in ps if p.area > 0])
edificios = [a for ps in huellas.values() for a in anillos(unir(ps), .25)]
suelo = {k: anillos(unir([p.buffer(0) for p in v]), .4) for k, v in zonas.items()}

# Red de paseo: las calles del mapa, a trozos, sin los que tocan un muro.
lineas = [LineString([m[:2], m[2:4]]) for m in muros]
arbol = STRtree(lineas)
nudos, vecinos = {}, {}
for _, p in indice["calles"]:
    pts = list(zip(p[::2], p[1::2]))
    for a, b in zip(pts, pts[1:]):
        n = max(1, math.ceil(math.dist(a, b) / TRAMO))
        tramo = [tuple(round(a[i] + (b[i] - a[i]) * k / n, 1) for i in (0, 1)) for k in range(n + 1)]
        for c, d in zip(tramo, tramo[1:]):
            if c == d or not all(x0 + 2 < q[0] < x1 - 2 and y0 + 2 < q[1] < y1 - 2 for q in (c, d)):
                continue
            if len(arbol.query(LineString([c, d]), predicate="dwithin", distance=HOLGURA)):
                continue
            vecinos.setdefault(c, set()).add(d)
            vecinos.setdefault(d, set()).add(c)
grupos, vistos = [], set()
for n in vecinos:
    if n in vistos:
        continue
    pila, g = [n], []
    vistos.add(n)
    while pila:
        q = pila.pop()
        g.append(q)
        for v in vecinos[q] - vistos:
            vistos.add(v)
            pila.append(v)
    grupos.append(g)
grupos.sort(key=len, reverse=True)
queda = sorted(q for g in grupos if len(g) > 5 for q in g)
num = {q: k for k, q in enumerate(queda)}
red = {"n": [q for p in queda for q in p], "v": [sorted(num[v] for v in vecinos[q]) for q in queda]}

(DATOS / "plano.json").write_text(json.dumps({"edificios": edificios, "suelo": suelo, "red": red}, separators=(",", ":")), encoding="utf8")
print(f"{len(edificios)} edificios, red de {len(queda)} nudos en grupos de {[len(g) for g in grupos[:6]]}, {(DATOS / 'plano.json').stat().st_size // 1024} KB")
