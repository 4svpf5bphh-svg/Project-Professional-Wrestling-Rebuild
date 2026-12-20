"""PPW backstage department. Shared scenic construction, metre units."""
import bpy as b, random, math
from mathutils import Vector
from pathlib import Path
b.ops.wm.read_factory_settings(use_empty=True)
base=Path(__file__).resolve().parent
art=base.parent/'preview/public/media'
font=b.data.fonts.load(str(base/'Anton.ttf'))
def mat(name,color,rough=.48,metal=0,glow=0,grain=0):
    m=b.data.materials.new(name)
    m.use_nodes=True
    t=m.node_tree
    n=t.nodes.get('Principled BSDF')
    n.inputs['Base Color'].default_value=(*color,1)
    n.inputs['Metallic'].default_value=metal
    n.inputs['Roughness'].default_value=rough
    if glow:
        n.inputs['Emission Color'].default_value=(*color,1)
        n.inputs['Emission Strength'].default_value=glow
    if grain:
        tex=t.nodes.new('ShaderNodeTexNoise')
        tex.inputs['Scale'].default_value=grain
        tex.inputs['Detail'].default_value=4
        bump=t.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.28
        bump.inputs['Distance'].default_value=.015
        t.links.new(tex.outputs['Fac'],bump.inputs['Height'])
        t.links.new(bump.outputs[0],n.inputs['Normal'])
    return m
oak=mat('Walnut',(.21,.075,.028),.36,grain=36)
ash=mat('Smoked oak',(.055,.025,.013),.46,grain=54)
wall=mat('Acoustic slate',(.045,.053,.069),grain=100)
steel=mat('Steel',(.22,.245,.29),.29,.88)
gold=mat('Champagne',(.81,.42,.1),.23,.84)
white=mat('Ivory',(.76,.74,.65))
black=mat('Black anodised',(.009,.01,.014),.29,.35)
leather=mat('Hide',(.018,.015,.019),.42,grain=72)
floor=mat('Polished stone',(.047,.049,.059),.24,.2,grain=125)
warm=mat('Cove',(1,.49,.15),glow=6)
strip=mat('Tube',(.8,.91,1),glow=8)
blue=mat('Live',(.035,.24,1),glow=5)
red=mat('Tally',(1,.018,.007),glow=4)
def finish(o,m,edge=0):
    o.data.materials.append(m)
    if edge:
        mod=o.modifiers.new('Soft edges','BEVEL')
        mod.width=edge
        mod.segments=3
        mod.harden_normals=True
    return o
def box(m,x,y,z,w,d,h,edge=.01):
    b.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
    o=b.context.object
    for v in o.data.vertices:
        v.co.x*=w;v.co.y*=d;v.co.z*=h
    return finish(o,m,min(edge,min(w,d,h)*.42))
def rod(m,x,y,z,r,h):
    b.ops.mesh.primitive_cylinder_add(vertices=28,radius=r,depth=h,location=(x,y,z))
    return finish(b.context.object,m,.006)
def text(label,x,y,z,size,m=white):
    b.ops.object.text_add(location=(x,y,z),rotation=(math.pi/2,0,0))
    o=b.context.object
    o.data.body=label
    o.data.align_x='CENTER'
    o.data.align_y='CENTER'
    o.data.font=font
    o.data.size=size
    o.data.extrude=.008
    o.data.bevel_depth=.001
    finish(o,m)
def aim(o,q):o.rotation_euler=(Vector(q)-o.location).to_track_quat('-Z','Y').to_euler()
def soft(p,q,c,power,w):
    b.ops.object.light_add(type='AREA',location=p)
    o=b.context.object
    o.data.energy=power;o.data.color=c;o.data.shape='DISK';o.data.size=w
    aim(o,q)
def image(n):
    m=mat(n,(0,0,0),glow=.92)
    t=m.node_tree
    tex=t.nodes.new('ShaderNodeTexImage')
    tex.image=b.data.images.load(str(art/(n+'-s.webp')))
    t.links.new(tex.outputs[0],t.nodes.get('Principled BSDF').inputs['Emission Color'])
    return m
feed=[image(n) for n in ['Main','House','Grid','Floor','Walkout','Hard']]
def screen(x,y,z,w,n):
    box(black,x,y,z,w+.047,.074,w*.5625+.05)
    b.ops.mesh.primitive_plane_add(size=1,location=(x,y-.04,z),rotation=(math.pi/2,0,0))
    o=b.context.object;o.scale=(w,w*.5625,1);finish(o,feed[n%6])
    box(red,x+w*.44,y-.043,z-w*.281-.012,.028,.01,.006)
def chair(x,y):
    for i in range(5):
        a=i*math.pi*.4
        box(steel,x+.14*math.sin(a),y+.14*math.cos(a),.083,.045,.29,.036).rotation_euler.z=-a
        rod(black,x+.27*math.sin(a),y+.27*math.cos(a),.04,.04,.07)
    rod(steel,x,y,.26,.037,.38)
    box(leather,x,y,.48,.61,.53,.12,.058)
    for j in range(6):
        box(leather,x,y+.23,.55+j*.111,.55,.145,.14,.06)
    for sign in [-1,1]:
        box(steel,x+sign*.29,y,.56,.024,.044,.26)
        box(black,x+sign*.29,y,.69,.062,.34,.04)
def belt(x,y,z):
    for side in [-1,1]:rod(gold,x+.32*side,y,z-.17,.018,.27)
    box(leather,x,y,z,1.2,.055,.24,.055)
    for i in [-1,0,1]:
        rod(gold,x+i*.34,y-.05,z,.19 if not i else .098,.045).rotation_euler.x=math.pi/2
        rod(black,x+i*.34,y-.08,z,.16 if not i else .071,.015).rotation_euler.x=math.pi/2
    text('PPW',x,y-.1,z,.13,gold)
def mic(x,y):
    rod(black,x,y,.91,.089,.026)
    rod(steel,x,y,1.03,.012,.23)
    rod(black,x,y,1.17,.031,.16).rotation_euler.x=.69
    box(white,x,y,1.12,.085,.065,.066)
    text('PPW',x,y-.035,1.12,.035,black)
def cabinet(x,n):
    box(ash,x,3.48,1.56,1.71,.51,3.12)
    for j in range(4):
        z=.68+.61*j
        box(oak,x,3.11,z,1.66,.42,.042)
        box(warm,x,3.075,z-.029,1.52,.036,.015)
        if n and j==2:belt(x,3.05,z+.26)
        else:
            for k in range(8):
                box(r.choice([wall,black,ash,white]),x-.68+k*.065,3.12,z+.17,.057,.2,.3+r.random()*.06)
            if n:
                rod(gold,x+.42,3.11,z+.17,.044,.32)
                rod(black,x+.42,3.11,z+.054,.13,.093)
                b.ops.mesh.primitive_uv_sphere_add(segments=18,ring_count=10,radius=.125,location=(x+.42,3.11,z+.36))
                finish(b.context.object,gold)
def desk(lvl):
    box(oak if lvl else wall,0,.7,.83,3.86 if lvl else 2.5,1.15,.12,.034)
    for x in [-1,1]:box(ash if lvl else steel,x*(1.48 if lvl else 1),.72,.39,.38,.99,.77)
    if lvl:
        box(ash,0,.41,.4,3.18,.13,.74)
        for i in range(-19,20):box(oak,.081*i,.33,.4,.049,.08,.72)
        box(warm,0,.29,.69,3.16,.02,.011)
    chair(0,1.68)
    for i in range(1+int(lvl>1)):
        x=-.69+i*.81
        rod(steel,x,.72,1.03,.03,.28)
        box(black,x,.72,.91,.36,.21,.03)
        screen(x,.72,1.22,.74,i+1)
    for j in range(3):box(white,.57,.53,.901+j*.009,.32,.39,.008).rotation_euler.z=j*.1
    rod(white,.92,.58,.96,.052,.132)
    if lvl:
        rod(gold,1.35,.65,1.21,.016,.62)
        rod(black,1.35,.65,.92,.16,.044)
        rod(warm,1.35,.65,1.5,.18,.19)
        soft((1.35,.65,1.36),(1.35,.61,.9),(1,.48,.14),26,.21)
def setpiece(name,idx):
    global r
    r=random.Random(18)
    s=b.context.scene if idx==0 else b.data.scenes.new(name)
    b.context.window.scene=s;s.name=name
    s.render.engine='CYCLES';s.cycles.samples=24;s.cycles.use_denoising=False
    s.cycles.max_bounces=4;s.cycles.diffuse_bounces=2;s.cycles.glossy_bounces=2
    s.cycles.sample_clamp_indirect=3;s.cycles.use_adaptive_sampling=False
    s.world=b.data.worlds.new('Stage');s.world.color=(.019,.021,.03)
    s.render.resolution_x=1440;s.render.resolution_y=810
    b.ops.object.camera_add(location=(1.98,-4.45,1.66))
    s.camera=b.context.object;s.camera.name=name;s.camera.data.lens=31
    aim(s.camera,(0,1.82,1.45))
    premium=idx in [2,3,4,5,6]
    for x in range(-5,6):
        box(floor,x,0,-.067,.995,12,.13)
        box(wall,x,3.91,1.83,.988,.18,3.66)
        box(warm if premium else strip,x,3.73,3.22,.982,.045,.037)
    box(black,0,0,3.58,10,12,.24)
    for j in [-1,1]:
        box(wall,j*4.6,0,1.73,.18,12,3.5)
        for k in range(-2,4):
            box(black,j*4.45,k,1.66,.14,.094,3.33)
            box(blue if not premium else warm,j*4.36,k,1.66,.034,.032,2.84)
        box(strip,j*1.94,.15,3.445,.064,6,.02)
        for k in range(-3,5):
            rod(black,k*.98,j*2,3.32,.105,.24)
            rod(strip,k*.98,j*2,3.19,.079,.019)
    soft((.6,-.2,3.16),(0,.9,.7),(1,.79,.6) if premium else (.67,.81,1),275,2.7)
    soft((-3,1.6,2.9),(-.5,3.6,1.4),(1,.51,.2) if premium else (.14,.34,1),184,1.4)
    soft((3.6,.35,2.4),(1,2,1),(.27,.46,1),218,1.6)
    soft((0,2.86,3.25),(0,3.73,1.83),(1,.55,.25) if premium else (.76,.85,1),125,1.68)
    if idx<=3:
        if idx:
            for i in range(-44,45):
                box(ash if idx==1 else oak,i*.101,3.74,1.58,.073,.11,3.13)
            for j in [-1,1]:cabinet(j*2.77,idx>=2)
            box(black,0,3.6,1.91,3.52,.086,1.64)
            text(['','CROWN','CROWN','RIGHT HAND'][idx],0,3.53,2.1,.64,gold if idx>1 else white)
            text('W R E S T L I N G' if idx<3 else 'P P W    /    S T R A T E G Y',0,3.51,1.66,.155)
            if idx>=2:
                for x in [-1.78,1.78]:box(warm,x,3.56,1.92,.018,.05,1.65)
                if idx==2:belt(0,3.31,.94)
                box(ash,0,3.44,.33,3.61,.62,.65)
        else:
            text('CROWN  /  LOCAL',0,3.72,2.06,.38)
            for j in range(3):
                for k in range(2+j%2):box(oak,-3+j*.66,3,.25+k*.51,.64,.64,.5)
            box(white,2.38,3.74,1.85,1.66,.06,1.22)
        desk(min(2,idx))
    if idx==3:
        screen(-1.08,3.26,1.02,1.34,3)
        screen(1.08,3.26,1.02,1.34,4)
        s.camera.location=(-2.05,-3.3,1.55)
        aim(s.camera,(0,1.71,1.39))
    if idx==4:
        for i in range(-4,5):
            x=i*.91
            box(ash,x,3.69,1.47,.89,.2,2.94)
            box(oak,x+.44,3.28,1.47,.055,.74,2.94)
            for z in [.49,2.28,2.88]:box(oak,x,3.28,z,.87,.74,.071)
            text(str(15+i),x,3.54,2.57,.29,gold)
            box(warm,x,3.06,2.22,.74,.05,.018)
            box(leather,x,3.11,.59,.8,.54,.14,.065)
            if i%2 and i!=1:box(white,x,3.08,.68,.37,.32,.086,.033)
            rod(steel,x,3.45,1.94,.028,.18)
        for j in range(4):box(oak,0,.38+.145*j,.54,4.36,.135,.08)
        for j in [-1,1]:box(black,j*1.81,.6,.26,.16,.52,.52)
        belt(.16,2.92,.937)
    if idx in (5,6):
        for j in range(6):
            for k in range(-5,6):
                text('CROWN' if (j+k)%2 else 'PPW',.84*k,3.71,.61+j*.44,.213,white if k%2 else gold)
        if idx==5:
            box(black,0,1.58,.44,5.15,1,.88)
            text('C R O W N    /    M E D I A',0,1.05,.48,.237,gold)
            for j in [-1.52,0,1.52]:chair(j,2.55);mic(j,1.48);rod(steel,j+.28,1.73,.99,.036,.22)
        else:
            screen(-.61,3.65,1.86,2.86,0)
            for j in [-1,1]:
                rod(black,2.5*j,.35,1,.032,2)
                box(strip,2.5*j,.35,2.34,.59,.14,.81).rotation_euler.z=j*.45
                rod(black,2.5*j,.35,.042,.34,.062)
            mic(1,.85);rod(steel,1,.85,.45,.011,.9)
    if idx==7:
        for j in [-1,1]:
            for i in range(12):rod(leather,j*(1.13+i*.25),3.34,1.68,.161,3.34)
            box(red,1.01*j,3.31,1.42,.034,.04,2.7)
        box(black,0,3.54,1.45,1.98,.07,2.9)
        text('ON AIR',0,3.43,2.85,.31,red)
        for i in range(3):
            for j in range(2):screen(-3.53+1.03*i,1.89,1.49+j*.63,.96,i+j*3)
        box(black,-2.42,1.88,.94,3.5,1,.13)
        for x in [-3.8,-1.06]:box(steel,x,1.88,.48,.11,.75,.96)
        for i in range(29):
            for j in range(5):box(r.choice([blue,white,red,black]),-3.69+i*.092,1.43+j*.066,1.028,.074,.05,.032)
        for i in range(2):chair(-3+i*1.3,.72)
        for i in range(3):
            z=.38+i*.77
            box(black,2.36,2.2,z,1.67,.85,.75)
            for h in [-.33,.33]:box(steel,2.36,1.755,z+h,1.68,.026,.041)
            text('PPW   /   ROAD  0'+str(i+1),2.36,1.743,z,.13)
        soft((.3,2.86,.35),(0,.4,1),(1,.013,.004),190,.42)
for i,n in enumerate(['Local','National','Global','Office','Lockers','Press','Interview','Gorilla']):setpiece(n,i)
b.ops.file.pack_all()
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=str(base/'Backstage.blend'),compress=True)
