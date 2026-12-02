// car.js — one racing car: the arcade physics that make it accelerate, brake, steer and slide, the
// marks and smoke a slide leaves, and the top-down art that gives each machine its own silhouette.

import { PHYSICS, COLOURS } from './config.js';
import { addSkid, addSmoke } from './state.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** A rear tyre's mark, quad by quad, kept as short strokes so a drift reads in a still frame. */
const SKID_WIDTH = 8;

export class Car {
  constructor(spec, isPlayer = false) {
    this.spec = spec;
    this.isPlayer = isPlayer;
    this.reset();
  }

  reset() {
    this.x = 0;
    this.y = 0;
    this.angle = 0;
    this.vx = 0;
    this.vy = 0;
    this.vf = 0;
    this.vr = 0;
    this.steer = 0;
    this.draft = false;
    this.slip = 0;
    this.drifting = false;
    this.trackIndex = 0;
    this.distance = 0;
    this.lateral = 0;
    this.total = 0;
    this.lapsDone = 0;
    this.lastDistance = 0;
    this.lapStart = 0;
    this.bestLap = 0;
    this.lapTimes = [];
    this.finished = false;
    this.finishTime = 0;
    this.position = 0;
    this.scrape = 0;
    this.bump = 0;
    this.skidTimer = 0;
    this.smokeTimer = 0;
    this.prevRear = null;
    this.markRear = null;
    this.paceScale = 1;
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  get kmh() {
    return Math.abs(this.vf) * PHYSICS.speedScale;
  }

  /** The car's two rear contact patches, in world space. */
  rearWheels() {
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    const back = 15;
    const side = 9;
    return [
      { x: this.x - cos * back - sin * side, y: this.y - sin * back + cos * side },
      { x: this.x - cos * back + sin * side, y: this.y - sin * back - cos * side },
    ];
  }

  step(dt, ctl) {
    const spec = this.spec;
    this.scrape = Math.max(0, this.scrape - dt);
    this.bump = Math.max(0, this.bump - dt);

    const target = clamp(ctl.steer ?? 0, -1, 1);
    const rate = target === 0 ? 8 : 13;
    this.steer += clamp(target - this.steer, -rate * dt, rate * dt);
    if (Math.abs(this.steer) < 0.012) this.steer = 0;

    const speed = Math.abs(this.vf);
    const bite = Math.min(1, speed / 110);
    const direction = this.vf < -6 ? -1 : 1;
    const omega = this.steer * spec.steer * bite * direction;

    // Turn the nose first and let the velocity lag: that lag is the slide.
    this.angle += omega * dt;
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    let vf = this.vx * cos + this.vy * sin;
    let vr = -this.vx * sin + this.vy * cos;

    const maxSpeed = spec.maxSpeed * (this.draft ? 1.065 : 1) * this.paceScale;
    const throttle = clamp(ctl.throttle ?? 0, 0, 1);
    const brake = clamp(ctl.brake ?? 0, 0, 1);
    const handbrake = !!ctl.handbrake;

    if (throttle > 0) vf += spec.accel * throttle * dt * Math.max(0, 1 - vf / maxSpeed);
    if (brake > 0) {
      if (vf > 3) vf -= PHYSICS.brake * brake * dt;
      else vf = Math.max(vf - spec.accel * 0.5 * brake * dt, -PHYSICS.reverse);
    }
    if (handbrake) vf *= Math.exp(-PHYSICS.handbrakeDrag * dt);
    vf *= Math.exp(-PHYSICS.drag * dt);
    if (Math.abs(vf) < 1.2 && throttle === 0) vf = 0;

    const slide = Math.min(1, Math.max(0, (speed - 225) / 185)) * Math.min(1, Math.abs(this.steer) * 1.3);
    let grip = spec.grip * (1 - 0.66 * slide);
    if (handbrake) grip = Math.min(grip, PHYSICS.slipGrip * 0.5);
    vr *= Math.exp(-grip * dt);
    vf *= Math.exp((-Math.abs(vr) / 1000) * dt);

    this.vx = cos * vf - sin * vr;
    this.vy = sin * vf + cos * vr;
    this.vf = vf;
    this.vr = vr;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    this.slip = Math.abs(vr);
    this.drifting = this.slip > 38 && speed > 110;
    this.emitMarks(dt, brake, speed);
  }

  /** Tyre marks under a slide, a wisp of smoke, and a lighter mark for a hard stop. */
  emitMarks(dt, brake, speed) {
    const rear = this.rearWheels();
    const sliding = this.drifting;
    const stopping = brake > 0.55 && speed > 235 && !sliding;
    this.skidTimer -= dt;
    this.smokeTimer -= dt;
    const marking = (sliding || stopping) && speed > 55;

    if (!marking) {
      this.markRear = null;
    } else if (this.skidTimer <= 0) {
      const alpha = sliding ? 0.55 : 0.22;
      if (this.markRear !== null) {
        for (let i = 0; i < 2; i += 1) {
          const a = this.markRear[i];
          const b = rear[i];
          if (Math.hypot(b.x - a.x, b.y - a.y) > 0.4) addSkid(a.x, a.y, b.x, b.y, SKID_WIDTH, alpha);
        }
      }
      this.markRear = rear;
      this.skidTimer = sliding ? 0.03 : 0.05;
    }

    if (sliding && this.smokeTimer <= 0 && speed > 90) {
      for (let i = 0; i < 2; i += 1) {
        addSmoke(
          rear[i].x,
          rear[i].y,
          -this.vx * 0.12 + (Math.random() - 0.5) * 40,
          -this.vy * 0.12 + (Math.random() - 0.5) * 40,
          8 + Math.random() * 5,
        );
      }
      this.smokeTimer = 0.075;
    }
    this.prevRear = rear;
  }
}

// ---------------------------------------------------------------- the art of a car

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wheels(ctx, spec, frontSteer, positions) {
  ctx.fillStyle = '#1b2126';
  for (const w of positions) {
    ctx.save();
    ctx.translate(w.x, w.y);
    if (w.steer) ctx.rotate(frontSteer);
    roundRect(ctx, -w.h / 2, -w.w / 2, w.h, w.w, 2.2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (const w of positions) {
    ctx.save();
    ctx.translate(w.x, w.y);
    if (w.steer) ctx.rotate(frontSteer);
    ctx.fillRect(-w.h / 2 + 1, -1, w.h - 2, 2);
    ctx.restore();
  }
}

function headlights(ctx, x, y, spread) {
  ctx.fillStyle = '#fff8cf';
  roundRect(ctx, x - 2.5, y - spread - 3, 4, 6, 1.5);
  ctx.fill();
  roundRect(ctx, x - 2.5, y + spread - 3, 4, 6, 1.5);
  ctx.fill();
}

function tailLights(ctx, x, y, spread) {
  ctx.fillStyle = '#ff4a3a';
  ctx.fillRect(x, y - spread - 2.5, 3.5, 5);
  ctx.fillRect(x, y + spread - 2.5, 3.5, 5);
}

function numberPlate(ctx, spec, x = 0, y = 0, radius = 6.4) {
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(14,26,32,0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#16232a';
  ctx.font = 'bold 8px "Trebuchet MS", "Arial Narrow", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(spec.number), x, y + 0.5);
}

/** The player's white prototype: a closed canopy, a needle nose and orange wing tips. */
function drawPrototype(ctx, spec) {
  ctx.fillStyle = spec.dark;
  roundRect(ctx, -21, -12.5, 9, 25, 3);
  ctx.fill();
  ctx.fillStyle = spec.body;
  ctx.beginPath();
  ctx.moveTo(27, 0);
  ctx.lineTo(14, 6.4);
  ctx.lineTo(7, 9);
  ctx.lineTo(-16, 9.4);
  ctx.lineTo(-22, 6.5);
  ctx.lineTo(-22, -6.5);
  ctx.lineTo(-16, -9.4);
  ctx.lineTo(7, -9);
  ctx.lineTo(14, -6.4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(14,26,32,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // side pods
  ctx.fillStyle = spec.trim;
  roundRect(ctx, -12, -10.6, 17, 4, 2);
  ctx.fill();
  roundRect(ctx, -12, 6.6, 17, 4, 2);
  ctx.fill();
  // canopy and cockpit
  ctx.fillStyle = '#1d3a4b';
  ctx.beginPath();
  ctx.ellipse(2.5, 0, 8.6, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(190, 233, 255, 0.75)';
  ctx.beginPath();
  ctx.ellipse(4, -1.6, 5.4, 2.2, 0.12, 0, Math.PI * 2);
  ctx.fill();
  // rear wing and fins
  ctx.fillStyle = spec.trim;
  roundRect(ctx, -26, -12.6, 5, 25, 1.5);
  ctx.fill();
  ctx.fillStyle = '#262d33';
  ctx.fillRect(-22, -12, 2.6, 5);
  ctx.fillRect(-22, 7, 2.6, 5);
  headlights(ctx, 21, 0, 4.6);
  tailLights(ctx, -26, 0, 8);
  numberPlate(ctx, spec, -3, 0, 5.4);
}

/** The blue coupe: a squared nose, a long roof and a boot spoiler. */
function drawCoupe(ctx, spec) {
  wheels(ctx, spec, 0, [
    { x: 14, y: -10.5, w: 5, h: 9, steer: true },
    { x: 14, y: 10.5, w: 5, h: 9, steer: true },
    { x: -13, y: -10.5, w: 5.6, h: 9 },
    { x: -13, y: 10.5, w: 5.6, h: 9 },
  ]);
  ctx.fillStyle = spec.body;
  roundRect(ctx, -23, -10.6, 46, 21.2, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,22,28,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // bonnet and boot lines
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(9, -9.4);
  ctx.lineTo(9, 9.4);
  ctx.moveTo(-9, -9.4);
  ctx.lineTo(-9, 9.4);
  ctx.stroke();
  // cabin
  ctx.fillStyle = spec.dark;
  roundRect(ctx, -8.5, -8.6, 17, 17.2, 4);
  ctx.fill();
  ctx.fillStyle = '#2a4a63';
  roundRect(ctx, -5, -7.6, 10, 15.2, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(180, 220, 255, 0.6)';
  roundRect(ctx, 6, -7, 3, 14, 2);
  ctx.fill();
  // spoiler
  ctx.fillStyle = spec.trim;
  roundRect(ctx, -27, -11, 5, 22, 2);
  ctx.fill();
  // lights
  ctx.fillStyle = '#fff8cf';
  roundRect(ctx, 18, -9, 4.4, 6, 1.6);
  ctx.fill();
  roundRect(ctx, 18, 3, 4.4, 6, 1.6);
  ctx.fill();
  tailLights(ctx, -24, 0, 7);
  numberPlate(ctx, spec, -1, 0, 6.6);
}

/** The yellow hatch: a short rounded shell with a tall glasshouse. */
function drawHatch(ctx, spec) {
  wheels(ctx, spec, 0, [
    { x: 12, y: -9.6, w: 4.8, h: 8.4, steer: true },
    { x: 12, y: 9.6, w: 4.8, h: 8.4, steer: true },
    { x: -12, y: -9.6, w: 5.2, h: 8.4 },
    { x: -12, y: 9.6, w: 5.2, h: 8.4 },
  ]);
  ctx.fillStyle = spec.body;
  ctx.beginPath();
  ctx.moveTo(23, 3.5);
  ctx.quadraticCurveTo(24, 0, 23, -3.5);
  ctx.quadraticCurveTo(20, -9.6, 10, -10.6);
  ctx.lineTo(-16, -10.8);
  ctx.quadraticCurveTo(-22, -10.6, -23, -5);
  ctx.lineTo(-23, 5);
  ctx.quadraticCurveTo(-22, 10.6, -16, 10.8);
  ctx.lineTo(10, 10.6);
  ctx.quadraticCurveTo(20, 9.6, 23, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(48,38,10,0.5)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // glasshouse
  ctx.fillStyle = '#34453c';
  roundRect(ctx, -6, -8.4, 15, 16.8, 5);
  ctx.fill();
  ctx.fillStyle = '#5d7d72';
  roundRect(ctx, 1, -7.2, 7, 14.4, 3);
  ctx.fill();
  // roof stripe
  ctx.fillStyle = spec.stripe;
  ctx.fillRect(-13, -2.2, 7, 4.4);
  // spoiler and lights
  ctx.fillStyle = spec.trim;
  roundRect(ctx, -25, -10, 4, 20, 2);
  ctx.fill();
  ctx.fillStyle = '#fff6d0';
  ctx.beginPath();
  ctx.arc(20, -6.4, 2.6, 0, Math.PI * 2);
  ctx.arc(20, 6.4, 2.6, 0, Math.PI * 2);
  ctx.fill();
  tailLights(ctx, -24, 0, 6.6);
  numberPlate(ctx, spec, -9, 0, 6);
}

/** The red open-wheeler: exposed tyres, a long needle nose and a high airbox. */
function drawWheeler(ctx, spec) {
  wheels(ctx, spec, 0, [
    { x: 16, y: -12.4, w: 5.4, h: 9.4, steer: true },
    { x: 16, y: 12.4, w: 5.4, h: 9.4, steer: true },
    { x: -16, y: -12.6, w: 6, h: 10 },
    { x: -16, y: 12.6, w: 6, h: 10 },
  ]);
  // cockpit tub
  ctx.fillStyle = spec.body;
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.lineTo(16, 4.4);
  ctx.lineTo(4, 5.6);
  ctx.lineTo(-10, 6.4);
  ctx.lineTo(-19, 5.2);
  ctx.lineTo(-19, -5.2);
  ctx.lineTo(-10, -6.4);
  ctx.lineTo(4, -5.6);
  ctx.lineTo(16, -4.4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,10,8,0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // nose stripe and cockpit opening
  ctx.fillStyle = spec.trim;
  ctx.fillRect(12, -1.6, 11, 3.2);
  ctx.fillStyle = '#221a18';
  ctx.beginPath();
  ctx.ellipse(-3, 0, 7.4, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  // airbox
  ctx.fillStyle = spec.dark;
  roundRect(ctx, -13, -3.6, 8, 7.2, 2.4);
  ctx.fill();
  // front and rear wings
  ctx.fillStyle = spec.trim;
  roundRect(ctx, 22, -13, 4.2, 26, 1.4);
  ctx.fill();
  roundRect(ctx, -28, -13.4, 5, 26.8, 1.4);
  ctx.fill();
  ctx.fillStyle = 'rgba(20,20,20,0.5)';
  ctx.fillRect(-24, -13.4, 1.6, 5);
  ctx.fillRect(-24, 8.4, 1.6, 5);
  headlights(ctx, 20, 0, 3.4);
  numberPlate(ctx, spec, -1, 0, 5.2);
}

/** The green GT: wide arches, a long bonnet and a big two-plane wing. */
function drawGt(ctx, spec) {
  wheels(ctx, spec, 0, [
    { x: 15, y: -12.6, w: 5.2, h: 9.6, steer: true },
    { x: 15, y: 12.6, w: 5.2, h: 9.6, steer: true },
    { x: -15, y: -12.8, w: 6, h: 10.2 },
    { x: -15, y: 12.8, w: 6, h: 10.2 },
  ]);
  ctx.fillStyle = spec.body;
  roundRect(ctx, -24, -12.2, 48, 24.4, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(8,38,22,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // arches
  ctx.strokeStyle = 'rgba(8,38,22,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(15, -10, 6.5, -0.9, 0.9);
  ctx.arc(15, 10, 6.5, -0.9, 0.9);
  ctx.arc(-15, -10, 6.8, -0.9, 0.9);
  ctx.arc(-15, 10, 6.8, -0.9, 0.9);
  ctx.stroke();
  // bonnet vents and cabin
  ctx.fillStyle = spec.dark;
  roundRect(ctx, -8, -9.4, 13, 18.8, 4);
  ctx.fill();
  ctx.fillStyle = '#25463a';
  roundRect(ctx, -5, -8.2, 8.6, 16.4, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(200, 255, 220, 0.5)';
  roundRect(ctx, 9, -8, 3.4, 16, 1.6);
  ctx.fill();
  ctx.fillStyle = spec.stripe;
  ctx.fillRect(13, -1.5, 9, 3);
  // big rear wing
  ctx.fillStyle = spec.trim;
  roundRect(ctx, -29, -14, 5.4, 28, 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(14,26,32,0.35)';
  roundRect(ctx, -25, -14, 2.2, 4, 1);
  ctx.fill();
  roundRect(ctx, -25, 10, 2.2, 4, 1);
  ctx.fill();
  headlights(ctx, 20, 0, 5);
  tailLights(ctx, -25, 0, 8);
  numberPlate(ctx, spec, -1, 0, 6.6);
}

const SHAPES = {
  prototype: drawPrototype,
  coupe: drawCoupe,
  hatch: drawHatch,
  wheeler: drawWheeler,
  gt: drawGt,
};

/** Draw one car in world space: shadow, body, lights, and a shimmer of speed on the bodywork. */
export function drawCar(ctx, car, time) {
  const spec = car.spec;
  ctx.save();
  ctx.translate(car.x + 3, car.y + 4);
  ctx.rotate(car.angle);
  ctx.fillStyle = 'rgba(10,22,26,0.22)';
  roundRect(ctx, -27, -13, 54, 26, 8);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  if (spec.shape === 'prototype') drawPrototype(ctx, spec);
  else if (spec.shape === 'coupe') drawCoupe(ctx, spec);
  else if (spec.shape === 'hatch') drawHatch(ctx, spec);
  else if (spec.shape === 'wheeler') drawWheeler(ctx, spec);
  else drawGt(ctx, spec);

  if (car.scrape > 0) {
    ctx.fillStyle = `rgba(255, 232, 170, ${Math.min(0.24, car.scrape * 0.8)})`;
    roundRect(ctx, -24, -13, 48, 26, 8);
    ctx.fill();
  }
  ctx.restore();

  if (car.isPlayer) {
    const pulse = 0.55 + 0.25 * Math.sin(time * 5);
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.strokeStyle = `rgba(255, 176, 32, ${pulse})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
