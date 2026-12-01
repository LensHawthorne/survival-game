// Screenshot poses: ?shot=day|night|build|end (with ?seed=N for a fixed
// world). A pose is a real game state — time, inventory, structures and
// wolves set up, then the normal loop runs — so every screenshot is a true
// render of the game, not a mock-up.

import { createPlayer } from './player.js';
import { isNight } from './clock.js';

function placePlayerNearFire(state) {
  const fire = state.fires[0];
  if (!fire) return;
  state.player.x = fire.x + 40;
  state.player.y = fire.y + 60;
}

function lightFire(state, x, y) {
  state.fires.push({ x, y, born: 0, flicker: 1.3 });
}

export function applyShot(state, params) {
  const shot = params.get('shot');
  if (!shot) return false;
  const cx = state.worldWidth / 2;
  const cy = state.worldHeight / 2;
  state.player = createPlayer(cx, cy);
  state.mode = 'playing';

  if (shot === 'day') {
    // Mid-morning of day 1: a fresh camp, some supplies, a tree half-chopped.
    state.elapsed = 22;
    state.inv = { wood: 7, stone: 4, berries: 5 };
    lightFire(state, cx + 160, cy + 80);
    state.player.x = cx - 40;
    state.player.y = cy + 40;
    const tree = state.world.trees.find((t) => t.alive);
    if (tree) {
      tree.x = cx - 90;
      tree.y = cy - 20;
      tree.hp = 1;
      state.player.x = tree.x + 70;
      state.player.y = tree.y + 50;
    }
    state.toast = 'Chop wood, pick stone, gather berries';
    state.toastUntil = 9999;
    return true;
  }

  if (shot === 'night') {
    // First night: the fire is lit, three wolves circle the light, the
    // player stands inside it, low on food.
    state.elapsed = 68;
    // The loop would spawn the night's wolves on its own; the preset
    // places its own three, so mark this night as already spawned.
    state.nightSpawnedFor = 1;
    state.inv = { wood: 4, stone: 2, berries: 1 };
    state.player.hp = 78;
    state.player.hunger = 34;
    lightFire(state, cx, cy);
    placePlayerNearFire(state);
    // Three wolves spread around the light, one low and close to the
    // player's side so the threat reads at a glance.
    const angles = [0.6, 2.5, 4.5];
    for (let i = 0; i < 3; i += 1) {
      const a = angles[i];
      state.wolves.push({
        x: cx + Math.cos(a) * 310,
        y: cy + Math.sin(a) * 310,
        hp: 2,
        state: 'circle',
        angle: a,
        biteAt: 0,
        lungeAt: 0,
        lungeUntil: 0,
        chewAt: 0,
        fleeX: cx + 1000,
        fleeY: cy,
        howlAt: 0,
      });
    }
    state.toast = 'Night — stay in the firelight!';
    state.toastUntil = 9999;
    return true;
  }

  if (shot === 'build') {
    // Late afternoon of day 2: a camp with a fire and a stake wall, a full
    // pack, the player about to raise another wall.
    state.elapsed = 52;
    state.inv = { wood: 12, stone: 6, berries: 8 };
    lightFire(state, cx - 60, cy + 40);
    state.walls.push({ x: cx + 130, y: cy - 60, angle: Math.PI / 2, hp: 30, maxHp: 30 });
    state.walls.push({ x: cx + 130, y: cy + 10, angle: Math.PI / 2, hp: 30, maxHp: 30 });
    state.walls.push({ x: cx + 130, y: cy + 80, angle: Math.PI / 2, hp: 22, maxHp: 30 });
    state.player.x = cx + 60;
    state.player.y = cy + 40;
    state.player.facing = 1;
    state.toast = 'Build walls before dark — wolves chew through them';
    state.toastUntil = 9999;
    return true;
  }

  if (shot === 'end') {
    // Game over at the end of night 2: the fire has gone cold, a wolf
    // stands over the fallen wanderer.
    state.elapsed = 178;
    state.mode = 'over';
    state.endedAt = 178;
    state.player.hp = 0;
    state.player.hunger = 0;
    state.inv = { wood: 2, stone: 1, berries: 0 };
    state.stats = { gatheredWood: 23, gatheredStone: 11, gatheredBerries: 9, built: 3, wolvesSeen: 5, wolvesRepelled: 2 };
    state.wolves.push({
      x: cx + 90,
      y: cy - 30,
      hp: 2,
      state: 'stalk',
      angle: 0,
      biteAt: 0,
      lungeAt: 0,
      lungeUntil: 0,
      chewAt: 0,
      fleeX: cx + 1000,
      fleeY: cy,
      howlAt: 0,
    });
    state.player.x = cx;
    state.player.y = cy;
    return true;
  }

  return false;
}

export function isShotNight(state) {
  return isNight(state.elapsed);
}
