"""blender -b v4/models/ring.blend -t 4 -P v5/masks.py"""

import time
from pathlib import Path

import bpy

scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.use_denoising = False
scene.cycles.samples = 8
scene.render.resolution_percentage = 100
scene.render.resolution_x, scene.render.resolution_y = 1600, 900
scene.render.dither_intensity = 0
scene.render.film_transparent = False
scene.world = bpy.data.worlds.new("Black")
scene.world.color = (0, 0, 0)
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "BW"
scene.view_settings.view_transform = "Standard"
scene.view_settings.look = "None"
scene.view_settings.exposure = 0
for m in bpy.data.materials:
    m.use_nodes = True
    tree = m.node_tree
    tree.nodes.clear()
    lit = tree.nodes.new("ShaderNodeEmission")
    lit.inputs[1].default_value = float(m.name == "White tape")
    tree.links.new(lit.outputs[0], tree.nodes.new("ShaderNodeOutputMaterial").inputs[0])
for name in ["Hardcam", "Ringside"]:
    scene.camera = bpy.data.objects[name]
    start = time.monotonic()
    scene.render.filepath = str(Path("v5/art", name.lower() + ".png").resolve())
    bpy.ops.render.render(write_still=True)
    print("Rope matte", name, time.monotonic() - start)
