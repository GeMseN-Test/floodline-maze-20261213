// FLOODLINE maze core: seeded generation, BFS distances, solution path.
// A maze is a grid of cells; each cell stores which of its 4 walls stand.
// Walls are stored twice (once per neighbour) and always kept in sync,
// including when the drill breaks one.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opp: 's' },
  { dx: 1, dy: 0, wall: 'e', opp: 'w' },
  { dx: 0, dy: 1, wall: 's', opp: 'n' },
  { dx: -1, dy: 0, wall: 'w', opp: 'e' },
];

export function generateMaze(cols, rows, seed, braidChance = 0.12) {
  const rand = makeRng(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, n: true, e: true, s: true, w: true, seen: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x];
  // Recursive-backtracker carve: a perfect maze first...
  const stack = [at(0, 0)];
  at(0, 0).seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, cell: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter((o) => o.cell && !o.cell.seen);
    if (!options.length) { stack.pop(); continue; }
    const pick = options[Math.floor(rand() * options.length)];
    cur[pick.d.wall] = false;
    pick.cell[pick.d.opp] = false;
    pick.cell.seen = true;
    stack.push(pick.cell);
  }
  // ...then braid a few loops in, so escaping the flood has real choices
  // instead of one forced corridor with dead ends that only punish.
  for (const cell of cells) {
    if (rand() > braidChance) continue;
    const standing = DIRS.filter((d) => cell[d.wall] && at(cell.x + d.dx, cell.y + d.dy));
    if (!standing.length) continue;
    const d = standing[Math.floor(rand() * standing.length)];
    cell[d.wall] = false;
    at(cell.x + d.dx, cell.y + d.dy)[d.opp] = false;
  }
  for (const cell of cells) delete cell.seen;
  return { cols, rows, cells, at };
}

export function neighbours(maze, cell) {
  const out = [];
  for (const d of DIRS) {
    if (cell[d.wall]) continue;
    const n = maze.at(cell.x + d.dx, cell.y + d.dy);
    if (n) out.push(n);
  }
  return out;
}

// BFS distance (in steps) from one cell to every reachable cell.
// The flood front and the par time both read from this one table.
export function distanceField(maze, from) {
  const dist = new Map();
  const queue = [from];
  dist.set(from, 0);
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    for (const n of neighbours(maze, cur)) {
      if (!dist.has(n)) {
        dist.set(n, dist.get(cur) + 1);
        queue.push(n);
      }
    }
  }
  return dist;
}

// Shortest path from start to goal as a list of cells, start first.
export function solutionPath(maze, start, goal) {
  const dist = distanceField(maze, goal);
  if (!dist.has(start)) return [];
  const path = [start];
  let cur = start;
  while (cur !== goal) {
    const next = neighbours(maze, cur)
      .filter((n) => dist.get(n) === dist.get(cur) - 1)
      .sort((a, b) => (a.y - b.y) || (a.x - b.x))[0];
    if (!next) return [];
    path.push(next);
    cur = next;
  }
  return path;
}

export function breakWall(maze, cell, dir) {
  const other = maze.at(cell.x + dir.dx, cell.y + dir.dy);
  if (!other || !cell[dir.wall]) return false;
  cell[dir.wall] = false;
  other[dir.opp] = false;
  return true;
}
