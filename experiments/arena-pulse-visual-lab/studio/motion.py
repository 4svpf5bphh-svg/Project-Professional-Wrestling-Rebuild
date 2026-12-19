"""Key two travelling shots. Render each frame as a fresh path trace."""

import bpy as b, os, math, time, json, random
from mathutils import Vector
from pathlib import Path

s = b.context.scene
out = Path("travel").resolve()
out.mkdir(exist_ok=True)
s.render.image_settings.file_format = "OPEN_EXR_MULTILAYER"
s.render.image_settings.color_depth = "16"
s.view_layers[0].use_pass_z = True
s.view_layers[0].cycles.denoising_store_passes = True
s.render.use_persistent_data = True
s.render.resolution_x = 1152
s.render.resolution_y = 648
s.cycles.samples = 5
s.cycles.max_bounces = 2
s.render.fps = 24
s.frame_start = 1
s.frame_end = 64
random.seed(48)


def key(o, k, frame):
    o.keyframe_insert(data_path=k, frame=frame)


shots = [
    (
        "Sweep",
        (-11.8, -18.7, 8.6),
        (-8.24, -17.7, 6.7),
        (0, 2.9, 4.46),
        (0, 2.65, 3.12),
        29,
        32,
    ),
    (
        "Dolly",
        (-2.57, -6.44, 1.41),
        (-0.88, -6.32, 1.71),
        (0.34, 1.61, 2.16),
        (0.12, 2, 2.46),
        26,
        28,
    ),
]
for j, (name, a, c, p, q, lens, end) in enumerate(shots):
    cam = b.data.cameras.new(name)
    cam.clip_start = 0.04
    o = b.data.objects.new(name, cam)
    s.collection.objects.link(o)
    start = 1 + 32 * j
    s.timeline_markers.new(name, frame=start).camera = o
    for frame in range(start - 1, start + 33):
        t = (frame - start) / 31
        t = t * 0.78 + 0.22 * (3 - 2 * t) * t * t
        o.location = Vector(a).lerp(Vector(c), t)
        o.rotation_euler = (
            (Vector(p).lerp(Vector(q), t) - o.location)
            .to_track_quat("-Z", "Y")
            .to_euler()
        )
        cam.lens = lens * (1 - t) + end * t
        key(o, "location", frame)
        key(o, "rotation_euler", frame)
        key(cam, "lens", frame)
for o in s.objects:
    if (
        o.name.startswith("Audience")
        and o.location.length < 28
        and random.random() < 0.35
    ):
        base = o.rotation_euler.z
        size = o.scale.z
        phase = random.random() * 6.28
        for frame in range(0, 70, 7):
            o.rotation_euler.z = base + 0.115 * math.sin(phase + frame * 0.155)
            o.rotation_euler.x = 0.039 * math.cos(phase + frame * 0.24)
            o.scale.z = size * (1 + 0.016 * math.sin(phase + frame * 0.25))
            for k in ["rotation_euler", "scale"]:
                key(o, k, frame)
    if o.type == "LIGHT" and o.data.type == "SPOT" and o.location.length > 13:
        base = o.data.energy
        phase = math.atan2(o.location.x, o.location.y)
        for frame in range(0, 70, 5):
            o.data.energy = base * (0.98 + 0.49 * math.sin(phase * 4 + 0.134 * frame))
            key(o.data, "energy", frame)
for m in ["Videotron", "LED towers", "Ribbon"]:
    socket = (
        b.data.materials[m]
        .node_tree.nodes.get("Principled BSDF")
        .inputs["Emission Strength"]
    )
    base = socket.default_value
    for frame in range(0, 70, 4):
        socket.default_value = base * (0.93 + 0.2 * math.cos(0.29 * frame))
        key(socket, "default_value", frame)
s.frame_set(1)
s.camera = b.data.objects["Sweep"]
b.context.preferences.filepaths.save_version = 0
b.ops.wm.save_as_mainfile(
    filepath=str(Path(__file__).with_name("Travelling.blend")), compress=True
)
for i in range(int(os.getenv("FIRST", 1)), int(os.getenv("LAST", 64)) + 1):
    path = out / ("%03d" % i)
    s.frame_set(i)
    s.camera = b.data.objects["Sweep" if i <= 32 else "Dolly"]
    b.context.view_layer.update()
    s.render.filepath = str(path) + ".exr"
    path.with_suffix(".json").write_text(
        json.dumps(
            {
                "cam": [list(row) for row in s.camera.matrix_world],
                "lens": s.camera.data.lens,
            }
        )
    )
    now = time.time()
    b.ops.render.render(write_still=True)
    print("TRAVEL", i, round(time.time() - now, 2), flush=True)
