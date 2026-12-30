"""Blender: unpacks HDR skies to half-float arrays. blender -b -P tools/hdr.py -- in.hdr out.npy"""
import bpy, sys, numpy as np
a, b = sys.argv[sys.argv.index('--') + 1:][:2]
im = bpy.data.images.load(a); w, h = im.size
x = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(x)
np.save(b, x.reshape(h, w, 4)[::-1, :, :3].astype(np.float16)); print('SKY', w, h)
