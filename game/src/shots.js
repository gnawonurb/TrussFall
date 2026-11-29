// The screenshot scenes behind ?shot=start|play|end. Each one stages a real
// build and plays the real physics forward a fixed number of steps, so the
// frame is what a short game really looks like.
import { STEP } from './config.js';
import { beamSpec, constraintWorldPoint } from './materials.js';
import { stepPhysics } from './physics.js';
import { spawnConfetti } from './particles.js';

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

function stageStart(world) {
  world.setupLevel(0);
  // Half-built: the deck beam is down and one V strut is up.
  world.builder.specs = [
    beamSpec(556, 612, 824, 612, 'wood'),
    beamSpec(556, 612, 690, 660, 'wood'),
  ];
  return { screen: 'build' };
}

function stagePlay(world) {
  world.setupLevel(0);
  // Segmented wood deck + V struts: the deck joints are the weak point.
  world.builder.specs = [
    beamSpec(556, 612, 650, 612, 'wood'),
    beamSpec(650, 612, 730, 612, 'wood'),
    beamSpec(730, 612, 824, 612, 'wood'),
    beamSpec(556, 612, 690, 660, 'wood'),
    beamSpec(824, 612, 690, 660, 'wood'),
  ];
  world.startTest();
  const pod = world.state.levelState.pod;
  Matter.Body.setVelocity(pod, { x: 7, y: 0 });
  Matter.Body.setAngularVelocity(pod, 7 / 18);
  for (let i = 0; i < 36; i += 1) {
    stepPhysics(world.phys, STEP);
    world.state.testTime += STEP;
  }
  // The deck joints give way: pull the welds between the deck beams out
  // and let the deck fold into the gap.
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
  for (let i = 0; i < 60; i += 1) {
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
    spawnConfetti(world.particles, 640, 240, 90);
  } else {
    world.state.mode = 'test';
  }
  return { screen: won ? 'result' : 'test' };
}

/** Stage the named scene and return the screen to draw over it. */
export function stageShot(name, world) {
  if (name === 'play') return stagePlay(world);
  if (name === 'end') return stageEnd(world);
  return stageStart(world);
}
