// track.js — the circuit as geometry: a closed centreline sampled from the control points, with
// distance, tangent, normal and curvature at every sample, plus the nearest-point and lookups the
// cars, the AI, the HUD and the renderer ask for.

import { TRACK } from './config.js';

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Walk the lap's straights and arcs from the finish line into a dense, closed polyline. */
function walkLap() {
  const points = [];
  const push = (x, y) => {
    const last = points[points.length - 1];
    if (last === undefined || Math.hypot(x - last.x, y - last.y) > 0.05) points.push({ x, y });
  };
  let x = TRACK.start.x;
  let y = TRACK.start.y;
  let heading = TRACK.start.heading;
  push(x, y);
  for (const command of TRACK.path) {
    if (command.line !== undefined) {
      const steps = Math.max(1, Math.ceil(command.line / TRACK.sampleStep));
      for (let i = 1; i <= steps; i += 1) push(x + Math.cos(heading) * command.line * (i / steps), y + Math.sin(heading) * command.line * (i / steps));
      x += Math.cos(heading) * command.line;
      y += Math.sin(heading) * command.line;
      continue;
    }
    const spin = command.right !== undefined ? 1 : -1;
    const sweep = ((command.right ?? command.left) * Math.PI) / 180 * spin;
    const radius = command.radius;
    const side = heading + spin * (Math.PI / 2);
    const cx = x + Math.cos(side) * radius;
    const cy = y + Math.sin(side) * radius;
    const startAngle = Math.atan2(y - cy, x - cx);
    const steps = Math.max(2, Math.ceil((Math.abs(sweep) * radius) / TRACK.sampleStep));
    for (let i = 1; i <= steps; i += 1) {
      const a = startAngle + sweep * (i / steps);
      push(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
    }
    heading += sweep;
    x = cx + Math.cos(startAngle + sweep) * radius;
    y = cy + Math.sin(startAngle + sweep) * radius;
  }
  return points;
}

function buildTrack() {
  const points = walkLap();
  const count = points.length;
  const samples = points.map((p, i) => {
    const next = points[(i + 1) % count];
    const prev = points[(i - 1 + count) % count];
    const tx0 = next.x - prev.x;
    const ty0 = next.y - prev.y;
    const len = Math.hypot(tx0, ty0) || 1;
    const st = { x: p.x, y: p.y, distance: 0, tx: tx0 / len, ty: ty0 / len, nx: 0, ny: 0, kappa: 0 };
    st.nx = -st.ty;
    st.ny = st.tx;
    return st;
  });

  let total = 0;
  for (let i = 0; i < count; i += 1) {
    samples[i].distance = total;
    total += Math.hypot(points[(i + 1) % count].x - samples[i].x, points[(i + 1) % count].y - samples[i].y);
  }

  // Signed curvature from the turn of the tangent over a short arc, positive turning left on screen.
  for (let i = 0; i < count; i += 1) {
    const a = samples[(i - 3 + count) % count];
    const b = samples[(i + 3) % count];
    const turn = wrapAngle(Math.atan2(b.ty, b.tx) - Math.atan2(a.ty, a.tx));
    const arc = Math.max(1, b.distance - a.distance + (b.distance < a.distance ? total : 0));
    samples[i].kappa = turn / arc;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of samples) {
    minX = Math.min(minX, s.x);
    minY = Math.min(minY, s.y);
    maxX = Math.max(maxX, s.x);
    maxY = Math.max(maxY, s.y);
  }

  return { samples, count, length: total, width: TRACK.width, half: TRACK.width / 2, bounds: { minX, minY, maxX, maxY } };
}

export const track = buildTrack();

/** The sample nearest a point, searched around a hint index; the projection gives a smooth distance. */
export function nearest(x, y, hint = 0) {
  const { samples, count } = track;
  let best = -1;
  let bestD = Infinity;
  const window = hint >= 0 ? 42 : count;
  for (let k = -window; k <= window; k += 1) {
    const i = hint >= 0 ? (hint + k + count) % count : ((k + count) % count);
    const s = samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  // A hint can go stale after a wall bounce: fall back to a full sweep when the answer looks far.
  if (hint >= 0 && bestD > 160 * 160) return nearest(x, y, -1);

  const s = samples[best];
  const along = (x - s.x) * s.tx + (y - s.y) * s.ty;
  const lateral = (x - s.x) * s.nx + (y - s.y) * s.ny;
  let distance = s.distance + along;
  if (distance < 0) distance += track.length;
  if (distance >= track.length) distance -= track.length;
  return { index: best, distance, lateral };
}

/** The point, tangent angle and curvature at a distance along the lap. */
export function at(distance) {
  const { samples, count, length } = track;
  let d = distance % length;
  if (d < 0) d += length;
  let lo = 0;
  let hi = count - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (samples[mid].distance <= d) lo = mid;
    else hi = mid - 1;
  }
  const a = samples[lo];
  const b = samples[(lo + 1) % count];
  const span = (b.distance < a.distance ? b.distance + length : b.distance) - a.distance || 1;
  const t = Math.min(1, Math.max(0, (d - a.distance) / span));
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    tx: a.tx + (b.tx - a.tx) * t,
    ty: a.ty + (b.ty - a.ty) * t,
    nx: a.nx + (b.nx - a.nx) * t,
    ny: a.ny + (b.ny - a.ny) * t,
    angle: Math.atan2(a.ty, a.tx),
    kappa: a.kappa + (b.kappa - a.kappa) * t,
  };
}

/** A spot on the tarmac: a distance along the lap and a sideways offset, positive to the left. */
export function place(distance, lateral = 0) {
  const p = at(distance);
  return { x: p.x + p.nx * lateral, y: p.y + p.ny * lateral, angle: p.angle };
}
