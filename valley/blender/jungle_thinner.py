import bpy, sys
A = sys.argv[sys.argv.index('--') + 1:]; bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; bpy.ops.import_scene.gltf(filepath=A[0])
for o in [o for o in S.objects if o.type == 'MESH']:
    k = sum(len(p.vertices) - 2 for p in o.data.polygons); want = int(A[2]) if o.name.endswith('_0') else int(A[3])
    if k > want:
        w = o.modifiers.new('w', 'WELD'); w.merge_threshold = 0.0005; d = o.modifiers.new('d', 'DECIMATE'); d.ratio = want / k; d.use_collapse_triangulate = True; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='w'); bpy.ops.object.modifier_apply(modifier='d')
    o.data.shade_smooth(); print('OBJ', o.name, k, sum(len(p.vertices) - 2 for p in o.data.polygons))
bpy.ops.export_scene.gltf(filepath=A[1], export_yup=True, export_image_format='WEBP', export_animations=False, export_skins=False, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=13)
