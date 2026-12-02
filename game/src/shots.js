// shots.js — the four scenes behind ?shot=cover|straight|drift|finish. Each one builds a real race
// state, drives the real cars for a few frames so the tyres and smoke are genuine, then freezes the
// lot for a still. The same seed always gives the same frame.

import { RACE_RULES } from './config.js';
import { track, at, nearest } from './track.js';
import { race } from './race.js';
import { world, resetEffects, updateEffects, say, addSpark, flash } from './state.js';

const STEP = RACE_RULES.step;

/** A tiny deterministic generator, so a shot does not move between runs. */
function seeded(seed, fn) {
  const original = Math.random;
  let state = (seed * 2654435761) >>> 0 || 1;
  Math.random = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  try {
    return fn();
  } finally {
    Math.random = original;
  }
}

function put(car, distance, lateral, speed, slip = 0) {
  const p = at(distance);
  car.x = p.x + p.nx * lateral;
  car.y = p.y + p.ny * lateral;
  car.angle = p.angle + slip;
  car.vx = Math.cos(p.angle) * speed;
  car.vy = Math.sin(p.angle) * speed;
  const cos = Math.cos(car.angle);
  const sin = Math.sin(car.angle);
  car.vf = car.vx * cos + car.vy * sin;
  car.vr = -car.vx * sin + car.vy * cos;
  car.steer = 0;
  car.slip = Math.abs(car.vr);
  car.drifting = car.slip > 30;
  car.prevRear = null;
  car.distance = distance;
  car.lastDistance = distance;
  car.lapsDone = 1;
  car.finished = false;
  const near = nearest(car.x, car.y, -1);
  car.trackIndex = near.index;
  car.lateral = near.lateral;
  car.total = car.lapsDone * track.length + near.distance;
}

/** Let a placed car actually slide for a few frames: this is where the marks and smoke come from. */
function slide(car, steps, steer, throttle) {
  for (let i = 0; i < steps; i += 1) {
    car.step(STEP, { throttle, brake: 0, steer, handbrake: false });
    race.constrain(car, STEP);
  }
  car.lapsDone = 1;
  car.total = car.lapsDone * track.length + car.distance;
  car.lastDistance = car.distance;
}

function setForwardSpeed(car, speed) {
  const cos = Math.cos(car.angle);
  const sin = Math.sin(car.angle);
  const vf = car.vx * cos + car.vy * sin;
  if (Math.abs(vf) < 1) return;
  const k = speed / vf;
  car.vx *= k;
  car.vy *= k;
  car.vf = speed;
  car.vr *= k;
  car.slip = Math.abs(car.vr);
}

function stageCover() {
  const player = race.player;
  const rivals = race.cars.filter((car) => car !== player);
  race.time = 83.4;
  race.bestLap = 41.7;
  put(player, 1332, 10, 392, 0.42);
  slide(player, 40, 1, 0.65);
  setForwardSpeed(player, 187 / 0.62);
  const d = player.distance;
  put(rivals[0], d + 40, -22, 340, 0.2);
  put(rivals[1], d - 92, 12, 358, 0.26);
  put(rivals[2], d - 160, -14, 352, 0.18);
  put(rivals[3], d - 232, 8, 344, 0.24);
  for (const car of race.cars) car.position = 1;
  race.updatePositions();
  updateEffects(0.05);
  updateEffects(0.05);
  say('HAIRPIN DRIFT', 'AROUND THE OUTSIDE · LAP 2 OF 3', '#ffb020', 2.6);
}

function stageStraight() {
  const player = race.player;
  const rivals = race.cars.filter((car) => car !== player);
  race.time = 47.2;
  race.bestLap = 26.9;
  put(player, 245, 12, 432, 0.05);
  put(rivals[0], 256, -18, 428, 0.02);
  put(rivals[1], 198, 14, 424, 0.01);
  put(rivals[2], 138, -16, 418, 0);
  put(rivals[3], 78, 10, 410, 0);
  race.updatePositions();
  updateEffects(0.1);
  say('SLIPSTREAM', 'TOWING PAST FOR THE LEAD', '#57e3ff', 2.4);
}

function stageDrift() {
  const player = race.player;
  const rivals = race.cars.filter((car) => car !== player);
  race.time = 61.8;
  race.bestLap = 27.4;
  put(player, 1352, 2, 372, 0.55);
  slide(player, 24, 1, 0.7);
  const near = nearest(player.x, player.y, player.trackIndex);
  const spine = at(near.distance);
  player.x = spine.x - spine.nx * (track.half - 14);
  player.y = spine.y - spine.ny * (track.half - 14);
  player.lateral = -(track.half - 14);
  player.distance = near.distance;
  player.total = track.length + near.distance;
  player.lastDistance = near.distance;
  const d = player.distance;
  put(rivals[0], d + 64, 16, 320, 0.1);
  put(rivals[1], d - 58, -10, 334, 0.2);
  put(rivals[2], d - 120, 12, 330, 0.15);
  put(rivals[3], d - 190, -12, 322, 0.1);
  race.updatePositions();
  for (let i = 0; i < 30; i += 1) {
    const along = at(d - 26 + Math.random() * 54);
    const wx = along.x - along.nx * (track.half - 2);
    const wy = along.y - along.ny * (track.half - 2);
    addSpark(wx, wy, -along.nx * (60 + Math.random() * 120) + (Math.random() - 0.5) * 90, -along.ny * (60 + Math.random() * 120) + (Math.random() - 0.5) * 90);
  }
  player.scrape = 0.5;
  updateEffects(0.1);
  flash('#ffd25e', 0.06);
  say('SCRAPE', 'KISSING THE WALL IN THE HAIRPIN', '#ff9a3c', 2.6);
}

function stageFinish() {
  const player = race.player;
  const rivals = race.cars.filter((car) => car !== player);
  const times = [84.6, 84.68, 85.02, 85.7, 86.55];
  player.lapsDone = RACE_RULES.laps;
  player.finished = true;
  player.finishTime = times[0];
  player.bestLap = 26.9;
  player.lapTimes = [27.8, 27.1, 26.9];
  put(player, 22, 6, 190, 0);
  player.lapsDone = RACE_RULES.laps;
  player.finished = true;
  player.finishTime = times[0];
  rivals.forEach((car, i) => {
    put(car, 60 + i * 30, i % 2 ? 16 : -14, 170 - i * 4, 0);
    car.lapsDone = RACE_RULES.laps;
    car.finished = true;
    car.finishTime = times[i + 1];
    car.bestLap = 27.2 + i * 0.4;
  });
  race.time = 84.6;
  race.phase = 'racing';
  race.updatePositions();
  race.finish();
  updateEffects(0.3);
}

export function stageShot(name, params) {
  const seed = Number(params.get('seed') ?? 1) || 1;
  seeded(seed, () => {
    race.reset();
    resetEffects();
    world.camera.x = 640;
    world.camera.y = 340;
    world.camera.shake = 0;
    race.phase = 'racing';
    race.goTimer = 0;
    if (name === 'straight') stageStraight();
    else if (name === 'drift') stageDrift();
    else if (name === 'finish') stageFinish();
    else stageCover();
    const focus = race.player;
    world.camera.x = Math.min(642, Math.max(628, 640 + (focus.x - 640) * 0.05));
    world.camera.y = Math.min(342, Math.max(330, 340 + (focus.y - 340) * 0.05));
    if (name === 'straight') {
      world.camera.x = 838;
      world.camera.y = 498;
      world.camera.zoom = 1.5;
    } else if (name === 'drift') {
      world.camera.x = 566;
      world.camera.y = 418;
      world.camera.zoom = 1.5;
    }
  });
  world.banner.age = world.banner.life * 0.22;
  world.freeze = true;
  return race.phase;
}
