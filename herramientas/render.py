"""Render de una fase en Blender, con la geometría del juego (datos/crudo/blender.json).
Uso: blender -b -P herramientas/render.py -- <carpeta de salida> [muestras] [vista,vista…]"""
import json, math, pathlib, sys, time
import bpy, numpy as np
from mathutils import Matrix, Vector

RAIZ = pathlib.Path(__file__).resolve().parent.parent
args = sys.argv[sys.argv.index("--") + 1:]
SALIDA, MUESTRAS = pathlib.Path(args[0]).resolve(), int(args[1]) if len(args) > 1 else 64
SOLO = args[2].split(",") if len(args) > 2 else []  # nombres de las vistas que se quieren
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


def foto(nombre, datos=False):
    im = bpy.data.images.load(str(RAIZ / "web/tex" / nombre))
    if datos:
        im.colorspace_settings.name = "Non-Color"
    return im


def mezcla(n, l, a, b, factor, modo="MIX"):
    m = n.new("ShaderNodeMix"); m.data_type, m.blend_type = "RGBA", modo
    e = [x for x in m.inputs if x.type == "RGBA"]
    for v, x in ((factor, m.inputs[0]), (a, e[0]), (b, e[1])):
        if isinstance(v, bpy.types.NodeSocket): l.new(v, x)
        else: x.default_value = v
    return next(o for o in m.outputs if o.type == "RGBA")


def material(nombre):
    m = bpy.data.materials.new(nombre); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    p = next(x for x in n if x.type == "BSDF_PRINCIPLED"); p.inputs["Roughness"].default_value = .85
    col = n.new("ShaderNodeVertexColor"); col.layer_name = "color"
    sale = col.outputs["Color"]
    if nombre == "hueco":
        t = n.new("ShaderNodeTexImage"); t.image = foto("huecos.png"); t.image.alpha_mode = "CHANNEL_PACKED"
        s = n.new("ShaderNodeVertexColor"); s.layer_name = "sombra"
        tapa = mezcla(n, l, t.outputs["Color"], s.outputs["Color"], 1, "MULTIPLY")
        sale = mezcla(n, l, sale, tapa, t.outputs["Alpha"])
        # el cristal es lo oscuro del dibujo: ahí refleja
        g, r = n.new("ShaderNodeRGBToBW"), n.new("ShaderNodeMapRange")
        l.new(t.outputs["Color"], g.inputs[0]); l.new(g.outputs[0], r.inputs["Value"])
        r.inputs["From Min"].default_value, r.inputs["From Max"].default_value, r.inputs["To Min"].default_value, r.inputs["To Max"].default_value = .05, .2, .12, .7
        l.new(r.outputs[0], p.inputs["Roughness"])
    elif nombre != "liso":
        t = n.new("ShaderNodeTexImage"); t.image = foto(nombre + ".webp")
        doble = mezcla(n, l, t.outputs["Color"], (1 / .42,) * 3 + (1,), 1, "MULTIPLY")
        sale = mezcla(n, l, sale, doble, 1, "MULTIPLY")
        t2, nm = n.new("ShaderNodeTexImage"), n.new("ShaderNodeNormalMap"); t2.image = foto(nombre + "_n.webp", True)
        l.new(t2.outputs["Color"], nm.inputs["Color"]); l.new(nm.outputs[0], p.inputs["Normal"])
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


def malla(nombre, v, tri, mat, color=None, uv=None, sombra=None):
    me, tri = bpy.data.meshes.new(nombre), np.array(tri, dtype=np.int32)
    me.vertices.add(len(v)); me.vertices.foreach_set("co", np.asarray(v, np.float32).ravel())
    me.loops.add(len(tri)); me.loops.foreach_set("vertex_index", tri)
    me.polygons.add(len(tri) // 3); me.polygons.foreach_set("loop_start", np.arange(0, len(tri), 3, dtype=np.int32))
    me.update(calc_edges=True)
    if color is not None:
        c = np.array(color, dtype=np.float32).reshape(-1, 3)
        a = me.color_attributes.new("color", "FLOAT_COLOR", "POINT")
        a.data.foreach_set("color", np.c_[c, np.ones(len(c), np.float32)].ravel())
    if sombra is not None:
        a = me.color_attributes.new("sombra", "FLOAT_COLOR", "POINT")
        a.data.foreach_set("color", np.c_[np.repeat(np.array(sombra, np.float32)[:, None], 3, 1), np.ones(len(sombra), np.float32)].ravel())
    if uv is not None:
        u = np.array(uv, dtype=np.float32).reshape(-1, 2)
        me.uv_layers.new(name="uv").data.foreach_set("uv", u[tri].ravel())
    me.materials.append(mat)
    o = bpy.data.objects.new(nombre, me)
    escena.collection.objects.link(o)
    return o


for k, m in D["mallas"].items():
    # en Blender la penumbra de los soportales sale sola: se deshace la del juego
    s = np.array(m["s"], np.float32)
    malla(k, zup(m["p"]), m["i"], material(k), np.array(m["c"], np.float32).reshape(-1, 3) / s[:, None], m["u"], np.ones_like(s))

R = D["indice"]["relieve"]
Z = np.array(json.loads((RAIZ / "web/datos/relieve.json").read_text(encoding="utf8"))).reshape(R["ny"], R["nx"]) / 100


def altura(x, y):
    c, f = np.clip((np.asarray(x) - R["x0"]) / R["paso"], 0, R["nx"] - 1.001), np.clip((np.asarray(y) - R["y0"]) / R["paso"], 0, R["ny"] - 1.001)
    i, j = f.astype(int), c.astype(int)
    a, b = f - i, c - j
    return (Z[i, j] * (1 - b) + Z[i, j + 1] * b) * (1 - a) + (Z[i + 1, j] * (1 - b) + Z[i + 1, j + 1] * b) * a


# balcones y faroles: una sola malla con todas las copias
hierro = liso("hierro", (.015, .015, .017), .45, .6)
for lista, pieza in (("balcones", "barandilla"), ("faroles", "farol")):
    B, base = np.array(D[lista]), zup(D[pieza]["p"])
    c, s, x = np.cos(B[:, 3])[:, None], np.sin(B[:, 3])[:, None], base[:, 0] * B[:, 4:5]
    v = np.stack([x * c - base[:, 1] * s + B[:, :1], x * s + base[:, 1] * c + B[:, 1:2], base[:, 2] + B[:, 2:3]], 2).reshape(-1, 3)
    malla(lista, v, (np.array(D[pieza]["i"])[None] + np.arange(len(B))[:, None] * len(base)).ravel(), hierro)

# suelo: mapa de zonas a 25 cm por píxel
X0, Y0, W, H, E = R["x0"], R["y0"], (R["nx"] - 1) * 5, (R["ny"] - 1) * 5, 4
zona = np.zeros((H * E, W * E, 4), np.float32); zona[..., 3] = 1
for color, capa in (((0, 1, 0), "hierba"), ((1, 1, 0), "finca"), ((0, 0, 1), "adoquin"), ((1, 0, 0), "asfalto")):
    for pol in D["suelo"].get(capa, []):
        lados = [(p[k], np.roll(p, -1, 0)[k]) for a in pol for p in [(np.array(a).reshape(-1, 2) - (X0, Y0)) * E] for k in range(len(p))]
        ys = [q[1] for l in lados for q in l]
        for f in range(max(0, int(min(ys))), min(H * E, int(max(ys)) + 1)):
            y = f + .5
            xs = sorted(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]) for a, b in lados if (a[1] > y) != (b[1] > y))
            for x1, x2 in zip(xs[::2], xs[1::2]):
                zona[f, max(0, round(x1)):max(0, round(x2)), :3] = color
gx, gy = np.meshgrid(np.linspace(X0, X0 + W, W // 2 + 1), np.linspace(Y0, Y0 + H, H // 2 + 1))
nx, ny = gx.shape[1], gx.shape[0]
q = (np.arange(ny - 1)[:, None] * nx + np.arange(nx - 1)[None]).ravel()
tri = np.stack([q, q + 1, q + nx + 1, q, q + nx + 1, q + nx], 1).ravel()
ms = bpy.data.materials.new("suelo"); ms.use_nodes = True
n, l = ms.node_tree.nodes, ms.node_tree.links
p = next(x for x in n if x.type == "BSDF_PRINCIPLED"); p.inputs["Roughness"].default_value = .75
geo, t, sep = n.new("ShaderNodeNewGeometry"), n.new("ShaderNodeTexImage"), n.new("ShaderNodeSeparateColor")
t.image = imagen("zonas", zona); l.new(t.outputs["Color"], sep.inputs[0])


giro = n.new("ShaderNodeMapping"); giro.inputs["Rotation"].default_value[2] = .262; l.new(geo.outputs["Position"], giro.inputs["Vector"])


def losas(ancho, alto, junta, a, b, c):
    k = n.new("ShaderNodeTexBrick"); k.offset = .5
    for nombre, val in (("Scale", 1), ("Brick Width", ancho), ("Row Height", alto), ("Mortar Size", junta), ("Color1", (*a, 1)), ("Color2", (*b, 1)), ("Mortar", (*c, 1))):
        k.inputs[nombre].default_value = val
    l.new(giro.outputs[0], k.inputs["Vector"])
    return k


def piso(nombre, metros, tono):
    e, t = n.new("ShaderNodeVectorMath"), n.new("ShaderNodeTexImage"); e.operation = "SCALE"; e.inputs["Scale"].default_value = 1 / metros
    t.image = foto(nombre + ".webp"); l.new(giro.outputs[0], e.inputs[0]); l.new(e.outputs[0], t.inputs["Vector"])
    return mezcla(n, l, t.outputs["Color"], tuple(v / .42 for v in tono) + (1,), 1, "MULTIPLY")


granito = losas(.9, .6, .006, (.37, .345, .31), (.32, .30, .27), (.19, .175, .155)).outputs["Color"]
rojas = losas(.9, .6, .006, (.26, .185, .155), (.23, .165, .14), (.13, .1, .085)).outputs["Color"]
bandas = losas(10.8, 7.2, .4, (0, 0, 0), (0, 0, 0), (1, 1, 1)); bandas.offset = 0
col = mezcla(n, l, granito, rojas, bandas.outputs["Color"])
# en la Plaza Mayor, losas grises, doradas y rosadas sin bandas
xyz, dentro = n.new("ShaderNodeSeparateXYZ"), None
l.new(geo.outputs["Position"], xyz.inputs[0])
for eje, signo, valor in ((0, "GREATER_THAN", 107), (0, "LESS_THAN", 229), (1, "LESS_THAN", -30), (1, "GREATER_THAN", -83)):
    k = n.new("ShaderNodeMath"); k.operation = signo; l.new(xyz.outputs[eje], k.inputs[0]); k.inputs[1].default_value = valor
    if dentro:
        por = n.new("ShaderNodeMath"); por.operation = "MULTIPLY"; l.new(dentro, por.inputs[0]); l.new(k.outputs[0], por.inputs[1]); dentro = por.outputs[0]
    else:
        dentro = k.outputs[0]
mixtas = mezcla(n, l, losas(.9, .6, .006, (.33, .315, .29), (.36, .265, .22), (.18, .16, .14)).outputs["Color"], losas(.9, .6, .006, (.42, .35, .28), (.31, .30, .285), (.18, .16, .14)).outputs["Color"], .5)
col = mezcla(n, l, col, mixtas, dentro)
col = mezcla(n, l, col, piso("losa", 3, (1, 1, 1)), .5, "MULTIPLY")
col = mezcla(n, l, col, piso("adoquin", 1.5, (.17, .16, .15)), sep.outputs[2])
col = mezcla(n, l, col, piso("asfalto", 2.5, (.085, .087, .092)), sep.outputs[0])
col = mezcla(n, l, col, piso("asfalto", 1.7, (.1, .135, .05)), sep.outputs[1])
fin = n.new("ShaderNodeMath"); fin.operation = "MINIMUM"; l.new(sep.outputs[0], fin.inputs[0]); l.new(sep.outputs[1], fin.inputs[1])
col = mezcla(n, l, col, piso("asfalto", 2.1, (.27, .215, .15)), fin.outputs[0])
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
sol.data.energy, sol.data.angle, sol.data.color = 1.7, .06, (1, .92, .8)
sol.rotation_euler = Vector((-.42, -.55, .72)).to_track_quat("Z", "Y").to_euler()
mundo = bpy.data.worlds.new("cielo"); escena.world = mundo; mundo.use_nodes = True
n, l = mundo.node_tree.nodes, mundo.node_tree.links
fondo = next(x for x in n if x.type == "BACKGROUND")
tc, sx, ramp = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeSeparateXYZ"), n.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (.52, .56, .59, 1), (.22, .27, .33, 1)
ramp.color_ramp.elements[1].position = .7
l.new(tc.outputs["Generated"], sx.inputs[0]); l.new(sx.outputs[2], ramp.inputs[0]); l.new(ramp.outputs[0], fondo.inputs["Color"])
fondo.inputs["Strength"].default_value = 1.7

escena.render.engine = "CYCLES"
escena.cycles.samples, escena.cycles.use_denoising, escena.cycles.max_bounces = MUESTRAS, True, 5
escena.render.resolution_x, escena.render.resolution_y = 1600, 900
escena.view_settings.view_transform = "AgX"
escena.view_settings.look = "AgX - Base Contrast"
escena.view_settings.exposure = .6
cam = bpy.data.objects.new("camara", bpy.data.cameras.new("camara")); escena.collection.objects.link(cam); escena.camera = cam
cam.data.clip_end = 2000
SALIDA.mkdir(parents=True, exist_ok=True)
escena.render.image_settings.file_format, escena.render.image_settings.quality = "JPEG", 90
# nombre, x, y, altura sobre el suelo, rumbo y cabeceo en grados, focal
for nombre, x, y, h, rumbo, cab, focal in (("collado", -62, 31.5, 1.7, -8, 8, 22), ("plaza-san-blas", 30, 20, 1.7, -128, 14, 20), ("ayuntamiento", 158, -52, 1.7, -117, 9, 21),
                                           ("santa-maria-la-mayor", 172, -58, 1.7, 96, 13, 20), ("dona-urraca", 205, -50, 1.7, -6, 7, 24), ("la-tarta", 28, 15, 1.7, 88, 6, 22), ("arco-del-cuerno", 150.5, -50, 1.7, 88, 8, 24), ("plaza-mayor", 129, -60, 3.2, 12, 5, 19), ("fuente-de-los-leones", 145, -55.5, 1.7, 99, 12, 26),
                                           ("mercado", 5, 107, 1.7, 76, 7, 21), ("san-juan-de-rabanera", -48.4, -87.3, 1.7, -14, 9, 22)):
    if SOLO and nombre not in SOLO:
        continue
    cam.location = (x, y, float(altura(x, y)) + h)
    cam.rotation_euler = (math.radians(90 + cab), 0, math.radians(rumbo - 90)); cam.data.lens = focal
    escena.render.filepath = str(SALIDA / f"{nombre}.jpg")
    t0 = time.time(); bpy.ops.render.render(write_still=True)
    print("RENDER", nombre, f"{time.time() - t0:.0f} s", flush=True)
