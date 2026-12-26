// 모래: 끌어당기고, 갉고, 파묻는다. 땅(돌)과 달리 모두 흐르는 알갱이다. 수치는 맨 위, 마법은 make 안에 있다
import { curl, join, dome } from './shape.js';
import { NOISE, time } from './gfx.js';
const C = '#e8bd74', GRAIN = '#cfa264', PALE = '#ecd09a', DUST = '#b08d5e', AMBER = '#ff9a34';
export default {
  el: { n: 'Sand', c: '#e6bd78', hp: 405, spd: 6.8, beats: '', about: 'Drags you in, grinds you down, buries you. The ground itself is the weapon.', sk: [
    ['Sand Blades', 'Two spinning sand blades, then a heavy sand drill', 2.4],
    ['Quicksand', 'The ground drags the enemy to its center and holds them', 7],
    ['Dust Devil', 'A roaming twister that chases, grinds and slows', 7],
    ['Dune Wave', 'A wave of sand rolls ahead and carries the enemy away', 5],
    ['Sandslip', 'Crumble into sand and reappear ahead', 4],
    ['Maw of the Dunes', 'The arena turns to sand. Something under it is hungry', 0],
    ['Burial', 'Two dunes rise around your target and slam shut', 8]] },
  act: [0, 1, 2, 4, 5, 6, 2], mood: [.86, .7, .48], want: 11,
  spec: { sand: { v: 60, d: 13, r: .44, mag: .55, big: 1.8, push: 5 } },
  combo: { g: .48, w: [.13, .13, .23] },
  make(G) {
    const { T, V, S, Q, rnd, clamp, TAU, UP, RAD, scene, cam, energy, pbr, part, addFx, light, glowM, keep, free, ball, tailG, ringG, ringFx, stain, warn, danger, ground, blast, chip, covering, white, shakeAt, setMood, floorAt, flat, other, hurt, knock, zip, reach, N_, sfx, duck, ui, isMe } = G;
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
    const O3 = new T.Object3D(), mid = f => V(f.pos.x, f.pos.y + 1, f.pos.z), feet = o => V(o.x, floorAt(o.x, o.z, o.y - 1.1), o.z);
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
    const pitG = keep((() => { const g = new T.CircleGeometry(1, 56, 0, TAU), A = [], n = 56, R = [0, .12, .3, .5, .68, .8, .9, 1], h = [.02, .025, .04, .075, .12, .15, .1, 0]; g.dispose(); const P = [], ix = []; R.forEach((r, i) => { for (let j = 0; j < n; j++) { const a = j / n * TAU; P.push(Math.cos(a) * r, h[i] * (1 + .25 * Math.sin(a * 7 + i)), Math.sin(a) * r); if (i) { const k = (j + 1) % n, b = (i - 1) * n; ix.push(b + j, b + k, b + n + j, b + k, b + n + k, b + n + j); } } }); const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setIndex(ix); q.computeVertexNormals(); return q; })());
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
float crat(float h,vec2 p,vec4 c){float r=length(p-c.xy);h+=c.w*1.25*exp(-pow((r-c.z-.5)/.95,2.));return mix(h,min(h,.06),smoothstep(c.z,c.z-1.,r)*min(1.,c.w));}
float H(vec2 p){float d=length(p-O),rc=length(p),on=smoothstep(R,R-3.,d);float h=.1+.07*sin(p.x*.55+sin(p.y*.31)*1.7)+.1*vn(vec3(p*.3,1.));h+=smoothstep(20.,33.,rc)*(1.4+4.2*vn(vec3(p*.085,4.)));h*=on;h+=1.15*exp(-pow((d-R+1.6)/1.15,2.))*(.7+.6*vn(vec3(p*.5,time)));
float b=0.;for(int i=0;i<${NT};i++){vec2 q=p-K[i].xy;b=max(b,K[i].z*exp(-dot(q,q)/(1.6+K[i].z*1.3)));}h+=b*(.85+.3*vn(vec3(p*1.4,time*2.)));h=crat(h,p,Cc);h=crat(h,p,Cd);return h*A-.25*(1.-A)-.02;}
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
    /* ── R 둘째: 모래벌레. 겹친 갑옷 마디와 다섯 갈래로 갈라지는 턱 ── */
    let WG; const W = 2.75, wormParts = () => {
      if (WG) return WG; const col = (g, fn) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const v = fn(p.getX(i), p.getY(i), p.getZ(i)); c.set(Array.isArray(v) ? v : [v, v * .96, v * .9], i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; };
      const cone = (o, dir, l, r) => new T.ConeGeometry(r, l, 6).translate(0, l * .45, 0).applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, dir.clone().normalize())).translate(o.x, o.y, o.z);
      const tube = (S, m, fn) => { const P = [], ix = []; S.forEach(([z, r], i) => { for (let j = 0; j < m; j++) { const a = j / m * TAU, [q, dz] = fn(a, i, r); P.push(Math.cos(a) * q, Math.sin(a) * q, z + dz); if (i) { const k = (j + 1) % m, b = (i - 1) * m; ix.push(b + j, b + m + j, b + k, b + k, b + m + j, b + m + k); } } }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
      // 마디 하나: z 는 뒤쪽. 앞 테두리가 앞 마디 위로 겹친다
      const N = 11, plate = a => { const k = (a / TAU * N) % 1, e = Math.min(k, 1 - k) * 2; return [e, Math.floor(a / TAU * N)]; }, seg = join([col(tube([[.28, .78], [.1, .96], [-.02, 1.06], [-.2, 1.09], [-.55, 1.04], [-.95, .95], [-1.3, .84]].map(([z, r]) => [z, r]), 77, (a, i, r) => { const [e, n] = plate(a), v = Math.min(1, e * 3.2); return [r * (.93 + .07 * v + .022 * Math.sin(n * 2.3)), i < 4 ? .13 * (v - .5) + .05 * Math.sin(n * 1.7) : 0]; }), (x, y, z) => { const [e] = plate((Math.atan2(y, x) + TAU) % TAU), v = Math.min(1, .25 + e * 2.6); return v * (z > -.3 ? 1.05 : .55 + .35 * (z + 1.3)); }),
        ...Array.from({ length: N }, (_, i) => { const a = (i + .5) / N * TAU, u = Math.sin(a); return u > .25 || i % 2 ? col(cone(V(Math.cos(a) * 1.03, Math.sin(a) * 1.03, -.22), V(Math.cos(a), Math.sin(a), -1.5), .3 + .28 * Math.max(0, u), .085), () => 1.25) : null; }).filter(Boolean)]);
      const throat = col(tube([[.12, 1], [-.25, .93], [-.8, .74], [-1.5, .52], [-2.4, .34]], 40, (a, i, r) => [r * (1 + .05 * Math.sin(a * 10 + i)), 0]), (x, y, z) => { const k = clamp(1 + z / 2.2, 0, 1); return [.5 * k + .1, .17 * k + .02, .1 * k + .01]; });
      const ringT = (n, r, z, l) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU + z; return cone(V(Math.cos(a) * r, Math.sin(a) * r, z), V(-Math.cos(a), -Math.sin(a), .55), l, l * .17); });
      const jaw = (() => { const P = [], ix = [], n = 12, m = 14; for (const s of [1, -1]) for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) { const v = i / m, u = j / n * 2 - 1, w = .64 * (1 - v ** 2.1) + .035, q = Math.sqrt(Math.max(0, 1 - u * u)), y = s > 0 ? .2 * q * (1 - v * .6) + .05 * Math.cos(v * 26) * q * (1 - v) : -.03 - .05 * q; P.push(u * w, y - .2 * u * u * (1 - v) - .42 * v * v, v * 1.95); if (i && j) { const a = (s > 0 ? 0 : (m + 1) * (n + 1)) + i * (n + 1) + j, A = [a, a - 1, a - n - 2, a, a - n - 2, a - n - 1]; ix.push(...(s > 0 ? A : A.reverse())); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); return col(g, (x, y, z) => { const v = z / 1.95, inn = y < -.02 - .2 * (x / .64) ** 2 - .42 * v * v + .01; return inn ? [.52, .2, .12] : .55 + .45 * Math.abs(Math.cos(v * 13)) + .25 * v; }); })();
      const jt = []; for (let i = 0; i < 8; i++) { const v = .12 + i * .115, w = .6 * (1 - v ** 2.1), y = -.1 - .42 * v * v; for (const s of [-1, 1]) jt.push(cone(V(s * w * .86, y - .1 * (1 - v), v * 1.95), V(-s * .25, -1, -.45), .36 - .12 * v, .055)); if (i % 2) jt.push(cone(V(0, y, v * 1.95), V(0, -1, -.6), .26, .045)); } jt.push(cone(V(0, -.4, 1.86), V(0, -.65, 1), .5, .075));
      return WG = { seg: keep(seg), throat: keep(throat), teeth: keep(join([...ringT(20, .92, -.2, .42), ...ringT(16, .76, -.75, .36), ...ringT(12, .56, -1.35, .28)])), jaw: keep(jaw), jt: keep(join(jt)) };
    };
    const hideM = keep(pbr('#a78560', { vc: 1, tex: 1, local: 1, scale: .55, nk: 1.7, rim: '#ffe0a8', rk: .28 })), fleshM = keep(pbr('#c8866a', { vc: 1, tex: 1, local: 1, scale: .5, rough: .42, two: 1, nk: 1.1 })), toothM = keep(pbr('#e8dcc0', { rough: .38, rim: '#fff2d8', rk: .3 }));
    const NS = 19, SP = W * .98, X_ = V(1, 0, 0), wormOf = () => {
      const B = wormParts(), g = new T.Group(), M = (q, m) => { const x = new T.Mesh(q, m); x.castShadow = true; x.frustumCulled = false; return x; }, H = new T.Group(), J = [], segs = Array.from({ length: NS }, (_, i) => { const m = M(B.seg, hideM); g.add(m); return m; }); H.add(M(B.throat, fleshM), M(B.teeth, toothM)); const gl = new T.Mesh(ball, glowM(AMBER, 1.6)); gl.scale.setScalar(.3); gl.position.z = -2.1; H.add(gl);
      for (let i = 0; i < 5; i++) { const s = new T.Group(), h = new T.Group(); s.rotation.z = i / 5 * TAU; h.position.set(0, .98, .02); h.add(M(B.jaw, hideM), M(B.jt, toothM)); s.add(h); H.add(s); J.push(h); } H.scale.setScalar(W); g.add(H); let tb = null, len = 1; const Z = V(0, 0, 1), t = V(), q = new T.Quaternion();
      /** 지나갈 길을 정한다 */
      g.path = pts => { const c = new T.CatmullRomCurve3(pts, false, 'centripetal'); len = c.getLength(); tb = c.getSpacedPoints(220); g.len = len; g.last = null; };
      const at = (s, o) => { const u = clamp(s / len, 0, 1) * 220, i = Math.min(219, Math.floor(u)); return o.lerpVectors(tb[i], tb[i + 1], u - i); }, a = V(), b = V();
      const place = (o, s) => { at(s, a); at(s + .5, b); at(s - .5, t); t.subVectors(b, t); if (t.lengthSq() < 1e-6) t.copy(Z); o.position.copy(a); o.quaternion.setFromUnitVectors(Z, t.normalize()); };
      /** 머리를 길 위 s 에 둔다. open 은 턱 벌림(0~1) */
      g.put = (s, open) => { place(H, s); g.head = H.position; g.dir = t.clone(); H.rotateZ(s * .03); J.forEach((h, i) => { h.rotation.x = .44 - 1.5 * open + .05 * Math.sin(S.t * 13 + i * 2); }); segs.forEach((m, i) => { const z = s - .12 - i * SP, k = W * (i ? 1 : 1.04) * (1 - .72 * (i / NS) ** 2.6) * (1 + .035 * Math.sin(S.t * 7 - i * .9)); m.visible = z > 0; if (m.visible) { place(m, z); m.scale.set(k, k, W); } });
        for (const m of segs) if (m.visible && m.position.y > .5 && Math.random() < .22) part(m.position.x + rnd(-2, 2), m.position.y + rnd(-1, 1.5), m.position.z + rnd(-2, 2), rnd(-.6, .6), rnd(-2, 0), rnd(-.6, .6), Math.random() < .6 ? GRAIN : DUST, Math.random() < .5 ? rnd(.05, .11) : rnd(.5, 1.1), rnd(.7, 1.3), { k: .95, a: .7, g: 8, smoke: Math.random() < .4 }); };
      return g;
    };
    const spout = (p, s = 1) => { grains(V(p.x, .5, p.z), 90 * s, 13, 1.5, .12, 2.4); for (let i = 0; i < 20 * s; i++) { const a = rnd(TAU), r = rnd(1.5, 3.4); part(p.x + Math.cos(a) * r, .4, p.z + Math.sin(a) * r, Math.cos(a) * rnd(2, 7), rnd(4, 13), Math.sin(a) * rnd(2, 7), i % 2 ? GRAIN : DUST, rnd(1, 2.2), rnd(.9, 1.7), { k: .85, a: .5, smoke: 1, grow: .9, g: 7, d: .8 }); } };
    const prop = (f, d) => {
      const m = new T.Group(), D = desert(f.pos), sky = dome([.13, .085, .045], [.56, .4, .22]), wm = wormOf(), r = V(-d.z, 0, d.x), t = other(f), far = clamp(Math.hypot(t.pos.x - f.pos.x, t.pos.z - f.pos.z), 8, 24) + 9, b = V(f.pos.x + d.x * far, 0, f.pos.z + d.z * far), sg = (f.pos.x * d.z - f.pos.z * d.x) > 0 ? 1 : -1; m.add(sky, D, wm); scene.add(m); wm.visible = false;
      wm.path([[-13, -30], [-12.5, -12], [-11, -1], [-7, 8], [0, 12.5], [7, 8.5], [11.5, -1], [13, -13], [13.5, -34], [13.5, -60]].map(([x, y]) => V(b.x + r.x * x * sg, y, b.z + r.z * x * sg)));
      const P = { m, D, sky, wm, b, e: 0, s: 22, T0: .74, put(dt) { P.e += dt; const x = P.e, U = D.U; U.R.value = x < .12 ? 2.2 * x / .12 : 2.2 + 44 * clamp((x - .12) / .9, 0, 1) ** 1.35; sky.material.uniforms.op.value = Math.min(.86, x * 1.3) * U.A.value;
          if (U.R.value < 42) for (let i = 0; i < 12 * N_(); i++) { const an = rnd(TAU), q = U.R.value - .8, px = f0.x + Math.cos(an) * q, pz = f0.z + Math.sin(an) * q; if (Math.hypot(px, pz) < 26) part(px, rnd(.4, 1.2), pz, Math.cos(an) * 9, rnd(1, 4), Math.sin(an) * 9, i % 3 ? GRAIN : DUST, i % 3 ? rnd(.05, .11) : rnd(.7, 1.4), .7, i % 3 ? { k: 1, a: 1, g: 9 } : { k: .85, a: .42, smoke: 1, grow: 1, d: 2 }); }
          for (let i = 0; i < 4 * N_(); i++) part(rnd(-20, 20), rnd(.2, 5), rnd(-20, 20), rnd(7, 13), rnd(-.4, .4), rnd(1, 4), i % 2 ? PALE : GRAIN, rnd(.02, .05), .9, { k: 1.1, a: .8, d: 0 }); // 옆으로 날리는 모래바람
          if (!P.strike && x > P.T0) { if (!wm.visible) { wm.visible = true; sfx('roar', b, { v: 1.2 }); S.shake = Math.max(S.shake, .8); } P.s += dt * (P.s < 52 ? 36 : 24); wm.put(P.s, .35 + .65 * S01(24, 32, P.s)); if (!P.up && wm.head.y > 0) { P.up = 1; spout(wm.head, 1.3); } if (P.s > 45 && !P.dn && wm.head.y < 1 && wm.dir.y < 0) { P.dn = 1; spout(wm.head, 1.2); sfx('sandbig', wm.head, { r: .6 }); } } },
        pre(e, dt) { P.put(dt); S.shake = Math.max(S.shake, .1 + (P.e < 1 ? .1 : 0)); },
        cam(q, R, ok) { let p; for (const x of [1.9, -1.9, 3.4, -3.4, 0]) { p = V(f.pos.x - d.x * (5 - q * 1.2) + R.x * x, f.pos.y + 3 - q * 1.5, f.pos.z - d.z * (5 - q * 1.2) + R.z * x); if (ok(p, V(f.pos.x, 1.5, f.pos.z))) break; } const k = S01(.35, .75, q); return [p, V(f.pos.x + d.x * (7 + 9 * k), .1 + 5.4 * k, f.pos.z + d.z * (7 + 9 * k))]; } }, f0 = f.pos.clone(); return P;
    };
    const ult = (f, a) => {
      const d = flat(a.d), P = f.prop || prop(f, d), t = other(f), wm = P.wm, U = P.D.U, T1 = 1.75, h = danger(4), w = new T.Mesh(ringG, glowM(AMBER, 4, .9)), K = U.K.value; P.used = 1; f.prop = null; setMood('sand', 5.8); scene.add(w); sfx('wormsign'); let p = null, up = 0, ate = 0, spat = 0, land = 0, s = 0, Lz = null, tr = 0, sink = 0; const st = V(P.b.x, 0, P.b.z).clampLength(0, RAD - 1);
      addFx(5.9, { m: P.m, up(dt, q, e) {
        const x = e.e; P.put(dt); if (S.shake < .12) S.shake = .12;
        // 모래 밑의 혹이 뒤틀리며 상대를 쫓는다
        if (x > .45 && !p) p = st.clone();
        if (p && !up) { const lim = T1 - .22; if (x < lim) { const gx = t.pos.x - p.x, gz = t.pos.z - p.z, l = Math.hypot(gx, gz) || 1, need = l / Math.max(.12, lim - .25 - x), v = Math.min(l / dt, clamp(need, 9, 24)), sw = Math.min(1, l / 6) * 9 * Math.sin(x * 9); p.x += (gx / l * v - gz / l * sw) * dt; p.z += (gz / l * v + gx / l * sw) * dt; } const R = Math.hypot(p.x, p.z); if (R > RAD) { p.x *= RAD / R; p.z *= RAD / R; }
          if ((tr -= dt) < 0) { tr = .055; for (let i = K.length - 1; i > 1; i--) K[i].copy(K[i - 1]); K[1].set(p.x, p.z, 1.15); } K[0].set(p.x, p.z, 1.5 + .7 * S01(T1 - .4, T1, x)); for (let i = 1; i < K.length; i++) K[i].z = Math.max(0, K[i].z - dt * 1.4); grains(V(p.x, 1.2, p.z), 9, 6, 1, .08, .9); dust(V(p.x, .8, p.z), 1, 1.6); }
        if (p) { h.x = p.x; h.z = p.z; w.visible = !up && x > .7; w.position.set(p.x, .5, p.z); w.scale.setScalar(3.9 * (1 + .05 * Math.sin(x * 30))); }
        if (!up && x >= T1) { // 솟는다
          up = 1; h.off(); P.strike = 1; const c = V(-p.x, 0, -p.z); if (c.length() < 5) c.set(-d.z, 0, d.x); c.normalize(); Lz = V(p.x + c.x * 14.5, 0, p.z + c.z * 14.5); const at = (k, y) => V(p.x + c.x * 14.5 * k, y, p.z + c.z * 14.5 * k); wm.path([at(0, -50), at(0, -22), at(0, -8), at(0, 1), at(.04, 9), at(.22, 14.6), at(.52, 16.4), at(.82, 11.5), at(.97, 3), at(1, -7), at(1, -22), at(1, -64)]); wm.visible = true; s = 48; K.forEach(k => k.z = 0); U.Cc.value.set(p.x, p.z, 3.1, 0); U.Cd.value.set(Lz.x, Lz.z, 3.1, 0);
          const l = Math.hypot(t.pos.x - p.x, t.pos.z - p.z); if (l < 3.5 && t.pos.y < 3.2 && t.hp > 0) { ate = 1; hurt(t, 46, f, { trap: 1.05, u: 1 }); t.hide = 1.05; } else if (l < 6.2 && t.pos.y < 4) hurt(t, 26, f, { k: knock(p, t, 13, 8), slow: 1, u: 1 });
          white('#ffe2a4', .4); sfx('boom_sand'); duck(.25, 1.6); S.shake = 1.6; spout(p, 2.4); ringFx(V(p.x, .3, p.z), C, 9, .45, 1.6); light(V(p.x, 3, p.z), AMBER, 260); chip(f, V(p.x, 1, p.z), 60, 4); covering(f, k => Math.hypot(k.x - p.x, k.z - p.z) < 6, 45); }
        if (up) { s += dt * (x < T1 + .35 ? 24 : 30); wm.put(s, 1 - S01(T1 + .3, T1 + .5, x) * .93 + (land ? 0 : .75 * S01(T1 + .75, T1 + 1.05, x))); const y = wm.head.y; sink = clamp((x - 4.7) / 1.1, 0, 1); U.Cc.value.w = Math.min(1, (x - T1) * 9) * (1 - sink); U.A.value = 1 - sink;
          if (y > 1 || !land) for (let i = 0; i < 4 * N_(); i++) { const an = rnd(TAU); part(p.x + Math.cos(an) * 3.2, .8, p.z + Math.sin(an) * 3.2, Math.cos(an) * 3, rnd(1, 6), Math.sin(an) * 3, i % 2 ? GRAIN : DUST, i % 2 ? .1 : 1, .7, { k: .9, a: .7, g: 9, smoke: !(i % 2) }); }
          if (ate && !spat && x > T1 + 1.02) { spat = 1; t.hide = 0; const c = V(t.pos.x, .8, t.pos.z); hurt(t, 20, f, { k: V(-(Lz.x - p.x) * .35, 9, -(Lz.z - p.z) * .35), slow: 1, u: 1 }); spout(c, .7); sfx('sandhit', c, { v: 1.3, r: .7 }); }
          if (!land && y < 1.2 && wm.dir.y < 0) { land = 1; blast(f, V(Lz.x, 1, Lz.z), 5, 22, { kn: 11, up: 7, u: 1 }); spout(Lz, 2); sfx('boom_sand', Lz, { r: 1.25, v: .75 }); S.shake = 1.1; ringFx(V(Lz.x, .3, Lz.z), C, 13, .6, 2.5); covering(f, k => Math.hypot(k.x - Lz.x, k.z - Lz.z) < 5, 40); } if (land) U.Cd.value.w = Math.min(1, U.Cd.value.w + dt * 8) * (1 - sink); }
      }, end() { free(w); h.off(); if (t.hide > 0 && ate && !spat) t.hide = 0; } });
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
