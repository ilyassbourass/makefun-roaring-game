// Drawing the curling sheet from above: the arena, the ice and its markings, the house, the
// stones with their team colours and spinning handles, the curl trails and the frosted swath a
// broom leaves behind, the aiming line and curl preview, the sweepers and the knock flashes.
// The camera is locked to the scoring end of the sheet, mirrored on odd ends, and the 1280x720
// logical view is scaled to fit the window.

import { FONT_UI, PALETTE, PHYSICS, SHEET, TEAMS, VIEW } from './config.js';
import { createRandom } from './random.js';
import { drawControlDeck, drawOverlay, drawScoreboard } from './scoreboard.js';

// The scoring end fills the middle of the canvas: 68 px per metre puts the 3.66 m house at a
// little over 120 px radius, with room for the release point at the left and the back line right.
const SCALE = 68; // pixels per metre in the main view
const ICE_CENTER_Y = 366;
const ICE_TOP = ICE_CENTER_Y - SHEET.halfWidth * SCALE;
const ICE_BOTTOM = ICE_CENTER_Y + SHEET.halfWidth * SCALE;

// Pebble speckles in the ice, fixed once so the surface does not shimmer between frames.
const SPECKLES = (() => {
  const rng = createRandom(20270101);
  const dots = [];
  for (let i = 0; i < 340; i += 1) {
    dots.push({ x: rng() * VIEW.width, y: rng() * (ICE_BOTTOM - ICE_TOP), r: 0.6 + rng() * 1.5, a: 0.05 + rng() * 0.09 });
  }
  return dots;
})();

function chip(ctx, label, cx, cy, width, colour) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx - width / 2, cy - 13, width, 26, 13);
  ctx.fillStyle = 'rgba(13,23,38,0.88)';
  ctx.fill();
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.font = `700 13px ${FONT_UI}`;
  ctx.fillStyle = colour;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, cy + 1);
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, offX: 0, offY: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    view.offX = (canvas.width - VIEW.width * view.scale) / 2;
    view.offY = (canvas.height - VIEW.height * view.scale) / 2;
  }

  function clientToLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const s = Math.min(rect.width / VIEW.width, rect.height / VIEW.height) || 1;
    const ox = (rect.width - VIEW.width * s) / 2;
    const oy = (rect.height - VIEW.height * s) / 2;
    return { x: (clientX - rect.left - ox) / s, y: (clientY - rect.top - oy) / s };
  }

  // The camera frames the scoring house of the end being played; odd ends run right to left.
  function camera(match) {
    return match.direction === 1
      ? { dir: 1, left: SHEET.teeX - 640 / SCALE }
      : { dir: -1, right: SHEET.length - SHEET.teeX + 640 / SCALE };
  }
  const sx = (cam, wx) => (cam.dir === 1 ? (wx - cam.left) * SCALE : (cam.right - wx) * SCALE);
  const sy = (wy) => ICE_CENTER_Y + wy * SCALE;

  /** Where a point on the ice lands on the 1280x720 logical canvas (used by the aim code). */
  function screenOf(match, wx, wy) {
    const cam = camera(match);
    return { x: sx(cam, wx), y: sy(wy) };
  }

  function drawArena() {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    grad.addColorStop(0, '#0a1421');
    grad.addColorStop(0.5, '#0e1c2e');
    grad.addColorStop(1, '#070f19');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // warm spotlight pools on the arena walls left and right of the ice
    for (const cx of [80, VIEW.width - 80]) {
      const glow = ctx.createRadialGradient(cx, ICE_CENTER_Y, 10, cx, ICE_CENTER_Y, 240);
      glow.addColorStop(0, 'rgba(72,110,150,0.20)');
      glow.addColorStop(1, 'rgba(72,110,150,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - 240, ICE_TOP - 40, 480, ICE_BOTTOM - ICE_TOP + 80);
    }
  }

  function drawSheet(cam) {
    // rink boards: dark wood rails with a brass pin line
    ctx.fillStyle = PALETTE.wood;
    ctx.fillRect(0, ICE_TOP - 16, VIEW.width, 16);
    ctx.fillRect(0, ICE_BOTTOM, VIEW.width, 16);
    ctx.fillStyle = PALETTE.woodLight;
    ctx.fillRect(0, ICE_TOP - 16, VIEW.width, 4);
    ctx.fillRect(0, ICE_BOTTOM + 12, VIEW.width, 4);
    ctx.fillStyle = 'rgba(232,193,90,0.55)';
    ctx.fillRect(0, ICE_TOP - 8.5, VIEW.width, 1.5);
    ctx.fillRect(0, ICE_BOTTOM + 7, VIEW.width, 1.5);

    // ice
    const ice = ctx.createLinearGradient(0, ICE_TOP, 0, ICE_BOTTOM);
    ice.addColorStop(0, PALETTE.iceShade);
    ice.addColorStop(0.35, PALETTE.iceLight);
    ice.addColorStop(0.7, PALETTE.iceMid);
    ice.addColorStop(1, PALETTE.iceShade);
    ctx.fillStyle = ice;
    ctx.fillRect(0, ICE_TOP, VIEW.width, ICE_BOTTOM - ICE_TOP);

    // pebble
    ctx.save();
    ctx.fillStyle = '#ffffff';
    for (const p of SPECKLES) {
      ctx.globalAlpha = p.a;
      ctx.beginPath();
      ctx.arc(p.x, ICE_TOP + p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // soft sheen bands across the ice
    ctx.save();
    for (let i = 0; i < 3; i += 1) {
      const gx = 140 + i * 430;
      const sheen = ctx.createLinearGradient(gx, 0, gx + 180, 0);
      sheen.addColorStop(0, 'rgba(255,255,255,0)');
      sheen.addColorStop(0.5, 'rgba(255,255,255,0.09)');
      sheen.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(gx, ICE_TOP, 180, ICE_BOTTOM - ICE_TOP);
    }
    ctx.restore();

    // centre line
    ctx.strokeStyle = 'rgba(42,63,92,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, sy(0));
    ctx.lineTo(VIEW.width, sy(0));
    ctx.stroke();

    // hog line (red, bold), back line, tee line
    const hogW = cam.dir === 1 ? SHEET.hogX : SHEET.length - SHEET.hogX;
    const teeW = cam.dir === 1 ? SHEET.teeX : SHEET.length - SHEET.teeX;
    const backW = cam.dir === 1 ? SHEET.backX : SHEET.length - SHEET.backX;
    ctx.strokeStyle = PALETTE.lineRed;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(sx(cam, hogW), ICE_TOP + 2);
    ctx.lineTo(sx(cam, hogW), ICE_BOTTOM - 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(193,75,58,0.8)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sx(cam, backW), ICE_TOP + 2);
    ctx.lineTo(sx(cam, backW), ICE_BOTTOM - 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(46,99,170,0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sx(cam, teeW), ICE_TOP + 2);
    ctx.lineTo(sx(cam, teeW), ICE_BOTTOM - 2);
    ctx.stroke();

    // the house: 12-foot blue, 8-foot white, 4-foot red, white button
    const cx = sx(cam, teeW);
    const cy = sy(0);
    const rings = [
      [SHEET.houseR, PALETTE.ringBlue],
      [SHEET.eightR, PALETTE.ringWhite],
      [SHEET.fourR, PALETTE.ringRed],
      [SHEET.buttonR, PALETTE.ringWhite],
    ];
    for (const [r, colour] of rings) {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(cx, cy, r * SCALE, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, SHEET.houseR * SCALE, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(20,40,70,0.28)';
    ctx.lineWidth = 1;
    for (const r of [SHEET.eightR, SHEET.fourR]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * SCALE, 0, Math.PI * 2);
      ctx.stroke();
    }
    const sheen = ctx.createRadialGradient(cx - 34, cy - 44, 8, cx, cy, SHEET.houseR * SCALE);
    sheen.addColorStop(0, 'rgba(255,255,255,0.20)');
    sheen.addColorStop(0.55, 'rgba(255,255,255,0.03)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.08)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.arc(cx, cy, SHEET.houseR * SCALE, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(42,63,92,0.5)';
    ctx.beginPath();
    ctx.arc(cx, cy, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawTrails(cam, scene) {
    for (const s of scene.stones) {
      if (s.out) continue;
      // the frosted swath left by a sweeping broom
      if (s.swept && s.swept.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        s.swept.forEach((p, i) => {
          const x = sx(cam, p.x);
          const y = sy(p.y);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = 'rgba(255,255,255,0.36)';
        ctx.lineWidth = 0.36 * SCALE;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.30)';
        ctx.lineWidth = 0.16 * SCALE;
        ctx.stroke();
        // frost speckles scattered along the swath
        for (let i = 0; i < s.swept.length; i += 2) {
          const p = s.swept[i];
          const phase = i * 1.7 + s.id * 0.9;
          for (let k = 0; k < 3; k += 1) {
            const off = Math.sin(phase + k * 2.3) * 0.19;
            const fx = sx(cam, p.x + Math.cos(phase + k * 1.1) * 0.09);
            const fy = sy(p.y + off);
            ctx.globalAlpha = 0.5 + 0.3 * Math.sin(phase + k * 1.3);
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(fx, fy, 1.1 + (k % 2) * 0.7, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
      // the coloured path the stone has traced on the ice
      if (s.trail && s.trail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = TEAMS[s.team].colour;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        s.trail.forEach((p, i) => {
          const x = sx(cam, p.x);
          const y = sy(p.y);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  function drawStone(cam, s, scene) {
    const x = sx(cam, s.x);
    const y = sy(s.y);
    const r = SHEET.stoneR * SCALE;
    const team = TEAMS[s.team];
    ctx.save();
    ctx.fillStyle = 'rgba(18,38,58,0.30)';
    ctx.beginPath();
    ctx.ellipse(x + 2.4, y + 3.4, r * 1.03, r * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
    const granite = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.05);
    granite.addColorStop(0, '#b3bcc6');
    granite.addColorStop(0.55, '#6a727c');
    granite.addColorStop(1, '#3b424b');
    ctx.fillStyle = granite;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.colour;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.light;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.7, -2.5, -0.5);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // the handle: a white bar and cap that turns with the stone
    const hx = Math.cos(s.rot) * r * 0.46;
    const hy = Math.sin(s.rot) * r * 0.46;
    ctx.strokeStyle = '#f5f8fb';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - hx, y - hy);
    ctx.lineTo(x + hx, y + hy);
    ctx.stroke();
    ctx.fillStyle = '#f5f8fb';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.dark;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
    if (s.id === scene.activeStoneId) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y, r + 2.6, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawStones(cam, scene) {
    const still = [];
    const moving = [];
    for (const s of scene.stones) {
      if (s.out) continue;
      if (s.moving) moving.push(s);
      else still.push(s);
    }
    for (const s of still) drawStone(cam, s, scene);
    for (const s of moving) drawStone(cam, s, scene);
  }

  function drawAim(cam, scene) {
    const { match, phase, aim } = scene;
    if (!aim || (phase !== 'aim' && phase !== 'charge')) return;
    const dir = match.direction;
    const relX = dir === 1 ? SHEET.releaseX : SHEET.length - SHEET.releaseX;
    const teeX = dir === 1 ? SHEET.teeX : SHEET.length - SHEET.teeX;
    const forward = Math.abs(teeX - relX);
    const rx = sx(cam, relX);
    const ry = sy(0);
    const tx = sx(cam, teeX);
    const ty = sy(Math.tan(aim.angle) * forward);
    const dx = tx - rx;
    const dy = ty - ry;
    const len = Math.hypot(dx, dy) || 1;
    const ex = tx + (dx / len) * 1.15 * SCALE;
    const ey = ty + (dy / len) * 1.15 * SCALE;

    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = 'rgba(232,193,90,0.95)';
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);

    // target reticle on the tee line
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(tx, ty, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(tx - 19, ty);
    ctx.lineTo(tx - 7, ty);
    ctx.moveTo(tx + 7, ty);
    ctx.lineTo(tx + 19, ty);
    ctx.moveTo(tx, ty - 19);
    ctx.lineTo(tx, ty - 7);
    ctx.moveTo(tx, ty + 7);
    ctx.lineTo(tx, ty + 19);
    ctx.stroke();

    // curl arrow: which way the handle will bend the stone (right of travel flips on mirrored ends)
    const sgn = aim.spin * match.direction;
    ctx.beginPath();
    ctx.moveTo(tx - 22, ty - sgn * 8);
    ctx.quadraticCurveTo(tx + 2, ty - sgn * 4, tx + 22, ty + sgn * 18);
    ctx.stroke();
    const ang = Math.atan2(sgn * 24, 40);
    const hx = tx + 22;
    const hy = ty + sgn * 18;
    ctx.beginPath();
    ctx.moveTo(hx + 7 * Math.cos(ang - 2.5), hy + 7 * Math.sin(ang - 2.5));
    ctx.lineTo(hx, hy);
    ctx.lineTo(hx + 8 * Math.cos(ang + 2.5), hy + 8 * Math.sin(ang + 2.5));
    ctx.stroke();

    // the curl preview: dotted predicted path while the weight meter is being set
    if (phase === 'charge' && scene.preview && scene.preview.length > 1) {
      for (let i = 1; i < scene.preview.length; i += 2) {
        const p = scene.preview[i];
        ctx.fillStyle = 'rgba(255,236,168,0.95)';
        ctx.beginPath();
        ctx.arc(sx(cam, p.x), sy(p.y), i % 4 === 1 ? 3.4 : 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      const end = scene.preview[scene.preview.length - 1];
      ctx.strokeStyle = 'rgba(246,227,156,0.9)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(sx(cam, end.x), sy(end.y), 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBroom(px, py, side, phase) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(side * (0.5 + 0.24 * Math.sin(phase)));
    ctx.strokeStyle = '#d9b382';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(24, -20);
    ctx.stroke();
    ctx.fillStyle = '#c98f4a';
    ctx.beginPath();
    ctx.roundRect(-13, 2, 26, 8, 3);
    ctx.fill();
    ctx.strokeStyle = '#f3e7cf';
    ctx.lineWidth = 1.6;
    for (let i = -10; i <= 10; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i, 7);
      ctx.lineTo(i, 15);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSweeper(cam, scene) {
    if (!scene.sweeping || !scene.activeStone || scene.phase !== 'slide') return;
    const s = scene.activeStone;
    const dir = scene.match.direction;
    const fx = sx(cam, s.x + dir * 0.52);
    const fy = sy(s.y);
    const phase = scene.time * 24;
    for (const side of [-1, 1]) {
      const wobble = Math.sin(phase + (side > 0 ? 0 : Math.PI)) * 0.2 * SCALE;
      drawBroom(fx + Math.cos(phase * 0.5 + side) * 3, fy + side * 0.26 * SCALE + wobble, side, phase);
    }
    ctx.save();
    for (let k = 0; k < 5; k += 1) {
      const a = phase * 1.3 + k * 1.9;
      ctx.globalAlpha = 0.25 + 0.25 * Math.abs(Math.sin(a));
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(fx + Math.sin(a) * 15, fy + Math.cos(a * 1.4) * 15, 1.7 + (k % 2), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    chip(ctx, 'SWEEP!', sx(cam, s.x), fy - 66, 86, PALETTE.gold);
  }

  function drawRings(cam, scene) {
    for (const r of scene.rings || []) {
      const t = r.age / 0.45;
      if (t >= 1) continue;
      ctx.save();
      ctx.strokeStyle = `rgba(255,255,255,${(1 - t) * 0.8})`;
      ctx.lineWidth = 2.6 * (1 - t) + 0.6;
      ctx.beginPath();
      ctx.arc(sx(cam, r.x), sy(r.y), 8 + 34 * t * (0.6 + r.strength), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function draw(scene) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.night;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.offX, view.offY);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, VIEW.width, VIEW.height);
    ctx.clip();

    const cam = camera(scene.match);
    drawArena();
    drawSheet(cam);
    drawTrails(cam, scene);
    drawStones(cam, scene);
    drawAim(cam, scene);
    drawSweeper(cam, scene);
    drawRings(cam, scene);
    drawScoreboard(ctx, scene);
    drawControlDeck(ctx, scene);
    drawOverlay(ctx, scene);
    ctx.restore();
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, resize, clientToLogical, screenOf };
}
