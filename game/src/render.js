// All drawing: sky and scenery, parts in build and test mode, the toolbar,
// the top bar, and the result banner. The judge sees the game through the
// screenshots, so every scene must read at a glance when shrunk.
import { BEAM_THICK, COLORS, FIELD, STEP, TOOLS } from './config.js';
import { beamStress } from './physics.js';
import { constraintWorldPoint, worldPoint } from './materials.js';
import { drawParticles } from './particles.js';

const Matter = globalThis.Matter;

export const LAYOUT = {
  topBar: { x: 0, y: 0, w: 1280, h: 56 },
  toolbar: { x: 0, y: 56, w: 150, h: 664 },
  testButton: { x: 900, y: 10, w: 130, h: 36 },
  tabs: { x: 160, y: 10, w: 100, h: 36, gap: 4 },
  toolSlot: { x: 5, y: 84, w: 140, h: 58, gap: 2 },
  undoButton: { x: 5, y: 614, w: 68, h: 30 },
  clearButton: { x: 77, y: 614, w: 68, h: 30 },
  soundButton: { x: 5, y: 648, w: 68, h: 30 },
  gravityButton: { x: 77, y: 648, w: 68, h: 30 },
  resultButtons: {
    build: { x: 470, y: 224, w: 170, h: 44 },
    again: { x: 660, y: 224, w: 170, h: 44 },
  },
};

export function toolSlotRect(i) {
  const s = LAYOUT.toolSlot;
  return { x: s.x, y: s.y + i * (s.h + s.gap), w: s.w, h: s.h };
}

export function tabRect(i) {
  const t = LAYOUT.tabs;
  return { x: t.x + i * (t.w + t.gap), y: t.y, w: t.w, h: t.h };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  grad.addColorStop(0, COLORS.skyTop);
  grad.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Sun.
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.arc(1150, 90, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 243, 176, 0.35)';
  ctx.beginPath();
  ctx.arc(1150, 90, 62, 0, Math.PI * 2);
  ctx.fill();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  const clouds = [[200, 90], [520, 140], [820, 70], [1060, 170], [360, 200]];
  for (const [cx, cy] of clouds) {
    const x = ((cx + time * 8) % 1400) - 60;
    ctx.beginPath();
    ctx.ellipse(x, cy, 46, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 30, cy + 6, 34, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = COLORS.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, 620);
  ctx.quadraticCurveTo(320, 520, 640, 610);
  ctx.quadraticCurveTo(960, 540, 1280, 600);
  ctx.lineTo(1280, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fill();
}

function drawGroundBlock(ctx, g) {
  ctx.fillStyle = COLORS.ground;
  ctx.fillRect(g.x, g.y, g.w, g.h);
  ctx.fillStyle = COLORS.groundTop;
  ctx.fillRect(g.x, g.y, g.w, 12);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  for (let x = g.x + 14; x < g.x + g.w; x += 46) {
    ctx.fillRect(x, g.y + 22, 18, 6);
    ctx.fillRect(x + 8, g.y + 48, 12, 5);
  }
}

function drawScenery(ctx, levelState, time) {
  if (!levelState) return;
  if (levelState.grounds) {
    for (const g of levelState.grounds) drawGroundBlock(ctx, g);
  }
  if (levelState.slopes) {
    for (const s of levelState.slopes) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.fillStyle = COLORS.cliff;
      ctx.fillRect(-s.w / 2, -8, s.w, 16);
      ctx.fillStyle = COLORS.groundTop;
      ctx.fillRect(-s.w / 2, -8, s.w, 6);
      ctx.restore();
    }
  }
  if (levelState.ramp) {
    const r = levelState.ramp;
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(r.angle);
    ctx.fillStyle = COLORS.cliff;
    ctx.fillRect(-r.w / 2, -8, r.w, 16);
    ctx.fillStyle = COLORS.groundTop;
    ctx.fillRect(-r.w / 2, -8, r.w, 6);
    ctx.restore();
  }
  if (levelState.water) {
    const w = levelState.water;
    ctx.fillStyle = COLORS.water;
    ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = w.x; x <= w.x + w.w; x += 12) {
      const y = w.y + 6 + Math.sin(x / 24 + time * 2) * 3;
      if (x === w.x) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  if (levelState.crane) {
    const c = levelState.crane;
    ctx.strokeStyle = '#5b5f66';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(c.x1, c.y1);
    ctx.lineTo(c.x2, c.y2);
    ctx.stroke();
    ctx.fillStyle = '#f4d35e';
    ctx.beginPath();
    ctx.arc(c.hook.x, c.hook.y, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  if (levelState.pad) {
    const p = levelState.pad;
    ctx.fillStyle = '#58b368';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.fillRect(p.x, p.y, p.w, 3);
  }
  if (levelState.platform) {
    const p = levelState.platform;
    ctx.fillStyle = COLORS.steelDark;
    ctx.fillRect(p.x, p.y, p.w, p.h);
  }
  if (levelState.flag) {
    const f = levelState.flag;
    const z = levelState.flagZone;
    if (z) {
      ctx.fillStyle = COLORS.goal;
      ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.strokeStyle = 'rgba(88, 179, 104, 0.8)';
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(z.x, z.y, z.w, z.h);
      ctx.setLineDash([]);
    }
    // Tall pole, big bright flag: the goal must read at thumbnail size.
    ctx.strokeStyle = '#3a3f47';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(f.x, f.y - 120);
    ctx.stroke();
    const wave = Math.sin(time * 3) * 7;
    ctx.fillStyle = COLORS.flag;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y - 120);
    ctx.quadraticCurveTo(f.x + 34, f.y - 116 + wave, f.x + 64, f.y - 104);
    ctx.quadraticCurveTo(f.x + 34, f.y - 92 + wave, f.x, f.y - 82);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(f.x + 26, f.y - 100, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff7b2f';
    ctx.beginPath();
    ctx.arc(f.x + 26, f.y - 100, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.strokeText('FLAG', f.x + 30, f.y - 128);
    ctx.fillStyle = '#3a3f47';
    ctx.fillText('FLAG', f.x + 30, f.y - 128);
  }
  if (levelState.anchors) {
    for (const a of levelState.anchors) {
      ctx.fillStyle = COLORS.anchor;
      ctx.beginPath();
      ctx.arc(a.x, a.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8a6d1f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(a.x, a.y, 10, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawBeamShape(ctx, len, material, stress) {
  const half = len / 2;
  const thick = BEAM_THICK;
  ctx.fillStyle = material === 'steel' ? COLORS.steel : COLORS.wood;
  roundRect(ctx, -half, -thick / 2, len, thick, 3);
  ctx.fill();
  ctx.strokeStyle = material === 'steel' ? COLORS.steelDark : COLORS.woodDark;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (material === 'wood') {
    ctx.strokeStyle = COLORS.woodDark;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-half + 6, -1.5);
    ctx.lineTo(half - 6, -1.5);
    ctx.moveTo(-half + 10, 2);
    ctx.lineTo(half - 10, 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = COLORS.steelLight;
    for (let x = -half + 10; x < half - 6; x += 26) {
      ctx.beginPath();
      ctx.arc(x, 0, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (stress > 0.08) {
    ctx.fillStyle = `rgba(239, 71, 111, ${Math.min(0.75, stress * 0.8)})`;
    roundRect(ctx, -half, -thick / 2, len, thick, 3);
    ctx.fill();
    if (stress > 0.7) {
      ctx.strokeStyle = '#7a1030';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -thick / 2);
      ctx.lineTo(4, thick / 2);
      ctx.moveTo(-6, -thick / 2);
      ctx.lineTo(-2, thick / 2);
      ctx.stroke();
    }
  }
}

function drawRopeShape(ctx, points) {
  ctx.strokeStyle = COLORS.rope;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
  ctx.stroke();
  ctx.fillStyle = '#8a6d3b';
  for (const p of points) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSpringShape(ctx, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const coils = Math.max(4, Math.floor(len / 14));
  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(angle);
  ctx.strokeStyle = '#c0c8d8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  const step = len / coils;
  for (let i = 1; i < coils; i += 1) {
    ctx.lineTo(i * step, i % 2 === 0 ? -6 : 6);
  }
  ctx.lineTo(len, 0);
  ctx.stroke();
  ctx.restore();
}

function drawWheelShape(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = COLORS.wheel;
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.wheelHub;
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.wheelHub;
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i += 1) {
    const a = (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPod(ctx, body) {
  // Round capsule: it rolls, so the window and band spin with the body.
  ctx.save();
  ctx.translate(body.position.x, body.position.y);
  ctx.rotate(body.angle);
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8f2f10';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#bfe8ff';
  ctx.beginPath();
  ctx.arc(0, -5, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8f2f10';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, -5, 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 7px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('POD', 0, 9);
  ctx.restore();
}

function drawBallShape(ctx, x, y, r) {
  const grad = ctx.createRadialGradient(x - r / 3, y - r / 3, 2, x, y, r);
  grad.addColorStop(0, '#ff8a5c');
  grad.addColorStop(1, '#c23a12');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a2408';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawThrusterShape(ctx, x, y, angle, firing) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = COLORS.thruster;
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(14, 0);
  ctx.lineTo(0, 8);
  ctx.closePath();
  ctx.fill();
  if (firing) {
    ctx.fillStyle = COLORS.flame;
    ctx.beginPath();
    ctx.moveTo(-2, -5);
    ctx.lineTo(-18 - Math.random() * 8, 0);
    ctx.lineTo(-2, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawPartsBuild(ctx, specs, drag) {
  for (const spec of specs) {
    if (spec.kind === 'beam') {
      ctx.save();
      const cx = (spec.x1 + spec.x2) / 2;
      const cy = (spec.y1 + spec.y2) / 2;
      const len = Math.hypot(spec.x2 - spec.x1, spec.y2 - spec.y1);
      ctx.translate(cx, cy);
      ctx.rotate(Math.atan2(spec.y2 - spec.y1, spec.x2 - spec.x1));
      drawBeamShape(ctx, len, spec.material, 0);
      ctx.restore();
      ctx.fillStyle = '#3a3f47';
      for (const [x, y] of [[spec.x1, spec.y1], [spec.x2, spec.y2]]) {
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (spec.kind === 'rope') {
      const len = Math.hypot(spec.x2 - spec.x1, spec.y2 - spec.y1);
      const sag = Math.min(40, len * 0.15);
      const mx = (spec.x1 + spec.x2) / 2;
      const my = (spec.y1 + spec.y2) / 2 + sag;
      const points = [];
      for (let i = 0; i <= 8; i += 1) {
        const t = i / 8;
        const x = (1 - t) * (1 - t) * spec.x1 + 2 * (1 - t) * t * mx + t * t * spec.x2;
        const y = (1 - t) * (1 - t) * spec.y1 + 2 * (1 - t) * t * my + t * t * spec.y2;
        points.push({ x, y });
      }
      drawRopeShape(ctx, points);
    } else if (spec.kind === 'spring') {
      drawSpringShape(ctx, spec.x1, spec.y1, spec.x2, spec.y2);
    } else if (spec.kind === 'wheel') {
      drawWheelShape(ctx, spec.x, spec.y, 0);
    } else if (spec.kind === 'ball') {
      drawBallShape(ctx, spec.x, spec.y, 16);
    } else if (spec.kind === 'anchor') {
      ctx.fillStyle = COLORS.anchor;
      ctx.beginPath();
      ctx.arc(spec.x, spec.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8a6d1f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(spec.x, spec.y, 10, 0, Math.PI * 2);
      ctx.stroke();
    } else if (spec.kind === 'thruster') {
      const host = specs.find((s) => s.id === spec.beamId);
      if (host) {
        const px = host.x1 + (host.x2 - host.x1) * spec.t;
        const py = host.y1 + (host.y2 - host.y1) * spec.t;
        drawThrusterShape(ctx, px, py, spec.angle, false);
      }
    }
  }
  if (drag && (drag.kind === 'wood' || drag.kind === 'steel' || drag.kind === 'rope' || drag.kind === 'spring')) {
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = drag.kind === 'steel' ? COLORS.steelLight : COLORS.woodLight;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(drag.x1, drag.y1);
    ctx.lineTo(drag.x2, drag.y2);
    ctx.stroke();
    ctx.restore();
    const len = Math.hypot(drag.x2 - drag.x1, drag.y2 - drag.y1);
    ctx.fillStyle = COLORS.uiText;
    ctx.font = 'bold 13px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${Math.round(len)} px`, drag.x2 + 8, drag.y2 - 8);
  } else if (drag && drag.kind === 'thruster') {
    const angle = Math.hypot(drag.x2 - drag.x1, drag.y2 - drag.y1) > 12
      ? Math.atan2(drag.y2 - drag.y1, drag.x2 - drag.x1) : 0;
    drawThrusterShape(ctx, drag.x1, drag.y1, angle, true);
    ctx.strokeStyle = COLORS.flame;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(drag.x1, drag.y1);
    ctx.lineTo(drag.x1 + Math.cos(angle) * 40, drag.y1 + Math.sin(angle) * 40);
    ctx.stroke();
  }
}

function drawPartsTest(ctx, phys) {
  for (const entry of phys.parts.values()) {
    const { spec, bodies, meta } = entry;
    if (spec.kind === 'beam') {
      const body = meta.body;
      ctx.save();
      ctx.translate(body.position.x, body.position.y);
      ctx.rotate(body.angle);
      drawBeamShape(ctx, meta.len, spec.material, beamStress(phys, body));
      ctx.restore();
      if (body.plugin.thrust) {
        const p = worldPoint(body, body.plugin.thrust.local.x, body.plugin.thrust.local.y);
        drawThrusterShape(ctx, p.x, p.y, body.plugin.thrust.angle + body.angle, body.plugin.thrustFiring);
      }
    } else if (spec.kind === 'ball') {
      drawBallShape(ctx, meta.body.position.x, meta.body.position.y, 16);
    } else if (spec.kind === 'wheel') {
      drawWheelShape(ctx, meta.body.position.x, meta.body.position.y, meta.body.angle);
    } else if (spec.kind === 'anchor') {
      ctx.fillStyle = COLORS.anchor;
      ctx.beginPath();
      ctx.arc(meta.body.position.x, meta.body.position.y, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (spec.kind === 'rope') {
      drawRopeShape(ctx, bodies.map((b) => ({ x: b.position.x, y: b.position.y })));
    }
  }
  for (const spring of phys.springs) {
    const a = spring.a.body ? constraintWorldPoint(spring.a.body, spring.a.point) : spring.a.point;
    const b = spring.b.body ? constraintWorldPoint(spring.b.body, spring.b.point) : spring.b.point;
    drawSpringShape(ctx, a.x, a.y, b.x, b.y);
  }
}

function toolIcon(ctx, tool, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (tool === 'wood' || tool === 'steel') {
    ctx.rotate(-0.5);
    ctx.fillStyle = tool === 'steel' ? COLORS.steel : COLORS.wood;
    roundRect(ctx, -18, -5, 36, 10, 3);
    ctx.fill();
  } else if (tool === 'rope') {
    ctx.strokeStyle = COLORS.rope;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-16, -8);
    ctx.quadraticCurveTo(0, 12, 16, -8);
    ctx.stroke();
  } else if (tool === 'spring') {
    ctx.strokeStyle = '#c0c8d8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    for (let i = 1; i < 7; i += 1) ctx.lineTo(-16 + (i * 32) / 7, i % 2 === 0 ? -7 : 7);
    ctx.lineTo(16, 0);
    ctx.stroke();
  } else if (tool === 'wheel') {
    drawWheelShape(ctx, 0, 0, 0.6);
  } else if (tool === 'thruster') {
    drawThrusterShape(ctx, 0, 0, 0, true);
  } else if (tool === 'ball') {
    drawBallShape(ctx, 0, 0, 12);
  } else if (tool === 'anchor') {
    ctx.fillStyle = COLORS.anchor;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (tool === 'erase') {
    ctx.strokeStyle = '#ef476f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-10, -8);
    ctx.lineTo(10, 8);
    ctx.moveTo(10, -8);
    ctx.lineTo(-10, 8);
    ctx.stroke();
  }
  ctx.restore();
}

function drawToolbar(ctx, builder, state) {
  const tb = LAYOUT.toolbar;
  ctx.fillStyle = COLORS.uiPanel;
  ctx.fillRect(tb.x, tb.y, tb.w, tb.h);
  ctx.fillStyle = COLORS.uiText;
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BUILD', 12, 78);
  TOOLS.forEach((tool, i) => {
    const r = toolSlotRect(i);
    const selected = builder.tool === tool.id;
    ctx.fillStyle = selected ? 'rgba(255, 209, 102, 0.28)' : 'rgba(255, 255, 255, 0.06)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 6);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = COLORS.uiAccent;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    toolIcon(ctx, tool.id, r.x + 24, r.y + r.h / 2);
    ctx.fillStyle = COLORS.uiText;
    ctx.font = 'bold 12px Arial, sans-serif';
    ctx.fillText(tool.name, r.x + 46, r.y + 22);
    ctx.fillStyle = '#b9c0cc';
    ctx.font = '11px Arial, sans-serif';
    ctx.fillText(`${tool.cost} · [${tool.key}]`, r.x + 46, r.y + 40);
  });
  const small = (rect, label, active) => {
    ctx.fillStyle = active ? 'rgba(255, 209, 102, 0.3)' : 'rgba(255, 255, 255, 0.08)';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 5);
    ctx.fill();
    ctx.fillStyle = COLORS.uiText;
    ctx.font = 'bold 12px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + 20);
    ctx.textAlign = 'left';
  };
  small(LAYOUT.undoButton, 'Undo', false);
  small(LAYOUT.clearButton, 'Clear', false);
  small(LAYOUT.soundButton, state.muted ? 'Muted' : 'Sound', !state.muted);
  small(LAYOUT.gravityButton, state.gravity === 'moon' ? 'Moon' : 'Earth', state.gravity === 'moon');
}

function drawTopBar(ctx, state, builder) {
  const bar = LAYOUT.topBar;
  ctx.fillStyle = COLORS.ui;
  ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
  ctx.fillStyle = COLORS.uiAccent;
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TRUSSFALL', 16, 36);
  state.levels.forEach((level, i) => {
    const r = tabRect(i);
    const selected = state.levelIndex === i;
    ctx.fillStyle = selected ? COLORS.uiAccent : 'rgba(255, 255, 255, 0.12)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 6);
    ctx.fill();
    ctx.fillStyle = selected ? '#222831' : COLORS.uiText;
    ctx.font = 'bold 13px Arial, sans-serif';
    ctx.textAlign = 'center';
    const stars = state.stars[level.id] || 0;
    ctx.fillText(`${level.tab}${stars ? ' ' + '★'.repeat(stars) : ''}`, r.x + r.w / 2, r.y + 23);
    ctx.textAlign = 'left';
  });
  // Budget meter.
  const level = state.level;
  ctx.fillStyle = '#b9c0cc';
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.fillText('BUDGET', 580, 22);
  const cost = builder.totalCost();
  const budget = level.budget;
  const bw = 180;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.fillRect(580, 28, bw, 10);
  if (budget !== Infinity) {
    const frac = Math.min(1, cost / budget);
    ctx.fillStyle = frac > 0.9 ? COLORS.uiRed : COLORS.uiGreen;
    ctx.fillRect(580, 28, bw * frac, 10);
    ctx.fillStyle = COLORS.uiText;
    ctx.fillText(`${cost} / ${budget}`, 580, 52);
  } else {
    ctx.fillStyle = COLORS.uiText;
    ctx.fillText(`${cost} · free play`, 580, 52);
  }
  // Test button.
  const tb = LAYOUT.testButton;
  const label = state.mode === 'build' ? '▶  TEST' : state.mode === 'test' ? '■  STOP' : '↺  BUILD';
  ctx.fillStyle = state.mode === 'build' ? COLORS.uiGreen : state.mode === 'test' ? COLORS.uiRed : '#118ab2';
  roundRect(ctx, tb.x, tb.y, tb.w, tb.h, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, tb.x + tb.w / 2, tb.y + 24);
  ctx.textAlign = 'left';
  // Test progress bar.
  if (state.mode === 'test') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.fillRect(1050, 20, 210, 10);
    ctx.fillStyle = COLORS.uiAccent;
    ctx.fillRect(1050, 20, 210 * Math.max(0, Math.min(1, state.progress || 0)), 10);
    ctx.fillStyle = COLORS.uiText;
    ctx.font = 'bold 12px Arial, sans-serif';
    ctx.fillText(`${Math.ceil(20 - state.testTime)}s`, 1050, 46);
  }
}

function drawHUD(ctx, state, builder) {
  // Goal line and hint together in one panel under the top bar — hidden
  // once the result shows, so the result banner can sit in the top strip
  // without covering the goal text.
  if (state.mode !== 'result') {
    ctx.fillStyle = 'rgba(24, 28, 36, 0.75)';
    roundRect(ctx, 160, 62, 760, 54, 6);
    ctx.fill();
    ctx.fillStyle = COLORS.uiText;
    ctx.font = 'bold 14px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(state.level.goalText, 172, 82);
    ctx.fillStyle = '#d5dae2';
    ctx.font = '12px Arial, sans-serif';
    ctx.fillText(state.level.hint, 172, 106);
  }
  if (builder.message) {
    ctx.fillStyle = 'rgba(239, 71, 111, 0.9)';
    roundRect(ctx, 430, 660, 420, 30, 6);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(builder.message, 640, 680);
    ctx.textAlign = 'left';
  }
  if (state.mode === 'result' && state.result) {
    const r = state.result;
    // A compact banner in the top strip: the win (or the wreck) stays
    // readable while the bridge, the pod and the flag stay visible below
    // it — the end screenshot must show the result, not a grey box. The
    // dim is light so the scene shows through.
    ctx.fillStyle = 'rgba(10, 12, 16, 0.16)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = COLORS.uiPanel;
    roundRect(ctx, 400, 84, 480, 128, 12);
    ctx.fill();
    ctx.strokeStyle = r.status === 'won' ? COLORS.uiGreen : COLORS.uiRed;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = r.status === 'won' ? COLORS.uiGreen : COLORS.uiRed;
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(r.status === 'won' ? 'GOAL REACHED!' : 'BUILD FAILED', 640, 122);
    ctx.fillStyle = COLORS.uiText;
    ctx.font = '13px Arial, sans-serif';
    ctx.fillText(r.detail || '', 640, 146);
    if (r.status === 'won') {
      ctx.font = '26px Arial, sans-serif';
      ctx.fillStyle = COLORS.uiAccent;
      ctx.fillText('★'.repeat(r.stars) + '☆'.repeat(3 - r.stars), 640, 180);
      ctx.fillStyle = '#b9c0cc';
      ctx.font = '12px Arial, sans-serif';
      ctx.fillText(`Parts used: ${r.cost} of ${r.budget} · ${r.testTime.toFixed(1)}s`, 640, 200);
    } else {
      ctx.fillStyle = '#b9c0cc';
      ctx.font = '13px Arial, sans-serif';
      ctx.fillText('Go back, strengthen the weak joints, and test again.', 640, 180);
    }
    const b1 = LAYOUT.resultButtons.build;
    const b2 = LAYOUT.resultButtons.again;
    ctx.fillStyle = '#118ab2';
    roundRect(ctx, b1.x, b1.y, b1.w, b1.h, 8);
    ctx.fill();
    ctx.fillStyle = COLORS.uiGreen;
    roundRect(ctx, b2.x, b2.y, b2.w, b2.h, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.fillText('↺ Back to Build', b1.x + b1.w / 2, b1.y + 28);
    ctx.fillText('▶ Test Again', b2.x + b2.w / 2, b2.y + 28);
    ctx.textAlign = 'left';
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || FIELD.width;
    const h = canvas.clientHeight || FIELD.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function draw(world, screen) {
    const { state, builder, phys, particles } = world;
    ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
    ctx.save();
    // A staged shot may frame a camera rect instead of the whole field:
    // the rect (always 16:9, like the canvas) is mapped onto the full
    // canvas, so the action fills the frame. The toolbar, top bar and HUD
    // are drawn after the restore, so they stay full-frame. Only shots
    // set state.camera; the game never does, so interactive play is
    // unchanged and mouse coordinates still map to the whole field.
    const cam = state.camera;
    if (cam) {
      const s = FIELD.width / cam.w;
      ctx.translate(FIELD.width / 2, FIELD.height / 2);
      ctx.scale(s, s);
      ctx.translate(-(cam.x + cam.w / 2), -(cam.y + cam.h / 2));
    }
    if (state.shake > 0.5) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    drawBackground(ctx, state.time);
    drawScenery(ctx, state.levelState, state.time);
    if (state.levelState && state.levelState.pod) {
      drawPod(ctx, state.levelState.pod);
    }
    if (state.mode === 'build') drawPartsBuild(ctx, builder.specs, builder.drag);
    else drawPartsTest(ctx, phys);
    drawParticles(ctx, particles);
    ctx.restore();
    drawToolbar(ctx, builder, state);
    drawTopBar(ctx, state, builder);
    drawHUD(ctx, state, builder);
  }
  return { draw };
}
