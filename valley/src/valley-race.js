// The five horses under the blossoms. They stand on the road and beside it, lift their heads as he comes, and gallop with him, out of the avenue and through the open field as far as the big oak. Whoever wants to can race them there.
import { at, crop, STEPS } from './land.js';
import { FENCES, nearest } from './ways.js';
import { clamp, lerp, smooth } from './noise.js';
import { Meadow, steer, R, rnd } from './valley-meadow.js';

const { sin, cos, atan2, abs, min, max, sqrt, exp, sign, PI } = Math, hypot = (x, y) => sqrt(x * x + y * y), turnOf = (a) => atan2(sin(a), cos(a)), damp = (a, b, k, dt) => a + (b - a) * (1 - exp(-k * dt));
const p = { set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }, n = { s: 0, side: 0 };
/** a soft line through [metre, value], level at every point */
const line = (K) => (x) => { let i = 0; while (i < K.length - 2 && x > K[i + 1][0]) i++; const [a, u] = K[i], [b, v] = K[i + 1]; return lerp(u, v, smooth(a, b, x)); };

/** the finish, the metre from which nobody waits for anybody any more, and where the race can still begin */
const OAK = 1120, LAST = 1052, FROM = 896, TILL = 962;
/* One line for each horse, in the order in which they run, the slowest first.
   home: metre, metres to the right, turned away from the way he rides. lane: where it gallops, metre by metre: around the lantern at 940 and 1014, the big stones at 952 and 1006, and on the right side out through the gap before the fence begins.
   lead: how far ahead of him it likes to be. pace: how fast it is after that metre and how fast when it reaches the oak, metres a second: three of them get tired. wait: how long it hesitates. rest: where it stops behind the oak */
const HERD = [
  { home: [916.5, -2.9, -0.75], lead: 0.9, pace: [7.9, 7.1], wait: 0.10, rest: [1160, -10.5], lane: [[920, -2.3], [932, -2.05], [944, -1.95], [950, -1.6], [957, -1.6], [966, -2.1], [1000, -1.95], [1019, -1.95], [1034, -2.35], [1118, -2.35], [1126, -1.95], [1132, -1.95]] },
  { home: [920, 2.9, 1.05], lead: 4.3, pace: [8.7, 7.0], wait: 0.0, rest: [1152, 13], lane: [[924, 2.5], [932, 1.9], [936, 1.75], [943, 1.75], [952, 2.3], [975, 2.3], [983, 1.85], [998, 1.85], [1008, 2.7], [1020, 4.2], [1034, 5.4], [1110, 5.4], [1130, 5.6]] },
  { home: [925, -0.2, -1.75], stand: true, lead: 7.4, pace: [9.4, 6.6], wait: 0.05, rest: [1167, -14.5], lane: [[928, -0.6], [944, -0.9], [1010, -0.9], [1030, -1.0], [1120, -1.0], [1132, -1.2]] },
  { home: [932.5, -2.7, -1.1], lead: 10.4, pace: [10.0, 8.0], wait: 0.15, rest: [1156, -18], lane: [[934, -2.1], [944, -1.95], [950, -1.6], [957, -1.6], [966, -2.0], [1016, -1.95], [1036, -2.4], [1056, -4.9], [1100, -5.0], [1116, -5.5], [1140, -5.5]] },
  { home: [929.5, 2.8, 0.95], lead: 13.4, pace: [11.2, 10.8], wait: 0.05, rest: [1158, 18], lane: [[936, 1.7], [945, 1.7], [956, 1.5], [996, 1.4], [1008, 2.4], [1020, 4.0], [1034, 5.2], [1130, 5.6]] },
].map((o) => ({ ...o, lane: line(o.lane) }));
/** how far to the side they can give way to him, left and right of the road: big stones and the lantern stand in between */
const LEFT = line([[900, -2.6], [906, -3.0], [934, -3.0], [947, -1.6], [957, -1.6], [964, -3.0], [984, -3.0], [1001, -1.95], [1018, -1.95], [1022, -3.2], [1040, -5.8], [1140, -5.8]]), RIGHT = line([[900, 2.2], [912, 3.0], [934, 3.0], [937, 1.8], [943, 1.8], [947, 2.5], [976, 3.0], [979, 2.7], [983, 1.9], [998, 1.9], [1006, 6], [1140, 6.4], [1146, 30]]);
/** the fence on the right, and the big stone on the left just behind the oak: one goes round it on the side one is on */
const between = (s) => s > 1036 && s < 1155, stone = (h, t, X) => h.s < 1132 && X > 1119 && h.i !== 1 && h.i !== 4 ? (h.side < -3.4 ? min(t, -5.4) : max(t, -1.9)) : t;

/** the ground of the whole stretch, with everything that is in the way */
export function meadow(solids, stones) {
  const L = [], add = (s, d, r) => { at(s, d, p); L.push([p.x, p.z, r]); }; for (const [a, b, d] of FENCES) if (b > 860 && a < 1300) for (let s = a; s < b + 1; s += 1.2) add(s, d, 0.25);
  for (let s = 52; s < STEPS; s += 74) add(s, (Math.round(s / 74) % 2 ? 1 : -1) * 2.75, 0.25); add(1072, -6.7, 0.7); add(1073.7, -7, 0.95); add(1071.6, -10.6, 2.1); add(1156, 6.4, 0.6); return new Meadow(-312, -540, 40, -270, solids, 0, stones, L);
}

export class Herd {
  /** L: five of them that can walk. due: how much time one of them has to catch up with */
  constructor(L, due) { this.L = L; this.due = due; this.t = 0; this.race = null; this.effort = 0; L.forEach((h, i) => { h.i = i; h.o2 = HERD[i]; this.home(h); }); }
  home(h) {
    const o = h.o2, [s, d, turn] = o.home; at(s, d, p); Object.assign(h, { s, side: d, hx: p.x, hz: p.z, mood: 'graze', mode: 'rest', wait: 0, due: rnd(2, 8), think: h.i * 0.03, acc: 0, open: 9, low: o.stand ? 0 : 1, gaze: 0, swat: rnd(1, 5), step: false, peek: 0, lookUp: 0, look: 0, glance: rnd(0, 6), out: 0, nimble: 1, brake: 1, hurry: 1, puff: 0, breath: R() }); h.place(p.x, p.z, p.heading + PI + turn); h.update(1 / 60);
  }
  /** r: where he is and how fast, whatever he does. he: the rider himself. g: the game, for the race */
  update(dt, r, he, M, g) {
    this.t += dt; this.M = M; const film = !!g?.director?.now, L = this.L, on = he.way?.name === 'valley' && !he.free && !he.uturn, S = ((he.s % STEPS) + STEPS) % STEPS, side = he.side, fwd = on && he.dir > 0; const gone = g?.director?.now?.q.id === 'ship'; if (r.jump || gone && !this.gone) { r.jump = false; for (const h of L) this.home(h); this.race = null; } this.gone = gone;      // the ship comes: its first picture is a cut, and after it no horse is left in the field
    this.effort = damp(this.effort, fwd ? smooth(8.8, 11, r.v) : 0, 0.3, dt); const him = (this.him = { S, side, on, fwd, film, v: r.v }); let run = 0; for (const h of L) if (h.mood === 'run') run++; this.run = run; for (const h of L) this.one(h, dt, r, him); this.behind(dt, he, him, r);
    if (g?.play) this.challenge(dt, r, him, g); if (g?.trail) for (const h of L) this.tread(h, r, g.trail);
  }
  /** a stone, a lantern or a fence on its other side: it cannot give way to him any further */
  pinned(h, him) { return him.on && h.mood === 'run' && abs(h.s - him.S) < 3.2 && (h.side < him.side ? h.side < LEFT(h.s) + 0.12 : h.side > RIGHT(h.s) - 0.12); }
  /** he does not ride into a horse that is right in front of him: he holds back until there is room to pass */
  behind(dt, he, him, r) {
    if (him.film || he.act) return; for (const h of this.L) {
      if (him.fwd && this.pinned(h, him)) { const gap = he.side - h.side, e = sign(gap) || 1, m = 1.45 * smooth(3.2, 2.0, abs(h.s - him.S)); if (abs(gap) < m) he.side += e * (m - abs(gap)) * min(1, 7 * dt); }       // then it is he who has to give way
      if (him.fwd) { const a = h.s - him.S, gap = abs(h.side - him.side); if (a > 1.2 && a < 3.9 && gap < 1.0 && he.v > h.v) he.v = max(h.v, he.v - 16 * dt * smooth(3.9, 2.8, a) * smooth(1.0, 0.7, gap)); }
      else { const a = sin(h.yaw) * h.size, b = cos(h.yaw) * h.size, X = h.x - r.x, Z = h.z - r.z; if (hypot(X, Z) > 6) continue; const u = clamp(-(X * a + Z * b) / (a * a + b * b), -0.95, 1.35), x = X + a * u, z = Z + b * u, d = hypot(x, z), f = (x * r.ux + z * r.uz) / max(d, 0.01), w = max(0, h.v * (sin(h.yaw) * r.ux + cos(h.yaw) * r.uz)); if (f > 0.5 && d < 3.2 && he.v > w) he.v = max(w, he.v - 22 * dt * smooth(3.2, 1.9, d) * smooth(0.5, 0.8, f)); }
    }
  }
  // ---------- the race
  challenge(dt, r, him, g) {
    const P = g.play, N = this.L.length, touch = g.story?.isHand; if (!this.race) { if (this.run > 1 && him.fwd && him.S > FROM && him.S < TILL && r.v > 3 && P.start({ id: 'horses', name: 'Race the horses to the big oak', unit: 'of ' + N })) this.race = { t: 0, off: 0 }; return; }
    const q = this.race; q.t += dt; if (P.now?.id !== 'horses') { this.race = null; return; } const past = this.L.filter((h) => h.s < him.S).length; q.off = !him.on && abs(him.side) > 4 || r.v < 1.5 || him.on && !him.fwd ? q.off + dt : 0; if (q.off > 1.6 || q.t > 60) { P.drop(); this.race = null; return; }
    if (him.S >= OAK) { if (past) P.end(past, past === N ? 'horses beaten. You won the race' : 'horses beaten'); else { P.drop(); g.quest.show('They were faster this time', 5); } this.race = null; return; }
    q.fast = max(q.fast ?? 0, g.input.sprint); P.now.name = `horses behind you, ${max(10, Math.ceil((OAK - him.S) / 10) * 10)} m to the oak`; if (q.t > 3.2 && !q.fast && q.t < 7) { if (!q.told) { q.told = true; g.quest.show(touch ? 'Hold <b>Sprint</b> to go faster' : 'Hold <b>Shift</b> to sprint', 3.4); } } else P.score(past);
  }
  /** tall plants go down where a horse runs */
  tread(h, r, trail) { if (h.v < 0.3 || abs(h.side) < 3.3 || hypot(h.x - r.x, h.z - r.z) > 58 || crop(h.x, h.z).sun < 0.1) return; const a = sin(h.yaw), b = cos(h.yaw); for (const [d, q, k] of [[2.1, 0.55, 0.35], [1.6, 0.65, 0.7], [1.0, 0.75, 1], [0.2, 0.75, 1], [-0.6, 0.75, 1]]) trail.press(h.x + a * d, h.z + b * d, q, k); }
  // ---------- one of them
  one(h, dt, r, him) {
    const o = h.o2, rx = r.x - h.x, rz = r.z - h.z, D = hypot(rx, rz), want = h.want, L = this.L; nearest(WAY, h.x, h.z, h.s, n); h.s = n.s; h.side = n.side; const a = h.s - him.S, near = him.on && abs(a) < 60, late = h.s > OAK - 6; h.wait -= dt; h.due -= dt; h.think -= dt; let low = 0, alert = 0, look = 0, go = false, wx = 0, wz = 0; const to = turnOf(atan2(rx, rz) - h.yaw);
    // ---- what is on its mind
    if (h.mood === 'graze' && (D < 56 - h.i * 1.5 && r.v > 0.8 || D < 13)) { h.mood = 'notice'; h.wait = o.wait * 1.4 + rnd(0, 0.3); }
    if (h.mood === 'notice' && h.wait < 0) { h.mood = 'look'; h.wait = rnd(5, 9); }
    // he comes up behind them, at a pace: off they go, one after the other
    const comes = him.fwd && r.v > 2.4 && a > -5 && a < 4 + (o.stand || abs(h.side - him.side) < 1.8 ? 1.8 : 1.25) * r.v + (this.run ? 7 : 0);
    if (comes && !late && /graze|notice|look|aside|ease/.test(h.mood)) { h.wait = h.mood === 'ease' ? 0 : o.wait * clamp((a - 5) / 6, 0, 1); h.mood = 'off'; }
    if (h.mood === 'off' && h.wait < 0) { h.mood = 'run'; h.t0 = this.t; h.stop = 0; }
    if (h.mood === 'run') { h.stop = !him.on && abs(him.side) > 5 || him.on && !him.fwd || r.v < 1.8 ? (h.stop ?? 0) + dt : 0; if (h.s > OAK + 7) h.mood = 'field'; else if (h.stop > 0.5 || a < -13 || a > 75) { h.mood = 'ease'; h.at = h.s + 6 + h.v * 2.0 + h.i * 1.5; } }
    if (h.mood === 'ease' && h.v < 0.25 && h.s > h.at - 2) { h.mood = 'look'; h.wait = rnd(4, 8); }
    if (h.mood === 'field' && h.done) { h.mood = 'look'; h.wait = rnd(5, 9); h.done = false; }
    if (h.mood === 'look' && h.wait < 0 && (D > 34 || r.still > 4)) { h.mood = 'graze'; h.due = rnd(4, 9); }
    // slowly, from the front or across the grass: they step aside for him
    if (/graze|notice|look|aside|ease/.test(h.mood)) { const meet = near && !comes && !(him.fwd && r.v > 2.4) && a * (him.fwd ? 1 : -1) > -2 && abs(a) < 7 + 3.0 * r.v && r.v > 0.4 && abs(h.side - him.side) < 2.2; if (D < 5.5 && (r.v > 0.4 || D < 3.6) || meet) { h.mood = 'aside'; h.wait = 1.4; } else if (h.mood === 'aside' && h.wait < 0) { h.mood = 'look'; h.wait = rnd(3, 6); } }
    // ---- what it does
    h.nimble = h.hurry = h.brake = 1; h.lift = 1;
    if (h.mood === 'graze') {
      low = o.stand && abs(h.side) < 1.6 ? 0 : 1; if (h.due < 0) { h.step = !h.step && !o.stand; h.due = h.step ? rnd(1.6, 3.0) : rnd(6, 13); const q = hypot(h.hx - h.x, h.hz - h.z) > 1.3 && D < 100 ? atan2(h.hx - h.x, h.hz - h.z) : h.yaw + rnd(-0.7, 0.7); h.tx = sin(q); h.tz = cos(q); if (!h.step && R() < 0.4) { h.peek = rnd(2.5, 5); h.gaze = rnd(-0.9, 0.9); } for (const l of h.legs) { l.dx = rnd(-0.02, 0.03) * l.sx; l.dz = l.fore ? l.sx * (h.i % 2 ? 1 : -1) * 0.13 + rnd(-0.05, 0.05) : rnd(-0.09, 0.09); } h.relax = h.step ? -1 : R() < 0.5 ? (R() < 0.5 ? 0 : 1) : -1; }
      if (h.peek > 0) { h.peek -= dt; low = 0; look = h.gaze; alert = 0.4; } want.v = h.step ? 0.5 : 0; if (h.step) { wx = h.tx; wz = h.tz; go = true; }
    } else if (h.mood === 'notice') { low = h.low > 0.5 ? 1 : 0; want.v = 0; h.step = false; h.peek = 0; }
    else if (h.mood === 'look') { alert = 1; want.v = 0; h.relax = -1; look = clamp(to, -1.15, 1.15); if (abs(to) > 1.9 && D < 40 && D > 24) { want.v = 0.6; wx = rx; wz = rz; go = true; } }
    else if (h.mood === 'aside') { alert = 0.7; look = clamp(to, -0.9, 0.9); const k = 1 / max(D, 0.1), e = h.side >= him.side ? 1 : -1; at(h.s, clamp(h.side + e * 4, -4.5, 4.5), p); if (him.on) { wx = p.x - h.x - r.ux * 1.2; wz = p.z - h.z - r.uz * 1.2; } else { wx = -rx * k; wz = -rz * k; } want.v = clamp(1.2 + (9 - D) * 0.35 + r.v * 0.25, 1.2, 6); h.nimble = 1.6; if (him.on && abs(h.side - him.side) > 2.9) want.v = 0; else go = true; }
    else this.gallop(h, dt, r, him, a, D, to);
    if (h.mood === 'run' || h.mood === 'off') { alert = 0.35; h.glance -= dt; if (h.glance < -1.6) h.glance = rnd(2.5, 7); look = h.glance < 0 && D < 16 ? clamp(to, -0.62, 0.62) : 0; }
    // ---- nobody rides through a horse, and no horse walks through another one, a tree or the lake
    let px = 0, pz = 0; const lane = h.mood === 'run' || h.mood === 'field' || h.mood === 'ease'; for (const q of L) { if (q === h) continue; const X = h.x - q.x, Z = h.z - q.z, d = hypot(X, Z) || 0.01, m = lane ? 1.35 : 2.3; if (d < m) { px += X / d * (m - d) * 1.6; pz += Z / d * (m - d) * 1.6; } }
    { const u = -rx * sin(h.yaw) - rz * cos(h.yaw), w = -rx * cos(h.yaw) + rz * sin(h.yaw), m = 1.45, f = this.pinned(h, him) ? 0 : abs(u) < 2.0 ? 1 : smooth(3.0, 2.0, abs(u)); if (f > 0 && abs(w) < m && D > 0.01) { const e = (sign(w) || 1) * (m - abs(w)) * 2.4 * f; px += cos(h.yaw) * e; pz -= sin(h.yaw) * e; } }
    if (!lane && (h.v > 0 || h.push > 0.05)) { const a = sin(h.yaw) * h.size, b = cos(h.yaw) * h.size; for (const [x, z, q] of this.M.hard ?? []) { const X = h.x - x, Z = h.z - z; if (abs(X) > 4 || abs(Z) > 4) continue; const u = clamp(-(X * a + Z * b) / (a * a + b * b), -0.95, 1.35), A = X + a * u, B = Z + b * u, d = hypot(A, B) || 0.01, m = q + 0.75; if (d < m) { px += A / d * (m - d) * 4; pz += B / d * (m - d) * 4; } } }
    h.push = hypot(px, pz); if (h.push > 0) { const q = min(1, 3 / h.push) * 1.8 * dt; h.x += px * q; h.z += pz * q; if (h.push > 0.5 && want.v < 0.8 && !lane) { want.v = 0.8; go = true; wx = px; wz = pz; } }
    if (!lane && h.mood !== 'off') { if (h.think < 0) { h.think = h.v > 3 ? 0.07 : 0.14; if (go) { const l = hypot(wx, wz) || 1; steer(h, this.M, wx / l, wz / l, L, h.mood === 'aside' ? null : r); if (h.open < 0.6) want.v = min(want.v, 1.0); } else want.om = 0; } }
    // ---- and how it looks doing it
    h.low = damp(h.low, low, low ? 1.5 : 3.4, dt); h.alert = damp(h.alert, alert, 4, dt); h.look = damp(h.look, look + (low ? 0.22 * sin(this.t * 0.31 + h.i * 1.7) : 0), 2.8, dt); h.swat -= dt; if (h.swat < 0) h.swat = rnd(2.5, 8); const w = 1.5 - h.swat; h.swish = h.v < 2 && w > 0 ? 0.5 * sin(w * 6.3) * sin(PI * clamp(w / 1.5)) : 0;
    for (let i = 0; i < 2; i++) h.legs[i].heel = damp(h.legs[i].heel, h.relax === i && !h.walking && h.v === 0 ? 1 : 0, 2.5, dt);
    // out of breath: it comes with the gallop and goes away slowly
    h.puff = clamp(h.puff + (h.v > 6 ? dt / 9 : -dt / 26)); h.breath = (h.breath + dt * lerp(0.22, 1.55, h.puff)) % 1; if (h.air_) h.air_.value = lerp(0.010, 0.026, h.puff) * sin(h.breath * 2 * PI);
    if (D > 240 && h.root.visible && hypot(h.hx - r.x, h.hz - r.z) > 150) this.home(h);
    const step = this.due(h, dt, D, h.i); if (step) h.update(step); h.mode = h.v > 2.4 ? 'go' : 'rest';
  }
  /** along its lane, seeing to it that nobody is touched */
  gallop(h, dt, r, him, a, D, to) {
    const o = h.o2, want = h.want, s = h.s, v = h.v, ahead = 3.2 + 0.72 * v, X = s + ahead, right = h.i === 1 || h.i === 4; let v1, t = o.lane(X);
    if (h.mood === 'off') { v1 = 0; } else if (h.mood === 'ease') { const left = h.at - s; v1 = clamp(left * 0.42, 0, max(1.2, v)); if (left < 0.6) v1 = 0; t = right ? max(t, between(X) ? 5 : 2.5) : min(t, -2.4); }
    else if (h.mood === 'field') { const [e, d] = o.rest, left = e - s; t = lerp(o.lane(OAK + 10), d, smooth(OAK + 19, e + 1, X)); v1 = clamp(left * 0.42 + 0.7, 0.8, max(3, min(v + 1, o.pace[1]))); if (left < 0.8) { v1 = 0; if (v < 0.3) h.done = true; } }
    else {
      const calm = smooth(0, 1.2, this.t - h.t0), lead = o.lead * lerp(1, 0.16, this.effort) + 0.7 * sin(this.t * 0.55 + h.i * 1.9), stay = clamp(r.v + 0.75 * (lead - a), 3.2, 12.6), last = smooth(LAST - 4, LAST + 8, him.S); const own = lerp(...o.pace, smooth(LAST + 8, OAK - 14, s)); v1 = lerp(stay, own, him.fwd ? last : 0) * lerp(0.75, 1, calm); if (a > 30) v1 = min(v1, max(6.5, r.v)); h.hurry = a < 6 ? 1.55 : 1.25; h.nimble = v < 3 ? 1.9 : 1.15;
    }
    // room for him: they keep to their side of him, and where there is no room for two one waits or runs on
    if (him.on && a > -6 && a < 9) { const gap = h.side - him.side, e = sign(gap) || (right ? 1 : -1), k = smooth(9, 5, a) * smooth(-6, -4, a), edge = him.side + e * 1.95; if (e * (edge - t) > 0) t = lerp(t, edge, k); h.tight = abs(gap) < 1.5; if (h.tight && v1 > 0 || h.tight && a > 0 && h.mood === 'run') { if (a > -0.4) v1 = max(v1, min(12.8, r.v + 1.5 * max(0, 4.4 - a))); else v1 = min(v1, max(0, r.v - 1.3 * max(0, 4.2 + a))); h.hurry = 1.9; h.brake = 1.8; } } else h.tight = false;
    if (h.mood !== 'field') { const m = s + ahead * 0.5; t = clamp(t, max(LEFT(X), LEFT(m), LEFT(s + 1)), min(RIGHT(X), RIGHT(m), RIGHT(s + 1))); } if (h.mood !== 'field' && right && between(X)) t = max(t, 4.7); t = stone(h, t, X);
    for (const q of this.L) { if (q === h) continue; const d = q.s - s, g = abs(q.side - h.side); if (d > 0 && d < 5.4 && g < 1.25) v1 = min(v1, max(0.6, q.v + 1.1 * (d - 3.5))); else if (abs(d) < 2.8 && g < 1.5) t += (h.side >= q.side ? 1 : -1) * (1.5 - g) * 0.8; }
    if (h.mood === 'off') { want.v = 0; want.om = 0; return; } at(X, t, p); const e = turnOf(atan2(p.x - h.x, p.z - h.z) - h.yaw); want.om = clamp(e * 2.3, -2.2, 2.2); want.v = abs(e) > 0.9 ? min(v1, 2.4) : v1;
  }
}
const WAY = { at };
