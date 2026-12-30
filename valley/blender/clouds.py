"""Giant summer clouds: heaped spheres, remeshed and roughened, lit as a real scattering volume. blender -b -P blender/clouds.py -- <seed> <kind> <w> <h>"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
A = sys.argv[sys.argv.index('--') + 1:]
seed, kind, W, H = int(A[0]), A[1], int(A[2]), int(A[3])
reset()
R = random.Random(seed)
S = bpy.context.scene
# x across, z up, the camera looks along +y
puffs = []
if kind == 'tower':
    for i in range(46):
        t = R.random()
        spread = 5.8 * (1 - t) ** 1.1 + 1.0
        r = 0.85 + 0.75 * (1 - abs(t - 0.45)) * R.uniform(0.7, 1.25)
        puffs.append((R.gauss(0, 0.42) * spread + math.sin(t * 5 + seed) * 0.7, R.gauss(0, 0.35) * spread * 0.6, 0.7 + t * 7.4, r))
elif kind == 'bank':
    for i in range(70):
        x = R.uniform(-1, 1)
        top = (1 - x * x) ** 0.5 * (1.7 + 1.3 * noise.noise(Vector((x * 2.6 + seed, 0, 0)))) + 0.3
        puffs.append((x * 9.2, R.gauss(0, 0.8), 0.45 + top * R.random() ** 0.8, R.uniform(0.6, 1.25)))
else:
    for i in range(22):
        x = R.uniform(-1, 1)
        puffs.append((x * 3.4, R.gauss(0, 0.5), 0.4 + (1 - x * x) * 1.5 * R.random(), R.uniform(0.45, 0.9)))
kids, tiny = [], []
for x, y, z, r in puffs:
    for k in range(9 if kind != 'small' else 7):
        a, u = R.uniform(0, 6.283), R.uniform(-0.25, 1)
        c = math.sqrt(1 - u * u)
        s = r * R.uniform(0.28, 0.55)
        q = (x + math.cos(a) * c * r * 0.86, y + math.sin(a) * c * r * 0.86, z + u * r * 0.86, s)
        kids.append(q)
        for g in range(7):
            a, u = R.uniform(0, 6.283), R.uniform(-0.3, 1)
            c = math.sqrt(1 - u * u)
            tiny.append((q[0] + math.cos(a) * c * s * 0.9, q[1] + math.sin(a) * c * s * 0.9, q[2] + u * s * 0.9, s * R.uniform(0.25, 0.52)))
import bmesh


def ball(sub):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    bm.verts.index_update()
    r = np.array([v.co[:] for v in bm.verts]), np.array([[v.index for v in f.verts] for f in bm.faces])
    bm.free()
    return r


V, F, n = [], [], 0
for group, sub in ((puffs + kids, 3), (tiny, 2)):
    bv, bf = ball(sub)
    for x, y, z, r in group:
        V.append(bv * r + (x, y, z))
        F.append(bf + n)
        n += len(bv)
V, F = np.concatenate(V), np.concatenate(F)
me = bpy.data.meshes.new('cloud')
me.from_pydata(V.tolist(), [], F.tolist())
o = bpy.data.objects.new('cloud', me)
S.collection.objects.link(o)
only(o)
size = max(v.co.x for v in me.vertices) - min(v.co.x for v in me.vertices)
def remesh(n):
    m = o.modifiers.new('r', 'REMESH')
    m.mode, m.voxel_size = 'VOXEL', size / n


remesh(220)
for scale, amt in ((0.62, 0.20), (0.26, 0.11), (0.11, 0.05)):
    t = bpy.data.textures.new('n', 'VORONOI')
    t.noise_scale, t.distance_metric, t.noise_intensity = scale, 'DISTANCE', 1.0
    d = o.modifiers.new('d', 'DISPLACE')
    d.texture, d.texture_coords, d.strength, d.mid_level = t, 'LOCAL', -amt, 0.55
    remesh({0.62: 300, 0.26: 380, 0.11: 420}[scale])
for name in [x.name for x in o.modifiers]:
    bpy.ops.object.modifier_apply(modifier=name)
P = np.empty(len(o.data.vertices) * 3, np.float32)
o.data.vertices.foreach_get('co', P)
P = P.reshape(-1, 3)
low = P[:, 2] < 0.35                                  # the flat, softly rippled base every fair-weather cloud has
P[low, 2] = 0.35 + (P[low, 2] - 0.35) * 0.16
o.data.vertices.foreach_set('co', P.ravel())
mat = bpy.data.materials.new('v')
mat.use_nodes = True
N, L = mat.node_tree.nodes, mat.node_tree.links
N.clear()
out, vol = N.new('ShaderNodeOutputMaterial'), N.new('ShaderNodeVolumeScatter')
vol.inputs['Color'].default_value = (1, 1, 1, 1)
vol.inputs['Density'].default_value = 5.5 if kind != 'small' else 7.0
vol.inputs['Anisotropy'].default_value = 0.35
L.new(vol.outputs[0], out.inputs['Volume'])
o.data.materials.clear()
o.data.materials.append(mat)
lo, hi = P.min(0), P.max(0)
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
sun.data.energy, sun.data.angle, sun.data.color = 4.6, 0.02, (1, 0.93, 0.82)
sun.rotation_euler = Vector((0.80, 0.62, -0.62)).to_track_quat('-Z', 'Y').to_euler()     # from the upper left, over the viewer's shoulder
S.collection.objects.link(sun)
w = bpy.data.worlds.new('w')
S.world = w
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.30, 0.52, 0.95, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = 0.62
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
S.collection.objects.link(cam)
S.camera = cam
cam.data.type = 'ORTHO'
cx, cz = (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2
need = max((hi[0] - lo[0]) * 1.03, (hi[2] - lo[2]) * 1.03 * W / H)
cam.data.ortho_scale = need
cam.location, cam.rotation_euler = (cx, -60, cz), (math.pi / 2, 0, 0)
r = S.render
r.engine = 'CYCLES'
r.resolution_x, r.resolution_y, r.film_transparent = W, H, True
c = S.cycles
pr = bpy.context.preferences.addons['cycles'].preferences
for dev in ('OPTIX', 'CUDA'):
    try:
        pr.compute_device_type = dev
        pr.get_devices()
        for d in pr.devices:
            d.use = d.type == dev
        c.device = 'GPU'
        break
    except Exception as e:
        print(e)
c.use_adaptive_sampling, c.adaptive_threshold = True, 0.04
c.samples, c.use_denoising, c.volume_bounces, c.max_bounces = 48, True, 14, 14
S.view_settings.view_transform = 'Standard'
r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = 'PNG', 'RGBA', '16'
r.filepath = os.path.join(OUT, f'cloud_{seed}.png')
bpy.ops.render.render(write_still=True)
import time
print('CLOUD', round(time.process_time()), 's', seed, kind, len(P), 'aspect', W / H)
