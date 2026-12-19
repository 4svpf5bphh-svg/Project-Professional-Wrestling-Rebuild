"""Meridian Arena • build with Blender 4.3 in background mode."""

import bpy as b, math, random as R, json, numpy as np
from math import pi, cos, sin, radians, atan2
from mathutils import Vector as V
from pathlib import Path

base = Path(__file__).resolve().parent
R.seed(314)
b.ops.wm.read_factory_settings(use_empty=True)
s = b.context.scene
s.render.engine = "CYCLES"
s.cycles.samples = 24
s.cycles.use_denoising = False
s.cycles.max_bounces = 3
s.cycles.diffuse_bounces = 1
s.cycles.glossy_bounces = 2
s.cycles.sample_clamp_indirect = 2
s.cycles.use_adaptive_sampling = False
s.render.resolution_percentage = 100
s.render.resolution_x = 1920
s.render.resolution_y = 1080
s.render.fps = 24
s.world = b.data.worlds.new("Night")
s.world.color = (0.007, 0.012, 0.025)
s.view_settings.look = "AgX - Medium High Contrast"


def section(name):
    global coll
    coll = b.data.collections.new(name)
    s.collection.children.link(coll)


def obj(n, m, p=(0, 0, 0)):
    o = b.data.objects.new(n, m)
    coll.objects.link(o)
    o.location = p
    return o


def mesh(n, v, f, ms, idx=None, uv=None, smooth=False):
    m = b.data.meshes.new(n)
    m.from_pydata(v, [], f)
    m.update()
    for a in ms:
        m.materials.append(a)
    if idx is not None:
        m.polygons.foreach_set("material_index", np.asarray(idx, dtype=np.int32))
    if smooth:
        m.polygons.foreach_set("use_smooth", np.ones(len(f), bool))
    if uv is not None:
        m.uv_layers.new().data.foreach_set("uv", np.array(uv, dtype="f").ravel())
    return m


def mat(name, col, rough=0.52, metal=0, emit=0, tex=None, maps=None, scale=1, noise=0):
    m = b.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nodes = nt.nodes
    link = nt.links.new
    bs = nodes.get("Principled BSDF")

    def node(t, x, y):
        a = nodes.new("ShaderNode" + t)
        a.location = (x, y)
        return a

    def inp(a, k, v):
        if isinstance(v, b.types.NodeSocket):
            link(v, a.inputs[k])
        else:
            a.inputs[k].default_value = v

    uv = node("TexCoord", -1350, 30)

    def img(file, vec, raw=False):
        a = node("TexImage", -900, -350 if raw else 100)
        a.image = b.data.images.load(str(base / file), check_existing=True)
        if raw:
            a.image.colorspace_settings.name = "Non-Color"
        inp(a, 0, vec)
        return a.outputs[0]

    c = img(tex, uv.outputs["UV"]) if tex else (*col, 1)
    inp(bs, "Base Color", c)
    inp(bs, "Metallic", metal)
    inp(bs, "Roughness", rough)
    if emit:
        inp(bs, "Emission Color", c)
        inp(bs, "Emission Strength", emit)
        m.cycles.emission_sampling = "NONE"
    if maps:
        a = node("VectorMath", -1150, -450)
        a.operation = "SCALE"
        inp(a, 0, uv.outputs["UV"])
        inp(a, "Scale", scale)
        vc = a.outputs[0]
        nm = node("NormalMap", -430, -400)
        inp(nm, 0, 0.65)
        inp(nm, 1, img(maps[0], vc, True))
        inp(bs, "Normal", nm.outputs[0])
        if len(maps) > 1:
            sep = node("SeparateColor", -435, -700)
            inp(sep, 0, img(maps[1], vc, True))
            inp(bs, "Roughness", sep.outputs[1])
    if noise:
        n = node("TexNoise", -820, 520)
        inp(n, "Vector", uv.outputs["Object"])
        inp(n, "Scale", noise)
        inp(n, "Detail", 5)
        bump = node("Bump", -200, 520)
        inp(bump, "Height", n.outputs[0])
        inp(bump, "Distance", 0.12 / noise)
        inp(bump, "Strength", 0.45)
        if maps:
            inp(bump, "Normal", nm.outputs[0])
        inp(bs, "Normal", bump.outputs[0])
        mix = node("MixRGB", -410, 260)
        mix.blend_type = "MULTIPLY"
        inp(mix, 0, 0.7)
        inp(mix, 1, c)
        inp(mix, 2, n.outputs[0])
        inp(bs, "Base Color", mix.outputs[0])
    return m


black = mat("Black oxide", (0.011, 0.014, 0.019), 0.35, 0.55)
iron = mat("Rigging", (0.105, 0.125, 0.16), 0.33, 0.66)
chrome = mat("Nickel", (0.65, 0.68, 0.72), 0.23, 0.82)
rubber = mat("Vinyl covers", (0.015, 0.018, 0.027), 0.46, noise=112)
seat = mat("Polymer", (0.028, 0.034, 0.05), 0.4)
concrete = mat("Poured concrete", (0.14, 0.15, 0.18), 0.87, noise=8)
leather = mat("Grain leather", (0.021, 0.021, 0.027), 0.38, noise=340)
red = mat("Cherry red tape", (0.59, 0.008, 0.012), 0.24, noise=220)
white = mat("White tape", (0.75, 0.74, 0.72), 0.39, noise=280)


def metalmap(n):
    return ["tile_" + n + "_metal_" + x + ".png" for x in ["normal", "orm"]]


steel = mat(
    "Steel deck", (0.26, 0.29, 0.32), 0.32, 0.79, maps=metalmap("default"), scale=0.64
)
plate = mat(
    "Tread plate", (0.5, 0.53, 0.57), 0.34, 0.7, maps=metalmap("anti_slip"), scale=1.1
)
canvas = mat(
    "Duck canvas",
    (),
    tex="canvas.png",
    maps=["chair_fabric_normal.png"],
    scale=17,
    noise=7,
)
cloth = ["technicalFabricSmall_" + x + "_256.png" for x in ["normal", "orm"]]
wall = mat("Videotron", (), emit=1.86, tex="wall.jpg")
blade = mat("LED towers", (), emit=1.33, tex="flag.jpg")
banner = mat("Ribbon", (), emit=0.84, tex="banner.jpg")
skirt = mat("Apron", (), emit=0.18, tex="banner.jpg", maps=cloth, scale=12, noise=8)
logo = mat("Corner transfer", (), tex="logo.jpg", noise=140)
ice = mat("Arc white", (0.67, 0.81, 1), emit=24)
fire = mat("Signal red", (1, 0.018, 0.002), emit=6)
blue = mat("Cobalt", (0.012, 0.13, 1), emit=7)
amber = mat("Filament", (1, 0.45, 0.15), emit=10)
lamp = mat("Key array", (0.7, 0.85, 1), emit=95)
exitlight = mat("Exit", (0.02, 0.9, 0.42), emit=3)
darkglass = mat("Suite glass", (0.018, 0.03, 0.047), 0.19, 0.55)
# Assemble repeated hard surfaces into material batches in world space.
batches = {}


def add(m, v, f, uv=None):
    a, d, u = batches.setdefault(m, ([], [], []))
    k = len(a)
    a.extend(v)
    d.extend([[k + i for i in face] for face in f])
    u.extend(uv if uv is not None else [(0, 0)] * sum(map(len, f)))


def flush():
    for m, (v, f, uv) in batches.items():
        obj(m.name, mesh(m.name, v, f, [m], uv=uv))
    batches.clear()


def turn(p, t):
    x, y, z = p
    return V((x * cos(t) - y * sin(t), y * cos(t) + x * sin(t), z))


def box(p, d, m, t=0):
    w, h, l = d
    v = [
        turn((i * w / 2, j * h / 2, k * l / 2), t) + V(p)
        for k in (-1, 1)
        for i, j in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    ]
    add(
        m,
        v,
        [
            (0, 3, 2, 1),
            (4, 5, 6, 7),
            (0, 1, 5, 4),
            (1, 2, 6, 5),
            (2, 3, 7, 6),
            (3, 0, 4, 7),
        ],
        [
            a
            for i, j in [(w, h), (w, h), (w, l), (h, l), (w, l), (h, l)]
            for a in [(0, 0), (i, 0), (i, j), (0, j)]
        ],
    )


def quad(p, w, h, m, t=0, horiz=False, tilt=0):
    v = [
        V(p)
        + turn(
            (
                w * x / 2 + tilt * y / 2,
                h * y / 2 if horiz else 0,
                0 if horiz else h * y / 2,
            ),
            t,
        )
        for x, y in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    ]
    add(m, v, [(0, 1, 2, 3)], [(0, 0), (1, 0), (1, 1), (0, 1)])


def rod(a, c, r, m, n=8, r2=None):
    a = V(a)
    c = V(c)
    z = (c - a).normalized()
    x = z.orthogonal().normalized()
    y = z.cross(x)
    q = [cos(2 * pi * i / n) * x + sin(2 * pi * i / n) * y for i in range(n)]
    add(
        m,
        [a + r * i for i in q] + [c + (r if r2 is None else r2) * i for i in q],
        [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
        + [list(reversed(range(n))), list(range(n, 2 * n))],
    )


def light(p, q, power, color, size=1, angle=None):
    a = b.data.lights.new(
        "Fresnel" if angle else "Softbox", "SPOT" if angle else "AREA"
    )
    a.energy = power
    a.color = color
    if angle:
        a.spot_size = radians(angle)
        a.spot_blend = 0.65
        a.shadow_soft_size = size
    else:
        a.shape = "DISK"
        a.size = size
    o = obj(a.name, a, p)
    o.rotation_euler = (V(q) - V(p)).to_track_quat("-Z", "Y").to_euler()
    return o


def finish(bevel):
    flush()
    for o in coll.objects:
        if o.type == "MESH":
            a = o.modifiers.new("Radiused edges", "BEVEL")
            a.width = bevel
            a.segments = 3
            a.harden_normals = True
            a.use_clamp_overlap = False


section("01  |  Ring • tensioned deck")
box((0, 0, 0.56), (6.46, 6.46, 1.06), black)
box((0, 0, 1.093), (6.49, 6.49, 0.082), white)
finish(0.021)


# Stretched cotton, with low tension folds concentrated along the perimeter.
def grid(m, n, k, func):
    v = [func(i / n, j / k) for j in range(k + 1) for i in range(n + 1)]
    f = [
        (a, a + 1, a + n + 2, a + n + 1)
        for j in range(k)
        for i in range(n)
        for a in [i + j * (n + 1)]
    ]
    add(m, v, f, [(a % (n + 1) / n, (a // (n + 1)) / k) for face in f for a in face])


def clothheight(x, y):
    x = (x - 0.5) * 6.46
    y = (y - 0.5) * 6.46
    z = 0.002 * sin(7 * x + 3 * y) + 0.001 * sin(19 * y + 3 * x)
    for a, c in [(x, y), (y, x)]:
        z += (abs(a) / 3.23) ** 9 * (
            0.004 * sin(c * 58 + a * 3) + 0.004 * sin(c * 35 - a * 7)
        )
    return (x, y, 1.145 + z)


grid(canvas, 240, 240, clothheight)
for i in range(4):
    t = i * pi / 2

    def P(x, y, z):
        return turn((x, y, z), t)

    grid(
        skirt,
        192,
        28,
        lambda u, v: P(
            6.43 * (u - 0.5),
            -3.257
            - 0.014 * sin(61 * u + v)
            - 0.008 * sin(u * 193 - 2 * v)
            - 0.014 * (1 - v),
            0.082 + v * 1.003 + 0.011 * sin(18 * u) * (1 - v),
        ),
    )
    for z in [0.079, 1.088]:
        rod(P(-3.22, -3.28, z), P(3.22, -3.28, z), 0.013, black)
    for j in range(14):
        x = -3.1 + j * 0.475
        box(P(x, -3.269, 1.093), (0.041, 0.015, 0.065), rubber, t)
    # posts, eye bolts and tensioners
    rod(P(-3.18, -3.18, 0.02), P(-3.18, -3.18, 2.66), 0.092, iron, 32)
    for z in [1.168, 2.643]:
        rod(P(-3.18, -3.18, z), P(-3.18, -3.18, z + 0.03), 0.099, chrome, 32)
    for z, m in [(1.57, red), (1.993, white), (2.425, red)]:
        a = -2.87
        for j in range(32):

            def rp(j):
                return P(a * (1 - j / 16), a, z - 0.034 * sin(pi * j / 32))

            rod(rp(j), rp(j + 1), 0.019, m, 16)
        for j in range(5):
            k = -3.16 + j * 0.066
            rod(
                P(k, k, z),
                P(k + 0.067, k + 0.067, z),
                [0.03, 0.014, 0.025, 0.02, 0.032][j],
                chrome,
                12,
            )
        for sign in [-1, 1]:
            q = lambda u: P(a + u, a, z) if sign < 0 else P(a, a + u, z)
            rod(q(0.06), q(0.29), 0.026, rubber, 16)
            for k in range(5):
                rod(q(0.24 + 0.01 * k), q(0.246 + 0.01 * k), 0.027, black, 12)
        # pad with tailored piping
        pp = P(-2.816, -2.816, z)
        rot = t + 3 * pi / 4
        box(pp, (0.361, 0.173, 0.263), leather, rot)
        quad(pp + turn((0, -0.087, 0), rot), 0.25, 0.195, logo, rot)
        for h in [-0.10, 0.10]:
            rod(
                pp + turn((-0.14, -0.082, h), rot),
                pp + turn((0.14, -0.082, h), rot),
                0.004,
                iron,
            )
        for side in [-1, 1]:
            for j in range(24):
                k = -0.129 + j * 0.011
                rod(
                    pp + turn((k, -0.084, side * 0.099), rot),
                    pp + turn((k + 0.006, -0.084, side * 0.099), rot),
                    0.00082,
                    seat,
                    5,
                )
        for off in [-0.11, 0.11]:
            rod(P(-3.26, -3.26, z + off * 0.58), P(-2.86, -2.86, z + off), 0.012, black)
flush()
o = coll.objects.get(leather.name)
if o:
    a = o.modifiers.new("Foam", "BEVEL")
    a.width = 0.047
    a.segments = 6
    a.use_clamp_overlap = False
    a.harden_normals = True
section("02  |  Access stairs & ringside")
for i in [0, 2]:
    t = pi * i / 2
    for j in range(4):
        y = -4.54 + j * 0.343
        z = 0.255 * (j + 1)
        box(turn((-2.51, y, z / 2), t), (1.145, 0.345, z), steel, t)
        box(turn((-2.51, y, z), t), (1.17, 0.36, 0.028), plate, t)
        for x in [-2.95, -2.07]:
            box(turn((x, y - 0.178, z - 0.11), t), (0.114, 0.015, 0.033), black, t)
finish(0.006)
box((0, 0, -0.102), (95, 104, 0.16), concrete)
for i in range(-5, 5):
    for j in range(-5, 5):
        box(((i + 0.5) * 1.4, (j + 0.5) * 1.4, -0.013), (1.395, 1.395, 0.051), rubber)
for i in range(4):
    t = pi * i / 2
    for j in range(-5, 5):
        if i == 2 and -2 <= j < 2:
            continue
        p = turn(((j + 0.5) * 1.4, -6.96, 0.55), t)
        box(p, (1.385, 0.24, 1.08), rubber, t)
        box(p + V((0, 0, 0.518)), (1.39, 0.28, 0.092), leather, t)
        if j % 3 == 1:
            quad(p + turn((0, 0.122, 0), t), 0.85, 0.69, logo, t + pi)
for sign in [-1, 1]:
    for j in range(12):
        box((sign * 2.77, 7.62 + j * 1.35, 0.55), (0.23, 1.335, 1.08), rubber)
finish(0.017)
section("03  |  Television compound")
for k in [-1, 1]:
    y = k * 1.96
    box((5.61, y, 0.48), (1.03, 3.43, 0.95), black)
    box((5.61, y, 0.96), (1.13, 3.47, 0.11), iron)
    quad((5.088, y, 0.55), 3.29, 0.69, banner, -pi / 2)
    for j in [-1, 0, 1]:
        yy = y + j * 1.1
        box((6.43, yy, 0.52), (0.46, 0.51, 0.11), leather)
        box((6.63, yy, 0.91), (0.12, 0.53, 0.81), leather)
        rod((6.44, yy, 0), (6.44, yy, 0.49), 0.05, chrome)
        box((5.45, yy, 1.16), (0.22, 0.48, 0.28), seat)
        box((5.567, yy, 1.16), (0.02, 0.411, 0.237), darkglass)
        box((5.58, yy + 0.155, 1.08), (0.02, 0.028, 0.008), fire)
        rod((5.7, yy - 0.32, 1.02), (5.64, yy - 0.32, 1.24), 0.008, chrome)
        rod((5.64, yy - 0.32, 1.24), (5.71, yy - 0.32, 1.26), 0.029, black)
for x, y, z in [
    (3.88, -5.49, 1.58),
    (-5.74, 3.3, 1.54),
    (-7.8, -0.41, 3.3),
    (4.7, 5.15, 1.64),
]:
    t = atan2(x, -y)

    def C(a, d, h):
        return turn((a, d, h), t) + V((x, y, z))

    if z > 2:
        box((x, y, 1), (2.03, 1.3, 2), black)
    for i in range(3):
        a = t + 2 * pi * i / 3
        for j in [-1, 1]:
            rod(
                C(0, 0, -0.22),
                V((x, y, z - 1.56)) + turn((0.49, j * 0.046, 0), a),
                0.018,
                iron,
            )
    box(C(0, 0, 0), (0.287, 0.63, 0.29), iron, t)
    for j in [-1, 1]:
        box(C(0.146 * j, 0, 0), (0.021, 0.353, 0.24), black, t)
        for k in range(6):
            box(C(j * 0.161, -0.12 + 0.04 * k, 0.055), (0.009, 0.016, 0.052), iron, t)
    for a, c, r, m in [
        (0.24, 0.5, 0.104, black),
        (0.44, 0.49, 0.109, chrome),
        (0.49, 0.59, 0.123, black),
        (0.58, 0.601, 0.105, darkglass),
    ]:
        rod(C(0, a, 0), C(0, c, 0), r, m, 24)
    box(C(0, -0.11, 0.232), (0.25, 0.065, 0.16), black, t)
    box(C(0, 0.159, 0.162), (0.097, 0.054, 0.04), fire, t)
    rod(C(0, -0.22, -0.081), C(0.12, -0.62, -0.19), 0.021, black)
finish(0.004)
section("04  |  Entrance • Ignition")
for side in [-1, 1]:
    for i in range(6):
        x = side * (9.3 + i * 1.82)
        y = 24 - i * 0.81
        h = 11.6 - i * 1.29
        box((x, y + 0.25, h / 2 + 1.32), (1.62, 0.46, h), black)
        quad((x, y, h / 2 + 1.32), 1.58, h, blade)
        for j in [-1, 1]:
            box(
                (x + j * 0.83, y - 0.04, h / 2 + 1.32),
                (0.059, 0.1, h),
                ice if i % 3 == 0 else fire,
            )
    for j in range(4):
        x = side * (2.38 + j * 1.61)
        box((x, 24.41, 3.01), (1.54, 0.5, 3.7), darkglass)
        for k in [-0.63, -0.45, 0.63]:
            box((x + k, 24.12, 3.01), (0.046, 0.1, 3.6), fire)
box((0, 24.55, 8.48), (16.81, 0.62, 7.71), iron)
quad((0, 24.2, 8.48), 16.68, 7.55, wall)
box((0, 25.7, 0.65), (39, 7.6, 1.3), black)
box((0, 23.96, 4.569), (16.9, 0.21, 0.085), ice)
for j in range(25):
    y = 5 + j * 0.695
    z = (j + 0.5) * 0.052
    box((0, y, z / 2 - 0.043), (4.35, 0.699, z), black)
    a = [
        (x, y + v, z + 0.052 * v / 0.695)
        for x, v in [(-2.16, -0.348), (2.16, -0.348), (2.16, 0.348), (-2.16, 0.348)]
    ]
    add(steel, a, [(0, 1, 2, 3)], [(0, 0), (4, 0), (4, 0.65), (0, 0.65)])
    for side in [-1, 1]:
        for dx in [1.98, 2.13]:
            rod(
                (dx * side, y - 0.331, z - 0.025),
                (dx * side, y + 0.331, z + 0.025),
                0.027,
                fire if dx < 2 else ice,
            )
        box((side * 2.38, y, 0.57), (0.11, 0.64, 0.073), fire)
flush()
section("05  |  Mother grid • motors & luminaires")


def truss(p, q, w=0.45):
    p = V(p)
    q = V(q)
    axis = q - p
    u = axis.normalized()
    v = V((0, 0, 1)) if abs(u.z) < 0.9 else V((1, 0, 0))
    j = u.cross(v)
    corners = [(v * a + j * c) * w / 2 for a, c in [(1, 1), (-1, 1), (-1, -1), (1, -1)]]
    n = max(2, round(axis.length / w))
    for k, a in enumerate(corners):
        other = corners[k - 1]
        rod(p + a, q + a, 0.035, iron)
        for i in range(n):
            l = p + axis * (i / n)
            r = p + axis * ((i + 1) / n)
            rod(l + a, r + other, 0.016, iron, 5)
            if i % 3 == 0:
                rod(l + a, l + other, 0.023, iron, 6)


beams = []


def head(p, q, m, beam=0):
    p = V(p)
    u = (V(q) - p).normalized()
    box(p, (0.53, 0.43, 0.25), black)
    rod(p, p + u * 0.44, 0.218, seat, 12, 0.169)
    rod(p + u * 0.44, p + u * 0.52, 0.182, black, 16)
    rod(p + u * 0.52, p + u * 0.536, 0.14, m, 16)
    if beam:
        beams.append([list(p + u * 0.54), list(q), beam])


for i in range(4):
    t = i * pi / 2

    def G(x, y, z):
        return turn((x, y, z), t)

    for r, z in [(5.65, 10.2), (10.7, 13.86), (18.7, 16.7)]:
        truss(G(-r, -r, z), G(r, -r, z))
        for x in [-r, -r * 0.52, 0, r * 0.52]:
            rod(G(x, -r, z), G(x, -r, 23), 0.024, iron)
            box(G(x, -r, z + 0.48), (0.44, 0.39, 0.61), black)
        for j in range(-6, 7):
            x = j * r / 6.65
            if r < 6:
                head(
                    G(x, -r, z - 0.39),
                    G(x * 0.37, 0, 0),
                    lamp if abs(j) % 4 != 2 else blue,
                )
                if j % 2 == 0:
                    head(G(x, -r, z + 0.27), G(x * 4, -28, 7), blue, 2)
            else:
                head(
                    G(x, -r, z - 0.4),
                    G(x * 2, -25, 1),
                    ice if j % 4 == 0 else fire,
                    1 if j % 4 == 0 else 0,
                )
        if r < 6:
            for j in [-4.2, 0, 4.2]:
                for k in range(7):
                    for h in [0, 1]:
                        rod(
                            G(j + (k - 3) * 0.216, -r - 0.23, z + 0.34 + h * 0.216),
                            G(j + (k - 3) * 0.216, -r - 0.32, z + 0.34 + h * 0.216),
                            0.086,
                            lamp,
                            10,
                        )
        if r == 10.7:
            for j in [-1, 0, 1]:
                a = G(j * 6.98, -r, 13.04)
                box(a, (6.89, 0.5, 1.13), black, t)
                for sign in [-1, 1]:
                    quad(
                        a + G(0, sign * 0.26, 0),
                        6.84,
                        1.06,
                        banner,
                        t + pi * (sign > 0),
                    )
    for j in [-1, 1]:
        # flown line arrays
        for k in range(9):
            a = G(8.8 * j, -10.2 - 0.008 * k * k, 12.3 - 0.29 * k)
            box(a, (1.03, 0.67, 0.264), black, t)
            box(a + G(0, -0.34, 0), (0.94, 0.03, 0.207), iron, t)
            for l in [-0.42, 0.42]:
                box(a + G(l, -0.36, 0), (0.032, 0.03, 0.17), black, t)
for j in range(-5, 6):
    truss((-32, j * 6, 22), (32, j * 6, 22), 0.86)
truss((-19, 23.3, 13.2), (19, 23.3, 13.2))
for j in [-1, 1]:
    for k in range(8):
        head(
            (j * (2.8 + k * 1.85), 21.6, 1.66),
            (j * (8 + k * 2.35), 1, 19 - k * 0.97),
            ice,
            1,
        )
        head((j * (0.5 + 2.1 * k), 23, 12.8), (j * (12 - k), 5, 1), fire, 3)
flush()
section("06  |  The bowl • boxes, tunnels, rails")
fans = []


def fan(p, t):
    fans.append((p, t))
    p = V(p)
    if R.random() < 0.031:
        box(
            p + turn((0.14, -0.29, R.uniform(1.4, 2.1)), t),
            (0.073, 0.034, 0.119),
            R.choice([exitlight, blue, white]),
            t,
        )
    if R.random() < 0.012:
        q = p + turn((0.08, -0.23, 1.98), t)
        box(q, (0.69, 0.034, 0.47), R.choice([red, white, black]), t)
        quad(q + turn((0, -0.018, 0), t), 0.61, 0.436, logo, t)


for row in range(35):
    rx = 12.85 + row * 0.865 + (2 if row >= 16 else 0)
    ry = rx * 1.106
    z = 0.14 + row * 0.47 + max(0, row - 15) * 0.125 + (2.35 if row >= 16 else 0)
    n = 28
    for k in range(n):
        t = k * 2 * pi / n
        if cos(t) > 0.57 and row < 16:
            continue
        w = 2 * rx * math.tan(pi / n)

        # contiguous elliptical tiers
        def B(x, y, h):
            a = turn((x, y + rx, h), t)
            return V((a.x, a.y * 1.106, a.z + z))

        box(B(0, 0, -0.42), (w * 1.102, 1.21, 0.82), concrete, t)
        if row == 15:
            box(B(0, 1.33, 1.21), (w * 1.14, 1.82, 2.48), iron, t)
            box(B(0, 0.37, 1.33), (w * 0.92, 0.1, 1.48), darkglass, t)
            box(
                B(0, 0.285, 1.87),
                (w * 0.82, 0.075, 0.052),
                R.choice([amber, blue, ice]),
                t,
            )
            quad(B(0, 0.17, 2.63), w * 0.976, 0.71, banner, t)
        if row in [0, 16]:
            for h in [0.4, 0.94]:
                rod(B(-w / 2, -0.45, h), B(w / 2, -0.45, h), 0.038, chrome)
            for x in [-0.48, 0, 0.48]:
                rod(B(w * x, -0.45, 0), B(w * x, -0.45, 0.96), 0.03, iron)
        if k % 2 == 0:
            box(B(-w * 0.5, -0.29, 0), (0.76, 0.21, 0.055), iron, t)
            box(
                B(-w * 0.5, -0.4, 0.024),
                (0.41, 0.05, 0.024),
                ice if row % 5 == 0 else amber,
                t,
            )
        if k % 4 == 0 and row in (12, 13, 14, 15, 28, 29, 30):
            box(B(0, 0, 0.64), (2.12, 0.98, 1.44), black, t)
            if row in (15, 30):
                box(B(0, -0.53, 1.42), (0.61, 0.073, 0.18), exitlight, t)
        count = max(1, round((w - 0.61) / 0.54))
        for j in range(count):
            x = (j + 0.5) * (w - 0.61) / count - w / 2 + (0.61 if k % 2 == 0 else 0)
            if k % 4 == 0 and row in (12, 13, 14, 15, 28, 29, 30) and abs(x) < 1.15:
                continue
            if R.random() < 0.977:
                fan(B(x, R.uniform(-0.13, 0.13), 0.008), t)
for i in range(4):
    t = i * pi / 2
    for j in range(7):
        r = 7.51 + j * 0.72
        for k in range(-22, 22):
            x = (k + 0.5) * 0.547
            if (
                (i in (1, 3) and abs(x) > 7.1)
                or abs(x) > r
                or abs(x) > 10.68
                or (i == 0 and abs(x) < 2.94)
                or (i == 2 and abs(x) < 1.43)
            ):
                continue
            p = turn((x, r, 0), t)
            box(p + turn((0, 0.245, 0.68), t), (0.46, 0.077, 0.45), seat, t)
            box(p + turn((0, 0.07, 0.45), t), (0.45, 0.4, 0.067), seat, t)
            for a in [-1, 1]:
                rod(
                    p + turn((0.18 * a, 0.16, 0), t),
                    p + turn((0.18 * a, 0.24, 0.6), t),
                    0.021,
                    iron,
                    5,
                )
            fan(p, t)
for y in range(18):
    for x in range(15):
        for j in [-1, 1]:
            if x == 8 or (x > 6 and y < 7):
                continue
            fan(V((j * (3.14 + x * 0.565), 7.32 + y * 0.76, 0)), -j * pi / 2)
box((0, 0, 24.55), (122, 122, 0.43), black)
flush()
print("Attendance", len(fans), flush=True)
section("07  |  Supporters • MakeHuman CC0")
skin = [
    mat("Skin", c, 0.6)
    for c in [
        (0.4, 0.19, 0.104),
        (0.62, 0.31, 0.18),
        (0.135, 0.056, 0.033),
        (0.32, 0.126, 0.077),
        (0.69, 0.398, 0.255),
    ]
]
shirts = [
    mat("Cotton", c, 0.78)
    for c in [
        (0.025, 0.026, 0.037),
        (0.07, 0.068, 0.07),
        (0.17, 0.02, 0.022),
        (0.12, 0.134, 0.145),
        (0.015, 0.075, 0.157),
        (0.44, 0.43, 0.41),
        (0.56, 0.053, 0.02),
        (0.7, 0.33, 0.012),
        (0.07, 0.27, 0.166),
        (0.009, 0.014, 0.02),
        (0.27, 0.105, 0.216),
    ]
]
hair = [
    mat("Hair", c, 0.77)
    for c in [
        (0.01, 0.007, 0.006),
        (0.057, 0.028, 0.019),
        (0.24, 0.14, 0.075),
        (0.25, 0.16, 0.08),
    ]
]
v = []
f = []
for l in (base / "base.obj").read_text().splitlines():
    if l.startswith("v "):
        v.append([float(a) for a in l.split()[1:]])
    if l.startswith("g "):
        body = l.split()[1] == "body"
    if l.startswith("f ") and body:
        f.append([int(a.split("/")[0]) - 1 for a in l.split()[1:]])
m = mesh("Source", v[: max(map(max, f)) + 1], f, [])
o = obj("Stand-in", m)
d = o.modifiers.new("Retopology", "DECIMATE")
d.ratio = 0.071
deps = b.context.evaluated_depsgraph_get()
simple = b.data.meshes.new_from_object(o.evaluated_get(deps))
b.data.objects.remove(o, do_unlink=True)
f = [list(a.vertices) for a in simple.polygons]
v = np.array([list(a.co) for a in simple.vertices])
crowds = []
for i in range(44):
    x, y, z = v.copy().T
    ax = np.abs(x)
    sg = np.sign(x)
    arm = (ax > np.maximum(1.72, 1.75 - 0.49 * (y - 4))) & (y > 0)
    arm |= (ax > 1.47) & (y > 4.35) & (y < 5.36)
    arm |= (ax > 2.8) & (y > 0)
    sleeve = R.uniform(2.8, 4.6)
    top = (y > -0.44) & (y < 5.88) & (~arm | (y > sleeve))
    hat = (y > 7.43 + z * 0.28 + R.uniform(-0.38, 0.12)) | (
        (z < 0) & (y > R.uniform(5.5, 7.2))
    )
    ids = np.select([hat, top, (y < 0.38) & ~arm], [3, 1, 2], 0)
    # Pose upper arm and forearm independently, in the local shoulder frame.
    for sign in [-1, 1]:
        a = arm & (sg == sign)
        bend = np.clip((3.49 - y) * 0.61 + (ax - 3.13) * 0.46, 0, 2.6)
        u = 2.27 + np.minimum(0, (y - 3.49) * -0.77 + (ax - 3.13) * 0.636)
        u = np.minimum(2.27, u)
        tilt = R.choice(
            [-0.22, 0, 0.28, 0.48, 0.74, 1.24, 2.46, 2.88, 3.01]
            if i % 3 == 0
            else [-0.1, 0, 0.3, 0.47, 0.98]
        )
        flex = tilt + R.uniform(0.18, 1.24)
        dx = (ax - 1.68) * 0.77 + (y - 5.24) * 0.636
        X = 1.68 + dx * 0.83 + u * 0.14 + R.uniform(-0.4, 0.24) * bend
        Y = (
            5.24
            - u * cos(tilt)
            - bend * cos(flex)
            + (z - 0.14 - 0.77 * bend) * sin(flex)
        )
        Z = (
            0.14
            + u * sin(tilt)
            + bend * sin(flex)
            + (z - 0.14 - 0.77 * bend) * cos(flex)
        )
        weight = np.clip((u + 0.22) / 1.54, 0, 1)
        x[a] = sign * (weight * X + (1 - weight) * ax)[a]
        y[a] = (weight * Y + (1 - weight) * y)[a]
        z[a] = (weight * Z + (1 - weight) * z)[a]
    x[top & ~arm] *= R.uniform(1.1, 1.26)
    z[top & ~arm] *= 1.22
    x[hat] *= 1.15
    z[hat] *= 1.17
    y[hat] += 0.21
    z += np.maximum(0, y) * R.uniform(-0.065, 0.095)
    x *= np.where(y < 0.35, 0.81, 1)
    pos = np.stack((x, -z, y + 8.16), axis=1) * 0.104
    faces = np.array([np.bincount(ids[face], minlength=4).argmax() for face in f])
    shirt = R.choice(shirts if i % 2 else shirts[:6])
    vf = pos.tolist()
    fs = f.copy()
    ids2 = faces.tolist()

    # Fitted crown and curved peak, sewn shirt print
    def capface(vertices, slot):
        fs.append(list(range(len(vf), len(vf) + len(vertices))))
        vf.extend(vertices)
        ids2.append(slot)

    if i % 4 == 1:
        for j in range(16):

            def c(j, k):
                t = j * pi / 8
                return (
                    0.105 * cos(t) * cos(k),
                    -0.04 + 0.139 * sin(t) * cos(k),
                    1.665 + 0.115 * sin(k),
                )

            for h in range(4):
                capface(
                    [
                        c(j, h * 0.39),
                        c(j + 1, h * 0.39),
                        c(j + 1, (h + 1) * 0.39),
                        c(j, (h + 1) * 0.39),
                    ],
                    4,
                )
        capface(
            [
                (x, y, z)
                for x, y, z in [
                    (-0.092, -0.097, 1.67),
                    (-0.079, -0.244, 1.65),
                    (0.079, -0.244, 1.65),
                    (0.092, -0.097, 1.67),
                ]
            ],
            4,
        )
    m = mesh(
        "Fan %02d" % i,
        vf,
        fs,
        [
            R.choice(skin),
            shirt,
            R.choice([black, seat, shirts[0]]),
            R.choice(hair),
            R.choice([red, black, seat, white]),
        ],
        idx=ids2,
        smooth=True,
    )
    crowds.append(m)
for p, t in fans:
    a = obj("Audience", R.choice(crowds), p)
    a.rotation_euler.z = t + R.uniform(-0.45, 0.45)
    sc = R.uniform(0.88, 1.09)
    a.scale = (sc * R.uniform(0.94, 1.16), sc, sc)
section("08  |  Broadcast lighting")
cold = (0.68, 0.82, 1)
warm = (1, 0.84, 0.69)
for i in range(4):
    t = i * pi / 2
    light(turn((3, -4.84, 9.41), t), (0, 0, 1), 915, warm if i == 0 else cold, 1, 61)
    light(turn((0, -5, 8.98), t), (0, 0, 1), 198, cold, 4)
    light(turn((0, -6.72, 3.8), t), turn((0, -3, 1), t), 48, cold, 3)
for i in range(16):
    t = i * pi / 8
    c = (0.065, 0.24, 1) if i % 4 in [0, 1, 3] else (1, 0.035, 0.012)
    light(turn((1.4, 9.7, 12), t), turn((0, 21, 4), t), 3300, c, 1.3, 74)
    light(turn((0, 22, 16.5), t), turn((0, 34, 11), t), 2700, c, 1.8, 64)
    light(turn((0, 5.7, 9), t), turn((0, 10, 1), t), 510, (0.097, 0.22, 1), 0.7, 53)
for j in [-1, 1]:
    light((j * 6, 21.1, 7), (j * 3, 12, 1), 590, (1, 0.045, 0.008), 6)
    light((j * 3, 16, 6), (0, 13, 0.5), 290, (0.25, 0.41, 1), 2, 50)
for j in [-1, 1]:
    light((j * 11, 12, 8), (j * 9, 14, 0.6), 1450, (0.055, 0.21, 1), 1, 69)
    light((j * 7, 4, 8), (j * 10, 1, 0.6), 1150, (0.12, 0.31, 1), 1, 66)
light((0, 5, 18), (0, 0, 0), 1400, (0.16, 0.25, 0.63), 14)
section("09  |  Cameras")
views = [
    ("House", (-10.35, -19.8, 7.58), (0, 3.2, 3.88), 30),
    ("Hard", (0, -13.45, 4.77), (0, 0.35, 1.51), 45),
    ("Floor", (-2.21, -6.32, 1.52), (0.7, 1.6, 2.05), 25),
    ("Walkout", (0.42, 17.92, 3.43), (0, 0, 2.37), 46),
    ("Detail", (1.49, -2.19, 2.63), (2.84, -2.814, 2.34), 54),
    ("Grid", (8.8, -22.7, 15.91), (0, 2, 4.31), 26),
    ("Main", (0, -16.65, 6.72), (0, 2, 3.87), 30),
]
cams = []
for name, p, q, lens in views:
    a = b.data.cameras.new(name)
    a.lens = lens
    a.clip_start = 0.035
    a.clip_end = 180
    o = obj(name, a, p)
    o.rotation_euler = (V(q) - V(p)).to_track_quat("-Z", "Y").to_euler()
    if name == "Detail":
        a.dof.use_dof = True
        a.dof.focus_distance = (V(q) - V(p)).length
        a.dof.aperture_fstop = 2.7
        a.dof.aperture_blades = 8
    cams.append(o)
s.camera = cams[-1]
b.context.view_layer.update()
for area in b.context.screen.areas:
    if area.type == "VIEW_3D":
        area.spaces.active.region_3d.view_perspective = "CAMERA"
        area.spaces.active.overlay.show_overlays = False
b.ops.file.pack_all()
b.context.preferences.filepaths.save_version = 0
b.ops.wm.save_as_mainfile(filepath=str(base / "Meridian.blend"), compress=True)
(base / "beams.json").write_text(json.dumps(beams))
