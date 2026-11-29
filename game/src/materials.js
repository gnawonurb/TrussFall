// Part definitions: what a build is made of, what it costs, and how each part
// becomes matter-js bodies and constraints when a test starts.
import { BALL_R, BEAM_THICK, COST, ROPE_SEGMENTS, ROPE_SEG_R, WHEEL_R } from './config.js';

const Matter = globalThis.Matter;

let nextPartId = 1;
export function newPartId() {
  return nextPartId++;
}

// One shared negative collision group for all part bodies (beams, ropes,
// wheels, anchors): parts never collide with each other, so beams meeting
// at a joint cannot shove each other apart and snap their welds. Parts
// still collide with the ground, the pod and balls, which are not in the
// group. Balls stay out of the group on purpose — a ball must be able to
// knock a structure down.
const PART_GROUP = Matter.Body.nextGroup(true);

/** Cost of one part spec, in budget points. */
export function partCost(spec) {
  const len = Math.hypot(spec.x2 - spec.x1, spec.y2 - spec.y1);
  if (spec.kind === 'beam') return Math.max(1, Math.ceil((len / 40) * (spec.material === 'steel' ? COST.steelBeam : COST.woodBeam)));
  if (spec.kind === 'rope') return Math.max(1, Math.ceil((len / 40) * COST.rope));
  if (spec.kind === 'spring') return Math.max(1, Math.ceil((len / 40) * COST.spring));
  if (spec.kind === 'wheel') return COST.wheel;
  if (spec.kind === 'thruster') return COST.thruster;
  if (spec.kind === 'ball') return COST.ball;
  if (spec.kind === 'anchor') return COST.anchor;
  return 0;
}

export function beamSpec(x1, y1, x2, y2, material) {
  return { id: newPartId(), kind: 'beam', x1, y1, x2, y2, material };
}
export function ropeSpec(x1, y1, x2, y2) {
  return { id: newPartId(), kind: 'rope', x1, y1, x2, y2 };
}
export function springSpec(x1, y1, x2, y2) {
  return { id: newPartId(), kind: 'spring', x1, y1, x2, y2 };
}
export function wheelSpec(x, y, motor) {
  return { id: newPartId(), kind: 'wheel', x, y, motor: motor !== false };
}
export function thrusterSpec(beamId, t, angle) {
  return { id: newPartId(), kind: 'thruster', beamId, t, angle };
}
export function ballSpec(x, y) {
  return { id: newPartId(), kind: 'ball', x, y };
}
export function anchorSpec(x, y) {
  return { id: newPartId(), kind: 'anchor', x, y };
}

/** Create the matter bodies for one part spec. Returns { bodies, constraints, meta }. */
export function buildPartBodies(spec, joints) {
  if (spec.kind === 'beam') {
    const len = Math.hypot(spec.x2 - spec.x1, spec.y2 - spec.y1);
    const cx = (spec.x1 + spec.x2) / 2;
    const cy = (spec.y1 + spec.y2) / 2;
    const angle = Math.atan2(spec.y2 - spec.y1, spec.x2 - spec.x1);
    const steel = spec.material === 'steel';
    const body = Matter.Bodies.rectangle(cx, cy, len, BEAM_THICK, {
      angle,
      density: steel ? 0.0025 : 0.0012,
      friction: 0.5,
      frictionStatic: 0.7,
      restitution: 0.05,
      chamfer: { radius: 2 },
      collisionFilter: { group: PART_GROUP },
    });
    body.plugin.partId = spec.id;
    body.plugin.kind = 'beam';
    body.plugin.material = spec.material;
    return { bodies: [body], constraints: [], meta: { body, len, angle, cx, cy } };
  }
  if (spec.kind === 'ball') {
    const body = Matter.Bodies.circle(spec.x, spec.y, BALL_R, {
      density: 0.006,
      friction: 0.4,
      frictionStatic: 0.6,
      restitution: 0.55,
    });
    body.plugin.partId = spec.id;
    body.plugin.kind = 'ball';
    return { bodies: [body], constraints: [], meta: { body } };
  }
  if (spec.kind === 'wheel') {
    const body = Matter.Bodies.circle(spec.x, spec.y, WHEEL_R, {
      density: 0.003,
      friction: 0.9,
      frictionStatic: 1.0,
      restitution: 0.2,
      collisionFilter: { group: PART_GROUP },
    });
    body.plugin.partId = spec.id;
    body.plugin.kind = 'wheel';
    return { bodies: [body], constraints: [], meta: { body } };
  }
  if (spec.kind === 'anchor') {
    const body = Matter.Bodies.circle(spec.x, spec.y, 6, { isStatic: true, collisionFilter: { group: PART_GROUP } });
    body.plugin.partId = spec.id;
    body.plugin.kind = 'anchor';
    return { bodies: [body], constraints: [], meta: { body } };
  }
  if (spec.kind === 'rope') {
    const bodies = [];
    const constraints = [];
    const n = ROPE_SEGMENTS;
    const dx = (spec.x2 - spec.x1) / n;
    const dy = (spec.y2 - spec.y1) / n;
    let prev = null;
    for (let i = 0; i <= n; i += 1) {
      const seg = Matter.Bodies.circle(spec.x1 + dx * i, spec.y1 + dy * i, ROPE_SEG_R, {
        density: 0.0004,
        friction: 0.3,
        collisionFilter: { group: PART_GROUP },
      });
      seg.plugin.partId = spec.id;
      seg.plugin.kind = 'rope';
      seg.plugin.segIndex = i;
      bodies.push(seg);
      if (prev) {
        constraints.push(Matter.Constraint.create({
          bodyA: prev,
          bodyB: seg,
          stiffness: 0.9,
          damping: 0.05,
          length: Math.hypot(dx, dy),
        }));
      }
      prev = seg;
    }
    return { bodies, constraints, meta: { first: bodies[0], last: bodies[bodies.length - 1] } };
  }
  if (spec.kind === 'spring') {
    // A spring is one bouncy constraint; its endpoints are resolved to joints
    // by the physics layer, so it has no bodies of its own.
    return { bodies: [], constraints: [], meta: { spring: true } };
  }
  return { bodies: [], constraints: [], meta: {} };
}

/** World offset of a point from a body's centre (NOT rotated into the
 * body's local frame). Matter's Constraint keeps pointA/pointB as world
 * offsets and rotates them itself as the body turns, so a constraint
 * point must be this raw delta — passing the rotated local offset makes
 * the solver see the pin tens of pixels from the real joint and tear the
 * structure apart. */
export function worldOffset(body, wx, wy) {
  return { x: wx - body.position.x, y: wy - body.position.y };
}

/** World position of a constraint point: the body centre plus the point,
 * with no extra rotation (the solver already tracks the body's angle). */
export function constraintWorldPoint(body, point) {
  if (!body) return point;
  return { x: body.position.x + point.x, y: body.position.y + point.y };
}

/** Local offset of a world point on a body (for constraint pointA/pointB). */
export function localPoint(body, wx, wy) {
  const cos = Math.cos(-body.angle);
  const sin = Math.sin(-body.angle);
  const dx = wx - body.position.x;
  const dy = wy - body.position.y;
  return { x: dx * cos - dy * sin, y: dx * sin + dy * cos };
}

/** World position of a local point on a body. */
export function worldPoint(body, lx, ly) {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  return { x: body.position.x + lx * cos - ly * sin, y: body.position.y + lx * sin + ly * cos };
}
