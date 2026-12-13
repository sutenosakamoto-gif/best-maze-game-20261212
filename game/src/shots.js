'use strict';
/* Screenshot scenes: ?shot=<name>&seed=<n> puts the real game into a real
   mid-run state — the cartographer genuinely walks the corridors (the map
   inks in, steps and clock advance) and the renderer draws that state.
   Nothing is composited; these are the game's own frames. */

function walkAlong(world, path, fraction) {
  const upto = Math.max(1, Math.floor(path.length * fraction));
  for (let i = 0; i < upto; i++) {
    const c = path[i];
    world.player.x = c.x + 0.5;
    world.player.y = c.y + 0.5;
    world.player.cellX = c.x;
    world.player.cellY = c.y;
    world.steps++;
    world.markSeen();
  }
  return path[upto - 1];
}

function setupShot(world, name) {
  const maze = world.maze;
  if (name === 'explore') {
    // Deep in Vault II, halfway to the key, map half-inked, route charted.
    world.loadVault(1);
    const toKey = mazePath(world, world.keyCell);
    walkAlong(world, toKey, 0.55);
    world.time = 47.3;
    world.oilLeft = 13;
    world.orderMoveTo(world.keyCell);
    world.events.length = 0;
    return 'playing';
  }
  if (name === 'gate') {
    // Key in hand, standing before the brass gate and the way down.
    // Pick a vault whose gate is not cropped against the frame edge.
    for (const idx of [2, 3, 1, 4, 0]) {
      world.loadVault(idx);
      const e = world.exit;
      if (e.y > 1 && e.y < world.maze.rows - 2 && e.x > 1 && e.x < world.maze.cols - 2) break;
    }
    const toKey = mazePath(world, world.keyCell);
    walkAlong(world, toKey, 1);
    world.hasKey = true;
    const nearExit = world.maze.neighbours(world.exit)
      .sort((a, b) =>
        (Math.abs(a.x - world.keyCell.x) + Math.abs(a.y - world.keyCell.y)) -
        (Math.abs(b.x - world.keyCell.x) + Math.abs(b.y - world.keyCell.y)))[0];
    const toGate = world.maze.findPath(world.keyCell, nearExit, world.blockedSet());
    walkAlong(world, toGate, 1);
    world.player.x = nearExit.x + 0.5;
    world.player.y = nearExit.y + 0.5;
    world.player.facing = world.exit.x >= nearExit.x ? 1 : -1;
    world.markSeen();
    world.time = 96.8;
    world.events.length = 0;
    return 'playing';
  }
  if (name === 'complete') {
    world.loadVault(4);
    const toKey = mazePath(world, world.keyCell);
    walkAlong(world, toKey, 1);
    world.hasKey = true;
    world.gateOpen = true;
    const toExit = world.maze.findPath(world.keyCell, world.exit);
    walkAlong(world, toExit, 1);
    world.player.x = world.exit.x + 0.5;
    world.player.y = world.exit.y + 0.5;
    world.markSeen();
    world.time = 188.4;
    world.finished = true;
    world.events.length = 0;
    return 'leveldone';
  }
  return 'title';
}

function mazePath(world, target) {
  return world.maze.findPath(world.start, target, world.blockedSet()) || [world.start];
}
