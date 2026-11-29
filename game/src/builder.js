// Build-mode interaction: placing parts with the mouse, snapping, erasing,
// undo, budget checks, and snapshots of a build for the test/restore loop.
import {
  BEAM_MAX, BEAM_MIN, GRID, SNAP, TOOL,
} from './config.js';
import {
  anchorSpec, ballSpec, beamSpec, newPartId, partCost, ropeSpec, springSpec, thrusterSpec, wheelSpec,
} from './materials.js';

function snapGrid(v) {
  return Math.round(v / GRID) * GRID;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return { dist: Math.hypot(px - cx, py - cy), t };
}

export function createBuilder() {
  const builder = {
    specs: [],
    tool: TOOL.WOOD,
    drag: null, // { kind, x1, y1, x2, y2, angle }
    undoStack: [],
    message: '',
    messageTime: 0,
  };

  function pushUndo() {
    builder.undoStack.push(JSON.parse(JSON.stringify(builder.specs)));
    if (builder.undoStack.length > 50) builder.undoStack.shift();
  }

  function note(message) {
    builder.message = message;
    builder.messageTime = 3;
  }

  /** Points a beam or rope end snaps to: grid, beam ends, anchors, level anchors. */
  function snapPoint(x, y, levelState) {
    let best = { x: snapGrid(x), y: snapGrid(y), dist: Infinity };
    const consider = (px, py) => {
      const d = Math.hypot(x - px, y - py);
      if (d < SNAP && d < best.dist) best = { x: px, y: py, dist: d };
    };
    for (const spec of builder.specs) {
      if (spec.kind === 'beam' || spec.kind === 'rope') {
        consider(spec.x1, spec.y1);
        consider(spec.x2, spec.y2);
      } else if (spec.kind === 'anchor') {
        consider(spec.x, spec.y);
      }
    }
    if (levelState && levelState.anchors) {
      for (const a of levelState.anchors) consider(a.x, a.y);
    }
    return { x: best.x, y: best.y };
  }

  function totalCost() {
    return builder.specs.reduce((sum, spec) => sum + partCost(spec), 0);
  }

  function canAfford(spec, budget) {
    if (budget === Infinity) return true;
    return totalCost() + partCost(spec) <= budget;
  }

  function addSpec(spec, budget) {
    if (!canAfford(spec, budget)) {
      note('Not enough budget for that part.');
      return false;
    }
    pushUndo();
    spec.id = newPartId();
    builder.specs.push(spec);
    return true;
  }

  function findPartAt(x, y) {
    let best = null;
    let bestDist = 14;
    for (const spec of builder.specs) {
      let d = Infinity;
      if (spec.kind === 'beam' || spec.kind === 'rope' || spec.kind === 'spring') {
        d = distToSegment(x, y, spec.x1, spec.y1, spec.x2, spec.y2).dist;
      } else if (spec.kind === 'wheel' || spec.kind === 'ball') {
        d = Math.hypot(x - spec.x, y - spec.y) - 18;
      } else if (spec.kind === 'anchor') {
        d = Math.hypot(x - spec.x, y - spec.y) - 8;
      } else if (spec.kind === 'thruster') {
        const host = builder.specs.find((s) => s.id === spec.beamId);
        if (!host) continue;
        const px = host.x1 + (host.x2 - host.x1) * spec.t;
        const py = host.y1 + (host.y2 - host.y1) * spec.t;
        d = Math.hypot(x - px, y - py) - 12;
      }
      if (d < bestDist) {
        bestDist = d;
        best = spec;
      }
    }
    return best;
  }

  function eraseAt(x, y) {
    const spec = findPartAt(x, y);
    if (!spec) return false;
    pushUndo();
    builder.specs = builder.specs.filter((s) => s !== spec && !(s.kind === 'thruster' && s.beamId === spec.id));
    return true;
  }

  /** A spring end must join a part: a beam or rope end, an anchor, or a level pin. */
  function endAttached(x, y, levelState) {
    for (const spec of builder.specs) {
      if (spec.kind === 'beam' || spec.kind === 'rope') {
        if (Math.hypot(x - spec.x1, y - spec.y1) <= SNAP || Math.hypot(x - spec.x2, y - spec.y2) <= SNAP) return true;
      } else if (spec.kind === 'anchor') {
        if (Math.hypot(x - spec.x, y - spec.y) <= SNAP) return true;
      }
    }
    if (levelState && levelState.anchors) {
      for (const a of levelState.anchors) {
        if (Math.hypot(x - a.x, y - a.y) <= SNAP) return true;
      }
    }
    return false;
  }

  function anchorOk(x, y, levelState) {
    if (!levelState) return false;
    if (levelState.anchors) {
      for (const a of levelState.anchors) {
        if (Math.hypot(x - a.x, y - a.y) <= SNAP + 4) return true;
      }
    }
    if (levelState.grounds) {
      for (const g of levelState.grounds) {
        if (x >= g.x && x <= g.x + g.w && Math.abs(y - g.y) <= 16) return true;
      }
    }
    if (levelState.crane) {
      const c = levelState.crane;
      if (x >= c.x1 && x <= c.x2 && Math.abs(y - c.y1) <= 16) return true;
    }
    return false;
  }

  return {
    get specs() { return builder.specs; },
    set specs(v) { builder.specs = v; },
    get tool() { return builder.tool; },
    set tool(t) { builder.tool = t; builder.drag = null; },
    get drag() { return builder.drag; },
    // The screenshot scenes stage a drag in progress (a dashed preview of
    // the beam being drawn); the game itself only ever sets it from input.
    set drag(v) { builder.drag = v; },
    get message() { return builder.message; },
    totalCost,
    note,
    tick(dt) {
      if (builder.messageTime > 0) {
        builder.messageTime -= dt;
        if (builder.messageTime <= 0) builder.message = '';
      }
    },

    pointerDown(x, y, levelState, budget) {
      const tool = builder.tool;
      if (tool === TOOL.ERASE) {
        eraseAt(x, y);
        return;
      }
      if (tool === TOOL.WOOD || tool === TOOL.STEEL || tool === TOOL.ROPE || tool === TOOL.SPRING) {
        const p = snapPoint(x, y, levelState);
        builder.drag = { kind: tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y };
        return;
      }
      if (tool === TOOL.WHEEL) {
        const p = snapPoint(x, y, levelState);
        addSpec(wheelSpec(p.x, p.y, true), budget);
        return;
      }
      if (tool === TOOL.BALL) {
        const p = { x: snapGrid(x), y: snapGrid(y) };
        addSpec(ballSpec(p.x, p.y), budget);
        return;
      }
      if (tool === TOOL.ANCHOR) {
        const p = snapPoint(x, y, levelState);
        if (!anchorOk(p.x, p.y, levelState)) {
          note('Anchors only bite into solid ground or a yellow pin.');
          return;
        }
        addSpec(anchorSpec(p.x, p.y), budget);
        return;
      }
      if (tool === TOOL.THRUSTER) {
        let best = null;
        let bestDist = 14;
        for (const spec of builder.specs) {
          if (spec.kind !== 'beam') continue;
          const hit = distToSegment(x, y, spec.x1, spec.y1, spec.x2, spec.y2);
          if (hit.dist < bestDist) {
            bestDist = hit.dist;
            best = { spec, t: hit.t };
          }
        }
        if (!best) {
          note('Click a beam to bolt a thruster onto it.');
          return;
        }
        builder.drag = {
          kind: TOOL.THRUSTER, beamId: best.spec.id, t: best.t, x1: x, y1: y, x2: x, y2: y,
        };
      }
    },

    pointerMove(x, y, levelState) {
      if (!builder.drag) return;
      const d = builder.drag;
      if (d.kind === TOOL.WOOD || d.kind === TOOL.STEEL || d.kind === TOOL.ROPE || d.kind === TOOL.SPRING) {
        const p = snapPoint(x, y, levelState);
        let dx = p.x - d.x1;
        let dy = p.y - d.y1;
        const len = Math.hypot(dx, dy);
        if (len > BEAM_MAX) {
          dx = (dx / len) * BEAM_MAX;
          dy = (dy / len) * BEAM_MAX;
        }
        d.x2 = d.x1 + dx;
        d.y2 = d.y1 + dy;
      } else if (d.kind === TOOL.THRUSTER) {
        d.x2 = x;
        d.y2 = y;
      }
    },

    pointerUp(x, y, levelState, budget) {
      const d = builder.drag;
      builder.drag = null;
      if (!d) return;
      if (d.kind === TOOL.WOOD || d.kind === TOOL.STEEL) {
        const len = Math.hypot(d.x2 - d.x1, d.y2 - d.y1);
        if (len < BEAM_MIN) {
          note('That beam is too short.');
          return;
        }
        addSpec(beamSpec(d.x1, d.y1, d.x2, d.y2, d.kind === TOOL.STEEL ? 'steel' : 'wood'), budget);
      } else if (d.kind === TOOL.ROPE) {
        const len = Math.hypot(d.x2 - d.x1, d.y2 - d.y1);
        if (len < 40) {
          note('That rope is too short.');
          return;
        }
        addSpec(ropeSpec(d.x1, d.y1, d.x2, d.y2), budget);
      } else if (d.kind === TOOL.SPRING) {
        const len = Math.hypot(d.x2 - d.x1, d.y2 - d.y1);
        if (len < 40) {
          note('That spring is too short.');
          return;
        }
        if (!endAttached(d.x1, d.y1, levelState) || !endAttached(d.x2, d.y2, levelState)) {
          note('A spring must join two parts — both ends need a beam end or a pin.');
          return;
        }
        addSpec(springSpec(d.x1, d.y1, d.x2, d.y2), budget);
      } else if (d.kind === TOOL.THRUSTER) {
        const dx = d.x2 - d.x1;
        const dy = d.y2 - d.y1;
        const angle = Math.hypot(dx, dy) > 12 ? Math.atan2(dy, dx) : 0;
        addSpec(thrusterSpec(d.beamId, d.t, angle), budget);
      }
    },

    eraseAt,
    undo() {
      const prev = builder.undoStack.pop();
      if (prev) builder.specs = prev;
    },
    resetUndo() {
      builder.undoStack = [];
    },
    clear() {
      pushUndo();
      builder.specs = [];
    },
    snapshot() {
      return JSON.parse(JSON.stringify(builder.specs));
    },
    restore(snapshot) {
      builder.specs = JSON.parse(JSON.stringify(snapshot));
      builder.undoStack = [];
    },
  };
}
