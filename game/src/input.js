// Keyboard + mouse input. Movement is WASD/arrows or the mouse (the moth follows the
// pointer); Space or click dashes; Enter confirms; P or Escape pauses; M mutes; R restarts.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_DASH = 4;
export const ACTION_MUTE = 8;
export const ACTION_RESTART = 16;

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  ' ': ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyM: ACTION_MUTE,
  KeyR: ACTION_RESTART,
};

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  /** Pointer position in field coordinates, or null when the mouse never moved. */
  let pointer = null;
  let pointerDown = false;

  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action !== undefined) actions |= action;
    if (event.code === 'Space') {
      actions |= ACTION_DASH;
      event.preventDefault();
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (event) => { pointer = toField(event); });
  canvas.addEventListener('pointerdown', (event) => {
    pointer = toField(event);
    pointerDown = true;
    actions |= ACTION_DASH;
  });
  canvas.addEventListener('pointerup', () => { pointerDown = false; });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function direction() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const len = Math.hypot(x, y);
      x /= len;
      y /= len;
    }
    return { x, y, keyboard: x !== 0 || y !== 0 };
  }

  return {
    /** Drain the queued one-shot actions (confirm/pause/dash/mute/restart). */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    direction,
    /** The pointer target for mouse steering, or null. */
    pointer() { return pointer; },
    pointerDown() { return pointerDown; },
  };
}
