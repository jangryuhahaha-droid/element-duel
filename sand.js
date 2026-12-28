// 모래: 끌어당기고, 갉고, 파묻는다. 땅(돌)과 달리 모두 흐르는 알갱이다. 수치는 맨 위, 마법은 make 안에 있다
import { curl, join, dome } from './shape.js';
import { NOISE, time } from './gfx.js';
const C = '#e8bd74', GRAIN = '#cfa264', PALE = '#ecd09a', DUST = '#b08d5e';
export default {
  el: { n: 'Sand', c: '#e6bd78', hp: 405, spd: 6.8, beats: '', about: 'Drags you in, grinds you down, buries you. The ground itself is the weapon.', sk: [
    ['Sand Blades', 'Two spinning sand blades, then a heavy sand drill', 2.4],
    ['Quicksand', 'The ground drags the enemy to its center and holds them', 7],
    ['Dust Devil', 'A roaming twister that chases, grinds and slows', 7],
    ['Dune Wave', 'A wave of sand rolls ahead and carries the enemy away', 5],
    ['Sandslip', 'Crumble into sand and reappear ahead', 4],
    ['Maw of the Dunes', 'The arena turns to sand. Something under it is hungry', 0],
    ['Burial', 'Two dunes rise around your target and slam shut', 8]] },
  act: [0, 1, 2, 4, 5, 6, 2], cine: .9, mood: [.86, .7, .48], want: 11,
  spec: { sand: { v: 60, d: 13, r: .44, mag: .55, big: 1.8, push: 5 } },
  combo: { g: .48, w: [.13, .13, .23] },
  make(G) {
    const { T, V, S, Q, rnd, clamp, TAU, RAD, scene, energy, pbr, part, addFx, light, keep, tailG, ringFx, smoke, stain, warn, danger, ground, inside, chip, covering, white, shakeAt, setMood, floorAt, flat, other, hurt, knock, zip, reach, N_, sfx, duck, ui, isMe } = G;
    const ease = k => 1 - (1 - clamp(k, 0, 1)) ** 3, S01 = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
    /** 모래 재질: 결이 흐르고, cut 을 올리면 알갱이로 흩어진다. pit 은 소용돌이치며 빨려드는 바닥 */
    const sandM = (o = {}) => {
      const U = { time, cut: { value: 0 }, fl: { value: o.flow ?? 1.5 } }, m = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0, side: T.DoubleSide, envMapIntensity: .8 }); m.uniforms = U; m.customProgramCacheKey = () => 'sand' + (o.pit ? 1 : 0);
      m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 lp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nlp=position;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE + 'uniform float time,cut,fl;varying vec3 lp;float gr;').replace('#include <color_fragment>', o.pit
          ? `float r=length(lp.xz),a=atan(lp.z,lp.x);float sw=sin(a*3.+log(r+.06)*7.+time*4.+vn(lp*5.)*1.6);gr=h31(floor(lp*90.));if(r>.86+.14*vn(vec3(a*3.,1.,2.))-cut)discard;diffuseColor.rgb=mix(vec3(.05,.028,.012),mix(vec3(.4,.255,.115),vec3(.72,.52,.27),.5+.5*sw),smoothstep(.02,.62,r))*(.86+.28*gr);`
          : `vec3 q=lp*vec3(2.6,1.1,2.6)+vec3(0.,-time*fl,0.);float n=fbm(q);gr=h31(floor(lp*70.+vec3(0.,-time*fl*9.,0.)));if(vn(lp*5.+vec3(0.,-time*fl,0.))*.8+gr*.2<cut)discard;diffuseColor.rgb=mix(vec3(.36,.22,.1),vec3(.8,.58,.31),smoothstep(.25,.7,n))*(.84+.32*gr);`)
          .replace('#include <normal_fragment_maps>', o.pit ? `normal=normalize(normal+(viewMatrix*vec4(cos(a)*sw,0.,sin(a)*sw,0.)).xyz*.35);` : `{vec3 e=lp*vec3(5.,1.8,5.)+vec3(0.,-time*fl,0.);normal=normalize(normal+(vec3(vn(e),vn(e+7.3),vn(e+13.7))-.5)*1.1);}`); };
      return m;
    };
    const softM = keep(sandM()), tailM = keep(energy('#ecd09a', '#8a6232', { k: 1, speed: 7, sx: 7, sy: 3, cut: .38, solid: 1 }));
    const mid = f => V(f.pos.x, f.pos.y + 1, f.pos.z), feet = o => V(o.x, floorAt(o.x, o.z, o.y - 1.1), o.z);
    const dust = (p, n, s = 1, v = 1.4) => { for (let i = 0; i < n; i++) part(p.x + rnd(-.4, .4) * s, p.y + rnd(0, .5) * s, p.z + rnd(-.4, .4) * s, rnd(-v, v) * s, rnd(.2, v) * s, rnd(-v, v) * s, i % 3 ? DUST : GRAIN, .75 * s * rnd(.6, 1.2), rnd(.7, 1.5), { k: .85, a: .38, smoke: 1, grow: 1.1, d: 2 }); };
    /** 뿌려지는 모래알 */
    const grains = (p, n, v = 5, up = 1, s = .05, sp = .2) => { n = Math.round(n * N_()); for (let i = 0; i < n; i++) { const a = rnd(TAU), q = v * rnd(.2, 1); part(p.x + rnd(-sp, sp), p.y + rnd(-sp, sp), p.z + rnd(-sp, sp), Math.cos(a) * q, rnd(.1, 1) * v * up, Math.sin(a) * q, i % 3 ? GRAIN : PALE, s * rnd(.5, 1.5), rnd(.5, 1), { k: 1, a: 1, g: 12, d: .8 }); } };
    /** 말려 넘어가는 모래 언덕. 앞은 +z, 폭 1, 높이 1 */
    const duneG = (() => { const c = new T.CatmullRomCurve3([[-1.35, -.05], [-.75, .22], [-.2, .62], [.18, .93], [.44, .98], [.5, .8], [.32, .58], [.24, .3], [.42, -.05]].map(([z, y]) => V(0, y, z))), W = 30, H = 18, g = new T.PlaneGeometry(1, 1, W, H), p = g.attributes.position; for (let j = 0; j <= H; j++) { const q = c.getPointAt(j / H); for (let i = 0; i <= W; i++) { const u = i / W * 2 - 1, k = (1 - Math.abs(u) ** 2.6) * (1 + .13 * Math.sin(u * 7 + 1) + .06 * Math.sin(u * 17)); p.setXYZ(j * (W + 1) + i, u * .5, q.y > 0 ? q.y * k : q.y, q.z * (.45 + .55 * k) + .12 * Math.sin(u * 5)); } } g.computeVertexNormals(); return keep(g); })();
    const dune = () => { const m = new T.Mesh(duneG, sandM({ flow: 2.4 })); m.castShadow = m.receiveShadow = true; return m; };
    const heapG = keep((() => { const g = new T.CylinderGeometry(.2, 1, 1, 26, 7, true).translate(0, .5, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), r = (.34 + .66 * (1 - y) ** 2.1) * (1 + .09 * Math.sin(a * 5 + y * 5)); p.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r); } g.computeVertexNormals(); return g; })());
    /* 허리까지 차오른 모래 */
    function bind(f) { if (f.bindFx) return; const m = new T.Mesh(heapG, sandM({ flow: -1.6 })); m.castShadow = true; scene.add(m); f.bindFx = 1; sfx('sink', f.pos, { r: 1.3, v: .7 }); addFx(9, { m, always: 1, up(dt, q, e) { if (!(f.root > 0) || f.hp <= 0) { e.e = e.t; return; } m.visible = !(f.hide > 0); const k = ease(e.e * 5); m.position.set(f.pos.x, f.pos.y - .04, f.pos.z); m.scale.set(1.25 * k + .01, 1.12 * k + .01, 1.25 * k + .01); m.rotation.y += dt * 1.5; if (m.visible && Math.random() < .5) grains(V(f.pos.x, f.pos.y + .6, f.pos.z), 3, 2, .6, .035, .5); }, end() { f.bindFx = 0; if (!(f.hide > 0)) { grains(mid(f), 30, 5); dust(f.pos, 5); } } }); }

    /* ── Q: 유사 ── */
    const pitG = keep((() => { const g = new T.CircleGeometry(1, 56, 0, TAU), n = 56, R = [0, .12, .3, .5, .68, .8, .9, 1], h = [.02, .025, .04, .075, .12, .15, .1, 0]; g.dispose(); const P = [], ix = []; R.forEach((r, i) => { for (let j = 0; j < n; j++) { const a = j / n * TAU; P.push(Math.cos(a) * r, h[i] * (1 + .25 * Math.sin(a * 7 + i)), Math.sin(a) * r); if (i) { const k = (j + 1) % n, b = (i - 1) * n; ix.push(b + j, b + k, b + n + j, b + k, b + n + k, b + n + j); } } }); const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setIndex(ix); q.computeVertexNormals(); return q; })());
    const quick = (f, a) => {
      const p = ground(a.p, 19, a.o), R = 3.3, T0 = .4, L = 3, m = new T.Mesh(pitG, sandM({ pit: 1 })); m.receiveShadow = true; m.position.set(p.x, p.y + .02, p.z); m.scale.setScalar(.01); scene.add(m); warn(p, R, T0, C); sfx('sink', p, { v: 1.2 }); dust(p, 7, 1.4); let tk = 0, caught = 0;
      addFx(L, { m, up(dt, q, e) {
        const k = ease(e.e / T0), o = clamp((e.t - e.e) / .4, 0, 1); m.scale.set(R * 1.1 * k + .01, R * .8 * k * o + .001, R * 1.1 * k + .01); m.material.uniforms.cut.value = (1 - o) * .9;
        for (let i = 0; i < 3 * N_() + 1; i++) { const an = rnd(TAU), r = R * rnd(.5, 1), x = Math.cos(an) * r, z = Math.sin(an) * r; part(p.x + x, p.y + .25, p.z + z, -x * 1.7 - z * 1.2, rnd(0, .8), -z * 1.7 + x * 1.2, i % 2 ? GRAIN : PALE, rnd(.03, .07), .5, { k: 1, a: 1, g: 1.5 }); }
        if (e.e < T0 || o < .9) return; const t = other(f), dx = t.pos.x - p.x, dz = t.pos.z - p.z, l = Math.hypot(dx, dz) || 1; if (l > R + .2 || t.pos.y > p.y + .9) return;
        if (t.sim && S.ph === 'play' && t.dash <= 0 && l > .3) { t.vel.x -= dx / l * 30 * dt; t.vel.z -= dz / l * 30 * dt; } if ((tk -= dt) < 0) { tk = .3; hurt(t, 2.7, f, { slow: .5, tick: 1 }); grains(V(t.pos.x, t.pos.y + .2, t.pos.z), 8, 3); }
        if (!caught && l < 1.1) { caught = 1; hurt(t, 7, f, { trap: 1.15 }); sfx('sandhit', t.pos, { r: .75, v: 1.1 }); grains(t.pos, 40, 6); }
      }, end() { dust(p, 5, 1.6); } });
    };
    /* ── E: 상대를 쫓아 떠도는 회오리 ── */
    const twG = (r0, r1, h) => { const g = new T.CylinderGeometry(1, 1, 1, 30, 20, true).translate(0, .5, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), r = r0 + (r1 - r0) * y ** 1.5 + .06 * Math.sin(y * 13); p.setXYZ(i, Math.cos(a) * r + .16 * Math.sin(y * 5), y * h, Math.sin(a) * r + .16 * Math.cos(y * 4)); } g.computeVertexNormals(); return keep(g); }, TW = [twG(.24, 1.05, 3.9), twG(.42, 1.45, 4.3)];
    const devil = (f, a) => {
      const d = flat(a.d), p = feet(a.o).addScaledVector(d, 1.8), v = d.clone().multiplyScalar(9), g = new T.Group(), M = TW.map((q, i) => { const m = new T.Mesh(q, energy(i ? '#f0d49c' : '#c4955a', i ? '#8a6234' : '#4a3018', { k: 1, speed: 1.6, twist: 1.5 + i * .5, sx: 7, sy: 5, cut: i ? .36 : .06, solid: 1 })); m.renderOrder = 3 + i; g.add(m); return m; }), h = danger(2.3); scene.add(g); sfx('devil', p); let tk = 0, sd = 1.4;
      addFx(4.2, { m: g, up(dt, q, e) {
        const t = other(f), w = V(t.pos.x - p.x, 0, t.pos.z - p.z), l = w.length() || 1, k = ease(e.e * 3), o = clamp((e.t - e.e) / .5, 0, 1); v.lerp(w.multiplyScalar(Math.min(l * 3, 7.6) / l), Math.min(1, dt * 1.9)); p.addScaledVector(v, dt); const R = Math.hypot(p.x, p.z); if (R > RAD) { p.x *= RAD / R; p.z *= RAD / R; } p.y += (floorAt(p.x, p.z, p.y + .6, 0) - p.y) * Math.min(1, dt * 10); h.x = p.x; h.z = p.z;
        g.position.copy(p); g.rotation.set(clamp(v.z * .02, -.2, .2), 0, clamp(-v.x * .02, -.2, .2)); g.scale.set(k * (.6 + .4 * o), k * o + .01, k * (.6 + .4 * o)); M.forEach((m, i) => { m.rotation.y -= dt * (9 - i * 3); m.material.uniforms.op.value = (i ? .62 : .95) * o; });
        for (let i = 0; i < 6 * N_(); i++) { const an = rnd(TAU), y = rnd(.05, 3.4), r = .4 + y * .3; part(p.x + Math.cos(an) * r, p.y + y, p.z + Math.sin(an) * r, -Math.sin(an) * 7 + v.x, rnd(.5, 3), Math.cos(an) * 7 + v.z, i % 3 ? GRAIN : PALE, rnd(.03, .07), .4, { k: 1, a: 1 }); } dust(p, Math.random() < .5 ? 1 : 0, 1.1); if ((sd -= dt) < 0 && e.t - e.e > 1) { sd = 1.4; sfx('devil', p, { v: .8 }); }
        if ((tk -= dt) < 0 && o > .7 && t.hp > 0 && Math.hypot(t.pos.x - p.x, t.pos.z - p.z) < 1.65 && t.pos.y < p.y + 3.4) { tk = .28; hurt(t, 4.1, f, { slow: .5, tick: 1, k: V(-(t.pos.z - p.z) * 1.5, 1.1, (t.pos.x - p.x) * 1.5) }); grains(mid(t), 14, 6); sfx('sandhit', t.pos, { v: .5, r: 1.4, gap: .15 }); chip(f, V(p.x, p.y + 1, p.z), 5, 1.2); }
      }, end() { h.off(); dust(p, 9, 1.8); grains(V(p.x, p.y + 1, p.z), 40, 6); } });
    };
    /* ── F: 앞으로 굴러가는 모래 파도 ── */
    const surf = (f, a) => {
      const d = flat(a.d), o = feet(a.o).addScaledVector(d, .8), r = V(-d.z, 0, d.x), m = dune(), h = danger(3.4), W = 7.4, L = 11.5; m.rotation.y = Math.atan2(d.x, d.z); scene.add(m); sfx('sandbig', o, { v: 1.1 }); if (isMe(f)) ui.kick = 1; let hit = 0; const done = new Set(), p = o.clone();
      addFx(1.05, { m, up(dt, q, e) {
        const s = L * (1 - (1 - q) ** 1.5), up = ease(e.e / .18) * (1 - S01(.72, 1, q)); p.copy(o).addScaledVector(d, s); p.y += (floorAt(p.x, p.z, o.y + .5, 0) - p.y) * .3; m.position.copy(p); m.scale.set(W * (.7 + .3 * ease(q * 3)), 2.9 * up + .01, 2.7 * (.6 + .4 * up)); m.material.uniforms.cut.value = Math.max(0, q - .75) * 2.6; h.x = p.x + d.x * 2; h.z = p.z + d.z * 2;
        for (let i = 0; i < 9 * N_(); i++) { const x = rnd(-.48, .48) * W, y = 2.6 * up * (1 - Math.abs(x / W * 2) ** 2.6); part(p.x + r.x * x + d.x, p.y + y, p.z + r.z * x + d.z, d.x * rnd(5, 12), rnd(0, 3), d.z * rnd(5, 12), i % 3 ? GRAIN : i % 2 ? PALE : DUST, i % 3 ? rnd(.03, .08) : rnd(.5, 1), rnd(.4, .8), i % 3 ? { k: 1, a: 1, g: 9 } : { k: .85, a: .35, smoke: 1, grow: 1, d: 2 }); }
        const on = c => { const x = c.x - p.x, z = c.z - p.z; return Math.abs(x * r.x + z * r.z) < W * .5 + .2 && Math.abs(x * d.x + z * d.z - .5) < 1.7; }, t = other(f); if (q < .85) { if (!hit && on(t.pos) && t.pos.y < p.y + 2.1) { hit = 1; hurt(t, 25, f, { k: V(d.x * 15, 4, d.z * 15), slow: .6 }); sfx('sandhit', t.pos, { v: 1.3, r: .75 }); grains(mid(t), 50, 9); dust(mid(t), 6, 1.3); shakeAt(t.pos, .4); } covering(f, on, 20, done); }
      }, end() { h.off(); dust(p, 6, 2); } });
    };
    /* ── Shift: 모래로 무너져 내려 미끄러진다 ── */
    const slip = (f, a) => {
      const from = V(a.o.x, a.o.y - 1.6, a.o.z), to = reach(from, a.m, 8); to.y = Math.max(from.y, floorAt(to.x, to.z, from.y + .5)); zip(f, to, .22); sfx('sand', from, { v: 1.2, r: .8 }); const y = floorAt(from.x, from.z, from.y + .2, 0);
      const burstAt = (p, up) => { for (let i = 0; i < 90 * N_(); i++) { const an = rnd(TAU), r = rnd(.05, .4), h = rnd(0, 1.8); part(p.x + Math.cos(an) * r, p.y + (up ? 0 : h), p.z + Math.sin(an) * r, Math.cos(an) * rnd(0, 1.4) + a.m.x * 2, up ? rnd(2, 6) : rnd(-1, .6), Math.sin(an) * rnd(0, 1.4) + a.m.z * 2, i % 3 ? GRAIN : PALE, rnd(.03, .08), rnd(.5, .9), { k: 1, a: 1, g: 9 }); } dust(p, 6); }; burstAt(V(from.x, y, from.z), 0);
      const m = new T.Mesh(heapG, sandM({ flow: 3 })); m.position.set(from.x, y, from.z); scene.add(m); addFx(.9, { m, up(dt, q) { m.scale.set(.55 + q * .9, 1.5 * (1 - q) ** 1.6 + .01, .55 + q * .9); m.material.uniforms.cut.value = q * .75; } });
      let n = 0; addFx(.24, { up(dt, q) { const p = V(from.x + (to.x - from.x) * q, 0, from.z + (to.z - from.z) * q); p.y = floorAt(p.x, p.z, from.y + .6, 0) + .15; grains(p, 14, 3.5, 1, .05, .5); dust(p, 1); if (n++ % 2 === 0) stain(p, '#b98f56', .9, .5, 2.2); }, end() { burstAt(V(to.x, floorAt(to.x, to.z, to.y + .4, 0), to.z), 1); } });
    };
    /* ── X: 두 언덕이 솟아 맞부딪치며 파묻는다 ── */
    const bury = (f, a) => {
      const p = ground(a.p, 19, a.o), d = flat(a.d), T0 = .62, g = new T.Group(), A = [-1, 1].map(s => { const m = dune(); m.rotation.y = s > 0 ? Math.PI : 0; m.userData.s = s; g.add(m); return m; }), top = new T.Mesh(heapG, sandM({ flow: 2 })); top.castShadow = true; top.visible = false; g.add(top); g.position.copy(p); g.rotation.y = Math.atan2(-d.z, d.x); scene.add(g); warn(p, 2.9, T0, C); sfx('sink', p, { r: 1.2 }); let done = 0;
      addFx(1.9, { m: g, up(dt, q, e) {
        const x = e.e, up = ease(x / .34), c = clamp((x - .4) / (T0 - .4), 0, 1) ** 2, o = clamp((x - 1.1) / .75, 0, 1); for (const m of A) { m.position.z = m.userData.s * (3.6 - 2.9 * c); m.scale.set(6 * (1 - o * .1), 3.7 * up * (1 - o) + .01, 2.6); m.material.uniforms.cut.value = o * .8; m.visible = !done || x < T0 + .1; }
        if (x < T0) { for (let i = 0; i < 5; i++) { const s = i % 2 ? 1 : -1; dust(V(p.x - d.x * s * 2.6 + rnd(-1, 1), p.y + rnd(0, 2), p.z - d.z * s * 2.6 + rnd(-1, 1)), 1, .9); } return; }
        if (!done) { done = 1; const t = other(f), b = V(p.x, p.y + 1.2, p.z); top.visible = true; if (Math.hypot(t.pos.x - p.x, t.pos.z - p.z) < 3 && t.pos.y < p.y + 2.8) hurt(t, 35, f, { k: V(0, 6, 0), slow: 1.4 }); sfx('sandbig', p, { v: 1.3, r: .75 }); sfx('sandhit', p, { r: .6, v: 1.2 }); grains(b, 130, 11, 1.1, .08, 1); dust(b, 16, 2.6); ringFx(p, C, 6, .4, 2.5); shakeAt(p, .7); light(b, C, 12); chip(f, b, 30, 2.4); stain(p, '#a87e48', 3, .6, 6); }
        const k = ease((x - T0) / .1); top.scale.set(2.3 * k * (1 + o * .3), 3 * k * (1 - o) + .01, 2.3 * k * (1 + o * .3)); top.material.uniforms.cut.value = o * .55;
      } });
    };

    /* ── R 첫째: 경기장이 모래로 변한다. 시전자 발밑에서 물결이 밀려 나간다 ── */
    const desert = o => {
      const NT = 9, U = { time, R: { value: 0 }, A: { value: 1 }, O: { value: new T.Vector2(o.x, o.z) }, K: { value: Array.from({ length: NT }, () => V()) }, Cc: { value: new T.Vector4(0, 0, 3.4, 0) }, Cd: { value: new T.Vector4(0, 0, 3.2, 0) } }, n = Q.level ? 190 : 120, m = new T.Mesh(new T.PlaneGeometry(92, 92, n, n).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1, envMapIntensity: .75 }));
      const HT = `uniform float R,A,time;uniform vec2 O;uniform vec3 K[${NT}];uniform vec4 Cc,Cd;varying vec3 wp;
float crat(float h,vec2 p,vec4 c){float r=length(p-c.xy);h+=c.w*2.1*exp(-pow((r-c.z-.9)/1.7,2.))*(.75+.5*vn(vec3(p*.6,7.)));return mix(h,min(h,.06),smoothstep(c.z,c.z-1.,r)*min(1.,c.w));}
float H(vec2 p){float d=length(p-O),rc=length(p),on=smoothstep(R,R-3.,d);float h=.1+.07*sin(p.x*.55+sin(p.y*.31)*1.7)+.1*vn(vec3(p*.3,1.));h+=smoothstep(20.,33.,rc)*(1.4+4.2*vn(vec3(p*.085,4.)));h*=on;h+=1.15*exp(-pow((d-R+1.6)/1.15,2.))*(.7+.6*vn(vec3(p*.5,time)));
float b=0.;for(int i=0;i<${NT};i++){vec2 q=p-K[i].xy;b=max(b,K[i].z*exp(-dot(q,q)/(3.+K[i].z*3.2)));}h+=b*(.85+.3*vn(vec3(p*1.4,time*2.)));h=crat(h,p,Cc);h=crat(h,p,Cd);return h*A-.25*(1.-A)-.02;}
`;
      m.material.customProgramCacheKey = () => 'desert' + NT; m.material.onBeforeCompile = s => { Object.assign(s.uniforms, U);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + NOISE + HT).replace('#include <beginnormal_vertex>', 'vec2 P0=position.xz;float h0=H(P0),hx=H(P0+vec2(.3,0.)),hz=H(P0+vec2(0.,.3));vec3 objectNormal=normalize(vec3(h0-hx,.3,h0-hz));').replace('#include <begin_vertex>', 'vec3 transformed=vec3(position.x,h0,position.z);wp=transformed;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE + 'uniform float R,A,time;uniform vec2 O;varying vec3 wp;').replace('#include <color_fragment>', `
float d=length(wp.xz-O);if(d>R-.5+1.6*vn(vec3(wp.xz*1.6,3.)))discard;
float w=vn(vec3(wp.xz*.35,2.)),ph=dot(wp.xz,vec2(.92,.39))*6.5+vn(vec3(wp.xz*.55,5.))*9.,rp=sin(ph),fd=smoothstep(34.,8.,length(cameraPosition-wp));float g=h21(floor(wp.xz*55.));
diffuseColor.rgb=mix(vec3(.52,.335,.155),vec3(.82,.6,.33),.35+.4*w+.25*rp*fd)*(1.-.16*fd+.32*fd*g);if(vn(vec3(wp.xz*2.2,9.))+ .25*g<(1.-A)*1.25)discard;`)
          .replace('#include <normal_fragment_maps>', 'normal=normalize(normal-(viewMatrix*vec4(.92,0.,.39,0.)).xyz*cos(ph)*.3*fd);'); };
      m.receiveShadow = true; m.frustumCulled = false; m.U = U; return m;
    };
    /* ── R 둘째: 모래벌레. 몸통만 한 둥근 입 안에 가는 바늘 이빨이 가운데로 빽빽하게 뻗고, 가죽은 마른 진흙처럼 갈라져 있다 ── */
    let WG; const wormParts = () => {
      if (WG) return WG; const N = Q.level ? 132 : 84, M = Q.level ? 18 : 11; let sd = 5; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647, h2 = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
      /** 갈라진 껍질: 조각의 높이와 틈까지의 거리. u 는 한 바퀴(0~1)에 nu 칸 */
      const crack = (u, v, nu, s) => { const x = u * nu, X = Math.floor(x), Y = Math.floor(v); let a = 9, b = 9, id = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const cx = ((X + i) % nu + nu) % nu, cy = Y + j, q = (X + i + .15 + .7 * h2(cx + s, cy) - x) ** 2 + (cy + .15 + .7 * h2(cy + 9, cx + s) - v) ** 2; if (q < a) { b = a; a = q; id = h2(cx * 3.1 + s, cy * 1.7); } else if (q < b) b = q; } return [Math.sqrt(b) - Math.sqrt(a), id]; };
      const skin = (S, s, lip) => { const P = [], C3 = [], ix = []; S.forEach(([z, r, fold], i) => { for (let j = 0; j <= N; j++) { const u = (j % N) / N, a = u * TAU, [e, id] = crack(u, z * 3.1 + 40, 22, s), [e2, id2] = crack(u, z * 6 + 90, 42, s + 3), g = Math.min(1, e * 2.5), g2 = Math.min(1, e2 * 2.6), big = .035 * Math.sin(a * 3 + s) + .022 * Math.sin(a * 7 + z * 4 + s), k = lip ? 1 : .8, q = r * (1 + big) + k * ((.075 * g + .06 * (id - .5) * g) + (.018 * g2 + .014 * id2)) * fold; P.push(Math.cos(a) * q, Math.sin(a) * q, z + (lip ? (.1 * (id - .5) * g + .05 * Math.sin(a * 3 + 1)) * lip(z, r) : .03 * Math.sin(a * 5 + s))); const t = (.1 + .56 * g + .3 * g2) * (.74 + .4 * id); C3.push(t, t * .95, t * .88); if (i && j) { const w = N + 1, A = i * w + j; ix.push(A, A - w - 1, A - 1, A, A - w, A - w - 1); } } }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C3, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
      /** 입을 오므린 모양: 세 갈래 입술이 가운데로 모인다 */
      const shut = g => { const p = g.attributes.position, q = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(y, x), k = clamp((z + 1.25) / 1.35, 0, 1), e = k * k * (3 - 2 * k), m = 1 - e * (.66 - .16 * Math.cos(a * 3)); q.set([x * m, y * m, z + e * (.32 + .1 * Math.cos(a * 3))], i * 3); } g.morphAttributes.position = [new T.BufferAttribute(q, 3)]; return keep(g); };
      const rows = Array.from({ length: M + 1 }, (_, i) => { const k = i / M; return [.16 - k * 1.3, k < .12 ? .93 + k * .9 : 1.04 - .1 * k - .05 * Math.max(0, k - .8) * 5, 1]; });
      const lip = [[-.5, .74, .2], [-.26, .8, .35], [-.06, .85, .5], [.1, .9, .7], [.2, .96, 1], [.2, 1.03, 1], [.1, 1.09, 1.1], [-.06, 1.11, 1.1], [-.24, 1.1, 1.1], [-.44, 1.06, 1], [-.66, 1.03, 1], [-.9, 1.01, 1], [-1.15, .98, 1], [-1.35, .95, 1]];
      const maw = (() => { const g = new T.LatheGeometry([[1, -.1], [.93, -.02], [.84, -.12], [.77, -.4], [.66, -.75], [.5, -1.05], [.32, -1.28], [.16, -1.42], [.02, -1.5]].map(([r, z]) => new T.Vector2(r, z)), 72).rotateX(Math.PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const z = p.getZ(i), k = clamp(1 + z / 1.1, 0, 1) ** 2; c.set([.34 * k + .012, .2 * k + .006, .11 * k + .003], i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; })();
      // 바늘 이빨: 벽에서 돋아 가운데를 향해 휘어진다. 끝으로 갈수록 밝다
      const nd = (() => { const P = [], C3 = [], q = Q.level ? 1 : .6, wall = z => .88 - .3 * clamp(-z / .75, 0, 1) ** 1.4 * .75 - Math.max(0, -z - .75) * .4; for (const [z, n, l] of [[.07, 104, .42], [-.06, 100, .5], [-.2, 96, .52], [-.36, 88, .5], [-.55, 78, .46], [-.78, 64, .4], [-1.05, 48, .32]]) for (let i = 0; i < n * q; i++) { const a = (i + R() * .8) / (n * q) * TAU, r0 = wall(z), L = l * (.65 + .6 * R()), w = .0125 * (.7 + .6 * R()) / Math.sqrt(q), tw = (R() - .5) * .22, D = -.1 - .28 * R(), pt = [0, .5, 1].map(k => { const r = r0 - L * k, b = a + tw * k * k; return [Math.cos(b) * r, Math.sin(b) * r, z + .1 * Math.sin(k * 2.6) + D * k * k]; }), sh = .7 + .5 * R(); for (let s = 0; s < 2; s++) { const A = pt[s], B = pt[s + 1], wa = w * (1 - s * .4), wb = s ? .0008 : w * .6, tx = -Math.sin(a), ty = Math.cos(a), cr = (o, W, e) => e === 0 ? [o[0] + tx * W, o[1] + ty * W, o[2]] : e === 1 ? [o[0] - tx * W, o[1] - ty * W, o[2]] : [o[0], o[1], o[2] + W * 1.6]; for (const [e, f] of [[0, 2], [2, 1]]) { P.push(...cr(A, wa, e), ...cr(B, wb, e), ...cr(A, wa, f), ...cr(A, wa, f), ...cr(B, wb, e), ...cr(B, wb, f)); const c0 = (.2 + .4 * s) * sh, c1 = (.6 + .45 * s) * sh, dk = clamp(1 + z * .75, .2, 1); for (const v of [c0, c1, c0, c0, c1, c1]) C3.push(v * dk, v * .86 * dk, v * .66 * dk); } } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C3, 3)); g.computeVertexNormals(); return g; })();
      return WG = { seg: [2, 11, 23].map(s => keep(skin(rows, s))), lip: shut(skin(lip, 31, (z, r) => r > .88 ? 1 : .2)), maw: shut(maw), nd: shut(nd) };
    };
    const hideM = keep(pbr('#d3b486', { vc: 1, tex: 1, local: 1, scale: .9, nk: 1.9, rim: '#ffdfa6', rk: .16 })), mawM = keep(new T.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: .75, side: T.DoubleSide, envMapIntensity: .2, fog: false })), needleM = keep(new T.MeshStandardMaterial({ color: '#e9cf9f', vertexColors: true, roughness: .5, side: T.DoubleSide, envMapIntensity: .7 }));
    const NS = 14, wormOf = () => {
      const B = wormParts(), g = new T.Group(), M = (q, m, sh = 1) => { const x = new T.Mesh(q, m); x.castShadow = !!sh; x.receiveShadow = true; x.frustumCulled = false; return x; }, H = new T.Group(), F = [M(B.lip, hideM), M(B.maw, mawM, 0), M(B.nd, needleM, 0)], segs = Array.from({ length: NS }, (_, i) => { const m = M(B.seg[i % 3], hideM); g.add(m); return m; }); H.add(...F); g.add(H); let tb = null, len = 1, W = 5; const Z = V(0, 0, 1), t = V();
      /** 몸 굵기와 지나갈 길을 정한다 */
      g.path = (w, pts) => { W = w; H.scale.setScalar(W); const c = new T.CatmullRomCurve3(pts, false, 'centripetal'); len = c.getLength(); tb = c.getSpacedPoints(260); g.len = len; };
      /** 길에서 점 q 에 가장 가까운 자리 */
      g.near = q => { let j = 0, l = 1e9; tb.forEach((o, i) => { const e = o.distanceToSquared(q); if (e < l) { l = e; j = i; } }); return j / 260 * len; };
      const at = (s, o) => { const u = clamp(s / len, 0, 1) * 260, i = Math.min(259, Math.floor(u)); return o.lerpVectors(tb[i], tb[i + 1], u - i); }, a = V(), b = V();
      const place = (o, s) => { at(s, a); at(s + 1, b); at(s - 1, t); t.subVectors(b, t); if (t.lengthSq() < 1e-6) t.copy(Z); o.position.copy(a); o.quaternion.setFromUnitVectors(Z, t.normalize()); };
      /** 머리를 길 위 s 에 둔다. open 은 입 벌림(0~1) */
      g.put = (s, open) => { place(H, s); g.head = H.position; g.dir = t.clone(); const pul = .03 * Math.sin(S.t * 5) + .015 * Math.sin(S.t * 17); for (const m of F) m.morphTargetInfluences[0] = clamp(1 - open + pul, 0, 1); segs.forEach((m, i) => { const z = s - W * (.6 + i * .56), k = W * (1 - .8 * Math.max(0, (i - NS * .45) / (NS * .56)) ** 1.5) * (1 + .022 * Math.sin(S.t * 5 - i * .9)); m.visible = z > 0; if (m.visible) { place(m, z); m.rotateZ(i * 1.9); m.scale.set(k, k, W); } });
        // 몸에서 흘러내리는 모래
        for (const m of [H, ...segs]) if (m.visible && m.position.y > -W * .4 && Math.random() < .8) for (let i = 0; i < 2; i++) { const e = rnd(TAU), k = i % 2; part(m.position.x + Math.cos(e) * W, m.position.y + rnd(-.8, .9) * W, m.position.z + Math.sin(e) * W, rnd(-1, 1), rnd(-4, -1), rnd(-1, 1), k ? GRAIN : DUST, k ? rnd(.08, .17) : rnd(.9, 2) * W * .2, rnd(.8, 1.5), { k: .9, a: k ? .9 : .32, g: k ? 13 : 5, smoke: !k, grow: .8 }); } };
      return g;
    };
    const spout = (p, s = 1) => { grains(V(p.x, .5, p.z), 90 * s, 13, 1.5, .12, 2.4); for (let i = 0; i < 20 * s; i++) { const a = rnd(TAU), r = rnd(1.5, 3.4); part(p.x + Math.cos(a) * r, .4, p.z + Math.sin(a) * r, Math.cos(a) * rnd(2, 7), rnd(4, 13), Math.sin(a) * rnd(2, 7), i % 2 ? GRAIN : DUST, rnd(1, 2.2), rnd(.9, 1.7), { k: .85, a: .5, smoke: 1, grow: .9, g: 7, d: .8 }); } };
    const wormWay = (b, p, A) => { const ux = p.x - b.x, uz = p.z - b.z, L = Math.hypot(ux, uz) || 1; return [[-72, -50], [-46, -32], [-27, -15], [-13, -.5], [-11.5, 9], [-7, 14], [Math.min(1, L * .2), 15.5], [L * .68, 15.5], [L, 7], [L + .6, -10], [L + .6, -150]].map(([z, y], i) => (A ? A[i] : V()).set(b.x + ux / L * z, y, b.z + uz / L * z)); };
    const prop = (f, d) => {
      const m = new T.Group(), D = desert(f.pos), sky = dome([.13, .085, .045], [.56, .4, .22]), wm = wormOf(), r = V(-d.z, 0, d.x), t = other(f), u0 = inside(t.pos, d, 26, 27), b = V(t.pos.x + u0.x * 13, 0, t.pos.z + u0.z * 13); r.set(-u0.z, 0, u0.x); /* 솟는 자리가 늘 벽 안쪽이 되는 쪽에서 온다 */ m.add(sky, D, wm); scene.add(m); wm.visible = false;
      // 모래 밑에서 솟아 상대 머리 위로 굽는 길. 처음부터 덮칠 때까지 이 길 하나만 따라 앞으로만 간다
      const A = wormWay(b, V(t.pos.x, 0, t.pos.z)), W = clamp(Math.hypot(t.pos.x - f.pos.x, t.pos.z - f.pos.z) * .85, 7.5, 11); wm.path(W, A); const sA = wm.near(V().lerpVectors(A[2], A[3], .25)), sB = wm.near(V().lerpVectors(A[4], A[5], .5)), RISE = 1.95;
      const P = { A, m, D, sky, wm, b, e: 0, s: sA, v: 0, W, T0: .55, put(dt) { P.e += dt; const x = P.e, U = D.U; U.R.value = x < .12 ? 2.2 * x / .12 : 2.2 + 44 * clamp((x - .12) / .9, 0, 1) ** 1.35; sky.material.uniforms.op.value = Math.min(.86, x * 1.3) * U.A.value;
          if (U.R.value < 42) for (let i = 0; i < 12 * N_(); i++) { const an = rnd(TAU), q = U.R.value - .8, px = f0.x + Math.cos(an) * q, pz = f0.z + Math.sin(an) * q; if (Math.hypot(px, pz) < 26) part(px, rnd(.4, 1.2), pz, Math.cos(an) * 9, rnd(1, 4), Math.sin(an) * 9, i % 3 ? GRAIN : DUST, i % 3 ? rnd(.05, .11) : rnd(.7, 1.4), .7, i % 3 ? { k: 1, a: 1, g: 9 } : { k: .85, a: .42, smoke: 1, grow: 1, d: 2 }); }
          for (let i = 0; i < 4 * N_(); i++) part(rnd(-20, 20), rnd(.2, 5), rnd(-20, 20), rnd(7, 13), rnd(-.4, .4), rnd(1, 4), i % 2 ? PALE : GRAIN, rnd(.02, .05), .9, { k: 1.1, a: .8, d: 0 }); // 옆으로 날리는 모래바람
          if (!P.strike && x > P.T0) { if (!wm.visible) { wm.visible = true; sfx('roar', b, { v: 1.3 }); S.shake = Math.max(S.shake, .5); } const u = Math.min(1.1, (x - P.T0) / RISE), s1 = sA + (sB - sA) * (.55 * u + .45 * u * u); P.v = (sB - sA) * (.55 + .9 * u) / RISE; P.s = s1; wm.put(P.s, S01(.3, .85, u)); if (!P.up && wm.head.y > -W * .45) { P.up = 1; for (const k of [-1, 0, 1]) spout(V(b.x + r.x * k * 10 - u0.x * 4, 0, b.z + r.z * k * 10 - u0.z * 4), 1.8); } if (Math.random() < .6) dust(V(b.x + r.x * rnd(-10, 10) - u0.x * 6, 1, b.z + r.z * rnd(-10, 10) - u0.z * 6), 1, 4); } },
        pre(e, dt) { P.put(dt); S.shake = Math.max(S.shake, P.e > .5 ? .2 : .12); },
        see: () => b, cam(q, R, ok) { let p; for (const [n, x] of [[5, 1.9], [5, -1.9], [5, 3.4], [5, -3.4], [2.6, 3], [2.6, -3], [1.4, 3.6], [1.4, -3.6]]) { p = V(f.pos.x - d.x * (n - q * 1.2) + R.x * x, f.pos.y + 3 - q * 1.5, f.pos.z - d.z * (n - q * 1.2) + R.z * x); if (ok(p, V(f.pos.x, 1.5, f.pos.z)) && Math.hypot(p.x, p.z) < 22.4) break; } const k = S01(.35, .75, q), g = d.clone().lerp(V(b.x - f.pos.x, 0, b.z - f.pos.z).normalize(), k).setLength(7 + 9 * k); return [p, V(f.pos.x + g.x, .1 + 5.2 * k, f.pos.z + g.z)]; } }, f0 = f.pos.clone(); return P;
    };
    /* 벌린 입 그대로 몸을 세웠다가 위에서 덮쳐 삼키고, 긴 몸통이 뒤따라 모래 속으로 쏟아져 들어간다. TL 까지만 상대를 따라가므로 그 뒤에 구르면 피한다 */
    const ult = (f, a) => {
      const d = flat(a.d), P = f.prop || prop(f, d), t = other(f), wm = P.wm, U = P.D.U, TL = .85, T1 = 1.41, OUT = 1.25, b = P.b, p = V(t.pos.x, 0, t.pos.z), s0 = P.s, h = danger(6); P.used = P.strike = 1; f.prop = null; setMood('sand', 4.85); sfx('wormsign'); sfx('roar', b, { v: 1.3, r: .85 }); wm.visible = true;
      const W = P.W, v0 = P.v, C0 = P.A.map(q => q.clone()), C1 = P.A.map(q => q.clone()), Cx = P.A.map(q => q.clone()); let hit = 0, ate = 0, spat = 0, s = s0, sa = 0, sh = 0, sink = 0;
      const aim = () => wormWay(b, p, C1);
      const pose = k => { Cx.forEach((q, i) => q.lerpVectors(C0[i], C1[i], k)); wm.path(W, Cx); };
      addFx(4.95, { m: P.m, up(dt, q, e) {
        const x = e.e; P.put(dt); if (S.shake < .12) S.shake = .12; h.x = p.x; h.z = p.z;
        if (x < TL) { const gx = t.pos.x - p.x, gz = t.pos.z - p.z, l = Math.hypot(gx, gz) || 1, v = Math.min(l, 8 * dt); p.x += gx / l * v; p.z += gz / l * v; aim(); const k = clamp(x / TL, 0, 1); pose(S01(0, .9, k)); sa = wm.near(C1[6]); const D = Math.max(.1, sa - s0); s = Math.max(s, s0 + D * (k * k * (3 - 2 * k)) + Math.min(v0 * TL, D * 2.5) * (k * (1 - k) ** 2)); /* 솟던 빠르기 그대로 이어서 */ S.shake = Math.max(S.shake, .3 * k); }
        else if (!hit) { if (!sh) { aim(); pose(1); sa = wm.near(C1[6]); sh = wm.near(V(p.x, 2.5, p.z)); sfx('roar', p, { v: 1.2, r: 1.15 }); } const k = clamp((x - TL) / (T1 - TL), 0, 1); s = sa + (sh - sa) * k ** 1.9; s = Math.max(s, sa); dust(V(p.x + rnd(-W, W) * .7, .4, p.z + rnd(-W, W) * .7), 2, 2.2); }
        else s += dt * 88 * (W / 11);
        wm.put(s, 1);
        if (!hit && x >= T1) { hit = 1; h.off(); U.Cc.value.set(p.x, p.z, W * .72, 0);
          const l = Math.hypot(t.pos.x - p.x, t.pos.z - p.z); if (l < W * .58 && t.pos.y < 6 && t.hp > 0) { ate = 1; hurt(t, 46, f, { trap: OUT, u: 1 }); t.hide = OUT; } else if (l < W + .6 && t.pos.y < 5) hurt(t, 26, f, { k: knock(p, t, 15, 8), slow: 1, u: 1 });
          white('#ffe2a4', .4); sfx('boom_sand'); duck(.25, 1.6); S.shake = 1.8; for (let i = 0; i < 7; i++) spout(V(p.x + Math.cos(i * .898) * W, 0, p.z + Math.sin(i * .898) * W), 1.3); smoke(V(p.x, 1, p.z), 18, W, DUST, .9); ringFx(V(p.x, .3, p.z), C, W * 1.7, .5, 1.6); light(V(p.x, 2, p.z), '#a8773c', 40); chip(f, V(p.x, 1, p.z), 60, W * .8); covering(f, k => Math.hypot(k.x - p.x, k.z - p.z) < W, 45); }
        if (hit) { const g = x - T1; sink = clamp((x - 3.73) / 1.1, 0, 1); U.Cc.value.w = Math.min(1, g * 9) * (1 - sink); U.A.value = 1 - sink; if (ate && isMe(t) && g < OUT - .1) white('#0d0703', 1); /* 삼켜지면 눈앞이 캄캄하다 */
          if (g < OUT) { S.shake = Math.max(S.shake, .45); for (let i = 0; i < 7 * N_(); i++) { const an = rnd(TAU); part(p.x + Math.cos(an) * W * 1.05, 1.2, p.z + Math.sin(an) * W * 1.05, Math.cos(an) * 5, rnd(2, 9), Math.sin(an) * 5, i % 2 ? GRAIN : DUST, i % 2 ? .12 : 1.5, .8, { k: .9, a: .7, g: 9, smoke: !(i % 2) }); } } else wm.visible = false;
          if (ate && !spat && g > OUT - .03) { spat = 1; t.hide = 0; const c = V(t.pos.x, .8, t.pos.z), o = flat(V(f.pos.x - p.x + .01, 0, f.pos.z - p.z)); hurt(t, 20, f, { k: V(o.x * 5, 10, o.z * 5), slow: 1, u: 1 }); spout(c, 1.4); sfx('sandhit', c, { v: 1.3, r: .7 }); } }
      }, end() { h.off(); if (t.hide > 0 && ate && !spat) t.hide = 0; } });
    };

    const bladeG = keep((() => { const A = []; for (let k = 0; k < 2; k++) A.push(curl(Array.from({ length: 9 }, (_, i) => { const a = -1.15 + i / 8 * 2.3 + k * Math.PI; return [Math.cos(a) * .42, 0, Math.sin(a) * .42]; }), q => .085 * Math.sin(Math.min(1, .06 + q * .94) * Math.PI) + .004, 20, 6)); return join(A).scale(1, .5, 1); })()), drillG = keep(join([0, 1, 2, 3].map(j => curl(Array.from({ length: 12 }, (_, i) => { const k = i / 11, a = j * 1.571 + k * 7, r = .3 * (1 - k) ** .8 + .01; return [Math.cos(a) * r, Math.sin(a) * r, -.75 + k * 1.75]; }), k => .15 * (1 - k ** 2.4) + .004, 30, 6))));
    return {
      cast: [quick, devil, surf, slip, ult, bury], prop, bind,
      shot: { sand: {
        mesh: (id, n) => { const g = new T.Group(), b = new T.Mesh(n === 2 ? drillG : bladeG, softM), t = new T.Mesh(tailG, tailM); b.castShadow = true; g.add(b, t); g.b = b; g.n2 = n === 2; if (n !== 2) { const k = new T.Group(); k.rotation.z = n ? .5 : -.5; g.remove(b); k.add(b); g.add(k); } t.scale.set(n === 2 ? .3 : .2, n === 2 ? .3 : .2, n === 2 ? 2.2 : 1.4); return g; },
        step(s, dt) { if (s.m.n2) s.m.b.rotation.z += dt * 24; else s.m.b.rotation.y += dt * 26; for (let i = 0; i < (s.big ? 3 : 2); i++) part(s.p.x + rnd(-.15, .15), s.p.y + rnd(-.1, .1), s.p.z + rnd(-.15, .15), rnd(-1, 1), rnd(-.4, .8), rnd(-1, 1), i ? GRAIN : PALE, rnd(.03, .07), rnd(.3, .55), { k: 1, a: 1, g: 5 }); if (Math.random() < .5) part(s.p.x, s.p.y, s.p.z, 0, .2, 0, DUST, s.big ? .6 : .36, .5, { k: .9, a: .35, smoke: 1, grow: .8 }); },
        end(s, hit, p) { grains(p, s.big ? 60 : 26, s.big ? 8 : 5.5, .8, .055); dust(p, s.big ? 8 : 4, s.big ? 1.1 : .7); sfx('sandhit', p, s.big ? { v: 1.2, r: .8 } : {}); } } },
      surge(f) { const g = f.pos; for (let i = 0; i < 8; i++) { const a = rnd(TAU), r = rnd(.5, 1.8); part(g.x + Math.cos(a) * r, g.y + .1, g.z + Math.sin(a) * r, -Math.sin(a) * 5, rnd(1, 5), Math.cos(a) * 5, i % 3 ? GRAIN : i % 2 ? PALE : DUST, i % 3 ? rnd(.03, .07) : rnd(.3, .6), rnd(.5, 1), i % 3 ? { k: 1.1, a: 1, g: 1 } : { k: .85, a: .35, smoke: 1 }); } },
      show(f, h, g, end) { for (let i = 0; i < (end ? 70 : 26); i++) { const a = rnd(TAU), r = end ? rnd(.6, 1.5) : .3, c = end ? g : h; part(c.x + Math.cos(a) * r, c.y + .1, c.z + Math.sin(a) * r, -Math.sin(a) * 4, end ? rnd(1, 5) : rnd(-.5, 1.5), Math.cos(a) * 4, i % 3 ? GRAIN : PALE, rnd(.025, .06), rnd(.5, 1), { k: 1, a: 1, g: 3 }); } if (end) { dust(g, 7, 1.2); const m = new T.Mesh(pitG, sandM({ pit: 1 })); m.position.set(g.x, g.y + .02, g.z); scene.add(m); addFx(1.5, { m, up(dt, q) { m.scale.set(2.2 * ease(q * 4) + .01, 2, 2.2 * ease(q * 4) + .01); m.material.uniforms.cut.value = Math.max(0, q - .6) * 2.4; } }); } sfx(end ? 'sandbig' : 'sand', f.pos, { v: .7 }); },
      aura(h, n) { for (let i = 0; i < n; i++) if (Math.random() < .5) part(h.x + rnd(-.05, .05), h.y, h.z + rnd(-.05, .05), rnd(-.3, .3), rnd(-.3, .3), rnd(-.3, .3), Math.random() < .6 ? GRAIN : PALE, rnd(.012, .03), rnd(.4, .7), { k: 1.1, a: 1, g: 3.5 }); },
      think({ f, B, A, ok, r, r2, dist, threat }) { const t = other(f), z = t.root > 0; B[1] = ok && r2 && !z && dist < 18; B[2] = r2 && A.see && dist < 16; B[3] = ok && dist < 8.5; B[4] = r && (threat || dist > 16 && Math.random() < .3); B[5] = ok && dist < 26; B[6] = ok && dist < 18 && (z || t.slow > 0 || Math.random() < .02); }
    };
  }
};
