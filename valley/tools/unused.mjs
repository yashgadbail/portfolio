// Which files of public/ does no code name? node tools/unused.mjs   (only a first guess: names built from parts are resolved by the endings _n, _r, _s; prove it with tools/serve.mjs, which writes down what was really asked for)
import fs from 'fs'; import path from 'path';
const all = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? all(path.join(d, e.name)) : [path.join(d, e.name).replaceAll('\\', '/')]));
const code = [...all('src').filter((f) => /\.(js|css)$/.test(f)), 'index.html'].map((f) => fs.readFileSync(f, 'utf8')).join('\n');
const named = (n) => new RegExp(`(['"\`/ ])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(['"\`. ])`).test(code);
let sum = 0;
for (const f of all('public')) {
  if (/^public\/(film|draco|basis)\//.test(f) || /LICENSE/.test(f)) continue;
  const n = path.basename(f).replace(/\.[^.]+$/, ''); if (named(n) || (/_[nrs]$/.test(n) && named(n.slice(0, -2)))) continue;
  const s = fs.statSync(f).size; sum += s; console.log(`${(s / 1024).toFixed(0).padStart(6)} KB  ${f}`);
}
console.log(`${(sum / 1048576).toFixed(2)} MB no code names`);
