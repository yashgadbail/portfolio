"""A square of Mars, three metres wide and seamless: scanned stones of every size, seen from straight above. Leaves height, direction and tone of the stones; tools/mars_ground.py lays the sand between them.
blender -b --factory-startup -P blender/mars_ground.py -- <out.exr> <pixels>"""
import bpy, sys, math, random, os
import numpy as np
out, px = sys.argv[sys.argv.index('--') + 1:][:2]; px = int(px); SRC = 'E:/portfolio/valley/source/polyhaven/'; R = random.Random(4); T = 3.0
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; kinds = []
for f, names in (('namaqualand_boulders_01/namaqualand_boulders_01.gltf', None), ('namaqualand_boulder_03/namaqualand_boulder_03_2k.gltf', None), ('namaqualand_boulder_04/namaqualand_boulder_04_2k.gltf', None), ('namaqualand_boulder_02/namaqualand_boulder_02_2k.gltf', None)):
    old = set(S.objects); bpy.ops.import_scene.gltf(filepath=SRC + f)
    for o in [o for o in S.objects if o not in old]:
        if o.type != 'MESH': continue
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; w = o.matrix_world.copy(); o.parent = None; o.matrix_world = w; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        k = len(o.data.polygons)
        if k > 5000: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = 5000 / k; bpy.ops.object.modifier_apply(modifier='d')
        n = len(o.data.vertices); V = np.empty(n * 3); o.data.vertices.foreach_get('co', V); V = V.reshape(-1, 3); c = (V.min(0) + V.max(0)) / 2; V = (V - c) / (V.max(0) - V.min(0)).max(); o.data.vertices.foreach_set('co', V.ravel()); o.data.update(); o.data.shade_smooth(); kinds.append(o.data); S.collection.objects.unlink(o)
print('kinds', len(kinds)); placed = []; tries = 0
def far(x, y, r):
    for a, b, q in placed:
        dx = abs(x - a); dy = abs(y - b); dx = min(dx, T - dx); dy = min(dy, T - dy)
        if dx * dx + dy * dy < (0.80 * (r + q)) ** 2: return False
    return True
sizes = sorted([0.011 * R.random() ** (-1 / 1.55) for _ in range(5200)], reverse=True)
for s in sizes:
    s = min(s, 0.24)
    for _ in range(12):
        x, y = R.random() * T, R.random() * T; crowd = 0.5 + 0.25 * math.sin(x / T * 6.283 + 1) + 0.25 * math.sin(y / T * 6.283 * 2 + 2 + 1.3 * math.sin(x / T * 6.283))          # more here, fewer there
        if R.random() < 0.25 + crowd and far(x, y, s / 2): break
    else: continue
    placed.append((x, y, s / 2)); me = R.choice(kinds); q = (R.uniform(-0.5, 0.5), R.uniform(-0.5, 0.5), R.random() * 6.283); k = (R.uniform(0.8, 1.2), R.uniform(0.8, 1.2), R.uniform(0.7, 1.0)); z = s * R.uniform(-0.10, 0.12)
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            X, Y = x + i * T, y + j * T
            if -s < X < T + s and -s < Y < T + s:
                o = bpy.data.objects.new('p', me); o.location, o.rotation_euler, o.scale = (X, Y, z), q, [s * a for a in k]; S.collection.objects.link(o)
print('stones', len(placed)); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(cam); S.camera = cam; cam.data.type, cam.data.ortho_scale, cam.location = 'ORTHO', T, (T / 2, T / 2, 2); cam.data.clip_end = 5
pl = bpy.data.meshes.new('pl'); pl.from_pydata([(-1, -1, -0.12), (T + 1, -1, -0.12), (T + 1, T + 1, -0.12), (-1, T + 1, -0.12)], [], [(0, 1, 2, 3)]); S.collection.objects.link(bpy.data.objects.new('pl', pl))
r = S.render; r.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 24; S.cycles.use_denoising = False; S.cycles.max_bounces = 0; r.resolution_x = r.resolution_y = px; S.cycles.pixel_filter_type = 'BOX'; S.cycles.filter_width = 1.0
v = S.view_layers[0]; v.use_pass_z = v.use_pass_position = v.use_pass_normal = v.use_pass_diffuse_color = True; r.image_settings.media_type = 'MULTI_LAYER_IMAGE'; r.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; r.image_settings.color_depth = '16'; r.filepath = out; bpy.ops.render.render(write_still=True)
import OpenImageIO as oiio
i = oiio.ImageInput.open(out); D = {}; k = 0
while i.seek_subimage(k, 0):
    sp = i.spec(); a = i.read_image(k, 0, 0, sp.nchannels, 'float'); print('LAYER', k, sp.channelnames)
    for n, c in enumerate(sp.channelnames): D[(sp.getattribute('name') or '') + '|' + c] = a[..., n]
    k += 1
np.savez_compressed(out.replace('.exr', '.npz'), **D); print('SAVED', list(D)[:40])
