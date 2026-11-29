// The duel's rules and state, with no drawing and no browser in it: two fighters,
// their health, meter and round wins, the moves they throw, projectiles, the round
// clock and the best-of-3 match. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react (sounds, announcements) without
// the world knowing about screens or sound.
import { BLOCK, FIELD, FIGHTER, HITSTOP, MOVES, PROJECTILE, ROUND } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCKED = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND_END = 8;
export const EVENT_MATCH_END = 16;
export const EVENT_SPECIAL = 32;

export const PHASE_IDLE = 'idle';
export const PHASE_WALK = 'walk';
export const PHASE_JUMP = 'jump';
export const PHASE_ATTACK = 'attack';
export const PHASE_HURT = 'hurt';
export const PHASE_BLOCK = 'block';
export const PHASE_KO = 'ko';

const ATTACK_NAMES = ['jab', 'kick', 'special'];

/** A fighter's live state. x is the centre of the feet; y is the feet's height above the ground. */
function makeFighter(name, facing, x) {
  return {
    name, facing, x, y: 0, vx: 0, vy: 0,
    health: FIGHTER.health, meter: 0, wins: 0,
    phase: PHASE_IDLE, phaseTime: 0,
    attack: null, attackTime: 0, attackLanded: false,
    hurtTime: 0, blockStun: 0, onGround: true,
    flash: 0, walkCycle: 0,
  };
}

export function createWorld() {
  const fighters = [makeFighter('BARA', 1, 380), makeFighter('OMBAK', -1, 900)];
  const projectiles = [];
  const state = {
    fighters, projectiles,
    round: 1, clock: ROUND.seconds, clockRunning: false,
    banner: '', bannerTime: 0, bannerTotal: 0,
    hitstop: 0, shake: 0,
    winner: null, matchWinner: null,
    intro: 0,
  };

  function resetRound() {
    fighters[0].x = 380; fighters[1].x = 900;
    for (const f of fighters) {
      f.y = 0; f.vx = 0; f.vy = 0; f.health = FIGHTER.health; f.meter = 0;
      f.phase = PHASE_IDLE; f.phaseTime = 0; f.attack = null; f.hurtTime = 0; f.blockStun = 0;
      f.onGround = true; f.flash = 0;
    }
    projectiles.length = 0;
    state.clock = ROUND.seconds;
    state.clockRunning = false;
    state.winner = null;
    state.intro = 1.4;
    showBanner(`ROUND ${state.round}`, 1.4);
  }

  function resetMatch() {
    fighters[0].wins = 0; fighters[1].wins = 0;
    state.round = 1;
    state.matchWinner = null;
    resetRound();
  }

  function showBanner(text, seconds) {
    state.banner = text;
    state.bannerTime = seconds;
    state.bannerTotal = seconds;
  }

  function startAttack(fighter, moveName) {
    const move = MOVES[moveName];
    if (moveName === 'special' && fighter.meter < move.meterCost) return false;
    if (moveName === 'special') fighter.meter -= move.meterCost;
    fighter.attack = moveName;
    fighter.attackTime = 0;
    fighter.attackLanded = false;
    fighter.phase = PHASE_ATTACK;
    fighter.phaseTime = 0;
    fighter.vx = 0;
    return true;
  }

  /** The attack's hit box while its active phase runs, or null outside it. */
  function attackBox(fighter) {
    if (fighter.attack === null) return null;
    const move = MOVES[fighter.attack];
    if (fighter.attackTime < move.startup || fighter.attackTime >= move.startup + move.active) return null;
    if (fighter.attack === 'special') return null;
    const front = fighter.x + fighter.facing * (FIGHTER.width / 2);
    const left = fighter.facing === 1 ? front : front - move.reach;
    return { x: left, y: FIELD.groundY - FIGHTER.height - fighter.y, width: move.reach, height: 96 };
  }

  function bodyBox(fighter) {
    return {
      x: fighter.x - FIGHTER.width / 2,
      y: FIELD.groundY - FIGHTER.height - fighter.y,
      width: FIGHTER.width,
      height: FIGHTER.height,
    };
  }

  function overlaps(a, b) {
    return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
  }

  function applyHit(attacker, defender, damage, knockback, meterGain) {
    let dealt = damage;
    let events = 0;
    if (defender.phase === PHASE_BLOCK && defender.onGround) {
      dealt = Math.max(1, Math.round(damage * BLOCK.damageFactor));
      defender.meter = Math.min(FIGHTER.meterMax, defender.meter + BLOCK.meterGain);
      defender.blockStun = 0.18;
      events |= EVENT_BLOCKED;
    } else {
      defender.phase = PHASE_HURT;
      defender.phaseTime = 0;
      defender.hurtTime = 0.28;
      defender.attack = null;
      defender.attackTime = 0;
      defender.vx = attacker.facing * knockback;
      defender.flash = 0.18;
      events |= EVENT_HIT;
    }
    defender.health = Math.max(0, defender.health - dealt);
    attacker.meter = Math.min(FIGHTER.meterMax, attacker.meter + meterGain);
    state.hitstop = HITSTOP;
    state.shake = 7;
    return events;
  }

  function endRound(winnerIndex) {
    state.clockRunning = false;
    state.winner = winnerIndex;
    if (winnerIndex !== null) fighters[winnerIndex].wins += 1;
    let events = EVENT_ROUND_END;
    if (winnerIndex !== null && fighters[winnerIndex].wins >= ROUND.winsNeeded) {
      state.matchWinner = winnerIndex;
      showBanner(`${fighters[winnerIndex].name} WINS THE MATCH!`, 3);
      events |= EVENT_MATCH_END;
    } else if (winnerIndex !== null) {
      showBanner(`K.O.! ${fighters[winnerIndex].name} TAKES ROUND ${state.round}`, 2.2);
      events |= EVENT_KO;
    } else {
      showBanner('TIME! DRAW ROUND', 2.2);
    }
    for (const f of fighters) {
      f.flash = 0;
      if (f.health <= 0) { f.phase = PHASE_KO; f.phaseTime = 0; }
      else if (f.phase !== PHASE_KO) { f.phase = PHASE_IDLE; f.phaseTime = 0; }
      f.attack = null;
    }
    return events;
  }

  /**
   * One fixed step. `moves` is an array of two per-fighter intents:
   * { move: -1|0|1, jump, block, attack: 'jab'|'kick'|'special'|null }.
   * The round only counts down once the intro banner has cleared.
   */
  function step(dt, moves) {
    let events = 0;
    if (state.bannerTime > 0) state.bannerTime = Math.max(0, state.bannerTime - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 40);
    if (state.hitstop > 0) {
      state.hitstop = Math.max(0, state.hitstop - dt);
      return 0;
    }
    // The intro banner holds the fighters still, then the fight starts.
    if (state.intro > 0) {
      state.intro = Math.max(0, state.intro - dt);
      if (state.intro === 0) {
        state.clockRunning = true;
        showBanner('FIGHT!', 0.7);
      }
      return 0;
    }
    if (state.matchWinner !== null || state.winner !== null) return 0;

    if (state.clockRunning) {
      state.clock = Math.max(0, state.clock - dt);
      if (state.clock === 0) {
        const [a, b] = fighters;
        const winner = a.health === b.health ? null : (a.health > b.health ? 0 : 1);
        return endRound(winner);
      }
    }

    for (let i = 0; i < 2; i += 1) {
      const f = fighters[i];
      const foe = fighters[1 - i];
      const intent = moves[i];
      if (f.flash > 0) f.flash = Math.max(0, f.flash - dt);
      if (f.hurtTime > 0) f.hurtTime = Math.max(0, f.hurtTime - dt);
      if (f.blockStun > 0) f.blockStun = Math.max(0, f.blockStun - dt);
      f.phaseTime += dt;

      // Face the opponent while standing on the ground.
      if (f.onGround && f.phase !== PHASE_KO) f.facing = foe.x >= f.x ? 1 : -1;

      const busy = f.phase === PHASE_ATTACK || f.hurtTime > 0 || f.blockStun > 0 || f.phase === PHASE_KO;
      if (!busy && f.onGround) {
        if (intent.block && f.phase !== PHASE_BLOCK) { f.phase = PHASE_BLOCK; f.phaseTime = 0; }
        else if (!intent.block && f.phase === PHASE_BLOCK) { f.phase = PHASE_IDLE; f.phaseTime = 0; }
      }
      if (!busy && intent.attack && f.onGround) {
        if (startAttack(f, intent.attack) && intent.attack === 'special') events |= EVENT_SPECIAL;
      }
      if (!busy && intent.jump && f.onGround) {
        f.vy = FIGHTER.jumpSpeed;
        f.onGround = false;
        f.phase = PHASE_JUMP;
        f.phaseTime = 0;
      }
      if (!busy && f.onGround && f.phase !== PHASE_BLOCK) {
        f.vx = intent.move * FIGHTER.walkSpeed;
        if (intent.move !== 0) {
          if (f.phase !== PHASE_WALK) { f.phase = PHASE_WALK; f.phaseTime = 0; }
          f.walkCycle += dt * 9;
        } else if (f.phase === PHASE_WALK) {
          f.phase = PHASE_IDLE; f.phaseTime = 0;
        }
      } else if (!f.onGround) {
        f.vx = intent.move * FIGHTER.walkSpeed * 0.85;
      }

      // Attack timing: the special launches its projectile at the end of wind-up.
      if (f.phase === PHASE_ATTACK && f.attack !== null) {
        const move = MOVES[f.attack];
        f.attackTime += dt;
        if (f.attack === 'special' && !f.attackLanded && f.attackTime >= move.startup) {
          f.attackLanded = true;
          projectiles.push({
            x: f.x + f.facing * (FIGHTER.width / 2 + PROJECTILE.width / 2),
            y: FIELD.groundY - 96 - f.y,
            vx: f.facing * PROJECTILE.speed,
            owner: i,
            alive: true,
          });
        }
        if (f.attackTime >= move.startup + move.active + move.recovery) {
          f.attack = null;
          f.phase = PHASE_IDLE;
          f.phaseTime = 0;
        }
      }
      if (f.hurtTime === 0 && f.phase === PHASE_HURT) { f.phase = PHASE_IDLE; f.phaseTime = 0; }

      // Gravity and the floor.
      if (!f.onGround) {
        f.vy -= FIGHTER.gravity * dt;
        f.y += f.vy * dt;
        if (f.y <= 0) {
          f.y = 0; f.vy = 0; f.onGround = true;
          if (f.phase === PHASE_JUMP) { f.phase = PHASE_IDLE; f.phaseTime = 0; }
        }
      }
      f.x += f.vx * dt;
      if (f.phase !== PHASE_ATTACK && f.hurtTime === 0) f.vx *= 0.8;
      if (Math.abs(f.vx) < 4) f.vx = 0;

      // Keep the fighters inside the arena and apart from each other.
      f.x = Math.min(FIELD.width - 70 - FIGHTER.width / 2, Math.max(70 + FIGHTER.width / 2, f.x));
    }

    // The fighters cannot pass through each other.
    const [a, b] = fighters;
    const gap = (a.x - b.x) * (a.x >= b.x ? 1 : -1);
    const minGap = FIGHTER.width * 0.95;
    if (gap < minGap && Math.abs(a.y - b.y) < FIGHTER.height * 0.7) {
      const push = (minGap - gap) / 2;
      const dir = a.x >= b.x ? 1 : -1;
      a.x += dir * push;
      b.x -= dir * push;
    }

    // Melee hits land once per swing.
    for (let i = 0; i < 2; i += 1) {
      const f = fighters[i];
      const foe = fighters[1 - i];
      if (f.attack === null || f.attackLanded || f.attack === 'special') continue;
      const box = attackBox(f);
      if (box === null || foe.phase === PHASE_KO) continue;
      if (overlaps(box, bodyBox(foe))) {
        f.attackLanded = true;
        const move = MOVES[f.attack];
        events |= applyHit(f, foe, move.damage, move.knockback, move.meterGain);
        if (foe.health <= 0) return events | endRound(i);
      }
    }

    // Projectiles fly until they hit the foe or leave the arena.
    for (const p of projectiles) {
      if (!p.alive) continue;
      p.x += p.vx * dt;
      const box = { x: p.x - PROJECTILE.width / 2, y: p.y - PROJECTILE.height / 2, width: PROJECTILE.width, height: PROJECTILE.height };
      const foe = fighters[1 - p.owner];
      if (foe.phase !== PHASE_KO && overlaps(box, bodyBox(foe))) {
        p.alive = false;
        events |= applyHit(fighters[p.owner], foe, PROJECTILE.damage, PROJECTILE.knockback, 6);
        if (foe.health <= 0) return events | endRound(p.owner);
      } else if (p.x < -80 || p.x > FIELD.width + 80) {
        p.alive = false;
      }
    }

    return events;
  }

  /** Move to the next round after a round ends, or restart the match after it ends. */
  function advance() {
    if (state.matchWinner !== null) {
      resetMatch();
    } else if (state.winner !== null) {
      state.round += 1;
      resetRound();
    }
  }

  resetMatch();
  return { state, step, advance, resetMatch, bodyBox, attackBox };
}
