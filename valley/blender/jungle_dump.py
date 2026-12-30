import bpy, sys, numpy as np
a, b = sys.argv[sys.argv.index('--') + 1:][:2]; bpy.ops.wm.open_mainfile(filepath=a); o = [q for q in bpy.context.scene.objects if q.type == 'MESH'][0]; me = o.data; n = len(me.vertices)
V = np.empty(n * 3); me.vertices.foreach_get('co', V); N = np.empty(n * 3); me.vertices.foreach_get('normal', N); F = np.empty(len(me.polygons) * 3, int); me.polygons.foreach_get('vertices', F); U = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', U)
np.savez(b, V=V.reshape(-1, 3), N=N.reshape(-1, 3), F=F.reshape(-1, 3), U=U.reshape(-1, 3, 2)); print('IMG', [(i.name, tuple(i.size), i.colorspace_settings.name) for i in bpy.data.images])
