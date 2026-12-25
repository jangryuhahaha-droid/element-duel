// 손으로 빚는 모양: 단면을 이은 덩어리(loft), 끝이 뾰족한 휘어진 뿔이나 뿌리(curl)
import { T, V, TAU, mergeGeometries } from './gfx.js';
/** 단면 [z, 반너비, 위, 아래, 모난 정도] 들을 앞뒤로 이어 붙인다 */
export function loft(S, seg = 14) {
  const P = [], ix = []; S.forEach(([z, w, t, b, n = 2.6], i) => { for (let j = 0; j < seg; j++) { const a = j / seg * TAU, c = Math.cos(a), q = Math.sin(a), e = 2 / n; P.push(Math.sign(c) * Math.abs(c) ** e * w, (t + b) / 2 + Math.sign(q) * Math.abs(q) ** e * (t - b) / 2, z); if (i) { const k = (j + 1) % seg, A = (i - 1) * seg; ix.push(A + j, A + k, A + seg + j, A + k, A + seg + k, A + seg + j); } } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(ix); const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
}
/** 점들을 지나는 굽은 관. rad(0~1) 이 굵기를 정하고, 숫자를 주면 끝으로 갈수록 뾰족해진다 */
export function curl(pts, rad, n = 14, seg = 6) {
  const c = new T.CatmullRomCurve3(pts.map(p => Array.isArray(p) ? V(...p) : p)), g = new T.TubeGeometry(c, n, 1, seg), p = g.attributes.position, r = typeof rad === 'function' ? rad : k => rad * (1 - k) ** .8 + .004;
  for (let i = 0; i < p.count; i++) { const k = Math.floor(i / (seg + 1)) / n, o = c.getPointAt(k), w = r(k); p.setXYZ(i, o.x + (p.getX(i) - o.x) * w, o.y + (p.getY(i) - o.y) * w, o.z + (p.getZ(i) - o.z) * w); } g.computeVertexNormals(); return g;
}
/** 여러 모양을 하나로. 색(col)을 주면 점마다 입힌다 */
export function join(gs) { const L = gs.map(g => { const q = g.index ? g.toNonIndexed() : g; for (const k in q.attributes) if (!['position', 'normal', 'color'].includes(k)) q.deleteAttribute(k); return q; }); return mergeGeometries(L); }
