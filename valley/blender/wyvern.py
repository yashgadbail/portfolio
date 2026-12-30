# The wyvern (Grab3D, CC0), already thinned, unfolded and weighted by wyvern_pose.py: gives it bones in its gliding pose and saves it for the page.
# blender -b -P wyvern.py -- <thin.blend> <fly.npz> <out.glb>
import bpy, sys, os
import numpy as np
blend, npz, dst = sys.argv[sys.argv.index('--') + 1:][:3]
bpy.ops.wm.open_mainfile(filepath=blend)
S = bpy.context.scene
o = [q for q in S.objects if q.type == 'MESH'][0]
D = np.load(npz)
Q, H, T, Y, names, parents = D['Q'], D['H'], D['T'], D['Y'], D['names'], D['parents']
c = H[list(names).index('chest')]                                  # it hangs from its chest, so it turns about it
Q, H, T = Q - c, H - c, T - c
o.data.vertices.foreach_set('co', Q.ravel())
o.data.update()
o.data.shade_smooth()
for i in bpy.data.images:
    if i.size[0] > 2048:
        i.scale(2048, 2048)
arm = bpy.data.armatures.new('wyvern')
ao = bpy.data.objects.new('wyvern', arm)
S.collection.objects.link(ao)
bpy.context.view_layer.objects.active = ao
bpy.ops.object.mode_set(mode='EDIT')
for n, p, h, t in zip(names, parents, H, T):
    b = arm.edit_bones.new(str(n))
    b.head, b.tail = h, t
    if p:
        b.parent = arm.edit_bones[str(p)]
bpy.ops.object.mode_set(mode='OBJECT')
for k, n in enumerate(names):
    g = o.vertex_groups.new(name=str(n))
    for i in np.where(Y[:, k] > 0.004)[0]:
        g.add([int(i)], float(Y[i, k]), 'REPLACE')
o.parent = ao
o.modifiers.new('arm', 'ARMATURE').object = ao
o.name = 'wyvern_skin'
o.data.materials[0].name = 'wyvern'
for x in bpy.context.selected_objects:
    x.select_set(False)
o.select_set(True)
ao.select_set(True)
bpy.ops.export_scene.gltf(filepath=dst, use_selection=True, export_yup=True, export_animations=False, export_skins=True, export_image_format='WEBP', export_image_quality=86, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
                          export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=13)
print('SAVED', len(names), 'bones', round(os.path.getsize(dst) / 1e6, 2), 'MB')
