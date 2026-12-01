// Emberlight — boot and game loop. One state object carries the whole
// game; every module takes it and does one job. The loop is plain
// requestAnimationFrame: update the world, draw it, refresh the HUD.

import { mulberry32 } from './rng.js';
import { createWorld, updateWorld, WORLD_WIDTH, WORLD_HEIGHT } from './world.js';
import { createInput, moveVector, wasPressed, endFrame } from './input.js';
import { createPlayer, updatePlayer, tryGather, eatBerry, throwStone } from './player.js';
import { spawnWolves, updateWolves } from './wolves.js';
import { buildFire, buildWall } from './building.js';
import { drawScene } from './render.js';
import { bindUI, updateHUD, showScreen } from './ui.js';
import { applyShot } from './shots.js';
import { dayNumber, phaseAt } from './clock.js';
import { playSound, setMuted, isMuted } from './audio.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const WIN_DAY = 4;

export function createState(seed) {
  const rng = mulberry32(seed);
  const world = createWorld(rng);
  return {
    seed,
    world,
    worldWidth: WORLD_WIDTH,
    worldHeight: WORLD_HEIGHT,
    player: createPlayer(WORLD_WIDTH / 2, WORLD_HEIGHT / 2),
    inv: { wood: 0, stone: 0, berries: 0 },
    fires: [],
    walls: [],
    wolves: [],
    stones: [],
    particles: [],
    mode: 'title',
    elapsed: 0,
    endedAt: 0,
    toast: '',
    toastUntil: 0,
    nightSpawnedFor: 0,
    stats: { gatheredWood: 0, gatheredStone: 0, gatheredBerries: 0, built: 0, wolvesSeen: 0, wolvesRepelled: 0 },
    camera: { x: 0, y: 0 },
  };
}

function updateParticles(state, dt) {
  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 260 * dt;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
}

function updateCamera(state) {
  const p = state.player;
  const cx = Math.max(0, Math.min(state.worldWidth - VIEW_W, p.x - VIEW_W / 2));
  const cy = Math.max(0, Math.min(state.worldHeight - VIEW_H, p.y - VIEW_H / 2));
  // Ease the camera toward the player instead of snapping to them.
  state.camera.x += (cx - state.camera.x) * 0.12;
  state.camera.y += (cy - state.camera.y) * 0.12;
}

function toWorld(state, screenX, screenY) {
  return { x: screenX + state.camera.x, y: screenY + state.camera.y };
}

function handleInput(state, input, dt) {
  if (wasPressed(input, 'Digit1')) buildFire(state);
  if (wasPressed(input, 'Digit2')) buildWall(state);
  if (wasPressed(input, 'KeyQ')) eatBerry(state);
  if (wasPressed(input, 'KeyE')) tryGather(state);
  if (wasPressed(input, 'KeyM')) {
    setMuted(!isMuted());
    const btn = document.getElementById('btn-mute');
    if (btn) btn.textContent = isMuted() ? '🔇 Muted' : '🔊 Sound';
  }
  if (wasPressed(input, 'Space')) {
    const w = toWorld(state, input.mouse.x, input.mouse.y);
    throwStone(state, w.x, w.y);
  }
  for (const click of input.clicks) {
    const w = toWorld(state, click.x, click.y);
    tryGather(state, w.x, w.y);
  }
  const move = moveVector(input);
  updatePlayer(state, move, dt);
}

function update(state, dt) {
  state.elapsed += dt;
  updateWorld(state.world, state.elapsed);

  // Dusk: the wolves arrive. Dawn of day 4: the wanderer has survived.
  const phase = phaseAt(state.elapsed);
  if (phase.name === 'night' && state.nightSpawnedFor !== dayNumber(state.elapsed)) {
    state.nightSpawnedFor = dayNumber(state.elapsed);
    spawnWolves(state);
  }
  if (dayNumber(state.elapsed) >= WIN_DAY && state.mode === 'playing') {
    state.mode = 'win';
    state.endedAt = state.elapsed;
    playSound('win');
  }

  updateWolves(state, dt);
  updateParticles(state, dt);
  updateCamera(state);
}

export function startGame() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed')) || Math.floor(Math.random() * 100000);
  let state = createState(seed);
  const input = createInput(canvas);
  bindUI();

  const shot = applyShot(state, params);
  let lastMode = state.mode;
  showScreen(state);
  updateHUD(state);

  document.getElementById('btn-start').addEventListener('click', () => {
    state = createState(seed);
    state.mode = 'playing';
    showScreen(state);
  });
  document.getElementById('btn-again').addEventListener('click', () => {
    state = createState(seed);
    state.mode = 'playing';
    showScreen(state);
  });
  document.getElementById('btn-again-win').addEventListener('click', () => {
    state = createState(seed);
    state.mode = 'playing';
    showScreen(state);
  });
  document.getElementById('btn-fire').addEventListener('click', () => buildFire(state));
  document.getElementById('btn-wall').addEventListener('click', () => buildWall(state));
  document.getElementById('btn-eat').addEventListener('click', () => eatBerry(state));

  // Exposed for play-testing and debugging only: the live game state.
  window.__emberlight = { get state() { return state; }, version: '1.0.0' };

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state.mode === 'playing') {
      handleInput(state, input, dt);
      update(state, dt);
    } else {
      updateCamera(state);
      if (wasPressed(input, 'Enter')) {
        state = createState(seed);
        state.mode = 'playing';
        showScreen(state);
      }
    }
    if (state.mode !== lastMode) {
      showScreen(state);
      lastMode = state.mode;
    }
    if (state.mode === 'playing' || state.mode === 'title') {
      // The title screen shows the clearing behind it, alive and lit.
      if (state.mode === 'title') updateParticles(state, dt);
    }
    drawScene(ctx, state, state.camera);
    updateHUD(state);
    endFrame(input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', startGame);
}
