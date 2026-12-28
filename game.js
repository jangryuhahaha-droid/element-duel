// 규칙, 마법, 조작, AI, 온라인 대전, 화면 표시
import * as FIST from './fist.js';
import { T, V, warm, clearParts, rnd, clamp, TAU, scene, cam, time, flash, pbr, energy, boulder, mesh, part, burst, render, resize, Q, RAD, cols, spin, braziers, torch, keyL, EC, fluid, puff, lens, covers, topG, topM, plasma, cracks, mood, Wall } from './gfx.js';
import { jet, rope, blob, brook, wyrm } from './water.js';
import { fire, palm, embers, fireball, flame, burn, comet, trail, orb, blaze, pillar, haze, stepFire } from './fire.js';
import { play, start, listen, volume, song, duck, hush, sound } from './sound.js';
import { glyph, mouse } from './icons.js';
import volt from './volt.js';
import dark from './dark.js';
import blood from './blood.js';
import wood from './wood.js';
import ice from './ice.js';
import sand from './sand.js';
/** 나중에 더한 원소: 파일 하나에 수치, 마법, 궁극기, 효과, AI 가 다 들어 있다 */
const MORE = { volt, dark, blood, wood, ice, sand };
import { CHARGE, RAISE, SEAL, mage, pose, reset, castPose, KICK, HIT, people, COMBOS, READY } from './body.js';
const $ = id => document.getElementById(id), UP = V(0, 1, 0), DT = 1 / 60;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const touch = matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
document.body.classList.toggle('touch', touch);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('duel.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('duel.' + k, JSON.stringify(v)); } catch { /* 저장 불가 */ } } };

/* ═════ 원소와 마법: 수치는 여기서 바꾼다 (이름, 설명, 재사용 초). 아이콘은 icons.js ═════ */
const KEYS = ['fire', 'water', 'wind', 'earth'];
const EL = { // 마법 순서: 좌클릭, Q, E, F, Shift, R, X
  fire: { n: 'Fire', c: '#ff8a4a', hp: 360, spd: 6.6, beats: 'wind', about: 'Slow to strike, brutal when it lands. Strong against Wind.', sk: [
    ['Flame Combo', 'Left, right, then a huge two-handed fireball', 2.6],
    ['Fire Pillar', 'Flames burst from the ground you aim at', 4.5],
    ['Firebirds', 'Three birds that chase the enemy', 5],
    ['Great Fireball', 'Gather fire overhead and hurl it', 5.5],
    ['Blazing Dash', 'Rush forward and leave a trail of fire', 4],
    ['Meteor', 'Call a giant meteor from the sky', 0],
    ['Flame Slash', 'A wide crescent of fire. Jump to dodge', 8.5]] },
  water: { n: 'Water', c: '#35a5e6', hp: 430, spd: 6.4, beats: 'fire', about: 'Pushes and pulls with heavy streams. Strong against Fire.', sk: [
    ['Torrent Combo', 'Two thick jets, then a spiraling torrent', 2.4],
    ['Water Prison', 'Traps the enemy in water for a moment', 6],
    ['Water Whip', 'Sweeps wide and drags the enemy in. Jump to dodge', 5],
    ['Water Cannon', 'A massive stream that shoves the enemy back', 4],
    ['Riptide', 'Ride a wave. The wet trail slows the enemy', 4],
    ['Tsunami', 'A wave over the whole arena. Hide behind a pillar', 0],
    ['Water Dragon', 'A dragon of water hunts the enemy and bites', 8.5]] },
  wind: { n: 'Wind', c: '#8fe3b4', hp: 410, spd: 7.5, beats: 'earth', about: 'The fastest. Hold jump to glide. Strong against Earth.', sk: [
    ['Wind Combo', 'Two cuts, then a crossed blade', 2.2],
    ['Gust', 'Blows the enemy away and sends magic back', 4.5],
    ['Air Cannon', 'Swells up and launches the enemy', 3],
    ['Vacuum', 'Sucks everything in, then bursts', 6.5],
    ['Leap', 'Jump high into the air', 3],
    ['Tempest', 'A giant tornado chases the enemy', 0],
    ['Boomerang Blade', 'A blade that flies out and back. Can hit twice', 8]] },
  earth: { n: 'Earth', c: '#e5b04c', hp: 380, spd: 6.2, beats: 'water', about: 'Slow, heavy and hard to push. Strong against Water.', sk: [
    ['Rock Combo', 'Two rocks, then a boulder. Aim a little high', 2.9],
    ['Earth Spikes', 'Spikes race along the ground', 4.5],
    ['Stone Wall', 'Raise a wall. Stand close and attack to kick it away', 6],
    ['Rock Armor', 'Take half damage for 5 seconds. Water wears it down', 8.5],
    ['Charge', 'Ram the enemy into the air', 4.5],
    ['Titan Fists', 'Three giant punches. Jump over the spikes', 0],
    ['Rolling Boulder', 'Roll a house-sized boulder at the enemy', 8.5]] }
};
for (const [k, m] of Object.entries(MORE)) { KEYS.push(k); EL[k] = m.el; }
const ULT = 5, SK = 7, KEYN = ['Click', 'Q', 'E', 'F', 'Shift', 'R', 'X'], ROW = [0, 1, 2, 3, 4, 6, 5]; // ROW: 화면에 보이는 순서
// 마법마다 쓰는 몸동작 (body.js 의 POSE 번호)
const ACT = { fire: [0, 2, 4, -1, 5, 6, 13], water: [0, 0, 13, 1, 5, 6, 1], wind: [0, 1, 1, 3, 2, 6, 13], earth: [0, 2, 2, 3, 5, 6, 1] };
const SPEC = { // v 속도, d 피해, r 크기, g 낙하, mag 상대 쪽으로 살짝 휘는 정도
  fire: { v: 50, d: 18, r: .42, mag: .5, splash: 2.2, burn: 2 }, water: { v: 66, d: 10.4, r: .4, mag: .5, big: 2.6, push: 5 }, wind: { v: 60, d: 8.3, r: .42, mag: .5 },
  earth: { v: 54, d: 18.5, r: .52, g: 9, mag: .42, splash: 1.4 }, trap: { v: 30, d: 14, r: .55, trap: 1.3 },
  bird: { v: 17, d: 13, r: .34, burn: 1.5, home: 2.4 }, mega: { v: 21, d: 31, r: .8, splash: 3.4, burn: 2 }, orb: { v: 25, d: 20, r: .7, push: 15, up: 5 }
};
// 기본 공격 3연타: g 타격 사이 초, w 휘두르기 시작해 쏠 때까지 초. 세 번째 뒤에 쉬는 시간은 위 표의 재사용 초
const COOL = 1.3;
const COMBO = { fire: { g: .52, w: [.13, .13, .23] }, water: { g: .48, w: [.13, .13, .22] }, wind: { g: .42, w: [.095, .095, .17] }, earth: { g: .64, w: [.17, .17, .29] } }, BIG = 1.6;
for (const k in EL) for (const i of [1, 2, 3, 4, 6]) EL[k].sk[i][2] = Math.round(EL[k].sk[i][2] * COOL * 2) / 2; // 기술 재사용 시간 전체를 한 번에 조절한다
for (const k in MORE) { ACT[k] = MORE[k].act; COMBO[k] = MORE[k].combo; Object.assign(SPEC, MORE[k].spec); }
const DIFF = {
  easy: { n: 'Easy', err: .1, lead: .3, turn: 4, fire: .5, dodge: .15, dmg: .75 },
  normal: { n: 'Normal', err: .05, lead: .8, turn: 7, fire: .8, dodge: .45, dmg: 1 },
  hard: { n: 'Hard', err: .022, lead: 1, turn: 12, fire: 1, dodge: .85, dmg: 1 }
};
const DMG = .55, ULTX = 2.5, WINS = 1, ROUND = 180, COUNT = 3.3, ADV = 1.06;

const S = { ph: 'menu', mode: '', el: KEYS.includes(store.get('el')) ? store.get('el') : 'fire', dif: DIFF[store.get('dif')] ? store.get('dif') : 'normal', sens: store.get('sens', 1), vol: store.get('vol', .7), mus: store.get('mus', .5), rn: 0, mn: 0, sc: [0, 0], left: ROUND, t: 0, shake: 0, paused: false, auto: false };
let me = null, foe = null, net = null;

/* ═════ 소리: 파일과 재생은 sound.js, 여기서는 무엇이 언제 나는지만 정한다 ═════ */
const audio = start, sfx = (n, p, o) => drilling ? undefined : play(n, p, o);
listen(at => { const d = at.distanceTo(cam.position); return [d, clamp(V().copy(at).sub(cam.position).normalize().dot(V(1).applyQuaternion(cam.quaternion)), -1, 1) * Math.min(1, d / 3) * .75]; });
const SND = {
  cast: (k, big, p) => sfx(k === 'earth' && big ? 'charge_e' : big && k === 'fire' ? 'firebig' : big && k !== 'earth' ? k + 'big' : k, p, big && k === 'fire' ? { v: .55, r: 1.35, d: .9 } : big ? { v: .95 } : { v: .9 }),
  splash: (p, k) => sfx(k > 1 ? 'splashbig' : 'splash', p), trap: p => { sfx('caught', p); }, whip: p => sfx('whip', p), cannon: p => sfx('cannon', p), rush: p => sfx('rush', p),
  boom: p => sfx('firebig', p), hit: big => sfx('hit', null, { v: big ? 1.15 : .8, r: big ? .85 : 1.05, gap: .06 }), hurt: () => sfx('hurt', null, { gap: .1 })
};

/* ═════ 충돌 ═════ */
function near(c, x, z) { // 가장 가까운 바깥 방향과 거리(안이면 음수)
  let dx = x - c.x, dz = z - c.z;
  if (!c.box) { const l = Math.hypot(dx, dz) || 1e-4; return [dx / l, dz / l, l - c.r]; }
  const a = Math.cos(c.rot), b = Math.sin(c.rot), lx = a * dx - b * dz, lz = b * dx + a * dz, qx = Math.abs(lx) - c.hx, qz = Math.abs(lz) - c.hz; let nx, nz, d;
  if (qx > 0 && qz > 0) { d = Math.hypot(qx, qz); nx = Math.sign(lx) * qx / d; nz = Math.sign(lz) * qz / d; } else if (qx > qz) { d = qx; nx = Math.sign(lx) || 1; nz = 0; } else { d = qz; nx = 0; nz = Math.sign(lz) || 1; }
  return [a * nx + b * nz, -b * nx + a * nz, d];
}
function floorAt(x, z, y, r = .2) { let h = 0; for (const c of cols) if (c.top > h && y >= c.top - .42 && near(c, x, z)[2] < r) h = c.top; return h; }
/** p 에서 u 쪽으로 l 만큼 간 자리가 반경 R 안에 들도록 u 를 가장 적게 돌린다. 큰 마법이 결투장 벽 속에서 솟지 않게 한다 */
function inside(p, u, l, R) {
  const P = Math.hypot(p.x, p.z); if (P < .01) return u.clone(); const ox = p.x / P, oz = p.z / P, c = Math.max(-1, (R * R - P * P - l * l) / (2 * P * l)); if (u.x * ox + u.z * oz <= c) return u.clone();
  const s = Math.sqrt(1 - c * c) * (Math.sign(ox * u.z - oz * u.x) || 1); return V(ox * c - oz * s, 0, oz * c + ox * s);
}
/** 자리 p 를 반경 R 안으로 당긴다 */
const within = (p, R) => { const k = Math.hypot(p.x, p.z) / R; if (k > 1) { p.x /= k; p.z /= k; } return p; };
const solid = (p, r = 0) => p.y < r * .5 || cols.some(c => p.y < c.top + r * .5 && near(c, p.x, p.z)[2] < r) || (p.y < 1.2 && Math.hypot(p.x, p.z) > RAD + .5);
const inBody = (f, p, r) => { const y = clamp(p.y, f.pos.y + .35, f.pos.y + 1.6); return Math.hypot(p.x - f.pos.x, p.y - y, p.z - f.pos.z) < r + .42; };
function march(o, d, max, f) { const p = o.clone(); for (let t = 0; t < max; t += .3) { p.addScaledVector(d, .3); if (f && f.hp > 0 && inBody(f, p, .05)) return p; if (solid(p) || Math.hypot(p.x, p.z) > 60) return p; } return p; }
function sees(a, b) { const o = eye(a), d = eye(b).sub(o), l = d.length(); d.divideScalar(l); const p = o.clone(); for (let t = .5; t < l; t += .5) { p.addScaledVector(d, .5); if (solid(p)) return false; } return true; }
const eye = f => V(f.pos.x, f.pos.y + 1.6, f.pos.z);
const dirOf = (yaw, pitch) => V(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
const other = f => f === me ? foe : me;
/** 어깨너머 카메라 자리. 벽이 있으면 앞으로 당긴다 */
function shoulder(f, dist = 2.9) {
  const d = dirOf(f.yaw, f.pitch), r = V(Math.cos(f.yaw), 0, -Math.sin(f.yaw)), p = V(f.pos.x, f.pos.y + 1.72, f.pos.z), blocked = q => cols.some(c => q.y < c.top + .15 && near(c, q.x, q.z)[2] < .22);
  let side = 0; while (side < .72) { p.addScaledVector(r, .12); side += .12; if (blocked(p)) { p.addScaledVector(r, -.12); break; } }
  let l = 0; const q = p.clone(); while (l < dist) { q.addScaledVector(d, -.12); if (blocked(q) || q.y < .25) break; l += .12; }
  return { p: p.addScaledVector(d, -l), d, l };
}
/** 화면 가운데가 가리키는 곳을 향해 마법사 손에서 쏜다 */
function aimOf(f) {
  const o = eye(f); if (f !== me || S.auto) { const d = dirOf(f.yaw, f.pitch); return { o, d, p: march(o, d, 60, other(f)) }; }
  const c = shoulder(f), p = march(c.p.clone().addScaledVector(c.d, c.l + .5), c.d, 60, other(f)), d = p.clone().sub(o), t = other(f);
  if (t.hp > 0 && !(t.veil > 0)) { const e = V(t.pos.x, t.pos.y + 1.05, t.pos.z), u = V().subVectors(e, c.p).dot(c.d), q = c.p.clone().addScaledVector(c.d, u); // 조준점이 상대 바로 옆이면 상대가 있는 거리를 겨눈다. 안 그러면 손과 카메라가 떨어진 만큼 옆으로 샌다
    if (u > 3 && u < 45 && p.distanceTo(c.p) > u - 1.2 && q.distanceTo(e) < .9 + u * .025) { const g = V().subVectors(e, q); p.copy(q).addScaledVector(g, Math.min(1, .55 / (g.length() || 1))); d.subVectors(p, o); } }
  return d.length() < 1.6 ? { o, d: c.d, p } : { o, d: d.normalize(), p };
}

/* ═════ 마법사 ═════ */
function fighter(k, side, sim, name) {
  const f = { k, el: EL[k], sim, name, side, pos: V(), vel: V(), yaw: 0, pitch: 0, hp: EL[k].hp, cd: Array(SK).fill(0), ult: 0, in: { x: 0, z: 0, jump: false, b: Array(SK).fill(0) }, model: mage(k), walk: 0, cast: 0 };
  scene.add(f.model); return f;
}
function place(f) {
  f.pos.set(0, 0, f.side ? -17 : 17); f.vel.set(0, 0, 0); f.yaw = f.side ? Math.PI : 0; f.pitch = 0; f.hp = f.el.hp; f.cd = Array(SK).fill(0); f.armor = f.root = f.slow = f.burn = f.dash = f.free = f.busy = f.hits = f.rest = f.want = f.heavy = 0; f.wind = null; f.air = false; f.fall = f.hide = f.veil = f.haste = f.orbs = f.pats = f.edge = f.bindFx = 0;
  f.model.visible = true; f.in = { x: 0, z: 0, jump: false, b: Array(SK).fill(0) }; f.buf = []; reset(f.model);
}
function stepFighter(f, dt) {
  for (let i = 0; i < SK; i++) f.cd[i] = Math.max(0, f.cd[i] - dt);
  if (f.veil > 0) f.veil -= dt; if (f.haste > 0) f.haste -= dt; if (!f.sim) return;
  const I = f.in, on = S.ph === 'play' && f.hp > 0, w = on && f.root <= 0 && !(f.kt > 0); f.kt = Math.max(0, (f.kt || 0) - dt);
  let l = Math.hypot(I.x, I.z); const k = l > 1 ? 1 / l : 1, x = I.x * k, z = I.z * k, sp = f.el.spd * (f.slow > 0 ? .55 : 1) * (f.veil > 0 || f.haste > 0 ? 1.25 : 1) * (f.heavy > 0 ? .7 : 1) * (l ? 1 - .1 * Math.abs(x) / (Math.hypot(x, z) || 1) * (z > -.1) - .14 * Math.max(0, z) : 1), c = Math.cos(f.yaw), s = Math.sin(f.yaw);
  let tx = w ? (c * x + s * z) * sp : 0, tz = w ? (-s * x + c * z) * sp : 0;
  if (f.dash > 0) { f.dash -= dt; f.vel.x = f.dv.x; f.vel.z = f.dv.z; f.vel.y = Math.max(f.vel.y, 0); }
  else { const g = 1 - Math.exp(-dt * (f.free > 0 ? 1.2 : f.air ? 4 : 13)); f.vel.x += (tx - f.vel.x) * g; f.vel.z += (tz - f.vel.z) * g; }
  f.free = Math.max(0, f.free - dt);
  if (w && I.jump && !f.air) { f.vel.y = 7.6; f.air = true; sfx('jump', f.pos, { v: f === me ? 1 : .6 }); }
  f.vel.y -= 20 * dt; if (f.k === 'wind' && I.jump && f.vel.y < -2.4 && on) f.vel.y = -2.4;
  f.pos.addScaledVector(f.vel, dt);
  for (let n = 0; n < 2; n++) for (const q of cols) if (f.pos.y < q.top - .42) { const [a, b, d] = near(q, f.pos.x, f.pos.z); if (d < .45) { f.pos.x += a * (.45 - d); f.pos.z += b * (.45 - d); } }
  const r = Math.hypot(f.pos.x, f.pos.z); if (r > RAD) { f.pos.x *= RAD / r; f.pos.z *= RAD / r; }
  const fl = floorAt(f.pos.x, f.pos.z, f.pos.y + (f.air ? 0 : .02));
  if (f.pos.y <= fl || (!f.air && f.vel.y <= 0 && f.pos.y - fl < .45)) { if (f.air && f.vel.y < -5) { sfx('land', f.pos, { gap: .2 }); if (f.vel.y < -7 && f === me) S.shake = Math.max(S.shake, .12); } f.pos.y = f.pos.y < fl ? Math.min(fl, f.pos.y + dt * 9 + Math.max(0, fl - f.pos.y - .4)) : fl; if (f.pos.y >= fl - .01) f.pos.y = fl; f.vel.y = Math.min(0, Math.max(f.vel.y, 0)); f.air = false; } else f.air = true;
  for (const q of ['root', 'slow', 'armor']) if (f[q] > 0) f[q] -= dt;
  if (f.burn > 0) { const b = Math.floor(f.burn * 2); f.burn -= dt; if (Math.floor(f.burn * 2) < b && on) hurt(f, 1.6, other(f), { tick: 1 }); }
  f.heavy = Math.max(0, f.heavy - dt); if (!on) { f.wind = null; return; }
  if (f.hits && f.cd[0] <= 0 && (f.rest -= dt) < 0) rest(f); f.want = I.b[0] ? .28 : Math.max(0, f.want - dt); // 조금 일찍 눌러도 이어진다
  const act = () => { const { o, d, p } = aimOf(f); return { o, d, p, id: ++pid * 2 + f.side, m: tx || tz ? V(tx, 0, tz).normalize() : V(d.x, 0, d.z).normalize() }; }, send = (i, a) => ev('c', i, a.id, ...[a.o, a.d, a.p, a.m].flatMap(v => v.toArray().map(n => +n.toFixed(2))), a.n || 0);
  if (f.wind?.k && (f.wind.t -= dt) <= 0) { const k = f.wind.k; f.wind = null; if (!k.gone && !k.fly) { const t = other(f), e = V(t.pos.x - k.c.x, 0, t.pos.z - k.c.z).normalize(), d = dirOf(f.yaw, 0); if (e.dot(d) > .97) d.copy(e); const A = [k.id, +k.c.x.toFixed(2), +k.y.toFixed(2), +k.c.z.toFixed(2), +k.c.rot.toFixed(3), +d.x.toFixed(3), +d.z.toFixed(3)]; launch(f, ...A); ev('k', ...A); } }
  else if (f.wind && !f.wind.k && (f.wind.t -= dt) <= 0) { const a = act(), i = f.wind.i || 0; if (!i) a.n = f.wind.n; f.wind = null; doCast(f, i, a); send(i, a); }
  f.ult = Math.min(100, f.ult + dt * .5);
  const kw = f.busy <= 0 && f.want > 0 && !f.wind ? kickable(f) : null;
  if (kw) { const d = dirOf(f.yaw, 0), l = near(kw.c, f.pos.x, f.pos.z)[2]; rest(f); f.want = 0; f.cd[0] = Math.max(f.cd[0], .7); f.wind = { t: KICKT, k: kw }; f.busy = .68; f.kt = .68; f.dash = .12; f.dv = d.multiplyScalar(clamp((l - .92) / .12, -4, 4)); kick(f); ev('s', 6); }
  else if (f.busy > 0) f.busy -= dt; else for (let i = SK - 1; i >= 0; i--) if ((i ? I.b[i] : f.want > 0) && f.cd[i] <= 0 && (i !== ULT || f.ult >= 100)) {
    if (!i) { const c = COMBO[f.k], n = f.hits; f.want = 0; f.hits = (n + 1) % 3; f.rest = .5; f.cd[0] = n === 2 ? c.w[2] + f.el.sk[0][2] : c.g; f.wind = { t: c.w[n], n }; f.busy = c.w[n] + .03; f.heavy = c.w[n] + .16; swing(f, n); ev('s', n); break; }
    f.cd[i] = i === ULT ? 1 : f.el.sk[i][2]; if (i === ULT) f.ult = 0; f.busy = .18; if (f.hits) rest(f);
    if (i === ULT) { f.busy = .5; f.wind = { t: .02, i }; ev('s', 5); startCine(f); break; } if (f.k === 'fire' && i === 3) { f.busy = CHG + .1; f.wind = { t: CHG, i }; f.heavy = CHG; ev('s', 3); charge(f); break; }
    if (MORE[f.k]?.wind?.[i]) { const t = MORE[f.k].wind[i]; f.busy = t + .1; f.heavy = t; f.wind = { t, i }; ev('s', 10 + i); X[f.k].start(f, i, t); break; } // 모았다가 쏘는 마법
    const a = act(); doCast(f, i, a); send(i, a); break;
  }
}
let pid = 0; const sideOf = id => (Math.floor(id) >> 1) & 1 ? -1 : 1; // 오른손과 왼손을 번갈아 쓴다
/** 한두 번만 치고 끊어도 친 만큼은 쉰다 */
/** 발밑 o 에서 d 쪽으로 막히지 않고 갈 수 있는 끝 */
function reach(o, d, L) { const p = o.clone(), q = V(); for (let s = 0; s < L; s += .25) { q.copy(p).addScaledVector(d, Math.min(.25, L - s)); if (Math.hypot(q.x, q.z) > RAD - .2 || cols.some(c => q.y < c.top - .42 && near(c, q.x, q.z)[2] < .47)) break; p.copy(q); } return p; }
/** 눈 깜짝할 새 옮겨 간다. 옮기는 동안 몸이 보이지 않는다 */
function zip(f, to, t = .1) { f.hide = t + .03; if (!f.sim) return; const a = f.pos.clone(); f.dash = f.root = 0; addFx(t, { up(dt, q) { f.pos.x = a.x + (to.x - a.x) * q; f.pos.z = a.z + (to.z - a.z) * q; f.pos.y = Math.max(f.pos.y, to.y); f.vel.set(0, 0, 0); } }); }
function rest(f) { f.cd[0] = Math.max(f.cd[0], f.el.sk[0][2] * f.hits / 3); f.hits = 0; }
/** 기본 공격의 휘두르는 몸짓. 마법은 조금 뒤에 나간다 */
function swing(f, n) { castPose(f.model, COMBOS[f.k] + n, 0, 1.16); f.model.A.rel = COMBO[f.k].w[n]; sfx(n === 2 ? 'swingbig' : 'swing', eye(f), { gap: .02 }); }
function doCast(f, i, a) { if (i && ACT[f.k][i] >= 0) castPose(f.model, ACT[f.k][i], sideOf(a.id) < 0 ? 1 : 0); if (f.veil > 0 && i !== 4) { f.veil = 0; f.edge = S.t + 1.2; } CAST[f.k][i](f, a); }

/** 피해는 맞는 쪽 컴퓨터가 정한다. 온라인에서는 결과를 상대에게 알려 준다 */
function hurt(t, amt, by, o = {}) {
  if (S.ph !== 'play' || t.hp <= 0 || !t.sim) return;
  amt *= DMG * (o.u ? ULTX : 1) * (t.armor > 0 ? (by.k === 'water' ? .75 : .5) : 1); if (by.k + t.k === 'windearth' || by.k + t.k === 'earthwind') amt *= 1; else if (EL[by.k].beats === t.k) amt *= ADV; else if (EL[t.k].beats === by.k) amt *= .92; if (S.mode === 'ai' && by === foe && !S.auto) amt *= DIFF[S.dif].dmg; // 바람은 기술만으로도 땅을 크게 앞서서 수치로는 되레 눌러 둔다. 상성이 불리하면 덜 아프게
  if (X[by.k]?.power) amt *= X[by.k].power(by);
  if (X[by.k]?.crush) amt *= X[by.k].crush(t, o);
  if (by.edge > S.t) amt *= 1.3; // 숨어 있다가 때리면 더 아프다
  t.hp = Math.max(0, t.hp - amt);
  if (o.k) { if (t.k === 'earth') o.k.multiplyScalar(.6); t.vel.add(o.k); if (o.k.y > 1) t.air = true; t.free = .35; }
  if (o.trap) { t.root = o.trap; t.vel.set(0, 0, 0); SND.trap(t.pos); } if (o.slow) t.slow = o.slow; if (o.burn) t.burn = o.burn;
  if (t === me && !S.auto) { S.shake = Math.max(S.shake, Math.min(.5, amt * .015)); ui.hurt = Math.min(1, ui.hurt + .25 + amt / 45); if (!o.tick) { SND.hurt(); ui.dir = 1; ui.from = by.pos.clone(); } }
  ev('h', +amt.toFixed(2), o.id || 0); if (by.sim) dealt(by, amt, t);
}
function dealt(f, amt, t) { f.ult = Math.min(100, f.ult + amt * .22); if (f === me && !S.auto) { number(t, amt); ui.mark = 1; SND.hit(amt > 9); } }
const knock = (from, t, h, up = 0) => { const d = V(t.pos.x - from.x, 0, t.pos.z - from.z).normalize().multiplyScalar(h); d.y = up; return d; };
function blast(f, p, r, d, o = {}, skip) { if (skip === undefined) chip(f, p, d, r); const t = other(f), q = V(t.pos.x, t.pos.y + .9, t.pos.z).distanceTo(p); if (t !== skip && q < r + .4) hurt(t, d * (1 - .55 * clamp(q / r, 0, 1)), f, { ...o, k: knock(p, t, o.kn ?? 5, o.up ?? 2) }); }

/* ═════ 마법 효과 ═════ */
let fx = [], shots = [], hazards = [], fl = 0;
const addFx = (t, o) => { const e = { e: 0, t, ...o }; fx.push(e); return e; };
function light(p, c, k) { const l = flash[fl++ % 2]; l.position.copy(p); l.position.y += .4; const w = c === EC.fire; l.color.set(w ? '#ff8b3d' : c); l.intensity = w ? k * rnd(.7, 1.1) : k; } // 불빛은 일렁인다
const glowM = (c, k, a = 1) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), transparent: a < 1, opacity: a, depthWrite: a >= 1 });
const free = o => { scene.remove(o); o.traverse(m => { if (m.isSkinnedMesh) m.skeleton.dispose(); if (m.geometry && !m.geometry.keep) m.geometry.dispose(); if (m.material && !m.material.keep) m.material.dispose(); }); };
const keep = o => (o.keep = true, o);
const gem = keep(new T.OctahedronGeometry(1, 0)), ball = keep(new T.IcosahedronGeometry(1, 3)), rocks = [1, 2, 3].map(i => keep(boulder(1, i * 7, 3))), ringG = keep(new T.RingGeometry(.94, 1, 64).rotateX(-Math.PI / 2)), stainG = keep(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), tube = keep(new T.CylinderGeometry(1, 1, 1, 40, 12, true)), crownG = keep(new T.CylinderGeometry(1, .35, 1, 36, 10, true).translate(0, .5, 0));
const rockM = keep(pbr('#a8937a', { tex: 1, local: 1, scale: .7, rim: EC.earth, rk: .25 }));
const windM = keep(new T.MeshBasicMaterial({ color: new T.Color('#9cf5c6').multiplyScalar(1.8), transparent: true, opacity: .75, side: T.DoubleSide, depthWrite: false })), hotM = keep(glowM('#ff7a24', 7));
const hotM2 = keep(new T.MeshBasicMaterial({ color: new T.Color('#ff6a1a').multiplyScalar(4), transparent: true, opacity: .8, side: T.DoubleSide, depthWrite: false })), wingG = keep(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([0, 0, .12, .55, .05, -.05, 0, 0, -.16, .55, .05, -.05, .42, .02, -.3, 0, 0, -.16], 3))), ringT = keep(new T.TorusGeometry(1, .06, 5, 40));
const keepSpike = keep(new T.ConeGeometry(.3, 1.5, 7, 4).translate(0, .75, 0));
const arcG = keep(new T.TorusGeometry(.42, .05, 4, 18, 2.4).rotateZ(.37).scale(1, 1, .4));
const smoke = (p, n, s = 1, c = '#4a3d36', sz = .8) => { for (let i = 0; i < n; i++) part(p.x + rnd(-.4, .4) * s, p.y + rnd(0, .4) * s, p.z + rnd(-.4, .4) * s, rnd(-1.4, 1.4) * s, rnd(.3, 1.6) * s, rnd(-1.4, 1.4) * s, c, sz * rnd(.6, 1.2), rnd(.7, 1.6), { k: .8, a: .42, smoke: 1, grow: 1.1, d: 2 }); };
/** 땅을 스치며 밀려나는 먼지. 또렷한 원은 그리지 않는다 */
function ringFx(p, c, r, t) { const n = Math.round(clamp(r * 2.2, 6, 26) * N_()); for (let i = 0; i < n; i++) { const a = rnd(TAU), v = r / t * rnd(.7, 1.5), s = clamp(r * .09, .18, .9); part(p.x + Math.cos(a) * r * .15, p.y + rnd(.05, .3), p.z + Math.sin(a) * r * .15, Math.cos(a) * v, rnd(.1, .8), Math.sin(a) * v, i % 4 ? '#8f8578' : c, s * rnd(.6, 1.3), t * rnd(1, 1.7), { k: .8, a: .26, smoke: 1, grow: 1.2, d: 3 }); } }
const water = (p, n, spd, sz = .07, o = {}) => { for (let i = 0; i < n; i++) { const a = rnd(TAU), v = spd * rnd(.3, 1); part(p.x, p.y, p.z, Math.cos(a) * v + (o.vx || 0), rnd(.2, 1.1) * spd, Math.sin(a) * v + (o.vz || 0), '#bfe6f5', sz * rnd(.5, 1.4), rnd(.5, .9), { k: 1, a: .9, g: 11, d: .6, drop: 1 }); } };
/** 찢긴 물 조각 하나 */
const drop = (p, w, v, sz) => part(p.x + rnd(-w, w), p.y + rnd(-w, w), p.z + rnd(-w, w), v.x + rnd(-1.4, 1.4), v.y + rnd(-1, 1.6), v.z + rnd(-1.4, 1.4), Math.random() < .55 ? '#dbe9e8' : '#7fb4bd', sz * rnd(.5, 1.4), rnd(.25, .55), { k: .9, a: .85, g: 10, d: .7, drop: 1 });
/** 물이 부딪혀 왕관처럼 튀고 하얗게 부서진다. s 크기, v 날아온 쪽 */
function splash(p, s, v) {
  const d = v ? V().copy(v).normalize() : V(), n = Math.round(46 * s * N_()); for (let i = 0; i < n; i++) { const a = rnd(TAU), q = rnd(2, 8.5) * s ** .5; part(p.x, p.y, p.z, Math.cos(a) * q - d.x * rnd(0, 5), rnd(1, 7) * s ** .4, Math.sin(a) * q - d.z * rnd(0, 5), i % 3 ? '#dfebea' : '#77aeb8', rnd(.08, .34) * s ** .6, rnd(.35, .85), { k: .9, a: .9, g: 15, d: .8, drop: 1 }); }
  smoke(p, Math.round(7 * s), 1.1 * s, '#cfdedf', .9); const y = floorAt(p.x, p.z, p.y, 0); if (p.y - y < 2.2) stain(V(p.x, y, p.z), '#1a1c1c', 1.1 * s, .5, 5);
  const m = new T.Mesh(crownG, fluid({ sx: 2.2, sy: .9, len: 1.4, speed: -5, amp: .16, foam: .8, two: 1, thin: 1 })); if (d.y > -.5 && p.y - y > .5) m.quaternion.setFromUnitVectors(UP, V(-d.x, .25, -d.z).normalize()); m.position.copy(p); scene.add(m); addFx(.42, { m, up(dt, q) { const r = s * (.25 + 1.15 * (1 - (1 - q) ** 2)); m.scale.set(r, s * .95 * Math.sin(Math.min(1, q * 1.5 + .12) * Math.PI * .8), r); m.material.uniforms.cut.value = q * .95; } });
}
/** 물줄기가 닿은 뒤: 뒤에 남은 물이 마저 흘러와 부서진다 */
function drain(s, hit) { const L = Math.min(s.big ? 14 : 12, s.p.distanceTo(s.from) + .4), v = s.v.clone(), T0 = hit === null ? .2 : Math.max(.2, L / s.v.length() * 2); addFx(T0, { m: s.m, up(dt, q) { s.m.put(Math.max(.2, L * (1 - q)), 1 + q * .25); s.m.fade(1, q * .7); if (hit !== null && Math.random() < .7) drop(s.p, .25, V(-v.x * .06, 2, -v.z * .06), .3); } }); }
function stain(p, c, r, a = .75, t = 9) { const m = new T.Mesh(stainG, new T.MeshBasicMaterial({ map: puff, color: c, transparent: true, opacity: a, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(p.x, floorAt(p.x, p.z, p.y + .3, 0) + .025, p.z); m.rotation.y = rnd(TAU); m.scale.setScalar(r * 2); scene.add(m); addFx(t, { m, up(dt, q) { m.material.opacity = a * Math.min(1, (1 - q) * 3); } }); }
/** 곧 맞을 자리를 AI에게만 알린다. 화면에는 아무 표시도 그리지 않는다 */
function warn(p, r, t) { const h = danger(r); h.x = p.x; h.z = p.z; addFx(t, { end: h.off }); }
const ground = (p, max, o) => { const g = p.clone(); if (o) { const d = Math.hypot(p.x - o.x, p.z - o.z); if (d > max) { g.x = o.x + (p.x - o.x) * max / d; g.z = o.z + (p.z - o.z) * max / d; } } const r = Math.hypot(g.x, g.z); if (r > RAD) { g.x *= RAD / r; g.z *= RAD / r; } g.y = floorAt(g.x, g.z, g.y + .5, 0); return g; };

const tailG = keep(new T.CylinderGeometry(1, .05, 1, 20, 8, true).rotateX(Math.PI / 2).translate(0, 0, -.5));
const SHOT = {}, X = {}; // 나중에 더한 원소의 탄 모양과 도우미. 아래에서 채운다
function shotMesh(kind, id, n) {
  if (SHOT[kind]) return SHOT[kind].mesh(id, n);
  if (kind === 'fire') return comet(.25, 1.9);
  if (kind === 'mega') return comet(.85, 4.6);
  if (kind === 'water') return jet(.34, { len: .6, arc: n === 2 ? [0, .75] : n ? [.95, .3] : [-.95, .3] });
  if (kind === 'trap') return blob(.5);
  if (kind === 'wind') { const g = new T.Mesh(arcG, windM); g.userData.roll = n === 1 ? .9 : n === 0 ? -.35 : n === 2 ? .7 : id * 1.3; if (n === 2) { const h = new T.Mesh(arcG, windM); h.rotation.z = Math.PI / 2; g.add(h); } return g; }
  if (kind === 'bird') { const g = new T.Group(), b = new T.Mesh(ball, hotM); b.scale.set(.1, .09, .28); g.add(b, comet(.17, 1.5)); for (const s of [-1, 1]) { const w = new T.Mesh(wingG, hotM2); w.scale.set(s * 1.55, 1.55, 1.55); w.userData.s = s; g.add(w); } return g; }
  if (kind === 'orb') { const g = new T.Group(); for (let i = 0; i < 3; i++) { const q = new T.Mesh(ringT, windM); q.rotation.set(i * 1.1, i * 2, 0); q.scale.setScalar(.62 - i * .1); g.add(q); } return g; }
  const g = new T.Mesh(rocks[Math.floor(id) % 3], rockM); g.scale.setScalar(.4); g.castShadow = true; return g;
}
function shoot(f, a, kind) {
  const r = V(-a.d.z, 0, a.d.x).normalize(), s = SPEC[kind], p = a.o.clone().addScaledVector(r, a.n === 2 ? 0 : .2 * (a.n === undefined ? sideOf(a.id) : a.n ? -1 : 1)).addScaledVector(a.d, .95); p.y -= .1;
  const d = a.p.distanceTo(a.o) < 2 ? a.d.clone() : a.p.clone().sub(p).normalize();
  addShot(f, kind, p, d.multiplyScalar(s.v), a.id, a.n); if (kind === f.k) SND.cast(f.k, a.n === 2, p); else sfx(kind, p); if (kind === 'fire') light(p, EC.fire, 25);
}
/** 기본 공격이 손을 떠나는 순간: 세 번째는 더 크게 터진다 */
function strike(f, a) {
  const big = a.n === 2, p = a.o.clone().addScaledVector(a.d, .9), c = EC[f.k]; p.y -= .1; if (f === me && !S.auto) { S.shake = Math.max(S.shake, big ? .2 : .07); ui.kick = big ? 1 : .45; }
  shoot(f, a, f.k);
  light(p, c, big ? 60 : 24); halo(p, a.d, c, big ? 1.5 : .8); 
  const n = big ? 26 : 11, w = big ? 9 : 6; if (f.k === 'fire') { trail(p, V().copy(a.d).multiplyScalar(20), big ? .4 : .22, big ? 7 : 4); embers(p, n, w * .6); } else for (let i = 0; i < n; i++) { const t = rnd(TAU), r = V(-a.d.z, 0, a.d.x).normalize(), u = V().crossVectors(r, a.d), x = Math.cos(t) * w * rnd(.3, .6), y = Math.sin(t) * w * rnd(.3, .6), z = rnd(1, w), e = f.k === 'earth'; part(p.x, p.y, p.z, r.x * x + u.x * y + a.d.x * z, u.y * y + a.d.y * z + 1, r.z * x + u.z * y + a.d.z * z, e ? '#8d7a64' : c, e ? rnd(.08, .2) : rnd(.06, .16), rnd(.25, .5), { k: e ? .8 : 2.4, a: e ? 1 : .7, g: e || f.k === 'water' ? 9 : 0, smoke: e ? 1 : 0, drop: f.k === 'water' ? 1 : 0, d: 2 }); }
  if (f.k === 'earth' || big) { const g = V(f.pos.x, floorAt(f.pos.x, f.pos.z, f.pos.y + .3, 0), f.pos.z); smoke(g, big ? 7 : 3, .9, '#a08a70', .5); if (big) ringFx(g, c, 2.4, .35, 3); }
}
/** 쏜 방향으로 퍼지는 고리 */
function halo(p, d, c, r) { const m = new T.Mesh(ringG, glowM(c, 4, .8)); m.quaternion.setFromUnitVectors(V(0, 1, 0), d); m.position.copy(p); scene.add(m); addFx(.28, { m, up(dt, q) { m.position.addScaledVector(d, dt * 3); m.scale.setScalar(.1 + r * (1 - (1 - q) ** 3)); m.material.opacity = .8 * (1 - q) ** 1.5; } }); }
function addShot(f, kind, p, v, id, n) { const m = shotMesh(kind, id, n), big = n === 2; if (big) m.scale.multiplyScalar(1.8); const from = p.clone(); scene.add(m); m.position.copy(p); m.lookAt(V().copy(p).add(v)); let s = SPEC[kind]; if (big) s = { ...s, d: s.d * (s.big || BIG), r: s.r * 1.5, splash: s.splash && s.splash * 1.35, push: s.push || (kind === 'earth' ? 10 : 6) }; shots.push({ f, kind, n, big, s, p: p.clone(), from, v, id, m, t: 3 }); }
function endShot(s, hit) {
  const i = shots.indexOf(s); if (i < 0) return; shots.splice(i, 1); if (s.kind === 'water') drain(s, hit); else if (!SHOT[s.kind]?.fade?.(s, hit)) free(s.m); const p = s.p, c = EC[s.kind] || (s.kind === 'bird' || s.kind === 'mega' ? EC.fire : EC.water);
  if (hit === null) return;
  if (s.big) { ringFx(p, c, s.kind === 'earth' ? 3 : 2.2, .35, 3); shakeAt(p, .22); light(p, c, 90); burst(p, c, 16, 9, .09, .5, { g: 8, k: 4 }); }
  if (SHOT[s.kind]) SHOT[s.kind].end(s, hit, p);
  else if (s.kind === 'mega') { fireball(p, 3.3, .75); fireball(V(p.x, p.y + 1, p.z), 2, 1); fire(p, 18, 4, 1.7); embers(p, 60, 12); ringFx(V(p.x, Math.min(p.y, floorAt(p.x, p.z, p.y) + .1), p.z), '#ff8a3a', 6.5, .5, 6); if (p.y < 2.5) stain(p, '#0a0604', 3.2, .9, 11); light(p, c, 260); SND.boom(p); shakeAt(p, .7); if (hit === me && !S.auto) white('#ff9a50', .35); }
  else if (s.kind === 'bird') { fireball(p, 1, .35); fire(p, 6, 1.6, .7); embers(p, 12, 6); light(p, c, 40); sfx('birdhit', p); }
  else if (s.kind === 'orb') { burst(p, '#c9ffe2', 34, 11, .35, .55, { k: 1.4, a: .4 }); ringFx(p, EC.wind, 3, .4, 3); sfx('orbhit', p); }
  else if (s.kind === 'fire') { fireball(p, s.big ? 2.3 : 1.35, s.big ? .5 : .38); embers(p, s.big ? 26 : 12, 7); fire(p, 8, 2.2, .9); if (p.y < 1.6) stain(p, '#0c0705', 1.1); light(p, c, 70); sfx(s.big ? 'firebig' : 'firehit', p, s.big ? { v: .8, r: 1.15 } : {}); }
  else if (s.kind === 'earth') { burst(p, '#8d7a64', 16, 6, .16, .8, { g: 14, k: .8, smoke: 1, a: 1 }); smoke(p, 6, 1, '#a08a70'); sfx('earthhit', p, s.big ? { v: 1.25, r: .8 } : {}); }
  else if (s.kind === 'wind') { burst(p, c, 8, 5, .14, .3, { k: 2 }); sfx('windhit', p, s.big ? { v: 1.3, r: .8 } : {}); }
  else { const k = s.big ? 2 : 1; splash(p, s.kind === 'trap' ? 1.2 : k === 2 ? 1.5 : .85, s.v); SND.splash(p, k); }
}
function stepShots(dt) {
  for (const s of [...shots]) {
    const n = Math.ceil(s.v.length() * dt / .28); if (s.s.g) s.v.y -= s.s.g * dt; let hit;
    if (s.s.home && other(s.f).hp > 0 && s.t < 2.8) { const t = other(s.f), w = V(t.pos.x, t.pos.y + 1, t.pos.z).sub(s.p).normalize(), v = s.v.length(), c = s.v.clone().divideScalar(v), a = c.angleTo(w); if (a > .001 && a < 2) s.v.copy(c.lerp(w, Math.min(1, s.s.home * dt / a)).normalize().multiplyScalar(v)); s.m.lookAt(V().copy(s.p).add(s.v)); }
    if (s.s.mag && other(s.f).hp > 0) { // 조준이 거의 맞았을 때만 조금 휘어 들어간다. 크게 빗나간 것은 그대로 지나간다
      const t = other(s.f), w = V(t.pos.x, t.pos.y + 1, t.pos.z).sub(s.p), l = w.length(), v = s.v.length(), c = s.v.clone().divideScalar(v); w.divideScalar(l); if (s.s.g) w.setY(c.y).normalize(); const a = c.angleTo(w);
      if (a > .002 && a < .2 && l > 1) { s.v.copy(c.lerp(w, Math.min(1, s.s.mag * dt / a)).normalize().multiplyScalar(v)); s.m.lookAt(V().copy(s.p).add(s.v)); }
    }
    for (let i = 0; i < n && !hit; i++) { s.p.addScaledVector(s.v, dt / n); const t = other(s.f); if (t.hp > 0 && inBody(t, s.p, s.s.r)) hit = t; else if (solid(s.p, .05)) hit = 1; }
    s.m.position.copy(s.p);
    if (SHOT[s.kind]) SHOT[s.kind].step?.(s, dt);
    else if (s.kind === 'wind') { s.m.rotation.z = s.m.userData.roll; if (Math.random() < .4) part(s.p.x, s.p.y, s.p.z, 0, 0, 0, '#9cf5c6', .22, .25, { k: 1.2, a: .4 }); }
    else if (s.kind === 'fire') { trail(s.p, s.v, s.big ? .42 : .24, 1.3); if (Math.random() < .6) embers(s.p, 1, 1.8); if (Math.random() < .4) light(s.p, EC.fire, s.big ? 34 : 20); haze(s.p, s.big ? 1.4 : .8, .5); }
    else if (s.kind === 'mega') { trail(s.p, s.v, .8, 2.6); embers(s.p, 1, 3); light(s.p, EC.fire, 55); haze(s.p, 2.6, .8); s.m.children[1].rotation.z += dt * 5; }
    else if (s.kind === 'bird') { const f = Math.sin(S.t * 22 + s.id) * .7; for (const w of s.m.children) if (w.userData.s) w.rotation.z = f * w.userData.s; trail(s.p, s.v, .14, .6); }
    else if (s.kind === 'orb') { s.m.rotation.x += dt * 9; s.m.rotation.y += dt * 13; for (let i = 0; i < 2; i++) { const a = rnd(TAU); part(s.p.x + Math.cos(a) * .7, s.p.y + rnd(-.6, .6), s.p.z + Math.sin(a) * .7, -Math.sin(a) * 5, 0, Math.cos(a) * 5, '#c9ffe2', .3, .3, { k: 1.3, a: .4 }); } }
    else if (s.kind === 'earth') { s.m.rotation.x += dt * 7; s.m.rotation.y += dt * 4; if (Math.random() < .5) smoke(s.p, 1, .2, '#a08a70', .35); }
    else if (s.kind === 'trap') { s.m.rotation.y += dt * 5; s.m.rotation.x += dt * 2; for (let i = 0; i < 2; i++) drop(s.p, .35, V(s.v.x * .35, 1, s.v.z * .35), .22); }
    else { s.m.put(Math.min(s.big ? 14 : 12, s.p.distanceTo(s.from) + .4)); const u = rnd(.2, 3); for (let i = 0; i < (s.big ? 3 : 1); i++) drop(V(s.p.x - s.v.x * u * .016, s.p.y - s.v.y * u * .016, s.p.z - s.v.z * u * .016), s.big ? .4 : .2, V(s.v.x * .3, rnd(-.5, 1.5), s.v.z * .3), s.big ? .3 : .2); }
    if (hit) {
      const o = { id: s.id, burn: s.s.burn, trap: s.s.trap, slow: s.s.slow }; if (hit === 1) chip(s.f, s.p, s.s.d, .55); else hurt(hit, s.s.d, s.f, { ...o, k: V().copy(s.v).setY(0).normalize().multiplyScalar(s.s.push || (s.kind === 'earth' ? 7 : 2.5)).setY(s.s.up || 0) });
      if (s.s.splash) blast(s.f, s.p, s.s.splash, s.s.d * .6, { id: s.id, kn: 4 }, hit); endShot(s, hit);
    } else if ((s.t -= dt) < 0) endShot(s, null);
  }
}

/** 두 손에서 이어서 뿜는 마법. 쏘는 동안 조준을 따라간다 */
function stream(f, o) {
  let tick = .12; const d = V(); if (f.sim) f.busy = o.t;
  addFx(o.t, { m: o.m, up(dt, q, e) {
    if (f.hp <= 0 || f.root > 0) { e.e = e.t; return; } d.copy(dirOf(f.yaw, f.pitch)); const h = f.model.d ? f.model.hand[0].clone().lerp(f.model.hand[1], .5) : eye(f), p = march(eye(f), d, o.r, other(f)), l = Math.max(1, p.distanceTo(eye(f))), dir = V().copy(eye(f)).addScaledVector(d, Math.max(4, l)).sub(h).normalize(); if (q < .06) return; if (o.start) { o.start(h); o.start = null; } o.draw(h, dir, l, q);
    if ((tick -= dt) < 0) { tick = o.every; chip(f, p, o.d, .55); const t = other(f), to = V(t.pos.x, t.pos.y + 1, t.pos.z).sub(eye(f)), L = to.length(); if (L < o.r + .5 && L < l + 1.2 && to.divideScalar(L).dot(d) > (L < 2 ? .6 : o.cos)) hurt(t, o.d, f, { ...o.o, tick: 1, k: V(d.x, 0, d.z).normalize().multiplyScalar(o.push || 0) }), o.hit?.(t); }
  } });
}
/** 조준을 조금씩 벌려 여러 발을 쏜다 */
function fan(f, a, kind, n, fn) { const r = V(-a.d.z, 0, a.d.x).normalize(), u = V().crossVectors(r, a.d); for (let i = 0; i < n; i++) { const [x, y] = fn(i), d = a.d.clone().addScaledVector(r, x).addScaledVector(u, y).normalize(); addShot(f, kind, a.o.clone().addScaledVector(d, .95).add(V(0, -.12, 0)), d.multiplyScalar(SPEC[kind].v), a.id + i * .01); } }
/* ═════ 궁극기 연출: 수인을 맺고, 기운을 터뜨리고, 거대한 마법이 모습을 드러낸다. 그동안 둘 다 멈춘다 ═════ */
const CINE = [1.2, 1.9, 3.5], cineEnd = f => CINE[2] + (MORE[f.k]?.cine || 0), MOOD = { fire: [.9, .46, .36], water: [.36, .55, .74], wind: [.36, .5, .48], earth: [.72, .52, .34] };
const moodV = V(1, 1, 1), flat = d => V(d.x, 0, d.z).normalize();
function setMood(k, t) { S.md = { k, t }; }
function white(c, a = .8) { if (drilling) return; document.documentElement.style.setProperty('--u', c); ui.white = calm ? a * .3 : a; }
function startCine(f) { (S.cq ||= []).push(f); if (!S.cine) nextCine(); }
function nextCine() {
  unveil(); const f = S.cq?.shift(); if (!f) { S.cine = null; document.body.classList.remove('cine'); camL = 1.6; return; }
  dropProp(f); S.cine = { f, t: 0, n: 0, d: flat(dirOf(f.yaw, 0)) }; setMood(f.k, 9); big(''); document.documentElement.style.setProperty('--u', EL[f.k].c);
  if (S.auto) return; document.body.classList.add('cine'); const e = $('cine').firstElementChild; e.className = ''; e.firstElementChild.textContent = `${f.name} · ${f.el.n}`; e.lastElementChild.textContent = f.el.sk[ULT][0];
}
function dropProp(f) { if (f.prop) { free(f.prop.m); f.prop = null; } }
function stopCine() { S.cq = []; if (S.cine) nextCine(); for (const f of [me, foe]) if (f) dropProp(f); }
function stepCine(dt) {
  const C = S.cine, f = C.f, e = C.t += dt, s3 = CINE[0] / 3; if (S.ph !== 'play') return stopCine();
  if (C.n < 3 && e >= C.n * s3) { castPose(f.model, SEAL[f.k][C.n], 0); C.n++; C.ring = .1; }
  if (C.ring > 0 && (C.ring -= dt) <= 0 && f.model.d) { const h = f.model.hand[0].clone().lerp(f.model.hand[1], .5), c = EC[f.k]; light(h.clone().add(V(0, -.55, 0)), c, 3); sfx('seal', null, { v: .9 + C.n * .08, r: .9 + C.n * .07 }); if (!S.auto) for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, r = V(Math.cos(f.yaw), 0, -Math.sin(f.yaw)); part(h.x + r.x * Math.cos(a) * .12, h.y + Math.sin(a) * .12, h.z + r.z * Math.cos(a) * .12, r.x * Math.cos(a) * 1.5, Math.sin(a) * 1.5, r.z * Math.cos(a) * 1.5, c, .035, .35, { k: 5, a: .9, d: 2.5 }); } }
  if (C.n === 3 && e >= CINE[0]) { C.n++; castPose(f.model, RAISE[f.k], 0); sfx('power'); duck(.3, 5); if (!S.auto) $('cine').firstElementChild.className = 'on'; ringFx(V(f.pos.x, f.pos.y, f.pos.z), EC[f.k], 4, .5, 4); }
  if (e > CINE[0] && e < CINE[1] + .5 && f.model.d && !S.auto) surge(f, e - CINE[0]);
  if (C.n === 4 && e >= CINE[1]) { C.n++; f.prop = PROP[f.k](f, C.d); white(EL[f.k].c, .5); sfx(f.k === 'earth' ? 'rumble' : 'ult_' + f.k); S.shake = .5; }
  if (f.prop && !f.prop.used && e >= CINE[1]) f.prop.pre(e - CINE[1], dt);
  if (e >= cineEnd(f)) { setMood(f.k, 5); nextCine(); }
}
/** 몸에서 솟구치는 기운 */
function surge(f, e) {
  if (X[f.k]?.surge) { X[f.k].surge(f, e); light(V(f.pos.x, f.pos.y + 1, f.pos.z), EC[f.k], 20); S.shake = Math.max(S.shake, .1 + e * .1); return; }
  const c = EC[f.k], g = f.pos; for (let i = 0; i < 7; i++) { const a = rnd(TAU), r = rnd(.4, 1.5), v = rnd(3, 8), x = g.x + Math.cos(a) * r, z = g.z + Math.sin(a) * r;
    if (f.k === 'fire') { const w = rnd(.09, .2); if (i % 2) flame(x, g.y + rnd(.6), z, -Math.sin(a) * 2, v, Math.cos(a) * 2, w, w * rnd(2.6, 4), rnd(.3, .6)); else embers(V(x, g.y + rnd(.6), z), 1, 2); } else if (f.k === 'water') part(x, g.y, z, -Math.sin(a) * 3, v, Math.cos(a) * 3, '#bfe6f5', rnd(.05, .13), .8, { k: 1.3, a: .9, g: 9, d: .4, drop: 1 }); else if (f.k === 'wind') part(x, g.y + rnd(2), z, -Math.sin(a) * 9, v * .4, Math.cos(a) * 9, i % 2 ? '#c9ffe2' : '#d8cbb0', rnd(.1, .35), .4, { k: 1.4, a: .4 }); else part(x, g.y, z, 0, v * .8, 0, i % 2 ? '#7a6853' : c, i % 2 ? rnd(.1, .28) : rnd(.03, .07), .8, { k: i % 2 ? .8 : 5, a: 1, g: i % 2 ? 7 : -1, smoke: i % 2 }); }
  light(V(g.x, g.y + 1, g.z), c, 20); S.shake = Math.max(S.shake, .1 + e * .1);
}
/** 연출 카메라와 거대한 마법 사이에 선 기둥을 그 장면 동안만 감춘다. 카메라가 옮겨 가는 길 전체를 한 번에 살핀다 */
let veiled = [];
function unveil() { for (const c of veiled) c.show(true); veiled = []; }
function clearView(P, r, ok) {
  for (const q of [0, .5, 1]) { const [p, at] = P.cam(q, r, ok), to = P.see?.() || at, x = to.x - p.x, z = to.z - p.z, L = Math.hypot(x, z) || 1; for (const c of covers) { if (!c.tall || veiled.includes(c)) continue; const a = c.c.x - p.x, b = c.c.z - p.z, t = (a * x + b * z) / L; if (t > -1 && t < L + 2 && Math.abs(a * z - b * x) / L < 2 + 9 * Math.max(0, t) / L) { veiled.push(c); c.show(false); } } }
}
/** 연출 카메라. 끝나면 false */
function cineCam() {
  const C = S.cine; if (!C || calm || S.auto) return false; const f = C.f, e = C.t, d = C.d, r = V(-d.z, 0, d.x), o = f.pos, port = cam.aspect < 1; let p, at, fov;
  const free1 = (q, t) => !solid(q, .3) && !cols.some(c => { for (let u = .15; u < 1; u += .15) { const x = q.x + (t.x - q.x) * u, z = q.z + (t.z - q.z) * u; if (q.y + (t.y - q.y) * u < c.top && near(c, x, z)[2] < .1) return true; } return false; });
  if (e < CINE[0]) { // 손: 맺을 때마다 자리를 옮긴다
    const n = Math.min(2, Math.floor(e / (CINE[0] / 3))), q = e / (CINE[0] / 3) - n, h = f.model.d ? f.model.hand[0].clone().lerp(f.model.hand[1], .5) : V(o.x, o.y + 1.4, o.z); if (C.hn !== n || q < .4) { C.hn = n; C.h = h; } at = C.h.clone(); at.y += .02; const s = [.62, -.5, .12][n], l = [1.02, .95, 1.25][n] - q * .1; p = at.clone().addScaledVector(d, l * Math.cos(s)).addScaledVector(r, l * Math.sin(s)); p.y += [.1, .02, -.06][n]; fov = port ? 42 : 27; if (n === 2) at.y += .08;
  } else if (e < CINE[1]) { const q = (e - CINE[0]) / (CINE[1] - CINE[0]); at = V(o.x, o.y + 1.35, o.z); for (const s of [.45, -.45, 0, 1, -1]) { p = at.clone().addScaledVector(d, Math.cos(s) * (3.3 - q * .5)).addScaledVector(r, Math.sin(s) * 3); p.y = o.y + .55; if (free1(p, at)) break; } fov = port ? 62 : 46; }
  else { const q = Math.min(1, (e - CINE[1]) / (cineEnd(f) - CINE[1])); if (!C.clear && f.prop?.cam) { C.clear = 1; clearView(f.prop, r, free1); } [p, at] = f.prop?.cam?.(q, r, free1) || [V(o.x + d.x * 9, 2, o.z + d.z * 9), o]; const R = Math.hypot(p.x, p.z); if (R > 22.4) { p.x *= 22.4 / R; p.z *= 22.4 / R; } fov = port ? 78 : 62; }
  lensTo(fov); cam.position.copy(p); const k = S.shake; S.shake = Math.max(0, k - .012); cam.position.add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(k * .05)); cam.lookAt(at); me.model.visible = foe.model.visible = true; if (f === foe && e < CINE[1]) me.model.visible = false; if (f === me && e < CINE[1]) foe.model.visible = false; return true;
}
const big4 = keep(new T.IcosahedronGeometry(1, 5));
const N_ = () => Q.level ? 1 : .5; // 낮은 품질에서는 입자를 줄인다

/* 물: 경기장 폭보다 넓은 파도. 앞면은 오목하고 마루가 말린다 */
const WU = 88, WV = 22, WH = 16.5;
const waveLine = new T.CatmullRomCurve3([[-17, -5], [-11, .4], [-6, .56 * WH], [-2.2, .9 * WH], [.8, WH], [3.2, .93 * WH], [4.2, .8 * WH], [3.5, .7 * WH], [2.1, .56 * WH], [1.3, .36 * WH], [1.7, .16 * WH], [3.6, .02 * WH], [6, -3]].map(([z, y]) => V(0, y, z)));
function waveMesh() {
  const g = new T.PlaneGeometry(1, 1, WU, WV), pts = waveLine.getSpacedPoints(WV), n = g.attributes.position.count, col = new Float32Array(n * 3), base = [];
  for (let j = 0; j <= WV; j++) for (let i = 0; i <= WU; i++) { const q = pts[j], x = (i / WU - .5) * 112, a = j * (WU + 1) + i, fo = clamp((q.y / WH - .74) * 4, 0, 1) * rnd(.55, 1) + (q.z > 0 && q.y < 1.5 ? .55 : 0); base.push([x, q.y, q.z]); for (let c = 0; c < 3; c++) col[a * 3 + c] = [.07, .3, .4][c] * (1 - fo) + [.93, .98, 1][c] * fo; }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); const m = new T.Mesh(g, pbr('#ffffff', { vc: 1, two: 1, rough: .09, sss: '#2fc0dd', sk: .75, rim: '#d8f6ff', rk: .7, env: 1.25 })); m.castShadow = true; m.frustumCulled = false; const grp = new T.Group(); grp.add(m);
  const fg = g.clone(); fg.setAttribute('uv', new T.Float32BufferAttribute(base.flatMap(([x], i) => [x / 16, Math.floor(i / (WU + 1)) / WV]), 2)); const foam = new T.Mesh(fg, energy('#ffffff', '#aee6f5', { k: 1.1, speed: -1.6, sx: 5, sy: 7, cut: .5, solid: 1 })); foam.frustumCulled = false; grp.add(foam);
  grp.wave = (t, h) => { const p = g.attributes.position, f = fg.attributes.position; for (let i = 0; i < n; i++) { const [x, y, z] = base[i], w = Math.max(0, y / WH), s = 1 + .1 * Math.sin(x * .21 + t * .8) + .05 * Math.sin(x * .6 - t * 2.1), Z = z + w * (1.3 * Math.sin(x * .16 + 1) + .5 * Math.sin(x * .5 + t * 2)) + .22 * Math.sin(y * 1.4 - t * 6 + x * .7), Y = y > 0 ? y * s * h : y; p.setXYZ(i, x, Y, Z); f.setXYZ(i, x, Y + .05, Z + .12); } p.needsUpdate = f.needsUpdate = true; g.computeVertexNormals(); };
  return grp;
}
/** 벽 너머에서 넘쳐 벽을 타고 쏟아지는 물. 위에서부터 길어지고, 파도가 지나가면 끊겨 흘러내린다 */
function overflow(d) {
  const a = Math.atan2(-d.x, -d.z) - 1.15, m = new T.Group(), L = [[35.2, 0], [35.4, 12], [35.5, 26], [36.2, 36], [38.5, 40], [43, 40.5]].map(([r, y]) => new T.Vector2(r, y - 40.5));
  const sheet = (k, o, c1, c2) => { const q = new T.Mesh(new T.LatheGeometry(L.map(v => new T.Vector2(v.x - k, v.y)), 40, a, 2.3), energy(c1, c2, o)); q.frustumCulled = false; m.add(q); return q; };
  const S2 = [sheet(0, { k: .55, speed: -2.2, sx: 26, sy: 5, cut: .12, solid: 1 }, '#8fd3e6', '#1f6f8c'), sheet(.35, { k: 1, speed: -3.4, sx: 44, sy: 7, cut: .46, solid: 1 }, '#ffffff', '#b4e6f4')];
  m.put = (t, out) => { const k = clamp(t / .8, .02, 1) ** 1.5; m.scale.y = k; m.position.y = 40.5 - 42 * out * out; for (const q of S2) q.material.uniforms.op.value = 1 - out; m.visible = out < 1; };
  return m;
}
const PROP = {
  water(f, d) {
    const m = new T.Group(), wv = waveMesh(), of = overflow(d), r = V(-d.z, 0, d.x), o = V(); wv.rotation.y = Math.atan2(d.x, d.z); m.add(wv, of); scene.add(m); const w = {
      m, d, s: -37, h: .05, t: 0,
      put(dt) { w.t += dt; o.copy(d).multiplyScalar(w.s); wv.position.copy(o); wv.wave(w.t, w.h); of.put(w.t, clamp((w.s + 14) / 22, 0, 1)); if (w.s < -8) for (let i = 0; i < 5 * N_(); i++) { const an = Math.atan2(-d.x, -d.z) + rnd(-.8, .8); part(Math.sin(an) * 34, rnd(1, 9), Math.cos(an) * 34, d.x * rnd(2, 7), rnd(2, 8), d.z * rnd(2, 7), '#e4f5fa', rnd(1.4, 3), rnd(.7, 1.2), { k: .85, a: .3, smoke: 1, grow: .9, g: 4 }); } for (let i = 0; i < 16 * N_(); i++) { const x = rnd(-34, 34), y = w.h * WH * rnd(.86, 1.02), z = rnd(1, 4); part(o.x + r.x * x + d.x * z, y, o.z + r.z * x + d.z * z, d.x * rnd(8, 17), rnd(-1, 5), d.z * rnd(8, 17), '#e4f5fa', i % 3 ? rnd(.08, .22) : rnd(1.2, 2.6), rnd(.6, 1.1), i % 3 ? { k: 1, a: .9, g: 12, d: .4, drop: 1 } : { k: .85, a: .28, smoke: 1, grow: .8, g: 2 }); } },
      pre(e, dt) { w.s = -37 + e * 4.5; w.h = Math.min(1, .12 + e * .75); w.put(dt);  S.shake = Math.max(S.shake, .14); },
      cam(q, R, ok) { let p, at = V(f.pos.x - d.x * 6, 6 + q * 2.4, f.pos.z - d.z * 6); for (const x of [2.6, -2.6, 5, -5, 0]) { p = V(f.pos.x + d.x * (8.5 + q * 2) + r.x * x, .8, f.pos.z + d.z * (8.5 + q * 2) + r.z * x); if (ok(p, V(f.pos.x, 1.3, f.pos.z))) break; } return [p, at]; }
    }; return w;
  },
  fire(f, d) {
    const m = new T.Group(), rock = new T.Mesh(rocks[1], pbr('#2a1710', { tex: 1, local: 1, scale: .5, em: '#ff4a10', ei: .12, rim: '#ff8a30', rk: .6 })), hot = comet(4.6, 21, 1); hot.rotation.x = Math.PI / 2; hot.children[1].material.uniforms.cut.value = .1;
    rock.scale.setScalar(3.5); m.add(rock, hot); m.scale.setScalar(1.55); scene.add(m); const w = {
      m, rock, go: within(V(d.x * 22 + f.pos.x, 0, d.z * 22 + f.pos.z), 21), p: V(), tm: 0, to: null, from: within(V(f.pos.x + d.x * 36 - d.z * 24, 0, f.pos.z + d.z * 36 + d.x * 24), 27).setY(62), // 벽 안쪽 하늘에서 떨어진다
      put(p, dt) { const v = V().subVectors(p, w.p); if (v.lengthSq() > 1e-6 && w.on) m.quaternion.setFromUnitVectors(UP, v.negate().normalize()); w.on = 1; w.p.copy(p); m.position.copy(p); rock.rotation.x += dt * 1.6; rock.rotation.z += dt; const b = V().copy(UP).applyQuaternion(m.quaternion); for (let i = 0; i < 5 * N_(); i++) { const a = rnd(TAU), u = rnd(-1, .7), s = Math.sqrt(1 - u * u), z = rnd(.8, 1.7), n = V(Math.cos(a) * s, u, Math.sin(a) * s).multiplyScalar(5.6).applyQuaternion(m.quaternion).add(p); flame(n.x, n.y, n.z, b.x * 13, b.y * 13, b.z * 13, z, z * rnd(2.6, 4.2), rnd(.3, .6), { lean: 1, d: .5, heat: rnd(.8, 1.05) }); } for (let i = 0; i < 6 * N_(); i++) { const q = b.clone().multiplyScalar(rnd(0, 11)).add(p); if (i % 3) { const z = rnd(.9, 1.9); flame(q.x + rnd(-3, 3), q.y + rnd(-3, 3), q.z + rnd(-3, 3), b.x * 9, b.y * 9, b.z * 9, z, z * rnd(2.5, 4), rnd(.4, .8), { lean: 1, heat: rnd(.75, 1) }); } else part(q.x + rnd(-3, 3), q.y + rnd(-3, 3), q.z + rnd(-3, 3), b.x * 9, b.y * 9, b.z * 9, '#2e211c', rnd(1.4, 3.2), rnd(.5, 1.1), { k: .8, a: .3, smoke: 1, grow: .7 }); } },
      pre(e, dt) { w.put(w.from.clone().lerp(w.go, .08 + .4 * (e / 1.6) ** 1.3), dt); if ((w.tm -= dt) < 0) { w.tm = .13; pebble(V(f.pos.x + d.x * rnd(10, 40) + rnd(-20, 20), 0, f.pos.z + d.z * rnd(10, 40) + rnd(-20, 20))); sfx('birdhit', null, { v: .5, r: .7, gap: .18 }); } S.shake = Math.max(S.shake, .12); },
      cam(q, r, ok) { let p; for (const [b, x] of [[4.2, 1.5], [4.2, -1.5], [2.8, 1.8], [2.8, -1.8]]) { p = V(f.pos.x - d.x * b + r.x * x, f.pos.y + .5, f.pos.z - d.z * b + r.z * x); if (ok(p, V(f.pos.x, f.pos.y + 1.4, f.pos.z)) && Math.hypot(p.x, p.z) < 22.4) break; } return [p, V(f.pos.x, f.pos.y + 1.9, f.pos.z).lerp(w.p, .5)]; }
    }; return w;
  },
  wind(f, d) {
    const m = new T.Group(), pts = []; for (let i = 0; i <= 16; i++) { const u = i / 16; pts.push(new T.Vector2(.9 + 2.2 * u + 7.6 * u ** 2.6, u * 24)); } const g = new T.LatheGeometry(pts, 48), ms = [[1, energy('#dfeee4', '#6d8a7c', { k: .62, speed: 1.6, twist: 1.6, sx: 7, sy: 6, cut: .3, solid: 1 })], [.72, energy('#b9d6c8', '#3f5d52', { k: .5, speed: 2.6, twist: 2.4, sx: 6, sy: 7, cut: .28, solid: 1 })], [1.22, energy('#eafff4', '#9fd8bf', { k: .5, speed: 1.2, twist: 1, sx: 9, sy: 8, cut: .52 })]].map(([s, q]) => { const o = new T.Mesh(g, q); o.scale.set(s, 1, s); m.add(o); return o; }), deb = [];
    for (let i = 0; i < 22; i++) { const o = new T.Mesh(rocks[i % 3], rockM); o.scale.setScalar(rnd(.14, .62)); o.userData = { a: rnd(TAU), h: rnd(.5, 17), v: rnd(3.5, 6) }; m.add(o); deb.push(o); } scene.add(m); const w = {
      m, p: V(f.pos.x - d.x * 8, 0, f.pos.z - d.z * 8), k: 0, t: 0, li: .4, in: V(), // in: 벽 앞 기둥에 가리지 않게 안쪽으로 당겨 그리는 만큼. 맞는 자리는 p 그대로
      put(dt) { w.t += dt; if (w.used) w.in.multiplyScalar(Math.max(0, 1 - dt * 3)); m.position.copy(w.p).add(w.in); m.scale.set(w.k, .25 + .75 * w.k, w.k); m.rotation.z = Math.sin(w.t * 1.7) * .05; m.rotation.x = Math.cos(w.t * 1.3) * .05; ms.forEach((o, i) => o.rotation.y -= dt * (5 + i * 2)); for (const o of deb) { const u = o.userData, y = (u.h + w.t * 2.6) % 18, R = 1.6 + 2.2 * y / 24 + 7.6 * (y / 24) ** 2.6; u.a += dt * u.v; o.position.set(Math.cos(u.a) * R, y, -Math.sin(u.a) * R); o.rotation.x += dt * 5; o.rotation.y += dt * 4; }
        for (let i = 0; i < 9 * N_(); i++) { const a = rnd(TAU), y = i < 5 ? rnd(.2, 1.2) : rnd(1, 14), R = (i < 5 ? rnd(1.5, 6) : 2 + 2.2 * y / 24 + 7.6 * (y / 24) ** 2.6) * w.k; part(m.position.x + Math.cos(a) * R, y, m.position.z + Math.sin(a) * R, -Math.sin(a) * 13 - Math.cos(a) * 3, rnd(1, 4), Math.cos(a) * 13 - Math.sin(a) * 3, i % 4 ? '#a59a80' : '#d8ffec', i % 4 ? rnd(.6, 1.5) : rnd(.05, .12), rnd(.35, .6), { k: i % 4 ? .8 : 2.4, a: i % 4 ? .3 : .8, smoke: i % 4 ? 1 : 0, d: .6 }); }
        if ((w.li -= dt) < 0) { w.li = rnd(.7, 1.5); bolt(V(w.p.x + rnd(-6, 6), 0, w.p.z + rnd(-6, 6))); } },
      pre(e, dt) { w.k = Math.min(1, .15 + e * .72); w.put(dt);  S.shake = Math.max(S.shake, .13); },
      cam(q, r, ok) { let p; for (const x of [3, -3, 5.5, -5.5, 0]) { p = V(f.pos.x + d.x * (7.5 + q) + r.x * x, .8, f.pos.z + d.z * (7.5 + q) + r.z * x); if (ok(p, V(f.pos.x, 1.3, f.pos.z))) break; } return [p, V((f.pos.x + m.position.x) / 2, 5.4 + q * 1.5, (f.pos.z + m.position.z) / 2)]; }
    }; { const v = inside(f.pos, d.clone().negate(), 8, 19.5); w.in.set(f.pos.x + v.x * 8, 0, f.pos.z + v.z * 8).sub(w.p); m.position.copy(w.p).add(w.in); } return w;
  },
  earth(f, d) {
    const m = new T.Group(), arm = new T.Mesh(fistG(), pbr('#c2ae94', { vc: 1, tex: 1, local: 1, scale: .24, rim: EC.earth, rk: .4, nk: 1.5, em: '#ff9a2e', ei: .02 })); arm.castShadow = arm.receiveShadow = true; arm.frustumCulled = false; arm.scale.setScalar(1.5); m.add(arm); const p = ground(V(f.pos.x + d.x * 8, 1, f.pos.z + d.z * 8)); let r = V(-d.z, 0, d.x); if (r.dot(p) < 0) r.negate(); r = inside(p, r, 22, 21); arm.scale.x *= Math.sign(r.x * d.z - r.z * d.x) || 1; /* 엄지가 시전자 쪽 */ scene.add(m); const w = {
      m, arm, p, /** 팔이 솟는 자리. 주먹이 닿는 곳에서 22 떨어진, 늘 벽 안쪽인 자리 */ put() { r = inside(p, r, 22, 21); m.position.x = p.x + r.x * 22; m.position.z = p.z + r.z * 22; m.rotation.y = Math.atan2(-r.x, -r.z); }, set(y, a) { m.position.y = y; arm.rotation.x = a; },
      pre(e, dt) { const u = Math.min(1, e / 1.15), k = 1 - (1 - u) ** 2.4; w.set(-30 * (1 - k), -.3 * k); for (let i = 0; i < 8 * N_(); i++) { const a = rnd(TAU), q = rnd(1.5, 4); part(m.position.x + Math.cos(a) * q, rnd(.2, 1), m.position.z + Math.sin(a) * q, Math.cos(a) * 4, rnd(3, 11), Math.sin(a) * 4, i % 3 ? '#a08a70' : '#6b5a46', i % 3 ? rnd(1, 2.4) : rnd(.2, .6), rnd(.7, 1.3), i % 3 ? { k: .8, a: .4, smoke: 1, grow: .8 } : { k: .8, a: 1, g: 15, smoke: 1 }); if (u < 1) part(m.position.x + rnd(-2, 2), rnd(4, 14) * k, m.position.z + rnd(-2, 2), 0, -2, 0, '#7a6853', rnd(.15, .5), 1.1, { k: .8, a: 1, g: 13, smoke: 1 }); }  S.shake = Math.max(S.shake, .22); },
      cam(q, R, ok) { let P; for (const [b, x] of [[5, -2.6], [4, -4], [5, 1.5], [3, 0]]) { P = V(f.pos.x - d.x * b + r.x * x, f.pos.y + .7, f.pos.z - d.z * b + r.z * x); if (ok(P, V(f.pos.x, f.pos.y + 1.4, f.pos.z)) && Math.hypot(P.x, P.z) < 22.4) break; } return [P, V(p.x + r.x * 14, 8 + q * 2, p.z + r.z * 14).lerp(V(f.pos.x, 2, f.pos.z), .3)]; }
    }; w.put(); return w;
  }
};
const cone = keep(new T.CylinderGeometry(.06, 1, 1, 40, 10, true)); { const p = cone.attributes.uv; for (let i = 0; i < p.count; i++) p.setY(i, .1 + .8 * p.getY(i)); }
/** 거대한 바위 팔과 주먹. 모양은 fist.js 에 구워 둔 메시 */
let fistC; function fistG() {
  if (fistC) return fistC; const n = FIST.ao.length, p = new Float32Array(n * 3), c = new Float32Array(n * 3), g = new T.BufferGeometry();
  for (let i = 0; i < n * 3; i++) { p[i] = FIST.lo[i % 3] + FIST.pos[i] * FIST.st[i % 3]; c[i] = (FIST.ao[i / 3 | 0] / 255) ** 1.4; }
  g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(FIST.nor, 3, true)); g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setIndex(new T.BufferAttribute(FIST.idx, 1));
  return fistC = keep(g);
}
/** 번개 한 줄기 */
function bolt(p) { const L = []; let x = p.x + rnd(-4, 4), z = p.z + rnd(-4, 4); for (let i = 0; i <= 9; i++) { const u = i / 9; L.push(V(x + (p.x - x) * u + (i % 9 ? rnd(-1, 1) : 0), 24 * (1 - u), z + (p.z - z) * u + (i % 9 ? rnd(-1, 1) : 0))); } const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(L, false, 'catmullrom', .05), 40, .055, 4), glowM('#d8fff0', 14, .95)); scene.add(m); addFx(.22, { m, up(dt, q) { m.material.opacity = .95 * (1 - q) * (Math.random() < .3 ? .4 : 1); } }); light(p, '#cfffe9', 90); burst(p, '#d8fff0', 12, 7, .05, .5, { k: 7, g: 8, up: 1 }); sfx('thunder', p, { gap: .25 }); }
/** 함께 떨어지는 작은 운석. 보이기만 한다 */
function pebble(p) { const m = orb({ amp: .4 }), dx = rnd(-7, 7), dz = rnd(-7, 7); scene.add(m); const s = rnd(.25, .6); m.scale.setScalar(s); addFx(.8, { m, always: 1, up(dt, q) { m.position.set(p.x + dx * (1 - q), 26 * (1 - q), p.z + dz * (1 - q)); fire(m.position, 2, .5, .7); }, end() { if (Math.hypot(p.x, p.z) < RAD) { fireball(V(p.x, .3, p.z), 1.6, .4); embers(V(p.x, .3, p.z), 10, 6); sfx('birdhit', p, { r: .75, gap: .1 }); } } }); }
const CASTU = {
  fire(f, a) {
    const P = f.prop || PROP.fire(f, flat(a.d)), p = ground(a.p, 34, a.o), m = P.m; P.used = 1; f.prop = null; setMood('fire', 5); warn(p, 7.5, 1.5, EC.fire); sfx('charge', p, { r: .8, v: .8 }); if (!P.on) P.put(P.from.clone().lerp(P.go, .48), 0); const o = P.p.clone(); let tm = 0;
    addFx(1.5, { m, up(dt, q) { P.put(V().lerpVectors(o, V(p.x, p.y + 1, p.z), q ** 1.5), dt); light(V(p.x, 3, p.z), EC.fire, 60 * q); S.shake = Math.max(S.shake, .1 + .2 * q); if ((tm -= dt) < 0) { tm = .16; pebble(V(p.x + rnd(-15, 15), 0, p.z + rnd(-15, 15))); } }, end() {
      blast(f, V(p.x, p.y + .8, p.z), 7.8, 60, { kn: 14, up: 8, burn: 2, u: 1 }); const q = V(p.x, p.y + .6, p.z); white('#ffb870', .55); fireball(q, 12, 1.3); fireball(V(q.x, q.y + 5, q.z), 7.5, 1.9); fire(q, 60 * N_(), 9, 2.8); smoke(q, 14, 7, '#3a2c25', 3.4); embers(q, 160 * N_(), 21); burst(q, '#6b5644', 50, 19, .45, 1.8, { g: 16, k: .6, smoke: 1, a: 1, up: 1 }); ringFx(p, '#ffb060', 24, .9, 7); ringFx(p, '#ff6a24', 15, .7, 6); light(q, '#ff8a3a', 900); stain(p, '#0a0604', 8, .95, 14); sfx('boom_fire'); duck(.25, 1.6); shakeAt(p, 1.6);
      const g = new T.Mesh(new T.CircleGeometry(8, 48).rotateX(-Math.PI / 2), cracks('#ff5a14', 7)); g.position.set(p.x, p.y + .05, p.z); scene.add(g); addFx(6, { m: g, up(dt, k) { g.material.uniforms.op.value = (1 - k) ** 1.4; if (Math.random() < .5) { const an = rnd(TAU), r = rnd(7); fire(V(p.x + Math.cos(an) * r, p.y + .2, p.z + Math.sin(an) * r), 1, .8, 1 - k); } } });
      const c = pillar(p, 3.2, 19); scene.add(c); addFx(1.6, { m: c, up(dt, k) { c.put(k); haze(V(p.x, p.y + 5, p.z), 11, 1); } });
    } });
  },
  water(f, a) {
    const d = f.prop?.d || flat(a.d), P = f.prop || PROP.water(f, d); P.used = 1; f.prop = null; if (P.s < -31) { P.s = -30; P.h = 1; } setMood('water', 6); let hit = 0, washed = 0; const done = new Set(), s0 = P.s; sfx('ult_water', null, { v: 1.1, r: 1.05 });
    const pool = new T.Mesh(new T.RingGeometry(.01, 23.6, 72, 18).rotateX(-Math.PI / 2), pbr('#2c7f99', { rough: .06, alpha: .8, sss: '#39c0e8', sk: .35, rim: '#d8f6ff', rk: .5, env: 1.3 })); const pp = pool.geometry.attributes.position, xz = pp.array.slice(); pool.receiveShadow = true; scene.add(pool);
    addFx(8, { m: pool, up(dt, q, e) { const lv = .62 * (1 - clamp((e.e - 3.4) / 4.2, 0, 1)) - .02; for (let i = 0; i < pp.count; i++) { const x = xz[i * 3], z = xz[i * 3 + 2], s = x * d.x + z * d.z, w = clamp((P.s + 2 - s) / 5, 0, 1); pp.setY(i, -.12 + (lv + .12) * w + w * lv * .22 * (Math.sin(x * 1.1 + S.t * 3) + Math.sin(z * 1.3 - S.t * 2.6 + x * .4))); } pp.needsUpdate = true; pool.geometry.computeVertexNormals(); pool.material.opacity = Math.min(.82, (8 - e.e) * .5); } });
    addFx((38 - s0) / 17, { m: P.m, up(dt, q) { P.s += dt * 17; P.h = Math.min(1, P.h + dt) * (P.s > 24 ? Math.max(.2, 1 - (P.s - 24) / 18) : 1); P.put(dt); S.shake = Math.max(S.shake, .16);
      const t = other(f), at = v => v.x * d.x + v.z * d.z; if (!hit && at(t.pos) < P.s + 2.4 && t.pos.y < 9) { hit = 1; let dry = 0; for (let k = .5; k < 5; k += .3) if (solid(V(t.pos.x - d.x * k, t.pos.y + 1.1, t.pos.z - d.z * k))) dry = 1; // 기둥이나 벽 뒤는 물살이 약하다
        hurt(t, dry ? 17 : 37, f, { k: V(d.x * (dry ? 5 : 15), dry ? 2 : 5, d.z * (dry ? 5 : 15)), slow: 2, u: 1 }); }
      wallsIn(f, c => at(c) < P.s + 3, 90, done); covers.forEach((c, i) => { if (!done.has(i) && at(c.c) < P.s + 3) { done.add(i); const q = V(c.c.x - d.x, Math.min(2, c.c.top * .5), c.c.z - d.z); water(q, 40 * N_(), 11, .16, { vx: d.x * 4, vz: d.z * 4 }); smoke(q, 5, 2, '#dfeff5', 2); if (c.stage < 2) chipAt(f, i, q, 90); } });
      const cs = at(cam.position); if (!washed && cs < P.s + 1.5 && !S.auto) { washed = 1; ui.wash = 1; sfx('wash'); shakeAt(cam.position, .7); } } });
  },
  wind(f, a) {
    const d = flat(a.d), P = f.prop || PROP.wind(f, d); P.used = 1; f.prop = null; setMood('wind', 7.5); let tick = 0, sn = 0; if (P.k < .2) P.k = .2; const p = P.p;
    addFx(7, { m: P.m, up(dt, q, e) {
      const t = other(f), dx = t.pos.x - p.x, dz = t.pos.z - p.z, l = Math.hypot(dx, dz) || 1, v = Math.min(l, (e.e < 1.2 ? 9 : 5.3) * dt); p.x += dx / l * v; p.z += dz / l * v; P.k = Math.min(1, P.k + dt) * (e.e > 6.4 ? Math.max(.05, 1 - (e.e - 6.4) * 1.5) : 1); P.put(dt); shakeAt(p, .2);
      if ((sn -= dt) < 0) { sn = 3.6; sfx('ult_wind', p, { v: 1.2 }); } if (l < 7.5 && t.sim && S.ph === 'play' && t.dash <= 0) { t.vel.x -= dx / l * 21 * dt; t.vel.z -= dz / l * 21 * dt; }
      if ((tick -= dt) < 0) { tick = .3; if (l < 2.7 && t.pos.y < 6) hurt(t, 4.4, f, { k: V(0, 1.5, 0), u: 1 }); wallsIn(f, c => near(c, p.x, p.z)[2] < 2, 30); covers.forEach((c, i) => { if (c.stage < 2 && near(c.c, p.x, p.z)[2] < 2) chipAt(f, i, V(p.x, rnd(.5, 3), p.z), 12); }); }
    }, end() { const q = V(p.x, 1.5, p.z); burst(q, '#c9ffe2', 80 * N_(), 24, .4, .8, { k: 1.6, a: .45 }); smoke(q, 16, 4, '#a59a80', 2); ringFx(V(p.x, 0, p.z), EC.wind, 14, .7, 4); sfx('gust', q, { v: 1.3, r: .7 }); sfx('thunder', q); shakeAt(q, .6); } });
  },
  earth(f, a) { // 세 번 내리친다. 내리칠 때마다 상대 쪽으로 조금씩 옮겨 가고 마지막이 가장 크다
    const d = flat(a.d), P = f.prop || PROP.earth(f, d), p = P.p, at = [.5, 1.6, 2.8]; P.used = 1; f.prop = null; setMood('earth', 6); let n = 0, from = p.clone(), to = p.clone(); warn(p, 3.4, .5, EC.earth);
    addFx(4.4, { m: P.m, up(dt, q, e) {
      const t0 = n ? at[n - 1] : 0, u = n > 2 ? 1 : clamp((e.e - t0) / (at[n] - t0), 0, 1), lift = n && n < 3 ? Math.sin(Math.min(1, u / .62) * Math.PI / 2) * (1 - Math.max(0, (u - .62) / .38) ** 2.6) : 0;
      if (n && n < 3) p.lerpVectors(from, to, Math.min(1, u / .6)); P.put();
      if (!n) P.set(1.6 * u, -.3 + (Math.PI / 2 + .3) * u ** 2.6); else P.set(1.6 - (e.e < 3.4 ? 0 : (e.e - 3.4) ** 2 * 9), Math.PI / 2 - (n === 2 ? 1.15 : .85) * lift);
      if (n < 3 && u >= 1) { quake(f, p.clone(), n++); if (n < 3) { const t = other(f).pos, v = V(t.x - p.x, 0, t.z - p.z).clampLength(0, 6.5); from = p.clone(); to = ground(V(p.x + v.x, 1, p.z + v.z)); warn(to, n === 2 ? 4.2 : 3.4, at[n] - at[n - 1], EC.earth); sfx('swingbig', to, { v: 1.5, r: .5 }); } }
    } });
  }
};
function quake(f, p, n = 2) {
  const end = n === 2, far = end ? 44 : 27, T0 = end ? 1.7 : 1.05; let hit = 0, w = 0; white('#ffe0a8', end ? .45 : .22); sfx('slam', p, { v: end ? 1.5 : 1.15, r: end ? .85 : 1.05 }); duck(.3, 1); shakeAt(p, end ? 1.7 : 1.1); smoke(p, 34, 5, '#a08a70', 2.8); burst(V(p.x, p.y + .4, p.z), '#7a6853', 60, 18, .45, 1.7, { g: 17, k: .7, smoke: 1, a: 1, up: 1 }); embers(p, 50, 14); light(V(p.x, 1, p.z), EC.earth, 500); ringFx(p, EC.earth, 34, 1.5, 5); blast(f, V(p.x, p.y + .6, p.z), end ? 4.2 : 3.4, end ? 6 : 4, { kn: 4, up: end ? 5 : 3, u: 1 }, f.sim ? undefined : null);
  if (n !== 1) { const g = new T.Mesh(new T.CircleGeometry(24, 64).rotateX(-Math.PI / 2), cracks('#ffa030', 6)); g.position.set(0, .06, 0); scene.add(g); g.material.uniforms.gr.value = 1.6; addFx(4.5, { m: g, up(dt, q, e) { g.material.uniforms.op.value = Math.min(1, e.e * 3) * (1 - q) ** 1.5; } }); }
  const S_ = []; for (let r = 2.4; r < far + 2; r += 2) { const n = Math.floor(r * 2.1); for (let i = 0; i < n; i++) { const a = (i + rnd(-.3, .3)) / n * TAU, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (Math.hypot(x, z) < RAD - .3 && Math.hypot(x, z) > 3.5) S_.push([x, z, r + rnd(-.6, .6), rnd(.8, 1.5), new T.Quaternion().setFromEuler(new T.Euler(Math.sin(a) * .45 + rnd(-.2, .2), rnd(TAU), -Math.cos(a) * .45 + rnd(-.2, .2)))]); } }
  const im = new T.InstancedMesh(keepSpike, rockM, S_.length), M = new T.Matrix4(), sc = V(), ps = V(); im.castShadow = true; im.frustumCulled = false; scene.add(im); const done = new Set();
  addFx(3, { m: im, up(dt, q, e) { const r = far * Math.min(1, e.e / T0) ** .85; S_.forEach(([x, z, R, h, qt], i) => { const k = (r - R) / 26 * 1.7; const y = k <= 0 ? .001 : Math.min(1, k * 11) * (1 - clamp((k - .28) * 3.2, 0, .999)); im.setMatrixAt(i, M.compose(ps.set(x, -.25, z), qt, sc.set(1.25, h * y * (end ? 1.15 : .8), 1.25))); }); im.instanceMatrix.needsUpdate = true;
    if (e.e < T0) { for (let i = 0; i < 12 * N_(); i++) { const an = rnd(TAU), x = p.x + Math.cos(an) * r, z = p.z + Math.sin(an) * r; if (Math.hypot(x, z) < RAD) { smoke(V(x, .1, z), 1, 1.2, '#a08a70', 1.2); part(x, .2, z, 0, rnd(4, 10), 0, '#7a6853', rnd(.15, .4), .9, { g: 16, k: .7, smoke: 1, a: 1 }); } } S.shake = Math.max(S.shake, .3 * (1 - e.e / T0));
      const t = other(f), l = Math.hypot(t.pos.x - p.x, t.pos.z - p.z); if (!hit && l < r && l >= w - 1 && t.pos.y - floorAt(t.pos.x, t.pos.z, t.pos.y + .1) < .3) { hit = 1; hurt(t, end ? 15 : 12, f, { k: knock(p, t, end ? 6 : 3, end ? 7 : 3.5), slow: end ? 2 : .8, u: 1 }); }
      wallsIn(f, c => Math.hypot(c.x - p.x, c.z - p.z) < r, 40, done); covers.forEach((c, i) => { if (!done.has(i) && Math.hypot(c.c.x - p.x, c.c.z - p.z) < r) { done.add(i); if (c.stage < 2) chipAt(f, i, V(c.c.x + (p.x - c.c.x) * .1, .7, c.c.z + (p.z - c.c.z) * .1), end ? 34 : 23); } }); w = r; } } });
}

/* ═════ 땅의 돌벽: 몇 대면 부서지고, 세운 사람이 바짝 붙어 평타를 누르면 걷어차 날린다 ═════ */
const walls = [], WHP = 28, KICKT = HIT;
function raiseWall(f, id, c, g, y) {
  const w = { id, f, c, g, y, b: new Wall(), w: 0, fly: null, gone: false }; cols.push(c); walls.push(w); g.position.set(c.x, y, c.z); g.rotation.y = c.rot; g.add(w.b.m);
  scene.add(g); const p = V(c.x, y, c.z); smoke(p, 14, 2, '#a08a70', 1); sfx('wall', p); shakeAt(p, .2);
  w.e = addFx(5.5, { m: g, wall: w, up(dt, q, e) { if (w.gone) { w.b.shape(Math.max(.3, 2.8 - 34 * e.e * e.e)); g.position.y = y - .8 * Math.max(0, e.e - 1.3); return; } if (w.fly) flyWall(w, dt, e); else g.position.y = y - 2.8 * (1 - Math.min(1, e.e * 6)) - 2.9 * Math.max(0, e.e - 5.1) * 2.5; }, end() { dropWall(w); } }); return w;
}
function dropWall(w) { w.gone = true; let i = cols.indexOf(w.c); if (i >= 0) cols.splice(i, 1); i = walls.indexOf(w); if (i >= 0) walls.splice(i, 1); w.h?.off(); }
/** 때린 쪽 컴퓨터가 정하고 상대에게 알려 준다 */
function wallAt(f, w, p, d) { if (!f.sim || S.ph !== 'play' || w.gone) return; const v = p.toArray().map(n => +n.toFixed(2)); d = +d.toFixed(1); ev('x', w.id, d, ...v); wearWall(w, V(...v), d); }
/** 넓게 퍼지는 마법이 닿은 상대 벽을 깎는다. done 을 주면 벽마다 한 번만 */
function wallsIn(f, on, d, done) { if (f.sim) for (const w of [...walls]) if (w.f !== f && !done?.has(w) && on(w.c)) { done?.add(w); wallAt(f, w, V(w.c.x, w.y + 1.3, w.c.z), d); } }
function wearWall(w, p, d) {
  if (w.gone) return; w.w = Math.min(1, w.w + d / WHP); if (w.w >= 1) return breakWall(w, V(w.c.x - p.x, 0, w.c.z - p.z).setLength(3)); const q = w.g.worldToLocal(p.clone()), o = V(p.x - w.c.x, 0, p.z - w.c.z), n = V(Math.sin(w.c.rot), 0, Math.cos(w.c.rot)); n.multiplyScalar(o.dot(n) < 0 ? -1 : 1);
  w.b.hit(q, Math.min(1, d / WHP)); w.c.top = w.y + 2.8 - .7 * w.w; // 맞은 자리의 조각이 때린 쪽으로 떨어진다
  chunks(p, 6 + Math.round(d * .25), 2, n.clone().multiplyScalar(2.6), .5, w.c.rot); chunks(V(p.x, w.y + 2.1, p.z), 5, 2, n.multiplyScalar(1.2), .8, w.c.rot); burst(p, '#8d7a64', 18, 6, .16, .8, { g: 14, k: .8, smoke: 1, a: 1, up: 1 }); smoke(p, 2, .8, '#b7a288', .45); sfx('earthhit', p, { v: .8, r: 1.2 });
}
/** 깨진 돌덩이가 튀어 떨어진다 */
function chunks(p, n, v, d, wide = 0, rot = 0) {
  for (let i = 0; i < n; i++) { const m = new T.Mesh(rocks[i % 3], rockM), s = rnd(.1, .2) * (wide ? 1.7 : 1), x = rnd(-wide, wide), u = V(d.x + rnd(-v, v), rnd(1.5, 5.5), d.z + rnd(-v, v)), y0 = p.y - (wide ? rnd(-.4, 1.2) : 0); m.scale.set(s, s * rnd(.7, 1.3), s * .8); m.position.set(p.x + Math.cos(rot) * x, y0, p.z - Math.sin(rot) * x); m.castShadow = true; scene.add(m); const r = rnd(3, 9), fl = floorAt(p.x, p.z, p.y, 0);
    addFx(1.3, { m, up(dt, q) { u.y -= 17 * dt; m.position.addScaledVector(u, dt); if (m.position.y < fl + s * .6) { m.position.y = fl + s * .6; u.y = Math.abs(u.y) * .3; u.x *= .6; u.z *= .6; } else { m.rotation.x += r * dt; m.rotation.z += r * .7 * dt; } if (q > .8) m.scale.multiplyScalar(1 - dt * 7); } }); }
}
function breakWall(w, d, big = 1) {
  if (w.gone) return; const p = V(w.c.x, w.y + 1.2, w.c.z); dropWall(w); w.e.e = 0; w.e.t = 1.9; w.g.rotation.set(0, w.c.rot, 0); chunks(p, 20, 3 * big, d, 1.9, w.c.rot); burst(p, '#8d7a64', 40 * N_(), 8 * big, .24, 1.2, { g: 15, k: .8, smoke: 1, a: 1, up: 1 }); smoke(p, 14, 2.2, '#b09a7e', 1.4); sfx('crumble', p); shakeAt(p, .3 * big);
}
/** 발이 닿는 거리에서 마주 보고 있는 자기 벽 */
function kickable(f) { if (f.k !== 'earth' || f.air) return null; const d = dirOf(f.yaw, 0); return walls.find(w => { if (w.f !== f || w.fly || w.gone || w.e.e < .2 || w.e.e > 4.9 || f.pos.y > w.c.top - 1.2) return false; const [a, b, l] = near(w.c, f.pos.x, f.pos.z); return l < 1.25 && -(a * d.x + b * d.z) > .5; }) || null; }
function kick(f) { castPose(f.model, KICK, 0); sfx('swingbig', eye(f), { v: 1.1, r: .9 }); }
/** 걷어차인 벽이 날아간다. 두 화면이 같도록 시작한 자리와 방향을 함께 받는다 */
function launch(f, id, x, y, z, rot, dx, dz) {
  let w = walls.find(q => q.id === id); if (!w) { const c = { x, z, hx: 2.2, hz: .35, rot, box: 1, top: y + 2.8 }; w = raiseWall(f, id, c, new T.Group(), y); } if (w.fly) return;
  const d = V(dx, 0, dz).normalize(), p = V(x - d.x * .5, y + 1, z - d.z * .5); w.c.x = x; w.c.z = z; w.fly = { d, r: rot + wrapPi(Math.atan2(d.x, d.z) - rot), s: 0, t: 0 }; w.e.e = .3; w.e.t = 3; w.h = danger(2.6);
  sfx('earthhit', p, { v: 1.35, r: .75 }); sfx('charge_e', p); burst(p, '#c8b296', 30, 8, .16, .7, { g: 10, k: .9, smoke: 1, a: 1, up: 1 }); smoke(V(p.x, y + .1, p.z), 3, 1, '#a08a70', .6); ringFx(V(p.x, y, p.z), EC.earth, 3, .35, 4); shakeAt(p, .4); if (f === me && !S.auto) ui.kick = 1;
}
const wrapPi = a => a - Math.PI * Math.round(a / Math.PI);
function flyWall(w, dt, e) {
  const F = w.fly, c = w.c, d = F.d, v = Math.min(26, 11 + F.t * 90), t = other(w.f); F.t += dt; F.s += v * dt; c.x += d.x * v * dt; c.z += d.z * v * dt; c.rot += (F.r - c.rot) * Math.min(1, dt * 16); w.g.position.set(c.x, w.y + .05 * Math.sin(F.t * 50), c.z); w.g.rotation.set(0, c.rot, 0); w.g.rotateOnAxis(V(1, 0, 0), .13 * Math.sign(Math.cos(c.rot - Math.atan2(d.x, d.z)))); w.h.x = c.x + d.x * 3; w.h.z = c.z + d.z * 3; S.shake = Math.max(S.shake, .05);
  const sx = d.z, sz = -d.x; for (let i = 0; i < 7 * N_(); i++) { const u = rnd(-2.2, 2.2); part(c.x + sx * u - d.x * .4, w.y + rnd(.05, .4), c.z + sz * u - d.z * .4, d.x * rnd(2, 9) + sx * rnd(-2, 2), i % 3 ? rnd(.3, 2) : rnd(1, 6), d.z * rnd(2, 9) + sz * rnd(-2, 2), i % 3 ? '#a08a70' : '#ffb45a', i % 3 ? rnd(.3, .8) : rnd(.03, .07), rnd(.25, .5), i % 3 ? { k: .8, a: .2, smoke: 1, grow: .8 } : { k: 7, a: 1, g: 12 }); }
  if (t.hp > 0 && near(c, t.pos.x, t.pos.z)[2] < .75 && t.pos.y < c.top - .4) { hurt(t, 32, w.f, { k: V(d.x * 13, 6.5, d.z * 13) }); sfx('earthhit', t.pos, { v: 1.3, r: .7 }); return breakWall(w, d.clone().multiplyScalar(6), 1.4); }
  const hit = [-1.7, 0, 1.7].map(u => V(c.x + sx * u + d.x * .5, w.y + 1, c.z + sz * u + d.z * .5)).find(p => Math.hypot(p.x, p.z) > RAD || cols.some(q => q !== c && q.top > w.y + 1 && near(q, p.x, p.z)[2] < 0));
  if (hit) { chip(w.f, hit, 46, 1.2); return breakWall(w, d.clone().multiplyScalar(-2), 1.3); } if (F.s > 30) breakWall(w, d.clone().multiplyScalar(5));
}

/* ═════ 지형지물이 닳는 것: 쏜 쪽 컴퓨터가 정하고 상대에게 알려 준다 ═════ */
function chipAt(f, i, p, d) { if (!f.sim || S.ph !== 'play') return; const v = p.toArray().map(n => +n.toFixed(2)); d = +d.toFixed(1); wearCover(i, V(...v), d); ev('w', i, d, ...v); }
/** p 에서 r 안에 있는 지형지물을 깎는다 */
function chip(f, p, d, r = .4) { if (!f.sim || S.ph !== 'play') return; wallsIn(f, c => Math.hypot(Math.max(0, near(c, p.x, p.z)[2]), Math.max(0, p.y - c.top)) < r, d); covers.forEach((c, i) => { if (c.stage > 1) return; const [a, b, l] = near(c.c, p.x, p.z), h = Math.max(0, p.y - c.c.top), q = Math.hypot(Math.max(0, l), h); if (q < r) chipAt(f, i, V(p.x - a * Math.max(0, l), Math.min(p.y, c.c.top), p.z - b * Math.max(0, l)), d * (1 - .5 * q / r)); }); }
function wearCover(i, p, d) {
  const c = covers[i]; if (!c || c.stage > 1) return; const h0 = c.c.top, broke = c.hit(p, d), n = Math.min(14, 3 + d * .25), o = V(p.x - c.c.x, .4, p.z - c.c.z).normalize();
  for (let j = 0; j < n; j++) part(p.x, p.y, p.z, o.x * rnd(1, 6) + rnd(-2, 2), rnd(0, 5), o.z * rnd(1, 6) + rnd(-2, 2), j % 2 ? '#c8b296' : '#8d7a64', rnd(.05, .06 + Math.min(.2, d * .006)), rnd(.6, 1.2), { k: .85, a: 1, g: 14, smoke: 1, d: .6 }); smoke(p, Math.min(5, 1 + d * .06), .8, '#b7a288', .6);
  if (!broke) return; const g = V(c.c.x, 0, c.c.z); sfx('crumble', g); smoke(V(g.x, c.c.top, g.z), 16, 2.2, '#b09a7e', 1.6); shakeAt(g, .4); burst(V(g.x, Math.max(.6, c.c.top), g.z), '#8d7a64', 26, 7, .22, 1.3, { g: 15, k: .8, smoke: 1, a: 1, up: 1 });
  if (c.tall && h0 > 3) { const m = new T.Mesh(topG(), topM), ax = V(o.z, 0, -o.x).normalize().negate(), dir = V(-o.x, 0, -o.z).normalize(); m.castShadow = true; scene.add(m); burst(V(g.x, 6.2, g.z), EC[KEYS[covers.filter(q => q.tall).indexOf(c)]] || '#fff', 24, 6, .12, .9, { g: 9, k: 4 }); // 윗도막이 맞은 반대쪽으로 넘어간다
    addFx(1.05, { m, up(dt, q) { const u = q * q; m.position.set(g.x + dir.x * 2.3 * u, 4 - 3.2 * u, g.z + dir.z * 2.3 * u); m.quaternion.setFromAxisAngle(ax, -1.62 * u); if (Math.random() < .4) smoke(m.position, 1, 1.4, '#b09a7e', .7); }, end() { const e = V(g.x + dir.x * 2.4, .4, g.z + dir.z * 2.4); smoke(e, 18, 2.6, '#b09a7e', 1.7); burst(e, '#8d7a64', 36, 8, .28, 1.4, { g: 15, k: .8, smoke: 1, a: 1, up: 1 }); sfx('earthhit', e, { v: 1.3, r: .7 }); shakeAt(e, .6); } }); }
}
const mend = () => covers.forEach(c => c.reset());

/* ═════ 불의 F: 기를 모아 쏘는 큰 불공 ═════ */
const CHG = 1.1;
function charge(f) {
  castPose(f.model, CHARGE, 0); f.model.A.rel = CHG; dropCharge(f); const g = new T.Group(), b = orb({ amp: .32, speed: .5, hot: 1.05 }); g.add(b); g.scale.setScalar(.01); scene.add(g); sfx('charge', f.pos);
  f.chg = addFx(CHG + .5, { m: g, up(dt, q, e) { if (f.hp <= 0 || f.chg !== e) { e.e = e.t; g.visible = false; return; } const k = Math.min(1, e.e / CHG), p = chgAt(f), r = .1 + .62 * k ** .8; g.position.copy(p); g.scale.setScalar(r * (1 + .05 * Math.sin(e.e * 40))); b.rotation.y += dt * 1.6; haze(p, r * 2.6, .7);
    for (let i = 0; i < 2; i++) if (Math.random() < .3 + k * .5) { const a = rnd(TAU), u = rnd(-.5, .9), s = Math.sqrt(1 - u * u), w = r * rnd(.24, .42); flame(p.x + Math.cos(a) * s * r * .8, p.y + u * r * .8, p.z + Math.sin(a) * s * r * .8, Math.cos(a) * s * 1.2, rnd(1, 2.6), Math.sin(a) * s * 1.2, w, w * rnd(2.6, 4), rnd(.25, .5), { up: 6, heat: rnd(.8, 1.05) }); }
    for (let i = 0; i < 5; i++) { const a = rnd(TAU), u = rnd(-1, 1), s = Math.sqrt(1 - u * u), R = rnd(1.6, 2.8), n = V(Math.cos(a) * s, u, Math.sin(a) * s); part(p.x + n.x * R, p.y + n.y * R, p.z + n.z * R, -n.x * R * 2.8 - n.z * 2, -n.y * R * 2.8, -n.z * R * 2.8 + n.x * 2, i % 2 ? '#ff7a1a' : '#ffc060', rnd(.025, .06), .34, { k: 9, a: .8, d: 0 }); } light(p, EC.fire, 10 + 45 * k); if (f === me && !S.auto) S.shake = Math.max(S.shake, .05 * k); if (Math.random() < .5) embers(V(f.pos.x + rnd(-.8, .8), f.pos.y + .05, f.pos.z + rnd(-.8, .8)), 1, 2); } });
}
function dropCharge(f) { f.chg = null; }
const chgAt = f => { const h = f.model.d ? f.model.hand[0].clone().lerp(f.model.hand[1], .5) : V(f.pos.x, f.pos.y + 2.1, f.pos.z); h.y += .62; return h; };
/* ═════ X: 원소마다 하나씩 있는 큰 공격 ═════ */
/** 지나가는 큰 마법이 AI 눈에 위험한 곳으로 보이게 한다 */
const bladeG = keep((() => { const p = new T.Shape(); p.moveTo(.18, 0); p.bezierCurveTo(.25, .75, .95, 1.25, 1.75, .95); p.bezierCurveTo(1.3, .85, .95, .5, .85, -.12); p.bezierCurveTo(.6, -.3, .3, -.25, .18, 0); return new T.ShapeGeometry(p, 10); })());
const danger = r => { const h = { x: 0, z: 0, r, off() { const i = hazards.indexOf(h); if (i >= 0) hazards.splice(i, 1); } }; hazards.push(h); return h; };
const walled = (x, z, y) => Math.hypot(x, z) > RAD || cols.some(c => c.top > y + 1 && near(c, x, z)[2] < 0);
const arcW = keep(new T.CylinderGeometry(1, .86, 1, 48, 10, true, -1.05, 2.1));
/** 불: 앞으로 나아가며 넓어지는 초승달 불길 */
function slash(f, a) {
  const d = flat(a.d), o = V(a.o.x, 0, a.o.z), yaw = Math.atan2(d.x, d.z), g = new T.Group(), A = [[1, 2.3, 1, -.05, 0], [.9, 1.5, 1.15, -.1, .05], [1.1, 1.6, .85, .02, 0]].map(([r, h, hot, cut, y]) => { const m = new T.Mesh(arcW, blaze({ nx: 3, sy: .55, speed: 1.5, amp: .12, face: 0, ends: 1, hot, cut })); m.scale.set(r, h, r); m.position.y = h / 2 + y - .15; g.add(m); return m; }), h = danger(3), done = new Set(), c = V(); let hit = 0, tm = 0;
  scene.add(g); g.rotation.y = yaw; sfx('firebig', a.o, { v: .9, r: 1.2 }); sfx('swingbig', a.o, { v: 1.3, r: .8 }); shakeAt(a.o, .3); if (f === me && !S.auto) ui.kick = 1;
  addFx(1.15, { m: g, up(dt, q, e) {
    const s = 1 + e.e * 17, R = 1.5 + 3.2 * Math.min(1, e.e / .55), y = 0; c.copy(o).addScaledVector(d, s - R); g.position.set(c.x, y, c.z); g.scale.set(R, 1 + .25 * Math.sin(e.e * 20), R); h.x = o.x + d.x * (s + 2); h.z = o.z + d.z * (s + 2); for (const m of A) m.material.uniforms.op.value = Math.min(1, e.e * 9) * (1 - q ** 4);
    haze(V(c.x + d.x * R, 1, c.z + d.z * R), 3, .7); for (let i = 0; i < 4 * N_(); i++) { const an = yaw + rnd(-1.05, 1.05), x = c.x + Math.sin(an) * R, z = c.z + Math.cos(an) * R; if (Math.hypot(x, z) > RAD) continue; const w = rnd(.22, .45); if (i % 4 < 3) flame(x, rnd(.1, .7), z, d.x * 6, rnd(1, 4), d.z * 6, w, w * rnd(2.4, 4), rnd(.25, .5), { heat: rnd(.8, 1) }); if (i % 2 === 0) embers(V(x, .6, z), 1, 4); }
    if ((tm -= dt) < 0) { tm = .07; const an = yaw + rnd(-.9, .9), x = c.x + Math.sin(an) * R, z = c.z + Math.cos(an) * R; if (Math.hypot(x, z) < RAD) stain(V(x, .1, z), '#0c0705', 1, .7, 4); light(V(o.x + d.x * s, 1, o.z + d.z * s), EC.fire, 70); }
    const on = (x, z, w) => { const dx = x - c.x, dz = z - c.z, l = Math.hypot(dx, dz); return Math.abs(l - R) < w && Math.abs(wrap(Math.atan2(dx, dz) - yaw)) < 1.1; }, t = other(f);
    if (!hit && on(t.pos.x, t.pos.z, .95) && t.pos.y < .85) { const u = V(t.pos.x - o.x, 0, t.pos.z - o.z), l = u.length(), p = V(o.x, 1, o.z); if (march(p, u.divideScalar(l || 1), l, t).distanceTo(V(t.pos.x, 1, t.pos.z)) < 1.5) { hit = 1; hurt(t, 25, f, { k: V(d.x * 7, 5, d.z * 7), burn: 2 }); fireball(V(t.pos.x, t.pos.y + 1, t.pos.z), 1.8, .45); sfx('firehit', t.pos, { v: 1.2, r: .85 }); shakeAt(t.pos, .35); } }
    wallsIn(f, c => on(c.x, c.z, 1), 30, done); covers.forEach((k, i) => { if (!done.has(i) && on(k.c.x, k.c.z, 1)) { done.add(i); chipAt(f, i, V(k.c.x - d.x * .5, .8, k.c.z - d.z * .5), 24); } });
  }, end: h.off });
}
/** 물: 상대를 쫓아가 무는 물의 용. 머리가 지나간 길을 몸이 그대로 따라간다 */
function dragon(f, a) {
  const n = 36, body = rope(n, 16), head = wyrm(), g = new T.Group(), p = a.o.clone().addScaledVector(a.d, .8), v = a.d.clone(), u = V(), w = V(), way = [], pt = Array.from({ length: n + 1 }, () => p.clone()), h = danger(1.6); let hit = 0, dead = 0, wet = 0;
  v.y = Math.max(v.y, -.1) + .35; v.normalize(); g.add(body, head); scene.add(g); for (let i = 0; i < 120; i++) way.push(p.clone()); sfx('waterbig', p, { v: 1, r: .75 }); sfx('rush', p, { v: 1.1, r: .7 }); shakeAt(p, .3); splash(p, .8); if (f === me && !S.auto) ui.kick = 1;
  const bite = q => { dead = .001; h.off(); splash(q, 2); SND.splash(q, 2); light(q, EC.water, 60); shakeAt(q, .5); ringFx(V(q.x, floorAt(q.x, q.z, q.y, 0), q.z), EC.water, 3.4, .4, 2); };
  addFx(3, { m: g, up(dt, q, e) {
    const t = other(f); if (!dead) {
      w.set(t.pos.x, t.pos.y + 1, t.pos.z).sub(p); const l = w.length(), an = v.angleTo(w.divideScalar(l || 1)); if (t.hp > 0 && an > .001 && an < 2.2) v.lerp(w, Math.min(1, (e.e < .25 ? 1.2 : 2.1) * dt / an)).normalize();
      p.addScaledVector(v, 18.5 * dt); u.set(-v.z, 0, v.x).normalize(); const b = Math.sin(e.e * 8.5) * .55 * Math.min(1, l / 6, e.e * 3), k = p.clone().addScaledVector(u, b); k.y += Math.cos(e.e * 6.5) * .3 * Math.min(1, l / 6); way.unshift(k); way.pop(); way.unshift(k.clone().addScaledVector(v, .001)); way.pop();
      h.x = p.x + v.x * 2; h.z = p.z + v.z * 2; for (let i = 0; i < 3; i++) drop(way[Math.floor(rnd(30))], .4, V(-v.x * 3, 1, -v.z * 3), .3); light(k, EC.water, 14);
      if (!hit && inBody(t, k, .75)) { hit = 1; bite(V(t.pos.x, t.pos.y + 1, t.pos.z)); hurt(t, 30, f, { k: V(v.x * 8, 7, v.z * 8), slow: 1 }); } else if (e.e > 2.2 || solid(k, .1)) { chip(f, k, 30, 1.2); bite(k); }
    } else { dead += dt; if (dead > .5) { e.e = e.t; return; } for (let i = 0; i < 4; i++) { way.shift(); way.push(way[way.length - 1]); } if ((wet -= dt) < 0) { wet = .06; for (let i = 0; i < 6; i++) drop(way[Math.floor(rnd(40))], .5, V(0, 1, 0), .4); } }
    for (let i = 0; i <= n; i++) pt[i].copy(way[Math.min(way.length - 1, i * 2 + 1)]); body.draw(pt, x => (.16 + .3 * Math.sin(Math.min(1, x * 1.5 + .28) * Math.PI * .9)) * (1 - x * .75)); const c = Math.min(1, dead * 2.2); body.fade(1, c); head.visible = !dead; head.position.copy(way[0]); head.lookAt(V().copy(way[0]).add(way[0]).sub(way[4])); head.jaw.rotation.x = .32 + .28 * Math.sin(e.e * 11);
  }, end: h.off });
}
/** 바람: 나갔다가 돌아오는 큰 칼날 */
function disc(f, a) {
  const g = new T.Group(), s = new T.Group(), d = a.d.clone(), o = a.o.clone().addScaledVector(d, 1), L = clamp(a.p.distanceTo(a.o) + 2.5, 9, 17), T1 = .62, h = danger(2), hits = [0, 0]; let back = 0, p = o.clone(), v = 14;
  for (let i = 0; i < 4; i++) { const m = new T.Mesh(bladeG, windM); m.rotation.z = i * Math.PI / 2; m.scale.setScalar(.95); s.add(m); } for (const r of [.5, 1.45]) { const m = new T.Mesh(ringT, windM); m.scale.setScalar(r); s.add(m); }
  const haze = new T.Mesh(tube, energy('#d6ffe9', '#4fd59a', { k: 1.5, speed: 1, twist: 1.4, sx: 7, sy: 2 })); haze.scale.set(1.7, .9, 1.7); haze.rotation.x = Math.PI / 2; s.add(haze);
  g.rotation.y = Math.atan2(d.x, d.z); s.rotation.x = Math.PI / 2 - .7; s.rotation.order = 'YXZ'; g.add(s); scene.add(g); light(o, EC.wind, 50); halo(o, d, EC.wind, 2); sfx('windbig', o, { v: 1.1, r: .85 }); sfx('swingbig', o, { v: 1, r: 1.2 }); if (f === me && !S.auto) ui.kick = .8;
  addFx(3, { m: g, up(dt, q, e) {
    if (!back) { const w = V().copy(o).addScaledVector(d, L * Math.sin(Math.min(1, e.e / T1) * Math.PI / 2)); if (solid(w, .1) || e.e >= T1) { back = 1; chip(f, w, 18, 1.3); sfx('windhit', p, { r: .8, v: 1.1 }); sfx('gust', p, { v: .6, r: 1.3 }); } else p.copy(w); }
    else { v = Math.min(34, v + 46 * dt); const w = eye(f).sub(p), l = w.length(); if (l < 1.1 || f.hp <= 0) { e.e = e.t; return; } p.addScaledVector(w.divideScalar(l), Math.min(l, v * dt)); }
    if (solid(V(p.x, p.y - .5, p.z))) p.y += dt * 4;
    g.position.copy(p); s.rotation.z -= dt * 24; g.rotation.z = .3 * Math.sin(e.e * 5); h.x = p.x; h.z = p.z; for (let i = 0; i < 5; i++) { const an = rnd(TAU), x = Math.cos(an) * 1.25, z = Math.sin(an) * 1.25; part(p.x + x, p.y + rnd(-.1, .1), p.z + z, -z * 7, rnd(-.6, .6), x * 7, '#c9ffe2', rnd(.12, .34), .3, { k: 1.8, a: .45, d: 1.5 }); }
    if (p.y < 2.2 && Math.random() < .5) smoke(V(p.x, floorAt(p.x, p.z, p.y, 0) + .1, p.z), 1, 1, '#a89a84', .5); const t = other(f), y = clamp(p.y, t.pos.y + .2, t.pos.y + 1.7);
    if (!hits[back] && Math.hypot(t.pos.x - p.x, t.pos.z - p.z) < 1.85 && Math.abs(p.y - y) < .7) { hits[back] = 1; const c = V(t.pos.x, t.pos.y + 1.1, t.pos.z), k = back ? eye(f).sub(p).setY(0).normalize() : flat(d); hurt(t, 16, f, { k: k.multiplyScalar(5).setY(3) }); burst(c, '#c9ffe2', 26, 10, .2, .45, { k: 2 }); halo(c, k.setY(0).normalize(), EC.wind, 1.8); sfx('windhit', c, { v: 1.3, r: .75 }); shakeAt(c, .25); }
  }, end: h.off });
}
/** 땅: 점점 빨라지는 큰 바위 */
function roll(f, a) {
  const d = flat(a.d), m = new T.Mesh(rocks[1], rockM), R = 1.3, p = V(a.o.x, 0, a.o.z).addScaledVector(d, 1.9), ax = V(d.z, 0, -d.x), h = danger(2.2); m.castShadow = m.receiveShadow = true; m.scale.setScalar(R); scene.add(m); p.y = floorAt(p.x, p.z, f.pos.y + .3, 0); let v = 7, y = p.y - 1.6, tm = 0, end = 0;
  sfx('wall', p, { r: .85, v: 1.1 }); shakeAt(p, .3); smoke(p, 12, 1.8, '#a08a70', 1.1);
  const smash = (e, c, big) => { end = 1; e.e = e.t; burst(c, '#8d7a64', 60 * N_(), 10, .3, 1.3, { g: 16, k: .8, smoke: 1, a: 1, up: 1 }); smoke(c, 18, 2.4, '#b09a7e', 1.6); sfx('crumble', c, { v: 1.1 }); sfx('earthhit', c, { v: 1.3, r: .7 }); shakeAt(c, big ? .7 : .45); ringFx(V(c.x, p.y, c.z), EC.earth, 3.2, .4, 3); };
  addFx(2.1, { m, up(dt, q, e) {
    if (end) return; v = Math.min(21, v + 17 * dt); const s = v * dt; p.addScaledVector(d, s); const fl = floorAt(p.x, p.z, p.y + .5, 0); y = Math.min(fl, y + dt * 9 + (y < fl - .6 ? dt * 4 : 0)) ; if (y > fl) y = Math.max(fl, y - dt * 6); p.y = fl; m.position.set(p.x, y + R * .92 + Math.abs(Math.sin(e.e * 13)) * .07, p.z); m.rotateOnWorldAxis(ax, s / R); h.x = p.x + d.x * 2.5; h.z = p.z + d.z * 2.5;
    smoke(V(p.x - d.x, fl + .1, p.z - d.z), 1, 1.3, '#a08a70', .9); for (let i = 0; i < 3; i++) part(p.x + rnd(-.9, .9), fl + .1, p.z + rnd(-.9, .9), -d.x * 3 + rnd(-2, 2), rnd(2, 5), -d.z * 3 + rnd(-2, 2), '#7a6853', rnd(.06, .2), .8, { k: .8, a: 1, g: 14, smoke: 1 }); if ((tm -= dt) < 0) { tm = .13; sfx('earth', p, { v: .55, r: .65, gap: .1 }); shakeAt(p, .16); }
    const t = other(f), c = m.position.clone(); if (Math.hypot(t.pos.x - p.x, t.pos.z - p.z) < R + .5 && t.pos.y < fl + 2.1) { hurt(t, 31, f, { k: V(d.x * 12, 6.5, d.z * 12) }); smash(e, c, 1); } else if (walled(p.x + d.x * R * .8, p.z + d.z * R * .8, fl)) { chip(f, V(p.x + d.x * R, fl + 1, p.z + d.z * R), 46, 1.4); smash(e, c); }
  }, end() { h.off(); if (!end) { smoke(m.position, 14, 2, '#b09a7e', 1.4); burst(m.position, '#8d7a64', 30, 6, .25, 1.1, { g: 15, k: .8, smoke: 1, a: 1, up: 1 }); sfx('crumble', m.position); } } });
}
const CAST = {
  fire: [strike, (f, a) => { // 불기둥
    const p = ground(a.p, 22, a.o); let e0 = 0; warn(p, 2.4, .65, EC.fire); sfx('pillar', p);
    addFx(.65, { up() { fire(p, 1.2, 1.8, .5); embers(p, 1, 5); haze(p, 1.8, .5); }, end() {
      const m = pillar(p, 1.45, 7.6); scene.add(m); fireball(V(p.x, p.y + .6, p.z), 2.2, .5); embers(p, 40, 11);
      addFx(1.05, { m, up(dt, q) { m.put(q); haze(V(p.x, p.y + 2.5, p.z), 3.4, 1); if (q > .75) return; if (Math.random() < .5) light(V(p.x, p.y + 1.5, p.z), EC.fire, 90 * (1 - q)); for (let i = 0; i < 2; i++) { const a = e0 += .7, w = rnd(.28, .5); flame(p.x + Math.cos(a) * 1.3, p.y + rnd(.1, 2.6), p.z + Math.sin(a) * 1.3, -Math.sin(a) * 3, rnd(4, 9), Math.cos(a) * 3, w, w * rnd(2.6, 4.4), rnd(.25, .5), { heat: rnd(.8, 1.05) }); } if (Math.random() < .5) embers(p, 1, 9); } });
      blast(f, V(p.x, p.y + .8, p.z), 2.5, 32, { kn: 3, up: 7 }); light(p, EC.fire, 130); stain(p, '#0c0705', 2.6, .85); shakeAt(p, .3);
    } });
  }, (f, a) => { fan(f, a, 'bird', 3, i => [(i - 1) * .55, .28 + (i === 1) * .2]); sfx('bird', a.o); }, (f, a) => { // 대화염구
    dropCharge(f); const p = V(a.o.x, a.o.y + 1.1, a.o.z).addScaledVector(a.d, .7), d = a.p.distanceTo(a.o) < 2.5 ? a.d.clone() : a.p.clone().sub(p).normalize(); addShot(f, 'mega', p, d.multiplyScalar(SPEC.mega.v), a.id); sfx('fire', p, { v: 1.2, r: .8 }); sfx('swingbig', p, { v: 1.3, r: .8 }); light(p, EC.fire, 120); halo(p, a.d, EC.fire, 2.6); shakeAt(p, .4); if (f === me && !S.auto) ui.kick = 1.3;
  }, (f, a) => { // 화염 질주
    if (f.sim) { f.dash = .24; f.dv = a.m.clone().multiplyScalar(25); f.root = 0; } sfx('dash_fire', a.o); const st = V(a.o.x, 0, a.o.z); let tick = 0;
    addFx(2.8, { up(dt, q, e) { const y = floorAt(st.x, st.z, 1, 0); const L = Math.min(6, e.e * 25), k = Math.min(1, (1 - q) * 3); haze(V(st.x + a.m.x * L / 2, y + .8, st.z + a.m.z * L / 2), 3, .6 * k); for (let i = 0; i < 3; i++) { const u = rnd(L), x = st.x + a.m.x * u, z = st.z + a.m.z * u, w = rnd(.15, .32) * (.5 + .5 * k); burn(x + rnd(-.25, .25), y + .03, z + rnd(-.25, .25), w, w * rnd(2.8, 5.2), rnd(.35, .7)); if (Math.random() < .12) embers(V(x, y + .2, z), 1, 3); if (Math.random() < .05) light(V(x, y + .5, z), EC.fire, 26 * k); } const t = other(f), rx = t.pos.x - st.x, rz = t.pos.z - st.z, l = clamp(rx * a.m.x + rz * a.m.z, 0, 6); if ((tick -= dt) < 0 && t.pos.y < 1 && Math.hypot(rx - a.m.x * l, rz - a.m.z * l) < 1.1) { tick = .4; hurt(t, 4, f, { tick: 1, burn: 1 }); } } });
  }, CASTU.fire, slash],
  water: [strike, (f, a) => shoot(f, a, 'trap'), (f, a) => { // 물채찍: 오른쪽에서 왼쪽으로 휩쓴다
    const m = rope(30), d = flat(a.d), y0 = Math.atan2(d.x, d.z), n = 30, pt = Array.from({ length: n + 1 }, () => V()), R0 = 9, W = 1.05, T0 = .34; let hit = 0, crack = 0; scene.add(m); m.visible = false; SND.whip(a.o);
    addFx(.62, { m, up(dt, q, e) {
      const h = f.model.d ? f.model.hand[0] : eye(f), k = clamp((e.e - .06) / T0, 0, 1.25), len = R0 * Math.min(1, .25 + k * 1.6) * (1 - clamp((e.e - .46) / .16, 0, 1) * .3); m.visible = e.e > .05;
      for (let i = 0; i <= n; i++) { const u = i / n, an = y0 - W + 2 * W * clamp(k - u * .22, 0, 1), r = len * u; pt[i].set(h.x + Math.sin(an) * r, h.y + (f.pos.y + .95 - h.y) * Math.min(1, u * 1.6) + Math.sin(u * 9 - e.e * 26) * .16 * u, h.z + Math.cos(an) * r); }
      m.draw(pt, u => (.13 + .25 * Math.sin(Math.min(1, u * 1.25) * Math.PI * .82)) * (u > .97 ? .35 : 1)); m.fade(1, clamp((e.e - .4) / .2, 0, 1)); for (let i = 0; i < 5; i++) { const j = Math.floor(rnd(8, n)), c = pt[j], an = y0 + Math.PI / 2; drop(c, .18, V(Math.sin(an) * 7, 1, Math.cos(an) * 7), .28); }
      if (!crack && k > .95) { crack = 1; splash(pt[n], .7); }
      const t = other(f), dx = t.pos.x - f.pos.x, dz = t.pos.z - f.pos.z, l = Math.hypot(dx, dz), at = wrap(Math.atan2(dx, dz) - y0); if (!hit && l < R0 + .5 && k > .02 && k < 1.2 && (Math.abs(at) < W + .1 && at < -W + 2 * W * k + .1 || l < 1.3) && Math.abs(t.pos.y - f.pos.y) < .95 && sees(f, t)) { hit = 1; const c = V(t.pos.x, t.pos.y + 1, t.pos.z); splash(c, 1.1); SND.splash(c, 2); shakeAt(c, .2); hurt(t, 17, f, { k: V(-dx / (l || 1), 0, -dz / (l || 1)).multiplyScalar(Math.min(15, l * 2.1)).setY(3.2), slow: 1.1 }); }
    } }); wallsIn(f, c => { const x = c.x - f.pos.x, z = c.z - f.pos.z; return Math.hypot(x, z) < R0 && Math.abs(wrap(Math.atan2(x, z) - y0)) < W; }, 20); if (f.sim) covers.forEach((c, i) => { const x = c.c.x - f.pos.x, z = c.c.z - f.pos.z, l = Math.hypot(x, z); if (l < R0 && Math.abs(wrap(Math.atan2(x, z) - y0)) < W) chipAt(f, i, V(c.c.x - x / l * .5, 1, c.c.z - z / l * .5), 20); });
  }, f => { // 물대포: 손에서 벽까지 이어진 굵은 물
    const m = jet(.42, { pipe: 1, speed: 13, body: { foam: .62, amp: .24 } }), w = jet(.3, { pipe: 1, speed: 15, body: { foam: .8 } }); m.add(w); w.scale.set(.6, .6, 1); m.remove(w); m.visible = false; scene.add(m); let on = 0; const L = { v: 0 };
    stream(f, { m, t: 1.2, r: 13, cos: .955, every: .15, d: 4.4, push: 3.2, o: { slow: .5 }, start: h => SND.cannon(h), draw(h, d, l, q) {
      on += .02; L.v = Math.min(l, L.v + .9); m.visible = true; const p = h.clone().addScaledVector(d, L.v); m.position.copy(p); m.lookAt(V().copy(p).add(d)); m.put(L.v, Math.min(1, on * 3 + .35) * (q > .86 ? 1 - (q - .86) * 5 : 1)); m.fade(1, clamp((q - .8) * 4, 0, .9)); m.rotation.z += on;
      for (let i = 0; i < 3; i++) drop(h.clone().addScaledVector(d, rnd(L.v)), .4, V(d.x * 13, 1.5, d.z * 13), .32); for (let i = 0; i < 5; i++) drop(p, .3, V(-d.x * 4 + rnd(-5, 5), rnd(1, 5), -d.z * 4 + rnd(-5, 5)), .42); if (Math.random() < .5) smoke(p, 1, 1.2, '#cfdedf', 1);
      if (f === me && !S.auto) S.shake = Math.max(S.shake, .06);
    } });
  }, (f, a) => { // 물살 타기
    if (f.sim) { f.dash = .3; f.dv = a.m.clone().multiplyScalar(21); f.root = 0; } const st = V(a.o.x, 0, a.o.z), y = Math.atan2(a.m.x, a.m.z), g = brook(2.1, 7.4), c = blob(1, { foam: .8, amp: .2, speed: 4 }); g.rotation.y = y + Math.PI; g.position.set(st.x + a.m.x * 3.1, .07, st.z + a.m.z * 3.1); scene.add(g); SND.rush(a.o); let tick = 0;
    c.scale.set(.75, .42, 1.25); c.rotation.y = y; scene.add(c); addFx(.45, { m: c, up(dt, q) { c.position.set(f.pos.x - a.m.x * .25, f.pos.y + .22, f.pos.z - a.m.z * .25); c.fade(1, clamp((q - .55) * 2, 0, 1)); for (let i = 0; i < 6; i++) drop(V(f.pos.x, f.pos.y + .2, f.pos.z), .5, V(-a.m.x * 4 + a.m.z * rnd(-5, 5), rnd(1, 5), -a.m.z * 4 - a.m.x * rnd(-5, 5)), .34); } });
    addFx(4, { m: g, up(dt, q, e) { g.material.uniforms.op.value = .95 * Math.min(1, e.e * 5, (4 - e.e) * 1.2); const t = other(f), rx = t.pos.x - st.x, rz = t.pos.z - st.z, l = clamp(rx * a.m.x + rz * a.m.z, 0, 6.3); if ((tick -= dt) < 0 && t.pos.y < .8 && Math.hypot(rx - a.m.x * l, rz - a.m.z * l) < 1.1) { tick = .4; hurt(t, 4, f, { tick: 1, slow: .9 }); } } });
  }, CASTU.water, dragon],
  wind: [strike, (f, a) => { // 돌풍
    const p = a.o.clone().addScaledVector(a.d, 1); sfx('gust', p);
    for (let i = 0; i < 40; i++) { const v = a.d.clone().add(V(rnd(-.55, .55), rnd(-.4, .4), rnd(-.55, .55))).multiplyScalar(rnd(10, 22)); part(p.x, p.y, p.z, v.x, v.y, v.z, '#c9ffe2', rnd(.2, .5), .5, { k: 1.4, a: .35, d: 2.5, grow: 2 }); }
    const m = new T.Mesh(tube, energy('#d6ffe9', '#4fd59a', { k: 1.6, speed: 6, twist: 1 })); m.position.copy(p); m.quaternion.setFromUnitVectors(UP, a.d); scene.add(m); addFx(.45, { m, up(dt, q) { m.scale.set(.6 + q * 4, 3, .6 + q * 4); m.position.copy(p).addScaledVector(a.d, q * 6); m.material.uniforms.op.value = 1 - q; } });
    const t = other(f), to = eye(t).sub(a.o), l = to.length(); if (l < 9 && to.normalize().dot(a.d) > .72) hurt(t, 11, f, { k: V(a.d.x, 0, a.d.z).normalize().multiplyScalar(17).setY(6) });
    if (f.sim) { let n = 0; addFx(.3, { up() { for (const s of [...shots]) if (s.f !== f && s.kind !== 'mega') { const q = s.p.clone().sub(eye(f)), L = q.length(); if (L < 8 && (L < 1.6 || q.divideScalar(L).dot(dirOf(f.yaw, f.pitch)) > .55) && n < 8) { n++; const v = dirOf(f.yaw, f.pitch).multiplyScalar(s.v.length() * 1.15), id = ++pid * 2 + f.side; endShot(s, null); addShot(f, s.kind, s.p, v, id, s.big ? 2 : undefined); ev('r', s.id, id, s.kind, ...[...s.p.toArray(), ...v.toArray()].map(x => +x.toFixed(2)), s.big ? 2 : 0); sfx('windhit', s.p, { r: 1.3 }); } } } }); }
  }, (f, a) => { shoot(f, a, 'orb');  }, (f, a) => { // 진공
    const p = ground(a.p, 20, a.o); p.y += 1; warn(V(p.x, p.y - 1, p.z), 4.6, 1.1, EC.wind); sfx('vacuum', p); const m = new T.Mesh(ball, windM); m.position.copy(p); scene.add(m);
    addFx(1.1, { m, up(dt, q) { m.scale.setScalar(.12 + .3 * q); for (let i = 0; i < 5; i++) { const an = rnd(TAU), r = rnd(2.5, 4.6), x = Math.cos(an) * r, z = Math.sin(an) * r, y = rnd(-.9, 1.6); part(p.x + x, p.y + y, p.z + z, -x * 2.6 - z * 1.4, -y * 2.4, -z * 2.6 + x * 1.4, i % 2 ? '#c9ffe2' : '#8f7d66', rnd(.08, .4), .4, { k: 1.3, a: .5, d: .2, smoke: !(i % 2) }); } const t = other(f), dx = t.pos.x - p.x, dz = t.pos.z - p.z, l = Math.hypot(dx, dz) || 1; if (l < 5.2 && t.sim && S.ph === 'play' && t.dash <= 0) { t.vel.x -= dx / l * 34 * dt; t.vel.z -= dz / l * 34 * dt; } }, end() { blast(f, p, 4.2, 34, { kn: 9, up: 6 }); burst(p, '#c9ffe2', 50, 15, .4, .6, { k: 1.6, a: .45 }); ringFx(V(p.x, p.y - 1, p.z), EC.wind, 6, .45, 4);  shakeAt(p, .35); } });
  }, (f, a) => { // 도약
    if (f.sim) { f.vel.y = 12; f.air = true; f.root = 0; f.vel.x += a.m.x * 6; f.vel.z += a.m.z * 6; f.free = .5; } sfx('leap', a.o); const p = V(a.o.x, a.o.y - 1.5, a.o.z); ringFx(p, EC.wind, 3, .4, 2); burst(p, '#c9ffe2', 22, 6, .3, .5, { k: 1.2, a: .4 });
  }, CASTU.wind, disc],
  earth: [strike, (f, a) => { // 가시
    const d = V(a.d.x, 0, a.d.z).normalize(), o = V(a.o.x, 0, a.o.z); let n = 0, hit = 0, stop = 0; const g = new T.Group(); scene.add(g);
    addFx(2, { m: g, up(dt, q, e) {
      while (!stop && n < 17 && e.e > n * .036) { n++; const p = V().copy(o).addScaledVector(d, .8 + n * .9), y = floorAt(p.x, p.z, a.o.y - 1.1, 0); if (Math.hypot(p.x, p.z) > RAD || cols.some(c => c.top > y + 1 && near(c, p.x, p.z)[2] < 0)) { stop = 1; chip(f, V(p.x, y + .6, p.z), 28); break; }
        for (let i = 0; i < 3; i++) { const m = new T.Mesh(keepSpike, rockM); m.position.set(p.x + rnd(-.45, .45), y - .2, p.z + rnd(-.45, .45)); m.rotation.set(rnd(-.35, .35), rnd(TAU), rnd(-.35, .35)); m.userData = { t: e.e, h: rnd(.8, 1.5) }; m.castShadow = true; g.add(m); }
        smoke(V(p.x, y + .1, p.z), 2, 1, '#a08a70', .6); burst(V(p.x, y + .2, p.z), '#8d7a64', 4, 5, .12, .6, { g: 14, k: .8, smoke: 1, a: 1, up: 1 }); sfx('spike', p, { gap: .5 });
        const t = other(f); if (!hit && Math.hypot(t.pos.x - p.x, t.pos.z - p.z) < 1.25 && t.pos.y < y + 1.1) { hit = 1; hurt(t, 28, f, { k: V(d.x * 3, 8, d.z * 3) }); } }
      for (const m of g.children) { const r = e.e - m.userData.t; m.scale.setScalar(1).y = m.userData.h * Math.min(1, r * 14) * (1 - clamp((r - .9) * 2.5, 0, .98)); }
    } });
  }, (f, a) => { // 돌벽
    const d = V(a.d.x, 0, a.d.z).normalize(), p = V(a.o.x, 0, a.o.z).addScaledVector(d, 2.4), rot = Math.atan2(d.x, d.z), y = floorAt(p.x, p.z, a.o.y - 1.2, 0), c = { x: p.x, z: p.z, hx: 2.2, hz: .35, rot, box: 1, top: y + 2.8 }, g = new T.Group();
    raiseWall(f, a.id, c, g, y);
  }, f => { if (f.sim) f.armor = 5; sfx('armor', f.pos); smoke(f.pos, 12, 1.4, '#a08a70', .8); ringFx(f.pos, EC.earth, 2, .4, 3); }, (f, a) => { // 돌진
    if (f.sim) { f.dash = .36; f.dv = a.m.clone().multiplyScalar(22); f.root = 0; } let hit = 0; sfx('charge_e', a.o); shakeAt(a.o, .2);
    addFx(.42, { up() { smoke(f.pos, 2, 1, '#a08a70', .8); burst(V(f.pos.x, f.pos.y + .1, f.pos.z), '#8d7a64', 3, 5, .13, .6, { g: 14, k: .8, smoke: 1, a: 1, up: 1 }); const t = other(f); if (!hit) wallsIn(f, c => f.pos.y < c.top && near(c, f.pos.x, f.pos.z)[2] < .7, 45); if (!hit) covers.forEach((c, i) => { if (c.stage < 2 && f.pos.y < c.c.top && near(c.c, f.pos.x, f.pos.z)[2] < .6) { hit = 1; chipAt(f, i, V(f.pos.x, f.pos.y + 1, f.pos.z), 45); } }); if (!hit && t.pos.distanceTo(f.pos) < 1.7) { hit = 1; hurt(t, 34, f, { k: V(a.m.x * 11, 7, a.m.z * 11) }); sfx('earthhit', t.pos, { v: 1.2, r: .85 }); shakeAt(t.pos, .4); if (f.sim) f.dash = 0; } } });
  }, CASTU.earth, roll]
};
function shakeAt(p, k) { S.shake = Math.max(S.shake, k / (1 + p.distanceTo(cam.position) * .07)); }
function stepFx(dt) { for (const e of [...fx]) runFx(e, dt); }
function runFx(e, dt) { { e.e += dt; const q = Math.min(1, e.e / e.t); e.up?.(dt, q, e); if (e.e >= e.t) { fx.splice(fx.indexOf(e), 1); if (e.m) free(e.m); e.end?.(); } } }
function clearFx() { if (S.cine || S.cq?.length) stopCine(); for (const f of [me, foe]) if (f) { dropProp(f); f.chg = f.decoy = null; } S.md = null; ui.wash = 0; for (const s of [...shots]) endShot(s, null); for (const e of fx) { if (e.m) free(e.m); } const old = fx; fx = []; S.ph0 = S.ph; for (const e of old) if (e.wall) e.end(); hazards.length = 0; for (const o of [...scene.children]) if (o.geometry === ringG) free(o); }

/* ═════ AI ═════ */
const brain = f => f.ai || (f.ai = { t: 0, st: 1, stt: 0, ex: 0, ey: 0, gx: 0, gy: 0, see: false, jam: 0, lp: V(), rest: 0, dg: 0 });
function think(f, dt) {
  const A = brain(f), D = DIFF[S.dif], t = other(f).decoy || other(f), I = f.in; // 분신이 있으면 속는다
  I.b = Array(SK).fill(0); I.jump = false; if (S.ph !== 'play' || t.hp <= 0) { I.x = I.z = 0; return; }
  const dx = t.pos.x - f.pos.x, dz = t.pos.z - f.pos.z, dist = Math.hypot(dx, dz) || 1, nx = dx / dist, nz = dz / dist;
  if ((A.t -= dt) < 0) { A.t = .12; A.see = !(t.veil > 0) && sees(f, t); A.gx = rnd(-1, 1) * D.err; A.gy = rnd(-1, 1) * D.err * .7; if (f.pos.distanceTo(A.lp) < .12 && Math.hypot(I.x, I.z) > .3) { if (++A.jam > 3) { A.st *= -1; A.jam = 0; I.jump = true; } } else A.jam = 0; A.lp.copy(f.pos); }
  if ((A.stt -= dt) < 0) { A.stt = rnd(.6, 1.7); A.st = Math.random() < .5 ? 1 : -1; if (Math.random() < .25) I.jump = true; } A.rest = A.rest > 0 ? A.rest - dt : Math.random() < dt * (1 - D.fire) * 2.5 ? rnd(.4, 1) : 0;
  let wx, wz; const want = { fire: 11, water: 14, wind: 9, earth: 10 }[f.k] ?? MORE[f.k].want;
  { const go = A.see ? clamp((dist - want) / 4, -1, 1) : 1, s = A.st * (A.see ? .9 : .75); wx = nx * go - nz * s; wz = nz * go + nx * s; }
  const rr = Math.hypot(f.pos.x, f.pos.z); if (rr > 19) { wx -= f.pos.x / rr * 1.2; wz -= f.pos.z / rr * 1.2; }
  for (const h of hazards) { const hx = f.pos.x - h.x, hz = f.pos.z - h.z, l = Math.hypot(hx, hz) || .1; if (l < h.r + 1 && Math.random() < D.dodge + .1) { wx = hx / l * 2; wz = hz / l * 2; } }
  let threat = null; for (const s of shots) if (s.f !== f) { const q = V().subVectors(f.pos, s.p); q.y = 0; const l = q.length(); if (l < 11 && q.normalize().dot(V(s.v.x, 0, s.v.z).normalize()) > .94) { threat = s; if (s.seen !== f && l > 2) { s.seen = f; if (Math.random() < D.dodge) { A.dg = .35; if (Math.random() < .35) I.jump = true; } } } }
  if (A.dg > 0) { A.dg -= dt; wx = -nz * A.st * 1.5; wz = nx * A.st * 1.5; }
  let kw = null; if (f.k === 'earth') for (const w of walls) if (w.f === f && !w.fly && (w.ai ??= Math.random() < .3 + .5 * D.fire)) { const ux = w.c.x - f.pos.x, uz = w.c.z - f.pos.z, l = Math.hypot(ux, uz) || 1; if (l < 5 && (ux * nx + uz * nz) / l > .6) { kw = w; wx = ux / l * 1.5; wz = uz / l * 1.5; I.jump = false; } }
  const c = Math.cos(f.yaw), s = Math.sin(f.yaw); I.x = clamp(c * wx - s * wz, -1, 1); I.z = clamp(s * wx + c * wz, -1, 1);
  A.ex += (A.gx - A.ex) * dt * 5; A.ey += (A.gy - A.ey) * dt * 5; const sp = SPEC[f.k], ti = dist / sp.v * D.lead, ax = dx + t.vel.x * ti, az = dz + t.vel.z * ti, ah = Math.hypot(ax, az), ay = t.pos.y + 1 - f.pos.y - 1.6 + (sp.g ? .5 * sp.g * (dist / sp.v) ** 2 : 0) - (f.k === 'fire' ? .5 : 0);
  const ty = Math.atan2(-ax, -az) + A.ex, tp = Math.atan2(ay, ah) + A.ey, k = Math.min(1, D.turn * dt), off = wrap(ty - f.yaw); f.yaw += off * k; f.pitch += (tp - f.pitch) * k;
  const aim = Math.abs(off) < .12, r = Math.random() < dt * 3, ok = A.see && aim;
  if (f.hits) A.wait = rnd(.2, 1) * (1.4 - D.fire); else if (f.cd[0] <= 0) A.wait = (A.wait || 0) - dt; if (ok && A.rest <= 0 && (f.hits || A.wait <= 0)) I.b[0] = 1; // 쉬고 나서도 바로 쏘지 않고 틈을 준다
  const B = I.b, r2_ = Math.random() < dt * 1.6;
  X[f.k]?.think({ f, A, D, t, I, B, ok, r, r2: r2_, dist, off, threat });
  if (f.k === 'fire') { B[1] = ok && r && dist < 20; B[2] = r2_ && A.see; B[3] = ok && r && dist < 20; B[4] = r && (threat || f.hp < f.el.hp * .35); B[5] = ok; B[6] = ok && r2_ && dist < 17; }
  if (f.k === 'water') { B[1] = ok && r; B[2] = r && A.see && dist < 8 && Math.abs(off) < .5; B[3] = ok && r && dist < 11; B[4] = r && threat; B[5] = ok && dist < 20; B[6] = ok && r2_ && dist < 24; }
  if (f.k === 'wind') { B[1] = (dist < 7 && ok && r) || (threat && threat.p.distanceTo(f.pos) < 6 && Math.random() < D.dodge * .2); B[2] = ok && r2_; B[3] = ok && r2_ && dist < 19; B[4] = r && (threat || dist < 5); B[5] = ok && dist < 16; B[6] = ok && r2_ && dist < 15; I.jump ||= f.air && f.vel.y < 0; }
  if (f.k === 'earth') { B[1] = ok && r && dist < 14; B[2] = (r && threat && f.hp < f.el.hp * .8) || (ok && dist > 5 && dist < 17 && Math.random() < dt * .35); if (kw) B[0] = kickable(f) ? 1 : 0; B[3] = r2_ && f.hp < f.el.hp * .75; B[4] = r && ok && dist < 8 && dist > 2.5; B[5] = dist < 13 && !t.air; B[6] = ok && r2_ && dist < 20; }
}

/* ═════ 진행 ═════ */
function startMatch(mode, a, b, side, names) {
  audio(); clearFx(); wipe(); mend(); figs(); pixel(0); showVs(a, b, names);
  S.mode = mode; S.sc = [0, 0]; S.rn = 0; me = fighter(a, side, true, names[0]); foe = fighter(b, 1 - side, mode === 'ai', names[1]); buildHud(); show('');
  if (!touch && document.pointerLockElement !== cv) lock();
}
function wipe() { for (const f of [me, foe]) if (f) free(f.model); me = foe = null; }
function beginRound(n) { S.rn = n; clearFx(); mend(); place(me); place(foe); S.ph = 'count'; S.cd = COUNT; S.vs = n === 1 && !$('vs').hidden ? 2.3 : 0; S.left = ROUND; for (const f of [me, foe]) f.ready = 0; ui.kick = 0; S.dead = 0; S.key = S.mn * 100 + n; if (n === 1) me.ult = foe.ult = 0; ui.lag = [1, 1]; pips(); }
const idx = f => S.mode === 'net' ? f.side : f === me ? 0 : 1; // 점수판 칸: 방장 0, 손님 1
/* 연습: VS 화면이 가리고 있는 동안 두 사람의 마법을 하나씩 몰래 써 본다. 셰이더와 큰 모형이 이때 만들어져서 싸우는 중에 멈칫하지 않는다 */
let drilling = false; const drilled = new Set();
function drill() {
  if (S.mode === 'x') return; const f = [me, foe].find(q => q.model.d && !drilled.has(q.k + (SK - 1) + Q.level)); if (!f) return;
  let i = 0; while (drilled.has(f.k + i + Q.level)) i++; drilled.add(f.k + i + Q.level); const auto = S.auto, shake = S.shake, d = dirOf(f.yaw, 0), o = eye(f), t = other(f).pos, run = n => { for (let j = 0; j < n; j++) { stepFx(.12); stepShots(.02); if (j % 6 === 0) warm(); } warm(); };
  drilling = S.auto = true; try {
    if (i === ULT) { f.prop = PROP[f.k](f, flat(d)); f.prop.pre?.(.1, .1); warm(); }
    MORE[f.k]?.wind?.[i] && X[f.k].start(f, i, .1); doCast(f, i, { o, d, p: V(t.x, 0, t.z), id: 2 + f.side, m: flat(d), n: i ? undefined : 2 }); run(i === ULT ? 36 : 14);
  } catch (e) { console.warn('drill', f.k, i, e); }
  clearFx(); clearParts(); mend(); place(me); place(foe); for (const l of flash) l.intensity = 0; S.auto = auto; S.shake = shake; drilling = false;
}
function overRound(w) { // w: 0, 1, -1 무승부
  S.ph = 'over'; S.w = w; if (w >= 0) S.sc[w]++; S.wait = 2.8; roundText(); pips();
}
function roundText() { const mine = S.w === idx(me); big(S.w < 0 ? 'Draw' : mine ? 'You Win' : 'You Lose', S.w < 0 ? 'Fight again' : ''); sfx(mine ? 'win' : 'lose'); duck(.4, 2); }
const boss = () => S.mode === 'ai' || (net && net.host);
function referee(dt) {
  if (S.ph === 'count' && S.vs > 0) { if ((S.vs -= dt) <= 0) $('vs').hidden = true; return; }
  if (S.ph === 'count') { const b = Math.ceil(S.cd); S.cd -= dt; if (S.cd <= 0) { if (boss()) go(); else big(''); } else if (Math.ceil(S.cd) < b || !S.said) { S.said = 1; sfx('tick', null, { r: 1 + (3 - S.cd) * .06 }); } if (S.ph === 'count') { ready(); const e = COUNT - S.cd, f = calm || e > CUT[1] ? null : e < CUT[0] ? foe : me; big(S.cd > 0 ? Math.min(3, Math.ceil(S.cd)) : '', f ? `${f.name} · ${f.el.n}` : 'Get Ready'); } return; }
  if (S.ph === 'play') {
    S.left = Math.max(0, S.left - dt); if (!boss()) return;
    const a = idx(me) ? foe : me, b = other(a); // 두 사람이 거의 동시에 쓰러지면 무승부
    if (a.hp <= 0 || b.hp <= 0) { if ((S.dead += dt) > .3) overRound(a.hp <= 0 && b.hp <= 0 ? -1 : a.hp > 0 ? 0 : 1); }
    else if (S.left <= 0) { const p = a.hp / a.el.hp, q = b.hp / b.el.hp; overRound(Math.abs(p - q) < .01 ? -1 : p > q ? 0 : 1); }
  } else if (S.ph === 'over' && boss() && (S.wait -= dt) < 0) { if (Math.max(...S.sc) >= WINS) endMatch(); else beginRound(S.rn + 1); }
}
/* 결투 전 준비 동작: 상대를 먼저 비추고, 다음에 나를 비춘 뒤 어깨 뒤로 돌아온다 */
const CUT = [1.2, 2.4];
function ready() {
  const e = COUNT - S.cd; for (const f of [foe, me]) { const t = e - (f === me ? CUT[0] - .1 : 0); // 첫 동작, 터짐, 둘째 동작, 터짐
    const on = [.04, .5, .72, 1.1]; if (f.ready < 4 && t >= on[f.ready] && f.model.d) { const n = f.ready++; if (n % 2 === 0) { castPose(f.model, READY[f.k] + n / 2, 0); f.model.A.rel = .4; if (f === (e < CUT[0] ? foe : me)) sfx('swing', f.pos); } else show1(f, n === 3); } }
}
function show1(f, end) { // 동작이 끝나는 순간의 원소 효과
  const h = f.model.hand[0].clone().lerp(f.model.hand[1], end && f.k !== 'earth' ? 0 : .5), c = EC[f.k], g = V(f.pos.x, floorAt(f.pos.x, f.pos.z, f.pos.y + .3, 0), f.pos.z); light(h, c, end ? 22 : 14); ringFx(g, c, end ? 2 : 1.4, .5, 2.5);
  if (X[f.k]) X[f.k].show(f, h, g, end);
  else if (f.k === 'fire') { fire(h, end ? 22 : 12, .7, .35); burst(h, '#ffb347', 12, 4, .04, .6, { g: 6, k: 7 }); sfx('fire', f.pos, { v: .8 }); }
  else if (f.k === 'water') { for (let i = 0; i < 34; i++) { const a = i / 34 * TAU, r = end ? .75 : .95; part(f.pos.x + Math.cos(a) * r, f.pos.y + (end ? .9 : 1.5) + Math.sin(a * 2) * .15, f.pos.z + Math.sin(a) * r, -Math.sin(a) * 2.6, rnd(.4, 1.2), Math.cos(a) * 2.6, '#bfe6f5', rnd(.05, .1), rnd(.5, .8), { k: 1.2, a: .9, g: 3, d: .6, drop: 1 }); } sfx('water', f.pos, { v: .8 }); }
  else if (f.k === 'wind') { for (let i = 0; i < 40; i++) { const a = rnd(TAU), r = rnd(.6, 1.1); part(f.pos.x + Math.cos(a) * r, f.pos.y + rnd(.1, 1.8), f.pos.z + Math.sin(a) * r, -Math.sin(a) * 5, rnd(.3, 1.6), Math.cos(a) * 5, '#c9ffe2', rnd(.12, .28), rnd(.35, .6), { k: 1.2, a: .35 }); } sfx('wind', f.pos); }
  else { smoke(g, end ? 12 : 7, 1.1, '#a08a70', .6); burst(end ? g : h, '#8d7a64', 14, 4.5, .08, .7, { g: 12, k: .8, smoke: 1, a: 1, up: 1 }); sfx('earthhit', f.pos, { v: .7 }); S.shake = Math.max(S.shake, .1); }
}
/** 준비 동작을 비추는 카메라. 끝나면 false */
function stage() {
  const e = COUNT - S.cd, i = e < CUT[0] ? 0 : 1; lensTo(S.ph === 'count' && !calm && e < CUT[1] ? 40 : lens.fov); if (S.ph !== 'count' || calm || e >= CUT[1]) return false;
  const f = i ? me : foe, q = (e - (i ? CUT[0] : 0)) / (CUT[1] - CUT[0]), s = i ? -1 : 1, y = f.side ? Math.PI : 0, a = y + Math.PI + s * (.55 - .3 * q), d = (cam.aspect < 1 ? 3.8 : 3) - .35 * q, g = f.pos.y;
  cam.position.set(f.pos.x + Math.sin(a) * d, g + .85 + .3 * q, f.pos.z + Math.cos(a) * d); cam.lookAt(f.pos.x - Math.cos(y) * s * .25, g + 1.12, f.pos.z); me.model.visible = foe.model.visible = true; camL = .9 + 3.2; camY = me.pos.y; return true;
}
function lensTo(v) { if (Math.abs(cam.fov - v) > .01) { cam.fov = v; cam.updateProjectionMatrix(); } }
function go() { $('vs').hidden = true; S.vs = 0; S.ph = 'play'; S.said = 0; sfx('go'); song('fight'); big('Fight!'); setTimeout(() => S.ph === 'play' && big(''), 700); }
function endMatch() { S.ph = 'end'; big(''); if (document.pointerLockElement) document.exitPointerLock(); const w = S.sc[idx(me)] > S.sc[idx(foe)]; $('etitle').textContent = w ? 'You Win' : 'You Lose'; $('end').classList.toggle('lost', !w); $('etext').textContent = `${me.el.n} vs ${foe.el.n}${S.mode === 'net' ? ' · ' + foe.name : ''}`; if (net) net.rdy = 0; show('end'); if (!touch) $('again').focus(); }
/** 결투를 끝내고 메뉴의 한 화면으로 돌아간다 */
function toScreen(n) { clearFx(); wipe(); mend(); song('menu'); S.ph = 'menu'; S.mode = ''; S.paused = false; S.vs = 0; $('vs').hidden = true; big(''); if (document.pointerLockElement) document.exitPointerLock(); show('menu'); pixel(1); screen(n); }
function toMenu(msg) { const on = !!net; leaveNet(); S.msg = msg || ''; clearTimeout(S.mt); S.mt = setTimeout(() => { S.msg = ''; drawRooms(); }, 9000); toScreen(on ? 'online' : 'title'); lobby(); }

/* ═════ 메뉴 화면: title(누르면 메뉴), online, pick(결투 직전에 고르기) ═════ */
const face = k => `ui/${k}_face.png`, bust = k => `ui/${k}_bust.png`, wait = t => new Promise(r => setTimeout(r, t)), frames = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
for (const k of KEYS) new Image().src = bust(k);
let fig = [null, null], picked = false;
function pixel(on) { keyL.value = on ? 1.25 : .8; if (!!Q.pix === !!on) return; Q.pix = on ? 1 : 0; $('view').classList.toggle('pix', !!on); resize(); }
/** 메뉴 뒤에 서 있는 두 마법사 */
function figs(a, b) { [a, b].forEach((k, i) => { if (fig[i]?.k === k) return; if (fig[i]) free(fig[i]); fig[i] = k ? mage(k) : null; if (!k) return; fig[i].f = { pos: V(3, 0, 13.4), vel: V(), yaw: Math.PI, pitch: 0, hp: 1, root: 0, air: false }; fig[i].next = S.t + .5 + i * 1.6; scene.add(fig[i]); }); }
function screen(n) {
  S.scr = n; for (const k of ['title', 'online', 'pick']) $(k).hidden = k !== n; $('menu').scrollTop = 0;
  if (n === 'title') { const a = KEYS[Math.floor(rnd(KEYS.length))], o = KEYS.filter(k => k !== a); S.pair = [a, o[Math.floor(rnd(o.length))]]; figs(...S.pair); }
  if (n === 'pick') { picked = S.busy = false; S.foe2 = null; $('dif').hidden = !!net; $('ok').disabled = false; $('ok').textContent = 'Fight'; pickers(); }
  if (n !== 'pick') drawRooms(); if (!touch) (n === 'title' ? $('main').hidden ? $('start') : $('go') : n === 'pick' ? $('slots').querySelector('.a') : null)?.focus();
}
function openMenu() { if (!$('main').hidden) return; audio(); sfx('go'); $('start').hidden = true; $('main').hidden = false; if (web && web.good($('code').value) && location.hash && !S.invited) { S.invited = 1; screen('online'); webJoin(); } else if (!touch) $('go').focus(); }
function back() {
  if (S.scr === 'pick' && net) return toMenu(); if (S.busy) return;
  if (S.scr === 'online' && L.st !== 'idle') web ? webStop() : lobby({ st: 'idle', to: null }); screen('title');
}
/** 고르기를 마쳤을 때. 온라인은 둘 다 마치면 방장이 시작한다 */
async function confirmPick() {
  if (picked) return; picked = true; audio(); sfx('go'); pickers(); $('ok').disabled = true; if (fig[0]) flourish(fig[0], 1); if (!touch) lock();
  if (net) { net.rdy = S.mn + 1; $('ok').textContent = `Waiting for ${net.name}`; return; }
  practice();
}
async function practice() {
  if (S.busy) return; S.busy = true; const o = KEYS.filter(k => k !== S.el), b = S.foeEl || o[Math.floor(rnd(o.length))], el = S.el, t0 = S.scr === 'pick';
  if (t0 && !S.auto) for (let i = 0, n = o.length, k = (o.indexOf(b) - 10 + n * 9) % n; i < 11; i++, k++) { S.foe2 = o[k % n]; pickers(); sfx('tick', null, { v: .6 }); await wait(50 + i * 13); }
  S.foe2 = b; pickers(); if (t0 && !S.auto) await wait(450); const names = [$('nick').value.trim() ? nick() : 'You', 'AI'];
  showVs(el, b, names); await frames(); try { await Promise.all([people(el), people(b)]); } catch { $('vs').hidden = true; $('menu').hidden = false; screen('pick'); $('ok').textContent = 'Try Again'; return; }
  S.busy = false; S.mn++; startMatch('ai', el, b, 0, names); beginRound(1);
}
function showVs(a, b, n) { const e = $('vs'); if (S.mode === 'x' || !e.hidden) return; const p = (c, k, t) => { const d = document.createElement('div'), i = new Image(), q = document.createElement('p'), m = document.createElement('small'); d.className = c; d.style.setProperty('--c', EL[k].c); i.src = bust(k); i.alt = ''; m.textContent = t; q.append(m, EL[k].n); d.append(i, q); return d; }, v = document.createElement('b'); v.textContent = 'VS'; e.replaceChildren(p('l', a, n[0]), p('rr', b, n[1]), v); e.hidden = false; $('menu').hidden = true; sfx('slam'); }
/** 메뉴에서 보여 주는 동작 한 번 */
function flourish(m, big) { if (!m.d) return; if (big) { m.seq = []; castPose(m, READY[m.k] + 1, 0); } else { const n = Math.random() < .6 ? 3 : 2; m.seq = [0, 1, 2].slice(3 - n); m.sq = 0; } m.A.rel = .5; }
/** 메뉴의 연속기: 앞 동작이 끝까지 뻗은 뒤 다음 동작으로 잇는다 */
function combo(m) { if (!m.d || !m.seq?.length || S.t < m.sq) return; const n = m.seq.shift(); castPose(m, COMBOS[m.k] + n, 0); m.A.rel = .35; m.sq = S.t + ({ volt: .34, wind: .4, earth: .56, wood: .54 }[m.k] || .46); }
function menuCam(dt) {
  lensTo(lens.fov); const p = cam.aspect < 1, pick = S.scr === 'pick', d = p ? 4.4 : pick ? 3.3 : 3.7, h = 2 * d * Math.tan(cam.fov * Math.PI / 360), w = h * cam.aspect, x = 3, z = 13.4, up = p ? pick ? -h * .2 : -h * .02 : 0;
  const a = p ? 1.05 : .7, c = Math.cos(a), n = Math.sin(a), sway = Math.sin(S.t * .3) * .12; // 구름 사이 옅은 빛이 뒤에 걸리는 쪽을 본다
  cam.position.set(x + n * d + c * sway, 1.05 + up * .8, z + c * d - n * sway); cam.lookAt(x, 1.05 + up, z);
  fig.forEach((m, i) => { if (!m) return; const s = i ? 1 : -1, o = s * w * (p ? .25 : .345); m.f.pos.set(x + c * o, 0, z - n * o); m.f.yaw = a + Math.PI - s * (pick ? .45 : .85); if (S.t > m.next) { m.next = S.t + rnd(5, 8); flourish(m); } combo(m); if (!m.d) return; m.A.combat = 2; pose(m, m.f, dt, () => 0); aura(m, m.k, m.A.rel > 0 ? 3 : 1); m.A.rel -= dt; });
}

/* ═════ 온라인: 모두 presence로 주고받는다. 상태는 최신 값, 사건은 상대가 받았다고 할 때까지 되풀이해 보낸다 ═════ */
let room = null, L = { st: 'idle' };
const num = (v, a = -1e4, b = 1e4) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : 0, elOf = v => KEYS.includes(v) ? v : 'fire', cut = v => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').slice(0, 10) : '') || 'Mage';
const nick = () => cut($('nick').value.trim());
const myPeer = () => room?.peers().find(p => p.sameTab)?.peer;
function lobby(p) { Object.assign(L, p); if (room) room.presence({ l: { nm: nick(), el: S.el, ...L } }).catch(() => {}); drawRooms(); }
function drawRooms() {
  if (S.ph !== 'menu' || net) return; if (web) return drawWeb(); const h = $('host'), box = $('rooms'), st = $('nstat'); box.textContent = '';
  if (!room) { h.disabled = true; return; } h.disabled = !room.connected() || L.st === 'join';
  h.textContent = L.st === 'open' ? 'Close Room' : 'Create Room'; const others = room.peers().filter(p => !p.sameTab && p.kind === 'viewer');
  if (S.msg && L.st === 'idle') st.textContent = S.msg; else if (L.st === 'open') st.textContent = 'Waiting for a friend. They will see your room when they open this page.'; else if (L.st === 'join') st.textContent = 'Joining.';
  else {
    const rs = others.filter(p => p.presence.l?.st === 'open'); st.textContent = !room.connected() ? 'Connecting.' : rs.length ? 'Pick a room to join.' : others.length ? `${others.length} more online. Create a room.` : 'No one else is here yet. Invite a friend to this page.';
    for (const p of rs) { const b = document.createElement('button'), s = document.createElement('span'); b.append(`${cut(p.presence.l.nm)}\u2019s room`); s.textContent = 'Join'; b.append(s); b.onclick = () => { audio(); lobby({ st: 'join', to: p.peer }); clearTimeout(net0); net0 = setTimeout(() => { if (L.st === 'join') { lobby({ st: 'idle', to: null }); $('nstat').textContent = 'No answer. Try again.'; } }, 9000); }; box.append(b); }
  }
}
let net0;
/* Claude 밖의 웹사이트에서는 방 코드로 만난다 (web.js) */
let web = null, webNote = '';
function drawWeb() {
  const st = $('nstat'), open = L.st === 'open', join = L.st === 'join', code = room.code; $('host').disabled = join; $('host').textContent = open ? 'Close Room' : 'Create Room';
  $('codebox').hidden = !open || !code; $('mycode').textContent = code; $('joinbox').hidden = open; $('code').disabled = join; $('enter').textContent = join ? 'Cancel' : 'Join';
  st.textContent = open ? (code ? 'Send the link or the code to your friend, then wait here.' : 'Creating your room.') : join ? room.seen ? 'Found your friend. Connecting.' : room.reach() ? 'Looking for the room. Check that the code matches your friend\u2019s screen.' : 'Reaching the matching servers.' : S.msg || webNote || 'Create a room, or enter the code from your friend.';
}
const OFFLINE = 'This internet cannot reach the matching servers. Try another network, such as mobile data.';
function webStop(msg = '') { clearTimeout(net0); room.exit(); webNote = msg; lobby({ st: 'idle', to: null, m: null }); }
function webHost() { audio(); if (L.st === 'open') return webStop(); webNote = ''; lobby({ st: 'open', to: null }); room.enter().then(drawRooms).catch(() => webStop('Could not create a room. Check your internet and try again.')); }
function webJoin() {
  audio(); if (L.st === 'join') return webStop(); const c = web.tidy($('code').value); $('code').value = c; if (!web.good(c)) { webNote = 'That code is not right. It has five letters or numbers.'; return drawRooms(); }
  webNote = ''; lobby({ st: 'join', to: null }); clearTimeout(net0); net0 = setTimeout(() => { if (L.st === 'join') webStop(room.seen ? 'Found your friend, but could not connect. Try another network, such as mobile data.' : room.reach() ? 'No room with that code is open. Ask your friend to create a new room, and both refresh the page first.' : OFFLINE); }, 40000);
  room.enter(c).catch(() => webStop('Could not connect. Check your internet and try again.'));
}
async function startWeb() {
  const w = await import('./web.js'); room = w.webRoom(window.duelNet); web = w; document.body.classList.add('web'); $('code').value = w.tidy(location.hash.slice(1));
  room.onFail(c => { if (c === 'offline' ? L.st !== 'idle' && !net : L.st === 'join') webStop(c === 'offline' ? OFFLINE : 'That room is full.'); }); room.onStatus(() => { if (L.st === 'join') drawRooms(); });
  $('host').onclick = webHost; $('enter').onclick = webJoin; $('code').onkeydown = e => { if (e.key === 'Enter') webJoin(); };
  $('copy').onclick = async () => { const b = $('copy'); try { await navigator.clipboard.writeText(room.link()); b.textContent = 'Copied'; } catch { b.textContent = 'Send the code'; } setTimeout(() => { b.textContent = 'Copy Link'; }, 2500); };
  addEventListener('hashchange', () => { const c = w.tidy(location.hash.slice(1)); if (c && L.st === 'idle' && S.ph === 'menu') { $('code').value = c; drawRooms(); } });
  room.onPeers(onPeers); lobby();
}
function onPeers() {
  const mine = myPeer(); if (!mine) return; const ps = room.peers();
  if (net) { const p = ps.find(q => q.peer === net.peer); if (p) recv(p.presence); net.gone = !p || p.presence.l?.m !== net.m; return; }
  if (L.st === 'open') { const p = ps.find(q => !q.sameTab && q.presence.l?.st === 'join' && q.presence.l.to === mine); if (p) { const m = Math.floor(rnd(1, 1e9)); lobby({ st: 'game', to: p.peer, m }); joinNet(p, true, m); return; } }
  if (web && L.st === 'join' && !L.to) { const p = ps.find(q => !q.sameTab && q.presence.l?.st === 'open'); if (p) lobby({ to: p.peer }); return drawRooms(); }
  if (L.st === 'join') { const p = ps.find(q => q.peer === L.to), l = p?.presence.l; if (l?.st === 'game' && l.to === mine) { clearTimeout(net0); lobby({ st: 'game', m: num(l.m, 0, 1e9) }); joinNet(p, false, L.m); return; } if (!p || (l?.st !== 'open')) web ? webStop('Your friend closed the room.') : lobby({ st: 'idle', to: null }); }
  drawRooms();
}
function joinNet(p, host, m) {
  net = { peer: p.peer, name: cut(p.presence.l?.nm), foeEl: elOf(p.presence.l?.el), host, m, seq: 0, ack: 0, ev: [], rdy: 0, last: performance.now(), off: Infinity, n: 0 }; S.mn = 0; audio(); sfx('go'); screen('pick');
  net.tm = setInterval(send, 45); send();
}
function netMatch() { S.mn++; net.rdy = 0; net.els = [S.el, net.foeEl]; startMatch('net', S.el, net.foeEl, 0, [nick(), net.name]); beginRound(1); }
function leaveNet() { if (!net) return; clearInterval(net.tm); net = null; room?.presence({ g: null }).catch(() => {}); if (web) room.exit(); L = { st: 'idle', to: null, m: null }; }
function ev(...a) { if (net && !drilling && S.mode === 'net') { net.ev.push([++net.seq, S.key, ...a]); if (net.ev.length > 34) net.ev.shift(); } }
const r2 = n => Math.round(n * 100) / 100, r3 = n => Math.round(n * 1000) / 1000;
function send() {
  if (!net || !room) return; const g = { m: net.m, a: net.ack, el: S.el, rd: net.rdy, pk: S.ph === 'menu' ? 1 : 0, e: net.ev };
  if (me) g.s = [Math.round(performance.now()), r2(me.pos.x), r2(me.pos.y), r2(me.pos.z), r3(wrap(me.yaw)), r3(me.pitch), r2(me.hp), (me.root > 0 ? 1 : 0) | (me.slow > 0 ? 2 : 0) | (me.air ? 4 : 0) | (me.burn > 0 ? 8 : 0) | (me.armor > 0 ? 16 : 0), S.key];
  if (net.host) g.r = { mn: S.mn, rn: S.rn, ph: S.ph, sc: S.sc, w: S.w ?? -1, els: net.els, lf: Math.round(S.left) };
  room.presence({ g }).catch(() => {});
}
function recv(pr) {
  const g = pr.g; if (!g || g.m !== net.m || g === net.prev) return; net.prev = g; net.last = performance.now(); net.foeRdy = num(g.rd, 0); net.foePick = g.pk === 1; { const k = elOf(g.el), ok = net.foeRdy > S.mn; if ((k !== net.foeEl || ok !== net.foeOk) && S.scr === 'pick' && S.ph === 'menu') { if (ok && !net.foeOk) sfx('tick'); net.foeEl = k; net.foeOk = ok; pickers(); } net.foeEl = k; net.foeOk = ok; }
  const r = g.r;
  if (!net.host && r && typeof r === 'object') { // 방장이 판의 흐름을 정한다
    const mn = num(r.mn, 0), rn = num(r.rn, 0, 99), sc = Array.isArray(r.sc) ? r.sc.map(v => num(v, 0, 9)).slice(0, 2) : [0, 0];
    if (mn > S.mn && Array.isArray(r.els)) { S.mn = mn; net.rdy = 0; startMatch('net', elOf(r.els[1]), elOf(r.els[0]), 1, [nick(), net.name]); }
    if (me && mn === S.mn) {
      if (rn > S.rn) { S.sc = sc; beginRound(rn); }
      if (rn === S.rn) { if (r.ph === 'play' && S.ph === 'count') go(); if (S.ph === 'play') { const lf = num(r.lf, 0, ROUND); if (Math.abs(lf - S.left) > 1.5) S.left = lf; } if (r.ph === 'over' && (S.ph === 'play' || S.ph === 'count')) { S.sc = sc; S.w = num(r.w, -1, 1); S.ph = 'over'; roundText(); pips(); } if (r.ph === 'end' && S.ph !== 'end') { S.sc = sc; pips(); endMatch(); } }
    }
  }
  net.ev = net.ev.filter(e => e[0] > num(g.a, 0, 1e9)); const s = g.s;
  if (foe && Array.isArray(s) && num(s[8], 0, 1e9) === S.key) {
    const t = num(s[0], 0, 1e12), now = performance.now(); net.off = Math.min(net.off + .05, now - t); // 시계 차이와 가장 짧은 지연
    foe.buf.push({ t, x: num(s[1], -40, 40), y: num(s[2], -5, 60), z: num(s[3], -40, 40), yaw: num(s[4]), pitch: num(s[5], -1.6, 1.6) }); if (foe.buf.length > 24) foe.buf.shift();
    if (S.ph === 'play') foe.hp = num(s[6], 0, foe.el.hp); const f = num(s[7]); foe.root = f & 1; foe.slow = f & 2; foe.air = !!(f & 4); foe.burn = f & 8; foe.armor = f & 16;
  }
  if (foe && Array.isArray(g.e)) for (const e of g.e) if (Array.isArray(e) && e[0] > net.ack) { net.ack = num(e[0], 0, 1e9); if (e[1] === S.key) heard(e.slice(2)); }
}
function heard(e) {
  const v = i => V(num(e[i], -99, 99), num(e[i + 1], -99, 99), num(e[i + 2], -99, 99));
  if (e[0] === 'c' && S.ph === 'play') { const i = clamp(Math.floor(num(e[1])), 0, SK - 1); doCast(foe, i, { id: num(e[2], 0, 1e9), o: v(3), d: v(6), p: v(9), m: v(12), n: i ? undefined : clamp(Math.floor(num(e[15])), 0, 2) }); }
  if (e[0] === 's' && S.ph === 'play') { const n = Math.floor(num(e[1], 0, 10 + SK)); if (n >= 10) { const t = MORE[foe.k]?.wind?.[n - 10]; if (t) X[foe.k].start(foe, n - 10, t); } else if (n === 5) startCine(foe); else if (n === 6) kick(foe); else if (n === 3) charge(foe); else swing(foe, clamp(n, 0, 2)); }
  if (e[0] === 'w' && S.ph === 'play') wearCover(Math.floor(num(e[1], 0, 99)), v(3), num(e[2], 0, 120));
  if (e[0] === 'x' && S.ph === 'play') { const w = walls.find(q => q.id === e[1]); if (w) wearWall(w, v(3), num(e[2], 0, 120)); }
  if (e[0] === 'k' && S.ph === 'play' && foe.k === 'earth') launch(foe, num(e[1], 0, 1e9), num(e[2], -30, 30), num(e[3], 0, 6), num(e[4], -30, 30), num(e[5], -9, 9), num(e[6], -1, 1), num(e[7], -1, 1) || .001);
  if (e[0] === 'h') { dealt(me, num(e[1], 0, 200), foe); const s = shots.find(q => q.id === e[2]); if (s) endShot(s, 1); }
  if (e[0] === 'r' && SPEC[e[3]]) { const s = shots.find(q => q.id === e[1]); if (s) endShot(s, null); addShot(foe, e[3], v(4), v(7), num(e[2], 0, 1e9), e[10] === 2 ? 2 : undefined); }
}
function stepRemote(dt) { // 조금 늦춰 부드럽게 잇는다
  const b = foe.buf; if (!b.length) return; const t = performance.now() - net.off - (room?.relayed ? 170 : 95); // 서버를 거치면 더 들쭉날쭉하다
  while (b.length > 2 && b[1].t <= t) b.shift(); const p = b[0], q = b[1] || p, k = q.t > p.t ? clamp((t - p.t) / (q.t - p.t), 0, 1.25) : 1, o = foe.pos.clone();
  foe.pos.set(p.x + (q.x - p.x) * k, p.y + (q.y - p.y) * k, p.z + (q.z - p.z) * k); foe.yaw = p.yaw + wrap(q.yaw - p.yaw) * k; foe.pitch = p.pitch + (q.pitch - p.pitch) * k; if (dt) foe.vel.lerp(o.subVectors(foe.pos, o).divideScalar(dt).clampLength(0, 30), .3);
}
function netWatch() {
  if (!net) return; const s = (performance.now() - net.last) / 1000, st = S.ph !== 'end' && S.ph !== 'menu' && s > 2.5; $('tag').textContent = st ? 'Waiting for your friend' : ''; if (s > 14 || (net.gone && s > 2)) return toMenu(`${net.name} left the duel.`);
  if (S.ph === 'menu' && net.host && net.rdy > S.mn && net.foeRdy > S.mn) netMatch(); else if (S.ph === 'end' && (net.foePick || net.foeRdy > S.mn)) $('etext').textContent = `${net.name} wants a rematch`;
}

/* ═════ 조작 ═════ */
const cv = $('view'), held = {}; let look = [0, 0], tb = Array(SK).fill(0), tj = false, stick = null, mb = 0, free0 = false;
function lock() { try { const p = cv.requestPointerLock?.(); p?.catch?.(() => { free0 = true; }); } catch { free0 = true; } }
const playing = () => me && !S.paused && ['count', 'play', 'over'].includes(S.ph);
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (playing()) { held[e.code] = 1; if (/^(Space|Arrow|Tab|Quote|Slash)/.test(e.code)) e.preventDefault(); if (e.code === 'Escape' || e.code === 'KeyP') pause(true); } });
addEventListener('keyup', e => { held[e.code] = 0; }); addEventListener('blur', () => { for (const k in held) held[k] = 0; mb = 0; });
cv.addEventListener('mousedown', e => { if (!playing()) return; audio(); if (e.button === 0) mb = 1; if (document.pointerLockElement !== cv) lock(); }); addEventListener('mouseup', e => { if (e.button === 0) mb = 0; });
cv.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => { if (playing() && !touch && (document.pointerLockElement === cv || free0)) { look[0] -= clamp(e.movementX, -250, 250) * .0021 * S.sens; look[1] -= clamp(e.movementY, -250, 250) * .0021 * S.sens; } });
let wasLock = false; document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === cv; if (l) free0 = false; if (wasLock && !l && playing() && S.ph !== 'end') pause(true); wasLock = l; });
if (touch) {
  const ids = new Map(); const down = (el, i) => el.addEventListener('touchstart', e => { e.preventDefault(); audio(); for (const t of e.changedTouches) { ids.set(t.identifier, { b: i, x: t.clientX, y: t.clientY }); if (i === 9) tj = true; else tb[i] = 1; } }, { passive: false });
  for (let i = 0; i < SK; i++) down($('s' + i), i); down($('jump'), 9);
  cv.addEventListener('touchstart', e => { e.preventDefault(); if (!playing()) return; for (const t of e.changedTouches) { const m = t.clientX < innerWidth * .42; ids.set(t.identifier, { m, x: t.clientX, y: t.clientY }); if (m) { stick = [0, 0]; $('stick').style.cssText = `left:${t.clientX - 56}px;top:${t.clientY - 56}px;bottom:auto`; } } }, { passive: false });
  addEventListener('touchmove', e => { for (const t of e.changedTouches) { const d = ids.get(t.identifier); if (!d) continue; if (d.m) { let x = (t.clientX - d.x) / 46, y = (t.clientY - d.y) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick = [x, y]; $('stick').firstElementChild.style.transform = `translate(${x * 34}px,${y * 34}px)`; } else { look[0] -= (t.clientX - d.x) * .0062 * S.sens; look[1] -= (t.clientY - d.y) * .0062 * S.sens; d.x = t.clientX; d.y = t.clientY; } } }, { passive: false });
  const up = e => { for (const t of e.changedTouches) { const d = ids.get(t.identifier); ids.delete(t.identifier); if (!d) continue; if (d.m) { stick = null; $('stick').style.cssText = ''; $('stick').firstElementChild.style.transform = ''; } else if (d.b === 9) tj = false; else if (d.b !== undefined) tb[d.b] = 0; } }; addEventListener('touchend', up); addEventListener('touchcancel', up);
}
function control() {
  const I = me.in, h = c => held[c] ? 1 : 0; I.x = h('KeyD') - h('KeyA') + (stick ? stick[0] : 0); I.z = h('KeyS') - h('KeyW') + (stick ? stick[1] : 0); I.jump = !!(h('Space') || tj);
  I.b = [mb, h('KeyQ'), h('KeyE'), h('KeyF'), h('ShiftLeft') || h('ShiftRight'), h('KeyR'), h('KeyX')].map((v, i) => v || tb[i]); if (S.paused) { I.x = I.z = 0; I.b = Array(SK).fill(0); I.jump = false; }
}
function aimStep(dt) {
  if (!me || S.auto || S.cine || S.ph === 'count') { look = [0, 0]; return; } const k = (held.ArrowLeft ? 1 : 0) - (held.ArrowRight ? 1 : 0), v = (held.ArrowUp ? 1 : 0) - (held.ArrowDown ? 1 : 0);
  if (me.hp > 0) { me.yaw += look[0] + k * dt * 2.2; me.pitch = clamp(me.pitch + look[1] + v * dt * 1.6, -1.5, 1.5); } look = [0, 0];
  if (touch && foe.hp > 0 && !(foe.veil > 0) && S.ph === 'play') { const d = eye(foe).sub(eye(me)); d.y -= .5; d.copy(eye(foe)).sub(cam.position); d.y -= .5; const y = wrap(Math.atan2(-d.x, -d.z) - me.yaw), p = Math.atan2(d.y, Math.hypot(d.x, d.z)) - me.pitch; if (Math.abs(y) < .14 && Math.abs(p) < .16 && sees(me, foe)) { me.yaw += y * dt * 3; me.pitch += p * dt * 2.5; } }
}

/* ═════ 화면 표시 ═════ */
const ui = { kick: 0, hurt: 0, mark: 0, dir: 0, from: V(), lag: [1, 1], nums: [] };
let camL = 2.9, camY = 0;
function show(w) { $('menu').hidden = w !== 'menu' || !$('vs').hidden; $('end').hidden = w !== 'end'; $('pause').hidden = true; $('hud').hidden = w === 'menu'; if (w !== 'menu') document.activeElement?.blur?.(); }
let bigT = ''; function big(a = '', b = '') { const t = a + '|' + b; if (t === bigT) return; bigT = t; const e = $('big'); e.textContent = a; if (b && a !== '') { const s = document.createElement('small'); s.textContent = b; e.append(s); } }
function pause(on) { if (!me || S.ph === 'end') return; S.paused = on; $('pause').hidden = !on; $('ptitle').textContent = S.mode === 'net' ? 'Options' : 'Paused'; $('quit').hidden = false; $('resume').textContent = 'Resume'; if (on) { if (document.pointerLockElement) document.exitPointerLock(); } else if (!touch) lock(); }
function buildHud() {
  document.documentElement.style.setProperty('--el', EL[me.k].c); for (const [id, f] of [['me', me], ['foe', foe]]) { const e = $(id); e.style.setProperty('--c', EL[f.k].c); e.querySelector('img').src = face(f.k); e.querySelector('span').textContent = f.name; }
  me.el.sk.forEach((s, i) => { $('s' + i).b_ = null; $('s' + i).innerHTML = `<div class="cd"></div>${glyph(me.k, i)}<b></b>${i ? '' : '<span class="hit"><i></i><i></i><i></i></span>'}<kbd>${i ? KEYN[i] : mouse}</kbd>`; $('s' + i).setAttribute('aria-label', s[0]); });
}
function pips() { if (WINS < 2) return; for (const [id, f] of [['me', me], ['foe', foe]]) $(id).querySelector('.pips').innerHTML = Array.from({ length: WINS }, (_, i) => `<i class="${i < S.sc[idx(f)] ? 'on' : ''}"></i>`).join(''); }
/** 화면에 보이는 체력과 피해는 안쪽 값의 HPX 배다. 세기와 균형은 안쪽 값으로만 정한다 */
const HPX = 20, show0 = v => Math.max(1, Math.round(v * HPX)).toLocaleString('en-US');
function number(t, amt) { // 잇달아 들어온 피해는 한 숫자에 더해진다. 작은 지속 피해는 더 오래 모은다
  const size = n => { n.el.textContent = show0(n.a); n.el.style.fontSize = Math.round(clamp(19 + n.a * .75, 20, 46)) + 'px'; }, last = ui.nums.at(-1);
  if (last && last.t > (amt < 3 ? .3 : .75)) { last.a += amt; last.t = Math.max(last.t, amt < 3 ? .8 : 1); size(last); return; }
  const el = document.createElement('div'); el.className = 'num'; $('nums').append(el); const n = { el, a: amt, t: 1, p: V(t.pos.x + rnd(-.3, .3), t.pos.y + 2.2, t.pos.z) }; ui.nums.push(n); size(n);
}
/** 값이 바뀔 때만 화면 요소를 고친다. 매 프레임 같은 값을 써도 브라우저는 자리를 다시 계산한다 */
const was = new WeakMap();
function put(o, k, v) { let w = was.get(o); if (!w) was.set(o, w = {}); if (w[k] !== v) { w[k] = v; o[k] = v; } }
function hud(dt) {
  { const m = S.md, k = m && m.t > 0 && !calm ? MOOD[m.k] : [1, 1, 1]; if (m && !S.cine) m.t -= dt; mood.lerp(moodV.set(...k), Math.min(1, dt * 3)); ui.white = Math.max(0, (ui.white || 0) - dt * 2.6); ui.wash = Math.max(0, (ui.wash || 0) - dt * .85); put($('white').style, 'opacity', ui.white); put($('wash').style, 'opacity', Math.min(.82, ui.wash * 1.6)); }
  if (!me) return; for (const [id, f] of [['me', me], ['foe', foe]]) { const k = f.hp / f.el.hp, b = $(id).querySelector('.bar').children; for (const q of [b[0], b[1]]) put(q.style, 'transform', `scaleX(${k})`); const x = f.hp > 0 ? show0(f.hp) : '0'; put(b[2], 'textContent', x); }
  { const d = me.hp - (ui.hp ?? me.hp); ui.hp = me.hp; if (d > 0 && d < 40 && S.ph === 'play' && !S.auto) number(me, d, true); }
  { const t = Math.ceil(S.left); put($('clock'), 'textContent', t); }
  for (let i = 0; i < SK; i++) { const e = $('s' + i), full = i === ULT ? 1 - me.ult / 100 : !i ? (me.hits ? 0 : Math.min(1, me.cd[0] / me.el.sk[0][2])) : me.cd[i] / me.el.sk[i][2]; const p = full.toFixed(3); if (e.p_ !== p) { e.p_ = p; e.style.setProperty('--p', p); e.classList.toggle('ready', full <= 0); e.classList.toggle('cool', full > 0); } put(e.b_ ||= e.querySelector('b'), 'textContent', i === ULT ? (full > 0 ? Math.floor(me.ult) + '%' : '') : me.cd[i] > 0 && (i || !me.hits) ? Math.ceil(me.cd[i]) : ''); }
  { const d = $('s0').querySelectorAll('.hit i'), n = me.hits || (me.cd[0] > me.el.sk[0][2] ? 3 : 0); d.forEach((e, i) => e.classList.toggle('on', i >= n && (n || me.cd[0] <= 0))); }
  ui.hurt = Math.max(0, ui.hurt - dt * 1.6); ui.mark = Math.max(0, ui.mark - dt * 5); ui.dir = Math.max(0, ui.dir - dt); put($('hurt').style, 'opacity', Math.max(ui.hurt * .6, me.hp > 0 && me.hp < me.el.hp * .25 ? .35 + .12 * Math.sin(S.t * 6) : 0)); put($('mark').style, 'opacity', ui.mark); put($('wet').style, 'opacity', me.root > 0 && foe.k === 'water' ? 1 : 0);
  put($('dir').style, 'opacity', ui.dir); if (ui.dir > 0) put($('dir').style, 'transform', `rotate(${-wrap(Math.atan2(-(ui.from.x - me.pos.x), -(ui.from.z - me.pos.z)) - me.yaw)}rad)`);
  for (const n of [...ui.nums]) { n.t -= dt * 1.2; n.p.y += dt * .7; const v = n.p.clone().project(cam); n.el.style.opacity = v.z < 1 ? Math.min(1, n.t * 2) : 0; n.el.style.transform = `translate(${(v.x * .5 + .5) * innerWidth}px,${(-v.y * .5 + .5) * innerHeight}px) translate(-50%,-50%)`; if (n.t <= 0) { n.el.remove(); ui.nums.splice(ui.nums.indexOf(n), 1); } }
}
function pickers() {
  const b = net ? net.foeEl : S.foe2; document.documentElement.style.setProperty('--el', EL[S.el].c);
  if (S.scr === 'pick' && S.ph === 'menu') {
    const at = $('slots').contains(document.activeElement); figs(S.el, b);
    $('slots').innerHTML = KEYS.map(k => `<button data-k="${k}" class="${k === S.el ? 'a' : ''}${k === S.el && picked ? ' ok' : ''}${k === b ? ' b' : ''}" aria-pressed="${k === S.el}" aria-label="${EL[k].n}"><img src="${face(k)}" alt=""></button>`).join('');
    for (const e of $('slots').children) e.onclick = () => { if (picked) return; if (e.dataset.k === S.el && !touch) return confirmPick(); choose(e.dataset.k); }; if (at) $('slots').querySelector('.a').focus();
    $('p1n').textContent = net ? nick() : 'You'; $('p2n').textContent = net ? net.name + (net.foeOk ? ' is ready' : '') : 'AI'; $('pick').classList.toggle('lone', !b);
    $('info').innerHTML = `<h3>${EL[S.el].n}</h3><p>${EL[S.el].about}</p><ul>${ROW.map(i => [EL[S.el].sk[i], i]).map(([s, i]) => `<li>${glyph(S.el, i)}<span><b>${s[0]}</b> <kbd>${KEYN[i]}</kbd><small>${s[1]}</small></span></li>`).join('')}</ul>`;
  }
  const seg = (id, o, cur, set) => { $(id).innerHTML = o.map(([k, n]) => `<button data-k="${k}" aria-pressed="${String(k) === String(cur())}">${n}</button>`).join(''); for (const b of $(id).children) b.onclick = () => { set(b.dataset.k); pickers(); }; };
  seg('dif', Object.entries(DIFF).map(([k, d]) => [k, d.n]), () => S.dif, k => { S.dif = k; store.set('dif', k); }); seg('qual', [[0, 'Low'], [1, 'Mid'], [2, 'High']], () => Q.level, k => { Q.level = +k; Q.scale = 1; Q.fixed = 1; store.set('qual', +k); resize(); });
}
function choose(k) { if (picked || k === S.el) return; S.el = k; store.set('el', k); sfx('tick'); pickers(); }
$('nick').value = store.get('nick', ''); $('nick').oninput = () => { store.set('nick', $('nick').value); if (room && !net) lobby(); };
$('keys').textContent = touch ? 'Drag the left side to move and the right side to aim.' : 'Move WASD. Aim with the mouse. Jump Space. Magic Click, Q, E, F, Shift, X. Ultimate R. Music M.';
$('start').onclick = openMenu; $('go').onclick = () => screen('pick'); $('gonet').onclick = () => screen('online'); $('ok').onclick = confirmPick; for (const b of document.querySelectorAll('[data-back]')) b.onclick = back;
$('opt').onclick = () => { $('ptitle').textContent = 'Options'; $('quit').hidden = true; $('resume').textContent = 'Done'; $('pause').hidden = false; };
$('title').addEventListener('click', e => { if ($('main').hidden && e.target.id !== 'start') openMenu(); }); $('host').onclick = () => { audio(); lobby(L.st === 'open' ? { st: 'idle' } : { st: 'open', to: null }); };
$('resume').onclick = () => { if (S.ph !== 'menu') return pause(false); $('pause').hidden = true; if (!touch) $('opt').focus(); }; $('pauseb').onclick = () => pause(true); $('quit').onclick = () => toMenu(); $('home').onclick = () => toMenu();
$('again').onclick = () => { if (net) net.rdy = 0; toScreen('pick'); };
$('sens').value = S.sens; $('vol').value = S.vol; volume(S.vol, S.mus); $('mus').value = S.mus; $('mus').oninput = e => { S.mus = +e.target.value; store.set('mus', S.mus); volume(S.vol, S.mus); drawMus(); }; $('sens').oninput = e => { S.sens = +e.target.value; store.set('sens', S.sens); }; $('vol').oninput = e => { S.vol = +e.target.value; store.set('vol', S.vol); volume(S.vol, S.mus); }; $('vol').onchange = () => sfx('hit');
/** 음악 켜기/끄기: M 키 */
function drawMus() { $('mus').value = S.mus; }
function toggleMus() { if (S.mus) { store.set('musOn', S.mus); S.mus = 0; } else S.mus = store.get('musOn', .5) || .5; store.set('mus', S.mus); volume(S.vol, S.mus); drawMus(); }
/** 시험용 치트: AI 대전에서만 궁극기를 바로 채운다. PC는 T, 폰은 위쪽 시계를 누른다 */
function cheat() { if (S.mode !== 'ai' || S.ph !== 'play' || S.auto || S.paused || S.cine || me.hp <= 0) return; me.ult = 100; me.cd[ULT] = 0; sfx('power'); }
addEventListener('keydown', e => { if (e.code === 'KeyT' && e.target.tagName !== 'INPUT' && !e.repeat) cheat(); }); $('clock').addEventListener('pointerdown', cheat);
addEventListener('keydown', e => { if (e.code === 'KeyM' && e.target.tagName !== 'INPUT' && !e.repeat) toggleMus(); }); drawMus();
/* 메뉴는 화살표와 Enter 로도 움직인다 */
addEventListener('keydown', e => {
  if (S.ph !== 'menu' && S.ph !== 'end' || e.target.tagName === 'INPUT' || !$('pause').hidden) { if (e.code === 'Escape' && S.ph === 'menu' && !$('pause').hidden) $('resume').click(); return; }
  if (S.ph === 'menu' && S.scr === 'title' && $('main').hidden) { if (!/^(F\d+|Tab|Meta|Control|Alt|Shift)/.test(e.key)) { e.preventDefault(); openMenu(); } return; }
  const d = { ArrowUp: -1, ArrowLeft: -1, KeyW: -1, KeyA: -1, ArrowDown: 1, ArrowRight: 1, KeyS: 1, KeyD: 1 }[e.code];
  if (e.code === 'Escape' && S.ph === 'menu' && S.scr !== 'title') return back(); if (!d) return; e.preventDefault();
  if (S.ph === 'menu' && S.scr === 'pick') { choose(KEYS[(KEYS.indexOf(S.el) + d + KEYS.length) % KEYS.length]); $('slots').querySelector('.a').focus(); return; }
  const l = [...(S.ph === 'end' ? $('end') : $(S.scr)).querySelectorAll('button')].filter(b => b.offsetParent && !b.disabled); if (l.length) { l[(l.indexOf(document.activeElement) + d + l.length) % l.length].focus(); sfx('tick', null, { v: .5 }); }
});
addEventListener('pointerdown', () => audio()); addEventListener('click', e => { if (e.target.closest('button')) sfx('ui'); }); addEventListener('visibilitychange', () => hush(document.hidden)); song('menu');

/* ═════ 그리기 ═════ */
/** 맨손에 모이는 원소 */
function aura(m, k, n = 1) { if (X[k]?.aura) { for (const g of m.hand) X[k].aura(g, n); return; } for (const g of m.hand) for (let i = 0; i < n; i++) { if (k === 'fire') palm(g); else if (Math.random() < .5) { const w = k === 'water', e = k === 'earth'; part(g.x + rnd(-.06, .06), g.y + rnd(-.06, .06), g.z + rnd(-.06, .06), rnd(-.4, .4), rnd(-.1, .6), rnd(-.4, .4), e ? '#b98f5a' : EC[k], rnd(.03, .09), rnd(.25, .5), { k: w ? 1.4 : e ? 1 : 2, a: .8, g: w || e ? 3 : 0, drop: w }); } } }
function draws(f, dt) {
  if (f.hp <= 0 && S.ph !== 'count') { f.fall = Math.min(1, f.fall + dt * 1.8); if (f.fall < 1) burst(V(f.pos.x, f.pos.y + 1, f.pos.z), EC[f.k], 2, 3, .2, .8, { k: 3, g: -2 }); } else f.fall = 0;
  const C = S.cine; if (C && C.f !== f) dt = 0; pose(f.model, C && C.f === f ? { ...f, vel: V(), root: 0 } : f, dt, (x, z, y) => floorAt(x, z, y, 0), k => { sfx('step', f.pos, { v: .5 + k * .8, gap: .09 }); if (k > .4) smoke(f.pos, 3, .7, '#a08a70', .4); });
  if (f.hide > 0) f.hide -= dt; f.model.visible = !(f.hide > 0) && !(f.veil > 0 && f !== me); if (f.root > 0 && f.hp > 0 && other(f).k !== 'water') { f.model.cage.visible = false; X[other(f).k]?.bind?.(f, dt); }
  if (dt && !(f.hide > 0) && !(f.veil > 0) && f.model.d && f.hp > 0 && (f.model.A.combat > 0 && Math.random() < .45 || f.model.A.rel > 0)) aura(f.model, f.k, f.model.A.rel > 0 ? 3 : 1); f.model.A.rel -= dt;
  if (f.burn > 0 && f.hp > 0 && Math.random() < .5) fire(V(f.pos.x, f.pos.y + 1, f.pos.z), 1, .8, .4);
}
function camera(dt) {
  if (S.ph === 'menu') return menuCam(dt);
  if (!me) return; if (cineCam()) return; const st = stage(); document.body.classList.toggle('intro', st); if (st) return; const k = calm ? 0 : S.shake; camY = Math.abs(me.pos.y - camY) > 1.5 ? me.pos.y : camY + (me.pos.y - camY) * (1 - Math.exp(-dt * 16)); S.shake = Math.max(0, S.shake - dt * 2.4 * (S.shake + .15)); const v = shoulder(me); camL = v.l < camL && S.ph !== 'count' ? v.l : camL + (v.l - camL) * Math.min(1, dt * 6);
  cam.position.copy(v.p).addScaledVector(v.d, v.l - camL); ui.kick = Math.max(0, ui.kick - dt * 5); cam.position.addScaledVector(v.d, calm ? 0 : -.16 * ui.kick * ui.kick); cam.position.y += camY - me.pos.y; cam.rotation.set(me.pitch + (calm ? 0 : ui.kick * ui.kick * .008) + rnd(-1, 1) * k * .03, me.yaw + rnd(-1, 1) * k * .03, rnd(-1, 1) * k * .025, 'YXZ');
  me.model.visible = camL > .75 && !(me.hide > 0); // 벽에 바짝 붙으면 몸이 시야를 가리지 않게
}
function step(dt) {
  if (S.ph === 'end' || S.ph === 'menu' || !me) { stepFx(dt); return; }
  if (!S.auto) control(); if (!S.cine) { if (S.auto) think(me, dt); if (S.mode === 'ai') think(foe, dt); }
  if (S.cine) { stepCine(dt); for (const e of [...fx]) if (e.t <= .6 || e.always) runFx(e, dt); return; }
  stepFighter(me, dt); stepFighter(foe, dt); if (S.ph === 'play' || S.ph === 'over') { stepShots(dt); stepFx(dt); } referee(dt);
}
let prev = 0, acc = 0, slow = 0, cnt = 0, seenF = 0, bad = 0;
/** 느린 기기: 해상도를 한 번 줄여 보고, 그래도 느리면 반사와 그림자 품질을 낮춘다 */
function ease() {
  const s = Q.scale || 1; seenF = bad = 0;
  if (s > .85) Q.scale = .8; else if (Q.level > 0 && !Q.fixed) { Q.level--; Q.scale = 1; pickers(); } else if (s > .5) Q.scale = s * .8; else return;
  resize();
}
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - prev) / 1000, dt = clamp(raw, .001, .1); prev = now; if (document.hidden) return;
  if (S.ph === 'count') seenF = slow = cnt = 0; else if (raw < .5 && ++seenF > 60 && !Q.hold) { slow += raw; if (++cnt === 60) { const a = slow / cnt; slow = cnt = 0; if (a > 1 / 49) { if (++bad > 1 || a > 1 / 25) ease(); } else bad = 0; } }
  tick(dt); draw(dt);
}
function tick(dt) {
  const stop = S.paused && S.mode !== 'net'; if (!stop) { S.t += dt; time.value += dt; if (!S.paused) aimStep(dt); if (net && foe) stepRemote(dt); acc = Math.min(acc + dt, .12); while (acc >= DT) { acc -= DT; step(DT); } } netWatch();
}
function draw(dt) {
  if (S.paused && S.mode !== 'net') dt = 0; if (me) { draws(me, dt); draws(foe, dt); } camera(dt); spin.forEach((s, i) => { s.rotation.y = S.t * .5 + i; s.position.y = 6.3 + Math.sin(S.t + i) * .1; }); for (const l of flash) l.intensity *= Math.exp(-dt * 9);
  torch.forEach((l, i) => { l.intensity = 14 * (.82 + .12 * Math.sin(S.t * 9 + i * 2) + .1 * Math.sin(S.t * 23.7 + i * 5)); });
  if (dt && Math.random() < .35) { const a = rnd(TAU), r = rnd(3, 22); part(Math.sin(a) * r, rnd(1, 7), Math.cos(a) * r, rnd(.3, .9), rnd(-.45, -.1), rnd(-.3, .3), Math.random() < .25 ? '#e8cf95' : '#c9c8c4', rnd(.02, .05), rnd(3, 6), { k: 1, a: .6, d: .1 }); } // 떠다니는 재
  if (dt) for (const b of braziers) if (Math.random() < .45) { const w = rnd(.22, .42); burn(b.x + rnd(-.35, .35), b.y + .05, b.z + rnd(-.35, .35), w, w * rnd(2.8, 4.6), rnd(.4, .8)); }
  if (S.ph === 'count' && S.vs > 0) drill(); hud(dt); cam.updateMatrixWorld(); stepFire(dt); render(dt);
}
/* 나중에 더한 원소를 등록한다. 각 파일은 여기 있는 도우미(G)만 써서 마법을 만든다 */
const TOOLS = { T, V, S, rnd, clamp, TAU, UP, RAD, scene, cam, covers, Q, EC, EL, SPEC, SHOT, pbr, energy, plasma, cracks, mesh, part, burst, puff, addFx, light, glowM, free, keep, gem, ball, big4, ringG, tube, tailG, fire, smoke, embers, ringFx, halo, stain, warn, danger, ground, shoot, addShot, endShot, stream, blast, chip, chipAt, wallsIn, covering, fireball, white, shakeAt, setMood, march, sees, floorAt, near, inside, within, solid, inBody, walled, eye, dirOf, flat, other, hurt, knock, zip, reach, N_, sfx, duck, ui, castPose, COMBOS, SEAL, RAISE, wrap, aimOf, rope, wyrm, mage, pose, reset, shots, isMe: f => f === me && !S.auto };
/** 한 자리 둘레의 벽과 지형지물을 한 번씩 깎는다 */
function covering(f, on, d, done, y = 1) { wallsIn(f, on, d, done); covers.forEach((c, i) => { if (c.stage < 2 && !done?.has(i) && on(c.c)) { done?.add(i); const o = V(f.pos.x - c.c.x, 0, f.pos.z - c.c.z).normalize(); chipAt(f, i, V(c.c.x + o.x * .8, y, c.c.z + o.z * .8), d); } }); }
for (const k in MORE) { const x = X[k] = MORE[k].make(TOOLS); CAST[k] = [strike, ...x.cast]; PROP[k] = x.prop; MOOD[k] = MORE[k].mood; Object.assign(SHOT, x.shot); }
addEventListener('resize', resize); if (touch) Q.level = 1; if ([0, 1, 2].includes(store.get('qual'))) { Q.level = store.get('qual'); Q.fixed = 1; } pixel(1); resize(); show('menu'); screen('title'); pickers();
window.duel = { sound, camera, shoulder, SPEC, play, S, KEYS, step, tick, draw, get me() { return me; }, get foe() { return foe; }, get net() { return net; }, get room() { return room; }, practice, covers, wearCover, walls, wearWall, Q, held, startCine, stepCine, doCast, startMatch, beginRound };
requestAnimationFrame(frame);
(async () => { for (const k of [S.el, ...KEYS]) await people(k).catch(() => {}); })(); // 친구가 어떤 원소를 골라도 바로 나오게 미리 받는다
(async () => {
  if (!window.claude) return startWeb().catch(() => { $('nstat').textContent = 'Online could not load. Refresh the page to try again.'; });
  const r = await window.claude.use?.('room').catch(() => null); if (!r) { $('nstat').textContent = 'To play online here, sign in with an invited account.'; return; }
  room = r; const bad = () => { room = null; if (net) toMenu(); $('host').disabled = true; $('nstat').textContent = 'Connection lost. Refresh the page.'; }; r.onPeers(onPeers, bad); r.onConnection(drawRooms); lobby();
})();
