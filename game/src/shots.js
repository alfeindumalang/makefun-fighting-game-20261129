// The screenshot scenes behind ?shot=start|play|clash|end. Each one plays the real
// rules forward from a fresh match for a fixed number of steps, steered by a small
// scripted pilot (walk into range, then trade blows on a schedule), so the frame is
// what a short game really looks like and the same scene always gives the same frame.
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_STEPS = 30;
const PLAY_STEPS = 60 * 8;
const CLASH_STEPS = 60 * 12;
const END_MAX_STEPS = 60 * 180;

function emptyIntent() {
  return { move: 0, jump: false, block: false, attack: null };
}

/** A scripted pilot: close the distance, then strike on a schedule. `offset`
 *  staggers the two pilots' swings so they trade blows instead of hitting at
 *  the exact same step. */
function pilot(state, index, stepCount, passive, offset = 0) {
  const intent = emptyIntent();
  const me = state.fighters[index];
  const foe = state.fighters[1 - index];
  const gap = Math.abs(me.x - foe.x);
  if (passive) {
    intent.move = me.x < foe.x ? -1 : 1;
    intent.block = stepCount % 50 < 25;
    return intent;
  }
  if (gap > 110) {
    intent.move = foe.x > me.x ? 1 : -1;
    return intent;
  }
  const beat = stepCount + offset;
  if (beat % 120 === 0 && me.meter >= 30) {
    intent.attack = 'special';
    return intent;
  }
  if (beat % 45 === 0) intent.attack = beat % 135 === 0 ? 'kick' : 'jab';
  if (stepCount % 200 === 100) intent.jump = true;
  return intent;
}

/** A still frame must not catch a fighter mid hit-flash (a 0.18 s blink that
 *  reads as a white body in a screenshot): clear it once the scene is set. */
function clearFlash(state) {
  for (const f of state.fighters) f.flash = 0;
}

/**
 * Set `world` to the named scene (start, play, clash or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.resetMatch();
  const state = world.state;
  if (name !== 'play' && name !== 'clash' && name !== 'end') {
    for (let i = 0; i < START_STEPS; i += 1) world.step(STEP, [emptyIntent(), emptyIntent()]);
    return { screen: SCREEN_TITLE };
  }
  if (name === 'clash') {
    // Stage a special flying across the ring: Bara walks into range and fires
    // from a distance while Ombak braces, so the projectile is caught mid-flight
    // instead of landing the same step it spawns.
    state.fighters[0].meter = 100;
    let flightSteps = 0;
    for (let i = 0; i < CLASH_STEPS; i += 1) {
      const intents = [emptyIntent(), emptyIntent()];
      const gap = Math.abs(state.fighters[0].x - state.fighters[1].x);
      if (state.fighters[0].attack !== 'special' && !state.projectiles.some((p) => p.alive)) {
        if (gap > 260) intents[0].move = state.fighters[1].x > state.fighters[0].x ? 1 : -1;
        else intents[0].attack = 'special';
      }
      intents[1].block = true;
      world.step(STEP, intents);
      if (state.projectiles.some((p) => p.alive)) {
        flightSteps += 1;
        if (flightSteps >= 18) break;
      }
      if (state.winner !== null) break;
    }
    clearFlash(state);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    // Bara presses, Ombak hangs back and blocks: Bara takes two rounds and the match.
    let steps = 0;
    while (state.matchWinner === null && steps < END_MAX_STEPS) {
      if (state.winner !== null && state.matchWinner === null) {
        world.advance();
      } else {
        const intents = [pilot(state, 0, steps, false), pilot(state, 1, steps, true)];
        world.step(STEP, intents);
      }
      steps += 1;
    }
    clearFlash(state);
    return { screen: state.matchWinner === null ? SCREEN_PLAY : SCREEN_OVER };
  }
  for (let i = 0; i < PLAY_STEPS; i += 1) {
    const intents = [pilot(state, 0, i, false, 0), pilot(state, 1, i, false, 22)];
    world.step(STEP, intents);
  }
  clearFlash(state);
  return { screen: SCREEN_PLAY };
}
