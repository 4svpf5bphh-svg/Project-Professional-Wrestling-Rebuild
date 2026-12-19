from pathlib import Path
import bpy as b

for p in Path(__file__).with_name("blank").iterdir():
    original = b.data.images[p.name]
    alt = b.data.images.load(str(p))
    for m in b.data.materials:
        if not m.use_nodes:
            continue
        for node in m.node_tree.nodes:
            if getattr(node, "image", None) == original:
                node.image = alt
