// The day/night clock. One full day lasts DAY_LENGTH seconds of play:
// a long bright day for gathering, a short dusk, a dangerous night, then a
// quick dawn. Light is 1 in full day and 0.15 in the dead of night, so the
// renderer and the wolves can read the same number.

export const DAY_LENGTH = 90;
export const DAY_PHASES = [
  { name: 'day', from: 0.0, to: 0.62, light: 1.0 },
  { name: 'dusk', from: 0.62, to: 0.72, light: 0.55 },
  { name: 'night', from: 0.72, to: 0.97, light: 0.15 },
  { name: 'dawn', from: 0.97, to: 1.0, light: 0.55 },
];

export function dayNumber(elapsed) {
  return Math.floor(elapsed / DAY_LENGTH) + 1;
}

export function dayFraction(elapsed) {
  return (elapsed % DAY_LENGTH) / DAY_LENGTH;
}

export function phaseAt(elapsed) {
  const frac = dayFraction(elapsed);
  for (const phase of DAY_PHASES) {
    if (frac >= phase.from && frac < phase.to) return phase;
  }
  return DAY_PHASES[0];
}

export function isNight(elapsed) {
  return phaseAt(elapsed).name === 'night';
}

export function isDay(elapsed) {
  return phaseAt(elapsed).name === 'day';
}

// Smooth light level: flat inside each phase, eased across the edges so
// dusk and dawn fade instead of snapping.
export function lightLevel(elapsed) {
  const frac = dayFraction(elapsed);
  const edge = 0.03;
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  if (frac < 0.62) return 1.0;
  if (frac < 0.62 + edge) return lerp(1.0, 0.55, smooth((frac - 0.62) / edge));
  if (frac < 0.72 - edge) return 0.55;
  if (frac < 0.72 + edge) return lerp(0.55, 0.15, smooth((frac - 0.72 + edge) / (2 * edge)));
  if (frac < 0.97 - edge) return 0.15;
  if (frac < 0.97 + edge) return lerp(0.15, 0.55, smooth((frac - 0.97 + edge) / (2 * edge)));
  return 0.55;
}

// Angle for the HUD clock dial: 0 is sunrise at the top, half a turn is noon.
export function sunAngle(elapsed) {
  return dayFraction(elapsed) * Math.PI * 2 - Math.PI / 2;
}

export function phaseLabel(elapsed) {
  const phase = phaseAt(elapsed);
  if (phase.name === 'day') return 'Day';
  if (phase.name === 'dusk') return 'Dusk — get to the fire';
  if (phase.name === 'night') return 'Night — wolves are out';
  return 'Dawn';
}
