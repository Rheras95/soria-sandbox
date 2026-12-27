"""Prepara dist/ para publicar: igual que web/, con todos los datos en un solo ciudad.json (menos descargas en el móvil)."""
import json, pathlib, shutil

RAIZ = pathlib.Path(__file__).resolve().parent.parent
WEB, DIST = RAIZ / "web", RAIZ / "dist"
leer = lambda n: json.loads((WEB / "datos" / n).read_text(encoding="utf8"))

if DIST.exists():
    shutil.rmtree(DIST)
shutil.copytree(WEB, DIST, ignore=shutil.ignore_patterns("datos"))
nombres = ["indice.json", "relieve.json", "plano.json", *(f"s{c}.json" for c in leer("indice.json")["sectores"])]
(DIST / "ciudad.json").write_text(json.dumps({n: leer(n) for n in nombres}, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
p = DIST / "js/principal.js"
s = p.read_text(encoding="utf8")
i = s.index("const pedir = async")
j = s.index("};\n", i) + 3
s = s[:i] + "const ciudad = fetch('ciudad.json').then(p => { if (!p.ok) throw new Error('ciudad.json: ' + p.status); return p.json(); });\nconst pedir = async r => (await ciudad)[r];\n" + s[j:]
p.write_text(s, encoding="utf8", newline="\n")
print(sum(1 for f in DIST.rglob("*") if f.is_file()), "ficheros,", sum(f.stat().st_size for f in DIST.rglob("*") if f.is_file()) // 1024, "KB")
