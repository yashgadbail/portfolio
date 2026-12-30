# Packs the scrapyard for the web: heaps (scan), wrecks (Tevy, CC0; some of them crushed the way a press does it) and machines with their joints.
# blender -b --factory-startup -P scrap_pack.py -- <work folder with raw/, yard/, robot.blend> <out folder> heaps|wrecks|bots
import bpy, sys, os, math, numpy as np
from mathutils import Vector, noise
W, OUT, WHAT = sys.argv[sys.argv.index('--') + 1:][:3]; bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
def only(*L):
    bpy.ops.object.select_all(action='DESELECT')
    for o in L: o.select_set(True)
    bpy.context.view_layer.objects.active = L[0]
def thin(o, want):
    k = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if k > want: only(o); md = o.modifiers.new('d', 'DECIMATE'); md.ratio = want / k; md.use_collapse_triangulate = True; bpy.ops.object.modifier_move_to_index(modifier='d', index=0); bpy.ops.object.modifier_apply(modifier='d')
def copy(o, name): c = o.copy(); c.data = o.data.copy(); c.name = c.data.name = name; S.collection.objects.link(c); return c
def shrink(px, npx=None):
    for i in bpy.data.images:
        want = npx if npx and any(l.to_socket.name != 'Base Color' for m in bpy.data.materials if m.node_tree for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image == i for l in n.outputs[0].links) else px
        if i.size[0] > want: i.scale(want, max(1, want * i.size[1] // i.size[0]))
def load(name, tag):
    old = set(S.objects); mats = set(bpy.data.materials); bpy.ops.import_scene.gltf(filepath=f'{W}/raw/{name}.glb'); new = [o for o in S.objects if o not in old]
    for m in set(bpy.data.materials) - mats: m.name = f'photo_{tag}_{m.name}'[:44]
    return new
def fuse(objs, name, base=True):
    ms = [o for o in objs if o.type == 'MESH']
    for o in ms: w = o.matrix_world.copy(); o.parent = None; o.matrix_world = w; o.data = o.data.copy()
    only(*ms)
    if len(ms) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); o.name = o.data.name = name; return o
def save(name, keep, skins=False, q=80):
    for o in keep:
        if o.type == 'MESH': o.data.validate(clean_customdata=False)
    only(*keep); f = f'{OUT}/{name}.glb'; bpy.ops.export_scene.gltf(filepath=f, use_selection=True, export_yup=True, export_image_format='WEBP', export_image_quality=q, export_animations=False, export_skins=skins, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=13); print('PACK', name, round(os.path.getsize(f) / 1e6, 2), 'MB', [(o.name, len(o.data.polygons)) for o in keep if o.type == 'MESH'][:30])
if WHAT == 'heaps':
    keep = []
    for p in ('main', 'rebar', 'red', 'loose'):
        with bpy.data.libraries.load(f'{W}/yard/{p}.blend') as (f, t): t.objects = [p + '_0', p + '_1']
        for o in t.objects: S.collection.objects.link(o); keep.append(o)
        for k in 'cn': i = bpy.data.images[f'{k}_{p}']; i.source = 'FILE'; i.filepath = f'{W}/yard/{p}_{k}.png'; i.reload(); i.pack(); print('IMG', i.name, i.size[:], i.has_data)
    shrink(2048, 1024); bpy.data.images['c_rebar'].scale(1536, 1536); save('scrap-heaps', keep, q=68)
if WHAT == 'wrecks':
    keep = []
    def crush(o, z0, k, amp, seed, lean=0.0, dents=1.0):
        n = len(o.data.vertices); V = np.empty(n * 3); o.data.vertices.foreach_get('co', V); V = V.reshape(-1, 3)
        for i in range(n):
            v = Vector(V[i]); q = v * 1.3 + Vector((seed * 7.1, seed * 3.3, 0)); a = noise.noise(q); r = 1 - abs(noise.noise(v * 2.6 + Vector((seed, 9, 3)))) * 2; f = noise.noise(v * 6 + Vector((seed, 1, 5))); up = max(0, v.z - z0); s = min(1, up / .25)
            z = min(v.z, z0) + up * (k + .22 * a) + s * (amp * a + .03 * r); V[i] = (v.x * (1 + .05 * s * (1 - k)) + s * (.10 * noise.noise(q + Vector((40, 0, 0))) + lean) + .012 * f * dents, v.y + s * .12 * noise.noise(q + Vector((0, 50, 0))) + .012 * r * dents, max(.0, z + .02 * f * dents))
        V[:, 2] -= V[:, 2].min(); o.data.vertices.foreach_set('co', V.ravel()); o.data.update()
        try: only(o); bpy.ops.mesh.customdata_custom_splitnormals_clear()
        except Exception: pass
        o.data.shade_smooth(); only(o); bpy.ops.object.shade_smooth_by_angle(angle=.7)
        for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    A = load('wrecked-sedan', 'sedan'); parts = {o.name.split('.')[0]: o for o in A if o.type == 'MESH'}; body = parts['body']
    full = fuse([copy(o, o.name + 'x') if False else o for o in A], 'sedan_0'); src = copy(full, 'src')
    # the crushed ones lose doors, bonnet and glass: only the shell is kept
    B = load('wrecked-sedan', 'sedan2'); sh = [o for o in B if o.type == 'MESH' and o.name.startswith(('body', 'boot'))]; sh2 = fuse(sh, 'shell'); sh2.data.materials.clear(); sh2.data.materials.append([m for m in full.data.materials if 'glass' not in m.name][0])
    a = copy(sh2, 'crusha_0'); crush(a, .60, .34, .10, 1.0, .05); b = copy(sh2, 'crushb_0'); crush(b, .66, .55, .13, 4.0, -.09)
    P = load('wrecked-pickup', 'pickup'); D = load('wrecked-pickup', 'pickup2'); keepmat = None
    pk = fuse(P, 'pickup_0'); keepmat = [m for m in pk.data.materials if 'wrecked-pickup' in m.name][0]; ps = fuse([o for o in D if o.type == 'MESH' and o.name.startswith(('body', 'tailgate'))], 'pshell'); ps.data.materials.clear(); ps.data.materials.append(keepmat); c = copy(ps, 'crushc_0'); crush(c, .80, .42, .12, 7.0, .06)
    thin(full, 20000); thin(pk, 18000)
    for o in (a, b, c): thin(o, 9000); f = copy(o, o.name[:-1] + '1'); thin(f, 1700); keep += [o, f]
    for o in (full, pk): f = copy(o, o.name[:-1] + '1'); thin(f, 2600); keep += [o, f]
    bus = fuse(load('wrecked-bus', 'bus'), 'bus_0'); t = fuse(load('used-car-tyre-stack', 'tyre'), 'tyres_0'); thin(t, 6500); t1 = copy(t, 'tyres_1'); thin(t1, 900); keep += [bus, t, t1]; shrink(1024, 1024); save('scrap-wrecks', keep, q=76)
if WHAT == 'bots':
    keep = []; roots = []
    def tree(L, name):
        r = [o for o in L if o.name.split('.')[0] == name][0]; w = r.matrix_world.copy(); sc = r.parent; r.parent = None; r.matrix_world = w
        if sc: bpy.data.objects.remove(sc)
        return [r] + list(r.children_recursive)
    C = tree(load('tower-crane', 'crane'), 'tower-crane'); keep += C; D = tree(load('quadruped-robot', 'dog'), 'quadruped-robot'); keep += D
    R = tree(load('robot-arm', 'arm'), 'robot-arm'); drop = []
    for o in R:
        if o.name.startswith(('cell_gate', 'fittings')) and not o.name.startswith('axis'): drop.append(o)
    body = [o for o in R if o.name.split('.')[0] == 'body'][0]; import bmesh
    bm = bmesh.new(); bm.from_mesh(body.data); bm.transform(body.matrix_world); bm.verts.ensure_lookup_table(); seen = set(); bad = []; q2 = bm.copy()
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bm.verts.ensure_lookup_table()
    boxes = []
    for v in bm.verts:
        if v.index in seen: continue
        st = [v]; seen.add(v.index); L = []
        while st:
            a = st.pop(); L.append(a)
            for e in a.link_edges:
                b = e.other_vert(a)
                if b.index not in seen: seen.add(b.index); st.append(b)
        P = np.array([a.co[:] for a in L]); lo, hi = P.min(0), P.max(0); m = (lo + hi) / 2
        ok = abs(m[0]) < .7 and -.15 < m[1] < 1.35 and (hi - lo)[:2].max() < 1.7 and lo[2] < 1.2
        if ok: boxes.append((len(L), lo.round(2).tolist(), hi.round(2).tolist()))
        else: bad += L
    bmesh.ops.delete(bm, geom=bad, context='VERTS'); bm.transform(body.matrix_world.inverted()); bm.to_mesh(body.data); print('ARM base', boxes[:12])
    for o in drop: R.remove(o); bpy.data.objects.remove(o)
    keep += R
    with bpy.data.libraries.load(f'{W}/robot.blend') as (f, t): t.objects = ['robot', 'robot_0']
    for o in t.objects: S.collection.objects.link(o)
    ao, r0 = t.objects; m = r0.data.materials[0]; m.name = 'photo_human'; col = [l.from_node.image for q in m.node_tree.nodes if q.type == 'BSDF_PRINCIPLED' for l in q.inputs['Base Color'].links][0]; print('ROBOT', [(n.image.name, n.image.size[:]) for n in m.node_tree.nodes if n.type == 'TEX_IMAGE'])
    r1 = copy(r0, 'robot_1'); r1.parent = ao; thin(r1, 9000); keep += [ao, r0, r1]
    for i in bpy.data.images: 
        big = 2048 if i == col else 1024
        if i.size[0] > big: i.scale(big, big)
    save('scrap-bots', keep, skins=True, q=80)
