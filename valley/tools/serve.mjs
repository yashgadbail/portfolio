// The finished folder as any static host would send it: node tools/serve.mjs [folder] [port] [sub-path without slashes]
// http://localhost:5192/ and http://localhost:5192/yash/ show the same folder. GET /__log gives everything asked for so far as JSON [{at, path, code, bytes}], GET /__reset empties the list.
import http from 'http'; import fs from 'fs'; import path from 'path'; import zlib from 'zlib';
const [, , dir = 'dist', port = 5192, name = 'yash'] = process.argv, sub = `/${name}/`, ROOT = path.resolve(dir), zipped = new Map(); let log = [];
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', glb: 'model/gltf-binary', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', woff2: 'font/woff2', mp4: 'video/mp4', webm: 'video/webm', txt: 'text/plain', bin: 'application/octet-stream' };
http.createServer((q, a) => {
  const url = decodeURIComponent(q.url.split('?')[0]); if (url === '/__log') return a.end(JSON.stringify(log)); if (url === '/__reset') { log = []; return a.end('ok'); }
  let rel = url.startsWith(sub) ? url.slice(sub.length) : url.slice(1); if (!rel || rel.endsWith('/')) rel += 'index.html'; const f = path.join(ROOT, rel), note = (code, bytes) => log.push({ at: Date.now(), path: url, code, bytes });
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { note(404, 0); a.writeHead(404, { 'content-type': 'text/plain' }); return a.end('not found'); }
  const ext = path.extname(f).slice(1), s = fs.statSync(f), h = { 'content-type': TYPE[ext] ?? 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': 'no-cache' }, m = /bytes=(\d*)-(\d*)/.exec(q.headers.range ?? '');
  if (m) { const from = m[1] ? +m[1] : Math.max(0, s.size - +m[2]), to = m[1] && m[2] ? Math.min(+m[2], s.size - 1) : s.size - 1; note(206, to - from + 1); a.writeHead(206, { ...h, 'content-range': `bytes ${from}-${to}/${s.size}`, 'content-length': to - from + 1 }); return fs.createReadStream(f, { start: from, end: to }).on('error', () => a.destroy()).pipe(a); }
  if (/^(html|js|css|json|svg|wasm)$/.test(ext) && /gzip/.test(q.headers['accept-encoding'] ?? '')) { const k = f + s.mtimeMs, z = zipped.get(k) ?? zlib.gzipSync(fs.readFileSync(f), { level: 6 }); zipped.set(k, z); note(200, z.length); a.writeHead(200, { ...h, 'content-encoding': 'gzip', 'content-length': z.length }); return a.end(z); }
  note(200, s.size); a.writeHead(200, { ...h, 'content-length': s.size }); fs.createReadStream(f).on('error', () => a.destroy()).pipe(a);
}).listen(+port, () => console.log(`${ROOT} on http://localhost:${port}/ and http://localhost:${port}${sub}`));
