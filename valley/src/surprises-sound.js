// The noises of the surprises, made with the tools of sound.js. Registered beside the other cues, so the desk, the mute button and the echo know them.
const hz = (n) => 440 * 2 ** ((n - 69) / 12), rnd = (a, b) => a + Math.random() * (b - a);
export const MORE = {
  /** something was found: two quiet notes of the chord that is just sounding */
  found(S, o, t) { const [, ch] = S.score.chord; [ch[1] + 12, ch[2] + 12].forEach((n, i) => S.score.felt(n, t + i * 0.17, 0.085, 3.0)); },
  /** the great bell of the castle, far up: hum, prime, minor third, fifth, octave */
  toll(S, o, t) { const [, pan] = S.spot(o, 200); for (const [m, v, l] of [[0.5, 0.050, 7.5], [1, 0.060, 5.5], [1.19, 0.044, 4.2], [1.5, 0.022, 3.0], [2, 0.040, 2.8], [2.51, 0.016, 1.6], [3.01, 0.012, 1.1]]) S.tone(196 * m * rnd(0.999, 1.001), t, l, v, S.far, { attack: 0.006, pan: pan * 0.5 }); },
  /** the burner of a balloon: a wide, deep hiss for as long as the valve is open */
  burner(S, o, t) { const [k, pan] = S.spot(o, 60), v = 0.30 * k * (o.gain ?? 1); if (v < 0.003) return; S.puff(t, o.len ?? 2.4, v, 190, 260, S.near, pan, 0.5); S.puff(t, o.len ?? 2.4, v * 0.5, 900, 700, S.near, pan, 0.4); },
  /** a field full of birds goes up: many wings, a few calls */
  wings(S, o, t) { const [k, pan] = S.spot(o, 26), v = 0.17 * k * (o.gain ?? 1); if (v < 0.003) return; for (let i = 0; i < 22; i++) { const b = i * 0.085 + rnd(0, 0.05); S.puff(t + b, 0.075, v * (1 - i / 26) * rnd(0.5, 1), rnd(500, 1100), 380, S.near, pan + rnd(-0.2, 0.2), 0.8); } if (o.call !== 0) for (let i = 0; i < 6; i++) { const b = 0.3 + i * rnd(0.32, 0.5), f = (o.call ?? 520) * rnd(0.88, 1.12); for (const m of [1, 1.51, 2.03, 2.98]) S.tone(f * m, t + b, 0.20, v * 0.30 / m, S.near, { type: 'sawtooth', attack: 0.03, slide: f * m * 0.84, pan }); } },
  /** an old door on iron hinges */
  hinge(S, o, t) { const [k, pan] = S.spot(o, 14), v = 0.10 * k; if (v < 0.002) return; for (let i = 0; i < 15; i++) S.tone(rnd(150, 230) + i * 5, t + i * 0.095 + rnd(0, 0.03), 0.09, v * rnd(0.3, 1), S.near, { type: 'sawtooth', attack: 0.012, slide: rnd(120, 190), pan }); S.puff(t + 1.55, 0.30, v * 2.6, 130, 70, S.near, pan, 0.8); },
  /** something very large breathes out under water */
  deep(S, o, t) { const [k, pan] = S.spot(o, 70); S.tone(hz(38), t, 3.6, 0.10 * k, S.far, { attack: 0.9, slide: hz(33), pan }); S.tone(hz(50), t + 0.7, 2.8, 0.045 * k, S.far, { attack: 0.7, slide: hz(43), pan }); },
};
