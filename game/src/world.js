// The clearing: where trees, rocks, berry bushes and flowers grow, and
// how they come back after being gathered. A node is one gatherable thing
// with hit points; when its hit points run out it leaves a stump or a
// bare patch and regrows after its timer.

import { range, rangeInt } from './rng.js';

export const WORLD_WIDTH = 2400;
export const WORLD_HEIGHT = 1800;
export const TREE_REGROW = 45;
export const ROCK_REGROW = 60;
export const BUSH_REGROW = 30;

function scatter(rng, count, margin, minGap, placed) {
  const points = [];
  let guard = 0;
  while (points.length < count && guard < count * 40) {
    guard += 1;
    const x = range(rng, margin, WORLD_WIDTH - margin);
    const y = range(rng, margin, WORLD_HEIGHT - margin);
    const tooClose = placed.some((p) => {
      const dx = p.x - x;
      const dy = p.y - y;
      return dx * dx + dy * dy < minGap * minGap;
    });
    if (tooClose) continue;
    const point = { x, y };
    points.push(point);
    placed.push(point);
  }
  return points;
}

export function createWorld(rng) {
  const placed = [];
  const trees = scatter(rng, 42, 90, 110, placed).map((p) => ({
    kind: 'tree',
    x: p.x,
    y: p.y,
    size: range(rng, 0.85, 1.25),
    hp: 3,
    maxHp: 3,
    alive: true,
    regrowAt: 0,
    sway: range(rng, 0, Math.PI * 2),
  }));
  const rocks = scatter(rng, 18, 90, 130, placed).map((p) => ({
    kind: 'rock',
    x: p.x,
    y: p.y,
    size: range(rng, 0.8, 1.3),
    hp: 3,
    maxHp: 3,
    alive: true,
    regrowAt: 0,
    rot: range(rng, 0, Math.PI * 2),
  }));
  const bushes = scatter(rng, 14, 90, 120, placed).map((p) => ({
    kind: 'bush',
    x: p.x,
    y: p.y,
    size: range(rng, 0.9, 1.2),
    hp: 2,
    maxHp: 2,
    alive: true,
    regrowAt: 0,
  }));
  const flowers = scatter(rng, 60, 60, 40, []).map((p) => ({
    x: p.x,
    y: p.y,
    color: ['#e8a0bf', '#f2d06b', '#c9a0e8', '#ffffff'][rangeInt(rng, 0, 3)],
  }));
  const tufts = scatter(rng, 130, 40, 26, []).map((p) => ({
    x: p.x,
    y: p.y,
    lean: range(rng, -0.4, 0.4),
  }));
  return { trees, rocks, bushes, flowers, tufts, time: 0 };
}

export function allNodes(world) {
  return [...world.trees, ...world.rocks, ...world.bushes];
}

// The closest living node to a point, within maxDist. kind filters to one
// type when given, otherwise any gatherable counts.
export function nearestNode(world, x, y, maxDist, kind) {
  let best = null;
  let bestD = maxDist * maxDist;
  for (const node of allNodes(world)) {
    if (!node.alive) continue;
    if (kind && node.kind !== kind) continue;
    const dx = node.x - x;
    const dy = node.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

// Bring spent nodes back to life once their timer has run out.
export function updateWorld(world, elapsed) {
  world.time = elapsed;
  for (const node of allNodes(world)) {
    if (!node.alive && elapsed >= node.regrowAt) {
      node.alive = true;
      node.hp = node.maxHp;
    }
  }
}

// What one hit on a node yields, and what the node becomes when spent.
export function hitNode(world, node, elapsed) {
  if (!node.alive) return null;
  node.hp -= 1;
  let yield_ = null;
  if (node.kind === 'tree') yield_ = { wood: 1 };
  if (node.kind === 'rock') yield_ = { stone: 1 };
  if (node.kind === 'bush') yield_ = { berries: 2 };
  if (node.hp <= 0) {
    node.alive = false;
    node.regrowAt = elapsed + (node.kind === 'tree' ? TREE_REGROW : node.kind === 'rock' ? ROCK_REGROW : BUSH_REGROW);
  }
  return yield_;
}
