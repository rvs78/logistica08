# Ambulància SVB del SEM (furgó tipus Sprinter de sostre alt) modelada per script i exportada a GLB.
# Imatge segons la referència del professor (17-12-2026): carrosseria groga, franja baixa de quadres vermells i grocs,
# estrella de la vida blava, «emergències mèdiques» amb quatre quadres vermells, distintiu 112, «AMBULÀNCIA» invertit al
# davant i pont de llums blaves (objectes light_l / light_r, animats al joc).
# Ús: blender --background --python tools/blender/build_ambulance.py -- <carpeta de sortida>
import bpy, bmesh, os, sys, math
OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else os.path.join(os.getcwd(), 'assets', 'models')
bpy.ops.wm.read_factory_settings(use_empty=True)

def srgb(h):
  c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
  return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)
def mat(name, hexc, rough=.45, metal=0., emit=None, es=1.5):
  m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
  b.inputs['Base Color'].default_value = (*srgb(hexc), 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
  if emit: b.inputs['Emission Color'].default_value = (*srgb(emit), 1); b.inputs['Emission Strength'].default_value = es
  return m
YEL = mat('carrosseria_groga', '#e6e10a', .35); RED = mat('quadre_vermell', '#d81e1e', .45); BLUE = mat('estrella_blava', '#1d5fd0', .45)
GLASS = mat('vidre', '#0d131a', .05, .3); BLACK = mat('plastic_negre', '#151515', .7); GREY = mat('gris', '#9aa0a6', .4, .5)
TIRE = mat('pneumatic', '#0a0a0a', .9); RIM = mat('llanta', '#b9bec4', .3, .8); WHITE = mat('blanc', '#f2f2f2', .4)
TXT = mat('text', '#111111', .5); LBLUE = mat('llum_blava', '#2f7bff', .2, emit='#2f7bff', es=2); AMBER = mat('llum_ambar', '#ff8a00', .3, emit='#ff8a00', es=1)
TAIL = mat('pilot', '#c40000', .3, emit='#7a0000', es=1); HEAD = mat('far', '#fffbe8', .1, emit='#fff6d0', es=2)

def box(name, size, loc, m, bevel=.03, seg=2):
  bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.object; o.name = name; o.scale = size
  bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
  if bevel: md = o.modifiers.new('bevel', 'BEVEL'); md.width = bevel; md.segments = seg; md.limit_method = 'ANGLE'
  o.data.materials.append(m); return o
def text(s, loc, rot, size, m, align='CENTER'):
  bpy.ops.object.text_add(location=loc, rotation=rot); t = bpy.context.object; t.data.body = s; t.data.size = size
  t.data.align_x = align; t.data.align_y = 'CENTER'; t.data.extrude = 0; t.data.resolution_u = 3; t.data.materials.append(m); bpy.ops.object.convert(target='MESH'); return t
# Eixos: X lateral, Y llargada (+Y = davant), Z amunt. Furgó de 6 m × 2,05 m × 2,75 m.
L, W, Hh = 5.9, 2.05, 2.75
body = box('carrosseria', (W, 4.6, Hh - .45), (0, -.55, (Hh + .45) / 2 + .05), YEL, .14, 3)
cab = box('cabina', (W - .04, 1.35, 1.25), (0, 2.2, 1.12), YEL, .16, 3)
bm = bmesh.new(); bm.from_mesh(cab.data)          # parabrisa inclinat: retrocedeix la part alta del davant
for v in bm.verts:
  if v.co.y > 0.3 and v.co.z > 0.2: v.co.y -= 0.42
bm.to_mesh(cab.data); bm.free()
hood = box('capo', (W - .12, .75, .55), (0, 2.95, .78), YEL, .18, 3)
box('parabrisa', (1.82, .04, .95), (0, 2.5, 1.72), GLASS, 0).rotation_euler = (math.radians(-34), 0, 0)
box('graella', (1.5, .05, .32), (0, 3.33, .82), BLACK, .03)
for sx in (-1, 1):
  box(f'finestra_{sx}', (.02, 1.0, .6), (sx * (W / 2 + .005), 1.75, 1.75), GLASS, 0)
  box(f'retrovisor_{sx}', (.28, .1, .3), (sx * (W / 2 + .2), 2.35, 1.72), BLACK, .03)
  box(f'far_{sx}', (.45, .05, .2), (sx * .68, 3.33, 1.08), HEAD, .03)
  box(f'pilot_{sx}', (.18, .04, .7), (sx * .9, -2.86, 1.2), TAIL, .02)
  # Faldó negre i franja de quadres vermells / grocs (dues files) a baix de tot el lateral.
  box(f'falda_{sx}', (.04, 5.7, .22), (sx * (W / 2 + .01), .1, .42), BLACK, .02)
  for k in range(19):
    for row in range(2):
      if (k + row) % 2 == 0:
        box(f'quadre_{sx}_{k}_{row}', (.012, .28, .14), (sx * (W / 2 + .012), -2.6 + k * .3, .62 + row * .14), RED, 0)
  # Estrella de la vida, «emergències mèdiques» amb els quatre quadres vermells, distintiu 112 i text de la unitat.
  ry = math.radians(90 * sx)
  for k in range(3):
    b = box(f'estrella_{sx}_{k}', (.012, .16, .62), (sx * (W / 2 + .015), .55, 1.75), BLUE, 0); b.rotation_euler = (math.radians(60 * k), 0, 0)
  text('emergències', (sx * (W / 2 + .02), -1.2, 1.62), (math.radians(90), 0, ry), .2, TXT)
  text('mèdiques', (sx * (W / 2 + .02), -1.2, 1.4), (math.radians(90), 0, ry), .2, TXT)
  for k in range(4): box(f'quadret_{sx}_{k}', (.012, .1, .1), (sx * (W / 2 + .015), -1.62 + k * .14, 1.2), RED, 0)
  bpy.ops.mesh.primitive_cylinder_add(radius=.27, depth=.02, location=(sx * (W / 2 + .015), -2.25, 1.45), rotation=(0, math.radians(90), 0))
  c = bpy.context.object; c.data.materials.append(WHITE)
  text('112', (sx * (W / 2 + .03), -2.25, 1.45), (math.radians(90), 0, ry), .17, TXT)
  text('SUPORT VITAL BÀSIC', (sx * (W / 2 + .02), -.4, 2.45), (math.radians(90), 0, ry), .2, TXT)
  text('0512', (sx * (W / 2 + .02), -2.3, .98), (math.radians(90), 0, ry), .16, TXT)
# Davant: «AMBULÀNCIA» invertit (per llegir-lo pel retrovisor) sobre el parabrisa i estrella.
text('AMBULÀNCIA', (0, 2.12, 2.42), (math.radians(90), 0, math.radians(180)), .2, TXT).scale.x = -1
box('paraxocs', (W, .22, .32), (0, 3.36, .5), BLACK, .06); box('paraxocs_d', (W, .2, .28), (0, -2.9, .5), BLACK, .06)
# Darrere: quadres vermells i grocs a les portes i estrella.
for k in range(7):
  for row in range(3):
    if (k + row) % 2 == 0: box(f'darrere_{k}_{row}', (.26, .012, .16), (-.78 + k * .26, -2.86, .7 + row * .16), RED, 0)
for k in range(3):
  b = box(f'estrella_d_{k}', (.14, .012, .55), (0, -2.865, 1.95), BLUE, 0); b.rotation_euler = (0, math.radians(60 * k), 0)
# Sostre: estrella blava, pont de llums blaves (davant) i llums ambre (darrere).
for k in range(3):
  b = box(f'estrella_s_{k}', (.25, .9, .012), (0, -.6, Hh + .06), BLUE, 0); b.rotation_euler = (0, 0, math.radians(60 * k))
box('pont', (1.9, .32, .12), (0, 1.75, Hh + .08), BLACK, .04)
box('light_l', (.82, .28, .16), (-.48, 1.75, Hh + .19), LBLUE, .04); box('light_r', (.82, .28, .16), (.48, 1.75, Hh + .19), LBLUE, .04)
for sx in (-1, 1): box(f'ambre_{sx}', (.3, .2, .12), (sx * .8, -2.75, Hh + .1), AMBER, .03)
for x in (-.97, .97):   # rodes
  for y in (-1.9, 2.3):
    bpy.ops.mesh.primitive_cylinder_add(radius=.38, depth=.26, location=(x, y, .38), rotation=(0, math.radians(90), 0)); bpy.context.object.data.materials.append(TIRE)
    bpy.ops.mesh.primitive_cylinder_add(radius=.22, depth=.28, location=(x, y, .38), rotation=(0, math.radians(90), 0)); bpy.context.object.data.materials.append(RIM)
# Aplica modificadors, uneix (excepte les llums) i exporta.
for o in list(bpy.data.objects):
  if o.type != 'MESH': continue
  bpy.context.view_layer.objects.active = o
  for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
lights = [o for o in bpy.data.objects if o.name.startswith('light_')]
others = [o for o in bpy.data.objects if o.type == 'MESH' and o not in lights]
bpy.ops.object.select_all(action='DESELECT')
for o in others: o.select_set(True)
bpy.context.view_layer.objects.active = others[0]; bpy.ops.object.join(); others[0].name = 'ambulancia'
bpy.ops.object.select_all(action='SELECT')
path = os.path.join(OUT, 'ambulance.glb')
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=True)
print('GLB ambulance', os.path.getsize(path))
