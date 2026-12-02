// main.js — boot: set the canvas up, bind the controls, choose between the live race and a frozen
// screenshot scene, and run the fixed-step loop that every other file feeds.

import { VIEW, RACE_RULES } from './config.js';
import { race } from './race.js';
import { bindInput, input, readControls } from './input.js';
import { audio } from './audio.js';
import { render } from './render.js';
import { world, resetEffects, updateEffects, updateCamera } from './state.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

bindInput(canvas);

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
let shotMode = false;
let lastLight = 0;
let lastPhase = 'countdown';
let last = performance.now();
let accumulator = 0;

function restart() {
  race.reset();
  resetEffects();
  world.camera.x = VIEW.centre.x;
  world.camera.y = VIEW.centre.y;
  lastLight = 0;
  lastPhase = 'countdown';
  accumulator = 0;
}

// A small hook for local play-testing from a headless browser; the game itself never reads it.
window.slipstream = { race, world, input };

if (shot) {
  stageShot(shot, params);
  shotMode = true;
  document.title = `SLIPSTREAM GP — ${shot}`;
} else {
  restart();
}

function frame(now) {
  const dt = Math.min(0.2, (now - last) / 1000);
  last = now;

  if (!shotMode) {
    if (input.any) {
      audio.init();
      input.any = false;
    }
    if (input.restart) {
      input.restart = false;
      restart();
    } else if (race.phase === 'finished' && input.clicked) {
      restart();
    }
    input.clicked = false;

    accumulator += dt;
    let guard = 0;
    while (accumulator >= RACE_RULES.step && guard < 10) {
      race.step(RACE_RULES.step, readControls());
      updateEffects(RACE_RULES.step);
      accumulator -= RACE_RULES.step;
      guard += 1;
    }
    updateCamera(dt, race.player, 0.05);

    if (race.phase === 'countdown' && race.lightCount !== lastLight) {
      if (race.lightCount > 0) audio.chime(500 + race.lightCount * 90, 0.18);
      lastLight = race.lightCount;
    }
    if (race.phase === 'racing' && lastPhase === 'countdown') {
      audio.chime(900, 0.45, 'sawtooth');
      lastLight = 0;
    }
    if (race.phase === 'racing') {
      audio.update(Math.abs(race.player.vf), input.throttle, race.player.scrape > 0, race.player.drifting);
    } else if (race.phase === 'finished') {
      audio.silence();
    }
    lastPhase = race.phase;
  }

  render(ctx);
  window.requestAnimationFrame(frame);
}

window.requestAnimationFrame(frame);
