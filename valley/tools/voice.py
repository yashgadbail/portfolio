"""The projectionist's voice: speaks every line of src/tale.json with Kokoro (open weights, Apache 2.0) on this computer.
  python tools/voice.py try            one line with every male voice, and how deep each of them is
  python tools/voice.py make [en|hi]   all lines, as wav in source/voice/
  python tools/voice.py opening [id..] what he says in the opening (src/opening.json), only in English, like the text there
  python tools/voice.py only id ..     single lines of src/tale.json, in both languages
Needs onnxruntime, misaki and espeakng_loader, and the two model files named below. Nothing is sent anywhere."""
import json, os, sys, time, wave
import numpy as np
import onnxruntime as ort
sys.stdout.reconfigure(encoding='utf-8')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'source', 'voice'); os.makedirs(OUT, exist_ok=True)
MODEL = os.environ.get('KOKORO', 'source/kokoro'); SR = 24000
CHARS = {";":1,":":2,",":3,".":4,"!":5,"?":6,"—":9,"…":10,"\"":11,"(":12,")":13,"“":14,"”":15," ":16,"\u0303":17,"ʣ":18,"ʥ":19,"ʦ":20,"ʨ":21,"ᵝ":22,"\uAB67":23,"A":24,"I":25,"O":31,"Q":33,"S":35,"T":36,"W":39,"Y":41,"ᵊ":42,"a":43,"b":44,"c":45,"d":46,"e":47,"f":48,"h":50,"i":51,"j":52,"k":53,"l":54,"m":55,"n":56,"o":57,"p":58,"q":59,"r":60,"s":61,"t":62,"u":63,"v":64,"w":65,"x":66,"y":67,"z":68,"ɑ":69,"ɐ":70,"ɒ":71,"æ":72,"β":75,"ɔ":76,"ɕ":77,"ç":78,"ɖ":80,"ð":81,"ʤ":82,"ə":83,"ɚ":85,"ɛ":86,"ɜ":87,"ɟ":90,"ɡ":92,"ɥ":99,"ɨ":101,"ɪ":102,"ʝ":103,"ɯ":110,"ɰ":111,"ŋ":112,"ɳ":113,"ɲ":114,"ɴ":115,"ø":116,"ɸ":118,"θ":119,"œ":120,"ɹ":123,"ɾ":125,"ɻ":126,"ʁ":128,"ɽ":129,"ʂ":130,"ʃ":131,"ʈ":132,"ʧ":133,"ʊ":135,"ʋ":136,"ʌ":138,"ɣ":139,"ɤ":140,"χ":142,"ʎ":143,"ʒ":147,"ʔ":148,"ˈ":156,"ˌ":157,"ː":158,"ʰ":162,"ʲ":164,"↓":169,"→":171,"↗":172,"↘":173,"ᵻ":177}
LINES = json.load(open(os.path.join(ROOT, 'src', 'tale.json'), encoding='utf-8'))
voices = np.load(os.path.join(MODEL, 'voices-v1.0.bin'))
_o = ort.SessionOptions(); _o.intra_op_num_threads = 6; net = ort.InferenceSession(os.path.join(MODEL, 'kokoro-v1.0.onnx'), _o, providers=['CPUExecutionProvider']); names = [i.name for i in net.get_inputs()]
_g = {}
def sounds(text, lang):
    """words to sounds, with espeak"""
    if lang not in _g:
        from misaki import espeak
        _g[lang] = espeak.EspeakG2P(language='hi' if lang == 'hi' else 'en-us')
    if lang == 'en': text = text.replace("Yash's", "Yushes")
    p = _g[lang](text.replace('।', '.')); p = p[0] if isinstance(p, tuple) else p; lost = {c for c in p if c not in CHARS}
    if lost: print('   sounds the voice does not know:', lost)
    return p
def style(mixed):
    if isinstance(mixed, str): return voices[mixed]
    return sum(voices[n] * k for n, k in mixed)
def speak(p, voice, speed):
    ids = [CHARS[c] for c in p if c in CHARS]; feed = {names[0]: np.array([[0, *ids, 0]], np.int64), names[1]: style(voice)[len(ids)].astype(np.float32).reshape(1, 256), names[2]: np.array([speed], np.float32 if 'float' in net.get_inputs()[2].type else np.int32)}
    return np.asarray(net.run(None, feed)[0]).ravel().astype(np.float64)
def pitch(x):
    """the middle of the pitch, in Hz"""
    n, L = 1200, []
    for i in range(0, len(x) - n, 480):
        w = x[i:i + n] * np.hanning(n)
        if np.sqrt((w ** 2).mean()) < 0.02: continue
        c = np.fft.irfft(np.abs(np.fft.rfft(w, 4096)) ** 2)[:600]; a, b = SR // 260, SR // 50; k = a + int(c[a:b].argmax())
        if c[k] > 0.45 * c[0]: L.append(SR / k)
    return float(np.median(L)) if L else 0
def lower(x, k):
    """the whole voice deeper by k, as if a larger man spoke"""
    n = int(len(x) / k); return np.interp(np.arange(n) * k, np.arange(len(x)), x) if k != 1 else x
def dress(x):
    """rumble off, warmth and clearness on, even loudness"""
    n = len(x); f = np.fft.rfftfreq(n, 1 / SR); h = 1 / np.sqrt(1 + (62 / np.maximum(f, 1)) ** 6); h *= 1 + 0.42 * np.exp(-((f - 125) / 70) ** 2) + 0.30 * np.exp(-((f - 3200) / 1500) ** 2); h *= 1 - 0.22 * np.exp(-((f - 420) / 180) ** 2)
    x = np.fft.irfft(np.fft.rfft(x) * h, n); m = 720; e = np.sqrt(np.convolve(x ** 2, np.ones(m) / m, 'same') + 1e-9); x = x * np.minimum(3.0, (np.maximum(e, 0.03) / 0.11) ** -0.38); on = np.flatnonzero(np.abs(x) > 0.012); x = x[max(0, on[0] - 480):on[-1] + 2400]; x[:240] *= np.linspace(0, 1, 240); x[-1800:] *= np.linspace(1, 0, 1800) ** 2
    loud = np.sqrt((x[np.abs(x) > 0.02] ** 2).mean()); x = np.tanh(x * 0.155 / loud * 1.15) / 1.15; return x
def save(name, x):
    with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
# who speaks, how fast, how much deeper
CAST = {'en': ([('am_onyx', 0.55), ('am_michael', 0.45)], 0.94, 0.94), 'hi': ([('hm_omega', 0.70), ('am_onyx', 0.30)], 0.96, 0.90)}
if __name__ == '__main__':
    t = time.time(); how = sys.argv[1] if len(sys.argv) > 1 else 'make'
    if how == 'try':
        for lang, id in (('en', 'cinema'), ('hi', 'cinema')):
            p = sounds(LINES[id][lang], lang); print(lang, p)
            for v in [n for n in voices.files if n[:2] in (('am', 'bm') if lang == 'en' else ('hm',))]: x = speak(p, v, 1.0); print(f'  {v:12} {pitch(x):5.0f} Hz  {len(x) / SR:4.1f} s')
    elif how == 'mix':
        for lang, L in (('en', [[('am_onyx', 1)], [('am_onyx', .55), ('am_michael', .45)], [('am_onyx', .5), ('am_fenrir', .5)], [('bm_lewis', .5), ('am_onyx', .5)]]), ('hi', [[('hm_omega', 1)], [('hm_omega', .7), ('am_onyx', .3)], [('hm_omega', .5), ('hm_psi', .2), ('am_onyx', .3)], [('hm_omega', .55), ('am_onyx', .45)]])):
            p = sounds(LINES['scrap'][lang], lang); _, speed, k = CAST[lang]
            for i, m in enumerate(L): x = dress(lower(speak(p, m, speed / k), k)); save(f'try-{lang}-{i}', x); print(lang, m, f'{pitch(x):.0f} Hz {len(x) / SR:.1f} s')
    elif how == 'opening':
        L = json.load(open(os.path.join(ROOT, 'src', 'opening.json'), encoding='utf-8')); v, speed, k = CAST['en']; PACE = {'now': 0.86, 'why': 1.0, 'who': 1.0, 'wait': 1.12, 'film1': 0.94}
        for id in sys.argv[2:] or L: p = sounds(L[id], 'en'); x = dress(lower(speak(p, v, PACE.get(id, 0.98) / k), k)); save(f'open-{id}', x); print(f'open-{id:6} {len(x) / SR:4.2f} s  {pitch(x):4.0f} Hz  {p}')
    elif how == 'only':
        for id in sys.argv[2:]:
            for lang in ('en', 'hi'): v, speed, k = CAST[lang]; p = sounds(LINES[id][lang], lang); x = dress(lower(speak(p, v, speed / k), k)); save(f'{lang}-{id}', x); print(f'{lang}-{id:7} {len(x) / SR:4.1f} s  {pitch(x):4.0f} Hz  {p}')
    else:
        for lang in sys.argv[2:] or ['en', 'hi']:
            v, speed, k = CAST[lang]
            for id, q in LINES.items(): p = sounds(q[lang], lang); x = dress(lower(speak(p, v, speed / k), k)); save(f'{lang}-{id}', x); print(f'{lang}-{id:7} {len(x) / SR:4.1f} s  {pitch(x):4.0f} Hz  {p}')
    print(round(time.time() - t), 's')
