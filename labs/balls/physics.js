// Физика песочницы: тот же Rapier, те же шаг, притяжение и размер шара, что в игре. Работает и на странице, и у робота
import { boxesOf } from '../../src/engine/boxes.js';
import { DT, G } from '../../src/config.js';
import { K, SIZE } from './grounds.js';

export { DT, G }; export const R = .75;
const [BX, BY, BZ] = SIZE, KICK = 7.8, LOB = { flat: 6.4, up: 9 }, WAIT = 1.2, CALM = .7; // CALM: слабее этого удар уже не отскок, иначе шар дрожал бы на месте
export const bodySize = { crate: [.49, .49, .49], pin: [.24, .7, .24] };

export function createWorld(RAPIER, stage, on = () => {}) {
  const world = new RAPIER.World({ x: 0, y: -G, z: 0 }), map = new Uint8Array(BX * BY * BZ), id = (x, y, z) => x + BX * (y + BY * z), kindOf = new Map(), Max = RAPIER.CoefficientCombineRule.Max, Min = RAPIER.CoefficientCombineRule.Min;
  world.timestep = DT; stage.ground((x0, x1, y0, y1, z0, z1, t) => { for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) map[id(x, y, z)] = t; });
  const at = (x, y, z) => x < 0 || y < 0 || z < 0 || x >= BX || y >= BY || z >= BZ ? 0 : map[id(x, y, z)], group = t => [K.JUMP, K.BUMP, K.PAD, K.HAY].includes(t) ? t : t ? 1 : 0;
  for (const g of [1, K.JUMP, K.BUMP, K.PAD, K.HAY]) for (const [a, b, c, d, e, f] of boxesOf(BX, BY, BZ, (x, y, z) => group(map[id(x, y, z)]) === g)) kindOf.set(world.createCollider(RAPIER.ColliderDesc.cuboid((d - a) / 2, (e - b) / 2, (f - c) / 2).setTranslation((a + d) / 2, (b + e) / 2, (c + f) / 2).setFriction(.8).setRestitution(0)).handle, g);
  const me = { world, map, at, stage, balls: [], props: [], time: 0, won: 0, kicks: 0, falls: 0 };
  for (const [kind, x, y, z] of stage.bodies || []) { const rb = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setLinearDamping(.05).setAngularDamping(.25)); world.createCollider(RAPIER.ColliderDesc.cuboid(...bodySize[kind]).setDensity(kind === 'pin' ? .15 : .3).setFriction(.45).setRestitution(.1), rb); me.props.push({ kind, rb, home: [x, y, z] }); }

  me.add = (spec, [x, y, z] = stage.ball) => {
    const rb = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setCcdEnabled(true).setAngularDamping(.35)), col = world.createCollider(RAPIER.ColliderDesc.ball(R).setRestitution(0).setRestitutionCombineRule(Max), rb);
    const b = { rb, col, home: [x, y, z], air: 0, want: null, touch: new Set(), last: null, hold: 0 }; tune(b, spec); me.balls.push(b); return b;
  };
  function tune(b, spec) { b.spec = spec; b.col.setDensity(spec.rho); b.col.setFriction(spec.grip); b.rb.setGravityScale(spec.pull, true); b.rb.setLinearDamping(spec.drag); } me.tune = tune;
  me.speedOf = (spec, pull, lob) => { const k = .3 + .7 * pull, arc = Math.sqrt(spec.pull); return lob ? { h: LOB.flat * k * spec.speed * arc, up: LOB.up * k * spec.speed * arc } : { h: KICK * k * spec.speed, up: KICK * k * .1 }; }; // навес у всех одной дуги: тяжёлый пролетает её быстро, пляжный медленно
  me.kick = (b, [dx, dz], pull, lob) => { b.want = { dx, dz, pull, lob, left: WAIT }; b.rb.wakeUp(); }; // в воздухе толкать не от чего: толчок ждёт касания
  me.home = b => { const [x, y, z] = b.home; b.rb.setTranslation({ x, y, z }, true); b.rb.setLinvel({ x: 0, y: 0, z: 0 }, true); b.rb.setAngvel({ x: 0, y: 0, z: 0 }, true); b.want = null; b.hold = 0; b.jumped = true; };
  function launch(b) {
    const { dx, dz, pull, lob } = b.want, v = me.speedOf(b.spec, pull, lob); b.want = null; b.rb.setLinvel({ x: dx * v.h, y: v.up, z: dz * v.h }, true); b.rb.setAngvel(lob ? { x: dz * 2, y: 0, z: -dx * 2 } : { x: dz * v.h / R, y: 0, z: -dx * v.h / R }, true); me.kicks++; on('kick', b, { pull });
  }
  me.step = () => {
    for (const b of me.balls) { if (b.want) { if (b.air < .1) launch(b); else if ((b.want.left -= DT) <= 0) b.want = null; } b.v0 = b.rb.linvel(); }
    world.step(); me.time += DT;
    for (const b of me.balls) {
      const now = new Set(); let v = b.rb.linvel(), changed = false, ground = false; world.contactPairsWith(b.col, c => world.contactPair(b.col, c, (m, flipped) => {
        if (!m.numContacts() || Math.min(...Array.from({ length: m.numContacts() }, (_, i) => m.contactDist(i))) > .02) return; const q = m.normal(), s = flipped ? 1 : -1, n = [q.x * s, q.y * s, q.z * s], hit = -(b.v0.x * n[0] + b.v0.y * n[1] + b.v0.z * n[2]), kind = kindOf.get(c.handle), other = c.parent(); if (n[1] > .5) ground = true; now.add(c.handle); // n: от препятствия к шару
        const heavy = !!other && other.isDynamic(), wall = Math.abs(n[1]) < .5; if (hit < CALM) return; let out = v.x * n[0] + v.y * n[1] + v.z * n[2], aim = heavy ? null : hit * b.spec.bounce * (kind === K.PAD || kind === K.HAY ? .4 : 1); // жёлтая площадка и сено мягкие: на них прыгучий шар успокаивается
        if (kind === K.JUMP && n[1] > .7) aim = 11.5 * b.spec.spring * Math.sqrt(b.spec.pull); if (kind === K.BUMP && wall) aim = Math.max(aim, 6.5 * b.spec.spring); // батут и пружинные столбы бросают сами
        if (aim !== null && aim > out) { const d = aim - out; v = { x: v.x + n[0] * d, y: v.y + n[1] * d, z: v.z + n[2] * d }; changed = true; }
        if (!b.touch.has(c.handle) || hit > 1.5) on('hit', b, { n, power: hit, wall, kind, prop: heavy, x: b.rb.translation().x, y: b.rb.translation().y, z: b.rb.translation().z });
      })); if (changed) b.rb.setLinvel(v, true); b.touch = now; b.air = ground ? 0 : b.air + DT;
      const t = b.rb.translation(); if (t.y < -4 || t.x < -6 || t.x > BX + 6 || t.z < -6 || t.z > BZ + 6) { me.falls++; on('fall', b, {}); me.home(b); continue; }
      const p = stage.pad, sp = Math.hypot(v.x, v.y, v.z); b.hold = p && t.x > p[0] && t.x < p[1] && t.z > p[2] && t.z < p[3] && t.y > p[4] && t.y < p[4] + 1.1 && sp < 3 ? b.hold + DT : 0; if (b.hold > .25 && !me.won) { me.won = me.time; on('win', b, {}); }
    }
    for (const o of me.props) if (o.kind === 'pin' && !o.down) { const t = o.rb.translation(), q = o.rb.rotation(), up = 1 - 2 * (q.x * q.x + q.z * q.z); if (up < .7 || t.y < 3.5) { o.down = true; on('pin', me.balls[0], {}); } }
    if (!stage.pad && !me.won && me.props.length && me.props.every(o => o.down)) { me.won = me.time; on('win', me.balls[0], {}); }
  };
  me.free = () => world.free(); return me;
}
