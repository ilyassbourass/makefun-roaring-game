// The rules of a curling match, with no drawing and no browser in it: the order of throws, the
// hammer, the house count when an end is done, how the score and hammer move on, and when the
// match is decided. Team 0 is Ailsa (the player, red stones); team 1 is Morven (blue stones).

import { MATCH, SHEET } from './config.js';
import { launch, settleHog } from './physics.js';

export function createMatch() {
  return {
    endsTotal: MATCH.ends,
    stonesPerTeam: MATCH.stonesPerTeam,
    endIndex: 0,
    score: [0, 0],
    endScores: [],
    hammer: 0,
    direction: 1,
    throwOrder: throwOrderFor(MATCH.stonesPerTeam, 0),
    throwIndex: 0,
    stones: [],
    nextStoneId: 1,
    extraEnds: 0,
  };
}

/** The side without the hammer throws first; the teams alternate; the hammer throws last. */
export function throwOrderFor(stonesPerTeam, hammer) {
  const first = 1 - hammer;
  const order = [];
  for (let i = 0; i < stonesPerTeam; i += 1) {
    order.push(first);
    order.push(hammer);
  }
  return order;
}

export function beginEnd(match) {
  match.throwOrder = throwOrderFor(match.stonesPerTeam, match.hammer);
  match.throwIndex = 0;
  match.stones = [];
}

export function currentThrower(match) {
  return match.throwOrder[match.throwIndex];
}

export function throwsMadeBy(match, team) {
  let made = 0;
  for (let i = 0; i < match.throwIndex; i += 1) if (match.throwOrder[i] === team) made += 1;
  return made;
}

export function throwsLeft(match, team) {
  return match.stonesPerTeam - throwsMadeBy(match, team);
}

export function houseCenter(match) {
  return { x: match.direction === 1 ? SHEET.teeX : SHEET.length - SHEET.teeX, y: 0 };
}

export function releasePoint(match) {
  return { x: match.direction === 1 ? SHEET.releaseX : SHEET.length - SHEET.releaseX, y: 0 };
}

/** Put a fresh stone on the ice at the release point and throw it. */
export function throwStone(match, team, angle, power, spin) {
  const rel = releasePoint(match);
  const stone = {
    id: match.nextStoneId,
    team,
    x: rel.x,
    y: rel.y,
    vx: 0,
    vy: 0,
    spin: 0,
    moving: false,
    out: false,
    delivered: false,
    touched: false,
    rot: 0,
    trail: [],
    swept: [],
    trailClock: 0,
    sweepClock: 0,
  };
  match.nextStoneId += 1;
  match.stones.push(stone);
  launch(stone, match.direction, angle, power, spin);
  return stone;
}

/** Stones in the house with their distance from the button, nearest first. */
export function stonesInHouse(stones, center) {
  const list = [];
  for (const s of stones) {
    if (s.out) continue;
    const dist = Math.hypot(s.x - center.x, s.y - center.y);
    if (dist <= SHEET.houseR + SHEET.stoneR) list.push({ stone: s, dist });
  }
  list.sort((a, b) => a.dist - b.dist);
  return list;
}

/** Who is counting, and how many: the nearest stone's team counts every stone closer than the other side's best. */
export function readHouse(stones, center) {
  const list = stonesInHouse(stones, center);
  if (list.length === 0) return { team: -1, points: 0, list };
  const team = list[0].stone.team;
  let points = 0;
  for (const entry of list) {
    if (entry.stone.team === team) points += 1;
    else break;
  }
  return { team, points, list };
}

/** Score the finished end, move the hammer, flip the direction and add an extra end when tied. */
export function completeEnd(match) {
  const res = readHouse(match.stones, houseCenter(match));
  const endNo = match.endIndex + 1;
  if (res.points > 0) {
    match.score[res.team] += res.points;
    match.endScores.push({ end: endNo, team: res.team, points: res.points });
    match.hammer = 1 - res.team;
  } else {
    match.endScores.push({ end: endNo, team: -1, points: 0 });
  }
  match.endIndex += 1;
  match.direction = match.endIndex % 2 === 0 ? 1 : -1;
  if (match.endIndex >= match.endsTotal && match.score[0] === match.score[1]) {
    match.extraEnds += 1;
    match.endsTotal += 1;
  }
  return res;
}

export function isMatchOver(match) {
  return match.endIndex >= match.endsTotal;
}

export function matchWinner(match) {
  if (!isMatchOver(match)) return null;
  if (match.score[0] === match.score[1]) return null;
  return match.score[0] > match.score[1] ? 0 : 1;
}

/** After the last stone stops: hogged stones leave the ice, out stones are cleared away. */
export function settleIce(match) {
  settleHog(match.stones, match.direction);
  match.stones = match.stones.filter((s) => !s.out);
  return match.stones;
}

/** A true shot's aim point on the tee line (world y) for a release angle. */
export function targetYForAngle(angle, forwardDistance) {
  return Math.tan(angle) * forwardDistance;
}
