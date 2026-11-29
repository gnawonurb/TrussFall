# TrussFall v2 — build report

A resubmission of TrussFall for best-physics-sandbox-game-20261129-0300.
v1 (submission 01a22580) ranked 1326 of 4435 in round 1 with a judge win
rate of 560990 — far outside the top 50 that pay. v2 changes only what the
judge sees: the screenshots, the flag, the result banner, and the collapse
juice. The game itself (3 challenge levels + free play, Matter.js 0.20.0,
wood/steel beams, ropes, springs, wheels, thrusters, balls, per-level
budget, 1–3 stars) is unchanged, and every winning build that worked in
v1 still works.

## What the judge saw in v1, and what changed

- **Cover was mostly empty sky.** v1's start shot was a quiet half-built
  bridge hugging the ground line; the top 60% of the frame was clouds.
  v2's cover is a tall A-frame truss (new `tallTruss()` in shots.js: a
  three-piece deck, V struts below, a two-storey A-frame above, apex at
  y=470) caught 20 steps after its inner joints give way — deck folded
  into the gap, the whole frame toppling, dust puffs and sparks at the
  breaks, the pod tumbling in the wreck. The build now fills the middle
  of the frame.
- **Win shot hid the game.** v1's result was a big centred modal over a
  0.55 dim; the bridge, the pod and the flag were invisible behind it.
  v2's result is a compact banner across the top (panel y 128–278,
  dim 0.28, buttons moved to y 292 in `LAYOUT.resultButtons`) — GOAL
  REACHED, 3 stars and the buttons stay readable while the steel bridge
  and the pod at the flag stay visible, with confetti bursts over the
  bridge and the flag instead of over the panel.
- **Flag was small and pale.** The flag is now bigger (120 px pole, 64 px
  wide, vivid orange `#ff7b2f` with a white-ringed dot) with a 15 px
  FLAG label with a white halo, and the goal zone is brighter
  (`COLORS.goal` 0.25 → 0.38). It reads at thumbnail size.
- **A fourth shot.** `4-vehicle.jpg` is a new scene on High Road: a
  steel-chassis motor-wheel vehicle with a thruster pushing the pod up
  the slopes, captured mid-climb with the plateau flag in view. It shows
  a second level, a vehicle, and the game's depth beyond bridge-building.
- **Build shot** (2-play) is now the tall truss half-built with a dashed
  drag preview (195 px label) of the second diagonal being drawn — it
  reads as a build in progress, toolbar and budget visible.
- **Collapse juice already existed** (sparks + shake on joint breakage in
  world.js) but the staged collapse never showed it, because the pulled
  welds were recorded in `phys.broken` without a step to consume them.
  The shot script now spawns dust and sparks directly at the break
  points, so they render in the still.

## Files changed (v1 → v2)

- `game/src/shots.js` — re-staged all four shots; new `tallTruss()`,
  `pullDeckWelds()`, `stageVehicle()`; confetti burst over the scene in
  the win shot. All staged moments are real physics: builds are placed
  as specs and stepped forward; the collapse pulls real welds out and
  lets the structure fall.
- `game/src/render.js` — compact result banner + button rects; bigger
  flag with halo label.
- `game/src/config.js` — flag colour, goal-zone alpha.
- `game/src/world.js` — win confetti over the bridge and the flag.
- `game/src/builder.js` — a `drag` setter, so the shot script can stage
  a drag preview (the getter was read-only and the play shot crashed
  without it).
- `shots.json` — added `4-vehicle.jpg`.
- `screenshots/` — all four re-shot, 1280×720 JPEG, 75–85 KiB each.

Unchanged: `main.ts` (keeps its authored 8-line TrussFall header),
`serve.ts`, `game/index.html`, `game/vendor/matter.min.js`, `README.md`,
`LICENSE`. No dotfiles in `screenshots/`.

## Verification (all done locally)

- Syntax: `node --check` passes on every `game/src/*.js`.
- Screenshots: served with `node serve.ts`, shot with Playwright's
  cached Chromium (`chromium-1255`), zero console/page errors. Viewed
  each: cover = A-frame mid-topple with dust, pod in the wreck, orange
  flag; build = half-built tall truss + dashed drag preview; win = GOAL
  REACHED 3 stars, compact banner, confetti, steel bridge and pod at
  the flag visible; vehicle = chassis + two wheels pushing the pod up
  High Road's first slope, plateau flag in view.
- Physics probes (headless Node against the real modules): the vehicle
  probe caught a real bug — a backrest beam pinned at one end just
  swings, so the pod slid off the deck by step 40. The staging was
  changed to push the pod instead of carrying it, and the shot now
  shows the pod rolling ahead of the chassis up the slope.
- Interactive (headless Chromium, real mouse): TEST with no build fails
  correctly ("BUILD FAILED — The pod fell into the water.", pod visible
  in the water) and the banner's Back to Build button returns to build
  mode with the TEST button green again. The steel V-truss still wins
  (the win shot is a genuine win: GOAL REACHED, 3 stars, 1.3 s).
- Dossier: `MAKEFUN_OUTPUT_DIR=out node main.ts` twice to two
  directories — byte-identical (`diff -r` clean). `dossier.json`
  510,609 B, 4 images, no refusals (the one "refus*" hit in the text
  is the word "refuses" in a physics.js comment).
- Gate caps: `game/` 15 files, 172,186 B (≤993 files, ≤48 MiB);
  `index.html` 977 B (≤1 MiB); screenshots ≤256 KiB each, 1280×720.

## Why v2 should score higher

The judge decides pairwise from the contact sheet, screenshots first.
v2's cover shows a structure mid-collapse with debris and a visible
goal instead of empty sky; the win shot proves the result without
hiding the game; the fourth shot adds a vehicle on a second level.
Nothing about the game got harder or less fair — the same builds win,
the same empty test fails — so v2 is a strictly better entry than v1
on every criterion the judge reads first. Whether it climbs from 1326
into the top 50 is still a long way (1276 places), but the new shots
give the judge much more game to see.

## Readiness

Ready for the parent to push and submit. No push, PR, or submission
was made from this session. The repo is `gnawonurb/TrussFall`; the
screenshots are binary files the GitHub connector cannot push, so the
parent needs Bruno to upload the four JPGs into `screenshots/` again
(the v1 files there must be replaced, and `4-vehicle.jpg` is new) and
to confirm the About is still set. The commit to submit must be the
remote head after his upload. Deadline 2026-11-30 11:00 Beijing.

---

# TrussFall v3 — build report

A re-stage-only resubmission for round 3 (cutoff 2026-11-30 05:00 Beijing).
v2 ranked 582 of 5507 in round 2 (up from 1326 in round 1). The game itself
is unchanged — same 3 levels + free play, same parts, same winning builds.
Only `game/src/shots.js` and the four screenshots changed; `main.ts`
(and its authored header) is untouched.

## What changed and why

- **Cover (1-start.jpg): a three-storey truss tower instead of the
  two-storey A-frame.** v2's cover still left ~60% empty sky and the
  collapse barely read. v3's tower is a proper truss: its feet are the
  two cliff anchor pins, legs and diagonals rise to a mid platform and
  meet at an apex at y=280, so the build spans y=280–660 — about half
  the frame. The staged collapse pulls the deck welds plus the LEFT foot
  pin, so the frame pivots on its right foot and topples as one piece
  while the deck folds into the gap. Dust and sparks are spawned on the
  wreck at the live body positions, not where the break was.
- **Two real staging bugs, found by probing and fixed in the open:**
  (1) The first tower stood on the deck's inner joints; the deck welds
  tore under its weight before the staged collapse, so the tower came
  down as a pile of red-stressed sticks and the pod never left the ramp.
  The tower's weight now goes straight into the anchor pins.
  (2) The pod kept vanishing — at vx 10 it ramped up the tower's
  diagonal and flew off the left edge of the world (probe: pod at
  x=-434), and at vx 7 it dropped under the falling beams, which the
  renderer draws over it. At vx 5 the pod nudges the diagonal and rests
  against it, and a small post-pull kick (3, -4) pops it airborne above
  the wreck: probe at capture time has it at (565, 552), rising.
- **Build shot (2-play.jpg): The Chasm, not First Crossing again.**
  Half a bridge out from the left cliff anchor, one strut below it, and
  a dashed drag preview (120 px) reaching toward the island anchor. The
  Chasm tab is selected, the island and the far cliff with the flag are
  in frame, the pod waits on the left cliff. The judge now sees a second
  level, which is the depth v2 never showed.
- **Win shot (3-end.jpg) and vehicle shot (4-vehicle.jpg): unchanged**
  except re-rendered — genuine 3-star win with confetti, and the
  motor-wheel vehicle pushing the pod up High Road.

## Verification (all done locally)

- Syntax: `node --check` passes on every `game/src/*.js`.
- Screenshots: served with `node serve.ts`, shot with Playwright's
  cached Chromium (`chromium-1255`), zero console/page errors. Viewed
  each: cover = tall lattice tower toppling, pod airborne and tumbling
  above the folding deck, dust at the breaks, orange flag; build = The
  Chasm half-bridged with drag preview; win = GOAL REACHED 3 stars,
  compact banner, confetti, steel bridge and pod at the flag visible;
  vehicle = chassis + two wheels pushing the pod up High Road's slope,
  plateau flag in view.
- Interactive (headless Chromium, real mouse): TEST with no build fails
  correctly ("BUILD FAILED — The pod fell into the water.", pod visible
  in the water); Back to Build returns to build mode; a mouse-drawn
  steel V-truss wins (GOAL REACHED, 3 stars, 27 of 120, 3.2 s).
- Dossier: `MAKEFUN_OUTPUT_DIR=out node main.ts` twice to two
  directories — byte-identical (`diff -r` clean). `dossier.json`
  435,609 B, 4 images, no refusals (the one "refus*" hit is the word
  "refuses" in a physics.js comment, as in v2).
- Gate caps: `game/` 15 files, 175,972 B (≤993 files, ≤48 MiB);
  `index.html` 977 B (≤1 MiB); screenshots 1280×720 JPEG, 57–70 KiB
  each (≤256 KiB); `screenshots/` holds only the 4 JPGs, no dotfiles.
- `git status` shows exactly the intended change: `game/src/shots.js`
  plus the 4 JPGs. `main.ts` is byte-identical to v2.

## Honest note

The cover is much stronger than v2's — taller structure, visible pod,
visible collapse — and v1→v2 gained 744 places on re-staging alone, so
another few hundred places is plausible. But 582 → top 200 (the final
heat cut) is still 382 places, and top 50 is 532. Nothing is lost by
trying: v2 is worth $0 as it stands.
