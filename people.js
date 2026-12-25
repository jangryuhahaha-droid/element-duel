// 사람 모델: 구워 둔 몸(people/*.json, *.webp)을 불러와 뼈대와 재질을 입힌다. 몸의 바탕은 MakeHuman 기본 모델(CC0)
import { T, V, SUN, keyL } from './gfx.js';
const un = (s, A) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new A(u.buffer); };
function geom(d) {
  const g = new T.BufferGeometry(), at = (n, a, k, norm) => g.setAttribute(n, new T.BufferAttribute(a, k, norm)), p = un(d.p, Int16Array), f = new Float32Array(p.length); for (let i = 0; i < p.length; i++) f[i] = p[i] / 16000;
  at('position', f, 3); at('normal', un(d.nr, Int8Array), 3, true); at('uv', un(d.uv, Uint16Array), 2, true); at('skinIndex', un(d.bi, Uint8Array), 4); at('skinWeight', un(d.bw, Uint8Array), 4, true);
  if (d.c) { const c = un(d.c, Uint8Array), q = new Float32Array(c.length * 3); for (let i = 0; i < c.length; i++) q[i * 3] = q[i * 3 + 1] = q[i * 3 + 2] = c[i] / 127; at('color', q, 3); }
  g.setIndex(new T.BufferAttribute(un(d.i, Uint16Array), 1)); return g;
}
const tl = new T.TextureLoader(), tex = (u, srgb) => tl.loadAsync(u).then(t => { if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; });
/** 구운 재질: 노멀 xy + 거칠기 b. skin 이면 살 속으로 퍼지는 빛을 더한다 */
function mat(map, nm, o) {
  const m = new T.MeshStandardMaterial({ map, normalMap: nm, roughness: 1, metalness: 1, envMapIntensity: o.env ?? 1 }); m.normalScale.setScalar(o.nk ?? 1); const key = (o.skin ? 'skin' : 'wear'); m.customProgramCacheKey = () => key;
  m.onBeforeCompile = s => {
    s.uniforms.rimC = { value: new T.Color(o.rim).multiplyScalar(o.rk * 3.2) }; s.uniforms.keyL = keyL;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 rimC;uniform float keyL;')
      .replace('#include <roughnessmap_fragment>', 'float rgh=texture2D(normalMap,vNormalMapUv).b;float roughnessFactor=clamp(rgh,.2,1.);')
      .replace('#include <metalnessmap_fragment>', o.skin ? 'float metalnessFactor=0.;' : 'float metalnessFactor=smoothstep(.41,.35,rgh);')
      .replace('#include <normal_fragment_maps>', 'vec3 mapN;mapN.xy=(texture2D(normalMap,vNormalMapUv).xy*2.-1.)*normalScale;mapN.z=sqrt(max(.05,1.-dot(mapN.xy,mapN.xy)));vec3 smoothN=normal;normal=normalize(tbn*mapN);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
 vec3 vd=normalize(vViewPosition);totalEmissiveRadiance+=rimC*pow(1.-saturate(dot(normal,vd)),4.)+diffuseColor.rgb*vec3(.95,.97,1.05)*keyL*(1.+min(3.2,length(vViewPosition)*.15))*(.07+.24*saturate(dot(normal,normalize(vd+vec3(-.35,.55,0.)))));
 ${o.skin ? 'float nl=dot(smoothN,directionalLights[0].direction);totalEmissiveRadiance+=diffuseColor.rgb*directionalLights[0].color*vec3(.04,.014,.008)*smoothstep(-.45,.1,nl)*smoothstep(.55,.05,nl);' : ''}`);
  }; return m;
}
const hairT = (() => { // 가닥 무늬: 네 묶음
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.scale(2, 2); let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 4; k++) for (let i = 0; i < 17; i++) { const u = 5 + r() * 54, top = r() < .8 ? 0 : r() * 60, end = 256 * (.6 + r() * .4), b = 120 + r() * 135, w = (r() - .5) * 14; x.strokeStyle = `rgb(${b},${b},${b})`; x.lineWidth = 1.5 + r() * 2.6; x.beginPath(); x.moveTo(k * 64 + u, top); x.quadraticCurveTo(k * 64 + u + w, end * .5, k * 64 + Math.max(3, Math.min(61, u * .8 + 6 + w * .5)), end); x.stroke(); }
  const t = new T.CanvasTexture(c); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
})();
const eyeT = iris => { // 눈동자
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 30, 128, 128, 128); g.addColorStop(0, '#b9b0aa'); g.addColorStop(.6, '#a89c96'); g.addColorStop(1, '#7a4d45'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const R = 47; x.fillStyle = '#15100e'; x.beginPath(); x.arc(128, 128, R + 3, 0, 7); x.fill(); x.fillStyle = iris; x.beginPath(); x.arc(128, 128, R - 2, 0, 7); x.fill();
  for (let i = 0; i < 90; i++) { const a = i / 90 * 6.283; x.strokeStyle = i % 3 ? '#ffffff2c' : '#00000055'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(128 + Math.cos(a) * 18, 128 + Math.sin(a) * 18); x.lineTo(128 + Math.cos(a + .1) * R * .93, 128 + Math.sin(a + .1) * R * .93); x.stroke(); }
  x.fillStyle = '#050404'; x.beginPath(); x.arc(128, 128, 19, 0, 7); x.fill(); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
};
const cache = {};
/** 한 사람 분량을 불러온다. 여러 번 불러도 한 번만 받는다 */
export function load(k, rim) {
  return cache[k] ||= Promise.all([fetch(`people/${k}.json`).then(r => { if (!r.ok) throw new Error('model not found'); return r.json(); }), tex(`people/${k}_skin.webp`, 1), tex(`people/${k}_skin_n.webp`), tex(`people/${k}_cloth.webp`, 1), tex(`people/${k}_cloth_n.webp`)]).then(([d, sA, sN, cA, cN]) => {
    const hair = new T.MeshStandardMaterial({ map: hairT, color: new T.Color(d.col.hair).multiplyScalar(new T.Color(d.col.hair).g > .5 ? 2.3 : 1.15), vertexColors: true, side: T.DoubleSide, alphaTest: .3, alphaToCoverage: true, roughness: .62, envMapIntensity: .7 });
    const eye = new T.MeshStandardMaterial({ map: eyeT(d.col.iris), roughness: .12, envMapIntensity: 1.1 });
    const P = [[d.skin, mat(sA, sN, { skin: 1, rim, rk: .1 })], [d.cloth, mat(cA, cN, { rim, rk: .16, nk: 1.15, env: 1.45 })], [d.eye, eye], [d.hair, hair]].map(([g, m]) => { const q = geom(g); q.keep = m.keep = true; return [q, m]; });
    for (const q of ['skin', 'cloth', 'eye', 'hair']) delete d[q]; d.parts = P; return d;
  }).catch(e => { delete cache[k]; throw e; });
}
/** 뼈 행렬을 직접 쓰는 스킨 메시 묶음을 만든다 */
export function wear(d, g) {
  const n = d.bones.length, B = Array.from({ length: n }, () => new T.Bone()), sk = new T.Skeleton(B, B.map(() => new T.Matrix4())); sk.update = () => {}; sk.computeBoneTexture(); const I = new T.Matrix4();
  g.meshes = d.parts.map(([q, m]) => { const o = new T.SkinnedMesh(q, m); o.bindMode = T.DetachedBindMode || 'detached'; o.bind(sk, I); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; g.add(o); return o; }); g.meshes[2].castShadow = false; return sk;
}
