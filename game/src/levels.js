// The four scenes of TrussFall: three challenges, one goal each — carry the
// cargo pod across the terrain to the flag — plus a free sandbox. Each level
// builds its static scenery and the pod, then judges the test with check().
const Matter = globalThis.Matter;

const GROUND_Y = 620;

function staticRect(x, y, w, h, label) {
  const body = Matter.Bodies.rectangle(x, y, w, h, { isStatic: true, friction: 0.9 });
  body.plugin.kind = label || 'ground';
  return body;
}

/** The cargo pod: a round capsule the player must carry to the flag. */
function makePod(x, y) {
  const pod = Matter.Bodies.circle(x, y, 18, {
    density: 0.0015,
    friction: 0.1,
    frictionStatic: 0.4,
    frictionAir: 0.002,
    restitution: 0.3,
  });
  pod.plugin.kind = 'pod';
  return pod;
}

/** Shared win/lose check for the pod-carry challenges. */
function podCheck(phys, state, dt, startX) {
  const pod = state.pod;
  const z = state.flagZone;
  if (pod.position.x > z.x && pod.position.x < z.x + z.w
    && pod.position.y > z.y && pod.position.y < z.y + z.h) {
    return { status: 'won', detail: 'The pod reached the flag!' };
  }
  if (pod.position.y > 690) return { status: 'lost', detail: 'The pod fell into the water.' };
  const speed = Math.hypot(pod.velocity.x, pod.velocity.y);
  if (phys.time > 1 && speed < 0.3) {
    state.stuckTime += dt;
    if (state.stuckTime > 3) return { status: 'lost', detail: 'The pod got stuck.' };
  } else {
    state.stuckTime = 0;
  }
  return { status: null, progress: Math.max(0, Math.min(1, (pod.position.x - startX) / (z.x - startX))) };
}

export const LEVELS = [
  {
    id: 'crossing',
    name: 'First Crossing',
    tab: 'Crossing',
    budget: 120,
    goalText: 'Carry the pod across the gap and into the flag zone.',
    hint: 'Anchor beams to the yellow pins on both cliffs. One long beam makes a flat deck — joints sag.',
    setup(phys) {
      const left = staticRect(280, GROUND_Y + 50, 560, 100, 'ground');
      const right = staticRect(1050, GROUND_Y + 50, 460, 100, 'ground');
      const ramp = staticRect(470, 585, 160, 16, 'ground');
      Matter.Body.setAngle(ramp, 0.35);
      ramp.friction = 0.3;
      Matter.Composite.add(phys.world, [left, right, ramp]);
      const pod = makePod(472, 556);
      Matter.Composite.add(phys.world, pod);
      Matter.Body.setVelocity(pod, { x: 6, y: 0 });
      Matter.Body.setAngularVelocity(pod, 6 / 18);
      return {
        grounds: [
          { x: 0, y: GROUND_Y, w: 560, h: 100 },
          { x: 820, y: GROUND_Y, w: 460, h: 100 },
        ],
        ramp: { x: 470, y: 585, w: 160, angle: 0.35 },
        water: { x: 560, y: 690, w: 260, h: 30 },
        anchors: [{ x: 556, y: 612 }, { x: 824, y: 612 }],
        flag: { x: 1110, y: 620 },
        flagZone: { x: 1060, y: 520, w: 120, h: 100 },
        pod,
        stuckTime: 0,
      };
    },
    check(phys, state, dt) {
      return podCheck(phys, state, dt, 470);
    },
  },
  {
    id: 'highroad',
    name: 'High Road',
    tab: 'High Road',
    budget: 140,
    goalText: 'Drive the pod up the slopes to the flag on the high plateau.',
    hint: 'The pod has no push here — build it a vehicle: motor wheels, thrusters, or a ramp to roll down.',
    setup(phys) {
      const ground = staticRect(250, GROUND_Y + 50, 500, 100, 'ground');
      const ledge = staticRect(760, 550, 120, 100, 'ground');
      const plateau = staticRect(1130, 430, 300, 100, 'ground');
      const slope1 = staticRect(600, 560, 233, 16, 'ground');
      Matter.Body.setAngle(slope1, -0.5404);
      const slope2 = staticRect(900, 440, 200, 16, 'ground');
      Matter.Body.setAngle(slope2, -0.6435);
      Matter.Composite.add(phys.world, [ground, ledge, plateau, slope1, slope2]);
      const pod = makePod(200, 600);
      Matter.Composite.add(phys.world, pod);
      return {
        grounds: [
          { x: 0, y: GROUND_Y, w: 500, h: 100 },
          { x: 700, y: 500, w: 120, h: 100 },
          { x: 980, y: 380, w: 300, h: 100 },
        ],
        slopes: [
          { x: 600, y: 560, w: 233, angle: -0.5404 },
          { x: 900, y: 440, w: 200, angle: -0.6435 },
        ],
        anchors: [{ x: 200, y: 612 }, { x: 460, y: 612 }, { x: 760, y: 492 }],
        flag: { x: 1140, y: 380 },
        flagZone: { x: 1080, y: 280, w: 120, h: 100 },
        pod,
        stuckTime: 0,
      };
    },
    check(phys, state, dt) {
      return podCheck(phys, state, dt, 200);
    },
  },
  {
    id: 'chasm',
    name: 'The Chasm',
    tab: 'The Chasm',
    budget: 130,
    goalText: 'Two gaps, one island. Get the pod to the flag on the far cliff.',
    hint: 'A long bridge, a flying machine, or both. Mind the water below.',
    setup(phys) {
      const left = staticRect(210, 470, 420, 100, 'ground');
      const island = staticRect(700, 470, 120, 100, 'ground');
      const right = staticRect(1130, 470, 300, 100, 'ground');
      Matter.Composite.add(phys.world, [left, island, right]);
      const pod = makePod(300, 400);
      Matter.Composite.add(phys.world, pod);
      Matter.Body.setVelocity(pod, { x: 5, y: 0 });
      Matter.Body.setAngularVelocity(pod, 5 / 18);
      return {
        grounds: [
          { x: 0, y: 420, w: 420, h: 100 },
          { x: 640, y: 420, w: 120, h: 100 },
          { x: 980, y: 420, w: 300, h: 100 },
        ],
        water: { x: 420, y: 690, w: 560, h: 30 },
        anchors: [{ x: 416, y: 412 }, { x: 644, y: 412 }, { x: 756, y: 412 }, { x: 976, y: 412 }],
        flag: { x: 1140, y: 420 },
        flagZone: { x: 1080, y: 320, w: 120, h: 100 },
        pod,
        stuckTime: 0,
      };
    },
    check(phys, state, dt) {
      return podCheck(phys, state, dt, 300);
    },
  },
  {
    id: 'sandbox',
    name: 'Free Sandbox',
    tab: 'Sandbox',
    budget: Infinity,
    goalText: 'No budget, no goal. Build anything, break everything.',
    hint: 'Spawn balls and boxes, build wild machines, flip the gravity.',
    setup(phys) {
      const ground = staticRect(640, GROUND_Y + 50, 1280, 100, 'ground');
      const wallL = staticRect(6, 360, 12, 720, 'ground');
      const wallR = staticRect(1274, 360, 12, 720, 'ground');
      Matter.Composite.add(phys.world, [ground, wallL, wallR]);
      return {
        grounds: [{ x: 0, y: GROUND_Y, w: 1280, h: 100 }],
        anchors: [{ x: 200, y: 612 }, { x: 640, y: 612 }, { x: 1080, y: 612 }],
      };
    },
    check() {
      return { status: null, progress: 0 };
    },
  },
];
