// Work for the next world is done between the pictures of the one he is riding in.
import * as THREE from 'three';
/** On a computer all worlds are loaded while he rides, one after the other. That rests during a world change and a film scene: they draw the most. A phone loads one world at a time and has no time to lose */
export const rest = async () => { const g = window.__game; while (g && !g.lean && /ride/.test(g.story?.mode) && (g.cross?.now || g.director?.now)) await new Promise((r) => setTimeout(r, 50)); };
/** one breath between two pieces of work. While a film scene plays nothing is built: it would stutter */
export const breathe = async () => { do await new Promise((r) => setTimeout(r, 0)); while (window.__game?.director?.now); await rest(); };
/** the same, but only when the work since the last breath has taken long enough to be felt. Cheap enough to stand inside a loop */
let since = 0;
export const bite = async () => { if (performance.now() - since < (/ride|title/.test(window.__game?.story?.mode) ? 7 : 40)) return; await breathe(); since = performance.now(); };
/** one maker of light from a sky for all worlds: a new one would have to learn its shaders again each time */
let maker = null;
export const pmrem = (r) => (maker ??= new THREE.PMREMGenerator(r));
