'use strict';
/* Maze generation and pathfinding.
   A vault is a grid of cells; each cell knows which of its four walls stand.
   Generation is a recursive-backtracker carve followed by "braiding":
   knocking extra walls through so the maze has loops and route choices
   instead of one forced corridor. */

const DIR = [
  { dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { dx: 1, dy: 0,  wall: 'e', opposite: 'w' },
  { dx: 0, dy: 1,  wall: 's', opposite: 'n' },
  { dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

class Maze {
  constructor(cols, rows, rng) {
    this.cols = cols;
    this.rows = rows;
    this.cells = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        this.cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
      }
    }
    this.carve(rng);
  }

  cell(x, y) {
    if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return null;
    return this.cells[y * this.cols + x];
  }

  carve(rng) {
    const visited = new Set();
    const stack = [this.cell(0, 0)];
    visited.add(stack[0]);
    while (stack.length) {
      const cur = stack[stack.length - 1];
      const options = [];
      for (const d of DIR) {
        const next = this.cell(cur.x + d.dx, cur.y + d.dy);
        if (next && !visited.has(next)) options.push({ d, next });
      }
      if (!options.length) { stack.pop(); continue; }
      const { d, next } = rng.pick(options);
      cur.walls[d.wall] = false;
      next.walls[d.opposite] = false;
      visited.add(next);
      stack.push(next);
    }
  }

  /* Knock through a fraction of the remaining interior walls so the vault
     offers shortcuts and escape routes from the wisps. */
  braid(fraction, rng) {
    const candidates = [];
    for (const c of this.cells) {
      if (c.x + 1 < this.cols && c.walls.e) candidates.push([c, DIR[1]]);
      if (c.y + 1 < this.rows && c.walls.s) candidates.push([c, DIR[2]]);
    }
    rng.shuffle(candidates);
    const knock = Math.floor(candidates.length * fraction);
    for (let i = 0; i < knock; i++) {
      const [c, d] = candidates[i];
      const next = this.cell(c.x + d.dx, c.y + d.dy);
      c.walls[d.wall] = false;
      next.walls[d.opposite] = false;
    }
  }

  /* Open neighbours of a cell, honouring an optional blocked set ("x,y" keys)
     used for the locked gate. */
  neighbours(c, blocked) {
    const out = [];
    for (const d of DIR) {
      if (c.walls[d.wall]) continue;
      const next = this.cell(c.x + d.dx, c.y + d.dy);
      if (!next) continue;
      if (blocked && blocked.has(next.x + ',' + next.y)) continue;
      out.push(next);
    }
    return out;
  }

  /* Breadth-first distances from a cell; also yields the farthest cell,
     which is where the exit and the key like to hide. */
  distancesFrom(start, blocked) {
    const dist = new Map();
    const queue = [start];
    dist.set(start, 0);
    let farthest = start;
    while (queue.length) {
      const cur = queue.shift();
      for (const next of this.neighbours(cur, blocked)) {
        if (dist.has(next)) continue;
        dist.set(next, dist.get(cur) + 1);
        if (dist.get(next) > dist.get(farthest)) farthest = next;
        queue.push(next);
      }
    }
    return { dist, farthest };
  }

  /* Shortest path as a list of cells, or null when unreachable. */
  findPath(from, to, blocked) {
    if (from === to) return [from];
    const parent = new Map([[from, null]]);
    const queue = [from];
    while (queue.length) {
      const cur = queue.shift();
      for (const next of this.neighbours(cur, blocked)) {
        if (parent.has(next)) continue;
        parent.set(next, cur);
        if (next === to) {
          const path = [to];
          let p = cur;
          while (p) { path.unshift(p); p = parent.get(p); }
          return path;
        }
        queue.push(next);
      }
    }
    return null;
  }
}
