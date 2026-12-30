# One film reel out of the scanned Eumig projector, wound with film, standing upright with its axle along x, 42 cm across.
# blender -b --factory-startup -P blender/reel.py -- [picture.png]
import bpy, sys, math, numpy as np; from mathutils import Matrix, Vector
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath='E:/portfolio/valley/source/models/sketchfab/eumig_film_projector.glb'); bpy.context.view_layer.update(); S = bpy.context.scene
r = next(o for o in S.objects if o.type == 'MESH' and 'Reel.001' in o.name); w = r.matrix_world.copy(); r.parent = None; r.matrix_world = w
for o in [o for o in S.objects if o is not r]: bpy.data.objects.remove(o)
bpy.context.view_layer.objects.active = r; r.select_set(True); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); V = np.array([v.co[:] for v in r.data.vertices]); c = (V.min(0) + V.max(0)) / 2; k = 0.42 / np.ptp(V[:, 1]); V = (V - c) * k; r.data.vertices.foreach_set('co', V.astype(np.float32).ravel()); r.name = r.data.name = 'reel'; half = np.abs(V[:, 0]).max(); rad = np.hypot(V[:, 1], V[:, 2]); print('REEL half width', half, 'inner face', np.sort(np.abs(V[(rad > 0.15) & (rad < 0.19), 0]))[:5])
for i in list(bpy.data.images):
    if not i.users: continue
    px = 1024
    if i.size[0] > px: i.scale(px, px * i.size[1] // i.size[0])
    n = bpy.data.images.new(i.name.replace('Image', 'reel'), i.size[0], i.size[1], alpha=False); n.colorspace_settings.name = i.colorspace_settings.name; a = np.empty(i.size[0] * i.size[1] * 4, np.float32); i.pixels.foreach_get(a); n.pixels.foreach_set(a); n.pack(); i.user_remap(n)
# the film on it: hundreds of layers, seen from the side as fine rings
inner = half * 0.62; N = 96; ring = [(-inner, 0.05), (-inner, 0.158), (-inner * 0.94, 0.1605), (inner * 0.94, 0.1605), (inner, 0.158), (inner, 0.05)]; v, uv, f = [], [], []
for a, (x, q) in enumerate(ring):
    for j in range(N + 1): t = j / N * 2 * math.pi; v.append((x, q * math.cos(t), q * math.sin(t))); uv.append((j / N * 24, q * 6 if a in (0, 1, 4, 5) else x * 30))
for a in range(len(ring) - 1):
    for j in range(N): f.append((a * (N + 1) + j, (a + 1) * (N + 1) + j, (a + 1) * (N + 1) + j + 1, a * (N + 1) + j + 1))
me = bpy.data.meshes.new('film'); me.from_pydata(v, [], f); u = me.uv_layers.new(); [setattr(u.data[l.index], 'uv', uv[l.vertex_index]) for l in me.loops]
for p in me.polygons: p.use_smooth = True
m = bpy.data.materials.new('film'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (0.028, 0.020, 0.016, 1); b.inputs['Roughness'].default_value = 0.34; H = 256; rg = np.random.default_rng(3); g = np.repeat(rg.uniform(0.35, 1.0, (H, 1)) * np.where(rg.uniform(size=(H, 1)) > 0.93, 2.2, 1), 8, 1); px = np.ones((H, 8, 4), np.float32); px[..., 0] = g * 0.24; px[..., 1] = g * 0.19; px[..., 2] = g * 0.165; im = bpy.data.images.new('film', 8, H); im.pixels.foreach_set(np.clip(px, 0, 1).ravel()); im.pack(); t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.links.new(t.outputs[0], b.inputs['Base Color']); me.materials.append(m); o = bpy.data.objects.new('film', me); S.collection.objects.link(o); me.validate(); bpy.context.view_layer.objects.active = o
bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); o.parent = r
bpy.ops.export_scene.gltf(filepath='E:/portfolio/valley/public/models/reel.glb', export_format='GLB', export_image_format='WEBP', export_image_quality=84, export_draco_mesh_compression_enable=True, export_draco_position_quantization=14, export_yup=True, export_animations=False)
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if A:
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.35, 0.42, 0.5, 1); l = bpy.data.lights.new('s', 'SUN'); l.energy = 4; q = bpy.data.objects.new('s', l); q.rotation_euler = (0.7, 0.5, 0.3); S.collection.objects.link(q); ca = bpy.data.cameras.new('c'); q = bpy.data.objects.new('c', ca); q.location = (0.62, -0.55, 0.25); q.rotation_euler = (Vector((0, 0, 0)) - q.location).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(q); S.camera = q; ca.lens = 50; S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 24; S.cycles.use_denoising = True; S.render.resolution_x = S.render.resolution_y = 640; S.render.filepath = A[0]; bpy.ops.render.render(write_still=True)
