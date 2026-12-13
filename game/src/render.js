'use strict';
/* Rendering: the lantern-lit vault on the left, the cartographer's panel on
   the right where the map inks itself in as corridors are walked, and a HUD
   bar carrying the clock and step counter that judge every run. */

class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camX = 0;
    this.camY = 0;
    this.shake = 0;
    this.time = 0;
  }

  cameraFor(world) {
    const p = world.player;
    const worldW = world.maze.cols * TILE;
    const worldH = world.maze.rows * TILE;
    let cx = p.x * TILE - PLAY_W / 2;
    let cy = p.y * TILE - PLAY_H / 2;
    cx = worldW <= PLAY_W ? (worldW - PLAY_W) / 2 : Math.max(0, Math.min(worldW - PLAY_W, cx));
    cy = worldH <= PLAY_H ? (worldH - PLAY_H) / 2 : Math.max(0, Math.min(worldH - PLAY_H, cy));
    return { cx, cy };
  }

  screenToCell(world, px, py) {
    if (px > PLAY_W || py < HUD_H) return null;
    const { cx, cy } = this.cameraFor(world);
    const x = Math.floor((px + cx) / TILE);
    const y = Math.floor((py - HUD_H + cy) / TILE);
    return world.maze.cell(x, y);
  }

  draw(world, dt) {
    this.time += dt;
    const ctx = this.ctx;
    ctx.fillStyle = PALETTE.ink;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    this.drawVault(world);
    this.drawPanel(world);
    this.drawHud(world);
  }

  drawVault(world) {
    const ctx = this.ctx;
    const { cx, cy } = this.cameraFor(world);
    this.camX = cx; this.camY = cy;
    let shakeX = 0, shakeY = 0;
    if (this.shake > 0) {
      shakeX = (Math.random() - 0.5) * this.shake * 14;
      shakeY = (Math.random() - 0.5) * this.shake * 14;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, HUD_H, PLAY_W, PLAY_H);
    ctx.clip();
    ctx.translate(-cx + shakeX, HUD_H - cy + shakeY);

    this.drawFloor(world);
    this.drawExit(world);
    this.drawPickups(world);
    this.drawRoute(world);
    for (const wisp of world.wisps) this.drawWisp(world, wisp);
    this.drawPlayer(world);
    this.drawWalls(world);

    ctx.restore();

    // Lantern darkness: everything beyond the light drowns in blue-black.
    const p = world.player;
    const sx = p.x * TILE - cx + shakeX;
    const sy = HUD_H + p.y * TILE - cy + shakeY;
    const lightPx = world.lightRadius() * TILE;
    const flicker = 1 + Math.sin(this.time * 11) * 0.012 + Math.sin(this.time * 23.7) * 0.008;
    const grad = ctx.createRadialGradient(sx, sy, lightPx * 0.25, sx, sy, lightPx * flicker);
    grad.addColorStop(0, 'rgba(4,6,16,0)');
    grad.addColorStop(0.5, 'rgba(4,6,16,0.10)');
    grad.addColorStop(0.8, 'rgba(4,6,16,0.52)');
    grad.addColorStop(1, 'rgba(3,5,13,0.80)');
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, HUD_H, PLAY_W, PLAY_H);
    ctx.clip();
    ctx.fillStyle = grad;
    ctx.fillRect(0, HUD_H, PLAY_W, PLAY_H);
    // Warm lantern glow at the heart of the light.
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, lightPx * 0.55);
    glow.addColorStop(0, 'rgba(255,196,92,0.20)');
    glow.addColorStop(1, 'rgba(255,196,92,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, HUD_H, PLAY_W, PLAY_H);
    ctx.restore();
  }

  cellHash(x, y, salt) {
    let h = (x * 374761393 + y * 668265263 + (salt || 0) * 2246822519) >>> 0;
    h = Math.imul(h ^ (h >> 13), 1274126177);
    return ((h ^ (h >> 16)) >>> 0) / 4294967296;
  }

  drawFloor(world) {
    const ctx = this.ctx;
    const maze = world.maze;
    for (const c of maze.cells) {
      const px = c.x * TILE, py = c.y * TILE;
      ctx.fillStyle = c.seen ? PALETTE.floorSeen
        : ((c.x + c.y) % 2 ? PALETTE.floorA : PALETTE.floorB);
      ctx.fillRect(px, py, TILE, TILE);
      // Flagstone seams.
      ctx.strokeStyle = 'rgba(10,14,28,0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
      const roll = this.cellHash(c.x, c.y, 7);
      if (roll < 0.14) {
        // A drowned puddle catching the lantern light.
        ctx.fillStyle = 'rgba(110,170,230,0.20)';
        ctx.beginPath();
        ctx.ellipse(px + TILE * (0.3 + roll), py + TILE * 0.62, TILE * 0.3, TILE * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (roll > 0.9) {
        // Cracked stone.
        ctx.strokeStyle = 'rgba(8,11,22,0.7)';
        ctx.beginPath();
        ctx.moveTo(px + 8, py + TILE - 10);
        ctx.lineTo(px + TILE * 0.45, py + TILE * 0.5);
        ctx.lineTo(px + TILE - 9, py + 12);
        ctx.stroke();
      }
    }
    // The stair you came down.
    const s = world.start;
    ctx.fillStyle = '#101830';
    ctx.fillRect(s.x * TILE + 6, s.y * TILE + 6, TILE - 12, TILE - 12);
    ctx.fillStyle = '#2c3a5e';
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(s.x * TILE + 8 + i * 4, s.y * TILE + 10 + i * 9, TILE - 16 - i * 8, 5);
    }
  }

  drawWalls(world) {
    const ctx = this.ctx;
    const maze = world.maze;
    ctx.lineCap = 'square';
    const segment = (x1, y1, x2, y2) => {
      ctx.strokeStyle = PALETTE.wallEdge;
      ctx.lineWidth = 13;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = PALETTE.wallFace;
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = PALETTE.wallTop;
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(x1, y1 - 2.5); ctx.lineTo(x2, y2 - 2.5); ctx.stroke();
    };
    for (const c of maze.cells) {
      const px = c.x * TILE, py = c.y * TILE;
      if (c.walls.n) segment(px, py, px + TILE, py);
      if (c.walls.w) segment(px, py, px, py + TILE);
      if (c.x === maze.cols - 1 && c.walls.e) segment(px + TILE, py, px + TILE, py + TILE);
      if (c.y === maze.rows - 1 && c.walls.s) segment(px, py + TILE, px + TILE, py + TILE);
    }
    // Corner posts where walls meet.
    ctx.fillStyle = '#46598c';
    for (let y = 0; y <= maze.rows; y++) {
      for (let x = 0; x <= maze.cols; x++) {
        ctx.beginPath();
        ctx.arc(x * TILE, y * TILE, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawExit(world) {
    const ctx = this.ctx;
    const e = world.exit;
    const px = e.x * TILE, py = e.y * TILE;
    const cxp = px + TILE / 2, cyp = py + TILE / 2;
    // Portal of descending light.
    const pulse = 0.75 + Math.sin(this.time * 3.2) * 0.25;
    const grad = ctx.createRadialGradient(cxp, cyp, 2, cxp, cyp, TILE * 0.62);
    grad.addColorStop(0, 'rgba(190,255,240,' + (0.95 * pulse) + ')');
    grad.addColorStop(0.55, 'rgba(87,217,197,0.55)');
    grad.addColorStop(1, 'rgba(87,217,197,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cxp, cyp, TILE * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.teal;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cxp, cyp, TILE * 0.34, this.time * 1.4, this.time * 1.4 + Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cxp, cyp, TILE * 0.22, -this.time * 2, -this.time * 2 + Math.PI * 1.4);
    ctx.stroke();
    // Down-arrow: the way down, unmistakable in a screenshot.
    ctx.fillStyle = '#eafff8';
    ctx.beginPath();
    ctx.moveTo(cxp - 7, cyp - 9);
    ctx.lineTo(cxp + 7, cyp - 9);
    ctx.lineTo(cxp, cyp + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(cxp - 2.5, cyp - 16, 5, 8);

    if (!world.gateOpen) {
      // The brass gate: bars and a great round lock.
      ctx.strokeStyle = PALETTE.brass;
      ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        const bx = px + 7 + i * ((TILE - 14) / 3);
        ctx.beginPath(); ctx.moveTo(bx, py + 3); ctx.lineTo(bx, py + TILE - 3); ctx.stroke();
      }
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(px + 2, py + 8); ctx.lineTo(px + TILE - 2, py + 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px + 2, py + TILE - 8); ctx.lineTo(px + TILE - 2, py + TILE - 8); ctx.stroke();
      ctx.fillStyle = '#8a6414';
      ctx.beginPath(); ctx.arc(cxp, cyp, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath(); ctx.arc(cxp, cyp, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4a3608';
      ctx.beginPath(); ctx.arc(cxp, cyp - 2, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(cxp - 1.6, cyp - 2, 3.2, 7);
    }
  }

  drawPickups(world) {
    const ctx = this.ctx;
    // Brass key, bobbing and glinting.
    if (!world.hasKey) {
      const k = world.keyCell;
      const cxp = (k.x + 0.5) * TILE;
      const cyp = (k.y + 0.5) * TILE + Math.sin(this.time * 2.6) * 3;
      const halo = ctx.createRadialGradient(cxp, cyp, 1, cxp, cyp, 26);
      halo.addColorStop(0, 'rgba(244,201,93,0.55)');
      halo.addColorStop(1, 'rgba(244,201,93,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(cxp, cyp, 26, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cxp - 7, cyp, 6.5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cxp - 1, cyp); ctx.lineTo(cxp + 13, cyp); ctx.stroke();
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(cxp + 8, cyp); ctx.lineTo(cxp + 8, cyp + 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cxp + 13, cyp); ctx.lineTo(cxp + 13, cyp + 9); ctx.stroke();
    }
    // Lantern-oil flasks.
    for (const oil of world.oils) {
      if (oil.taken) continue;
      const cxp = (oil.cell.x + 0.5) * TILE;
      const cyp = (oil.cell.y + 0.5) * TILE + Math.sin(this.time * 2.2 + oil.cell.x) * 2;
      ctx.fillStyle = 'rgba(255,170,60,0.35)';
      ctx.beginPath(); ctx.arc(cxp, cyp, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c97b2d';
      ctx.beginPath();
      ctx.moveTo(cxp - 6, cyp + 9);
      ctx.quadraticCurveTo(cxp - 8, cyp - 4, cxp - 2.5, cyp - 7);
      ctx.lineTo(cxp - 2.5, cyp - 12);
      ctx.lineTo(cxp + 2.5, cyp - 12);
      ctx.lineTo(cxp + 2.5, cyp - 7);
      ctx.quadraticCurveTo(cxp + 8, cyp - 4, cxp + 6, cyp + 9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd97a';
      ctx.fillRect(cxp - 3.5, cyp - 1, 7, 6);
    }
  }

  drawRoute(world) {
    if (!world.path || !world.path.length) return;
    const ctx = this.ctx;
    ctx.strokeStyle = 'rgba(244,201,93,0.75)';
    ctx.lineWidth = 3;
    ctx.setLineDash([2, 9]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(world.player.x * TILE, world.player.y * TILE);
    for (const c of world.path) ctx.lineTo((c.x + 0.5) * TILE, (c.y + 0.5) * TILE);
    ctx.stroke();
    ctx.setLineDash([]);
    const end = world.path[world.path.length - 1];
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc((end.x + 0.5) * TILE, (end.y + 0.5) * TILE, 9 + Math.sin(this.time * 5) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawWisp(world, wisp) {
    const ctx = this.ctx;
    const cxp = wisp.x * TILE;
    const cyp = wisp.y * TILE + Math.sin(wisp.phase) * 4;
    const halo = ctx.createRadialGradient(cxp, cyp, 1, cxp, cyp, 34);
    halo.addColorStop(0, 'rgba(159,216,255,0.65)');
    halo.addColorStop(1, 'rgba(159,216,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(cxp, cyp, 34, 0, Math.PI * 2); ctx.fill();
    // Tattered cloak of cold flame.
    ctx.fillStyle = 'rgba(205,238,255,0.92)';
    ctx.beginPath();
    ctx.moveTo(cxp, cyp - 15);
    ctx.quadraticCurveTo(cxp + 11, cyp - 6, cxp + 9, cyp + 8);
    ctx.lineTo(cxp + 4, cyp + 3 + Math.sin(wisp.phase * 2) * 2);
    ctx.lineTo(cxp, cyp + 11);
    ctx.lineTo(cxp - 4, cyp + 3 - Math.sin(wisp.phase * 2) * 2);
    ctx.lineTo(cxp - 9, cyp + 8);
    ctx.quadraticCurveTo(cxp - 11, cyp - 6, cxp, cyp - 15);
    ctx.fill();
    // Hollow eyes.
    ctx.fillStyle = '#12304d';
    ctx.beginPath(); ctx.arc(cxp - 4, cyp - 4, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cxp + 4, cyp - 4, 2.4, 0, Math.PI * 2); ctx.fill();
  }

  drawPlayer(world) {
    const ctx = this.ctx;
    const p = world.player;
    const cxp = p.x * TILE;
    const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3 : Math.sin(this.time * 2) * 0.8;
    const cyp = p.y * TILE - bob;
    if (world.invulnerable > 0 && Math.floor(this.time * 12) % 2 === 0) ctx.globalAlpha = 0.45;

    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(cxp, p.y * TILE + 15, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak.
    const sway = p.moving ? Math.sin(p.walkPhase) * 3 : 0;
    ctx.fillStyle = '#7a3b2e';
    ctx.beginPath();
    ctx.moveTo(cxp, cyp - 12);
    ctx.quadraticCurveTo(cxp + 13, cyp - 2, cxp + 11 + sway, cyp + 16);
    ctx.lineTo(cxp - 11 + sway, cyp + 16);
    ctx.quadraticCurveTo(cxp - 13, cyp - 2, cxp, cyp - 12);
    ctx.fill();
    ctx.fillStyle = '#93503c';
    ctx.beginPath();
    ctx.moveTo(cxp, cyp - 12);
    ctx.quadraticCurveTo(cxp + 8, cyp - 2, cxp + 7 + sway, cyp + 16);
    ctx.lineTo(cxp + sway, cyp + 16);
    ctx.quadraticCurveTo(cxp - 4, cyp, cxp, cyp - 12);
    ctx.fill();
    // Head and wide-brimmed hat.
    ctx.fillStyle = '#e8c39a';
    ctx.beginPath(); ctx.arc(cxp, cyp - 13, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a3520';
    ctx.beginPath(); ctx.ellipse(cxp, cyp - 17, 12, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(cxp - 6, cyp - 25, 12, 8);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(cxp - 6, cyp - 19, 12, 2.4);
    // The lantern, swinging from one hand.
    const lx = cxp + p.facing * 15;
    const ly = cyp + 4 + Math.sin(p.walkPhase * 0.9) * (p.moving ? 3 : 1);
    ctx.strokeStyle = '#2c2118';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(cxp + p.facing * 8, cyp - 2); ctx.lineTo(lx, ly - 7); ctx.stroke();
    const lamp = ctx.createRadialGradient(lx, ly, 1, lx, ly, 20);
    lamp.addColorStop(0, 'rgba(255,224,150,0.95)');
    lamp.addColorStop(1, 'rgba(255,180,70,0)');
    ctx.fillStyle = lamp;
    ctx.beginPath(); ctx.arc(lx, ly, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a2c14';
    ctx.fillRect(lx - 4.5, ly - 7, 9, 13);
    ctx.fillStyle = '#ffd97a';
    ctx.fillRect(lx - 2.8, ly - 4.5, 5.6, 8);
    ctx.globalAlpha = 1;
  }

  drawPanel(world) {
    const ctx = this.ctx;
    const x0 = PLAY_W;
    ctx.fillStyle = '#141b31';
    ctx.fillRect(x0, HUD_H, MAP_W, PLAY_H);
    ctx.strokeStyle = '#2c3a5e';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x0 + 1, HUD_H); ctx.lineTo(x0 + 1, VIEW_H); ctx.stroke();

    ctx.fillStyle = PALETTE.parchment;
    ctx.font = 'small-caps bold 21px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText("Cartographer's Map", x0 + MAP_W / 2, HUD_H + 34);
    const pct = Math.round(world.exploredFraction() * 100);
    ctx.font = '15px Georgia, serif';
    ctx.fillStyle = '#9fb2d8';
    ctx.fillText('charted ' + pct + '% of this vault', x0 + MAP_W / 2, HUD_H + 56);

    // The parchment itself.
    const maze = world.maze;
    const pad = 22;
    const mapW = MAP_W - pad * 2;
    const cell = Math.min(mapW / maze.cols, 430 / maze.rows);
    const mw = cell * maze.cols, mh = cell * maze.rows;
    const mx = x0 + (MAP_W - mw) / 2;
    const my = HUD_H + 72;
    ctx.fillStyle = '#e6d9b8';
    ctx.fillRect(mx - 8, my - 8, mw + 16, mh + 16);
    ctx.strokeStyle = '#a68d55';
    ctx.lineWidth = 2;
    ctx.strokeRect(mx - 8, my - 8, mw + 16, mh + 16);
    ctx.fillStyle = '#d9c99e';
    ctx.fillRect(mx, my, mw, mh);

    // Ink only where the lantern has been: the map fills as you go.
    for (const c of maze.cells) {
      if (!c.seen) continue;
      const px = mx + c.x * cell, py = my + c.y * cell;
      ctx.fillStyle = '#f4ead0';
      ctx.fillRect(px, py, cell, cell);
    }
    ctx.strokeStyle = '#5a4632';
    ctx.lineWidth = Math.max(1.4, cell * 0.14);
    ctx.lineCap = 'square';
    for (const c of maze.cells) {
      if (!c.seen) continue;
      const px = mx + c.x * cell, py = my + c.y * cell;
      ctx.beginPath();
      if (c.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
      if (c.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
      if (c.x === maze.cols - 1 && c.walls.e) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
      if (c.y === maze.rows - 1 && c.walls.s) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
      ctx.stroke();
    }

    const marker = (cellPos, draw) => {
      if (!cellPos.seen) return;
      draw(mx + (cellPos.x + 0.5) * cell, my + (cellPos.y + 0.5) * cell);
    };
    marker(world.start, (px, py) => {
      ctx.fillStyle = '#7a5a34';
      ctx.font = 'bold ' + Math.max(10, cell) + 'px Georgia, serif';
      ctx.fillText('S', px, py + cell * 0.36);
    });
    if (!world.hasKey) marker(world.keyCell, (px, py) => {
      ctx.fillStyle = '#b57e1e';
      ctx.beginPath(); ctx.arc(px, py, Math.max(3, cell * 0.3), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7a5410';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + cell * 0.45, py); ctx.stroke();
    });
    marker(world.exit, (px, py) => {
      ctx.fillStyle = world.gateOpen ? '#1d9e86' : '#c0392b';
      ctx.beginPath();
      ctx.moveTo(px, py + cell * 0.42);
      ctx.lineTo(px - cell * 0.36, py - cell * 0.3);
      ctx.lineTo(px + cell * 0.36, py - cell * 0.3);
      ctx.closePath();
      ctx.fill();
    });
    // You are here, blinking like a compass needle.
    const p = world.player;
    const px = mx + p.x * cell, py = my + p.y * cell;
    ctx.fillStyle = '#8e2f22';
    ctx.beginPath(); ctx.arc(px, py, Math.max(3.4, cell * 0.34), 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(142,47,34,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(6, cell * 0.6) + Math.sin(this.time * 4) * 1.6, 0, Math.PI * 2);
    ctx.stroke();

    // Legend and the state of the descent.
    const ly = my + mh + 42;
    ctx.textAlign = 'left';
    ctx.font = '15.5px Georgia, serif';
    ctx.fillStyle = '#cfc4a4';
    const lines = [
      ['#8e2f22', 'you, with the lantern'],
      ['#b57e1e', world.hasKey ? 'brass key — in hand' : 'brass key (once seen)'],
      [world.gateOpen ? '#1d9e86' : '#c0392b',
        world.gateOpen ? 'gate open — go down!' : 'locked gate & the way down'],
      ['#9fd8ff', 'wisps: touch costs time'],
    ];
    lines.forEach(([color, text], i) => {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(x0 + 34, ly + i * 24 - 5, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#cfc4a4';
      ctx.fillText(text, x0 + 50, ly + i * 24);
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#9fb2d8';
    ctx.font = '15px Georgia, serif';
    ctx.fillText('vault ' + (world.vaultIndex + 1) + ' of ' + VAULTS.length +
      ' · ' + world.difficulty.name, x0 + MAP_W / 2, VIEW_H - 18);
  }

  drawHud(world) {
    const ctx = this.ctx;
    ctx.fillStyle = '#101830';
    ctx.fillRect(0, 0, VIEW_W, HUD_H);
    ctx.strokeStyle = '#2c3a5e';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, HUD_H - 1); ctx.lineTo(VIEW_W, HUD_H - 1); ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'small-caps bold 22px Georgia, serif';
    ctx.fillText(world.spec.name, 20, 37);

    // The clock and the step counter, centre stage: the run is timed and counted.
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px Georgia, serif';
    ctx.fillText(formatClock(world.time), PLAY_W / 2 - 90, 39);
    ctx.font = '15px Georgia, serif';
    ctx.fillStyle = '#9fb2d8';
    ctx.fillText('par ' + formatClock(world.spec.parTime), PLAY_W / 2 - 90, 53);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px Georgia, serif';
    ctx.fillText(String(world.steps), PLAY_W / 2 + 70, 39);
    ctx.font = '15px Georgia, serif';
    ctx.fillStyle = '#9fb2d8';
    ctx.fillText('steps · par ' + world.spec.parSteps, PLAY_W / 2 + 70, 53);

    // Key state and oil gauge on the right of the playfield.
    ctx.textAlign = 'right';
    ctx.font = 'bold 19px Georgia, serif';
    ctx.fillStyle = world.hasKey ? PALETTE.gold : '#5a6ca3';
    ctx.fillText(world.hasKey ? '⚿ key in hand' : '⚿ no key yet', PLAY_W - 18, 30);
    if (world.oilLeft > 0) {
      const w = 150;
      ctx.fillStyle = '#2c3a5e';
      ctx.fillRect(PLAY_W - 18 - w, 40, w, 8);
      ctx.fillStyle = '#ffb84d';
      ctx.fillRect(PLAY_W - 18 - w, 40, w * Math.min(1, world.oilLeft / OIL_SECONDS), 8);
      ctx.fillStyle = '#cfc4a4';
      ctx.font = '13px Georgia, serif';
      ctx.fillText('lantern oil', PLAY_W - 18 - w - 8, 48);
    } else {
      ctx.fillStyle = '#5a6ca3';
      ctx.font = '14px Georgia, serif';
      ctx.fillText('find oil to widen the light', PLAY_W - 18, 48);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = 'small-caps bold 20px Georgia, serif';
    ctx.fillText('score ' + (world.totalScore + (world.finished ? 0 : 0)), PLAY_W + MAP_W / 2, 37);
  }
}
