// 어둠: 그림자에 숨고 분신으로 속이다가 붙잡는다. 수치는 맨 위, 마법은 make 안에 있다
import { curl, join, loft } from './shape.js';
const C = '#7b4dff', GLOW = '#a07bff', INK = '#120c1e';
export default {
  el: { n: 'Shadow', c: '#b08cff', hp: 370, spd: 6.9, beats: '', about: 'Hides, tricks and strikes from the dark. Hit hardest right after hiding.', sk: [
    ['Dusk Combo', 'Two shadow claws, then a heavy black star', 2.3],
    ['Shadow Grasp', 'Hands crawl along the ground and hold the enemy. Jump to dodge', 6],
    ['Double', 'Send out a copy of yourself. It bursts when hit', 8],
    ['Vanish', 'Turn invisible for a moment. Your next hit is stronger', 8.5],
    ['Shadow Step', 'Sink into the floor and slide away', 4],
    ['Endless Night', 'The arena goes dark and giant hands seize the enemy', 0],
    ['Night Fangs', 'Jaws of darkness snap shut where you aim', 8]] },
  act: [0, 2, 1, -1, -1, 6, 2], mood: [.42, .36, .62], want: 10,
  spec: { dark: { v: 60, d: 13, r: .42, mag: .55, big: 1.8, splash: 0, push: 5 } },
  combo: { g: .48, w: [.13, .13, .22] },
  make(G) {
    const { T, V, S, rnd, clamp, TAU, UP, RAD, scene, EC, energy, plasma, pbr, part, burst, addFx, light, glowM, keep, free, ball, big4, tailG, tube, ringFx, halo, stain, warn, danger, ground, blast, chip, chipAt, wallsIn, covering, covers, white, shakeAt, setMood, floorAt, solid, inBody, walled, eye, dirOf, flat, other, hurt, knock, zip, reach, N_, sfx, duck, ui, castPose, COMBOS, smoke, mage, pose, reset, shots, endShot, isMe, SPEC } = G;
    const inkM = keep(pbr('#2a2038', { rough: .6, tex: 1, local: 1, scale: .55, nk: 1.6, rim: '#8a5cff', rk: 1.8 })), glow = keep(glowM(C, 5)), eyeM = keep(glowM('#c9b0ff', 7)), voidM = keep(plasma({ c: [[.01, 0, .03], [.1, .03, .32], [.75, .25, 3]], sc: 2.6, amp: .3, speed: 1.8, cut: .12 })), tailM = keep(energy('#9a6bff', '#1c0f3c', { k: 1.5, speed: 6, sx: 6, sy: 3, cut: .32, solid: 1 }));
    /** 검은 연기와 보랏빛 티끌 */
    const murk = (p, n, s = 1, sz = .8) => { for (let i = 0; i < n; i++) part(p.x + rnd(-.4, .4) * s, p.y + rnd(-.3, .4) * s, p.z + rnd(-.4, .4) * s, rnd(-1.2, 1.2) * s, rnd(.1, 1.4) * s, rnd(-1.2, 1.2) * s, i % 4 ? INK : '#2c1a58', sz * rnd(.6, 1.2), rnd(.5, 1.1), { k: 1, a: .55, smoke: 1, grow: .8, d: 2 }); };
    const motes = (p, n, v, s = .06) => burst(p, GLOW, n, v, s, .6, { k: 5, g: -1 });
    /* ── 그림자 손: 팔과 손바닥은 한 덩어리, 손가락은 두 마디씩 따로 굽힌다 ── */
    const bump = (k, c, w) => Math.exp(-(((k - c) / w) ** 2)), armG = keep(join([curl([[0, -.6, -.5], [.05, 1.6, -.75], [-.04, 3.4, -.35], [0, 4.62, 0]], k => .5 - .29 * k ** .7 + .13 * bump(k, .52, .2) + .02 * Math.sin(k * 40) * (1 - k), 34, 11), loft([[4.35, .2, .17, -.17], [4.6, .25, .17, -.15], [4.85, .42, .19, -.15], [5.15, .5, .17, -.16], [5.42, .49, .15, -.15], [5.56, .4, .08, -.08]], 16).rotateX(-Math.PI / 2), ...[0, 1, 2, 3].map(i => curl([[(i - 1.5) * .1, 4.7, -.16], [(i - 1.5) * .19, 5.1, -.2], [(i - 1.5) * .245, 5.5, -.1]], k => .035 + .05 * k, 6, 5))])), seg1 = keep(curl([[0, -.08, 0], [0, .42, -.02], [0, .85, 0]], k => .098 + .05 * bump(k, .05, .16) + .045 * bump(k, .98, .14), 12, 8)), seg2 = keep(curl([[0, -.02, 0], [0, .42, .05], [0, .74, .16], [0, 1.1, .42]], k => (.115 - .03 * k + .03 * bump(k, .42, .1)) * (1 - Math.max(0, k - .55) ** 1.1 * 2.35) + .003, 14, 8));
    function hand(flip = 1) {
      const g = new T.Group(), a = new T.Mesh(armG, inkM), F = []; g.add(a); a.castShadow = true;
      for (let i = 0; i < 5; i++) { const th = i === 4, f1 = new T.Group(), f2 = new T.Group(), k = th ? .85 : [.88, 1.05, 1, .8][i]; f1.position.set(th ? .44 * flip : (-.36 + i * .24) * flip, th ? 4.85 : 5.5 - Math.abs(i - 1.4) * .06, .04); f1.rotation.z = th ? -.95 * flip : (.2 - i * .13) * flip; f1.scale.setScalar(k); f1.add(new T.Mesh(seg1, inkM), f2); f2.position.y = .83; f2.add(new T.Mesh(seg2, inkM)); g.add(f1); F.push([f1, f2, th]); }
      /** 0 이면 활짝 펴고 1 이면 움켜쥔다 */
      g.grip = (k, w = 0) => F.forEach(([p, q, th], i) => { const v = clamp(k + Math.sin(S.t * 3 + i * 1.3) * w, -.3, 1); p.rotation.x = (th ? .8 : 1.5) * v - .15; q.rotation.x = (th ? .9 : 1.5) * v; }); g.grip(0); return g;
    }
    const pool = (p, r, t) => { const m = new T.Mesh(new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#07040f', transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); m.position.set(p.x, p.y + .03, p.z); scene.add(m); return addFx(t, { m, up(dt, q) { m.scale.setScalar(r * Math.min(1, q * 6)); m.material.opacity = .85 * Math.min(1, (1 - q) * 4); } }); };
    /** 붙잡힌 몸을 휘감은 작은 손들. 묶인 동안만 보인다 */
    function bind(f) {
      if (f.bindFx) return; const g = new T.Group(), H = [0, 1, 2, 3, 4].map(i => { const h = hand(i % 2 ? 1 : -1), a = i / 5 * TAU; h.position.set(Math.sin(a) * .62, 0, Math.cos(a) * .62); h.rotation.set(0, a + Math.PI, 0); h.scale.setScalar(.21 + (i % 3) * .035); g.add(h); return h; }); scene.add(g); f.bindFx = 1; pool(f.pos, 1.3, 1.6);
      addFx(9, { m: g, always: 1, up(dt, q, e) { if (!(f.root > 0) || f.hp <= 0) { e.e = e.t; return; } g.position.copy(f.pos); const k = Math.min(1, e.e * 7); H.forEach((h, i) => { h.position.y = -1.3 * (1 - k) - .1; h.grip(.62 * k, .12); h.rotation.x = .1 * Math.sin(S.t * 5 + i); }); if (Math.random() < .5) murk(f.pos, 1, .8, .5); }, end() { f.bindFx = 0; } });
    }
    const grasp = (f, a) => { // 바닥을 기어가는 손들
      const d = flat(a.d), p = V(a.o.x, floorAt(a.o.x, a.o.z, a.o.y - 1.1), a.o.z).addScaledVector(d, 1), g = new T.Group(), H = []; scene.add(g); let hit = 0, tm = 0, s = 0, n = 0, dead = 0; const h = danger(1.6); sfx('grasp', p);
      addFx(1.75, { m: g, up(dt, q, e) {
        if (!dead) { const t = other(f), u = V(t.pos.x - p.x, 0, t.pos.z - p.z), l = u.length(); if (l > .5 && u.divideScalar(l).dot(d) > .75) d.lerp(u, Math.min(1, dt * 1.3)).normalize(); p.addScaledVector(d, 19 * dt); s += 19 * dt; p.y = floorAt(p.x, p.z, p.y + .4, 0); h.x = p.x + d.x * 2; h.z = p.z + d.z * 2;
          if (s > n * .85) { n++; const m = hand(n % 2 ? 1 : -1), o = V(-d.z, 0, d.x).multiplyScalar(rnd(-.55, .55)); m.position.copy(p).add(o); m.rotation.set(.35, Math.atan2(d.x, d.z) + rnd(-.4, .4), 0); m.userData = { t: e.e, s: rnd(.2, .34) }; m.scale.setScalar(.001); g.add(m); H.push(m); murk(p, 3, .9, .7); stain(p, '#07040f', .9, .8, 1.4); if (n % 3 === 0) motes(p, 4, 3, .04); }
          if (!hit && Math.hypot(t.pos.x - p.x, t.pos.z - p.z) < 1.35 && t.pos.y < p.y + .9) { hit = dead = 1; h.off(); hurt(t, 19, f, { trap: 1.15 }); murk(t.pos, 12, 1.4, 1); motes(V(t.pos.x, t.pos.y + 1, t.pos.z), 24, 5); sfx('darkhit', t.pos, { v: 1.2 }); shakeAt(t.pos, .3); }
          else if (s > 18 || walled(p.x, p.z, p.y)) { dead = 1; h.off(); chip(f, V(p.x, p.y + .7, p.z), 20, 1); } }
        for (const m of H) { const r = e.e - m.userData.t, k = Math.min(1, r * 9) * (1 - clamp((r - .55) * 3, 0, 1)); m.scale.setScalar(Math.max(.001, m.userData.s * k)); m.grip(clamp((r - .15) * 3, 0, .9)); }
      }, end: h.off });
    };
    const double = (f, a) => { // 분신: 나와 똑같은 모습으로 걸어간다
      const m = mage('dark'), d = a.m.clone(), D = { pos: V(a.o.x, floorAt(a.o.x, a.o.z, a.o.y - 1.1), a.o.z), vel: d.clone().multiplyScalar(6.4), yaw: Math.atan2(-a.d.x, -a.d.z), pitch: 0, hp: 1, root: 0, air: false, k: 'dark' }; reset(m); scene.add(m); f.decoy = D; f.hide = .06; sfx('vanish', a.o, { v: .8, r: 1.2 }); murk(V(a.o.x, D.pos.y + 1, a.o.z), 14, 1.2, 1);
      if (f.sim) { f.dash = .22; f.dv = V(-d.x * .3 - d.z, 0, -d.z * .3 + d.x).normalize().multiplyScalar(17); } let sw = 1, gone = 0;
      const pop = () => { if (gone) return; gone = 1; const c = V(D.pos.x, D.pos.y + 1, D.pos.z), b = new T.Mesh(ball, plasma({ c: [[.01, 0, .03], [.1, .03, .32], [.75, .25, 3]], sc: 2.2, amp: .5 })); b.position.copy(c); scene.add(b); addFx(.5, { m: b, up(dt, q) { b.scale.setScalar(2.4 * (.25 + .75 * (1 - (1 - q) ** 3))); b.material.uniforms.cut.value = -.1 + 1.1 * q; } }); murk(c, 22, 2, 1.3); motes(c, 40, 9); ringFx(D.pos, C, 4, .4, 4); light(c, C, 80); sfx('darkbig', c); shakeAt(c, .3); blast(f, c, 3.3, 22, { kn: 6, up: 4, slow: 1 }); };
      addFx(3.6, { m, up(dt, q, e) {
        if (gone || f.hp <= 0) { e.e = e.t; return; } const t = other(f), u = V(t.pos.x - D.pos.x, 0, t.pos.z - D.pos.z), l = u.length() || 1; u.divideScalar(l); const go = l > 6 ? 1 : -.3, r = V(-u.z, 0, u.x), w = Math.sin(e.e * 2.1 + a.id) > 0 ? 1 : -1; D.vel.lerp(e.e < .5 ? d.clone().multiplyScalar(6.4) : u.clone().multiplyScalar(go).addScaledVector(r, w * .8).normalize().multiplyScalar(6), Math.min(1, dt * 7)); const n = V(D.pos.x + D.vel.x * dt, D.pos.y, D.pos.z + D.vel.z * dt); if (!walled(n.x + D.vel.x * .08, n.z + D.vel.z * .08, D.pos.y)) { D.pos.x = n.x; D.pos.z = n.z; } D.pos.y = floorAt(D.pos.x, D.pos.z, D.pos.y + .3); D.yaw += Math.atan2(Math.sin(Math.atan2(-u.x, -u.z) - D.yaw), Math.cos(Math.atan2(-u.x, -u.z) - D.yaw)) * Math.min(1, dt * 8);
        if (m.d) { if ((sw -= dt) < 0) { sw = .9; castPose(m, COMBOS.dark + Math.floor(rnd(3)), 0, 1.16); } m.A.combat = 2; pose(m, D, dt, () => D.pos.y, () => 0); } if (Math.random() < .12) murk(D.pos, 1, .6, .4);
        for (const s of [...shots]) if (s.f !== f && inBody(D, s.p, s.s.r + .1)) { endShot(s, 1); return pop(); } if (l < 1.5 && e.e > .5) pop();
      }, end() { if (f.decoy === D) f.decoy = null; if (!gone) { murk(V(D.pos.x, D.pos.y + 1, D.pos.z), 16, 1.3, 1); sfx('vanish', D.pos, { v: .5, r: 1.3 }); } } });
    };
    const vanish = f => { const p = V(f.pos.x, f.pos.y + 1, f.pos.z); f.veil = 2.9; murk(p, 26, 1.6, 1.2); motes(p, 20, 4); ringFx(f.pos, C, 2.4, .4, 3); sfx('vanish', p); let tm = 0; addFx(2.9, { up(dt, q, e) { if (!(f.veil > 0)) { if (e.e < 2.8) { murk(V(f.pos.x, f.pos.y + 1, f.pos.z), 10, 1, .8); motes(V(f.pos.x, f.pos.y + 1, f.pos.z), 14, 5); } e.e = e.t; return; } if ((tm -= dt) < 0) { tm = isMe(f) ? .05 : .16; part(f.pos.x + rnd(-.3, .3), f.pos.y + rnd(.05, isMe(f) ? 1.6 : .3), f.pos.z + rnd(-.3, .3), 0, .3, 0, INK, isMe(f) ? .26 : .32, .45, { k: 1, a: isMe(f) ? .4 : .28, smoke: 1 }); } } }); };
    const slide = (f, a) => { // 바닥으로 가라앉아 미끄러진다
      const from = V(a.o.x, a.o.y - 1.6, a.o.z), to = reach(from, a.m, 7), T0 = .26; to.y = Math.max(from.y, floorAt(to.x, to.z, from.y + .5)); murk(V(from.x, from.y + .8, from.z), 14, 1.1, .9); pool(V(from.x, floorAt(from.x, from.z, from.y + .1), from.z), 1.1, .7); zip(f, to, T0); sfx('vanish', from, { v: .8, r: 1.5 }); const m = new T.Mesh(ball, inkM); m.scale.set(.75, .1, .75); scene.add(m);
      addFx(T0, { m, up(dt, q) { m.position.lerpVectors(from, to, q); m.position.y = floorAt(m.position.x, m.position.z, from.y + .1, 0) + .05; murk(m.position, 2, .6, .55); }, end() { pool(V(to.x, floorAt(to.x, to.z, to.y + .1), to.z), 1.2, .8); murk(V(to.x, to.y + .7, to.z), 14, 1.1, .9); motes(V(to.x, to.y + .8, to.z), 12, 4, .04); } });
    };
    const fangG = keep(curl([[0, -.3, 0], [0, .9, -.35], [0, 1.9, -.1], [0, 2.9, .8]], .34, 16, 6));
    const fangs = (f, a) => { // 바닥에서 솟아 다무는 어둠의 턱
      const p = ground(a.p, 21, a.o), T1 = .72, g = new T.Group(), y = Math.atan2(a.d.x, a.d.z), J = [0, 1].map(i => { const j = new T.Group(); j.rotation.y = y + i * Math.PI; g.add(j); const k = new T.Group(); j.add(k); for (let n = 0; n < 7; n++) { const an = (n - 3) * .44, m = new T.Mesh(fangG, inkM); m.position.set(Math.sin(an) * 2.5, 0, -Math.cos(an) * 2.5); m.rotation.y = -an; m.scale.setScalar(n % 2 ? .72 : 1.05); m.castShadow = true; k.add(m); } return k; }); g.position.copy(p); scene.add(g); warn(p, 3, T1, C); pool(p, 3.4, 1.7); sfx('void', p, { r: 1.3, v: .8 }); let bit = 0;
      addFx(1.7, { m: g, up(dt, q, e) { const u = clamp((e.e - T1 + .22) / .3, 0, 1), out = clamp((e.e - 1.25) / .4, 0, 1); for (const k of J) { k.position.y = -3.4 + 3.4 * Math.min(1, u * 1.8) - 3.6 * out; k.position.z = .9 * u * u; k.rotation.x = -.5 + .95 * u * u; } if (e.e < T1) { for (let i = 0; i < 2; i++) { const an = rnd(TAU), r = rnd(1, 3.2); part(p.x + Math.cos(an) * r, p.y + .1, p.z + Math.sin(an) * r, 0, rnd(1, 3), 0, i ? INK : GLOW, i ? .6 : .05, .6, i ? { k: 1, a: .5, smoke: 1 } : { k: 5, a: .9 }); } }
        else if (!bit) { bit = 1; const c = V(p.x, p.y + 1, p.z); blast(f, c, 3.1, 36, { kn: 2, up: 5, slow: 1.2 }); murk(c, 26, 2.4, 1.5); motes(c, 50, 10, .07); ringFx(p, C, 5, .4, 5); light(c, C, 130); sfx('darkbig', c, { v: 1.1 }); sfx('darkhit', c, { r: .8 }); shakeAt(c, .5); } } });
    };
    /* ── 끝없는 밤: 경기장이 어두워지고 거대한 손들이 솟는다 ── */
    const prop = (f, d) => {
      const m = new T.Group(), r = V(-d.z, 0, d.x), H = [[-7, -9, 2.3], [7.5, -8, 2.5], [-13, -3, 2], [13, -3, 2.1], [0, -14, 3.1], [-20, -9, 2.5], [20, -10, 2.4]].map(([x, z, s], i) => { const h = hand(i % 2 ? 1 : -1); h.position.set(f.pos.x + r.x * x + d.x * z, 0, f.pos.z + r.z * x + d.z * z); h.rotation.y = Math.atan2(d.x, d.z) + (x > 0 ? -.35 : .35) * Math.min(1, Math.abs(x) / 9); h.scale.setScalar(s); h.userData = { d: i * .1, s }; m.add(h); return h; }), eyes = new T.Group(); m.add(eyes);
      const sky = new T.Mesh(new T.SphereGeometry(58, 32, 20), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, uniforms: { op: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec3 p;void main(){p=position/58.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float op,t;varying vec3 p;void main(){float a=atan(p.z,p.x),w=sin(a*5.+p.y*9.+t)*.5+sin(a*11.-p.y*14.-t*1.6)*.25;vec3 c=mix(vec3(.004,.002,.012),vec3(.05,.022,.13),smoothstep(.2,1.,w+.35*(1.-p.y)));gl_FragColor=vec4(c,op*(.93-.1*w));}' })); sky.renderOrder = -1; m.add(sky); scene.add(m);
      const P = { m, H, sky, e: 0, k: 0, put(dt) { P.e += dt; sky.material.uniforms.t.value += dt; sky.material.uniforms.op.value = Math.min(.96, P.e * 2.2) * (1 - P.k); H.forEach((h, i) => { const u = clamp((P.e - h.userData.d) / .9, 0, 1), k = 1 - (1 - u) ** 3; h.position.y = -7.5 * h.userData.s * (1 - k) - 9 * h.userData.s * P.k; h.rotation.x = .16 * Math.sin(S.t * 1.3 + i) + .1; h.rotation.z = .09 * Math.sin(S.t * 1.1 + i * 2); h.grip(.18, .22); if (Math.random() < .6) murk(V(h.position.x, .3, h.position.z), 1, 3, 2.2); }); },
        pre(e, dt) { P.put(dt); S.shake = Math.max(S.shake, .14); for (let i = 0; i < 4; i++) { const an = rnd(TAU), q = rnd(1, 9); part(f.pos.x + Math.cos(an) * q, .1, f.pos.z + Math.sin(an) * q, 0, rnd(1, 4), 0, GLOW, rnd(.04, .09), 1.2, { k: 5, a: .9, g: -1 }); } light(V(f.pos.x, f.pos.y + 2, f.pos.z), C, 26); },
        cam(q, R, ok) { let p; for (const x of [2, -2, 4, -4, 0]) { p = V(f.pos.x + d.x * (7 + q * 2.4) + r.x * x, .7, f.pos.z + d.z * (7 + q * 2.4) + r.z * x); if (ok(p, V(f.pos.x, 1.3, f.pos.z))) break; } return [p, V(f.pos.x - d.x * 4, 5.2 + q * 2.4, f.pos.z - d.z * 4)]; } }; return P;
    };
    const ult = (f, a) => {
      const d = flat(a.d), P = f.prop || prop(f, d); P.used = 1; f.prop = null; setMood('dark', 5.5); const p = ground(a.p, 30, a.o), t = other(f), m = new T.Group(), H = Array.from({ length: 6 }, (_, i) => { const h = hand(i % 2 ? 1 : -1); h.userData = { a: i / 6 * TAU, s: i % 2 ? 1.15 : 1.4 }; m.add(h); return h; }), hz = danger(5), T1 = 1.25, T2 = 2.75; scene.add(m); let got = 0, end = 0, held = 0; const w = new T.Mesh(G.ringG, glowM(C, 4, .9)); scene.add(w); sfx('grasp', p, { r: .7, v: 1.2 });
      addFx(4.4, { m: P.m, up(dt, q, e) { P.k = clamp((e.e - 3.1) / 1.2, 0, 1); P.put(dt); } });
      addFx(3.6, { m, up(dt, q, e) {
        const x = e.e; if (x < T1 || held) { const u = V(t.pos.x - p.x, 0, t.pos.z - p.z), l = u.length(), v = Math.min(l, (held ? 30 : 7.4) * dt); if (l > .01 && l < 14) p.addScaledVector(u.divideScalar(l), v); p.y = floorAt(p.x, p.z, p.y + .5, 0); } hz.x = p.x; hz.z = p.z; w.position.set(p.x, p.y + .07, p.z); w.scale.setScalar(4.4 * (1 + .04 * Math.sin(x * 20))); w.visible = x < T1;
        const rise = Math.min(1, x / T1), grab = clamp((x - T1 + .1) / .22, 0, 1), cr = clamp((x - T2 + .16) / .18, 0, 1), out = clamp((x - T2 - .25) / .5, 0, 1); H.forEach((h, i) => { const u = h.userData, r = 4.3 - 2.5 * grab - .5 * cr, an = u.a + x * .25; h.position.set(p.x + Math.sin(an) * r, p.y - 7.6 * u.s * (1 - rise ** .7 * .8 - .2 * grab) - 8 * out - 2.6 * grab * u.s * .55 - cr * 1.2, p.z + Math.cos(an) * r); h.rotation.set(-.15 + .5 * grab + .18 * cr, an + Math.PI, 0, 'YXZ'); h.scale.setScalar(u.s); h.grip(-.2 + .75 * grab + .4 * cr, .12); });
        if (Math.random() < .8) murk(V(p.x + rnd(-3, 3), p.y + .3, p.z + rnd(-3, 3)), 1, 2.4, 1.6); shakeAt(p, .14);
        if (!got && x >= T1) { got = 1; shakeAt(p, .8); sfx('darkbig', p, { v: 1.2, r: .8 }); light(V(p.x, 2, p.z), C, 200); murk(p, 24, 4, 2); if (Math.hypot(t.pos.x - p.x, t.pos.z - p.z) < 4.6 && t.pos.y < p.y + 5) { held = 1; hurt(t, 13, f, { trap: T2 - T1, u: 1 }); } covering(f, c => Math.hypot(c.x - p.x, c.z - p.z) < 5, 30); }
        if (!end && x >= T2) { end = 1; hz.off(); boom(f, V(p.x, p.y, p.z)); }
      }, end() { free(w); hz.off(); } });
    };
    function boom(f, p) {
      const c = V(p.x, p.y + 1, p.z); blast(f, c, 6.4, 45, { kn: 12, up: 8, slow: 1.5, u: 1 }); white('#5b2fd0', .3); sfx('boom_dark'); duck(.25, 1.6); shakeAt(p, 1.6); light(V(p.x, 3, p.z), C, 900); murk(c, 44, 7, 3.4); motes(c, 140 * N_(), 21, .11); ringFx(p, C, 24, .8, 4); ringFx(p, C, 13, .6, 5); stain(p, '#05030b', 7.5, .95, 12);
      const b = new T.Mesh(big4, plasma({ c: [[.01, 0, .03], [.12, .03, .42], [.9, .3, 3.6]], sc: 2, amp: .5, speed: 1.4 })); b.position.copy(c); scene.add(b); addFx(1.2, { m: b, up(dt, q) { b.scale.setScalar(9 * (.2 + .8 * (1 - (1 - q) ** 3))); b.material.uniforms.cut.value = -.2 + 1.2 * q ** 1.3; } });
      const s = new T.Mesh(tube, energy('#b48cff', '#2a1460', { k: 2.4, speed: 6, twist: .8, sx: 7, sy: 3, cut: .3 })); s.position.set(p.x, p.y + 9, p.z); scene.add(s); addFx(1.1, { m: s, up(dt, k) { s.scale.set(2 + 3 * k, 20, 2 + 3 * k); s.material.uniforms.op.value = (1 - k) ** 1.3; } });
      covering(f, w => Math.hypot(w.x - p.x, w.z - p.z) < 6.5, 40);
    }
    const clawG = keep(join([-1, 0, 1].map(i => curl([[i * .22, .05 * i, -.75], [i * .3, .3, -.2], [i * .22, .18, .45], [i * .06, -.12, .85]], k => .075 * Math.sin(Math.min(1, k * 1.05 + .04) * Math.PI) + .004, 14, 5))));
    return {
      cast: [grasp, double, vanish, slide, ult, fangs], prop, bind,
      shot: { dark: {
        mesh: (id, n) => { const g = new T.Group(), t = new T.Mesh(tailG, tailM); if (n === 2) { const b = new T.Mesh(ball, voidM), c = new T.Mesh(ball, inkM); b.scale.setScalar(.34); c.scale.setScalar(.2); t.scale.set(.34, .34, 1.9); g.add(b, c, t); } else { const c = new T.Mesh(clawG, inkM), e = new T.Mesh(clawG, glow); e.scale.setScalar(.93); e.position.y = -.05; c.add(e); c.scale.setScalar(1.15); t.scale.set(.24, .2, 1.4); g.add(c, t); g.userData.roll = n ? .8 : -.8; } return g; },
        step(s) { if (s.m.userData.roll) s.m.rotation.z = s.m.userData.roll; if (Math.random() < .7) part(s.p.x, s.p.y, s.p.z, rnd(-.4, .4), rnd(-.2, .5), rnd(-.4, .4), INK, s.big ? .75 : .4, .45, { k: 1, a: .5, smoke: 1 }); if (Math.random() < .5) part(s.p.x, s.p.y, s.p.z, rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), GLOW, .045, .4, { k: 5, a: .9 }); },
        end(s, hit, p) { murk(p, s.big ? 16 : 8, s.big ? 1.6 : 1, .8); motes(p, s.big ? 34 : 14, s.big ? 9 : 6); light(p, C, s.big ? 80 : 35); sfx('darkhit', p, s.big ? { v: 1.2, r: .8 } : {}); if (hit === 1) stain(p, '#07040f', .7, .7, 5); }
      } },
      surge(f) { const g = f.pos; for (let i = 0; i < 6; i++) { const a = rnd(TAU), r = rnd(.4, 1.8), k = i % 2; part(g.x + Math.cos(a) * r, g.y, g.z + Math.sin(a) * r, -Math.sin(a) * 2, rnd(2, 6), Math.cos(a) * 2, k ? INK : GLOW, k ? rnd(.5, 1) : rnd(.04, .08), rnd(.5, .9), k ? { k: 1, a: .6, smoke: 1 } : { k: 5, a: .9 }); } },
      show(f, h, g, end) { murk(end ? V(g.x, g.y + .6, g.z) : h, end ? 14 : 7, 1, .7); motes(h, 18, 4); if (end) for (let i = 0; i < 4; i++) { const m = hand(i % 2 ? 1 : -1), a = i / 4 * TAU + .5; m.position.set(g.x + Math.sin(a) * 1.3, g.y, g.z + Math.cos(a) * 1.3); m.rotation.y = a; scene.add(m); addFx(1.1, { m, up(dt, q) { m.scale.setScalar(.24 * Math.sin(q * Math.PI) + .001); m.grip(.2, .3); } }); } sfx(end ? 'darkbig' : 'dark', f.pos, { v: .7 }); },
      aura(h, n) { if (Math.random() < .5) part(h.x + rnd(-.05, .05), h.y, h.z + rnd(-.05, .05), rnd(-.2, .2), rnd(.1, .6), rnd(-.2, .2), INK, rnd(.1, .2), .5, { k: 1, a: .5, smoke: 1 }); if (Math.random() < .35 * n) part(h.x, h.y, h.z, rnd(-.5, .5), rnd(-.2, .8), rnd(-.5, .5), GLOW, .025, .4, { k: 5, a: .9 }); },
      think({ f, A, B, ok, r, r2, dist, threat }) { B[1] = ok && r && dist < 15; B[2] = r2 && A.see && (threat || dist < 12); B[3] = r2 && (threat || dist > 8) && A.see; B[4] = r && (threat || dist < 4); B[5] = ok && dist < 24; B[6] = ok && r2 && dist < 19; }
    };
  }
};
