"""Geometry benchmark only. Excludes maps, emitters, text curves and shading graphs."""
import bpy as b
from pathlib import Path
b.ops.export_scene.gltf(filepath=str(Path('.build/office.glb').resolve()),use_active_scene=True,export_materials='NONE',export_animations=False,export_apply=True)
