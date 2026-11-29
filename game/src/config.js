// Duel Arena: every tuning number and colour in one place. The arena is a fixed
// 1280x720 logical stage; the renderer scales it to the window, so no rule below
// depends on the screen size. Two original fighters, Bara (ember) and Ombak (wave),
// meet in a best-of-3 duel with a 60-second clock per round.
export const FIELD = { width: 1280, height: 720, groundY: 596 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds on the round clock, and rounds needed to take the match. */
export const ROUND = { seconds: 60, winsNeeded: 2 };

export const FIGHTER = {
  width: 64,
  height: 148,
  walkSpeed: 330,
  jumpSpeed: 880,
  gravity: 2500,
  health: 100,
  meterMax: 100,
  // A short grace window after a hit during which the same attack cannot land twice.
  hurtCooldown: 0.35,
};

/** One entry per move: damage, reach in pixels past the fighter's front, and the
 *  three phases of its timing in seconds (wind-up, active, recover). */
export const MOVES = {
  jab: { damage: 5, reach: 78, startup: 0.07, active: 0.08, recovery: 0.16, knockback: 130, meterGain: 7, sound: 'jab' },
  kick: { damage: 9, reach: 118, startup: 0.15, active: 0.10, recovery: 0.30, knockback: 280, meterGain: 11, sound: 'kick' },
  special: { damage: 12, reach: 0, startup: 0.24, active: 0.12, recovery: 0.42, knockback: 200, meterCost: 30, meterGain: 0, sound: 'special' },
};

export const PROJECTILE = { width: 54, height: 34, speed: 560, damage: 12, knockback: 200 };

/** Blocking soaks most of a hit instead of all of it. */
export const BLOCK = { damageFactor: 0.2, meterGain: 3 };

/** How long the game freezes on a landed hit, in seconds (hit-stop). */
export const HITSTOP = 0.07;

export const PALETTE = {
  skyTop: '#1a2340',
  skyBottom: '#3a2b4d',
  sun: '#ffb347',
  arenaFloor: '#c98f4e',
  arenaFloorDark: '#a86f36',
  ringLine: '#f2e3c6',
  bara: '#ff5a2a',
  baraDark: '#c22e0e',
  baraTrim: '#ffd23f',
  ombak: '#19b8d8',
  ombakDark: '#0b6f8f',
  ombakTrim: '#b8f1ff',
  healthFull: '#7ee787',
  healthLow: '#ff5a4e',
  healthBack: '#2a2438',
  meter: '#ffd23f',
  panel: '#221d33',
  panelEdge: '#f2e3c6',
  text: '#fdf6e3',
  muted: '#b9aec9',
  banner: '#ffd23f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
