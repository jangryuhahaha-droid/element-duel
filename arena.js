// 결투장 꾸밈: 담쟁이, 틈새 풀, 떠다니는 먼지, 날리는 잎, 멀리 도는 새. 모두 한 번만 만들고 움직임은 셰이더가 맡는다
import * as T from 'three';
import { fieldY } from './world.js';
const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
/** 늘 같은 자리에 돋게 하는 난수 */
const seeded = s => (a = 1, b) => { s = (s * 16807) % 2147483647; const r = s / 2147483647; return b === undefined ? r * a : a + r * (b - a); };

/** 잎 한 장. 다섯 갈래로 갈라지고 가운데가 접혀 있다 */
function leafG() {
  const o = [[0, 0], [.34, .1], [.5, .42], [.24, .55], [0, 1], [-.24, .55], [-.5, .42], [-.34, .1]], p = [], ix = [];
  o.forEach(([x, y]) => p.push(x, y, Math.abs(x) * .38 - y * y * .22)); p.push(0, .42, -.02); for (let i = 0; i < 8; i++) ix.push(8, i, (i + 1) % 8);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** 풀 한 포기: 휘어진 잎 일곱 가닥 */
function tuftG(R) {
  const p = [], ix = []; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + R(.6), l = R(.35, .8), h = R(.6, 1), w = .035, c = Math.cos(a), s = Math.sin(a), n = p.length / 3; for (const [t, k] of [[0, 1], [.5, .75], [1, 0]]) { const r = .06 + l * t * t * .7; for (const e of k ? [-1, 1] : [0]) p.push(c * r - s * w * k * e, h * t * (1 - .18 * t), s * r + c * w * k * e); } ix.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * .4, 1, n.getZ(i) * .4); g.normalizeNormals(); return g;
}
const GREEN = ['#3c4a28', '#4c572d', '#313f26', '#5c5c33', '#455229', '#6a5d36'].map(c => new T.Color(c));

const clampN = (v, m) => Math.max(-m, Math.min(m, v));
/** 잎이나 풀을 모아 두었다가 한 번에 그리는 묶음 */
class Bunch {
  constructor() { this.m = []; this.c = []; this._ = new T.Object3D(); this.k = new T.Color(); }
  /** p 자리에 n 쪽을 보고 붙는다 */
  leaf(R, p, n, s) { const o = this._; o.position.copy(p); o.lookAt(p.x + n.x + R(-.45, .45), p.y + n.y + R(-.1, .7), p.z + n.z + R(-.45, .45)); o.rotateZ(Math.PI + R(-.9, .9)); o.scale.setScalar(s); this.add(R); }
  tuft(R, p, s) { const o = this._; o.position.copy(p); o.rotation.set(R(-.12, .12), R(TAU), R(-.12, .12)); o.scale.set(s, s * R(.7, 1.3), s); this.add(R); }
  add(R) { this._.updateMatrix(); this.m.push(this._.matrix.clone()); this.c.push(this.k.copy(GREEN[R(GREEN.length) | 0]).multiplyScalar(R(.6, 1.25)).clone()); }
  mesh(g, mat, scene, shadow) { const m = new T.InstancedMesh(g, mat, this.m.length); this.m.forEach((q, i) => { m.setMatrixAt(i, q); m.setColorAt(i, this.c[i]); }); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; }
}
/** 기둥을 감고 오르는 줄기 */
export function climb(B, R, x, z, r, y0, y1, n, s = .2) {
  for (let i = 0; i < n; i++) { let a = R(TAU), y = y0, da = R(-.05, .05); const top = y0 + (y1 - y0) * R(.35, 1); while (y < top) { y += R(.03, .075); da = da * .94 + R(-.03, .03); a += da; const k = (y - y0) / (y1 - y0), w = .12 + .3 * (1 - k); const e = a + R(-w, w) / r, N = V(Math.sin(e), 0, Math.cos(e)); B.leaf(R, V(x + N.x * (r + R(.02, .09)), y, z + N.z * (r + R(.02, .09))), N, s * R(.6, 1.25)); } }
}
/** 가장자리에서 늘어지는 줄기. 점 a 에서 b 사이, N 쪽을 본다 */
export function hang(B, R, a, b, N, n, len, s = .2) {
  const p = V(); for (let i = 0; i < n; i++) { p.lerpVectors(a, b, R()); const l = len * R() ** 1.6 + .2; let ox = 0; for (let y = 0; y < l; y += R(.05, .1)) { ox += R(-.03, .03); const t = V(b.x - a.x, 0, b.z - a.z).normalize(); B.leaf(R, V(p.x + t.x * ox + N.x * R(.02, .1), p.y - y, p.z + t.z * ox + N.z * R(.02, .1)), N, s * R(.55, 1.2) * (1 - .4 * y / l)); } }
}

/** ctx: gfx.js 가 쥐고 있는 장면과 재질 도구 */
export function dress({ world, under, scene, pbr, time, SUN, NOISE, cols, ring, lintels, low }) {
  const R = seeded(4242), ivy = new Bunch(), gr = new Bunch(), few = low ? .45 : 1;
  ring.forEach(({ x, z, h }, i) => { if (i % 5 !== 3) climb(ivy, R, x, z, .86, 1.1, 1.2 + h * [.95, .6, .8, .5, .7][i % 5], Math.round([7, 3, 5, 2, 4][i % 5] * few), .21); });
  for (const { x, z, a, w } of lintels) for (const s of [-1, 1]) { const N = V(Math.sin(a) * s, 0, Math.cos(a) * s), t = V(Math.cos(a), 0, -Math.sin(a)), c = V(x + N.x * .86, 11.6, z + N.z * .86); hang(ivy, R, c.clone().addScaledVector(t, -w / 2), c.clone().addScaledVector(t, w / 2), N, Math.round(26 * few), 3.4, .22); }
  for (let i = 0; i < 26; i++) { const a = R(TAU), w = R(.03, .1), p = q => V(Math.sin(q) * 23.5, R(1, 1.25), Math.cos(q) * 23.5); hang(ivy, R, p(a - w), p(a + w), V(-Math.sin(a), 0, -Math.cos(a)), Math.round(22 * few), 1.1, .18); }
  // 풀: 난간 밑, 기둥 둘레, 돌 틈
  const T1 = (x, z, s) => gr.tuft(R, V(x, -.02, z), s);
  for (let i = 0; i < 1100 * few; i++) { const a = R(TAU), k = Math.sin(a * 5 + 1) * .5 + .5, r = 23.35 - R() ** 2 * (1 + 2.2 * k); if (R() < .35 + .65 * k) T1(Math.sin(a) * r, Math.cos(a) * r, R(.2, .5)); }
  for (const c of cols) { const n = (c.box ? 20 : 26) * few; for (let i = 0; i < n; i++) { const a = R(TAU), r = (c.box ? Math.max(c.hx, c.hz) * 1.15 : c.r * (c.r > 3 ? 1.01 : 1.22)) + R() ** 2 * .4; if (Math.sin(a * 3 + c.x) > -.3) T1(c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, R(.12, .3)); } }
  for (let i = 0; i < 420 * few; i++) { const row = 3 + (R(11) | 0), a = R(TAU), r = row * 1.55 + R(-.05, .05); T1(Math.cos(a) * r, Math.sin(a) * r, R(.09, .22)); }
  /* 벽에 늘어진 큰 담쟁이와 벽 밑 덤불, 풀밭의 풀과 흰 꽃 */
  const big = new Bunch(), wild = new Bunch(), WH = new T.Color('#cfc8b4');
  for (const w of world.tops) { const N = V(-Math.sin(w.a), 0, -Math.cos(w.a)), t = V(Math.cos(w.a), 0, -Math.sin(w.a)), o = V(Math.sin(w.a) * w.r, 0, Math.cos(w.a) * w.r), thick = R(); if (w.torn && R() < .4) continue; const n = Math.round((thick < .35 ? 3 : thick < .72 ? 10 : 20) * few), c = R(-.4, .4); for (let i = 0; i < n; i++) { const x = clampN((c + R(-.5, .5) * R(.3, 1)) * w.w, w.w * .48), l = w.h * (.08 + .55 * R() ** 1.8) * (.5 + thick * .7), p = o.clone().addScaledVector(t, x); let ox = 0; const y0 = w.h - (w.torn ? w.torn * .8 : .2); for (let y = 0; y < l; y += R(.35, .7)) { ox += R(-.16, .16); big.leaf(R, V(p.x + t.x * ox + N.x * R(.1, .5), y0 - y, p.z + t.z * ox + N.z * R(.1, .5)), N, R(.7, 1.45) * (1 - .45 * y / l)); } }
    for (let i = 0; i < 16 * few; i++) { const x = R(-.5, .5) * w.w, h = R() ** 2 * 7, p = o.clone().addScaledVector(t, x).addScaledVector(N, R(.2, 1.6) * (1 - h / 8)); big.leaf(R, V(p.x, fieldY(p.x, p.z) + h + .3, p.z), N, R(.7, 1.5)); } }
  for (let i = 0; i < 2600 * few; i++) { const a = R(TAU), r = 25.4 + 24 * R() ** 1.5, x = Math.sin(a) * r, z = Math.cos(a) * r; if (Math.sin(x * .31) + Math.cos(z * .27 + x * .1) < -.5) continue; const s = R(.35, .85); wild.tuft(R, V(x, fieldY(x, z) - .04, z), s); if (R() < .16) for (let j = 0; j < 3; j++) { ivy.leaf(R, V(x + R(-.3, .3), fieldY(x, z) + s * R(.5, .95), z + R(-.3, .3)), V(R(-.4, .4), 1, R(-.4, .4)), R(.07, .12)); ivy.c[ivy.c.length - 1] = WH; } }
  const leafM = pbr('#ffffff', { two: 1, sway: 1, rough: .62, sss: '#9fae3c', sk: .42 }), grassM = pbr('#ffffff', { two: 1, sway: 1, rough: .8, sss: '#a6a044', sk: .35 });
  const out = { ivy: ivy.mesh(leafG(), leafM, scene, true), grass: gr.mesh(tuftG(R), grassM, scene, false), big: big.mesh(leafG(), leafM, scene, false), wild: wild.mesh(tuftG(R), grassM, under, false), leafM, leaves: ivy.m.length + big.m.length, tufts: gr.m.length };

  /* 햇살 속 먼지 */
  { const n = low ? 260 : 700, p = new Float32Array(n * 3), k = new Float32Array(n * 2), g = new T.BufferGeometry(); for (let i = 0; i < n; i++) { p.set([R(48), R(11), R(48)], i * 3); k.set([R(), R(TAU)], i * 2); } g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('k', new T.BufferAttribute(k, 2));
    const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { time, S: { value: SUN }, h: { value: innerHeight } }, vertexShader: `attribute vec2 k;uniform float time,h;uniform vec3 S;varying float a;void main(){vec3 p=position;p.x+=time*(.22+.25*k.x)+sin(time*.5+k.y)*.7;p.z+=time*.12+cos(time*.4+k.y*2.)*.7;p.y+=sin(time*.33+k.y*3.)*.9-time*.05*k.x;p=vec3(mod(p.x,48.)-24.,mod(p.y,11.)+.15,mod(p.z,48.)-24.);vec4 v=viewMatrix*vec4(p,1.);float ph=max(dot(normalize(p-cameraPosition),S),0.);a=(.12+.9*pow(ph,3.))*(.35+.65*sin(time*(.6+k.x)+k.y)*sin(time*.37+k.y*5.))*smoothstep(.6,2.5,-v.z)*smoothstep(30.,14.,-v.z);gl_Position=projectionMatrix*v;gl_PointSize=clamp((.018+.03*k.x*k.x)*h/max(.3,-v.z),1.2,7.);}`, fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.6,1.25,.8)*max(a,0.)*smoothstep(.5,.05,d),1.);}' })); m.frustumCulled = false; m.renderOrder = 6; scene.add(m); out.motes = m; }
  /* 바람에 굴러 떨어지는 잎 */
  { const n = low ? 24 : 64, m = new T.InstancedMesh(leafG(), new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { time, S: { value: SUN } }, vertexShader: `uniform float time;varying vec3 n,c;varying float d;void main(){vec4 k=instanceMatrix[3];float t=time*(.55+.5*k.w)+k.y;vec3 b=k.xyz;float L=9.+4.*fract(k.x*7.3),u=mod(time*(.5+.35*fract(k.z*3.7))+k.y*3.,L);vec3 o=vec3(mod(b.x+time*.9+sin(t*1.3)*1.2,46.)-23.,L-u-.4,mod(b.z+time*.5+cos(t*1.1)*1.2,46.)-23.);o.y=max(o.y,.03);float f=step(.05,o.y),x=t*2.6*f+b.x,y=t*1.7*f+b.z;mat3 A=mat3(cos(y),0.,sin(y),0.,1.,0.,-sin(y),0.,cos(y))*mat3(1.,0.,0.,0.,cos(x*f+1.57*(1.-f)),-sin(x*f+1.57*(1.-f)),0.,sin(x*f+1.57*(1.-f)),cos(x*f+1.57*(1.-f)));vec3 p=A*((position-vec3(0.,.5,0.))*.15);n=A*normal;c=mix(vec3(.2,.12,.04),vec3(.3,.22,.06),fract(b.x*5.));vec4 v=viewMatrix*vec4(o+p,1.);gl_Position=projectionMatrix*v;}`, fragmentShader: 'uniform vec3 S;varying vec3 n,c;void main(){float l=abs(dot(normalize(n),S));gl_FragColor=vec4(c*(.45+2.2*l),1.);}' }), n), q = new T.Matrix4(); for (let i = 0; i < n; i++) m.setMatrixAt(i, q.makeTranslation(R(46), R(12), R(46))); m.frustumCulled = false; scene.add(m); out.fall = m; }
  /* 멀리 도는 까마귀 떼 */
  { const n = 18, g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0, .5, .12, 0, 0, -.12, 0, 0, 0, 0, -.55, .12, 0, .12, .75, 0, .05, .12, 0, -.2, 1.35, 0, -.22, -.12, 0, .12, -.75, 0, .05, -.12, 0, -.2, -1.35, 0, -.22], 3)); g.setIndex([0, 1, 2, 1, 3, 2, 4, 5, 6, 5, 7, 6, 8, 10, 9, 9, 10, 11]);
    const m = new T.InstancedMesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { time }, vertexShader: 'uniform float time;void main(){vec3 k=instanceMatrix[3].xyz;float a=time*(.085+.02*fract(k.x*3.1))+k.x,r=k.y,f=fract(time*.05+k.z)<.55?sin(time*9.+k.x*9.):.25+.1*sin(time*2.+k.x);vec3 p=position;p.y+=abs(p.x)*f*.62;p*=1.05;float c=cos(-a),s=sin(-a);p=vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z);p+=vec3(cos(a)*r,k.z*6.+30.+sin(time*.3+k.x*4.)*2.5,sin(a)*r);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(.035,.036,.04,1.);}' }), n), q = new T.Matrix4(); for (let i = 0; i < n; i++) m.setMatrixAt(i, q.makeTranslation(i < 11 ? R(.9) + 2 : R(TAU), R(26, 44), R())); m.frustumCulled = false; scene.add(m); out.birds = m; }
  return out;
}
