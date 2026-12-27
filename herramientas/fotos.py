"""Baja la foto de fachada del Catastro de los edificios que dan al recorrido. Solo como referencia: van a datos/crudo/."""
import json, math, pathlib, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor

RAIZ = pathlib.Path(__file__).resolve().parent.parent
FOTOS = RAIZ / "datos/crudo/fachadas"
URL = "https://ovc.catastro.meh.es/OVCServWeb/OVCWcfLibres/OVCFotoFachada.svc/RecuperarFotoFachadaGet?ReferenciaCatastral="


def frentes(alcance=14):
    """Edificios con muro a la calle cerca de la ruta: referencia, plantas, metros de fachada y orden de paso."""
    ruta = json.loads((RAIZ / "pruebas/ruta-collado.json").read_text(encoding="utf8"))["puntos"]
    finos, s = [], 0
    for (x1, y1), (x2, y2) in zip(ruta, ruta[1:]):
        d = math.dist((x1, y1), (x2, y2))
        finos += [(s + d * k / 10, x1 + (x2 - x1) * k / 10, y1 + (y2 - y1) * k / 10, (x2 - x1) / d, (y2 - y1) / d) for k in range(10)]
        s += d
    r = {}
    for f in (RAIZ / "web/datos").glob("s*.json"):
        for e in json.loads(f.read_text(encoding="utf8"))["edificios"]:
            for t, x1, y1, x2, y2, base in e["m"]:
                largo = math.dist((x1, y1), (x2, y2))
                if t != "c" or base > e["z"] + 1 or largo < 1:
                    continue
                mx, my, nx, ny = (x1 + x2) / 2, (y1 + y2) / 2, (y2 - y1) / largo, -(x2 - x1) / largo
                d, s, px, py, ux, uy = min((math.dist((mx, my), p[1:3]), *p) for p in finos)
                if d < alcance and (px - mx) * nx + (py - my) * ny > .5 * d:  # el muro mira a la calle
                    a = r.setdefault(e["rc"], {"s": s, "lado": "norte" if ux * (my - py) - uy * (mx - px) > 0 else "sur", "plantas": 0, "frente": 0, "anyo": e["anyo"], "x": mx, "y": my})
                    a["plantas"], a["frente"] = max(a["plantas"], e["n"]), round(a["frente"] + largo, 1)
    return dict(sorted(r.items(), key=lambda k: k[1]["s"]))


def bajar(rc):
    f = FOTOS / f"{rc}.jpg"
    if not f.exists():
        try:
            with urllib.request.urlopen(urllib.request.Request(URL + rc, headers={"User-Agent": "city-sandbox/1.0"}), timeout=30) as r:
                b = r.read()
            if b[:2] != b"\xff\xd8":
                return rc, 0
            f.write_bytes(b)
        except OSError:
            return rc, 0
    return rc, f.stat().st_size


if __name__ == "__main__":
    FOTOS.mkdir(parents=True, exist_ok=True)
    fr = frentes()
    with ThreadPoolExecutor(4) as ex:
        tam = dict(ex.map(bajar, fr))
    for rc, a in fr.items():
        print(rc, f"{a['s']:.0f}m", a["lado"], a["plantas"], "pl", a["frente"], "m", a["anyo"], (round(a["x"]), round(a["y"])), "" if tam[rc] else "SIN FOTO")
