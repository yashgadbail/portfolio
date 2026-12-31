// The ground and the mountains of the red desert: sand rows that were grown grain by grain, scanned stones half buried in them, layered rock, and a wall of dust that can stand behind it all.
import * as THREE from 'three';
import { soil, NOISE } from './base.js';
import { U, paint, tex } from '../look.js';
/** where the wind blows to */
export const WIND = [-0.70, -0.714];
/** the weather, shared by everything that stands far off: st = towards the storm x, z, metres to its front, strength */
export const Z = { uSt: { value: new THREE.Vector4(0.70, 0.714, 1900, 1) }, uStC: { value: new THREE.Color(0.34, 0.185, 0.10) }, uStL: { value: new THREE.Color(0.75, 0.50, 0.30) }, uSunE: { value: new THREE.Color(1, 1, 1) }, uSkyE: { value: new THREE.Color(1, 1, 1) }, uEve: { value: 0 }, uIn: { value: 0 } };
export const STORM = /* glsl */`uniform vec4 uSt; uniform vec3 uStC, uStL; uniform float uIn;
  /* inside the storm: curtains of dust that run past, near and far */
  vec3 gust(vec3 col, vec3 dir, float dist, vec3 air, float tm){ if (uIn < 0.01) return col; float D = min(dist, 46.0); vec3 a = cameraPosition+dir*min(dist, 13.0), b = cameraPosition+dir*D; float n1 = fb(vec2(dot(a.xz,vec2(0.714,-0.70))*0.16+a.y*0.05, a.y*0.34+dot(a.xz,vec2(0.70,0.714))*0.07+tm*1.5)), n2 = fb(vec2(dot(b.xz,vec2(0.714,-0.70))*0.045+4.0, b.y*0.10+dot(b.xz,vec2(0.70,0.714))*0.03+tm*0.62));
    float k = uIn*(1.0-exp(-dist*0.055)); return mix(col, air*(0.42+2.1*n2*n2+0.75*n1*n1), k*(0.42+0.42*smoothstep(0.30,0.62,n2))); }
  vec3 storm(vec3 col, vec3 dir, float dist, vec3 sunD, vec3 air, float gy, float tm){ float dn = dot(dir.xz, uSt.xy); if (uSt.w < 0.002 || dn < 0.03 || uSt.z < 0.5) return col; float t = uSt.z/dn; if (dist < t) return col;
    vec3 P = cameraPosition+dir*t; float lat = dot(P.xz, vec2(-uSt.y, uSt.x)), h = P.y-gy; vec2 q = vec2(lat, h*1.15-tm*7.0); float b = fb(q/210.0+3.0), e = 1.0-abs(fb(q/74.0+b*1.6+vec2(tm*0.03,0.0))*2.1-1.0), e2 = 1.0-abs(fb(q/25.0+e*0.8)*2.1-1.0);
    float top = 400.0*(0.62+0.75*b)+46.0*e, a = smoothstep(top, top-26.0-70.0*e2*b, h)*(1.0-exp(-(dist-t)*0.010)); float up = clamp(h/top, 0.0, 1.0);
    vec3 c = uStC*(0.42+0.75*e*e+0.36*e2*e+0.45*up); c += uStL*pow(up, 5.0)*(0.25+0.75*e)*(0.10+pow(max(dot(dir, sunD), 0.0), 7.0)); c = mix(c, air, (1.0-exp(-t*0.00042))*(1.0-0.35*up)); return mix(col, c, a*uSt.w); }`;
/** lets the wall of dust stand behind a material */
export function weather(m) {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey; m.customProgramCacheKey = () => 'storm' + key.call(m); m.onBeforeCompile = (s, r) => { was.call(m, s, r); Object.assign(s.uniforms, Z); if (!s.fragmentShader.includes('float fb(')) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE); s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\nuniform float uTimeS;\n' + STORM).replace('#include <fog_fragment>', '#include <fog_fragment>\n{ vec3 sw = vHaze*mat3(viewMatrix); float sl = length(sw); sw /= sl; gl_FragColor.rgb = storm(gl_FragColor.rgb, sw, sl, uSunO, hazeG(sw), uHd.w, uTimeS); gl_FragColor.rgb = gust(gl_FragColor.rgb, sw, sl, hazeG(sw), uTimeS); }'); s.uniforms.uTimeS = U.uTime; }; return m;
}
const T = (n) => ({ value: tex(n) });
export function sandGround(small) {
  for (const n of ['mars-ground', 'mars-ripple']) tex(n).colorSpace = THREE.NoColorSpace;
  return weather(soil({ a: 'sand', b: 'cliff', ka: 0.42, kb: 0.085, key: 'mars' + (small ? 's' : ''), relief: 0.45, uniforms: { tG: T('mars-ground'), tGN: T('mars-ground_n'), tRip: T('mars-ripple') },
    fragPars: `uniform sampler2D tG, tGN, tRip; vec2 gD; const vec2 WD = vec2(${WIND}), WP = vec2(${-WIND[1]}, ${WIND[0]}); ${small ? '' : '\n#define FINE'}\n`,
    code: /* glsl */`
      float way = smoothstep(-84.0,-60.0,s); s -= 310.0;          /* the tracks are drawn from the metre where this land began at first */
      float big = fb(q*0.021+3.0), mid = fb(q*0.11+8.0), l = dot(A, vec3(0.333))/0.115, path = exp(-pow(side/2.7,4.0))*way; vec2 w2 = vec2(dot(q,WD), dot(q,WP)), wob = (vec2(fb(q*0.045), fb(q*0.045+9.0))-0.5)*7.0;
      float pav = smoothstep(0.42,0.56,big+0.30*(mid-0.5));
      vec3 r1 = texture2D(tRip, (w2+wob*0.30)/4.4).xyz, r2 = texture2D(tRip, (w2+wob)/54.0+0.37).xyz, r3 = texture2D(tRip, (w2+wob*4.0)/640.0+0.2).xyz;
      float k1 = (1.0-pav)*smoothstep(60.0,7.0,far)*(1.0-0.80*path)*(0.30+0.70*smoothstep(0.34,0.58,mid)), k2 = (0.40+0.60*(1.0-pav))*smoothstep(460.0,50.0,far)*(1.0-0.85*path);
      gD = (r1.xy*2.0-1.0)*0.62*k1+(r2.xy*2.0-1.0)*0.50*k2+(r3.xy*2.0-1.0)*0.22*smoothstep(80.0,260.0,far);
      float tone = clamp(0.18+0.60*r2.z*k2+0.95*(mid-0.28)+0.30*(r3.z-0.5), 0.0, 1.0); c = mix(vec3(0.270,0.108,0.050), vec3(0.560,0.285,0.140), tone)*(0.78+0.22*l); c *= mix(1.0, 0.62+0.62*r1.z, k1);
      float bas = smoothstep(0.42,0.58,fb(q*0.0125+20.0))*smoothstep(0.56,0.22,r2.z*0.8+0.25*mid)*(1.0-0.8*path); c = mix(c, vec3(0.092,0.058,0.046)*(0.7+0.3*l)*(0.75+0.5*r1.z), bas*0.78);
      { vec3 gn = texture2D(tGN, w2/3.0).xyz, g = texture2D(tG, w2/3.0).rgb; float lev = mix(0.80,0.20,pav)+0.35*path, on = smoothstep(lev-0.05,lev+0.05,gn.z)*g.b, fadeP = smoothstep(120.0,25.0,far); vec3 st = vec3(0.150,0.098,0.074)*(0.35+1.5*g.r)*(0.85+0.5*mid); st = mix(st, vec3(0.42,0.20,0.10), 0.22+0.25*gn.z*step(0.5,g.r));
        c *= mix(1.0, g.g, pav*0.75*fadeP); c = mix(c, st, on*mix(0.55,1.0,fadeP)); gD = mix(gD+(gn.xy*2.0-1.0)*0.8*pav*fadeP, (gn.xy*2.0-1.0)*1.5*fadeP, on);
        #ifdef FINE
        if (far < 22.0 && uSunO.y > 0.05){ float h0 = gn.z*gn.z*0.09, sh = 0.0; vec2 sd = vec2(dot(uSunO.xz,WD), dot(uSunO.xz,WP))/uSunO.y; for (int i=1;i<=4;i++){ float t = float(i)*0.0125; float h = texture2D(tGN, (w2+sd*t)/3.0).z; h *= h*0.09; sh = max(sh, smoothstep(0.0,0.010,h-h0-t)*smoothstep(lev-0.05,lev+0.05,sqrt(h/0.09))); } c *= 1.0-0.58*sh*smoothstep(22.0,12.0,far); }
        #endif
      }
      { float far2 = smoothstep(26.0,150.0,far); vec3 g = texture2D(tG, w2.yx/15.0+0.31).rgb; c = mix(c, vec3(0.135,0.088,0.068)*(0.5+g.r), g.b*far2*smoothstep(0.40,0.56,big)*0.75); }
      { float ac = (abs(side+0.35*sin(s*0.021)+0.12*sin(s*0.05))-0.86), wd = 0.150, in_ = 1.0-smoothstep(wd*0.7,wd,abs(ac)), rim = exp(-pow((abs(ac)-wd*1.35)/0.055,2.0)), fill = smoothstep(0.24,0.50,fb(vec2(s*0.09,sign(side)*3.0)))*way*smoothstep(90.0,20.0,far); float lug = 0.5+0.5*sin(s*27.0+ac*9.0); c *= 1.0-in_*fill*(0.16+0.16*lug*smoothstep(24.0,5.0,far)); c *= 1.0+0.14*rim*fill; }
      float beds = fb(vec2(vW.y*0.9+2.0*fb(vW.xz*0.05), dot(vW.xz,vec2(0.02)))); vec3 r = mix(vec3(dot(B,vec3(0.333))), B, 0.42)*vec3(1.75,1.04,0.80)*(0.35+1.7*B2.g)*(0.70+0.65*beds); c = mix(c, r, gRock); gB = 1.0; gR = 0.95;`,
    normal: 'd.xz += (WD*gD.x+WP*gD.y)*(1.0-gRock);' }));
}
/** the measured mountains again, but lit on the page: only what blocks the sun was worked out before */
export function mountainStone(map) {
  map.colorSpace = THREE.NoColorSpace;
  return weather(paint(new THREE.MeshBasicMaterial({ map }), { key: 'marsrange', uniforms: { tB: T('cliff'), tBN: T('cliff_n'), tRip: T('mars-ripple'), uSunE: Z.uSunE, uSkyE: Z.uSkyE, uEve: Z.uEve }, vertexPars: 'varying vec3 vW; varying vec3 vN;', transform: 'vW = position; vN = normal;',
    fragPars: `\n#define HAZE_K 0.70\nvarying vec3 vW; varying vec3 vN; uniform sampler2D tB, tBN, tRip; uniform vec3 uSunE, uSkyE; uniform float uEve; ${NOISE} vec3 two(sampler2D t, vec3 p, vec2 w, float k, float o){ return texture2D(t, p.zy*vec2(k,k*1.15)+o).rgb*w.x+texture2D(t, p.xy*vec2(k,k*1.15)+o*1.7).rgb*w.y; }`,
    color: /* glsl */`{ vec3 m = diffuseColor.rgb, n = normalize(vN); vec2 w = pow(abs(n.xz)+1e-3, vec2(3.0)); w /= w.x+w.y; float nz = fb(vW.xz*0.012+vW.y*0.01), st = smoothstep(0.93,0.74,n.y+0.16*(nz-0.5));
      vec3 a = two(tB, vW, w, 0.0135, 0.0), b = two(tB, vW.zyx, w.yx, 0.0041, 0.37), d = two(tBN, vW, w, 0.0135, 0.0)*2.0-1.0, d2 = two(tBN, vW.zyx, w.yx, 0.0041, 0.37)*2.0-1.0; float beds = fb(vec2(vW.y*0.085+1.5*nz, dot(vW.xz,vec2(0.0015))));
      vec3 rock = mix(vec3(0.225,0.092,0.050), vec3(0.520,0.275,0.155), smoothstep(0.30,0.66,beds))*(0.34+2.3*a.g)*(0.62+1.25*b.g)*(0.75+0.5*m.b); vec2 sl = texture2D(tRip, vW.xz/420.0).xy*2.0-1.0; float tn = texture2D(tRip, vW.xz/420.0).z;
      vec3 dust = mix(vec3(0.33,0.150,0.075), vec3(0.54,0.275,0.135), smoothstep(0.2,0.8,nz*0.7+tn*0.35)); vec3 alb = mix(dust, rock, st); vec3 side = normalize(vec3(-n.z,0.0,n.x)+1e-4); vec3 n2 = normalize(n+(side*(d.x+0.7*d2.x)+vec3(0.0,1.0,0.0)*(d.y+0.7*d2.y))*0.62*st+vec3(sl.x,0.0,sl.y)*0.20*(1.0-st));
      float nl = max(dot(n2, uSunO), 0.0), ao = m.g*1.25; ao *= mix(1.0, 0.35+1.35*a.g/0.32*0.6, st*0.6); vec3 li = uSunE*nl*m.r+uSkyE*ao*(0.60+0.40*n2.y)+uSunE*vec3(0.10,0.045,0.022)*max(0.7-n2.y,0.0)*ao*(1.0-uEve); diffuseColor.rgb = alb*li; }` }));
}
