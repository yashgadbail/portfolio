# The spacesuit: standard materials, our bone names, life size. "Animated Astronaut Character in Space Suit Loop" by LasquetiSpice, CC BY 4.0.
# blender -b -P suit.py -- in.glb texturefolder out.glb
import bpy, sys, os, re
import numpy as np
src, W, dst = sys.argv[sys.argv.index('--') + 1:][:3]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); S = bpy.context.scene
arm = next(o for o in S.objects if o.type == 'ARMATURE'); ms = [o for o in S.objects if o.type == 'MESH' and o.find_armature() is arm]
for o in list(S.objects):
    if o.type == 'MESH' and o not in ms: bpy.data.objects.remove(o)
N = {'Center': 'pelvis', 'Spine_1': 'spine', 'Spine_2': 'chest', 'Spine_3': 'chest2', 'neck': 'neck', 'head': 'head'}
P = {'Clevicle': 'clav', 'Arm': 'arm', 'Elbow': 'fore', 'Wrist': 'hand', 'Thigh': 'thigh', 'Knee': 'shin', 'Ankle': 'foot', 'Toe': 'toe'}
for b in arm.data.bones:
    n = re.sub(r'\.\d+_\d+$', '', b.name)
    if n in N: b.name = N[n]; continue
    m = re.match(r'([LR])_(\w+)$', n)
    if m and m[2] in P: b.name = P[m[2]] + m[1]; continue
    f = re.match(r'([LR])_(thumb|index|middle|ring|pinky)_(\d)$', n)
    if f: b.name = f'{f[2]}_0{f[3]}_{f[1]}'
def mat(k):
    m = bpy.data.materials.new('photo_suit' + str(k)); m.use_nodes = True; t = m.node_tree; bs = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    def im(n, data):
        x = t.nodes.new('ShaderNodeTexImage'); x.image = bpy.data.images.load(f'{W}/{n}{k}.png'); x.image.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return x
    t.links.new(im('base', 0).outputs[0], bs.inputs['Base Color']); nm = t.nodes.new('ShaderNodeNormalMap'); t.links.new(im('nor', 1).outputs[0], nm.inputs['Color']); t.links.new(nm.outputs[0], bs.inputs['Normal'])
    o = im('pbr', 1); s = t.nodes.new('ShaderNodeSeparateColor'); t.links.new(o.outputs[0], s.inputs[0]); t.links.new(s.outputs[1], bs.inputs['Roughness']); t.links.new(s.outputs[2], bs.inputs['Metallic']); return m
new = {'material_0': mat(0), 'material_2': mat(2)}
for o in ms:
    L = o.data.uv_layers; U = [np.array([d.uv[:] for d in l.data]) for l in L]; print(o.name, [m.name for m in o.data.materials], [l.name for l in L], [float(np.abs(u - U[0]).max()) for u in U])
    for i, m in enumerate(o.data.materials):
        if m.name in new: o.data.materials[i] = new[m.name]
        else: m.name = 'photo_wire'
    while len(L) > 1: L.remove(L[-1])
for a in list(bpy.data.actions):
    if a.name not in ('wave', 'idle'): bpy.data.actions.remove(a)
arm.data.pose_position = 'REST'; bpy.context.view_layer.update()
r = arm
while r.parent: r = r.parent
K = 0.622; r.scale = [v * K for v in r.scale]; bpy.context.view_layer.update()
Q = np.concatenate([np.array([o.matrix_world @ v.co for v in o.data.vertices]) for o in ms]); print('BOX', Q.min(0).round(3), Q.max(0).round(3))
for n in ('pelvis', 'thighL', 'shinL', 'footL', 'toeL', 'armL', 'foreL', 'handL', 'head'): print(n, [round(v, 3) for v in arm.matrix_world @ arm.data.bones[n].head_local])
c = Q[(np.abs(Q[:, 0]) < .02) & (Q[:, 2] > .7) & (Q[:, 2] < 1.15)]; print('crotch', c[:, 2].min().round(3)); back = Q[(np.abs(Q[:, 0]) < .1) & (Q[:, 2] > 1.2) & (Q[:, 2] < 1.7)]; print('pack back', back[:, 1].max().round(3), 'widest pack', np.abs(Q[Q[:, 1] > .2][:, 0]).max().round(3))
arm.data.pose_position = 'POSE'
for o in S.objects: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=dst, use_selection=True, export_yup=True, export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_optimize_animation_size=True, export_image_format='WEBP', export_image_quality=86, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14)
print('SAVED', round(os.path.getsize(dst) / 1e6, 2), 'MB', sum(len(o.data.polygons) for o in ms))
