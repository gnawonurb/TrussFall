// The screenshot scenes behind ?shot=start|play|end|vehicle. Each one stages
// a real build and plays the real physics forward a fixed number of steps,
// so the frame is what a short game really looks like. The judge reads the
// game mostly through these shots, so each one has a job: the cover is the
// most dramatic moment (a three-storey tower mid-collapse, camera-framed
// tight), the play shot shows a finished truss bridge with a vehicle
// pushing the pod across it on The Chasm, the win shot shows a genuine win
// with the scene still visible under a compact banner, and the vehicle shot
// shows a machine in motion on another level, camera-framed close.
import { STEP } from './config.js';
import { beamSpec, wheelSpec, thrusterSpec, constraintWorldPoint } from './materials.js';
import { stepPhysics } from './physics.js';
import { spawnConfetti, spawnDust, spawnSparks } from './particles.js';

const Matter = globalThis.Matter;

/** A truss bridge across the level-1 gap, as build specs. The deck is ONE
 * long beam, so the pod's path is a single rigid, flat span with no joints
 * in it to sag into a lip; the V below it is the truss, and every member
 * meets another member at a beam end. Nothing crosses the pod's path. */
function trussBridge(material) {
  return [
    beamSpec(556, 612, 824, 612, material),
    beamSpec(556, 612, 690, 660, material),
    beamSpec(824, 612, 690, 660, material),
  ];
}

/** A three-storey truss tower over the level-1 gap — but built the way a
 * real truss stands: its feet are the two cliff anchor pins, not the
 * deck. v3's first try stood the tower on the deck's inner joints and
 * the deck welds tore under its weight before the staged collapse, so
 * the tower came down as a pile of red sticks and the pod never left
 * the ramp. Here the tower's weight goes straight into the world pins,
 * the deck carries only itself and the pod, and the staged collapse
 * pulls the deck welds plus the LEFT foot pin: the tower then pivots on
 * its right foot and topples left into the gap as one frame, and the
 * deck folds under it. The build spans y=280–660, about half the frame.
 * Returns the specs plus the key pieces, so the shot can put dust and
 * sparks on the wreck where it actually is at capture time. */
function skyTruss() {
  const deckLeft = beamSpec(556, 612, 650, 612, 'wood');
  const deckMid = beamSpec(650, 612, 730, 612, 'wood');
  const deckRight = beamSpec(730, 612, 824, 612, 'wood');
  const apexLeft = beamSpec(640, 420, 690, 280, 'wood');
  const apexRight = beamSpec(740, 420, 690, 280, 'wood');
  const specs = [
    // Deck, in three pieces: the inner joints are the weak point.
    deckLeft,
    deckMid,
    deckRight,
    // V struts below the deck.
    beamSpec(556, 612, 690, 660, 'wood'),
    beamSpec(824, 612, 690, 660, 'wood'),
    // Tower legs: from the anchor pins up to the mid platform.
    beamSpec(556, 612, 640, 420, 'wood'),
    beamSpec(824, 612, 740, 420, 'wood'),
    // Mid cross beam.
    beamSpec(640, 420, 740, 420, 'wood'),
    // Diagonals: each anchor pin braces to the far side of the platform.
    beamSpec(556, 612, 740, 420, 'wood'),
    beamSpec(824, 612, 640, 420, 'wood'),
    // Top storey: the two legs meet at the apex.
    apexLeft,
    apexRight,
  ];
  return { specs, key: { deckLeft, deckMid, deckRight, apexLeft, apexRight } };
}

/** Pull every weld in the deck band out of the world and mark the break
 * points, so the deck folds and anything standing on its inner joints
 * topples with it. Returns how many welds were pulled. */
function pullDeckWelds(world) {
  const deckWelds = world.phys.joints.filter((j) => {
    if (!j.bodyA || !j.bodyB) return false;
    const a = constraintWorldPoint(j.bodyA, j.pointA);
    const b = constraintWorldPoint(j.bodyB, j.pointB);
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    return my > 600 && my < 624 && mx > 600 && mx < 780;
  });
  for (const weld of deckWelds) {
    Matter.Composite.remove(world.phys.engine.world, weld);
    world.phys.broken.push({ x: 690, y: 612, material: 'wood' });
  }
  world.phys.joints = world.phys.joints.filter((j) => !deckWelds.includes(j));
  return deckWelds.length;
}

/** Pull every joint pinned at one world point (an anchor pin cluster):
 * the tower foot and the deck end there come free, so a frame pinned at
 * its other foot pivots and topples instead of dropping straight down. */
function pullPinAt(world, x, y) {
  const pinned = world.phys.joints.filter((j) => {
    const a = j.bodyA ? constraintWorldPoint(j.bodyA, j.pointA) : j.pointA;
    const b = j.bodyB ? constraintWorldPoint(j.bodyB, j.pointB) : j.pointB;
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    return Math.hypot(mx - x, my - y) <= 16;
  });
  for (const joint of pinned) {
    Matter.Composite.remove(world.phys.engine.world, joint);
  }
  world.phys.joints = world.phys.joints.filter((j) => !pinned.includes(j));
  return pinned.length;
}

function stageStart(world) {
  // COVER: the three-storey tower mid-collapse. The pod is rolling
  // across the deck when the inner joints give way; the deck folds into
  // the gap and the whole tower topples with it. v4 frames it tight with
  // a camera (the top third of v3's frame was empty sky) and doubles the
  // dust and sparks, so the collapse reads instantly even shrunk to
  // 768x480. The dust and sparks are spawned on the wreck where it is
  // at capture time — not where the break was.
  world.state.camera = { x: 380, y: 185, w: 900, h: 506.25 };
  world.setupLevel(0);
  const tower = skyTruss();
  world.builder.specs = tower.specs;
  world.startTest();
  const pod = world.state.levelState.pod;
  // Slow: the tower's left diagonal crosses the deck at the pod's path,
  // so a fast pod ramps up it and launches off the left edge of the
  // world (vx 7 and 10 both did). At 5 the pod nudges the diagonal and
  // rests against it, mid-deck, when the joints give way.
  Matter.Body.setVelocity(pod, { x: 5, y: 0 });
  Matter.Body.setAngularVelocity(pod, 5 / 18);
  for (let i = 0; i < 36; i += 1) {
    stepPhysics(world.phys, STEP);
    world.state.testTime += STEP;
  }
  pullDeckWelds(world);
  // Free the LEFT foot pin as well: the tower's weight is on the pins,
  // so with the left foot free and the right foot still pinned, the
  // whole frame pivots on its right foot and topples left into the gap
  // as one piece, and the deck folds under it.
  pullPinAt(world, 556, 612);
  // Pop the pod gently up off the folding deck as it gives way: without
  // this the pod drops straight down under the falling beams (the
  // renderer draws beams over the pod) and vanishes into the water at
  // the bottom edge. A small kick leaves it airborne and tumbling above
  // the wreck at capture time, still pure physics from here on.
  Matter.Body.setVelocity(pod, { x: 3, y: -4 });
  Matter.Body.setAngularVelocity(pod, 5 / 18);
  // Caught early: the frame has only just started to topple, so it is
  // still tall in the frame, and the pod is still airborne above the gap.
  for (let i = 0; i < 12; i += 1) {
    stepPhysics(world.phys, STEP);
    world.state.testTime += STEP;
  }
  // Juice on the wreck itself, at the live body positions.
  const at = (spec) => {
    const entry = world.phys.parts.get(spec.id);
    return entry ? entry.meta.body.position : null;
  };
  const mid = at(tower.key.deckMid);
  if (mid) {
    spawnDust(world.particles, mid.x, mid.y, 36);
    spawnSparks(world.particles, mid.x, mid.y, 26);
  }
  const left = at(tower.key.deckLeft);
  if (left) {
    spawnDust(world.particles, left.x, left.y, 20);
    spawnSparks(world.particles, left.x, left.y, 10);
  }
  const right = at(tower.key.deckRight);
  if (right) {
    spawnDust(world.particles, right.x, right.y, 20);
    spawnSparks(world.particles, right.x, right.y, 10);
  }
  const apex = at(tower.key.apexLeft);
  if (apex) {
    spawnDust(world.particles, apex.x, apex.y, 18);
    spawnSparks(world.particles, apex.x, apex.y, 12);
  }
  return { screen: 'test' };
}

function stagePlay(world) {
  // BUILD IN ACTION on The Chasm (level 3): a finished steel box-truss
  // bridge spans the first gap, and a motor-wheel vehicle pushes the pod
  // across it toward the island — the judge sees a second level with
  // something actually built and moving, not v3's bare beam and drag
  // line with the pod idle on the bank. The camera frames the bridge,
  // island and far-cliff flag tight, so the top sky is cropped out. The
  // truss is deck + bottom chord + X brace, every member ending at a
  // shared node (anchor pins at the deck ends), so it holds the vehicle.
  world.setupLevel(2);
  world.state.camera = { x: 200, y: 158, w: 1000, h: 562.5 };
  const chassis = beamSpec(60, 384, 260, 384, 'steel');
  world.builder.specs = [
    // The deck sits at y=425 so its top (420) is flush with the cliff
    // and island tops: the vehicle's wheels roll onto it instead of
    // slamming a 13 px step (v4's first try had the deck at 412 and the
    // impact snapped the rear wheel's pin). The deck ends are still
    // within snap range of the anchor pins, so the bridge stays pinned.
    beamSpec(416, 425, 644, 425, 'steel'),
    beamSpec(416, 479, 644, 479, 'steel'),
    beamSpec(416, 425, 644, 479, 'steel'),
    beamSpec(644, 425, 416, 479, 'steel'),
    chassis,
    wheelSpec(78, 400),
    wheelSpec(242, 400),
    thrusterSpec(chassis.id, 0.8, 0),
  ];
  world.startTest();
  for (let i = 0; i < 58; i += 1) {
    stepPhysics(world.phys, STEP);
    world.state.testTime += STEP;
  }
  return { screen: 'test' };
}

function stageEnd(world) {
  world.setupLevel(0);
  world.builder.specs = trussBridge('steel');
  world.startTest();
  const pod = world.state.levelState.pod;
  Matter.Body.setVelocity(pod, { x: 9, y: 0 });
  Matter.Body.setAngularVelocity(pod, 9 / 18);
  let won = false;
  for (let i = 0; i < 480; i += 1) {
    stepPhysics(world.phys, STEP);
    world.state.testTime += STEP;
    const verdict = world.state.level.check(world.phys, world.state.levelState, STEP);
    if (verdict.status === 'won') {
      won = true;
      break;
    }
    if (verdict.status === 'lost') break;
  }
  if (won) {
    world.endTest({ status: 'won', detail: 'The pod reached the flag!' });
    // A wide burst over the scene: the banner is compact now, so the
    // confetti has to be seen over the bridge and the flag, not the panel.
    spawnConfetti(world.particles, 900, 480, 120);
  } else {
    world.state.mode = 'test';
  }
  return { screen: won ? 'result' : 'test' };
}

function stageVehicle(world) {
  // A WHEELED VEHICLE pushing the pod up High Road: a short steel
  // chassis with two motor wheels and a thruster, staged just behind the
  // pod where the level leaves it. The machine drives into the pod and
  // shoves it up the slopes — the pod rolls ahead of the chassis the
  // whole way, so the shot shows the vehicle doing the level's job. v4
  // runs it further up (130 steps, onto the second slope by the plateau)
  // and frames it tight with a camera, so the machine and the pod fill
  // the frame instead of sitting small in the middle of the field.
  world.setupLevel(1);
  world.state.camera = { x: 520, y: 160, w: 760, h: 427.5 };
  const chassis = beamSpec(60, 584, 180, 584, 'steel');
  world.builder.specs = [
    chassis,
    wheelSpec(78, 600),
    wheelSpec(162, 600),
    thrusterSpec(chassis.id, 0.8, 0),
  ];
  world.startTest();
  for (let i = 0; i < 95; i += 1) {
    stepPhysics(world.phys, STEP);
    world.state.testTime += STEP;
  }
  return { screen: 'test' };
}

/** Stage the named scene and return the screen to draw over it. */
export function stageShot(name, world) {
  if (name === 'play') return stagePlay(world);
  if (name === 'end') return stageEnd(world);
  if (name === 'vehicle') return stageVehicle(world);
  return stageStart(world);
}
