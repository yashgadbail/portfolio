# "Bicycle" by EmberAssets (CC BY 4.0): turned to our axes (front = -y), saddle lowered to fit the rider, parts named for rider.js
import bpy, sys, os
import numpy as np
src, dst = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); S = bpy.context.scene
P = {}
for o in [q for q in S.objects if q.type == 'MESH']:
    n = len(o.data.vertices); V = np.empty(n * 3); o.data.vertices.foreach_get('co', V); M = np.array(o.matrix_world); V = V.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
    V = np.stack([V[:, 1], -V[:, 0], V[:, 2] - 0.0120], 1); P[o.name.replace('Bicycle_Roadster', '').strip('_') or 'frame'] = (o, V)
def mid(k): V = P[k][1]; return (V.min(0) + V.max(0)) / 2

LOW = 0.085
fr, V = P['frame']; up = (V[:, 1] > .2) & (V[:, 2] > .925); V[up] += [0, -LOW * .28, -LOW]      # the post slides down inside its tube
sd = V[up & (np.abs(V[:, 0]) < .05) & (np.abs(V[:, 1] - .375) < .02)]; print('SADDLE TOP at y .375', sd[:, 2].max().round(4))
for o, V in P.values():
    o.parent = None; o.matrix_world.identity(); o.data.vertices.foreach_set('co', V.ravel()); o.data.update()
def join(name, parts, at):
    obs = [P[k][0] for k in parts]
    for q in S.objects: q.select_set(q in obs)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    o = obs[0]; n = len(o.data.vertices); W = np.empty(n * 3); o.data.vertices.foreach_get('co', W); W = W.reshape(-1, 3); c = np.array(at if at is not None else (W.min(0) + W.max(0)) / 2, float); o.data.vertices.foreach_set('co', (W - c).ravel()); o.location = c; o.name = name; print(name, c.round(4), len(o.data.polygons)); return o
O = [join('frame', ['frame', 'Chain', 'Stand'], (0, 0, 0)), join('steer', ['Steering', 'LeverLeft', 'LeverRight'], (0, 0, 0)), join('wheelF', ['WheelFront'], None), join('wheelR', ['WheelRear'], None), join('crank', ['Crank'], (0, .0956, .2885 - .0035)), join('pedalL', ['PedalLeft'], None), join('pedalR', ['PedalRight'], None)]
bpy.data.objects.remove(bpy.data.objects['Stand_Base'])
for i in bpy.data.images:
    if max(i.size) > 2048: i.scale(2048, 2048)
for m in {m for o in O for m in o.data.materials}: m.name = 'photo_bike'
for q in S.objects: q.select_set(q in O)
bpy.ops.export_scene.gltf(filepath=dst, use_selection=True, export_yup=True, export_animations=False, export_image_format='WEBP', export_image_quality=86, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=15, export_draco_normal_quantization=10, export_draco_texcoord_quantization=13)
print('SAVED', round(os.path.getsize(dst) / 1e6, 2), 'MB')
