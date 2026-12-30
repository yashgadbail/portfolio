# The opening film: materials, light and camera for the Dyson sphere that blender/dyson_build.py has made.
# blender -b source/film/dyson.blend -P blender/dyson.py -- <shots> <out folder> [width height samples]
import bpy, sys, math, time, numpy as np
from mathutils import Matrix, Vector
A = sys.argv[sys.argv.index('--') + 1:]; WHAT = A[0].split(','); OUT = A[1]; W, H, SPP = (int(x) for x in (A[2:5] or (960, 540, 48))); T0 = time.time(); S = bpy.context.scene; R, STAR = 10.0, 3.1; OB = bpy.data.objects
say = lambda *a: print('FILM', round(time.time() - T0, 1), *a, flush=True); unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)
SKIM0, SKIM1 = unit(np.array([-0.75, -0.55, 0.36])), unit(np.array([0.05, -0.93, 0.36]))
def wear(m, *names):
    for n in names: OB[n].data.materials.clear(); OB[n].data.materials.append(m)
# ------------------------------------------------------------------ materials
class Nodes:
    def __init__(s, t): s.t = t
    def __call__(s, kind, **k):
        n = s.t.nodes.new(kind)
        for a_, v in k.items():
            if a_ == 'ins':
                for i, x in v.items(): so = n.inputs[i]; (s.t.links.new(x, so) if hasattr(x, 'is_output') else setattr(so, 'default_value', x))
            else: setattr(n, a_, v)
        return n
    def math(s, op, *x, clamp=False): return s('ShaderNodeMath', operation=op, use_clamp=clamp, ins=dict(enumerate(x))).outputs[0]
    def ramp(s, x, lo, hi, a=0.0, b=1.0): return s('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP', ins={'Value': x, 'From Min': lo, 'From Max': hi, 'To Min': a, 'To Max': b}).outputs[0]
    def mix(s, f, x, y): return s('ShaderNodeMix', data_type='RGBA', ins={0: f, 6: x, 7: y}).outputs[2]
def material(name): m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes.clear(); return m, Nodes(m.node_tree)
def metal(name, hot, plain=False, lit=False):
    m, N = material(name); pl = N('ShaderNodeAttribute', attribute_name='place').outputs['Vector']; own, edge, box_ = N('ShaderNodeSeparateXYZ', ins={0: N('ShaderNodeAttribute', attribute_name='tag').outputs['Vector']}).outputs; big = N('ShaderNodeTexNoise', ins={'Vector': pl, 'Scale': 5.0, 'Detail': 6.0, 'Roughness': 0.65}).outputs[0]; fine = N('ShaderNodeTexNoise', ins={'Vector': pl, 'Scale': 60.0, 'Detail': 4.0, 'Roughness': 0.6}).outputs[0]
    line = N.ramp(N('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE', ins={'Vector': pl, 'Scale': 9.0, 'Randomness': 0.55}).outputs[0], 0.004, 0.022); v2 = N('ShaderNodeTexVoronoi', distance='CHEBYCHEV', feature='F1', ins={'Vector': pl, 'Scale': 26.0, 'Randomness': 0.8}); tone = N('ShaderNodeSeparateColor', ins={0: v2.outputs['Color']}).outputs[0]
    shade = N.math('ADD', N.math('MULTIPLY', own, 0.45), N.math('ADD', N.math('MULTIPLY', tone, 0.28), N.math('MULTIPLY', big, 0.40))); col = N.mix(shade, (0.050, 0.054, 0.062, 1), (0.30, 0.295, 0.285, 1)); col = N.mix(N.ramp(big, 0.55, 0.74, 0, 0.55), col, (0.13, 0.085, 0.055, 1)); col = N.mix(N.math('MULTIPLY', edge, hot), col, (1.0, 0.46, 0.13, 1))
    if plain: col = N.mix(N.math('MULTIPLY', edge, hot), N.mix(big, (0.060, 0.064, 0.072, 1), (0.115, 0.118, 0.124, 1)), (1.0, 0.46, 0.13, 1))
    rough_ = N.math('MULTIPLY_ADD', fine, 0.14, 0.20) if plain else N.math('ADD', N.math('MULTIPLY_ADD', tone, 0.16, 0.26), N.math('MULTIPLY', fine, 0.20)); hgt = N.math('ADD', N.math('MULTIPLY', line, 0.7), N.math('ADD', N.math('MULTIPLY', tone, 0.55), N.math('MULTIPLY', fine, 0.12))); p = N('ShaderNodeBsdfPrincipled', ins={'Base Color': col, 'Metallic': 0.92, 'Roughness': rough_, 'Normal': N('ShaderNodeBump', ins={'Strength': 0.10 if plain else 0.55, 'Distance': 0.002 if plain else 0.006, 'Height': fine if plain else hgt}).outputs[0]}); 
    if lit:
        X, Y, Z = N('ShaderNodeSeparateXYZ', ins={0: pl}).outputs; u, v = N.math('MULTIPLY', N.math('ADD', X, Z), 20.0), N.math('MULTIPLY', Y, 13.0); cell = N('ShaderNodeCombineXYZ', ins={0: N.math('FLOOR', u), 1: N.math('FLOOR', v)}).outputs[0]; on = N.math('GREATER_THAN', N('ShaderNodeTexWhiteNoise', noise_dimensions='2D', ins={'Vector': cell}).outputs['Value'], 0.965); inside = N.math('MULTIPLY', N.math('LESS_THAN', N.math('ABSOLUTE', N.math('SUBTRACT', N.math('FRACT', u), 0.5)), 0.36), N.math('LESS_THAN', N.math('ABSOLUTE', N.math('SUBTRACT', N.math('FRACT', v), 0.5)), 0.22)); p.inputs['Emission Color'].default_value = (1.0, 0.80, 0.52, 1); N.t.links.new(N.math('MULTIPLY', N.math('MULTIPLY', on, inside), 5.0), p.inputs['Emission Strength']); m.cycles.emission_sampling = 'NONE'
    N('ShaderNodeOutputMaterial', ins={0: p.outputs[0]}); return m
wear(metal('metal', 0.8), 'plates', 'hubs'); wear(metal('ring', 0.2, lit=True), 'ring0', 'ring1'); wear(metal('bone', 0.08), 'bones'); wear(metal('frame', 0.12, True), 'frames')
# glass: tinted slabs with a thin coating and fine gold lines in them. Light on its way to other things passes straight through, only the eye sees the refraction
m, N = material('glass'); pl = N('ShaderNodeAttribute', attribute_name='place').outputs['Vector']; own, two, _z = N('ShaderNodeSeparateXYZ', ins={0: N('ShaderNodeAttribute', attribute_name='tag').outputs['Vector']}).outputs; X_, Y_, _q = N('ShaderNodeSeparateXYZ', ins={0: pl}).outputs; tint = N('ShaderNodeValToRGB', ins={0: own}); cr = tint.color_ramp; cr.elements[0].color = (0.16, 0.165, 0.17, 1); cr.elements[1].color = (0.90, 0.88, 0.84, 1); e = cr.elements.new(0.40); e.color = (0.38, 0.37, 0.35, 1); e = cr.elements.new(0.82); e.color = (0.62, 0.58, 0.52, 1); e = cr.elements.new(0.90); e.color = (0.80, 0.50, 0.20, 1); e = cr.elements.new(0.94); e.color = (0.80, 0.78, 0.74, 1)
lines = None
for a_ in (0, 60, 120): x = N.math('ADD', N.math('MULTIPLY', X_, math.cos(math.radians(a_)) * 6.0), N.math('MULTIPLY', Y_, math.sin(math.radians(a_)) * 6.0)); l = N.math('LESS_THAN', N.math('ABSOLUTE', N.math('SUBTRACT', N.math('FRACT', x), 0.5)), 0.0042); lines = l if lines is None else N.math('MAXIMUM', lines, l)
smear = N('ShaderNodeTexNoise', ins={'Vector': pl, 'Scale': 7.0, 'Detail': 6.0, 'Roughness': 0.7}).outputs[0]; gl = N('ShaderNodeBsdfPrincipled', ins={'Base Color': tint.outputs[0], 'Transmission Weight': 1.0, 'IOR': 1.46, 'Roughness': 0.0, 'Thin Film Thickness': N.math('MULTIPLY_ADD', two, 160.0, 300.0), 'Thin Film IOR': 1.38}); wire = N('ShaderNodeBsdfPrincipled', ins={'Base Color': (0.95, 0.62, 0.26, 1), 'Metallic': 1.0, 'Roughness': 0.30})
lp = N('ShaderNodeLightPath'); seen_ = N('ShaderNodeMixShader', ins={0: lines, 1: gl.outputs[0], 2: wire.outputs[0]}); free = N('ShaderNodeBsdfTransparent', ins={0: N.mix(0.25, tint.outputs[0], (1, 1, 1, 1))}); N('ShaderNodeOutputMaterial', ins={0: N('ShaderNodeMixShader', ins={0: N.math('MAXIMUM', lp.outputs['Is Shadow Ray'], lp.outputs['Is Diffuse Ray']), 1: seen_.outputs[0], 2: free.outputs[0]}).outputs[0]}); wear(m, 'panes')
RINGS = [OB['ring0'], OB['ring1']]; RINGS[0].rotation_euler = (1.28, 0.10, 0.4); RINGS[1].rotation_euler = (1.36, -0.22, 0.4)
# the star: a surface that boils, and a lamp of the same size that does the lighting
m, N = material('star'); g = N('ShaderNodeTexCoord').outputs['Object']; LOOPED = [N('ShaderNodeValue') for _ in range(3)]; boil = lambda w: N.math('ADD', N.math('MULTIPLY', N('ShaderNodeTexNoise', noise_dimensions='4D', ins={'Vector': g, 'W': w.outputs[0], 'Scale': 5.5, 'Detail': 9.0, 'Roughness': 0.66, 'Distortion': 0.5}).outputs[0], 0.7), N.math('MULTIPLY', N('ShaderNodeTexNoise', noise_dimensions='4D', ins={'Vector': g, 'W': w.outputs[0], 'Scale': 0.9, 'Detail': 3.0}).outputs[0], 0.4)); fire = N('ShaderNodeMix', data_type='FLOAT', ins={0: LOOPED[2].outputs[0], 2: boil(LOOPED[0]), 3: boil(LOOPED[1])}).outputs[0]; LOOPED[2].outputs[0].default_value = 0
face = N.math('SUBTRACT', 1.0, N('ShaderNodeLayerWeight', ins={0: 0.5}).outputs['Facing']); limb = N.math('POWER', face, 0.55); grain = N.ramp(fire, 0.40, 0.70); c = N('ShaderNodeValToRGB', ins={0: N.math('MULTIPLY', limb, N.math('MULTIPLY_ADD', grain, 0.35, 0.65))}); cr = c.color_ramp; cr.elements[0].color = (1.0, 0.24, 0.020, 1); cr.elements[1].color = (1.0, 0.80, 0.42, 1); q = cr.elements.new(0.45); q.color = (1.0, 0.50, 0.10, 1)
N('ShaderNodeOutputMaterial', ins={0: N('ShaderNodeEmission', ins={0: c.outputs[0], 1: N.math('MULTIPLY', N.math('MULTIPLY_ADD', limb, 17.0, 3.0), N.math('MULTIPLY_ADD', grain, 0.62, 0.55))}).outputs[0]}); m.cycles.emission_sampling = 'NONE'
bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=STAR); st = bpy.context.object; st.data.materials.append(m); bpy.ops.object.shade_smooth(); st.visible_shadow = False; st.visible_diffuse = False
def lamp(name, kind_, pos, aim, power, color, size):
    l = bpy.data.lights.new(name, kind_); l.energy = power; l.color = color; setattr(l, 'size' if kind_ == 'AREA' else 'shadow_soft_size', size); o = bpy.data.objects.new(name, l); o.location = pos; o.rotation_euler = (Vector(aim) - o.location).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o); o.visible_volume_scatter = kind_ == 'POINT'; return o
heart = lamp('heart', 'POINT', (0, 0, 0), (0, 0, 1), 7600, (1.0, 0.58, 0.24), STAR); heart.visible_camera = False
for o in (lamp('cool', 'AREA', (-34, -20, 26), (0, 0, 0), 15000, (0.62, 0.80, 1.0), 20), lamp('rim', 'AREA', (30, 34, 10), (0, 0, 0), 9000, (0.50, 0.72, 1.0), 14)): o.visible_glossy = False; o.visible_transmission = False; o.visible_camera = False
# space
wd = bpy.data.worlds.new('night'); S.world = wd; wd.use_nodes = True; wd.node_tree.nodes.clear(); N = Nodes(wd.node_tree); d = N('ShaderNodeTexCoord').outputs['Generated']; rot = N('ShaderNodeMapping', vector_type='POINT', ins={0: d}); rot.inputs['Rotation'].default_value = (math.radians(62), math.radians(14), math.radians(-48)); sk = N('ShaderNodeTexEnvironment', image=bpy.data.images.load('E:/portfolio/valley/source/sky/eso0932a.jpg'), ins={0: rot.outputs[0]}).outputs[0]; 
nd = N('ShaderNodeVectorMath', operation='NORMALIZE', ins={0: N('ShaderNodeNewGeometry').outputs['Incoming']}).outputs[0]; sky_ = N('ShaderNodeBackground', ins={0: N('ShaderNodeGamma', ins={0: sk, 1: 1.2}).outputs[0], 1: 1.0}).outputs[0]
for dr, a0, a1, col, pw in (((-34, -20, 26), 0.84, 1.0, (0.60, 0.80, 1.0, 1), 8.0), ((30, 34, 10), 0.80, 1.0, (0.45, 0.70, 1.0, 1), 9.0), ((-8, -30, -26), 0.60, 1.0, (0.35, 0.50, 0.80, 1), 0.5)):
    v = unit(dr); dot = N('ShaderNodeVectorMath', operation='DOT_PRODUCT', ins={0: nd, 1: tuple(-v)}).outputs['Value']; blob = N('ShaderNodeBackground', ins={0: col, 1: N.math('MULTIPLY', N.math('POWER', N.ramp(dot, a0, a1), 2.2), N.math('MULTIPLY', pw, N('ShaderNodeLightPath').outputs['Is Glossy Ray']))}).outputs[0]; sky_ = N('ShaderNodeAddShader', ins={0: sky_, 1: blob}).outputs[0]
N('ShaderNodeOutputWorld', ins={0: sky_})
# ------------------------------------------------------------------ camera and picture
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); S.collection.objects.link(co); S.camera = co; cam.sensor_fit = 'VERTICAL'; cam.clip_start = 0.002; cam.clip_end = 3000
def put(eye, look, fov, up=(0, 0, 1), focus=None, blur=0.0):
    e, l, v = Vector(eye), Vector(look), Vector(up); f = (l - e).normalized(); r = f.cross(v).normalized(); w = r.cross(f); co.matrix_world = Matrix(((r.x, w.x, -f.x, e.x), (r.y, w.y, -f.y, e.y), (r.z, w.z, -f.z, e.z), (0, 0, 0, 1))); cam.angle = math.radians(float(fov)); cam.dof.use_dof = bool(blur > 0); cam.dof.focus_distance = float(focus or 30); cam.dof.aperture_fstop = float(cam.lens / 1000 / max(2 * blur, 1e-6))
S.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices(); [setattr(x, 'use', x.type == 'OPTIX') for x in pr.devices]; y = S.cycles; y.device = 'GPU'; y.samples = SPP; y.use_adaptive_sampling = True; y.adaptive_threshold = 0.03; y.use_denoising = True; y.denoiser = 'OPENIMAGEDENOISE'; y.denoising_use_gpu = True; y.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; y.denoising_prefilter = 'ACCURATE'; y.max_bounces = 7; y.diffuse_bounces = 2; y.glossy_bounces = 4; y.transmission_bounces = 6; y.transparent_max_bounces = 16; y.volume_bounces = 0; y.sample_clamp_indirect = 6; S.render.use_persistent_data = True
S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = W, H, 100; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = 0.35
g = bpy.data.node_groups.new('film', 'CompositorNodeTree'); S.compositing_node_group = g; N = Nodes(g); g.interface.new_socket(name='Image', in_out='OUTPUT', socket_type='NodeSocketColor'); q = N('CompositorNodeGlare', ins={'Image': N('CompositorNodeRLayers').outputs['Image'], 'Type': 'Bloom', 'Threshold': 1.6, 'Strength': 0.38, 'Size': 0.8, 'Tint': (1.0, 0.72, 0.38, 1.0), 'Quality': 'High', 'Clamp': True, 'Maximum': 30.0}); g.links.new(q.outputs['Image'], N('NodeGroupOutput').inputs[0])
def over(t, h, X=SKIM0, Y=SKIM1): w_ = math.acos(X @ Y); return unit(X * math.sin((1 - t) * w_) + Y * math.sin(t * w_)) * (R + h)
# the film, one take: A out of the dark, low over the panes, back to the whole of it; L a loop that can go on for as long as the page is loading; B through the opening into the star
FPS, LONG = 30, {'A': 11.5, 'L': 6.0, 'B': 5.0}; HOME = np.array([13.6, -26.6, 8.0]); AT = np.array([0.0, 0.0, 0.0]); GATE = unit(np.array(S['gate'])); OUT_ = unit(np.array([0.30, -0.90, 0.34]))
KEYS = {   # seconds, eye, looks at, angle of view, focus (0: far), softness
 'A': [(-1.0, over(-0.42, 6.2), over(0.55, 3.6), 52, 0, 0), (0.0, over(-0.30, 4.4), over(0.55, 2.1), 52, 0, 0), (2.2, over(0.02, 1.35), over(0.42, -0.6), 52, 1.9, 0.006), (4.0, over(0.30, 0.78), over(0.44, -1.2), 52, 1.3, 0.006), (5.7, over(0.62, 0.95), over(0.80, -2.2), 53, 1.7, 0.005), (7.2, over(1.0, 2.2), OUT_ * 5.0, 52, 4, 0.003), (9.2, unit([0.36, -0.86, 0.33]) * 20.5, np.array([0.3, -0.4, 0.4]), 50, 0, 0), (11.5, HOME, AT, 48, 0, 0)],
 'B': [(0.0, HOME, AT, 48, 0, 0), (2.0, HOME * 0.80 + GATE * 1.6, np.array([0.3, 0, 0.15]), 50, 0, 0), (3.5, GATE * 10.6, np.zeros(3), 58, 0, 0), (5.0, GATE * 3.9, np.zeros(3), 68, 0, 0), (5.6, GATE * 3.3, np.zeros(3), 70, 0, 0)]}
SIDE = -unit(np.cross(SKIM0, SKIM1))                                                  # what is right for the camera stays right from the first picture to the last, so it never rolls
def spline(T, Y, still0=False, still1=False):
    """a curve through all points whose speed and acceleration never jump"""
    T, Y = np.array(T, float), np.array(Y, float); n = len(T); h = np.diff(T); M = np.eye(n); q = np.zeros_like(Y)
    for i in range(1, n - 1): M[i, i - 1], M[i, i], M[i, i + 1] = h[i - 1], 2 * (h[i - 1] + h[i]), h[i]; q[i] = 6 * ((Y[i + 1] - Y[i]) / h[i] - (Y[i] - Y[i - 1]) / h[i - 1])
    if still0: M[0, 0], M[0, 1] = 2 * h[0], h[0]; q[0] = 6 * (Y[1] - Y[0]) / h[0]
    if still1: M[-1, -1], M[-1, -2] = 2 * h[-1], h[-1]; q[-1] = -6 * (Y[-1] - Y[-2]) / h[-1]
    m_ = np.linalg.solve(M, q)
    def at(t): t = max(t, T[0]) if still0 else t; t = min(t, T[-1]) if still1 else t; i = int(np.clip(np.searchsorted(T, t) - 1, 0, n - 2)); a, b = T[i + 1] - t, t - T[i]; return (m_[i] * a ** 3 + m_[i + 1] * b ** 3) / (6 * h[i]) + (Y[i] / h[i] - m_[i] * h[i] / 6) * a + (Y[i + 1] / h[i] - m_[i + 1] * h[i] / 6) * b
    return at
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a)))); PATH = {k: spline([q[0] for q in v], [[*q[1], *q[2], q[3], 1 / (q[4] or 60), q[5]] for q in v], k == 'B', k == 'A') for k, v in KEYS.items()}; BOILS, RISE = 0.055, None
def scene_at(part, t):
    """everything that moves, at t seconds of a part; seconds of the whole film without the loop: T"""
    if part == 'L': eye, look, fov, foc, soft = HOME, AT, 48, 60, 0
    else: x = PATH[part](t); eye, look, fov, foc, soft = x[:3], x[3:6], x[6], 1 / max(x[7], 1e-3), max(0, x[8])
    T = {'A': t, 'L': 11.5, 'B': 11.5 + t}[part]; put(eye, look, fov, up=np.cross(SIDE, unit(np.array(look) - eye)), focus=foc, blur=soft)
    run = t if part == 'L' else 0; LOOPED[0].outputs[0].default_value = T * BOILS + run * BOILS; LOOPED[1].outputs[0].default_value = T * BOILS + (run - 6) * BOILS; LOOPED[2].outputs[0].default_value = run / 6
    for o, z, step in zip(RINGS, (0.4, 0.4), (360 / 72, 360 / 96)): o.rotation_euler[2] = z + math.radians(step) * (T + run) / 6
    S.view_settings.exposure = 0.30 - 0.55 * smooth(12.5, 24, np.linalg.norm(eye)) + (smooth(3.3, 5.0, t) * 4.5 if part == 'B' else 0)
def still(n):
    if n[0] in 'ALB' and n[1:].replace('.', '').isdigit(): return scene_at(n[0], float(n[1:]))
    if n == 'wide': put((15.5, -36.5, 9.5), (0, 0, 0.2), 40)
    if n == 'near': put((9.5, -17.5, 6.0), (1.2, 0, 0.6), 50)
    if n == 'skim': e, l = over(0.30, 0.62), over(0.47, -0.9); put(e, l, 50, up=unit(e), focus=1.35, blur=0.006)
if WHAT[0] == 'path':                                                                 # how evenly the camera moves: speed relative to the distance of what it sees, and turning
    for part in 'AB':
        P = [];
        for f in range(int(LONG[part] * FPS) + 1): scene_at(part, f / FPS); m_ = co.matrix_world; P.append((np.array(m_.translation), m_.to_quaternion(), cam.angle))
        turn = [math.degrees(P[i][1].rotation_difference(P[i + 1][1]).angle) * FPS for i in range(len(P) - 1)]; turn = [min(x, 360 * FPS - x) for x in turn]; go = [np.linalg.norm(P[i + 1][0] - P[i][0]) * FPS for i in range(len(P) - 1)]
        for t in np.arange(0, LONG[part], 0.5): i = int(t * FPS); print('FILM', part, '%.1fs speed %.2f/s turn %.1f deg/s, change of turn %.1f deg/s2, height %.2f' % (t, go[i], turn[i], abs(turn[min(i + 3, len(turn) - 1)] - turn[i]) * 10, np.linalg.norm(P[i][0]) - R))
    sys.exit()
if WHAT[0].startswith('film'):                                                       # film:A:0:345[:step]  frames of one part
    _, part, f0, f1, *st_ = WHAT[0].split(':'); S.frame_start, S.frame_end, S.frame_step = int(f0), int(f1), int((st_ or [1])[0]); S.render.fps = FPS; S.render.use_motion_blur = True; S.render.motion_blur_shutter = 0.5; cam.dof.use_dof = True; co.rotation_mode = 'QUATERNION'; was = None
    for f in range(S.frame_start - 1, S.frame_end + 2):
        scene_at(part, f / FPS); cam.dof.use_dof = True; q = co.matrix_world.to_quaternion(); q = -q if was and was.dot(q) < 0 else q; was = q; co.location = co.matrix_world.translation; co.rotation_quaternion = q
        for o, k in ((co, 'location'), (co, 'rotation_quaternion'), (cam, 'lens'), (cam.dof, 'focus_distance'), (cam.dof, 'aperture_fstop'), (S.view_settings, 'exposure'), *((r, 'rotation_euler') for r in RINGS), *((v.outputs[0], 'default_value') for v in LOOPED)): o.keyframe_insert(k, frame=f)
    S.render.dither_intensity = 1.0; S.render.image_settings.file_format = 'PNG'; S.render.use_overwrite = False; S.render.use_placeholder = True; S.render.filepath = f'{OUT}/{part}_####.png'; say('film', part, f0, f1); bpy.ops.render.render(animation=True); say('done')
else:
    S.render.image_settings.file_format = 'PNG'; say('ready')
    for w in WHAT: still(w); S.render.filepath = f'{OUT}/{w}.png'; t1 = time.time(); bpy.ops.render.render(write_still=True); say(w, 'took', round(time.time() - t1, 1))
