import bpy as b, json, random, os, math
from mathutils import Vector
random.seed(33)
pilot='PILOT' in os.environ
height=190 if pilot else 500
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=12
s.cycles.use_denoising=False
s.cycles.max_bounces=3
s.world=b.data.worlds.new('Studio')
s.world.color=(.18,.22,.28)
s.render.resolution_x=1170
s.render.resolution_y=height*3
s.render.resolution_percentage=100
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
b.ops.object.camera_add(location=(195,-height/2,650))
s.camera=b.context.object
s.camera.data.type='ORTHO'
s.camera.data.ortho_scale=max(height,390)
s.camera.data.clip_end=1000
b.ops.object.light_add(type='SUN',location=(-200,250,240))
sun=b.context.object
sun.rotation_euler=Vector((.7,-1,-.8)).to_track_quat('-Z','Y').to_euler()
sun.data.energy=5
sun.data.angle=.14
sun.data.color=(1,.83,.62)
def mat(name,color,metal=.15):
    m=b.data.materials.new(name)
    m.use_nodes=True
    n=m.node_tree.nodes
    shader=n.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*color,1)
    shader.inputs['Metallic'].default_value=metal
    noise=n.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value=62
    bump=n.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value=.44
    bump.inputs['Distance'].default_value=.34
    m.node_tree.links.new(noise.outputs[0],bump.inputs['Height'])
    m.node_tree.links.new(bump.outputs[0],shader.inputs['Normal'])
    if not pilot and name=="Slate":
        noise.inputs["Scale"].default_value=5
        noise.inputs["Detail"].default_value=8
        bump.inputs["Distance"].default_value=3
        ramp=n.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].position=.31
        ramp.color_ramp.elements[0].color=(.04,.075,.095,1)
        ramp.color_ramp.elements[1].position=.74
        ramp.color_ramp.elements[1].color=(.43,.43,.35,1)
        m.node_tree.links.new(noise.outputs[0],ramp.inputs[0])
        m.node_tree.links.new(ramp.outputs[0],shader.inputs["Base Color"])
    return m
sea=mat('Midnight enamel',(.012,.042,.067))
gold=mat('Brass',(.83,.48,.16),.52)
land=mat('Slate',(.25,.32,.34))
water=mat('Glacial glass',(.035,.32,.48),.4)
pine=mat('Verdigris',(.043,.11,.09))
def slab(name,path,z,h,m):
    k=len(path)
    mesh=b.data.meshes.new(name)
    mesh.from_pydata([(x,-y,v) for v in (z,z+h) for x,y in path],[],[tuple(range(k,2*k))[::-1],tuple(range(k))]+[((j+1)%k,j,j+k,(j+1)%k+k) for j in range(k)])
    o=b.data.objects.new(name,mesh)
    s.collection.objects.link(o)
    mesh.materials.append(m)
    bevel=o.modifiers.new('Cut edge','BEVEL')
    bevel.width=.48
    bevel.segments=2
    return o
slab('Sea',[(-10,-10),(400,-10),(400,510),(-10,510)],-3,3,sea)
rows=json.load(open('.build/coast.json'))
tiles=[]
for i,r in enumerate(rows,1):
    if pilot and i not in [14,1,6,19,16,11]: continue
    edge=r['edge']
    o=slab(r['id'],edge,0,6,gold)
    tiles.append(o)
    slab('Stone',[(x*.969+r['x']*.031,y*.969+r['y']*.031) for x,y in edge],6,1.3,land)
    for j in range(32):
        x,y=r['x']+random.uniform(-28,28),r['y']+random.choice([-1,1])*random.uniform(17,29)
        if i in (13,15,11):
            b.ops.mesh.primitive_cube_add(size=1,location=(x,-y,8))
            obj=b.context.object
            obj.scale=(3,3,random.uniform(5,23))
            obj.data.materials.append(random.choice([gold,land]))
        elif i in (14,6,19,4,17) or j<10:
            peak=i in (14,6) and j<16
            b.ops.mesh.primitive_cone_add(vertices=5,radius1=8 if peak else 2,depth=random.uniform(10,26) if peak else 6,location=(x,-y,10))
            b.context.object.data.materials.append(land if peak else pine)
    if i==16:
        for x,y in [(131,109),(163,136),(160,112)]:
            b.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,location=(x,-y,7.3))
            b.context.object.scale=(12,6,.6) if pilot else (13,7,1.2)
            b.context.object.data.materials.append(water)
if not pilot:
    curve=b.data.curves.new('Estuary','CURVE')
    curve.dimensions='3D'
    curve.bevel_depth=1.75
    line=curve.splines.new('POLY')
    line.points.add(140)
    for j,p in enumerate(line.points):
        p.co=(153-j+9*math.sin(j*.12),-140-j*1.12-4*math.cos(j*.2),7.5,1)
    river=b.data.objects.new('River',curve)
    s.collection.objects.link(river)
    curve.materials.append(water)
s.render.filepath=os.path.abspath('.build/plate.png')
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('.build/Pilot.blend' if pilot else 'studio/Territory.blend'),compress=True)
b.ops.render.render(write_still=True)
if pilot:
    b.ops.object.select_all(action='DESELECT')
    for o in tiles: o.select_set(True)
    b.ops.export_scene.gltf(filepath=os.path.abspath('.build/test.glb'),use_selection=True,export_materials='NONE',export_yup=False)
