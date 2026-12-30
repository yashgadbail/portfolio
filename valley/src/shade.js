// Can this device compare shadows? Where it cannot, everything near the rider lies in the dark (seen on a simulated iPhone).
// So a small white wall in full sun is drawn once: if it comes out dark, the ride goes on without shadows, but bright.
import * as THREE from 'three';
export function shadowsWork(r) {
  const scene = new THREE.Scene(), g = new THREE.PlaneGeometry(4, 4), m = new THREE.MeshLambertMaterial(), wall = new THREE.Mesh(g, m), sun = new THREE.DirectionalLight(0xffffff, 3), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10), rt = new THREE.WebGLRenderTarget(8, 8), px = new Uint8Array(4 * 64), old = r.getRenderTarget();
  wall.receiveShadow = wall.castShadow = true; sun.position.set(0.6, 0.5, 3); sun.castShadow = true; sun.shadow.mapSize.set(64, 64); sun.shadow.camera.near = 0.5; sun.shadow.camera.far = 8; sun.shadow.bias = -0.01; scene.add(wall, sun); cam.position.z = 5; let ok = true;
  try { r.setRenderTarget(rt); r.clear(); r.render(scene, cam); r.readRenderTargetPixels(rt, 0, 0, 8, 8, px); let s = 0; for (let i = 0; i < 64; i++) s += px[i * 4] / 64; ok = s > 90; shadowsWork.said = Math.round(s); } catch { ok = true; }
  r.setRenderTarget(old); sun.shadow.map?.dispose(); sun.dispose(); rt.dispose(); g.dispose(); m.dispose(); return ok;
}
