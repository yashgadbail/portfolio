# low plants of the forest floor, photographed from the side and a little from above: fern, lady fern, grass, seedlings
import bpy, sys, math, random, glob
from mathutils import Vector, Matrix
out = sys.argv[sys.argv.index('--') + 1]; bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; P = 'E:/portfolio/valley/source/polyhaven'
def load(f, pick=None):
    old = set(S.objects); bpy.ops.import_scene.gltf(filepath=f); L = [o for o in S.objects if o not in old and o.type == 'MESH' and (not pick or o.name.startswith(pick))]
    for o in L: w = o.matrix_world.copy(); o.parent = None; o.matrix_world = w; o.hide_render = True
    for o in [o for o in S.objects if o not in old and o not in L]: o.hide_render = True
    return L
G = {'fern': load('E:/portfolio/valley/public/models/jungle_plants.glb', 'fern_0'), 'grass': load(glob.glob(P + '/grass_medium_01/*.gltf')[0]), 'seed': load('E:/portfolio/valley/public/models/jungle_leaves.glb', 'leavesc_0')}
G['lady'] = [o for o in load('E:/portfolio/valley/public/models/jungle_plants.glb', 'lady_0')]; G['mon'] = load('E:/portfolio/valley/public/models/jungle_plants.glb', 'philo_0')
for m in bpy.data.materials:
    if not m.node_tree: continue
    nt = m.node_tree; b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None); o = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'), None)
    if not b or not o: continue
    e = nt.nodes.new('ShaderNodeEmission'); t = nt.nodes.new('ShaderNodeBsdfTransparent'); x = nt.nodes.new('ShaderNodeMixShader'); l = b.inputs['Base Color'].links; a = b.inputs['Alpha'].links
    ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 0.35; mu = nt.nodes.new('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs[0].default_value = 0.85
    if l: nt.links.new(l[0].from_socket, mu.inputs[6])
    nt.links.new(ao.outputs['Color'], mu.inputs[7]); nt.links.new(mu.outputs[2], e.inputs[0]); x.inputs[0].default_value = 1
    if a: nt.links.new(a[0].from_socket, x.inputs[0])
    nt.links.new(t.outputs[0], x.inputs[1]); nt.links.new(e.outputs[0], x.inputs[2]); nt.links.new(x.outputs[0], o.inputs[0])
el = math.radians(16); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(cam); cam.data.type = 'ORTHO'; cam.data.clip_end = 100; S.camera = cam
S.render.engine = 'CYCLES'; S.cycles.samples = 16; S.render.film_transparent = True; S.render.resolution_x = S.render.resolution_y = 1024; S.view_settings.view_transform = 'Standard'; S.render.image_settings.color_mode = 'RGBA'; S.cycles.transparent_max_bounces = 24
def size(o): c = [o.matrix_world @ Vector(v) for v in o.bound_box]; return Vector([min(v[i] for v in c) for i in range(3)]), Vector([max(v[i] for v in c) for i in range(3)])
for n, L in G.items(): print('SRC', n, [(o.name, [round(x, 2) for x in (size(o)[1] - size(o)[0])]) for o in L][:9])
G['grass'] = [o for o in G['grass'] if 'tall' not in o.name and 'LOD0' in o.name]
TILE = [('fern', 6, .34, .55, 1.10), ('grass', 46, .72, 1.5, .86), ('lady', 4, .34, .62, 1.30), ('seed', 7, .40, .8, 1.7)]
for t, (n, k, spread, sc, wide) in enumerate(TILE):
    if t and '--one' in sys.argv: continue
    R = random.Random(5 + t); made = []; cam.data.ortho_scale = wide; cam.location = Vector((0, -20 * math.cos(el), wide * .46 + 20 * math.sin(el))); cam.rotation_euler = (math.pi / 2 - el, 0, 0)
    for i in range(k):
        s = R.choice(G[n]); o = s.copy(); o.hide_render = False; S.collection.objects.link(o); a, b = size(s); w = s.matrix_world.copy(); c = Vector(((a.x + b.x) / 2, (a.y + b.y) / 2, a.z)); z = sc * R.uniform(.7, 1.05)
        o.matrix_world = Matrix.Translation((R.uniform(-spread, spread) * wide * .5, R.uniform(-.3, .3), 0)) @ Matrix.Rotation(R.uniform(0, 6.28), 4, 'Z') @ Matrix.Scale(z, 4) @ Matrix.Translation(-c) @ w; made.append(o)
    S.render.filepath = f'{out}{t}.png'; bpy.ops.render.render(write_still=True)
    for o in made: bpy.data.objects.remove(o)
