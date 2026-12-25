// 물: 물줄기, 물채찍, 물 감옥, 물길의 모양. 색과 흐름은 gfx.js 의 fluid 재질이 정한다. (얼음은 ice.js 에 따로 있다)
import { T, V, clamp, fluid, scene, time } from './gfx.js';
const keep = o => (o.keep = true, o), UP = V(0, 1, 0), Z = V(0, 0, 1);

/* 물줄기 통: 앞(z=0)이 뭉툭하고 뒤로 갈수록 가늘다. uv.y 는 앞 0, 뒤 1 */
const tubeG = (n, m, r) => { const g = new T.CylinderGeometry(1, 1, 1, n, m, true).rotateX(-Math.PI / 2).translate(0, 0, -.5), p = g.attributes.position, u = g.attributes.uv, N = g.attributes.normal; for (let i = 0; i < p.count; i++) { const t = clamp(-p.getZ(i), 0, 1), k = r(t); p.setXY(i, p.getX(i) * k, p.getY(i) * k); u.setY(i, t); if (t < .02) N.setXYZ(i, N.getX(i) * .3, N.getY(i) * .3, 1); } return keep(g); };
const headG = tubeG(22, 46, t => t < .06 ? Math.sqrt(1 - (1 - t / .06) ** 2) : 1 - .35 * ((t - .06) / .94) ** 1.25), pipeG = tubeG(24, 60, t => .8 + .2 * (1 - t));
/** 물줄기. put(앞, 뒤쪽 방향의 길이)로 늘였다 줄였다 한다 */
export function jet(r, o = {}) {
  const g = new T.Group(), G = o.pipe ? pipeG : headG, a = new T.Mesh(G, fluid({ sx: 1.25, sy: .62, speed: o.speed ?? 9, amp: .3, foam: .5, twist: 1.3, wob: .05 / r, arc: (o.arc || [0, 0]).map(v => v / r), ...o.body })), b = new T.Mesh(G, fluid({ sx: 1.9, sy: .5, speed: (o.speed ?? 9) * 1.25, amp: .4, veil: 1, twist: 1.7, wob: .07 / r, arc: (o.arc || [0, 0]).map(v => v / r / 1.2) }));
  g.add(a, b); g.r = r; b.renderOrder = 4; a.renderOrder = 3; for (const m of [a, b]) m.frustumCulled = false;
  g.put = (l, k = 1) => { a.scale.set(r * k, r * k, l); b.scale.set(r * 1.2 * k, r * 1.2 * k, l * 1.03); a.material.uniforms.len.value = b.material.uniforms.len.value = l; };
  g.fade = (op, cut = 0) => { for (const m of [a, b]) { m.material.uniforms.op.value = op; m.material.uniforms.cut.value = cut; } };
  g.put(o.len ?? 2); return g;
}

/** 휘는 밧줄 모양 물: draw(점들, 굵기)로 매번 다시 잇는다. mats 를 주면 물 대신 그 재질 두 장을 입힌다 */
export function rope(n, m = 14, mats) {
  const g = new T.BufferGeometry(), c = (n + 1) * (m + 1), P = new Float32Array(c * 3), N = new Float32Array(c * 3), u = [], ix = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { u.push(j / m, i / n); if (i < n && j < m) { const a = i * (m + 1) + j, b = a + m + 1; mats ? ix.push(a, b, a + 1, b, b + 1, a + 1) : ix.push(a, a + 1, b, b, a + 1, b + 1); } }
  g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix);
  const grp = new T.Group(), a = new T.Mesh(g, mats?.[0] || fluid({ sx: .8, sy: .6, len: 9, speed: -8, amp: .07, foam: .5, twist: 1.2, bump: .02, two: 1 })), b = new T.Mesh(g, mats?.[1] || fluid({ sx: 1.1, sy: .5, bump: .02, len: 9, speed: -11, amp: .13, veil: 1, twist: 2.5 })); a.frustumCulled = b.frustumCulled = false; b.renderOrder = 4; a.renderOrder = 3; grp.add(a, b);
  const t = V(), s = V(), w = V();
  grp.draw = (pt, rad) => { for (let i = 0; i <= n; i++) { t.subVectors(pt[Math.min(n, i + 1)], pt[Math.max(0, i - 1)]).normalize(); s.crossVectors(t, Math.abs(t.y) > .95 ? Z : UP).normalize(); w.crossVectors(s, t); const r = rad(i / n); for (let j = 0; j <= m; j++) { const q = j / m * Math.PI * 2, x = Math.cos(q), y = Math.sin(q), k = (i * (m + 1) + j) * 3; for (let d = 0; d < 3; d++) { const v = s.getComponent(d) * x + w.getComponent(d) * y; N[k + d] = v; P[k + d] = pt[i].getComponent(d) + v * r; } } } g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; };
  grp.fade = (op, cut = 0) => { for (const e of [a, b]) if (e.material.uniforms) { e.material.uniforms.op.value = op; e.material.uniforms.cut.value = cut; } }; return grp;
}

const ballG = keep(new T.SphereGeometry(1, 40, 28)), floorG = keep(new T.PlaneGeometry(1, 1, 14, 40).rotateX(-Math.PI / 2));
/** 소용돌이치는 물 덩어리 */
export function blob(r, o = {}) {
  const g = new T.Group(), a = new T.Mesh(ballG, fluid({ sx: 1.5, sy: 2.4, len: 1, speed: 1.8, twist: .6, amp: .14, foam: .35, ...o })), b = new T.Mesh(ballG, fluid({ sx: 2.1, sy: 3, speed: -2.6, twist: 1.4, amp: .2, veil: 1 })); for (const m of [a, b]) m.material.fragmentShader = m.material.fragmentShader.replace('smoothstep(1.,.8,u.y)', '1.'); b.scale.setScalar(1.12); b.renderOrder = 4; a.renderOrder = 3; g.add(a, b); g.scale.setScalar(r);
  g.fade = (op, cut = 0) => { for (const m of [a, b]) { m.material.uniforms.op.value = op; m.material.uniforms.cut.value = cut; } }; return g;
}
const hornG = keep(new T.ConeGeometry(1, 1, 10, 6).translate(0, .5, 0)), eyeM = keep(new T.MeshBasicMaterial({ color: new T.Color('#c8fbff').multiplyScalar(5) }));
/** 바닥을 흐르는 물길 */
export function brook(w, l) { const m = new T.Mesh(floorG, fluid({ flat: 1, two: 1, thin: 1, sx: 1.3, sy: .55, len: l, speed: 3.2, amp: .05, foam: .42, op: 0 })); m.scale.set(w, 1, l); m.renderOrder = 1; return m; }

/** 물의 용 머리: 앞(+z)을 본다. jaw 를 돌리면 입을 벌린다 */
export function wyrm(mats) {
  const g = new T.Group(), skin = o => { if (mats) return mats[o ? 1 : 0]; const m = fluid({ sx: 1.6, sy: 1.6, len: 1, speed: 3, twist: .3, amp: .05, foam: .35, bump: .03, ...o }); m.fragmentShader = m.fragmentShader.replace('smoothstep(1.,.8,u.y)', '1.'); return m; }, a = skin(), w = skin({ foam: 1.1 }), add = (to, geo, mat, s, p, r = [0, 0, 0]) => { const m = new T.Mesh(geo, mat); m.scale.set(...s); m.position.set(...p); m.rotation.set(...r); m.renderOrder = 3; to.add(m); return m; };
  add(g, ballG, a, [.44, .4, .56], [0, .05, 0]); add(g, ballG, a, [.3, .2, .52], [0, .06, .56]); add(g, ballG, a, [.1, .08, .1], [.13, .22, .96]); add(g, ballG, a, [.1, .08, .1], [-.13, .22, .96]);
  const j = new T.Group(); j.position.set(0, -.12, .1); g.add(j); g.jaw = j; add(j, ballG, a, [.24, .12, .52], [0, -.06, .42]);
  for (const s of [-1, 1]) { add(g, hornG, w, [.1, .85, .1], [.2 * s, .3, -.1], [-1.95, 0, -.3 * s]); add(g, hornG, w, [.07, .5, .07], [.36 * s, .06, -.1], [-1.75, 0, -.8 * s]); add(g, ballG, mats?.[2] || eyeM, [.07, .06, .09], [.25 * s, .24, .33]); add(g, hornG, w, [.035, .2, .035], [.17 * s, -.02, .86], [Math.PI, 0, 0]); add(g, hornG, w, [.035, .2, .035], [.21 * s, -.02, .66], [Math.PI, 0, 0]); add(j, hornG, w, [.03, .16, .03], [.13 * s, 0, .74]); }
  g.scale.setScalar(1.25); return g;
}
