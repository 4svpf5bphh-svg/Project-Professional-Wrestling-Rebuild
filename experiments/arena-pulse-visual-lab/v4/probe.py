import bpy, sys

s = bpy.context.scene
print("Version", bpy.app.version_string, flush=True)
p = bpy.context.preferences.addons["cycles"].preferences
p.refresh_devices()
print("Devices", [(d.type, d.name) for d in p.devices], flush=True)
s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = (
    640,
    360,
    100,
)
if "eevee" in sys.argv:
    s.render.engine = "BLENDER_EEVEE_NEXT"
    s.eevee.taa_render_samples = 2
    s.render.filepath = "//eevee.png"
    bpy.ops.render.render(write_still=True)
else:
    s.render.engine = "CYCLES"
    s.cycles.samples = 4
    s.cycles.use_denoising = True
    s.render.filepath = "./cycles.png"
    try:
        bpy.ops.render.render(write_still=True)
    except Exception as e:
        print(e)
    s.cycles.use_denoising = False
    s.frame_end = 3
    o = bpy.data.objects["Cube"]
    for t in (1, 3):
        o.rotation_euler.z = t * 0.4
        o.keyframe_insert("rotation_euler", frame=t)
    s.render.filepath = "./frame"
    bpy.ops.render.render(animation=True)
    for fmt in ["GLB", "GLTF_SEPARATE"]:
        bpy.ops.export_scene.gltf(filepath="./test" + fmt, export_format=fmt)
