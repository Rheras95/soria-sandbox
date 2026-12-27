"""Descarga los datos originales a datos/crudo/. No repite lo que ya está; para renovar algo, bórralo antes."""
import pathlib, urllib.parse, urllib.request, zipfile

CRUDO = pathlib.Path(__file__).resolve().parent.parent / "datos/crudo"
AGENTE = {"User-Agent": "city-sandbox/1.0"}
CATASTRO = "https://www.catastro.hacienda.gob.es/INSPIRE/Buildings/42/42900-SORIA/A.ES.SDGC.BU.42900.zip"
MDT = ("https://servicios.idee.es/wcs-inspire/mdt?service=WCS&version=2.0.1&request=GetCoverage"
       "&coverageId=Elevacion25830_5&format=image/tiff&subset=x(543600,545100)&subset=y(4623000,4624500)")


def bajar(url, destino, datos=None):
    """Baja a un fichero parcial y reanuda si el servidor corta (el del Catastro lo hace a menudo)."""
    if destino.exists():
        return print("ya está", destino.name)
    destino.parent.mkdir(parents=True, exist_ok=True)
    parcial = destino.with_suffix(".parcial")
    parcial.unlink(missing_ok=True)
    for _ in range(20):
        hay = parcial.stat().st_size if parcial.exists() else 0
        cab = dict(AGENTE, **({"Range": f"bytes={hay}-"} if hay else {}))
        try:
            with urllib.request.urlopen(urllib.request.Request(url, datos, cab), timeout=120) as r:
                total = int(r.headers.get("Content-Length") or 0) + (hay if r.status == 206 else 0)
                with parcial.open("ab" if r.status == 206 else "wb") as f:
                    while trozo := r.read(1 << 16):
                        f.write(trozo)
        except OSError as e:
            print("corte, se reanuda:", e)
            continue
        if parcial.stat().st_size >= total:
            parcial.replace(destino)
            return print("bajado", destino.name, destino.stat().st_size)
    raise SystemExit(f"No se pudo bajar {url}")


if __name__ == "__main__":
    consulta = (pathlib.Path(__file__).parent / "consulta-osm.txt").read_text(encoding="utf8")
    bajar("https://overpass-api.de/api/interpreter", CRUDO / "osm.json", urllib.parse.urlencode({"data": consulta}).encode())
    bajar(MDT, CRUDO / "mdt.tif")
    bajar(CATASTRO, CRUDO / "catastro/42900.zip")
    with zipfile.ZipFile(CRUDO / "catastro/42900.zip") as z:
        z.extractall(CRUDO / "catastro")
