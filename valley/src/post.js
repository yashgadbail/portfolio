// The picture after the picture: glow, sun shafts, a gentle film curve and sharpening. All in one place so the look can be tuned as one.
import * as THREE from 'three';
import { SUN } from './look.js';
const VS = 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
export class Post {
  constructor(renderer) {
    this.r = renderer; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad);
    const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
    this.samples = 4;
    this.down = mk(`varying vec2 vU; uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o){ vec3 c = max(texture2D(t, vU+o*px).rgb, vec3(0.0)); if (!(c.r+c.g+c.b < 1e5)) c = vec3(0.0); if (first>0.5){ c = min(c, vec3(24.0)); float l = max(c.r,max(c.g,c.b)); c *= max(l-0.95,0.0)/max(l,1e-4)/(1.0+l*0.06); } return c; }
      void main(){ vec3 c = s(vec2(0.0))*4.0+s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)); gl_FragColor = vec4(c/8.0,1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = mk(`varying vec2 vU; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.0); c += texture2D(t,vU+vec2(-2,0)*px).rgb+texture2D(t,vU+vec2(2,0)*px).rgb+texture2D(t,vU+vec2(0,-2)*px).rgb+texture2D(t,vU+vec2(0,2)*px).rgb; c += 2.0*(texture2D(t,vU+vec2(-1,1)*px).rgb+texture2D(t,vU+vec2(1,1)*px).rgb+texture2D(t,vU+vec2(-1,-1)*px).rgb+texture2D(t,vU+vec2(1,-1)*px).rgb); gl_FragColor = vec4(c/12.0,1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() } }); this.up.blending = THREE.AdditiveBlending; this.up.transparent = true;
    this.shaft = mk(`varying vec2 vU; uniform sampler2D tD, tC; uniform vec2 sun; uniform float amt; void main(){ vec2 d = (sun-vU)/26.0; vec2 p = vU; float s = 0.0, w = 1.0; p += d*fract(52.98*fract(dot(gl_FragCoord.xy, vec2(0.0671,0.00584)))); for (int i=0;i<26;i++){ p += d; float sky = step(0.99999, texture2D(tD, p).r); vec3 c = texture2D(tC, p).rgb; s += sky*w*smoothstep(0.6,2.2,dot(c,vec3(0.333))); w *= 0.955; } gl_FragColor = vec4(vec3(s/15.0*amt),1.0); }`, { tD: { value: null }, tC: { value: null }, sun: { value: new THREE.Vector2() }, amt: { value: 0 } });
    // what touches what: soft dark where surfaces meet, and the last centimetres of every shadow, both read from the depth picture
    this.ao = mk(/* glsl */`varying vec2 vU; uniform sampler2D tD; uniform vec4 lens; uniform vec2 px; uniform vec3 sunV; uniform float uT;
      float lin(vec2 u){ float d = textureLod(tD, u, 0.0).r; return lens.x*lens.y/(lens.y-(lens.y-lens.x)*d); }
      vec3 pos(vec2 u, float z){ return vec3((u*2.0-1.0)*lens.zw*z, -z); }
      void main(){ float z = lin(vU); if (z > 260.0){ gl_FragColor = vec4(1.0,1.0,z,1.0); return; } vec3 P = pos(vU, z);
        vec2 ex = vec2(px.x,0.0), ey = vec2(0.0,px.y); vec3 r = pos(vU+ex,lin(vU+ex))-P, l = P-pos(vU-ex,lin(vU-ex)), u = pos(vU+ey,lin(vU+ey))-P, d = P-pos(vU-ey,lin(vU-ey));
        vec3 n = normalize(cross(abs(r.z)<abs(l.z)?r:l, abs(u.z)<abs(d.z)?u:d)); float j = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056,0.00583715))));
        float lone = max(step(0.06*z+0.25, min(abs(r.z),abs(l.z))), step(0.06*z+0.25, min(abs(u.z),abs(d.z)))); { vec3 A = abs(r.z)<abs(l.z)?r:l, B = abs(u.z)<abs(d.z)?u:d; lone = max(lone, 1.0-smoothstep(0.10,0.30,length(cross(A,B))/max(length(A)*length(B),1e-9))); }   // a leaf thinner than a pixel has no reliable side: no dots on it
        float R = 0.34+0.020*z, pr = R/(z*lens.w)*0.5, a = 0.0; vec2 asp = vec2(lens.w/lens.z, 1.0); P += n*0.004*z*0.4;
        for (int i=0;i<12;i++){ float k = (float(i)+j)/12.0, t = k*17.6+j*6.2832; vec2 q = vU+vec2(cos(t),sin(t))*k*pr*asp; vec3 v = pos(q, lin(q))-P; float vv = dot(v,v), f = max(R*R-vv, 0.0)/(R*R); a += f*f*max(dot(v,n)-0.0025*z,0.0)/(sqrt(vv)*1.0+0.02); }
        float c = 0.0, len = 0.10+0.022*z; if (dot(n,sunV) > 0.0 || z < 14.0) for (int i=0;i<12;i++){ vec3 q = P+sunV*len*(float(i)+j+0.35)/12.0; vec2 s = vec2(q.x/(-q.z*lens.z), q.y/(-q.z*lens.w))*0.5+0.5; float dz = -q.z-lin(s); if (dz > 0.0015*z+0.002 && dz < 0.05+0.02*z){ c = 1.0-float(i)/14.0; break; } }
        gl_FragColor = vec4(mix(clamp(1.0-a*0.30,0.0,1.0),1.0,lone), 1.0-(1.0-lone)*c*smoothstep(60.0,20.0,z), z, 1.0); }`, { tD: { value: null }, lens: { value: new THREE.Vector4() }, px: { value: new THREE.Vector2() }, sunV: { value: new THREE.Vector3() }, uT: { value: 0 } });
    this.soft = mk(`varying vec2 vU; uniform sampler2D t; uniform vec2 px; void main(){ vec4 c = texture2D(t, vU); vec2 s = vec2(0.0); float w = 0.0; for (int y=-2;y<=1;y++) for (int x=-2;x<=1;x++){ vec4 q = texture2D(t, vU+(vec2(x,y)+0.5)*px); float k = exp(-abs(q.b-c.b)/(0.02*c.b+0.01)); s += q.rg*k; w += k; } gl_FragColor = vec4(s/max(w,1e-3), c.b, 1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.out = mk(/* glsl */`varying vec2 vU; uniform sampler2D tA, tF, tD; uniform float ink, dip, fogK, aces; uniform sampler2D tC, tB, tS; uniform vec2 px; uniform float uT, sharp, fade, exposure, sat, contrast, grain, flash; uniform vec3 speed, tint;
      vec3 curve(vec3 c){ c *= exposure*tint*(1.0+flash);                              // keeps strong colours strong; only the brightest light rolls off to white
        float l = dot(c, vec3(0.2126,0.7152,0.0722)); c = max(l+(c-l)*0.98*sat, 0.0); c = pow(c/0.18, vec3(1.16*contrast))*0.18; c = mix(c, c*vec3(0.90,1.0,1.10), smoothstep(0.10,0.0,l)*0.7); c *= mix(vec3(1.0), vec3(1.035,1.0,0.945), smoothstep(0.12,0.8,l));
        float p = max(c.r, max(c.g, c.b)), s = 0.62; if (p > s){ float d = 1.0-s, np = 1.0-d*d/(p+d-s); c *= np/p; float g = 1.0-1.0/(0.075*(p-np)+1.0); c = mix(c, vec3(np), g); }
        return mix(c*12.92, 1.055*pow(max(c, vec3(0.0)), vec3(1.0/2.4))-0.055, step(0.0031308, c)); }
      vec3 hill(vec3 c){ c *= exposure/0.6; c = mat3(0.59719,0.07600,0.02840,0.35458,0.90834,0.13383,0.04823,0.01566,0.83777)*c; c = (c*(c+0.0245786)-0.000090537)/(c*(0.983729*c+0.4329510)+0.238081); c = clamp(mat3(1.60475,-0.10208,-0.00327,-0.53108,1.10813,-0.07276,-0.07367,-0.00605,1.07602)*c, 0.0, 1.0); return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-0.055, step(0.0031308, c)); }
      float rnd(float a){ return fract(sin(a*91.17)*43758.55); }
      void main(){ vec2 q = vU-0.5;
        vec3 c = texture2D(tC, vU).rgb; vec3 n = texture2D(tC, vU+vec2(0,px.y)).rgb, s = texture2D(tC, vU-vec2(0,px.y)).rgb, e = texture2D(tC, vU+vec2(px.x,0)).rgb, w = texture2D(tC, vU-vec2(px.x,0)).rgb;
        vec3 m = (n+s+e+w)*0.25; vec3 lo = min(min(n,s),min(e,w)), hi = max(max(n,s),max(e,w)); vec3 sh = clamp(c+(c-m)*sharp, min(lo,c)*0.86, max(hi,c)*1.12); c = max(sh, 0.0);
        { vec4 a = texture2D(tA, vU); float f = smoothstep(260.0,40.0,a.b)*ink, l = dot(c, vec3(0.3,0.6,0.1)); float lit = smoothstep(0.10,0.55,l); c *= mix(1.0, a.r, f*mix(1.0,0.55,lit)); c *= mix(vec3(1.0), mix(vec3(0.40,0.47,0.60), vec3(1.0), a.g), f*lit*0.9); }
        if (fogK > 0.001){ vec4 m = (texture2D(tF, vU+px*vec2(1.0,1.0))+texture2D(tF, vU+px*vec2(-1.0,1.0))+texture2D(tF, vU+px*vec2(1.0,-1.0))+texture2D(tF, vU-px))*0.25; c = c*mix(1.0, m.a, fogK)+m.rgb*fogK; }
        if (speed.x > 0.001){ float k = smoothstep(0.32,0.72,length(q))*speed.x*step(texture2D(tD, vU).r, 0.99995); // what is infinitely far away does not rush past
          vec3 b = vec3(0.0); for (int i=1;i<=6;i++) b += min(texture2D(tC, vU-q*k*0.020*float(i)).rgb, vec3(8.0)); c = mix(c, b/6.0, clamp(k*1.5,0.0,0.85)); }
        c += texture2D(tB, vU).rgb*0.085; c += vec3(1.0,0.80,0.52)*texture2D(tS, vU).r*0.30;
        c = aces > 0.5 ? hill(c) : curve(c); c *= 1.0-0.30*smoothstep(0.35,0.95,length(q*vec2(1.05,1.0))); c = mix(vec3(0.99,0.95,0.86), c, fade)*(1.0-dip);
        { float g = fract(sin(dot(floor(gl_FragCoord.xy)+fract(uT*7.13)*431.0, vec2(12.9898,78.233)))*43758.5453)-0.5, g2 = fract(sin(dot(floor(gl_FragCoord.xy*0.5)+fract(uT*5.31)*377.0, vec2(39.346,11.135)))*24634.6345)-0.5; float l = dot(c, vec3(0.333)); c += (g*0.6+g2*0.7)*0.015*grain*(1.0-abs(l*2.0-0.9)*0.55); }
        c += (fract(52.9829189*fract(dot(gl_FragCoord.xy+uT*61.0, vec2(0.06711056,0.00583715))))-0.5)/255.0*1.6; gl_FragColor = vec4(pow(max(c,0.0), vec3(1.0)), 1.0); }`,
      { tA: { value: null }, tD: { value: null }, ink: { value: 1 }, dip: { value: 0 }, tF: { value: null }, fogK: { value: 0 }, aces: { value: 0 }, tC: { value: null }, tB: { value: null }, tS: { value: null }, px: { value: new THREE.Vector2() }, uT: { value: 0 }, sharp: { value: 0.42 }, fade: { value: 1 }, exposure: { value: 0.80 }, sat: { value: 1 }, contrast: { value: 1 }, grain: { value: 1 }, flash: { value: 0 }, tint: { value: new THREE.Vector3(1, 1, 1) }, speed: { value: new THREE.Vector3() } });
    // two worlds in one picture: whatever lies inside the growing front belongs to the next world; its ragged edge burns like film caught in a projector
    this.tear = mk(/* glsl */`varying vec2 vU; uniform sampler2D tA, dA, tB, dB; uniform vec4 lens; uniform mat3 view; uniform vec3 eye, uC; uniform float uR, uT, style; uniform vec3 edge;
      float h31(vec3 p){ p = fract(p*vec3(0.1031,0.1030,0.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); }
      float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float lin(sampler2D t, vec2 u){ float d = textureLod(t, u, 0.0).r; return d > 0.9999995 ? 1e6 : lens.x*lens.y/(lens.y-(lens.y-lens.x)*d); }
      float field(vec3 P){ vec3 q = P-uC; float l = length(q); vec3 d = q/max(l,1e-3); float rag;
        if (style < 0.5) rag = n3(d*3.1+uT*0.15)*0.55+n3(d*9.0-uT*0.3)*0.28+n3(d*31.0)*0.17;                                         // film burns
        else if (style < 1.5){ vec3 w = vec3(d.x*2.0+uT*0.5, d.y*9.0, d.z*2.0); rag = n3(w)*0.50+n3(w*vec3(3.0,2.2,3.0)+4.0)*0.32+n3(d*70.0+uT*2.0)*0.18; rag = rag*1.25-0.12; }      // sand blows it away in streaks
        else if (style < 2.5){ float a = n3(d*5.0+3.0), f = 1.0-abs(n3(d*9.0+a*2.0)*2.0-1.0), g = 1.0-abs(n3(d*21.0+a*3.0+9.0)*2.0-1.0); rag = 0.95-0.72*pow(f,5.0)-0.34*pow(g,6.0)+0.10*a; }            // roots reach ahead and the rest closes behind them
        else if (style < 3.5){ float k = 0.35+0.10*floor(min(uR,120.0)*0.25); vec3 c = floor(P/k), c2 = floor(P/(k*3.0)); rag = h31(c)*0.42+h31(c2+7.0)*0.58; }                       // it is put together block by block
        else if (style < 4.5){ rag = n3(d*2.3+vec3(0.0,uT*0.5,0.0))*0.75+n3(d*5.0-uT*0.35)*0.25; rag = smoothstep(0.15,0.85,rag); }                   // it runs like water
        else { vec3 c = floor(d*13.0), f = fract(d*13.0)-0.5-0.3*(vec3(h31(c),h31(c+5.0),h31(c+9.0))-0.5); rag = n3(d*3.0+uT*0.2)*0.55+0.75*smoothstep(0.15,0.62,length(f)); }          // petals
        return l*(0.72+0.56*rag)-uR; }
      // thirty widths of the edge away nothing of it can be seen: there it is enough to know on which side a point lies
      float front(vec3 P, float w){ if (style < 0.5){ float l = length(P-uC); if (l*0.72-uR > w*30.0) return l*0.72-uR; if (l*1.28-uR < -w*30.0) return l*1.28-uR; } return field(P); }
      void main(){ vec3 r = vec3((vU*2.0-1.0)*lens.zw, -1.0), rd = view*r; float k = length(rd); vec3 dir = rd/k; float far = mix(900.0, 7200.0, pow(clamp(dir.y*1.4,0.0,1.0), 0.65)); if (dir.y < 0.0) far = 900.0;
        float la = min(lin(dA,vU)*k, far), lb = min(lin(dB,vU)*k, far), w = 0.03+0.017*min(uR, 60.0)+0.006*uR; float fa = front(eye+dir*la, w), fb = front(eye+dir*lb, w); bool nxt = fa < 0.0 || (fb < 0.0 && lb < la);
        // the hair-thin gaps between the parts of a wall that has burnt away would stay behind as dotted lines: what stands right beside such a point decides for it too
        if (!nxt && style < 0.5){ vec2 px = 1.0/vec2(textureSize(dA, 0)); float m = min(min(lin(dA,vU+vec2(px.x,0.0)), lin(dA,vU-vec2(px.x,0.0))), min(lin(dA,vU+vec2(0.0,px.y)), lin(dA,vU-vec2(0.0,px.y))))*k; if (m < la*0.96){ float fm = front(eye+dir*m, w); if (fm < 0.0){ fa = fm; nxt = true; } } }
        float e = nxt ? (fb > 0.0 ? -fa : -fb) : fa; vec2 uv = vU; if (style > 3.5 && style < 4.5){ float s0 = exp(-max(e,0.0)/(w*2.6)); vec2 g = vec2(dFdx(e), dFdy(e)); uv += normalize(g+1e-6)*s0*s0*(nxt ? -0.060 : 0.022); }
        vec3 a = texture2D(tA,uv).rgb, b = texture2D(tB,uv).rgb; vec3 c = nxt ? b : a; float g = exp(-max(e,0.0)/w), core = exp(-max(e,0.0)/(w*0.16));
        vec3 P = eye+dir*(nxt?lb:la); float em = abs(e) > w*30.0 ? 0.0 : smoothstep(0.86,0.97,n3(P*(22.0/(0.5+uR*0.05))+vec3(0.0,-uT*3.5,0.0)))*exp(-abs(e)/(w*2.2));
        vec3 hot = nxt ? edge : mix(vec3(5.2,1.7,0.28), edge, 0.25);
        if (style < 0.5){ if (!nxt) c *= mix(1.0, 0.10, smoothstep(0.0,0.9,g)*0.85); c += hot*(core*1.1+g*g*(nxt ? 0.16 : 0.07)+em*1.2); }
        else if (style < 1.5){ float gr = smoothstep(0.55,0.80,n3(P*(60.0/(0.6+uR*0.06))+vec3(uT*9.0,0.0,uT*3.0))); float veil = exp(-abs(e)/(w*3.2)); c = mix(c, edge*(0.10+0.10*gr), veil*(0.55+0.45*gr)); c += edge*core*0.16; }
        else if (style < 2.5){ if (!nxt) c *= 1.0-0.6*g; float pulse = 0.6+0.4*sin(uR*0.6-e*4.0/w); c += edge*(core*0.55+g*g*0.10*pulse+em*0.5); }
        else if (style < 3.5){ float line = step(e, w*0.14); c += edge*(line*0.9+em*1.5+g*g*0.08); if (!nxt) c = mix(c, vec3(dot(c,vec3(0.33)))*vec3(0.6,0.8,1.0), g*0.7); }
        else if (style < 4.5){ float rim = exp(-pow((e/w-0.55)*3.0,2.0)); c = c*(1.0+(nxt?0.9:0.0)*rim)+edge*(nxt ? 0.10 : 0.02)*rim+vec3(1.3,1.5,1.7)*pow(rim,8.0)*(nxt ? 0.5 : 0.0)*smoothstep(0.2,0.9,n3(P*0.7/(0.3+uR*0.04))); }
        else { float cr = exp(-max(e,0.0)/(w*0.30)); c = mix(c, edge*0.42*(0.7+0.6*n3(P*3.0)), cr*0.75); c += edge*(em*1.3+g*g*0.05); }
        gl_FragColor = vec4(c,1.0); }`,
      { tA: { value: null }, dA: { value: null }, tB: { value: null }, dB: { value: null }, lens: { value: new THREE.Vector4() }, view: { value: new THREE.Matrix3() }, eye: { value: new THREE.Vector3() }, uC: { value: new THREE.Vector3() }, uR: { value: 0 }, uT: { value: 0 }, style: { value: 0 }, edge: { value: new THREE.Vector3(1, 1, 1) } });
    // While two worlds are drawn, each only where the hole lets it be seen. This is drawn first and leaves a depth behind: nothing beyond it is painted. It knows the hole only roughly (its edge lies between R/1.28 and R/0.72) and gives way wherever it is not sure.
    //   inner 0: the next world, seen from outside. Shut where the ray passes the hole by; otherwise open as far as the hole reaches, or as this world lets one see
    //   inner 1: this world, seen by an eye that is in the hole itself. Shut wherever the next world's surface lies in the hole, for then so does everything before it. Only at the rim of a fast picture it stays open: there the depth of this world says what rushes past (see `speed` below)
    //   Its colour is that of this world: a point at the rim of something that stands in the hole is half that thing and half what is behind it
    this.veil = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth, toneMapped: false, vertexShader: 'in vec3 position; void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */`precision highp float; precision highp int; precision highp sampler2D; uniform sampler2D tD, tC; uniform vec4 lens; uniform mat3 view; uniform vec3 eye, uC; uniform float uR, inner, rush; out vec4 o;
      float deep(float z){ return (lens.y-lens.x*lens.y/max(z, lens.x))/(lens.y-lens.x); }
      void main(){ ivec2 at = ivec2(gl_FragCoord.xy); o = inner > 0.5 ? vec4(0.0, 0.0, 0.0, 1.0) : texelFetch(tC, at, 0); vec2 u = gl_FragCoord.xy/vec2(textureSize(tD, 0)); float d = texelFetch(tD, at, 0).r; vec3 rd = view*vec3((u*2.0-1.0)*lens.zw, -1.0); float k = length(rd); vec3 dir = rd/k; float far = dir.y < 0.0 ? 900.0 : mix(900.0, 7200.0, pow(clamp(dir.y*1.4,0.0,1.0), 0.65));
        float t = min(d > 0.9999995 ? 1e6 : lens.x*lens.y/(lens.y-(lens.y-lens.x)*d)*k, far), l = length(eye+dir*t-uC);
        if (inner > 0.5){ gl_FragDepth = l*1.28 < uR*0.998-0.02 && !(rush > 0.001 && dir.y > -0.02 && length(u-0.5) > 0.319) ? 0.0 : 1.0; return; }
        if (l*0.72 < uR*1.002+0.02){ gl_FragDepth = 1.0; return; }
        // open as well where only the point beside it lies in the hole (see the gaps in the picture that puts both together)
        ivec2 top = textureSize(tD, 0)-1; for (int i = 0; i < 4; i++){ ivec2 q = i == 0 ? ivec2(1,0) : i == 1 ? ivec2(-1,0) : i == 2 ? ivec2(0,1) : ivec2(0,-1); float dn = texelFetch(tD, clamp(at+q, ivec2(0), top), 0).r; if (dn < d && length(eye+dir*min(lens.x*lens.y/(lens.y-(lens.y-lens.x)*dn)*k, far)-uC)*0.72 < uR*1.002+0.02){ gl_FragDepth = 1.0; return; } }
        vec3 c = uC-eye; float b = dot(c, dir), r = (uR*1.002+0.02)/0.72, h = r*r-dot(c, c)+b*b, far2 = b+sqrt(max(h, 0.0)); gl_FragDepth = h < 0.0 || far2 < 0.0 ? 0.0 : deep(min(t*1.0002+t*t*1e-6, far2)/k+0.01); }`,
      uniforms: { tD: { value: null }, tC: { value: null }, lens: { value: new THREE.Vector4() }, view: { value: new THREE.Matrix3() }, eye: { value: new THREE.Vector3() }, uC: { value: new THREE.Vector3() }, uR: { value: 0 }, inner: { value: 0 }, rush: { value: 0 } } }));
    this.veil.frustumCulled = false; this.veil.renderOrder = -1e9;
    // mist with a real depth to it: a ray through drifting density, lit from the side of the sun
    this.fog = mk(/* glsl */`varying vec2 vU; uniform sampler2D tD; uniform vec4 lens; uniform mat3 view; uniform vec3 eye, sunW; uniform float mode, uT, ground; uniform vec3 airA, airS; uniform vec4 airK;
      float h31(vec3 p){ p = fract(p*vec3(0.1031,0.1030,0.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); }
      float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float hg(float c, float g){ return (1.0-g*g)/pow(1.0+g*g-2.0*g*c, 1.5)*0.25; }
      void main(){ float d = textureLod(tD, vU, 0.0).r, z = lens.x*lens.y/(lens.y-(lens.y-lens.x)*d); vec3 rd = view*vec3((vU*2.0-1.0)*lens.zw, -1.0); float k = length(rd); vec3 dir = rd/k; float D = min(z*k, mode > 1.5 ? airK.w : mode > 0.5 ? 240.0 : 420.0), j = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056,0.00583715)))), T = 1.0; vec3 S = vec3(0.0); float c = dot(dir, sunW);
        vec3 light = mode > 1.5 ? airA+airS*(0.42*hg(c,0.35)+0.22*hg(c,0.80)) : mode > 0.5 ? vec3(0.016,0.026,0.042)+vec3(1.0,0.50,0.21)*(0.055*hg(c,0.55)+0.050*hg(c,0.86)) : vec3(0.46,0.54,0.66)+vec3(1.0,0.74,0.44)*(0.42*hg(c,0.35)+0.22*hg(c,0.80)); float prev = 0.0;
        for (int i=0;i<16;i++){ float q = (float(i)+j)/16.0, t = q*q*D, dt = t-prev; prev = t; vec3 p = eye+dir*t; float den;
          if (mode > 1.5){ vec3 w = p*vec3(airK.z,airK.z*2.6,airK.z)+vec3(uT*0.10,0.0,uT*0.05)*airK.z*14.0; float n = n3(w)*0.65+n3(w*2.6+5.0)*0.35; den = airK.x*exp(-max(p.y-ground,0.0)*airK.y)*smoothstep(0.28,0.76,n)*smoothstep(4.0,26.0,t); }
          else if (mode > 0.5){ float h = max(p.y-ground, 0.0); vec3 w = p*vec3(0.050,0.16,0.050)+vec3(uT*0.10,0.0,uT*0.05); float n = n3(w)*0.65+n3(w*2.7+5.0)*0.35; den = 0.040*exp(-h*0.62)*smoothstep(0.36,0.78,n)*smoothstep(3.0,14.0,t); }
          else { vec3 w = p*vec3(0.017,0.050,0.017)+vec3(uT*0.030,0.0,uT*0.014); float n = n3(w)*0.65+n3(w*2.6+5.0)*0.35; den = (0.022*exp(-max(p.y-0.6,0.0)*0.34)+0.0030*exp(-max(p.y-ground+3.0,0.0)*0.16))*smoothstep(0.30,0.74,n)*smoothstep(10.0,60.0,t); }
          float a = 1.0-exp(-den*dt); S += light*a*T; T *= 1.0-a; }
        gl_FragColor = vec4(S, T); }`, { tD: { value: null }, lens: { value: new THREE.Vector4() }, view: { value: new THREE.Matrix3() }, eye: { value: new THREE.Vector3() }, sunW: { value: new THREE.Vector3() }, mode: { value: 0 }, airA: { value: new THREE.Color() }, airS: { value: new THREE.Color() }, airK: { value: new THREE.Vector4(0.02, 0.2, 0.03, 260) }, uT: { value: 0 }, ground: { value: 0 } });
    this.useMist = this.useAO = true; this.mistK = 1; this.ground = 0; this.v = new THREE.Vector3(); this.sun = SUN;
  }
  size(w, h) {
    [this.main, this.sh, this.a0, this.a1, this.two, this.mix, this.f0, ...(this.mips ?? [])].forEach((t) => t?.dispose()); this.w = w; this.h = h; const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.samples }); this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.sh = new THREE.WebGLRenderTarget(w >> 2, h >> 2, o);
    const both = this.two; this.two = this.mix = null; if (both) this.pair(); this.f0 = new THREE.WebGLRenderTarget(w >> 1, h >> 1, o);
    this.a0 = new THREE.WebGLRenderTarget(w >> 1, h >> 1, o); this.a1 = new THREE.WebGLRenderTarget(w >> 1, h >> 1, o);
    this.mips = [1, 2, 3, 4, 5, 6].map((i) => new THREE.WebGLRenderTarget(Math.max(2, w >> i), Math.max(2, h >> i), o)); this.out.uniforms.px.value.set(1 / w, 1 / h);
  }
  /** all picture passes are compiled in the background, the burning edge above all: it alone takes the driver seconds */
  prepare() {
    const r = this.r, was = this.quad.material, to = r.getRenderTarget(), t0 = performance.now(), L = []; for (const k of ['tear', 'down', 'up', 'shaft', 'fog', 'ao', 'soft', 'out']) { this.quad.material = this[k]; r.setRenderTarget(k === 'out' ? null : this.a0); L.push(r.compileAsync(this.sc, this.cam).then(() => (window.__log ??= []).push(['  pass ' + k, Math.round(performance.now() - t0)]))); }
    { const s = new THREE.Scene(); s.add(this.veil); r.setRenderTarget(this.a0); L.push(r.compileAsync(s, this.cam)); s.remove(this.veil); }
    this.quad.material = was; r.setRenderTarget(to); return Promise.all(L);
  }
  /** draws one hidden crossing, so the real one does not stutter */
  async warm(x, step, to = 'ocean', back = 'valley') {
    const r = this.r, own = r.render, sc = this.sc;                                                      // one world per picture: all of them at once would hold up whatever is on the screen
    for (const t of [0.05, 1.9]) for (let k = 0, n = 1; k < n; k++) {
      n = 0; r.render = (s, c) => { if (s === sc ? k === 0 : n++ === k) own.call(r, s, c); };
      try { this.hidden = true; x.start(to, 0); x.now.t = t; step(1e-4); } finally { r.render = own; this.hidden = false; x.put(back); }
      await new Promise((q) => requestAnimationFrame(() => setTimeout(q, 24))); } }
  /** room for the second world. Once it was needed, a new size brings it along at once, and not in the first picture of a world change */
  pair() { this.two = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, samples: this.samples }); this.two.depthTexture = new THREE.DepthTexture(this.w, this.h, THREE.UnsignedIntType); this.mix = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, depthBuffer: false }); this.r.initRenderTarget(this.two); this.r.initRenderTarget(this.mix); }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.sc, this.cam); }
  /** one world into its picture; veiled: only what the veil lets through */
  world(target, view, cam, veiled) { const r = this.r; r.setRenderTarget(target); view.begin(); if (veiled) view.scene.add(this.veil); try { r.render(view.scene, cam); } finally { if (veiled) view.scene.remove(this.veil); } }
  look(cam, front, from, inner) { const u = this.veil.material.uniforms, th = Math.tan(cam.fov * Math.PI / 360); u.tD.value = from.depthTexture; u.tC.value = from.texture; u.lens.value.set(cam.near, cam.far, th * cam.aspect, th); u.view.value.setFromMatrix4(cam.matrixWorld); u.eye.value.copy(cam.position); u.uC.value.copy(front.c); u.uR.value = front.r; u.inner.value = inner; u.rush.value = this.out.uniforms.speed.value.x; }
  /** view: { scene, begin() } — begin() sets that world's air and brings the rider in */
  draw(view, cam, t, next, front) {
    const r = this.r, o = this.out.uniforms; let src = this.main;
    // which of the two is drawn first, and whole: outside the hole this world, inside it the next one. The other one then only where it can be seen
    const thrift = !!next && this.thrift !== false && front.style === 0, away = next ? cam.position.distanceTo(front.c) : 0, inside = thrift && o.ink.value < 1e-3 && (away + cam.near * 3) * 1.28 < front.r * 0.99 - 0.1;
    // nothing of this world is left, not even at the horizon: it is not drawn any more
    const gone = thrift && front.r > (7200 + away) * 1.29;
    if (!inside && !gone) this.world(this.main, view, cam);
    if (gone) { if (!this.two) this.pair(); front.over(); this.world(this.two, next, cam); front.back(); src = this.two; }
    else if (next) {
      if (!this.two) this.pair();
      const outside = thrift && !inside; if (outside) this.look(cam, front, this.main, 0);
      front.over(); this.world(this.two, next, cam, outside); front.back();
      if (inside) { this.look(cam, front, this.two, 1); const auto = r.shadowMap.autoUpdate; if (front.bare > 150) r.shadowMap.autoUpdate = false; this.world(this.main, view, cam, true); r.shadowMap.autoUpdate = auto; front.over(); next.begin(); front.back(); }
      r.autoClear = false; const m = this.tear.uniforms, th = Math.tan(cam.fov * Math.PI / 360); m.tA.value = this.main.texture; m.dA.value = this.main.depthTexture; m.tB.value = this.two.texture; m.dB.value = this.two.depthTexture; m.lens.value.set(cam.near, cam.far, th * cam.aspect, th); m.view.value.setFromMatrix4(cam.matrixWorld); m.eye.value.copy(cam.position); m.uC.value.copy(front.c); m.uR.value = front.r; m.uT.value = t % 100; m.style.value = front.style; m.edge.value.copy(front.edge); this.pass(this.tear, this.mix); src = this.mix;
    }
    r.autoClear = false; const full = src, ink = this.useAO && !(next && this.thrift !== false && o.ink.value <= 1.001e-4);
    const d = this.down.uniforms; this.mips.forEach((m, i) => { d.t.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); d.first.value = i ? 0 : 1; this.pass(this.down, m); src = m; });
    const u = this.up.uniforms; for (let i = this.mips.length - 1; i > 0; i--) { u.t.value = this.mips[i].texture; u.px.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); this.pass(this.up, this.mips[i - 1]); }
    this.v.copy(cam.position).addScaledVector(this.sun, 1000).project(cam); const s = this.shaft.uniforms, f = this.v.z < 1 ? Math.max(0, 1 - Math.max(0, Math.hypot(this.v.x, this.v.y) - 0.9) / 0.9) : 0; s.amt.value = next ? 0 : f * (this.shafts ?? 1); if (s.amt.value === 0 && this.thrift !== false) { if (!this.sh.dark) { r.setRenderTarget(this.sh); r.clear(); this.sh.dark = true; } } else { this.sh.dark = false; s.sun.value.set(this.v.x * 0.5 + 0.5, this.v.y * 0.5 + 0.5); s.tD.value = this.main.depthTexture; s.tC.value = this.mips[0].texture; this.pass(this.shaft, this.sh); }
    const fk = this.useMist && !next ? this.mistK : 0; if (fk > 0.001) { const a = this.fog.uniforms, th = Math.tan(cam.fov * Math.PI / 360); a.tD.value = this.main.depthTexture; a.lens.value.set(cam.near, cam.far, th * cam.aspect, th); a.view.value.setFromMatrix4(cam.matrixWorld); a.eye.value.copy(cam.position); a.sunW.value.copy(this.sun); a.mode.value = this.mode ?? 0; if (this.air) { a.airA.value.setRGB(...this.air.a); a.airS.value.setRGB(...this.air.s); a.airK.value.set(...this.air.k); } a.uT.value = t % 2000; a.ground.value = this.ground; this.pass(this.fog, this.f0); }
    if (ink) { const a = this.ao.uniforms, th = Math.tan(cam.fov * Math.PI / 360); a.tD.value = this.main.depthTexture; a.lens.value.set(cam.near, cam.far, th * cam.aspect, th); a.px.value.set(1 / this.w, 1 / this.h); a.sunV.value.copy(this.sun).transformDirection(cam.matrixWorldInverse); this.pass(this.ao, this.a0); this.soft.uniforms.t.value = this.a0.texture; this.soft.uniforms.px.value.set(1 / this.a0.width, 1 / this.a0.height); this.pass(this.soft, this.a1); }
    if (this.useAO && !ink) o.ink.value = 0; o.fogK.value = fk; o.tF.value = this.f0.texture; o.tA.value = this.a1.texture; o.tC.value = full.texture; o.tD.value = this.main.depthTexture; o.tB.value = this.mips[0].texture; o.tS.value = this.sh.texture; o.uT.value = t % 10; o.flash.value = this.flash ?? 0; this.pass(this.out, this.hidden ? this.a0 : null); r.autoClear = true;
  }
}
