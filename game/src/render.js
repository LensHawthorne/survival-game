// Everything the eye sees: the clearing, its trees and stones, the fire
// and its light, the wolves with their amber eyes, and the night itself.
// The world is drawn in full colour first; then a darkness layer is laid
// over it and holes are punched where the firelight and the player's
// lantern fall, so night reads as darkness with pools of safety.

import { lightLevel } from './clock.js';
import { FIRE_LIGHT_RADIUS } from './building.js';
import { playerLightRadius } from './player.js';

const VIEW_W = 1280;
const VIEW_H = 800;

let lightCanvas = null;
let lightCtx = null;

function getLightCanvas() {
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = VIEW_W;
    lightCanvas.height = VIEW_H;
    lightCtx = lightCanvas.getContext('2d');
  }
  return lightCanvas;
}

export function drawScene(ctx, state, camera) {
  const light = lightLevel(state.elapsed);
  ctx.save();
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);

  // Ground: meadow green, darker towards the edges of the clearing.
  const ground = ctx.createRadialGradient(
    VIEW_W / 2 - camera.x, VIEW_H / 2 - camera.y, 200,
    VIEW_W / 2 - camera.x, VIEW_H / 2 - camera.y, 1600,
  );
  ground.addColorStop(0, '#5d8f43');
  ground.addColorStop(1, '#3f6b2f');
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  drawTuftsAndFlowers(ctx, state, camera);
  drawNodes(ctx, state, camera);
  drawWalls(ctx, state, camera);
  drawFires(ctx, state, camera);
  drawStones(ctx, state, camera);
  drawWolves(ctx, state, camera);
  drawPlayer(ctx, state, camera);
  drawParticles(ctx, state, camera);

  // Dusk warms the world orange; dawn cools it blue.
  if (light < 1) {
    const frac = (state.elapsed % 90) / 90;
    const warm = frac > 0.6 && frac < 0.75;
    ctx.fillStyle = warm ? 'rgba(255, 120, 40, 0.10)' : 'rgba(40, 60, 160, 0.06)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // Night: a dark layer with holes of light, plus stars and fireflies.
  if (light < 0.98) {
    const lc = getLightCanvas();
    const lctx = lightCtx;
    lctx.clearRect(0, 0, VIEW_W, VIEW_H);
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = `rgba(6, 10, 34, ${(1 - light) * 0.85})`;
    lctx.fillRect(0, 0, VIEW_W, VIEW_H);
    lctx.globalCompositeOperation = 'destination-out';
    for (const fire of state.fires) {
      punchLight(lctx, fire.x - camera.x, fire.y - camera.y, FIRE_LIGHT_RADIUS, 1);
    }
    const pr = playerLightRadius(state);
    if (pr > 0) {
      punchLight(lctx, state.player.x - camera.x, state.player.y - camera.y, pr, 0.85);
    }
    ctx.drawImage(lc, 0, 0);
    drawStars(ctx, state, light);
    drawFireflies(ctx, state, camera, light);
  }

  // Low health: the screen edges bleed red.
  if (state.player.hp < 30 && state.mode === 'playing') {
    const pulse = 0.12 + 0.08 * Math.sin(state.elapsed * 5);
    const vg = ctx.createRadialGradient(
      VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.32,
      VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75,
    );
    vg.addColorStop(0, 'rgba(180, 0, 0, 0)');
    vg.addColorStop(1, `rgba(180, 0, 0, ${pulse + (30 - state.player.hp) / 200})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  ctx.restore();
}

function punchLight(lctx, x, y, radius, strength) {
  const g = lctx.createRadialGradient(x, y, radius * 0.1, x, y, radius);
  g.addColorStop(0, `rgba(0, 0, 0, ${strength})`);
  g.addColorStop(0.7, `rgba(0, 0, 0, ${strength * 0.7})`);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  lctx.fillStyle = g;
  lctx.beginPath();
  lctx.arc(x, y, radius, 0, Math.PI * 2);
  lctx.fill();
}

function inView(camera, x, y, margin) {
  return x > camera.x - margin && x < camera.x + VIEW_W + margin
    && y > camera.y - margin && y < camera.y + VIEW_H + margin;
}

function drawTuftsAndFlowers(ctx, state, camera) {
  ctx.strokeStyle = 'rgba(30, 80, 30, 0.55)';
  ctx.lineWidth = 2;
  for (const tuft of state.world.tufts) {
    if (!inView(camera, tuft.x, tuft.y, 20)) continue;
    const sx = tuft.x - camera.x;
    const sy = tuft.y - camera.y;
    ctx.beginPath();
    ctx.moveTo(sx - 4, sy);
    ctx.lineTo(sx - 5 + tuft.lean * 10, sy - 9);
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + tuft.lean * 10, sy - 11);
    ctx.moveTo(sx + 4, sy);
    ctx.lineTo(sx + 5 + tuft.lean * 10, sy - 8);
    ctx.stroke();
  }
  for (const flower of state.world.flowers) {
    if (!inView(camera, flower.x, flower.y, 20)) continue;
    const sx = flower.x - camera.x;
    const sy = flower.y - camera.y;
    ctx.fillStyle = flower.color;
    ctx.beginPath();
    ctx.arc(sx, sy, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7e94d';
    ctx.beginPath();
    ctx.arc(sx, sy, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawNodes(ctx, state, camera) {
  for (const node of [...state.world.trees, ...state.world.rocks, ...state.world.bushes]) {
    if (!inView(camera, node.x, node.y, 90)) continue;
    const sx = node.x - camera.x;
    const sy = node.y - camera.y;
    if (node.kind === 'tree') drawTree(ctx, node, sx, sy);
    else if (node.kind === 'rock') drawRock(ctx, node, sx, sy);
    else drawBush(ctx, node, sx, sy);
    if (node.alive && node.hp < node.maxHp) {
      // Hit pips: how many chops are left before the node is spent.
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(sx - 12, sy - 62 * node.size, 24, 5);
      ctx.fillStyle = '#ffd94d';
      ctx.fillRect(sx - 11, sy - 61 * node.size, 22 * (node.hp / node.maxHp), 3);
    }
  }
}

function drawTree(ctx, node, sx, sy) {
  if (!node.alive) {
    ctx.fillStyle = '#6b4a26';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 14 * node.size, 6 * node.size, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a9804e';
    ctx.beginPath();
    ctx.ellipse(sx, sy - 2, 9 * node.size, 4 * node.size, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const sway = Math.sin(node.sway + node.x * 0.01) * 2;
  ctx.fillStyle = '#5d3d1e';
  ctx.fillRect(sx - 4 * node.size, sy - 8, 8 * node.size, 14);
  ctx.fillStyle = '#2c5e2a';
  triangle(ctx, sx + sway, sy - 58 * node.size, 34 * node.size, 30 * node.size);
  ctx.fillStyle = '#37702f';
  triangle(ctx, sx + sway, sy - 40 * node.size, 42 * node.size, 30 * node.size);
  ctx.fillStyle = '#2c5e2a';
  triangle(ctx, sx + sway, sy - 22 * node.size, 50 * node.size, 28 * node.size);
}

function triangle(ctx, cx, topY, width, height) {
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx - width / 2, topY + height);
  ctx.lineTo(cx + width / 2, topY + height);
  ctx.closePath();
  ctx.fill();
}

function drawRock(ctx, node, sx, sy) {
  if (!node.alive) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 4, 16 * node.size, 6 * node.size, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(node.rot);
  ctx.fillStyle = '#8d8d94';
  ctx.beginPath();
  ctx.moveTo(-18 * node.size, 6);
  ctx.lineTo(-12 * node.size, -14 * node.size);
  ctx.lineTo(6 * node.size, -18 * node.size);
  ctx.lineTo(18 * node.size, -4);
  ctx.lineTo(12 * node.size, 8);
  ctx.lineTo(-6 * node.size, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9a9b0';
  ctx.beginPath();
  ctx.moveTo(-12 * node.size, -14 * node.size);
  ctx.lineTo(6 * node.size, -18 * node.size);
  ctx.lineTo(10 * node.size, -8);
  ctx.lineTo(-6 * node.size, -6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBush(ctx, node, sx, sy) {
  if (!node.alive) {
    ctx.strokeStyle = '#4a7c3a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 12, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }
  ctx.fillStyle = '#3f7a33';
  ctx.beginPath();
  ctx.arc(sx - 8 * node.size, sy, 11 * node.size, 0, Math.PI * 2);
  ctx.arc(sx + 8 * node.size, sy, 11 * node.size, 0, Math.PI * 2);
  ctx.arc(sx, sy - 7 * node.size, 12 * node.size, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d94f5c';
  const berries = [[-6, -4], [5, -8], [8, 2], [-2, 4]];
  for (const [bx, by] of berries) {
    ctx.beginPath();
    ctx.arc(sx + bx * node.size, sy + by * node.size, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWalls(ctx, state, camera) {
  for (const wall of state.walls) {
    if (!inView(camera, wall.x, wall.y, 60)) continue;
    const sx = wall.x - camera.x;
    const sy = wall.y - camera.y;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(wall.angle);
    ctx.fillStyle = '#7a5230';
    for (let i = -2; i <= 2; i += 1) {
      const px = i * 11;
      ctx.beginPath();
      ctx.moveTo(px - 4, -14);
      ctx.lineTo(px, -22);
      ctx.lineTo(px + 4, -14);
      ctx.lineTo(px + 4, 12);
      ctx.lineTo(px - 4, 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#5d3d1e';
    ctx.fillRect(-28, -4, 56, 5);
    ctx.restore();
    if (wall.hp < wall.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(sx - 16, sy - 32, 32, 5);
      ctx.fillStyle = '#ff7a5c';
      ctx.fillRect(sx - 15, sy - 31, 30 * (wall.hp / wall.maxHp), 3);
    }
  }
}

function drawFires(ctx, state, camera) {
  for (const fire of state.fires) {
    if (!inView(camera, fire.x, fire.y, 300)) continue;
    const sx = fire.x - camera.x;
    const sy = fire.y - camera.y;
    const t = state.elapsed + fire.flicker;
    // Warm glow on the ground around the fire.
    const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 120);
    glow.addColorStop(0, 'rgba(255, 170, 60, 0.30)');
    glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, 120, 0, Math.PI * 2);
    ctx.fill();
    // Stone ring.
    ctx.fillStyle = '#8d8d94';
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * 20, sy + Math.sin(a) * 14, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Logs.
    ctx.strokeStyle = '#5d3d1e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(sx - 12, sy + 4);
    ctx.lineTo(sx + 12, sy - 4);
    ctx.moveTo(sx + 12, sy + 4);
    ctx.lineTo(sx - 12, sy - 4);
    ctx.stroke();
    // Flame: three flickering tongues.
    const flick = Math.sin(t * 9) * 3 + Math.sin(t * 23) * 1.5;
    drawFlame(ctx, sx, sy, 1, flick, '#ff7a2a');
    drawFlame(ctx, sx, sy - 2, 0.62, -flick, '#ffc23d');
    drawFlame(ctx, sx, sy - 3, 0.35, flick * 0.5, '#fff3b0');
    // Embers rising.
    for (let i = 0; i < 5; i += 1) {
      const et = ((t * 0.7 + i * 0.37) % 1);
      ctx.fillStyle = `rgba(255, ${140 + Math.floor(et * 80)}, 40, ${1 - et})`;
      ctx.beginPath();
      ctx.arc(sx + Math.sin(i * 7 + t) * 8, sy - 8 - et * 46, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFlame(ctx, sx, sy, scale, sway, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(sx - 9 * scale, sy);
  ctx.quadraticCurveTo(sx - 7 * scale, sy - 18 * scale, sx + sway * scale, sy - 26 * scale);
  ctx.quadraticCurveTo(sx + 7 * scale, sy - 18 * scale, sx + 9 * scale, sy);
  ctx.quadraticCurveTo(sx, sy + 4 * scale, sx - 9 * scale, sy);
  ctx.fill();
}

function drawStones(ctx, state, camera) {
  ctx.fillStyle = '#7d7d84';
  for (const stone of state.stones) {
    if (!inView(camera, stone.x, stone.y, 20)) continue;
    ctx.beginPath();
    ctx.arc(stone.x - camera.x, stone.y - camera.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWolves(ctx, state, camera) {
  for (const wolf of state.wolves) {
    if (!inView(camera, wolf.x, wolf.y, 80)) continue;
    const sx = wolf.x - camera.x;
    const sy = wolf.y - camera.y;
    const facing = wolf.x < state.player.x ? 1 : -1;
    const bob = wolf.state === 'chase' ? Math.sin(state.elapsed * 14) * 2 : 0;
    ctx.save();
    ctx.translate(sx, sy + bob);
    ctx.scale(facing, 1);
    // Tail.
    ctx.strokeStyle = '#3a3a44';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-20, -2);
    ctx.quadraticCurveTo(-32, -8, -30, 2);
    ctx.stroke();
    // Body, with a pale rim so the shape reads against the dark ground.
    ctx.fillStyle = '#565660';
    ctx.beginPath();
    ctx.ellipse(0, -6, 22, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7d7d88';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Head.
    ctx.fillStyle = '#55555f';
    ctx.beginPath();
    ctx.arc(20, -12, 10, 0, Math.PI * 2);
    ctx.fill();
    // Ears.
    ctx.beginPath();
    ctx.moveTo(14, -20);
    ctx.lineTo(17, -28);
    ctx.lineTo(21, -20);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(22, -20);
    ctx.lineTo(26, -27);
    ctx.lineTo(29, -19);
    ctx.closePath();
    ctx.fill();
    // Snout.
    ctx.fillStyle = '#3a3a44';
    ctx.beginPath();
    ctx.ellipse(29, -10, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs.
    ctx.strokeStyle = '#3a3a44';
    ctx.lineWidth = 4;
    const legSwing = wolf.state === 'chase' ? Math.sin(state.elapsed * 14) * 4 : 0;
    ctx.beginPath();
    ctx.moveTo(-12, 2);
    ctx.lineTo(-12 + legSwing, 8);
    ctx.moveTo(12, 2);
    ctx.lineTo(12 - legSwing, 8);
    ctx.stroke();
    // Amber eyes — the thing you see first in the dark. They glow, so a
    // wolf reads as a threat even at the edge of the firelight.
    ctx.save();
    ctx.shadowColor = '#ffb02e';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ffcf4d';
    ctx.beginPath();
    ctx.arc(21, -14, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();
    if (wolf.hp === 1) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', sx, sy - 34);
    }
  }
}

function drawPlayer(ctx, state, camera) {
  const p = state.player;
  if (!inView(camera, p.x, p.y, 60)) return;
  const sx = p.x - camera.x;
  const sy = p.y - camera.y;
  const bob = p.moving ? Math.abs(Math.sin(p.walkCycle)) * 3 : 0;
  const blink = state.elapsed < p.invulnUntil && Math.floor(state.elapsed * 12) % 2 === 0;
  ctx.save();
  ctx.globalAlpha = blink ? 0.45 : 1;
  ctx.translate(sx, sy - bob);
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 12 + bob, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = '#7a4a21';
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.quadraticCurveTo(13, -8, 12, 10);
  ctx.lineTo(-12, 10);
  ctx.quadraticCurveTo(-13, -8, 0, -22);
  ctx.fill();
  // Belt.
  ctx.fillStyle = '#3d2712';
  ctx.fillRect(-11, 0, 22, 3);
  // Hood.
  ctx.fillStyle = '#8a5a2b';
  ctx.beginPath();
  ctx.arc(0, -16, 10, Math.PI, 0);
  ctx.quadraticCurveTo(10, -4, 0, -4);
  ctx.quadraticCurveTo(-10, -4, -10, -16);
  ctx.fill();
  // Face in shadow, eyes catching light.
  ctx.fillStyle = '#2a1a0c';
  ctx.beginPath();
  ctx.arc(p.facing * 2, -14, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath();
  ctx.arc(p.facing * 2 - 2, -15, 1.3, 0, Math.PI * 2);
  ctx.arc(p.facing * 2 + 3, -15, 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, state, camera) {
  for (const pt of state.particles) {
    const sx = pt.x - camera.x;
    const sy = pt.y - camera.y;
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    if (pt.kind === 'star') {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(pt.life * 8);
      ctx.fillRect(-3, -1, 6, 2);
      ctx.fillRect(-1, -3, 2, 6);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(sx, sy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawStars(ctx, state, light) {
  const alpha = (1 - light) * 0.8;
  if (alpha <= 0.02) return;
  ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
  for (let i = 0; i < 70; i += 1) {
    const x = (i * 173.3) % VIEW_W;
    const y = (i * 97.7) % 320;
    const tw = 0.5 + 0.5 * Math.sin(state.elapsed * 2 + i);
    ctx.globalAlpha = alpha * tw;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawFireflies(ctx, state, camera, light) {
  const alpha = (1 - light) * 0.7;
  if (alpha <= 0.02) return;
  for (let i = 0; i < 14; i += 1) {
    const wx = 400 + ((i * 211 + Math.sin(state.elapsed * 0.4 + i * 2) * 120) % 1600);
    const wy = 300 + ((i * 137 + Math.cos(state.elapsed * 0.3 + i) * 100) % 1200);
    const sx = wx - camera.x;
    const sy = wy - camera.y;
    if (sx < 0 || sx > VIEW_W || sy < 0 || sy > VIEW_H) continue;
    const glow = 0.4 + 0.6 * Math.abs(Math.sin(state.elapsed * 2 + i * 1.7));
    ctx.fillStyle = `rgba(190, 255, 120, ${alpha * glow})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}
