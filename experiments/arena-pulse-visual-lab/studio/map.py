"""UV and visibility pass for the interchangeable parts of Main."""

import bpy as b, os

s = b.context.scene
s.camera = b.data.objects["Main"]
for m in b.data.materials:
    if not m.use_nodes:
        continue
    nodes = m.node_tree.nodes
    link = m.node_tree.links.new
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    sh = nodes.new("ShaderNodeEmission")
    link(sh.outputs[0], out.inputs[0])
    sh.inputs[0].default_value = (0, 0, 0, 1)
    names = [
        "Videotron",
        "LED towers",
        "Ribbon",
        "Apron",
        "Duck canvas",
        "Corner transfer",
    ]
    if m.name in names:
        tex = nodes.new("ShaderNodeTexCoord")
        vec = nodes.new("ShaderNodeVectorMath")
        vec.operation = "ADD"
        link(tex.outputs["UV"], vec.inputs[0])
        vec.inputs[1].default_value = (0, 0, (names.index(m.name) + 1) / 10)
        link(vec.outputs[0], sh.inputs[0])
s.cycles.samples = 1
s.cycles.max_bounces = 0
s.render.filter_size = 0.01
s.render.resolution_x = 1920
s.render.resolution_y = 1080
s.render.image_settings.file_format = "OPEN_EXR"
s.render.image_settings.color_mode = "RGB"
s.render.filepath = os.path.abspath("masters/labels.exr")
b.ops.render.render(write_still=True)
