// 결투장 둘레: 담쟁이가 늘어진 거대한 미로 벽, 그 안쪽의 무너진 성채와 아치 회랑, 돌무더기, 풀밭
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const seeded = s => (a = 1, b) => { s = (s * 16807) % 2147483647; const r = s / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
export const WALL_R = 58, GROUND = -.35;
/** 풀밭의 높이. 벽 밑으로 갈수록 흙이 쌓여 올라간다 */
export const fieldY = (x, z) => { const r = Math.hypot(x, z), n = Math.sin(x * .21 + 1.3) * Math.cos(z * .17 + .4) + .5 * Math.sin(x * .47 - z * .39); return GROUND + clamp((r - 26) / 10, 0, 1) * n * .42 + Math.max(0, r - 47) ** 1.5 * .055; };

export function buildWorld({ scene, under, pbr, SUN, boulder, rough, low }) {
  const R = seeded(977), sunA = Math.atan2(SUN.x, SUN.z), gap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const bare = (g, col) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set(col, i * 3); g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; };
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), at = (g, x, y, z, ry = 0, rx = 0, rz = 0) => g.applyMatrix4(M.compose(V(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), V(1, 1, 1)));

  /* ───── 거대한 벽: 안으로 들고 나는 콘크리트 판 ───── */
  const wall = [], tops = [];
  /** 판 하나. 윗변이 부서졌으면 torn 만큼 들쭉날쭉하다. wt 는 그 자리에서 위 끝까지의 거리 */
  const slab = (a, r, w, h, d, torn = 0) => {
    const nx = Math.max(3, Math.round(w / 1.6)), ny = Math.max(4, Math.round(h / 2.4)), g = new T.BoxGeometry(w, h, d, nx, ny, 2).toNonIndexed(), p = g.attributes.position, wt = new Float32Array(p.count), sd = R(99), n = (x, y) => { const v = Math.sin(x * 12.9898 + y * 78.233 + sd) * 43758.5453; return v - Math.floor(v); };
    const top = x => torn ? h / 2 - torn * (.25 + .75 * n(Math.round(x / 1.6), 1)) * (.55 + .45 * Math.sin(x * .5 + sd)) - torn * .25 : h / 2 - .35 * n(Math.round(x / 1.6), 2);
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const tp = top(x), k = (y + h / 2) / h; y = -h / 2 + k * (tp + h / 2); const ex = Math.abs(Math.abs(x) - w / 2) < .01, ez = Math.abs(Math.abs(z) - d / 2) < .01; if (ex && ez) { const c = .1 + .5 * n(Math.round(y / 2.4), Math.sign(x) * 3 + Math.sign(z)) ** 4; x -= Math.sign(x) * c; z -= Math.sign(z) * c; } else if (ez) z += (n(Math.round(x / 1.6), Math.round(y / 2.4)) - .5) * .1; p.setXYZ(i, x, y, z); wt[i] = tp - y; }
    g.computeVertexNormals(); const t = R(.86, 1.1), o = bare(g, [t, t * R(.96, 1), t * R(.9, .98)]); o.setAttribute('wt', new T.BufferAttribute(wt, 1)); at(o, Math.sin(a) * (r + d / 2), h / 2 - 1.5, Math.cos(a) * (r + d / 2), a); wall.push(o); return { a, r, w, h: h - 1.5, torn };
  };
  const GATES = [Math.PI + .02, -.02], N = 30;
  for (let i = 0; i < N; i++) {
    const a = (i + .5) / N * TAU, s = gap(a, sunA), brk = s < .5, r = WALL_R + (i % 2 ? 0 : 1.7) + R(1.1), w = TAU * r / N - .5; if (GATES.some(g => gap(a, g) < .13)) continue;
    const h = brk ? 12 + 13 * (s / .5) ** 1.6 + R(3) : R(31, 38); tops.push(slab(a, r, w, h, 5, brk ? 5 : i % 7 === 3 ? 6 : 0));
    if (!brk) slab(a + TAU / N / 2, WALL_R + 5, 5, h * .97 - 1, 2);
    if (R() < .55 && !brk) { const k = R(.3, .55), hh = h * R(.35, .85); slab(a + R(-.03, .03), r - 1.1, w * k, hh, 2.4); } // 앞으로 튀어나온 판
    if (!brk) for (const y of [.36, .7]) if (R() < .6) { const g = bare(new T.BoxGeometry(w * .98, .55, 1), [.8, .79, .74]); g.setAttribute('wt', new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(9), 1)); wall.push(at(g, Math.sin(a) * (r - .25), h * y, Math.cos(a) * (r - .25), a)); }
  }
  // 문: 두 판 사이의 좁고 높은 틈. 안쪽으로 미로의 벽이 이어진다
  for (const g of GATES) { for (const s of [-1, 1]) { tops.push(slab(g + s * .135, WALL_R - 1.5, 11.2, 40, 7)); for (let j = 0; j < 3; j++) slab(g + s * (.075 - j * .006), WALL_R + 9 + j * 11, 5 + j * 2, 36 - j * 2, 10); } slab(g + .02, WALL_R + 44, 30, 40, 4); }
  for (let i = 0; i < 26; i++) { const a = (i + R(.2, .8)) / 26 * TAU, s = gap(a, sunA); if (GATES.some(g => gap(a, g) < .16)) continue; slab(a, R(82, 104), R(14, 30), s < .6 ? R(16, 24) : R(40, 58), 6, i % 4 === 1 ? 8 : 0); } // 바깥 벽
  const wallM = pbr('#b9b7b0', { vc: 1, tex: 1, wall: 1, scale: .085, nk: 1.3, rough: 1 });

  /* ───── 무너진 성채: 돌을 쌓은 벽과 뾰족 아치 ───── */
  const ruin = [], S0 = [.92, .9, .85];
  const lancet = (x, y, w, h, K = T.Path) => { const p = new K(), r = w / 2; p.moveTo(x - r, y); p.lineTo(x - r, y + h); p.quadraticCurveTo(x - r * .92, y + h + w * .55, x, y + h + w * .95); p.quadraticCurveTo(x + r * .92, y + h + w * .55, x + r, y + h); p.lineTo(x + r, y); p.lineTo(x - r, y); return p; };
  const ext = (s, d, b = .06, cs = 8) => { const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: cs }); return g.translate(0, 0, -d / 2); };
  /** 돌 단 높이에 맞춰 계단처럼 뜯겨 나간 윗변. f(x) 는 그 자리의 높이 */
  const torn = (w, f) => { const o = []; let y = null; for (let x = -w / 2; x <= w / 2 + .01; x += R(.5, 1.25)) { const q = Math.round((f(x / w * 2) + R(-.5, .5)) / .55) * .55; if (y !== null && q !== y) o.push([x, y]); o.push([x, q]); y = q; } o[o.length - 1][0] = w / 2; return o; };
  /** 돌벽 한 장: 구멍마다 겹겹이 두른 아치 테두리와 허리 띠를 붙인다 */
  const masonry = (w, d, holes, f, bands = []) => {
    const s = new T.Shape(), tp = torn(w, f), g = []; s.moveTo(-w / 2, -1); tp.forEach(([x, y]) => s.lineTo(x, y)); s.lineTo(w / 2, -1); const hgt = x => { let y = 0; for (const [u, v] of tp) if (u <= x + .01) y = v; return y; };
    const ok = holes.filter(([x, y, hw, hh]) => hgt(x) > y + hh + hw * 1.15 && hgt(x - hw * .55) > y + hh + hw * .5 && hgt(x + hw * .55) > y + hh + hw * .5); ok.forEach(([x, y, hw, hh]) => s.holes.push(lancet(x, y, hw, hh))); g.push(ext(s, d));
    for (const [x, y, hw, hh, n = 2, tr] of ok) { for (let i = 0; i < n; i++) { const t = .16 + .05 * hw / 3, o = i * t * 1.05, a = lancet(x, y - .02, hw + o * 2 + t * 2, hh, T.Shape); a.holes.push(lancet(x, y + .01, hw + o * 2, hh - .02)); g.push(ext(a, d + (n - i) * -.0 + .24 + i * .26, .03)); }
      if (tr) { const b = hw * .07, box = (X, Y, W, H, rz = 0) => { const q = new T.BoxGeometry(W, H, d * .3); q.rotateZ(rz); g.push(q.translate(X, Y, 0)); }; const m = tr === 2 ? [-hw / 6, hw / 6] : [0]; for (const X of m) box(x + X, y + hh * .5, b, hh); const cr = hw * .26; g.push(new T.TorusGeometry(cr, b * .7, 5, 20).translate(x, y + hh + hw * .3, 0)); for (let i = 0; i < 6; i++) box(x + Math.cos(i * TAU / 6) * cr * .5, y + hh + hw * .3 + Math.sin(i * TAU / 6) * cr * .5, cr, b * .7, i * TAU / 6); box(x, y + hh * .98, hw, b); } }
    for (const y of bands) { let a = null; const end = X => { if (a !== null && X - a > .6) g.push(new T.BoxGeometry(X - a, .3, d + .5).translate((X + a) / 2, y, 0)); a = null; }; for (let x = -w / 2; x <= w / 2; x += .5) { const c = hgt(x) > y + .3 && !ok.some(([hx, hy, hw, hh]) => Math.abs(x - hx) < hw * .75 && y > hy && y < hy + hh + hw); if (c) a ??= x; else end(x); } end(w / 2); }
    return g;
  };
  /** 버팀벽: 올라가며 두 번 좁아지고 꼭대기에 뾰족지붕 */
  const buttress = (h, w = 1.1, d = 1.6, pin = true) => { const g = [new T.BoxGeometry(w * 1.25, h * .4, d * 1.3).translate(0, h * .2, 0), new T.BoxGeometry(w, h * .36, d).translate(0, h * .58, -d * .1), new T.BoxGeometry(w * .8, h * .26, d * .7).translate(0, h * .87, -d * .2)]; for (const [y, k] of [[.4, 1.4], [.76, 1.12]]) g.push(new T.BoxGeometry(w * k, .22, d * k).translate(0, h * y, -d * .05)); if (pin) { g.push(new T.BoxGeometry(w, .25, d * .85).translate(0, h, -d * .2), new T.ConeGeometry(w * .62, w * 2.8, 4).rotateY(Math.PI / 4).translate(0, h + w * 1.5, -d * .2)); for (let i = 1; i < 4; i++) for (const s of [-1, 1]) g.push(new T.BoxGeometry(.16, .16, .16).translate(s * w * .5 * (1 - i / 4.4), h + i * w * .62, -d * .2)); } return g; };
  const put = (gs, x, y, z, ry = 0, rx = 0, rz = 0, c = S0) => gs.forEach(g => ruin.push(at(bare(g, c.map(v => v * R(.93, 1.05))), x, y, z, ry, rx, rz)));
  const local = (gs, x, y, z, ry = 0) => gs.map(g => { g = g.index ? g.toNonIndexed() : g; return g.rotateY(ry).translate(x, y, z); });

  // 큰 성문 채: 커다란 문과 창이 있는 정면이 한쪽으로 뜯겨 나갔다. (x, z) 에 서서 가운데를 본다
  const keep = (x, z, k, flip, turn = 0) => {
    const W = 22 * k, D = 2.1 * k, G = [], fl = flip ? -1 : 1, slope = u => { const q = u * fl; return k * (q < -.45 ? 12 + 5 * (q + 1) : q < .25 ? 17 + 13 * (q + .45) : 25 - 3 * (q - .25)); };
    G.push(...masonry(W, D, [[0, 0, 5.4 * k, 5.6 * k, 4], [-7.6 * k * fl, 1.2 * k, 2 * k, 4.4 * k, 2, 1], [7.6 * k * fl, 1.2 * k, 2 * k, 4.4 * k, 2, 1], [1.2 * k * fl, 13.2 * k, 3.6 * k, 3.8 * k, 2, 2], [7.4 * k * fl, 11.4 * k, 2.4 * k, 6 * k, 2, 1]], slope, [11.6 * k, 9.9 * k]));
    for (const [u, h] of [[-1, 11], [-.44, 15.5], [.44, 24], [1, 21]]) G.push(...local(buttress(h * k, 1.35 * k, 2 * k, h > 18), u * W / 2 * fl, 0, D / 2 + .5 * k));
    // 높은 탑: 네 벽에 긴 창, 한쪽이 무너졌다
    const w = 8.4 * k, H = 35 * k; for (const [i, t] of [0, 1, 2, 3].entries()) { const ra = t * Math.PI / 2, g = masonry(w, 1.1 * k, [[-1.6 * k, 20 * k, 1.5 * k, 7 * k, 1], [1.6 * k, 20 * k, 1.5 * k, 7 * k, 1], [0, 8 * k, 1.6 * k, 5 * k, 1, 1]], u => H * (i === 0 ? .97 - .16 * (u * fl < -.2) : i === 1 ? .86 : i === 2 ? .8 : .93), [18.6 * k, 6.8 * k, 30.5 * k]); G.push(...local(g.map(q => q.translate(0, 0, w / 2)), (W / 2 + w * .42) * fl, 0, -w * .3, ra)); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) G.push(...local(buttress(H * [.98, .8, 1.04, .9][(sx + 1) + (sz + 1) / 2], 1.15 * k, 1.15 * k, sx * fl > 0), (W / 2 + w * .42) * fl + sx * w / 2, 0, -w * .3 + sz * w / 2));
    // 뒤로 이어지다 끊긴 옆벽
    const L = 20 * k; G.push(...local(masonry(L, 1.6 * k, [-6.6, 0, 6.6].map(q => [q * k, 3 * k, 2.8 * k, 7 * k, 2, 1]), u => k * (15.5 - 6 * Math.max(0, -u) - 3 * Math.max(0, u)), [2.4 * k]), -W / 2 * fl, 0, -L / 2, Math.PI / 2));
    put(G, x, fieldY(x, z) - .3, z, Math.atan2(-x, -z) + turn);
  };
  keep(19, -37, .92, true, .12); keep(-20, 38, .8, true, -.1);

  // 아치 회랑: 원을 따라 늘어선 뾰족 아치가 군데군데 무너졌다
  const arcade = (a0, a1, r, h, gone = .3) => { const w = 4.3, n = Math.round((a1 - a0) * r / w); for (let i = 0; i < n; i++) { const a = a0 + (i + .5) / n * (a1 - a0), x = Math.sin(a) * r, z = Math.cos(a) * r, y = fieldY(x, z) - .2, k = R(); if (k < gone * .5) { put([new T.CylinderGeometry(.42, .48, h * R(.2, .55), 10).translate(0, h * .15, 0)], x, y, z, a); continue; } const t = k < gone ? u => h * (.5 + .55 * Math.max(0, u * (i % 2 ? 1 : -1))) : u => h * (1.02 + .1 * Math.sin(u * 3 + i)); put(masonry(w + .05, .95, [[0, 0, w * .62, h * .46, 2]], t, [h * .93]), x, y, z, a); if (i % 2 === 0) put(buttress(h * R(.8, 1.1), .7, 1, k > .6), x + Math.cos(a) * w / 2, y, z - Math.sin(a) * w / 2, a + Math.PI); } };
  arcade(sunA - .52, sunA + .42, 33, 7.4, .5); arcade(1.15, 2.05, 32, 6.8, .3); arcade(.42, .8, 34, 6.6, .55); arcade(-1.25, -.75, 31.5, 7, .35); arcade(3.72, 4.1, 36, 8.6, .4);
  // 홀로 남은 커다란 아치
  { const g = masonry(13, 2, [[0, 0, 7.4, 8, 4]], u => 18.5 - 5 * Math.abs(u + .35) - 2.5 * Math.max(0, u), [7.6]); g.push(...local(buttress(14, 1.3, 1.9), -5.6, 0, 1.2), ...local(buttress(11, 1.3, 1.9, false), 5.6, 0, 1.2)); put(g, 38, fieldY(38, 9) - .3, 9, Math.atan2(-38, -9)); }
  const ruinM = pbr('#d6d0c4', { vc: 1, tex: 1, block: 1, scale: .2, nk: 1.35, rough: 1 });

  /* ───── 돌무더기: 네모난 돌, 넘어진 기둥, 부러진 들보 ───── */
  const rub = [], wood = [], heap = (x, z, r, n, big = 1) => { for (let i = 0; i < n * (low ? .55 : 1); i++) { const a = R(TAU), q = r * Math.sqrt(R()), px = x + Math.sin(a) * q, pz = z + Math.cos(a) * q; if (Math.hypot(px, pz) < 26.6) continue; const lift = (1 - q / r) ** 1.3 * r * .34, s = (R() ** 2.2 * 1.25 + .2) * big, g = R() < .62 ? new T.BoxGeometry(s * R(.9, 1.9), s * R(.55, 1), s * R(.7, 1.3)) : new T.DodecahedronGeometry(s * .7, 0); const p = g.attributes.position; for (let j = 0; j < p.count; j++) { const h = Math.sin(p.getX(j) * 31 + p.getY(j) * 17 + p.getZ(j) * 53 + i) * .07 * s; p.setXYZ(j, p.getX(j) + h, p.getY(j) - h, p.getZ(j) + h * .6); } g.computeVertexNormals(); const t = R(.72, 1.05); rub.push(at(bare(g, [t, t * .97, t * .9]), px, fieldY(px, pz) + lift * R(.6, 1) + s * .12, pz, R(TAU), R(-.5, .5), R(-.5, .5))); } };
  const drum = (x, z, r, l, ry, tilt = 0) => { const g = new T.CylinderGeometry(r * .92, r, l, 18, 3); g.rotateZ(Math.PI / 2 + tilt); const p = g.attributes.position; for (let j = 0; j < p.count; j++) p.setX(j, p.getX(j) + Math.sin(p.getY(j) * 7 + p.getZ(j) * 9) * .12); g.computeVertexNormals(); rub.push(at(bare(g, [.95, .92, .85]), x, fieldY(x, z) + r * .75 + Math.abs(Math.sin(tilt)) * l * .35, z, ry)); };
  const beam = (x, z, l, ry, up) => { const g = new T.BoxGeometry(l, .3, .34, 5, 1, 1), p = g.attributes.position; for (let j = 0; j < p.count; j++) if (Math.abs(p.getX(j)) > l / 2 - .01) p.setX(j, p.getX(j) - Math.sign(p.getX(j)) * R(1)); g.computeVertexNormals(); wood.push(at(bare(g, [1, 1, 1]), x, fieldY(x, z) + Math.sin(up) * l * .45 + .25, z, ry, 0, up)); };
  const sp = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];
  for (const o of [-.34, -.12, .1, .33]) heap(...sp(sunA + o, 53), 9, 120, 1.5); heap(...sp(sunA, 40), 8, 90); heap(7, -34, 6, 80); heap(26, -30, 5, 60); heap(-9, 34, 6, 80); heap(-27, 32, 5, 55); heap(36, 14, 5, 60); heap(34, 3, 4, 40); heap(...sp(1.6, 30), 4, 50, .8); heap(...sp(.62, 31), 4, 50, .8); heap(...sp(-1.05, 30), 4, 50, .8); heap(...sp(3.9, 33), 5, 50);
  for (let i = 0; i < 26; i++) heap(...sp(R(TAU), R(27.5, 52)), R(1, 2.6), 12, .8);
  for (const [a, r, l, ry, t] of [[.25, 28.5, 5, .4, .1], [1.0, 28, 4, 1.9, 0], [2.3, 29, 6, .9, .24], [-2.0, 28.4, 4.6, 2.4, .12], [-1.5, 28.3, 5.4, .2, .3], [3.0, 29.5, 5, 1.2, .1]]) { drum(...sp(a, r), .95, l, ry, t); drum(...sp(a + .1, r + 1.4), .9, 1.3, ry + 1); }
  for (let i = 0; i < 26; i++) { const h = [[7, -33], [26, -30], [-9, 33], [-27, 32], [36, 13], sp(sunA, 40), sp(sunA + .3, 36)][i % 7]; beam(h[0] + R(-4, 4), h[1] + R(-4, 4), R(3, 6.5), R(TAU), R(.05, .75)); }

  const mesh = (gs, m, p = scene) => { const o = new T.Mesh(mergeGeometries(gs), m); o.receiveShadow = false; p.add(o); return o; };
  const out = { walls: mesh(wall, wallM), ruins: mesh(ruin, ruinM), rubble: mesh(rub, pbr('#a0988a', { vc: 1, tex: 1, local: 0, moss: 1, scale: .3, nk: 1.3, rough: 1 })), beams: mesh(wood, pbr('#4a3524', { vc: 1, tex: 1, scale: .7, nk: 1.2 })), tops, R };

  /* ───── 풀밭 ───── */
  { const g = new T.RingGeometry(24, 76, low ? 96 : 160, low ? 18 : 30).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, fieldY(p.getX(i), p.getZ(i))); g.computeVertexNormals(); const f = new T.Mesh(g, pbr('#ffffff', { tex: 1, field: 1, scale: .3, nk: 1.2, rough: 1 })); f.receiveShadow = true; under.add(f); out.field = f;
    const skirt = new T.Mesh(new T.CylinderGeometry(24.85, 24.95, 1.2, 96, 1, true).translate(0, -.6, 0), pbr('#8d877c', { tex: 1, scale: .3, moss: 1 })); under.add(skirt); }
  return out;
}

/** 벽과 폐허가 드리우는 그림자를 한 번만 구워 둔다 */
export function bakeShade(gl, scene, objs, SUN, far, size) {
  const c = new T.OrthographicCamera(-80, 80, 62, -62, 10, 260), rt = new T.WebGLRenderTarget(size, size, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }), m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }), s = new T.Scene();
  c.position.copy(SUN).multiplyScalar(130); c.lookAt(0, 8, 0); c.updateMatrixWorld(); for (const o of objs) { const q = new T.Mesh(o.geometry, m); q.frustumCulled = false; s.add(q); }
  const cc = new T.Color(); gl.getClearColor(cc); const ca = gl.getClearAlpha(); gl.setClearColor('#ffffff', 1); gl.setRenderTarget(rt); gl.clear(); gl.render(s, c); gl.setRenderTarget(null); gl.setClearColor(cc, ca); m.dispose();
  far.t.value = rt.texture; far.m.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); far.px.value = 1 / size;
}
