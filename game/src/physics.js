// The physics layer: a matter-js engine, part instantiation, joint formation,
// stress and joint breakage, thrusters and motor wheels, impact events.
import { BREAK_SEP, SNAP, STEP } from './config.js';
import { buildPartBodies, constraintWorldPoint, localPoint, worldOffset, worldPoint } from './materials.js';

const Matter = globalThis.Matter;

/**
 * Create the engine and its bookkeeping. `staticAnchors` are world points
 * (level anchors) that beams and ropes may hang from.
 */
export function createPhysics(staticAnchors) {
  const engine = Matter.Engine.create({ enableSleeping: false });
  engine.constraintIterations = 10;
  engine.gravity.y = 1;
  const phys = {
    engine,
    world: engine.world,
    staticAnchors: staticAnchors || [],
    parts: new Map(),
    joints: [],
    springs: [],
    skippedSprings: 0,
    impacts: [],
    broken: [],
    time: 0,
  };
  Matter.Events.on(engine, 'collisionStart', (event) => {
    for (const pair of event.pairs) {
      const speed = Math.hypot(pair.collision.depth, 0) > 0
        ? Math.max(
          Math.hypot(pair.bodyA.velocity.x, pair.bodyA.velocity.y),
          Math.hypot(pair.bodyB.velocity.x, pair.bodyB.velocity.y),
        )
        : 0;
      if (speed > 1.5) {
        phys.impacts.push({
          x: (pair.bodyA.position.x + pair.bodyB.position.x) / 2,
          y: (pair.bodyA.position.y + pair.bodyB.position.y) / 2,
          speed,
          bodyA: pair.bodyA,
          bodyB: pair.bodyB,
        });
      }
    }
  });
  return phys;
}

export function clearPhysics(phys) {
  Matter.Composite.clear(phys.world, false, true);
  Matter.Engine.clear(phys.engine);
  phys.parts.clear();
  phys.joints = [];
  phys.springs = [];
  phys.skippedSprings = 0;
  phys.impacts = [];
  phys.broken = [];
  phys.time = 0;
}

function nearPoint(x, y, px, py, dist) {
  return Math.hypot(x - px, y - py) <= dist;
}

/**
 * What a rope or spring end can tie to at a world point: a static anchor
 * (world point) or the nearest beam end (a body plus its local offset).
 * Returns { body, point } with body null for a world point, or null.
 */
function findAttachment(phys, beamEnds, x, y) {
  const anchor = phys.staticAnchors.find((a) => nearPoint(x, y, a.x, a.y, SNAP));
  if (anchor) return { body: null, point: { x: anchor.x, y: anchor.y } };
  let best = null;
  let bestDist = SNAP;
  for (const end of beamEnds) {
    const d = Math.hypot(x - end.x, y - end.y);
    if (d < bestDist) {
      bestDist = d;
      best = end;
    }
  }
  if (best) return { body: best.body, point: best.local };
  return null;
}

/**
 * Turn build specs into live bodies. `extra` may carry level bodies
 * (test ball, tower blocks, egg) already added by the level.
 * Returns a map from part id to { spec, bodies, meta }.
 */
export function instantiateParts(phys, specs) {
  const built = new Map();
  const beamEnds = []; // { spec, body, end: 'a'|'b', x, y, local }
  const wheelBodies = [];

  for (const spec of specs) {
    if (spec.kind === 'thruster') continue; // handled as a beam property below
    const made = buildPartBodies(spec, null);
    Matter.Composite.add(phys.world, made.bodies);
    Matter.Composite.add(phys.world, made.constraints);
    built.set(spec.id, { spec, bodies: made.bodies, meta: made.meta, constraints: made.constraints });
    if (spec.kind === 'beam') {
      const { body } = made.meta;
      beamEnds.push({ spec, body, end: 'a', x: spec.x1, y: spec.y1, local: worldOffset(body, spec.x1, spec.y1) });
      beamEnds.push({ spec, body, end: 'b', x: spec.x2, y: spec.y2, local: worldOffset(body, spec.x2, spec.y2) });
    } else if (spec.kind === 'wheel') {
      wheelBodies.push({ spec, body: made.meta.body });
    }
  }

  // Thrusters bolt onto beams: store the thrust vector on the beam body.
  for (const spec of specs) {
    if (spec.kind !== 'thruster') continue;
    const host = built.get(spec.beamId);
    if (!host) continue;
    const { body, len } = host.meta;
    const t = Math.min(1, Math.max(0, spec.t));
    const px = host.spec.x1 + (host.spec.x2 - host.spec.x1) * t;
    const py = host.spec.y1 + (host.spec.y2 - host.spec.y1) * t;
    const local = localPoint(body, px, py);
    body.plugin.thrust = { local, angle: spec.angle, magnitude: 0.0025 * body.mass, specId: spec.id };
  }

  // --- Joints: cluster beam ends that meet, and tie them together. ---
  const joints = [];
  const used = new Set();
  const clusters = [];
  for (let i = 0; i < beamEnds.length; i += 1) {
    if (used.has(i)) continue;
    const cluster = [beamEnds[i]];
    used.add(i);
    for (let j = i + 1; j < beamEnds.length; j += 1) {
      if (used.has(j)) continue;
      if (nearPoint(beamEnds[i].x, beamEnds[i].y, beamEnds[j].x, beamEnds[j].y, SNAP)) {
        cluster.push(beamEnds[j]);
        used.add(j);
      }
    }
    clusters.push(cluster);
  }

  function addJoint(constraint, material) {
    constraint.plugin = constraint.plugin || {};
    constraint.plugin.joint = true;
    constraint.plugin.material = material;
    // A length-0 joint has no rest length, so its break threshold is a
    // separation in pixels, not a fraction of a rest length.
    constraint.plugin.breakSep = BREAK_SEP[material] ?? 14;
    constraint.plugin.stretchTime = 0;
    constraint.plugin.stress = 0;
    joints.push(constraint);
    Matter.Composite.add(phys.world, constraint);
  }

  for (const cluster of clusters) {
    // A static anchor in reach pins the whole cluster to the world.
    const anchor = phys.staticAnchors.find((a) => nearPoint(cluster[0].x, cluster[0].y, a.x, a.y, SNAP));
    if (anchor) {
      for (const end of cluster) {
        addJoint(Matter.Constraint.create({
          pointA: { x: anchor.x, y: anchor.y },
          bodyB: end.body,
          pointB: end.local,
          stiffness: 0.85,
          damping: 0.1,
          length: 0,
        }), end.spec.material);
      }
      continue;
    }
    // Otherwise weld the ends to each other (star around the first end).
    for (let k = 1; k < cluster.length; k += 1) {
      const a = cluster[0];
      const b = cluster[k];
      const material = a.spec.material === 'steel' || b.spec.material === 'steel' ? 'steel' : 'wood';
      addJoint(Matter.Constraint.create({
        bodyA: a.body,
        pointA: a.local,
        bodyB: b.body,
        pointB: b.local,
        stiffness: 0.85,
        damping: 0.1,
        length: 0,
      }), material);
    }
  }

  // Wheels pin to the nearest beam end; otherwise they roll free.
  for (const wheel of wheelBodies) {
    let best = null;
    let bestDist = 26;
    for (const end of beamEnds) {
      const d = Math.hypot(wheel.spec.x - end.x, wheel.spec.y - end.y);
      if (d < bestDist) {
        bestDist = d;
        best = end;
      }
    }
    if (best) {
      const pin = Matter.Constraint.create({
        bodyA: wheel.body,
        pointA: { x: 0, y: 0 },
        bodyB: best.body,
        pointB: best.local,
        stiffness: 0.85,
        damping: 0.05,
        length: 0,
      });
      pin.plugin = { joint: true, material: 'steel', breakSep: 30, stretchTime: 0, stress: 0 };
      joints.push(pin);
      Matter.Composite.add(phys.world, pin);
    }
  }

  // Rope ends pin to the nearest beam end or static anchor; otherwise the
  // rope hangs loose from its attached end.
  for (const spec of specs) {
    if (spec.kind !== 'rope') continue;
    const builtRope = built.get(spec.id);
    const ends = [
      { seg: builtRope.meta.first, x: spec.x1, y: spec.y1 },
      { seg: builtRope.meta.last, x: spec.x2, y: spec.y2 },
    ];
    for (const end of ends) {
      const att = findAttachment(phys, beamEnds, end.x, end.y);
      if (!att) continue;
      const pin = Matter.Constraint.create({
        bodyA: att.body || undefined,
        pointA: att.point,
        bodyB: end.seg,
        pointB: { x: 0, y: 0 },
        stiffness: 0.85,
        damping: 0.05,
        length: 0,
      });
      pin.plugin = { joint: true, material: 'rope', breakSep: BREAK_SEP.rope, stretchTime: 0, stress: 0 };
      joints.push(pin);
      Matter.Composite.add(phys.world, pin);
    }
  }

  // Springs join two parts with a bouncy constraint; both ends must attach,
  // or the spring is skipped (the builder refuses such a placement anyway).
  for (const spec of specs) {
    if (spec.kind !== 'spring') continue;
    const a = findAttachment(phys, beamEnds, spec.x1, spec.y1);
    const b = findAttachment(phys, beamEnds, spec.x2, spec.y2);
    if (!a || !b) {
      phys.skippedSprings += 1;
      continue;
    }
    const rest = Math.hypot(spec.x2 - spec.x1, spec.y2 - spec.y1);
    const spring = Matter.Constraint.create({
      bodyA: a.body || undefined,
      pointA: a.point,
      bodyB: b.body || undefined,
      pointB: b.point,
      stiffness: 0.08,
      damping: 0.15,
      length: rest,
    });
    spring.plugin = { spring: true };
    phys.springs.push({ constraint: spring, a, b, spec });
    Matter.Composite.add(phys.world, spring);
  }

  phys.parts = built;
  phys.joints = joints;
  return built;
}

/** One fixed step: motors, thrusters, engine, then stress and breakage. */
export function stepPhysics(phys, dt) {
  const { engine } = phys;
  // Motor wheels spin; thrusters push.
  for (const body of Matter.Composite.allBodies(engine.world)) {
    if (body.plugin && body.plugin.kind === 'wheel' && body.plugin.motor !== false) {
      Matter.Body.setAngularVelocity(body, 0.55);
    }
    if (body.plugin && body.plugin.thrust) {
      const t = body.plugin.thrust;
      const p = worldPoint(body, t.local.x, t.local.y);
      const fx = Math.cos(t.angle) * t.magnitude;
      const fy = Math.sin(t.angle) * t.magnitude;
      Matter.Body.applyForce(body, p, { x: fx, y: fy });
      body.plugin.thrustFiring = true;
    } else if (body.plugin) {
      body.plugin.thrustFiring = false;
    }
  }
  Matter.Engine.update(engine, dt * 1000);
  phys.time += dt;

  // Stress: how far each joint's two points have pulled apart, in pixels.
  for (const joint of phys.joints) {
    if (!joint.plugin) continue;
    const a = joint.bodyA ? constraintWorldPoint(joint.bodyA, joint.pointA) : joint.pointA;
    const b = joint.bodyB ? constraintWorldPoint(joint.bodyB, joint.pointB) : joint.pointB;
    const sep = Math.hypot(a.x - b.x, a.y - b.y);
    const limit = joint.plugin.breakSep ?? 14;
    joint.plugin.stress = Math.min(1, sep / (limit * 0.6));
    if (sep > limit) {
      joint.plugin.stretchTime += dt;
    } else {
      joint.plugin.stretchTime = Math.max(0, joint.plugin.stretchTime - dt * 2);
    }
    if (joint.plugin.stretchTime > 0.4) {
      Matter.Composite.remove(engine.world, joint);
      phys.broken.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, material: joint.plugin.material });
      joint.plugin.broken = true;
    }
  }
  phys.joints = phys.joints.filter((j) => !(j.plugin && j.plugin.broken));
}

/** Highest stress on any joint of one beam body, for the red tint. */
export function beamStress(phys, body) {
  let stress = 0;
  for (const joint of phys.joints) {
    if (!joint.plugin) continue;
    if (joint.bodyA === body || joint.bodyB === body) stress = Math.max(stress, joint.plugin.stress || 0);
  }
  return stress;
}

export { STEP };
