// FLOODLINE main: game state, flood simulation, tools, input, HUD.
// Water spreads from the start corner along BFS distance, so it always
// chases through real corridors and never jumps a wall. The front moves
// in cells-per-second after a head start; freeze pauses it, the raft
// lets you cross it, the drill opens a shortcut through one wall.

import { generateMaze, distanceField, solutionPath, breakWall, DIRS } from './maze.js';
import { roomSpec, parSeconds, loadSave, storeSave, totalMedals, ROOM_COUNT } from './campaign.js';
import { drawBoard, drawMinimap } from './renderer.js';
import { sfx } from './audio.js';

const board = document.getElementById('board');
const bctx = board.getContext('2d');
const minimap = document.getElementById('minimap');
const mctx = minimap.getContext('2d');
const $ = (id) => document.getElementById(id);

const save = loadSave();
let state = null;
let lastFrame = performance.now();

function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function startRoom(index, staged = null) {
  const spec = roomSpec(index);
  const maze = generateMaze(spec.cols, spec.rows, spec.seed);
  const start = maze.at(0, maze.rows - 1);
  const exit = maze.at(maze.cols - 1, 0);
  const solution = solutionPath(maze, start, exit);
  state = {
    spec, maze, start, exit, solution,
    distFromStart: distanceField(maze, start),
    player: { cell: start, px: start.x, py: start.y, face: { dx: 1, dy: 0 } },
    explored: new Set([start]),
    flooded: new Map(),
    rubble: [],
    steps: 0,
    elapsed: 0,
    floodFront: -spec.headStartSec * spec.floodCellsPerSec,
    frozenUntil: 0,
    raftSteps: 0,
    tools: { ...spec.tools },
    particles: [],
    phase: 'playing', // playing | won | drowned | complete
    par: parSeconds(solution.length - 1, spec.chapter),
    totalSteps: staged?.totalSteps ?? 0,
    totalTime: staged?.totalTime ?? 0,
  };
  $('chapter').textContent = spec.chapterName;
  $('banner').style.display = 'none';
  buildRoomDots();
  refreshHud();
  if (staged) stageShot(staged);
}

function buildRoomDots() {
  const wrap = $('rooms');
  wrap.innerHTML = '';
  for (let i = 0; i < ROOM_COUNT; i++) {
    const dot = document.createElement('div');
    dot.className = 'roomdot'
      + (i === state.spec.index ? ' now' : '')
      + (save.medals[i] > 0 ? ' done' : '')
      + (i >= save.unlocked ? ' locked' : '');
    dot.textContent = i + 1;
    dot.title = `Room ${i + 1}`;
    if (i < save.unlocked) dot.onclick = () => startRoom(i);
    wrap.appendChild(dot);
  }
}

function refreshHud() {
  $('h-room').textContent = `${state.spec.index + 1}/16`;
  $('h-time').textContent = fmtTime(state.elapsed);
  $('h-par').textContent = fmtTime(state.par);
  $('h-steps').textContent = state.steps;
  const pct = Math.round((state.explored.size / state.maze.cells.length) * 100);
  $('h-explored').textContent = `${pct}%`;
  $('h-medals').textContent = `${totalMedals(save)}/48`;
  for (const name of ['freeze', 'drill', 'raft']) {
    $(`c-${name}`).textContent = state.tools[name];
    $(`tool-${name}`).classList.toggle('empty', state.tools[name] <= 0);
  }
  $('tool-raft').classList.toggle('active', state.raftSteps > 0);
}

function burst(cell, color, n = 14, speed = 2.2) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    state.particles.push({
      x: cell.x + 0.5, y: cell.y + 0.5,
      vx: Math.cos(a) * speed * (0.4 + Math.random()),
      vy: Math.sin(a) * speed * (0.4 + Math.random()) - 0.8,
      life: 1, size: 2.5 + Math.random() * 3.5, color,
    });
  }
}

function tryMove(dx, dy) {
  if (!state || state.phase !== 'playing') return;
  const dir = DIRS.find((d) => d.dx === dx && d.dy === dy);
  state.player.face = { dx, dy };
  const from = state.player.cell;
  if (from[dir.wall]) { sfx.bump(); return; }
  const next = state.maze.at(from.x + dx, from.y + dy);
  if (!next) return;
  state.player.cell = next;
  state.steps++;
  state.explored.add(next);
  // The map fills with what you can see: open neighbours count too.
  for (const d of DIRS) {
    if (!next[d.wall]) {
      const seen = state.maze.at(next.x + d.dx, next.y + d.dy);
      if (seen) state.explored.add(seen);
    }
  }
  if (state.raftSteps > 0 && state.flooded.has(next)) state.raftSteps--;
  sfx.step();
  if (next === state.exit) return winRoom();
  checkDrowning();
  refreshHud();
}

function checkDrowning() {
  if (state.phase !== 'playing') return;
  if (state.flooded.has(state.player.cell) && state.raftSteps <= 0) {
    state.phase = 'drowned';
    sfx.splash();
    burst(state.player.cell, '#38bdf8', 26, 3);
    showBanner('SWEPT AWAY!', '',
      `The flood caught you in room ${state.spec.index + 1}. ` +
      'Freeze it, drill a shortcut, or raft across — then run again.',
      'RETRY ROOM', () => startRoom(state.spec.index));
  }
}

function winRoom() {
  state.phase = state.spec.index === ROOM_COUNT - 1 ? 'complete' : 'won';
  sfx.win();
  burst(state.exit, '#ffd23f', 34, 3.2);
  burst(state.exit, '#16a34a', 22, 2.4);
  const exploredPct = state.explored.size / state.maze.cells.length;
  let medals = 1; // finishing
  if (state.elapsed <= state.par) medals++; // under par time
  if (exploredPct >= 0.55 || state.steps <= (state.solution.length - 1) * 1.25) medals++;
  const idx = state.spec.index;
  if (medals > save.medals[idx]) save.medals[idx] = medals;
  save.unlocked = Math.min(ROOM_COUNT, Math.max(save.unlocked, idx + 2));
  const prevBest = save.bestTime[idx];
  if (!prevBest || state.elapsed < prevBest) save.bestTime[idx] = Math.round(state.elapsed);
  storeSave(save);
  buildRoomDots();
  refreshHud();
  const stars = '★'.repeat(medals) + '☆'.repeat(3 - medals);
  if (state.phase === 'complete') {
    showBanner('CAMPAIGN COMPLETE!', stars,
      `All 16 flooding mazes escaped! ${totalMedals(save)}/48 medals. ` +
      `Final room ${fmtTime(state.elapsed)} in ${state.steps} steps, map ${Math.round(exploredPct * 100)}% filled.`,
      'PLAY AGAIN', () => startRoom(0));
  } else {
    showBanner(`ROOM ${idx + 1} CLEAR!`, stars,
      `${fmtTime(state.elapsed)} (par ${fmtTime(state.par)}) · ${state.steps} steps · ` +
      `map ${Math.round(exploredPct * 100)}% filled · ${totalMedals(save)}/48 medals`,
      'NEXT ROOM ▶', () => startRoom(idx + 1));
  }
}

let bannerAction = null;
function showBanner(title, medals, text, button, action) {
  $('b-title').textContent = title;
  $('b-medals').textContent = medals;
  $('b-medals').style.color = '#f59e0b';
  $('b-text').textContent = text;
  $('b-next').textContent = button;
  bannerAction = action;
  $('banner').style.display = 'flex';
}
$('b-next').onclick = () => { if (bannerAction) bannerAction(); };

function useFreeze() {
  if (state.phase !== 'playing' || state.tools.freeze <= 0) return;
  state.tools.freeze--;
  state.frozenUntil = performance.now() + 5000;
  sfx.freeze();
  burst(state.player.cell, '#bae6fd', 18, 2);
  refreshHud();
}

function useDrill() {
  if (state.phase !== 'playing' || state.tools.drill <= 0) return;
  const dir = DIRS.find((d) => d.dx === state.player.face.dx && d.dy === state.player.face.dy);
  if (!dir || !state.player.cell[dir.wall]) { sfx.bump(); return; }
  if (breakWall(state.maze, state.player.cell, dir)) {
    state.tools.drill--;
    state.rubble.push({ x: state.player.cell.x + dir.dx * 0.5, y: state.player.cell.y + dir.dy * 0.5 });
    // New shortcut changes flood routes too: recompute distances.
    state.distFromStart = distanceField(state.maze, state.start);
    sfx.drill();
    burst(state.player.cell, '#d97706', 20, 2.6);
    refreshHud();
  }
}

function useRaft() {
  if (state.phase !== 'playing' || state.tools.raft <= 0) return;
  state.tools.raft--;
  state.raftSteps = 5;
  sfx.raft();
  burst(state.player.cell, '#fbbf24', 12, 1.6);
  refreshHud();
}

$('tool-freeze').onclick = useFreeze;
$('tool-drill').onclick = useDrill;
$('tool-raft').onclick = useRaft;

const KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};
window.addEventListener('keydown', (ev) => {
  if (ev.code === 'KeyF' || ev.code === 'Digit1') return useFreeze();
  if (ev.code === 'KeyX' || ev.code === 'Digit2') return useDrill();
  if (ev.code === 'KeyR' || ev.code === 'Digit3') return useRaft();
  if (ev.code === 'Space') { ev.preventDefault(); return startRoom(state.spec.index); }
  if (ev.code === 'Enter' && state.phase !== 'playing' && bannerAction) return bannerAction();
  const move = KEYS[ev.code];
  if (move) { ev.preventDefault(); tryMove(move[0], move[1]); }
});

document.querySelectorAll('#dpad button').forEach((btn) => {
  btn.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    const [dx, dy] = btn.dataset.dir.split(',').map(Number);
    tryMove(dx, dy);
  });
});

let touchStart = null;
board.addEventListener('pointerdown', (ev) => { touchStart = { x: ev.clientX, y: ev.clientY }; });
board.addEventListener('pointerup', (ev) => {
  if (!touchStart) return;
  const dx = ev.clientX - touchStart.x;
  const dy = ev.clientY - touchStart.y;
  touchStart = null;
  if (Math.hypot(dx, dy) < 24) return;
  if (Math.abs(dx) > Math.abs(dy)) tryMove(Math.sign(dx), 0);
  else tryMove(0, Math.sign(dy));
});

function tick(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (state) {
    if (state.phase === 'playing') {
      state.elapsed += dt;
      if (now >= state.frozenUntil) {
        state.floodFront += state.spec.floodCellsPerSec * dt;
      }
      // Flood every cell whose corridor distance the front has passed.
      for (const [cell, dist] of state.distFromStart) {
        if (dist <= state.floodFront && cell !== state.exit) {
          if (!state.flooded.has(cell)) {
            state.flooded.set(cell, 0);
            if (cell === state.player.cell) checkDrowning();
          } else {
            state.flooded.set(cell, state.flooded.get(cell) + dt);
          }
        }
      }
      if (Math.floor(state.elapsed * 4) !== Math.floor((state.elapsed - dt) * 4)) refreshHud();
    }
    // Smooth player glide toward the logical cell.
    const p = state.player;
    p.px += (p.cell.x - p.px) * Math.min(1, dt * 14);
    p.py += (p.cell.y - p.py) * Math.min(1, dt * 14);
    for (const particle of state.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 3.5 * dt;
      particle.life -= dt * 1.1;
    }
    state.particles = state.particles.filter((p2) => p2.life > 0);
    drawBoard(bctx, board, state, now);
    drawMinimap(mctx, minimap, state);
  }
  requestAnimationFrame(tick);
}

// Screenshot staging (?shot=1..4): deterministic, sequential progression —
// room 1 start, room 4 flood chase, room 9 drilled shortcut, room 16
// campaign complete. The player auto-walks the true solution so the
// gold trail, flood and HUD all show a real mid-run state.
function stageShot(staged) {
  const walk = staged.walk ?? 0;
  const path = state.solution;
  const upto = Math.min(path.length - 1, Math.floor(walk * (path.length - 1)));
  for (let i = 0; i <= upto; i++) state.explored.add(path[i]);
  // A few honest detours so the filled map is not a single line.
  for (let i = 0; i <= upto; i += 3) {
    const c = path[i];
    for (const d of DIRS) {
      if (!c[d.wall]) {
        const n = state.maze.at(c.x + d.dx, c.y + d.dy);
        if (n) state.explored.add(n);
      }
    }
  }
  const here = path[upto];
  state.player.cell = here;
  state.player.px = here.x;
  state.player.py = here.y;
  if (upto > 0) {
    state.player.face = { dx: Math.sign(here.x - path[upto - 1].x), dy: Math.sign(here.y - path[upto - 1].y) };
  }
  state.steps = upto + Math.floor(upto * 0.3);
  state.elapsed = staged.elapsed ?? state.steps * 0.45;
  state.floodFront = staged.floodFront ?? -2;
  for (const [cell, dist] of state.distFromStart) {
    if (dist <= state.floodFront && cell !== state.exit) {
      state.flooded.set(cell, state.floodFront - dist);
    }
  }
  if (staged.drill) {
    // Break a wall beside the player and show the rubble shortcut.
    const dir = DIRS.find((d) => here[d.wall] && state.maze.at(here.x + d.dx, here.y + d.dy));
    if (dir && breakWall(state.maze, here, dir)) {
      state.rubble.push({ x: here.x + dir.dx * 0.5, y: here.y + dir.dy * 0.5 });
      state.tools.drill = Math.max(0, state.tools.drill - 1);
      burst(here, '#d97706', 16, 2.2);
    }
  }
  if (staged.raft) state.raftSteps = 3;
  if (staged.complete) {
    state.phase = 'complete';
    save.medals = save.medals.map((m, i) => (i < 15 ? 3 : 3));
    save.unlocked = ROOM_COUNT;
    buildRoomDots();
    showBanner('CAMPAIGN COMPLETE!', '★★★',
      `All 16 flooding mazes escaped! 48/48 medals. Final room ${fmtTime(state.elapsed)} ` +
      `in ${state.steps} steps. The water never caught you.`,
      'PLAY AGAIN', () => startRoom(0));
  }
  refreshHud();
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot === '1') startRoom(0, { walk: 0.22, floodFront: 1, elapsed: 9 });
else if (shot === '2') startRoom(3, { walk: 0.55, floodFront: 9, elapsed: 21 });
else if (shot === '3') startRoom(8, { walk: 0.62, floodFront: 14, elapsed: 24, drill: true });
else if (shot === '4') startRoom(15, { walk: 0.97, floodFront: 33, elapsed: 25, complete: true });
else startRoom(Math.min(save.unlocked - 1, ROOM_COUNT - 1));

requestAnimationFrame(tick);
