// 보관함: 나중에 얼음 원소를 만들 때 쓸 기술과 효과. 지금 게임에서는 불러오지 않는다.
// 쓰려면 game.js 에서 import 하고 EL, ACT, SPEC, COMBO, CAST 에 'ice' 원소를 더한다.
import { T, V, pbr, part, rnd } from './gfx.js';
export const ICE = { c: '#9fdcff', ec: '#a5dcf7', sk: [
  ['얼음창 연타', '두 번 던지고 세 갈래로 마무리. 세 번 치고 쉬어요', 2.4],
  ['빙결', '맞은 상대의 발을 얼려 묶어요', 6], null, null,
  ['얼음길', '미끄러지며 길을 얼려요', 4], null] };
export const SPEC = { spear: { v: 61, d: 10.4, r: .2 }, freeze: { v: 30, d: 14, r: .4, freeze: 1.3 } };
export const iceM = pbr('#a5dcf7', { rough: .06, sss: '#5fc4ff', sk: 1, rim: '#d9f4ff', rk: 1.4, em: '#2a86c4', ei: .6 }); iceM.flatShading = true;
const gem = new T.OctahedronGeometry(1, 0);
/** 얼음창. big 이면 둘레에 작은 창 네 개가 붙은 빙결 */
export function spear(big) { const g = new T.Group(), a = new T.Mesh(gem, iceM); a.scale.set(.08, .08, .62); g.add(a); if (big) { a.scale.set(.2, .2, .6); for (let i = 0; i < 4; i++) { const b = new T.Mesh(gem, iceM); b.scale.set(.07, .07, .34); b.position.set(Math.cos(i * 1.57) * .2, Math.sin(i * 1.57) * .2, .15); g.add(b); } } return g; }
/** 몸을 덮는 얼음 덩어리 (boulder(1, 4, 2) 에 입힌다) */
export const blockM = () => pbr('#bfe8fb', { alpha: .45, rough: .08, sss: '#6cc8ff', rim: '#e6f8ff', rk: .8 });
/** 바닥에 깔리는 얼음길 재질 */
export const pathM = puff => new T.MeshStandardMaterial({ map: puff, color: '#bfe8f8', roughness: .08, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
export const frost = p => part(p.x, p.y, p.z, rnd(-.4, .4), rnd(-.4, .4), rnd(-.4, .4), '#bfeaff', .16, .35, { k: 2, a: .6 });
/** 아이콘: 얼음창, 눈꽃 (icons.js 와 같은 48 x 48 그림) */
export const GLYPH = { spear: 'M46 2L37 22 17 35 13 31 26 11z M12 34l2 2-11 10z', flake: 'M24 24V3M24 13l-6-6M24 13l6-6' };
