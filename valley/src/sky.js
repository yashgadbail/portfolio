// The sky is a photograph with its own light kept (Poly Haven, 8K); everything in the valley is lit by it.
import * as THREE from 'three';
import { SUN, HAZE, tex, U, upload } from './look.js';
import { pmrem } from './breath.js';

const AZ = 213.9 / 360;                                               // where the sun stands in the scanned picture
const LIFT = 0.105;                                                   // the hills stand high here, so the low clouds are raised above them
/** compiles a small scene in the background, for the kind of target that light from a sky is worked out in */
export async function ahead(renderer, scene, cam = new THREE.PerspectiveCamera()) { const was = renderer.getRenderTarget(), rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); renderer.setRenderTarget(rt); const p = renderer.compileAsync(scene, cam); renderer.setRenderTarget(was); await p; rt.dispose(); }
export async function buildSky(scene, renderer) {
  const s = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { tSky: { value: tex('sky') }, uSoft: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position.z = gl_Position.w*0.999999; }',
    fragmentShader: `varying vec3 vD; uniform sampler2D tSky; uniform float uSoft; ${HAZE}
      void main(){ vec3 d = normalize(vD); float az = atan(d.x, -d.z)/6.2831853 + ${(AZ - Math.atan2(SUN.x, -SUN.z) / (2 * Math.PI) + 1).toFixed(5)}, up = asin(clamp(d.y,-1.0,1.0)), el = 0.5-(up-${LIFT.toFixed(3)}*exp(-max(up,0.0)*2.2))/3.14159265;
        vec2 uv = vec2(az, el/0.52979); vec2 dx = dFdx(uv), dy = dFdy(uv); dx.x -= floor(dx.x+0.5); dy.x -= floor(dy.x+0.5);
        vec3 y = min(textureGrad(tSky, uv, dx, dy).rgb, vec3(0.965)); vec3 c = y/(1.0-y)/1.2; if (uSoft > 0.5) c = min(c, vec3(2.5));
        float lum = dot(c, vec3(0.2126,0.7152,0.0722)), blue = clamp((c.b-c.r)/(c.b+0.001), 0.0, 1.0);
        c = mix(c*vec3(0.80,0.755,0.70), c*vec3(0.62,1.02,1.16), smoothstep(0.12,0.50,blue));
        float s = max(dot(d, vec3(${SUN.x},${SUN.y},${SUN.z})), 0.0);
        c = mix(c, hazeColor(d), exp(-max(d.y,0.0)*9.0)*0.80); if (d.y < 0.0) c = hazeColor(vec3(d.x,0.0,d.z));
        c += vec3(1.0,0.86,0.62)*(pow(s,900.0)*14.0*(1.0-uSoft) + pow(s,60.0)*0.35);
        gl_FragColor = vec4(c, 1.0); }`,
  }));
  s.frustumCulled = false; s.renderOrder = -10; s.layers.enable(1); scene.add(s);

  // light from all sides, taken from this very sky with a warm green floor under it
  const pm = pmrem(renderer), tmp = new THREE.Scene(), dome = s.clone(); dome.material = s.material.clone(); dome.material.uniforms.uSoft.value = 1; dome.material.uniforms.tSky.value = tex('sky'); dome.scale.setScalar(0.01); tmp.add(dome);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(80, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.16, 0.155, 0.055), fog: false })); floor.position.y = -2; tmp.add(floor);
  await upload(renderer, tex('sky')); await ahead(renderer, tmp);
  scene.environment = pm.fromScene(tmp, 0.02, 0.1, 100).texture; scene.environmentIntensity = 0.80;

  return { dome: s, update(cam, dt) { s.position.copy(cam.position); s.rotation.y += dt * 0.00035; } };
}
