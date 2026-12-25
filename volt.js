// 번개: 눈 깜짝할 새 파고들어 때리는 암살자. 체력이 낮다. 수치는 맨 위, 마법은 make 안에 있다
const C = '#ffd62a', HOT = '#fff0b4', BLUE = '#8fb4ff';
export default {
  el: { n: 'Lightning', c: '#ffe45c', hp: 330, spd: 7.3, beats: '', about: 'Blinks in, strikes in a flash and is gone. Low health.', sk: [
    ['Spark Combo', 'Two quick bolts, then a forked thunderbolt', 1.9],
    ['Flash Strike', 'Blink to the enemy you aim at and slash', 5],
    ['Ball Lightning', 'A drifting orb that shocks anyone near it', 7],
    ['Thunder Flurry', 'A storm of punches right in front of you', 5.5],
    ['Blink', 'Vanish and reappear where you are moving', 3.2],
    ['Thunder Dragon', 'A dragon of lightning dives from the torn sky', 0],
    ['Thunder Lance', 'Hurl a lance. The sky strikes where it lands', 8.5]] },
  act: [0, -1, 1, -1, -1, 6, 1], mood: [.5, .48, .66], want: 7.5,
  spec: { volt: { v: 86, d: 10.6, r: .4, mag: .5, big: 2, push: 4 }, lance: { v: 88, d: 21, r: .45, mag: .5, push: 8, up: 3 } },
  combo: { g: .4, w: [.09, .09, .17] },
  make(G) {
    const { T, V, S, rnd, clamp, TAU, UP, RAD, scene, EC, energy, plasma, cracks, pbr, part, burst, addFx, light, glowM, keep, ball, tube, ringFx, halo, stain, warn, danger, ground, addShot, blast, chip, covering, white, shakeAt, setMood, march, sees, floorAt, solid, eye, dirOf, flat, other, hurt, knock, zip, reach, N_, sfx, duck, ui, castPose, COMBOS, rope, SPEC, smoke, isMe } = G;
    const hotM = keep(glowM('#ffc53a', 5)), blueM = keep(glowM('#6f9bff', 4)), N = 13;
    /** 삐죽삐죽 갈라지는 번개. set(a, b, 굵기, 흔들림) 을 부를 때마다 모양이 바뀐다 */
    function zig(forks = 2, mat = hotM) {
      const k = forks + 1, P = new Float32Array(k * (N + 1) * 9), ix = [], g = new T.BufferGeometry();
      for (let q = 0; q < k; q++) for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) { const a = (q * (N + 1) + i) * 3 + j, b = (q * (N + 1) + i) * 3 + (j + 1) % 3; ix.push(a, b, a + 3, b, b + 3, a + 3); }
      g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setIndex(ix); const m = new T.Mesh(g, mat); m.frustumCulled = false; const d = V(), s = V(), u = V(), A = V(), B = V(), p = V();
      m.set = (a, b, w, j = .07) => {
        const main = []; for (let q = 0; q < k; q++) {
          if (q) { const i = 1 + Math.floor(rnd(N - 4)); A.copy(main[i]); const L = a.distanceTo(b); B.subVectors(b, a).multiplyScalar(rnd(.15, .4)).add(A).add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(L * .2)); } else { A.copy(a); B.copy(b); }
          d.subVectors(B, A); const L = d.length() || .01; d.divideScalar(L); s.crossVectors(d, Math.abs(d.y) > .9 ? V(1) : UP).normalize(); u.crossVectors(s, d); const K = Array.from({ length: 5 }, (_, i) => i % 4 ? [rnd(-1, 1), rnd(-1, 1)] : [0, 0]);
          for (let i = 0; i <= N; i++) {
            const t = i / N, x = t * 4, n = Math.min(3, Math.floor(x)), f = x - n, e = i && i < N ? .45 : 0, r = w * (q ? .5 * (1 - t * .8) : 1);
            p.copy(A).addScaledVector(d, L * t).addScaledVector(s, L * j * (K[n][0] * (1 - f) + K[n + 1][0] * f + rnd(-e, e))).addScaledVector(u, L * j * (K[n][1] * (1 - f) + K[n + 1][1] * f + rnd(-e, e))); if (!q) main.push(p.clone());
            for (let c = 0; c < 3; c++) { const an = c * 2.094, o = ((q * (N + 1) + i) * 3 + c) * 3, x = Math.cos(an) * r, y = Math.sin(an) * r; P[o] = p.x + s.x * x + u.x * y; P[o + 1] = p.y + s.y * x + u.y * y; P[o + 2] = p.z + s.z * x + u.z * y; }
          }
        } g.attributes.position.needsUpdate = true;
      }; return m;
    }
    const at = v => typeof v === 'function' ? v() : v;
    /** a 에서 b 로 튀는 번개 한 번. a, b 는 자리이거나 자리를 돌려주는 함수 */
    function arc(a, b, o = {}) { const m = zig(o.forks ?? 2, o.m), w = o.w ?? .035; let tm = 0; m.set(at(a), at(b), w, o.j); scene.add(m); return addFx(o.t ?? .2, { m, up(dt, q) { if ((tm -= dt) < 0) { tm = .035; m.set(at(a), at(b), w * (1 - q * .75) * (Math.random() < .2 ? .3 : 1), o.j); } } }); }
    /** 하늘에서 내리치는 벼락 */
    function sky(p, k = 1) {
      const top = V(p.x + rnd(-5, 5), 30, p.z + rnd(-5, 5)); arc(top, p, { w: .13 * k, t: .34, forks: 5, j: .05 }); arc(top, p, { w: .05 * k, t: .26, forks: 3, j: .09, m: blueM });
      light(p, HOT, 160 * k); burst(p, HOT, Math.round(22 * k), 9 * k, .05, .6, { k: 8, g: 9, up: 1 }); smoke(p, Math.round(4 * k), 1, '#5b5a66', .8); stain(p, '#0a0a10', .9 * k, .85, 7); ringFx(p, C, 3 * k, .3, 5); shakeAt(p, .3 * k); sfx('strikev', p, { gap: .06, v: Math.min(1.2, .6 + .4 * k) });
    }
    const spark = (p, n, v, s = .05) => burst(p, Math.random() < .3 ? BLUE : HOT, n, v, s, .4, { k: 8, g: 7 });
    const mid = f => V(f.pos.x, f.pos.y + 1.05, f.pos.z), hand = (f, i) => f.model.d ? f.model.hand[i].clone() : eye(f);
    /** 사라진 자리에서 나타난 자리까지 남는 번개 자국 */
    function trail(a, b) {
      for (let i = 0; i < 3; i++) arc(V(a.x, a.y + .4 + i * .55, a.z), V(b.x, b.y + .4 + i * .55, b.z), { w: i === 1 ? .04 : .022, t: .26 + i * .05, forks: 3, j: .05, m: i === 2 ? blueM : hotM });
      for (const p of [a, b]) { ringFx(p, C, 1.7, .3, 4); for (let i = 0; i < 18; i++) { const t = rnd(TAU), y = rnd(1.9); part(p.x + Math.cos(t) * .3, p.y + y, p.z + Math.sin(t) * .3, Math.cos(t) * rnd(1, 4), rnd(-1, 3), Math.sin(t) * rnd(1, 4), i % 3 ? HOT : BLUE, rnd(.03, .07), rnd(.2, .5), { k: 7, a: .95, g: 3, d: 2 }); } }
      light(V(b.x, b.y + 1, b.z), HOT, 60); sfx('blink', b);
    }
    const slashG = keep(new T.TorusGeometry(1, .06, 4, 26, 2.6).rotateZ(.27).scale(1, 1, .25));
    /** 몸 앞을 가르는 번개 칼자국 */
    function cut(p, yaw, roll, r) { const m = new T.Mesh(slashG, hotM); m.position.copy(p); m.rotation.set(0, yaw, 0); m.rotateX(-1.25); m.rotateY(roll); m.scale.setScalar(r * .6); scene.add(m); addFx(.17, { m, up(dt, q) { m.rotateZ(dt * 13); m.scale.set(r * (.6 + .5 * q), r * (.6 + .5 * q), r * (1 - q)); } }); }
    const flash = (f, a) => {
      const from = V(a.o.x, a.o.y - 1.6, a.o.z), t = other(f), u = V(t.pos.x - from.x, 0, t.pos.z - from.z), l = u.length() || 1, d = flat(a.d); u.divideScalar(l); const lock = t.hp > 0 && l < 14 && u.dot(d) > .93 && Math.abs(t.pos.y - from.y) < 3; if (lock) d.copy(u);
      const to = reach(from, d, lock ? Math.max(0, l - 1.25) : 9.5); to.y = Math.max(from.y, floorAt(to.x, to.z, from.y + .5)); trail(from, to); zip(f, to, .09); if (f.sim) f.busy = Math.max(f.busy, .3); castPose(f.model, COMBOS.volt + 2, a.id & 2 ? 1 : 0, 1.5); if (isMe(f)) ui.kick = 1;
      addFx(.12, { end() { const c = V(to.x + d.x * .9, to.y + 1.15, to.z + d.z * .9), yaw = Math.atan2(d.x, d.z); for (const r of [-.6, .6]) cut(c, yaw, r, 1.5); sfx('volthit', c, { v: 1.1 }); sfx('swingbig', c, { r: 1.25 }); shakeAt(c, .25); light(c, HOT, 70);
        if (V(t.pos.x - to.x, 0, t.pos.z - to.z).length() < 2.7 && Math.abs(t.pos.y - to.y) < 1.7) { hurt(t, 24, f, { k: V(d.x * 5, 4, d.z * 5), slow: .5 }); spark(mid(t), 30, 9); arc(c, mid(t), { t: .3, forks: 4, j: .3 }); } chip(f, c, 16, .9); } });
    };
    const orb = (f, a) => {
      const p = a.o.clone().addScaledVector(a.d, 1), v = a.d.clone().setY(a.d.y * .6).multiplyScalar(13), g = new T.Group(), core = new T.Mesh(ball, hotM), sh = new T.Mesh(ball, plasma({ c: [[.25, .3, 1.2], [2.6, 1.7, .3], [9, 7, 2.4]], sc: 3, amp: .3, speed: 3, cut: .2 })), h = danger(4.2), zs = [0, 1, 2].map(() => { const z = zig(1); scene.add(z); return z; }); core.scale.setScalar(.2); sh.scale.setScalar(.52); g.add(core, sh); scene.add(g); let tk = .35, zt = 0; sfx('sphere', p); light(p, C, 40);
      addFx(3.6, { m: g, up(dt, q, e) {
        v.multiplyScalar(Math.exp(-dt * (v.length() > 3 ? 2.6 : .35))); const n = p.clone().addScaledVector(v, dt); if (solid(n, .35)) v.multiplyScalar(-.3); else p.copy(n); const fl = floorAt(p.x, p.z, p.y); p.y += (Math.max(fl + 1, Math.min(p.y, fl + 1.5)) - p.y) * Math.min(1, dt * 2.5); g.position.copy(p); g.scale.setScalar((1 + .12 * Math.sin(e.e * 31)) * Math.min(1, e.e * 6, (1 - q) * 8)); h.x = p.x; h.z = p.z;
        if ((zt -= dt) < 0) { zt = .045; zs.forEach(z => { const t = rnd(TAU), r = rnd(.8, 2), b = V(p.x + Math.cos(t) * r, p.y, p.z + Math.sin(t) * r); b.y = Math.random() < .6 ? floorAt(b.x, b.z, p.y, 0) + .03 : p.y + rnd(-.8, 1); z.set(p, b, .013, .16); }); light(p, C, 14); if (Math.random() < .5) spark(p, 2, 4, .035); }
        const t = other(f), c = mid(t); if ((tk -= dt) < 0 && t.hp > 0 && c.distanceTo(p) < 4.3) { const w = V().subVectors(c, p), L = w.length(); if (march(p, w.divideScalar(L || 1), L, t).distanceTo(c) < 1) { tk = .42; arc(() => p, () => mid(t), { w: .05, t: .22, forks: 3, j: .12 }); spark(c, 10, 6); sfx('volt', c, { v: .8, r: 1.2 }); hurt(t, 5.2, f, { slow: .35 }); } }
      }, end() { h.off(); zs.forEach(G.free); burst(p, HOT, 36, 10, .06, .5, { k: 8, g: 5 }); ringFx(V(p.x, floorAt(p.x, p.z, p.y, 0), p.z), C, 3, .35, 4); light(p, C, 90); sfx('volthit', p); } });
    };
    const flurry = (f, a) => {
      let n = 0, tm = 0; if (f.sim) { f.busy = .86; f.dash = .1; f.dv = flat(a.d).multiplyScalar(11); }
      addFx(.86, { up(dt, q, e) {
        if (f.hp <= 0) { e.e = e.t; return; } const d = dirOf(f.yaw, f.pitch * .5), t = other(f), c = eye(f).add(V(0, -.35, 0)), to = mid(t).sub(eye(f)), l = to.length(), on = l < 3.5 && to.divideScalar(l).dot(d) > (l < 1.6 ? .3 : .72) && sees(f, t); if (f.sim) { f.heavy = .1; if (on && l > 1.5) { f.vel.x += d.x * 26 * dt; f.vel.z += d.z * 26 * dt; } }
        if ((tm -= dt) < 0 && n < 9) { const last = ++n === 9, s = n % 2, r = V(-d.z, 0, d.x), b = c.clone().addScaledVector(d, rnd(1.8, 2.7)).addScaledVector(r, rnd(-.6, .6)); b.y += rnd(-.5, .5); tm = last ? 1 : n === 8 ? .14 : .082; castPose(f.model, COMBOS.volt + (last ? 2 : s), last ? 0 : s, last ? 1.5 : 2.6); f.model.A.rel = .15;
          arc(hand(f, s ? 1 : 0), on ? mid(t).add(V(rnd(-.3, .3), rnd(-.5, .5), rnd(-.3, .3))) : b, { w: last ? .09 : .045, t: last ? .3 : .13, forks: last ? 5 : 2, j: .12 }); cut(c.clone().addScaledVector(d, 1.5), Math.atan2(d.x, d.z), rnd(-1.2, 1.2), last ? 1.7 : rnd(.8, 1.2)); sfx(last ? 'voltbig' : 'volt', c, { v: last ? 1 : .55, r: last ? 1 : rnd(1.15, 1.4), gap: .03 }); if (isMe(f)) ui.kick = last ? 1.2 : .35; shakeAt(c, last ? .35 : .08); light(b, C, last ? 80 : 18);
          if (on) { spark(mid(t), last ? 30 : 6, last ? 11 : 6); hurt(t, last ? 10 : 3.2, f, last ? { k: V(d.x * 11, 5, d.z * 11) } : { slow: .25, tick: n % 3 }); } else if (last || n % 3 === 0) chip(f, march(eye(f), d, 2.8), last ? 14 : 5, .5); }
      } });
    };
    const blink = (f, a) => { const from = V(a.o.x, a.o.y - 1.6, a.o.z), to = reach(from, a.m, 7.5); to.y = Math.max(from.y, floorAt(to.x, to.z, from.y + .5)); trail(from, to); zip(f, to, .08); };
    const lance = (f, a) => {
      const m = shaft(), t0 = .2; scene.add(m); sfx('sphere', a.o, { r: 1.5, v: .8 }); if (f.sim) f.busy = .3;
      addFx(t0, { m, up(dt, q) { const h = hand(f, 0).add(V(0, .25, 0)); m.position.copy(h); m.lookAt(h.clone().add(a.d)); m.scale.setScalar(.3 + .7 * q); m.jit(); light(h, HOT, 30 * q); }, end() { const p = a.o.clone().addScaledVector(a.d, .9); p.y -= .1; addShot(f, 'lance', p, (a.p.distanceTo(a.o) < 2 ? a.d.clone() : a.p.clone().sub(p).normalize()).multiplyScalar(SPEC.lance.v), a.id); sfx('voltbig', p); halo(p, a.d, C, 2.2); light(p, HOT, 110); shakeAt(p, .35); if (isMe(f)) ui.kick = 1.3; } });
    };
    /** 두 갈래로 꼬인 번개 창 */
    const spikeG = keep(new T.OctahedronGeometry(1, 0)), I = V(), J = V();
    function shaft() { const g = new T.Group(), c = new T.Mesh(spikeG, hotM), z = [zig(3), zig(2, blueM)]; c.scale.set(.09, .09, 1.25); g.add(c, ...z); g.jit = () => z.forEach((q, i) => q.set(I.set(0, 0, 1.3), J.set(rnd(-.2, .2), rnd(-.2, .2), -1.7), .035 - i * .012, .13)); g.jit(); return g; }
    const jag = s => { if ((s.jt = (s.jt || 0) - 1) < 0) { s.jt = 1; s.m.jit(); } };
    /** 용의 머리: 단면을 이어 붙인 해골과 턱, 휘어진 뿔과 갈기. 앞은 +z */
    function skull(skin, horn, eye) {
      const loft = (S, seg = 14) => { const P = [], ix = []; S.forEach(([z, w, t, b, n = 2.6], i) => { for (let j = 0; j < seg; j++) { const a = j / seg * TAU, c = Math.cos(a), q = Math.sin(a), e = 2 / n; P.push(Math.sign(c) * Math.abs(c) ** e * w, (t + b) / 2 + Math.sign(q) * Math.abs(q) ** e * (t - b) / 2, z); if (i) { const k = (j + 1) % seg, A = (i - 1) * seg; ix.push(A + j, A + k, A + seg + j, A + k, A + seg + k, A + seg + j); } } }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(ix); const f = g.toNonIndexed(); f.computeVertexNormals(); return f; };
      const curl = (pts, r) => { const c = new T.CatmullRomCurve3(pts.map(p => V(...p))), n = 14, g = new T.TubeGeometry(c, n, 1, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = Math.floor(i / 7), o = c.getPointAt(k / n), w = r * (1 - k / n) ** .8 + .004; p.setXYZ(i, o.x + (p.getX(i) - o.x) * w, o.y + (p.getY(i) - o.y) * w, o.z + (p.getZ(i) - o.z) * w); } g.computeVertexNormals(); return g; };
      const g = new T.Group(), add = (to, geo, m) => { const o = new T.Mesh(geo, m); to.add(o); return o; }, spike = (to, x, y, z, h, r, rx, rz = 0) => { const o = add(to, new T.ConeGeometry(r, h, 5).translate(0, h / 2, 0), horn); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); };
      add(g, loft([[-1, .34, .34, -.36], [-.62, .56, .56, -.38], [-.2, .62, .66, -.24], [.12, .52, .6, -.14], [.4, .38, .4, -.1], [.8, .3, .28, -.1], [1.2, .29, .27, -.1], [1.46, .28, .34, -.1], [1.66, .2, .24, -.09], [1.76, .06, .08, -.04]]), skin);
      const jaw = new T.Group(); jaw.position.set(0, -.14, -.25); g.add(jaw); g.jaw = jaw; add(jaw, loft([[-.1, .44, .02, -.3], [.4, .36, -.02, -.28], [1, .25, -.02, -.22], [1.5, .22, .02, -.22], [1.78, .1, .02, -.12]]), skin);
      for (const s of [-1, 1]) {
        add(g, curl([[.34 * s, .5, -.4], [.6 * s, .95, -1], [.72 * s, 1.1, -1.8], [.5 * s, 1.55, -2.5]], .15), horn); add(g, curl([[.56 * s, .2, -.4], [.98 * s, .3, -.9], [1.15 * s, .15, -1.5]], .1), horn); add(g, curl([[.5 * s, -.2, -.5], [.8 * s, -.4, -.9], [.85 * s, -.75, -1.3]], .08), horn);
        const brow = add(g, loft([[-.3, .16, .16, -.08], [.1, .15, .16, -.06], [.42, .05, .04, -.04]], 8), skin); brow.position.set(.4 * s, .5, .06); brow.rotation.set(.25, -.25 * s, -.5 * s); const e = add(g, new T.SphereGeometry(.12, 10, 8), eye); e.scale.set(.6, .75, 1.3); e.position.set(.44 * s, .36, .2);
        add(g, curl([[.22 * s, .1, 1.55], [.75 * s, .35, 1.5], [1.2 * s, .1, .7], [1.5 * s, .5, -.4]], .035), eye); for (let i = 0; i < 6; i++) { spike(g, (.24 - (i > 3 ? .06 : 0)) * s, -.06, 1.62 - i * .2, i === 1 ? .3 : .15, .045, Math.PI, 0); if (i < 5) spike(jaw, .19 * s, -.02, 1.6 - i * .22, i ? .13 : .26, .04, 0, 0); }
        for (let i = 0; i < 5; i++) spike(g, (.2 + i * .12) * s, .5 - i * .16, -.85, .9 - i * .06, .1, -1.75, -.25 * i * s);
      } return g;
    }
    /* ── 뇌룡: 어두운 비늘 몸에 번개가 흐른다. 머리가 지나간 길을 몸이 따라간다 ── */
    function wurm() {
      const n = 64, skin = pbr('#1c2236', { rough: .32, metal: .5, em: '#ffb000', ei: .12, rim: '#ffe06a', rk: 2.6 }), veil = energy('#fff2b0', '#ffb01a', { k: 2, speed: -5, sx: 7, sy: 26, cut: .56 }), body = rope(n, 14, [skin, skin]), glow = rope(n, 14, [veil, veil]), horn = pbr('#e9d9a4', { rough: .4, em: '#ffcf3a', ei: .7, rim: '#fff6cf', rk: 1.5 }), head = skull(skin, horn, glowM('#ffd76a', 9)), g = new T.Group(), fin = new T.InstancedMesh(new T.ConeGeometry(.3, 1, 4).translate(0, .5, 0), horn, n), zs = [0, 1, 2, 3].map(i => zig(2, i === 3 ? blueM : hotM)), way = [], pt = Array.from({ length: n + 1 }, () => V()), M = new T.Matrix4(), t = V(), s = V(), w = V(), sc = V(); body.children[1].visible = glow.children[1].visible = false; fin.frustumCulled = false; g.add(body, glow, head, fin, ...zs); scene.add(g); const rad = x => (.55 + .75 * Math.sin(Math.min(1, x * 1.35 + .2) * Math.PI * .86)) * (1 - x * .8); let zt = 0;
      const o = { m: g, way, head, go(p) { if (!way.length) for (let i = 0; i < n * 2 + 2; i++) way.push(p.clone()); const a = way[0], L = a.distanceTo(p), k = Math.ceil(L / .32); for (let i = 1; i <= k; i++) { way.unshift(V().lerpVectors(a, p, i / k)); } way.length = Math.min(way.length, n * 2 + 2); },
        draw(dt) { for (let i = 0; i <= n; i++) pt[i].copy(way[Math.min(way.length - 1, i * 2)]); body.draw(pt, rad); glow.draw(pt, x => rad(x) * 1.12); veil.uniforms.op.value = .75 + .25 * Math.sin(S.t * 40);
          for (let i = 0; i < n; i++) { t.subVectors(pt[i], pt[i + 1]).normalize(); if (!t.lengthSq()) t.set(0, 1, 0); s.crossVectors(UP, t); if (s.lengthSq() < .01) s.set(1, 0, 0); s.normalize(); w.crossVectors(t, s); const r = rad(i / n), h = i % 2 ? r * 1 : r * 1.5; M.makeBasis(s, w, t).scale(sc.set(r * .5, h, r)); M.setPosition(pt[i].x + w.x * r * .8, pt[i].y + w.y * r * .8, pt[i].z + w.z * r * .8); fin.setMatrixAt(i, M); } fin.instanceMatrix.needsUpdate = true;
          head.position.copy(way[0]); head.lookAt(V().copy(way[0]).multiplyScalar(2).sub(way[6])); head.scale.setScalar(1.9); head.jaw.rotation.x = .45 + .2 * Math.sin(S.t * 9);
          if ((zt -= dt) < 0) { zt = .05; zs.forEach(z => { const i = Math.floor(rnd(n - 12)), a = pt[i], b = pt[i + 6 + Math.floor(rnd(6))], q = rnd(1, 1.9), v = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(q); z.set(a.clone().add(v), b.clone().add(v), .06, .16); }); } for (let i = 0; i < 5 * N_(); i++) { const p = pt[Math.floor(rnd(n))]; part(p.x + rnd(-1, 1), p.y + rnd(-1, 1), p.z + rnd(-1, 1), rnd(-3, 3), rnd(-3, 3), rnd(-3, 3), i % 3 ? HOT : BLUE, rnd(.05, .12), rnd(.3, .7), { k: 8, a: .95, g: 4 }); } } }; return o;
    }
    /** 찢어진 하늘: 구름이 소용돌이치는 구멍과 그 안의 빛 */
    function rift(c) { const g = new T.Group(), R = new T.RingGeometry(.1, 1, 64, 8).rotateX(Math.PI / 2), p = R.attributes.position, u = R.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, Math.atan2(p.getZ(i), p.getX(i)) / TAU + .5, Math.hypot(p.getX(i), p.getZ(i))); const a = new T.Mesh(R, energy('#3a3f58', '#10121e', { k: 1, speed: .5, twist: .7, sx: 5, sy: 4, cut: .2, solid: 1 })), b = new T.Mesh(R, energy('#fff3bd', '#ffb21a', { k: 3, speed: 1.4, twist: 1.1, sx: 6, sy: 3, cut: .5 })); a.scale.setScalar(26); b.scale.setScalar(13); b.position.y = -.4; g.add(a, b); g.position.copy(c); scene.add(g); return g; }
    const prop = (f, d) => {
      const c = V(f.pos.x + d.x * 13, 0, f.pos.z + d.z * 13), l = Math.hypot(c.x, c.z); if (l > 12) c.multiplyScalar(12 / l); const W = wurm(), hole = rift(V(c.x, 27, c.z)); W.m.add(hole); let k = 0, st = .1;
      const P = { m: W.m, W, c, hole, path(e) { const an = -1 + e * 2.3, r = 6.5 + Math.sin(e * 2) * 1.2; return V(c.x + Math.cos(an) * r, 26 - 15 * Math.min(1.1, e / 1.25) + Math.sin(e * 5) * .6, c.z + Math.sin(an) * r); }, e: 0,
        put(dt) { P.e += dt; W.go(P.path(P.e)); W.draw(dt); if ((st -= dt) < 0) { st = rnd(.12, .3); const a = rnd(TAU), r = rnd(3, 16), b = V(c.x + Math.cos(a) * r, 0, c.z + Math.sin(a) * r); if (b.distanceTo(f.pos) > 7) arc(V(c.x + rnd(-6, 6), 27, c.z + rnd(-6, 6)), b, { w: .06, t: .22, forks: 4, j: .06, m: Math.random() < .4 ? blueM : hotM }); if (k++ % 2) sfx('strikev', null, { v: .4, r: 1.2, gap: .2 }); } },
        pre(e, dt) { P.put(dt); light(W.way[0], HOT, 60); S.shake = Math.max(S.shake, .13); },
        cam(q, r, ok) { let p; for (const [b, x] of [[4.4, 1.6], [4.4, -1.6], [3, 1.9], [3, -1.9]]) { p = V(f.pos.x - d.x * b + r.x * x, f.pos.y + .45, f.pos.z - d.z * b + r.z * x); if (ok(p, V(f.pos.x, f.pos.y + 1.4, f.pos.z)) && Math.hypot(p.x, p.z) < 22.4) break; } return [p, V(c.x, 19 - q * 4, c.z).lerp(V(f.pos.x, f.pos.y + 2, f.pos.z), .22)]; } }; return P;
    };
    const ult = (f, a) => {
      const d = flat(a.d), P = f.prop || prop(f, d), W = P.W, p = ground(a.p, 34, a.o); P.used = 1; f.prop = null; setMood('volt', 6); if (!W.way.length) P.put(0); const o = W.way[0].clone(), up = V((o.x + p.x) / 2, 33, (o.z + p.z) / 2), T1 = 1.35; let hit = 0, tk = 0; warn(p, 7, T1, C); sfx('charge', p, { r: 1.3, v: .7 });
      addFx(T1 + 1.5, { m: P.m, up(dt, q, e) {
        const u = e.e / T1; if (u < 1) { const k = u ** 1.6, i = 1 - k; W.go(V(o.x * i * i + up.x * 2 * i * k + p.x * k * k, o.y * i * i + up.y * 2 * i * k + (p.y + .4) * k * k, o.z * i * i + up.z * 2 * i * k + p.z * k * k)); light(V(p.x, 2, p.z), HOT, 50 * u); S.shake = Math.max(S.shake, .08 + .2 * u); if (Math.random() < .2 + u * .3) { const t = rnd(TAU), r = 7 * (1 - u * .6); arc(V(p.x, 24, p.z), V(p.x + Math.cos(t) * r, p.y, p.z + Math.sin(t) * r), { w: .04, t: .16, forks: 2, j: .05 }); } }
        else { if (!hit) { hit = 1; boom(f, p); } W.go(V(p.x + Math.sin(e.e * 30) * .3, p.y - (e.e - T1) * 34, p.z + Math.cos(e.e * 30) * .3)); if ((tk -= dt) < 0) { tk = .2; const t = other(f); if (e.e < T1 + 1 && Math.hypot(t.pos.x - p.x, t.pos.z - p.z) < 3.4) hurt(t, 4, f, { u: 1, tick: 1 }); for (let i = 0; i < 4; i++) { const an = rnd(TAU), r = rnd(3, 9); arc(V(p.x, p.y + rnd(1, 5), p.z), V(p.x + Math.cos(an) * r, p.y, p.z + Math.sin(an) * r), { w: .07, t: .2, forks: 3, j: .12 }); } shakeAt(p, .4); } }
        W.draw(dt); W.head.visible = !hit; P.hole.scale.setScalar(Math.max(.01, 1 - Math.max(0, e.e - T1) / 1.4));
      } });
    };
    function boom(f, p) {
      blast(f, V(p.x, p.y + .8, p.z), 7.6, 54, { kn: 13, up: 8, slow: 1.5, u: 1 }); const q = V(p.x, p.y + .5, p.z); white('#ffe9a0', .5); sfx('boom_volt'); duck(.25, 1.6); shakeAt(p, 1.7); light(V(p.x, 3, p.z), HOT, 1000); for (let i = 0; i < 3; i++) arc(V(p.x + rnd(-3, 3), 30, p.z + rnd(-3, 3)), p, { w: .26, t: .7, forks: 6, j: .035 });
      for (let i = 0; i < 9; i++) { const t = i / 9 * TAU + rnd(.4), r = rnd(9, 16), e = V(p.x + Math.cos(t) * r, .15, p.z + Math.sin(t) * r); arc(V(p.x, p.y + 1, p.z), e, { w: .1, t: .55, forks: 5, j: .07, m: i % 3 ? hotM : blueM }); }
      burst(q, HOT, 130 * N_(), 22, .1, 1.1, { k: 9, g: 13, up: 1 }); burst(q, '#6b6458', 46, 18, .4, 1.7, { g: 16, k: .6, smoke: 1, a: 1, up: 1 }); smoke(q, 28, 6, '#4b4a55', 3); ringFx(p, HOT, 25, .8, 7); ringFx(p, C, 14, .6, 6); stain(p, '#08080e', 7.5, .95, 14);
      const c = new T.Mesh(tube, energy('#fffbe0', '#ffc21a', { k: 4, speed: -9, twist: .3, sx: 8, sy: 2, cut: .22 })); c.position.set(p.x, p.y + 15, p.z); scene.add(c); addFx(.9, { m: c, up(dt, k) { c.scale.set(3.4 * (1 - k * .6), 32, 3.4 * (1 - k * .6)); c.material.uniforms.op.value = (1 - k) ** 1.2; } });
      const g = new T.Mesh(new T.CircleGeometry(9, 48).rotateX(-Math.PI / 2), cracks('#ffd23a', 8)); g.position.set(p.x, p.y + .05, p.z); scene.add(g); let zt = 0; addFx(5, { m: g, up(dt, k) { g.material.uniforms.op.value = (1 - k) ** 1.3; if ((zt -= dt) < 0) { zt = .09 + k * .4; const t = rnd(TAU), u = t + rnd(.4, 1.2), r = rnd(2, 8); arc(V(p.x + Math.cos(t) * r, p.y + .1, p.z + Math.sin(t) * r), V(p.x + Math.cos(u) * r, p.y + .1, p.z + Math.sin(u) * r), { w: .03, t: .14, forks: 2, j: .2 }); } } });
      covering(f, w => Math.hypot(w.x - p.x, w.z - p.z) < 8, 40);
    }
    return {
      cast: [flash, orb, flurry, blink, ult, lance], prop, arc, zig, sky,
      shot: {
        volt: { mesh: (id, n) => { const g = shaft(); g.scale.setScalar(n === 2 ? .62 : .72); return g; }, step: s => { jag(s); if (Math.random() < .6) part(s.p.x, s.p.y, s.p.z, rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), HOT, rnd(.03, .07), .25, { k: 7, a: .9 }); },
          end(s, hit, p) { for (let i = 0; i < (s.big ? 6 : 3); i++) arc(p, V(p.x + rnd(-1, 1), p.y + rnd(-1, 1), p.z + rnd(-1, 1)).addScaledVector(s.v, -.004), { w: .022, t: .18, forks: 1, j: .2 }); burst(p, HOT, s.big ? 26 : 12, 8, .05, .4, { k: 8, g: 7 }); light(p, C, s.big ? 90 : 45); sfx('volthit', p, s.big ? { v: 1.2, r: .85 } : {}); if (hit === 1) stain(p, '#0a0a10', .5, .6, 5); } },
        lance: { mesh: () => { const g = shaft(); g.scale.setScalar(1.5); return g; }, step: s => { jag(s); light(s.p, HOT, 40); for (let i = 0; i < 3; i++) part(s.p.x, s.p.y, s.p.z, rnd(-2, 2), rnd(-2, 2), rnd(-2, 2), i ? HOT : BLUE, rnd(.04, .1), .4, { k: 7, a: .9 }); },
          end(s, hit, p) { burst(p, HOT, 40, 12, .07, .6, { k: 8, g: 7 }); light(p, HOT, 150); shakeAt(p, .4); sfx('volthit', p, { v: 1.3, r: .7 }); const g = V(p.x, floorAt(p.x, p.z, p.y, 0), p.z), l = Math.hypot(g.x, g.z); if (l > RAD) g.multiplyScalar(RAD / l); warn(g, 2.6, .42, C); addFx(.42, { end() { sky(g, 1.5); blast(s.f, V(g.x, g.y + .7, g.z), 2.7, 13, { kn: 3, up: 6 }); } }); } }
      },
      surge(f, e) { const g = f.pos; for (let i = 0; i < 5; i++) { const a = rnd(TAU), r = rnd(.4, 1.4); part(g.x + Math.cos(a) * r, g.y + rnd(1.5), g.z + Math.sin(a) * r, 0, rnd(4, 9), 0, i % 3 ? HOT : BLUE, rnd(.04, .09), rnd(.3, .6), { k: 8, a: .95 }); } if (Math.random() < .55) { const a = rnd(TAU), r = rnd(1.2, 3); arc(hand(f, Math.random() < .5 ? 0 : 1), V(g.x + Math.cos(a) * r, g.y, g.z + Math.sin(a) * r), { w: .03, t: .14, forks: 2, j: .12 }); } if (Math.random() < .12) sky(V(g.x + rnd(-6, 6), 0, g.z + rnd(-6, 6)), .8); },
      show(f, h, g, end) { if (end) arc(V(h.x, h.y + 9, h.z), h, { w: .06, t: .3, forks: 4 }); for (let i = 0; i < 4; i++) { const a = rnd(TAU), r = rnd(.6, 1.6); arc(h, V(g.x + Math.cos(a) * r, g.y, g.z + Math.sin(a) * r), { w: .022, t: .25, forks: 2, j: .14 }); } spark(h, 16, 5); sfx(end ? 'voltbig' : 'volt', f.pos, { v: .7 }); },
      aura(h, n) { if (Math.random() < .16 * n) arc(h.clone(), V(h.x + rnd(-.22, .22), h.y + rnd(-.22, .22), h.z + rnd(-.22, .22)), { w: .006, t: .09, forks: 1, j: .25 }); if (Math.random() < .4) part(h.x, h.y, h.z, rnd(-.8, .8), rnd(-.4, 1), rnd(-.8, .8), HOT, rnd(.015, .035), .25, { k: 8, a: .9 }); },
      think({ f, A, D, B, ok, r, r2, dist, off, threat }) { B[1] = ok && r2 && dist < 13 && dist > 3; B[2] = ok && r2 && dist < 13; B[3] = r && dist < 3.2 && Math.abs(off) < .4 && A.see; B[4] = r && (threat || (f.cd[3] > 1 && dist < 4)); B[5] = ok; B[6] = ok && r2 && dist < 26; }
    };
  }
};
