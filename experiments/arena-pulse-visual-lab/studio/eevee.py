import bpy as b
s=b.context.scene
s.render.engine='BLENDER_EEVEE_NEXT'
s.render.resolution_x=512
s.render.resolution_y=288
s.eevee.taa_render_samples=8
s.render.filepath='//../.build/eevee.png'
b.ops.render.render(write_still=True)
