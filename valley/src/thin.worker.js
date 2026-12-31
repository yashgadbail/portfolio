// The slow part of thin.js, beside the ride instead of in the middle of it.
import { MeshoptSimplifier as S } from 'three/addons/libs/meshopt_simplifier.module.js';
onmessage = async ({ data: { id, pos, nrm, list } }) => {
  try { await S.ready; const out = list.map(({ src, want, w, e, flags }) => S.simplifyWithAttributes(src, pos, 3, nrm, 3, w, null, want, e, flags)[0]); postMessage({ id, out }, out.map((a) => a.buffer)); } catch (e) { postMessage({ id, fail: String(e) }); }
};
