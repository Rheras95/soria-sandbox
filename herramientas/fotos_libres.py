"""Baja fotos de Wikimedia Commons con autor y licencia. Referencia: datos/crudo/libres/.
Uso: fotos_libres.py <lat> <lon> <radio en metros>   |   fotos_libres.py "Nombre de la categoría" """
import json, pathlib, re, sys, time, urllib.parse, urllib.request

DEST = pathlib.Path(__file__).resolve().parent.parent / "datos/crudo/libres"
API = "https://commons.wikimedia.org/w/api.php?"


def pedir(url):
    for espera in (0, 2, 5):
        time.sleep(espera)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "city-sandbox/1.0"}), timeout=20) as r:
                return r.read()
        except OSError as e:
            fallo = e
    print("no se pudo:", fallo)


def main(*donde):
    DEST.mkdir(parents=True, exist_ok=True)
    p = dict(action="query", format="json", prop="imageinfo", iiprop="url|extmetadata", iiurlwidth=960, iiextmetadatafilter="Artist|LicenseShortName")
    if len(donde) == 3:
        p |= dict(generator="geosearch", ggscoord=f"{donde[0]}|{donde[1]}", ggsradius=donde[2], ggslimit=50, ggsnamespace=6)
    else:
        p |= dict(generator="categorymembers", gcmtitle="Category:" + donde[0], gcmtype="file", gcmlimit=30)
    lista = json.loads((DEST / "lista.json").read_text(encoding="utf8")) if (DEST / "lista.json").exists() else {}
    t0 = time.time()
    for q in json.loads(pedir(API + urllib.parse.urlencode(p))).get("query", {}).get("pages", {}).values():
        i, f = q["imageinfo"][0], DEST / f"{q['pageid']}.jpg"
        m = i["extmetadata"]
        lista[str(q["pageid"])] = {"titulo": q["title"][5:], "autor": re.sub(r"<[^>]+>", "", m.get("Artist", {}).get("value", "")).strip()[:80], "licencia": m.get("LicenseShortName", {}).get("value", "")}
        if not f.exists() and time.time() - t0 < 50 and (b := pedir(i["thumburl"])):
            f.write_bytes(b)
            time.sleep(.3)
    (DEST / "lista.json").write_text(json.dumps(lista, ensure_ascii=False, indent=1), encoding="utf8")
    print(len(lista), "en lista,", len(list(DEST.glob("*.jpg"))), "bajadas")


if __name__ == "__main__":
    main(*sys.argv[1:])
