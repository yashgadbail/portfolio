# The sky above the first picture of the opening film: the same camera at the same moment, its picture only carried on upwards (lens shift), so that a page can slide from it into the film without a seam.
# blender -b source/film/dyson.blend -P blender/sky.py -- A0 <out.png> 1920 1080 <samples> <pixels more at the top>
import os, sys; HERE = os.path.dirname(os.path.abspath(__file__)); MORE = int(sys.argv[-1])
exec(compile(open(os.path.join(HERE, 'dyson.py'), encoding='utf-8').read().split("if WHAT[0] == 'path'")[0], 'dyson', 'exec'))
scene_at('A', 0); cam.dof.use_dof = True; cam.angle = 2 * math.atan(math.tan(cam.angle / 2) * (H + MORE) / H); cam.shift_y = MORE / 2 / (H + MORE); S.render.resolution_y = H + MORE
S.render.dither_intensity = 1.0; S.render.image_settings.file_format = 'PNG'; S.render.filepath = OUT; t1 = time.time(); bpy.ops.render.render(write_still=True); say('sky', round(time.time() - t1, 1))
