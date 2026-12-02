// render.js — every pixel the player sees: the grass and its crowd, the asphalt with its kerbs and
// markings, the cars and their tyre smoke, the speed lines, and the HUD, minimap and results panel.

import { VIEW, COLOURS, NAMES, RACE_RULES, GRID } from './config.js';
import { track, at } from './track.js';
import { race, formatTime } from './race.js';
import { world } from './state.js';
import { drawCar } from './car.js';

const W = VIEW.width;
const H = VIEW.height;
const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';
const MONO = '"Consolas", "DejaVu Sans Mono", monospace';

// ---------------------------------------------------------------- static geometry

const edgeR = track.samples.map((s) => ({ x: s.x + s.nx * track.half, y: s.y + s.ny * track.half }));
const edgeL = track.samples.map((s) => ({ x: s.x - s.nx * track.half, y: s.y - s.ny * track.half }));

function trackPolygon(ctx, inset = 0) {
  ctx.beginPath();
  for (let i = 0; i < edgeR.length; i += 1) {
    const p = inset === 0 ? edgeR[i] : { x: track.samples[i].x + track.samples[i].nx * (track.half - inset), y: track.samples[i].y + track.samples[i].ny * (track.half - inset) };
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  for (let i = edgeL.length - 1; i >= 0; i -= 1) {
    const s = track.samples[i];
    const p = inset === 0 ? edgeL[i] : { x: s.x - s.nx * (track.half - inset), y: s.y - s.ny * (track.half - inset) };
    ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
}

function polyline(ctx, points, close = true) {
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  if (close) ctx.closePath();
}

// A fixed, seedless scatter of infield trees: nothing in the frame moves but the cars.
const TREES = [
  [742, 316, 1.05], [812, 352, 0.85], [884, 410, 1.18], [962, 466, 0.92],
  [1012, 372, 0.78], [706, 452, 0.9], [792, 500, 1.06], [900, 330, 0.7],
  [330, 300, 0.82], [292, 372, 0.72], [1012, 520, 0.9], [640, 470, 0.62],
  [612, 500, 0.7], [1050, 300, 0.66], [232, 500, 0.7], [124, 588, 0.85],
];

const CROWD_COLOURS = ['#e8e2d4', '#8fc4e8', '#e8703a', '#f2c518', '#cf3d33', '#7fd08a', '#b9a2e0'];
const CROWD = [];
for (let i = 0; i < 92; i += 1) {
  const x = 268 + i * 7.6;
  CROWD.push({ x, y: 648 + ((i * 37) % 17), colour: CROWD_COLOURS[(i * 3 + Math.floor(i / 7)) % CROWD_COLOURS.length] });
}

const MINIMAP = { x: 22, y: 590, w: 176, h: 116 };

// ---------------------------------------------------------------- the frame

export function render(ctx) {
  drawGrass(ctx);

  ctx.save();
  ctx.translate(W / 2 + world.camera.shakeX, H / 2 + world.camera.shakeY);
  ctx.scale(world.camera.zoom, world.camera.zoom);
  ctx.translate(-world.camera.x, -world.camera.y);

  drawCrowd(ctx);
  drawTrees(ctx);
  drawTrackSurface(ctx);
  drawKerbs(ctx);
  drawMarkings(ctx);
  drawTyreWalls(ctx);
  drawPosts(ctx);
  drawSkids(ctx);
  drawSmoke(ctx);
  drawSparks(ctx);
  drawCars(ctx);
  drawPaint(ctx);
  ctx.restore();

  drawSpeedLines(ctx);
  drawFlash(ctx);
  drawHud(ctx);
  drawMinimap(ctx);
  drawBanner(ctx);
  if (race.phase === 'countdown' || race.goTimer > 0) drawLights(ctx);
  if (race.phase === 'finished') drawResults(ctx);
}

function drawGrass(ctx) {
  ctx.fillStyle = COLOURS.grass;
  ctx.fillRect(-200, -200, W + 400, H + 400);
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = COLOURS.grassAlt;
  for (let i = -8; i < 22; i += 1) {
    ctx.fillRect(-200, -200 + i * 84, W + 400, 42);
  }
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = COLOURS.grassDeep;
  for (let i = 0; i < 70; i += 1) {
    const x = ((i * 197) % 1180) + 30;
    const y = ((i * 313) % 640) + 40;
    ctx.beginPath();
    ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCrowd(ctx) {
  ctx.strokeStyle = 'rgba(245,245,235,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(250, 632);
  ctx.lineTo(1040, 632);
  ctx.stroke();
  for (const person of CROWD) {
    ctx.fillStyle = person.colour;
    ctx.beginPath();
    ctx.arc(person.x, person.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 12; i += 1) ctx.fillRect(300 + i * 62, 668, 28, 5);
}

function drawTrees(ctx) {
  for (const [x, y, scale] of TREES) {
    ctx.fillStyle = 'rgba(20,50,26,0.25)';
    ctx.beginPath();
    ctx.arc(x + 7, y + 9, 22 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f7f3c';
    ctx.beginPath();
    ctx.arc(x, y, 21 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f9a49';
    ctx.beginPath();
    ctx.arc(x - 5 * scale, y - 5 * scale, 15 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#57b45c';
    ctx.beginPath();
    ctx.arc(x - 8 * scale, y - 9 * scale, 7 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTrackSurface(ctx) {
  // run-off apron, then asphalt
  ctx.save();
  trackPolygon(ctx, -16);
  ctx.fillStyle = '#7c9a6d';
  ctx.fill();
  ctx.restore();

  trackPolygon(ctx);
  ctx.fillStyle = COLOURS.asphalt;
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 60, 44, 0.28)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.save();
  trackPolygon(ctx);
  ctx.clip();
  ctx.globalAlpha = 0.22;
  ctx.strokeStyle = COLOURS.asphaltDark;
  ctx.lineWidth = 26;
  ctx.lineJoin = 'round';
  polyline(ctx, track.samples.map((s) => ({ x: s.x + s.nx * 17, y: s.y + s.ny * 17 })));
  ctx.stroke();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 9;
  polyline(ctx, track.samples.map((s) => ({ x: s.x - s.nx * 12, y: s.y - s.ny * 12 })));
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  polyline(ctx, edgeL);
  ctx.stroke();
  polyline(ctx, edgeR);
  ctx.stroke();
}

function kerbZone(i) {
  return Math.abs(track.samples[i].kappa) > 0.0058;
}

function drawKerbs(ctx) {
  const width = 13;
  for (const side of [1, -1]) {
    for (let i = 0; i < track.count; i += 1) {
      const j = (i + 1) % track.count;
      if (!kerbZone(i) && !kerbZone(j)) continue;
      const a = track.samples[i];
      const b = track.samples[j];
      const stripe = Math.floor((a.distance / 11) % 2) === 0;
      ctx.fillStyle = stripe ? COLOURS.kerbRed : COLOURS.kerbPale;
      ctx.beginPath();
      ctx.moveTo(a.x + a.nx * track.half * side, a.y + a.ny * track.half * side);
      ctx.lineTo(b.x + b.nx * track.half * side, b.y + b.ny * track.half * side);
      ctx.lineTo(b.x + b.nx * (track.half + width) * side, b.y + b.ny * (track.half + width) * side);
      ctx.lineTo(a.x + a.nx * (track.half + width) * side, a.y + a.ny * (track.half + width) * side);
      ctx.closePath();
      ctx.fill();
    }
  }
}

/** Text or a shape painted on the tarmac, following the road. */
function onTrack(ctx, distance, lateral, angleOffset, draw) {
  const p = at(distance);
  ctx.save();
  ctx.translate(p.x + p.nx * lateral, p.y + p.ny * lateral);
  ctx.rotate(p.angle + (angleOffset ?? 0));
  draw(ctx);
  ctx.restore();
}

function drawMarkings(ctx) {
  // start / finish: a chequered band across the road
  const line = at(0);
  ctx.save();
  ctx.translate(line.x, line.y);
  ctx.rotate(line.angle);
  const cols = 12;
  const cell = track.width / cols;
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#f7f7f2' : '#1b2429';
      ctx.fillRect(-14 + row * 9.5, -track.half + col * cell, 9.5, cell + 0.5);
    }
  }
  ctx.restore();

  // FINISH lettering on the approach
  onTrack(ctx, track.length - 74, 0, 0, (c) => {
    c.fillStyle = 'rgba(255,255,255,0.82)';
    c.font = `bold 20px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('FINISH', 0, 0);
  });

  // grid slots
  for (const slot of GRID) {
    onTrack(ctx, slot.distance + 16, slot.lateral, 0, (c) => {
      c.strokeStyle = 'rgba(255,255,255,0.75)';
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(-11, -13);
      c.lineTo(-11, 13);
      c.stroke();
    });
  }

  // braking chevrons: three before the hairpin, two before the first corner
  for (const [distance, count] of [[1128, 3], [290, 2]]) {
    for (let k = 0; k < count; k += 1) {
      onTrack(ctx, distance + k * 26, 0, 0, (c) => {
        c.strokeStyle = k === 0 ? COLOURS.kerbRed : COLOURS.chevron;
        c.lineWidth = 7;
        c.lineCap = 'butt';
        c.beginPath();
        c.moveTo(6, -track.half + 8);
        c.lineTo(-8, 0);
        c.lineTo(6, track.half - 8);
        c.stroke();
      });
    }
  }

  // the corner's name, on the grass below its run-off
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('THE HAIRPIN', 566, 500);
  ctx.restore();
}

function drawTyreWalls(ctx) {
  for (const span of [[1258, 1558], [378, 532]]) {
    for (let d = span[0]; d < span[1]; d += 26) {
      const p = at(d);
      for (const side of [-1, 1]) {
        if (Math.abs(p.kappa) < 0.004) continue;
        const x = p.x + p.nx * side * (track.half + 22);
        const y = p.y + p.ny * side * (track.half + 22);
        ctx.fillStyle = 'rgba(12,26,20,0.22)';
        ctx.beginPath();
        ctx.arc(x + 2, y + 3, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = d % 52 < 26 ? '#e8e4d8' : '#cf3d33';
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(20,30,34,0.35)';
        ctx.beginPath();
        ctx.arc(x, y, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawPosts(ctx) {
  for (let d = 24; d < track.length; d += 58) {
    const p = at(d);
    for (const side of [-1, 1]) {
      const x = p.x + p.nx * side * (track.half + 8);
      const y = p.y + p.ny * side * (track.half + 8);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.angle);
      ctx.fillStyle = '#f4f2e8';
      ctx.fillRect(-2, -1.6, 12, 3.2);
      ctx.fillStyle = '#d94a3a';
      ctx.fillRect(6, -1.6, 4, 3.2);
      ctx.restore();
    }
  }
}

/** The circuit's name, painted on the infield so the shape has a home. */
function drawPaint(ctx) {
  ctx.save();
  ctx.translate(838, 448);
  ctx.rotate(-0.06);
  ctx.globalAlpha = 0.32;
  ctx.fillStyle = '#eaf5e2';
  ctx.font = `bold 46px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('SLIPSTREAM', 0, 0);
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('HARBOUR RING', 0, 32);
  ctx.restore();
}

function drawSkids(ctx) {
  ctx.lineCap = 'round';
  for (const s of world.skids) {
    ctx.strokeStyle = `rgba(26,31,36,${s.alpha})`;
    ctx.lineWidth = s.width;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
}

function drawSmoke(ctx) {
  for (const p of world.smoke) {
    const k = 1 - p.age / p.life;
    ctx.fillStyle = `rgba(${p.tint},${0.4 * k})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSparks(ctx) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const p of world.sparks) {
    const k = 1 - p.age / p.life;
    ctx.strokeStyle = `rgba(255, ${150 + Math.round(90 * k)}, 70, ${k})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCars(ctx) {
  const order = [...race.cars].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const car of order) drawCar(ctx, car, world.clock);
}

function drawSpeedLines(ctx) {
  const car = race.player;
  if (!car || race.phase !== 'racing') return;
  const intensity = Math.min(1, Math.max(0, (Math.abs(car.vf) - 235) / 200));
  if (intensity <= 0.02) return;
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.strokeStyle = `rgba(255,255,255,${0.25 + 0.35 * intensity})`;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 30; i += 1) {
    const a = (i / 30) * Math.PI * 2 + 0.13;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const edge = Math.min(dx === 0 ? 1e9 : (W / 2) / Math.abs(dx), dy === 0 ? 1e9 : (H / 2) / Math.abs(dy));
    const wobble = Math.sin(i * 2.7 + world.clock * 2.2) * 16;
    const r0 = edge * (0.68 + (i % 5) * 0.055) + wobble;
    const len = 50 + (i % 4) * 34;
    ctx.beginPath();
    ctx.moveTo(dx * r0, dy * r0);
    ctx.lineTo(dx * (r0 + len), dy * (r0 + len));
    ctx.stroke();
  }
  ctx.restore();
}

function drawFlash(ctx) {
  if (world.flash <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(0.5, world.flash);
  ctx.fillStyle = world.flashColour;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// ---------------------------------------------------------------- the interface

function panel(ctx, x, y, w, h, radius = 14, fill = COLOURS.hud) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = COLOURS.hudEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function label(ctx, text, x, y, size, colour = '#9fb4bf', weight = 'bold', font = FONT) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function drawHud(ctx) {
  const car = race.player;
  if (!car) return;
  const lapNow = Math.min(RACE_RULES.laps, car.lapsDone + 1);

  // lap + position, top left
  panel(ctx, 20, 16, 258, 118);
  label(ctx, 'LAP', 38, 44, 15);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 50px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(String(lapNow), 38, 92);
  const lapWidth = ctx.measureText(String(lapNow)).width;
  ctx.fillStyle = '#8fa3ad';
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText(`/${RACE_RULES.laps}`, 40 + lapWidth, 92);

  label(ctx, 'POS', 158, 44, 15);
  ctx.fillStyle = car.position === 1 ? '#ffd447' : '#ffffff';
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(`P${car.position}`, 158, 90);
  ctx.fillStyle = '#8fa3ad';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText(`OF ${race.cars.length}`, 160, 108);

  if (lapNow === RACE_RULES.laps) {
    ctx.fillStyle = '#ff5f2e';
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillText('FINAL LAP', 38, 116);
  } else if (car.lapsDone === 0) {
    ctx.fillStyle = '#9fb4bf';
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillText(race.time < 3 ? 'LIGHTS OUT' : 'FIRST LAP', 38, 116);
  }

  // race name and clock, top centre
  panel(ctx, 470, 16, 340, 86, 14);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.accent;
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText(NAMES.title, 640, 42);
  ctx.fillStyle = '#9fb4bf';
  ctx.font = `bold 11px ${FONT}`;
  ctx.fillText(NAMES.track.toUpperCase(), 640, 58);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 30px ${MONO}`;
  ctx.fillText(formatTime(race.time), 640, 90);

  // speed, top right
  panel(ctx, W - 276, 16, 256, 118);
  label(ctx, 'SPEED', W - 256, 44, 15);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 58px ${FONT}`;
  ctx.fillText(String(Math.round(car.kmh)), W - 86, 92);
  ctx.fillStyle = COLOURS.accent;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('km/h', W - 38, 92);
  const ratio = Math.min(1, Math.abs(car.vf) / car.spec.maxSpeed);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(W - 256, 104, 218, 8);
  const grad = ctx.createLinearGradient(W - 256, 0, W - 38, 0);
  grad.addColorStop(0, '#57e36a');
  grad.addColorStop(0.6, '#ffd447');
  grad.addColorStop(1, '#ff5f2e');
  ctx.fillStyle = grad;
  ctx.fillRect(W - 256, 104, 218 * ratio, 8);

  // best lap of the race, under the lap panel
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(10,22,28,0.9)';
  ctx.beginPath();
  ctx.roundRect(20, 144, 258, 30, 10);
  ctx.fill();
  ctx.fillStyle = '#c9d6dd';
  ctx.font = `bold 13px ${FONT}`;
  const best = race.bestLap > 0 ? formatTime(race.bestLap) : '--:--.-';
  ctx.fillText('BEST LAP', 36, 164);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd447';
  ctx.fillText(best, 262, 164);
}

function drawMinimap(ctx) {
  const { x, y, w, h } = MINIMAP;
  panel(ctx, x, y, w, h, 12, 'rgba(10,22,28,0.94)');
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 4, w - 8, h - 8, 10);
  ctx.fillStyle = 'rgba(58, 120, 66, 0.95)';
  ctx.fill();
  ctx.restore();
  const b = track.bounds;
  const pad = 14;
  const scale = Math.min((w - pad * 2) / (b.maxX - b.minX), (h - pad * 2 - 16) / (b.maxY - b.minY));
  const ox = x + pad + ((w - pad * 2) - (b.maxX - b.minX) * scale) / 2;
  const oy = y + 20 + ((h - pad * 2 - 16) - (b.maxY - b.minY) * scale) / 2;

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);
  ctx.translate(-b.minX, -b.minY);
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    const px = s.x + s.nx * track.half;
    const py = s.y + s.ny * track.half;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  for (let i = track.count - 1; i >= 0; i -= 1) {
    const s = track.samples[i];
    ctx.lineTo(s.x - s.nx * track.half, s.y - s.ny * track.half);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(226, 233, 235, 0.95)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(24, 34, 38, 0.55)';
  ctx.lineWidth = 6;
  ctx.stroke();

  // finish tick
  const line = at(0);
  ctx.strokeStyle = '#ff5f2e';
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.moveTo(line.x + line.nx * track.half, line.y + line.ny * track.half);
  ctx.lineTo(line.x - line.nx * track.half, line.y - line.ny * track.half);
  ctx.stroke();

  for (const car of race.cars) {
    if (car.isPlayer) continue;
    ctx.fillStyle = car.spec.body;
    ctx.beginPath();
    ctx.arc(car.x, car.y, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(10,20,24,0.75)';
    ctx.lineWidth = 7;
    ctx.stroke();
  }
  ctx.fillStyle = race.player.spec.trim;
  ctx.beginPath();
  ctx.arc(race.player.x, race.player.y, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#c9d6dd';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('HARBOUR RING', x + pad, y + 17);
  ctx.fillStyle = '#ffb020';
  ctx.textAlign = 'right';
  ctx.fillText('P' + race.player.position, x + w - pad, y + 17);
}

function drawBanner(ctx) {
  const b = world.banner;
  if (b.life <= 0) return;
  const t = b.age / b.life;
  const alpha = t < 0.12 ? t / 0.12 : t > 0.8 ? (1 - t) / 0.2 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.textAlign = 'center';
  ctx.font = `bold 42px ${FONT}`;
  const width = Math.max(ctx.measureText(b.text).width, 300) + 58;
  ctx.fillStyle = 'rgba(10, 22, 28, 0.72)';
  ctx.beginPath();
  ctx.roundRect(W / 2 - width / 2, 160, width, 78, 14);
  ctx.fill();
  ctx.fillStyle = b.colour;
  ctx.fillText(b.text, W / 2, 205);
  if (b.sub) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(b.sub, W / 2, 228);
  }
  ctx.restore();
}

function drawLights(ctx) {
  const green = race.phase !== 'countdown';
  const cx = W / 2;
  const cy = 250;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(12, 20, 24, 0.92)';
  ctx.beginPath();
  ctx.roundRect(-142, -44, 284, 88, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let i = 0; i < 3; i += 1) {
    const on = race.lightCount > i;
    ctx.fillStyle = green ? '#2a3a33' : on ? `rgb(255, ${52 - i * 4}, 40)` : '#242f33';
    ctx.beginPath();
    ctx.arc(-78 + i * 78, 0, 25, 0, Math.PI * 2);
    ctx.fill();
    if (!green && on) {
      ctx.fillStyle = 'rgba(255,200,190,0.5)';
      ctx.beginPath();
      ctx.arc(-84 + i * 78, -7, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (green) {
    ctx.fillStyle = '#57e36a';
    ctx.font = `bold 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('GO', 0, 9);
  }
  ctx.restore();
}

function drawResults(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 20, 26, 0.62)';
  ctx.fillRect(0, 0, W, H);
  const pw = 860;
  const ph = 500;
  const px = (W - pw) / 2;
  const py = (H - ph) / 2 - 8;
  panel(ctx, px, py, pw, ph, 18, 'rgba(10, 22, 28, 0.96)');

  const player = race.player;
  ctx.textAlign = 'left';
  ctx.fillStyle = COLOURS.accent;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('RESULTS · 3 LAPS · HARBOUR RING', px + 40, py + 46);

  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 52px ${FONT}`;
  ctx.fillText(player.position === 1 ? 'PHOTO FINISH' : 'RACE COMPLETE', px + 40, py + 98);

  ctx.fillStyle = '#9fb4bf';
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText(
    `YOU FINISHED P${player.position} · TOTAL ${formatTime(player.finishTime)} · BEST LAP ${player.bestLap ? formatTime(player.bestLap) : '--'}`,
    px + 40,
    py + 126,
  );

  const cols = { pos: px + 46, name: px + 110, time: px + 402, best: px + 588, laps: px + 724 };
  ctx.fillStyle = '#6d8794';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText('POS', cols.pos, py + 164);
  ctx.fillText('DRIVER', cols.name, py + 164);
  ctx.fillText('TOTAL TIME', cols.time, py + 164);
  ctx.fillText('BEST LAP', cols.best, py + 164);
  ctx.fillText('LAPS', cols.laps, py + 164);

  const rows = race.results.length > 0 ? race.results : race.standings().map((car, i) => ({ position: i + 1, name: car.spec.name, number: car.spec.number, colours: car.spec, isPlayer: car.isPlayer, time: car.finishTime, bestLap: car.bestLap, laps: car.lapsDone }));
  rows.forEach((row, i) => {
    const ry = py + 186 + i * 48;
    if (row.isPlayer) {
      ctx.fillStyle = 'rgba(255, 176, 32, 0.16)';
      ctx.beginPath();
      ctx.roundRect(px + 30, ry - 4, pw - 60, 42, 10);
      ctx.fill();
      ctx.fillStyle = COLOURS.accent;
      ctx.fillRect(px + 30, ry - 4, 4, 42);
    }
    ctx.fillStyle = row.position === 1 ? '#ffd447' : '#e8eef1';
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText(`P${row.position}`, cols.pos, ry + 27);

    ctx.fillStyle = row.colours.body;
    ctx.beginPath();
    ctx.roundRect(cols.name, ry + 6, 30, 22, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = row.isPlayer ? '#ffffff' : '#c9d6dd';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText(`${row.name}  #${row.number}`, cols.name + 42, ry + 27);

    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 20px ${MONO}`;
    ctx.fillText(formatTime(row.time), cols.time, ry + 27);
    ctx.fillStyle = '#9fb4bf';
    ctx.fillText(row.bestLap ? formatTime(row.bestLap) : '--:--.-', cols.best, ry + 27);
    ctx.fillText(String(Math.max(row.laps ?? 0, 0)), cols.laps, ry + 27);
  });

  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('R  RACE AGAIN      ·      CLICK  RESTART', W / 2, py + ph - 26);
  ctx.restore();
}
