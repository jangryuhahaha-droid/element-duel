// 화면: 절차적 텍스처, 재질, 빛, 후처리, 경기장, 마법사 모델
import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { dress } from './arena.js';
import { buildWorld, bakeShade } from './world.js';
export { T };
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;
const HDR = (c, k = 1) => new T.Color(c).multiplyScalar(k);

export const gl = new T.WebGLRenderer({ canvas: document.getElementById('view'), antialias: false, powerPreference: 'high-performance' });
gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false;
gl.toneMapping = T.NoToneMapping; gl.outputColorSpace = T.LinearSRGBColorSpace; // 톤 매핑과 sRGB 변환은 마지막 패스에서 한다
/* 빛 계산 줄이기: 불빛이 닿지 않는 곳에서는 그 불빛의 계산을, 해를 등진 면에서는 그림자 읽기를 건너뛴다. 어차피 0 이라 보이는 것은 같다 */
{ const k = 'lights_fragment_begin', c = T.ShaderChunk[k], i = c.indexOf('RE_Direct( directLight'), sun1 = 'directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap'; if (i < 0 || !c.includes(sun1)) console.error('lights');
  T.ShaderChunk[k] = (c.slice(0, i) + 'if ( directLight.visible ) ' + c.slice(i)).replace(sun1, 'directLight.visible && receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0 ) ? getShadow( directionalShadowMap'); }
export const scene = new T.Scene(), cam = new T.PerspectiveCamera(75, 1, .05, 600);
scene.add(cam);
export const time = { value: 0 };
/** 불투명한 것을 그리는 차례. 앞을 가리는 것부터 그리면 가려진 벽과 하늘의 무거운 계산을 건너뛴다. 나머지는 0 */
const ORDER = { floor: 1, ruin: 2, leaf: 3, field: 4, wall: 5, sky: 6 };
export const SUN = V(-.6, .54, -.65).normalize();
const SUNC = new T.Color('#ffd6a0'); // 구름 사이로 드는 따뜻한 햇빛

/* ───── 1. 절차적 노이즈 ───── */
export const NOISE = `
float h21(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float tn(vec2 p,float w){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h21(mod(i,w)),h21(mod(i+vec2(1,0),w)),f.x),mix(h21(mod(i+vec2(0,1),w)),h21(mod(i+vec2(1,1),w)),f.x),f.y);}
float tfbm(vec2 p,float w){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*tn(p,w);p*=2.;w*=2.;a*=.5;}return s;}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0,1);
 return mix(mix(mix(h31(i),h31(i+e.yxx),f.x),mix(h31(i+e.xyx),h31(i+e.yyx),f.x),f.y),mix(mix(h31(i+e.xxy),h31(i+e.yxy),f.x),mix(h31(i+e.xyy),h31(i+e.yyy),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
float cell(vec2 p,float w){vec2 i=floor(p),f=fract(p),mr,mg;float md=8.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),r=g+h22(mod(i+g,w))-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}
 md=8.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 g=mg+vec2(x,y),r=g+h22(mod(i+g,w))-f;if(dot(mr-r,mr-r)>1e-5)md=min(md,dot(.5*(mr+r),normalize(r-mr)));}
 return md;}`;
const QV = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (fs, uniforms = {}) => new FullScreenQuad(new T.ShaderMaterial({ vertexShader: QV, fragmentShader: NOISE + 'varying vec2 vUv;' + fs, uniforms, depthTest: false, depthWrite: false }));
function bake(w, h, fs, uniforms, type = T.UnsignedByteType, mip = true, wrap = T.RepeatWrapping) {
  const rt = new T.WebGLRenderTarget(w, h, { type, depthBuffer: false, generateMipmaps: mip, minFilter: mip ? T.LinearMipmapLinearFilter : T.LinearFilter, wrapS: wrap, wrapT: wrap, anisotropy: mip ? 8 : 1 });
  const q = pass(fs, uniforms); gl.setRenderTarget(rt); q.render(gl); gl.setRenderTarget(null); q.dispose(); return rt.texture;
}
const NRM = `uniform sampler2D h;uniform float k,px;void main(){float c=texture2D(h,vUv).r,l=texture2D(h,vUv-vec2(px,0)).r,r=texture2D(h,vUv+vec2(px,0)).r,d=texture2D(h,vUv-vec2(0,px)).r,u=texture2D(h,vUv+vec2(0,px)).r;
 float a=0.;for(int i=0;i<8;i++){float t=float(i)*.785;a+=max(0.,texture2D(h,vUv+vec2(cos(t),sin(t))*px*7.).r-c);}
 vec3 n=normalize(vec3((l-r)*k,(d-u)*k,1.));gl_FragColor=vec4(n.xy*.5+.5,`;
const stH = bake(1024, 1024, `void main(){vec2 u=vUv;float b=tfbm(u*5.,5.),m=tfbm(u*28.,28.);vec2 q=u*4.+vec2(tfbm(u*9.,9.),tfbm(u*9.+3.,9.))*.55;
 float c=smoothstep(0.,.03,cell(q,4.)),p=smoothstep(.62,.85,tn(u*150.,150.));
 gl_FragColor=vec4(b*.62+m*.42+tfbm(u*90.,90.)*.08-(1.-c)*.13*smoothstep(.5,.72,tn(u*5.+.5,5.))-p*.025,0,0,1);}`, {}, T.HalfFloatType, false);
// xy = 노멀, z = 거칠기, w = 틈 음영
const stN = bake(1024, 1024, NRM + `.62+.36*tfbm(vUv*14.,14.),clamp(1.-a*1.5,.25,1.));}`, { h: { value: stH }, k: { value: 9 }, px: { value: 1 / 1024 } });
const stA = bake(1024, 1024, `uniform sampler2D h;void main(){float c=texture2D(h,vUv).r,s=tfbm(vUv*7.+2.,7.),g=tn(vUv*220.,220.);
 vec3 a=mix(vec3(.62,.5,.4),vec3(1.05,.95,.82),smoothstep(.25,.62,c));a=mix(a,vec3(.72,.42,.28),smoothstep(.52,.72,s)*.4);gl_FragColor=vec4(a*(.88+.2*g)*.85,1);}`, { h: { value: stH } });
// 천: 씨실과 날실, 잔주름
const clH = bake(512, 512, `void main(){vec2 u=vUv*96.;float w=mod(floor(u.x)+floor(u.y),2.);vec2 f=abs(fract(u)-.5);gl_FragColor=vec4(mix(.5-f.x,.5-f.y,w)*.09+tfbm(vUv*3.,3.)*.55,0,0,1);}`, {}, T.HalfFloatType, false);
const clN = bake(512, 512, NRM + `.8+.2*tn(vUv*40.,40.),clamp(1.-a*1.2,.5,1.));}`, { h: { value: clH }, k: { value: 5 }, px: { value: 1 / 512 } });
const clA = bake(512, 512, `uniform sampler2D h;void main(){float c=texture2D(h,vUv).r;gl_FragColor=vec4(vec3(.62+.5*tfbm(vUv*8.,8.))*(.8+c*.4),1);}`, { h: { value: clH } });
export const puff = bake(256, 256, `void main(){vec2 p=vUv*2.-1.;float r=length(p),n=tfbm(vUv*5.,64.);float a=smoothstep(1.,.15,r+(n-.5)*.9);gl_FragColor=vec4(n,n,n,a*a);}`, {}, T.UnsignedByteType, true, T.ClampToEdgeWrapping);

/* ───── 하늘: 한 번만 그려 두고 배경과 환경광에 쓴다 ───── */
const skyT = bake(2048, 1024, `uniform vec3 S;void main(){float a=(vUv.x-.5)*6.2831853,e=(vUv.y-.5)*3.14159265;vec3 d=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a));
 float y=d.y,s=max(dot(d,S),0.);
 vec3 c=mix(mix(vec3(.5,.52,.54),vec3(.95,.68,.4),pow(s*.5+.5,7.)),vec3(.24,.32,.41),smoothstep(-.02,.42,y));c=mix(c,vec3(.17,.235,.33),smoothstep(.35,1.,y));c=mix(c,vec3(.3,.31,.31),smoothstep(0.,-.25,y));
 c+=vec3(1.1,.78,.42)*(pow(s,5.)*.2+pow(s,26.)*.6+pow(s,220.)*3.);
 if(y>-.03){vec2 q=d.xz/(y+.2);float w=fbm(vec3(q*.6,3.)),n=fbm(vec3(q*vec2(.9,1.5)+w*1.8,1.)),m=smoothstep(.34,.66,n)*smoothstep(-.01,.16,y);
  float l=fbm(vec3((q-S.xz*.22)*vec2(.9,1.5)+w*1.8,1.));vec3 k=mix(vec3(.085,.1,.125),vec3(.6,.54,.46),smoothstep(-.14,.16,n-l+.02));k+=vec3(1.,.8,.5)*(pow(s,9.)*.55+pow(s,40.)*.6)*(1.-m*.5);c=mix(c,k,m*.9);}
 gl_FragColor=vec4(c,1);}`, { S: { value: SUN } }, T.HalfFloatType, false);
const sky = new T.Mesh(new T.SphereGeometry(450, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { t: { value: skyT } },
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform sampler2D t;varying vec3 d;void main(){vec3 n=normalize(d);gl_FragColor=vec4(textureLod(t,vec2(atan(n.z,n.x)/6.2831853+.5,asin(n.y)/3.14159265+.5),0.).rgb,1.);}', glslVersion: null }));
{ const s = new T.Scene(); s.add(sky); const p = new T.PMREMGenerator(gl); scene.environment = p.fromScene(s, .02, 1, 900).texture; p.dispose(); }
sky.renderOrder = ORDER.sky; scene.add(sky);

/* ───── 5. 부드러운 태양 그림자 ───── */
export const sun = new T.DirectionalLight(SUNC, 4.6);
sun.position.copy(SUN).multiplyScalar(60); sun.castShadow = true; sun.shadow.bias = -.0005; sun.shadow.normalBias = .05; sun.shadow.radius = 3.2; sun.shadow.mapSize.setScalar(2048);
Object.assign(sun.shadow.camera, { left: -29, right: 29, top: 26, bottom: -26, near: 10, far: 110 });
const fill = new T.DirectionalLight('#a3adb8', .5); fill.position.set(6, 9, 14);
scene.add(sun, fill);
/** 화로 불빛: 네 곳에서 흔들리는 따뜻한 빛 */
export const torch = [0, 1, 2, 3].map(() => { const l = new T.PointLight('#ffb274', 14, 16, 1.7); scene.add(l); return l; });
export const flash = [0, 1].map(() => { const l = new T.PointLight('#fff', 0, 16, 1.7); scene.add(l); return l; });

/** 벽과 폐허의 그림자. world.js 가 한 번 구워 넣는다 */
export const farS = { t: { value: null }, m: { value: new T.Matrix4() }, px: { value: 1 / 2048 } };
const FARL = `uniform sampler2D farT;uniform mat4 farM;uniform float farP;
float far1(vec2 u,float z){return step(z,dot(texture2D(farT,u),vec4(1./16777216.,1./65536.,1./256.,1.)*vec4(255./256.)));}
float farLit(vec3 p){vec3 c=(farM*vec4(p,1.)).xyz;if(any(lessThan(c.xy,vec2(0.)))||any(greaterThan(c.xy,vec2(1.))))return 1.;vec2 f=fract(c.xy/farP-.5),u=(floor(c.xy/farP-.5)+.5)*farP;float z=c.z-.0022;return mix(mix(far1(u,z),far1(u+vec2(farP,0.),z),f.x),mix(far1(u+vec2(0.,farP),z),far1(u+vec2(farP),z),f.x),f.y);}
float farOne(vec3 p){vec3 c=(farM*vec4(p,1.)).xyz;if(any(lessThan(c.xy,vec2(0.)))||any(greaterThan(c.xy,vec2(1.))))return 1.;return far1(c.xy,c.z-.0015);}
`;
/** 구름 틈으로 드는 볕의 무늬(0~1). 해 쪽으로 비스듬히 내려오므로 안개 속에서는 빛줄기가 된다 */
export const GOBO = `float gobo(vec3 p,float t){vec2 q=(p.xz-vec2(${SUN.x.toFixed(4)},${SUN.z.toFixed(4)})*(p.y/${SUN.y.toFixed(4)}))*.105+vec2(t*.021,t*.013);vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
#define H_(a) fract(sin(dot(a,vec2(41.3,289.1)))*4378.5)
 float n=mix(mix(H_(i),H_(i+vec2(1,0)),f.x),mix(H_(i+vec2(0,1)),H_(i+vec2(1,1)),f.x),f.y);q=q*2.7+5.;i=floor(q);f=fract(q);f=f*f*(3.-2.*f);
 n=n*.68+.32*mix(mix(H_(i),H_(i+vec2(1,0)),f.x),mix(H_(i+vec2(0,1)),H_(i+vec2(1,1)),f.x),f.y);return smoothstep(.36,.6,n);}
`;
const SUNLIT = T.ShaderChunk.lights_fragment_begin.replace(/getDirectionalLightInfo\([^;]*;/, '$&directLight.color*=gob;');
if (!SUNLIT.includes('*=gob')) console.error('gobo');
/* ───── 재질: 2 노멀, 3 거칠기, 4 틈 음영, 6 빛 투과, 9 가장자리 빛 ───── */
/** 사람에게만 닿는 앞쪽 빛의 세기. 어두운 곳에서도 얼굴과 옷이 보인다 */
export const keyL = { value: 1 };
/** 웅덩이에 비치는 장면을 그릴 때 1. 멀고 일렁이는 벽은 무늬를 간단히 그린다 */
const lite = { value: 0 };
export const refl = { t: { value: null }, m: { value: new T.Matrix4() }, on: { value: 0 } };
const CAUS = `float caustic(vec2 u,float t){vec2 p=mod(u*6.2831853,6.2831853)-250.,i=p;float c=1.;for(int n=0;n<4;n++){float q=t*(1.-3.5/float(n+1));i=p+vec2(cos(q-i.x)+sin(q+i.y),sin(q-i.y)+cos(q+i.x));c+=1./length(vec2(p.x/(sin(i.x+q)/.005),p.y/(cos(i.y+q)/.005)));}c/=4.;c=1.17-pow(c,1.4);return pow(abs(c),8.);}`;
export function pbr(c, o = {}) {
  const m = new T.MeshStandardMaterial({ color: c, roughness: o.rough ?? .9, metalness: o.metal ?? 0, vertexColors: !!o.vc, side: o.two ? T.DoubleSide : T.FrontSide, transparent: !!o.alpha, opacity: o.alpha ?? 1, envMapIntensity: o.env ?? 1, emissive: o.em || '#000', emissiveIntensity: o.ei ?? 1 });
  const D = { TEX: o.tex, LOCAL: o.local, GND: o.gnd, MOSS: o.moss, SSS: o.sss, RIM: o.rim, WAVE: o.wave, FOLD: o.fold, FINE: o.fine, SWAY: o.sway, AGE: o.age, WALL: o.wall, BLOCK: o.block, FIELD: o.field, CARD: o.card };
  const def = Object.keys(D).filter(k => D[k]).map(k => '#define ' + k + '\n').join('');
  m.customProgramCacheKey = () => def;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tN: { value: o.cloth ? clN : stN }, tA: { value: o.cloth ? clA : stA }, ts: { value: o.scale ?? .22 }, sssC: { value: HDR(o.sss || '#000', o.sk ?? 1) }, rimC: { value: HDR(o.rim || '#000', (o.rk ?? 1) * 1.15) }, time, lite, nk: { value: o.nk ?? 1 }, farT: farS.t, farM: farS.m, farP: farS.px }); if (o.card) Object.assign(s.uniforms, { cdT: { value: o.card }, cdS: { value: new T.Vector2(o.card.image.width, o.card.image.height) } });
    s.vertexShader = def + s.vertexShader.replace('#include <common>', `#include <common>
varying vec3 vWP,vWN;uniform float time;
#ifdef WALL
attribute vec3 wt;varying vec3 vT;
#endif
#ifdef CARD
varying vec2 vCU;
#endif`).replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef WALL
 vT=wt;
#endif
#ifdef CARD
 vCU=uv;
#endif
#ifdef WAVE
 float hang=1.-uv.y;transformed.z+=(sin(uv.y*7.+time*2.6+position.x*1.3)*.22+sin(time*1.7+uv.x*4.)*.16)*hang;transformed.x+=sin(time*1.3+uv.y*4.)*.08*hang;
#endif
#ifdef SWAY
 {vec3 ip=instanceMatrix[3].xyz;float sw=sin(time*1.7+ip.x*.9+ip.y*.7)+.5*sin(time*3.9+ip.z*2.3+ip.y);transformed.x+=sw*.09*transformed.y;transformed.z+=sw*.12*transformed.y;}
#endif
#ifdef LOCAL
 vWP=transformed*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));vWN=objectNormal;
#else
#ifdef USE_INSTANCING
 vWP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
#else
 vWP=(modelMatrix*vec4(transformed,1.)).xyz;
#endif
 vWN=normalize(mat3(modelMatrix)*objectNormal);
#endif`);
    s.fragmentShader = def + s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP,vWN;uniform sampler2D tN,tA;uniform float ts,time,nk;uniform vec3 sssC,rimC;
#ifndef LOCAL
${GOBO}${FARL}#endif
#ifdef WALL
varying vec3 vT;uniform float lite;
#endif
#ifdef CARD
varying vec2 vCU;uniform sampler2D cdT;uniform vec2 cdS;
#endif
#if defined(WALL)||defined(BLOCK)||defined(FIELD)
float hh1(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4378.5453);}
float hl1(float x,float s){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(hh1(vec2(i,s)),hh1(vec2(i+1.,s)),f);}
#endif
#ifdef CRACK
#endif`).replace('#include <lights_fragment_begin>', '#ifdef LOCAL\nfloat gob=1.;\n#else\nfloat gob=mix(.62,1.22,gobo(vWP,time))*mix(.15,1.,farLit(vWP+normalize(vWN)*.25));\n#endif\n' + SUNLIT).replace('#include <map_fragment>', `
 float cav=1.,rgh=1.;vec3 wn=normalize(vWN);
#ifdef CARD
 {vec4 cd=texture2D(cdT,vCU);vec2 fw=fwidth(vCU)*cdS;float lod=max(0.,log2(max(fw.x,fw.y)));if(cd.a*(1.+lod*.28)<.5)discard;diffuseColor.rgb*=cd.rgb*3.3;cav=clamp(dot(cd.rgb,vec3(3.4)),.25,1.);}
#endif
#ifdef WALL
#define BLR ,2.6
#define DTS 3.1
#elif defined(FINE)
#define BLR ,1.9
#define DTS 7.
#else
#define BLR
#define DTS 4.7
#endif
#ifdef TEX
 vec3 bw=pow(abs(wn),vec3(4.));bw/=bw.x+bw.y+bw.z;vec3 q=vWP*ts;
 vec4 nx=texture2D(tN,q.zy BLR),ny=texture2D(tN,q.xz BLR),nz=texture2D(tN,q.xy BLR);
 vec3 ta=texture2D(tA,q.zy BLR).rgb*bw.x+texture2D(tA,q.xz BLR).rgb*bw.y+texture2D(tA,q.xy BLR).rgb*bw.z;
 float big=texture2D(tA,q.xz*.13+q.y*.07).g;
 diffuseColor.rgb*=ta*(.62+.5*big);vec2 ra=nx.zw*bw.x+ny.zw*bw.y+nz.zw*bw.z;rgh=ra.x;cav=ra.y;
 float nr=smoothstep(11.,2.,length(vViewPosition));vec4 dt=vec4(.5,.5,1.,1.);if(nr>.01){vec3 aw=abs(wn);dt=texture2D(tN,(aw.y>max(aw.x,aw.z)?q.xz:aw.x>aw.z?q.zy:q.xy)*DTS);}
 diffuseColor.rgb*=mix(1.,.55+.5*dt.w,nr);
 wn=normalize(wn+(vec3(0,nx.y-.5,nx.x-.5)*bw.x+vec3(ny.x-.5,0,ny.y-.5)*bw.y+vec3(nz.x-.5,nz.y-.5,0)*bw.z)*2.*nk+(bw.y>.5?vec3(dt.x-.5,0,dt.y-.5):bw.x>.5?vec3(0,dt.y-.5,dt.x-.5):vec3(dt.x-.5,dt.y-.5,0))*nr*.8*nk);
#ifdef WALL
 // 매끈한 콘크리트: 넓은 판 이음매 몇 줄, 위에서 길게 흘러내린 검은 물때, 이끼 낀 자리, 담쟁이 뒤의 그늘
 if(lite>.5)diffuseColor.rgb*=vec3(.36,.35,.31)*mix(.3,1.,smoothstep(-2.,17.,vWP.y));else{float u=vT.y,y=vWP.y,vt=1.-smoothstep(.4,.8,abs(wn.y)),row=floor(y/8.7+hh1(vec2(floor(u/61.),2.))),jy=abs(fract(y/8.7+hh1(vec2(floor(u/61.),2.)))-.5)*8.7,jt=4.35-jy+(ta.g-.6)*.25;
  diffuseColor.rgb*=mix(1.,mix(.5,1.,smoothstep(.02,.13,jt))*(1.-.22*smoothstep(1.6,.1,jt)*step(jy,4.35)),vt);
  float g1=texture2D(tA,vec2(u*.021,y*.019+.3)).g,g2=texture2D(tA,vec2(u*.11+.2,y*.09)).g;diffuseColor.rgb*=.72+.55*g1+.18*(g2-.6);
  float s1=texture2D(tA,vec2(u*.083,y*.0035+.2)).g,s2=texture2D(tA,vec2(u*.31,y*.009)).g,s3=texture2D(tA,vec2(u*.93,y*.02)).g,sl=smoothstep(26.,0.,vT.x+s1*9.-4.);
  float st=smoothstep(.69,.5,s1*.42+s2*.38+s3*.2+.09*(1.-sl));diffuseColor.rgb*=mix(vec3(1.),vec3(.2,.185,.16),st*vt*(.42+.5*sl));
  {float w1=u+(s2-.6)*.5,zn=smoothstep(.3,.75,hl1(u*.16,4.));float dr=0.;for(int i=0;i<3;i++){float k=float(i),fq=.9+k*k*1.3,n=hl1(w1*fq,k+7.),le=4.+(38.-k*9.)*pow(hl1(w1*fq*.5,k+20.),1.7);dr=max(dr,smoothstep(.45,.8,n)*(1.-smoothstep(le*.35,le,vT.x))*(1.-k*.18));}
   diffuseColor.rgb*=mix(vec3(1.),vec3(.13,.12,.1),clamp(dr*(.6+.5*zn)*(.7+.6*s3),0.,.94)*vt);float gr=texture2D(tA,vec2(u*.55,y*.55)).g,g3=texture2D(tN,vec2(u*.21,y*.21)).w,g4=texture2D(tA,vec2(u*1.7,y*1.7)).g;diffuseColor.rgb*=(.42+.62*gr)*(.55+.5*g3)*(.7+.45*g4);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.095,.1,.045)*(.6+gr),smoothstep(.5,.95,dr*.5+zn*.35+s2*.4)*smoothstep(17.,0.,vT.x)*.7*vt);}
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.1,.95,.8),smoothstep(.56,.72,g1)*.4);
  float n3=texture2D(tA,vec2(u*.9,y*.7)).g,iv=smoothstep(0.,.16,s1*.5+s2*.28+n3*.2+.26*exp(-vT.x*.16)+.3*exp(-max(y,0.)*.22)-.78);iv=max(iv,smoothstep(.55,.85,wn.y));diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.03,.038,.014),vec3(.13,.145,.05),smoothstep(.45,.8,n3)),clamp(iv,0.,1.)*.85);
  diffuseColor.rgb*=mix(.3,1.,smoothstep(-2.,17.,y+g1*5.-3.));cav*=mix(.45,1.,smoothstep(-1.,13.,y));}
#endif
#ifdef BLOCK
 // 돌을 쌓은 벽: 단마다 엇갈린 줄눈, 돌마다 다른 색, 흘러내린 물때
 {vec2 tg=normalize(vec2(wn.z,-wn.x)+1e-4);float vt=1.-smoothstep(.5,.85,abs(normalize(vWN).y));vec3 fn0=normalize(vWN);tg=normalize(vec2(fn0.z,-fn0.x)+1e-4);float u=dot(vWP.xz,tg),row=floor(vWP.y/.62),w=1.05+.75*hh1(vec2(row,3.)),x=u/w+hh1(vec2(row,9.)),ci=floor(x);vec2 f=vec2(fract(x)*w,fract(vWP.y/.62)*.62);float e=min(min(f.x,w-f.x),min(f.y,.62-f.y))+(ta.g-.62)*.16,aa=fwidth(vWP.y)+fwidth(u),bh=hh1(vec2(ci,row));
  float mo=mix(1.,smoothstep(.0,.05+aa*.5,e),clamp(1.4-aa*4.,0.,1.));diffuseColor.rgb*=mix(1.,(.84+.28*bh)*mix(.62,1.,mo),vt);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.12,.95,.78),step(.78,fract(bh*7.1))*vt);cav*=mix(1.,.5+.5*mo,vt);
  float s1=texture2D(tA,vec2(u*.11,vWP.y*.014+.3)).g;diffuseColor.rgb*=mix(vec3(1.),vec3(.36,.36,.34),smoothstep(.6,.38,s1)*vt*.75);
  float ms0=max(smoothstep(.45,.75,fn0.y)*.85,smoothstep(.66,.8,big*.6+ta.g*.3+.24*exp(-max(vWP.y,0.)*.35)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.1,.115,.055)*(.5+ta.g),ms0*.7);}
#endif
#ifdef FIELD
 {float n1=texture2D(tA,vWP.xz*.021).g,n2=texture2D(tA,vWP.zx*.093+.3).g,n3=texture2D(tN,vWP.xz*.9).w,rr=length(vWP.xz);vec3 gr=mix(vec3(.085,.105,.045),vec3(.2,.21,.1),n2)*(.55+.7*n3),di=mix(vec3(.17,.14,.1),vec3(.34,.29,.22),n2)*(.6+.5*n3);
  float d=smoothstep(.66,.8,n1*.6+n2*.4)*.8;diffuseColor.rgb=mix(gr,di,d);}
#endif
#ifdef AGE
 // 세월: 빗물이 흘러내린 검은 줄, 바랜 얼룩, 아래쪽에 밴 습기
 {float vt=1.-smoothstep(.3,.7,abs(wn.y)),st=texture2D(tA,vec2((vWP.x-vWP.z)*.17+big*.3,vWP.y*.022)).g,s2=texture2D(tA,vec2((vWP.x+vWP.z)*.41,vWP.y*.05+.4)).g;diffuseColor.rgb*=mix(1.,mix(.42,1.12,smoothstep(.42,.72,st*.6+s2*.4)),vt*.85);
 float li=smoothstep(.66,.78,texture2D(tA,q.xz*.9+q.y*.8+.3).g);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.5,.4),li*.35);diffuseColor.rgb*=mix(vec3(.62,.66,.6),vec3(1.),smoothstep(-.1,1.1,vWP.y+big*.8-.4));}
#endif
#ifdef MOSS
 float ms=smoothstep(.45,.8,wn.y*.7+big*.75-.32);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.17,.05)*(.6+ta.g),ms*.75);
#ifdef AGE
 float mb=smoothstep(.5,.72,big*.55+ta.g*.35+.34*exp(-max(vWP.y,0.)*1.4))*(1.-cav*.35);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.12,.135,.06)*(.45+ta.g),mb*.62);
#endif
#endif
#endif
#ifdef GND
 cav*=mix(.5,1.,smoothstep(-.1,1.3,vWP.y));
#endif`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
#ifdef TEX
 roughnessFactor*=rgh;
#endif`).replace('#include <normal_fragment_maps>', `
#ifdef TEX
#ifdef LOCAL
 normal=normalize(mix(normal,normalize(mat3(vX,vY,vZ)*wn),1.));
#else
 normal=normalize((viewMatrix*vec4(wn,0.)).xyz);
#endif
#ifdef DOUBLE_SIDED
 normal*=faceDirection;
#endif
#endif`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
 vec3 vd=normalize(vViewPosition);vec3 ld=directionalLights[0].direction;
#ifdef SSS
 totalEmissiveRadiance+=sssC*directionalLights[0].color*.2*(pow(saturate(dot(vd,-normalize(ld+normal*.35))),2.5)*1.6+saturate(-dot(normal,ld))*.4);
#endif
#ifdef RIM
 totalEmissiveRadiance+=rimC*pow(1.-saturate(dot(normal,vd)),3.5);
#endif`).replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=cav;reflectedLight.indirectSpecular*=cav*cav;reflectedLight.directDiffuse*=mix(1.,cav,.45);');
    if (o.local) { // 움직이는 물체는 자기 좌표로 무늬를 입힌다
      s.vertexShader = s.vertexShader.replace('varying vec3 vWP,vWN;', 'varying vec3 vWP,vWN,vX,vY,vZ;').replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\nvX=normalize(normalMatrix[0]);vY=normalize(normalMatrix[1]);vZ=normalize(normalMatrix[2]);');
      s.fragmentShader = s.fragmentShader.replace('varying vec3 vWP,vWN;', 'varying vec3 vWP,vWN,vX,vY,vZ;');
    }
  };
  return m;
}

/* ───── 형태 도구 ───── */
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function n3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = t => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), L = (a, b, t) => a + (b - a) * t;
  return L(L(L(hash(i, j, k), hash(i + 1, j, k), u), L(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), L(L(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), L(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w);
}
const fb = (x, y, z) => n3(x, y, z) * .6 + n3(x * 2.1, y * 2.1, z * 2.1) * .28 + n3(x * 4.3, y * 4.3, z * 4.3) * .12;
export function rough(g, amp, freq, seed = 0, fn) {
  g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-3); g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = (fb(x * freq + seed, y * freq + seed * 2, z * freq) - .5) * 2 * amp;
    let q = [x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d]; if (fn) q = fn(...q); p.setXYZ(i, ...q);
  }
  g.computeVertexNormals(); return g;
}
const statics = [], still = []; let stale = true;
const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler();
function lay(g, x, y, z, ry = 0, col = '#a9a6a2', rx = 0, rz = 0) {
  g.applyMatrix4(_m.compose(V(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), V(1, 1, 1)));
  const c = new T.Color(col), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
  g.setAttribute('color', new T.BufferAttribute(a, 3)); return g.index ? g : mergeVertices(g);
}
const put = (...a) => statics.push(lay(...a));
let sd = 1;
const slab = (w, h, d, a = .06, st = .3) => rough(new T.BoxGeometry(w, h, d, Math.ceil(w / st), Math.ceil(h / st), Math.ceil(d / st)), a, 1.7, sd += 3.7, (x, y, z) => { // 닳은 모서리
  const ex = Math.max(0, Math.abs(x) - w / 2 + .1), ey = Math.max(0, Math.abs(y) - h / 2 + .1), ez = Math.max(0, Math.abs(z) - d / 2 + .1), k = Math.max(0, Math.hypot(ex, ey, ez) - .1) * .8;
  return [x - Math.sign(x) * k * (ex > 0), y - Math.sign(y) * k * (ey > 0), z - Math.sign(z) * k * (ez > 0)];
});
const pillar = (r, h, broke, st = .3) => rough(new T.CylinderGeometry(r * .88, r, h, st < .3 ? 56 : 40, Math.ceil(h / st)), .05, 1.4, sd += 5.1, (x, y, z) => {
  const a = Math.atan2(z, x), f = 1 - .055 * Math.abs(Math.sin(a * 8)) - .05 * (Math.abs(((y + h / 2) % 1.6) - .8) > .76), top = broke && y > h / 2 - .05 ? (fb(x * 1.5 + sd, 0, z * 1.5) - .4) * 2.2 : 0;
  return [x * f, y + top, z * f];
});
export const boulder = (r, s = 1, d = 3) => rough(new T.IcosahedronGeometry(r, d), r * .42, 1.3 / r, s);

/* ───── 경기장 ───── */
export const RAD = 23, cols = [], spin = [], braziers = [], covers = [];
const stoneM = pbr('#ffffff', { vc: 1, tex: 1, gnd: 1, moss: 1, age: 1, rough: 1, rim: '#c9c2b4', rk: .08, scale: .3, nk: 1.35 }), FRESH = new T.Color('#ead7ba');
/** 닳는 지형지물. 맞은 자리가 파이고(D), 닳은 정도 w 에 따라 가늘어지다 무너진다. 같은 타격이 순서만 바뀌어 와도 결과가 같다 */
class Cover {
  constructor(c, g, hp, extra = []) {
    Object.assign(this, { c, hp, extra, w: 0, stage: 0, c0: { ...c }, tall: !c.box }); this.m = add(g, stoneM); still.push(this.m, ...extra); const n = g.attributes.position.count; this.P = g.attributes.position.array.slice(); this.C = g.attributes.color.array.slice(); this.D = new Float32Array(n);
    this.N = Float32Array.from({ length: n }, (_, i) => n3(this.P[i * 3] * 1.7, this.P[i * 3 + 1] * 1.7, this.P[i * 3 + 2] * 1.7)); this.J = Float32Array.from({ length: n }, (_, i) => n3(this.P[i * 3] * 2.6, 7, this.P[i * 3 + 2] * 2.6) - .5);
    const r = []; for (let i = 0; i < 22; i++) { const a = rnd(TAU), d = (c.r || c.hx) * rnd(.75, 1.75), s = rnd(.09, .36); r.push(lay(boulder(s, i * 3, 1), c.x + Math.sin(a) * d, s * .45, c.z + Math.cos(a) * d, rnd(TAU))); } this.rub = add(mergeGeometries(r), stoneM); this.rub.visible = false; still.push(this.rub); covers.push(this);
  }
  /** p 자리를 d 만큼 때린다. 새로 무너졌으면 true */
  hit(p, d) {
    if (this.stage > 1) return false; const { c, P, D, tall } = this, R = .5 + Math.min(1, d * .014), k = .07 + Math.min(.4, d * .009); let x = p.x - c.x, z = p.z - c.z; const l = Math.hypot(x, z) || 1; if (tall) { x *= .95 / l; z *= .95 / l; } x += c.x; z += c.z;
    for (let i = 0; i < D.length; i++) { const q = Math.hypot(P[i * 3] - x, P[i * 3 + 1] - p.y, P[i * 3 + 2] - z) / R; if (q < 1) D[i] += k * (1 - q * q) * (.45 + this.N[i] * 1.1); }
    this.w = Math.min(1, this.w + d / this.hp); const s = this.w >= 1 ? 2 : tall && this.w >= .5 ? 1 : 0, br = s > this.stage; this.stage = s; this.shape(); return br;
  }
  shape() {
    const { c, c0, P, D, N, J, C, w, stage, tall } = this, g = this.m.geometry, p = g.attributes.position, col = g.attributes.color, cut = stage === 2 ? .3 : stage === 1 ? 2.6 : 99, jag = stage === 2 ? .5 : 1.3;
    for (let i = 0; i < D.length; i++) { const a = i * 3, x = P[a] - c.x, z = P[a + 2] - c.z, l = Math.hypot(x, z) || 1, e = D[i] + w * .34 * Math.max(0, N[i] * 1.6 - .35), k = 1 - Math.min(e / l, .5); let y = P[a + 1]; if (!tall) y -= Math.min(y * .55, e * .8 * (y > .9)); if (y > cut) y = Math.min(y, cut + J[i] * jag); p.setXYZ(i, c.x + x * k, y, c.z + z * k); const f = Math.min(.75, e * 4.5); for (let q = 0; q < 3; q++) col.array[a + q] = C[a + q] + (FRESH.toArray()[q] - C[a + q]) * f; }
    stale = true; p.needsUpdate = col.needsUpdate = true; g.computeVertexNormals(); this.rub.visible = stage > 0; for (const o of this.extra) o.visible = !stage;
    if (tall) { c.r = c0.r * (1 - .16 * w); c.top = [c0.top, 2.7, .4][stage]; } else { c.hx = c0.hx * (1 - .25 * w); c.hz = c0.hz * (1 - .25 * w); c.top = stage ? .38 : c0.top * (1 - .3 * w); }
  }
  /** 연출 화면을 막는 동안 잠깐 감춘다 */
  show(on) { this.m.visible = on; for (const o of this.extra) o.visible = on && !this.stage; }
  reset() { if (!this.w) return; this.w = this.stage = 0; this.D.fill(0); this.shape(); }
}
/* 돌벽: 돌기둥 일곱 개를 이어 붙인 모양을 한 번만 만들고, 벽마다 베껴 쓴다. 점마다 어느 조각(S)에 드는지 미리 정해 두고, 맞으면 조각째 떨어져 나간다 */
let WG = null;
function wallG() {
  if (WG) return WG; const g = mergeGeometries(Array.from({ length: 7 }, (_, i) => lay(boulder(1, i * 7 + 7, 11).scale(.52, 1.65, .5), -1.9 + i * .63, 1.15 + (i % 2) * .25, 0, i, ['#a39787', '#978b7c', '#aa9f90'][i % 3]))), P = g.attributes.position.array, n = P.length / 3, S = new Float32Array(n * 4), cl = .42, h = (x, y, z, k) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 53.3) * 43758.5453; return v - Math.floor(v); };
  for (let i = 1; i < P.length; i += 3) if (P[i] < .7) P[i] = .7 - (.7 - P[i]) * 1.7; // 밑동은 땅속까지 이어진다
  for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a = Math.floor(x / cl), b = Math.floor(y / cl), c = Math.floor(z / cl); let m = 9; for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (let w = -1; w < 2; w++) { const A = a + u, B = b + v, C = c + w, X = (A + h(A, B, C, 1)) * cl, Y = (B + h(A, B, C, 2)) * cl, Z = (C + h(A, B, C, 3)) * cl, d = (X - x) ** 2 + (Y - y) ** 2 + (Z - z) ** 2; if (d < m) { m = d; S.set([X, Y, Z, h(A, B, C, 4)], i * 4); } } }
  return WG = { g, S };
}
let wallM = null;
export class Wall {
  constructor() { const { g, S } = wallG(); this.g = g.clone(); this.S = S; this.P = g.attributes.position.array; this.C = g.attributes.color.array; this.D = new Float32Array(S.length / 4); this.T = new Float32Array(S.length / 4); wallM ||= pbr('#ffffff', { vc: 1, tex: 1, local: 1, rough: 1, scale: .3, nk: 1.15, fine: 1, rim: EC.earth, rk: .1 }); wallM.keep = true; this.m = new T.Mesh(this.g, wallM); this.m.castShadow = this.m.receiveShadow = true; }
  /** 벽 기준 자리 p 를 k(0~1) 만큼 세게 때린다 */
  hit(p, k) {
    const { S, D } = this, R = .62 + .5 * k, B = .9 + .7 * k;
    for (let i = 0; i < D.length; i++) { const a = i * 4, n = S[a + 3], q = Math.hypot(S[a] - p.x, S[a + 1] - p.y, (S[a + 2] - p.z) * .7) / R, u = Math.abs(S[a] - p.x) / B; if (q < 1) D[i] += (.14 + .75 * n) * (1 - q * q * .5); if (u < 1) this.T[i] += (.35 + 1.1 * k) * (1 - u * u) * (.55 + .9 * n); }
    this.shape();
  }
  /** cut: 이 높이보다 위는 무너져 없다 */
  shape(cut = 9) {
    if (cut < 9 && this.low === cut) return; this.low = cut; const nrm = cut === 9 || cut <= .3; // 무너지는 동안에는 가볍게
    const { g, P, C, D, S, T: H } = this, p = g.attributes.position, col = g.attributes.color, f = FRESH;
    for (let i = 0; i < D.length; i++) { const a = i * 3, z = P[a + 2], n = S[i * 4 + 3], lim = Math.min(3 - H[i], cut + (n - .5) * .5), y = P[a + 1], over = y > lim, t = D[i] ? (P[a] - S[i * 4]) * (n - .5) * 1.7 + (y - S[i * 4 + 1]) * (n * 7 % 1 - .5) * 1.7 : 0, d = Math.min(Math.max(0, D[i] + t), Math.abs(z) + .12); p.setXYZ(i, P[a], over ? Math.max(-.1, lim + (y - lim) * .06) : y, z - Math.sign(z) * d); const e = over ? .7 : Math.min(.7, D[i] * 3), v = e ? .55 + .6 * n : 1; col.setXYZ(i, (C[a] + (f.r - C[a]) * e) * v, (C[a + 1] + (f.g - C[a + 1]) * e) * v, (C[a + 2] + (f.b - C[a + 2]) * e) * v); // 조각마다 밝기가 조금씩 다르다
       }
    p.needsUpdate = col.needsUpdate = true; if (nrm) g.computeVertexNormals();
  }
}
setTimeout(wallG, 1500); // 처음 세울 때 멈칫하지 않게 미리 만든다
/** 무너져 떨어지는 기둥 윗도막 */
export const topG = () => mergeGeometries([lay(pillar(.88, 2.2, true), 0, 0, 0), lay(slab(2.2, .45, 2.2), 0, 1.25, 0)]);
export const topM = pbr('#ffffff', { vc: 1, tex: 1, local: 1, rough: 1, scale: .3, nk: 1.15 });
export const EC = { fire: '#ff6a24', water: '#1c8fd0', wind: '#7fe0ae', earth: '#e0a23a', volt: '#ffd62a', dark: '#7b4dff', blood: '#d0142c', wood: '#7f9440', ice: '#a5dcf7', sand: '#bd8842' };
const KEYS = ['fire', 'water', 'wind', 'earth'];
const add = (g, m, x = 0, y = 0, z = 0, p = scene, sh = true) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = sh; p.add(o); return o; };
export const mesh = add;
export { mergeGeometries };
/** 웅덩이가 있는 바닥 칸(한 변 WET)의 왼쪽 위 자리 */
const wet = [], WET = 50 / 64;
let floor, under; const ringC = [], lintels = [];
{
  const circ = (x, z, r, top) => cols.push({ x, z, r, top });
  const box = (x, z, w, d, top, rot = 0) => { cols.push({ x, z, hx: w / 2, hz: d / 2, top, rot, box: 1 }); const n = Math.round(top / .85), h = top / n; if (n === 1) return new Cover(cols.at(-1), lay(slab(w, h, d, .06, .12), x, h / 2, z, rot, '#a5a29e'), 130); for (let i = 0; i < n; i++) put(slab(w - rnd(.12), h, d - rnd(.12)), x, h * (i + .5), z, rot + rnd(-.015, .015), ['#a9a6a2', '#97948f', '#b3afa9'][i % 3]); };
  put(rough(new T.CylinderGeometry(3.4, 3.4, .38, 72, 2), .035, 2), 0, .17, 0, 0, '#a09d99'); circ(0, 0, 3.4, .38);
  put(rough(new T.CylinderGeometry(.95, 1.15, .8, 40, 4), .04, 2), 0, .42, 0); circ(0, 0, 1.1, .8);
  KEYS.forEach((k, i) => {
    const a = i * TAU / 4 + TAU / 8, x = Math.cos(a) * 11, z = Math.sin(a) * 11; circ(x, z, 1.25, 5.4);
    const cc = cols.at(-1), cap = add(lay(slab(2.3, .45, 2.3), x, 5.1, z, a), stoneM), shaft = mergeGeometries([lay(slab(2.5, .4, 2.5, .06, .16), x, .2, z, a), lay(pillar(1, 4.5, false, .14), x, 2.65, z)]);
    const m = pbr(new T.Color(EC[k]).multiplyScalar(.7), { rough: .1, sss: EC[k], sk: .9, rim: EC[k], rk: 1.5, em: EC[k], ei: .28, env: 1.5 }); m.flatShading = true;
    const s = new T.Group(); s.position.set(x, 6.2, z); spin.push(s); // 수정 다발
    for (let j = 0; j < 7; j++) { const h = j ? rnd(.35, .75) : 1.15, q = add(rough(new T.CylinderGeometry(.02, .13 + h * .06, h, 6, 1), .025, 4, i * 9 + j), m, 0, 0, 0, s), b = j / 6 * TAU, t = j ? .55 : 0; q.position.set(Math.cos(b) * t * .42, h * .35 - .25, Math.sin(b) * t * .42); q.rotation.set(Math.sin(b) * t, b, -Math.cos(b) * t); const d = q.clone(); d.scale.y = -.55; d.position.y = -.25 - h * .18; s.add(d); }
    new Cover(cc, shaft, 300, [cap]);
  });
  // 장애물 켜고 끄기: 정면 낮은 담, 옆쪽 높은 벽, 바깥쪽 높은 벽, 낮은 돌덩이. 다시 넣으려면 true 로 바꾼다
  const MAP = { front: false, side: false, outer: false, blocks: true };
  for (const s of [1, -1]) { if (MAP.front) box(0, 9 * s, 4.2, 1, 1.25); if (MAP.side) box(9.5 * s, 0, 1.1, 4.5, 2.6); if (MAP.outer) box(6.5 * s, 15.5 * s, 3.4, 1.1, 2.6, .5); if (MAP.blocks) box(-7 * s, 14.5 * s, 1.8, 1.8, 1.25, .4); if (MAP.blocks) box(16.5 * s, -4 * s, 1.6, 1.6, 1.25, .2); }
  for (let i = 0; i < 44; i++) { const a = i / 44 * TAU; put(slab(3.3, 1.05 + rnd(.35), .95, .09), Math.sin(a) * 24, .5, Math.cos(a) * 24, a + rnd(-.03, .03), i % 3 ? '#a3a09b' : '#8f8c88'); }
  for (let i = 0; i < 16; i++) {
    const a = (i + .5) / 16 * TAU, h = [9, 5.5, 9, 9, 3.2, 9, 7, 4][i % 8], x = Math.sin(a) * 24.4, z = Math.cos(a) * 24.4;
    ringC.push({ x, z, h, a }); put(slab(2.3, 1.3, 2.3), x, .65, z, a); put(pillar(.85, h, h !== 9), x, h / 2 + 1.2, z); if (h === 9) put(slab(2.4, .7, 2.4), x, 10.5, z, a);
    if (h === 3.2) braziers.push(V(x, 4.9, z)); if (h === 5.5) braziers.push(V(x, 7.2, z));
  }
  for (const i of [2, 10]) { const a = (i + 1) / 16 * TAU; lintels.push({ x: Math.sin(a) * 24, z: Math.cos(a) * 24, a, w: 9.4 }); put(slab(9.9, .9, 1.7, .1), Math.sin(a) * 24, 11.25, Math.cos(a) * 24, a); }
  for (let i = 0; i < 130; i++) { // 잔해
    const c = i % 3 ? null : cols[i % cols.length], a = rnd(TAU), d = c ? (c.r || Math.max(c.hx, c.hz)) + rnd(.1, .5) : rnd(21.5, 23.2), s = .06 + Math.random() ** 3 * .34;
    put(boulder(s, i, 1), (c ? c.x : 0) + Math.sin(a) * d, s * .3, (c ? c.z : 0) + Math.cos(a) * d, rnd(TAU));
  }
  still.push(add(mergeGeometries(statics), stoneM));
  statics.length = 0;

  // 바닥: 돌 포장, 원소 문양, 장애물 주변 음영, 웅덩이를 한 장에 굽는다
  const B = cols.map(c => new T.Vector4(c.x, c.z, c.hx || c.r, c.hz || 0)), Q = cols.map(c => c.rot || 0), N = cols.length;
  const FL = `uniform vec4 B[${N}];uniform float Q[${N}];
vec3 pave(vec2 p){float r=length(p),i=floor(r/1.55),n=max(5.,floor(i*4.6)),a=atan(p.y,p.x)/6.2831853+.5+mod(i,2.)*.5/n,f=fract(a*n),k=floor(mod(a*n,n));
 float e=min(min(fract(r/1.55),1.-fract(r/1.55))*1.55,min(f,1.-f)/n*6.2831853*max(r,.6));e+=(tn(p*3.,999.)-.5)*.05;float ch=max(0.,tfbm(p*1.9+3.,999.)-.52)*.75;return vec3(smoothstep(.015+ch*.5,.075+ch,e),h21(vec2(i,k)),i);}
/** 판마다 조금씩 기울고 꺼진 높이 */
float tilt(vec2 p){float r=length(p),i=floor(r/1.55),n=max(5.,floor(i*4.6)),a=atan(p.y,p.x)/6.2831853+.5+mod(i,2.)*.5/n,k=floor(mod(a*n,n));vec2 h=h22(vec2(i,k)+7.)-.5;return ((fract(a*n)-.5)*h.x+(fract(r/1.55)-.5)*h.y)*1.5;}
/** 갈라진 판. 세 장에 한 장꼴 */
float brk(vec2 p,float h){vec2 q=p*.62+vec2(tfbm(p*1.1,999.),tfbm(p*1.1+9.,999.))*.9;return smoothstep(.035,.004,cell(q,999.))*step(.62,h);}
/** 바닥에 새긴 뾰족 아치 띠. 닳아서 군데군데만 남았다 */
float carve(vec2 p){float r=length(p),y=r-13.95;if(y<0.||y>1.55)return 0.;float x=abs(fract(atan(p.y,p.x)/6.2831853*36.)-.5)*r*.17453,d=y<.5?x-.98:length(vec2(x+.62,y-.5))-1.6,m=smoothstep(.045,.015,abs(d))+smoothstep(.035,.01,abs(length(vec2(x,y-.75))-.3))+smoothstep(.035,.01,abs(length(vec2(x,y-.75))-.12))+smoothstep(.03,.01,abs(y-.09));return min(m,1.)*smoothstep(.36,.56,tfbm(p*.5+21.,999.));}
float pud(vec2 p){float n=tfbm(p*.17+40.3,999.);return smoothstep(.565,.6,n)*smoothstep(23.,21.,length(p))*smoothstep(3.3,3.6,length(p));}`;
  const u = { B: { value: B }, Q: { value: Q } };
  const F = matchMedia('(pointer:coarse)').matches ? 2048 : 3072; // PC는 바닥을 더 촘촘히 굽는다
  const flH = bake(F, F, FL + `void main(){vec2 p=(vUv-.5)*50.;vec3 v=pave(p);gl_FragColor=vec4(v.x*(.55+v.y*.35+tilt(p))+tfbm(p*1.4,999.)*.3-brk(p,v.y)*.3*v.x-carve(p)*.32*v.x,0,0,1);}`, u, T.HalfFloatType, false, T.ClampToEdgeWrapping);
  const flN = bake(F, F, NRM + '.55+.4*tfbm(vUv*60.,999.),clamp(1.-a*.55,.3,1.));}', { h: { value: flH }, k: { value: 1.7 * F / 2048 }, px: { value: 1 / F } }, T.UnsignedByteType, true, T.ClampToEdgeWrapping);
  const flA = bake(F, F, FL + `uniform vec3 E[4];void main(){vec2 p=(vUv-.5)*50.;vec3 v=pave(p);float r=length(p),o=1.;
 for(int i=0;i<${N};i++){vec2 d=p-B[i].xy;float D;if(B[i].w>0.){float c=cos(Q[i]),s=sin(Q[i]);d=vec2(c*d.x-s*d.y,s*d.x+c*d.y);D=length(max(abs(d)-B[i].zw,0.));}else D=max(0.,length(d)-B[i].z);o*=1.-.62*exp(-D*2.6);}
 o*=1.-.6*exp(-max(0.,23.5-r)*1.8);
 vec3 a=mix(vec3(.3,.29,.29),vec3(.54,.52,.5),v.y)*mix(.35,1.,v.x);a=mix(a,vec3(.27,.24,.22),smoothstep(.45,.7,tfbm(p*.35+9.,999.))*.5);
 a*=mix(vec3(1.),vec3(1.12,1.,.84),step(.8,fract(v.y*7.3)))*mix(1.,.8,step(.84,fract(v.y*13.7)));a*=1.-.5*brk(p,v.y);a*=1.-.42*carve(p);
 // 틈에 낀 흙과 이끼, 가장자리로 갈수록 번진 이끼, 싸우던 자리의 그을음
 float mo=tfbm(p*.55+61.,999.),fi=tfbm(p*7.,999.);a=mix(a,mix(vec3(.13,.105,.075),vec3(.13,.16,.055),smoothstep(.4,.6,mo)),(1.-v.x)*.8);
 float mz=smoothstep(.5,.66,mo*.72+fi*.3-.035+.16*smoothstep(12.,23.,r)-.05*step(r,12.)+(1.-o)*.2);a=mix(a,vec3(.125,.14,.065)*(.55+fi),mz*.62);
 a*=mix(1.,.62,smoothstep(.62,.76,tfbm(p*.42+130.,999.))*smoothstep(20.,14.,r));
 float q=atan(p.y,p.x)/6.2831853;q=fract(q)*4.;vec3 e=E[int(q)];float g=smoothstep(.02,.04,fract(q))*smoothstep(.98,.96,fract(q));
 float ln=smoothstep(.16,.12,abs(r-15.5))+smoothstep(.05,.03,abs(r-16.05))+smoothstep(.09,.06,abs(r-5.6));a*=1.-.45*clamp(ln,0.,1.)*g*tfbm(p*2.,999.);
 gl_FragColor=vec4(a*o,pud(p));}`, { ...u, E: { value: KEYS.map(k => new T.Color(EC[k])) } }, T.UnsignedByteType, true, T.ClampToEdgeWrapping);
  { const n = 64, rt = new T.WebGLRenderTarget(n, n, { depthBuffer: false }), q = pass(FL + 'void main(){vec2 p=(vUv-.5)*50.;float w=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)w=max(w,pud(p+vec2(x,y)*.4));gl_FragColor=vec4(w);}', u), px = new Uint8Array(n * n * 4); gl.setRenderTarget(rt); q.render(gl); gl.readRenderTargetPixels(rt, 0, 0, n, n, px); gl.setRenderTarget(null); q.dispose(); rt.dispose();
    for (let i = 0; i < n * n; i++) if (px[i * 4]) wet.push([((i % n) / n - .5) * 50, (Math.floor(i / n) / n - .5) * 50]); }
  const fm = new T.MeshStandardMaterial({ roughness: 1 });
  fm.onBeforeCompile = s => { // 7 평면 반사, 8 물결 빛무늬
    Object.assign(s.uniforms, { fA: { value: flA }, fN: { value: flN }, tN: { value: stN }, tA: { value: stA }, time, rT: refl.t, rM: refl.m, rO: refl.on, farT: farS.t, farM: farS.m, farP: farS.px });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec4 vR;uniform mat4 rM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz;vR=rM*vec4(vWP,1.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec4 vR;uniform sampler2D fA,fN,tN,tA,rT;uniform float time,rO;' + CAUS + GOBO + FARL).replace('#include <lights_fragment_begin>', 'float gob=mix(.62,1.22,gobo(vWP,time))*mix(.34,1.,farLit(vWP));' + SUNLIT)
      .replace('#include <map_fragment>', `vec2 fu=vec2(vWP.x,vWP.z)/50.+.5;vec4 fa=texture2D(fA,fu),fn=texture2D(fN,fu),dn=texture2D(tN,vWP.xz*.42),d2=texture2D(tN,vWP.zx*1.7+.3);float wet=fa.a,nr=smoothstep(13.,2.,length(vViewPosition));diffuseColor.rgb*=mix(1.,.6+.46*d2.w,nr);
 diffuseColor.rgb*=fa.rgb*mix(vec3(1.),texture2D(tA,vWP.xz*.42).rgb*1.25,.75);diffuseColor.rgb*=mix(1.,.42,wet);float cs=wet>.01?caustic(vWP.xz*.32,time*.55+23.)*wet:0.;
 vec2 rp=vec2(sin(vWP.x*5.+time*1.9)+sin(vWP.z*7.3-time*2.3+vWP.x*2.),cos(vWP.z*6.1+time*2.1)+sin(vWP.x*8.7+time*1.6))*.0018;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(fn.z*(.7+.3*dn.z),.05,wet);')
      .replace('#include <normal_fragment_maps>', 'vec2 nn=mix((fn.xy-.5)*2.+(dn.xy-.5)*1.1+(d2.xy-.5)*nr*.9,rp*2.,wet);normal=normalize((viewMatrix*vec4(nn.x,1.,nn.y,0.)).xyz);')
      .replace('#include <aomap_fragment>', `float ao=mix(fn.w*dn.w,1.,wet);reflectedLight.indirectDiffuse*=ao;reflectedLight.directDiffuse*=1.+cs*1.6;
 if(wet>.01&&rO>.5){vec3 rv=texture2D(rT,vR.xy/vR.w+rp).rgb;float F=.04+.96*pow(1.-saturate(dot(normal,normalize(vViewPosition))),4.);reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,rv*F,wet);}`);
  };
  floor = add(new T.CircleGeometry(24.8, 96).rotateX(-Math.PI / 2), fm); floor.castShadow = false; floor.renderOrder = ORDER.floor;

  // 둘레: 미로 벽과 무너진 성채
  under = new T.Group(); scene.add(under);
  const iron = pbr('#4a4038', { metal: .9, rough: .6, tex: 1, scale: .9 });
  braziers.forEach(b => add(new T.CylinderGeometry(.75, .3, .5, 20, 1, false), iron, b.x, b.y - .1, b.z)); braziers.forEach((b, i) => torch[i]?.position.set(b.x * .93, b.y + .7, b.z * .93));
}

const LOW = matchMedia('(pointer:coarse)').matches;
/** 담쟁이 그림판: 겹겹이 난 잎. 한 장은 둥근 덤불, 한 장은 늘어진 줄기 */
const VINE = `uniform vec2 G;uniform float hangs;
float leafD(vec2 p){float a=atan(p.x,-p.y);return length(p)-(.34+.1*cos(a*5.)+.12*cos(a));}
void main(){vec4 o=vec4(.085,.09,.034,0.);for(int L=0;L<5;L++){vec2 g=G*(1.+.16*float(L)),id=floor(vUv*g);float sh=.3+.175*float(L);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=id+vec2(x,y),h=h22(c+float(L)*37.+hangs*11.),q=c+.5+(h-.5)*.9,m=q/g;float k=h21(c*1.7+float(L)*13.),ok;
  if(hangs>.5){float cl=floor(m.x*7.),l=.25+.75*h21(vec2(cl,5.));float cx=(cl+.5+.3*sin(m.y*9.+cl*2.))/7.;ok=step(1.-m.y,l*(.75+.25*k))*step(abs(m.x-cx),.07*(1.15-.8*(1.-m.y)/l))*step(.3*(1.-m.y),k)*step(.03,m.x)*step(m.x,.97)*step(m.y,.985);}
  else ok=step(length((m-.5)*vec2(1.,1.08))+.34*(tn(m*6.+20.,99.)-.5)+.12*(h.y-.5),.36)*step(.16,k)*step(.03,m.x)*step(m.x,.97)*step(.03,m.y)*step(m.y,.97);
  if(ok<.5)continue;float an=(h.x-.5)*2.4;vec2 p=(vUv*g-q)/(.95+.5*k);p=vec2(cos(an)*p.x-sin(an)*p.y,sin(an)*p.x+cos(an)*p.y);float d=leafD(p);
  if(d<0.){float v=1.-.28*smoothstep(.035,.0,abs(p.x))-.12*smoothstep(.03,0.,abs(abs(p.x)*.8+p.y*.6-.02));vec3 cc=mix(vec3(.055,.07,.028),vec3(.15,.14,.062),k*k);cc=mix(cc,vec3(.24,.17,.07),step(.93,h.y));o=vec4(cc*sh*v*(.75+.5*smoothstep(0.,-.3,d))*(.85+.4*p.x),1.);}
  else if(d<.05&&o.a>.5)o.rgb*=.75;}}
 gl_FragColor=o;}`;
const clumpT = bake(1024, 1024, VINE, { G: { value: new T.Vector2(15, 15) }, hangs: { value: 0 } }, T.UnsignedByteType, true, T.ClampToEdgeWrapping), strandT = bake(512, 1536, VINE, { G: { value: new T.Vector2(16, 46) }, hangs: { value: 1 } }, T.UnsignedByteType, true, T.ClampToEdgeWrapping);
export const world = buildWorld({ scene, under, pbr, SUN, boulder, rough, low: LOW });
bakeShade(gl, scene, [world.shade, world.ruins, world.rubble], SUN, farS, LOW ? 1024 : 2048);
export const decor = dress({ covers, clumpT, strandT, world, under, scene, pbr, time, SUN, NOISE, cols, ring: ringC, lintels, low: LOW });
still.push(...decor.ivy.children); world.walls.renderOrder = ORDER.wall; world.ruins.renderOrder = world.rubble.renderOrder = ORDER.ruin; world.field.renderOrder = ORDER.field;
for (const g of [decor.clump, decor.moss, decor.strand]) for (const m of g.children) m.renderOrder = ORDER.leaf;

/* ───── 입자 ───── */
const PN = 3000, P = { p: new Float32Array(PN * 3), c: new Float32Array(PN * 4), s: new Float32Array(PN * 3), v: new Float32Array(PN * 3), a: new Float32Array(PN * 6), i: 0 };
const pg = new T.BufferGeometry();
pg.setAttribute('position', new T.BufferAttribute(P.p, 3)); pg.setAttribute('col', new T.BufferAttribute(P.c, 4)); pg.setAttribute('sz', new T.BufferAttribute(P.s, 3)); pg.setAttribute('vel', new T.BufferAttribute(P.v, 3));
for (const k in pg.attributes) pg.attributes[k].setUsage(T.DynamicDrawUsage);
const pts = new T.Points(pg, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { t: { value: puff }, h: { value: 800 } },
  vertexShader: 'attribute vec4 col;attribute vec3 sz,vel;uniform float h;varying vec4 c;varying vec2 r;varying vec3 e;void main(){c=col;r=sz.yz;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;vec2 w=mat3(modelViewMatrix)[0].xy*vel.x+mat3(modelViewMatrix)[1].xy*vel.y+mat3(modelViewMatrix)[2].xy*vel.z;float l=length(w),k=r.y>1.5?1.+min(1.9,l*.17):1.;e=vec3(l>.01?w/l:vec2(0.,1.),k);gl_PointSize=min(sz.x*k*h/max(.15,-p.z),420.)*step(.001,sz.x);}',
  fragmentShader: 'uniform sampler2D t;varying vec4 c;varying vec2 r;varying vec3 e;void main(){vec2 q=gl_PointCoord-.5;if(r.y>1.5){vec2 m=vec2(q.x*e.x-q.y*e.y,q.x*e.y+q.y*e.x);m.y*=e.z*1.05;float o=texture2D(t,vec2(q.x*.7+.5,q.y*.7+.5)+vec2(sin(r.x*3.),cos(r.x*5.))*.14).r,d=length(m)*2.+(o-.42)*2.6,b=smoothstep(.95,.35,d)*c.a;vec3 k=c.rgb*mix(.55,1.2,smoothstep(.3,.7,o));gl_FragColor=vec4(k*b,b*.72);return;}float s=sin(r.x),k=cos(r.x);vec4 x=texture2D(t,mat2(k,-s,s,k)*q*.98+.5);float a=x.a*c.a;gl_FragColor=vec4(c.rgb*(.45+x.r)*a,a*(1.-r.y));}' }));
pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
const _c = new T.Color();
/** 입자 하나. o: k 밝기, g 중력, d 저항, grow 커짐, smoke 연기 */
export function part(x, y, z, vx, vy, vz, col, size, life, o = {}) {
  const i = P.i = (P.i + 1) % PN; _c.set(col).multiplyScalar(o.k ?? 3);
  P.p.set([x, y, z], i * 3); P.v.set([vx, vy, vz], i * 3); P.c.set([_c.r, _c.g, _c.b, o.a ?? .8], i * 4); P.s.set([size, rnd(TAU), o.drop ? 2 : o.smoke ? 0 : 1], i * 3); P.a.set([life, life, o.g ?? 0, o.d ?? 1.5, o.grow ?? 0, o.a ?? .8], i * 6);
}
export function burst(p, col, n, spd, size, life, o = {}) {
  for (let i = 0; i < n; i++) { const a = rnd(TAU), u = rnd(-1, 1), s = Math.sqrt(1 - u * u), v = spd * rnd(.35, 1); part(p.x, p.y, p.z, Math.cos(a) * s * v + (o.vx || 0), (o.up ? Math.abs(u) * 1.4 : u) * v, Math.sin(a) * s * v + (o.vz || 0), col, size * rnd(.6, 1.3), life * rnd(.5, 1), o); }
}
export function clearParts() { P.a.fill(0); P.s.fill(0); }
function stepParts(dt) {
  for (let i = 0; i < PN; i++) {
    const a = i * 6; if (P.a[a] <= 0) continue; const j = i * 3, l = P.a[a] -= dt, k = Math.max(0, l / P.a[a + 1]), f = Math.exp(-P.a[a + 3] * dt);
    P.v[j] *= f; P.v[j + 2] *= f; P.v[j + 1] = P.v[j + 1] * f - P.a[a + 2] * dt; for (let q = 0; q < 3; q++) P.p[j + q] += P.v[j + q] * dt;
    if (P.p[j + 1] < .03 && P.a[a + 2] > 0) { P.p[j + 1] = .03; P.v[j + 1] *= -.35; }
    P.s[j] = k <= 0 ? 0 : P.s[j] * (1 + P.a[a + 4] * dt); P.s[j + 1] += dt * .6; P.c[i * 4 + 3] = P.a[a + 5] * Math.min(1, k * 1.8) * Math.min(1, (1 - k) * 12 + .15);
  }
  for (const k in pg.attributes) pg.attributes[k].needsUpdate = true;
}
/** 흐르는 노이즈로 만든 불길, 바람, 물보라 재질 */
export function energy(a, b, o = {}) {
  return new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: o.solid ? T.NormalBlending : T.AdditiveBlending, forceSinglePass: !o.solid,
    uniforms: { A: { value: HDR(a, o.k ?? 3) }, B: { value: HDR(b, (o.k ?? 3) * .5) }, time, sp: { value: o.speed ?? 2 }, tw: { value: o.twist ?? 0 }, op: { value: 1 }, sc: { value: new T.Vector2(o.sx ?? 6, o.sy ?? 3) }, cut: { value: o.cut ?? .38 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: NOISE + 'uniform vec3 A,B;uniform vec2 sc;uniform float time,sp,tw,op,cut;varying vec2 u;void main(){float x=(u.x+u.y*tw+time*tw*.6)*6.2831853;vec3 q=vec3(cos(x)*sc.x*.3,u.y*sc.y-time*sp,sin(x)*sc.x*.3);float n=fbm(q);float e=smoothstep(0.,.12,u.y)*smoothstep(1.,.35,u.y);float a=smoothstep(cut,cut+.22,n*(.55+.6*e))*e;gl_FragColor=vec4(mix(B,A,smoothstep(.4,.75,n)),a*op);}' });
}

/** 물: 어두운 속, 하늘을 비추는 겉, 공기가 섞여 하얘진 거품. 출렁이는 덩어리와 물줄기에 같이 쓴다
    sc 무늬 크기(둘레, 길이), sp 흐르는 빠르기, amp 출렁임, foam 거품 양, wob 줄기 휘어짐, veil 1이면 거품만 남긴 바깥 물막 */
export function fluid(o = {}) {
  return new T.ShaderMaterial({ transparent: true, depthWrite: !o.veil && !o.thin, side: o.two ? T.DoubleSide : T.FrontSide,
    uniforms: { time, sky: { value: skyT }, S: { value: SUN }, sc: { value: new T.Vector2(o.sx ?? 1.6, o.sy ?? 1.1) }, len: { value: o.len ?? 1 }, sp: { value: o.speed ?? 6 }, amp: { value: o.amp ?? .3 }, foam: { value: o.foam ?? .5 }, wob: { value: o.wob ?? 0 }, tw: { value: o.twist ?? 0 }, veil: { value: o.veil ? 1 : 0 }, op: { value: o.op ?? 1 }, cut: { value: 0 }, arc: { value: new T.Vector2(...(o.arc || [0, 0])) }, bump: { value: o.bump ?? .085 }, flat_: { value: o.flat ? 1 : 0 }, sd: { value: rnd(40) } },
    vertexShader: NOISE + `uniform float time,sp,amp,wob,tw,len,sd,flat_;uniform vec2 sc,arc;varying vec3 W,N,q;varying vec2 u;varying float hh;
void main(){u=uv;vec3 p=position;float a=(uv.x+uv.y*tw)*6.2831853,L=uv.y*len;q=flat_>.5?vec3(uv.x*sc.x*2.,L*sc.y+time*sp,sd):vec3(cos(a)*sc.x,L*sc.y+time*sp,sin(a)*sc.x+sd);
 float n=fbm(q*.8)*2.-1.;hh=n;float e=flat_>.5?1.:smoothstep(0.,.05,uv.y);p+=normal*n*amp*e*2.;
 p.x+=wob*sin(L*1.7+time*sp*1.3+sd)*smoothstep(0.,.25,uv.y);p.y+=wob*.8*cos(L*1.3+time*sp+sd*2.)*smoothstep(0.,.25,uv.y);
 p.xy+=arc*sin(3.14159*pow(uv.y,.85))*min(1.,len/5.);
 vec4 w=modelMatrix*vec4(p,1.);W=w.xyz;N=normalize(mat3(modelMatrix)*(normal/max(vec3(1e-4),vec3(dot(modelMatrix[0].xyz,modelMatrix[0].xyz),dot(modelMatrix[1].xyz,modelMatrix[1].xyz),dot(modelMatrix[2].xyz,modelMatrix[2].xyz)))));gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: NOISE + `uniform sampler2D sky;uniform vec3 S;uniform float time,sp,foam,veil,op,cut,flat_,sd,bump;varying vec3 W,N,q;varying vec2 u;varying float hh;
vec3 sk(vec3 d,float b){return texture2D(sky,vec2(atan(d.z,d.x)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.14159265+.5),b).rgb;}
void main(){vec3 V=normalize(cameraPosition-W),n=normalize(N);if(!gl_FrontFacing)n=-n;
 float w=vn(q*vec3(1.5,1.1,1.5)+fbm(q*.7)*1.6),a=vn(q*vec3(2.6,1.2,2.6)+w*1.4),b=vn(q*vec3(5.2,2.1,5.2)-a*1.6),h=w*.55+a*.35+b*.14;
 vec3 dx=dFdx(W),dy=dFdy(W),r1=cross(dy,n),r2=cross(n,dx);float dt=dot(dx,r1);vec3 g=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2);n=normalize(abs(dt)*n-g*bump/(1.+length(cameraPosition-W)*.05));
 float nv=clamp(dot(n,V),0.,1.),f=min(flat_>.5?1.:.2,.03+.97*pow(1.-nv,5.));vec3 R=reflect(-V,n);
 float end=flat_>.5?smoothstep(1.,.45,length((u-.5)*vec2(2.,2.05))+(w-.5)*.55):smoothstep(1.,.8,u.y);
 float fo=smoothstep(.74-foam*.28,.9-foam*.24,b*.5+a*.36+w*.24+(1.-end)*.22+hh*.14);
 vec3 deep=vec3(.004,.1,.21),thin=vec3(.03,.5,.62);float t=pow(1.-nv,1.6)*.45+smoothstep(.35,.75,h)*.6;
 vec3 c=mix(deep,thin,clamp(t,0.,1.));c+=vec3(.02,.3,.34)*pow(max(dot(-V,S),0.),3.)*.8;c=mix(c,min(sk(R,2.),vec3(2.4)),f*.85);
 c+=vec3(3.4,3.,2.5)*smoothstep(.965,.995,dot(R,S));c+=vec3(.5,.62,.66)*smoothstep(.72,.95,dot(R,normalize(vec3(.3,1.,.2))))*.45;
 vec3 F=vec3(.72,.86,.9)*(.62+.55*max(dot(n,normalize(vec3(-.4,.8,-.2))),0.));c=mix(c,F,fo*mix(.6,.92,min(1.,nv*3.+flat_)));
 float er=smoothstep(cut-.12,cut+.1,h*.75+end*.55-.18);float al=(.86+.14*max(fo,f))*er*smoothstep(.0,.25,end+.12*h);
 if(veil>.5){float z=vn(W*2.6+vec3(0.,time*1.5,sd)),v=smoothstep(.62,.86,b*.42+a*.3+w*.16+z*.34)*smoothstep(.12,.5,nv);al=v*er*end*.45;c=mix(thin*1.3,F,.65);}
 al*=op;if(al<.02)discard;gl_FragColor=vec4(c,al);}` });
}

/** 끓는 불덩이: 겉은 붉고 틈으로 노란 속이 보인다. cut 을 올리면 구멍이 나며 흩어진다. c: 겉, 중간, 속의 색 */
export function plasma(o = {}) {
  return new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time, op: { value: 1 }, cut: { value: o.cut ?? 0 }, k: { value: o.k ?? 1 }, sc: { value: o.sc ?? 2.2 }, amp: { value: o.amp ?? .35 }, sp: { value: o.speed ?? 1.6 }, sd: { value: rnd(50) }, c1: { value: V(...(o.c?.[0] || [.55, .02, 0])) }, c2: { value: V(...(o.c?.[1] || [4.2, .62, .04])) }, c3: { value: V(...(o.c?.[2] || [9, 4.2, .9])) } },
    vertexShader: NOISE + 'uniform float time,sc,amp,sp,sd;varying vec3 o,N,W;void main(){o=position;float n=fbm(position*sc*.8+vec3(sd,-time*sp,0.));vec3 p=position*(1.+amp*(n*2.-1.));N=normalize(normalMatrix*normal);vec4 v=modelViewMatrix*vec4(p,1.);W=normalize(-v.xyz);gl_Position=projectionMatrix*v;}',
    fragmentShader: NOISE + 'uniform float time,sc,sp,op,cut,k,sd;uniform vec3 c1,c2,c3;varying vec3 o,N,W;void main(){float f=abs(dot(normalize(N),normalize(W))),n=fbm(o*sc+vec3(sd,-time*sp,time*.4)),h=n*1.35-.12+f*.3-cut;float a=smoothstep(.12,.34,h+f*.22-.08);vec3 c=mix(c1,c2,smoothstep(.2,.55,h));c=mix(c,c3,smoothstep(.55,.9,h));gl_FragColor=vec4(c*k,a*op);}' });
}
/** 바닥에 갈라진 빛 */
export function cracks(col, k = 5) {
  return new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, uniforms: { op: { value: 1 }, C: { value: HDR(col, k) }, gr: { value: 1 }, time },
    vertexShader: 'varying vec2 u;void main(){u=(uv-.5)*2.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: NOISE + 'uniform vec3 C;uniform float op,gr,time;varying vec2 u;void main(){float r=length(u);vec3 q=vec3(u*9.,3.);float n=vn(q+fbm(q*2.)*1.1),l=smoothstep(.022,.0,abs(n-.5))+.1*smoothstep(.1,.0,abs(n-.5));float g=.7+.3*sin(time*3.+n*20.);gl_FragColor=vec4(C*l*g,smoothstep(gr,gr*.55,r)*op);}' });
}

/* ───── 얼음 ───── */
/** 얼음 뒤에 보일 장면. render 가 얼음을 뺀 화면을 여기에 담아 두면 얼음이 그것을 꺾어서 비춘다 */
const behind = { value: null }, scr = { value: new T.Vector2(1, 1) }; let iceT = -99;
/** 투명한 얼음 재질. 뒤가 꺾여 비치고, 두꺼운 곳은 청록으로 짙어지고, 안에 금과 공기 방울이 떠 있다. slab 은 바닥판 */
export function iceM(o = {}) {
  const m = new T.ShaderMaterial({ transparent: !!o.slab, depthWrite: !o.slab, side: o.slab ? T.DoubleSide : T.FrontSide, polygonOffset: !!o.slab, polygonOffsetFactor: -4, defines: o.slab ? { SLAB: 1 } : {}, uniforms: { behind, scr, t: { value: skyT }, S: { value: SUN }, op: { value: 1 }, thick: { value: o.thick ?? 1 }, milk: { value: o.milk ?? .5 }, bend: { value: o.bend ?? 1 }, ds: { value: o.ds ?? 1 }, gw: { value: 1 }, thin: { value: o.thin ?? .16 }, gr: { value: 1 }, rad: { value: 0 }, hw: { value: 0 } },
    vertexShader: `attribute float h,dl;attribute vec3 bs,ax;uniform float gw,thin;varying vec2 vU;varying float vF;varying vec3 vP,vW,vN,vO,vB;varying float vH;void main(){vec4 p=vec4(position,1.);vec3 n=normal;mat4 M=modelMatrix;vF=0.;vU=vec2(0.);
#ifndef SLAB
 // 자라남: 밑동에서 가는 바늘로 뻗은 다음 굵어진다. dl 이 큰 가지는 나중에 돋는다
 float L2=dot(ax,ax);if(L2>1e-5&&gw<1.){float q=clamp(gw*1.8-dl*.8,0.,1.),al=dot(p.xyz-bs,ax)/L2;vec3 rd=p.xyz-bs-ax*al;p.xyz=bs+ax*al*(1.-pow(1.-q,2.2))+rd*mix(thin,1.,smoothstep(.12,1.,q))*step(.001,q);vF=1.-q;}
#endif
#ifdef USE_INSTANCING
 M=modelMatrix*instanceMatrix;
#endif
 vec4 w=M*p;vW=w.xyz;vN=mat3(M)*n;vP=position*vec3(length(M[0].xyz),length(M[1].xyz),length(M[2].xyz));vO=normalize(transpose(mat3(M))*(w.xyz-cameraPosition));
#ifdef SLAB
 vU=uv*2.-1.;vB=vec3(1.);vH=0.;vP=w.xyz;vO=normalize(w.xyz-cameraPosition);
#else
 vB=color;vH=h;
#endif
 gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: NOISE + `uniform sampler2D behind,t;uniform vec2 scr;uniform vec3 S;uniform float op,thick,milk,bend,ds,gr,rad,hw;varying vec2 vU;varying float vF;varying vec3 vP,vW,vN,vO,vB;varying float vH;
/** 성에의 깃털 무늬: 씨앗마다 방향이 다른 줄기와 60도로 갈라진 잔가지. 줄기 위에서 0 */
float fern(vec2 p){vec2 i=floor(p),f=fract(p),b=vec2(0.);float d=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 q=vec2(x,y),r=q+h22(i+q)*.8+.1-f;float e=dot(r,r);if(e<d){d=e;b=r;id=h21(i+q+3.);}}
 float a=floor(id*6.)*1.0472+.4,c=cos(a),s=sin(a);b=vec2(c*b.x-s*b.y,s*b.x+c*b.y);float an=atan(b.y,b.x);an=abs(mod(an+.5236,1.0472)-.5236);float r=length(b);vec2 u=vec2(cos(an),sin(an))*r;return min(u.y*5.,abs(fract((u.x-u.y*.577)*7.)-.5)*1.5+u.y*.9);}
vec3 env(vec3 n,float l){return textureLod(t,vec2(atan(n.z,n.x)/6.2831853+.5,asin(clamp(n.y,-1.,1.))/3.14159265+.5),l).rgb;}
void main(){
 vec3 N=normalize(vN),I=normalize(vW-cameraPosition);if(dot(N,I)>0.)N=-N;float nv=clamp(-dot(N,I),0.,1.),dist=length(vW-cameraPosition);
 vec3 Q=vP*ds,O=normalize(vO);
 // 안쪽: 시선을 따라 세 겹을 들여다본다. 금은 날카롭고, 뿌연 기운은 결을 따라 흐르고, 방울은 점으로 뜬다
 float crack=0.,haze=0.,bub=0.;for(int i=0;i<3;i++){float d=.06+float(i)*.15;vec3 p=Q+O*d;vec3 w=p*vec3(3.1,1.5,3.1)+float(i)*17.;float n=vn(w+vn(w*2.3)*.7);crack+=smoothstep(.03,0.,abs(n-.5))*(1.-float(i)*.26)*smoothstep(.35,.7,vn(p*1.7+9.));haze+=vn(p*vec3(5.,.9,5.)+4.)*.33;vec3 c=p*13.,ci=floor(c),cf=fract(c)-.5;float r=h31(ci+float(i)*3.);bub+=step(.86,r)*smoothstep(.02+.2*fract(r*31.),.0,length(cf)-.02)*.8;}
 vec3 n2=normalize(N+(vec3(vn(Q*4.),vn(Q*4.+31.),vn(Q*4.+57.))-.5)*.35);
#ifdef SLAB
 // 바닥판: 물결이 아니라 곧게 갈라진 판. 깊이가 다른 금 두 겹과 금마다 번진 흰 서리
 vec2 fl=vW.xz+O.xz*.12;float c1=cell(vW.xz*.34,64.),c2=cell(fl*.95+7.,64.);crack=smoothstep(.03,.004,c1)*1.7+smoothstep(.035,.0,c2)*.7*smoothstep(.35,.65,vn(vec3(vW.xz*.4,3.)));haze=.42+.35*smoothstep(.22,0.,c1)+.3*(fbm(vec3(vW.xz*.6,8.))-.5);n2=normalize(N+(vec3(vn(vec3(floor(vW.xz*1.3),2.)),0.,vn(vec3(floor(vW.xz*1.3),6.)))-.5)*vec3(.02,0.,.02));
 float th=.75*thick,tip=0.,hh=.5;
#else
 float hh=vH,tip=smoothstep(.45,1.,hh),th=thick*mix(.35,1.25,nv)*mix(1.25,.18,tip);
#endif
 // 뒤쪽 장면을 꺾고, 색마다 조금씩 다르게 꺾는다
 vec3 vn3=(viewMatrix*vec4(n2,0.)).xyz;vec2 uv=gl_FragCoord.xy/scr,of=-vn3.xy*bend*.2/(1.+dist*.16)*(.5+.5*min(th,1.));of.x*=scr.y/scr.x;float lod=clamp(haze*2.+th*.9,0.,3.);
 vec3 bg=vec3(textureLod(behind,clamp(uv+of*.94,.002,.998),lod).r,textureLod(behind,clamp(uv+of,.002,.998),lod).g,textureLod(behind,clamp(uv+of*1.07,.002,.998),lod).b);bg=min(bg,vec3(6.));
 vec3 T=exp(-th*vec3(1.05,.26,.17));
 float lit=.5+.5*dot(N,S),back=pow(clamp(dot(I,S),0.,1.),3.);
 vec3 deep=vec3(.015,.15,.21),aqua=vec3(.24,.66,.76),pale=vec3(.68,.94,1.),sc=mix(deep,aqua,lit*lit*.75+.25*hh);sc=mix(sc,pale,tip*.6+back*.4)*(.72+.5*haze);
 float k=clamp(milk*(.08+1.05*smoothstep(.36,.72,haze))*(1.-.45*tip),0.,.95);
 vec3 c=bg*T*1.12*(1.-k)+sc*k;
 c+=vec3(.55,.93,1.)*crack*.3*(.35+lit)+vec3(.8,1.,1.)*bub*.16;
 vec3 R=reflect(I,n2);float F=.09+.91*pow(1.-nv,3.6);c=mix(c,env(R,1.)*vec3(.9,1.02,1.08)*1.25,min(F,.85));c+=vec3(1.,.95,.86)*(pow(max(dot(R,S),0.),240.)*7.+pow(max(dot(R,S),0.),24.)*.32);
#ifndef SLAB
 // 모서리: 가늘고 흰 선과 그 안쪽으로 번지는 빛
 vec3 fw=fwidth(vB)+1e-5,e3=vB/fw;float e=min(e3.x,min(e3.y,e3.z)),eb=min(vB.x,min(vB.y,vB.z)),thin=clamp(14./dist,.25,1.);c+=vec3(.82,.98,1.)*((1.-smoothstep(.3,1.5,e))*.42*thin*smoothstep(.3,.62,vn(Q*2.6+3.))+smoothstep(.1,0.,eb)*.09)*(.45+.75*lit);
 // 밑동과 윗면에 앉은 서리
 float fr=smoothstep(.34,0.,hh+(vn(Q*7.)-.5)*.3)*.7+smoothstep(.55,.95,N.y)*.35*vn(Q*9.);fr*=.55+.6*vn(Q*24.);c=mix(c,vec3(.66,.8,.84)*(.45+.65*lit),clamp(fr,0.,.8));c=mix(c,vec3(.74,.9,.96)*(.5+.65*lit)*(.72+.5*vn(Q*22.)),smoothstep(0.,.8,vF)*.8); // 갓 언 곳은 뿌옇고 차츰 맑아진다
#else
 float fr=smoothstep(.42,.72,fbm(vW*.9))*.72*(.5+.7*vn(vW*16.));c=mix(c,vec3(.62,.8,.85),fr);
 // 번짐: 가장자리가 깃털처럼 갈라지며 나아가고, 갓 언 테두리는 하얗다. rad 는 크기(m), hw 가 있으면 길쭉한 길
 if(rad>0.){float am=min(1.,rad*.3),z=.5+.5*vU.y,b=(gr-z)*rad,mg=hw>0.?min(b,min(b*.55,hw*.86)-abs(vU.x)*hw):(gr-length(vU))*rad;
  vec2 wq=vW.xz+(vec2(vn(vec3(vW.xz*3.,1.)),vn(vec3(vW.xz*3.,7.)))-.5)*.12;float rg=min(fern(wq*1.15),1.)*.6+min(fern(wq*3.1+5.),1.)*.4;mg+=am*((fbm(vec3(vW.xz*.7,5.))-.5)*1.6+.35-rg*1.5);
  float fresh=smoothstep(1.7*am,0.,mg),ln=smoothstep(.45,.05,rg);c=mix(c,vec3(.72,.93,1.)*(.55+.6*ln),clamp(fresh*(.35+.6*ln)+ln*.16,0.,.9));gl_FragColor=vec4(c,op*smoothstep(0.,.1*am,mg)*mix(.94,.45+.5*ln,fresh));return;}
#endif
 vec3 gc=Q*46.;float gl0=step(.9965,h31(floor(gc)))*smoothstep(.4,.1,length(fract(gc)-.5))*pow(max(vn(Q*11.+I*9.),0.),3.);c+=vec3(1.)*gl0*5.;
 gl_FragColor=vec4(c,op);}` });
  m.vertexColors = !o.slab; return m;
}
/** 얼음은 다른 것이 모두 그려진 다음에 따로 그린다 */
export const icy = m => { m.layers.set(1); iceT = time.value; m.userData.g ??= 1; m.onBeforeRender = (r, s, c, q, w) => { if (w.uniforms?.gw) { w.uniforms.gw.value = m.userData.g ?? 1; w.uniformsNeedUpdate = true; } }; return m; };
/** 엘사의 눈꽃: 바닥에 여섯 갈래로 자라나는 서리. gr 0~1 */
export function snowflake(k = 1.6) {
  return new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, uniforms: { op: { value: 1 }, gr: { value: 1 }, k: { value: k } },
    vertexShader: 'varying vec2 u;void main(){u=(uv-.5)*2.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: NOISE + `uniform float op,gr,k;varying vec2 u;float L(vec2 p,vec2 a,vec2 b,float w){vec2 q=b-a;float h=clamp(dot(p-a,q)/dot(q,q),0.,1.);float d=length(p-a-q*h);return smoothstep(w,w*.3,d)+.22*smoothstep(w*5.,0.,d);}
void main(){vec2 q=u+(vec2(vn(vec3(u*7.,1.)),vn(vec3(u*7.,5.)))-.5)*.02;float r=length(q),a=atan(q.y,q.x);a=abs(mod(a+.5236,1.0472)-.5236);vec2 p=vec2(cos(a),sin(a))*r;float s=L(p,vec2(0),vec2(.93,0),.006);
 for(int i=0;i<6;i++){float x=.16+float(i)*.125,l=.26*sin(3.14159*(x*.8+.16))*(i==1||i==4?1.25:.8);vec2 b=vec2(x,0.),e=b+vec2(.5,.866)*l;s+=L(p,b,e,.0045);vec2 m=mix(b,e,.55);s+=.7*L(p,m,m+vec2(l*.34,0.),.0035)+.7*L(p,m,m+vec2(-.5,.866)*l*.24,.0035);}
 s+=.6*L(p,vec2(.3,0.),vec2(.26,.15),.004);float f=smoothstep(.45,.75,fbm(vec3(u*12.,2.)))*.1*smoothstep(1.,.3,r);float g=smoothstep(gr*1.05,gr*.9,r);gl_FragColor=vec4(vec3(.42,.86,1.)*k*(min(s,1.1)*.55+f)*(.6+.5*h21(floor(u*90.))),g*op*smoothstep(1.,.9,r));}` });
}


/** 메인보드에 붙은 그래픽이면 중간 화질로 시작한다 */
function weak() { const c = gl.getContext(), x = c.getExtension('WEBGL_debug_renderer_info'), n = x ? String(c.getParameter(x.UNMASKED_RENDERER_WEBGL)) : ''; return /Intel(?!.*Arc)|Radeon(\(TM\))? (Vega \d+ )?Graphics|Microsoft Basic/i.test(n); }

/* ───── 후처리: 10 입체 안개, 11 발광 번짐, 12 ACES ───── */
/** 아지랑이 자리: 화면 위치 xy, 크기, 세기. fire.js 가 채운다 */
export const heat = { value: [0, 1, 2].map(() => new T.Vector4()) };
export const Q = { level: weak() ? 1 : 2 }, lens = { fov: 60 }, mood = new T.Vector3(1, 1, 1);
let W = 1, H = 1, rt, rf, rb, rr, rc; const cpQ = pass('uniform sampler2D a;void main(){gl_FragColor=vec4(texture2D(a,vUv).rgb,1.);}', { a: { value: null } });
const bloom = new UnrealBloomPass(new T.Vector2(256, 256), .34, .5, 1.3);
/** 안개용 노이즈. vn 과 gobo 의 격자 값을 그림에 담아 두고 한 번에 읽는다 */
const fogN = (() => { const n = 32, t = new T.Data3DTexture(Uint8Array.from({ length: n ** 3 }, () => Math.random() * 256), n, n, n); t.format = T.RedFormat; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; })();
const goboT = bake(256, 256, 'void main(){vec2 i=floor(gl_FragCoord.xy);i-=256.*step(128.,i);gl_FragColor=vec4(fract(sin(dot(i,vec2(41.3,289.1)))*4378.5),0.,0.,1.);}', {}, T.HalfFloatType, false);
const GOBO_T = GOBO.slice(0, GOBO.indexOf('vec2 i=floor')).replace('float gobo', 'float gn(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return texture2D(gT,(i+f+.5)/256.).r;}\nfloat gobo') + 'return smoothstep(.36,.6,gn(q)*.68+.32*gn(q*2.7+5.));}\n';
const fogQ = pass(`
#include <packing>
precision highp sampler3D;uniform sampler3D nT;uniform sampler2D gT;float fn(vec3 p){vec3 i=floor(p),f=fract(p);return texture(nT,(i+f*f*(3.-2.*f)+.5)/32.).r;}
uniform sampler2D dT,sT;uniform mat4 iVP,sM;uniform vec3 C,S,sc;uniform float time;
float lit(vec3 p){vec4 q=sM*vec4(p,1.);vec3 c=q.xyz/q.w;if(any(lessThan(c.xy,vec2(0.)))||any(greaterThan(c.xy,vec2(1.)))||c.z>1.)return 1.;return step(c.z-.002,unpackRGBAToDepth(texture2D(sT,c.xy)));}
${GOBO_T}${FARL}void main(){float z=texture2D(dT,vUv).r;vec4 w=iVP*vec4(vec3(vUv,z)*2.-1.,1.);vec3 p=w.xyz/w.w-C;float D=min(length(p),z>=1.?70.:600.);vec3 d=normalize(p);
 float ph=max(dot(d,S),0.),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 L=vec3(0.);float T=1.;
 vec3 hz=mix(vec3(.105,.12,.135),vec3(.4,.35,.27),pow(ph,4.)),su=sc*(.06+.12*pow(ph,2.)+.14*pow(ph,8.));
 float a=0.;for(int i=0;i<12;i++){float b=D*pow((float(i)+1.)/12.,2.2),t=mix(a,b,j);vec3 q=C+d*t;float n=fn(q*.13+vec3(time*.16,0.,time*.09));
  float k=.0036+.011*exp(-max(q.y,0.)*.5)*smoothstep(.25,.85,n)*1.6+.035*smoothstep(-7.,-24.,q.y+n*7.);float s=exp(-k*(b-a));
  L+=T*(1.-s)*(hz*.8+su*lit(q)*farOne(q)*mix(.15,1.75,gobo(q,time)));T*=s;a=b;}
 gl_FragColor=vec4(L,T);}`, { nT: { value: fogN }, gT: { value: goboT }, farT: farS.t, farM: farS.m, farP: farS.px, dT: { value: null }, sT: { value: null }, iVP: { value: new T.Matrix4() }, sM: { value: sun.shadow.matrix }, C: { value: V() }, S: { value: SUN }, sc: { value: HDR('#ffcf8c', 1.35) }, time });
const mixQ = pass('uniform sampler2D a,f;uniform vec2 px;uniform vec4 ht[3];uniform float time;void main(){vec2 z=vec2(0.);float as=px.y/px.x;for(int i=0;i<3;i++){vec4 h=ht[i];if(h.w>.01){vec2 d=(vUv-h.xy-vec2(0.,h.z*.35))*vec2(as,.75);float k=smoothstep(1.,.15,length(d)/max(h.z,.01))*h.w;if(k>0.){vec3 q=vec3(vUv*vec2(as,1.)*7./max(h.z,.12),time*2.);q.y-=time*5.;z+=(vec2(vn(q),vn(q+19.))-.5)*k*min(h.z,.5)*.045;}}}vec4 g=(texture2D(f,vUv+px)+texture2D(f,vUv-px)+texture2D(f,vUv+vec2(px.x,-px.y))+texture2D(f,vUv+vec2(-px.x,px.y)))*.25;gl_FragColor=vec4(min(texture2D(a,vUv+z).rgb,vec3(40.))*g.a+g.rgb,1.);}', { a: { value: null }, f: { value: null }, px: { value: new T.Vector2() }, ht: heat, time });
const outQ = pass(`uniform sampler2D a;uniform float ex;uniform vec2 px;uniform vec3 md;
vec3 aces(vec3 c){const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=A*(c*ex/.6);c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(B*c,0.,1.);}
#define T(u) aces(texture2D(a,u).rgb*md*vg)
void main(){vec2 q=vUv-.5;float vg=1.-dot(q,q)*.75;vec3 c=T(vUv),n=T(vUv+vec2(0,px.y)),s=T(vUv-vec2(0,px.y)),e=T(vUv+vec2(px.x,0)),w=T(vUv-vec2(px.x,0));
 vec3 lo=min(c,min(min(n,s),min(e,w))),hi=max(c,max(max(n,s),max(e,w))),k=-sqrt(clamp(min(lo,1.-hi)/max(hi,vec3(1e-4)),0.,1.))*.15; // 대비에 맞춰 또렷하게(CAS)
 c=clamp((c+(n+s+e+w)*k)/(1.+4.*k),0.,1.);{float l=dot(c,vec3(.2126,.7152,.0722));c*=mix(vec3(.9,1.,1.13),vec3(1.05,1.,.93),smoothstep(.02,.38,l));c=max(mix(vec3(l),c,1.08),0.);c=mix(c,c*c*(3.-2.*c),.22);} // 그늘은 차갑게, 볕은 따뜻하게
 c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));gl_FragColor=vec4(c+(h21(gl_FragCoord.xy)-.5)/255.,1.);}`, { a: { value: null }, ex: { value: 1.08 }, md: { value: mood }, px: { value: new T.Vector2() } });
export function resize() {
  // 화면이 가진 점 수에 맞춰 그리되, 큰 화면은 총 점 수로 묶고 느린 기기도 일정 아래로는 흐려지지 않게 한다
  const l = Q.level, d = devicePixelRatio || 1, fit = Math.sqrt([1.3e6, LOW ? 1.9e6 : 2.6e6, 3.7e6][l] / (innerWidth * innerHeight)), pr = Q.pix ? Math.min(1, 288 / Math.min(innerWidth * .62, innerHeight)) : Math.max(Math.min(d, [1.5, 2, 2.5][l], fit) * (Q.scale || 1), Math.min(.75, d)); W = Math.max(2, Math.round(innerWidth * pr)); H = Math.max(2, Math.round(innerHeight * pr));
  gl.setPixelRatio(1); gl.setSize(W, H, false); [rt, rf, rb, rr, rc].forEach(r => { r?.depthTexture?.dispose(); r?.dispose(); });
  const O = { type: T.HalfFloatType, depthBuffer: false };
  rt = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: [0, 2, pr > 1.3 ? 2 : 4][l], depthTexture: new T.DepthTexture(W, H, T.UnsignedIntType) });
  rf = new T.WebGLRenderTarget(W >> (l ? 1 : 2), H >> (l ? 1 : 2), O); rb = new T.WebGLRenderTarget(W, H, O); rr = new T.WebGLRenderTarget(W >> 1, H >> 1, { type: T.HalfFloatType });
  rc = new T.WebGLRenderTarget(W >> 1, H >> 1, { ...O, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); behind.value = rc.texture; scr.value.set(W, H);
  bloom.setSize(W >> (l < 2), H >> (l < 2)); refl.t.value = rr.texture; refl.on.value = l === 2 ? 1 : 0; pts.material.uniforms.h.value = H * .9;
  cam.aspect = innerWidth / innerHeight; cam.fov = clamp(2 * Math.atan(Math.tan(50 * Math.PI / 180) / cam.aspect) * 180 / Math.PI, 60, 88); cam.updateProjectionMatrix(); lens.fov = cam.fov;
  const s = [1024, 2048, 2048][l]; if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.setScalar(s); sun.shadow.map?.dispose(); sun.shadow.map = null; }
}
const mc = new T.PerspectiveCamera(), bias = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), _d = V(), _u = V();
const _s = new T.Vector4();
/** 화면에 보이는 웅덩이를 감싸는 네모(0~1). 안 보이면 null. 반사는 이 안만 그린다 */
function wetBox(p) {
  let a = 1, b = 1, c = 0, d = 0; for (const [x, z] of wet) { let l = 9, r = -9, t = -9, u = 9; for (let i = 0; i < 4; i++) { _s.set(x + (i & 1) * WET, 0, z + (i >> 1) * WET, 1).applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix); if (_s.w < .1) { if (_s.z > -9) { l = -1; r = 1; u = -1; } continue; } const X = _s.x / _s.w, Y = _s.y / _s.w; l = Math.min(l, X); r = Math.max(r, X); u = Math.min(u, Y); t = Math.max(t, Y); }
    if (l > 1 || r < -1 || u > 1 || t < -1) continue; a = Math.min(a, l * .5 + .5); c = Math.max(c, r * .5 + .5); b = Math.min(b, u * .5 + .5); d = Math.max(d, t * .5 + .5); }
  if (c <= a || d <= b) return null; a = clamp(a - .02, 0, 1); b = clamp(b - .02, 0, 1); return p.set(a, b, clamp(c + .02, 0, 1) - a, clamp(d + .02, 0, 1) - b);
}
const box = new T.Vector4();
/* 해 그림자. 움직이지 않는 것(still)의 그림자는 한 번 그려 두고(kept), 매 프레임 그 위에 움직이는 것만 얹는다. 돌기둥이 닳으면(stale) 다시 그린다 */
const tiny = new T.WebGLRenderTarget(1, 1), clear = gl.clear.bind(gl); let kept = null;
function copyDepth(a, b) { const c = gl.getContext(), fb = r => gl.properties.get(r).__webglFramebuffer, n = a.width; c.bindFramebuffer(c.READ_FRAMEBUFFER, fb(a)); gl.state.bindFramebuffer(c.DRAW_FRAMEBUFFER, fb(b)); c.blitFramebuffer(0, 0, n, n, 0, 0, n, n, c.COLOR_BUFFER_BIT | c.DEPTH_BUFFER_BIT, c.NEAREST); c.bindFramebuffer(c.READ_FRAMEBUFFER, fb(b)); }
gl.clear = (...a) => kept && !stale && gl.getRenderTarget() === sun.shadow.map ? copyDepth(kept, sun.shadow.map) : clear(...a);
function keepShade() {
  if (!stale && kept?.width === sun.shadow.mapSize.x && sun.shadow.map) return; stale = true; const off = []; scene.traverse(o => { if (o.castShadow && !o.isLight) { off.push(o); o.castShadow = false; } }); for (const o of still) o.castShadow = true;
  gl.shadowMap.needsUpdate = true; gl.setRenderTarget(tiny); gl.render(scene, mc); const n = sun.shadow.mapSize.x; if (kept?.width !== n) { kept?.dispose(); kept = new T.WebGLRenderTarget(n, n, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }); }
  gl.setRenderTarget(kept); copyDepth(sun.shadow.map, kept); gl.setRenderTarget(null); for (const o of off) o.castShadow = true; for (const o of still) o.castShadow = false; stale = false;
}
/* 셰이더는 그것을 쓰는 재질이 모두 사라지면 지워져서, 같은 마법을 다시 쓸 때 또 만드느라 화면이 멈칫한다. 셰이더마다 재질 하나를 버리지 않고 붙잡아 둔다 */
const pinned = new Set();
function pin() {
  if (gl.info.programs.length === pinned.size) return;
  scene.traverse(o => { for (const m of [].concat(o.material || [])) for (const p of gl.properties.get(m).programs?.values() || []) if (!pinned.has(p)) { pinned.add(p); m.dispose = () => {}; } });
}
const seen = new WeakSet();
/** 장면에 새로 들어온 재질의 셰이더를 화면을 멈추지 않고 미리 만든다 */
export function warm() { for (const o of [...scene.children]) { let n = 0; o.traverse(q => { for (const m of [].concat(q.material || [])) if (!seen.has(m)) { seen.add(m); n = 1; } }); if (n) gl.compile(o, cam, scene); } pin(); }
/** own: 반사에만 보이는 내 몸 */
export function render(dt, view, own) {
  stepParts(dt); scene.updateMatrixWorld(); keepShade(); gl.shadowMap.needsUpdate = true;
  if (refl.on.value && wetBox(box)) {
    rr.scissorTest = true; rr.scissor.set(Math.floor(box.x * rr.width), Math.floor(box.y * rr.height), Math.ceil(box.z * rr.width), Math.ceil(box.w * rr.height));
    const p = cam.getWorldPosition(mc.position); cam.getWorldDirection(_d); _u.set(0, 1, 0).applyQuaternion(cam.getWorldQuaternion(_q)); p.y *= -1; _d.y *= -1; _u.y *= -1;
    mc.up.copy(_u); mc.lookAt(_d.add(p)); mc.updateMatrixWorld(); mc.projectionMatrix.copy(cam.projectionMatrix); mc.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    refl.m.value.copy(bias).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
    const vv = view?.visible, ov = own?.visible; const dc = [decor.ivy, decor.grass, decor.clump, decor.strand, world.rubble, world.beams, decor.motes, decor.fall, decor.birds]; dc.forEach(o => { o.visible = false; }); floor.visible = under.visible = false; if (view) view.visible = false; if (own) own.visible = true; refl.t.value = null; lite.value = 1;
    gl.setRenderTarget(rr); gl.clear(); gl.render(scene, mc); refl.t.value = rr.texture; lite.value = 0; floor.visible = under.visible = true; dc.forEach(o => { o.visible = true; }); if (view) view.visible = vv; if (own) own.visible = ov;
  }
  gl.setRenderTarget(rt); gl.clear(); gl.render(scene, cam);
  if (time.value - iceT < 12 && time.value >= iceT) { cpQ.material.uniforms.a.value = rt.texture; gl.setRenderTarget(rc); cpQ.render(gl); gl.setRenderTarget(rt); gl.autoClear = false; cam.layers.set(1); gl.render(scene, cam); cam.layers.set(0); gl.autoClear = true; }
  pin();
  const f = fogQ.material.uniforms; f.dT.value = rt.depthTexture; f.sT.value = sun.shadow.map.texture; cam.getWorldPosition(f.C.value); f.iVP.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
  gl.setRenderTarget(rf); fogQ.render(gl);
  const m = mixQ.material.uniforms; m.a.value = rt.texture; m.f.value = rf.texture; m.px.value.set(.5 / rf.width, .5 / rf.height); gl.setRenderTarget(rb); mixQ.render(gl);
  bloom.render(gl, null, rb, dt, false);
  outQ.material.uniforms.a.value = rb.texture; outQ.material.uniforms.px.value.set(1 / W, 1 / H); gl.setRenderTarget(null); outQ.render(gl);
}
resize();
