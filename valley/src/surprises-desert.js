// The red desert: the tracks of a rover beside the road. Its tread leaves dots and dashes in the sand, as the tread of a real one does.
import * as THREE from 'three';
import { U } from './look.js';
import { NOISE } from './surprises-make.js';
const CODE = '-.-- .- ... ....', FROM = 1186, TO = 1262, UNIT = 0.10, WIDE = 0.30;          // metres of one dot, half the width of a track with its rims
export async function build(S, w) {
  const way = S.g.cross.ways.desert, bits = []; for (const c of CODE) { if (c === ' ') bits.push(0, 0); else { for (let i = 0; i < (c === '-' ? 3 : 1); i++) bits.push(1); bits.push(0); } } while (bits.length < 48) bits.push(0); const tb = new THREE.DataTexture(Uint8Array.from(bits, (b) => b * 255), bits.length, 1, THREE.RedFormat, THREE.UnsignedByteType); tb.wrapS = THREE.RepeatWrapping; tb.unpackAlignment = 1; tb.needsUpdate = true;
  const P = [], T = [], H = [], I = [], p = new THREE.Vector3(), path = (s) => 3.95 - 0.55 * Math.sin((s - FROM) * 0.055) - 0.18 * Math.sin((s - FROM) * 0.17), step = 0.4, n = Math.round((TO - FROM) / step);
  for (const k of [-1, 1]) { const b0 = P.length / 3; for (let i = 0; i <= n; i++) { const s = FROM + i * step; for (let j = 0; j <= 3; j++) { const u = (j / 1.5 - 1) * WIDE; way.at(s, path(s) + k * 0.62 + u, p); P.push(p.x, w.h(p.x, p.z) + 0.022, p.z); T.push(u, i * step + (k > 0 ? 0.9 : 0)); H.push(p.heading); if (i && j) { const q = b0 + i * 4 + j; I.push(q - 5, q - 4, q - 1, q - 4, q, q - 1); } } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('aH', new THREE.Float32BufferAttribute(H, 1)); g.setIndex(I);
  // pressed into the sand: the ground itself stays as it is and only gets darker where it turns away from the sun, and lighter where it faces it
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { tCode: { value: tb }, uSun: U.uSunO, uHd: U.uHd },
    vertexShader: 'attribute vec2 aT; attribute float aH; varying vec2 vT, vS; varying vec3 vE; uniform vec3 uSun; void main(){ vT = aT; float c = cos(aH), s = sin(aH); vS = vec2(uSun.x*c-uSun.z*s, -uSun.x*s-uSun.z*c); vec4 q = modelMatrix*vec4(position,1.0); vE = q.xyz-cameraPosition; gl_Position = projectionMatrix*viewMatrix*q; }',
    fragmentShader: `varying vec2 vT, vS; varying vec3 vE; uniform sampler2D tCode; uniform vec4 uHd; ${NOISE}
      float code(float y){ return texture2D(tCode, vec2(y/${(UNIT * bits.length).toFixed(3)}, 0.5)).r; }
      /* metres above the untouched sand: a flat bed between two soft rims, bars across it, and in the middle what the wheel writes */
      float high(vec2 q, float fine){ float a = abs(q.x), bed = 1.0-smoothstep(0.165,0.205,a), mid = 1.0-smoothstep(0.066,0.078,a); float bar = smoothstep(0.24,0.40,abs(fract((q.y+0.25*a)/0.115)-0.5)); return 0.016*exp(-pow((a-0.225)/0.026,2.0))-0.030*bed+fine*bed*mix(0.016*bar, 0.030*smoothstep(0.35,0.65,code(q.y)), mid); }
      void main(){ float px = max(fwidth(vT.x), fwidth(vT.y)*0.5), fine = 1.0-smoothstep(0.018,0.050,px); vec2 e = vS*max(0.009, px*0.7); float d = high(vT+e, fine)-high(vT-e, fine), bed = 1.0-smoothstep(0.165,0.205,abs(vT.x));
        float n = fb(vec2(vT.x*1.3, vT.y*0.55)), old = smoothstep(0.26,0.50,n+0.12)*(0.65+0.7*fb(vT*vec2(9.0,7.0)))*smoothstep(0.0,7.0,vT.y)*smoothstep(${(TO - FROM).toFixed(1)},${(TO - FROM - 7).toFixed(1)},vT.y);          // the wind has taken some of it back
        float a = vE.y*uHd.y, thin = exp(-uHd.x*exp(-max(cameraPosition.y-uHd.w,0.0)*uHd.y)*length(vE)*(abs(a) < 1e-3 ? 1.0 : (1.0-exp(-a))/a));
        float k = clamp(1.0-0.13*bed-24.0*d, 0.38, 1.45); gl_FragColor = vec4(vec3(mix(1.0, k, clamp(old,0.0,1.0)*thin)), 1.0); }` })); m.renderOrder = 1; const root = new THREE.Group(); root.add(m); await S.bring(w.scene, w.root, root); let on = 0;
  return { secrets: ['morse'], update(dt, t, r) { root.visible = r.s > FROM - 160 && r.s < TO + 160; const near = r.s > FROM + 3 && r.s < TO && Math.abs(r.side - path(r.s)) < 1.5; on = near ? on + dt : Math.max(0, on - dt); if (on > 1.4) S.secret('morse', 'The tread prints Y, A, S, H in Morse code. Curiosity signs its tracks on Mars in the same way.', 0.3); } };
}
