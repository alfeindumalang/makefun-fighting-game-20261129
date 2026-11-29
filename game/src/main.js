// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and match over. A round ends inside the world; the loop advances to the next
// round (or the rematch screen) when the player confirms.
//
// ?shot=start|play|clash|end (with &seed=N) stages that scene instead of running
// the loop, paints it twice and sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createWorld, EVENT_BLOCKED, EVENT_HIT, EVENT_KO, EVENT_MATCH_END, EVENT_ROUND_END, EVENT_SPECIAL } from './world.js';
import {
  ACTION_JAB1, ACTION_JAB2, ACTION_JUMP1, ACTION_JUMP2, ACTION_KICK1, ACTION_KICK2,
  ACTION_MUTE, ACTION_PAUSE, ACTION_SPECIAL1, ACTION_SPECIAL2, ACTION_START, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld();
const renderer = createRenderer(canvas);
const sound = createSound();
// Test hook (read-only): the automated play-test reads the duel state through it.
window.__duel = world.state;

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let roundEnding = false;

  function announce(message) {
    status.textContent = message;
  }

  // Pointer clicks: buttons first, then a fighter's body to throw that fighter's jab.
  function onPointer(x, y) {
    const buttons = renderer.buttons;
    const inside = (b) => x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height;
    if (screen === SCREEN_TITLE && inside(buttons.start)) {
      startMatch();
      return;
    }
    if (screen === SCREEN_OVER && inside(buttons.rematch)) {
      startMatch();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    if (screen === SCREEN_PLAY) {
      if (inside(buttons.pause)) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
        return;
      }
      const state = world.state;
      for (let i = 0; i < 2; i += 1) {
        const box = world.bodyBox(state.fighters[i]);
        if (x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height) {
          queueMouseJab(i);
          return;
        }
      }
    }
  }

  const input = createInput(canvas, onPointer);
  let mouseJab = [false, false];
  function queueMouseJab(player) {
    mouseJab[player] = true;
  }

  function startMatch() {
    world.resetMatch();
    roundEnding = false;
    screen = SCREEN_PLAY;
    sound.play('bell');
    announce('Round 1. Bara versus Ombak. Fight!');
  }

  function intentsFrom(actions) {
    const intents = [
      { move: input.move(1), jump: Boolean(actions & ACTION_JUMP1), block: input.blocking(1), attack: null },
      { move: input.move(2), jump: Boolean(actions & ACTION_JUMP2), block: input.blocking(2), attack: null },
    ];
    if (actions & ACTION_JAB1) intents[0].attack = 'jab';
    else if (actions & ACTION_KICK1) intents[0].attack = 'kick';
    else if (actions & ACTION_SPECIAL1) intents[0].attack = 'special';
    if (actions & ACTION_JAB2) intents[1].attack = 'jab';
    else if (actions & ACTION_KICK2) intents[1].attack = 'kick';
    else if (actions & ACTION_SPECIAL2) intents[1].attack = 'special';
    if (mouseJab[0]) { intents[0].attack = 'jab'; mouseJab[0] = false; }
    if (mouseJab[1]) { intents[1].attack = 'jab'; mouseJab[1] = false; }
    return intents;
  }

  function handleActions(actions) {
    if (actions & ACTION_MUTE) {
      const muted = sound.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & ACTION_START) startMatch();
    } else if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (roundEnding && (actions & ACTION_START)) {
        world.advance();
        roundEnding = false;
        if (world.state.matchWinner !== null) screen = SCREEN_OVER;
      }
    } else if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_START)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function step(actions) {
    const events = world.step(STEP, intentsFrom(actions));
    if (events & EVENT_HIT) sound.play('jab');
    if (events & EVENT_BLOCKED) sound.play('block');
    if (events & EVENT_SPECIAL) sound.play('special');
    if (events & EVENT_KO) sound.play('ko');
    if (events & EVENT_ROUND_END) {
      const state = world.state;
      if (events & EVENT_MATCH_END) {
        sound.play('win');
        screen = SCREEN_OVER;
        announce(`${state.fighters[state.matchWinner].name} wins the match ${state.fighters[0].wins} to ${state.fighters[1].wins}.`);
      } else {
        roundEnding = true;
        announce(state.winner === null ? 'Time. Draw round.' : `${state.fighters[state.winner].name} takes round ${state.round}. Press Space for the next round.`);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions0 = input.takeActions();
    let actions = actions0;
    handleActions(actions);
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step(actions);
        accumulator -= STEP;
        // Only the first step of the frame carries fresh one-shot presses.
        actions = 0;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Duel Arena. Bara versus Ombak. Press Space or click START DUEL.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
