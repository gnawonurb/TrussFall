// The game state machine: build mode, test mode, result. Owns the physics
// engine, the builder, particles and audio, and routes input to the toolbar,
// the top bar and the play field.
import { FIELD, STEP, TEST_TIME_LIMIT, TOOLS } from './config.js';
import { createPhysics, clearPhysics, instantiateParts, stepPhysics } from './physics.js';
import { createBuilder } from './builder.js';
import { createParticles, spawnConfetti, spawnDust, spawnFlame, spawnSparks, updateParticles } from './particles.js';
import { createAudio } from './audio.js';
import { LEVELS } from './levels.js';
import { LAYOUT, tabRect, toolSlotRect } from './render.js';

const Matter = globalThis.Matter;
const STARS_KEY = 'trussfall-stars-v1';

function loadStars() {
  try {
    return JSON.parse(window.localStorage.getItem(STARS_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveStars(stars) {
  try {
    window.localStorage.setItem(STARS_KEY, JSON.stringify(stars));
  } catch {
    // Storage off: stars last this visit only.
  }
}

function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export function createWorld(random) {
  const phys = createPhysics([]);
  const builder = createBuilder();
  const particles = createParticles();
  const audio = createAudio();

  const state = {
    levels: LEVELS,
    levelIndex: 0,
    level: LEVELS[0],
    levelState: null,
    mode: 'build', // 'build' | 'test' | 'result'
    specsByLevel: {},
    snapshot: null,
    testTime: 0,
    progress: 0,
    result: null,
    muted: false,
    gravity: 'earth',
    shake: 0,
    time: 0,
    stars: loadStars(),
    phys,
    builder,
    particles,
  };

  function setupLevel(index) {
    state.levelIndex = index;
    state.level = LEVELS[index];
    clearPhysics(phys);
    state.levelState = state.level.setup(phys);
    phys.staticAnchors = state.levelState.anchors || [];
    const saved = state.specsByLevel[state.level.id];
    builder.specs = saved ? JSON.parse(JSON.stringify(saved)) : [];
    builder.resetUndo();
    state.mode = 'build';
    state.result = null;
    state.testTime = 0;
    state.progress = 0;
  }

  function keepSpecs() {
    state.specsByLevel[state.level.id] = JSON.parse(JSON.stringify(builder.specs));
  }

  function startTest() {
    keepSpecs();
    state.snapshot = builder.snapshot();
    clearPhysics(phys);
    state.levelState = state.level.setup(phys);
    phys.staticAnchors = state.levelState.anchors || [];
    instantiateParts(phys, builder.specs);
    state.mode = 'test';
    state.testTime = 0;
    state.progress = 0;
    state.result = null;
    audio.unlock();
  }

  function endTest(verdict) {
    state.mode = 'result';
    const cost = builder.totalCost();
    let stars = 0;
    if (verdict.status === 'won') {
      stars = 1;
      if (state.level.budget !== Infinity && cost <= state.level.budget * 0.6) stars += 1;
      if (state.testTime <= 8) stars += 1;
      stars = Math.min(3, stars);
      const best = state.stars[state.level.id] || 0;
      if (stars > best) {
        state.stars[state.level.id] = stars;
        saveStars(state.stars);
      }
      // Confetti over the bridge and over the flag, where the win happened.
      spawnConfetti(particles, 690, 480, 60);
      spawnConfetti(particles, 1110, 480, 60);
      audio.win();
    } else {
      audio.pop();
    }
    state.result = {
      status: verdict.status,
      detail: verdict.detail || '',
      stars,
      cost,
      budget: state.level.budget,
      testTime: state.testTime,
    };
  }

  function backToBuild() {
    if (state.snapshot) builder.restore(state.snapshot);
    clearPhysics(phys);
    state.levelState = state.level.setup(phys);
    phys.staticAnchors = state.levelState.anchors || [];
    state.mode = 'build';
    state.result = null;
    state.testTime = 0;
    state.progress = 0;
  }

  function handleClick(x, y) {
    // Result banner buttons.
    if (state.mode === 'result') {
      if (inRect(x, y, LAYOUT.resultButtons.build)) {
        backToBuild();
        return true;
      }
      if (inRect(x, y, LAYOUT.resultButtons.again)) {
        startTest();
        return true;
      }
    }
    // Top bar: level tabs and the test button.
    for (let i = 0; i < LEVELS.length; i += 1) {
      if (inRect(x, y, tabRect(i))) {
        keepSpecs();
        setupLevel(i);
        audio.click();
        return true;
      }
    }
    if (inRect(x, y, LAYOUT.testButton)) {
      if (state.mode === 'build') startTest();
      else backToBuild();
      audio.click();
      return true;
    }
    // Toolbar: tools and small buttons.
    for (let i = 0; i < TOOLS.length; i += 1) {
      if (inRect(x, y, toolSlotRect(i))) {
        builder.tool = TOOLS[i].id;
        audio.click();
        return true;
      }
    }
    if (inRect(x, y, LAYOUT.undoButton)) {
      builder.undo();
      return true;
    }
    if (inRect(x, y, LAYOUT.clearButton)) {
      builder.clear();
      return true;
    }
    if (inRect(x, y, LAYOUT.soundButton)) {
      state.muted = !state.muted;
      audio.setMuted(state.muted);
      return true;
    }
    if (inRect(x, y, LAYOUT.gravityButton)) {
      state.gravity = state.gravity === 'earth' ? 'moon' : 'earth';
      phys.engine.gravity.y = state.gravity === 'moon' ? 0.35 : 1;
      return true;
    }
    return false;
  }

  function handleKeys(input) {
    for (const key of input.pressedKeys) {
      if (key === ' ') {
        if (state.mode === 'build') startTest();
        else if (state.mode === 'test') backToBuild();
        else if (state.mode === 'result') backToBuild();
      } else if (key === 'r') {
        backToBuild();
      } else if (key === 'z' && (input.keys.has('control') || input.keys.has('meta'))) {
        builder.undo();
      } else if (key === 'escape') {
        if (state.mode !== 'build') backToBuild();
      } else {
        const tool = TOOLS.find((t) => t.key === key);
        if (tool) builder.tool = tool.id;
      }
    }
  }

  function step(input, dt) {
    state.time += dt;
    builder.tick(dt);
    handleKeys(input);
    const mouse = input.mouse;

    if (mouse.pressed) {
      audio.unlock();
      if (!handleClick(mouse.x, mouse.y) && state.mode === 'build') {
        builder.pointerDown(mouse.x, mouse.y, state.levelState, state.level.budget);
      }
    }
    if (mouse.down && state.mode === 'build') {
      builder.pointerMove(mouse.x, mouse.y, state.levelState);
    }
    if (mouse.released && state.mode === 'build') {
      builder.pointerUp(mouse.x, mouse.y, state.levelState, state.level.budget);
    }
    if (mouse.right && state.mode === 'build') {
      builder.eraseAt(mouse.x, mouse.y);
    }

    if (state.mode === 'test') {
      // Thruster flames.
      for (const body of Matter.Composite.allBodies(phys.world)) {
        if (body.plugin && body.plugin.thrust && body.plugin.thrustFiring) {
          const t = body.plugin.thrust;
          const cos = Math.cos(body.angle);
          const sin = Math.sin(body.angle);
          const px = body.position.x + t.local.x * cos - t.local.y * sin;
          const py = body.position.y + t.local.x * sin + t.local.y * cos;
          spawnFlame(particles, px - Math.cos(t.angle + body.angle) * 10, py - Math.sin(t.angle + body.angle) * 10, t.angle + body.angle);
        }
      }
      stepPhysics(phys, STEP);
      state.testTime += STEP;
      // Impacts: dust, sound, shake.
      for (const impact of phys.impacts) {
        if (impact.speed > 4) spawnDust(particles, impact.x, impact.y, 6);
        if (impact.speed > 6) {
          audio.thud(impact.speed);
          state.shake = Math.min(10, impact.speed * 0.6);
        }
      }
      phys.impacts.length = 0;
      // Broken joints: sparks and a pop.
      for (const broken of phys.broken) {
        spawnSparks(particles, broken.x, broken.y, 12);
        audio.pop();
        audio.creak();
      }
      phys.broken.length = 0;
      const verdict = state.level.check(phys, state.levelState, STEP);
      state.progress = verdict.progress || 0;
      if (verdict.status) {
        endTest(verdict);
      } else if (state.testTime > TEST_TIME_LIMIT) {
        endTest({ status: 'lost', detail: 'Time ran out — the pod never made it.' });
      }
    }

    updateParticles(particles, dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    input.endFrame();
  }

  setupLevel(0);

  return {
    state,
    builder,
    phys,
    particles,
    step,
    startTest,
    endTest,
    backToBuild,
    setupLevel,
    keepSpecs,
  };
}
