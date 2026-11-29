// Particles: dust puffs, impact sparks, win confetti, thruster flames.
export function createParticles() {
  return { list: [] };
}

function add(list, p) {
  if (list.length > 400) list.shift();
  list.push(p);
}

export function spawnDust(particles, x, y, n) {
  for (let i = 0; i < n; i += 1) {
    add(particles.list, {
      kind: 'dust', x: x + (Math.random() - 0.5) * 20, y: y + (Math.random() - 0.5) * 8,
      vx: (Math.random() - 0.5) * 60, vy: -Math.random() * 50 - 10,
      life: 0, maxLife: 0.5 + Math.random() * 0.4, size: 3 + Math.random() * 5,
      color: 'rgba(160, 140, 110, 0.7)', gravity: -20,
    });
  }
}

export function spawnSparks(particles, x, y, n) {
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const s = 80 + Math.random() * 160;
    add(particles.list, {
      kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40,
      life: 0, maxLife: 0.3 + Math.random() * 0.3, size: 2 + Math.random() * 2,
      color: '#ffd166', gravity: 300,
    });
  }
}

export function spawnConfetti(particles, x, y, n) {
  const colors = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f78c6b'];
  for (let i = 0; i < n; i += 1) {
    add(particles.list, {
      kind: 'confetti', x: x + (Math.random() - 0.5) * 200, y: y + (Math.random() - 0.5) * 40,
      vx: (Math.random() - 0.5) * 120, vy: -Math.random() * 120 - 40,
      life: 0, maxLife: 1.5 + Math.random() * 1.5, size: 4 + Math.random() * 4,
      color: colors[i % colors.length], gravity: 160, rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 12,
    });
  }
}

export function spawnFlame(particles, x, y, angle) {
  add(particles.list, {
    kind: 'flame', x, y,
    vx: -Math.cos(angle) * 120 + (Math.random() - 0.5) * 40,
    vy: -Math.sin(angle) * 120 + (Math.random() - 0.5) * 40,
    life: 0, maxLife: 0.25 + Math.random() * 0.15, size: 5 + Math.random() * 4,
    color: Math.random() < 0.5 ? '#ff9f1c' : '#ff5714', gravity: 0,
  });
}

export function updateParticles(particles, dt) {
  for (const p of particles.list) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.gravity || 0) * dt;
    if (p.vr) p.rot += p.vr * dt;
  }
  particles.list = particles.list.filter((p) => p.life < p.maxLife);
}

export function drawParticles(ctx, particles) {
  for (const p of particles.list) {
    const alpha = 1 - p.life / p.maxLife;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    if (p.kind === 'confetti') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (p.kind === 'dust' ? (1 + p.life) : 1), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
