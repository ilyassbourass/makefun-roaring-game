// Every tuned number, colour and name of The Roaring Game in one place.
// Lengths are metres on a real curling sheet; the camera shows the scoring end from above.

export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  length: 44.0,
  halfWidth: 2.375, // the 4.75 m wide playing surface
  hackX: 1.6,
  releaseX: 26.3, // where the hand lets the stone go, 0.7 m before the hog line
  hogX: 27.0,
  teeX: 33.6, // centre of the house (the tee line crosses the button here)
  backX: 35.6,
  houseR: 1.83, // 12-foot ring
  eightR: 1.22, // 8-foot ring
  fourR: 0.61, // 4-foot ring
  buttonR: 0.15,
  stoneR: 0.145,
};

export const PHYSICS = {
  step: 1 / 120, // simulation sub-step, seconds
  frame: 1 / 60, // fixed logical frame, seconds
  friction: 0.36, // m/s^2 deceleration along the ice
  curl: 0.042, // m/s^2 lateral acceleration (times spin)
  sweepFriction: 0.8, // friction multiplier while a broom sweeps
  sweepCurl: 0.5, // curl multiplier while a broom sweeps
  boardBounce: 0.42, // side board restitution
  stoneRestitution: 0.94, // stone-on-stone restitution
  stopSpeed: 0.03, // m/s: slower than this is at rest
  stopNear: 0.5, // metres a 0% metre stone slides past the release point
  stopFar: 26.0, // metres a 100% metre stone slides before resting
  meterCurve: 1.6, // D(power) = stopNear + (stopFar - stopNear) * power^meterCurve
  meterRate: 0.3, // full-meter units per second while charging
  aimLimit: 0.34, // radians either side of straight down the sheet
  maxStepSeconds: 0.25,
};

export const MATCH = {
  ends: 4,
  stonesPerTeam: 8,
};

export const TEAMS = [
  { id: 0, key: 'red', name: 'Ailsa', club: 'Ailsa Curling Club', colour: '#c8392f', light: '#ff8375', dark: '#7a2019' },
  { id: 1, key: 'blue', name: 'Morven', club: 'Morven Curling Club', colour: '#2f6fd0', light: '#86b7ff', dark: '#173a75' },
];

export const PALETTE = {
  night: '#0a1018',
  panel: '#111d2e',
  panelEdge: '#25405f',
  gold: '#e8c15a',
  cream: '#f4ead2',
  ink: '#0c1420',
  text: '#eef4fb',
  muted: '#9db2c8',
  iceLight: '#e9f6fc',
  iceMid: '#d3ecf7',
  iceShade: '#bfdff0',
  ringBlue: '#2e63aa',
  ringWhite: '#f3f7fa',
  ringRed: '#c8392f',
  lineRed: '#c14b3a',
  lineBlue: '#3b6ea8',
  lineNavy: '#2a3f5c',
  wood: '#5a3a26',
  woodLight: '#7d5436',
  granite: '#5b626c',
  graniteLight: '#9aa3ad',
  frost: '#ffffff',
};

export const FONT_UI = '"Segoe UI", system-ui, -apple-system, sans-serif';
export const FONT_TITLE = 'Georgia, "Times New Roman", serif';

/** The weight meter's labelled bands, in fractions of the meter (0 to 1). */
export const METER_ZONES = [
  { key: 'hog', label: 'HOG', from: 0, to: 0.06, colour: '#3e5875' },
  { key: 'guard', label: 'GUARD', from: 0.06, to: 0.37, colour: '#3b6ea8' },
  { key: 'draw', label: 'DRAW', from: 0.37, to: 0.47, colour: '#2f8f6b' },
  { key: 'through', label: 'THROUGH', from: 0.47, to: 0.53, colour: '#b98a2c' },
  { key: 'takeout', label: 'TAKEOUT', from: 0.53, to: 1.0, colour: '#a53b30' },
];

/** Where the tee line and the back line fall on the meter (fractions), for tick marks. */
export const METER_TICKS = { tee: 0.443, back: 0.516 };

export const BEST_KEY = 'roaring-game.best';
