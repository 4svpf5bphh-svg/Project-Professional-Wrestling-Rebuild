import bpy as b, os, json, time
from pathlib import Path

s = b.context.scene
s.render.image_settings.file_format = "OPEN_EXR_MULTILAYER"
s.render.image_settings.color_depth = "16"
s.view_layers[0].use_pass_z = True
s.view_layers[0].cycles.denoising_store_passes = True
s.render.use_persistent_data = True
out = Path(os.environ.get("OUT", "frames")).resolve()
out.mkdir(exist_ok=True)
for entry in os.environ.get(
    "SHOTS", "House Hard Floor Walkout Detail Grid Main"
).split():
    name, *params = entry.split(":")
    width, spp = map(
        int, params if params else (os.getenv("WIDTH", 768), os.getenv("SPP", 4))
    )
    s.render.resolution_x = width
    s.render.resolution_y = round(width * 9 / 16)
    s.cycles.samples = spp
    s.camera = b.data.objects[name]
    b.context.view_layer.update()
    path = out / name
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
    print("RESULT", entry, width, spp, round(time.time() - now, 2), flush=True)
