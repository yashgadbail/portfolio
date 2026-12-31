# The title of the opening film: real letters in front of the star, in the scene, the light and the camera of dyson.py. Only the letters are rendered, with a clear background.
# blender -b source/film/dyson.blend -P blender/title.py -- <wide|tall> <first> <last> <out folder> [samples step]   frame 0 is one second before part B begins
import sys, math
A = sys.argv[sys.argv.index('--') + 1:]; NAME = A[0]; TALL = NAME == 'tall'; F0, F1, OUT_DIR = int(A[1]), int(A[2]), A[3]; SAMPLES = int((A[4:5] or ['48'])[0]); STEP = int((A[5:6] or ['1'])[0])
sys.argv = [*sys.argv[:sys.argv.index('--') + 1], 'title', OUT_DIR, '880' if TALL else '1920', '1080', str(SAMPLES)]
exec(compile(open('E:/portfolio/valley/blender/dyson.py', encoding='utf-8').read().split("if WHAT[0] == 'path'")[0], 'dyson', 'exec'))
for o in list(bpy.data.objects):
    if o.type not in ('LIGHT', 'CAMERA'): o.hide_render = True
S.render.film_transparent = True; S.compositing_node_group = None; S.render.image_settings.color_mode = 'RGBA'
# where the camera goes through: on the line from the eye at rest to the star, as deep as the flight is at PASS seconds
PASS = 2.72; eye = np.array(PATH['B'](0)[:3]); to = unit(-eye); deep = (np.array(PATH['B'](PASS)[:3]) - eye) @ to; mid = eye + to * deep
scene_at('B', 0); M = co.matrix_world.copy(); X, Y = np.array(M.col[0][:3]), np.array(M.col[1][:3])
through = np.array(PATH['B'](PASS)[:3]) - mid; say('depth', round(float(deep), 2), 'the flight crosses at', round(float(through @ X), 2), round(float(through @ Y), 2), 'the star reaches to', round(3.1 / np.linalg.norm(eye) * float(deep), 2))
m = bpy.data.materials.new('letters'); m.use_nodes = True; m.node_tree.nodes.clear(); N = Nodes(m.node_tree); rough = N('ShaderNodeTexNoise', ins={'Vector': N('ShaderNodeTexCoord').outputs['Object'], 'Scale': 3.0, 'Detail': 6.0}).outputs[0]
N('ShaderNodeOutputMaterial', ins={0: N('ShaderNodeBsdfPrincipled', ins={'Base Color': (0.80, 0.74, 0.66, 1), 'Metallic': 0.80, 'Roughness': N.math('MULTIPLY_ADD', rough, 0.24, 0.30)}).outputs[0]})
font = bpy.data.fonts.load('E:/portfolio/valley/source/film/title.ttf')
def word(t, x, y, cap, align, gap=1.06):
    """cap: height of a capital; x, y: from the middle of the picture, y at the foot of the letters"""
    c = bpy.data.curves.new(t, 'FONT'); c.body = t; c.font = font; c.size = cap / 0.686; c.space_character = gap; c.align_x = align; c.align_y = 'BOTTOM_BASELINE'; c.extrude = cap * 0.085; c.bevel_depth = cap * 0.010; c.bevel_resolution = 3; c.resolution_u = 24
    o = bpy.data.objects.new(t, c); S.collection.objects.link(o); o.data.materials.append(m); k = M.copy(); k.translation = Vector(mid + X * x + Y * y); o.matrix_world = k; bpy.context.view_layer.update(); say(t, 'wide', round(o.dimensions.x, 2), 'high', round(o.dimensions.y, 2)); return o
if TALL: word('THE', 0, 3.72, 0.40, 'CENTER', 1.5); word('LAST', 0, 2.05, 1.30, 'CENTER'); word('STAR', 0, -3.35, 1.30, 'CENTER')
else: word('THE', -6.46, 0.90, 0.37, 'LEFT', 1.5); word('LAST', -1.92, -0.62, 1.44, 'RIGHT'); word('STAR', 1.92, -0.62, 1.44, 'LEFT')
# the light: the star from behind along all edges, a soft one from where the camera stands for the fronts. It comes up as if the star itself opened its eyes
key = lamp('key', 'AREA', eye + Y * 7 - X * 5 - to * 2, mid, 1.0, (1.0, 0.86, 0.66), 7); key.visible_camera = False
near = lamp('near', 'POINT', mid - to * 3.4, mid, 1.0, (1.0, 0.60, 0.24), 1.6); near.visible_camera = False      # what the star itself throws onto the fronts: gold, brightest in the middle
def light(t):
    heart.data.energy = 60000 * smooth(0.35, 1.5, t); near.data.energy = 2300 * smooth(0.5, 1.7, t); key.data.energy = 3300 * smooth(0.9, 2.1, t); bpy.data.objects['cool'].data.energy = 9000 * smooth(0.35, 1.5, t); bpy.data.objects['rim'].data.energy = 6000 * smooth(0.35, 1.5, t)
S.render.image_settings.file_format = 'PNG'; S.render.use_motion_blur = True; S.render.motion_blur_shutter = 0.5; co.rotation_mode = 'QUATERNION'; was = None; S.frame_start, S.frame_end, S.frame_step = F0, F1, STEP
for f in range(F0 - 1, F1 + 2):
    t = f / 30; scene_at('B', max(t - 1, 0)); S.view_settings.exposure = 0.30 - 0.55 * smooth(12.5, 24, 30.9); q = co.matrix_world.to_quaternion(); q = -q if was and was.dot(q) < 0 else q; was = q; co.location = co.matrix_world.translation; co.rotation_quaternion = q; light(t)
    for o, k in ((co, 'location'), (co, 'rotation_quaternion'), (cam, 'lens'), *((bpy.data.objects[n].data, 'energy') for n in ('heart', 'near', 'key', 'cool', 'rim'))): o.keyframe_insert(k, frame=f)
cam.dof.use_dof = False; S.render.filepath = f'{OUT_DIR}/{NAME}_####.png'; bpy.ops.render.render(animation=True); say('done')
