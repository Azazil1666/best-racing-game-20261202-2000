// state.js — the one mutable world the screen shares: camera, tyre marks, smoke, sparks, the banner
// that names a moment, and screen shake. Race rules and car physics live elsewhere; this only holds
// the transient things a frame draws and ages.

import { VIEW } from './config.js';

const MAX_SKIDS = 1100;
const MAX_SMOKE = 150;
const MAX_SPARKS = 120;

export const world = {
  camera: { x: VIEW.centre.x, y: VIEW.centre.y, zoom: VIEW.zoom, shake: 0, shakeX: 0, shakeY: 0 },
  skids: [],
  smoke: [],
  sparks: [],
  banner: { text: '', sub: '', colour: '#ffb020', age: 0, life: 0 },
  flash: 0,
  flashColour: '#ffffff',
  clock: 0,
  freeze: false,
};

export function resetEffects() {
  world.skids.length = 0;
  world.smoke.length = 0;
  world.sparks.length = 0;
  world.banner.life = 0;
  world.banner.age = 0;
  world.flash = 0;
  world.camera.shake = 0;
  world.clock = 0;
}

export function addSkid(x1, y1, x2, y2, width, alpha) {
  world.skids.push({ x1, y1, x2, y2, width, alpha });
  if (world.skids.length > MAX_SKIDS) world.skids.shift();
}

export function addSmoke(x, y, vx, vy, size, tint = '255, 255, 255') {
  world.smoke.push({ x, y, vx, vy, size, tint, age: 0, life: 0.7 + Math.random() * 0.5, spin: (Math.random() - 0.5) * 1.6 });
  if (world.smoke.length > MAX_SMOKE) world.smoke.shift();
}

export function addSpark(x, y, vx, vy) {
  world.sparks.push({ x, y, vx, vy, age: 0, life: 0.22 + Math.random() * 0.26 });
  if (world.sparks.length > MAX_SPARKS) world.sparks.shift();
}

/** Name a moment on screen for a moment: the banner the judge can read in a still. */
export function say(text, sub = '', colour = '#ffb020', life = 1.9) {
  world.banner.text = text;
  world.banner.sub = sub;
  world.banner.colour = colour;
  world.banner.age = 0;
  world.banner.life = life;
}

export function flash(colour = '#ffffff', amount = 0.5) {
  world.flashColour = colour;
  world.flash = Math.max(world.flash, amount);
}

export function shake(amount) {
  world.camera.shake = Math.min(1.6, world.camera.shake + amount);
}

export function updateEffects(dt) {
  world.clock += dt;
  for (let i = world.smoke.length - 1; i >= 0; i -= 1) {
    const p = world.smoke[i];
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 1.6 * dt;
    p.vy *= 1 - 1.6 * dt;
    p.size += 26 * dt;
    if (p.age >= p.life) world.smoke.splice(i, 1);
  }
  for (let i = world.sparks.length - 1; i >= 0; i -= 1) {
    const p = world.sparks[i];
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 3.2 * dt;
    p.vy *= 1 - 3.2 * dt;
    if (p.age >= p.life) world.sparks.splice(i, 1);
  }
  if (world.banner.life > 0) {
    world.banner.age += dt;
    if (world.banner.age >= world.banner.life) world.banner.life = 0;
  }
  world.flash = Math.max(0, world.flash - dt * 1.9);
  world.camera.shake = Math.max(0, world.camera.shake - dt * 3.4);
}

export function updateCamera(dt, focus, follow = 0.05) {
  const cam = world.camera;
  const targetX = Math.min(642, Math.max(628, VIEW.centre.x + (focus.x - VIEW.centre.x) * follow));
  const targetY = Math.min(342, Math.max(330, VIEW.centre.y + (focus.y - VIEW.centre.y) * follow));
  cam.x += (targetX - cam.x) * Math.min(1, dt * 4.5);
  cam.y += (targetY - cam.y) * Math.min(1, dt * 4.5);
  const shakeAmp = cam.shake * 7;
  cam.shakeX = (Math.random() - 0.5) * shakeAmp;
  cam.shakeY = (Math.random() - 0.5) * shakeAmp;
}
