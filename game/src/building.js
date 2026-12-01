// Building: a campfire and a stake wall. The campfire is the heart of the
// game — its light is the only safe ground at night, and wounds mend near
// it. The wall is a cheap wooden barrier wolves must chew through, so wood
// spent on walls is wood not spent on the fire's fuel of safety.

import { playSound } from './audio.js';

export const FIRE_LIGHT_RADIUS = 260;
export const FIRE_COST = { wood: 5, stone: 3 };
export const WALL_COST = { wood: 6 };
export const WALL_HP = 30;
export const WALL_LENGTH = 52;
export const MAX_FIRES = 3;
export const MAX_WALLS = 10;

export function canAfford(inv, cost) {
  return Object.entries(cost).every(([key, amount]) => (inv[key] || 0) >= amount);
}

export function payCost(inv, cost) {
  for (const [key, amount] of Object.entries(cost)) inv[key] -= amount;
}

export function buildFire(state) {
  if (state.fires.length >= MAX_FIRES) {
    state.toast = 'Enough campfires — tend the ones you have';
    state.toastUntil = state.elapsed + 1.6;
    playSound('deny');
    return false;
  }
  if (!canAfford(state.inv, FIRE_COST)) {
    state.toast = `Campfire needs ${FIRE_COST.wood} wood + ${FIRE_COST.stone} stone`;
    state.toastUntil = state.elapsed + 1.8;
    playSound('deny');
    return false;
  }
  payCost(state.inv, FIRE_COST);
  const p = state.player;
  const angle = p.facing > 0 ? 0 : Math.PI;
  const fx = p.x + Math.cos(angle) * 44;
  const fy = p.y + Math.sin(angle) * 44;
  state.fires.push({ x: fx, y: fy, born: state.elapsed, flicker: Math.random() * 10 });
  state.stats.built += 1;
  playSound('build');
  state.toast = 'Campfire built — its light is safety';
  state.toastUntil = state.elapsed + 2;
  return true;
}

export function buildWall(state) {
  if (state.walls.length >= MAX_WALLS) {
    state.toast = 'No more wall stakes';
    state.toastUntil = state.elapsed + 1.6;
    playSound('deny');
    return false;
  }
  if (!canAfford(state.inv, WALL_COST)) {
    state.toast = `Wall needs ${WALL_COST.wood} wood`;
    state.toastUntil = state.elapsed + 1.8;
    playSound('deny');
    return false;
  }
  payCost(state.inv, WALL_COST);
  const p = state.player;
  // The wall goes up facing away from the player, perpendicular to the
  // direction the player faces, like a little barricade.
  const angle = p.facing > 0 ? 0 : Math.PI;
  const wx = p.x + Math.cos(angle) * 52;
  const wy = p.y + Math.sin(angle) * 52;
  state.walls.push({ x: wx, y: wy, angle: angle + Math.PI / 2, hp: WALL_HP, maxHp: WALL_HP });
  state.stats.built += 1;
  playSound('build');
  state.toast = 'Stake wall raised — wolves must chew through it';
  state.toastUntil = state.elapsed + 2;
  return true;
}

// Walls block wolves: push a wolf out of a wall segment's circle and, when
// the wolf keeps pressing, let it gnaw the wall down.
export function collideWolvesWithWalls(state, wolf) {
  for (const wall of state.walls) {
    const dx = wolf.x - wall.x;
    const dy = wolf.y - wall.y;
    const dist = Math.hypot(dx, dy);
    const minDist = 30;
    if (dist < minDist && dist > 0.01) {
      wolf.x = wall.x + (dx / dist) * minDist;
      wolf.y = wall.y + (dy / dist) * minDist;
      wolf.chewAt = wolf.chewAt || 0;
      if (state.elapsed - wolf.chewAt > 1.0) {
        wolf.chewAt = state.elapsed;
        wall.hp -= 6;
        if (wall.hp <= 0) {
          state.walls.splice(state.walls.indexOf(wall), 1);
          state.toast = 'A wall was torn down!';
          state.toastUntil = state.elapsed + 1.8;
        }
      }
      return true;
    }
  }
  return false;
}
