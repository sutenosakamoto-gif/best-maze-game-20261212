'use strict';
/* Lantern Labyrinth — tuning constants and the five vaults of the descent. */

const VIEW_W = 1280;
const VIEW_H = 720;
const HUD_H = 56;            // top bar: vault name, timer, steps, keys
const MAP_W = 300;           // right-hand cartographer's panel
const PLAY_W = VIEW_W - MAP_W;
const PLAY_H = VIEW_H - HUD_H;

const TILE = 44;             // world pixels per maze cell

const DIFFICULTIES = [
  { name: 'Apprentice',     wispSpeed: 1.55, wispPenalty: 5,  lightBonus: 0.7, scoreMul: 1 },
  { name: 'Cartographer',   wispSpeed: 2.05, wispPenalty: 8,  lightBonus: 0.0, scoreMul: 2 },
  { name: 'Lantern-Keeper', wispSpeed: 2.6,  wispPenalty: 12, lightBonus: -0.5, scoreMul: 3 },
];

/* Each vault: grid size in cells, braid factor (loops knocked through walls),
   wisps patrolling, lantern-oil pickups, and a par time / par steps for scoring. */
const VAULTS = [
  { name: 'Vault I — The Flooded Stair',   cols: 17, rows: 13, braid: 0.16, wisps: 1, oils: 2, parTime: 75,  parSteps: 130 },
  { name: 'Vault II — The Salt Archive',   cols: 21, rows: 15, braid: 0.14, wisps: 2, oils: 2, parTime: 105, parSteps: 185 },
  { name: 'Vault III — The Bell Cistern',  cols: 25, rows: 17, braid: 0.12, wisps: 3, oils: 3, parTime: 140, parSteps: 250 },
  { name: 'Vault IV — The Drowned Chapel', cols: 29, rows: 19, braid: 0.11, wisps: 4, oils: 3, parTime: 180, parSteps: 330 },
  { name: 'Vault V — The Lighthouse Heart', cols: 33, rows: 21, braid: 0.10, wisps: 5, oils: 4, parTime: 230, parSteps: 430 },
];

const PLAYER_SPEED = 4.6;        // cells per second
const PLAYER_HURRY = 1.55;       // Shift multiplier
const BASE_LIGHT = 3.9;          // lantern radius in cells
const OIL_LIGHT = 1.5;           // extra radius while oil burns
const OIL_SECONDS = 20;
const WISP_TOUCH = 0.55;         // cells

const PALETTE = {
  ink: '#0b0e17',
  floorA: '#232c47',
  floorB: '#1d2540',
  floorSeen: '#2b3760',
  wallTop: '#5a6ca3',
  wallFace: '#39497a',
  wallEdge: '#141c33',
  parchment: '#e8ddc0',
  gold: '#f4c95d',
  brass: '#d99a3d',
  teal: '#57d9c5',
  wisp: '#9fd8ff',
  danger: '#ff7a6b',
};
