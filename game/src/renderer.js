// FLOODLINE renderer: one huge bright maze, readable at thumbnail size.
// Cream floor, gold explored trail, animated blue flood, thick navy
// walls, oversized green EXIT, orange explorer. Canvas 2D only.

export function layoutFor(canvas, maze) {
  const pad = 26;
  const cell = Math.floor(Math.min(
    (canvas.width - pad * 2) / maze.cols,
    (canvas.height - pad * 2) / maze.rows,
  ));
  const w = cell * maze.cols;
  const h = cell * maze.rows;
  return { cell, ox: (canvas.width - w) / 2, oy: (canvas.height - h) / 2, w, h };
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

export function drawBoard(ctx, canvas, state, now) {
  const { maze, explored, flooded, exit, player, particles, frozenUntil, raftSteps } = state;
  const L = layoutFor(canvas, maze);
  const { cell, ox, oy } = L;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  // Floor
  ctx.fillStyle = '#fff6df';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#f7e8c3';
  for (const c of maze.cells) {
    if ((c.x + c.y) % 2 === 0) ctx.fillRect(ox + c.x * cell, oy + c.y * cell, cell, cell);
  }
  // Gold explored trail: the map fills as you go.
  for (const c of explored) {
    const x = ox + c.x * cell, y = oy + c.y * cell;
    ctx.fillStyle = '#ffd23f';
    roundRect(ctx, x + 2, y + 2, cell - 4, cell - 4, Math.min(9, cell / 4));
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    roundRect(ctx, x + 4, y + 4, cell - 8, (cell - 8) / 2, 6);
    ctx.fill();
  }
  // Floodwater: animated waves, deeper blue the longer it has stood.
  const frozen = now < frozenUntil;
  for (const [c, depth] of flooded) {
    const x = ox + c.x * cell, y = oy + c.y * cell;
    const t = Math.min(1, depth / 6);
    ctx.fillStyle = frozen
      ? `rgb(${140 + t * 40},${215},${245})`
      : `rgb(${20 + (1 - t) * 40},${120 + (1 - t) * 60},${215})`;
    roundRect(ctx, x + 1, y + 1, cell - 2, cell - 2, Math.min(9, cell / 4));
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.75)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    const waveY = y + cell * (0.35 + 0.14 * Math.sin(now / 260 + c.x * 1.3 + c.y));
    ctx.moveTo(x + 4, waveY);
    ctx.quadraticCurveTo(x + cell / 2, waveY - cell * 0.16, x + cell - 4, waveY);
    ctx.stroke();
    if (frozen) {
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.font = `900 ${Math.max(11, cell * 0.42)}px Arial`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('*', x + cell / 2, y + cell / 2);
    }
  }
  // Start pad
  const start = maze.at(0, maze.rows - 1);
  ctx.fillStyle = '#ff8c42';
  roundRect(ctx, ox + start.x * cell + 3, oy + start.y * cell + 3, cell - 6, cell - 6, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `900 ${Math.max(10, cell * 0.34)}px Arial`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('GO', ox + start.x * cell + cell / 2, oy + start.y * cell + cell / 2 + 1);
  // Exit gate: oversized, pulsing, impossible to miss.
  const ex = ox + exit.x * cell, ey = oy + exit.y * cell;
  const pulse = 1 + 0.06 * Math.sin(now / 180);
  ctx.save();
  ctx.translate(ex + cell / 2, ey + cell / 2);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#16a34a';
  roundRect(ctx, -cell / 2 + 1, -cell / 2 + 1, cell - 2, cell - 2, 10);
  ctx.fill();
  ctx.strokeStyle = '#bbf7d0'; ctx.lineWidth = 3;
  roundRect(ctx, -cell / 2 + 4, -cell / 2 + 4, cell - 8, cell - 8, 8);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.max(11, cell * 0.36)}px Arial`;
  ctx.fillText('EXIT', 0, 1);
  ctx.restore();
  // Walls: thick navy strokes on standing edges only.
  ctx.strokeStyle = '#123a5e';
  ctx.lineWidth = Math.max(5, cell * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const c of maze.cells) {
    const x = ox + c.x * cell, y = oy + c.y * cell;
    if (c.n) { ctx.moveTo(x, y); ctx.lineTo(x + cell, y); }
    if (c.w) { ctx.moveTo(x, y); ctx.lineTo(x, y + cell); }
    if (c.x === maze.cols - 1 && c.e) { ctx.moveTo(x + cell, y); ctx.lineTo(x + cell, y + cell); }
    if (c.y === maze.rows - 1 && c.s) { ctx.moveTo(x, y + cell); ctx.lineTo(x + cell, y + cell); }
  }
  ctx.stroke();
  // Rubble where the drill broke through.
  for (const spot of state.rubble) {
    const x = ox + spot.x * cell + cell / 2, y = oy + spot.y * cell + cell / 2;
    ctx.fillStyle = '#b45309';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + spot.x;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * cell * 0.22, y + Math.sin(a) * cell * 0.22, cell * 0.09, 0, 7);
      ctx.fill();
    }
  }
  // Explorer: orange body, white helmet, facing wedge, raft ring.
  const px = ox + player.px * cell + cell / 2;
  const py = oy + player.py * cell + cell / 2;
  const bob = Math.sin(now / 140) * cell * 0.03;
  if (raftSteps > 0) {
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = Math.max(4, cell * 0.14);
    ctx.beginPath(); ctx.ellipse(px, py + cell * 0.24, cell * 0.44, cell * 0.2, 0, 0, 7); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,.18)';
  ctx.beginPath(); ctx.ellipse(px, py + cell * 0.34, cell * 0.3, cell * 0.11, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#f97316';
  ctx.beginPath(); ctx.arc(px, py + bob, cell * 0.34, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px, py + bob - cell * 0.1, cell * 0.24, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#123a5e';
  const fx = player.face.dx * cell * 0.13, fy = player.face.dy * cell * 0.13;
  ctx.beginPath(); ctx.arc(px + fx - cell * 0.1, py + bob + fy, cell * 0.045, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(px + fx + cell * 0.1, py + bob + fy, cell * 0.045, 0, 7); ctx.fill();
  // Particles
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(ox + p.x * cell, oy + p.y * cell, p.size, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return L;
}

export function drawMinimap(ctx, canvas, state) {
  const { maze, explored, flooded, exit, player } = state;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const cw = canvas.width / maze.cols;
  const ch = canvas.height / maze.rows;
  ctx.fillStyle = '#0b3b5e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const c of explored) {
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(c.x * cw + 0.5, c.y * ch + 0.5, cw - 1, ch - 1);
  }
  for (const [c] of flooded) {
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(c.x * cw + 0.5, c.y * ch + 0.5, cw - 1, ch - 1);
  }
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(exit.x * cw, exit.y * ch, cw, ch);
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.arc(player.cell.x * cw + cw / 2, player.cell.y * ch + ch / 2, Math.max(3, cw * 0.42), 0, 7);
  ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
}
