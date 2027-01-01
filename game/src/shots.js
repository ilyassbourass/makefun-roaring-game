// The staged scenes behind ?shot=cover|aim|sweep|final. Each scene is built from a real match
// state and the game's own physics: stones are laid out as a mid-end sheet, and the live stone
// is actually thrown and advanced with advance() so its trail, its swept swath and its position
// are exactly what the simulation produced. The renderer paints the returned scene.

import { SHEET } from './config.js';
import { advance, launch, traceShot } from './physics.js';
import { createMatch, throwOrderFor } from './rules.js';

function blankStone(id, team, x, y) {
  return {
    id,
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    spin: 0,
    moving: false,
    out: false,
    delivered: false,
    touched: false,
    rot: (id * 0.83) % 6.28,
    trail: [],
    swept: [],
    trailClock: 0,
    sweepClock: 0,
  };
}

/** Lay stones out by (offsetAheadOfTee, y): offset > 0 is on the delivery side of the house. */
function layout(match, list) {
  const centerX = match.direction === 1 ? SHEET.teeX : SHEET.length - SHEET.teeX;
  const stones = [];
  let id = 1;
  for (const [team, offset, y] of list) {
    stones.push(blankStone(id, team, centerX - match.direction * offset, y));
    id += 1;
  }
  return { stones, nextId: id };
}

function scene(match, overrides) {
  const centerX = match.direction === 1 ? SHEET.teeX : SHEET.length - SHEET.teeX;
  return {
    match,
    stones: match.stones,
    phase: 'aim',
    time: 12,
    activeStone: null,
    activeStoneId: 0,
    aim: { angle: 0, spin: 1 },
    meter: 0,
    preview: [],
    sweeping: false,
    turnTeam: 0,
    stonesLeft: [0, 0],
    banner: '',
    endResult: null,
    winner: null,
    rings: [],
    lastPower: 0,
    lastSpin: 1,
    ...overrides,
    // keep these derived values correct even when overrides touched the match
    houseX: centerX,
  };
}

const HOUSE_END3 = [
  [0, -0.02, 0.06], // Ailsa shot stone on the button edge
  [0, 0.48, -0.58], // Ailsa in the four-foot
  [0, -0.82, 0.86], // Ailsa on the eight-foot ring
  [0, 2.35, 0.3], // Ailsa guard
  [1, 0.32, -0.24], // Morven stone in the house
  [1, 0.58, 0.38], // Morven stone in the house
  [1, 0.74, -1.12], // Morven on the twelve-foot ring
  [1, 3.25, -0.52], // Morven guard
];

function liveThrowScene(snapshotSeconds) {
  const match = createMatch();
  match.endIndex = 2;
  match.direction = 1;
  match.score = [2, 1];
  match.endScores = [
    { end: 1, team: 0, points: 1 },
    { end: 2, team: 1, points: 1 },
  ];
  match.hammer = 0;
  match.throwOrder = throwOrderFor(8, 0);
  match.throwIndex = 13; // Ailsa's 7th stone of the end is the one on the ice

  const laid = layout(match, HOUSE_END3);
  match.stones = laid.stones;
  const stone = blankStone(laid.nextId, 0, SHEET.releaseX, 0);
  stone.delivered = true;
  match.stones.push(stone);

  // A real throw: aimed just left of the house, heavy draw weight, curled right, swept all the way.
  launch(stone, match.direction, -0.06, 0.37, 1);
  stone.trail.push({ x: stone.x, y: stone.y });
  const dt = 1 / 60;
  let t = 0;
  let nextTrail = 0;
  let nextSweep = 0;
  while (t < snapshotSeconds) {
    advance(match.stones, dt, match.direction, stone.id);
    t += dt;
    if (!stone.moving) break;
    if (t >= nextTrail) {
      nextTrail += 0.09;
      stone.trail.push({ x: stone.x, y: stone.y });
    }
    if (t >= nextSweep) {
      nextSweep += 0.055;
      stone.swept.push({ x: stone.x, y: stone.y });
    }
  }
  return scene(match, {
    phase: 'slide',
    time: 4.5 + snapshotSeconds,
    activeStone: stone,
    activeStoneId: stone.id,
    sweeping: true,
    turnTeam: 0,
    stonesLeft: [1, 2],
    lastPower: 0.37,
    lastSpin: 1,
  });
}

function aimScene() {
  const match = createMatch();
  match.endIndex = 1;
  match.direction = -1; // the second end runs the other way; the camera mirrors with it
  match.score = [1, 1];
  match.endScores = [{ end: 1, team: 0, points: 1 }];
  match.hammer = 1; // Morven took the hammer after Ailsa scored the first end
  match.throwOrder = throwOrderFor(8, 1);
  match.throwIndex = 10; // Ailsa's 6th stone

  const laid = layout(match, [
    [1, -0.04, 0.08], // Morven shot stone by the button
    [1, 0.55, 0.65], // Morven in the eight-foot
    [1, -0.35, -1.05], // Morven on the twelve-foot ring
    [1, 2.1, -0.75], // Morven guard
    [0, 0.42, -0.42], // Ailsa in the four-foot
    [0, -0.15, -0.6], // Ailsa biting the twelve-foot ring
    [0, -0.9, 0.95], // Ailsa behind the tee
    [0, 2.6, 0.3], // Ailsa guard
  ]);
  match.stones = laid.stones;

  const angle = Math.atan2(-0.55, 7.3);
  const power = 0.435;
  const preview = traceShot(match.direction, angle, power, 1, match.stones).points;
  return scene(match, {
    phase: 'charge',
    time: 9.2,
    aim: { angle, spin: 1 },
    meter: power,
    preview,
    turnTeam: 0,
    stonesLeft: [3, 3],
  });
}

function finalScene() {
  const match = createMatch();
  match.endIndex = 4;
  match.direction = 1;
  match.score = [4, 2];
  match.endScores = [
    { end: 1, team: 1, points: 1 },
    { end: 2, team: 0, points: 2 },
    { end: 3, team: -1, points: 0 },
    { end: 4, team: 0, points: 2 },
  ];
  match.hammer = 1;
  match.throwOrder = throwOrderFor(8, 1);
  match.throwIndex = 16;
  const laid = layout(match, [
    [0, 0.05, 0.05], // Ailsa shot stone on the button
    [0, 0.45, 0.35], // Ailsa second counter
    [0, -0.85, 0.9], // Ailsa on the ring
    [1, -0.55, -0.35], // Morven's nearest
    [1, 0.75, 0.85], // Morven outside the count
  ]);
  match.stones = laid.stones;
  return scene(match, {
    phase: 'match-over',
    time: 15.0,
    turnTeam: 1,
    stonesLeft: [0, 0],
    winner: 0,
  });
}

// 4.8 s is the cover: the swept stone is a few metres short of the house with its trail behind
// it; 5.3 s is the sweep close-up, the stone arriving on the four-foot with the brooms on it.
export function stageShot(name) {
  switch (name) {
    case 'aim':
      return aimScene();
    case 'sweep':
      return liveThrowScene(5.3);
    case 'final':
      return finalScene();
    case 'cover':
    default:
      return liveThrowScene(4.8);
  }
}
