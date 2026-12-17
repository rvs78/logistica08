# Diagnosi: importa un GLB i renderitza el cap de davant i de darrere (Workbench) per revisar cara i cabells.
# Ús: blender --background --python tools/blender/render_head.py -- <model.glb> <sortida_prefix>
import bpy, sys, math
from mathutils import Vector
glb, out = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
zmax = max((o.matrix_world @ Vector(c)).z for o in meshes for c in o.bound_box)
zmin = min((o.matrix_world @ Vector(c)).z for o in meshes for c in o.bound_box)
hz = zmax - (zmax - zmin) * .075
sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.color_type = 'TEXTURE'; sc.display.shading.light = 'STUDIO'
sc.render.resolution_x = sc.render.resolution_y = 512
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 85
for name, y in (('front', -1.2), ('back', 1.2)):
  cam.location = (0, y, hz); d = Vector((0, 0, hz)) - cam.location; cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
  sc.render.filepath = f'{out}_{name}.png'; bpy.ops.render.render(write_still=True)
print('MESHES', [(o.name, len(o.data.polygons), [m.name for m in o.data.materials]) for o in meshes])
