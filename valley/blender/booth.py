# The ticket booth of the open-air cinema: painted boards, a counter, a lit window, and TICKETS in lamps above it. Colour, shade and wear are baked into one picture.
# blender -b --factory-startup -P blender/booth.py -- <folder for pictures> <condensed font.ttf>
import bpy, bmesh, math, os, sys, random
from mathutils import Matrix, Vector
OUT, FONT = sys.argv[sys.argv.index('--') + 1:][:2]; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); random.seed(4)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
for d in pr.devices: d.use = d.type == 'OPTIX'
sc.cycles.device = 'GPU'
W, D = 1.9, 1.45; WOOD = os.path.join(ROOT, 'source/polyhaven/medieval_wood/textures'); PIC = {k: next(os.path.join(WOOD, f) for f in os.listdir(WOOD) if k in f.lower()) for k in ('diff', 'rough', 'nor')}
def mat(name): m = bpy.data.materials.new(name); m.use_nodes = True; return m, m.node_tree, m.node_tree.nodes['Principled BSDF']
def painted(name, paint, chip=0.5, tile=1.1):
    """paint on old boards: gone at the edges, thin where hands and weather were"""
    m, nt, b = mat(name); N, L = nt.nodes, nt.links; tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (tile, tile, tile * 0.55); L.new(tc.outputs['Object'], mp.inputs[0])
    def img(k, data):
        t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(PIC[k], check_existing=True); t.projection = 'BOX'; t.projection_blend = 0.15; L.new(mp.outputs[0], t.inputs[0])
        if data: t.image.colorspace_settings.name = 'Non-Color'
        return t
    wood = img('diff', False); grain = img('rough', True); g = N.new('ShaderNodeNewGeometry'); n1 = N.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 5; n1.inputs['Detail'].default_value = 9; n1.inputs['Roughness'].default_value = 0.72; L.new(tc.outputs['Object'], n1.inputs['Vector'])
    bev = N.new('ShaderNodeBevel'); bev.inputs['Radius'].default_value = 0.012; dot = N.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; L.new(bev.outputs[0], dot.inputs[0]); L.new(g.outputs['Normal'], dot.inputs[1])
    def ma(op, a, b_): q = N.new('ShaderNodeMath'); q.operation = op; [L.new(v, q.inputs[i]) if hasattr(v, 'links') else setattr(q.inputs[i], 'default_value', v) for i, v in enumerate((a, b_))]; return q.outputs[0]
    edge = ma('MULTIPLY', ma('SUBTRACT', 1.0, dot.outputs['Value']), 1.5); worn = ma('ADD', ma('ADD', n1.outputs['Fac' if 'Fac' in n1.outputs else 0], edge), ma('MULTIPLY', grain.outputs[0], 0.20)); r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = 0.80 - chip * 0.16; r.color_ramp.elements[1].position = 0.85 - chip * 0.13; L.new(worn, r.inputs[0])
    tone = N.new('ShaderNodeMix'); tone.data_type = 'RGBA'; tone.blend_type = 'MULTIPLY'; tone.inputs[0].default_value = 0.5; tone.inputs[6].default_value = (*paint, 1); L.new(wood.outputs[0], tone.inputs[7]); br = N.new('ShaderNodeMix'); br.data_type = 'RGBA'; br.inputs[6].default_value = (*paint, 1); br.inputs[0].default_value = 0.42; L.new(tone.outputs[2], br.inputs[7])
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(r.outputs[0], mx.inputs[0]); L.new(br.outputs[2], mx.inputs[6]); bare = N.new('ShaderNodeMix'); bare.data_type = 'RGBA'; bare.blend_type = 'MULTIPLY'; bare.inputs[0].default_value = 1; bare.inputs[7].default_value = (0.95, 0.86, 0.78, 1); L.new(wood.outputs[0], bare.inputs[6]); L.new(bare.outputs[2], mx.inputs[7]); L.new(mx.outputs[2], b.inputs['Base Color'])
    ro = N.new('ShaderNodeMix'); L.new(r.outputs[0], ro.inputs[0]); ro.inputs[2].default_value = 0.42; ro.inputs[3].default_value = 0.85; L.new(ro.outputs[0], b.inputs['Roughness']); bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.45; bp.inputs['Distance'].default_value = 0.006; L.new(ma('SUBTRACT', ma('MULTIPLY', grain.outputs[0], 0.5), ma('MULTIPLY', r.outputs[0], 0.5)), bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal']); return m
RED, CREAM, OAK, DARK = painted('red', (0.36, 0.022, 0.014), 0.55), painted('cream', (0.72, 0.60, 0.40), 0.5), painted('oak', (0.30, 0.155, 0.07), 1.6), painted('dark', (0.030, 0.040, 0.034), 0.35)
S = []                                                                                  # everything that shares the baked picture
def box(x0, x1, y0, y1, z0, z1, m, bevel=0.006, L=S):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(x1 - x0, y1 - y0, z1 - z0), verts=bm.verts); bmesh.ops.translate(bm, vec=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), verts=bm.verts)
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect='EDGES')
    me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('b', me); me.materials.append(m); sc.collection.objects.link(o); L.append(o); return o
def ngon(pts, y0, y1, m, L=S):
    """a flat shape in x and z, as thick as y0 to y1"""
    bm = bmesh.new(); a = [bm.verts.new((x, y0, z)) for x, z in pts]; b = [bm.verts.new((x, y1, z)) for x, z in pts]; n = len(pts); bm.faces.new(a); bm.faces.new(b[::-1])
    for i in range(n): bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n])[::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('n'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('n', me); me.materials.append(m); sc.collection.objects.link(o); L.append(o); return o
w, d = W / 2, D / 2
box(-w - .07, w + .07, -d - .07, d + .07, 0, .13, DARK, .012)
def boards(a0, a1, z0, z1, place, m, wide=.118):
    n = round((a1 - a0) / wide); s = (a1 - a0) / n
    for i in range(n): k = random.uniform(0, .005); u0, u1 = a0 + i * s + .002, a0 + (i + 1) * s - .002; place(u0, u1, k, z0, z1 - random.uniform(0, .004), m)
front = lambda u0, u1, k, z0, z1, m: box(u0, u1, -d + k, -d + .022 + k, z0, z1, m, .005); back = lambda u0, u1, k, z0, z1, m: box(u0, u1, d - .022 - k, d - k, z0, z1, m, .005); left = lambda u0, u1, k, z0, z1, m: box(-w + k, -w + .022 + k, u0, u1, z0, z1, m, .005); right = lambda u0, u1, k, z0, z1, m: box(w - .022 - k, w - k, u0, u1, z0, z1, m, .005)
boards(-w + .05, w - .05, .13, 1.02, front, RED); boards(-w + .05, w - .05, .13, 2.22, back, RED); boards(-d + .05, d - .05, .13, 1.02, left, RED); boards(-d + .05, d - .05, .13, 1.02, right, RED)
for x in (-1, 1):
    for y in (-1, 1): box(min(x * w, x * (w - .1)), max(x * w, x * (w - .1)), min(y * d, y * (d - .1)), max(y * d, y * (d - .1)), .13, 2.24, CREAM, .010)
for y in (-d - .012, ): box(-w + .1, w - .1, y, y + .03, .13, .24, CREAM); box(-w + .1, w - .1, y, y + .03, .93, 1.03, CREAM)
for x in (-1, 1): X = x * (w - .02) ; box(X - .032, X + .032, -d + .1, d - .1, .93, 1.03, CREAM); box(X - .032, X + .032, -d + .1, d - .1, .13, .24, CREAM); box(X - .03, X + .03, -d + .1, d - .1, 2.10, 2.24, CREAM); box(X - .02, X + .02, -.02, .02, 1.03, 2.10, CREAM)
box(-w - .10, w + .10, -d - .24, -d + .16, 1.035, 1.085, OAK, .012); box(-w - .04, w + .04, d - .30, d - .02, 1.035, 1.07, OAK)                    # the counter, and a shelf at the back
for x in (-.72, 0, .72): ngon([(x - .02, 1.035), (x + .02, 1.035), (x + .02, .80), (x - .02, .80)], -d - .16, -d, CREAM)
# the front: a round arch cut into cream boards
R, H = .62, 1.52; arc = [(R * math.cos(a), H + .56 * math.sin(a)) for a in [math.pi * i / 20 for i in range(21)]]
ngon([(w - .1, 1.085), (w - .1, 2.24), (0, 2.24), *arc[:11][::-1], (R, 1.085)], -d + .004, -d + .034, RED); ngon([(-w + .1, 1.085), (-R, 1.085), *arc[10:][::-1], (0, 2.24), (-w + .1, 2.24)], -d + .004, -d + .034, RED)
for i in range(20):
    a, b = math.pi * i / 20, math.pi * (i + 1) / 20; q = lambda t, r: ((R + r) * math.cos(t), H + (.56 + r) * math.sin(t)); ngon([q(a, -.012), q(a, .055), q(b, .055), q(b, -.012)], -d - .014, -d + .05, CREAM)
for x in (-1, 1): box(min(x * (R - .012), x * (R + .055)), max(x * (R - .012), x * (R + .055)), -d - .014, -d + .05, 1.085, H, CREAM)
# above: a cornice, the sign box, a stepped roof
box(-w - .10, w + .10, -d - .10, d + .10, 2.24, 2.30, CREAM, .014); box(-w - .04, w + .04, -d - .04, d + .04, 2.30, 2.80, RED, .008); box(-w - .12, w + .12, -d - .12, d + .12, 2.80, 2.87, CREAM, .016); box(-w + .1, w - .1, -d + .1, d - .1, 2.87, 2.97, DARK, .02); box(-w + .4, w - .4, -d + .36, d - .36, 2.97, 3.05, DARK, .02)
box(-.80, .80, -d - .062, -d - .03, 2.36, 2.74, DARK, .006)
for x in (-1, 1): X = x * (w + .05); box(X - .012, X + .012, -d + .1, d - .1, 2.36, 2.74, DARK, .006)
# inside: rolls of tickets, a stool, a small sign
def roll(x, y, z, r, h, m): bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=18, radius1=r, radius2=r, depth=h, matrix=Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.pi / 2, 4, 'X')); me = bpy.data.meshes.new('r'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('r', me); me.materials.append(m); sc.collection.objects.link(o); S.append(o)
for x, r, m in ((-.55, .10, CREAM), (-.30, .085, RED), (.34, .11, CREAM), (.60, .08, RED)): roll(x, d - .14, 1.07 + r, r, .05, m)
box(-.36, .36, d - .05, d - .03, 1.42, 1.86, CREAM, .004); ngon([(.24, 1.086), (.52, 1.086), (.50, 1.26), (.26, 1.26)], -d - .10, -d - .088, CREAM)
def text(t, size, at, rot, m, depth=.010, L=None):
    c = bpy.data.curves.new(t, 'FONT'); c.body = t; c.font = bpy.data.fonts.load(FONT, check_existing=True); c.size = size; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.extrude = depth; c.resolution_u = 3; o = bpy.data.objects.new(t, c); sc.collection.objects.link(o); o.matrix_world = Matrix.Translation(at) @ rot; bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.transform(o.matrix_world); bpy.data.objects.remove(o); q = bpy.data.objects.new(t, me); me.materials.clear(); me.materials.append(m); sc.collection.objects.link(q); (S if L is None else L).append(q); return q
UP = Matrix.Rotation(math.pi / 2, 4, 'X'); INK = painted('ink', (0.018, 0.022, 0.02), 0.1); text('FREE\nTONIGHT', .15, (0, d - .055, 1.64), UP, INK, .002); text('TAKE ONE', .055, (.38, -d - .102, 1.175), UP, INK, .001)
GLOW = []; lit, nt, b = mat('letters'); b.inputs['Base Color'].default_value = (1, .80, .46, 1); b.inputs['Emission Color'].default_value = (1, .66, .26, 1); b.inputs['Emission Strength'].default_value = 3.2
text('TICKETS', .40, (0, -d - .072, 2.55), UP, lit, .012, GLOW)
for x in (-1, 1): text('TICKETS', .29, (x * (w + .070), 0, 2.55), Matrix.Rotation(x * math.pi / 2, 4, 'Z') @ UP, lit, .010, GLOW)
bulb, nt, b = mat('bulb'); b.inputs['Base Color'].default_value = (1, .9, .7, 1); b.inputs['Emission Color'].default_value = (1, .74, .36, 1); b.inputs['Emission Strength'].default_value = 7; BULBS = []
def ball(p): bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=.021, matrix=Matrix.Translation(p)); me = bpy.data.meshes.new('l'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('l', me); me.materials.append(bulb); [setattr(f, 'use_smooth', True) for f in me.polygons]; sc.collection.objects.link(o); BULBS.append(o)
for i in range(17): x = -.96 + i * .12; ball((x, -d - .075, 2.345)); ball((x, -d - .075, 2.765))
for z in (2.45, 2.55, 2.65): ball((-.90, -d - .075, z)); ball((.90, -d - .075, z))
lamp, nt, b = mat('lamp'); b.inputs['Emission Color'].default_value = (1, .60, .26, 1); b.inputs['Emission Strength'].default_value = 4; LAMP = [box(-.5, .5, -.30, .30, 2.20, 2.225, lamp, 0, [])]
glass, nt, b = mat('glass'); b.inputs['Base Color'].default_value = (.55, .62, .60, 1); b.inputs['Roughness'].default_value = .06; b.inputs['Alpha'].default_value = .16; GL = []
hole = [(.13 * math.cos(a), 1.16 + .13 * math.sin(a)) for a in [math.pi * i / 10 for i in range(11)]]; pane = [(R, 1.085), *arc, (-R, 1.085), (-.13, 1.085), *hole[::-1], (.13, 1.085)]
bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, -d + .02, z)) for x, z in pane]); bmesh.ops.triangulate(bm, faces=[f]); me = bpy.data.meshes.new('g'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('g', me); me.materials.append(glass); sc.collection.objects.link(o); GL.append(o)
for x in (-1, 1):
    X = x * (w - .02); bm = bmesh.new(); q = [bm.verts.new((X, y, z)) for y, z in ((-d + .1, 1.03), (d - .1, 1.03), (d - .1, 2.10), (-d + .1, 2.10))]; bm.faces.new(q); me = bpy.data.meshes.new('g'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('g', me); me.materials.append(glass); sc.collection.objects.link(o); GL.append(o)
def join(L, name):
    for o in bpy.context.selected_objects: o.select_set(False)
    for o in L: o.select_set(True)
    bpy.context.view_layer.objects.active = L[0]
    if len(L) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = o.data.name = name; return o
box_ = join(S, 'booth'); T = [join(GLOW, 'letters'), join(BULBS, 'bulbs'), join(LAMP, 'lamp'), join(GL, 'glass')]
# ---------- one picture for all the boards
for o in bpy.context.selected_objects: o.select_set(False)
box_.select_set(True); bpy.context.view_layer.objects.active = box_; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.0015, area_weight=0); bpy.ops.uv.pack_islands(margin=.0015); bpy.ops.object.mode_set(mode='OBJECT')
for o in T: o.hide_render = True
SIZE = 2048; pics = {}; sc.world = bpy.data.worlds.new('w'); sc.world.light_settings.distance = .5
def bake(kind, name, data, **k):
    im = bpy.data.images.new(name, SIZE, SIZE, alpha=False, float_buffer=False); im.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; pics[name] = im
    for s in box_.data.materials: n = s.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; s.node_tree.nodes.active = n
    sc.cycles.samples = 48 if kind == 'AO' else 8; bpy.ops.object.bake(type=kind, margin=6, use_clear=True, **k); return im
import numpy as np
bake('DIFFUSE', 'col', False, pass_filter={'COLOR'}); bake('ROUGHNESS', 'rough', True); bake('NORMAL', 'nor', True); bake('AO', 'ao', True)
# what its own lamps throw onto it, kept as a picture that shines: so it glows at dusk without a lamp in the scene
pl = bpy.data.objects.new('p', bpy.data.lights.new('p', 'POINT')); pl.data.energy = 9; pl.data.color = (1, .60, .27); pl.data.shadow_soft_size = .12; pl.location = (0, -.05, 2.0); sc.collection.objects.link(pl)
for o in T[:3]: o.hide_render = False
sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0; SIZE0, SIZE = SIZE, 1024; im = bpy.data.images.new('glow', 1024, 1024, alpha=False); pics['glow'] = im
for q_ in box_.data.materials: n = q_.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; q_.node_tree.nodes.active = n
sc.cycles.samples = 220; bpy.ops.object.bake(type='DIFFUSE', margin=4, use_clear=True, pass_filter={'DIRECT', 'INDIRECT', 'COLOR'}); im.scale(512, 512); im.filepath_raw = os.path.join(OUT, 'booth-glow.png'); im.file_format = 'PNG'; im.save(); SIZE = SIZE0
for o in T[:3]: o.hide_render = True
def px(im): a = np.empty(SIZE * SIZE * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(SIZE, SIZE, 4)
def put(im, a): im.pixels.foreach_set(a.ravel()); im.update()
ao = np.clip(px(pics['ao'])[..., :1], 0, 1); c = px(pics['col']); c[..., :3] *= .30 + .70 * ao ** .8; put(pics['col'], c); r = px(pics['rough']); g = np.ones_like(r); g[..., 0] = ao[..., 0]; g[..., 1] = r[..., 0]; g[..., 2] = 0; put(pics['rough'], g)
for n in ('col', 'rough', 'nor'): im = pics[n]; im.scale(1024, 1024) if n != 'col' else None; im.filepath_raw = os.path.join(OUT, f'booth-{n}.png'); im.file_format = 'PNG'; im.save()
m, nt, b = mat('booth'); N, L = nt.nodes, nt.links; t = N.new('ShaderNodeTexImage'); t.image = pics['col']; L.new(t.outputs[0], b.inputs['Base Color']); t = N.new('ShaderNodeTexImage'); t.image = pics['rough']; s = N.new('ShaderNodeSeparateColor'); L.new(t.outputs[0], s.inputs[0]); L.new(s.outputs[1], b.inputs['Roughness']); L.new(s.outputs[2], b.inputs['Metallic']); t = N.new('ShaderNodeTexImage'); t.image = pics['nor']; q = N.new('ShaderNodeNormalMap'); L.new(t.outputs[0], q.inputs['Color']); L.new(q.outputs[0], b.inputs['Normal']); t = N.new('ShaderNodeTexImage'); t.image = pics['glow']; L.new(t.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.0
box_.data.materials.clear(); box_.data.materials.append(m)
for f in box_.data.polygons: f.material_index = 0
for o in T: o.hide_render = False
bpy.data.objects.remove(pl)
for o in sc.objects: o.select_set(True); o.data.calc_loop_triangles(); print('FILM', o.name, len(o.data.loop_triangles), 'triangles')
f = os.path.join(ROOT, 'public/models/booth.glb'); bpy.ops.export_scene.gltf(filepath=f, use_selection=True, export_yup=True, export_animations=False, export_materials='EXPORT', export_image_format='WEBP', export_image_quality=84, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=14); print('FILM', round(os.path.getsize(f) / 1e3), 'kB')
# ---------- two pictures to look at
sc.world.use_nodes = True; bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.10, .14, .24, 1); bg.inputs[1].default_value = .35; sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sun.data.energy = .12; sun.data.color = (1, .82, .62); sun.rotation_euler = (math.radians(58), 0, math.radians(-35)); sc.collection.objects.link(sun)
bpy.ops.mesh.primitive_plane_add(size=40); fl, nt, b = mat('floor'); b.inputs['Base Color'].default_value = (.14, .13, .10, 1); bpy.context.object.data.materials.append(fl); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.render.resolution_x, sc.render.resolution_y = 900, 900; sc.view_settings.view_transform = 'AgX'; sc.render.image_settings.file_format = 'JPEG'
for n, at, to, l in (('a', (2.7, -4.6, 1.7), (0, 0, 1.55), 38), ('b', (.5, -2.35, 1.72), (0, 0, 1.75), 30)): cam.location = at; cam.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = l; sc.render.filepath = os.path.join(OUT, f'booth-{n}.jpg'); bpy.ops.render.render(write_still=True)
