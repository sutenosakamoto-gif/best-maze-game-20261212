'use strict';
/* Keyboard and mouse state. Movement keys give a direction vector; a click
   on the playfield is remembered as a pathfind target in world cells. */

class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.clickCell = null;   // {x, y} in maze cells, set by main via camera
    this.clickPx = null;     // raw canvas pixel click, converted by main
    this.pressed = new Set(); // edge-triggered keys, drained each frame

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!this.keys.has(k)) this.pressed.add(k);
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('mousedown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const px = (e.clientX - rect.left) * (canvas.width / rect.width);
      const py = (e.clientY - rect.top) * (canvas.height / rect.height);
      this.clickPx = { px, py };
    });
  }

  direction() {
    let dx = 0, dy = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) dx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) dx += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) dy -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) dy += 1;
    if (dx && dy) { const inv = 1 / Math.SQRT2; dx *= inv; dy *= inv; }
    return { dx, dy };
  }

  hurrying() { return this.keys.has('shift'); }

  wasPressed(key) { return this.pressed.has(key); }
  endFrame() { this.pressed.clear(); this.clickPx = null; }
}
