// The HUD: the DOM layer over the canvas. Health and hunger are big bars
// you can read from across the room; the day dial shows where the sun is;
// inventory and build buttons sit where the mouse already is.

import { dayNumber, phaseLabel, sunAngle } from './clock.js';
import { FIRE_COST, WALL_COST } from './building.js';
import { setMuted, isMuted } from './audio.js';

let els = null;
let lastToast = '';

export function bindUI() {
  els = {
    healthFill: document.getElementById('health-fill'),
    healthText: document.getElementById('health-text'),
    hungerFill: document.getElementById('hunger-fill'),
    hungerText: document.getElementById('hunger-text'),
    dayLabel: document.getElementById('day-label'),
    phaseLabel: document.getElementById('phase-label'),
    clockHand: document.getElementById('clock-hand'),
    clockDot: document.getElementById('clock-dot'),
    invWood: document.getElementById('inv-wood'),
    invStone: document.getElementById('inv-stone'),
    invBerries: document.getElementById('inv-berries'),
    toast: document.getElementById('toast'),
    titleScreen: document.getElementById('title-screen'),
    overScreen: document.getElementById('over-screen'),
    winScreen: document.getElementById('win-screen'),
    overStats: document.getElementById('over-stats'),
    winStats: document.getElementById('win-stats'),
    btnFire: document.getElementById('btn-fire'),
    btnWall: document.getElementById('btn-wall'),
    btnEat: document.getElementById('btn-eat'),
    btnMute: document.getElementById('btn-mute'),
    fireCost: document.getElementById('fire-cost'),
    wallCost: document.getElementById('wall-cost'),
  };
  els.fireCost.textContent = `${FIRE_COST.wood} wood + ${FIRE_COST.stone} stone`;
  els.wallCost.textContent = `${WALL_COST.wood} wood`;
  els.btnMute.addEventListener('click', () => {
    setMuted(!isMuted());
    els.btnMute.textContent = isMuted() ? '🔇 Muted' : '🔊 Sound';
  });
  return els;
}

export function updateHUD(state) {
  if (!els) return;
  const p = state.player;
  const hpPct = Math.max(0, Math.round((p.hp / p.maxHp) * 100));
  const huPct = Math.max(0, Math.round((p.hunger / p.maxHunger) * 100));
  els.healthFill.style.width = `${hpPct}%`;
  els.healthFill.classList.toggle('low', hpPct < 30);
  els.healthText.textContent = `${hpPct}`;
  els.hungerFill.style.width = `${huPct}%`;
  els.hungerFill.classList.toggle('low', huPct < 30);
  els.hungerText.textContent = `${huPct}`;
  els.dayLabel.textContent = `Day ${Math.min(dayNumber(state.elapsed), 3)} of 3`;
  els.phaseLabel.textContent = phaseLabel(state.elapsed);
  els.clockHand.style.transform = `rotate(${sunAngle(state.elapsed)}rad)`;
  els.invWood.textContent = state.inv.wood;
  els.invStone.textContent = state.inv.stone;
  els.invBerries.textContent = state.inv.berries;
  els.btnFire.disabled = state.inv.wood < FIRE_COST.wood || state.inv.stone < FIRE_COST.stone;
  els.btnWall.disabled = state.inv.wood < WALL_COST.wood;
  els.btnEat.disabled = state.inv.berries <= 0 || p.hunger >= p.maxHunger;
  if (state.toast && state.elapsed < state.toastUntil) {
    if (state.toast !== lastToast) {
      els.toast.textContent = state.toast;
      els.toast.classList.add('show');
      lastToast = state.toast;
    }
  } else if (lastToast) {
    els.toast.classList.remove('show');
    lastToast = '';
  }
}

export function showScreen(state) {
  if (!els) return;
  els.titleScreen.classList.toggle('hidden', state.mode !== 'title');
  els.overScreen.classList.toggle('hidden', state.mode !== 'over');
  els.winScreen.classList.toggle('hidden', state.mode !== 'win');
  if (state.mode === 'over') {
    els.overStats.textContent = `Survived ${dayNumber(state.endedAt || state.elapsed)} day(s) · `
      + `${state.stats.gatheredWood} wood, ${state.stats.gatheredStone} stone, ${state.stats.gatheredBerries} berries gathered · `
      + `${state.stats.built} built · ${state.stats.wolvesRepelled} wolves driven off`;
  }
  if (state.mode === 'win') {
    els.winStats.textContent = `${state.stats.gatheredWood} wood, ${state.stats.gatheredStone} stone, ${state.stats.gatheredBerries} berries gathered · `
      + `${state.stats.built} built · ${state.stats.wolvesRepelled} wolves driven off · ${state.stats.wolvesSeen} wolves faced`;
  }
}
