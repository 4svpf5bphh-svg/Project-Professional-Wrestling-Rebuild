"""Link Meridian and frame the entrance at peak fireworks. No packed data duplication."""
import bpy as b, random, math
from mathutils import Vector
from pathlib import Path
base=Path(__file__).resolve().parent
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
with b.data.libraries.load(str(base/'Meridian.blend'),link=True) as (src,dst):
    dst.collections=[n for n in src.collections if not n.startswith('09')]
    dst.worlds=['Night']
for c in dst.collections:s.collection.children.link(c)
s.world=dst.worlds[0]
s.render.engine='CYCLES'
s.cycles.samples=32
s.cycles.use_denoising=False
s.cycles.use_adaptive_sampling=False
s.cycles.max_bounces=5
s.cycles.diffuse_bounces=2
s.cycles.glossy_bounces=3
s.cycles.sample_clamp_indirect=2
s.render.resolution_x=2304
s.render.resolution_y=1296
def add(name,data,p):
    obj=b.data.objects.new(name,data)
    s.collection.objects.link(obj)
    obj.location=p
    return obj
r=random.Random(428)
for j in [-1,1]:
    for m,(x,y) in enumerate([(2.18,13),(3.2,20),(8.7,21),(14,21)]):
        position=Vector((j*x,y,1.36))
        a=b.data.lights.new('Amber bounce','POINT')
        a.energy=510 if not m else 1400
        a.shadow_soft_size=.72
        a.color=(1,.28,.043)
        add('Amber',a,position+Vector((0,0,1)))
        verts=[];faces=[]
        for i in range(1050):
            t=r.uniform(0,1.05)
            velocity=Vector((r.gauss(.43*j,.63),r.gauss(0,.56),r.uniform(5,11)))
            if not m:velocity*=.60
            p=velocity*t-Vector((0,0,4.9*t*t))
            if p.z<0:continue
            d=(velocity-Vector((0,0,9.8*t)))*r.uniform(.004,.035)
            w=Vector((r.uniform(.003,.015),0,0))
            f=len(verts)
            verts.extend([p-w,p+w,p+d])
            faces.append((f,f+1,f+2))
        g=b.data.meshes.new('Ballistic trails')
        g.from_pydata(verts,[],faces)
        add('Fountain',g,position)
        for color in [(1,.19,.008,1),(1,.53,.13,1),(1,.9,.7,1)]:
            mat=b.data.materials.new('Ember')
            mat.use_nodes=True
            node=mat.node_tree.nodes.get('Principled BSDF')
            node.inputs['Emission Color'].default_value=color
            node.inputs['Emission Strength'].default_value=35
            mat.cycles.emission_sampling='NONE'
            g.materials.append(mat)
        for face in g.polygons:face.material_index=r.randrange(3)
for name,p,target,lens in [('Encore',(-4.9,-11.85,3.75),(.2,3.3,3.14),26),('Salute',(0,-16.65,6.72),(0,2,3.87),30)]:
    a=b.data.cameras.new(name)
    a.lens=lens
    cam=add(name,a,p)
    cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler()
    s.camera=cam
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=str(base/'Encore.blend'),compress=True)
b.ops.file.make_paths_relative()
b.ops.wm.save_as_mainfile(filepath=str(base/'Encore.blend'),compress=True)
