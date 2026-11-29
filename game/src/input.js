// Keyboard and pointer input for two players sharing one keyboard, plus the mouse.
// Held keys steer a fighter; one-shot presses (attack, jump, start, pause) are queued
// as bit flags and taken once by the loop, so a press between two frames is never
// lost and never counted twice. Pointer clicks land on canvas buttons and, during a
// fight, on a fighter to throw that fighter's jab.
export const ACTION_START = 1;
export const ACTION_PAUSE = 2;
export const ACTION_JUMP1 = 4;
export const ACTION_JAB1 = 8;
export const ACTION_KICK1 = 16;
export const ACTION_SPECIAL1 = 32;
export const ACTION_JUMP2 = 64;
export const ACTION_JAB2 = 128;
export const ACTION_KICK2 = 256;
export const ACTION_SPECIAL2 = 512;
export const ACTION_MUTE = 1024;

const P1_LEFT = new Set(['KeyA']);
const P1_RIGHT = new Set(['KeyD']);
const P1_BLOCK = new Set(['KeyS']);
const P1_JUMP = new Set(['KeyW']);
const P1_JAB = new Set(['KeyF']);
const P1_KICK = new Set(['KeyG']);
const P1_SPECIAL = new Set(['KeyH']);
const P2_LEFT = new Set(['ArrowLeft']);
const P2_RIGHT = new Set(['ArrowRight']);
const P2_BLOCK = new Set(['ArrowDown']);
const P2_JUMP = new Set(['ArrowUp']);
const P2_JAB = new Set(['KeyK']);
const P2_KICK = new Set(['KeyL']);
const P2_SPECIAL = new Set(['Semicolon']);
const START = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas, onPointer) {
  const held = new Set();
  let actions = 0;

  function press(code) {
    if (P1_JUMP.has(code)) actions |= ACTION_JUMP1;
    else if (P1_JAB.has(code)) actions |= ACTION_JAB1;
    else if (P1_KICK.has(code)) actions |= ACTION_KICK1;
    else if (P1_SPECIAL.has(code)) actions |= ACTION_SPECIAL1;
    else if (P2_JUMP.has(code)) actions |= ACTION_JUMP2;
    else if (P2_JAB.has(code)) actions |= ACTION_JAB2;
    else if (P2_KICK.has(code)) actions |= ACTION_KICK2;
    else if (P2_SPECIAL.has(code)) actions |= ACTION_SPECIAL2;
    else if (START.has(code)) actions |= ACTION_START;
    else if (PAUSE.has(code)) actions |= ACTION_PAUSE;
    else if (MUTE.has(code)) actions |= ACTION_MUTE;
    else return false;
    return true;
  }

  window.addEventListener('keydown', (event) => {
    held.add(event.code);
    if (!event.repeat && press(event.code)) event.preventDefault();
    else if (P1_LEFT.has(event.code) || P1_RIGHT.has(event.code) || P1_BLOCK.has(event.code)
      || P2_LEFT.has(event.code) || P2_RIGHT.has(event.code) || P2_BLOCK.has(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.clear();
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    onPointer((event.clientX - rect.left) * (canvas.width / rect.width),
      (event.clientY - rect.top) * (canvas.height / rect.height));
  });

  const has = (set) => {
    for (const code of set) if (held.has(code)) return true;
    return false;
  };

  return {
    /** -1 for left, 1 for right, 0 for neither or both, per player (1 or 2). */
    move(player) {
      if (player === 1) return (has(P1_RIGHT) ? 1 : 0) - (has(P1_LEFT) ? 1 : 0);
      return (has(P2_RIGHT) ? 1 : 0) - (has(P2_LEFT) ? 1 : 0);
    },
    blocking(player) {
      return player === 1 ? has(P1_BLOCK) : has(P2_BLOCK);
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
