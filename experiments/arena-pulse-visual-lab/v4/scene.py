"""Blender 4.3 offline assets. In metres, stage up +Y. Run from lab root."""

import bpy, sys, time, json, random, math
from math import pi, sin, cos, atan2
from pathlib import Path
from mathutils import Vector as V
from bpy_extras.object_utils import world_to_camera_view

root = Path.cwd()
args = sys.argv[sys.argv.index("--") + 1 :]
width, samples = int(args[0]), int(args[1])
out = root / "dist/render"
out.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.world = bpy.data.worlds.new("House fill")
s.world.color = (0.033, 0.047, 0.09)
s.render.engine = "CYCLES"
s.cycles.samples = samples
s.cycles.use_denoising = False
s.cycles.max_bounces = 2
s.cycles.diffuse_bounces = 1
s.cycles.glossy_bounces = 1
s.cycles.sample_clamp_indirect = 2
s.render.resolution_percentage = 100
s.render.resolution_x = width
s.render.resolution_y = width * 9 // 16
s.render.film_transparent = True
s.view_settings.view_transform = "AgX"
s.view_settings.look = "AgX - Medium High Contrast"
s.render.image_settings.file_format = "PNG"
s.render.image_settings.color_mode = "RGBA"
s.render.image_settings.compression = 12
s.render.use_persistent_data = True
bpy.context.preferences.filepaths.save_version = 0
rng = random.Random(217)


def mat(name, rgb, metal=0, rough=0.5, shine=0, grain=0):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1)
    m.use_nodes = True
    n = m.node_tree.nodes
    b = n.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    if shine:
        b.inputs["Emission Color"].default_value = (*rgb, 1)
        b.inputs["Emission Strength"].default_value = shine
        if hasattr(m, "cycles"):
            m.cycles.emission_sampling = "NONE"
    if grain:
        noise = n.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = grain
        bump = n.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.22
        bump.inputs["Distance"].default_value = 0.014
        m.node_tree.links.new(noise.outputs[0], bump.inputs["Height"])
        m.node_tree.links.new(bump.outputs[0], b.inputs["Normal"])
    return m


black = mat("Powder coat", (0.009, 0.012, 0.021), 0.35, 0.32)
rubber = mat("Crash mats", (0.025, 0.028, 0.04), 0, 0.57, grain=140)
vinyl = mat("Leather vinyl", (0.013, 0.019, 0.037), 0.15, 0.31, grain=74)
skirt = mat("Pleated black", (0.009, 0.012, 0.021), 0.05, 0.45, grain=80)
steel = mat("Galvanised", (0.33, 0.36, 0.41), 0.82, 0.32)
alloy = mat("Aluminium", (0.52, 0.58, 0.64), 0.62, 0.35)
iron = mat("Truss black", (0.063, 0.068, 0.095), 0.65, 0.36)
linen = mat("Canvas", (0.41, 0.45, 0.49), 0, 0.88, grain=460)
rope = mat("White tape", (0.88, 0.89, 0.93), 0.08, 0.33, grain=320)
trim = mat("Edge binding", (0.155, 0.23, 0.38), 0.28, 0.37)
ice = mat("Ice strip", (0.12, 0.53, 1), 0.08, 0.2, 3)
lamp = mat("Fresnel", (0.8, 0.94, 1), 0, 0.2, 13)
amber = mat("Pilot", (1, 0.12, 0.026), 0, 0.3, 4)
glass = mat("Optics", (0.012, 0.04, 0.07), 0.65, 0.1)
bronze = mat("Bell", (0.61, 0.325, 0.055), 0.8, 0.23)
group = "Deck"
batches = {}


def poly(m, vs, fs, bev=0, smooth=False):
    a, b = batches.setdefault((group, m, bev, smooth), ([], []))
    k = len(a)
    a.extend(vs)
    b.extend([tuple(j + k for j in f) for f in fs])


def flush():
    for (g, m, r, sm), (a, b) in batches.items():
        mesh = bpy.data.meshes.new(m.name)
        mesh.from_pydata(a, [], b)
        mesh.materials.append(m)
        mesh.update()
        ob = bpy.data.objects.new(g + " · " + m.name, mesh)
        s.collection.objects.link(ob)
        if sm:
            for f in mesh.polygons:
                f.use_smooth = True
        if r:
            mod = ob.modifiers.new("Radius", "BEVEL")
            mod.width = r
            mod.segments = 3
            mod.harden_normals = True
            ob.modifiers.new("Weighted", "WEIGHTED_NORMAL")
    batches.clear()


def box(m, x, y, z, w, d, h, r=0, a=0):
    c, u = cos(a), sin(a)
    vs = [
        (
            x + c * i * w / 2 - u * j * d / 2,
            y + u * i * w / 2 + c * j * d / 2,
            z + k * h / 2,
        )
        for k in (-1, 1)
        for i, j in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    ]
    poly(
        m,
        vs,
        [(3, 2, 1, 0), (4, 5, 6, 7)]
        + [(i, (i + 1) % 4, (i + 1) % 4 + 4, i + 4) for i in range(4)],
        r,
    )


def rod(m, a, b, r, n=10, r2=None):
    axis = (V(b) - V(a)).normalized()
    x = axis.orthogonal().normalized()
    y = axis.cross(x)
    vs = [
        V(o) + (x * cos(i * 2 * pi / n) + y * sin(i * 2 * pi / n)) * rad
        for o, rad in [(a, r), (b, r if r2 == None else r2)]
        for i in range(n)
    ]
    poly(
        m,
        vs,
        [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
        + [tuple(reversed(range(n))), tuple(range(n, n * 2))],
        smooth=True,
    )


def post(m, x, y, b, t, r, n=12):
    rod(m, (x, y, b), (x, y, t), r, n)


def curtain(x, y, z, dx, dy, h, amp=0.024, folds=34):
    vs = []
    for i in range(folds * 10 + 1):
        f = i / (folds * 10)
        for j in range(9):
            t = j / 8
            u = f * folds * pi * 2 + 0.67 * sin(f * 31) * t + 0.42 * sin(f * 65 + t * 2)
            a = (sin(u) + 0.32 * cos(1.6 * u) + 0.4 * sin(0.25 * u)) * (1.4 - t) * amp
            vs.append(
                (
                    x + dx * f + dy * a / math.hypot(dx, dy),
                    y + dy * f - dx * a / math.hypot(dx, dy),
                    z + t * h + 0.012 * (1 - t) * cos(9 * f * pi),
                )
            )
    poly(
        skirt,
        vs,
        [(k, k + 9, k + 10, k + 1) for k in range(len(vs) - 9) if k % 9 != 8],
        smooth=True,
    )


def area(name, loc, aim, power, size, col=(1, 1, 1)):
    l = bpy.data.lights.new(name, "AREA")
    l.energy = power
    l.color = col
    l.shape = "DISK"
    l.size = size
    o = bpy.data.objects.new(name, l)
    s.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (V(aim) - V(loc)).to_track_quat("-Z", "Y").to_euler()


def camera(name, loc, aim, fov):
    d = bpy.data.cameras.new(name)
    d.angle = math.radians(fov)
    o = bpy.data.objects.new(name, d)
    s.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (V(aim) - V(loc)).to_track_quat("-Z", "Y").to_euler()
    s.camera = o
    bpy.context.view_layer.update()
    return dict(loc=loc, aim=aim, fov=fov)


def render(name, info):
    flush()
    bpy.context.view_layer.update()

    def project(p):
        q = world_to_camera_view(s, s.camera, V(p))
        return [round(q.x * 1600, 3), round((1 - q.y) * 900, 3)]

    data = {
        **info,
        "planes": [[project(pt) for pt in plane] for plane in planes],
        "bulbs": [project(pt) for pt in bulbs],
    }
    (out / (name + ".json")).write_text(json.dumps(data))
    s.render.filepath = str(out / (name + ".png"))
    t = time.monotonic()
    bpy.ops.render.render(write_still=True)
    with (out / "times.csv").open("a") as f:
        f.write("%s,%d,%d,%.2f\n" % (name, width, samples, time.monotonic() - t))


def deliver(name):
    flush()
    bpy.ops.wm.save_as_mainfile(filepath=str(out / (name + ".blend")), compress=True)
    bpy.ops.export_scene.gltf(
        filepath=str(out / (name + ".glb")),
        export_format="GLB",
        export_apply=True,
        export_cameras=True,
        export_lights=False,
        export_animations=False,
    )


def ring():
    global group
    group = "Platform"
    box(black, 0, 0, 0.52, 6.09, 6.09, 1, 0.018)
    box(linen, 0, 0, 1.048, 6.14, 6.14, 0.09, 0.038)
    for k in range(4):
        a = k * pi / 2
        x, y = cos(a), sin(a)

        def at(t, d, z):
            return (x * d - y * t, y * d + x * t, z)

        curtain(*at(-3.04, 3.061, 0.045), -6.08 * y, 6.08 * x, 0.96, 0.019, 40)
        box(vinyl, *at(0, 3.074, 0.967), 0.052, 6.09, 0.094, 0.012, a)
        box(trim, *at(0, 3.094, 0.914), 0.008, 6.06, 0.012, 0, a)
        for t in [-2.9 + i * 0.2 for i in range(30)]:
            rod(steel, at(t, 3.096, 0.962), at(t, 3.104, 0.962), 0.011)
        for d in (3.015, 3.026):
            rod(trim, at(-3, d, 1.093), at(3, d, 1.093), 0.0023)
        for z in (1.505, 1.94, 2.385):
            rod(rope, at(-2.645, 2.75, z), at(2.645, 2.75, z), 0.020, 20)
            for t in [-1, 1]:
                rod(black, at(t * 2.48, 2.75, z), at(t * 2.67, 2.75, z), 0.022)
                for off in (2.495, 2.54):
                    rod(
                        trim,
                        at(t * off, 2.75, z),
                        at(t * (off + 0.012), 2.75, z),
                        0.023,
                    )
    group = "Corners"
    for x in [-1, 1]:
        for y in [-1, 1]:

            def corner(d, z):
                return (d * x, d * y, z)

            post(black, x * 3.093, y * 3.093, 0, 2.59, 0.084, 24)
            post(vinyl, x * 3.093, y * 3.093, 1.04, 2.58, 0.092, 24)
            for z in [1.09, 2.55, 2.59]:
                post(steel, 3.093 * x, 3.093 * y, z, z + 0.013, 0.096, 24)
            box(iron, *corner(3.093, 0.04), 0.29, 0.29, 0.076, 0.024)
            for z in (1.505, 1.94, 2.385):
                rod(steel, corner(2.73, z), corner(3.1, z), 0.021)
                rod(black, corner(2.8, z), corner(2.98, z), 0.048)
                for d in [2.81, 2.955, 3.008]:
                    rod(alloy, corner(d, z), corner(d + 0.017, z), 0.049, 8)
                box(
                    vinyl, *corner(2.704, z), 0.42, 0.215, 0.238, 0.069, -x * y * pi / 4
                )
                box(
                    black,
                    *corner(2.665, z),
                    0.364,
                    0.152,
                    0.205,
                    0.045,
                    -x * y * pi / 4,
                )
                for t in [-1, 1]:
                    box(
                        iron,
                        x * (2.7 + t * 0.102),
                        y * (2.7 - t * 0.102),
                        z,
                        0.025,
                        0.219,
                        0.24,
                        0.009,
                        -x * y * pi / 4,
                    )
    group = "Floor mats"
    for i in range(-5, 6):
        for j in range(-5, 6):
            if abs(i) > 2 or abs(j) > 2:
                box(rubber, i * 1.125, j * 1.125, -0.032, 1.122, 1.122, 0.064, 0.009)
    group = "Diamond plate stairs"
    for i in range(4):
        X, Y = 2.40, -4.295 + 0.336 * i
        z = (i + 1) * 0.217
        box(iron, X, Y, z / 2, 1.12, 0.34, z, 0.018)
        box(alloy, X, Y, z - 0.018, 1.14, 0.35, 0.038, 0.006)
        for side in (-1, 1):
            box(steel, X + 0.566 * side, Y, z / 2, 0.018, 0.33, z - 0.04, 0.008)
            box(black, X + 0.578 * side, Y, z - 0.109, 0.012, 0.15, 0.043, 0.006)
        for j in range(5):
            box(iron, X, Y - 0.13 + j * 0.065, z, 1.08, 0.012, 0.004)
        for j in range(18):
            box(
                steel,
                X - 0.51 + 0.06 * j,
                Y - 0.17,
                z - 0.1,
                0.025,
                0.007,
                0.081,
                0,
                0.18,
            )
    group = "Rail"
    for a in [0, pi * 0.5, pi, pi * 1.5]:
        for i in range(-5, 6):
            if a == 0 and abs(i) < 5:
                continue
            if a == pi * 0.5 and abs(i) <= 1:
                continue
            x, y = cos(a), sin(a)
            for z, d, w, h, m in [
                (0.5, 5.97, 0.16, 1, vinyl),
                (1.013, 5.96, 0.244, 0.106, black),
                (0.095, 5.93, 0.26, 0.12, black),
            ]:
                box(
                    m,
                    d * x - i * 1.08 * y,
                    d * y + i * 1.08 * x,
                    z,
                    w,
                    1.072,
                    h,
                    0.034,
                    a,
                )
            box(
                iron,
                5.883 * x - i * 1.08 * y,
                5.883 * y + i * 1.08 * x,
                0.798,
                0.01,
                1.062,
                0.014,
                0,
                a,
            )
    group = "Announce and timekeeper"
    for yy, L in [(-0.84, 2.88), (1.99, 1.56)]:
        box(black, -4.79, yy, 0.4, 0.86, L, 0.775, 0.04)
        box(iron, -4.79, yy, 0.81, 0.91, L + 0.075, 0.071, 0.024)
        for j in [-0.93, 0, 0.93] if L > 2 else [0]:
            y = yy + j
            box(vinyl, -5.51, y, 0.52, 0.46, 0.51, 0.11, 0.05)
            box(vinyl, -5.72, y, 0.77, 0.11, 0.52, 0.62, 0.05)
            post(iron, -5.51, y, 0, 0.46, 0.05)
            box(black, -4.54, y, 1, 0.11, 0.42, 0.26, 0.019)
            box(glass, -4.602, y, 1, 0.018, 0.387, 0.223)
            box(ice, -4.483, y, 0.934, 0.01, 0.036, 0.011)
            rod(steel, (-4.82, y + 0.27, 0.85), (-4.98, y + 0.32, 1.075), 0.012)
            rod(black, (-4.95, y + 0.31, 1.04), (-5.03, y + 0.33, 1.12), 0.031)
    post(black, -4.81, 2.47, 0.84, 0.89, 0.16)
    rod(bronze, (-4.81, 2.47, 0.89), (-4.81, 2.47, 1.02), 0.14, 24, 0.068)
    post(bronze, -4.81, 2.47, 1.015, 1.04, 0.028)
    group = "Outside broadcast"
    for x, y in [(-3.56, -4.7), (2.38, 4.92), (-3.76, 3.31)]:
        a = atan2(-y, -x)
        for j in range(3):
            b = a + j * pi * 2 / 3
            foot = (x + 0.44 * cos(b), y + 0.44 * sin(b), 0.015)
            rod(iron, foot, (x, y, 1.27), 0.028)
            rod(alloy, foot, (x, y, 1.25), 0.016)
        post(black, x, y, 1.17, 1.465, 0.08)
        box(black, x, y, 1.52, 0.58, 0.251, 0.26, 0.028, a)
        box(iron, x, y, 1.673, 0.21, 0.16, 0.078, 0.009, a)
        box(amber, x, y, 1.72, 0.032, 0.076, 0.027, 0.006, a)
        box(
            black,
            x + 0.09 * sin(a),
            y - 0.09 * cos(a),
            1.76,
            0.238,
            0.056,
            0.158,
            0.015,
            a,
        )

        def lens(d):
            return (x + cos(a) * d, y + sin(a) * d, 1.52)

        rod(iron, lens(0.21), lens(0.48), 0.106, 24, 0.148)
        rod(glass, lens(0.48), lens(0.49), 0.13, 24)
        for j in range(18):

            def wire(q):
                return (
                    (x + 0.24 * sin(q * 0.48), y + q * 0.12, 0.018)
                    if q
                    else (x, y, 1.39)
                )

            rod(black, wire(j), wire(j + 1), 0.013, 6)
    for x, y in [(-4.8, -5.06), (4.1, 5.12)]:
        box(black, x, y, 0.45, 0.74, 0.85, 0.77, 0.02)
        for z in [0.12, 0.68, 0.81]:
            box(steel, x, y, z, 0.756, 0.858, 0.023)
        for sign in [-1, 1]:
            box(steel, x + 0.37 * sign, y, 0.46, 0.028, 0.87, 0.71)
    area("Main grid", (1, 1, 7.6), (0, 0, 0), 910, 4.6, (1, 0.96, 0.89))
    area("North", (-5, -4, 6), (0, 0, 1), 920, 3.6, (0.6, 0.78, 1))
    area("Warm reverse", (-3, 6, 5), (0, 0, 1), 820, 2.4, (1, 0.77, 0.45))
    area("Apron", (6, -3, 3), (2, 0, 1), 295, 3, (0.61, 0.77, 1))
    area("Backlight", (0, -6, 4), (0, 0, 1.5), 415, 1.6, (0.23, 0.48, 1))


if "ring" in args:
    bulbs = []
    planes = [
        [
            (3.09, y, z)
            for y, z in [(-2.94, 0.89), (2.94, 0.89), (2.94, 0.12), (-2.94, 0.12)]
        ],
        [
            (x, -3.09, z)
            for x, z in [(-2.94, 0.89), (2.94, 0.89), (2.94, 0.12), (-2.94, 0.12)]
        ],
        [
            (x, y, 1.095)
            for x, y in [(-1.17, -1.17), (-1.17, 1.17), (1.17, 1.17), (1.17, -1.17)]
        ],
    ]
    ring()
    render("hardcam", camera("Hardcam", (13.25, 0.28, 4.65), (0, 0, 1.65), 50))
    render("ringside", camera("Ringside", (6.36, -3.63, 1.53), (0, -0.4, 2.155), 86))
    deliver("ring")


def truss(a, b, w=0.4):
    v = V(b) - V(a)
    k = max(2, round(v.length / w * 1.4))
    side = v.normalized().cross(V((0, 1, 0)))
    if side.length < 0.1:
        side = V((1, 0, 0))
    side.normalize()
    forward = v.normalized().cross(side)
    for sign in (-1, 1):
        for axis in (-1, 1):
            p = V(a) + (side * sign + forward * axis) * w * 0.5
            rod(iron, p, p + v, 0.038, 8)
        for j in range(k):
            p = V(a) + v * j / k + forward * w * 0.5 * sign
            d = side * (0.5 * w * (-1) ** j)
            rod(steel, p + d, p + v / k - d, 0.016, 6)


def fixture(x, y, z, size=0.19):
    box(black, x, y, z, size * 1.67, size * 1.67, size * 1.6, 0.028)
    rod(iron, (x, y - 0.1, z), (x, y - 0.26, z), size * 0.68, 16, size * 0.82)
    rod(lamp, (x, y - 0.26, z), (x, y - 0.29, z), size * 0.59, 14)
    bulbs.append((x, y - 0.3, z))


def stage(v, p):
    global group
    group = "Runway"
    Y = [11, 20, 33][v]
    L = Y - 4.5
    h = [0.44, 1.08, 1.53][v]
    f = [0.53, 1, 1.65][v]

    # panelled, shallow sloping deck
    def slope(m, x, w, t, b):
        vs = [
            (x + i * w / 2, 4.5 + j * L, b + t * k + j * h)
            for k in (-1, 0)
            for i, j in [(-1, 0), (1, 0), (1, 1), (-1, 1)]
        ]
        poly(
            m,
            vs,
            [(3, 2, 1, 0), (4, 5, 6, 7)]
            + [(i, (i + 1) % 4, (i + 1) % 4 + 4, i + 4) for i in range(4)],
        )

    slope(iron, 0, 3.04, 0.18, 0.005)
    for i in range(int(L)):
        y = 4.5 + i
        box(black, 0, y, 0.013 + i * h / L, 3.03, 0.024, 0.009)
    for sign in [-1, 1]:
        slope(black, sign * 1.57, 0.16, 0.25, 0.076)
        slope(ice if p else steel, sign * 1.565, 0.067, 0.03, 0.096)
        for i in range(round(L)):
            y = 5 + i
            box(vinyl, sign * 1.91, y, 0.54, 0.23, 0.995, 1.08, 0.028)
            box(black, sign * 1.91, y, 1.08, 0.31, 0.999, 0.111, 0.039)
            if p:
                box(
                    ice if p == 2 else trim, sign * 1.781, y, 0.893, 0.024, 0.974, 0.056
                )
            if i % 2:
                fixture(sign * 1.565, y, 0.19 + h * (y - 4.5) / L, 0.097)
    group = "Stage"
    span = [4.6, 8.3, 12.7][p] * f
    box(black, 0, Y + 1, h / 2, span * 2 + 1, 3.4, h, 0.037)
    box(iron, 0, Y - 0.7, h - 0.075, span * 2 + 1, 0.041, 0.09)
    for side in (-1, 1):
        curtain(side * 0.013, Y + 0.33, h, side * (span + 0.6), 0, 4.4 * f, 0.083, 31)

    def screen(x, z, w, height, y=Y):
        box(black, x, y, z, w + 0.19, 0.29, height + 0.18, 0.05)
        box(glass, x, y - 0.16, z, w, 0.027, height, 0.012)
        planes.append(
            [
                (x + u * w * 0.5, y - 0.179, z + t * height * 0.5)
                for u, t in [(-1, 1), (1, 1), (1, -1), (-1, -1)]
            ]
        )

    if not p:
        screen(0, h + 3.92 * f, 5 * f, 1.37 * f)
        truss((-span, Y, 5.03 * f + h), (span, Y, 5.03 * f + h), 0.26)
        for sign in [-1, 1]:
            truss((sign * span, Y, h), (sign * span, Y, h + 5 * f), 0.25)
            for i in (1.25, 3.27):
                fixture(sign * i * f, Y - 0.15, h + 4.96 * f, 0.148)
    else:
        top = [0, 7.4, 8.36][p]
        wide = [0, 9.25, 11.73][p]
        screen(0, h + (top + 2.87) * 0.5 * f, wide * f, (top - 2.87) * f)
        truss(
            (-span, Y, h + (top + 0.57) * f), (span, Y, h + (top + 0.57) * f), 0.43 * f
        )
        for j in range(-9, 10):
            if j % 3 != 0 or p == 2:
                fixture(j * span / 9.65, Y - 0.24, h + (top + 0.44) * f, 0.178 * f)
        for sign in [-1, 1]:
            screen(
                sign * (wide / 4 + 0.79) * f,
                h + 1.25 * f,
                (wide * 0.5 - 1.9) * f,
                2.05 * f,
                Y - 0.116,
            )
            for k in range(4 if p == 2 else 2):
                d = (wide * 0.5 + 0.55 + k * 0.79) * f
                height = (top + 0.07 - k * 0.61) * f
                y = Y - 0.52 - 0.29 * k
                box(black, sign * d, y, h + height / 2, 0.66 * f, 0.33, height, 0.02)
                for edge in [-0.26, 0.26]:
                    box(
                        ice,
                        sign * (d + edge * f),
                        y - 0.175,
                        h + height / 2,
                        0.05 * f,
                        0.044,
                        height,
                    )
                for i in range(9):
                    z = h + height * (i + 0.5) / 9
                    if i % 3 == 0:
                        fixture(sign * d, y - 0.267, z, 0.16 * f)
                    else:
                        box(trim, sign * d, y - 0.18, z, 0.37 * f, 0.06, 0.59 * f)
            if p == 2:
                screen(sign * 10.61 * f, h + 3.32 * f, 2.89 * f, 6.49 * f, Y - 1.45)
                for j in range(8):
                    box(
                        iron,
                        sign * 12.56 * f,
                        Y - 1.28,
                        h + (6 - j * 0.411) * f,
                        0.79 * f,
                        0.68 * f,
                        0.399 * f,
                        0.023,
                    )
            truss(
                (sign * span, Y, h), (sign * span, Y, h + f * top + 0.55 * f), 0.38 * f
            )
            for j in range(5):
                fixture(sign * (2 + j * 0.78) * f, Y - 0.496, h + 2.558 * f, 0.12 * f)
            for j in range(2):
                box(
                    ice,
                    sign * (1.52 + j * 0.12) * f,
                    Y - 0.3,
                    h + 1.263 * f,
                    0.055 * f,
                    0.11,
                    2.52 * f,
                )
            for i in range(5):
                x = sign * (1.92 + i * 0.77) * f
                box(black, x, Y - 1.07, h + 0.16, 0.43 * f, 0.51, 0.33, 0.049)
                fixture(x, Y - 1.09, h + 0.36, 0.164 * f)
                if p == 2:
                    box(ice, sign * 5.4 * f, Y - 1.62, h - 0.05, 7.44 * f, 0.058, 0.083)
        if v == 2:
            for sign in (-1, 1):
                for k in range(3):
                    x = (span + 1.35 + k * 1.45) * sign
                    truss((x, Y - 1, h), (x, Y - 1, h + 11 + k * 1.6), 0.71)
                    fixture(x, Y - 1.3, h + 11 + k * 1.6, 0.39)
    for sign in (-1, 1):
        area(
            "Side key",
            (sign * span * 0.75, Y - 3, 4 * f),
            (sign * 4 * f, Y, h),
            [180, 660, 1250][p] * f,
            3 * f,
            (0.18, 0.42, 1) if p else (1, 0.72, 0.49),
        )
        area(
            "Light return",
            (sign * 2.64, Y - 5, 4),
            (0, Y - 4, 0),
            [110, 260, 390][p],
            3,
            (0.54, 0.72, 1),
        )
    area(
        "Entrance key",
        (0, Y - 4, h + 6 * f),
        (0, Y, 1.45),
        530 * f,
        3 * f,
        (1, 0.81, 0.55),
    )
    area("Aisle", (0, 6, 5), (0, 7, 0), 230, 3, (0.68, 0.83, 1))
    return camera("Entrance", (0, 3.52, 1.55), (0, Y, h + 2.92 * f), [92, 98, 102][v])


if "stage" in args:
    v, p = map(int, args[-2:])
    bulbs = []
    planes = []
    name = f"s{v}{p}"
    info = stage(v, p)
    # Forward edge of the crash barrier clips the first rows of floor tickets.
    info["edge"] = [
        list(world_to_camera_view(s, s.camera, V((1.755, q, 1.136))))[:2]
        for q in [[11, 20, 33][v], 6]
    ]
    render(name, info)
    deliver(name)
if "roof" in args:
    group = "Overhead"
    v = int(args[-1])
    bulbs = []
    planes = []
    scale = [0.62, 1, 1.79][v]
    D = 20 * scale

    def pt(x, y, z):
        return V((x, y, z)) * scale

    if v == 2:
        for i in range(-12, 13):
            rod(steel, pt(i * 2, 31, 14), pt(i * 0.57, 14, 6.33), 0.049)
            rod(iron, pt(i * 2, 31, 14), pt(i * 0.76, 16, 5.81), 0.062)
        for j in range(6):
            truss(pt(-21, 27 + j, 8 + j * 0.69), pt(21, 27 + j, 8 + j * 0.69), 0.52)
    else:
        box(iron, 0, D, 10.4 * scale, 55 * scale, 30 * scale, 0.23)
        for i in range(-8, 9):
            truss(pt(i * 2.8, 7, 9.64), pt(i * 2.8, 35, 9.64), 0.51 * scale)
        for k in range(5):
            truss(pt(-24, 15 + 4 * k, 8.88), pt(24, 15 + 4 * k, 8.88), 0.54 * scale)
    for i in range(-4, 5):
        x = i * 4
        y = 20 - 0.33 * abs(x) if v != 0 else 20
        h = (6.79 if v == 1 else 6.57 if v == 0 else 6.95) + 0.042 * sin(x)
        p = pt(x, y, h)
        rod(iron, p, pt(x, y, 12), 0.02)
        if i < 4:
            q = pt(x + 4, 20 - 0.33 * abs(x + 4) if v != 0 else 20, h)
            truss(p, q, 0.49 * scale)
            for j in [1, 3] if v == 0 else [0, 1, 2, 3]:
                b = p.lerp(q, (j + 0.5) / 4)
                box(
                    black,
                    b.x,
                    b.y,
                    b.z - 0.41 * scale,
                    0.39 * scale,
                    0.42 * scale,
                    0.4 * scale,
                    0.03,
                )
                fixture(b.x, b.y, b.z - 0.63 * scale, 0.23 * scale)
        if v != 0 and abs(i) == 2:
            for k in range(6):
                box(
                    black,
                    p.x,
                    p.y,
                    p.z - (0.55 + k * 0.29) * scale,
                    0.67 * scale,
                    0.63 * scale,
                    0.28 * scale,
                    0.025,
                )
                box(
                    iron,
                    p.x,
                    p.y - 0.326 * scale,
                    p.z - (0.55 + k * 0.29) * scale,
                    0.59 * scale,
                    0.04,
                    0.22 * scale,
                    0.012,
                )
    area(
        "Grid bounce",
        (0, 12 * scale, 4 * scale),
        pt(0, 19, 7),
        1200 * scale**2,
        8,
        (0.54, 0.67, 0.86),
    )
    area(
        "Roof bounce",
        pt(-8, 17, 6),
        pt(0, 24, 9),
        1050 * scale**2,
        6,
        (0.41, 0.48, 0.65),
    )
    name = "roof" + str(v)
    render(name, camera("Ringside · rig layer", (0, 0, 0), (0, 20, 0), 75))
    bpy.ops.wm.save_as_mainfile(filepath=str(out / (name + ".blend")), compress=True)
