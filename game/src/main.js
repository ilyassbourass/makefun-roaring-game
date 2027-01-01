// Boot and the fixed-step loop of The Roaring Game. The match runs through: title -> for each
// throw aim -> charge -> slide -> resolve -> end summary -> next end ... -> match over. The
// player's stones are aimed, weighted and swept with mouse and keyboard; Morven's stones are
// chosen by ai.js. Physics advances in fixed 1/60 s frames. ?seed=N makes a match repeatable
// and ?shot=<name> stages a screenshot scene instead of playing.

import { PHYSICS, TEAMS } from './config.js';
import { createRandom } from './random.js';
import { advance, beforeTee, traceShot } from './physics.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import {
  beginEnd, completeEnd, createMatch, currentThrower, isMatchOver, matchWinner,
  releasePoint, settleIce, throwsLeft, throwsMadeBy, throwStone,
} from './rules.js';
import { chooseShot } from './ai.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 0x7fffffff) + 1;
const rng = createRandom(seed);

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const renderer = createRenderer(canvas);
const input = createInput(canvas, renderer.clientToLogical);
const audio = createAudio();

const game = {
  match: createMatch(),
  phase: 'title',
  time: 0,
  turnTeam: 0,
  aim: { angle: 0, spin: 1 },
  meter: 0,
  meterDir: 1,
  chargeSource: null,
  preview: [],
  sweeping: false,
  activeStone: null,
  lastPower: 0,
  lastSpin: 1,
  banner: '',
  aiTimer: 0,
  resolveTimer: 0,
  endResult: null,
  winner: null,
  rings: [],
  pausedFrom: null,
};

function announce(message) {
  statusLine.textContent = message;
}

function startMatch() {
  game.match = createMatch();
  beginEnd(game.match);
  game.endResult = null;
  game.winner = null;
  game.rings = [];
  game.aim = { angle: 0, spin: 1 };
  game.activeStone = null;
  game.preview = [];
  game.sweeping = false;
  game.banner = '';
  startThrow();
}

function startThrow() {
  const m = game.match;
  game.activeStone = null;
  game.preview = [];
  game.sweeping = false;
  game.resolveTimer = 0;
  audio.setSweep(false);
  const team = currentThrower(m);
  game.turnTeam = team;
  if (team === 0) {
    game.phase = 'aim';
    game.meter = 0;
    game.meterDir = 1;
    game.chargeSource = null;
    game.banner = '';
    announce(`Ailsa to throw, stone ${throwsMadeBy(m, 0) + 1} of ${m.stonesPerTeam}. Move the mouse to aim.`);
  } else {
    game.phase = 'ai-think';
    game.aiTimer = 0.9;
    game.meter = 0;
    announce('Morven is lining up a shot.');
  }
}

function finishEnd() {
  const m = game.match;
  const endNo = m.endIndex + 1;
  const res = completeEnd(m);
  game.endResult = { team: res.team, points: res.points, endNo };
  game.phase = 'end-summary';
  audio.chime(res.points);
  if (res.points > 0) announce(`End ${endNo} complete. ${TEAMS[res.team].name} scores ${res.points}.`);
  else announce(`End ${endNo} is blank. The hammer holds.`);
}

function continueAfterEnd() {
  const m = game.match;
  if (isMatchOver(m)) {
    game.winner = matchWinner(m);
    game.phase = 'match-over';
    announce(game.winner === null ? 'The match is tied.' : `${TEAMS[game.winner].name} wins ${m.score[game.winner]} to ${m.score[1 - game.winner]}.`);
    return;
  }
  beginEnd(m);
  startThrow();
}

function releasePlayerShot() {
  const m = game.match;
  const power = Math.max(0.05, Math.min(1, game.meter));
  game.lastPower = power;
  game.lastSpin = game.aim.spin;
  game.activeStone = throwStone(m, 0, game.aim.angle, power, game.aim.spin);
  game.phase = 'slide';
  game.preview = [];
  game.resolveTimer = 0;
  audio.release(power);
  announce(`Ailsa throws, weight ${Math.round(power * 100)} percent.`);
}

function launchAiShot() {
  const m = game.match;
  const shot = chooseShot(m, 1, rng);
  game.banner = `Morven plays a ${shot.label}`;
  game.lastPower = shot.power;
  game.lastSpin = shot.spin;
  game.activeStone = throwStone(m, 1, shot.angle, shot.power, shot.spin);
  game.phase = 'ai-slide';
  game.resolveTimer = 0;
  audio.release(shot.power);
  announce(`Morven plays a ${shot.label}.`);
}

function resolveThrow() {
  const m = game.match;
  audio.setSweep(false);
  game.sweeping = false;
  settleIce(m);
  game.activeStone = null;
  m.throwIndex += 1;
  if (m.throwIndex >= m.throwOrder.length) finishEnd();
  else startThrow();
}

function update(dt) {
  game.time += dt;
  for (const ring of game.rings) ring.age += dt;
  game.rings = game.rings.filter((ring) => ring.age < 0.45);

  if (game.phase === 'ai-think') {
    game.aiTimer -= dt;
    if (game.aiTimer <= 0) launchAiShot();
  } else if (game.phase === 'charge') {
    game.meter += game.meterDir * PHYSICS.meterRate * dt;
    if (game.meter >= 1) {
      game.meter = 1;
      game.meterDir = -1;
    } else if (game.meter <= 0) {
      game.meter = 0;
      game.meterDir = 1;
    }
    game.preview = traceShot(game.match.direction, game.aim.angle, game.meter, game.aim.spin, game.match.stones).points;
  } else if (game.phase === 'slide' || game.phase === 'ai-slide') {
    runSlide(dt);
  }
}

function runSlide(dt) {
  const m = game.match;
  const stone = game.activeStone;
  const dir = m.direction;
  const dtSim = dt * (game.phase === 'ai-slide' ? 1.5 : 1);
  const held = input.state.down || input.state.space;
  game.sweeping = game.phase === 'slide' && !!stone && stone.moving && !stone.out && held && beforeTee(stone, dir);
  if (stone && stone.moving && !stone.out) {
    stone.trailClock -= dtSim;
    if (stone.trailClock <= 0) {
      stone.trailClock = 0.09;
      stone.trail.push({ x: stone.x, y: stone.y });
      if (stone.trail.length > 220) stone.trail.shift();
    }
    if (game.sweeping) {
      stone.sweepClock -= dtSim;
      if (stone.sweepClock <= 0) {
        stone.sweepClock = 0.055;
        stone.swept.push({ x: stone.x, y: stone.y });
        if (stone.swept.length > 260) stone.swept.shift();
      }
    }
  }
  audio.setSweep(game.sweeping);
  const events = advance(m.stones, dtSim, dir, game.sweeping && stone ? stone.id : 0);
  for (const e of events) {
    if (e.type === 'knock') {
      audio.knock(e.strength);
      game.rings.push({ x: e.x, y: e.y, age: 0, strength: e.strength });
    } else if (e.type === 'out') {
      audio.knock(0.25);
    }
  }
  const moving = m.stones.some((s) => s.moving && !s.out);
  if (!moving) {
    if (game.resolveTimer <= 0) game.resolveTimer = 0.45;
    else {
      game.resolveTimer -= dt;
      if (game.resolveTimer <= 0) resolveThrow();
    }
  } else {
    game.resolveTimer = 0;
  }
}

function handleAim(ev) {
  const m = game.match;
  if (ev.curl === 1 || ev.curl === -1) game.aim.spin = ev.curl;
  const rel = releasePoint(m);
  const rs = renderer.screenOf(m, rel.x, rel.y);
  const forwardPx = Math.max(50, (input.state.px - rs.x) * m.direction);
  const lateralPx = input.state.py - rs.y;
  game.aim.angle = Math.max(-PHYSICS.aimLimit, Math.min(PHYSICS.aimLimit, Math.atan2(lateralPx, forwardPx)));
  if (ev.downs > 0 || ev.spaceDowns > 0) {
    game.phase = 'charge';
    game.meter = 0;
    game.meterDir = 1;
    game.chargeSource = ev.downs > 0 && input.state.down ? 'mouse' : 'space';
    audio.unlock();
  }
}

function handleCharge(ev) {
  if (ev.curl === 1 || ev.curl === -1) game.aim.spin = ev.curl;
  const released = (game.chargeSource === 'mouse' && ev.ups > 0) || (game.chargeSource === 'space' && ev.spaceUps > 0);
  if (released) releasePlayerShot();
}

function handlePause() {
  if (game.phase === 'paused') {
    const back = game.pausedFrom || 'aim';
    game.pausedFrom = null;
    game.phase = back;
    if (back === 'charge') {
      const stillHeld = (game.chargeSource === 'mouse' && input.state.down) || (game.chargeSource === 'space' && input.state.space);
      if (!stillHeld) releasePlayerShot();
    }
    announce('Playing.');
  } else if (game.phase === 'aim' || game.phase === 'charge' || game.phase === 'ai-think') {
    game.pausedFrom = game.phase;
    game.phase = 'paused';
    audio.setSweep(false);
    announce('Paused.');
  }
}

function handleConfirm() {
  audio.unlock();
  if (game.phase === 'title') startMatch();
  else if (game.phase === 'end-summary') continueAfterEnd();
  else if (game.phase === 'match-over') startMatch();
  else if (game.phase === 'paused') handlePause();
}

function buildScene() {
  const m = game.match;
  const inPlay = m.throwIndex < m.throwOrder.length ? m.throwOrder[m.throwIndex] : game.turnTeam;
  return {
    match: m,
    stones: m.stones,
    phase: game.phase,
    time: game.time,
    activeStone: game.activeStone,
    activeStoneId: game.activeStone ? game.activeStone.id : 0,
    aim: game.aim,
    meter: game.meter,
    preview: game.preview,
    sweeping: game.sweeping,
    turnTeam: game.phase === 'title' || game.phase === 'end-summary' || game.phase === 'match-over' ? m.hammer : inPlay,
    stonesLeft: [throwsLeft(m, 0), throwsLeft(m, 1)],
    banner: game.banner,
    endResult: game.endResult,
    winner: game.winner,
    rings: game.rings,
    lastPower: game.lastPower,
    lastSpin: game.lastSpin,
  };
}

// requestAnimationFrame only measures wall time: the match itself advances in fixed 1/60 s
// updates, so a slow frame catches up in several steps and the ice never runs in slow motion.
function runGame() {
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dtReal = Math.min((now - last) / 1000, PHYSICS.maxStepSeconds);
    last = now;
    const ev = input.take();
    if (ev.pause > 0) handlePause();
    else if (game.phase === 'title' || game.phase === 'end-summary' || game.phase === 'match-over' || game.phase === 'paused') {
      if (ev.downs > 0 || ev.spaceDowns > 0 || ev.confirm > 0) handleConfirm();
    } else if (game.phase === 'aim') {
      handleAim(ev);
    } else if (game.phase === 'charge') {
      handleCharge(ev);
    }
    accumulator += dtReal;
    while (accumulator >= PHYSICS.frame) {
      update(PHYSICS.frame);
      accumulator -= PHYSICS.frame;
    }
    renderer.draw(buildScene());
  }
  announce('The Roaring Game. Press Enter or click to play.');
  requestAnimationFrame(frame);
}

if (shotName) {
  const scene = stageShot(shotName, { seed });
  let painted = 0;
  function paint() {
    renderer.draw(scene);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
} else {
  runGame();
}
