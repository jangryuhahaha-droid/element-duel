// Claude 밖의 일반 웹사이트에서 쓰는 온라인: 방 코드로 서로를 찾아 두 길로 주고받는다.
//  1) 직접: 브라우저끼리 바로 연결(WebRTC). 빠르지만 학교 와이파이처럼 기기끼리 못 만나게 하는 곳에서는 안 된다.
//  2) 서버: 공개 MQTT 서버를 거친다. 조금 느리지만 웹사이트가 열리는 인터넷이면 대개 된다. 내용은 방 코드로 만든 열쇠로 잠근다.
// 먼저 되는 길로 시작하고, 직접 연결이 되면 그쪽으로 옮긴다.
// game.js 가 Claude 의 room 에서 쓰는 것과 같은 모양(peers, presence, onPeers …)으로 맞춰 둔다.
import { joinRoom, getRelaySockets } from './vendor/p2p.js';
Promise.withResolvers ??= function () { let resolve, reject; const promise = new this((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; }; // 옛 사파리에는 없다

const APP = 'wonso-duel-web/v1', AB = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', LEN = 5; // 헷갈리는 0 O 1 I L 은 뺀다
const SERVERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt'];
export const tidy = s => String(s ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, LEN);
export const good = s => s.length === LEN && [...s].every(c => AB.includes(c));
const fresh = () => { let s = ''; while (s.length < LEN) { const b = crypto.getRandomValues(new Uint8Array(1))[0]; if (b < 248) s += AB[b % 31]; } return s; };
const obj = v => v && typeof v === 'object' && !Array.isArray(v), enc = new TextEncoder(), dec = new TextDecoder(), hex = b => [...b].map(v => v.toString(16).padStart(2, '0')).join('');

/** 필요한 만큼만 만든 MQTT 3.1.1 (QoS 0). 끊기면 다시 붙는다 */
function mqtt(url, topic, onData, onOpen) {
  let ws = null, up = false, dead = false, rest = new Uint8Array(0), rx = 0, tm = 0, back = 1000;
  const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  const pack = (h, ...parts) => { const n = parts.reduce((a, p) => a + p.length, 0), len = []; let v = n; do { let b = v & 127; v >>= 7; if (v) b |= 128; len.push(b); } while (v); const o = new Uint8Array(1 + len.length + n); o[0] = h; o.set(len, 1); let i = 1 + len.length; for (const p of parts) { o.set(p, i); i += p.length; } return o; };
  const put = b => { if (ws?.readyState === 1) ws.send(b); };
  function open() {
    if (dead) return; clearTimeout(tm); up = false; rest = new Uint8Array(0); rx = Date.now(); let w; try { w = ws = new WebSocket(url, 'mqtt'); } catch { return; } w.binaryType = 'arraybuffer';
    w.onopen = () => put(pack(0x10, str('MQTT'), [4, 2, 0, 40], str('ed' + hex(crypto.getRandomValues(new Uint8Array(8))))));
    w.onmessage = e => { if (w !== ws) return; rx = Date.now(); const d = new Uint8Array(e.data), b = new Uint8Array(rest.length + d.length); b.set(rest); b.set(d, rest.length); rest = b; eat(); };
    w.onclose = () => { if (w !== ws || dead) return; up = false; tm = setTimeout(open, back); back = Math.min(back * 2, 15000); };
  }
  function eat() {
    for (;;) {
      let n = 0, i = 1, k = 0; for (;;) { if (i >= rest.length) return; const b = rest[i++]; n |= (b & 127) << 7 * k++; if (!(b & 128)) break; if (k > 3) return ws.close(); }
      if (rest.length < i + n) return; const t = rest[0] >> 4, b = rest.subarray(i, i + n); rest = rest.slice(i + n);
      if (t === 2) { if (b[1]) return ws.close(); put(pack(0x82, [0, 1], str(topic), [0])); } else if (t === 9) { up = true; back = 1000; onOpen(); } else if (t === 3) onData(b.slice(2 + (b[0] << 8 | b[1])));
    }
  }
  open();
  return {
    get up() { return up; }, send: b => { if (up) put(pack(0x30, str(topic), b)); },
    beat(wake) { const q = Date.now() - rx; if (q > (wake ? 25000 : 45000)) { const w = ws; ws = null; w?.close(); open(); } else if (q > 15000) put(pack(0xc0)); },
    close() { dead = true; clearTimeout(tm); const w = ws; put(pack(0xe0)); ws = null; w?.close(); },
  };
}

export function webRoom(opt = {}) {
  const { servers = SERVERS, ...direct } = opt, hs = [], me = { peer: 'me', sameTab: true, isMe: true, kind: 'viewer', presence: {} }, others = new Map();
  let r = null, act = null, code = '', turn = 0, onFail = () => {}, onStat = () => {}, net = [], key = null, seq = 0, tick = 0, born = 0, hold = 0, last = 0, seen = false, warned = false, gone = null, timer = 0;
  const fire = () => { for (const h of hs) h({ peers: api.peers() }); }, list = () => [...others.values()], far = () => !others.size || list().some(o => !o.direct);
  const tell = (p, to) => act?.send({ ...p, n: seq }, to && { target: to }).catch(() => {});
  /** 서버로 보낸다. 게임 중에는 가장 빨리 닿은 서버 하나로, 안부는 모든 서버로 */
  const seal = async (m, k) => { const iv = crypto.getRandomValues(new Uint8Array(12)), b = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, enc.encode(JSON.stringify({ f: me.peer, n: seq, ...m })))), d = new Uint8Array(12 + b.length); d.set(iv); d.set(b, 12); return d; };
  const post = async (more, all) => { const t = turn; if (!key) return; const d = await seal(more, key); if (t !== turn) return; const o = list().find(q => !q.direct), one = !all && net[o?.via]; if (one?.up) one.send(d); else for (const m of net) m.send(d); };
  const full = (all, more) => { last = Date.now(); post({ p: me.presence, ...more }, all); };
  const soon = () => { if (hold) return; const w = Math.max(0, 70 - (Date.now() - last)); hold = setTimeout(() => { hold = 0; if (far()) full(false); }, w); };
  const add = id => { if (!others.has(id)) others.set(id, { peer: id, sameTab: false, isMe: false, kind: 'viewer', presence: {}, direct: false, heard: Date.now(), n: {} }); seen = true; return others.get(id); };
  const taken = id => list().some(o => o.peer !== id && (o.direct || Date.now() - o.heard < 5000));
  const apply = (o, p, n, whole) => { const q = { ...o.presence }; let ch = false; for (const k of ['l', 'g']) { if (!(k in p) && !whole) continue; if (n !== undefined && !(n > (o.n[k] ?? -1))) continue; o.n[k] = n ?? -1; ch = true; obj(p[k]) ? q[k] = p[k] : delete q[k]; } o.presence = q; return ch; };
  const drop = id => { if (others.delete(id)) fire(); };
  async function got(b, i, t) {
    let m; try { m = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, key, b.subarray(12)))); } catch { return; }
    if (t !== turn || !obj(m) || typeof m.f !== 'string' || m.f === me.peer || m.to && m.to !== me.peer) return; if (m.bye) return drop(m.f);
    if (m.full) { if (!others.size) onFail('room-full'); return; } if (!obj(m.p) || typeof m.n !== 'number') return; if (!others.has(m.f) && taken(m.f)) return post({ full: 1, to: m.f }, true);
    const isNew = !others.has(m.f), o = add(m.f); o.heard = Date.now(); const ch = apply(o, m.p, m.n, true); if (ch || o.via === undefined) o.via = i; if (isNew || m.h) full(true); if (ch || isNew) fire();
  }
  const beat = () => { const now = Date.now(), age = now - born; tick++; for (const m of net) m.beat(); for (const o of list()) if (!o.direct && now - o.heard > 8000) drop(o.peer); if (others.size ? far() : age < 60000 || tick % 5 === 0) full(true, others.size ? {} : { h: 1 }); if (!others.size && age > 9000 && !api.reach() && !warned) { warned = true; onFail('offline'); } onStat(); };
  const wake = () => { if (document.visibilityState === 'visible' && code) { for (const m of net) m.beat(true); full(true, { h: 1 }); } }, bye = () => { if (gone) for (const m of net) m.send(gone); };
  document.addEventListener('visibilitychange', wake); addEventListener('pagehide', bye);
  const api = {
    get code() { return code; }, get seen() { return seen; }, get relayed() { return others.size > 0 && far(); },
    peers: () => [me, ...others.values()], connected: () => true, onPeers: h => { hs.push(h); }, onConnection: h => { setTimeout(() => h(true)); }, onFail: h => { onFail = h; }, onStatus: h => { onStat = h; },
    /** 서로를 찾는 서버에 하나라도 닿았는가 */
    reach: () => net.some(m => m.up) || Object.values(getRelaySockets()).some(w => w?.readyState === 1),
    async presence(p) { const q = { ...me.presence }; for (const k in p) p[k] === null ? delete q[k] : q[k] = p[k]; me.presence = q; seq++; if (list().some(o => o.direct)) tell(p); if (code && far()) soon(); },
    link: () => `${location.origin}${location.pathname}#${code}`,
    async enter(c) { // 코드가 없으면 새 방을 만든다
      await api.exit(); const t = ++turn; code = c || fresh(); born = Date.now(); seen = warned = false; me.peer = hex(crypto.getRandomValues(new Uint8Array(10)));
      try {
        const now = joinRoom({ appId: APP, maxUsers: 2, identity: 'none', relayConfig: { redundancy: 10, warnOnRelayFailure: false }, ...direct }, code); r = now; act = now.makeAction('p');
        act.onMessage((p, { peerId }) => { if (t !== turn || !obj(p) || !others.has(peerId)) return; if (apply(others.get(peerId), p, typeof p.n === 'number' ? p.n : undefined)) fire(); });
        now.onPeerJoin(({ peerId }) => { if (t !== turn || !others.has(peerId) && taken(peerId)) return; add(peerId).direct = true; tell(me.presence, peerId); fire(); });
        now.onPeerLeave(({ peerId }) => { const o = others.get(peerId); if (t !== turn || !o) return; if (o.via === undefined) return drop(peerId); o.direct = false; o.heard = Date.now(); full(true, { h: 1 }); });
        now.onError(e => { if (t !== turn) return; if (e.code === 'peer-connect-failed') seen = true; if (e.code === 'room-full' && !others.size) onFail(e.code); });
        me.peer = (await now.getSelf()).peerId;
      } catch { act = null; }
      if (t !== turn) return;
      const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']), bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(APP), iterations: 60000 }, base, 384));
      const k = await crypto.subtle.importKey('raw', bits.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']); if (t !== turn) return; const g = await seal({ bye: 1 }, k); if (t !== turn) return; key = k; gone = g;
      net = servers.map((u, i) => mqtt(u, 'element-duel/' + hex(bits.slice(0, 16)), b => got(b, i, t), () => { full(true, { h: 1 }); onStat(); })); tick = 0; clearInterval(timer); timer = setInterval(beat, 2000); fire(); return code;
    },
    async exit() { const o = r, n = net; bye(); turn++; clearInterval(timer); clearTimeout(hold); hold = 0; r = act = key = gone = null; net = []; code = ''; others.clear(); for (const m of n) m.close(); if (o) await o.leave().catch(() => {}); },
  };
  return api;
}
