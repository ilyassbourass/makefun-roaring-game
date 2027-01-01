// The physics of a curling stone on ice, with no drawing and no browser in it.
//
// A stone released at the hog line glides down the sheet losing speed to ice friction
// (PHYSICS.friction m/s^2). Its handle spin bends the path sideways with a small lateral
// acceleration (PHYSICS.curl m/s^2, clockwise spin curls to the right of travel), which is why
// stones curl most near the end of their run. A broom laid on the ice in front of the stone
// lowers friction (so it carries further) and lowers curl (so it runs straighter). Stones are
// equal-mass discs: stone-on-stone contact is an elastic-ish impulse along the line of centres,
// and the side boards give a dead bounce.

import { PHYSICS, SHEET } from './config.js';

/** Metres a stone with this meter power slides from release before resting, on unswept ice. */
export function powerToDistance(power) {
  const p = Math.min(1, Math.max(0, power));
  return PHYSICS.stopNear + (PHYSICS.stopFar - PHYSICS.stopNear) * Math.pow(p, PHYSICS.meterCurve);
}

/** Release speed (m/s) for a meter power in 0..1. */
export function powerToSpeed(power) {
  return Math.sqrt(2 * PHYSICS.friction * powerToDistance(power));
}

/** The meter power (0..1) whose unswept draw stops `metres` from the release point. */
export function distanceToPower(metres) {
  const span = PHYSICS.stopFar - PHYSICS.stopNear;
  const t = Math.min(1, Math.max(0, (metres - PHYSICS.stopNear) / span));
  return Math.pow(t, 1 / PHYSICS.meterCurve);
}

/** Put a stone in motion: `angle` is the release line (radians, + toward screen-down), spin +1 curls right. */
export function launch(stone, dir, angle, power, spin) {
  const v0 = powerToSpeed(power);
  stone.vx = dir * Math.cos(angle) * v0;
  stone.vy = Math.sin(angle) * v0;
  stone.spin = spin;
  stone.moving = true;
  stone.delivered = true;
  stone.touched = false;
  return stone;
}

function isPastHog(x, dir) {
  return dir === 1 ? x > SHEET.hogX : x < SHEET.length - SHEET.hogX;
}

function isPastBack(x, dir) {
  return dir === 1 ? x > SHEET.backX : x < SHEET.length - SHEET.backX;
}

/**
 * One sub-step of every stone on the ice: friction and curl for each moving stone, a dead
 * bounce off the side boards, and equal-mass stone-on-stone impulses along the line of
 * centres. Returns the knock and out events met on the way (for the sound and the rings).
 */
export function stepStones(stones, dt, dir, sweepId) {
  const events = [];
  const r = SHEET.stoneR;
  const half = SHEET.halfWidth - r;

  for (const s of stones) {
    if (!s.moving || s.out) continue;
    const v = Math.hypot(s.vx, s.vy);
    if (v < PHYSICS.stopSpeed) {
      s.vx = 0;
      s.vy = 0;
      s.moving = false;
      continue;
    }
    const swept = sweepId !== 0 && s.id === sweepId;
    const decel = PHYSICS.friction * (swept ? PHYSICS.sweepFriction : 1);
    const bend = PHYSICS.curl * (swept ? PHYSICS.sweepCurl : 1) * s.spin;
    const ux = s.vx / v;
    const uy = s.vy / v;
    // friction along -u, curl along the right-hand normal (-uy, ux) times spin
    s.vx += (-decel * ux - bend * uy) * dt;
    s.vy += (-decel * uy + bend * ux) * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.rot += s.spin * (0.8 + 2.4 * Math.min(1, v / 3)) * dt;

    if (s.y > half) {
      s.y = half;
      if (s.vy > 0) s.vy = -s.vy * PHYSICS.boardBounce;
    } else if (s.y < -half) {
      s.y = -half;
      if (s.vy < 0) s.vy = -s.vy * PHYSICS.boardBounce;
    }
    if (isPastBack(s.x, dir)) {
      s.out = true;
      s.moving = false;
      s.vx = 0;
      s.vy = 0;
      events.push({ type: 'out', x: s.x, y: s.y, id: s.id });
    }
  }

  // stone-on-stone contact
  const min = 2 * r;
  for (let i = 0; i < stones.length; i += 1) {
    const a = stones[i];
    if (a.out) continue;
    for (let j = i + 1; j < stones.length; j += 1) {
      const b = stones[j];
      if (b.out || (!a.moving && !b.moving)) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      const push = (min - d) / 2;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
      const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (vn < 0) {
        const jimp = (-(1 + PHYSICS.stoneRestitution) * vn) / 2;
        a.vx -= jimp * nx;
        a.vy -= jimp * ny;
        b.vx += jimp * nx;
        b.vy += jimp * ny;
        a.moving = true;
        b.moving = true;
        a.touched = true;
        b.touched = true;
        events.push({ type: 'knock', x: a.x + nx * r, y: a.y + ny * r, strength: Math.min(1, -vn / 3) });
      }
    }
  }
  return events;
}

/** Advance the ice by dtTotal seconds in fixed sub-steps; returns the events met on the way. */
export function advance(stones, dtTotal, dir, sweepId) {
  const steps = Math.max(1, Math.ceil(dtTotal / PHYSICS.step));
  const dt = dtTotal / steps;
  const events = [];
  for (let i = 0; i < steps; i += 1) {
    const ev = stepStones(stones, dt, dir, sweepId);
    for (const e of ev) events.push(e);
  }
  return events;
}

/** True while `stone` has not yet reached the tee line (sweeping is allowed until then). */
export function beforeTee(stone, dir) {
  const tee = dir === 1 ? SHEET.teeX : SHEET.length - SHEET.teeX;
  return dir === 1 ? stone.x < tee : stone.x > tee;
}

/**
 * After a stone comes to rest: a delivered stone that never crossed the hog line and never
 * touched another stone is hogged and out of play. Returns the ids removed.
 */
export function settleHog(stones, dir) {
  const removed = [];
  for (const s of stones) {
    if (s.out || !s.delivered) continue;
    if (!s.touched && !isPastHog(s.x, dir)) {
      s.out = true;
      removed.push(s.id);
    }
  }
  return removed;
}

/**
 * Trace a single shot from the release point against the stones at rest: returns the sampled
 * path (for the curl preview dots) and where the stone ends. Uses the same stepStones physics.
 */
export function traceShot(dir, angle, power, spin, stonesAtRest, maxSeconds = 14) {
  const r = SHEET.stoneR;
  const ghost = [];
  for (const s of stonesAtRest) {
    if (s.out) continue;
    ghost.push({ id: s.id, x: s.x, y: s.y, vx: 0, vy: 0, spin: 0, moving: false, out: false, touched: false, delivered: false, rot: 0 });
  }
  const shot = {
    id: -1,
    x: dir === 1 ? SHEET.releaseX : SHEET.length - SHEET.releaseX,
    y: 0,
    vx: 0,
    vy: 0,
    spin: 0,
    moving: false,
    out: false,
    touched: false,
    delivered: true,
    rot: 0,
  };
  launch(shot, dir, angle, power, spin);
  ghost.push(shot);
  const points = [{ x: shot.x, y: shot.y }];
  const dt = 1 / 60;
  let t = 0;
  let nextSample = 0;
  while (t < maxSeconds && shot.moving && !shot.out) {
    stepStones(ghost, dt, dir, 0);
    t += dt;
    if (t >= nextSample) {
      nextSample += 0.1;
      points.push({ x: shot.x, y: shot.y });
      if (!shot.moving) break;
    }
  }
  points.push({ x: shot.x, y: shot.y });
  return { points, x: shot.x, y: shot.y, out: shot.out };
}
