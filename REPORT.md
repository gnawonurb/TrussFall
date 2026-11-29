# TrussFall — build report

A build-and-test physics sandbox for best-physics-sandbox-game-20261129-0300.
Build bridges and vehicles from wood/steel beams, ropes, springs, wheels,
thrusters and balls to carry a cargo pod across gaps to a goal flag.
3 challenge levels + free play, per-level parts budget, Test runs that can
collapse the build, stars for cheap/fast wins.

## Files

- `game/index.html` — canvas + matter-js + module boot (977 B).
- `game/src/config.js` — field, costs, tools, joint thresholds.
- `game/src/random.js` — seeded RNG. `materials.js` — part specs, costs,
  bodies, joint point helpers. `physics.js` — matter-js engine, joints,
  stress/breakage, motors, thrusters. `levels.js` — 4 levels + win/lose
  checks. `builder.js` — drag-to-place, snap, undo, budget.
  `particles.js` — dust/sparks/confetti/flame. `audio.js` — WebAudio synth
  effects. `render.js` — canvas renderer, toolbar, HUD, result banner.
  `input.js` — pointer/keyboard. `world.js` — state machine, test/build
  flow, stars. `shots.js` — `?shot=` staging. `main.js` — boot + loop.
- `game/vendor/matter.min.js` — matter-js 0.20.0, MIT, vendored (only
  non-original code).
- `screenshots/1-start.jpg`, `2-play.jpg`, `3-end.jpg` — real headless
  Chromium renders, 1280×720, 55–62 KiB each.
- `main.ts`, `serve.ts`, `shots.json`, `LICENSE` (MIT), `README.md` — kit
  starter layout, game replaced.

## Verification (all done locally)

- Syntax: `node --check` passes on every `game/src/*.js`.
- Screenshots: served with `node serve.ts`, shot with Playwright's cached
  Chromium (`chromium-1255`), zero console/page errors. Viewed each:
  start = half-built bridge + toolbar + pod on ramp; play = wood deck
  folded into a V mid-collapse; end = GOAL REACHED, 3 stars, steel
  bridge, pod at the flag.
- Physics (headless Node probes against the real modules): steel V-truss
  carries the pod to the flag (`won=true`, 0 joints broken); wood deck
  joints break and the deck folds; a flat rigid deck rolls the pod the
  full span.
- Interactive (headless Chromium, real mouse): drag-to-place puts a wood
  beam across the gap (budget 7/120, snapped to anchors); TEST with no
  build correctly fails ("The pod fell into the water.").
- Dossier: `MAKEFUN_OUTPUT_DIR=out node main.ts` writes `dossier.json`
  (324,995 B, 3 images, no refusals). Two runs to two directories are
  byte-identical (`diff -r` clean).
- Gate caps: `game/` 15 files, 168,289 B (≤993 files, ≤48 MiB);
  `index.html` 977 B (≤1 MiB); screenshots ≤256 KiB each.

## Physics notes (what the build taught)

- Matter `Constraint` points are WORLD offsets from the body centre, not
  rotated local offsets. Passing local offsets made angled beams spin
  apart on the first step. Fixed with `worldOffset` for every constraint
  point and `constraintWorldPoint` for measuring them.
- Parts in one negative collision group never collide with each other, so
  beams meeting at a joint cannot shove each other apart. Balls stay out
  of the group so they can knock structures down.
- Joint stiffness 1.0 is unstable for a network of rigid pin constraints
  (Gauss-Seidel overshoot); 0.85 with 10 solver iterations is stable.
  Soft joints sag ~6 px at mid-span, which traps a rolling pod on a
  segmented deck — so the scripted bridge uses ONE long deck beam (flat,
  rigid) with the truss below it, and the level-1 hint teaches that
  ("One long beam makes a flat deck — joints sag.").
- The pod is given the angular velocity matching its push so it starts in
  pure rolling instead of sliding.

## Readiness

Ready for the parent to push and submit. No push, PR, or submission was
made from this session. The repo (`gnawonurb/TrussFall`, created by Bruno
2026-11-29 11:21 Beijing) is the target; README badges are for the parent
to add at push time. First blind round is 17:00 Beijing today; the entry
is verified well before that.
