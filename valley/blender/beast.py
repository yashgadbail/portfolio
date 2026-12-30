# Thins an animal, keeps its skeleton and the movements we use, sets its real height, and measures how fast its feet travel in each movement.
# blender -b -P beast.py -- in.glb out.glb triangles texture height clip,clip
import bpy, sys, os
import numpy as np
src, dst, tris, tx, height, clips = sys.argv[sys.argv.index('--') + 1:][:6]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); S = bpy.context.scene
ms = [o for o in S.objects if o.type == 'MESH' and len(o.data.polygons) > 500]; arm = next((o for o in S.objects if o.type == 'ARMATURE'), None); keep = clips.split(',') if clips != '-' else []
for o in list(S.objects):
    if o.type == 'MESH' and o not in ms: bpy.data.objects.remove(o)
total = sum(len(o.data.polygons) for o in ms); print('IN', [(o.name, len(o.data.polygons), [m.name for m in o.data.materials]) for o in ms], 'ACTIONS', [(a.name, tuple(a.frame_range)) for a in bpy.data.actions])
if arm: arm.data.pose_position = 'REST'
for o in ms:
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=float(os.environ.get("WELD", "1e-5"))); bpy.ops.object.mode_set(mode='OBJECT')
    try: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except Exception: pass
    md = o.modifiers.new('d', 'DECIMATE'); md.ratio = min(1, int(tris) / total); md.use_collapse_triangulate = True; bpy.ops.object.modifier_move_to_index(modifier='d', index=0); bpy.ops.object.modifier_apply(modifier='d'); o.data.shade_smooth()
bpy.context.view_layer.update()
P = np.concatenate([np.array([o.matrix_world @ v.co for v in o.data.vertices][::5]) for o in ms]); lo, hi = P.min(0), P.max(0); print('BOX', lo.round(2), hi.round(2))
for i in bpy.data.images:
    if max(i.size) > int(tx): i.scale(int(tx), int(tx))
if arm:
    arm.data.pose_position = 'POSE'; k = float(height) / (hi[2] - lo[2]); print('SCALE', round(k, 4)); L = [b.name for b in arm.pose.bones]; print('BONES', L)
    for a in list(bpy.data.actions):
        if not any(a.name.lower().startswith(c) or a.name.lower().endswith(c) for c in keep): bpy.data.actions.remove(a)
    ends = [b for b in arm.pose.bones if any(w in b.name.lower() for w in ('hoof', 'toe', 'foot')) and not b.children]; fps = S.render.fps
    for a in bpy.data.actions:
        arm.animation_data_create(); arm.animation_data.action = a
        try: arm.animation_data.action_slot = a.slots[0]
        except Exception: pass
        f0, f1 = map(int, a.frame_range); T = []
        for f in range(f0, f1 + 1): S.frame_set(f); T.append([list(arm.matrix_world @ b.tail) for b in ends] + [list(arm.matrix_world @ arm.pose.bones[1].head)])
        T = np.array(T) * k; v = np.diff(T, axis=0) * fps; low = T[:-1, :-1, 2] < T[:, :-1, 2].min(0) + .03 * float(height); sp = [np.median(np.abs(v[low[:, j], j, 1])) if low[:, j].any() else 0 for j in range(len(ends))]; print('CLIP', a.name, 'sec', round((f1 - f0) / fps, 2), 'stance speed', np.round(sp, 2), 'root drift', (T[-1, -1] - T[0, -1]).round(2))
for o in S.objects: o.select_set(o in ms or o is arm or (arm and o in arm.children_recursive) or (arm and arm.parent is o))
bpy.ops.export_scene.gltf(filepath=dst, use_selection=True, export_yup=True, export_animations=bool(arm), export_animation_mode='ACTIONS', export_force_sampling=True, export_optimize_animation_size=True, export_image_format='WEBP', export_image_quality=84, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14)
print('SAVED', round(os.path.getsize(dst) / 1e6, 2), 'MB', sum(len(o.data.polygons) for o in ms))
