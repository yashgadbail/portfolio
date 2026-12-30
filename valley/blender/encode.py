# Turns rendered pictures into the web film. blender -b --factory-startup -P blender/encode.py -- <folder> <part> <fps> <out without ending> <width height> <kbit/s> <av1|h264>
import bpy, sys, glob, os
A = sys.argv[sys.argv.index('--') + 1:]; SRC, PART, FPS, OUT = A[0], A[1], int(A[2]), A[3]; W, H, RATE = int(A[4]), int(A[5]), int(A[6]); KIND = A[7]
F = sorted(f for f in glob.glob(f'{SRC}/{PART}_*.png') if os.path.getsize(f)); S = bpy.context.scene; r = S.render
S.view_settings.view_transform = 'Standard'; S.view_settings.look = 'None'; S.sequencer_colorspace_settings.name = 'sRGB' if 'sRGB' in [i.identifier for i in S.sequencer_colorspace_settings.bl_rna.properties['name'].enum_items] else S.sequencer_colorspace_settings.name
e = S.sequence_editor_create(); kids = e.strips if hasattr(e, 'strips') else e.sequences; st = kids.new_image('film', F[0], 1, 1); [st.elements.append(os.path.basename(f)) for f in F[1:]]; st.frame_final_duration = len(F); st.transform.filter = 'CUBIC_MITCHELL'
im = bpy.data.images.load(F[0]); st.transform.scale_x = W / im.size[0]; st.transform.scale_y = H / im.size[1]
S.frame_start, S.frame_end = 1, len(F); r.fps, r.fps_base = FPS, 1; r.resolution_x, r.resolution_y, r.resolution_percentage = W, H, 100; r.use_sequencer = True; r.use_compositing = False; r.dither_intensity = 1.0
s = r.image_settings
if hasattr(s, 'media_type'): s.media_type = 'VIDEO'
s.file_format = 'FFMPEG'; f = r.ffmpeg; f.format = 'WEBM' if KIND == 'av1' else 'MPEG4'; f.codec = 'AV1' if KIND == 'av1' else 'H264'; f.audio_codec = 'NONE'; f.constant_rate_factor = 'NONE'; f.video_bitrate = RATE; f.maxrate = int(RATE * 1.8); f.minrate = 0; f.buffersize = RATE * 2; f.gopsize = FPS * 2; f.ffmpeg_preset = 'GOOD'
if KIND == 'av1':
    try: s.color_depth = '10'
    except Exception as x: print('FILM 8 bit', x)
r.use_file_extension = False; r.filepath = OUT + ('.webm' if KIND == 'av1' else '.mp4'); bpy.ops.render.render(animation=True); print('FILM', os.path.basename(r.filepath), len(F), 'pictures', round(os.path.getsize(r.filepath) / 1e6, 2), 'MB', flush=True)
