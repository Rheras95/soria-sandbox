"""Render de una fase en Blender, con la geometría del juego (datos/crudo/blender.json).
Uso: blender -b -P herramientas/render.py -- <carpeta de salida> [muestras]"""
import json, math, pathlib, sys, time
import bpy, numpy as np
from mathutils import Matrix, Vector

RAIZ = pathlib.Path(__file__).resolve().parent.parent
args = sys.argv[sys.argv.index("--") + 1:]
SALIDA, MUESTRAS = pathlib.Path(args[0]).resolve(), int(args[1]) if len(args) > 1 else 64
D = json.loads((RAIZ / "datos/crudo/blender.json").read_text(encoding="utf8"))
bpy.ops.wm.read_factory_settings(use_empty=True)
escena = bpy.context.scene
lineal = lambda c: tuple(((v / 255) / 12.92 if v < 10 else ((v / 255 + .055) / 1.055) ** 2.4) for v in c)
hexa = lambda h: lineal(bytes.fromhex(h))


def imagen(nombre, px):
    im = bpy.data.images.new(nombre, px.shape[1], px.shape[0], alpha=True, float_buffer=True, is_data=True)
    im.pixels.foreach_set(px.astype(np.float32).ravel())
    im.pack()
    return im


def dibujo(ancho, alto, rects):
    """Devuelve color (alfa = tapa el muro) y brillo (1 = cristal). Coordenadas desde arriba, como en el juego."""
    c, b = np.zeros((alto, ancho, 4)), np.zeros((alto, ancho, 4))
    b[..., 3] = 1
    for x, y, w, h, tono, cristal in rects:
        z = np.s_[int(y):int(y + h), int(x):int(x + w)]
        c[z] = (*hexa(tono), 1)
        b[z] = (cristal, cristal, cristal, 1)
    return c[::-1], b[::-1]


def hueco(x, y, w, h, marco):
    return [(x - 7, y - 7, w + 14, h + 14, marco, 0), (x, y, w, h, "1d262b", 1), (x + w / 2 - 3, y, 6, h, "ded6c6", 0)]


DIBUJOS = {
    "balcon": dibujo(256, 288, hueco(82, 52, 92, 226, "cfc4ae")),
    "ventana": dibujo(256, 288, hueco(74, 74, 108, 130, "d8cfbd")),
    "comercio": dibujo(256, 360, [(0, 326, 256, 34, "8b8172", 0), (16, 70, 224, 290, "3a322c", 0), (28, 116, 200, 208, "27323a", 1), (124, 116, 8, 208, "3a322c", 0)]),
    "portal": dibujo(256, 360, [(0, 326, 256, 34, "8b8172", 0), (64, 72, 128, 288, "b5a88f", 0), (78, 88, 100, 272, "4a2f20", 0), (126, 88, 4, 272, "2c1a13", 0)]),
}


def material(nombre, tapa=None):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    p = next(x for x in n if x.type == "BSDF_PRINCIPLED")
    p.inputs["Roughness"].default_value = .85
    col = n.new("ShaderNodeVertexColor"); col.layer_name = "color"
    # el muro no es un color plano: manchas suaves
    ruido, coord = n.new("ShaderNodeTexNoise"), n.new("ShaderNodeNewGeometry")
    ruido.inputs["Scale"].default_value = .7; ruido.inputs["Detail"].default_value = 8
    l.new(coord.outputs["Position"], ruido.inputs["Vector"])
    hsv, rango = n.new("ShaderNodeHueSaturation"), n.new("ShaderNodeMapRange")
    rango.inputs["To Min"].default_value, rango.inputs["To Max"].default_value = .72, 1.2
    l.new(ruido.outputs[0], rango.inputs["Value"]); l.new(rango.outputs[0], hsv.inputs["Value"]); l.new(col.outputs["Color"], hsv.inputs["Color"])
    sale = hsv.outputs["Color"]
    if tapa:
        t, b = n.new("ShaderNodeTexImage"), n.new("ShaderNodeTexImage")
        t.image, b.image = imagen(nombre, tapa[0]), imagen(nombre + "_brillo", tapa[1])
        if nombre in ("comercio", "portal"):  # la planta baja no se repite en vertical
            uv, sep, fija, une = n.new("ShaderNodeUVMap"), n.new("ShaderNodeSeparateXYZ"), n.new("ShaderNodeClamp"), n.new("ShaderNodeCombineXYZ")
            fija.inputs["Min"].default_value, fija.inputs["Max"].default_value = .004, .996
            l.new(uv.outputs[0], sep.inputs[0]); l.new(sep.outputs[0], une.inputs[0]); l.new(sep.outputs[1], fija.inputs[0]); l.new(fija.outputs[0], une.inputs[1])
            for x in (t, b):
                l.new(une.outputs[0], x.inputs["Vector"])
        mezcla = n.new("ShaderNodeMix"); mezcla.data_type = "RGBA"
        ent = [i for i in mezcla.inputs if i.type == "RGBA"]
        l.new(t.outputs["Alpha"], mezcla.inputs[0]); l.new(sale, ent[0]); l.new(t.outputs["Color"], ent[1])
        sale = next(o for o in mezcla.outputs if o.type == "RGBA")
        r = n.new("ShaderNodeMapRange"); r.inputs["To Min"].default_value, r.inputs["To Max"].default_value = .85, .06
        l.new(b.outputs["Color"], r.inputs["Value"]); l.new(r.outputs[0], p.inputs["Roughness"])
    l.new(sale, p.inputs["Base Color"])
    return m


def liso(nombre, rgb, rugoso=.8, metal=0):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    p = next(x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value = (*rgb, 1); p.inputs["Roughness"].default_value = rugoso; p.inputs["Metallic"].default_value = metal
    return m


def zup(p):  # del juego (y arriba) a Blender (z arriba)
    p = np.array(p, dtype=np.float32).reshape(-1, 3)
    return np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)


def malla(nombre, v, tri, mat, color=None, uv=None):
    me, tri = bpy.data.meshes.new(nombre), np.array(tri, dtype=np.int32)
    me.vertices.add(len(v)); me.vertices.foreach_set("co", np.asarray(v, np.float32).ravel())
    me.loops.add(len(tri)); me.loops.foreach_set("vertex_index", tri)
    me.polygons.add(len(tri) // 3); me.polygons.foreach_set("loop_start", np.arange(0, len(tri), 3, dtype=np.int32))
    me.update(calc_edges=True)
    if color is not None:
        c = np.array(color, dtype=np.float32).reshape(-1, 3)
        a = me.color_attributes.new("color", "FLOAT_COLOR", "POINT")
        a.data.foreach_set("color", np.c_[c, np.ones(len(c), np.float32)].ravel())
    if uv is not None:
        u = np.array(uv, dtype=np.float32).reshape(-1, 2)
        me.uv_layers.new(name="uv").data.foreach_set("uv", u[tri].ravel())
    me.materials.append(mat)
    o = bpy.data.objects.new(nombre, me)
    escena.collection.objects.link(o)
    return o


for k, m in D["mallas"].items():
    malla(k, zup(m["p"]), m["i"], material(k, DIBUJOS.get(k)), m["c"], m["u"])

R = D["indice"]["relieve"]
Z = np.fromfile(RAIZ / "web/datos/relieve.bin", "<i2").reshape(R["ny"], R["nx"]) / 100


def altura(x, y):
    c, f = np.clip((np.asarray(x) - R["x0"]) / R["paso"], 0, R["nx"] - 1.001), np.clip((np.asarray(y) - R["y0"]) / R["paso"], 0, R["ny"] - 1.001)
    i, j = f.astype(int), c.astype(int)
    a, b = f - i, c - j
    return (Z[i, j] * (1 - b) + Z[i, j + 1] * b) * (1 - a) + (Z[i + 1, j] * (1 - b) + Z[i + 1, j + 1] * b) * a


# balcones: una sola malla con copias de la barandilla
B, base = np.array(D["balcones"]), zup(D["barandilla"]["p"])
c, s = np.cos(B[:, 3])[:, None], np.sin(B[:, 3])[:, None]
v = np.stack([base[:, 0] * c - base[:, 1] * s + B[:, :1], base[:, 0] * s + base[:, 1] * c + B[:, 1:2], base[:, 2] + B[:, 2:3]], 2).reshape(-1, 3)
i = (np.array(D["barandilla"]["i"])[None] + np.arange(len(B))[:, None] * len(base)).ravel()
malla("balcones", v, i, liso("hierro", (.015, .015, .017), .45, .6))

# suelo: mapa de zonas a 25 cm por píxel
X0, Y0, W, H, E = R["x0"], R["y0"], (R["nx"] - 1) * 5, (R["ny"] - 1) * 5, 4
zona = np.zeros((H * E, W * E, 4), np.float32); zona[..., 3] = 1
for canal, capa in ((1, "hierba"), (2, "adoquin"), (0, "asfalto")):
    for pol in D["suelo"].get(capa, []):
        lados = [(p[k], np.roll(p, -1, 0)[k]) for a in pol for p in [(np.array(a).reshape(-1, 2) - (X0, Y0)) * E] for k in range(len(p))]
        ys = [q[1] for l in lados for q in l]
        for f in range(max(0, int(min(ys))), min(H * E, int(max(ys)) + 1)):
            y = f + .5
            xs = sorted(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]) for a, b in lados if (a[1] > y) != (b[1] > y))
            for x1, x2 in zip(xs[::2], xs[1::2]):
                zona[f, max(0, round(x1)):max(0, round(x2)), :3] = np.eye(3)[canal]
gx, gy = np.meshgrid(np.linspace(X0, X0 + W, W // 2 + 1), np.linspace(Y0, Y0 + H, H // 2 + 1))
nx, ny = gx.shape[1], gx.shape[0]
q = (np.arange(ny - 1)[:, None] * nx + np.arange(nx - 1)[None]).ravel()
tri = np.stack([q, q + 1, q + nx + 1, q, q + nx + 1, q + nx], 1).ravel()
ms = bpy.data.materials.new("suelo"); ms.use_nodes = True
n, l = ms.node_tree.nodes, ms.node_tree.links
p = next(x for x in n if x.type == "BSDF_PRINCIPLED"); p.inputs["Roughness"].default_value = .75
geo, t, sep = n.new("ShaderNodeNewGeometry"), n.new("ShaderNodeTexImage"), n.new("ShaderNodeSeparateColor")
t.image = imagen("zonas", zona); l.new(t.outputs["Color"], sep.inputs[0])


def losas(ancho, alto, junta, a, b, c):
    k = n.new("ShaderNodeTexBrick"); k.offset = .5
    for nombre, val in (("Scale", 1), ("Brick Width", ancho), ("Row Height", alto), ("Mortar Size", junta), ("Color1", (*a, 1)), ("Color2", (*b, 1)), ("Mortar", (*c, 1))):
        k.inputs[nombre].default_value = val
    l.new(geo.outputs["Position"], k.inputs["Vector"])
    return k.outputs["Color"]


def mezclar(a, b, factor):
    m = n.new("ShaderNodeMix"); m.data_type = "RGBA"
    e = [x for x in m.inputs if x.type == "RGBA"]
    l.new(factor, m.inputs[0]); l.new(a, e[0])
    if isinstance(b, tuple): e[1].default_value = (*b, 1)
    else: l.new(b, e[1])
    return next(o for o in m.outputs if o.type == "RGBA")


col = losas(.8, .5, .006, (.42, .38, .32), (.36, .33, .28), (.2, .18, .15))
col = mezclar(col, losas(.22, .14, .008, (.24, .22, .2), (.19, .18, .17), (.1, .09, .08)), sep.outputs[2])
col = mezclar(col, (.05, .052, .056), sep.outputs[0])
col = mezclar(col, (.07, .12, .03), sep.outputs[1])
l.new(col, p.inputs["Base Color"])
gz = altura(gx, gy)
malla("suelo", np.stack([gx, gy, gz], 2).reshape(-1, 3), tri, ms, uv=np.stack([(gx - X0) / W, (gy - Y0) / H], 2))

# árboles
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1)
copa = bpy.context.object.data
azar = np.random.default_rng(4)
for v in copa.vertices:
    v.co *= 1 + azar.uniform(-.16, .16)
copa.materials.append(liso("copa", (.09, .16, .035), .9))
bpy.data.objects.remove(bpy.context.object)
bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=.16, depth=3.4)
tronco = bpy.context.object.data; tronco.materials.append(liso("tronco", (.1, .065, .04), .95))
bpy.data.objects.remove(bpy.context.object)
for x, y in D["arboles"]:
    z = float(altura(x, y))
    for me, dx, dy, dz, r in ((tronco, 0, 0, 1.5, 1), (copa, 0, 0, 4.3, 1.9), (copa, .9, -.5, 3.6, 1.35), (copa, -.7, .8, 3.7, 1.45), (copa, .1, .9, 4.9, 1.2)):
        o = bpy.data.objects.new("arbol", me); escena.collection.objects.link(o)
        o.matrix_world = Matrix.Translation((x + dx, y + dy, z + dz)) @ Matrix.Rotation(azar.uniform(0, 6), 4, "Z") @ Matrix.Scale(r, 4)

# luz: la misma dirección de sol que en el juego
sol = bpy.data.objects.new("sol", bpy.data.lights.new("sol", "SUN")); escena.collection.objects.link(sol)
sol.data.energy, sol.data.angle, sol.data.color = 4.2, .012, (1, .92, .8)
sol.rotation_euler = Vector((-.42, -.55, .72)).to_track_quat("Z", "Y").to_euler()
mundo = bpy.data.worlds.new("cielo"); escena.world = mundo; mundo.use_nodes = True
n, l = mundo.node_tree.nodes, mundo.node_tree.links
fondo = next(x for x in n if x.type == "BACKGROUND")
tc, sx, ramp = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeSeparateXYZ"), n.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (.62, .74, .84, 1), (.08, .24, .58, 1)
ramp.color_ramp.elements[1].position = .7
l.new(tc.outputs["Generated"], sx.inputs[0]); l.new(sx.outputs[2], ramp.inputs[0]); l.new(ramp.outputs[0], fondo.inputs["Color"])
fondo.inputs["Strength"].default_value = .95

escena.render.engine = "CYCLES"
escena.cycles.samples, escena.cycles.use_denoising, escena.cycles.max_bounces = MUESTRAS, True, 5
escena.render.resolution_x, escena.render.resolution_y = 1600, 900
escena.view_settings.view_transform = "AgX"
escena.view_settings.look = "AgX - Medium High Contrast"
escena.view_settings.exposure = .25
cam = bpy.data.objects.new("camara", bpy.data.cameras.new("camara")); escena.collection.objects.link(cam); escena.camera = cam
cam.data.clip_end = 2000
SALIDA.mkdir(parents=True, exist_ok=True)
# nombre, x, y, altura sobre el suelo, rumbo y cabeceo en grados, focal
for nombre, x, y, h, rumbo, cab, focal in (("collado-san-blas", 36, 17, 1.7, 167, 4, 22), ("plaza-mayor", 118, -30, 1.7, -28, 5, 22), ("collado-aereo", 60, -30, 62, 152, -27, 26)):
    cam.location = (x, y, float(altura(x, y)) + h)
    cam.rotation_euler = (math.radians(90 + cab), 0, math.radians(rumbo - 90)); cam.data.lens = focal
    escena.render.filepath = str(SALIDA / f"{nombre}.png")
    t0 = time.time(); bpy.ops.render.render(write_still=True)
    print("RENDER", nombre, f"{time.time() - t0:.0f} s", flush=True)
