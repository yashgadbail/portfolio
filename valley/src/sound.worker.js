// Works out the raw material of all sounds beside the main thread, the first world's things first.
import { MAKE, make } from './sound-make.js';
const FIRST = ['pink', 'brown', 'white', 'pebbles', 'ticks', 'spill', 'gate'];
for (const n of new Set([...FIRST, ...Object.keys(MAKE)])) { const { R, d } = make(n); postMessage([n, R, d], [d.buffer]); } postMessage(null);
