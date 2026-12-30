# barrel and covered car (Poly Haven, CC0) out of the common pack. blender -b --factory-startup -P scrap_bits.py -- scrapbits.glb out.glb
import bpy, sys, os
a, b = sys.argv[sys.argv.index('--') + 1:][:2]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=a); bpy.ops.object.select_all(action='DESELECT'); keep = []
for o in list(bpy.context.scene.objects):
    if o.name.startswith(('barrel_', 'car_')) or (o.parent and o.parent.name.startswith(('barrel_', 'car_'))): keep.append(o); o.select_set(True)
for m in {m for o in keep if o.type == 'MESH' for m in o.data.materials}:
    for n in m.node_tree.nodes:
        if n.type == 'TEX_IMAGE' and n.image and n.image.size[0] > 512: n.image.scale(512, 512)
bpy.context.view_layer.objects.active = keep[0]; bpy.ops.export_scene.gltf(filepath=b, use_selection=True, export_yup=True, export_image_format='WEBP', export_image_quality=78, export_animations=False, export_skins=False, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=13); print('PACK', os.path.getsize(b), [o.name for o in keep])
