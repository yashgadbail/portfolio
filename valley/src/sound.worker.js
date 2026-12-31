// Works out the raw material of all sounds beside the main thread, the opening and the first world first.
import { MAKE, make } from './sound-make.js';
const FIRST = ['bow38', 'bow50', 'taiko', 'bow62', 'horn62', 'horn50', 'bow74', 'pink', 'brown', 'white', 'pebbles', 'ticks', 'spill', 'gate'];
for (const n of new Set([...FIRST, ...Object.keys(MAKE)])) { const { R, d } = make(n); postMessage([n, R, d], [d.buffer]); } postMessage(null);
