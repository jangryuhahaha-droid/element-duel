// 피의 몸: 끈적하게 늘어지다 방울로 끊기는 줄기, 출렁이는 덩어리, 바닥에 고여 번지는 웅덩이, 벽을 타고 흐르는 자국.
// 마법은 blood.js 에 있고 여기는 모양만 맡는다
import { T, V, rnd, clamp, TAU, gl, scene, pbr, time, NOISE, Q } from './gfx.js';
const keep = o => (o.keep = true, o), UP = V(0, 1, 0), Z = V(0, 0, 1), F = 52;

/* ── 재질: 두꺼운 곳은 검붉고 얇은 가장자리는 붉게 비친다. 겉은 젖어서 하늘과 해가 또렷이 맺힌다 ── */
const WET = `vec3 wv=normalize(vViewPosition);float wn1=saturate(dot(normal,wv));`;
/** 줄기: s 는 앞에서부터의 길이(굵기를 1로 본 값). 앞은 둥글고, neck 이 커지면 잘록해지다가 방울로 끊긴다. A = 씨앗, neck, 꼬리 굵기, 휘청임 */
const JET = `attribute vec4 A;varying vec3 vQ;
vec3 jp(float t,float a,float L){float s=t*L,hz=min(1.,L*.5),r=sqrt(max(0.,1.-pow(1.-min(s/hz,1.),2.)))*sqrt(clamp((L-s)/hz,0.,1.));r*=mix(1.,A.z,pow(t,1.2));
 float n=max(1.,floor(L/(7.+3.*fract(A.x*3.7))+.5)),bt=t*n-min(.5,1./L*n)+.16*sin(t*n*2.3+A.x*5.)*smoothstep(0.,.2,t),b=.5+.5*cos(6.2831853*bt),bi=.62+.62*fract(sin(floor(bt+.5)*12.9+floor(A.x*9.))*43.7);r*=mix(1.,max(0.,(1.42*sqrt(b)-.24)*bi),A.y*step(1.5,n)*(L<40.?1.:smoothstep(.05,.5,t)));
 r*=1.+.2*sin(s*.8+A.x-time*9.)+.1*sin(s*1.9+A.x*3.-time*13.);
 return vec3(vec2(cos(a),sin(a))*r+A.w*vec2(sin(s*.23+time*7.+A.x),cos(s*.19+time*6.+A.x*2.))*smoothstep(0.,.3,t),-s);}`;
/** kind: jet 줄기, blob 출렁이는 덩어리, skin 주어진 모양의 겉이 흐른다 */
function wet(kind, o = {}) {
  const m = pbr('#ffffff', { rough: .09, env: o.env ?? 1.15, sss: '#7a0410', sk: .3, two: o.two }), pre = m.onBeforeCompile, k = kind + (o.amp || 0) + (o.f || 0) + (o.sp || 0); m.customProgramCacheKey = () => 'gore' + k + (o.two ? 2 : 0);
  m.onBeforeCompile = (s, r) => {
    pre(s, r); const f = (o.f || 2).toFixed(2), a = (o.amp || .1).toFixed(3), sp = (o.sp || 1).toFixed(2);
    s.vertexShader = s.vertexShader.replace('void main() {', NOISE + (kind === 'jet' ? JET : `varying vec3 vQ;float gd(vec3 p,vec3 o){return (vn(p*${f}+o+vec3(0.,time*${sp},0.))+.4*vn(p*${f}*2.1-o+vec3(time*${sp},0.,0.))-.7)*${a};}`) + '\nvoid main() {')
      .replace('#include <beginnormal_vertex>', kind === 'jet' ? `float jL=length(instanceMatrix[2].xyz)/max(1e-5,length(instanceMatrix[0].xyz)),jt=uv.y,ja=uv.x*6.2831853;vec3 jP=jp(jt,ja,jL),je=jp(min(1.,jt+.012),ja,jL)-jp(max(0.,jt-.012),ja,jL),jf=vec3(-sin(ja),cos(ja),0.);vec3 objectNormal=cross(jf,je);
 objectNormal=length(objectNormal)<1e-5?vec3(cos(ja),sin(ja),0.):normalize(objectNormal);if(jt<.004)objectNormal=vec3(0.,0.,1.);objectNormal.z*=jL;vQ=vec3(cos(ja)*1.1,sin(ja)*1.1,jt*jL*.45+A.x-time*2.);`
        : kind === 'blob' ? `vec3 gO=modelMatrix[3].xyz*.5,g0=position,g1=normalize(cross(g0,abs(g0.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.))),g2=cross(g0,g1),ga=normalize(g0+g1*.06),gb=normalize(g0+g2*.06);vec3 gp=g0*(1.+gd(g0,gO));ga*=1.+gd(ga,gO);gb*=1.+gd(gb,gO);vec3 objectNormal=normalize(cross(ga-gp,gb-gp));if(dot(objectNormal,g0)<0.)objectNormal=-objectNormal;vQ=g0*1.6+gO;`
          : `vec3 objectNormal=normal;vQ=position*${f}+vec3(0.,time*${sp},0.);`)
      .replace('#include <begin_vertex>', (kind === 'jet' ? 'vec3 transformed=vec3(jP.xy,jP.z/jL);' : kind === 'blob' ? 'vec3 transformed=gp;' : 'vec3 transformed=position+normal*gd(position,vec3(3.));'));
    s.fragmentShader = s.fragmentShader.replace('void main() {', (s.fragmentShader.includes('float vn(vec3') ? '' : NOISE) + 'varying vec3 vQ;\nvoid main() {')
      .replace('#include <clearcoat_normal_fragment_begin>', `{float gh=vn(vQ)+.45*vn(vQ*2.3+4.);vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);vec3 g=sign(dt)*(dFdx(gh)*r1+dFdy(gh)*r2);normal=normalize(abs(dt)*normal-g*${(o.bump ?? .02).toFixed(3)});}
#include <clearcoat_normal_fragment_begin>`)
      .replace('#include <lights_physical_fragment>', WET + `diffuseColor.rgb=mix(vec3(.42,.006,.012),vec3(.082,.0011,.0034),pow(wn1,.7));
#include <lights_physical_fragment>`);
  };
  return keep(m);
}
const tubeG = (n, m) => { const g = new T.CylinderGeometry(1, 1, 1, n, m, true), u = g.attributes.uv; g.computeBoundingSphere(); return g; };

/* ── 웅덩이: 결투장을 위에서 본 높이 그림. 많이 고인 쪽에서 낮은 쪽으로 천천히 번지고, 얇아지면 멈춰서 마른다 ── */
const quad = new T.PlaneGeometry(2, 2), ortho = new T.Camera(), full = (fs, u) => { const s = new T.Scene(), m = new T.Mesh(quad, new T.ShaderMaterial({ vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: NOISE + 'varying vec2 u;' + fs, uniforms: u, depthTest: false, depthWrite: false })); m.frustumCulled = false; s.add(m); s.userData.sim = 1; s.matrixWorldAutoUpdate = false; s.u = u; return s; };
const SPL = 160;
function makePool() {
  const N = Q.level ? 1024 : 512, rt = () => new T.WebGLRenderTarget(N, N, { type: T.HalfFloatType, depthBuffer: false, generateMipmaps: false }); let a = rt(), b = rt(), n = 0, fresh = 1;
  const init = full('void main(){vec2 p=u*52.;gl_FragColor=vec4(0.,vn(vec3(p*1.1,2.))*.5+vn(vec3(p*3.7,5.))*.35+vn(vec3(p*9.,8.))*.15,0.,1.);}', {});
  const flow = full(`uniform sampler2D t;uniform float px,dt;void main(){vec2 c=texture2D(t,u).rg;float s=0.;for(int i=0;i<4;i++){vec2 o=i==0?vec2(px,0.):i==1?vec2(-px,0.):i==2?vec2(0.,px):vec2(0.,-px),q=texture2D(t,u+o).rg;float d=c.x-q.x+(c.y-q.y)*.55;s+=d>0.?-min(d,max(c.x-.13,0.)):min(-d,max(q.x-.13,0.));}
 float h=c.x+s*.19;h=max(0.,h*(1.-dt*.035)-dt*.011);gl_FragColor=vec4(min(h,3.),c.y,0.,1.);}`, { t: { value: null }, px: { value: 1 / N }, dt: { value: 1 / 60 } });
  const g = new T.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); const at = new T.InstancedBufferAttribute(new Float32Array(SPL * 4), 4), av = new T.InstancedBufferAttribute(new Float32Array(SPL * 3), 3); at.setUsage(T.DynamicDrawUsage); av.setUsage(T.DynamicDrawUsage); g.setAttribute('q', at); g.setAttribute('w', av); g.instanceCount = 0;
  const ds = new T.Scene(), dm = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, vertexShader: 'attribute vec4 q;attribute vec3 w;varying vec2 u;varying float h,s;void main(){u=position.xy*1.5;h=q.w;s=w.z;float l=length(w.xy);vec2 d=l>1e-3?w.xy/l:vec2(1.,0.),p=vec2(u.x*(1.+l),u.y)*q.z;p=q.xy+d*p.x+vec2(-d.y,d.x)*p.y;gl_Position=vec4(p/26.,0.,1.);}',
    fragmentShader: NOISE + 'varying vec2 u;varying float h,s;void main(){float a=atan(u.y,u.x),r=length(u),e=.72+.5*vn(vec3(cos(a)*1.7,sin(a)*1.7,s))+.3*pow(vn(vec3(cos(a)*5.,sin(a)*5.,s+9.)),3.);gl_FragColor=vec4(h*smoothstep(e,e*.45,r),0.,0.,0.);}' })); dm.frustumCulled = false; ds.add(dm); ds.userData.sim = 1;
  const U = { time, H: { value: a.texture }, A: { value: 0 }, boil: { value: 0 }, hp: { value: 1 / N } };
  const m = keep(new T.MeshStandardMaterial({ color: '#fff', roughness: .1, envMapIntensity: .36, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.customProgramCacheKey = () => 'gorepool';
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE + `uniform float time,A,boil,hp;uniform sampler2D H;varying vec3 wp;float gH;vec2 gN;
vec2 rip(vec2 p,float k){vec2 g=floor(p),f=fract(p)-.5;float h=h21(g+k),t=fract(time*(1.1+h)+h*7.),R=t*.46;vec2 q=f-(vec2(h21(g+3.1+k),h21(g+7.7+k))-.5)*.3;float l=length(q)+1e-4;return q/l*sin(clamp((l-R)*42.,-3.14,3.14))*(1.-t)*smoothstep(.5,.3,l);}
float hs(vec2 p){float h=texture2D(H,p/${F}.+.5).r;if(A>0.)h+=max(0.,A*1.05-fbm(vec3(p*.42,3.))*.75-vn(vec3(p*2.1,5.))*.25)*2.2;return h;}
float hv(float h){return .04*smoothstep(0.,.34,h)+.022*min(h,2.);}`)
      .replace('#include <color_fragment>', `vec2 wq=wp.xz+(vec2(vn(vec3(wp.xz*5.,1.)),vn(vec3(wp.xz*5.,7.)))-.5)*.09;float ge=hp*${F}.*1.1;gH=hs(wq);float h1=hs(wq+vec2(ge,0.)),h2=hs(wq-vec2(ge,0.)),h3=hs(wq+vec2(0.,ge)),h4=hs(wq-vec2(0.,ge));gH=gH*.4+(h1+h2+h3+h4)*.15;if(gH<.012)discard;gN=vec2(hv(h1)-hv(h2),hv(h3)-hv(h4))/(2.*ge);float gt=smoothstep(.03,.42,gH);diffuseColor=vec4(mix(vec3(.2,.004,.008),vec3(.07,.0012,.0032),gt)+vec3(.09,.002,.005)*min(1.,A)+vec3(.4,.01,.016)*boil*(.3+.7*vn(vec3(wp.xz*1.7,time*5.))),smoothstep(.012,.055,gH)*mix(.86,.99,gt));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.42,.07,smoothstep(.02,.16,gH));')
      .replace('#include <normal_fragment_maps>', `{vec2 a=-gN*1.5;if(A>0.)a+=((rip(wp.xz*1.35,0.)+rip(wp.xz*2.1+4.3,11.)*.8)*.4+(vec2(vn(vec3(wp.xz*1.3,time*1.2)),vn(vec3(wp.xz*1.3+9.,time*1.2)))-.5)*(.15+1.1*boil))*min(1.,A*2.);normal=normalize(normal+(viewMatrix*vec4(a.x,0.,a.y,0.)).xyz);}`); };
  const mesh = new T.Mesh(keep(new T.PlaneGeometry(F, F).rotateX(-Math.PI / 2)), m); mesh.position.y = .04; mesh.receiveShadow = true; mesh.renderOrder = 0;
  const run = (s, t) => { gl.setRenderTarget(t); const ac = gl.autoClear; gl.autoClear = false; gl.render(s, ortho); gl.autoClear = ac; };
  return { mesh, U, m, clear() { fresh = 1; n = 0; },
    add(x, z, r, h, vx = 0, vz = 0) { if (n >= SPL) return; at.array.set([x, z, r, h], n * 4); av.array.set([vx, vz, rnd(50)], n * 3); n++; },
    step() { const o = gl.getRenderTarget(), sh = gl.shadowMap.needsUpdate; gl.shadowMap.needsUpdate = false; if (fresh) { run(init, a); fresh = 0; } if (n) { at.needsUpdate = av.needsUpdate = true; g.instanceCount = n; run(ds, a); n = 0; } flow.u.t.value = a.texture; run(flow, b); [a, b] = [b, a]; U.H.value = a.texture; gl.setRenderTarget(o); gl.shadowMap.needsUpdate = sh; } };
}

/* ── 벽과 높은 바닥의 자국. 벽에서는 무거운 방울이 줄을 그으며 흘러내린다 ── */
const DN = 18, decG = keep(new T.PlaneGeometry(2, 2));
function decal() {
  const U = { ag: { value: 0 }, sd: { value: 0 }, wl: { value: 1 }, dry: { value: 0 }, nmD: { value: new T.Matrix3() } }, m = keep(new T.MeshStandardMaterial({ color: '#fff', roughness: .1, envMapIntensity: .4, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.customProgramCacheKey = () => 'goredecal';
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 du;').replace('#include <begin_vertex>', '#include <begin_vertex>\ndu=position.xy;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE + `uniform float ag,sd,wl,dry;varying vec2 du;
float dh(vec2 p){vec2 c=p-vec2(0.,wl*.45);float a=atan(c.y,c.x),r=length(c),e=.32+.2*vn(vec3(cos(a)*1.6,sin(a)*1.6,sd))+.13*vn(vec3(cos(a)*3.4,sin(a)*3.4,sd+4.));e*=min(1.,.45+ag*6.);float h=smoothstep(e,e*.6,r)*(.7+.3*vn(vec3(p*4.,sd)));
 vec2 g=floor(p*7.),f=fract(p*7.)-.5;float k=h21(g+sd);h=max(h,step(.8,k)*smoothstep(.42*fract(k*17.),0.,length(f-(vec2(fract(k*31.),fract(k*57.))-.5)*.4))*smoothstep(.95,.5,r)*.8*(wl>.5?step(abs(p.x),.45):1.));
 if(wl>.5)for(int i=0;i<6;i++){float q=h21(vec2(float(i),sd)),x=(float(i)-2.5)*.115+(q-.5)*.08+.015*sin(p.y*9.+q*40.),l=(.25+1.05*fract(q*13.))*(1.-exp(-ag*(.35+q*.6))),y0=.45,w=.02+.018*fract(q*29.),d=abs(p.x-x),y=y0-p.y;float bead=smoothstep(w*2.1,0.,length(vec2(d,(y-l)*.6))),ln=smoothstep(w,0.,d)*step(0.,y)*step(y,l)*(.35+.4*exp(-ag*.4));h=max(h,max(bead,ln)*step(abs(x),.42));}
 if(wl>.5)h*=smoothstep(.58,.5,abs(p.x));return h*(1.-dry);}`)
      .replace('#include <color_fragment>', 'float gH=dh(du);if(gH<.03)discard;float ge=.02;vec2 gN=vec2(dh(du+vec2(ge,0.))-dh(du-vec2(ge,0.)),dh(du+vec2(0.,ge))-dh(du-vec2(0.,ge)))*.8;float gt=smoothstep(.05,.5,gH);diffuseColor=vec4(mix(vec3(.27,.006,.01),vec3(.08,.0012,.0035),gt),smoothstep(.03,.12,gH)*mix(.85,.99,gt));')
      .replace('#include <normal_fragment_maps>', 'normal=normalize(normal-(viewMatrix*vec4(nmD*vec3(gN,0.),0.)).xyz);').replace('uniform float ag', 'uniform mat3 nmD;uniform float ag'); };
  const o = new T.Mesh(decG, m); o.U = U; o.visible = false; o.receiveShadow = true; o.renderOrder = 1; return o;
}

/** 피 물리와 그림. env: { addFx, floorAt, solid } */
export function gore({ addFx, floorAt, solid }) {
  const NG = 420, NJ = 90, jetM = wet('jet', { bump: .012 }), mk = (n, a, b) => { const g = keep(tubeG(a, b)), A = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); A.setUsage(T.DynamicDrawUsage); g.setAttribute('A', A); const m = new T.InstancedMesh(g, jetM, n); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = true; m.count = 0; m.A = A; return m; };
  let gobs, jets, pool, decs, hold = null, quiet = 0, tick = 0, fed = 0, di = 0, gi = 0, acc = 0; const G = Array.from({ length: NG }, () => ({ on: 0, p: V(), v: V() })), J = new Set(), M = new T.Matrix4(), M2 = new T.Matrix4(), q = new T.Quaternion(), s = V(), d = V();
  const alive = () => hold?.parent === scene;
  /** 피가 화면에 있는 동안만 깨어 있는다 */
  function wake() {
    quiet = 0; if (alive()) return; if (!gobs) { gobs = mk(NG, 10, 26); jets = mk(NJ, 16, 72); pool = makePool(); decs = Array.from({ length: DN }, decal); }
    for (const g of G) g.on = 0; for (const o of decs) o.visible = false; pool.clear(); pool.U.A.value = pool.U.boil.value = 0; hold = new T.Group(); hold.add(gobs, jets, pool.mesh, ...decs); scene.add(hold); addFx(1e9, { m: hold, always: 1, up(dt, _, e) { step(dt); if ((quiet += dt) > 26 && !J.size) e.e = e.t; } });
  }
  const old = scene.onBeforeRender; scene.onBeforeRender = function (...a) { old?.apply(this, a); if (alive()) draw(); };
  const attached = o => { while (o) { if (!o.visible) return 0; if (o === scene) return 2; if (!o.parent) return -1; o = o.parent; } return -1; };
  function draw() {
    let n = 0; for (const g of G) if (g.on) { const v = g.v.length(), L = Math.max(g.r * 2, g.r * 2 + Math.min(v * .028, .34) + g.l * Math.min(1, v * .3)); d.copy(g.v).divideScalar(v || 1); q.setFromUnitVectors(Z, v > .1 ? d : UP); const r = g.r * Math.sqrt(Math.min(1, g.r * 3.2 / L + .25)) * Math.min(1, (g.t0 - g.t) * 14 + .3) * Math.min(1, g.t * 5); M.compose(s.copy(g.p).addScaledVector(d, L * .5), q, d.set(r, r, L)); gobs.setMatrixAt(n, M); gobs.A.array.set([g.sd, Math.min(1, (g.t0 - g.t) * (1 + g.sd % 2.4)), .55, .25], n * 4); n++; }
    gobs.count = n; gobs.instanceMatrix.needsUpdate = gobs.A.needsUpdate = true; n = 0;
    for (const j of J) { const a = attached(j); if (a < 0) { if (j.seen) J.delete(j); continue; } j.seen = 1; if (!a || n >= NJ || j.L <= 0) continue; j.updateWorldMatrix(true, false); const k = s.setFromMatrixColumn(j.matrixWorld, 0).length(); M.copy(j.matrixWorld).multiply(M2.makeScale(j.r, j.r, j.world ? j.L / k : j.L)); jets.setMatrixAt(n, M); jets.A.array.set([j.sd, j.neck, j.tail, j.wob], n * 4); n++; }
    jets.count = n; jets.instanceMatrix.needsUpdate = jets.A.needsUpdate = true;
  }
  function step(dt) {
    tick++; let live = 0;
    for (let i = 0; i < NG; i++) { const g = G[i]; if (!g.on) continue; live = 1; if ((g.t -= dt) <= 0) { g.on = 0; continue; } const f = Math.exp(-g.d * dt); g.v.x *= f; g.v.z *= f; g.v.y = g.v.y * f - g.g * dt; g.p.addScaledVector(g.v, dt); if (g.g <= 0) continue;
      if ((i + tick) % 4 === 0 || g.f === undefined) { g.f = floorAt(g.p.x, g.p.z, g.p.y + .25, 0); if (g.r > .045 && g.p.y > g.f + .3 && solid(g.p, 0)) { g.on = 0; if (Math.random() < .3) wall(g.p, g.r * 5); continue; } }
      if (g.p.y <= g.f + g.r * .4 && g.v.y < 0) { g.on = 0; spill(g.p, g.r * 2.6, .32 + g.r * 3.5, g.v, g.f); } }
    if (fed < tick - 2) { pool.U.A.value = Math.max(0, pool.U.A.value - dt); pool.U.boil.value = 0; } if (live || pool.U.A.value) quiet = 0; if (pool.U.A.value > .01) pool.m.envMapIntensity = .36 - .1 * Math.min(1, pool.U.A.value * 2); else pool.m.envMapIntensity = .36;
    if ((acc += dt) >= 1 / 62) { acc = 0; pool.step(); }
    for (const o of decs) if (o.visible) { const a = o.U.ag.value += dt; o.U.dry.value = clamp((a - 7) / 3, 0, 1); if (a > 10) o.visible = false; }
  }
  /** 피가 바닥에 닿아 고인다. r 반지름, h 양, v 날아온 빠르기(그쪽으로 길게 번진다) */
  function spill(p, r, h, v, y = floorAt(p.x, p.z, p.y + .2, 0)) { wake(); if (Math.hypot(p.x, p.z) > 25) return; if (y < .1) pool.add(p.x, p.z, r, h, v ? clamp(v.x * .09, -1.2, 1.2) : 0, v ? clamp(v.z * .09, -1.2, 1.2) : 0); else if (r > .16) mark(V(p.x, y + .02, p.z), UP, Math.min(r * 2.2, 1.3)); }
  function mark(p, n, k) { const o = decs[di++ % DN]; o.visible = true; o.position.copy(p).addScaledVector(n, .025); const w = Math.abs(n.y) < .5; if (w) { o.up.set(0, 1, 0); o.lookAt(s.copy(o.position).add(n)); } else { o.quaternion.setFromUnitVectors(Z, n); o.rotateZ(rnd(TAU)); } o.scale.setScalar(k); o.updateWorldMatrix(true, false); o.U.nmD.value.setFromMatrix4(o.matrixWorld).multiplyScalar(1 / k); o.U.ag.value = 0; o.U.dry.value = 0; o.U.sd.value = rnd(60); o.U.wl.value = w ? 1 : 0; }
  /** 가까운 벽을 찾아 자국을 남긴다. 벽이 없거나 좁으면 남기지 않는다 */
  function wall(p, k) {
    wake(); const n = V(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, x = Math.cos(a), z = Math.sin(a); if (!solid(s.set(p.x + x * .4, Math.max(.1, p.y), p.z + z * .4), 0)) { n.x += x; n.z += z; } } if (n.length() < .5 || n.length() > 11) return 0; n.normalize(); const c = p.clone().addScaledVector(n, .6); let hit = 0; for (let i = 0; i < 24; i++) { if (solid(c, 0)) { hit = 1; break; } c.addScaledVector(n, -.05); } if (!hit) return 0;
    k = Math.min(k, 1.3); const t = V(-n.z, 0, n.x), ok = r => [-1, 1].every(e => solid(s.copy(c).addScaledVector(t, e * r * .55).addScaledVector(n, -.12), 0) && !solid(s.copy(c).addScaledVector(t, e * r * .55).addScaledVector(n, .12), 0)); while (k > .25 && !ok(k)) k *= .75; if (k <= .25) return 0; c.y -= k * .45; mark(c.addScaledVector(n, .03), n, k); return 1;
  }
  /** 피 한 덩이. r 굵기, l 늘어진 길이, o.g 중력, o.d 저항 */
  function gob(p, v, r, o = {}) { wake(); const g = G[gi++ % NG]; g.on = 1; g.p.copy(p); g.v.copy(v); g.r = r; g.l = o.l ?? r * 5; g.g = o.g ?? 14; g.d = o.d ?? .5; g.t = g.t0 = o.t ?? 2.2; g.sd = rnd(20); g.f = undefined; }
  /** 줄기 손잡이: 다른 물체에 붙이면 따라다닌다. 앞(+z)이 머리이고 뒤로 L 만큼 이어진다 */
  function jet(r, L, o = {}) { wake(); const j = new T.Object3D(); Object.assign(j, { r, L, neck: 0, tail: .25, wob: .6, sd: rnd(20), ...o }); J.add(j); return j; }
  return { wake, gob, jet, spill, wall, wet, tide(a, b = 0) { wake(); pool.U.A.value = a; pool.U.boil.value = b; fed = tick; } };
}
