// Wolves: the night's threat. They arrive at dusk from the edge of the
// clearing and hunt the player. The campfire's light is a wall they will
// not cross — outside it they chase, inside it they circle the glow and
// wait for a mistake. Two thrown stones send one fleeing; dawn sends them
// all home.

import { isNight, dayNumber } from './clock.js';
import { FIRE_LIGHT_RADIUS, collideWolvesWithWalls } from './building.js';
import { damagePlayer } from './player.js';
import { playSound } from './audio.js';

export const WOLF_CHASE_SPEED = 168;
export const WOLF_CIRCLE_SPEED = 120;
export const WOLF_FLEE_SPEED = 220;
export const WOLF_BITE = 12;
export const WOLF_BITE_RANGE = 34;

export function wolvesForNight(day) {
  return 1 + day;
}

export function spawnWolves(state) {
  const count = wolvesForNight(dayNumber(state.elapsed));
  for (let i = 0; i < count; i += 1) {
    const side = Math.floor(Math.random() * 4);
    let x = 0;
    let y = 0;
    if (side === 0) { x = 60 + Math.random() * (state.worldWidth - 120); y = 60; }
    if (side === 1) { x = 60 + Math.random() * (state.worldWidth - 120); y = state.worldHeight - 60; }
    if (side === 2) { x = 60; y = 60 + Math.random() * (state.worldHeight - 120); }
    if (side === 3) { x = state.worldWidth - 60; y = 60 + Math.random() * (state.worldHeight - 120); }
    state.wolves.push({
      x,
      y,
      hp: 2,
      state: 'stalk',
      angle: Math.random() * Math.PI * 2,
      biteAt: 0,
      lungeAt: 0,
      lungeUntil: 0,
      chewAt: 0,
      fleeX: x,
      fleeY: y,
      howlAt: state.elapsed + Math.random() * 3,
    });
  }
  state.stats.wolvesSeen += count;
  state.toast = `Night falls — ${count} ${count === 1 ? 'wolf' : 'wolves'} approach!`;
  state.toastUntil = state.elapsed + 2.5;
  playSound('wolf');
}

function insideAnyFire(state, x, y, margin) {
  for (const fire of state.fires) {
    const dx = x - fire.x;
    const dy = y - fire.y;
    if (dx * dx + dy * dy < (FIRE_LIGHT_RADIUS - margin) * (FIRE_LIGHT_RADIUS - margin)) return true;
  }
  return false;
}

export function updateWolves(state, dt) {
  const p = state.player;
  const night = isNight(state.elapsed);
  for (const wolf of state.wolves) {
    const dx = p.x - wolf.x;
    const dy = p.y - wolf.y;
    const dist = Math.hypot(dx, dy) || 1;
    const playerInLight = insideAnyFire(state, p.x, p.y, 10);

    if (!night && state.mode === 'playing') {
      // Dawn: run for the treeline and vanish.
      wolf.state = 'flee';
    }

    if (wolf.state === 'flee') {
      const fx = wolf.fleeX - wolf.x;
      const fy = wolf.fleeY - wolf.y;
      const fd = Math.hypot(fx, fy) || 1;
      wolf.x += (fx / fd) * WOLF_FLEE_SPEED * dt;
      wolf.y += (fy / fd) * WOLF_FLEE_SPEED * dt;
      if (fd < 40) wolf.gone = true;
      continue;
    }

    if (wolf.howlAt && state.elapsed >= wolf.howlAt) {
      wolf.howlAt = 0;
      playSound('wolf');
    }

    if (playerInLight) {
      // Circle the glow just outside the light, looking for an opening.
      wolf.state = 'circle';
      let nearest = null;
      let nearestD = Infinity;
      for (const fire of state.fires) {
        const fdx = wolf.x - fire.x;
        const fdy = wolf.y - fire.y;
        const fd = Math.hypot(fdx, fdy);
        if (fd < nearestD) {
          nearestD = fd;
          nearest = fire;
        }
      }
      if (nearest) {
        const want = FIRE_LIGHT_RADIUS + 34;
        const adx = wolf.x - nearest.x;
        const ady = wolf.y - nearest.y;
        const ad = Math.hypot(adx, ady) || 1;
        const targetAngle = Math.atan2(ady, adx) + dt * 0.45;
        const tx = nearest.x + Math.cos(targetAngle) * want;
        const ty = nearest.y + Math.sin(targetAngle) * want;
        const mx = tx - wolf.x;
        const my = ty - wolf.y;
        const md = Math.hypot(mx, my) || 1;
        wolf.x += (mx / md) * WOLF_CIRCLE_SPEED * dt;
        wolf.y += (my / md) * WOLF_CIRCLE_SPEED * dt;
        // Now and then one lunges at the light's edge — and stops there.
        if (state.elapsed - wolf.lungeAt > 4 && Math.random() < dt * 0.25) {
          wolf.lungeAt = state.elapsed;
          wolf.lungeUntil = state.elapsed + 0.5;
        }
        if (state.elapsed < wolf.lungeUntil) {
          wolf.x += ((nearest.x - wolf.x) / ad) * 60 * dt;
          wolf.y += ((nearest.y - wolf.y) / ad) * 60 * dt;
        }
      }
    } else {
      // The player is out in the dark: close in and bite.
      wolf.state = 'chase';
      const speed = WOLF_CHASE_SPEED;
      wolf.x += (dx / dist) * speed * dt;
      wolf.y += (dy / dist) * speed * dt;
      if (dist < WOLF_BITE_RANGE && state.elapsed - wolf.biteAt > 1.1) {
        wolf.biteAt = state.elapsed;
        if (damagePlayer(state, WOLF_BITE, wolf.x, wolf.y)) {
          wolf.x -= (dx / dist) * 30;
          wolf.y -= (dy / dist) * 30;
        }
      }
    }

    // A wall is a wall: wolves cannot walk through one.
    collideWolvesWithWalls(state, wolf);
  }

  // Thrown stones: a hit staggers a wolf, two hits send it fleeing.
  for (const stone of state.stones) {
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.life -= dt;
    for (const wolf of state.wolves) {
      if (wolf.state === 'flee' || wolf.gone) continue;
      const dx = stone.x - wolf.x;
      const dy = stone.y - wolf.y;
      if (dx * dx + dy * dy < 34 * 34) {
        stone.life = 0;
        wolf.hp -= 1;
        playSound('hit');
        spawnHitStars(state, wolf);
        if (wolf.hp <= 0) {
          wolf.state = 'flee';
          wolf.fleeX = wolf.x < state.worldWidth / 2 ? 40 : state.worldWidth - 40;
          wolf.fleeY = wolf.y < state.worldHeight / 2 ? 40 : state.worldHeight - 40;
          state.stats.wolvesRepelled += 1;
          state.toast = 'Wolf driven off!';
          state.toastUntil = state.elapsed + 1.6;
        }
        break;
      }
    }
  }
  state.stones = state.stones.filter((s) => s.life > 0);
  state.wolves = state.wolves.filter((w) => !w.gone);
}

function spawnHitStars(state, wolf) {
  for (let i = 0; i < 6; i += 1) {
    state.particles.push({
      kind: 'star',
      x: wolf.x,
      y: wolf.y - 10,
      vx: (Math.random() - 0.5) * 120,
      vy: -40 - Math.random() * 60,
      life: 0.4,
      maxLife: 0.4,
      color: '#ffd94d',
    });
  }
}

export function wolvesActive(state) {
  return state.wolves.some((w) => w.state !== 'flee');
}
