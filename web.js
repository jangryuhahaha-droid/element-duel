// Claude 밖의 일반 웹사이트에서 쓰는 온라인: 방 코드로 서로를 찾은 뒤 브라우저끼리 직접(WebRTC) 주고받는다.
// game.js 가 Claude 의 room 에서 쓰는 것과 같은 모양(peers, presence, onPeers …)으로 맞춰 둔다.
import { joinRoom } from './vendor/p2p.js';

const APP = 'wonso-duel-web/v1', AB = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', LEN = 5; // 헷갈리는 0 O 1 I L 은 뺀다
export const tidy = s => String(s ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, LEN);
export const good = s => s.length === LEN && [...s].every(c => AB.includes(c));
const fresh = () => { let s = ''; while (s.length < LEN) { const b = crypto.getRandomValues(new Uint8Array(1))[0]; if (b < 248) s += AB[b % 31]; } return s; };
const obj = v => v && typeof v === 'object' && !Array.isArray(v);

export function webRoom(opt = {}) {
  const hs = [], me = { peer: 'me', sameTab: true, isMe: true, kind: 'viewer', presence: {} }, others = new Map();
  let r = null, act = null, code = '', turn = 0, onFail = () => {};
  const fire = () => { for (const h of hs) h({ peers: api.peers() }); }, tell = (p, to) => act?.send(p, to && { target: to }).catch(() => {});
  const api = {
    get code() { return code; },
    peers: () => [me, ...others.values()], connected: () => true, onPeers: h => { hs.push(h); }, onConnection: h => { setTimeout(() => h(true)); }, onFail: h => { onFail = h; },
    async presence(p) { const q = { ...me.presence }; for (const k in p) p[k] === null ? delete q[k] : q[k] = p[k]; me.presence = q; if (others.size) tell(p); },
    link: () => `${location.origin}${location.pathname}#${code}`,
    async enter(c) { // 코드가 없으면 새 방을 만든다
      await api.exit(); const t = ++turn; code = c || fresh(); const now = joinRoom({ appId: APP, maxUsers: 2, identity: 'none', relayConfig: { redundancy: 10, warnOnRelayFailure: false }, ...opt }, code); r = now; act = now.makeAction('p');
      const add = id => { if (!others.has(id)) others.set(id, { peer: id, sameTab: false, isMe: false, kind: 'viewer', presence: {} }); return others.get(id); };
      act.onMessage((p, { peerId }) => { if (t !== turn || !obj(p)) return; const o = add(peerId), q = { ...o.presence }; for (const k of ['l', 'g']) if (k in p) p[k] === null ? delete q[k] : obj(p[k]) && (q[k] = p[k]); o.presence = q; fire(); });
      now.onPeerJoin(({ peerId }) => { if (t !== turn) return; add(peerId); tell(me.presence, peerId); fire(); });
      now.onPeerLeave(({ peerId }) => { if (t !== turn) return; others.delete(peerId); fire(); });
      now.onError(e => { if (t === turn && !others.size) onFail(e.code); });
      const self = await now.getSelf(); if (t !== turn) return; me.peer = self.peerId; fire(); return code;
    },
    async exit() { const o = r; turn++; r = act = null; code = ''; others.clear(); if (o) await o.leave().catch(() => {}); },
  };
  return api;
}
