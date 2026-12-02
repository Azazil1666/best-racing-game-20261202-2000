// input.js — the controls: the arrow keys or WASD to drive, space for the handbrake, R to restart,
// and the mouse as a second way in (hold the left button and point where the nose should go).

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

const keys = new Set();
export const input = {
  steer: 0,
  throttle: 0,
  brake: 0,
  handbrake: false,
  restart: false,
  clicked: false,
  mouse: { x: 640, y: 360, down: false },
  any: false,
};

export function bindInput(canvas) {
  const stop = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Space']);
  window.addEventListener('keydown', (event) => {
    if (stop.has(event.key)) event.preventDefault();
    keys.add(event.key.toLowerCase());
    if (event.key.toLowerCase() === 'r') input.restart = true;
    input.any = true;
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.toLowerCase());
  });
  window.addEventListener('blur', () => keys.clear());

  const move = (event) => {
    const rect = canvas.getBoundingClientRect();
    const scale = canvas.width / rect.width;
    input.mouse.x = (event.clientX - rect.left) * scale;
    input.mouse.y = (event.clientY - rect.top) * scale;
  };
  canvas.addEventListener('mousemove', move);
  canvas.addEventListener('mousedown', (event) => {
    event.preventDefault();
    move(event);
    input.mouse.down = true;
    input.clicked = true;
    input.any = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

function held(...names) {
  return names.some((name) => keys.has(name));
}

/** The controls for this tick; the keys answer on the frame they are pressed. */
export function readControls() {
  const up = held('arrowup', 'w');
  const down = held('arrowdown', 's');
  const left = held('arrowleft', 'a');
  const right = held('arrowright', 'd');
  let steer = (right ? 1 : 0) - (left ? 1 : 0);
  let throttle = up ? 1 : 0;
  let brake = down ? 1 : 0;

  // Mouse drive: hold the button and aim; releasing it hands control back to the keys.
  if (input.mouse.down) {
    steer = clamp((input.mouse.x - 640) / 330, -1, 1);
    throttle = 1;
    if (input.mouse.y > 470) brake = 0.6;
  }

  input.steer = steer;
  input.throttle = throttle;
  input.brake = brake;
  input.handbrake = held(' ', 'space') || held('shift');
  return { steer, throttle, brake, handbrake: input.handbrake };
}
