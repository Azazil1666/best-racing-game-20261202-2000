// ai.js — the four rivals' driver: it reads the circuit ahead, picks a racing line, brakes for the
// corner before it arrives, and takes a little help from the chase so the field stays together.

import { PHYSICS } from './config.js';
import { at, place, track } from './track.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** How far off the centreline this car wants to be: inside the corner it is entering, plus its own habit. */
function racingLine(car, rivals) {
  const ahead = at(car.distance + 95);
  let offset = clamp(ahead.kappa * 640, -15, 15) + car.spec.line * 0.6;

  // Give a car that is just ahead some room, on whichever side is free.
  for (const other of rivals) {
    if (other === car || other.finished) continue;
    let gap = other.distance - car.distance;
    if (gap < -track.length / 2) gap += track.length;
    if (gap > track.length / 2) gap -= track.length;
    if (Math.abs(gap) < 58 && Math.abs(other.lateral - car.lateral) < 26) {
      offset += other.lateral >= car.lateral ? -14 : 14;
    }
  }
  const room = track.half - 22;
  return clamp(offset, -room, room);
}

/** The fastest this car may be going, now and along the next 260 px, allowing for the brakes. */
function speedProfile(car) {
  const spec = car.spec;
  let limit = spec.maxSpeed * car.paceScale;
  const brakeAccel = PHYSICS.brake * 0.9;
  for (let d = 0; d <= 260; d += 13) {
    const p = at(car.distance + d);
    const radius = 1 / Math.max(0.0019, Math.abs(p.kappa));
    const corner = clamp(spec.steer * radius * 0.985 - 150, 88, spec.maxSpeed) * car.paceScale;
    const allowed = Math.sqrt(corner * corner + 2 * brakeAccel * Math.max(0, d - 16));
    if (allowed < limit) limit = allowed;
  }
  return limit * (0.99 + 0.01 * spec.pace);
}

/** A lap's worth of driving decisions for one car, in the same units the player's keys produce. */
export function drive(car, rivals, dt) {
  car.mind ??= { stuck: 0, reverse: 0 };
  const speed = Math.abs(car.vf);
  const line = racingLine(car, rivals);
  const lookahead = 54 + speed * 0.26;
  const target = place(car.distance + lookahead, line);
  const want = Math.atan2(target.y - car.y, target.x - car.x);
  const diff = wrap(want - car.angle);
  let steer = clamp(diff * 2.7, -1, 1);

  const limit = speedProfile(car) * (car.draft ? 1.02 : 1);
  let throttle = 0;
  let brake = 0;
  if (speed < limit - 5) throttle = 1;
  else if (speed > limit + 10) brake = clamp((speed - limit) / 80, 0.4, 1);
  else throttle = 0.35;

  // Nose pointing the wrong way after a knock: get it back round before asking for power.
  if (Math.abs(diff) > 1.4) {
    throttle = Math.min(throttle, 0.3);
    brake = 0;
    steer = Math.sign(diff);
  }

  // Nudged into the wall and going nowhere: reverse out, then carry on.
  if (car.mind.reverse > 0) {
    car.mind.reverse -= dt;
    return { throttle: 0, brake: 1, steer: -steer, handbrake: false };
  }
  if (speed < 28 && car.mind.stuck > 0.9) {
    car.mind.stuck = 0;
    car.mind.reverse = 0.7;
  } else if (speed < 28) {
    car.mind.stuck += dt;
  } else {
    car.mind.stuck = 0;
  }

  return { throttle, brake, steer, handbrake: false };
}
