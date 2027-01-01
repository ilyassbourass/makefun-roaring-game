// Morven's skip: one-ply shot selection. Every candidate (aim line, weight, curl) is played
// out on a copy of the ice with the real physics, the resting layout is valued for Morven, and
// the best shot wins. Draws to the button when the house is empty, hits when the other side
// is counting, and guards when a stone is not worth attacking.

import { SHEET } from './config.js';
import { launch, stepStones } from './physics.js';
import { houseCenter, releasePoint } from './rules.js';

const TARGETS = [-1.8, -1.4, -0.95, -0.5, -0.15, 0.2, 0.55, 0.95, 1.4, 1.8];
const POWERS = [0.24, 0.29, 0.34, 0.4, 0.5, 0.62, 0.76, 0.9, 1.0];
const SPINS = [1, -1];

/** Play one candidate shot out on a copy of the ice; returns the resting stones. */
export function simulateShot(match, team, angle, power, spin) {
  const dir = match.direction;
  const list = [];
  for (const s of match.stones) {
    if (s.out) continue;
    list.push({ id: s.id, team: s.team, x: s.x, y: s.y, vx: 0, vy: 0, spin: 0, moving: false, out: false, touched: false, delivered: false, rot: 0 });
  }
  const rel = releasePoint(match);
  const shot = { id: 99999, team, x: rel.x, y: rel.y, vx: 0, vy: 0, spin: 0, moving: false, out: false, touched: false, delivered: true, rot: 0 };
  launch(shot, dir, angle, power, spin);
  list.push(shot);
  const dt = 1 / 60;
  for (let t = 0; t < 16; t += dt) {
    stepStones(list, dt, dir, 0);
    let anyMoving = false;
    for (const s of list) {
      if (s.moving) {
        anyMoving = true;
        break;
      }
    }
    if (!anyMoving) break;
  }
  const pastHog = dir === 1 ? shot.x > SHEET.hogX : shot.x < SHEET.length - SHEET.hogX;
  if (!shot.out && !shot.touched && !pastHog) shot.out = true;
  return list;
}

/** How good a resting layout is for `team`: house stones by ring, shot-stone bonus, guards. */
export function valueLayout(list, team, dir) {
  const centerX = dir === 1 ? SHEET.teeX : SHEET.length - SHEET.teeX;
  let score = 0;
  const inHouse = [];
  for (const s of list) {
    if (s.out) continue;
    const d = Math.hypot(s.x - centerX, s.y);
    if (d <= SHEET.houseR + SHEET.stoneR) {
      inHouse.push({ s, d });
      continue;
    }
    const aheadOfHouse = dir === 1 ? s.x > SHEET.hogX + 0.6 && s.x < centerX - 1.4 : s.x < SHEET.length - SHEET.hogX - 0.6 && s.x > centerX + 1.4;
    if (aheadOfHouse && Math.abs(s.y) < 1.3) score += s.team === team ? 0.08 : -0.04;
  }
  inHouse.sort((a, b) => a.d - b.d);
  for (const entry of inHouse) {
    const d = entry.d;
    const v = d <= SHEET.buttonR + 0.12 ? 1.0 : d <= SHEET.fourR + 0.1 ? 0.86 : d <= SHEET.eightR ? 0.64 : 0.44;
    score += entry.s.team === team ? v : -v * 1.04;
  }
  if (inHouse.length > 0) {
    const leader = inHouse[0].s.team;
    let count = 0;
    for (const entry of inHouse) {
      if (entry.s.team === leader) count += 1;
      else break;
    }
    if (leader === team) score += 0.5 + 0.22 * count;
    else score -= 0.5 + 0.22 * count;
  }
  return score;
}

export function describeShot(shot) {
  if (shot.power >= 0.5) return 'takeout';
  if (shot.power <= 0.3 && Math.abs(shot.targetY) > 1.2) return 'guard';
  if (shot.power >= 0.36) return 'heavy draw';
  return 'draw';
}

/** Choose Morven's shot: the best-valued candidate, with a small seeded jitter for variety. */
export function chooseShot(match, team, rng = Math.random) {
  const dir = match.direction;
  const center = houseCenter(match);
  const rel = releasePoint(match);
  const forward = Math.abs(center.x - rel.x);
  let best = null;
  for (const spin of SPINS) {
    for (const targetY of TARGETS) {
      const angle = Math.atan2(targetY, forward);
      for (const power of POWERS) {
        const rested = simulateShot(match, team, angle, power, spin);
        const value = valueLayout(rested, team, dir) + rng() * 0.015;
        if (best === null || value > best.value) best = { value, angle, power, spin, targetY };
      }
    }
  }
  best.label = describeShot(best);
  return best;
}
