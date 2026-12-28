// 마법사 몸과 움직임. 상체는 조준하는 곳, 하체는 움직이는 쪽을 본다.
import { T, V, rnd, clamp, TAU, pbr, boulder, EC } from './gfx.js';
import { blob } from './water.js';
import { load, wear } from './people.js';
const lerp = (a, b, k) => a + (b - a) * k, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), sm = t => t * t * (3 - 2 * t), ease = (dt, r) => 1 - Math.exp(-dt * r);
const mk = (g, m, p) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; p.add(o); return o; };

/** 천: 점과 거리 제약으로 흔들리는 격자 (월드 좌표) */
class Cloth {
  constructor(w, h, width, len, flare, mat, parent) {
    Object.assign(this, { w, h, width, len, flare }); const n = w * h; this.p = new Float32Array(n * 3); this.o = new Float32Array(n * 3); this.pin = Array.from({ length: w }, () => V()); this.fresh = true;
    const g = this.g = new T.BufferGeometry(), uv = [], ix = []; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) uv.push(i / (w - 1), 1 - j / (h - 1));
    for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; ix.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); this.m = mk(g, mat, parent);
  }
  step(dt, back, wind, t, solve) {
    const { p, o, w, h, pin } = this, sy = this.len / (h - 1), sx = j => this.width * (1 + this.flare * j / (h - 1)) / (w - 1);
    if (this.fresh || pin[0].distanceToSquared(V(p[0], p[1], p[2])) > 2) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = (j * w + i) * 3; p[a] = o[a] = pin[i].x + back.x * j * .02; p[a + 1] = o[a + 1] = pin[i].y - j * sy; p[a + 2] = o[a + 2] = pin[i].z + back.z * j * .02; } this.fresh = false; }
    const n = Math.max(1, Math.min(4, Math.round(dt * 120))), s = Math.min(dt, .034) / n;
    for (let q = 0; q < n; q++) {
      for (let j = 1; j < h; j++) for (let i = 0; i < w; i++) { const a = (j * w + i) * 3, f = Math.sin(t * 3.1 + i * .6 + j * .5) * .5 + Math.sin(t * 5.3 + j) * .3; for (let c = 0; c < 3; c++) { const v = clamp((p[a + c] - o[a + c]) * .975, -.07, .07); o[a + c] = p[a + c]; p[a + c] += v + (c === 1 ? -9.8 : wind.getComponent(c) * (1 + f) + back.getComponent(c) * f * 1.2) * s * s; } }
      for (let it = 0; it < 5; it++) {
        for (let i = 0; i < w; i++) { const a = i * 3; p[a] = pin[i].x; p[a + 1] = pin[i].y; p[a + 2] = pin[i].z; }
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * w + i; if (j) this.link(a - w, a, sy, j === 1 ? 0 : .5); if (i) this.link(a - 1, a, sx(j), .5); }
      }
      for (let j = 1; j < h; j++) for (let i = 0; i < w; i++) solve(p, (j * w + i) * 3, j / (h - 1));
    }
  }
  link(a, b, r, k) { const p = this.p; a *= 3; b *= 3; const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], l = Math.hypot(x, y, z) || 1e-5, d = (l - r) / l; p[a] += x * d * k; p[a + 1] += y * d * k; p[a + 2] += z * d * k; k = 1 - k; p[b] -= x * d * k; p[b + 1] -= y * d * k; p[b + 2] -= z * d * k; }
  draw(inv) { const q = this.g.attributes.position, v = V(); for (let i = 0; i < q.count; i++) { v.fromArray(this.p, i * 3).applyMatrix4(inv); q.setXYZ(i, v.x, v.y, v.z); } q.needsUpdate = true; this.g.computeVertexNormals(); }
}

/* 천 조각: 어디에 매다는지(허리 띠 기준), 크기, 색 */
const RAG = {
  fire: { col: '#6e1a10', list: [{ w: 3, h: 10, width: .1, len: .62, flare: .5, at: [.55, 1.15], bone: 'pel' }, { w: 3, h: 9, width: .09, len: .48, flare: .5, at: [.2, .7], bone: 'pel' }] },
  water: { col: '#2b5778', list: [{ w: 11, h: 11, width: .42, len: .66, flare: .7, at: [-1.35, 1.35], bone: 'pel' }] },
  wind: { col: '#3f8f74', list: [{ w: 4, h: 14, width: .15, len: 1.0, flare: .4, at: [-.1, .04], bone: 'neck' }] },
  earth: { col: '#4d3a25', list: [{ w: 11, h: 9, width: .46, len: .5, flare: .45, at: [-1.35, 1.35], bone: 'pel' }] },
  volt: { col: '#8a6a1c', list: [{ w: 4, h: 12, width: .13, len: .74, flare: .3, at: [-.75, -.2], bone: 'pel' }, { w: 4, h: 11, width: .13, len: .6, flare: .3, at: [.2, .75], bone: 'pel' }] },
  dark: { col: '#211c2c', list: [{ w: 12, h: 14, width: .37, len: 1.12, flare: .75, at: [-.17, .17], bone: 'neck' }] },
  blood: { col: '#5c0f17', list: [{ w: 12, h: 12, width: .5, len: .78, flare: .75, at: [-1.5, 1.5], bone: 'pel' }] },
  wood: { col: '#46502a', list: [{ w: 10, h: 8, width: .36, len: .52, flare: .7, at: [-.17, .17], bone: 'neck' }, { w: 3, h: 9, width: .1, len: .5, flare: .4, at: [.5, 1.1], bone: 'pel' }, { w: 3, h: 9, width: .1, len: .58, flare: .4, at: [-1.1, -.5], bone: 'pel' }] },
  ice: { col: '#8ea8b8', list: [{ w: 13, h: 13, width: .52, len: .84, flare: .85, at: [-1.5, 1.5], bone: 'pel' }] },
  sand: { col: '#b39468', list: [{ w: 11, h: 12, width: .4, len: .86, flare: .8, at: [-.17, .17], bone: 'neck' }, { w: 4, h: 10, width: .13, len: .6, flare: .5, at: [-.95, -.35], bone: 'pel' }, { w: 4, h: 10, width: .13, len: .52, flare: .5, at: [.35, .95], bone: 'pel' }] }
};
const M4 = () => new T.Matrix4(), v3 = a => V(a[0], a[1], a[2]);
export const people = k => load(k, { volt: '#9c7c22', dark: '#4b3c86' }[k] || EC[k]); // 너무 밝은 색은 테두리 빛을 낮춘다
export function mage(k) {
  const g = new T.Group(); Object.assign(g, { k, pel: new T.Group(), chest: new T.Group(), head: new T.Group(), hand: [V(), V()], cl: [] }); g.add(g.pel); g.pel.add(g.chest); g.chest.add(g.head); g.pel.rotation.order = 'YXZ';
  g.cage = blob(1, { op: .62, foam: .3, thin: 1 }); g.add(g.cage); g.cage.position.y = 1.05; g.cage.scale.set(.95, 1.3, .95); g.cage.visible = false; // 물 감옥
  g.stone = new T.Group(); g.add(g.stone); g.stone.visible = false; // 바위 갑옷
  reset(g); g.wait = people(k).then(d => { build(g, d); g.d = d; }); return g;
}
function build(g, d) {
  if (!d.rest) prepare(d); g.sk = wear(d, g); g.D = d.bones.map(M4); g.B = Object.fromEntries(d.bones.map((n, i) => [n, g.D[i]])); g.hq = [new T.Quaternion(), new T.Quaternion()]; g.fc = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]; g.chest.position.copy(d.cp).sub(d.pel); g.head.position.copy(d.hd).sub(d.cp);
  const R = RAG[g.k], m = pbr(R.col, { two: 1, tex: 1, cloth: 1, local: 1, scale: 1.7, nk: .9, sss: new T.Color(R.col), sk: .35, rim: EC[g.k], rk: .3 });
  for (const q of R.list) { const c = new Cloth(q.w, q.h, q.width, q.len, q.flare, m, g); c.bone = q.bone; const [bx, bf, bb, by] = d.belt;
    const zc = (bb + bf) / -2 - d.pel.z, rz = (bf - bb) / 2 + .003; // 허리띠를 두른 타원 위에 매단다. a = 0 이 등 쪽
    c.at = Array.from({ length: q.w }, (_, i) => { const u = i / (q.w - 1); if (q.bone === 'neck') { const x = q.at[0] + (q.at[1] - q.at[0]) * u; return V(x, d.j.neck[1] - d.cp.y - .005 - x * x * .9, d.j.neck[2] - d.cp.z + .085 - (q.w > 6 ? x * x * 1.6 - .012 : 0)); } const a = q.at[0] + (q.at[1] - q.at[0]) * u; return V(Math.sin(a) * (bx + .003), by - d.pel.y - .012, zc + Math.cos(a) * rz); });
    g.cl.push(c); }
  if (g.k === 'wind') { const t = mk(new T.TorusGeometry(.082, .027, 14, 60).rotateX(Math.PI / 2), m, g.chest), p = t.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (1 + .04 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 3)), p.getY(i) + .012 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 4 + (i / 61 | 0)), p.getZ(i)); t.geometry.computeVertexNormals(); t.position.set(0, d.j.neck[1] - d.cp.y + .028, d.j.neck[2] - d.cp.z - .012); t.rotation.x = -.28; }
  const rock = pbr('#a08c74', { tex: 1, local: 1, scale: 1.4, rim: EC.earth, rk: .5, em: '#ff9a2e', ei: .04 });
  for (let i = 0; i < 9; i++) { const o = mk(boulder(1, i * 3 + 1, 2), rock, g.stone); o.scale.setScalar(.09 + (i % 3) * .035); o.userData.a = i / 9 * TAU; }
}
/** 기본 자세에서 관절 위치와 뼈 방향을 읽어 둔다 (0 오른쪽, 1 왼쪽) */
function prepare(d) {
  const j = {}; for (const n in d.j) j[n] = Array.isArray(d.j[n][0]) ? d.j[n].map(v3) : v3(d.j[n]); d.J = j;
  d.pel = V(0, j.hip[0].y + .03, j.hip[0].z); d.cp = V(0, d.pel.y + .11, j.spine.z * .5 + j.hip[0].z * .5); d.hd = j.head.clone(); d.L1 = j.hip[0].distanceTo(j.kn[0]); d.L2 = j.kn[0].distanceTo(j.an[0]); d.ANK = j.an[0].y; d.A1 = j.sh[0].distanceTo(j.el[0]); d.A2 = j.el[0].distanceTo(j.wr[0]); d.tot = d.L1 + d.L2 + d.ANK;
  const inv = m => m.invert(), F = V(0, 0, -1), o = new T.Object3D(), leg = (a, b) => { bone(o, a, b, F); o.updateMatrix(); return inv(o.matrix.clone()); }; d.rest = 1; d.iL = [0, 1].map(i => [leg(j.hip[i], j.kn[i]), leg(j.kn[i], j.an[i])]);
  d.iA = [0, 1].map(i => { const X = V().crossVectors(V().subVectors(j.el[i], j.sh[i]), V().subVectors(j.wr[i], j.el[i])).normalize(); return [inv(hinge(j.sh[i], j.el[i], X)), inv(hinge(j.el[i], j.wr[i], X))]; });
  d.H = [0, 1].map(i => { const fd = V().subVectors(j.f31[i], j.wr[i]).normalize(), ac = V().subVectors(j.f21[i], j.f51[i]), pn = V().crossVectors(fd, ac).normalize(); const tp = V().subVectors(j.tip[i], j.f31[i]); if (pn.dot(tp) < 0) pn.negate(); return { fd, pn, q: new T.Quaternion().setFromRotationMatrix(palm(fd, pn)).invert(), c: V().lerpVectors(j.wr[i], j.f31[i], .8).addScaledVector(pn, .035), ax: V().crossVectors(fd, pn).normalize(), th: V().crossVectors(V().subVectors(j.f13[i], j.f11[i]).normalize(), V().copy(pn).multiplyScalar(.7).addScaledVector(ac.normalize(), -1)).normalize() }; });
  d.splay = [0, 1].map(i => Math.atan2(-(j.toe[i].x - j.an[i].x), -(j.toe[i].z - j.an[i].z)));
}
const palm = (fd, pn) => { const y = fd.clone().negate(), z = pn.clone().negate().addScaledVector(y, pn.dot(y)).normalize(); return M4().makeBasis(V().crossVectors(y, z), y, z); };
function hinge(a, b, X) { const y = V().subVectors(a, b).normalize(), x = X.clone().addScaledVector(y, -X.dot(y)).normalize(); return M4().makeBasis(x, y, V().crossVectors(x, y)).setPosition(a); }
/* 원소마다 선 자세. w 발 너비, z 앞뒤 벌림, d 낮추기, b 통통거리는 높이와 f 빠르기(Hz), s 체중 옮기기, h 웅크리기, u 뒤꿈치 들기 | r, l 겨눈 손, c 손가락 굽힘 */
const STAND = {
  fire: { w: .15, z: .19, d: .05, b: .015, f: 1.45, s: .045, h: .05, u: .8, r: [.19, .3, -.28], l: [-.15, .37, -.42], c: [.85, .8] },
  water: { w: .16, z: .18, d: .05, b: .005, f: .55, s: .075, h: 0, u: .3, r: [.25, .08, -.33], l: [-.12, .35, -.46], c: [.2, .15] },
  wind: { w: .13, z: .19, d: .035, b: .02, f: 1.65, s: .045, h: .02, u: 1, r: [.31, .22, -.25], l: [-.25, .42, -.4], c: [.12, .1] },
  earth: { w: .23, z: .16, d: .1, b: .005, f: .5, s: .035, h: .06, u: 0, r: [.24, .2, -.26], l: [-.2, .27, -.4], c: [.95, .95] },
  volt: { w: .14, z: .23, d: .07, b: .016, f: 1.95, s: .045, h: .1, u: 1, r: [.26, .12, -.2], l: [-.1, .39, -.49], c: [.5, .2] },
  dark: { w: .15, z: .17, d: .06, b: .006, f: .5, s: .055, h: .14, u: .3, r: [.3, .1, -.28], l: [-.26, .15, -.36], c: [.5, .5] },
  blood: { w: .15, z: .2, d: .045, b: .007, f: .75, s: .065, h: 0, u: .4, r: [.14, .31, -.36], l: [-.2, .1, -.3], c: [.2, .35] },
  wood: { w: .2, z: .16, d: .07, b: .006, f: .5, s: .055, h: .06, u: 0, r: [.26, .05, -.34], l: [-.22, .21, -.42], c: [.35, .35] },
  ice: { w: .12, z: .16, d: .02, b: .004, f: .45, s: .04, h: -.05, u: 0, r: [.25, .03, -.22], l: [-.16, .32, -.46], c: [.2, .08] },
  sand: { w: .18, z: .21, d: .085, b: .009, f: .85, s: .065, h: .08, u: .4, r: [.3, .28, -.2], l: [-.2, .13, -.46], c: [.3, .3] }
};
/** 용수철: 값 x[k]가 목표 t를 따라간다. w 빠르기, z 가 1보다 작으면 지나쳤다가 돌아온다. 프레임 간격이 달라도 결과가 같다 */
function spring(x, v, k, t, w, z, dt) {
  const q = x[k] - t, s = z * w, e = Math.exp(-s * dt);
  if (z >= 1) { const a = v[k] + w * q, g = Math.exp(-w * dt); x[k] = t + (q + a * dt) * g; v[k] = (v[k] - w * a * dt) * g; return; }
  const d = w * Math.sqrt(1 - z * z), a = (v[k] + s * q) / d, c = Math.cos(d * dt), n = Math.sin(d * dt); x[k] = t + e * (q * c + a * n); v[k] = e * (v[k] * c - (s * a + d * q) * n);
}
export function reset(m) { m.A = { lnv: V(), px: V(), pxv: V(), hs: [V(), V()], hv: [V(), V()], hit: { x: 0, r: 0 }, hitv: { x: 0, r: 0 }, bp: rnd(6),  ph: 0, hy: 0, lv: V(), pv: V(), lean: V(), by: 0, bv: 0, air: 0, wasAir: false, mv: 0, still: 1, run: 0, feet: null, t: rnd(9), cast: [0, 0, 0], cp: 0, combat: 0, fv: 0 }; for (const c of m.cl) c.fresh = true; }
/** 마법을 쓴 순간 부른다. i: POSE 번호, side: 0 오른손, 1 왼손 */
export function castPose(m, i, side = 0, rate = 1) { m.A.rate = rate; m.A.cast = [1, i, POSE[i].fl ? 1 : side]; m.A.combat = 3; m.A.frm = m.A.out; m.A.fb = 0; }

/* 시전 자세 (가슴 기준, 오른손 기준으로 적고 왼손 차례면 뒤집는다)
   r, l 손 위치 | rd, ld 손끝 방향 | rp, lp 손바닥 방향 | rc, lc 손가락 굽힘 | T 길이 | h 버티는 비율 | tw 몸통 비틀기 | ln 숙이기 | r2, l2 뒤이어 가는 곳 */
const FWD = [0, .1, -1], POSE = [
  { r: [.1, .43, -.6], l: [-.27, .1, .02], rd: [.05, .95, -.35], ld: [0, -.3, -1], rp: FWD, lp: [1, 0, 0], rc: .1, lc: .85, T: .46, h: .18, tw: .5, ln: .08 }, // 손바닥 내지르기
  { r: [.12, .38, -.52], l: [-.12, .34, -.52], rd: [-.25, .85, -.4], ld: [.25, .85, -.4], rp: FWD, lp: FWD, rc: .18, lc: .18, T: 1.1, h: .75, tw: 0, ln: .16 }, // 두 손 모아 뿜기
  { r: [.27, .8, -.4], l: [-.33, .02, -.05], rd: [.1, .9, -.3], ld: [-.2, -.7, -.6], rp: [0, .5, .8], lp: [0, -1, 0], rc: .45, lc: .25, T: .7, h: .35, tw: .28, ln: -.12 }, // 아래에서 퍼 올리기
  { r: [.13, .44, -.36], l: [-.13, .28, -.36], rd: [-.5, .8, -.2], ld: [.5, .8, -.2], rp: [-.9, 0, .3], lp: [.9, 0, .3], rc: .25, lc: .25, T: .8, h: .45, tw: 0, ln: .04 }, // 가슴 앞에 모으기
  { r: [.52, .58, -.2], l: [-.52, .58, -.2], rd: [.45, .85, -.1], ld: [-.45, .85, -.1], rp: [.1, .1, -1], lp: [-.1, .1, -1], rc: .12, lc: .12, T: .85, h: .4, tw: 0, ln: -.14 }, // 두 팔 펼치기
  { r: [.34, .06, .3], l: [-.34, .06, .3], rd: [.15, -.7, .7], ld: [-.15, -.7, .7], rp: [0, 0, 1], lp: [0, 0, 1], rc: .3, lc: .3, T: .42, h: .4, tw: 0, ln: .4 }, // 몸 던지기
  { r: [.24, .95, -.12], l: [-.24, .95, -.12], rd: [.05, 1, .1], ld: [-.05, 1, .1], rp: [0, .3, -1], lp: [0, .3, -1], rc: .35, lc: .35, T: 1.25, h: .62, tw: 0, ln: .3, r2: [.2, .06, -.5], l2: [-.2, .06, -.5] } // 하늘로 들었다 내리찍기
];
/* 기본 공격 3연타: [젖힌 자세, 지나가는 곳, 뻗은 자세]. T 길이, at 휘두르는 구간(초), h 버티다 푸는 때(초), tw 몸통 비틀기, ln 숙이기, lu 앞으로 딛기, dn 무릎 굽히기, fl 왼손 차례 */
const PALM = [[0, .9, -.35], [0, .95, -.25]], FIST = [[.1, .5, -.8], [0, .1, -1]], FN = [[-1, 0, 0], [-.3, -1, 0]], PN = [[-.4, 0, -1], FWD], EDGE = [[.7, .3, -.4], [-.75, .15, -.6]], mir = a => a.map(v => [-v[0], v[1], v[2]]);
const two = o => ({ ...o, l: mir(o.r), ld: mir(o.rd), lp: mir(o.rp), lc: o.rc });
export const COMBOS = { fire: 7, water: 10, wind: 13, earth: 16 }, READY = { fire: 19, water: 21, wind: 23, earth: 25 }; // 나중에 더한 원소는 아래 MOVES
POSE.push(
  { r: [[.38, .3, .2], [.42, .42, -.25], [.03, .47, -.64]], l: [[-.12, .42, -.44], [-.25, .35, -.2], [-.27, .22, .1]], rd: FIST, rp: FN, ld: PALM, lp: PN, rc: [.95, .95], lc: [.3, .8], T: .66, at: [.08, .16], h: .34, tw: [-.6, .75], ln: [-.06, .2], lu: [-.06, .17], dn: [.05, .06] },
  { fl: 1, r: [[.5, .3, .16], [.68, .5, -.38], [-.04, .5, -.56]], l: [[-.1, .44, -.4], [-.25, .35, -.2], [-.3, .25, .08]], rd: FIST, rp: FN, ld: PALM, lp: PN, rc: [.95, .95], lc: [.4, .8], T: .66, at: [.08, .16], h: .34, tw: [-.8, .85], ln: [.05, .14], lu: [-.03, .17], dn: [.08, .05] },
  { r: [[.4, .02, .18], [.36, .22, -.3], [.09, .44, -.6]], l: [[.16, .06, .04], [.08, .25, -.35], [-.09, .38, -.6]], rd: PALM, rp: PN, ld: mir(PALM), lp: mir(PN), rc: [.5, .08], lc: [.5, .08], T: 1.05, at: [.18, .28], h: .6, tw: [-.95, .12], ln: [.12, .24], lu: [-.14, .26], dn: [.13, .1] },
  { r: [[.42, -.16, .18], [.5, .1, -.5], [.08, .58, -.58]], l: [[-.2, .42, -.36], [-.35, .3, -.2], [-.5, .3, .1]], rd: [[.2, -.7, .3], [0, .9, -.4]], rp: [[0, 0, -1], FWD], ld: PALM, lp: PN, rc: [.3, .1], lc: [.2, .2], T: .7, at: [.07, .17], h: .36, tw: [-.65, .65], ln: [.18, 0], lu: [-.06, .14], dn: [.1, 0] },
  { fl: 1, r: [[.36, .88, .2], [.3, .98, -.38], [.02, .3, -.62]], l: [[-.16, .46, -.4], [-.3, .3, -.25], [-.36, .08, .06]], rd: [[0, .9, .4], [0, .2, -1]], rp: [[-1, 0, 0], [0, -1, -.2]], ld: PALM, lp: PN, rc: [.6, .1], lc: [.2, .3], T: .7, at: [.08, .17], h: .36, tw: [-.7, .75], ln: [-.18, .28], lu: [-.08, .18], dn: [0, .07] },
  two({ r: [[.58, .72, .08], [.34, 1.02, -.34], [.13, .42, -.6]], rd: [[.6, .8, 0], [-.1, .9, -.3]], rp: [[0, .6, -.8], FWD], rc: [.15, .1], T: 1.05, at: [.16, .28], h: .6, tw: [0, 0], ln: [-.3, .24], lu: [-.12, .24], dn: [-.01, .1] }),
  { r: [[.68, .52, .16], [.55, .5, -.8], [-.36, .34, -.36]], l: [[-.18, .36, -.32], [-.3, .3, -.1], [-.55, .4, .16]], rd: EDGE, rp: [[0, -1, 0], [0, -1, 0]], ld: PALM, lp: PN, rc: [.08, .08], lc: [.2, .2], T: .56, at: [.04, .14], h: .28, tw: [-.8, .9], ln: [0, .14], lu: [-.05, .15], dn: [.03, .06] },
  { fl: 1, r: [[.55, -.18, .14], [.62, .2, -.72], [-.2, .92, -.34]], l: [[-.2, .4, -.3], [-.3, .3, -.1], [-.5, .15, .18]], rd: [[.4, -.7, 0], [-.4, .9, -.3]], rp: [[0, 0, -1], [-.6, 0, -1]], ld: PALM, lp: PN, rc: [.08, .08], lc: [.2, .2], T: .56, at: [.04, .14], h: .28, tw: [-.75, .85], ln: [.22, -.08], lu: [-.03, .12], dn: [.13, -.01] },
  two({ r: [[-.2, .5, -.34], [.12, .5, -.74], [.7, .52, -.12]], rd: [[-.6, .8, -.2], [.9, .25, -.3]], rp: [[-.4, 0, 1], [0, -.5, -1]], rc: [.35, .05], T: .95, at: [.13, .23], h: .5, tw: [0, 0], ln: [.32, -.16], lu: [-.1, .2], dn: [.17, 0] }),
  { r: [[.34, .82, .24], [.34, 1.0, -.38], [.04, .26, -.6]], l: [[-.16, .46, -.42], [-.3, .35, -.2], [-.3, .1, .08]], rd: [[0, .9, .3], [0, -.1, -1]], rp: [[-1, 0, 0], [-.2, -1, 0]], ld: PALM, lp: PN, rc: [.95, 1], lc: [.4, .9], T: .82, at: [.12, .21], h: .44, tw: [-.7, .75], ln: [-.2, .34], lu: [-.1, .2], dn: [0, .12] },
  { fl: 1, r: [[.36, -.22, .14], [.44, -.12, -.44], [.08, .7, -.5]], l: [[-.14, .4, -.4], [-.28, .3, -.2], [-.34, .16, .1]], rd: [[.1, -.8, -.2], [0, .95, -.2]], rp: [[0, 0, -1], [0, .2, 1]], ld: PALM, lp: PN, rc: [.95, 1], lc: [.4, .9], T: .82, at: [.12, .21], h: .44, tw: [-.8, .7], ln: [.32, -.1], lu: [-.03, .18], dn: [.18, 0] },
  two({ r: [[.17, .98, .12], [.17, 1.05, -.42], [.13, .16, -.56]], rd: [[0, 1, .2], [0, -.2, -1]], rp: [[-1, 0, 0], [-.8, -.6, 0]], rc: [.75, .95], T: 1.2, at: [.24, .35], h: .72, tw: [0, 0], ln: [-.34, .46], lu: [-.12, .24], dn: [-.02, .18] }),
  // 결투 전 준비 동작: 원소마다 두 동작
  { r: [[.6, .34, .05], [.6, .4, -.5], [.05, .33, -.4]], l: [[-.6, .34, .05], [-.6, .4, -.5], [-.07, .33, -.42]], rd: [[.9, .1, -.3], [-.75, .25, -.5]], rp: [[0, -1, 0], [-.2, -1, 0]], ld: [[-.9, .1, -.3], [.5, .8, -.3]], lp: [[0, -1, 0], [.9, 0, .2]], rc: [.3, 1], lc: [.3, .3], T: 1.15, at: [.28, .46], h: .95, tw: [0, 0], ln: [-.2, .1], lu: [0, .05], dn: [0, .06] },
  { r: [[.34, .02, .2], [.5, .5, -.2], [.17, .72, -.42]], l: [[-.1, .4, -.42], [-.25, .3, -.25], [-.3, .06, .08]], rd: [[0, -.2, -1], [0, 1, -.1]], rp: [[-1, 0, 0], [.2, 0, 1]], ld: PALM, lp: PN, rc: [.9, 1], lc: [.4, 1], T: 1.2, at: [.2, .42], h: .9, tw: [-.6, .5], ln: [.16, -.06], lu: [-.05, .08], dn: [.14, .04] },
  two({ r: [[.36, -.2, -.1], [.95, .5, -.1], [.15, 1.0, -.2]], rd: [[.3, -.9, -.2], [-.3, .95, 0]], rp: [[0, -1, -.3], [-.8, .4, -.2]], rc: [.15, .15], T: 1.2, at: [.08, .55], h: 1.0, tw: [0, 0], ln: [.16, -.2], lu: [0, .04], dn: [.12, -.01] }),
  { r: [[.15, 1.0, -.2], [.55, .7, -.6], [.1, .44, -.58]], l: [[-.15, 1.0, -.2], [-.7, .6, -.1], [-.34, .1, -.02]], rd: [[-.2, 1, 0], [0, .9, -.4]], rp: [[-.6, .3, -.4], FWD], ld: [[.2, 1, 0], [-.2, -.3, -1]], lp: [[.6, .3, -.4], [0, -1, 0]], rc: [.15, .12], lc: [.15, .15], T: 1.2, at: [.06, .5], h: .9, tw: [0, .5], ln: [-.18, .06], lu: [0, .1], dn: [0, .13] },
  two({ r: [[-.2, .5, -.34], [.12, .5, -.74], [.72, .62, -.08]], rd: [[-.6, .8, -.2], [.9, .35, -.2]], rp: [[-.4, 0, 1], [0, -.3, -1]], rc: [.35, .05], T: 1.15, at: [.34, .52], h: .95, tw: [0, 0], ln: [.34, -.18], lu: [-.04, .06], dn: [.18, 0] }),
  { r: [[-.3, .5, -.4], [.2, .6, -.75], [.4, .56, -.46]], l: [[.1, .3, -.36], [-.3, .3, -.4], [-.52, .3, .2]], rd: [[-.8, .3, -.4], [.4, .6, -.7]], rp: [[0, -1, 0], [.2, -.6, -1]], ld: PALM, lp: PN, rc: [.08, .06], lc: [.2, .1], T: 1.2, at: [.16, .38], h: .9, tw: [.7, -.5], ln: [.1, .1], lu: [0, .1], dn: [.06, .15] },
  two({ r: [[.62, .72, 0], [.7, .5, -.5], [.075, .34, -.4]], rd: [[.2, .95, -.1], [-.95, .1, -.3]], rp: [[-.6, 0, -.6], [0, 0, 1]], rc: [.8, 1], T: 1.15, at: [.36, .52], h: .95, tw: [0, 0], ln: [-.24, .14], lu: [0, .03], dn: [-.01, .12] }),
  two({ r: [[.08, .36, -.4], [.4, .7, -.45], [.44, .24, -.2]], rd: [[-.9, .1, -.3], [.1, .5, -.9]], rp: [[0, 0, 1], [-1, 0, .2]], rc: [1, 1], T: 1.2, at: [.16, .4], h: .9, tw: [0, 0], ln: [.2, .12], lu: [0, .04], dn: [.1, .16] }),
  // 큰 불공: 머리 위로 기를 모았다가 앞으로 던진다
  two({ r: [[.27, 1.0, -.12], [.3, 1.06, -.5], [.13, .42, -.62]], rd: [[.25, .95, .1], [0, .9, -.4]], rp: [[-.5, .75, -.1], FWD], rc: [.2, .06], T: 1.75, at: [1.02, 1.16], h: 1.42, tw: [0, 0], ln: [-.2, .32], lu: [-.1, .26], dn: [.1, .1] }),
  // 궁극기: 하늘로 끌어올리기, 주먹 치켜들기, 두 팔 벌려 폭풍 부르기
  two({ r: [[.3, -.12, -.3], [.75, .4, -.45], [.4, 1.02, -.1]], rd: [[.2, -.5, -.8], [.25, 1, 0]], rp: [[0, 1, 0], [-.2, .6, -.8]], rc: [.5, .1], T: 2.8, at: [.1, .7], h: 2.5, tw: [0, 0], ln: [.34, -.22], lu: [0, .06], dn: [.17, 0] }),
  { r: [[.34, -.14, .1], [.6, .4, -.3], [.24, 1.08, -.08]], l: [[-.2, .2, -.36], [-.35, .2, -.2], [-.36, .04, .06]], rd: [[.1, -.8, -.2], [0, 1, 0]], rp: [[-1, 0, 0], [-.2, 0, -1]], ld: PALM, lp: PN, rc: [.9, 1], lc: [.4, 1], T: 2.8, at: [.12, .62], h: 2.5, tw: [-.5, .3], ln: [.34, -.16], lu: [0, .06], dn: [.18, .05] },
  two({ r: [[.1, .4, -.4], [.5, .3, -.6], [.7, .62, -.02]], rd: [[-.8, .5, -.3], [.8, .6, -.1]], rp: [[0, 0, 1], [0, .5, -.9]], rc: [.4, .04], T: 2.8, at: [.1, .6], h: 2.5, tw: [0, 0], ln: [.3, -.24], lu: [0, .04], dn: [.14, 0] })
);
/* 뒤돌려차기: 왼발을 축으로 등 쪽(오른쪽)으로 한 바퀴 돌며, 접었던 오른다리를 펴 뒤꿈치로 후려친다. SPIN 줄마다 [초, 몸 회전(도), 옆으로 눕기, 머리 돌리기, 찬 발 x, y, z, 발이 뜬 정도]. HIT 는 발이 닿는 때 */
export const HIT = .37, KICK = POSE.push({ r: [[.2, .3, -.3], [.4, .3, -.1], [.46, .06, .16]], l: [[-.2, .4, -.36], [-.3, .4, -.36], [-.16, .44, -.36]], rd: [[-.2, .6, -.8], [.5, -.6, .3]], rp: [[-1, 0, 0], [-.6, -.6, 0]], ld: PALM, lp: PN, rc: [.8, .9], lc: [.8, .9], T: .96, at: [.2, .37], h: .54, tw: [-.4, .12], ln: [.16, .1], lu: [0, 0], dn: [.1, .02], kick: 1 }) - 1;
const SPIN = [[0, 0, 0, 0, .13, 0, .1, 0], [.1, -38, 0, .5, .13, 0, .1, 0], [.2, -128, .06, -.5, .2, .34, -.02, .6], [.28, -196, .3, -1.1, .42, .74, -.3, 1], [.33, -238, .6, -1.1, .84, 1.02, -.3, 1], [HIT, -268, .78, -.95, .98, 1.14, -.04, 1], [.43, -306, .72, -.6, .84, 1.06, .26, 1], [.53, -344, .3, -.15, .36, .6, .16, .9], [.64, -358, .06, 0, .15, .12, .1, .3], [.72, -360, 0, 0, .13, 0, .1, 0]];
/** 표 K를 t초에서 부드럽게 읽는다 */
function track(K, t) { const e = K.length - 1; if (t >= K[e][0]) return K[e]; let n = 0; while (t > K[n + 1][0]) n++; const a = K[n], b = K[n + 1], p = K[Math.max(0, n - 1)], q = K[Math.min(e, n + 2)], h = b[0] - a[0], u = (t - a[0]) / h, g = (x, y, i) => (y[i] - x[i]) / (y[0] - x[0]); return a.map((v, i) => { const m0 = n ? g(p, b, i) * h : 0, m1 = n + 1 < e ? g(a, q, i) * h : 0; return i ? (2 * u ** 3 - 3 * u * u + 1) * v + (u ** 3 - 2 * u * u + u) * m0 + (3 * u * u - 2 * u ** 3) * b[i] + (u ** 3 - u * u) * m1 : t; }); }
/* 수인: 두 손을 가슴 앞에서 맺는 모양. fr, ff 는 오른손과 왼손의 [엄지, 검지, 중지, 약지, 새끼] 굽힘 */
const seal = (r, rd, rp, fr, o = {}) => { const t = { r: [[r[0] + .1, r[1] - .03, r[2]], r, r], l: 0, rd: [rd, rd], rp: [rp, rp], rc: [.4, .4], lc: [.4, .4], T: .62, at: [.0, .11], h: .56, tw: [0, 0], ln: [.05, .05], lu: [0, 0], dn: [.05, .05], fr, ff: fr, ...o }; if (!t.l) { t.l = mir(t.r); t.ld = mir(t.rd); t.lp = mir(t.rp); } return t; };
const both = (l, ld, lp) => ({ l: [[l[0] - .1, l[1], l[2]], l, l], ld: [ld, ld], lp: [lp, lp] });
const SEALS = {
  pray: seal([.022, .33, -.37], [0, 1, -.12], [-1, 0, 0], [.1, 0, 0, 0, 0]),
  two: seal([.026, .33, -.37], [0, 1, -.12], [-1, 0, 0], [.55, 0, 0, .95, 1]),
  lock: seal([.085, .4, -.35], [-.92, .35, -.2], [0, .1, 1], [.2, .62, .66, .7, .74]),
  flame: seal([.1, .34, -.39], [-.5, .86, -.05], [0, 0, -1], [.0, .04, .3, .6, .85]),
  cup: seal([.085, .5, -.37], [-.95, .05, -.3], [0, -1, 0], [.15, .22, .24, .26, .3], both([-.085, .34, -.37], [.95, .05, -.3], [0, 1, 0])),
  cross: seal([-.045, .37, -.38], [-.42, .9, -.1], [0, .1, -1], [.8, .0, .85, .85, .0], both([.045, .36, -.33], [.42, .9, -.1], [0, .1, -1])),
  fist: seal([.1, .42, -.36], [-.95, .1, -.25], [0, -.2, 1], [.9, 1, 1, 1, 1], { ...both([-.05, .33, -.42], [.15, 1, 0], [.6, 0, .8]), ff: [.1, .05, .02, .03, .08] })
};
/* 나중에 더한 원소의 몸짓: 평타 셋, 준비 동작 둘 */
const PT = [[0, .3, -1], [0, .15, -1]], DWN = [[0, -1, 0], [0, -1, -.2]], MOVES = {
  volt: [ // 손끝으로 빠르게 찌른다
    { r: [[.4, .12, .3], [.32, .3, -.2], [.02, .44, -.72]], l: [[-.1, .42, -.46], [-.25, .35, -.2], [-.32, .18, .16]], rd: PT, rp: [[-1, 0, 0], [-1, 0, 0]], ld: PALM, lp: PN, rc: [.5, .02], lc: [.3, .8], T: .5, at: [.04, .1], h: .24, tw: [-.85, .9], ln: [.06, .24], lu: [-.1, .3], dn: [.08, .12] },
    { fl: 1, r: [[.46, .7, .22], [.5, .7, -.3], [-.02, .5, -.7]], l: [[-.1, .44, -.44], [-.25, .35, -.2], [-.36, .1, .12]], rd: PT, rp: [[0, -1, 0], [0, -1, 0]], ld: PALM, lp: PN, rc: [.5, .02], lc: [.4, .8], T: .5, at: [.04, .1], h: .24, tw: [-.8, .95], ln: [-.06, .2], lu: [-.04, .28], dn: [.02, .1] },
    two({ r: [[.16, .98, .06], [.3, .9, -.45], [.08, .4, -.68]], rd: [[0, 1, .2], [-.1, .4, -1]], rp: [[-1, 0, 0], FWD], rc: [.6, .1], T: .9, at: [.12, .2], h: .46, tw: [0, 0], ln: [-.3, .36], lu: [-.14, .32], dn: [0, .16] }),
    { r: [[.2, .4, -.3], [.6, .6, -.4], [.5, .74, -.2]], l: [[-.2, .4, -.3], [-.5, .3, -.3], [-.42, -.02, .1]], rd: [[0, 1, 0], [.4, .9, -.3]], rp: [[-1, 0, 0], [-.6, 0, -.8]], ld: [[0, .8, -.5], [-.3, -.8, -.3]], lp: [[1, 0, 0], [0, 0, -1]], rc: [.9, .15], lc: [.9, .5], T: 1.15, at: [.2, .34], h: .95, tw: [.2, -.35], ln: [.2, -.05], lu: [0, .1], dn: [.12, .1] },
    { r: [[.42, .1, .24], [.4, .4, -.3], [.06, .5, -.66]], l: [[-.1, .44, -.4], [-.3, .3, -.1], [-.4, .3, .22]], rd: PT, rp: [[-1, 0, 0], [0, -1, 0]], ld: PALM, lp: PN, rc: [.6, .03], lc: [.3, .6], T: 1.2, at: [.22, .34], h: .95, tw: [-.8, .8], ln: [.1, .2], lu: [-.06, .22], dn: [.08, .16] }],
  dark: [ // 손톱을 세워 긁듯이 휩쓴다
    { r: [[.5, .86, .08], [.45, .75, -.6], [-.3, .1, -.42]], l: [[-.12, .36, -.36], [-.3, .3, -.1], [-.45, .2, .16]], rd: [[.2, 1, 0], [-.5, -.3, -1]], rp: [[0, .2, -1], [-.6, -.8, -.2]], ld: PALM, lp: PN, rc: [.45, .5], lc: [.4, .5], T: .7, at: [.08, .18], h: .36, tw: [-.7, .8], ln: [-.12, .26], lu: [-.05, .14], dn: [.02, .1] },
    { fl: 1, r: [[.5, -.2, .1], [.6, .2, -.6], [-.2, .84, -.42]], l: [[-.2, .3, -.34], [-.3, .3, -.1], [-.5, .1, .1]], rd: [[.3, -.9, -.2], [-.3, .9, -.4]], rp: [[0, 0, -1], [-.8, 0, .4]], ld: PALM, lp: PN, rc: [.45, .5], lc: [.4, .5], T: .7, at: [.08, .18], h: .36, tw: [-.7, .75], ln: [.26, -.06], lu: [-.05, .14], dn: [.14, 0] },
    two({ r: [[.72, .3, .12], [.66, .5, -.6], [.07, .42, -.62]], rd: [[.8, .3, 0], [-.1, .8, -.6]], rp: [[0, .3, -1], [-1, 0, -.2]], rc: [.15, .45], T: 1.05, at: [.17, .29], h: .6, tw: [0, 0], ln: [-.14, .3], lu: [-.1, .2], dn: [.04, .14] }),
    two({ r: [[-.12, .6, -.3], [.3, .5, -.5], [.6, .1, -.2]], rd: [[-.4, .9, -.1], [.5, -.4, -.8]], rp: [[-.2, 0, 1], [0, -.6, -1]], rc: [.3, .45], T: 1.15, at: [.3, .5], h: .95, tw: [0, 0], ln: [.24, .06], lu: [0, .04], dn: [.1, .12] }),
    { r: [[.4, .1, .1], [.6, .6, -.4], [.16, .72, -.36]], l: [[-.3, .1, -.1], [-.4, .2, -.3], [-.3, .02, -.1]], rd: [[.2, -.6, -.6], [-.3, .95, 0]], rp: [[-1, 0, 0], [-.2, .2, 1]], ld: [[0, -.5, -.8], [.2, -.6, -.8]], lp: [[1, 0, 0], [0, 0, 1]], rc: [.4, .5], lc: [.4, .5], T: 1.2, at: [.2, .42], h: .95, tw: [-.5, .4], ln: [.12, .14], lu: [0, .06], dn: [.1, .1] }],
  blood: [ // 채찍질하듯 긋고, 두 손을 모아 쏜다
    { r: [[-.3, .36, -.3], [-.1, .44, -.74], [.6, .6, -.3]], l: [[-.2, .2, -.3], [-.3, .2, -.1], [-.42, .06, .12]], rd: [[-.8, .3, -.4], [.7, .3, -.6]], rp: [[0, 0, 1], [0, -.5, -1]], ld: PALM, lp: PN, rc: [.3, .06], lc: [.4, .4], T: .66, at: [.07, .16], h: .34, tw: [.7, -.6], ln: [.16, 0], lu: [-.03, .16], dn: [.1, .03] },
    { fl: 1, r: [[-.2, .8, -.3], [.2, .8, -.72], [.6, .1, -.3]], l: [[-.2, .3, -.3], [-.3, .2, -.1], [-.42, .1, .12]], rd: [[-.6, .9, -.1], [.6, -.5, -.6]], rp: [[0, 0, 1], [0, -.8, -.6]], ld: PALM, lp: PN, rc: [.3, .06], lc: [.4, .4], T: .66, at: [.07, .16], h: .34, tw: [.65, -.65], ln: [-.12, .24], lu: [-.03, .16], dn: [0, .1] },
    two({ r: [[.05, .34, -.2], [.05, .36, -.3], [.034, .44, -.7]], rd: [[0, .4, -1], [0, .15, -1]], rp: [[-1, 0, 0], [-1, 0, 0]], rc: [.2, .04], T: 1.0, at: [.2, .28], h: .56, tw: [0, 0], ln: [.14, .2], lu: [-.14, .22], dn: [.12, .08] }),
    two({ r: [[.5, .5, -.2], [.4, .5, -.45], [.045, .4, -.4]], rd: [[.4, .8, -.3], [-.1, 1, -.1]], rp: [[-1, 0, -.2], [-1, 0, 0]], rc: [.25, .2], T: 1.15, at: [.3, .48], h: .95, tw: [0, 0], ln: [-.12, .1], lu: [0, .04], dn: [0, .08] }),
    { r: [[-.2, .4, -.36], [.1, .5, -.72], [.5, .56, -.4]], l: [[-.1, .2, -.3], [-.3, .2, -.2], [-.36, .0, .08]], rd: [[-.8, .4, -.3], [.4, .5, -.8]], rp: [[0, 0, 1], [0, .6, -.8]], ld: PALM, lp: PN, rc: [.4, .1], lc: [.4, .6], T: 1.2, at: [.18, .36], h: .95, tw: [.5, -.3], ln: [.12, .02], lu: [0, .08], dn: [.08, .06] }],
  wood: [ // 땅을 누르고 끌어올린다
    { r: [[.36, .94, .1], [.4, .7, -.6], [.12, .02, -.56]], l: [[-.16, .4, -.4], [-.3, .3, -.2], [-.32, .1, .06]], rd: [[0, 1, 0], [0, .3, -1]], rp: DWN, ld: PALM, lp: PN, rc: [.4, .2], lc: [.4, .7], T: .78, at: [.11, .2], h: .42, tw: [-.5, .5], ln: [-.18, .38], lu: [-.08, .16], dn: [0, .16] },
    { fl: 1, r: [[.36, -.3, 0], [.5, -.2, -.5], [.14, .66, -.54]], l: [[-.16, .36, -.4], [-.3, .3, -.2], [-.36, .1, .1]], rd: [[.1, -.6, -.8], [0, .5, -1]], rp: [[0, 1, 0], [0, 1, .2]], ld: PALM, lp: PN, rc: [.6, .35], lc: [.4, .7], T: .78, at: [.11, .2], h: .42, tw: [-.6, .5], ln: [.36, -.08], lu: [-.04, .15], dn: [.2, 0] },
    two({ r: [[.3, -.3, -.2], [.6, .1, -.6], [.22, .74, -.52]], rd: [[.1, -.8, -.6], [-.1, .9, -.4]], rp: [[0, 0, -1], [0, .8, -.6]], rc: [.7, .3], T: 1.12, at: [.2, .32], h: .66, tw: [0, 0], ln: [.42, -.12], lu: [-.06, .16], dn: [.24, 0] }),
    two({ r: [[.3, .3, -.3], [.6, .3, -.3], [.3, -.28, -.24]], rd: [[0, 1, -.2], [.1, -.4, -1]], rp: [[-1, 0, 0], [0, -1, 0]], rc: [.7, .15], T: 1.15, at: [.24, .44], h: .95, tw: [0, 0], ln: [-.06, .3], lu: [0, .04], dn: [0, .22] }),
    two({ r: [[.28, -.28, -.24], [.8, .2, -.4], [.46, .66, -.3]], rd: [[.1, -.4, -1], [.3, .9, -.2]], rp: [[0, -1, 0], [0, .6, -.8]], rc: [.4, .4], T: 1.2, at: [.16, .46], h: .95, tw: [0, 0], ln: [.3, -.12], lu: [0, .04], dn: [.22, .06] })],
  ice: [ // 부채를 펴듯 길고 곧게 뻗는다
    { r: [[-.34, .5, -.26], [0, .56, -.78], [.42, .5, -.52]], l: [[-.14, .2, -.34], [-.3, .1, -.1], [-.42, -.04, .1]], rd: [[-.8, .5, -.2], [.4, .2, -1]], rp: [[0, 0, 1], [.3, -.8, -.4]], ld: PALM, lp: PN, rc: [.2, .03], lc: [.2, .2], T: .72, at: [.08, .19], h: .4, tw: [.6, -.4], ln: [.08, .04], lu: [-.04, .14], dn: [.04, .04] },
    { fl: 1, r: [[.2, .96, .02], [.3, .96, -.5], [.03, .5, -.7]], l: [[-.2, .3, -.3], [-.4, .2, 0], [-.5, .12, .2]], rd: [[-.2, 1, 0], [0, .2, -1]], rp: [[-.6, .6, 0], [-1, 0, 0]], ld: PALM, lp: PN, rc: [.15, .02], lc: [.2, .1], T: .72, at: [.08, .19], h: .4, tw: [-.6, .8], ln: [-.16, .18], lu: [-.05, .17], dn: [0, .05] },
    two({ r: [[-.14, .46, -.3], [.3, .8, -.5], [.24, .44, -.64]], rd: [[-.6, .8, 0], [.15, .7, -.7]], rp: [[-.3, 0, 1], FWD], rc: [.15, .04], T: 1.05, at: [.18, .3], h: .62, tw: [0, 0], ln: [.16, .14], lu: [-.1, .18], dn: [.06, .05] }),
    two({ r: [[.5, .1, -.1], [.6, .9, -.3], [.1, .56, -.4]], rd: [[.5, -.4, -.4], [-.2, 1, 0]], rp: [[0, -1, 0], [-1, 0, 0]], rc: [.1, .1], T: 1.15, at: [.2, .48], h: .95, tw: [0, 0], ln: [.1, -.04], lu: [0, .02], dn: [.06, 0] }),
    { r: [[.1, .5, -.36], [.4, .7, -.6], [.62, .56, -.36]], l: [[-.1, .5, -.36], [-.4, .3, -.3], [-.24, .22, -.3]], rd: [[-.3, 1, 0], [.7, .4, -.6]], rp: [[-1, 0, 0], [0, -.7, -.6]], ld: [[.3, 1, 0], [.4, .7, -.4]], lp: [[1, 0, 0], [.6, -.2, -.8]], rc: [.1, .03], lc: [.1, .1], T: 1.2, at: [.16, .4], h: .95, tw: [.4, -.4], ln: [.04, 0], lu: [0, .08], dn: [.04, .03] }],
  sand: [ // 팔을 크게 돌려 모래를 끌어왔다가 뿌린다
    { r: [[.62, .1, .2], [.7, .56, -.42], [-.12, .5, -.7]], l: [[-.2, .3, -.36], [-.4, .3, -.1], [-.52, .24, .16]], rd: [[.6, -.4, -.4], [-.5, .3, -1]], rp: [[0, .4, -1], [-.8, -.3, -.6]], ld: PALM, lp: PN, rc: [.2, .06], lc: [.2, .2], T: .74, at: [.09, .19], h: .4, tw: [-.85, .75], ln: [.14, .16], lu: [-.05, .16], dn: [.1, .06] },
    { fl: 1, r: [[.3, .96, .16], [.62, .7, -.4], [-.1, .16, -.6]], l: [[-.2, .3, -.36], [-.4, .3, -.1], [-.52, .3, .14]], rd: [[.2, 1, .1], [-.3, -.4, -1]], rp: [[0, .3, -1], [-.4, -1, 0]], ld: PALM, lp: PN, rc: [.2, .08], lc: [.2, .2], T: .74, at: [.09, .19], h: .4, tw: [-.7, .8], ln: [-.16, .32], lu: [-.05, .16], dn: [0, .14] },
    two({ r: [[.5, -.26, .06], [.66, .3, -.5], [.12, .56, -.64]], rd: [[.5, -.8, -.2], [-.1, .7, -.8]], rp: [[0, .4, -1], FWD], rc: [.3, .05], T: 1.08, at: [.19, .31], h: .64, tw: [0, 0], ln: [.36, .02], lu: [-.1, .2], dn: [.2, .05] }),
    { r: [[.3, .2, -.4], [.7, .5, -.2], [.34, .84, -.3]], l: [[-.3, .2, -.4], [-.6, .3, -.3], [-.44, -.04, -.12]], rd: [[.4, .6, -.6], [.1, 1, -.1]], rp: [[0, 1, 0], [-.3, .3, -1]], ld: [[-.4, .4, -.7], [-.2, -.3, -1]], lp: [[0, 1, 0], [0, -1, 0]], rc: [.2, .08], lc: [.2, .08], T: 1.2, at: [.2, .44], h: .95, tw: [-.3, .35], ln: [.16, 0], lu: [0, .06], dn: [.12, .08] },
    two({ r: [[.1, .3, -.4], [.4, .1, -.5], [.6, .34, -.3]], rd: [[-.3, .4, -.8], [.7, .1, -.7]], rp: [[0, -1, 0], [0, 1, 0]], rc: [.6, .06], T: 1.15, at: [.24, .46], h: .95, tw: [0, 0], ln: [.24, .06], lu: [0, .05], dn: [.16, .1] })]
};
for (const k in MOVES) { COMBOS[k] = POSE.push(...MOVES[k]) - 5; READY[k] = COMBOS[k] + 3; }
const VOLTUP = POSE.push({ r: [[.3, 0, -.2], [.6, .5, -.4], [.12, 1.1, -.12]], l: [[-.2, .2, -.36], [-.35, .2, -.2], [-.2, .3, -.36]], rd: [[.1, -.4, -.8], [0, 1, 0]], rp: [[-1, 0, 0], [0, 0, -1]], ld: PALM, lp: PN, rc: [.6, .05], lc: [.3, .1], T: 2.8, at: [.12, .5], h: 2.5, tw: [-.3, .2], ln: [.24, -.2], lu: [0, .06], dn: [.16, .02], fr: [.8, 0, 0, .95, 1], ff: [.1, 0, 0, .9, .95] }) - 1;
export const CHARGE = 27, RAISE = { fire: 28, water: 28, earth: 29, wind: 30, volt: VOLTUP, dark: 30, blood: 28, wood: 28, ice: 30, sand: 28 }, SEAL = {}; { const ix = {}; for (const k in SEALS) ix[k] = POSE.push(SEALS[k]) - 1; Object.assign(SEAL, { fire: ['two', 'lock', 'flame'], water: ['pray', 'lock', 'cup'], wind: ['two', 'pray', 'cross'], earth: ['lock', 'pray', 'fist'], volt: ['two', 'cross', 'pray'], dark: ['cross', 'fist', 'lock'], blood: ['cup', 'flame', 'pray'], wood: ['pray', 'fist', 'cup'], ice: ['lock', 'flame', 'pray'], sand: ['cup', 'lock', 'fist'] }); for (const k in SEAL) SEAL[k] = SEAL[k].map(n => ix[n]); }
const _q = new T.Quaternion(), _b = new T.Matrix4(), _e = new T.Euler(0, 0, 0, 'YXZ'), _e2 = new T.Euler(), _t = new T.Matrix4(), _r = new T.Matrix4(), _q2 = new T.Quaternion(), _q3 = new T.Quaternion(), _qa = new T.Quaternion(), _qb = new T.Quaternion(), _1 = V(1, 1, 1), _x = V(-1, 0, 0), _o = new T.Object3D();
/** O = P · (p를 중심으로 한 회전 R) */
function pivot(O, P, p, R) { const M = M4().makeTranslation(p.x, p.y, p.z).multiply(R).multiply(M4().makeTranslation(-p.x, -p.y, -p.z)); return O.multiplyMatrices(P, M); }
function turn(O, P, p, ax, a, ax2, a2) { _r.makeRotationAxis(ax, a); if (ax2) _r.premultiply(M4().makeRotationAxis(ax2, a2)); return pivot(O, P, p, _r); }
/** 두 뼈의 중간 회전. p는 앞 뼈를 따라간다 */
function mid(O, Pa, Pb, k, p) { _qa.setFromRotationMatrix(Pa).slerp(_qb.setFromRotationMatrix(Pb), k); const t = p.clone().applyMatrix4(Pa); O.compose(V(), _qa, _1); const r = p.clone().applyMatrix4(O); return O.setPosition(t.x - r.x, t.y - r.y, t.z - r.z); }
function bone(o, a, b, pole) { // 뼈의 -Y를 a에서 b로, 앞쪽을 pole로
  const y = V().subVectors(a, b).normalize(), z = V().copy(pole).negate(), x = V().crossVectors(y, z).normalize(); z.crossVectors(x, y); o.position.copy(a); o.quaternion.setFromRotationMatrix(_b.makeBasis(x, y, z));
}
function ik(a, t, l1, l2, pole) { // 두 마디 관절: 가운데 관절 위치. 닿지 않으면 t를 당긴다
  const d = V().subVectors(t, a); let l = d.length(); const mx = (l1 + l2) * .995; d.divideScalar(l || 1); if (l > mx) { l = mx; t.copy(a).addScaledVector(d, l); } l = Math.max(l, .12);
  const c = clamp((l1 * l1 + l * l - l2 * l2) / (2 * l1 * l), -1, 1), p = V().copy(pole).addScaledVector(d, -pole.dot(d)).normalize(); return V().copy(a).addScaledVector(d, l1 * c).addScaledVector(p, l1 * Math.sqrt(1 - c * c));
}

/** f: {pos, vel, yaw, pitch, air, hp, root}, floorY(x, z, y) */
export function pose(m, f, dt, floorY, onStep) {
  const A = m.A, d = m.d; m.position.copy(f.pos); if (!d) { m.rotation.set(0, f.yaw, 0); return; } const { L1, L2, ANK } = d;
  // 뒤돌려차기: 몸 전체를 돌린다. 도중에 끊기면 남은 각도를 풀어 준다
  const kc = A.cast, kt_ = (1 - kc[0]) * POSE[kc[1]].T, kk = POSE[kc[1]].kick && kc[0] > 0 && f.hp > 0 && kt_ < .72 ? track(SPIN, kt_) : null, sp0 = A.sp || 0, sp1 = kk ? kk[1] * Math.PI / 180 : wrap(sp0) * (1 - ease(dt, 14)); A.sp = Math.abs(sp1) < .002 ? 0 : sp1;
  if (A.sp || sp0) { const q = wrap(sp1 - sp0); if (A.feet) { A.hw += q; for (const F of A.feet) F.yaw += q; } f = { ...f, yaw: f.yaw + A.sp }; }
  const SD = STAND[m.k]; A.cb ??= A.combat > 0 ? 1 : .6; A.cb = lerp(A.cb, A.combat > 0 ? 1 : .6, ease(dt, 6)); const gd = A.cb;
  // 맞으면 윗몸이 젖혀졌다가 돌아온다
  A.hm = Math.max(A.hm || 1, f.hp); if (A.hp > f.hp && dt) { const q = clamp((A.hp - f.hp) / A.hm / .06, 0, 1.6); A.hitv.x += q * 7; A.hitv.r += (Math.random() < .5 ? -1 : 1) * q * 4; } if (dt || A.hp === undefined) A.hp = f.hp; A.hitv.x = clamp(A.hitv.x, -14, 14); spring(A.hit, A.hitv, 'x', 0, 13, .5, dt); spring(A.hit, A.hitv, 'r', 0, 13, .5, dt);
  if (f.root > 0 && f.hp > 0) dt *= .3; A.t += dt; A.bp += dt * lerp(1.7, 2.7, gd); m.position.copy(f.pos); m.rotation.set(0, f.yaw, 0);
  const cy = Math.cos(f.yaw), sy = Math.sin(f.yaw), loc = (x, z) => V(cy * x - sy * z, 0, sy * x + cy * z), wor = v => V(f.pos.x + cy * v.x + sy * v.z, v.y, f.pos.z - sy * v.x + cy * v.z);
  // 속도와 가속도: 몸이 가속하는 쪽으로 기운다
  const v = loc(f.vel.x, f.vel.z); if (dt) { const a = V().subVectors(v, A.pv).divideScalar(dt).clampLength(0, 45); A.pv.copy(v); for (const c of ['x', 'z']) spring(A.lean, A.lnv, c, a[c], 9.5, .55, dt); A.lv.lerp(v, ease(dt, 16)); } const sp = A.lv.length(), dead = f.hp <= 0;
  const moving = sp > .7 && !f.air && !dead && !kk; A.mv = lerp(A.mv, moving ? 1 : 0, ease(dt, moving ? 18 : 14)); A.run = lerp(A.run, clamp(sp / 6, 0, 1.1), ease(dt, 10)); A.air = lerp(A.air, f.air ? 1 : 0, ease(dt, f.air ? 12 : 20));
  // 착지하면 무릎으로 받아 낸다
  if (f.air) A.fv = f.vel.y; else if (A.wasAir) { A.bv -= clamp(-A.fv * .24, .4, 2.6); if (onStep) onStep(clamp(-A.fv / 9, .3, 1)); } A.wasAir = f.air; for (let i = 0, s = dt / 2; i < 2; i++) { A.bv += (-A.by * 190 - A.bv * 19) * s; A.by = clamp(A.by + A.bv * s, -.36, .08); }
  const [ck, ci, side] = A.cast, P = POSE[ci]; if (ck > 0) A.cast[0] = Math.max(0, ck - dt * (A.rate || 1) / P.T); const cq = 1 - ck, K = !!P.at, ct = cq * P.T, w = K ? (ck > 0 ? 1 - sm(clamp((ct - P.h) / (P.T - P.h), 0, 1)) : 0) : ck > 0 ? (cq < .12 ? sm(cq / .12) : cq < P.h ? 1 : 1 - sm((cq - P.h) / (1 - P.h))) : 0, ms = side ? -1 : 1, sw_ = (o, e) => clamp((ct - P.at[0] + o) / (P.at[1] - P.at[0]), 0, 1) ** e, uo = K && !P.fr && !P.kick ? Math.max(0, ct - P.at[1]) : 0, ov = .16 * Math.exp(-9 * uo) * Math.sin(16 * uo), sk = K ? sw_(0, 1.6) + ov : 0, sb = K ? sw_(.018, 1.35) + ov : 0, sh_ = K ? sw_(.045, 1.15) + ov : 0, sl = P.r2 ? sm(clamp((cq - .42) / .12, 0, 1)) : 1, ln = P.r2 ? lerp(-.25, P.ln, sl) : P.ln;
  const T1 = K ? [lerp(...P.tw, sb) * ms * w, lerp(...P.ln, sb) * w, lerp(...P.lu, sh_) * w, lerp(...P.dn, sh_) * w, lerp(...P.tw, sh_) * ms * w] : [w * P.tw * ms, w * ln, 0, 0, w * P.tw * ms]; // 비틀기, 숙이기, 딛기, 굽히기
  if (dt) A.fb = Math.min(1, (A.fb ?? 1) + dt / .09); const fb = A.frm ? sm(A.fb ?? 1) : 1; if (fb < 1) for (let i = 0; i < 5; i++) T1[i] = lerp(A.frm.T[i], T1[i], fb); const [TW, LN, LU, DN, TH] = T1, lu = LU * (1 - .6 * A.mv) * (1 - A.air);
  // 하체 방향: 앞으로 갈 땐 그쪽을 보고, 뒤로 갈 땐 등진 채 뒷걸음친다
  if (!A.feet) { A.feet = [1, -1].map(s => { const w = wor(V(s * lerp(.11, SD.w, gd), 0, s * lerp(.06, SD.z, gd))); w.y = floorY(w.x, w.z, f.pos.y + .3); return { w, yaw: f.yaw - (s > 0 ? .55 : -.08) * gd, t: 1, a: w.clone(), ay: f.yaw, lift: 0, pt: 0 }; }); A.hw = f.yaw; }
  if (moving) { const th = Math.atan2(-A.lv.x, -A.lv.z), bk = Math.abs(th) > (A.back ? 1.45 : 1.85); A.back = bk; const hy = (bk ? wrap(th - Math.PI) : th) * .68; A.hw += wrap(f.yaw + hy - A.hw) * ease(dt, 11); }
  else { const F = A.feet; let e = (wrap(F[0].yaw - f.yaw) + wrap(F[1].yaw - f.yaw)) / 2; A.hw += wrap(f.yaw + e * .85 - A.hw) * ease(dt, f.air ? 6 : 10); }
  for (const F of A.feet) if (Math.hypot(F.w.x - f.pos.x, F.w.z - f.pos.z) > 1.3) { const h = wor(V(F === A.feet[0] ? SD.w : -SD.w, 0, F === A.feet[0] ? SD.z : -SD.z)); h.y = floorY(h.x, h.z, f.pos.y + .3); F.w.copy(h); F.a.copy(h); F.yaw = F.ay = A.hw = f.yaw; F.t = 1; F.lift = 0; F.sw = false; } // 몸이 순간이동하면 발도 데려온다
  const hy = clamp(wrap(A.hw - f.yaw), -1.35, 1.35), chy = Math.cos(hy), shy = Math.sin(hy), hf = (x, z) => V(chy * x + shy * z, 0, -shy * x + chy * z);
  // 걸음: 발이 땅에 닿은 동안 몸이 지나간 만큼 정확히 뒤로 보낸다
  const fr = 1.15 + .09 * sp, duty = lerp(.62, .29, clamp((sp - 1) / 5.5, 0, 1)), S = Math.min(sp, 8) * duty / fr, ph0 = A.ph; if (moving) A.ph = (A.ph + fr * dt) % 1; const dir = A.lv.clone().normalize(), run = clamp(A.run, 0, 1), bob = Math.sin(A.t * SD.f * TAU), feet = [], bend = [];
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1, F = A.feet[i], p = (A.ph + i * .5) % 1; let u, h = 0, pt = 0;
    if (p < duty) { u = .5 - p / duty; const q = p / duty; pt = q < .2 ? .3 * (1 - q / .2) * run : -Math.max(0, (q - .55) / .45) * .85 * run; h = Math.max(0, -pt) * .11; if (moving && (ph0 + i * .5) % 1 > duty && onStep) onStep(.12 + run * .22); }
    else { const q = (p - duty) / (1 - duty); u = -.5 + sm(q); h = lerp(.09, .36, run) * Math.sin(Math.PI * Math.pow(q, .75)) * (1 - q * .35) + .09 * run * (1 - q) ** 3; pt = lerp(-.95, .3, sm(clamp(q * 1.15, 0, 1))) * run; }
    const c = hf(s * lerp(.1, .065, run), 0).addScaledVector(dir, u * S), gw = wor(c), gy = floorY(gw.x, gw.z, f.pos.y + .35); gw.y = Math.max(gy, f.pos.y - .3);
    // 멈춰 있을 때: 발은 땅에 박혀 있고, 몸이 많이 돌아가거나 벗어나면 한 발씩 옮긴다
    if (kk && !f.air) { // 왼발은 몸 아래 축이 되어 앞꿈치로 돌고, 오른발은 표를 따라간다
      F.t = 1; A.still = 0; if (i) { const c = wor(V(-.03, 0, .02)), e = ease(dt, 22) * (kt_ < .6 ? 1 : 0); c.y = floorY(c.x, c.z, f.pos.y + .3); F.w.lerp(c, e); const u = clamp(Math.min(kt_ / .12, (.68 - kt_) / .14), 0, 1); F.pt = -.42 * u; F.lift = .045 * u; }
      else { F.pt = -.5 * clamp(kt_ / .12, 0, 1) * (1 - kk[7]); F.lift = .05 * clamp(kt_ / .12, 0, 1) * (1 - kk[7]); if (kk[7] > .5) { F.w.copy(wor(V(.13, 0, .1))); F.w.y = floorY(F.w.x, F.w.z, f.pos.y + .3); } }
    } else if (!moving && !f.air) {
      // 왼발이 앞, 오른발이 뒤. 공격할 땐 앞발만 내딛고, 그 밖에는 발을 땅에 붙인 채 골반이 그 위에서 움직인다
      const hit = K && !P.kick && w > .3, home = wor(V(s * lerp(.11, SD.w, gd), 0, i ? -lerp(.06, SD.z, gd) - (hit ? Math.max(0, P.lu[1]) * .9 : 0) : lerp(.06, SD.z, gd))), hyw = f.yaw - s * lerp(.2, i ? .08 : .58, gd), on = A.feet[1 - i]; home.y = floorY(home.x, home.z, f.pos.y + .3); A.still += dt / 2;
      if (F.t >= 1 && on.t >= .9) { const far = Math.hypot(F.w.x - home.x, F.w.z - home.z), ty = Math.abs(wrap(hyw - F.yaw)); if (far > (hit && i ? .08 : .24) || ty > .8 || (!hit && A.still > .5 && far + ty * .25 > .1)) { F.t = 0; F.a.copy(F.w); F.ay = F.yaw; F.T = hit ? .15 : .24 + Math.min(.12, far * .3); F.H = .025 + Math.min(.075, far * .22 + ty * .04); A.still = 0; } }
      const hu = i ? 0 : SD.u * gd * (.2 + bob * .1) + (hit ? .3 * sk : 0); // 뒷발은 뒤꿈치를 살짝 띄우고, 공격할 땐 땅을 민다
      if (F.t < 1) { F.t = Math.min(1, F.t + dt / F.T); const k = 1 - (1 - sm(F.t)) ** 1.35; F.w.lerpVectors(F.a, home, k); F.yaw = F.ay + wrap(hyw - F.ay) * k; F.lift = Math.sin(Math.PI * F.t ** .85) * F.H + hu * .11 * F.t; F.pt = lerp(F.pt, F.t < .45 ? -.4 : F.t < .9 ? .16 : 0, ease(dt, 22)); } else { F.pt = lerp(F.pt, -hu, ease(dt, 20)); F.lift = lerp(F.lift, Math.max(0, -F.pt) * .11, ease(dt, 26)); }
    } else if (moving) { // 디딘 발은 땅에 고정, 뜬 발만 다음 디딜 곳으로 옮긴다
      const k = clamp(A.mv * 1.25 - .15, 0, 1); if (p < duty) { F.sw = false; const over = Math.hypot(F.w.x - gw.x, F.w.z - gw.z) - .24; if (over > 0) F.w.lerp(gw, Math.min(1, over * 3 * ease(dt, 30))); F.w.y = Math.max(floorY(F.w.x, F.w.z, f.pos.y + .35), f.pos.y - .3); }
      else { const q = (p - duty) / (1 - duty); if (!F.sw) { F.sw = true; F.a.copy(F.w); F.q0 = q; } const e = sm(clamp((q - F.q0) / Math.max(.05, 1 - F.q0), 0, 1)), n = wor(hf(s * lerp(.1, .065, run), 0).addScaledVector(dir, S * .5)); n.y = Math.max(floorY(n.x, n.z, f.pos.y + .35), f.pos.y - .3); F.w.lerpVectors(F.a, n, e); }
      F.lift = lerp(F.lift, h, k); F.pt = lerp(F.pt, pt, k); F.yaw += wrap(A.hw - F.yaw) * ease(dt, 14); F.t = 1; A.still = 0; }
    const g = loc(F.w.x - f.pos.x, F.w.z - f.pos.z); g.y = F.w.y - f.pos.y + F.lift + ANK;
    if (A.air > .01) { // 공중: 올라갈 때 무릎을 당기고 떨어질 때 다리를 뻗는다
      const r = clamp(f.vel.y / 7, -1, 1), q = r > 0 ? r : 0, a = hf(s * .1, i ? .2 + q * .12 : -.26 - q * .05); a.y = (i ? .24 + q * .1 : .3 + q * .16) + r * .04 - (r < 0 ? -r * .2 : 0); g.lerp(a, A.air); F.yaw += wrap(A.hw - F.yaw) * A.air * ease(dt, 10); F.pt = lerp(F.pt, -.55, A.air * ease(dt, 12)); if (f.air) { F.w.copy(wor(g)); F.w.y = f.pos.y; F.lift = 0; F.sw = false; }
    }
    let pt_ = F.pt;
    if (kk && !i && kt_ > .1) g.lerp(V(kk[4], kk[5] + ANK, kk[6]), kt_ < .2 ? sm((kt_ - .1) / .1) : 1);
    feet.push(g); bend.push(pt_);
  }
  // 골반: 한 걸음에 두 번 오르내리고, 딛는 발 쪽으로 실린다
  const w2 = (A.ph - duty / 2) * TAU, on = A.mv, br = Math.sin(A.bp), idle = (1 - on) * (1 - A.air) * (dead || kk ? 0 : 1), ws = (Math.sin(A.t * 1.19) * .6 + Math.sin(A.t * 2.03 + 1.3) * .4) * idle * (1 - .8 * w), fall = dead ? sm(clamp(f.fall ?? 1, 0, 1)) : 0, cr = (SD.d + SD.b * (1 - bob) * idle) * gd; A.combat = Math.max(0, A.combat - dt);
  const pel = m.pel; pel.position.set(Math.cos(w2) * .022 * on * (1 - run * .5), d.tot * lerp(.99, .945, on) + .03 - .045 * run * on - cr - Math.cos(w2 * 2) * lerp(.014, .042, run) * on + A.by + br * .004 - A.hit.x * .05 - fall * (d.tot - .2), 0); { const s = hf(pel.position.x, 0); 
    // 체중: 두 발 사이에서 앞뒤로 천천히 옮기고, 발을 뗄 땐 딛고 있는 발 위로 간다
    const [a, b] = A.feet.map(F => loc(F.w.x - f.pos.x, F.w.z - f.pos.z)), ax = V().subVectors(b, a), al = ax.length() || 1, up = i => A.feet[i].t < 1 ? Math.sin(Math.PI * A.feet[i].t) : 0, k = clamp(.5 + ws * SD.s / al + (up(0) - up(1)) * .3, .12, .88), c = a.addScaledVector(ax, k).clampLength(0, .3);
    for (const q of ['x', 'z']) spring(A.px, A.pxv, q, c[q] * idle, w > .3 ? 20 : 9, 1, dt);
    pel.position.x = s.x + A.px.x; pel.position.z = s.z + A.px.z - lu * .5 + A.hit.x * .06; pel.position.y -= (DN + Math.max(0, lu) * .12) * (1 - A.air);
    if (idle > .3) for (let i = 0; i < 2; i++) { const t = feet[i], x = pel.position.x + (i ? -.09 : .09) * chy - t.x, z = pel.position.z + (i ? .09 : -.09) * shy - t.z, l = (L1 + L2) * .985, top = t.y + Math.sqrt(Math.max(.1, l * l - x * x - z * z)) + .03; if (pel.position.y > top) pel.position.y = lerp(pel.position.y, top, clamp((idle - .3) * 2, 0, 1)); } } // 다리가 닿는 높이까지만 선다
  const ax = clamp(A.lean.x * .0085, -.24, .24) + clamp(A.lv.x * .012, -.09, .09), az = clamp(A.lean.z * .0085, -.28, .28) + clamp(A.lv.z * .024, -.17, .1), tw = Math.sin(w2 + .5) * .13 * on, h2 = V(ax, 0, az), hl = V(chy * h2.x - shy * h2.z, 0, shy * h2.x + chy * h2.z);
  pel.rotation.set(hl.z * .75 - fall * 1.35 - LN * .25, hy + tw + TH * .45 + ws * .05, -hl.x * .75 + Math.cos(w2) * .045 * on - ws * .05 + (kk ? kk[2] * .55 : 0));
  m.updateMatrix(); pel.updateMatrix(); _e.set(f.pitch * .5 + az * 1.25 + br * .008 - fall * 1.1 - LN - (.04 + SD.h) * gd + A.hit.x * .5, -tw * 1.3 + TW - (.16 - ws * .05) * gd * (1 - w), -ax * 1.1 + ws * .035 + A.hit.r * .12 + (kk ? kk[2] : 0), 'YXZ'); m.chest.quaternion.copy(pel.quaternion).invert().multiply(_q.setFromEuler(_e)); if (dead) m.chest.rotation.set(-.2 * fall, 0, .1 * fall);
  m.head.rotation.set(clamp(f.pitch * .42 - az * .9 + LN * .8 + SD.h * gd * .8 + br * .006 - A.hit.x * .6, -.6, .6) - (dead ? .4 : 0), -(_e.y) * .85 + (kk ? kk[3] : 0), ax * .6 - ws * .03 - A.hit.r * .1 - (kk ? kk[2] * .5 : 0), 'YXZ'); m.chest.updateMatrix(); m.head.updateMatrix();
  const Mc = M4().multiplyMatrices(pel.matrix, m.chest.matrix), C = v => v.applyMatrix4(Mc), qc = _q.setFromRotationMatrix(Mc).clone(), J = d.J, B = m.B, toRest = (M, p) => M.multiply(_t.makeTranslation(-p.x, -p.y, -p.z));
  toRest(B.pel.copy(pel.matrix), d.pel); toRest(B.chest.copy(Mc), d.cp); toRest(B.head.multiplyMatrices(Mc, m.head.matrix), d.hd); mid(B.sp, B.pel, B.chest, .5, d.cp); mid(B.neck, B.chest, B.head, .45, J.neck);
  // 다리: 엉덩이, 무릎, 발목, 발끝
  const fwd = hf(0, -1); m.kn ||= [];
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1, up_ = kk && !i ? kk[7] * .35 : 0, a = J.hip[i].clone().applyMatrix4(B.pel), t = feet[i]; if (dead) t.y = Math.max(ANK * .8, t.y * (1 - fall * .4)); const kn = ik(a, t, L1, L2, V().copy(fwd).lerp(V(-Math.sin(A.feet[i].yaw - f.yaw), 0, -Math.cos(A.feet[i].yaw - f.yaw)), idle * .7).addScaledVector(hf(s, 0), .12).add(V(0, up_, 0))), fw = up_ ? V(0, up_, 0).add(fwd) : fwd;
    bone(_o, a, kn, fw); _o.updateMatrix(); B['th' + i].multiplyMatrices(_o.matrix, d.iL[i][0]); bone(_o, kn, t, fw); _o.updateMatrix(); if (up_) _q2.copy(_o.quaternion); B['sh' + i].multiplyMatrices(_o.matrix, d.iL[i][1]);
    _o.position.copy(t); _o.rotation.set(bend[i], wrap(A.feet[i].yaw - f.yaw), 0, 'YXZ'); if (up_) _o.quaternion.slerp(_q2, kk[7]); _o.updateMatrix(); toRest(B['ft' + i].copy(_o.matrix).multiply(_t.makeRotationY(-d.splay[i] * .75)), J.an[i]); turn(B['to' + i], B['ft' + i], J.toe[i], _x, clamp(-bend[i] * .75, -.1, .7)); m.kn[i] = kn;
  }
  // 팔: 걸을 땐 다리와 반대로 흔들고, 싸울 땐 두 손을 들어 겨눈다
  const sw = Math.cos(w2) * on * run, g = gd * (1 - .5 * run * on), hang = V(.27, -.13 + br * .004, -.04), sway = Math.sin(A.t * 2.3) * .012;
  const R = { p: hang.clone().add(V(-run * on * .05, run * on * .2 + Math.max(0, sw) * .1, -run * on * .1 + sw * .3)), d: V(-.05, -1 + run * on * .8, -.25 - run * on * .7), n: V(-1, 0, .25), c: lerp(.32, .72, run * on) }, L = { p: V(-hang.x + run * on * .05, hang.y + run * on * .2 + Math.max(0, -sw) * .1, hang.z - run * on * .1 - sw * .3), d: V(.05, R.d.y, R.d.z), n: V(1, 0, .25), c: R.c };
  const mixH = (h, p, dr, n, c, k) => { h.p.lerp(V(...p), k); h.d.lerp(V(...dr).normalize(), k); h.n.lerp(V(...n).normalize(), k); h.c = lerp(h.c, c, k); };
  const bh = bob * SD.b * .7; mixH(R, [SD.r[0], SD.r[1] + sway - bh, SD.r[2] + sw * .06 + ws * .02], [-.15, .75, -.65], [-.35, -.1, -1], SD.c[0], g); mixH(L, [SD.l[0], SD.l[1] - sway - bh, SD.l[2] - sw * .06 - ws * .025], [.2, .85, -.5], [.3, -.05, -1], SD.c[1], g);
  if (A.air > .01) { mixH(L, [-.44, .26, -.1], [-.7, -.2, -.6], [0, -1, 0], .25, A.air * .7); mixH(R, [.42, .2, -.18], [.7, -.2, -.6], [0, -1, 0], .25, A.air * .6); }
  if (dead) { mixH(R, [.42, .1, -.3], [.3, -.2, -1], [0, -1, 0], .3, fall); mixH(L, [-.4, .2, -.3], [-.3, -.2, -1], [0, -1, 0], .3, fall); }
  else if (w && K) {
    const bz = a => { const u = 1 - sk; return a[0].map((q, i) => u * u * q + 2 * u * sk * a[1][i] + sk * sk * a[2][i]); }, l2 = a => a[0].map((q, i) => lerp(q, a[1][i], sk)), F = a => side ? [-a[0], a[1], a[2]] : a, k = Math.min(1, w); // 손은 둥글게 휘두른다
    mixH(side ? L : R, F(bz(P.r)), F(l2(P.rd)), F(l2(P.rp)), lerp(...P.rc, sk), k); mixH(side ? R : L, F(bz(P.l)), F(l2(P.ld)), F(l2(P.lp)), lerp(...P.lc, sk), k); if (P.fr) { (side ? L : R).f = P.fr; (side ? R : L).f = P.ff; }
  } else if (w) { const p = P.r2 ? P.r.map((q, i) => lerp(q, P.r2[i], sl)) : P.r, q = P.l2 ? P.l.map((q, i) => lerp(q, P.l2[i], sl)) : P.l, fl = a => [-a[0], a[1], a[2]], rd = P.r2 ? [0, 1 - sl * 1.1, -sl] : P.rd, rp = P.r2 ? [0, .3 - sl * 1.2, -1 + sl * .8] : P.rp, ld = P.r2 ? rd : P.ld, lp = P.r2 ? rp : P.lp; if (side) { mixH(R, fl(q), fl(ld), fl(lp), P.lc, w); mixH(L, fl(p), fl(rd), fl(rp), P.rc, w); } else { mixH(R, p, rd, rp, P.rc, w); mixH(L, q, ld, lp, P.lc, w); } }
  if (fb < 1 && !dead) [R, L].forEach((h, i) => { const q = A.frm.H[i], k = 1 - fb; h.p.lerp(q.p, k); h.d.normalize().lerp(q.d, k); h.n.normalize().lerp(q.n, k); h.c = lerp(h.c, q.c, k); });
  // 손은 용수철로 뒤따라와서 몸보다 늦게 멈춘다. 두 손을 맞대는 수인은 그대로 둔다
  [R, L].forEach((h, i) => { const x = A.hs[i], v = A.hv[i]; if (m.first !== false || h.f || dead) { x.copy(h.p); v.set(0, 0, 0); return; } h.p.x -= A.lean.x * .0022 * (1 - w); h.p.z -= A.lean.z * .0022 * (1 - w); for (const c of ['x', 'y', 'z']) spring(x, v, c, h.p[c], lerp(20, 70, w), lerp(.7, 1, w), dt); h.p.copy(x); h.c = clamp(h.c, 0, 1); });
  A.out = { T: T1.slice(), H: [R, L].map(h => ({ p: h.p.clone(), d: h.d.clone().normalize(), n: h.n.clone().normalize(), c: h.c })) };
  [R, L].forEach((h, i) => {
    const s = i ? -1 : 1, sc = (d.A1 + d.A2) / .58, sh0 = J.sh[i], up = clamp((h.p.y - .3) * .7, -.06, .4), ft = clamp((-h.p.z - .3) * .7, -.15, .28), cl = B['cl' + i]; // 어깨뼈가 팔을 따라 들리고 앞으로 나간다
    _r.makeRotationFromEuler(_e2.set(0, s * ft, s * up)); pivot(cl, B.chest, J.clav[i], _r);
    const a = sh0.clone().applyMatrix4(cl), t = C(V(sh0.x - d.cp.x + (h.p.x - s * .185) * sc, sh0.y - d.cp.y + (h.p.y - .385) * sc, sh0.z - d.cp.z + h.p.z * sc)), po = V(s * lerp(.35, .7, clamp(h.p.y * 1.6, 0, 1)), -.8, .55).applyQuaternion(qc), el = ik(a, t, d.A1, d.A2, po), X = V().crossVectors(V().subVectors(a, t).normalize(), po).normalize();
    B['ua' + i].multiplyMatrices(hinge(a, el, X), d.iA[i][0]); const Fa = B['fa' + i].multiplyMatrices(hinge(el, t, X), d.iA[i][1]), qf = _q.setFromRotationMatrix(Fa).clone(), fd = V().subVectors(t, el).normalize();
    const H = d.H[i], want = _q2.setFromRotationMatrix(palm(h.d.normalize().applyQuaternion(qc).addScaledVector(fd, .55).normalize(), h.n.normalize().applyQuaternion(qc))).multiply(H.q); if (m.first !== false) m.hq[i].copy(want); else m.hq[i].slerp(want, dt ? ease(dt, K && w ? 34 : 20) : 0);
    const D = B['hn' + i].compose(V(), m.hq[i], _1), wp = J.wr[i].clone().applyMatrix4(D); D.setPosition(t.x - wp.x, t.y - wp.y, t.z - wp.z);
    // 아래팔은 손목이 비틀린 만큼 반쯤 따라 돈다
    const rel = qf.clone().invert().multiply(m.hq[i]), ax = V().subVectors(J.wr[i], J.el[i]).normalize(), k = rel.x * ax.x + rel.y * ax.y + rel.z * ax.z, tw_ = 2 * Math.atan2(k, rel.w), hf_ = q => _q3.setFromAxisAngle(ax, wrap(tw_) * q); pivot(B['fb' + i], Fa, J.wr[i], _r.makeRotationFromQuaternion(hf_(.62))); pivot(Fa, Fa.clone(), J.wr[i], _r.makeRotationFromQuaternion(hf_(.22)));
    for (let q = 0; q < 5; q++) { const tg = h.f ? h.f[q] : clamp(h.c + (q === 1 ? -.1 : q === 4 ? .08 : 0) + Math.sin(A.t * 1.3 + q * 1.1 + i) * .035, 0, 1), c = m.fc[i][q] = lerp(m.fc[i][q], tg, ease(dt || .016, h.f ? 30 : 16)); let M = D; for (let j = 1; j < 4; j++) { const n = 'f' + (q + 1) + j; turn(B[n + i], M, J[n][i], q ? H.ax : H.th, q ? c * [1.25, 1.55, 1.05][j - 1] - .12 : c * [.45, .55, .75][j - 1], q && j === 1 ? H.pn : null, (q - 2.4) * -.1 * (1 - c) * s); M = B[n + i]; } }
    m.hand[i].copy(H.c).applyMatrix4(D).applyMatrix4(m.matrix);
  }); m.first = false;
  const O = m.sk.boneMatrices; m.D.forEach((q, i) => q.toArray(O, i * 16)); m.sk.boneTexture.needsUpdate = true; m.cage.visible = f.root > 0 && !dead; if (m.cage.visible) m.cage.rotation.y += .05; m.stone.visible = f.armor > 0 && !dead;
  if (m.stone.visible) m.stone.children.forEach((o, i) => { const a = o.userData.a + A.t * 1.6; o.position.set(Math.sin(a) * .62, .95 + Math.sin(i * 2.4 + A.t) * .45, Math.cos(a) * .62); o.rotation.set(A.t + i, A.t * .7, 0); });
  // 허리천과 목도리: 다리와 등에 닿으면 밀려난다
  if (dt || m.cl[0]?.fresh) {
    m.updateMatrixWorld(true); const back = V(sy, 0, cy), wind = V(1.3, 0, .5).addScaledVector(V(f.vel.x, 0, f.vel.z), -1.5), c0 = pel.getWorldPosition(V()), c1 = m.chest.localToWorld(V(0, .4, 0));
    const solve = (p, i, u) => { const y = p[i + 1], k = clamp((y - c0.y) / (c1.y - c0.y), 0, 1), x = p[i] - lerp(c0.x, c1.x, k), z = p[i + 2] - lerp(c0.z, c1.z, k), bk = x * back.x + z * back.z, sd = x * back.z - z * back.x, hip = y < c0.y + .1, wd = hip ? .24 : .23; if (y > c1.y + .06) p[i + 1] = c1.y + .06; let need = dead ? -9 : -.03; if (Math.abs(sd) < wd) need = (hip ? .15 : .16) * Math.sqrt(1 - (sd / wd) ** 2) + .012;
      if (y < c0.y) for (let l = 0; l < 2; l++) { const h0 = J.hip[l], K = m.kn[l], t = feet[l], ly = y - f.pos.y, up_ = ly > K.y, a = up_ ? pel.position : K, b = up_ ? K : t, q = clamp((a.y - ly) / Math.max(.08, a.y - b.y), 0, 1), cx = lerp(up_ ? h0.x : a.x, b.x, q), cz = lerp(a.z, b.z, q), e = Math.abs(sd - cx); if (e < .12) need = Math.max(need, cz + .1 * Math.sqrt(1 - (e / .12) ** 2) + .012); }
      if (bk < need) { p[i] += back.x * (need - bk); p[i + 2] += back.z * (need - bk); } const gy = f.pos.y + .03; if (p[i + 1] < gy) p[i + 1] = gy; };
    const Wn = M4(); for (const c of m.cl) { Wn.multiplyMatrices(m.matrixWorld, c.bone === 'pel' ? pel.matrix : Mc); c.pin.forEach((p, i) => p.copy(c.at[i]).applyMatrix4(Wn)); c.step(dt || .016, back, c.bone === 'pel' ? wind : wind.clone().multiplyScalar(1.7).addScaledVector(back, 3), A.t, solve); }
  }
  const inv = _b.copy(m.matrixWorld).invert().clone(); for (const c of m.cl) c.draw(inv);
}
