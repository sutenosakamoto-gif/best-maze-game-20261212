'use strict';
/* Boot and the run's state machine: title → descent → vault charted →
   deeper, until the Lighthouse Heart gives up its map. */

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const input = new Input(canvas);
const sound = new SoundBank();

const params = new URLSearchParams(location.search);
const seedBase = params.get('seed') || ('run-' + Math.floor(Math.random() * 1e9));
const shotName = params.get('shot');

let difficultyIndex = 1;
let world = new World(difficultyIndex, seedBase);
let state = 'title';

const el = (id) => document.getElementById(id);
const overlays = {
  title: el('title'), pause: el('pause'),
  leveldone: el('leveldone'), gameover: el('gameover'),
};

function showOverlay(name) {
  for (const [key, node] of Object.entries(overlays)) {
    node.classList.toggle('hidden', key !== name);
  }
}

let toastTimer = 0;
function toast(text) {
  const node = el('toast');
  node.textContent = text;
  node.style.opacity = '1';
  toastTimer = 2.6;
}

function startRun() {
  sound.ensure();
  world = new World(difficultyIndex, seedBase + '-' + Date.now());
  state = 'playing';
  showOverlay(null);
  toast(world.spec.name + ' — find the brass key');
}

function drainEvents() {
  for (const ev of world.events) {
    if (ev === 'step') sound.footstep(false);
    else if (ev === 'step-fast') sound.footstep(true);
    else if (ev === 'bump') sound.bump();
    else if (ev === 'key') { sound.keyChime(); toast('Brass key in hand — now the gate'); }
    else if (ev === 'oil') { sound.oilGlug(); toast('Lantern oil — the light widens'); }
    else if (ev === 'locked') { sound.lockedRattle(); toast('Locked. The brass key is somewhere in the dark'); }
    else if (ev === 'gate') { sound.gateClank(); toast('The gate grinds open — down you go'); }
    else if (ev === 'wisp') {
      sound.wispTouch();
      renderer.shake = 1;
      toast('A wisp! +' + world.difficulty.wispPenalty + 's and knocked back');
    } else if (ev === 'vault-clear') {
      onVaultClear();
    }
  }
  world.events.length = 0;
}

function onVaultClear() {
  const score = world.commitVault();
  const last = world.vaultIndex === VAULTS.length - 1;
  if (last) {
    sound.descentComplete();
    state = 'gameover';
    el('gameover-stats').innerHTML =
      'All five vaults charted on <b>' + world.difficulty.name + '</b>.<br>' +
      'Total time <b>' + formatClock(world.totalTime) + '</b> · total steps <b>' +
      world.totalSteps + '</b> · final score <b>' + world.totalScore + '</b><br>' +
      bestLine();
    showOverlay('gameover');
  } else {
    sound.vaultClear();
    state = 'leveldone';
    el('leveldone-title').textContent = world.spec.name.split(' — ')[0] + ' Charted';
    el('leveldone-stats').innerHTML =
      'Time <b>' + formatClock(world.time) + '</b> (par ' + formatClock(world.spec.parTime) + ')' +
      ' · steps <b>' + world.steps + '</b> (par ' + world.spec.parSteps + ')' +
      ' · charted <b>' + Math.round(world.exploredFraction() * 100) + '%</b><br>' +
      'Vault score <b>' + score + '</b> · running total <b>' + world.totalScore + '</b>';
    showOverlay('leveldone');
  }
}

function bestLine() {
  try {
    const key = 'lantern-labyrinth-best-' + difficultyIndex;
    const prev = Number(localStorage.getItem(key) || 0);
    if (world.totalScore > prev) {
      localStorage.setItem(key, String(world.totalScore));
      return 'A new best score for ' + world.difficulty.name + '.';
    }
    return 'Best on ' + world.difficulty.name + ': ' + prev + '.';
  } catch (e) {
    return '';
  }
}

el('diffrow').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-diff]');
  if (!btn) return;
  difficultyIndex = Number(btn.dataset.diff);
  for (const b of el('diffrow').querySelectorAll('button')) {
    b.classList.toggle('sel', b === btn);
  }
  sound.ensure();
  sound.keyChime();
});
el('startbtn').addEventListener('click', startRun);
el('againbtn').addEventListener('click', startRun);
el('resumebtn').addEventListener('click', () => { state = 'playing'; showOverlay(null); });
el('quitbtn').addEventListener('click', () => { state = 'title'; showOverlay('title'); });
el('nextbtn').addEventListener('click', () => {
  world.loadVault(world.vaultIndex + 1);
  state = 'playing';
  showOverlay(null);
  toast(world.spec.name + ' — find the brass key');
});

if (shotName) {
  state = setupShot(world, shotName);
  if (state === 'leveldone') {
    // Render the genuine vault-clear panel for the final vault.
    world.commitVault();
    el('leveldone-title').textContent = 'Vault V Charted';
    el('leveldone-stats').innerHTML =
      'Time <b>' + formatClock(world.time) + '</b> (par ' + formatClock(world.spec.parTime) + ')' +
      ' · steps <b>' + world.steps + '</b> (par ' + world.spec.parSteps + ')' +
      ' · charted <b>' + Math.round(world.exploredFraction() * 100) + '%</b><br>' +
      'The Lighthouse Heart is mapped. The way home is up.';
    el('nextbtn').textContent = 'Chart It Again';
    showOverlay('leveldone');
  } else {
    showOverlay(state === 'title' ? 'title' : null);
  }
} else {
  showOverlay('title');
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  dt = Math.min(dt, 0.05);

  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) el('toast').style.opacity = '0';
  }
  if (renderer.shake > 0) renderer.shake = Math.max(0, renderer.shake - dt * 2.4);

  if (input.wasPressed('m')) {
    sound.ensure();
    toast(sound.toggleMute() ? 'Sound off' : 'Sound on');
  }

  if (state === 'playing') {
    if (input.wasPressed('p') || input.wasPressed('escape')) {
      state = 'paused';
      showOverlay('pause');
    } else if (input.wasPressed('r')) {
      world.loadVault(world.vaultIndex);
      toast(world.spec.name + ' — charted afresh');
    } else {
      if (input.clickPx) {
        const cell = renderer.screenToCell(world, input.clickPx.px, input.clickPx.py);
        if (cell && cell.seen) world.orderMoveTo(cell);
        else if (cell) toast('That corridor is still uncharted');
      }
      if (!shotName) {
        world.update(dt, input);
        drainEvents();
      }
    }
  } else if (state === 'paused' && (input.wasPressed('p') || input.wasPressed('escape'))) {
    state = 'playing';
    showOverlay(null);
  } else if (state === 'title' && input.wasPressed('enter')) {
    startRun();
  }

  renderer.draw(world, state === 'playing' ? dt : dt * 0.35);
  input.endFrame();
  if (shotName) window.__shotReady = true;
}
requestAnimationFrame(frame);
