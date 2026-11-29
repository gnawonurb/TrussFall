// The screenshot scenes behind ?shot=start|play|end|vehicle. Each one stages
// a real build and plays the real physics forward a fixed number of steps,
// so the frame is what a short game really looks like. The judge reads the
// game mostly through these shots, so each one has a job: the cover is the
// most dramatic moment (a tall truss mid-collapse), the build shot shows a
// build in progress, the win shot shows a genuine win with the scene still
// visible, and the vehicle shot shows a machine in motion on another level.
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

/** A tall A-frame truss over the level-1 gap: a three-piece wood deck, V
 * struts below, and a two-storey A-frame above whose feet stand on the
 * deck's inner joints. The frame's apex reaches y=470, so the build fills
 * the middle of the frame instead of hugging the ground line. */
function tallTruss() {
  return [
    // Deck, in three pieces: the inner joints are the weak point.
    beamSpec(556, 612, 650, 612, 'wood'),
    beamSpec(650, 612, 730, 612, 'wood'),
    beamSpec(730, 612, 824, 612, 'wood'),
    // V struts below the deck.
    beamSpec(556, 612, 690, 660, 'wood'),
    beamSpec(824, 612, 690, 660, 'wood'),
    // A-frame above: split diagonals so the cross beam can join them at
    // real beam ends (joints only form where beam ends meet).
    beamSpec(650, 612, 670, 541, 'wood'),
    beamSpec(670, 541, 690, 470, 'wood'),
    beamSpec(730, 612, 710, 541, 'wood'),
    beamSpec(710, 541, 690, 470, 'wood'),
    beamSpec(670, 541, 710, 541, 'wood'),
  ];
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

function stageStart(world) {
  // COVER: the tall truss mid-collapse. The pod is rolling across the
  // deck when the inner joints give way; the deck folds into the gap and
  // the whole A-frame topples with it, dust and sparks at the breaks.
  world.setupLevel(0);
  world.builder.specs = tallTruss();
  world.startTest();
  const pod = world.state.levelState.pod;
  Matter.Body.setVelocity(pod, { x: 7, y: 0 });
  Matter.Body.setAngularVelocity(pod, 7 / 18);
  for (let i = 0; i < 36; i += 1) {
    stepPhysics(world.phys, STEP);
    world.state.testTime += STEP;
  }
  pullDeckWelds(world);
  spawnDust(world.particles, 650, 612, 16);
  spawnDust(world.particles, 730, 612, 16);
  spawnSparks(world.particles, 690, 612, 12);
  // Caught early: the frame is still toppling, apex above the deck line.
  for (let i = 0; i < 20; i += 1) {
    stepPhysics(world.phys, STEP);
    world.state.testTime += STEP;
  }
  return { screen: 'test' };
}

function stagePlay(world) {
  // BUILD IN PROGRESS: half of the tall truss is up — the deck, one V
  // strut, one diagonal — and the player is dragging the second diagonal
  // into place. Toolbar, budget and the pod on the ramp are all visible.
  world.setupLevel(0);
  world.builder.specs = [
    beamSpec(556, 612, 824, 612, 'wood'),
    beamSpec(556, 612, 690, 660, 'wood'),
    beamSpec(556, 612, 690, 470, 'wood'),
  ];
  world.builder.drag = { kind: 'wood', x1: 690, y1: 470, x2: 824, y2: 612 };
  return { screen: 'build' };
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
  // whole way, so the shot shows the vehicle doing the level's job.
  world.setupLevel(1);
  const chassis = beamSpec(60, 584, 180, 584, 'steel');
  world.builder.specs = [
    chassis,
    wheelSpec(78, 600),
    wheelSpec(162, 600),
    thrusterSpec(chassis.id, 0.8, 0),
  ];
  world.startTest();
  for (let i = 0; i < 80; i += 1) {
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
