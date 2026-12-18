"""Alternative audience trial. Invoked on the ring module with Blender 4.3."""

import bpy, random, math, time
from pathlib import Path

s = bpy.context.scene
s.camera = bpy.data.objects["Hardcam"]
s.render.resolution_x = 1600
s.render.resolution_y = 900
s.cycles.samples = 6
s.cycles.transparent_max_bounces = 12
s.render.film_transparent = False
s.render.use_border = True
s.render.use_crop_to_border = True
s.render.border_min_y = 1 - 380 / 900
s.render.border_max_y = 1
s.render.border_min_x = 0
s.render.border_max_x = 1
im = bpy.data.images.load(str(Path("dist/atlas.png").absolute()))
im.pack()
mat = bpy.data.materials.new("Supporter cutout · CC BY-SA 4.0")
mat.use_nodes = True
tree = mat.node_tree
tree.nodes.clear()


def node(k):
    return tree.nodes.new("ShaderNode" + k)


tex = node("TexImage")
tex.image = im
surf = node("Emission")
alpha = node("BsdfTransparent")
mix = node("MixShader")
out = node("OutputMaterial")
tree.links.new(tex.outputs["Color"], surf.inputs["Color"])
tree.links.new(tex.outputs["Alpha"], mix.inputs[0])
tree.links.new(alpha.outputs[0], mix.inputs[1])
tree.links.new(surf.outputs[0], mix.inputs[2])
tree.links.new(mix.outputs[0], out.inputs[0])
cards = []
for i in [*range(16), 18, 19, 20, 21, 22, 23, 26, 27, 28, 30, 31, 32, 33, 35]:
    mesh = bpy.data.meshes.new("Shared spectator " + str(i))
    mesh.from_pydata(
        [(0, -0.3, 0), (0, 0.3, 0), (0, 0.3, 1), (0, -0.3, 1)], [], [(0, 1, 2, 3)]
    )
    uv = mesh.uv_layers.new()
    for j, (x, y) in enumerate([(0, 1), (1, 1), (1, 0), (0, 0)]):
        uv.data[j].uv = (
            (i % 8 + 0.02 + 0.96 * x) / 8,
            1 - (i // 8 + 0.02 + y * 0.96) / 5,
        )
    mesh.materials.append(mat)
    cards.append(mesh)
r = random.Random(981)
count = 0
for row in range(22):
    tier = bpy.data.collections.new(f"Row {row + 1}")
    s.collection.children.link(tier)
    for seat in range(-38, 39):
        if seat % 17 < 2:
            continue
        y = (seat + 0.5 * (row % 2)) * 0.558
        x = -6.52 - row * 0.72 + abs(y) ** 2 * 0.006
        # Face the only viewing position used for this trial.
        if abs(y) > (13.25 - x) * 0.5:
            continue
        person = bpy.data.objects.new("Spectator", r.choice(cards))
        person.location = (
            x,
            y,
            0.50
            + max(0, row - 2) * 0.36
            + r.uniform(-0.07, 0.07)
            + (0.36 if r.random() < 0.29 else 0),
        )
        person.rotation_euler[2] = math.atan2(-y, 13.25 - x) + r.uniform(-0.23, 0.23)
        person.scale = (1, r.uniform(0.87, 1.14), r.uniform(0.89, 1.1))
        tier.objects.link(person)
        count += 1
s.render.filepath = str(Path("v4-evidence/instances.png").absolute())
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(
    filepath=str(Path("v4/models/instances.blend").absolute()), compress=True
)
start = time.monotonic()
bpy.ops.render.render(write_still=True)
print("STUDY", count, len(cards), time.monotonic() - start)
