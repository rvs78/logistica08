# Ambulància SVB del SEM (furgó tipus «box») modelada per script i exportada a GLB.
# Patró Battenberg verd fluorescent (nova imatge de les ambulàncies del SEM, 2026). Llums blaves amb nom light_l / light_r.
# Ús: blender --background --python tools/blender/build_ambulance.py -- <carpeta de sortida>
import bpy, bmesh, os, sys, math
OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else os.path.join(os.getcwd(), 'assets', 'models')
bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(name, rgb, rough=.5, metal=0., emit=None, alpha=1.):
  m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
  b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
  if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 2.0
  return m
WHITE = mat('carroceria', (.93, .94, .92), .35); GREEN = mat('battenberg_verd', (.2, .8, .0), .45, emit=(.06, .22, 0))
YEL = mat('battenberg_groc', (.96, .9, .05), .45); GLASS = mat('vidre', (.04, .06, .09), .05, .3); BLACK = mat('negre', (.03, .03, .03), .8)
TIRE = mat('pneumatic', (.02, .02, .02), .9); RIM = mat('llanta', (.6, .62, .65), .3, .8); BLUE = mat('llum_blava', (.05, .3, 1.), .2, emit=(.05, .35, 1.))
RED = mat('pilot', (.8, .02, .02), .3, emit=(.4, 0, 0)); AMBER = mat('intermitent', (1, .55, 0), .3)

def box(name, size, loc, m, bevel=.04):
  bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.object; o.name = name; o.scale = size
  bpy.ops.object.transform_apply(scale=True)
  if bevel:
    md = o.modifiers.new('bevel', 'BEVEL'); md.width = bevel; md.segments = 3; md.limit_method = 'ANGLE'
  o.data.materials.append(m); return o

# Eixos: X lateral, Y llargada (+Y = davant), Z amunt. Mides en metres (≈ furgó de 6 m).
body = box('caixa', (2.15, 3.9, 2.45), (0, -0.8, 1.62), WHITE, .08)
cab = box('cabina', (2.05, 1.7, 1.6), (0, 1.95, 1.2), WHITE, .1)
# Morro inclinat: abaixa els vèrtexs de davant i amunt de la cabina.
bm = bmesh.new(); bm.from_mesh(cab.data)
for v in bm.verts:
  if v.co.y > 0.5 and v.co.z > 1.4: v.co.y -= 0.55
  if v.co.y > 0.5 and v.co.z < 1.0: v.co.y += 0.05
bm.to_mesh(cab.data); bm.free()
hood = box('capo', (1.95, 0.7, 0.55), (0, 2.85, 0.75), WHITE, .12)
box('parabrisa', (1.8, .05, .75), (0, 2.42, 1.6), GLASS, 0).rotation_euler = (math.radians(-28), 0, 0)
for sx in (-1, 1):
  box(f'finestra_{sx}', (.03, .9, .55), (sx * 1.03, 1.85, 1.55), GLASS, 0)
  box(f'retrovisor_{sx}', (.25, .08, .22), (sx * 1.2, 2.35, 1.55), BLACK, .02)
  # Battenberg: dues files de quadres verd fluorescent / groc al llarg dels laterals.
  for k in range(7):
    for row, z in enumerate((1.05, 1.5)):
      m = GREEN if (k + row) % 2 == 0 else YEL
      box(f'bb_{sx}_{k}_{row}', (.02, .52, .44), (sx * 1.085, -2.42 + k * .53, z), m, 0)
  box(f'banda_{sx}', (.02, 5.2, .08), (sx * 1.085, 0.05, .78), GREEN, 0)
for sx in (-1, 1):   # pilots i intermitents
  box(f'pilot_{sx}', (.15, .04, .45), (sx * .92, -2.76, 1.2), RED, .01)
  box(f'far_{sx}', (.4, .05, .18), (sx * .7, 3.21, .9), mat(f'far{sx}', (1, 1, .9), .1, emit=(1, 1, .85)), .02)
# Creu de la vida al darrere i a sostre (verd).
box('creu_h', (.9, .03, .25), (0, -2.77, 2.2), GREEN, 0); box('creu_v', (.25, .03, .9), (0, -2.77, 2.2), GREEN, 0)
box('sostre_creu_h', (1.2, .35, .02), (0, -1, 2.86), GREEN, 0); box('sostre_creu_v', (.35, 1.2, .02), (0, -1, 2.86), GREEN, 0)
# Pont de llums blaves (animades al joc).
box('pont', (1.7, .3, .12), (0, 2.25, 2.06), BLACK, .03)
box('light_l', (.7, .26, .14), (-.45, 2.25, 2.16), BLUE, .03); box('light_r', (.7, .26, .14), (.45, 2.25, 2.16), BLUE, .03)
# Rodes
for x in (-.98, .98):
  for y in (-1.95, 2.15):
    bpy.ops.mesh.primitive_cylinder_add(radius=.42, depth=.3, location=(x, y, .42), rotation=(0, math.radians(90), 0)); t = bpy.context.object; t.data.materials.append(TIRE)
    bpy.ops.mesh.primitive_cylinder_add(radius=.24, depth=.32, location=(x, y, .42), rotation=(0, math.radians(90), 0)); r = bpy.context.object; r.data.materials.append(RIM)
box('paraxocs', (2.1, .25, .3), (0, 3.25, .55), BLACK, .05); box('paraxocs_d', (2.1, .2, .25), (0, -2.8, .55), BLACK, .05)
# Text lateral «SEM» (corba de text convertida a malla).
for sx in (-1, 1):
  bpy.ops.object.text_add(location=(sx * 1.1, -0.6, 2.25), rotation=(math.radians(90), 0, math.radians(90 * sx)))
  tx = bpy.context.object; tx.data.body = 'SEM · 112'; tx.data.size = .32; tx.data.align_x = 'CENTER'; tx.data.extrude = .005
  tx.data.materials.append(mat('text', (.05, .25, .1), .5)); bpy.ops.object.convert(target='MESH')
# Aplica modificadors, uneix per material i exporta (+Y del furgó → +Z de three.js després de l'export Y-up).
for o in bpy.data.objects:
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
