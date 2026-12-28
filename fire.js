// 불: 혀처럼 갈라지는 불꽃 판, 끓는 불덩이, 흐르는 불길, 터지는 불, 아지랑이.
// 색은 온도로만 정한다: 흰 노랑 → 주황 → 검붉음. 가장자리는 또렷하게 끊고, 연기는 꺼질 때만 조금 낸다
import { T, V, rnd, clamp, TAU, scene, cam, time, part, Q, heat } from './gfx.js';
const keep = o => (o.keep = true, o), UP = V(0, 1, 0), many = n => { n *= Q.level ? 1 : .5; return Math.floor(n) + (Math.random() < n % 1); };

/* ───── 무늬: 이어 붙는 노이즈를 한 번 구워 두고 불꽃이 다 같이 쓴다. r 뭉게뭉게, g 가는 결, b 큰 흐름, a 잔무늬 ───── */
const tex = (() => {
  const n = 256, d = new Uint8Array(n * n * 4), grid = (w, s) => { const g = new Float32Array(w * w); let r = s * 7919 + 13; for (let i = 0; i < g.length; i++) { r = (r * 1103515245 + 12345) & 0x7fffffff; g[i] = (r >> 8 & 0xffff) / 65535; } return g; };
  const lay = (w0, oct, s, ridge) => { const o = new Float32Array(n * n); let a = .5, w = w0, sum = 0; for (let k = 0; k < oct; k++, w *= 2, a *= .55) { const g = grid(w, s + k); sum += a; for (let y = 0; y < n; y++) { const v = y * w / n, y0 = v | 0, fy = v - y0, ty = fy * fy * (3 - 2 * fy), y1 = (y0 + 1) % w; for (let x = 0; x < n; x++) { const u = x * w / n, x0 = u | 0, fx = u - x0, tx = fx * fx * (3 - 2 * fx), x1 = (x0 + 1) % w, p = g[y0 * w + x0] + (g[y0 * w + x1] - g[y0 * w + x0]) * tx, q = g[y1 * w + x0] + (g[y1 * w + x1] - g[y1 * w + x0]) * tx; let e = p + (q - p) * ty; if (ridge) e = 1 - Math.abs(e * 2 - 1); o[y * n + x] += a * e; } } } let lo = 9, hi = -9; for (const e of o) { if (e < lo) lo = e; if (e > hi) hi = e; } return o.map(e => (e - lo) / (hi - lo)); };
  [lay(4, 5, 1), lay(5, 4, 11, 1), lay(3, 3, 23), lay(12, 3, 37)].forEach((l, c) => { for (let i = 0; i < n * n; i++) d[i * 4 + c] = l[i] * 255; });
  const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return { value: t };
})();
/** 온도 → 빛깔. 0 꺼지기 직전, 1 가장 뜨거운 속 */
const RAMP = `vec3 ramp(float t){vec3 c=mix(vec3(.045,.018,.01),vec3(1.7,.25,.016),smoothstep(.04,.26,t));c=mix(c,vec3(3.3,.76,.04),smoothstep(.2,.5,t));c=mix(c,vec3(5.6,2.35,.28),smoothstep(.5,.82,t));return mix(c,vec3(10.,7.,3.),smoothstep(.82,1.12,t));}
`;
const MIX = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };

/* ───── 불꽃 판: 한 장 한 장이 갈라지며 말려 올라가는 불꽃 하나. kind 0 혀, 1 뭉게뭉게 터지는 불 ───── */
const N = 720, F = Array.from({ length: N }, () => ({ l: 0 })), A = new Float32Array(N * 4), B = new Float32Array(N * 4), C = new Float32Array(N * 4); let at = 0;
const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
for (const [k, a] of [['iA', A], ['iB', B], ['iC', C]]) { const b = new T.InstancedBufferAttribute(a, 4); b.setUsage(T.DynamicDrawUsage); g.setAttribute(k, b); }
const sheet = new T.Mesh(g, new T.ShaderMaterial({ ...MIX, side: T.DoubleSide, uniforms: { tex, time },
  vertexShader: `attribute vec4 iA,iB,iC;varying vec2 q;varying vec4 k;varying float z;void main(){q=position.xy;z=clamp(iC.x*.7,1.,3.2);k=vec4(iA.w,iB.w,iC.zw);vec4 p=modelViewMatrix*vec4(iA.xyz,1.);
 if(iC.w>.5){float a=iB.w*6.283+iA.w*.7,c=cos(a),s=sin(a);vec2 e=vec2(q.x,q.y*2.-1.)*iC.x;p.xy+=vec2(c*e.x-s*e.y,s*e.x+c*e.y);p.z+=iC.x*.3;}
 else{vec3 d=mat3(modelViewMatrix)*iB.xyz;float l=length(d.xy);vec2 u=l>.02?d.xy/l:vec2(0.,1.);float h=mix(iC.x*1.5,iC.y,clamp(l,0.,1.));p.xy+=u*(q.y-.12)*h+vec2(u.y,-u.x)*q.x*iC.x;}
 gl_Position=projectionMatrix*p;}`,
  fragmentShader: RAMP + `uniform sampler2D tex;uniform float time;varying vec2 q;varying vec4 k;varying float z;void main(){float a=k.x,s=k.y,t=time+s*17.,f,h,edge;vec2 o=vec2(s*7.3,s*3.7);
 if(k.w>.5){vec2 p=vec2(q.x,q.y*2.-1.);float r=length(p);vec2 w=texture2D(tex,p*.16+o+vec2(0.,-t*.05)).rb-.5;float n=texture2D(tex,p*.3*sqrt(z)+o.yx+w*.35-p*a*.09).r,m=texture2D(tex,p*.62*z+o+w*.3).g;
  f=1.02-r+(n-.5)*1.15+(m-.5)*.3-a*a*1.3;h=f*.9+(m-.5)*.55-a*.42+.1;edge=smoothstep(1.,.88,r);}
 else{float y=q.y,b=texture2D(tex,vec2(q.x*.1+o.x,y*.32-t*.62+o.y)).b-.5;float x=q.x+b*2.*y*(.45+y)+sin(y*5.-t*9.+s*40.)*.1*y;
  float w=.8*pow(clamp(y*5.5,0.,1.),.5)*pow(max(0.,1.-y),.72)+.02;float n=texture2D(tex,vec2(x*.34+o.x,y*.42-t*.95+o.y)).r,m=texture2D(tex,vec2(x*.5+o.y,y*.34-t*1.35)).g,i=texture2D(tex,vec2(x*.55+b*.4+o.x,y*.6-t*1.7+o.y)).a;
  f=1.-abs(x)/w;f=min(f,1.)*.8+(n-.5)*(.6+1.9*y)+(m-.62)*.85*y+(i-.5)*(.25+.5*y)-a*a*.95-y*.12;h=f*.95+(1.-y)*.2+(m-.5)*.45+(i-.5)*.45-a*.42;h=max(h,.2);edge=smoothstep(1.,.88,abs(q.x))*smoothstep(1.,.92,y)*smoothstep(0.,.03,y);}
 float e=clamp(fwidth(f),.012,.12),c=smoothstep(.05,.09+e,f)*edge;if(c<.01)discard;h=clamp(h*k.z,0.,1.2);gl_FragColor=vec4(ramp(h)*c,c*mix(.86,.7,smoothstep(.1,.4,h)));}` }));
sheet.frustumCulled = false; sheet.renderOrder = 6; g.instanceCount = 0; scene.add(sheet);
/** 불꽃 하나. w 폭의 절반, h 길이, o: heat 뜨거움, up 떠오르는 힘, grow 커짐, d 저항, puff 1이면 뭉게뭉게, wait 늦게 피기, dir 고정된 방향 */
export function flame(x, y, z, vx, vy, vz, w, h, life, o = {}) {
  const e = F[at = (at + 1) % N]; e.x = x; e.y = y; e.z = z; e.vx = vx; e.vy = vy; e.vz = vz; e.w = w; e.h = h; e.l = e.t = life; e.s = Math.random(); e.k = o.heat ?? 1; e.up = o.up ?? 5; e.g = o.grow ?? 0; e.d = o.d ?? 2; e.p = o.puff ? 1 : 0; e.wait = o.wait || 0; e.lean = o.lean ?? .22;
}
const S3 = [0, 1, 2].map(() => ({ p: V(), r: 0, k: 0 })), _p = V(), _q = V(); let si = 0;
/** 아지랑이: p 둘레 r 안의 공기가 흔들려 보인다. 한 번에 세 군데까지 */
export function haze(p, r, k = 1) { const near = S3.find(h => h.k > .02 && h.p.distanceTo(p) < r) || S3.reduce((a, b) => b.k < a.k ? b : a); near.p.copy(p); near.r = r; near.k = Math.max(near.k, k); }
/** 매 프레임: 불꽃을 움직이고 화면에 보낼 값을 채운다 */
export function stepFire(dt) {
  let n = 0; for (const e of F) {
    if (e.l <= 0) continue; if (e.wait > 0) { e.wait -= dt; continue; } if ((e.l -= dt) <= 0) continue; const f = Math.exp(-e.d * dt); e.vx *= f; e.vz *= f; e.vy = e.vy * f + e.up * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt; const a = 1 - e.l / e.t, k = Math.min(1, a * 7 + .35) * (1 + e.g * a), i = n++ * 4;
    const ax = e.vx * e.lean, ay = 1 + e.vy * e.lean * .5, az = e.vz * e.lean, l = Math.hypot(ax, ay, az) || 1;
    A[i] = e.x; A[i + 1] = e.y; A[i + 2] = e.z; A[i + 3] = a; B[i] = ax / l; B[i + 1] = ay / l; B[i + 2] = az / l; B[i + 3] = e.s; C[i] = e.w * k; C[i + 1] = e.h * k; C[i + 2] = e.k; C[i + 3] = e.p;
  }
  g.instanceCount = n; sheet.visible = n > 0; if (n) for (const k of ['iA', 'iB', 'iC']) { const b = g.attributes[k]; b.clearUpdateRanges(); b.addUpdateRange(0, n * 4); b.needsUpdate = true; }
  S3.forEach((h, i) => { h.k *= Math.exp(-dt * 5); const u = heat.value[i]; u.w = 0; if (h.k < .02) return; _p.copy(h.p).applyMatrix4(cam.matrixWorldInverse); if (_p.z > -.3) return; const d = -_p.z; _q.copy(h.p).project(cam); u.set(_q.x * .5 + .5, _q.y * .5 + .5, h.r * cam.projectionMatrix.elements[5] / d * .5, h.k); });
}

/* ───── 면에 입히는 불 ───── */
/** 흐르는 불길: uv.y 0 이 불의 뿌리, 1 이 끝. 원통, 원뿔, 초승달에 입힌다. nx 둘레 무늬 수(정수), sy 길이 무늬, face 옆으로 보이는 가장자리를 깎는 정도, ends 1이면 좌우 끝도 사그라든다 */
export function blaze(o = {}) {
  return new T.ShaderMaterial({ ...MIX, side: T.DoubleSide, uniforms: { tex, time, op: { value: 1 }, cut: { value: o.cut ?? 0 }, nx: { value: o.nx ?? 1 }, sy: { value: o.sy ?? .6 }, sp: { value: o.speed ?? 1.4 }, tw: { value: o.twist ?? 0 }, amp: { value: o.amp ?? .15 }, face: { value: o.face ?? .7 }, ends: { value: o.ends ? 1 : 0 }, hot: { value: o.hot ?? 1 }, sd: { value: Math.random() } },
    vertexShader: `uniform sampler2D tex;uniform float time,nx,sy,sp,amp,sd,tw;varying vec2 u;varying vec3 N,W;void main(){u=uv;float n=texture2D(tex,vec2(uv.x*nx+uv.y*tw+sd,uv.y*sy-time*sp)*.5).b-.5;vec3 p=position+normal*n*amp*(.3+uv.y*2.);vec4 v=modelViewMatrix*vec4(p,1.);N=normalMatrix*normal;W=-v.xyz;gl_Position=projectionMatrix*v;}`,
    fragmentShader: RAMP + `uniform sampler2D tex;uniform float time,op,cut,nx,sy,sp,tw,face,ends,hot,sd;varying vec2 u;varying vec3 N,W;void main(){float y=u.y;vec2 q=vec2(u.x*nx+y*tw+sd,y*sy);float b=texture2D(tex,q*vec2(1.,.6)-vec2(0.,time*sp*.55)).b-.5;q.x+=b*.22*(.3+y);
 float n=texture2D(tex,q-vec2(0.,time*sp)).r,m=texture2D(tex,q*vec2(2.,1.3)+vec2(.3,-time*sp*1.6)).g,v=abs(dot(normalize(N),normalize(W)));
 float f=.78-y*1.02+(n-.5)*1.35+(m-.6)*.5-(1.-smoothstep(0.,.75,v))*face-cut*1.5-(1.-op)*1.1;if(ends>.5)f-=pow(abs(u.x*2.-1.),3.)*1.1;
 float e=clamp(fwidth(f),.015,.12),c=smoothstep(.04-e,.09+e,f)*smoothstep(0.,.03,y);if(c<.01)discard;float h=clamp((f*.8+(m-.5)*.4+(1.-y)*.12)*hot,0.,1.2);gl_FragColor=vec4(ramp(h)*c,c*mix(.86,.72,smoothstep(.1,.4,h)));}` });
}
const orbG = keep(new T.IcosahedronGeometry(1, 14));
/** 끓는 불덩이: 검붉은 껍질 사이로 흰 노랑 속이 갈라져 보인다. cut 을 올리면 구멍이 나며 흩어진다 */
export function boil(o = {}) {
  return new T.ShaderMaterial({ ...MIX, uniforms: { tex, time, op: { value: 1 }, cut: { value: 0 }, sc: { value: o.sc ?? .3 }, amp: { value: o.amp ?? .3 }, sp: { value: o.speed ?? .3 }, hot: { value: o.hot ?? 1 }, sd: { value: Math.random() } },
    vertexShader: `uniform sampler2D tex;uniform float time,sc,amp,sp,sd;varying vec3 o,M,N,W;void main(){o=position;M=normal;vec3 w=pow(abs(normal),vec3(3.));w/=w.x+w.y+w.z;vec2 t=vec2(sd,sd-time*sp);float n=texture2D(tex,o.zy*sc+t).r*w.x+texture2D(tex,o.xz*sc+t).r*w.y+texture2D(tex,o.xy*sc+t).r*w.z;vec4 v=modelViewMatrix*vec4(position*(1.+amp*(n*2.-1.)),1.);N=normalMatrix*normal;W=-v.xyz;gl_Position=projectionMatrix*v;}`,
    fragmentShader: RAMP + `uniform sampler2D tex;uniform float time,sc,op,cut,sp,hot,sd;varying vec3 o,M,N,W;vec4 tri(float s,vec2 t,float k){vec3 w=pow(abs(normalize(M)),vec3(4.));w/=w.x+w.y+w.z;return texture2D(tex,o.zy*s+t+k)*w.x+texture2D(tex,o.xz*s+t+k)*w.y+texture2D(tex,o.xy*s+t+k)*w.z;}
void main(){float v=abs(dot(normalize(N),normalize(W)));vec4 a=tri(sc,vec2(sd,sd-time*sp),0.);vec4 b=tri(sc*2.2,vec2(sd*3.,-time*sp*1.8),(a.b-.5)*.3);
 float n=a.r*.62+b.r*.38,f=n*1.35+v*.95-.68-cut*1.5-(1.-op)*1.2,e=clamp(fwidth(f),.015,.12),c=smoothstep(.05-e,.1+e,f);if(c<.01)discard;
 float h=clamp((n*1.25-.22+(b.g-.6)*.5+(v-.6)*.35-cut*.45)*hot,0.,1.2);gl_FragColor=vec4(ramp(h)*c,c*.9);}` });
}

/* ───── 날아가는 불: 뭉툭한 앞, 뒤로 갈수록 갈라지는 꼬리. 앞은 +z ───── */
const tailG = keep((() => { const L = []; for (let i = 0; i <= 26; i++) { const t = i / 26; L.push(new T.Vector2(Math.max(.02, t < .12 ? Math.sqrt(1 - (1 - t / .12) ** 2) : (1 - (t - .12) / .88) ** .7), t)); } const q = new T.LatheGeometry(L, 28), u = q.attributes.uv; q.rotateX(-Math.PI / 2).translate(0, 0, .12); return q; })());
const tailM = keep(blaze({ nx: 1, sy: .55, speed: 1.9, amp: .5, face: .55 })), tailM2 = keep(blaze({ nx: 2, sy: .8, speed: 2.7, amp: .8, face: .35, cut: .13, hot: .8 })), coreM = keep(boil({ hot: 1.15, amp: .35, sc: .34, speed: .8 }));
export function comet(r, len, big) { const m = new T.Group(), c = new T.Mesh(orbG, big ? boil({ amp: .42, sc: .55, speed: .5 }) : coreM), a = new T.Mesh(tailG, big ? blaze({ nx: 3, sy: 1.1, speed: 1.3, amp: 1.2, face: .8, cut: -.05 }) : tailM), b = new T.Mesh(tailG, big ? blaze({ nx: 4, sy: 1.3, speed: 1.7, amp: 1.6, face: .8, cut: .05, hot: .85 }) : tailM2); c.scale.setScalar(r * .82); a.scale.set(r * 1.12, r * 1.12, len); b.scale.set(r * 1.5, r * 1.5, len * 1.25); a.renderOrder = 5; b.renderOrder = 4; c.renderOrder = 5; m.add(b, c, a); return m; }
export const orb = (o) => new T.Mesh(orbG, boil(o));
/** 날아가는 불이 뒤에 흘리는 불꽃. r 크기 */
export function trail(p, v, r, n = 1) { for (let i = many(n); i--;) { const k = rnd(.02, .14), w = r * rnd(.55, 1); flame(p.x - v.x * k * .3 + rnd(-r, r) * .5, p.y - v.y * k * .3 + rnd(-r, r) * .5, p.z - v.z * k * .3 + rnd(-r, r) * .5, v.x * rnd(.05, .2), v.y * .1 + rnd(.4, 1.6), v.z * rnd(.05, .2), w, w * rnd(2.4, 4), rnd(.2, .42), { up: 6, d: 4, grow: -.2, heat: rnd(.75, 1.05) }); } }

/* ───── 타오르고 터지는 불 ───── */
/** 불티: 바람을 타고 흩날리는 작은 불똥 */
export function embers(p, n, s) { for (let i = many(n); i--;) { const a = rnd(TAU), v = s * rnd(.15, 1); part(p.x, p.y, p.z, Math.cos(a) * v, rnd(.3, 1.2) * s, Math.sin(a) * v, i % 3 ? '#ff7a1a' : '#ffc860', rnd(.022, .06), rnd(.5, 1.5), { k: 10, a: .95, g: rnd(-1.5, 5), d: 1.3 }); } }
/** 꺼진 자리에서 조금 피어오르는 연기 */
const soot = (p, n, s) => { for (let i = many(n); i--;) part(p.x + rnd(-.5, .5) * s, p.y + rnd(0, .6) * s, p.z + rnd(-.5, .5) * s, rnd(-.5, .5) * s, rnd(.6, 1.5) * s ** .5, rnd(-.5, .5) * s, '#2a2321', s * rnd(.5, .9), rnd(.7, 1.3), { k: .8, a: .26, smoke: 1, grow: .9, d: 1.2 }); };
/** 한 자리에서 타오르는 불꽃. s 퍼짐, z 크기 */
export function fire(p, n, s = 1, z = .5) { for (let i = many(n * .5); i--;) { const w = z * rnd(.3, .62); flame(p.x + rnd(-.32, .32) * s, p.y + rnd(-.2, .15) * s, p.z + rnd(-.32, .32) * s, rnd(-.7, .7) * s, rnd(.3, 1.5) * s, rnd(-.7, .7) * s, w, w * rnd(2.4, 4.2), rnd(.24, .55), { up: 5, grow: -.15, heat: rnd(.8, 1.05) }); } }
/** 손에 붙어 타는 작은 불꽃 */
export function palm(p) { const w = rnd(.045, .085); flame(p.x + rnd(-.04, .04), p.y + rnd(-.02, .04), p.z + rnd(-.04, .04), 0, rnd(.1, .4), 0, w, w * rnd(2.6, 4), rnd(.14, .3), { up: 1.5 }); }
/** 바닥에서 붙어 타는 불꽃 */
export function burn(x, y, z, w, h, life, vx = 0, vz = 0) { flame(x, y + h * .1, z, vx, rnd(.2, .8), vz, w, h, life, { up: 1.2, d: 3, grow: .1, heat: rnd(.85, 1.08) }); }
/** 터지는 불: 하얗게 번쩍 → 뭉게뭉게 부푸는 불 → 갈라진 불꽃이 뻗음 → 그을음. r 반지름, t 길이 */
export function fireball(p, r, t = .5) {
  const n = 9 + Math.min(16, r * 3.2); flame(p.x, p.y, p.z, 0, 0, 0, r * .8, 0, t * .38, { puff: 1, heat: 1.5, up: 0, grow: .5 });
  for (let i = many(n); i--;) { const a = rnd(TAU), u = rnd(-.45, 1), s = Math.sqrt(1 - u * u), v = r / t * rnd(.5, 1.15), q = r * rnd(.05, .3); flame(p.x + Math.cos(a) * s * q, p.y + u * q, p.z + Math.sin(a) * s * q, Math.cos(a) * s * v * 1.4, u * v * 1.2, Math.sin(a) * s * v * 1.4, r * rnd(.3, .56), 0, t * rnd(.65, 1.25), { puff: 1, heat: rnd(.82, 1.1), up: r * 1.2, d: 4, grow: .75, wait: rnd(t * .1) }); }
  for (let i = many(n * .9); i--;) { const a = rnd(TAU), u = rnd(-.15, 1), s = Math.sqrt(1 - u * u), v = r / t * rnd(1, 2), w = r * rnd(.13, .27); flame(p.x + Math.cos(a) * s * r * .25, p.y + u * r * .25, p.z + Math.sin(a) * s * r * .25, Math.cos(a) * s * v, u * v, Math.sin(a) * s * v, w, w * rnd(2.6, 4.4), t * rnd(.5, 1), { up: 5, d: 3, heat: rnd(.8, 1.1), lean: 1.2 }); }
  haze(p, r * 1.7, .8); if (r > 1) { const y = V(p.x, p.y + r * .5, p.z); soot(y, r * 1.6, r * .6); }
}
/** 불기둥 */
export function pillar(p, r, h) {
  const m = new T.Group(), L = [[.62, 1, { nx: 1, sy: .8, speed: 2.6, cut: -.12, amp: .25, hot: 1.15 }], [1, .9, { nx: 2, sy: .9, speed: 2, twist: .5, cut: 0, amp: .3 }], [1.32, .62, { nx: 3, sy: .7, speed: 1.6, twist: .8, cut: .06, amp: .3, hot: .85, face: .4 }]].map(([a, b, o]) => { const q = new T.Mesh(pipeG, blaze(o)); q.userData = { r: a * r, h: b * h, c: o.cut }; m.add(q); return q; }); m.position.copy(p); m.position.y -= .1;
  m.put = q => { L.forEach((e, i) => { const u = e.userData, w = u.r * Math.min(1, .35 + q * 6) * (1 + .12 * Math.sin(q * 30 + i * 2)); e.scale.set(w, u.h * Math.min(1, .25 + q * 7), w); e.material.uniforms.cut.value = u.c + Math.max(0, q - .4) * 1.35; }); }; m.put(0); return m;
}
const pipeG = keep(new T.CylinderGeometry(1.05, .8, 1, 40, 18, true).translate(0, .5, 0));
