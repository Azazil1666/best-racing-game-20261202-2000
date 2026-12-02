// race.js — the race itself: the five-car grid, the countdown lights, lap counting, live positions,
// wall scrapes, car-to-car contact, drafting and the results the finish line earns.

import { CARS, GRID, PHYSICS, RACE_RULES } from './config.js';
import { track, nearest, place } from './track.js';
import { Car } from './car.js';
import { drive } from './ai.js';
import { addSpark, addSmoke, say, flash, shake } from './state.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--.-';
  // Round to the tenth first, so 9.96 s reads 00:10.0 rather than 00:010.0.
  const tenths = Math.round(seconds * 10);
  const m = Math.floor(tenths / 600);
  const s = (tenths - m * 600) / 10;
  return `${String(m).padStart(2, '0')}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

export const race = {
  cars: [],
  player: null,
  phase: 'countdown',
  countdown: RACE_RULES.countdown,
  goTimer: 0,
  lightCount: 0,
  time: 0,
  results: [],
  bestLap: 0,
  scrapeShout: 0,

  reset() {
    this.cars = CARS.map((spec) => new Car(spec, !!spec.player));
    this.player = this.cars.find((car) => car.isPlayer);
    const rivals = this.cars.filter((car) => !car.isPlayer);
    const slots = [...rivals, this.player];
    slots.forEach((car, i) => {
      const slot = GRID[i] ?? GRID[GRID.length - 1];
      const spot = place(slot.distance, slot.lateral);
      car.reset();
      car.x = spot.x;
      car.y = spot.y;
      car.angle = spot.angle;
      car.distance = slot.distance;
      car.lastDistance = slot.distance;
      car.total = slot.distance;
      car.lapStart = 0;
      const near = nearest(car.x, car.y, -1);
      car.trackIndex = near.index;
      car.lateral = near.lateral;
    });
    this.phase = 'countdown';
    this.countdown = RACE_RULES.countdown;
    this.goTimer = 0;
    this.lightCount = 0;
    this.time = 0;
    this.results = [];
    this.bestLap = 0;
    this.scrapeShout = 0;
    this.updatePositions();
  },

  step(dt, controls) {
    this.goTimer = Math.max(0, this.goTimer - dt);
    this.scrapeShout = Math.max(0, this.scrapeShout - dt);

    if (this.phase === 'countdown') {
      this.countdown -= dt;
      const elapsed = RACE_RULES.countdown - this.countdown;
      this.lightCount = elapsed >= 2.2 ? 3 : elapsed >= 1.4 ? 2 : elapsed >= 0.6 ? 1 : 0;
      if (this.countdown <= 0) {
        this.countdown = 0;
        this.phase = 'racing';
        this.lightCount = 3;
        this.goTimer = 1.15;
        say('GO!', 'HARBOUR RING · 3 LAPS', '#57e36a', 1.15);
      }
      return;
    }
    if (this.phase !== 'racing') return;

    this.time += dt;
    const player = this.player;

    for (const car of this.cars) {
      if (!car.isPlayer) {
        const gap = player.total - car.total;
        car.paceScale = 1 + clamp(gap / 1100, -0.06, 0.095);
      }
      const ctl = car.isPlayer ? (car.finished ? { throttle: 0, brake: 0.4, steer: 0 } : controls) : drive(car, this.cars, dt);
      car.step(dt, ctl);
      this.constrain(car, dt);
    }

    this.updateDraft();
    this.separate();
    this.updatePositions();
    this.checkLaps();

    if (player.finished) this.finish();
  },

  /** Keep a car on the tarmac: the wall pushes it back, scrubs speed and throws sparks. */
  constrain(car, dt) {
    const near = nearest(car.x, car.y, car.trackIndex);
    car.trackIndex = near.index;
    car.lateral = near.lateral;
    car.distance = near.distance;
    car.total = car.lapsDone * track.length + near.distance;
    const s = track.samples[near.index];
    const limit = track.half - PHYSICS.carRadius;
    if (Math.abs(near.lateral) <= limit) return;

    const side = Math.sign(near.lateral);
    const over = Math.abs(near.lateral) - limit;
    car.x -= s.nx * side * over;
    car.y -= s.ny * side * over;
    car.lateral = side * limit;

    const out = car.vx * s.nx * side + car.vy * s.ny * side;
    if (out > 0) {
      // Take out the push into the barrier and rub some speed off along it; then let the nose be
      // steered back down the road so the car slides along the wall instead of sticking to it.
      car.vx -= s.nx * side * out;
      car.vy -= s.ny * side * out;
      const rub = 1 - Math.min(0.4, out / 700);
      car.vx *= rub;
      car.vy *= rub;
    }
    const along = Math.atan2(s.ty, s.tx);
    const flip = Math.abs(wrap(along - car.angle)) > Math.PI / 2 ? Math.PI : 0;
    const rate = car.isPlayer ? 1.7 : 2.4;
    car.angle += clamp(wrap(along + flip - car.angle), -rate * dt, rate * dt);

    if (out > 26 && car.scrape <= 0) {
      car.scrape = 0.5;
      const contactX = car.x + s.nx * side * 11;
      const contactY = car.y + s.ny * side * 11;
      for (let i = 0; i < 7; i += 1) {
        addSpark(contactX, contactY, -s.nx * side * (40 + Math.random() * 90) - car.vx * 0.12 + (Math.random() - 0.5) * 60, -s.ny * side * (40 + Math.random() * 90) - car.vy * 0.12 + (Math.random() - 0.5) * 60);
      }
      addSmoke(contactX, contactY, -car.vx * 0.1, -car.vy * 0.1, 8, '220, 220, 220');
      if (car.isPlayer) {
        shake(0.55);
        flash('#ffb020', 0.24);
        if (this.scrapeShout <= 0) {
          say('SCRAPE', 'WALL CONTACT · SPEED LOST', '#ff9a3c', 1.5);
          this.scrapeShout = 1.5;
        }
      }
    }
  },

  /** A car tucked in behind another at speed is in its slipstream and gets a little extra top end. */
  updateDraft() {
    for (const car of this.cars) car.draft = false;
    for (const car of this.cars) {
      if (Math.abs(car.vf) < 230) continue;
      for (const other of this.cars) {
        if (other === car) continue;
        let gap = other.distance - car.distance;
        if (gap < -track.length / 2) gap += track.length;
        if (gap > track.length / 2) gap -= track.length;
        if (gap > 4 && gap < 80 && Math.abs(other.lateral - car.lateral) < 24) car.draft = true;
      }
    }
  },

  separate() {
    const size = 24;
    for (let i = 0; i < this.cars.length; i += 1) {
      for (let j = i + 1; j < this.cars.length; j += 1) {
        const a = this.cars[i];
        const b = this.cars[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d >= size) continue;
        if (d < 0.01) {
          dx = 1;
          dy = 0;
          d = 1;
        }
        const nx = dx / d;
        const ny = dy / d;
        const push = (size - d) / 2 + 0.08;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (vn < 0) {
          const kick = -vn * 0.3;
          a.vx -= nx * kick;
          a.vy -= ny * kick;
          b.vx += nx * kick;
          b.vy += ny * kick;
          // Only a real hit scrubs speed; two cars merely leaning on each other must not be
          // damped every frame, or they lock together at a crawl.
          if (vn < -35) {
            a.vx *= 0.994;
            a.vy *= 0.994;
            b.vx *= 0.994;
            b.vy *= 0.994;
          }
          a.bump = b.bump = 0.18;
          const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
          addSpark(mid.x, mid.y, (Math.random() - 0.5) * 90, (Math.random() - 0.5) * 90);
          if (a.isPlayer || b.isPlayer) shake(0.12);
        }
      }
    }
    for (const car of this.cars) {
      const near = nearest(car.x, car.y, car.trackIndex);
      car.trackIndex = near.index;
      car.lateral = near.lateral;
      car.distance = near.distance;
      car.total = car.lapsDone * track.length + near.distance;
    }
  },

  /** Cross the line going forwards on the last lap and the race is done. */
  checkLaps() {
    for (const car of this.cars) {
      if (car.finished) continue;
      const prev = car.lastDistance;
      if (prev > track.length * 0.72 && car.distance < track.length * 0.28) {
        car.lapsDone += 1;
        const lap = this.time - car.lapStart;
        car.lapStart = this.time;
        if (lap > 2) {
          car.lapTimes.push(lap);
          if (!car.bestLap || lap < car.bestLap) car.bestLap = lap;
          if (!this.bestLap || lap < this.bestLap) this.bestLap = lap;
        }
        if (car.lapsDone >= RACE_RULES.laps) {
          car.finished = true;
          car.finishTime = this.time;
          car.vx *= 0.985;
          car.vy *= 0.985;
        }
      }
      car.lastDistance = car.distance;
      car.total = car.lapsDone * track.length + car.distance;
    }
  },

  standings() {
    return [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      return b.total - a.total;
    });
  },

  updatePositions() {
    this.standings().forEach((car, i) => {
      car.position = i + 1;
    });
  },

  finish() {
    if (this.phase === 'finished') return;
    this.phase = 'finished';
    const order = this.standings();
    const player = this.player;
    this.results = order.map((car, i) => ({
      position: i + 1,
      name: car.spec.name,
      number: car.spec.number,
      colours: car.spec,
      isPlayer: car.isPlayer,
      finished: car.finished,
      time: car.finished ? car.finishTime : this.time + (player.total - car.total) / Math.max(170, Math.abs(car.vf)),
      bestLap: car.bestLap,
      laps: car.lapsDone,
    }));
    if (player.position === 1) say('PHOTO FINISH', 'YOU TOOK IT ON THE LINE', '#ffd447', 3.2);
    else if (player.position <= 3) say('PODIUM', `P${player.position} · ${formatTime(player.finishTime)}`, '#ffb020', 3.2);
    else say('FINISH', `P${player.position} · ${formatTime(player.finishTime)}`, '#9fd7ff', 3.2);
    shake(0.5);
    flash('#ffffff', 0.35);
  },
};

export { formatTime };
