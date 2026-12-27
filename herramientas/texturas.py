"""Prepara web/tex/: muros, tejas y pavimentos de Poly Haven (CC0) y el dibujo propio de puertas, balcones y miradores."""
import io, pathlib, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

RAIZ = pathlib.Path(__file__).resolve().parent.parent
CRUDO, SAL = RAIZ / "datos/crudo/tex", RAIZ / "web/tex"
# nombre propio: (textura de Poly Haven, con relieve)
FOTOS = {"revoco": ("yellow_plaster", True), "sillar": ("sandstone_blocks_08", True), "mamposteria": ("old_stone_wall", True), "ladrillo": ("red_brick", True),
         "teja": ("clay_roof_tiles_02", True), "losa": ("rectangular_paving", False), "adoquin": ("cobblestone_floor_04", False), "asfalto": ("asphalt_07", False)}


def bajar(tarea):
    nombre, tipo = tarea
    f = CRUDO / f"{nombre}_{tipo}.jpg"
    if not f.exists():
        url = f"https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{nombre}/{nombre}_{tipo}_1k.jpg"
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "city-sandbox/1.0"}), timeout=40) as r:
            f.write_bytes(r.read())
    return Image.open(f).convert("RGB")


def igualar(im, chroma):
    """Deja el color medio en gris 0,42 (lineal): el tono de cada edificio lo pone su ficha."""
    a = (np.asarray(im, np.float32) / 255) ** 2.2
    # quita las manchas grandes, que delatan la repetición
    b = np.asarray(im.resize((8, 8), Image.BOX).resize(im.size, Image.BICUBIC), np.float32)
    a = a / ((b / 255) ** 2.2).clip(.01) ** .6
    luz = a.mean(2, keepdims=True)
    a = luz / luz.mean() * (1 - chroma) + a / a.mean((0, 1)) * chroma
    if chroma < .2:  # el enfoscado, casi liso: solo un rastro de manchas
        a = 1 + (a - 1) * .4
    a = a * .42
    return Image.fromarray((np.clip(a, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8))


# ---------- huecos: 8 x 5 casillas de 256 x 512 ----------
CW, CH, K = 256, 512, 3
MADERA, BLANCA, VERDE, GRIS = (84, 52, 34), (222, 219, 210), (62, 84, 66), (62, 64, 68)


class Casilla:
    """Dibujo en metros, desde la esquina superior izquierda. Donde queda transparente se ve el color de las jambas."""

    def __init__(self, ancho, alto):
        self.im = Image.new("RGBA", (CW * K, CH * K), (128, 128, 128, 0))
        self.d, self.sx, self.sy = ImageDraw.Draw(self.im), CW * K / ancho, CH * K / alto

    def caja(self, x, y, w, h, c):
        self.d.rectangle([x * self.sx, y * self.sy, (x + w) * self.sx, (y + h) * self.sy], fill=(*c, 255) if len(c) == 3 else c)

    def cristal(self, x, y, w, h, visillo=0.0, oscuro=1.0):
        n = 24
        for i in range(n):  # refleja el cielo arriba y la calle abajo
            t = i / n
            c = tuple(int(v * oscuro) for v in (104 - 62 * t, 118 - 68 * t, 128 - 72 * t))
            self.caja(x, y + h * i / n, w, h / n + .005, c)
        if visillo:
            for i in range(int(w / .035)):
                g = 150 + (i * 37 % 34)
                self.caja(x + i * .035, y + h * (1 - visillo), .035, h * visillo, (g, g, g - 8))
        self.caja(x, y, w, .05, (24, 26, 30))
        self.caja(x, y, .03, h, (30, 32, 36))

    def hoja(self, x, y, w, h, c, panel=.6, visillo=0.0):
        """Hoja de carpintería: marco, cristal con travesaño y panel ciego abajo."""
        osc = tuple(int(v * .6) for v in c)
        self.caja(x, y, w, h, c)
        g = .07
        self.cristal(x + g, y + g, w - 2 * g, h - panel - 2 * g, visillo)
        self.caja(x + g, y + (h - panel) * .4, w - 2 * g, .035, c)
        if panel:
            self.caja(x + g, y + h - panel + .02, w - 2 * g, panel - .1, osc)
            self.caja(x + g + .03, y + h - panel + .05, w - 2 * g - .06, panel - .16, c)

    def lista(self, r=1.2):
        return self.im.filter(ImageFilter.GaussianBlur(r)).resize((CW, CH), Image.LANCZOS)


def puerta(c, persiana=0.0, visillo=.0, contra=False):  # 1,30 x 2,60 con jambas de 0,14
    q = Casilla(1.3, 2.6)
    q.caja(.14, .14, 1.02, 2.46, (28, 24, 22))
    q.hoja(.17, .17, .47, 2.4, c, .55, visillo); q.hoja(.66, .17, .47, 2.4, c, .55, visillo)
    if persiana:
        for i in range(int(persiana * 2.4 / .05)):
            q.caja(.17, .17 + i * .05, .96, .05, (196 - i % 2 * 26, 184 - i % 2 * 26, 156 - i % 2 * 24))
    if contra:
        for x in (.17, .66):
            for i in range(44):
                q.caja(x + .05, .24 + i * .05, .37, .03, tuple(int(v * (.62 + i % 2 * .3)) for v in c))
    return q.lista()


def ventana(c, persiana=0.0, visillo=.0):  # 1,30 x 1,60
    q = Casilla(1.3, 1.6)
    q.caja(.14, .14, 1.02, 1.32, (28, 24, 22))
    q.hoja(.17, .17, .47, 1.26, c, 0, visillo); q.hoja(.66, .17, .47, 1.26, c, 0, visillo)
    for i in range(int(persiana * 1.26 / .05)):
        q.caja(.17, .17 + i * .05, .96, .05, (196 - i % 2 * 26, 184 - i % 2 * 26, 156 - i % 2 * 24))
    return q.lista()


def con_arco(im, jamba=.11):
    """Recorta en medio punto: fuera del arco vuelve el color de la jamba."""
    m, r = Image.new("L", (CW * K, CH * K), 0), (1 - 2 * jamba) * CW * K / 2
    d, x0, alto = ImageDraw.Draw(m), jamba * CW * K, .30 * CH * K
    d.ellipse([x0, .05 * CH * K, x0 + 2 * r, .05 * CH * K + 2 * alto], fill=255)
    d.rectangle([x0, .05 * CH * K + alto, x0 + 2 * r, CH * K], fill=255)
    im = im.copy(); im.putalpha(m.resize((CW, CH), Image.LANCZOS))
    return im


def mirador(visillo, bajo=.85):  # un vano de 0,65 x 3,05: solo el cristal tapa, el armazón toma el color de la ficha
    q = Casilla(.65, 3.05)
    q.cristal(.05, .38, .55, .42, visillo * .5)
    q.cristal(.05, .84, .55, 3.05 - .84 - bajo - .05, visillo)
    for i in range(6):  # sombra de los barrotes o del panel
        q.caja(.07 + i * .09, 3.05 - bajo + .06, .035, bajo - .2, (0, 0, 0, 90))
    q.caja(0, .3, .65, .04, (0, 0, 0, 110)); q.caja(0, 3.05 - bajo, .65, .03, (0, 0, 0, 90)); q.caja(0, 0, .02, 3.05, (0, 0, 0, 70)); q.caja(0, 2.98, .65, .07, (0, 0, 0, 80))
    return q.lista()


def cortina():  # muro cortina con antepecho azul
    q = Casilla(1.2, 3.05)
    q.cristal(.05, .1, 1.1, 1.75, .35, 1.15); q.caja(.05, 1.92, 1.1, 1.05, (28, 92, 122)); q.caja(.05, 1.92, 1.1, .2, (44, 116, 148))
    return q.lista()


def tienda(c, tipo):  # 2,60 x 3,10
    q = Casilla(2.6, 3.1)
    q.caja(.12, .12, 2.36, 2.98, c)
    q.caja(.2, .2, 2.2, .42, tuple(int(v * .72) for v in c))
    if tipo == "cierre":
        for i in range(34):
            q.caja(.25, .7 + i * .07, 2.1, .07, (112 - i % 2 * 26,) * 3)
        return q.lista()
    q.cristal(.25, .72, 1.25, 1.95, 0, .55); q.cristal(1.6, .72, .75, 2.3, 0, .45)
    azar = np.random.default_rng(len(tipo) + c[0])
    for i in range(16):  # escaparate
        x, y, g = .3 + azar.uniform(0, 1), 1.3 + azar.uniform(0, 1.1), azar.uniform(.5, 1)
        q.caja(x, y, azar.uniform(.06, .18), azar.uniform(.08, .26), tuple(int(v * g) for v in ((170, 140, 100), (120, 128, 130), (150, 96, 80))[i % 3]))
    for i in range(3):
        q.caja(.4 + i * .4, .8, .16, .04, (244, 226, 186))
    q.caja(.25, 2.67, 1.25, .4, tuple(int(v * .8) for v in c)); q.caja(2.2, 1.8, .04, .4, (190, 180, 160))
    return q.lista()


def portal(c, cristal=False):  # 1,60 x 3,00
    q = Casilla(1.6, 3.0)
    q.caja(.18, .18, 1.24, 2.82, tuple(int(v * .5) for v in c))
    q.cristal(.22, .22, 1.16, .42, 0, .7)
    for x in (.22, .82):
        q.caja(x, .7, .56, 2.3, c)
        for y, h in ((.8, .85), (1.75, .5), (2.35, .5)):
            if cristal and y < 1:
                q.cristal(x + .08, y, .4, h, 0, .6)
            else:
                q.caja(x + .08, y, .4, h, tuple(int(v * .66) for v in c)); q.caja(x + .12, y + .04, .32, h - .08, tuple(int(v * 1.08) for v in c))
    return q.lista()


def reja():  # 0,90 x 1,00
    q = Casilla(.9, 1.0)
    q.caja(.12, .12, .66, .76, (26, 24, 24))
    for i in range(6):
        q.caja(.16 + i * .115, .12, .025, .76, (70, 64, 58))
    for i in range(3):
        q.caja(.12, .3 + i * .2, .66, .025, (70, 64, 58))
    return q.lista()


def reloj():
    q = Casilla(1, 1)
    d, w, h = q.d, CW * K, CH * K
    d.ellipse([.04 * w, .04 * h, .96 * w, .96 * h], fill=(70, 62, 52, 255)); d.ellipse([.1 * w, .1 * h, .9 * w, .9 * h], fill=(236, 232, 220, 255))
    for i in range(12):
        a = i * np.pi / 6
        d.line([(.5 + .3 * np.sin(a)) * w, (.5 + .3 * np.cos(a)) * h, (.5 + .37 * np.sin(a)) * w, (.5 + .37 * np.cos(a)) * h], fill=(30, 28, 26, 255), width=14)
    d.line([.5 * w, .5 * h, .5 * w, .18 * h], fill=(20, 20, 20, 255), width=12); d.line([.5 * w, .5 * h, .7 * w, .62 * h], fill=(20, 20, 20, 255), width=16)
    return q.lista()


NARANJA = (178, 98, 56)


def balconera(c, persiana=False):  # 1,50 x 2,60: puerta de dos hojas con cuarterones
    q = Casilla(1.5, 2.6)
    q.caja(.06, .06, 1.38, 2.54, c)
    if persiana:
        for i in range(46):
            q.caja(.14, .14 + i * .053, 1.22, .053, tuple(int(v * (.98 - i % 2 * .2)) for v in c))
        return q.lista()
    for x in (.13, .78):
        for j in range(4):
            q.cristal(x, .14 + j * .6, .59, .55, .25, 1.1)
    q.caja(.72, .06, .06, 2.54, tuple(int(v * .7) for v in c))
    return q.lista()


def ventanita(c):  # 0,95 x 1,70 con antepecho de hierro
    q = Casilla(.95, 1.7)
    q.caja(.05, .05, .85, 1.6, c)
    for x in (.11, .5):
        for j in range(3):
            q.cristal(x, .12 + j * .5, .34, .45, .2)
    for i in range(12):
        q.caja(.07 + i * .07, .95, .018, .7, (30, 30, 32))
    for y in (.95, 1.25, 1.6):
        q.caja(.05, y, .85, .025, (30, 30, 32))
    return q.lista()


def linajes():  # escudo redondo: doce medallones alrededor del jinete
    q = Casilla(1, 1); d, w, h = q.d, CW * K, CH * K
    e = lambda x, y, r, a, c=(40, 28, 16): d.ellipse([(x - r) * w, (y - r) * h, (x + r) * w, (y + r) * h], fill=(*c, min(255, int(a * 1.35))))
    e(.5, .5, .49, 110); e(.5, .5, .455, 0)
    for i in range(12):
        a = i * np.pi / 6; x, y = .5 + .335 * np.sin(a), .5 + .335 * np.cos(a)
        e(x, y, .098, 150); e(x - .008, y - .008, .08, 25); e(x, y, .045, 105)
    e(.5, .5, .2, 150); e(.495, .495, .18, 20)
    d.ellipse([.38 * w, .46 * h, .6 * w, .58 * h], fill=(40, 28, 16, 130)); e(.5, .41, .045, 130)
    for x in (.41, .46, .54, .58):
        d.rectangle([x * w, .55 * h, (x + .02) * w, .65 * h], fill=(40, 28, 16, 130))
    return q.lista()


def portada():  # 2,30 x 3,90: hojas de cuarterones con medio punto
    q = Casilla(2.3, 3.9); c = (110, 66, 38)
    q.caja(0, 0, 2.3, 3.9, c)
    for x0 in (.06, 1.18):
        for i in range(3):
            for j in range(8):
                x, y, a, b = x0 + i * .355, .12 + j * .47, .31 if (i + j) % 2 else .2, .42 if (i + j) % 2 else .3
                q.caja(x, y, a, b, tuple(int(v * .6) for v in c)); q.caja(x + .04, y + .04, a - .08, b - .08, tuple(int(v * 1.15) for v in c))
    q.caja(1.13, 0, .04, 3.9, (40, 24, 14))
    m = Image.new("L", (CW * K, CH * K), 0); d = ImageDraw.Draw(m); r = 1.15 / 3.9 * CH * K
    d.ellipse([0, 0, CW * K, 2 * r], fill=255); d.rectangle([0, r, CW * K, CH * K], fill=255)
    im = q.lista(); im.putalpha(m.resize((CW, CH), Image.LANCZOS))
    return im


def vidriera():  # ventana de iglesia, proporción 1:2
    q = Casilla(1, 2)
    for j in range(10):
        for i in range(3):
            g = 60 + (i * 31 + j * 47) % 38
            q.caja(i / 3, j * .2, 1 / 3, .2, (g, g + 6, g + 10)); q.caja(i / 3, j * .2, .02, .2, (30, 30, 32)); q.caja(i / 3, j * .2, 1 / 3, .02, (30, 30, 32))
    m = Image.new("L", (CW * K, CH * K), 0); d = ImageDraw.Draw(m)
    d.ellipse([0, 0, CW * K, CH * K / 2], fill=255); d.rectangle([0, CH * K / 4, CW * K, CH * K], fill=255)
    im = q.lista(); im.putalpha(m.resize((CW, CH), Image.LANCZOS))
    return im


def abanico(abierto=False):  # portón en arco: radios de madera o paso en sombra
    q = Casilla(1, 1); d, w, h = q.d, CW * K, CH * K
    q.caja(0, 0, 1, 1, (34, 28, 24) if abierto else (40, 50, 58))
    if abierto:
        q.caja(.12, .3, .5, .7, (58, 48, 38)); q.caja(.2, .42, .16, .58, (26, 18, 14))
    else:
        for i in range(9):
            a = np.pi * i / 8
            d.line([.5 * w, .5 * h, (.5 + .5 * np.cos(a)) * w, (.5 - .5 * np.sin(a)) * h], fill=(74, 48, 32, 255), width=22)
        for x in range(8):
            q.caja(x / 8, .5, .115, .5, (86, 56, 38)); q.caja(x / 8 + .115, .5, .01, .5, (40, 26, 18))
        q.caja(0, .49, 1, .03, (60, 40, 28))
    m = Image.new("L", (w, h), 0); dm = ImageDraw.Draw(m); dm.ellipse([0, 0, w, h], fill=255); dm.rectangle([0, h // 2, w, h], fill=255)
    im = q.lista(); im.putalpha(m.resize((CW, CH), Image.LANCZOS))
    return im


def atlas():
    c = [puerta(MADERA), puerta(BLANCA, visillo=.7), puerta(MADERA, persiana=.62), puerta(VERDE), puerta(GRIS), puerta(MADERA, contra=True), puerta(BLANCA, persiana=.4), puerta(MADERA, visillo=.6),
         ventana(MADERA), ventana(BLANCA, visillo=.6), ventana(MADERA, persiana=.55), ventana(VERDE), ventana(GRIS), ventana(BLANCA, persiana=.8), con_arco(puerta(MADERA)), con_arco(ventana(MADERA)),
         mirador(0), mirador(.75), mirador(.4), cortina(), reja(), reloj(), con_arco(portal(MADERA)), con_arco(tienda(MADERA, "arco"), .08),
         tienda((66, 48, 38), "madera"), tienda((44, 46, 50), "gris"), tienda((52, 70, 62), "verdes"), tienda((96, 92, 86), "cierre"), portal(MADERA), portal((48, 44, 42), True), tienda((122, 92, 62), "clara"), tienda((92, 40, 36), "rojiza"),
         balconera(NARANJA), ventanita(NARANJA), linajes(), portada(), vidriera(), balconera(NARANJA, True), abanico(), abanico(True)]
    im = Image.new("RGBA", (CW * 8, CH * 5))
    for i, q in enumerate(c):
        im.paste(q, (i % 8 * CW, i // 8 * CH))
    return im


if __name__ == "__main__":
    CRUDO.mkdir(parents=True, exist_ok=True); SAL.mkdir(parents=True, exist_ok=True)
    tareas = [(n, t) for n, rel in FOTOS.values() for t in (("diff", "nor_gl") if rel else ("diff",))]
    with ThreadPoolExecutor(6) as ex:
        ims = dict(zip(tareas, ex.map(bajar, tareas)))
    for nombre, (ph, rel) in FOTOS.items():
        igualar(ims[ph, "diff"], {"revoco": .1, "teja": .3, "ladrillo": .3}.get(nombre, .35)).save(SAL / f"{nombre}.webp", quality=82)
        if rel:
            ims[ph, "nor_gl"].save(SAL / f"{nombre}_n.webp", quality=85)
    atlas().save(SAL / "huecos.png", optimize=True)
    print({f.name: f.stat().st_size // 1024 for f in sorted(SAL.iterdir())}, "KB")
