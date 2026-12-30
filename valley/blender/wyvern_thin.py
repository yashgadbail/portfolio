# weld and thin the wyvern once, keep it as a .blend and as plain arrays
import bpy,sys,numpy as np
src,out,N=sys.argv[sys.argv.index('--')+1:][:3]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); S=bpy.context.scene
o=[q for q in S.objects if q.type=='MESH'][0]
for q in list(S.objects):
    if q is not o: 
        w=o.matrix_world.copy(); 
        if o.parent is q: o.parent=None; o.matrix_world=w
        bpy.data.objects.remove(q)
bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=2e-5); bpy.ops.object.mode_set(mode='OBJECT')
md=o.modifiers.new('d','DECIMATE'); md.ratio=int(N)/len(o.data.polygons); md.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d')
try: bpy.ops.mesh.customdata_custom_splitnormals_clear()
except Exception: pass
me=o.data; n=len(me.vertices); V=np.empty(n*3); me.vertices.foreach_get('co',V); F=np.array([p.vertices[:] for p in me.polygons]); E=np.array([e.vertices[:] for e in me.edges]); nm=np.empty(n*3); me.vertices.foreach_get('normal',nm)
np.savez(out+'.npz',V=V.reshape(-1,3),F=F,E=E,N=nm.reshape(-1,3)); bpy.ops.wm.save_as_mainfile(filepath=out+'.blend'); print('THIN',n,len(F))
