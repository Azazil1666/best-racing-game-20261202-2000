// SLIPSTREAM GP — configuration: the palette, the racing numbers, the five cars and the circuit's
// control points. Everything a designer would tune lives here, and nothing here draws or simulates.

export const VIEW = {
  width: 1280,
  height: 720,
  zoom: 1.24,
  centre: { x: 640, y: 340 },
};

export const RACE_RULES = {
  laps: 3,
  countdown: 3.6,
  goFlash: 1.2,
  step: 1 / 120,
};

export const PHYSICS = {
  speedScale: 0.62, // px/s shown as km/h
  brake: 580,
  reverse: 130,
  drag: 0.22,
  handbrakeDrag: 2.1,
  slipGrip: 3.7,
  driftMark: 40,
  smokeSlip: 55,
  wallGive: 0.62,
  carRadius: 15,
};

export const COLOURS = {
  grass: '#4aa74d',
  grassAlt: '#439d47',
  grassDeep: '#3a8e3f',
  asphalt: '#8f99a2',
  asphaltDark: '#818b95',
  asphaltLight: '#9aa4ac',
  line: '#f6f7f0',
  kerbRed: '#dc4438',
  kerbPale: '#f6f1e2',
  chevron: '#f2b21c',
  ink: '#0e1a20',
  inkSoft: '#22343d',
  hud: 'rgba(10, 22, 28, 0.95)',
  hudEdge: 'rgba(255, 255, 255, 0.22)',
  accent: '#ffb020',
  accentHot: '#ff5f2e',
  white: '#ffffff',
  shadow: 'rgba(10, 22, 26, 0.28)',
  spark: '#ffd25e',
};

// Five machines, each with a silhouette of its own. `pace` is the AI's share of its car's best,
// `line` shifts it off the centreline, and `grid` is its slot in the 5-car field.
export const CARS = [
  {
    id: 'vector',
    name: 'VECTOR',
    number: 7,
    shape: 'prototype',
    body: '#f4f1e8',
    trim: '#ff7a1e',
    stripe: '#ff7a1e',
    dark: '#c9c2b2',
    maxSpeed: 452,
    accel: 268,
    steer: 4.35,
    grip: 11.4,
    pace: 1,
    line: 0,
    player: true,
  },
  {
    id: 'bolt',
    name: 'BOLT',
    number: 3,
    shape: 'coupe',
    body: '#2f6fe0',
    trim: '#cfe1ff',
    stripe: '#9cc4ff',
    dark: '#1d4b9c',
    maxSpeed: 444,
    accel: 278,
    steer: 4.3,
    grip: 11.9,
    pace: 0.985,
    line: 10,
  },
  {
    id: 'wasp',
    name: 'WASP',
    number: 22,
    shape: 'hatch',
    body: '#f2c518',
    trim: '#3a3320',
    stripe: '#fff0a8',
    dark: '#b8910b',
    maxSpeed: 436,
    accel: 290,
    steer: 4.35,
    grip: 11.2,
    pace: 0.973,
    line: -12,
  },
  {
    id: 'crimson',
    name: 'CRIMSON',
    number: 9,
    shape: 'wheeler',
    body: '#e0392f',
    trim: '#ffe7c8',
    stripe: '#ffffff',
    dark: '#a3231d',
    maxSpeed: 458,
    accel: 252,
    steer: 4.3,
    grip: 10.6,
    pace: 0.996,
    line: 5,
  },
  {
    id: 'jade',
    name: 'JADE',
    number: 44,
    shape: 'gt',
    body: '#2f9e58',
    trim: '#e9ffe9',
    stripe: '#bff5c9',
    dark: '#1f7440',
    maxSpeed: 448,
    accel: 262,
    steer: 4.25,
    grip: 12.2,
    pace: 0.978,
    line: -4,
  },
];

// The circuit: a long start straight along the bottom, a right-hand sweeper, a tight S up the right
// side, a fast top straight, a deep slot whose end is the hairpin, then the run home down the left.
// The lap is a list of straights and arcs, walked from the finish line, so every corner has a radius
// the cars can actually hold; the start of the walk is the finish line.
export const TRACK = {
  width: 92,
  sampleStep: 4,
  start: { x: 620, y: 565, heading: 0 },
  path: [
    { line: 380 },
    { left: 90, radius: 95 },
    { line: 50 },
    { left: 45, radius: 80 },
    { right: 45, radius: 80 },
    { left: 90, radius: 85 },
    { line: 262 },
    { left: 90, radius: 80 },
    { line: 33 },
    { right: 180, radius: 85 },
    { line: 33 },
    { left: 90, radius: 80 },
    { line: 120 },
    { left: 90, radius: 80 },
    { line: 168 },
    { left: 90, radius: 95 },
    { line: 355 },
  ],
};

// Grid slots, a distance past the finish line and a sideways offset, so crossing the line once
// completes a real lap rather than the roll off the grid.
export const GRID = [
  { distance: 100, lateral: -20 },
  { distance: 100, lateral: 20 },
  { distance: 152, lateral: -20 },
  { distance: 152, lateral: 20 },
  { distance: 46, lateral: 0 },
];

export const NAMES = {
  title: 'SLIPSTREAM GP',
  subtitle: 'HARBOUR RING · 3 LAPS · 5 CARS',
  track: 'HARBOUR RING',
};
