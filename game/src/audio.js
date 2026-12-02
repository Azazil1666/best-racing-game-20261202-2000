// audio.js — the sound the game draws itself with WebAudio: an engine that rises with the revs, a
// scrape of metal on the barrier, and the countdown's three chimes. No files, no assets.

let context = null;
let master = null;
let engineGain = null;
let engineOsc = null;
let engineSub = null;
let engineFilter = null;
let scrapeGain = null;
let scrapeFilter = null;
let noiseBuffer = null;
let ready = false;
let muted = false;

function noise(ctx) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * 0.7;
  return buffer;
}

export const audio = {
  get muted() {
    return muted;
  },

  /** Called from a real user gesture: browsers only allow sound after one. */
  init() {
    if (ready || muted) return;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    try {
      context = new Ctor();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);

      engineFilter = context.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 900;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      engineFilter.connect(engineGain);
      engineGain.connect(master);

      engineOsc = context.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      engineOsc.connect(engineFilter);
      engineOsc.start();

      engineSub = context.createOscillator();
      engineSub.type = 'square';
      engineSub.frequency.value = 30;
      const subGain = context.createGain();
      subGain.gain.value = 0.25;
      engineSub.connect(subGain);
      subGain.connect(engineFilter);
      engineSub.start();

      noiseBuffer = noise(context);
      const scrape = context.createBufferSource();
      scrape.buffer = noiseBuffer;
      scrape.loop = true;
      scrapeFilter = context.createBiquadFilter();
      scrapeFilter.type = 'bandpass';
      scrapeFilter.frequency.value = 2600;
      scrapeFilter.Q.value = 1.6;
      scrapeGain = context.createGain();
      scrapeGain.gain.value = 0;
      scrape.connect(scrapeFilter);
      scrapeFilter.connect(scrapeGain);
      scrapeGain.connect(master);
      scrape.start();

      ready = true;
    } catch {
      ready = false;
    }
  },

  /** The engine note follows the speed; the scrape layer follows the barrier contact. */
  update(speed, throttle, scraping, drifting) {
    if (!ready || context === null) return;
    const now = context.currentTime;
    const revs = Math.min(1, speed / 440);
    engineOsc.frequency.setTargetAtTime(58 + revs * 150, now, 0.06);
    engineSub.frequency.setTargetAtTime(29 + revs * 74, now, 0.06);
    engineFilter.frequency.setTargetAtTime(500 + revs * 2100 + (drifting ? 300 : 0), now, 0.08);
    engineGain.gain.setTargetAtTime(0.035 + revs * 0.05 + throttle * 0.012, now, 0.1);
    scrapeGain.gain.setTargetAtTime(scraping ? 0.16 : 0, now, scraping ? 0.03 : 0.12);
    scrapeFilter.frequency.setTargetAtTime(2200 + revs * 1400, now, 0.1);
  },

  chime(frequency, length = 0.16, type = 'square') {
    if (!ready || context === null) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    const now = context.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + length + 0.02);
  },

  silence() {
    if (!ready || context === null) return;
    engineGain.gain.setTargetAtTime(0, context.currentTime, 0.1);
    scrapeGain.gain.setTargetAtTime(0, context.currentTime, 0.05);
  },
};
