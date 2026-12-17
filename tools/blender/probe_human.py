# Prova: crea un humà amb MPFB i en mostra objectes, ossos i materials (per dissenyar build_people.py).
import bpy, os
from bl_ext.user_default.mpfb.services.humanservice import HumanService as H
from bl_ext.user_default.mpfb.services.targetservice import TargetService as T
from bl_ext.user_default.mpfb.services.locationservice import LocationService as L

D = L.get_user_data()
bpy.ops.wm.read_factory_settings(use_empty=True)
macro = T.get_default_macro_info_dict()
macro['gender'] = 0.0
bm = H.create_human(macro_detail_dict=macro, scale=0.1)
H.add_builtin_rig(bm, 'game_engine')
H.add_mhclo_asset(os.path.join(D, 'proxymeshes', 'female1605', 'female1605.proxy'), bm, asset_type='Proxymeshes', subdiv_levels=0)
H.add_mhclo_asset(os.path.join(D, 'clothes', 'female_sportsuit01', 'female_sportsuit01.mhclo'), bm, asset_type='Clothes', subdiv_levels=0)
H.set_character_skin(os.path.join(D, 'skins', 'young_caucasian_female', 'young_caucasian_female.mhmat'), bm, skin_type='GAMEENGINE')
for o in bpy.data.objects:
    print('OBJ', o.name, o.type, len(o.data.vertices) if o.type == 'MESH' else '', [m.name for m in getattr(o.data, 'materials', [])] if o.type == 'MESH' else '', o.parent.name if o.parent else '')
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
print('BONES', [b.name for b in arm.data.bones])
for m in bpy.data.materials:
    print('MAT', m.name, [n.type for n in m.node_tree.nodes] if m.use_nodes else 'nonodes')
print('DIMS', bm.dimensions[:])
