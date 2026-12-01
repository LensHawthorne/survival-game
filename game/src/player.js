// The wanderer: walking, gathering, eating, throwing stones, and the two
// meters that decide survival — health and hunger. Hunger drains all the
// time; an empty stomach eats health. Health comes back only near a lit
// campfire, so the fire is both shelter and hospital.

import { nearestNode, hitNode } from './world.js';
import { isNight } from './clock.js';
import { FIRE_LIGHT_RADIUS } from './building.js';
import { playSound } from './audio.js';

export const PLAYER_SPEED = 200;
export const PLAYER_RADIUS = 16;
export const GATHER_RANGE = 120;
export const HUNGER_DRAIN = 0.9;
export const HEALTH_REGEN = 2.5;
export const STARVE_DRAIN = 3;
export const BERRY_FOOD = 25;
export const THROW_COST = 1;
export const THROW_RANGE = 280;
export const THROW_COOLDOWN = 0.5;

export function createPlayer(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    facing: 1,
    hp: 100,
    maxHp: 100,
    hunger: 100,
    maxHunger: 100,
    invulnUntil: 0,
    throwAt: 0,
    walkCycle: 0,
    moving: false,
  };
}

export function nearFire(state) {
  for (const fire of state.fires) {
    const dx = state.player.x - fire.x;
    const dy = state.player.y - fire.y;
    if (dx * dx + dy * dy < FIRE_LIGHT_RADIUS * FIRE_LIGHT_RADIUS) return fire;
  }
  return null;
}

export function updatePlayer(state, move, dt) {
  const p = state.player;
  p.vx = move.x * PLAYER_SPEED;
  p.vy = move.y * PLAYER_SPEED;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = Math.max(24, Math.min(state.worldWidth - 24, p.x));
  p.y = Math.max(24, Math.min(state.worldHeight - 24, p.y));
  p.moving = move.x !== 0 || move.y !== 0;
  if (move.x !== 0) p.facing = move.x > 0 ? 1 : -1;
  if (p.moving) p.walkCycle += dt * 10;

  // Hunger drains steadily; an empty stomach eats health instead.
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN * dt);
  if (p.hunger <= 0) {
    p.hp = Math.max(0, p.hp - STARVE_DRAIN * dt);
  } else if (nearFire(state)) {
    // Warmth and rest near the fire mend wounds, day or night.
    p.hp = Math.min(p.maxHp, p.hp + HEALTH_REGEN * dt);
  }
  if (p.hp <= 0 && state.mode === 'playing') {
    state.mode = 'over';
    state.endedAt = state.elapsed;
    playSound('lose');
  }
}

export function tryGather(state, targetX, targetY) {
  const p = state.player;
  const node = nearestNode(state.world, p.x, p.y, GATHER_RANGE);
  if (!node) return false;
  // A click on empty ground does nothing; a click near a node gathers it.
  if (targetX !== undefined) {
    const dx = node.x - targetX;
    const dy = node.y - targetY;
    if (dx * dx + dy * dy > 130 * 130) return false;
  }
  const got = hitNode(state.world, node, state.elapsed);
  if (!got) return false;
  if (got.wood) {
    state.inv.wood += got.wood;
    state.stats.gatheredWood += got.wood;
  }
  if (got.stone) {
    state.inv.stone += got.stone;
    state.stats.gatheredStone += got.stone;
  }
  if (got.berries) {
    state.inv.berries += got.berries;
    state.stats.gatheredBerries += got.berries;
  }
  spawnChips(state, node);
  playSound('chop');
  return true;
}

function spawnChips(state, node) {
  for (let i = 0; i < 8; i += 1) {
    state.particles.push({
      kind: 'chip',
      x: node.x,
      y: node.y,
      vx: (Math.random() - 0.5) * 140,
      vy: (Math.random() - 0.5) * 140 - 40,
      life: 0.5,
      maxLife: 0.5,
      color: node.kind === 'tree' ? '#8a5a2b' : node.kind === 'rock' ? '#9a9a9a' : '#d94f5c',
    });
  }
}

export function eatBerry(state) {
  const p = state.player;
  if (state.inv.berries <= 0) return false;
  if (p.hunger >= p.maxHunger) return false;
  state.inv.berries -= 1;
  p.hunger = Math.min(p.maxHunger, p.hunger + BERRY_FOOD);
  playSound('eat');
  state.toast = 'Ate a berry (+25 food)';
  state.toastUntil = state.elapsed + 1.6;
  return true;
}

export function throwStone(state, targetX, targetY) {
  const p = state.player;
  if (state.elapsed - p.throwAt < THROW_COOLDOWN) return false;
  if (state.inv.stone < THROW_COST) {
    state.toast = 'No stone to throw — gather rock first';
    state.toastUntil = state.elapsed + 1.6;
    playSound('deny');
    return false;
  }
  const dx = targetX - p.x;
  const dy = targetY - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 10 || dist > THROW_RANGE) return false;
  state.inv.stone -= THROW_COST;
  p.throwAt = state.elapsed;
  const speed = 900;
  state.stones.push({
    x: p.x,
    y: p.y,
    vx: (dx / dist) * speed,
    vy: (dy / dist) * speed,
    life: dist / speed + 0.1,
  });
  playSound('throw');
  return true;
}

export function damagePlayer(state, amount, fromX, fromY) {
  const p = state.player;
  if (state.elapsed < p.invulnUntil) return false;
  p.hp = Math.max(0, p.hp - amount);
  p.invulnUntil = state.elapsed + 0.9;
  // Knockback away from whatever bit.
  const dx = p.x - fromX;
  const dy = p.y - fromY;
  const dist = Math.hypot(dx, dy) || 1;
  p.x += (dx / dist) * 46;
  p.y += (dy / dist) * 46;
  p.x = Math.max(24, Math.min(state.worldWidth - 24, p.x));
  p.y = Math.max(24, Math.min(state.worldHeight - 24, p.y));
  playSound('hurt');
  if (p.hp <= 0 && state.mode === 'playing') {
    state.mode = 'over';
    state.endedAt = state.elapsed;
    playSound('lose');
  }
  return true;
}

export function playerLightRadius(state) {
  // A small lantern glow follows the player, so the night is never pitch
  // black away from the fire — just dark enough to be dangerous.
  return isNight(state.elapsed) ? 95 : 0;
}
