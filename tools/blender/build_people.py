# Genera els personatges del joc amb MPFB (MakeHuman per a Blender, recursos CC0) i els exporta a GLB:
# avatar TES noia / TES noi amb l'uniforme del SEM, víctimes variades i un bomber. Animacions: walk, idle.
# Ús: blender --background --python tools/blender/build_people.py -- <carpeta de sortida>
import bpy, os, sys, math
from mathutils import Vector
from bl_ext.user_default.mpfb.services.humanservice import HumanService as H
from bl_ext.user_default.mpfb.services.targetservice import TargetService as T
from bl_ext.user_default.mpfb.services.locationservice import LocationService as L

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else os.path.join(os.getcwd(), 'assets', 'models')
os.makedirs(OUT, exist_ok=True)
D = L.get_user_data()
p = lambda *a: os.path.join(D, *a)

# Uniforme del SEM (mateixos colors que UNIFORM a data/scenario.js; pendent de validar).
U = dict(jacket=(0.84, 0.94, 0.0), shoulders=(0.11, 0.42, 0.23), reflect=(0.85, 0.88, 0.9), trousers=(0.14, 0.2, 0.25), boots=(0.06, 0.06, 0.06))
FIRE = dict(jacket=(0.08, 0.1, 0.16), shoulders=(0.08, 0.1, 0.16), reflect=(0.9, 0.85, 0.2), trousers=(0.08, 0.1, 0.16), boots=(0.05, 0.05, 0.05))

PEOPLE = {
  # nom: (gènere 0 dona/1 home, edat 0..1, pes, múscul, pell, proxy, roba, cabells, uniforme)
  'tes_f': (0.0, 0.45, 0.5, 0.55, 'young_caucasian_female', 'female1605', ['male_casualsuit03', 'shoes03'], 'ponytail01', U),
  'tes_m': (1.0, 0.45, 0.5, 0.6, 'young_caucasian_male', 'male1591', ['male_casualsuit03', 'shoes03'], 'short02', U),
  'v_f': (0.0, 0.5, 0.55, 0.5, 'middleage_caucasian_female', 'female1605', ['female_casualsuit01', 'shoes03'], 'bob01', None),
  'v_f_old': (0.0, 0.9, 0.6, 0.35, 'old_caucasian_female', 'female1605', ['female_elegantsuit01', 'shoes04'], 'bob02', None),
  'v_f_young': (0.0, 0.25, 0.45, 0.5, 'young_african_female', 'female1605', ['female_casualsuit02', 'shoes03'], 'long01', None),
  'v_m': (1.0, 0.5, 0.55, 0.5, 'middleage_caucasian_male', 'male1591', ['male_casualsuit02', 'shoes01'], 'short01', None),
  'v_m_old': (1.0, 0.9, 0.6, 0.35, 'old_caucasian_male', 'male1591', ['male_casualsuit04', 'shoes01'], 'short03', None),
  'v_m_young': (1.0, 0.3, 0.45, 0.55, 'young_asian_male', 'male1591', ['male_casualsuit06', 'shoes05'], 'short04', None),
  'bomber': (1.0, 0.5, 0.5, 0.7, 'young_caucasian_male2', 'male1591', ['male_casualsuit03', 'shoes03'], 'short01', FIRE),
}

def shrink_images(px=512):
  for im in bpy.data.images:
    n = im.name.lower(); size = 128 if ('eye' in n) else 256 if ('shoes' in n or 'brow' in n) else px
    if im.size[0] > size: im.scale(size, size)

def uniform_colors(obj, height, C):
  """Pinta l'uniforme amb colors de vèrtex segons l'alçada relativa (jaqueta, bandes reflectants, pantaló, botes)."""
  me = obj.data
  attr = me.color_attributes.get('uniform') or me.color_attributes.new('uniform', 'FLOAT_COLOR', 'POINT')
  mw = obj.matrix_world
  z0, z1 = height
  for v in me.vertices:
    w = mw @ v.co; h = (w.z - z0) / (z1 - z0)
    if h < 0.07: c = C['boots']
    elif h < 0.5: c = C['reflect'] if 0.2 < h < 0.235 else C['trousers']
    elif h > 0.79: c = C['shoulders']
    elif 0.565 < h < 0.59 or 0.625 < h < 0.65: c = C['reflect']
    else: c = C['jacket']
    attr.data[v.index].color = (*c, 1.0)
  me.color_attributes.active_color = attr
  mat = bpy.data.materials.new(obj.name + '.uniform'); mat.use_nodes = True
  nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
  ca = nt.nodes.new('ShaderNodeVertexColor'); ca.layer_name = 'uniform'
  nt.links.new(ca.outputs['Color'], bsdf.inputs['Base Color']); bsdf.inputs['Roughness'].default_value = 0.75
  me.materials.clear(); me.materials.append(mat)

def axis_for(arm, bone, probe, want):
  """Troba l'eix local (X/Y/Z, signe) que mou el punt `probe` (cap d'un os) en la direcció `want` (Vector món)."""
  pb = arm.pose.bones[bone]; pb.rotation_mode = 'XYZ'
  best = (0, 'X', 1)
  base = (arm.matrix_world @ arm.pose.bones[probe].tail).copy()
  for ax in 'XYZ':
    pb.rotation_euler = (0, 0, 0); setattr(pb.rotation_euler, ax.lower(), 0.4); bpy.context.view_layer.update()
    d = (arm.matrix_world @ arm.pose.bones[probe].tail) - base
    score = d.dot(want)
    if abs(score) > abs(best[0]): best = (score, ax, 1 if score > 0 else -1)
    pb.rotation_euler = (0, 0, 0)
  bpy.context.view_layer.update()
  return best[1], best[2]

def key(pb, ax, sign, ang, frame):
  pb.rotation_euler = (0, 0, 0); setattr(pb.rotation_euler, ax.lower(), sign * ang)
  pb.keyframe_insert('rotation_euler', frame=frame)

def make_actions(arm):
  fwd, down, out = Vector((0, -1, 0)), Vector((0, 0, -1)), None
  ax = {}
  for side, sx in (('l', 1), ('r', -1)):
    ax['thigh_' + side] = axis_for(arm, 'thigh_' + side, 'foot_' + side, fwd)
    ax['calf_' + side] = axis_for(arm, 'calf_' + side, 'foot_' + side, Vector((0, 1, 0)))
    ax['upperarm_' + side] = axis_for(arm, 'upperarm_' + side, 'hand_' + side, down)   # baixa el braç (de la pose en A/T)
    ax['upperarm_s_' + side] = axis_for(arm, 'upperarm_' + side, 'hand_' + side, fwd)  # balanceig endavant
    ax['lowerarm_' + side] = axis_for(arm, 'lowerarm_' + side, 'hand_' + side, fwd)
  # Quant cal baixar el braç: fins que la mà quedi a l'altura del maluc.
  arm_down = {}
  for side in 'lr':
    a, s = ax['upperarm_' + side]; pb = arm.pose.bones['upperarm_' + side]; best = (9, 0)
    for deg in range(0, 90, 5):
      pb.rotation_euler = (0, 0, 0); setattr(pb.rotation_euler, a.lower(), s * math.radians(deg)); bpy.context.view_layer.update()
      hz = (arm.matrix_world @ arm.pose.bones['hand_' + side].tail).z; tz = (arm.matrix_world @ arm.pose.bones['thigh_' + side].head).z
      err = abs(hz - (tz - 0.05))
      if err < best[0]: best = (err, math.radians(deg))
    pb.rotation_euler = (0, 0, 0); arm_down[side] = best[1]
  bpy.context.view_layer.update()
  arm.animation_data_create()
  def action(name, frames, fn):
    act = bpy.data.actions.new(name); arm.animation_data.action = act
    for f in range(0, frames + 1, 2):
      t = f / frames
      for pb in arm.pose.bones: pb.rotation_mode = 'XYZ'
      fn(t, f)
    act.use_fake_user = True
    tr = arm.animation_data.nla_tracks.new(); tr.name = name; tr.strips.new(name, 0, act)
    arm.animation_data.action = None
  def arms_down(f, swing=0.0):
    for side, sg in (('l', 1), ('r', -1)):
      pb = arm.pose.bones['upperarm_' + side]; a, s = ax['upperarm_' + side]; a2, s2 = ax['upperarm_s_' + side]
      pb.rotation_euler = (0, 0, 0); setattr(pb.rotation_euler, a.lower(), s * arm_down[side])
      if a2 != a: setattr(pb.rotation_euler, a2.lower(), getattr(pb.rotation_euler, a2.lower()) + s2 * swing * sg)
      pb.keyframe_insert('rotation_euler', frame=f)
      la, ls = ax['lowerarm_' + side]; key(arm.pose.bones['lowerarm_' + side], la, ls, 0.25 + max(0, swing * sg) * 0.4, f)
  def walk(t, f):
    ph = t * 2 * math.pi
    for side, sg in (('l', 1), ('r', -1)):
      a, s = ax['thigh_' + side]; key(arm.pose.bones['thigh_' + side], a, s, 0.42 * math.sin(ph) * sg, f)
      a, s = ax['calf_' + side]; key(arm.pose.bones['calf_' + side], a, s, 0.08 + 0.55 * max(0.0, -math.sin(ph) * sg), f)
    arms_down(f, 0.35 * math.sin(ph))
    pv = arm.pose.bones['pelvis']; pv.location = (0, 0, 0.012 * math.cos(2 * ph)); pv.keyframe_insert('location', frame=f)
  def idle(t, f):
    arms_down(f, 0.0)
    for side in 'lr':
      a, s = ax['thigh_' + side]; key(arm.pose.bones['thigh_' + side], a, s, 0.0, f)
    sp = arm.pose.bones['spine_02']; sp.rotation_euler = (0.015 * math.sin(t * 2 * math.pi), 0, 0); sp.keyframe_insert('rotation_euler', frame=f)
  action('walk', 24, walk)
  action('idle', 48, idle)

def build(name, spec):
  gender, age, weight, muscle, skin, proxy, clothes, hair, colors = spec
  bpy.ops.wm.read_factory_settings(use_empty=True)
  macro = T.get_default_macro_info_dict()
  macro.update(gender=gender, age=age, weight=weight, muscle=muscle)
  bm = H.create_human(macro_detail_dict=macro, scale=0.1)
  H.add_builtin_rig(bm, 'game_engine')
  H.add_mhclo_asset(p('proxymeshes', proxy, proxy + '.proxy'), bm, asset_type='Proxymeshes', subdiv_levels=0)
  H.add_mhclo_asset(p('eyes', 'low-poly', 'low-poly.mhclo'), bm, asset_type='Eyes', subdiv_levels=0)
  H.add_mhclo_asset(p('eyebrows', 'eyebrow001', 'eyebrow001.mhclo'), bm, asset_type='Eyebrows', subdiv_levels=0)
  for c in clothes: H.add_mhclo_asset(p('clothes', c, c + '.mhclo'), bm, asset_type='Clothes', subdiv_levels=0)
  H.add_mhclo_asset(p('hair', hair, hair + '.mhclo'), bm, asset_type='Hair', subdiv_levels=0)
  H.set_character_skin(p('skins', skin, skin + '.mhmat'), bm, skin_type='GAMEENGINE')
  zs = [(bm.matrix_world @ v.co).z for v in bm.data.vertices]
  height = (min(zs), max(zs))
  arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
  # Treu la malla base (ja hi ha el proxy) i els objectes auxiliars.
  bpy.data.objects.remove(bm, do_unlink=True)
  if colors:
    for o in bpy.data.objects:
      if o.type == 'MESH' and any(o.name.endswith(c) for c in clothes if not c.startswith('shoes')): uniform_colors(o, height, colors)
  make_actions(arm)
  shrink_images(512)
  bpy.ops.object.select_all(action='SELECT')
  path = os.path.join(OUT, name + '.glb')
  bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_animations=True, export_animation_mode='NLA_TRACKS',
                            export_skins=True, export_image_format='WEBP', export_image_quality=72, export_apply=False, export_yup=True)
  print('GLB', name, os.path.getsize(path))

only = [a for a in sys.argv[sys.argv.index('--') + 2:]] if '--' in sys.argv else []
for n, spec in PEOPLE.items():
  if only and n not in only: continue
  build(n, spec)
