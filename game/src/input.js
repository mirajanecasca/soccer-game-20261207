// Keyboard and pointer input. Held keys give a steering direction; one-shot
// presses (shoot, pause, restart, switch, mute) are queued as bit flags and
// taken once by the loop, so a press between two frames is never lost and
// never counted twice. A mouse click is a kick toward that point on the pitch.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_SWITCH = 8;
export const ACTION_MUTE = 16;
export const ACTION_START = 32; // Space pressed once (also the shoot key, held)

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const SHOOT = new Set(['Space']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const SWITCH = new Set(['Tab', 'KeyQ']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas) {
  let left = false; let right = false; let up = false; let down = false;
  let shootHeld = false;
  let actions = 0;
  let aim = null; // {x, y} in logical pitch coordinates, one-shot

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (SHOOT.has(event.code)) {
      if (!event.repeat) {
        shootHeld = true;
        actions |= ACTION_START;
      }
      event.preventDefault();
      return;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (SWITCH.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SWITCH;
      event.preventDefault();
      return;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (SHOOT.has(event.code)) shootHeld = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false; right = false; up = false; down = false; shootHeld = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    aim = toLogical(event);
    actions |= ACTION_CONFIRM;
  });

  return {
    /** Movement direction, each component -1, 0 or 1. */
    direction() {
      return {
        mx: (right ? 1 : 0) - (left ? 1 : 0),
        my: (down ? 1 : 0) - (up ? 1 : 0),
      };
    },
    isShooting() { return shootHeld; },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last click point (logical coords), taken once. */
    takeAim() {
      const taken = aim;
      aim = null;
      return taken;
    },
  };
}
