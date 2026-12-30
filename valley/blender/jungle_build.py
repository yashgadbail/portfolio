# Puts a dinosaur together: skin with its pictures, bones, weights (and the T-rex's mouth), and saves it for the page.
# blender -b --factory-startup -P jungle_build.py -- name out.glb pixels      TEST='bone:x,y,z;…' takes pictures of a pose instead (degrees about the model's axes)
import bpy, sys, os, mathutils, numpy as np
name, dst, px = sys.argv[sys.argv.index('--') + 1:][:3]; D = 'E:/portfolio/valley/source/jungle/'; test = os.environ.get('TEST'); px = int(px)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; z = np.load(D + name + '_rig.npz'); names, parents = [str(n) for n in z['names']], [str(n) for n in z['parents']]
def mesh(nm, V, F, U=None, C=None, W=None, mat=None):
    me = bpy.data.meshes.new(nm); me.from_pydata(V.tolist(), [], F.tolist()); o = bpy.data.objects.new(nm, me); S.collection.objects.link(o)
    if U is not None: me.uv_layers.new(name='UVMap').data.foreach_set('uv', U.ravel())
    if C is not None: a = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[C, np.ones(len(C))].ravel().astype('f'))
    me.materials.append(mat); me.shade_smooth()
    for k, n in enumerate(names):
        g = o.vertex_groups.new(name=n); w = W[:, k]
        for i in np.where(w > .004)[0]: g.add([int(i)], float(w[i]), 'REPLACE')
    return o
def pic(f, cs, size): i = bpy.data.images.load(D + f); i.colorspace_settings.name = cs; i.scale(size, int(round(size * i.size[1] / i.size[0]))) if i.size[0] > size else None; return i
m = bpy.data.materials.new('photo_' + name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
def tx(im): t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; return t
nt.links.new(tx(pic(name + '_c3.png', 'sRGB', 2048 if name == 'rex' else 1024)).outputs[0], b.inputs['Base Color']); nm_ = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tx(pic(name + '_n3.png', 'Non-Color', px)).outputs[0], nm_.inputs['Color']); nt.links.new(nm_.outputs[0], b.inputs['Normal'])
sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(tx(pic(name + '_r3.png', 'Non-Color', 512)).outputs[0], sep.inputs[0]); nt.links.new(sep.outputs[1], b.inputs['Roughness'])
objs = [mesh(name, z['V'], z['F'], np.load(D + name + '_uv.npz')['U'], None, z['W'], m)]
if name == 'rex':
    q = np.load(D + 'rex_mouth.npz'); mm = bpy.data.materials.new('mouth'); mm.use_nodes = True; objs.append(mesh('mouth', q['V'], q['F'], None, q['C'], q['W'], mm))
arm = bpy.data.armatures.new(name + '_bones'); ao = bpy.data.objects.new(name + '_bones', arm); S.collection.objects.link(ao); bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
for n, p, h, t in zip(names, parents, z['H'], z['T']):
    e = arm.edit_bones.new(n); e.head, e.tail = h, t
    if p: e.parent = arm.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT')
for o in objs: o.parent = ao; o.modifiers.new('arm', 'ARMATURE').object = ao
if test is not None:
    S.render.engine = 'BLENDER_WORKBENCH'; s = S.display.shading; s.light = 'STUDIO'; s.color_type = 'TEXTURE'; s.show_cavity = True; S.render.resolution_x = 1000; S.render.resolution_y = 620; S.view_settings.view_transform = 'Standard'; S.world = bpy.data.worlds.new('w'); s.background_type = 'VIEWPORT'; s.background_color = (.25, .3, .35); s.show_backface_culling = False
    if os.environ.get('CLAY'): s.color_type = 'VERTEX' 
    for it in [t for t in test.split(';') if t]:
        n, r = it.split(':'); r = [np.radians(float(x)) for x in r.split(',')]; pb = ao.pose.bones[n]; bpy.context.view_layer.update(); R = mathutils.Euler(r, 'XYZ').to_matrix(); L = pb.bone.matrix_local.to_3x3(); pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = (L.inverted() @ R @ L).to_quaternion()
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(cam); S.camera = cam; cam.data.type = 'ORTHO'; cam.data.clip_end = 200
    for i, v in enumerate(os.environ['VIEWS'].split(' ')): p, d, w = v.split('|'); p = mathutils.Vector(map(float, p.split(','))); d = mathutils.Vector(map(float, d.split(','))).normalized(); cam.data.ortho_scale = float(w); cam.location = p + d * 40; cam.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); S.render.filepath = f'{D}t_{name}{i}.png'; bpy.ops.render.render(write_still=True)
else:
    for x in S.objects: x.select_set(x in objs or x is ao)
    bpy.ops.export_scene.gltf(filepath=dst, use_selection=True, export_yup=True, export_animations=False, export_skins=True, export_vertex_color='ACTIVE', export_tangents=False, export_image_format='WEBP', export_image_quality=82, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=13)
    print('SAVED', dst, round(os.path.getsize(dst) / 1e6, 2), 'MB')
