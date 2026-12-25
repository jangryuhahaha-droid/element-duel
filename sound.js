// 소리: 녹음된 소리를 한 파일(snd/fx.mp3)에 이어 두고 잘라서 튼다. 음악은 따로 있고 볼륨도 따로다. 출처는 snd/CREDITS.md
const J = f => new URL(f, import.meta.url), rnd = (a, b) => a + Math.random() * (b - a);
let ac, sfx, mus, duckG, map, buf, off = 0, V = [.7, .5], ear = null, want = '', cur = null; const songs = {}, last = {}, live = [];
export const sound = { get ac() { return ac; }, n: 0, log: null };
/** 듣는 사람 자리: fn(소리 난 곳) → [거리, 왼쪽 -1 ~ 오른쪽 1] */
export const listen = fn => { ear = fn; };
export function start() {
  if (ac) { if (ac.state !== 'running') ac.resume?.(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)(); const c = ac.createDynamicsCompressor(); c.threshold.value = -10; c.knee.value = 8; c.ratio.value = 6; c.attack.value = .002; c.release.value = .16; c.connect(ac.destination);
    sfx = ac.createGain(); mus = ac.createGain(); duckG = ac.createGain(); sfx.connect(c); mus.connect(duckG).connect(c); volume(...V);
    Promise.all([fetch(J('snd/fx.json')).then(r => r.json()), fetch(J('snd/fx.mp3')).then(r => r.arrayBuffer()).then(decode)]).then(([m, b]) => {
      const d = b.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < .3) i++; off = i / b.sampleRate; map = m; buf = b; // 맨 앞의 표시 소리로 위치를 맞춘다
    }).catch(() => { /* 소리 없이도 게임은 된다 */ });
    if (want) song(want);
  } catch { ac = null; }
}
const decode = a => new Promise((y, n) => ac.decodeAudioData(a, y, n));
export function volume(s, m) { V = [s, m]; if (!ac) return; sfx.gain.setTargetAtTime(s * s * 1.5, ac.currentTime, .03); mus.gain.setTargetAtTime(m * m * .9, ac.currentTime, .08); }
/** 소리 하나. at 난 곳, o: v 크기, r 높낮이, gap 이 시간 안에는 다시 안 냄, ui 위치 없음 */
export function play(name, at, o = {}) {
  sound.log?.push(name); if (!buf || !V[0] || ac.state !== 'running') return; let n = 0; while (map[name + n]) n++; if (!n) return;
  const t = ac.currentTime, L = last[name] ||= { t: -9, i: -1 }; if (t - L.t < (o.gap ?? .035)) return; let i = Math.floor(Math.random() * n); if (n > 1 && i === L.i) i = (i + 1) % n; L.t = t; L.i = i; // 같은 소리가 잇달아 나지 않게
  while (live.length > 26) { const x = live.shift(); try { x.stop(); } catch { /* 이미 끝남 */ } }
  const [s, d] = map[name + i], b = ac.createBufferSource(), g = ac.createGain(); let v = o.v ?? 1, out = g; b.buffer = buf; b.playbackRate.value = (o.r ?? 1) * rnd(.95, 1.05); b.connect(g);
  if (at && ear) { const [far, pan] = ear(at); v *= 1 / (1 + Math.max(0, far - 4) * .055); if (far > 9) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(1600, 15000 - (far - 9) * 520); g.connect(f); out = f; } if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; out.connect(p); out = p; } }
  g.gain.value = v; out.connect(sfx); const T = o.d ? Math.min(d, o.d) : d; if (o.d && o.d < d) { g.gain.setValueAtTime(v, t + T * .7); g.gain.linearRampToValueAtTime(0, t + T); }
  b.start(t, off + s, T); live.push(b); sound.n++; b.onended = () => { const k = live.indexOf(b); if (k >= 0) live.splice(k, 1); }; return b;
}
/** 큰 소리가 날 때 음악을 잠깐 낮춘다 */
export function duck(to = .35, hold = 1) { if (!ac) return; const t = ac.currentTime, g = duckG.gain; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, .06); g.setTargetAtTime(1, t + hold, .6); }
/** 배경음악 바꾸기: 'menu', 'fight', '' */
export async function song(k) {
  want = k; if (!ac || (cur && cur.k === k)) return; if (cur) { const c = cur; c.g.gain.setTargetAtTime(0, ac.currentTime, .35); setTimeout(() => { try { c.b.stop(); } catch { /* 이미 끝남 */ } }, 1800); cur = null; }
  if (!k) return; try { songs[k] ||= fetch(J(`snd/${k}.mp3`)).then(r => r.arrayBuffer()).then(decode); const a = await songs[k]; if (want !== k || cur) return;
    const b = ac.createBufferSource(), g = ac.createGain(); b.buffer = a; b.loop = true; if (k === 'fight') { b.loopStart = .15; b.loopEnd = .15 + 108; } g.gain.value = 0; g.gain.setTargetAtTime(1, ac.currentTime, .5); b.connect(g).connect(mus); b.start(0, k === 'fight' ? .3 : 0); cur = { k, b, g }; } catch { delete songs[k]; }
}
export const hush = on => { if (ac) on ? ac.suspend() : ac.resume(); };
