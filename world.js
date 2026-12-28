// 결투장 둘레: 담쟁이가 늘어진 거대한 미로 벽, 그 안쪽의 무너진 성채와 아치 회랑, 돌무더기, 풀밭
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const seeded = s => (a = 1, b) => { s = (s * 16807) % 2147483647; const r = s / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
export const WALL_R = 36, GROUND = -.35;
/** 풀밭의 높이. 벽 밑으로 갈수록 흙이 쌓여 올라간다 */
export const fieldY = (x, z) => { const r = Math.hypot(x, z), n = Math.sin(x * .21 + 1.3) * Math.cos(z * .17 + .4) + .5 * Math.sin(x * .47 - z * .39); return GROUND + clamp((r - 26) / 10, 0, 1) * n * .42 + Math.max(0, r - 29) ** 1.4 * .06; };

export function buildWorld({ scene, under, pbr, SUN, boulder, rough, low }) {
  const R = seeded(977), sunA = Math.atan2(SUN.x, SUN.z), gap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const bare = (g, col) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set(col, i * 3); g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; };
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), at = (g, x, y, z, ry = 0, rx = 0, rz = 0) => g.applyMatrix4(M.compose(V(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), V(1, 1, 1)));

  /* ───── 거대한 벽: 안으로 들고 나는 매끈한 콘크리트 판 열댓 장. 판 사이는 깊고 어두운 틈이다 ───── */
  const wall = [], tops = [], sh_ = [];
  /** 판 하나. wt 는 (위 끝까지의 거리, 옆으로 잰 자리, 옆면이면 1). 윗변은 한쪽 귀퉁이만 조금 떨어져 나갔다 */
  const slab = (a, r, w, h, d, torn = 0, deco = true) => {
    const nx = Math.max(4, Math.round(w / 1.5)), ny = Math.max(6, Math.round(h / 2.1)), nz = 3, g = new T.BoxGeometry(w, h, d, nx, ny, nz).toNonIndexed(), p = g.attributes.position, gn = g.attributes.normal, wt = new Float32Array(p.count * 3), sd = R(99), n = (x, y) => { const v = Math.sin(x * 12.9898 + y * 78.233 + sd) * 43758.5453; return v - Math.floor(v); }, sg = R() < .5 ? -1 : 1, off = R(200);
    const top = x => h / 2 - .22 * n(Math.round(x / 1.5), 2) - torn * clamp((x * sg / w + .5 - .62) / .2, 0, 1) * (.6 + .4 * n(Math.round(x / 1.5), 5)), col = new Float32Array(p.count * 3), t = R(.9, 1.06), tw = R(.95, 1);
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const side = Math.abs(gn.getX(i)) > .5, tp = top(x), k = (y + h / 2) / h, zi = z; y = -h / 2 + k * (tp + h / 2); const ex = Math.abs(Math.abs(x) - w / 2) < .01, ez = Math.abs(Math.abs(z) - d / 2) < .01; wt.set([tp - y, off + (side ? z + 40 : x), side ? 1 : 0], i * 3);
      if (ex && ez) { const c = .05 + .42 * n(Math.round(y / 2.1), Math.sign(x) * 3 + Math.sign(z)) ** 7; x -= Math.sign(x) * c; z -= Math.sign(z) * c; } else if (ez && !side) z += (n(Math.round(x / 1.5), Math.round(y / 2.1)) - .5) * .05; p.setXYZ(i, x, y, z);
      const sh = side ? clamp(.5 - .36 * (zi + d / 2) / d, .12, 1) : 1; col.set([t * sh, t * tw * sh, t * tw * tw * sh], i * 3); }
    g.computeVertexNormals(); g.deleteAttribute('uv'); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('wt', new T.BufferAttribute(wt, 3)); g.rotateY(Math.PI); wall.push(at(g, Math.sin(a) * (r + d / 2), h / 2 - 1.5, Math.cos(a) * (r + d / 2), a)); if (gap(a, sunA) > 1.15) sh_.push(wall.at(-1)); const o = { a, r, w, h: h - 1.5, torn, sg: -sg, d }; if (deco) tops.push(o); return o;
  };
  const GATES = [Math.PI, 0], IN = [0, 3.4, .9, 4.6, 1.8, 0, 3.8, 1.2]; let ii = 0;
  for (const [s, e] of [[.085, Math.PI - .085], [Math.PI + .085, TAU - .085]]) { const ws = []; let sum = 0; for (let i = 0; i < 8; i++) { const q = [15, 9.5, 14, 11.5, 16, 10, 13.5, 12][(i + (s > 1 ? 3 : 0)) % 8]; ws.push(q); sum += q; } let a = s; for (const q of ws) { const da = q / sum * (e - s), r = WALL_R + IN[ii++ % 8], m = a + da / 2, w = 2 * r * Math.tan(da / 2) - R(.9, 1.7), h = 37 + R(-3.5, 3.5) - IN[ii % 8] * .4; slab(m, r, w, h, 7, R() < .45 ? R(2, 5) : 0); a += da; } }
  // 틈 뒤를 막는 어두운 판, 그리고 문: 좁고 높은 틈 너머로 미로가 이어진다
  for (let i = 0; i < 26; i++) { const a = (i + .5) / 26 * TAU; if (GATES.some(g => gap(a, g) < .2)) continue; const o = slab(a, WALL_R + 9.5, 13, 30, 1, 0, false), c = wall.at(-1).attributes.color; for (let j = 0; j < c.array.length; j++) c.array[j] *= .16; }
  for (const g of GATES) { for (const s of [-1, 1]) for (let j = 0; j < 3; j++) slab(g + s * Math.atan2(5.2 + j * .5, WALL_R + 8 + j * 13), WALL_R + 8 + j * 13, 6.5, 38 - j * 3, 11, 0, false); slab(g, WALL_R + 48, 30, 40, 4, 0, false); }
  const wallM = pbr('#cbcdca', { vc: 1, tex: 1, wall: 1, scale: .16, nk: .85, rough: 1 });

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

  // 무너진 뾰족 아치 회랑이 벽 앞에 조금씩 남았다. 벽을 가리지 않게 낮다
  const arcade = (a0, a1, r, h, gone = .3) => { const w = 4.3, n = Math.round((a1 - a0) * r / w); for (let i = 0; i < n; i++) { const a = a0 + (i + .5) / n * (a1 - a0), x = Math.sin(a) * r, z = Math.cos(a) * r, y = fieldY(x, z) - .2, k = R(); if (k < gone * .5) { put([new T.CylinderGeometry(.42, .48, h * R(.2, .55), 10).translate(0, h * .15, 0)], x, y, z, a); continue; } const t = k < gone ? u => h * (.5 + .55 * Math.max(0, u * (i % 2 ? 1 : -1))) : u => h * (1.02 + .1 * Math.sin(u * 3 + i)); put(masonry(w + .05, .95, [[0, 0, w * .62, h * .46, 2]], t, [h * .93]), x, y, z, a); if (i % 2 === 0) put(buttress(h * R(.8, 1.1), .7, 1, k > .6), x + Math.cos(a) * w / 2, y, z - Math.sin(a) * w / 2, a + Math.PI); } };
  arcade(.62, 1.02, 30.5, 6.4, .35); arcade(3.75, 4.12, 30.5, 6.2, .4); arcade(1.95, 2.2, 30, 5.4, .6); arcade(-1.0, -.72, 30.5, 5.8, .5);
  const ruinM = pbr('#d6d0c4', { vc: 1, tex: 1, block: 1, scale: .2, nk: 1.35, rough: 1 });

  /* ───── 돌무더기: 네모난 돌, 넘어진 기둥, 부러진 들보 ───── */
  const rub = [], wood = [], heap = (x, z, r, n, big = 1) => { for (let i = 0; i < n * (low ? .55 : 1); i++) { const a = R(TAU), q = r * Math.sqrt(R()), px = x + Math.sin(a) * q, pz = z + Math.cos(a) * q; if (Math.hypot(px, pz) < 26.6) continue; const lift = (1 - q / r) ** 1.3 * r * .34, s = (R() ** 2.2 * 1.25 + .2) * big, g = R() < .62 ? new T.BoxGeometry(s * R(.9, 1.9), s * R(.55, 1), s * R(.7, 1.3)) : new T.DodecahedronGeometry(s * .7, 0); const p = g.attributes.position; for (let j = 0; j < p.count; j++) { const h = Math.sin(p.getX(j) * 31 + p.getY(j) * 17 + p.getZ(j) * 53 + i) * .07 * s; p.setXYZ(j, p.getX(j) + h, p.getY(j) - h, p.getZ(j) + h * .6); } g.computeVertexNormals(); const t = R(.72, 1.05); rub.push(at(bare(g, [t, t * .97, t * .9]), px, fieldY(px, pz) + lift * R(.6, 1) + s * .12, pz, R(TAU), R(-.5, .5), R(-.5, .5))); } };
  const drum = (x, z, r, l, ry, tilt = 0) => { const g = new T.CylinderGeometry(r * .92, r, l, 18, 3); g.rotateZ(Math.PI / 2 + tilt); const p = g.attributes.position; for (let j = 0; j < p.count; j++) p.setX(j, p.getX(j) + Math.sin(p.getY(j) * 7 + p.getZ(j) * 9) * .12); g.computeVertexNormals(); rub.push(at(bare(g, [.95, .92, .85]), x, fieldY(x, z) + r * .75 + Math.abs(Math.sin(tilt)) * l * .35, z, ry)); };
  const beam = (x, z, l, ry, up) => { const g = new T.BoxGeometry(l, .3, .34, 5, 1, 1), p = g.attributes.position; for (let j = 0; j < p.count; j++) if (Math.abs(p.getX(j)) > l / 2 - .01) p.setX(j, p.getX(j) - Math.sign(p.getX(j)) * R(1)); g.computeVertexNormals(); wood.push(at(bare(g, [1, 1, 1]), x, fieldY(x, z) + Math.sin(up) * l * .45 + .25, z, ry, 0, up)); };
  const sp = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];
  for (const [a, r, n, b] of [[.5, 31, 50, 1.2], [1.15, 30, 40, 1], [2.05, 31, 60, 1.2], [2.75, 31, 36, 1], [3.7, 30, 45, 1.1], [4.25, 31, 45, 1], [5.05, 30, 36, 1.2], [5.6, 31, 45, 1]]) heap(...sp(a, r), 4, n, b);
  for (let i = 0; i < 14; i++) heap(...sp(R(TAU), R(27.5, 33)), R(1, 2.2), 9, .8);
  for (const [a, r, l, ry, t] of [[.25, 28.5, 5, .4, .1], [1.4, 28, 4, 1.9, 0], [2.4, 29, 5.6, .9, .24], [-2.0, 28.4, 4.6, 2.4, .12], [-1.4, 28.3, 5, .2, .3]]) { drum(...sp(a, r), .95, l, ry, t); drum(...sp(a + .1, r + 1.4), .9, 1.3, ry + 1); }
  for (let i = 0; i < 9; i++) beam(...sp([.8, 2.05, 3.9, 5.4][i % 4] + R(-.1, .1), R(28.5, 32)), R(3, 5.5), R(TAU), R(.05, .6));

  const mesh = (gs, m, p = scene) => { const o = new T.Mesh(mergeGeometries(gs), m); o.receiveShadow = false; p.add(o); return o; };
  const out = { walls: mesh(wall, wallM), shade: { geometry: mergeGeometries(sh_) }, ruins: mesh(ruin, ruinM), rubble: mesh(rub, pbr('#a0988a', { vc: 1, tex: 1, local: 0, moss: 1, scale: .3, nk: 1.3, rough: 1 })), beams: mesh(wood, pbr('#4a3524', { vc: 1, tex: 1, scale: .7, nk: 1.2 })), tops, R };

  /* ───── 풀밭 ───── */
  { const g = new T.RingGeometry(24, 92, low ? 96 : 160, low ? 24 : 44).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, fieldY(p.getX(i), p.getZ(i))); g.computeVertexNormals(); const f = new T.Mesh(g, pbr('#ffffff', { tex: 1, field: 1, scale: .3, nk: 1.2, rough: 1 })); f.receiveShadow = true; under.add(f); out.field = f;
    const skirt = new T.Mesh(new T.CylinderGeometry(24.85, 24.95, 1.2, 96, 1, true).translate(0, -.6, 0), pbr('#8d877c', { tex: 1, scale: .3, moss: 1 })); under.add(skirt); }
  return out;
}

/** 벽과 폐허가 드리우는 그림자를 한 번만 구워 둔다 */
export function bakeShade(gl, scene, objs, SUN, far, size) {
  // 화면에는 없는 바깥 미로가 드리우는 그늘: 벽 위쪽과 바닥 몇 군데에만 볕이 든다. u 는 옆, v 는 해가 드는 비탈을 따라 잰 자리
  const R = seeded(31), X = new T.Vector3().crossVectors(V(0, 1, 0), SUN).normalize(), Y = new T.Vector3().crossVectors(SUN, X).normalize(), F = SUN.clone().multiplyScalar(96), sh = new T.Shape(), top = u => 30 - 15 * clamp((Math.abs(u + 4) - 21) / 13, 0, 1);
  sh.moveTo(-90, -90); for (const [u, v] of [[-90, 14], [-39, 9], [-27, 15], [-26.6, 24], [-11, 33], [-10.6, 24.5], [8, 31], [8.4, 22], [22, 28], [22.4, 17], [33, 8], [40, 6], [90, 14]]) sh.lineTo(u, v); sh.lineTo(90, -90);
  for (const h of [[[-24, -3], [-9, -9.5], [3.5, -7], [4.2, 1.5], [-7, 5.2], [-7.6, 2.4], [-22, 6]], [[6.4, -5], [15, -8], [24, -4], [24.4, 4.2], [14, 6.4], [7.2, 3.2]], [[-14, 8.8], [3, 5.4], [4, 11.5], [-12, 14]], [[8, 8.4], [18, 9.4], [17, 13], [8.6, 14.5]]]) { const p = new T.Path(); h.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); sh.holes.push(p); }
  const cg = new T.ShapeGeometry(sh); cg.applyMatrix4(new T.Matrix4().makeBasis(X, Y, SUN).setPosition(F)); objs = [...objs, { geometry: cg }];
  const c = new T.OrthographicCamera(-52, 52, 52, -32, 10, 230), rt = new T.WebGLRenderTarget(size, size, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }), m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }), s = new T.Scene();
  c.position.copy(SUN).multiplyScalar(130); c.lookAt(0, 8, 0); c.updateMatrixWorld(); for (const o of objs) { const q = new T.Mesh(o.geometry, m); q.frustumCulled = false; s.add(q); }
  const cc = new T.Color(); gl.getClearColor(cc); const ca = gl.getClearAlpha(); gl.setClearColor('#ffffff', 1); gl.setRenderTarget(rt); gl.clear(); gl.render(s, c); gl.setRenderTarget(null); gl.setClearColor(cc, ca); m.dispose();
  far.t.value = rt.texture; far.m.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); far.px.value = 1 / size;
}
