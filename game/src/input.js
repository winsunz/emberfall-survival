// Keyboard + mouse, read once a frame. Keys are edge-triggered where the
// game needs a single press (attack, gather is held); the mouse position is
// kept in canvas pixels and converted to world pixels by the caller.
import { VIEW } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CRAFT = 4;
export const ACTION_RESTART = 8;
export const ACTION_MUTE = 16;
export const ACTION_EAT = 32;
export const ACTION_BANDAGE = 64;

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: VIEW.width / 2, y: VIEW.height / 2, clicked: false, rightClicked: false };

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    pressed.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    keys.clear();
  });
  canvas.addEventListener('mousemove', (event) => {
    const pos = toCanvas(event);
    mouse.x = pos.x;
    mouse.y = pos.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const pos = toCanvas(event);
    mouse.x = pos.x;
    mouse.y = pos.y;
    if (event.button === 0) mouse.clicked = true;
    if (event.button === 2) mouse.rightClicked = true;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function down(...codes) {
    return codes.some((c) => keys.has(c));
  }
  function hit(...codes) {
    return codes.some((c) => pressed.has(c));
  }

  return {
    mouse,
    direction() {
      let x = 0;
      let y = 0;
      if (down('KeyA', 'ArrowLeft')) x -= 1;
      if (down('KeyD', 'ArrowRight')) x += 1;
      if (down('KeyW', 'ArrowUp')) y -= 1;
      if (down('KeyS', 'ArrowDown')) y += 1;
      return { x, y };
    },
    sprint() {
      return down('ShiftLeft', 'ShiftRight');
    },
    interactHeld() {
      return down('KeyE');
    },
    attackPressed() {
      return hit('Space') || mouse.clicked;
    },
    takeActions() {
      let actions = 0;
      if (hit('Enter', 'Space')) actions |= ACTION_CONFIRM;
      if (hit('KeyP', 'Escape')) actions |= ACTION_PAUSE;
      if (hit('KeyB', 'Tab')) actions |= ACTION_CRAFT;
      if (hit('KeyR')) actions |= ACTION_RESTART;
      if (hit('KeyM')) actions |= ACTION_MUTE;
      if (hit('KeyF')) actions |= ACTION_EAT;
      if (hit('KeyQ')) actions |= ACTION_BANDAGE;
      return actions;
    },
    numberPressed() {
      for (let n = 1; n <= 8; n += 1) {
        if (pressed.has(`Digit${n}`)) return n;
      }
      return 0;
    },
    cancelBuild() {
      return mouse.rightClicked || hit('Escape');
    },
    /** Clear the per-frame edges; call once per frame after reading. */
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
      mouse.rightClicked = false;
    },
  };
}
