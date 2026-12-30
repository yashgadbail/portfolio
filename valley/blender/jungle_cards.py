# branches full of leaves, photographed flat from the scanned pachira: four tiles with a clean outline for the canopy
import bpy, sys, math, random, os
from mathutils import Vector, Matrix
out = sys.argv[sys.argv.index('--') + 1]; S = bpy.context.scene; bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
bpy.ops.import_scene.gltf(filepath='E:/portfolio/valley/public/models/jungle_leaves.glb'); src = {o.name: o for o in S.objects if o.type == 'MESH'}
for m in bpy.data.materials:
    nt = m.node_tree; b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not b: continue
    e = nt.nodes.new('ShaderNodeEmission'); l = b.inputs['Base Color'].links
    ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 0.7; mu = nt.nodes.new('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs[0].default_value = 0.95
    if l: nt.links.new(l[0].from_socket, mu.inputs[6])
    nt.links.new(ao.outputs['Color'], mu.inputs[7]); nt.links.new(mu.outputs[2], e.inputs[0])
    o = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); nt.links.new(e.outputs[0], o.inputs[0])
for o in src.values(): o.hide_render = True
bark = bpy.data.materials.new('twig'); bark.use_nodes = True; nt = bark.node_tree; e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (0.05, 0.036, 0.022, 1); nt.links.new(e.outputs[0], next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL').inputs[0])
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(cam); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 4.0; cam.location = (0, -30, 0); cam.rotation_euler = (math.pi / 2, 0, 0); cam.data.clip_end = 100; S.camera = cam
S.render.engine = 'CYCLES'; S.cycles.samples = 20; S.cycles.device = 'CPU'; S.render.film_transparent = True; S.render.resolution_x = S.render.resolution_y = 1024; S.view_settings.view_transform = 'Standard'; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'
def twig(P, r0, r1):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 1; s = c.splines.new('POLY'); s.points.add(len(P) - 1)
    for i, p in enumerate(P): s.points[i].co = (*p, 1); s.points[i].radius = r0 + (r1 - r0) * i / (len(P) - 1)
    o = bpy.data.objects.new('t', c); c.materials.append(bark); S.collection.objects.link(o); return o
for t in range(4):
    R = random.Random(11 + t); made = []; names = ['leavesd_0', 'leavesc_0']
    root = Vector((0, 0, -1.75)) if t < 2 else Vector((-1.75, 0, 0.35)); tips = []
    for k in range(7 if t < 2 else 6):
        a = (R.uniform(-1.15, 1.15) if t < 2 else R.uniform(-0.9, 0.55)) + (0 if t < 2 else 0); L = R.uniform(1.5, 3.0); P = [root.copy()]; L = L * .92; d = Vector((math.sin(a), R.uniform(-.2, .2), math.cos(a))) if t < 2 else Vector((math.cos(a), R.uniform(-.2, .2), math.sin(a)))
        for i in range(8): d = (d + Vector((R.uniform(-.16, .16), 0, R.uniform(-.16, .10)))).normalized(); P.append(P[-1] + d * L / 8)
        made.append(twig(P, .022, .005)); tips += P[3:]
    for p in tips:
        for j in range(1):
            q = p + Vector((R.uniform(-.34, .34), R.uniform(-.5, .5), R.uniform(-.34, .26)))
            if abs(q.x) > 1.45 or abs(q.z) > 1.4: continue
            s = src[R.choice(names)]; o = s.copy(); o.hide_render = False; S.collection.objects.link(o); k = R.uniform(.75, 1.15); c = Vector([sum(v[i] for v in s.bound_box) / 8 for i in range(3)])
            o.matrix_world = Matrix.Translation(q) @ Matrix.Rotation(R.uniform(0, 6.28), 4, 'Z') @ Matrix.Rotation(R.uniform(-.9, .9), 4, 'X') @ Matrix.Rotation(R.uniform(-.9, .9), 4, 'Y') @ Matrix.Scale(k, 4) @ Matrix.Translation(-c); made.append(o)
    S.render.filepath = f'{out}{t}.png'; bpy.ops.render.render(write_still=True)
    for o in made: bpy.data.objects.remove(o)
