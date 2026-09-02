import{A as e,C as t,Et as n,I as r,It as i,Jt as a,Lt as o,M as s,Pt as c,Q as l,R as u,Rt as d,S as f,St as p,U as m,X as h,Y as g,Yt as _,_ as v,bt as y,c as b,cn as ee,dn as x,en as te,fn as S,g as ne,h as re,j as ie,k as C,m as ae,on as oe,qt as w,tn as se,tt as T,xt as E,yt as D,z as O}from"./content-DNiPeSUZ.js";import{n as ce,t as k}from"./panels-PJHU6_FU.js";import{t as le}from"./UnrealBloomPass-CPCkrHXS.js";var A=`
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float hash11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i), b = hash21(i + vec2(1.0, 0.0)), c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
`;function ue(){return new _({fog:!0,uniforms:ee.merge([f.fog,{uTime:{value:0}}]),vertexShader:`
      #include <common>
      #include <fog_pars_vertex>
      varying vec3 vLocal;
      varying vec3 vNormalW;
      varying vec3 vColor;
      varying vec3 vScale;
      varying float vSeed;
      void main(){
        vLocal = position;                       // x,z in [-.5,.5], y in [0,1]
        vColor = instanceColor;
        vScale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vSeed = fract(instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.379 + 0.5);
        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,fragmentShader:`
      #include <common>
      #include <fog_pars_fragment>
      uniform float uTime;
      varying vec3 vLocal;
      varying vec3 vNormalW;
      varying vec3 vColor;
      varying vec3 vScale;
      varying float vSeed;
      ${A}
      void main(){
        vec3 n = normalize(vNormalW);
        float wall = 1.0 - abs(n.y);
        bool xFace = abs(n.x) > 0.5;
        // world-unit coords across this face
        float u = (xFace ? vLocal.z * vScale.z : vLocal.x * vScale.x);
        float v = vLocal.y * vScale.y;
        float faceW = xFace ? vScale.z : vScale.x;
        float faceSign = xFace ? sign(n.x) : sign(n.z);

        // base shading: dark concrete/glass, sky light from above, faint rim from neon tint
        float skyL = 0.45 + 0.55 * max(n.y, 0.0);
        vec3 base = vec3(0.012, 0.013, 0.024) * (0.6 + skyL) + vColor * 0.012 * wall;
        vec3 col = base;

        // windows
        vec2 cell = vec2(1.6, 2.1);
        vec2 wc = vec2(u, v) / cell;
        vec2 id = floor(wc);
        vec2 f = fract(wc);
        float win = step(0.22, f.x) * step(f.x, 0.78) * step(0.18, f.y) * step(f.y, 0.72);
        // keep windows off the edges and the ground floor
        float margin = step(0.9, abs(u) / (faceW * 0.5 + 0.0001)) ;
        win *= (1.0 - margin) * step(2.0, v) * step(v, vScale.y - 1.2);
        float h = hash21(id + vec2(vSeed * 91.0, faceSign * 7.0));
        float lit = step(0.62, h);
        float flicker = step(0.985, h) * step(0.5, fract(uTime * (2.0 + h * 4.0) + h));
        lit = max(lit - flicker, 0.0);
        float bright = 0.35 + 0.65 * hash21(id + 3.7);
        vec3 warm = vec3(1.0, 0.78, 0.5);
        vec3 cool = vec3(0.55, 0.85, 1.0);
        vec3 winCol = mix(warm, mix(cool, vColor, 0.5), step(0.55, hash21(id + 11.3)));
        col += winCol * win * lit * bright * 1.1 * wall;

        // neon: vertical edges + crown line on some buildings
        float hasNeon = step(0.3, vSeed);
        float edgeDist = (0.5 - abs(xFace ? vLocal.z : vLocal.x)) * faceW;
        float crownDist = (1.0 - vLocal.y) * vScale.y;
        float pulse = 0.85 + 0.15 * sin(uTime * 2.0 + vSeed * 20.0);
        float neon = smoothstep(0.16, 0.0, edgeDist) * step(0.55, vSeed) + smoothstep(0.22, 0.0, crownDist);
        neon *= wall * hasNeon * pulse;
        col += vColor * neon * 2.6;

        // roof: faint tint + a blinking beacon dot in the centre
        float roof = step(0.5, n.y);
        float beacon = smoothstep(0.08, 0.0, length(vLocal.xz * vScale.xz)) * step(0.5, fract(uTime * 0.7 + vSeed)) * step(28.0, vScale.y);
        col += roof * (vColor * 0.02 + vec3(1.0, 0.1, 0.1) * beacon * 3.0);

        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }
    `})}function de({cell:e,road:t,offset:n}){return new _({fog:!0,uniforms:ee.merge([f.fog,{uTime:{value:0},uCar:{value:new S},uCell:{value:e},uRoad:{value:t},uOffset:{value:n}}]),vertexShader:`
      #include <common>
      #include <fog_pars_vertex>
      varying vec3 vWorld;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,fragmentShader:`
      #include <common>
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform vec3 uCar;
      uniform float uCell;
      uniform float uRoad;
      uniform float uOffset;
      varying vec3 vWorld;
      ${A}
      void main(){
        vec2 p = vWorld.xz;
        vec2 m = mod(p + uOffset, uCell);
        float roadX = step(m.x, uRoad);   // strip running along z
        float roadZ = step(m.y, uRoad);   // strip running along x
        float onRoad = max(roadX, roadZ);

        vec3 asphalt = vec3(0.010, 0.011, 0.018);
        vec3 pave = vec3(0.018, 0.018, 0.028);
        vec3 col = mix(pave, asphalt, onRoad);
        float grain = hash21(floor(p * 3.0));
        col *= 0.8 + 0.4 * grain;

        // wet puddles reflecting the sky glow
        float pud = smoothstep(0.58, 0.72, vnoise(p * 0.12)) * onRoad;
        col += pud * vec3(0.10, 0.06, 0.16);

        // neon kerb lines: cyan on z-roads, magenta on x-roads
        float lx = min(abs(m.x), abs(m.x - uRoad));
        float lz = min(abs(m.y), abs(m.y - uRoad));
        float edgeX = smoothstep(0.22, 0.0, lx) * roadX * (1.0 - roadZ);
        float edgeZ = smoothstep(0.22, 0.0, lz) * roadZ * (1.0 - roadX);
        col += vec3(0.0, 0.85, 1.0) * edgeX * 1.3 + vec3(1.0, 0.15, 0.6) * edgeZ * 1.3;

        // dashed centre lines
        float cx = abs(m.x - uRoad * 0.5);
        float cz = abs(m.y - uRoad * 0.5);
        float dashX = step(0.5, fract(p.y / 5.0));
        float dashZ = step(0.5, fract(p.x / 5.0));
        col += vec3(1.0, 0.85, 0.35) * (smoothstep(0.1, 0.0, cx) * dashX * roadX * (1.0 - roadZ)
                                     + smoothstep(0.1, 0.0, cz) * dashZ * roadZ * (1.0 - roadX)) * 0.45;

        // pavement tile grid on blocks
        vec2 tile = abs(fract(p / 3.0) - 0.5);
        float tl = smoothstep(0.02, 0.0, 0.5 - max(tile.x, tile.y));
        col += tl * (1.0 - onRoad) * 0.015;

        // hover-car under-glow pooling on the ground
        float d = length(p - uCar.xz);
        col += vec3(0.0, 0.8, 1.0) * smoothstep(5.5, 0.0, d) * 0.22;

        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }
    `})}function j(e,t=`#00f0ff`,n=1){return new _({transparent:!0,depthWrite:!1,side:2,blending:2,uniforms:{uMap:{value:e},uColor:{value:new r(t)},uTime:{value:0},uOpacity:{value:n}},vertexShader:`
      varying vec2 vUv;
      uniform float uTime;
      void main(){
        vUv = uv;
        vec3 p = position;
        // subtle wobble
        p.x += sin(uTime * 3.0 + uv.y * 12.0) * 0.03;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,fragmentShader:`
      uniform sampler2D uMap;
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      ${A}
      void main(){
        vec4 t = texture2D(uMap, vUv);
        float scan = 0.82 + 0.18 * sin(vUv.y * 240.0 - uTime * 12.0);
        float flick = 0.9 + 0.1 * hash11(floor(uTime * 18.0));
        float glitch = step(0.985, hash11(floor(uTime * 7.0))) * step(0.5, fract(vUv.y * 6.0 + uTime));
        vec2 uv = vUv + vec2(glitch * 0.02, 0.0);
        t = texture2D(uMap, uv);
        float edge = smoothstep(0.0, 0.06, vUv.y) * smoothstep(1.0, 0.94, vUv.y);
        vec3 col = t.rgb * (0.55 + 0.45 * uColor) + uColor * 0.06;
        float a = (t.a * 0.9 + 0.08) * scan * flick * edge * uOpacity;
        gl_FragColor = vec4(col * 1.4, a);
      }
    `})}function fe(e=`#00f0ff`){return new _({transparent:!0,depthWrite:!1,side:2,blending:2,uniforms:{uColor:{value:new r(e)},uTime:{value:0},uFade:{value:1}},vertexShader:`
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,fragmentShader:`
      uniform vec3 uColor; uniform float uTime; uniform float uFade; varying vec2 vUv;
      void main(){
        float a = pow(1.0 - vUv.y, 1.8) * 0.32 * uFade;
        a *= 0.8 + 0.2 * sin(vUv.y * 40.0 - uTime * 6.0);
        gl_FragColor = vec4(uColor, a);
      }
    `})}function pe(){return new _({transparent:!0,depthWrite:!1,blending:2,uniforms:{uTime:{value:0},uCenter:{value:new S},uRange:{value:60},uHeight:{value:50},uPixelRatio:{value:1}},vertexShader:`
      attribute float aSpeed;
      attribute float aSize;
      uniform float uTime; uniform vec3 uCenter; uniform float uRange; uniform float uHeight; uniform float uPixelRatio;
      varying float vA;
      void main(){
        vec3 p = position;
        float span = uRange * 2.0;
        // keep the drop inside a box around the camera (world-stable wrap)
        p.x = p.x + span * floor((uCenter.x - p.x) / span + 0.5);
        p.z = p.z + span * floor((uCenter.z - p.z) / span + 0.5);
        p.y = mod(p.y - uTime * aSpeed, uHeight);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float dist = -mv.z;
        gl_PointSize = aSize * uPixelRatio * (60.0 / max(dist, 1.0));
        vA = smoothstep(uRange, uRange * 0.2, length(p.xz - uCenter.xz)) * 0.55;
      }
    `,fragmentShader:`
      varying float vA;
      void main(){
        vec2 uv = gl_PointCoord - 0.5;
        float streak = smoothstep(0.08, 0.0, abs(uv.x)) * smoothstep(0.5, 0.1, abs(uv.y));
        gl_FragColor = vec4(vec3(0.6, 0.8, 1.0), streak * vA);
      }
    `})}function me(){return new _({side:1,depthWrite:!1,uniforms:{uTime:{value:0}},vertexShader:`
      varying vec3 vDir;
      void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,fragmentShader:`
      uniform float uTime; varying vec3 vDir;
      ${A}
      void main(){
        float h = clamp(vDir.y, -0.1, 1.0);
        vec3 horizon = vec3(0.11, 0.025, 0.16);
        vec3 mid = vec3(0.035, 0.015, 0.07);
        vec3 top = vec3(0.005, 0.004, 0.012);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.22, h));
        col = mix(col, top, smoothstep(0.2, 0.8, h));
        // distant city glow bands
        float ang = atan(vDir.z, vDir.x);
        col += vec3(0.9, 0.2, 0.6) * smoothstep(0.06, 0.0, abs(h - 0.02)) * (0.18 + 0.12 * vnoise(vec2(ang * 4.0, 0.0)));
        col += vec3(0.0, 0.6, 0.9) * smoothstep(0.03, 0.0, abs(h - 0.01)) * 0.2;
        // huge moon
        vec3 moonDir = normalize(vec3(-0.45, 0.38, -0.8));
        float md = dot(vDir, moonDir);
        col += vec3(0.9, 0.75, 1.0) * smoothstep(0.985, 0.995, md) * 1.6;
        col += vec3(0.5, 0.3, 0.8) * smoothstep(0.92, 0.995, md) * 0.35;
        // stars
        vec2 sp = vDir.xz / (vDir.y + 0.3) * 60.0;
        float s = step(0.995, hash21(floor(sp))) * smoothstep(0.1, 0.5, h);
        col += s * (0.6 + 0.4 * sin(uTime * 2.0 + hash21(floor(sp)) * 30.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `})}var he={uniforms:{tDiffuse:{value:null},uTime:{value:0},uAberration:{value:.0011},uVignette:{value:.9},uSpeed:{value:0}},vertexShader:`
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,fragmentShader:`
    uniform sampler2D tDiffuse; uniform float uTime; uniform float uAberration; uniform float uVignette; uniform float uSpeed;
    varying vec2 vUv;
    void main(){
      vec2 uv = vUv;
      vec2 c = uv - 0.5;
      float r2 = dot(c, c);
      float ab = uAberration * (1.0 + uSpeed * 1.5) * (0.4 + r2 * 2.5);
      vec3 col;
      col.r = texture2D(tDiffuse, uv + c * ab).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - c * ab).b;
      // teal / magenta grade
      col = mix(col, col * vec3(0.95, 1.0, 1.08), 0.5);
      col += vec3(0.02, 0.0, 0.04) * (1.0 - r2 * 2.0);
      // scanlines + vignette
      col *= 0.96 + 0.04 * sin(uv.y * 900.0);
      col *= 1.0 - smoothstep(0.25, 1.1, r2 * 2.2) * uVignette;
      // speed lines at the edges when boosting
      float edge = smoothstep(0.18, 0.5, r2) * uSpeed;
      col += edge * vec3(0.2, 0.6, 1.0) * 0.25;
      gl_FragColor = vec4(col, 1.0);
    }
  `},M=[`#ff2d95`,`#00f0ff`,`#ffe600`,`#9d4dff`,`#ff7a1a`,`#39ff88`];function N({lines:e,color:t=`#00f0ff`,bg:n=`rgba(4,4,12,0.92)`,width:r=512,height:i=256,font:a=`800 110px Syne, Arial, sans-serif`,subFont:o=`500 40px "JetBrains Mono", monospace`,border:c=!0,glow:l=!0}){let u=document.createElement(`canvas`);u.width=r,u.height=i;let d=u.getContext(`2d`);d.fillStyle=n,d.fillRect(0,0,r,i),c&&(d.strokeStyle=t,d.lineWidth=8,d.shadowColor=t,d.shadowBlur=l?28:0,d.strokeRect(14,14,r-28,i-28)),d.textAlign=`center`,d.textBaseline=`middle`;let f=e.length;e.forEach((e,n)=>{let s=n===0;d.font=s?a:o,d.fillStyle=s?t:`#ffffff`,d.shadowColor=t,d.shadowBlur=l?30:0;let c=f===1?i/2:i/(f+1)*(n+1),u=parseInt(d.font.match(/(\d+)px/)[1],10);for(;d.measureText(e).width>r-80&&u>18;)u-=4,d.font=d.font.replace(/\d+px/,`${u}px`);d.fillText(e,r/2,c)});let p=new s(u);return p.colorSpace=w,p.anisotropy=4,p}function P(e=`#00f0ff`,t=256){let n=document.createElement(`canvas`);n.width=n.height=t;let r=n.getContext(`2d`),i=r.createRadialGradient(t/2,t/2,0,t/2,t/2,t/2);i.addColorStop(0,e),i.addColorStop(.35,e),i.addColorStop(1,`rgba(0,0,0,0)`),r.fillStyle=i,r.fillRect(0,0,t,t);let a=new s(n);return a.colorSpace=w,a}function ge(e=`#00f0ff`,t=512){let n=document.createElement(`canvas`);n.width=n.height=t;let r=n.getContext(`2d`);r.translate(t/2,t/2),r.strokeStyle=e,r.shadowColor=e,r.shadowBlur=24,r.lineWidth=14,r.beginPath(),r.arc(0,0,t*.44,0,Math.PI*2),r.stroke(),r.lineWidth=5,r.setLineDash([40,22]),r.beginPath(),r.arc(0,0,t*.34,0,Math.PI*2),r.stroke(),r.setLineDash([]),r.lineWidth=3,r.beginPath(),r.arc(0,0,t*.2,0,Math.PI*2),r.stroke();for(let e=0;e<4;e++)r.rotate(Math.PI/2),r.beginPath(),r.moveTo(t*.2,0),r.lineTo(t*.3,0),r.stroke();let i=new s(n);return i.colorSpace=w,i}function _e(e){let t=e>>>0;return()=>{t=t+1831565813>>>0;let e=t;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}}var F=[{key:`about`,label:`About`,cell:[2,3],color:`#ff9f43`},{key:`thoughts`,label:`Thoughts`,cell:[8,2],color:`#00f0ff`},{key:`achievements`,label:`Achievements`,cell:[9,7],color:`#ffe600`},{key:`projects`,label:`Work`,cell:[2,8],color:`#39ff88`},{key:`contact`,label:`Contact`,cell:[6,9],color:`#ff2d95`}],I=[5,5],L=e=>-198+e*36,R=e=>L(e)+12+12,ve=[[`YASH`,`GADBAIL`],[`AI`,`MAGIC`],[`AUTOMATE`,`EVERYTHING`],[`AR / VR`],[`研究`,`RESEARCH`],[`ネオン`,`NEON`],[`EQUATIONS`,`WORK`],[`GATE`,`'24`],[`AZURE`,`OPENAI`],[`LLM`,`AGENTS`],[`PUNE`,`18.52°N`],[`TINKER`,`STREAM`],[`HPC`],[`VECTOR`,`DB`],[`SWARM`],[`OCR`,`GEMINI`],[`EMPLOYEE`,`OF THE YEAR`],[`BUILD`,`TO LEARN`],[`9.9`,`CGPA`],[`200+`,`STUDENTS`],[`COMPUTER`,`MAGIC`],[`NIGHT`,`CITY`],[`科技`],[`光`],[`DRIFT`],[`BOOST`]],ye=class{constructor(e){this.scene=e,this.rand=_e(1337),this.colliders=[],this.cellColliders=new Map,this.animated=[],this.districts=[],this.traffic=[],this.group=new h,e.add(this.group),this._ground(),this._buildings(),this._streetLights(),this._districts(),this._spawnPlaza(),this._traffic()}get spawn(){return new S(R(I[0]),0,R(I[1]))}isSpecial(e,t){return e===I[0]&&t===I[1]||F.some(n=>n.cell[0]===e&&n.cell[1]===t)}_addCollider(e){this.colliders.push(e);let t=Math.floor((e.minX+198)/36),n=Math.floor((e.maxX+198)/36),r=Math.floor((e.minZ+198)/36),i=Math.floor((e.maxZ+198)/36);for(let a=t;a<=n;a++)for(let t=r;t<=i;t++){let n=`${a},${t}`;this.cellColliders.has(n)||this.cellColliders.set(n,[]),this.cellColliders.get(n).push(e)}}nearby(e,t){let n=Math.floor((e+198)/36),r=Math.floor((t+198)/36),i=[];for(let e=n-1;e<=n+1;e++)for(let t=r-1;t<=r+1;t++){let n=this.cellColliders.get(`${e},${t}`);n&&i.push(...n)}return i}_ground(){let e=new i(596,596,1,1);e.rotateX(-Math.PI/2),this.groundMat=de({cell:36,road:12,offset:198}),this.animated.push(this.groundMat);let t=new E(e,this.groundMat);t.position.y=0,this.group.add(t)}_buildings(){let e=this.rand,t=[];for(let n=0;n<11;n++)for(let r=0;r<11;r++){if(this.isSpecial(n,r))continue;let i=L(n)+12,a=L(r)+12,o=(1-Math.hypot(n-5,r-5)/5)*55,s=e(),c=1.6,l=[];s<.22?l.push([0,0,1,1]):s<.55?e()<.5?l.push([0,0,.5,1],[.5,0,.5,1]):l.push([0,0,1,.5],[0,.5,1,.5]):l.push([0,0,.5,.5],[.5,0,.5,.5],[0,.5,.5,.5],[.5,.5,.5,.5]);for(let[n,r,s,u]of l){if(e()<.08)continue;let l=s*24-c*2,d=u*24-c*2,f=i+n*24+c+l/2,p=a+r*24+c+d/2,m=10+e()*26+o*(.4+e()*.8),h=M[Math.floor(e()*M.length)];if(t.push({x:f,z:p,w:l,d,h:m,color:h}),this._addCollider({minX:f-l/2,maxX:f+l/2,minZ:p-d/2,maxZ:p+d/2,h:m}),m>30&&e()<.5){let n=l*(.45+e()*.3),r=d*(.45+e()*.3);t.push({x:f+(e()-.5)*(l-n)*.6,z:p+(e()-.5)*(d-r)*.6,w:n,d:r,h:m+8+e()*30,color:h})}m>55&&e()<.5&&t.push({x:f,z:p,w:.8,d:.8,h:m+40+e()*25,color:h})}}let n=new C(1,1,1);n.translate(0,.5,0),this.buildingMat=ue(),this.animated.push(this.buildingMat);let i=new T(n,this.buildingMat,t.length),a=new y,o=new r;t.forEach((e,t)=>{a.makeScale(e.w,e.h,e.d),a.setPosition(e.x,0,e.z),i.setMatrixAt(t,a),i.setColorAt(t,o.set(e.color))}),i.instanceMatrix.needsUpdate=!0,i.instanceColor.needsUpdate=!0,i.frustumCulled=!1,this.group.add(i),this.buildingSpecs=t,this._billboards(t)}_billboards(e){let t=this.rand,n=e.filter(e=>e.w>6&&e.h>18),r=Math.min(90,n.length);this.signs=[];let a=ve.map((e,t)=>N({lines:e,color:M[t%M.length]}));for(let e=0;e<r;e++){let e=n[Math.floor(t()*n.length)],r=Math.floor(t()*a.length),o=a[r],s=M[r%M.length],c=Math.floor(t()*4),l=c<2?e.d:e.w,u=Math.min(l*.8,6+t()*8),d=u*.5,f=6+t()*(e.h-d-8),m=t()<.35,h=m?j(o,s,.9):new p({map:o,toneMapped:!1,side:2});m&&this.animated.push(h);let g=new E(new i(u,d),h),_=m?1.2:.08;c===0&&(g.position.set(e.x+e.w/2+_,f+d/2,e.z),g.rotation.y=Math.PI/2),c===1&&(g.position.set(e.x-e.w/2-_,f+d/2,e.z),g.rotation.y=-Math.PI/2),c===2&&g.position.set(e.x,f+d/2,e.z+e.d/2+_),c===3&&(g.position.set(e.x,f+d/2,e.z-e.d/2-_),g.rotation.y=Math.PI),this.group.add(g),this.signs.push(g)}}_streetLights(){let e=this.rand,t=[];for(let n=0;n<=11;n++){let r=L(n);for(let n=-192;n<198;n+=18)e()<.5?t.push([r-.5,n,0]):t.push([r+12+.5,n,0]);for(let n=-192;n<198;n+=18)e()<.5?t.push([n,r-.5,1]):t.push([n,r+12+.5,1])}let n=new C(.18,5,.18);n.translate(0,2.5,0);let i=new p({color:16777215,toneMapped:!1}),a=new T(n,i,t.length),o=new y,s=new r;t.forEach((e,t)=>{o.makeTranslation(e[0],0,e[1]),a.setMatrixAt(t,o),a.setColorAt(t,s.set(e[2]?`#ff2d95`:`#00f0ff`).multiplyScalar(.9))}),a.instanceMatrix.needsUpdate=!0,a.instanceColor.needsUpdate=!0,this.group.add(a)}_districts(){for(let e of F){let t=R(e.cell[0]),n=R(e.cell[1]),r=new h;r.position.set(t,0,n);let a=new E(new i(16,16),new p({map:ge(e.color),transparent:!0,depthWrite:!1,toneMapped:!1,blending:2}));a.rotation.x=-Math.PI/2,a.position.y=.05,r.add(a);let o=new E(new i(22,22),new p({map:P(e.color),transparent:!0,depthWrite:!1,opacity:.35,blending:2}));o.rotation.x=-Math.PI/2,o.position.y=.03,r.add(o);let s=fe(e.color);this.animated.push(s);let c=new E(new O(1,1.8,90,16,1,!0),s);c.position.y=45,r.add(c);let l=j(N({lines:[e.label.toUpperCase(),`DISTRICT`],color:e.color,width:640,height:256}),e.color,1);this.animated.push(l);let u=new E(new i(14,5.6),l);u.position.y=9,r.add(u);let d=new C(.6,7,.6);d.translate(0,3.5,0);let f=new p({color:e.color,toneMapped:!1});for(let[e,i]of[[-1,-1],[1,-1],[1,1],[-1,1]]){let a=new E(d,f);a.position.set(e*10.8,0,i*10.8),r.add(a),this._addCollider({minX:t+e*10.8-.4,maxX:t+e*10.8+.4,minZ:n+i*10.8-.4,maxZ:n+i*10.8+.4,h:7})}this.group.add(r),this.districts.push({...e,x:t,z:n,group:r,ring:a,holo:u,beamMat:s,radius:7.5,visited:!1})}}_spawnPlaza(){let e=R(I[0]),t=R(I[1]),n=j(N({lines:[`YASH GADBAIL`,`NEON DISTRICT // DRIVE TO EXPLORE`],color:`#00f0ff`,width:1024,height:320}),`#00f0ff`,1);this.animated.push(n);let r=new E(new i(22,6.9),n);r.position.set(e,12,t-10),this.group.add(r),this.spawnHolo=r;let a=new E(new i(26,26),new p({map:P(`#7c5cff`),transparent:!0,depthWrite:!1,opacity:.14,blending:2}));a.rotation.x=-Math.PI/2,a.position.set(e,.03,t),this.group.add(a)}_traffic(){let e=this.rand,t=new C(3.2,.35,1.1),n=new p({color:16777215,toneMapped:!1}),i=new T(t,n,40),a=new r;for(let t=0;t<40;t++){let n=e()<.5,r=L(Math.floor(e()*12))+6+(e()-.5)*4;this.traffic.push({alongX:n,laneCoord:r,pos:-198+e()*396,y:35+e()*45,speed:(18+e()*22)*(e()<.5?1:-1)}),i.setColorAt(t,a.set(e()<.5?`#ff5c5c`:`#ffffff`))}i.instanceColor.needsUpdate=!0,this.trafficMesh=i,this.group.add(i)}update(e,t,n){for(let t of this.animated)t.uniforms.uTime.value=e;this.groundMat.uniforms.uCar.value.copy(n);for(let t of this.districts){t.ring.rotation.z=e*.25;let r=Math.hypot(n.x-t.x,n.z-t.z);t.beamMat.uniforms.uFade.value=D.smoothstep(r,4,22)*.9+.1,t.holo.lookAt(n.x,t.holo.position.y+t.group.position.y,n.z),t.holo.position.y=9+Math.sin(e*1.5+t.x)*.3}this.spawnHolo&&this.spawnHolo.lookAt(n.x,this.spawnHolo.position.y,n.z);let r=new y;this.traffic.forEach((e,n)=>{e.pos+=e.speed*t,e.pos>218&&(e.pos=-218),e.pos<-218&&(e.pos=218),e.alongX?(r.makeRotationY(0),r.setPosition(e.pos,e.y,e.laneCoord)):(r.makeRotationY(Math.PI/2),r.setPosition(e.laneCoord,e.y,e.pos)),this.trafficMesh.setMatrixAt(n,r)}),this.trafficMesh.instanceMatrix.needsUpdate=!0}},z=42,be=1.55,B=28,xe=40,Se=2.2,Ce=.985,V=1.5,we=class{constructor(e,t){this.scene=e,this.city=t,this.pos=t.spawn.clone(),this.pos.y=0,this.heading=Math.PI,this.speed=0,this.vel=new x(0,0),this.boostMeter=1,this.boosting=!1,this.drifting=!1,this.collided=0,this.forward=new S(0,0,-1),this.group=new h,this.group.position.copy(this.pos),this.group.position.y=.9,e.add(this.group),this._build()}_build(){let e=this.group,t=new h;this.body=t,e.add(t);let r=new n({color:1315868,metalness:.6,roughness:.35}),a=new p({color:61695,toneMapped:!1}),s=new p({color:16723349,toneMapped:!1}),c=new p({color:16777215,toneMapped:!1}),l=new p({color:16719904,toneMapped:!1}),d=new n({color:725536,metalness:.9,roughness:.1,emissive:666170,emissiveIntensity:.6}),f=new E(new C(2.2,.55,4.2),r);f.position.y=.1,t.add(f);let m=new E(new C(1.8,.35,1.2),r);m.position.set(0,.02,-2.5),m.rotation.x=.08,t.add(m);let g=new E(new C(1.5,.55,2),d);g.position.set(0,.62,.1),t.add(g);let _=new E(new C(2.4,.08,.5),r);_.position.set(0,.75,1.9),t.add(_);for(let e of[-1,1]){let n=new E(new C(.08,.4,.3),r);n.position.set(e*1,.55,1.9),t.add(n);let i=new E(new C(.06,.08,3.6),e<0?s:a);i.position.set(e*1.12,.1,0),t.add(i);let o=new E(new C(.5,.12,.1),c);o.position.set(e*.6,.1,-3.1),t.add(o);let u=new E(new C(.7,.1,.08),l);u.position.set(e*.6,.2,2.14),t.add(u);let d=new E(new O(.28,.34,.5,16),a);d.rotation.x=Math.PI/2,d.position.set(e*.55,0,2.3),t.add(d)}let v=new E(new C(2.4,.04,.06),s);v.position.set(0,.75,2.16),t.add(v),this.flames=[];for(let e of[-1,1]){let n=new E(new u(.26,1.6,12),new p({color:6747903,transparent:!0,opacity:.55,toneMapped:!1,blending:2,depthWrite:!1}));n.rotation.x=-Math.PI/2,n.position.set(e*.55,0,3.3),t.add(n),this.flames.push(n)}let y=new E(new i(4.5,7),new p({map:P(`#00f0ff`),transparent:!0,opacity:.4,depthWrite:!1,blending:2}));y.rotation.x=-Math.PI/2,y.position.y=-.78,t.add(y),this.glow=y,this.lights=[];for(let e of[-1,1]){let n=new se(12578815,60,60,.45,.6,1.2);n.position.set(e*.6,.2,-2.9),n.target.position.set(e*.6,-.8,-20),t.add(n,n.target),this.lights.push(n)}let b=new o(61695,12,10,1.5);b.position.y=-.4,t.add(b)}reset(e,t=Math.PI){this.pos.set(e.x,0,e.z),this.heading=t,this.speed=0,this.vel.set(0,0)}update(e,t,n){let r=new x(-Math.sin(this.heading),-Math.cos(this.heading)),i=t.boost&&this.boostMeter>.02&&t.throttle>0;this.boosting=i,this.boostMeter=i?Math.max(0,this.boostMeter-e*.45):Math.min(1,this.boostMeter+e*.18);let a=z*(i?be:1),o=this.vel.dot(r);t.throttle>0?this.speed=Math.min(a,o+B*(i?1.5:1)*t.throttle*e):t.throttle<0?this.speed=o>.5?Math.max(0,o-xe*e):Math.max(-14,o+B*.7*t.throttle*e):(this.speed=o*Ce**(e*60),Math.abs(this.speed)<.05&&(this.speed=0)),t.brake&&(this.speed*=.975**(e*60));let s=D.clamp(Math.abs(this.speed)/z,0,1),c=t.steer*Se*(.35+.65*Math.min(1,s*2))*e*Math.sign(this.speed||1);this.heading-=c*(t.brake?1.35:1),r.set(-Math.sin(this.heading),-Math.cos(this.heading));let l=t.brake?.05:.16,u=r.clone().multiplyScalar(this.speed);this.vel.lerp(u,1-(1-l)**(e*60)),this.drifting=t.brake&&Math.abs(this.speed)>10&&Math.abs(t.steer)>.3,this.pos.x+=this.vel.x*e,this.pos.z+=this.vel.y*e,this.collided*=.9;let d=this.city.nearby(this.pos.x,this.pos.z);for(let e of d){let t=D.clamp(this.pos.x,e.minX,e.maxX),n=D.clamp(this.pos.z,e.minZ,e.maxZ),i=this.pos.x-t,a=this.pos.z-n,o=Math.hypot(i,a);if(o<V){if(o<1e-4){let t=this.pos.x-e.minX,n=e.maxX-this.pos.x,r=this.pos.z-e.minZ,s=e.maxZ-this.pos.z,c=Math.min(t,n,r,s);c===t?(i=-1,a=0):c===n?(i=1,a=0):c===r?(i=0,a=-1):(i=0,a=1),o=-c}else i/=o,a/=o;let t=V-o;this.pos.x+=i*t,this.pos.z+=a*t;let n=this.vel.x*i+this.vel.y*a;if(n<0){let e=-n;this.vel.x-=1.35*n*i,this.vel.y-=1.35*n*a,this.vel.multiplyScalar(.6),this.speed=this.vel.dot(r),this.collided=Math.max(this.collided,Math.min(1,e/25))}}}Math.abs(this.pos.x)>238&&(this.pos.x=Math.sign(this.pos.x)*238,this.vel.x*=-.5),Math.abs(this.pos.z)>238&&(this.pos.z=Math.sign(this.pos.z)*238,this.vel.y*=-.5),this.forward.set(r.x,0,r.y);let f=.9+Math.sin(n*3.1)*.05+Math.sin(n*5.3)*.02;this.group.position.set(this.pos.x,f,this.pos.z),this.group.rotation.y=this.heading;let p=D.clamp((this.vel.x*-r.y+this.vel.y*r.x)/20,-1,1),m=-t.steer*.22*s-p*.25,h=-(t.throttle>0?.06:t.throttle<0?-.05:0)*(i?1.6:1);this.body.rotation.z+=(m-this.body.rotation.z)*Math.min(1,e*8),this.body.rotation.x+=(h-this.body.rotation.x)*Math.min(1,e*6);let g=.25+Math.max(0,t.throttle)*(i?1:.5)+Math.abs(this.speed)/z*.3;for(let e of this.flames)e.scale.set(1,g+Math.random()*.15,1),e.position.z=2.45+g*1.6/2,e.material.color.set(i?16731647:6747903);this.glow.material.opacity=.3+s*.2+(i?.2:0)}get kmh(){return Math.round(Math.abs(this.vel.length())*3.2)}},Te=class{constructor(e,t){this.camera=e,this.city=t,this.pos=new S,this.look=new S,this.shake=0,this.baseFov=62,this.mode=`chase`,this.orbitT=0}snapTo(e){let t=e.forward;this.pos.set(e.pos.x-t.x*9,4,e.pos.z-t.z*9),this.look.set(e.pos.x,1.2,e.pos.z),this.camera.position.copy(this.pos),this.camera.lookAt(this.look)}update(e,t,n){let r=t.forward,i=t.vel.length(),a=D.clamp(i/42,0,1.5),o,s;if(this.mode===`orbit`){this.orbitT+=e;let n=this.orbitT*.25;o=new S(t.pos.x+Math.sin(n)*16,6+Math.sin(this.orbitT*.5)*1.5,t.pos.z+Math.cos(n)*16),s=new S(t.pos.x,3,t.pos.z)}else{let e=9.5+a*3.5,n=4.2+a*1.2;o=new S(t.pos.x-r.x*e,n,t.pos.z-r.z*e),s=new S(t.pos.x+r.x*6,1+a*.4,t.pos.z+r.z*6);let i=this.city.nearby(t.pos.x,t.pos.z),c=new S(t.pos.x,1.5,t.pos.z),l=o.clone().sub(c),u=l.length();l.normalize();let d=u;for(let e of i){if(e.h<n)continue;let t=Ee(c,l,e);t!==null&&t<d&&(d=t)}d<u&&(o.copy(c).addScaledVector(l,Math.max(2.5,d-1)),o.y=Math.max(o.y,2.5))}let c=1-.001**e;this.pos.lerp(o,c*.9),this.look.lerp(s,c),this.shake=Math.max(this.shake*.9,t.collided*.6);let l=t.boosting?.04:0,u=(Math.random()-.5)*(this.shake+l),d=(Math.random()-.5)*(this.shake+l);this.camera.position.set(this.pos.x+u,this.pos.y+d,this.pos.z+u),this.camera.lookAt(this.look);let f=this.baseFov+a*10+(t.boosting?6:0);this.camera.fov+=(f-this.camera.fov)*Math.min(1,e*4),this.camera.updateProjectionMatrix()}};function Ee(e,t,n){let r=-1/0,i=1/0,a=[[`x`,n.minX,n.maxX],[`z`,n.minZ,n.maxZ],[`y`,0,n.h]];for(let[n,o,s]of a){let a=t[n],c=e[n];if(Math.abs(a)<1e-6){if(c<o||c>s)return null;continue}let l=(o-c)/a,u=(s-c)/a;if(l>u&&([l,u]=[u,l]),r=Math.max(r,l),i=Math.min(i,u),r>i)return null}return i<0?null:Math.max(r,0)}var De=class{constructor(t,n=2500,r=60,i=50){let a=new ie,o=new Float32Array(n*3),s=new Float32Array(n),c=new Float32Array(n);for(let e=0;e<n;e++)o[e*3]=(Math.random()-.5)*r*2,o[e*3+1]=Math.random()*i,o[e*3+2]=(Math.random()-.5)*r*2,s[e]=30+Math.random()*25,c[e]=6+Math.random()*10;a.setAttribute(`position`,new e(o,3)),a.setAttribute(`aSpeed`,new e(s,1)),a.setAttribute(`aSize`,new e(c,1)),this.mat=pe(),this.mat.uniforms.uRange.value=r,this.mat.uniforms.uHeight.value=i,this.points=new d(a,this.mat),this.points.frustumCulled=!1,t.add(this.points)}update(e,t,n){this.mat.uniforms.uTime.value=e,this.mat.uniforms.uCenter.value.copy(t),this.mat.uniforms.uPixelRatio.value=n}},Oe=class{constructor(e,{quality:n=`high`}={}){this.canvas=e,this.quality=n,this.timer=new oe,this.elapsed=0;let r=Math.min(window.devicePixelRatio,n===`high`?2:1.25);this.renderer=new t({canvas:e,antialias:!1,powerPreference:`high-performance`}),this.renderer.setPixelRatio(r),this.renderer.toneMapping=4,this.renderer.toneMappingExposure=1.05,this.renderer.setClearColor(459791),this.scene=new a,this.scene.fog=new g(656660,n===`high`?.007:.009),this.camera=new c(62,1,.1,900),this.scene.add(new l(3811946,656914,.9));let i=new m(10321151,.6);i.position.set(-60,90,-40),this.scene.add(i),this.skyMat=me();let o=new E(new te(800,32,16),this.skyMat);this.scene.add(o),this.city=new ye(this.scene),this.vehicle=new we(this.scene,this.city),this.rig=new Te(this.camera,this.city),this.rain=new De(this.scene,n===`high`?2600:1200),this._post(),window.addEventListener(`resize`,()=>this.resize()),this.resize(),this.rig.snapTo(this.vehicle)}_post(){this.composer=new ne(this.renderer),this.composer.addPass(new re(this.scene,this.camera)),this.bloom=new le(new x(1,1),this.quality===`high`?.62:.5,.5,.72),this.composer.addPass(this.bloom),this.cyber=new v(he),this.composer.addPass(this.cyber),this.composer.addPass(new ae)}resize(){let e=window.innerWidth,t=window.innerHeight;this.camera.aspect=e/t,this.camera.updateProjectionMatrix(),this.renderer.setSize(e,t),this.composer.setSize(e,t),this.bloom.setSize(e/2,t/2)}update(e,{paused:t=!1}={}){this.timer.update();let n=Math.min(this.timer.getDelta(),1/20);this.elapsed+=n;let r=this.elapsed;t?this.vehicle.update(n,{throttle:0,steer:0,brake:!0,boost:!1},r):this.vehicle.update(n,e,r),this.rig.update(n,this.vehicle,r),this.city.update(r,n,this.vehicle.pos),this.rain.update(r,this.camera.position,this.renderer.getPixelRatio()),this.skyMat.uniforms.uTime.value=r;let i=D.clamp(this.vehicle.vel.length()/42,0,1.5);return this.cyber.uniforms.uTime.value=r,this.cyber.uniforms.uSpeed.value=this.vehicle.boosting?.6+i*.3:Math.max(0,i-.8)*.5,this.composer.render(),n}},H=e=>document.querySelector(e),ke=class{constructor(e){this.city=e,this.mapCanvas=H(`.minimap canvas`),this.mapCtx=this.mapCanvas.getContext(`2d`),this.size=this.mapCanvas.width,this.scale=this.size/396,this.bigMap=!1,this._staticMap(),this.speedEl=H(`[data-speed]`),this.boostEl=H(`[data-boost]`),this.promptEl=H(`.prompt`),this.promptText=H(`.prompt span`),this.toastEl=H(`.toast`),this.objectives=H(`[data-objectives]`),this.progressEl=H(`[data-progress]`),this.panel=H(`.panel`),this.panelBody=H(`.panel__body`),this.openKey=null,this.onClose=null,this._toastTimer=null,this.objectives.innerHTML=e.districts.map(e=>`<li data-obj="${e.key}"><i style="--c:${e.color}"></i>${e.label}</li>`).join(``),H(`.panel__close`).addEventListener(`click`,()=>this.closePanel()),this.panel.addEventListener(`click`,e=>{e.target===this.panel&&this.closePanel()})}_staticMap(){let e=document.createElement(`canvas`);e.width=e.height=this.size;let t=e.getContext(`2d`);t.fillStyle=`rgba(6,6,14,0.85)`,t.fillRect(0,0,this.size,this.size),t.fillStyle=`rgba(255,255,255,0.16)`;for(let e of this.city.colliders)e.h<8||t.fillRect((e.minX+198)*this.scale,(e.minZ+198)*this.scale,(e.maxX-e.minX)*this.scale,(e.maxZ-e.minZ)*this.scale);this.staticMap=e}setProgress(e,t){this.progressEl.textContent=`${e}/${t}`}markVisited(e){this.objectives.querySelector(`[data-obj="${e}"]`)?.classList.add(`is-done`)}prompt(e){e?(this.promptText.textContent=e,this.promptEl.classList.add(`is-on`)):this.promptEl.classList.remove(`is-on`)}toast(e,t=3200){this.toastEl.innerHTML=e,this.toastEl.classList.add(`is-on`),clearTimeout(this._toastTimer),this._toastTimer=setTimeout(()=>this.toastEl.classList.remove(`is-on`),t)}openPanel(e){k[e]&&(this.panelBody.innerHTML=k[e](),this.panel.dataset.key=e,this.panel.classList.add(`is-open`),this.panel.setAttribute(`aria-hidden`,`false`),this.openKey=e,this.panelBody.scrollTop=0)}closePanel(){this.openKey&&(this.panel.classList.remove(`is-open`),this.panel.setAttribute(`aria-hidden`,`true`),this.openKey=null,this.onClose?.())}toggleBigMap(e){this.bigMap=e??!this.bigMap,H(`.minimap`).classList.toggle(`is-big`,this.bigMap)}update(e,t){this.speedEl.textContent=String(e.kmh).padStart(3,`0`),this.boostEl.style.setProperty(`--v`,e.boostMeter.toFixed(3)),this.boostEl.classList.toggle(`is-boosting`,e.boosting);let n=this.mapCtx,r=this.size,i=this.scale;n.clearRect(0,0,r,r),n.drawImage(this.staticMap,0,0);for(let e of this.city.districts){let a=(e.x+198)*i,o=(e.z+198)*i,s=4+Math.sin(t*3+e.x)*1.2;n.beginPath(),n.arc(a,o,s,0,Math.PI*2),n.fillStyle=e.visited?`rgba(255,255,255,0.35)`:e.color,n.shadowColor=e.color,n.shadowBlur=e.visited?0:8,n.fill(),n.shadowBlur=0,this.bigMap&&(n.fillStyle=`#fff`,n.font=`600 10px "JetBrains Mono", monospace`,n.textAlign=`center`,n.fillText(e.label.toUpperCase(),Math.min(Math.max(a,38),r-40),o-9))}let a=(e.pos.x+198)*i,o=(e.pos.z+198)*i;n.save(),n.translate(a,o),n.rotate(-e.heading),n.fillStyle=`#00f0ff`,n.shadowColor=`#00f0ff`,n.shadowBlur=10,n.beginPath(),n.moveTo(0,-6),n.lineTo(4,5),n.lineTo(0,3),n.lineTo(-4,5),n.closePath(),n.fill(),n.restore()}},U=e=>document.querySelector(e),W=window.matchMedia(`(hover: none) and (pointer: coarse)`).matches,Ae=W||navigator.hardwareConcurrency<=4;document.body.classList.toggle(`is-touch`,W);var je=U(`.loader`),Me=U(`[data-pct]`),Ne=U(`.loader__fill`),Pe=e=>{Me.textContent=Math.round(e),Ne.style.width=`${e}%`};Fe(`[data-name]`).forEach(e=>e.textContent=b.name);function Fe(e){return[...document.querySelectorAll(e)]}var G=0,Ie=setInterval(()=>{G=Math.min(70,G+3+Math.random()*4),Pe(G)},60),K,q,J,Y=`loading`,X=0,Le=null,Z=0;requestAnimationFrame(()=>{try{K=new Oe(U(`#game`),{quality:Ae?`low`:`high`})}catch(e){console.error(e),ze();return}q=new ce,J=new ke(K.city),J.setProgress(0,K.city.districts.length),J.onClose=()=>{Y=`play`,q.enabled=!0,q.clearPressed()},U(`[data-fast-travel]`).innerHTML=K.city.districts.map(e=>`<button data-travel="${e.key}"><i style="--c:${e.color}"></i>${e.label}</button>`).join(``),U(`[data-fast-travel]`).addEventListener(`click`,e=>{let t=e.target.closest(`[data-travel]`);t&&(Ve(t.dataset.travel),$())}),K.rig.mode=`orbit`;let e=0,t=()=>{K.update(q,{paused:!0}),e++,e<3?requestAnimationFrame(t):Re()};requestAnimationFrame(t)});function Re(){clearInterval(Ie);let e=G,t=()=>{e+=6,Pe(Math.min(100,e)),e<100?requestAnimationFrame(t):(je.classList.add(`is-done`),U(`.title`).classList.add(`is-on`),Y=`title`,Ue())};t()}function ze(){je.innerHTML=`<div class="loader__inner"><div class="loader__name">WebGL unavailable</div>
    <p style="color:#a9adc9;margin:12px 0 20px">Your browser could not start the 3D city. You can still read the classic version.</p>
    <a class="btn" href="./classic.html">Open classic portfolio →</a></div>`}function Be(){Y===`title`&&(U(`.title`).classList.remove(`is-on`),U(`.hud`).classList.add(`is-on`),K.rig.mode=`chase`,Y=`play`,q.enabled=!0,q.clearPressed(),setTimeout(()=>J.toast(`<b>Drive to a glowing beam</b> to discover a district. <kbd>M</kbd> for the map.`),900))}U(`[data-start]`).addEventListener(`click`,Be),U(`[data-resume]`).addEventListener(`click`,$),U(`[data-menu]`).addEventListener(`click`,()=>Y===`play`?Q():$()),U(`[data-reset]`).addEventListener(`click`,()=>{K.vehicle.reset(K.city.spawn),$()});function Q(){Y===`play`&&(Y=`menu`,q.enabled=!1,U(`.menu`).classList.add(`is-on`))}function $(){Y===`menu`&&(Y=`play`,q.enabled=!0,q.clearPressed(),U(`.menu`).classList.remove(`is-on`))}function Ve(e){let t=K.city.districts.find(t=>t.key===e);t&&(K.vehicle.reset({x:t.x,z:t.z+16},0),K.rig.snapTo(K.vehicle),J.toast(`Fast-travelled to <b>${t.label}</b>`))}function He(e){Y=`panel`,q.enabled=!1,J.prompt(``),J.openPanel(e.key),e.visited||(e.visited=!0,X++,J.markVisited(e.key),J.setProgress(X,K.city.districts.length),X===K.city.districts.length&&setTimeout(()=>J.toast(`✦ You explored the whole district. <a href="mailto:${b.email}">Let's talk →</a>`,6e3),400))}function Ue(){requestAnimationFrame(Ue),q.update(),Y===`title`&&(q.pressed(`Enter`)||q.pressed(`Space`))&&Be(),q.pressed(`Escape`)&&(Y===`panel`?J.closePanel():Y===`menu`?$():Y===`play`&&Q()),Y===`play`&&q.pressed(`KeyM`)&&J.toggleBigMap(),Y===`play`&&q.pressed(`KeyR`)&&(K.vehicle.reset(K.city.spawn),J.toast(`Back to the plaza`));let e=Y!==`play`,t=K.update(q,{paused:e});if(Y===`play`){let e=K.vehicle,n=null;for(let t of K.city.districts)if(Math.hypot(e.pos.x-t.x,e.pos.z-t.z)<t.radius){n=t;break}if(n!==Le&&(Le=n,Z=0),n){Z+=t,J.prompt(`${n.visited?`Revisit`:`Enter`} ${n.label} district`);let r=e.vel.length()<6,i=!n.visited&&r&&Z>.5;(q.pressed(`KeyE`)||i)&&He(n),U(`[data-btn="action"]`)?.classList.add(`is-on`)}else J.prompt(``),U(`[data-btn="action"]`)?.classList.remove(`is-on`)}J.update(K.vehicle,K.elapsed)}