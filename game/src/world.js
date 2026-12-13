'use strict';
/* The living state of one run: the current vault, the cartographer, the
   wisps that patrol it, and the clock and step counter that judge the run.
   Rendering reads this; input nudges it; nothing here touches the DOM. */

class World {
  constructor(difficultyIndex, seedBase) {
    this.difficulty = DIFFICULTIES[difficultyIndex];
    this.seedBase = seedBase;
    this.vaultIndex = 0;
    this.totalTime = 0;
    this.totalSteps = 0;
    this.totalScore = 0;
    this.events = [];
    this.loadVault(0);
  }

  loadVault(index) {
    this.vaultIndex = index;
    const spec = VAULTS[index];
    this.spec = spec;
    const rng = new Rng(this.seedBase + ':vault' + index);
    this.rng = rng;
    this.maze = new Maze(spec.cols, spec.rows, rng);
    this.maze.braid(spec.braid, rng);

    this.start = this.maze.cell(0, spec.rows - 1);
    const fromStart = this.maze.distancesFrom(this.start);
    this.exit = fromStart.farthest;

    /* The brass key hides far from both the stair and the gate, so the
       cartographer must chart a good share of the vault to earn the way down. */
    const fromExit = this.maze.distancesFrom(this.exit);
    let bestKey = this.start, bestScore = -1;
    for (const c of this.maze.cells) {
      const dS = fromStart.dist.get(c) || 0;
      const dE = fromExit.dist.get(c) || 0;
      const score = Math.min(dS, dE) + rng.range(0, 6);
      if (score > bestScore && c !== this.start && c !== this.exit) {
        bestScore = score; bestKey = c;
      }
    }
    this.keyCell = bestKey;
    this.hasKey = false;
    this.gateOpen = false;

    this.oils = [];
    const oilCandidates = this.maze.cells.filter(c =>
      c !== this.start && c !== this.exit && c !== this.keyCell &&
      (fromStart.dist.get(c) || 0) > 6);
    rng.shuffle(oilCandidates);
    for (let i = 0; i < Math.min(spec.oils, oilCandidates.length); i++) {
      this.oils.push({ cell: oilCandidates[i], taken: false });
    }

    this.player = {
      x: this.start.x + 0.5, y: this.start.y + 0.5,
      vx: 0, vy: 0, facing: 1, walkPhase: 0, moving: false,
      cellX: this.start.x, cellY: this.start.y,
    };
    this.path = null;          // click-to-move waypoints
    this.time = 0;
    this.steps = 0;
    this.oilLeft = 0;
    this.invulnerable = 0;
    this.finished = false;
    this.rattleCooldown = 0;
    this.stepSoundAt = 0;

    this.wisps = [];
    const wispSpawns = this.maze.cells.filter(c =>
      (fromStart.dist.get(c) || 0) > 10 && c !== this.exit);
    rng.shuffle(wispSpawns);
    for (let i = 0; i < spec.wisps && i < wispSpawns.length; i++) {
      const c = wispSpawns[i * 7 % wispSpawns.length];
      this.wisps.push({
        x: c.x + 0.5, y: c.y + 0.5, path: null, wait: rng.range(0, 1.5),
        phase: rng.range(0, Math.PI * 2),
      });
    }
    this.markSeen();
  }

  lightRadius() {
    return BASE_LIGHT + this.difficulty.lightBonus + (this.oilLeft > 0 ? OIL_LIGHT : 0);
  }

  playerCell() {
    return this.maze.cell(Math.floor(this.player.x), Math.floor(this.player.y)) || this.start;
  }

  /* The map fills in as you go: every cell the lantern light touches is
     charted on the cartographer's panel for the rest of the vault. */
  markSeen() {
    const r = this.lightRadius();
    const pc = this.playerCell();
    const reach = Math.ceil(r);
    for (let y = pc.y - reach; y <= pc.y + reach; y++) {
      for (let x = pc.x - reach; x <= pc.x + reach; x++) {
        const c = this.maze.cell(x, y);
        if (!c) continue;
        const dx = c.x + 0.5 - this.player.x;
        const dy = c.y + 0.5 - this.player.y;
        if (dx * dx + dy * dy <= r * r) c.seen = true;
      }
    }
  }

  exploredFraction() {
    let seen = 0;
    for (const c of this.maze.cells) if (c.seen) seen++;
    return seen / this.maze.cells.length;
  }

  blockedSet() {
    if (this.gateOpen) return null;
    return new Set([this.exit.x + ',' + this.exit.y]);
  }

  /* Click-to-move: chart a route through corridors already walked or lit.
     The gate cell is never routed through while it stands locked. */
  orderMoveTo(cell) {
    if (!cell) return false;
    const path = this.maze.findPath(this.playerCell(), cell, this.blockedSet());
    if (!path || path.length < 2) return false;
    this.path = path.slice(1);
    this.events.push('route');
    return true;
  }

  /* Axis-separated movement with wall collision. The player's circle may
     cross a cell edge only where no wall stands (and never into the locked
     gate cell). */
  tryMove(dx, dy) {
    const p = this.player;
    const r = 0.3;
    const gateKey = this.exit.x + ',' + this.exit.y;

    const blockedAt = (x, y) => {
      const cx = Math.floor(x), cy = Math.floor(y);
      const cell = this.maze.cell(cx, cy);
      if (!cell) return true;
      if (!this.gateOpen && (cx + ',' + cy) === gateKey) return true;
      return false;
    };

    // Horizontal axis
    let nx = p.x + dx;
    const curCellX = Math.floor(p.x);
    if (Math.floor(nx + Math.sign(dx) * r) !== curCellX && dx !== 0) {
      const cell = this.maze.cell(curCellX, Math.floor(p.y));
      const wall = dx > 0 ? cell.walls.e : cell.walls.w;
      if (wall) nx = dx > 0 ? curCellX + 1 - r - 0.001 : curCellX + r + 0.001;
    }
    if (!blockedAt(nx + Math.sign(dx) * r, p.y - r * 0.7) &&
        !blockedAt(nx + Math.sign(dx) * r, p.y + r * 0.7)) {
      p.x = nx;
    } else if (dx !== 0) {
      this.events.push('bump');
    }

    // Vertical axis
    let ny = p.y + dy;
    const curCellY = Math.floor(p.y);
    if (Math.floor(ny + Math.sign(dy) * r) !== curCellY && dy !== 0) {
      const cell = this.maze.cell(Math.floor(p.x), curCellY);
      const wall = dy > 0 ? cell.walls.s : cell.walls.n;
      if (wall) ny = dy > 0 ? curCellY + 1 - r - 0.001 : curCellY + r + 0.001;
    }
    if (!blockedAt(p.x - r * 0.7, ny + Math.sign(dy) * r) &&
        !blockedAt(p.x + r * 0.7, ny + Math.sign(dy) * r)) {
      p.y = ny;
    } else if (dy !== 0) {
      this.events.push('bump');
    }
  }

  update(dt, input) {
    if (this.finished) return;
    this.time += dt;
    if (this.oilLeft > 0) this.oilLeft -= dt;
    if (this.invulnerable > 0) this.invulnerable -= dt;
    if (this.rattleCooldown > 0) this.rattleCooldown -= dt;

    const p = this.player;
    const dir = input.direction();
    let vx = 0, vy = 0;
    const speed = PLAYER_SPEED * (input.hurrying() ? PLAYER_HURRY : 1);

    if (dir.dx || dir.dy) {
      this.path = null;
      vx = dir.dx * speed;
      vy = dir.dy * speed;
    } else if (this.path && this.path.length) {
      const target = this.path[0];
      const tx = target.x + 0.5, ty = target.y + 0.5;
      const dx = tx - p.x, dy = ty - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.08) {
        this.path.shift();
      } else {
        vx = (dx / dist) * speed;
        vy = (dy / dist) * speed;
      }
    }

    p.moving = !!(vx || vy);
    if (p.moving) {
      if (vx) p.facing = vx > 0 ? 1 : -1;
      p.walkPhase += dt * (input.hurrying() ? 13 : 9);
      this.tryMove(vx * dt, vy * dt);
      if (this.time >= this.stepSoundAt) {
        this.events.push(input.hurrying() ? 'step-fast' : 'step');
        this.stepSoundAt = this.time + (input.hurrying() ? 0.24 : 0.34);
      }
    }

    const cell = this.playerCell();
    if (cell.x !== p.cellX || cell.y !== p.cellY) {
      p.cellX = cell.x;
      p.cellY = cell.y;
      this.steps++;
    }
    this.markSeen();
    this.checkPickups(cell);
    this.updateWisps(dt);
    this.checkExit(cell);
  }

  checkPickups(cell) {
    if (!this.hasKey && cell === this.keyCell) {
      this.hasKey = true;
      this.events.push('key');
    }
    for (const oil of this.oils) {
      if (!oil.taken && cell === oil.cell) {
        oil.taken = true;
        this.oilLeft = OIL_SECONDS;
        this.events.push('oil');
      }
    }
  }

  checkExit(cell) {
    const p = this.player;
    const nearGate = Math.abs(cell.x - this.exit.x) + Math.abs(cell.y - this.exit.y) === 1;
    if (!this.gateOpen && nearGate && this.rattleCooldown <= 0) {
      const dx = this.exit.x + 0.5 - p.x;
      const dy = this.exit.y + 0.5 - p.y;
      if (Math.hypot(dx, dy) < 1.05) {
        if (this.hasKey) {
          this.gateOpen = true;
          this.events.push('gate');
        } else {
          this.events.push('locked');
          this.rattleCooldown = 2.5;
        }
      }
    }
    if (this.gateOpen && cell === this.exit) {
      this.finished = true;
      this.events.push('vault-clear');
    }
  }

  updateWisps(dt) {
    const p = this.player;
    for (const wisp of this.wisps) {
      wisp.phase += dt * 3;
      if (wisp.wait > 0) { wisp.wait -= dt; continue; }
      if (!wisp.path || !wisp.path.length) {
        const from = this.maze.cell(Math.floor(wisp.x), Math.floor(wisp.y));
        const target = this.rng.pick(this.maze.cells);
        const path = from && this.maze.findPath(from, target, this.blockedSet());
        wisp.path = path ? path.slice(1) : null;
        if (!wisp.path) { wisp.wait = 0.5; continue; }
      }
      const target = wisp.path[0];
      const dx = target.x + 0.5 - wisp.x;
      const dy = target.y + 0.5 - wisp.y;
      const dist = Math.hypot(dx, dy);
      const speed = this.difficulty.wispSpeed;
      if (dist < 0.06) {
        wisp.path.shift();
        if (!wisp.path.length) wisp.wait = this.rng.range(0.2, 1.2);
      } else {
        wisp.x += (dx / dist) * speed * dt;
        wisp.y += (dy / dist) * speed * dt;
      }

      if (this.invulnerable <= 0 &&
          Math.hypot(wisp.x - p.x, wisp.y - p.y) < WISP_TOUCH) {
        this.time += this.difficulty.wispPenalty;
        this.invulnerable = 2;
        this.path = null;
        // Knocked back toward the stair, lantern swinging.
        const back = this.maze.findPath(this.playerCell(), this.start, this.blockedSet());
        if (back && back.length > 3) {
          const landing = back[Math.min(3, back.length - 1)];
          p.x = landing.x + 0.5;
          p.y = landing.y + 0.5;
          p.cellX = landing.x;
          p.cellY = landing.y;
        }
        this.events.push('wisp');
      }
    }
  }

  /* Score for the finished vault: charting is the base wage, beating par
     time and par steps pays the bonus, exploration adds a cartographer's fee. */
  vaultScore() {
    const timeBonus = Math.max(0, Math.round((this.spec.parTime - this.time) * 4));
    const stepBonus = Math.max(0, (this.spec.parSteps - this.steps) * 2);
    const chartBonus = Math.round(this.exploredFraction() * 300);
    return (500 + timeBonus + stepBonus + chartBonus) * this.difficulty.scoreMul;
  }

  commitVault() {
    const score = this.vaultScore();
    this.totalScore += score;
    this.totalTime += this.time;
    this.totalSteps += this.steps;
    return score;
  }
}

function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds % 1) * 10);
  return m + ':' + String(s).padStart(2, '0') + '.' + tenths;
}
