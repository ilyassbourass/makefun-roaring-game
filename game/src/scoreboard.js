// The club scoreboard and everything around the ice, drawn on the same canvas as the sheet:
// the crest and match line, the end-by-end scoreboard with the hammer marker, the full-sheet
// minimap with both houses, the bottom control deck (turn, captions, weight meter, curl) and
// the overlays for the title, an end summary, the final result and pause.

import { FONT_TITLE, FONT_UI, METER_TICKS, METER_ZONES, PALETTE, SHEET, TEAMS, VIEW } from './config.js';

function text(ctx, value, x, y, size, color, opts = {}) {
  const { align = 'left', weight = '600', font = FONT_UI, baseline = 'alphabetic', alpha = 1 } = opts;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(value, x, y);
  ctx.restore();
}

function panel(ctx, x, y, w, h, fill, stroke, radius = 12, lineWidth = 1.5) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
  ctx.restore();
}

/** A small top-down curling stone icon: granite rim, coloured top, white handle. */
function stoneIcon(ctx, x, y, r, colour) {
  ctx.save();
  ctx.fillStyle = '#4a525c';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5f8fb';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#33414f';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A small hammer mark (the last-stone advantage marker): gold head and handle. */
function hammerIcon(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5);
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.roundRect(-7, -6, 14, 7, 2);
  ctx.fill();
  ctx.fillRect(-1.6, -1, 3.2, 10);
  ctx.restore();
}

function drawCrest(ctx, scene) {
  const { match } = scene;
  stoneIcon(ctx, 56, 52, 19, TEAMS[0].colour);
  text(ctx, 'THE ROARING GAME', 86, 48, 20, PALETTE.gold, { font: FONT_TITLE, weight: '700' });
  text(ctx, 'AILSA CC   v   MORVEN CC', 86, 70, 12, PALETTE.muted, { weight: '600' });

  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(40, 88);
  ctx.lineTo(326, 88);
  ctx.stroke();
  ctx.restore();

  const endNo = Math.min(match.endIndex + 1, match.endsTotal);
  text(ctx, `END ${endNo} OF ${match.endsTotal}`, 40, 124, 26, PALETTE.cream, { weight: '700' });
  hammerIcon(ctx, 52, 148);
  text(ctx, `HAMMER  ${TEAMS[match.hammer].name.toUpperCase()}`, 68, 152, 14, PALETTE.gold, { weight: '700' });
  text(ctx, '8 STONES A SIDE  ·  EXTRA END IF TIED', 40, 174, 10.5, PALETTE.muted, { weight: '600' });
}

function drawScoreboardPanel(ctx, scene) {
  const { match } = scene;
  const x = 348;
  const y = 14;
  const w = 672;
  const h = 170;
  panel(ctx, x, y, w, h, 'rgba(14,24,39,0.94)', 'rgba(44,72,104,0.9)', 14, 1.5);

  const total = Math.max(4, match.endsTotal);
  const visible = Math.min(total, 6);
  const firstEnd = Math.max(1, total - visible + 1);
  const cols = Math.min(visible, total - firstEnd + 1);
  const colW = Math.min(48, 300 / cols);
  const colX0 = 566;

  // column headers
  for (let i = 0; i < cols; i += 1) {
    const endNo = firstEnd + i;
    const cx = colX0 + (i + 0.5) * colW;
    const isCurrent = endNo === match.endIndex + 1 && match.endIndex < match.endsTotal;
    text(ctx, String(endNo), cx, 40, 12, isCurrent ? PALETTE.gold : PALETTE.muted, { align: 'center', weight: '700' });
  }
  text(ctx, 'TOTAL', 902, 40, 11, PALETTE.muted, { align: 'center', weight: '700' });

  const rows = [76, 136];
  for (const team of TEAMS) {
    const cy = rows[team.id];
    panel(ctx, x + 10, cy - 24, w - 20, 48, 'rgba(255,255,255,0.035)', null, 10, 0);
    ctx.save();
    ctx.fillStyle = team.colour;
    ctx.beginPath();
    ctx.roundRect(362, cy - 15, 8, 30, 4);
    ctx.fill();
    ctx.restore();
    text(ctx, team.name.toUpperCase(), 382, cy + 8, 22, PALETTE.cream, { weight: '700' });
    if (match.hammer === team.id) {
      panel(ctx, 486, cy - 10, 70, 20, 'rgba(232,193,90,0.16)', 'rgba(232,193,90,0.75)', 10, 1);
      hammerIcon(ctx, 498, cy + 1);
      text(ctx, 'HAMMER', 509, cy + 4, 9.5, PALETTE.gold, { weight: '700' });
    }
    for (let i = 0; i < cols; i += 1) {
      const endNo = firstEnd + i;
      const cx = colX0 + (i + 0.5) * colW;
      const isCurrent = endNo === match.endIndex + 1 && match.endIndex < match.endsTotal;
      panel(ctx, cx - colW / 2 + 4, cy - 16, colW - 8, 32,
        isCurrent ? 'rgba(232,193,90,0.12)' : 'rgba(255,255,255,0.05)',
        isCurrent ? 'rgba(232,193,90,0.7)' : null, 7, 1);
      const scored = match.endScores.find((e) => e.end === endNo && e.team === team.id);
      if (scored) text(ctx, String(scored.points), cx, cy + 7, 20, team.light, { align: 'center', weight: '700' });
      else if (match.endScores.some((e) => e.end === endNo)) text(ctx, '·', cx, cy + 7, 18, PALETTE.muted, { align: 'center', weight: '600' });
    }
    text(ctx, String(match.score[team.id]), 902, cy + 11, 32, team.light, { align: 'center', weight: '700' });
  }
}

function drawMinimap(ctx, scene) {
  const { match, stones } = scene;
  const x = 1028;
  const y = 14;
  const w = 232;
  const h = 170;
  panel(ctx, x, y, w, h, 'rgba(14,24,39,0.94)', 'rgba(44,72,104,0.9)', 14, 1.5);
  text(ctx, 'THE SHEET  ·  44 m', x + 14, 38, 11, PALETTE.muted, { weight: '700' });

  const mx = x + 14;
  const my = 52;
  const mw = 204;
  const mh = 62;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(mx, my, mw, mh, 5);
  ctx.fillStyle = '#d9effa';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const mapX = (wx) => mx + (wx / SHEET.length) * mw;
  const mapY = (wy) => my + ((wy + SHEET.halfWidth) / (2 * SHEET.halfWidth)) * mh;
  // centre line, hog lines, houses
  ctx.strokeStyle = 'rgba(42,63,92,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(mx, mapY(0));
  ctx.lineTo(mx + mw, mapY(0));
  ctx.stroke();
  ctx.strokeStyle = '#c14b3a';
  for (const hog of [SHEET.hogX, SHEET.length - SHEET.hogX]) {
    ctx.beginPath();
    ctx.moveTo(mapX(hog), my);
    ctx.lineTo(mapX(hog), my + mh);
    ctx.stroke();
  }
  for (const tee of [SHEET.teeX, SHEET.length - SHEET.teeX]) {
    ctx.beginPath();
    ctx.ellipse(mapX(tee), mapY(0), (SHEET.houseR / SHEET.length) * mw, (SHEET.houseR / (2 * SHEET.halfWidth)) * mh, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(46,99,170,0.55)';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(mapX(tee), mapY(0), (SHEET.fourR / SHEET.length) * mw, (SHEET.fourR / (2 * SHEET.halfWidth)) * mh, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(200,57,47,0.6)';
    ctx.fill();
  }
  for (const s of stones) {
    if (s.out) continue;
    const px = mapX(s.x);
    const py = mapY(s.y);
    ctx.beginPath();
    ctx.arc(px, py, 2.7, 0, Math.PI * 2);
    ctx.fillStyle = TEAMS[s.team].colour;
    ctx.fill();
    if (s.id === scene.activeStoneId) {
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.strokeStyle = '#111d2e';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }
  ctx.restore();

  text(ctx, 'HOG-TO-HOG 22 m  ·  HOUSE 3.7 m', x + 14, 134, 10, PALETTE.muted, { weight: '600' });
  const left = scene.stonesLeft || [0, 0];
  text(ctx, `STONES LEFT   AILSA ${left[0]}  ·  MORVEN ${left[1]}`, x + 14, 158, 11, PALETTE.cream, { weight: '700' });
  text(ctx, match.hammer === 0 ? 'THE HAMMER LIES WITH AILSA' : 'THE HAMMER LIES WITH MORVEN', x + 14, 174, 9.5, PALETTE.gold, { weight: '600' });
}

// The two coach lines shown in the control deck for each phase of a throw.
const HINTS = {
  aim: ['Move the mouse to aim  ·  A / D or right-click flips the curl', 'Click or press SPACE to start the weight meter'],
  charge: ['Release the button (or SPACE) when the meter shows your weight', 'The dots preview the curl  ·  you can still sweep the stone after'],
  slide: ['Hold SPACE or the mouse button to SWEEP', 'Sweeping carries the stone further and bends its line less'],
  'ai-think': ['Morven is reading the ice…', 'Watch the line it picks'],
  'ai-slide': ['Morven has thrown', 'Get ready for your next stone'],
  title: ['Press ENTER or click to play', 'Four ends, eight stones each, hammer decides the last stone'],
  'end-summary': ['Press ENTER or click to continue', 'The side that scores gives the hammer away'],
  'match-over': ['Press ENTER or click for a rematch', 'Rink rules: nearest stone to the button counts'],
  paused: ['Press P or ENTER to resume', 'The ice will wait'],
};

function drawDeck(ctx, scene) {
  const { match, phase } = scene;
  const x = 20;
  const y = 548;
  const w = VIEW.width - 40;
  const h = 164;
  panel(ctx, x, y, w, h, 'rgba(13,23,38,0.95)', 'rgba(44,72,104,0.9)', 14, 1.5);

  // ---- left: whose throw, which stone, and the two hint lines ----
  const teamIdx = scene.turnTeam;
  const team = TEAMS[teamIdx];
  let title = `${team.name.toUpperCase()} TO THROW`;
  if (phase === 'slide') title = `${team.name.toUpperCase()}'S STONE IS RUNNING`;
  if (phase === 'title') title = 'CLUB FINAL  ·  FOUR ENDS';
  else if (phase === 'end-summary') title = 'END COMPLETE';
  else if (phase === 'match-over') title = 'MATCH COMPLETE';
  else if (phase === 'paused') title = 'PAUSED';
  else if (phase === 'ai-think' || phase === 'ai-slide') title = 'MORVEN TO THROW';
  text(ctx, title, 44, 584, 21, phase === 'title' ? PALETTE.gold : team.light, { weight: '700' });

  const stoneNo = Math.min(match.stonesPerTeam, Math.floor(match.throwIndex / 2) + 1);
  let sub = `Stone ${stoneNo} of ${match.stonesPerTeam}`;
  if (phase === 'title') sub = 'Ailsa CC (you) v Morven CC';
  else if (phase === 'match-over') sub = 'Full time at the club rink';
  else if (phase === 'end-summary') sub = 'End complete';
  text(ctx, sub, 44, 608, 13, PALETTE.muted, { weight: '600' });

  const hintKey = phase === 'ai-think' || phase === 'ai-slide' ? 'aim' : phase;
  const hints = HINTS[hintKey] || HINTS.aim;
  let lineA = hints[0];
  let lineB = hints[1];
  if (phase === 'slide' && scene.banner) lineA = scene.banner;
  text(ctx, lineA, 44, 642, 13.5, PALETTE.cream, { weight: '600' });
  text(ctx, lineB, 44, 664, 13, PALETTE.muted, { weight: '500' });

  // ---- middle: the weight meter (or the sweeping banner while the stone runs) ----
  const mx = 470;
  const mw = 420;
  const my = 596;
  const mh = 34;
  if (phase === 'slide' || phase === 'ai-slide') {
    const on = phase === 'slide' && scene.sweeping;
    const label = phase === 'ai-slide' ? 'MORVEN‘S STONE IS RUNNING' : on ? 'SWEEP!  SWEEP!  SWEEP!' : 'HOLD SPACE OR CLICK TO SWEEP';
    const pulse = 0.75 + 0.25 * Math.sin(scene.time * 9);
    text(ctx, label, mx + mw / 2, 606, 24, on ? PALETTE.gold : PALETTE.muted, { align: 'center', weight: '700', alpha: on ? pulse : 0.9 });
    text(ctx, `WEIGHT SET  ${Math.round((scene.lastPower || 0) * 100)}%   ·   CURL ${scene.lastSpin === -1 ? 'LEFT' : 'RIGHT'}`, mx, 642, 12, PALETTE.muted, { align: 'center', weight: '600' });
  } else if (phase === 'aim' || phase === 'charge') {
    text(ctx, 'WEIGHT METER', mx, 572, 11, PALETTE.muted, { weight: '700' });
    const pct = Math.round((scene.meter || 0) * 100);
    const zone = METER_ZONES.find((z) => (scene.meter || 0) >= z.from && (scene.meter || 0) < z.to) || METER_ZONES[METER_ZONES.length - 1];
    text(ctx, `WEIGHT ${pct}%  ·  ${zone.label}`, mx + mw, 572, 12, PALETTE.cream, { align: 'right', weight: '700' });
    for (const z of METER_ZONES) {
      const zx = mx + z.from * mw;
      const zw = (z.to - z.from) * mw;
      ctx.save();
      ctx.fillStyle = z.colour;
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.roundRect(zx + 1, my, Math.max(1, zw - 2), mh, 4);
      ctx.fill();
      ctx.restore();
      if (zw > 44) text(ctx, z.label, zx + zw / 2, my + 22, 9.5, 'rgba(255,255,255,0.92)', { align: 'center', weight: '700' });
    }
    // tee and back ticks
    for (const [key, label] of [['tee', 'TEE'], ['back', 'BACK']]) {
      const tx = mx + METER_TICKS[key] * mw;
      ctx.save();
      ctx.strokeStyle = PALETTE.cream;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tx, my - 5);
      ctx.lineTo(tx, my + mh + 5);
      ctx.stroke();
      ctx.restore();
      text(ctx, label, tx, my + mh + 19, 9.5, PALETTE.cream, { align: 'center', weight: '700' });
    }
    if (scene.meter > 0 || phase === 'charge') {
      const gx = mx + Math.min(1, Math.max(0, scene.meter || 0)) * mw;
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(gx, my - 14);
      ctx.lineTo(gx - 7, my - 24);
      ctx.lineTo(gx + 7, my - 24);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(gx, my - 2);
      ctx.lineTo(gx, my + mh + 2);
      ctx.stroke();
      ctx.restore();
    }
    text(ctx, 'DRAW TO THE BUTTON ≈ 44%  ·  THROUGH THE HOUSE 47–52%  ·  TAKE-OUT ABOVE 53%', mx, 688 - 4, 10, PALETTE.muted, { weight: '600' });
  } else {
    // the quiet phases: a line about the match instead of the meter
    let big = 'NEAREST STONE TO THE BUTTON COUNTS';
    let small = 'FOUR ENDS  ·  EIGHT STONES A SIDE  ·  HAMMER THROWS LAST';
    if (phase === 'title') {
      big = 'AILSA CC   v   MORVEN CC';
      small = 'A club final over four ends on the roaring game';
    } else if (phase === 'end-summary') {
      big = 'END COMPLETE';
      small = 'The side that scores gives the hammer away';
    } else if (phase === 'match-over') {
      big = `FINAL   ·   AILSA ${match.score[0]} — ${match.score[1]} MORVEN`;
      small = 'Press ENTER or click for a rematch';
    } else if (phase === 'paused') {
      big = 'PAUSED';
      small = 'Press P or ENTER to resume';
    }
    text(ctx, big, mx + mw / 2, 612, 21, PALETTE.cream, { align: 'center', weight: '700' });
    text(ctx, small, mx + mw / 2, 642, 12.5, PALETTE.muted, { align: 'center', weight: '600' });
  }

  // ---- right: curl selector and hammer line ----
  text(ctx, 'CURL', 926, 572, 11, PALETTE.muted, { weight: '700' });
  const spin = scene.aim ? scene.aim.spin : 1;
  const chips = [
    { label: '↺  LEFT  (A)', value: -1, cx: 926 },
    { label: 'RIGHT  (D)  ↻', value: 1, cx: 1088 },
  ];
  for (const chip of chips) {
    const active = spin === chip.value && (phase === 'aim' || phase === 'charge');
    panel(ctx, chip.cx, 582, 152, 30,
      active ? 'rgba(232,193,90,0.22)' : 'rgba(255,255,255,0.05)',
      active ? PALETTE.gold : 'rgba(255,255,255,0.14)', 8, active ? 1.8 : 1);
    text(ctx, chip.label, chip.cx + 76, 602, 12, active ? PALETTE.gold : PALETTE.muted, { align: 'center', weight: '700' });
  }
  text(ctx, `HAMMER  ·  ${TEAMS[match.hammer].name.toUpperCase()}`, 926, 644, 12, PALETTE.gold, { weight: '700' });
  text(ctx, 'SCORES  ·  AILSA ' + match.score[0] + '  —  ' + match.score[1] + '  MORVEN', 926, 666, 12, PALETTE.cream, { weight: '700' });
}

function paintOverlay(ctx, scene) {
  const { phase, match } = scene;
  if (phase !== 'title' && phase !== 'end-summary' && phase !== 'match-over' && phase !== 'paused') return;
  ctx.save();
  const prompt = 0.78 + 0.22 * Math.sin(scene.time * 4);

  // The final result sits in a card on the left of the ice, so the house and the stones stay in view.
  if (phase === 'match-over') {
    const w = 430;
    const h = 316;
    const x = 40;
    const y = 212;
    const ccx = x + w / 2;
    panel(ctx, x, y, w, h, 'rgba(13,23,38,0.97)', PALETTE.gold, 18, 2);
    const winner = scene.winner;
    const title = winner === null ? 'MATCH TIED' : `${TEAMS[winner].name.toUpperCase()} WINS`;
    text(ctx, 'CLUB FINAL  ·  FULL TIME', ccx, y + 44, 12.5, PALETTE.muted, { align: 'center', weight: '700' });
    text(ctx, title, ccx, y + 100, 42, PALETTE.gold, { align: 'center', font: FONT_TITLE, weight: '700' });
    text(ctx, `${match.score[0]}  —  ${match.score[1]}`, ccx, y + 172, 46, PALETTE.cream, { align: 'center', weight: '700' });
    text(ctx, 'AILSA', x + 68, y + 204, 13, TEAMS[0].light, { align: 'center', weight: '700' });
    text(ctx, 'MORVEN', x + w - 68, y + 204, 13, TEAMS[1].light, { align: 'center', weight: '700' });
    text(ctx, `after ${match.endIndex} ends of curling`, ccx, y + 204, 13, PALETTE.muted, { align: 'center', weight: '600' });
    const scored = match.endScores.map((e) => (e.team === -1 ? `${e.end}:–` : `${e.end}:${TEAMS[e.team].name[0]}${e.points}`)).join('   ');
    text(ctx, scored, ccx, y + 234, 12.5, PALETTE.muted, { align: 'center', weight: '600' });
    text(ctx, 'Press ENTER or click for a rematch', ccx, y + h - 28, 14.5, PALETTE.gold, { align: 'center', weight: '700', alpha: prompt });
    ctx.restore();
    return;
  }

  ctx.fillStyle = 'rgba(5,10,17,0.62)';
  ctx.fillRect(0, 196, VIEW.width, 352);

  let h = 264;
  if (phase === 'title') h = 320;
  else if (phase === 'paused') h = 190;
  const w = 740;
  const x = (VIEW.width - w) / 2;
  const y = 196 + (352 - h) / 2;
  panel(ctx, x, y, w, h, 'rgba(13,23,38,0.97)', PALETTE.gold, 18, 2);

  const cx = VIEW.width / 2;
  if (phase === 'title') {
    text(ctx, 'THE ROARING GAME', cx, y + 78, 54, PALETTE.gold, { align: 'center', font: FONT_TITLE, weight: '700' });
    text(ctx, 'A top-down curling duel  ·  Ailsa CC (you) v Morven CC', cx, y + 110, 16, PALETTE.cream, { align: 'center', weight: '600' });
    const lines = [
      'Four ends  ·  eight stones a side  ·  the side that scores gives up the hammer',
      '',
      'AIM        move the mouse  ·  A / D or right-click flips the curl',
      'WEIGHT    click or SPACE starts the meter  ·  release to throw',
      'SWEEP     hold SPACE or the mouse button while your stone runs',
      '',
      'Nearest stone to the button counts.  Be closest, score them all.',
    ];
    lines.forEach((line, i) => text(ctx, line, cx, y + 152 + i * 24, 14.5, i === 0 ? PALETTE.muted : PALETTE.cream, { align: 'center', weight: '600' }));
    text(ctx, 'Press ENTER or click to throw the first stone', cx, y + h - 24, 17, PALETTE.gold, { align: 'center', weight: '700', alpha: prompt });
  } else if (phase === 'end-summary') {
    const res = scene.endResult || { team: -1, points: 0, endNo: match.endIndex };
    text(ctx, `END ${res.endNo} COMPLETE`, cx, y + 66, 42, PALETTE.gold, { align: 'center', font: FONT_TITLE, weight: '700' });
    const lines = [];
    if (res.points > 0) lines.push(`${TEAMS[res.team].name.toUpperCase()} SCORES ${res.points}  —  the house counted ${res.points === 1 ? 'one stone' : res.points + ' stones'} to ${TEAMS[res.team].name}`);
    else lines.push('BLANK END  —  no stone counted, so the hammer stays where it was');
    lines.push(`AILSA  ${match.score[0]}   —   ${match.score[1]}  MORVEN`);
    if (match.endIndex >= match.endsTotal) lines.push(match.score[0] === match.score[1] ? 'All square — an extra end decides it' : 'That is the match — press ENTER for the result');
    else lines.push(`${TEAMS[match.hammer].name} takes the hammer into End ${match.endIndex + 1}`);
    lines.forEach((line, i) => text(ctx, line, cx, y + 116 + i * 30, 17, i === 1 ? PALETTE.cream : PALETTE.muted, { align: 'center', weight: i === 1 ? '700' : '600' }));
    text(ctx, 'Press ENTER or click to continue', cx, y + h - 24, 16, PALETTE.gold, { align: 'center', weight: '700', alpha: prompt });
  } else {
    text(ctx, 'PAUSED', cx, y + 80, 46, PALETTE.gold, { align: 'center', font: FONT_TITLE, weight: '700' });
    text(ctx, 'The ice will wait for you.', cx, y + 120, 17, PALETTE.muted, { align: 'center', weight: '600' });
    text(ctx, 'Press P or ENTER to resume', cx, y + h - 24, 16, PALETTE.gold, { align: 'center', weight: '700', alpha: prompt });
  }
  ctx.restore();
}

export function drawScoreboard(ctx, scene) {
  drawCrest(ctx, scene);
  drawScoreboardPanel(ctx, scene);
  drawMinimap(ctx, scene);
}

export function drawControlDeck(ctx, scene) {
  drawDeck(ctx, scene);
}

export function drawOverlay(ctx, scene) {
  paintOverlay(ctx, scene);
}
