// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 arena is scaled to fit the window and centred, the margin filled with
// the sky colour. Flat shapes and canvas text for the HUD and the panels, with
// thick outlines so every element reads at thumbnail size.
import { FIELD, FIGHTER, FONT, PALETTE, PROJECTILE, ROUND } from './config.js';
import { PHASE_ATTACK, PHASE_BLOCK, PHASE_HURT, PHASE_JUMP, PHASE_KO, PHASE_WALK } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const BAR = { width: 480, height: 30, top: 26 };
const BUTTONS = {
  start: { x: 490, y: 560, width: 300, height: 64, label: 'START DUEL' },
  rematch: { x: 490, y: 520, width: 300, height: 64, label: 'REMATCH' },
  pause: { x: 1212, y: 664, width: 56, height: 40, label: 'II' },
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 800) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function outlineText(ctx, str, x, y, size, color, align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 8);
  ctx.strokeStyle = '#1c1430';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawArena(state) {
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    // Dusk sky, low sun and far rooftops.
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(-12, -12, FIELD.width + 24, FIELD.groundY + 12);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(150, 320, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241d3a';
    for (let i = 0; i < 9; i += 1) {
      const w = 110 + ((i * 53) % 60);
      ctx.fillRect(i * 148 - 10, FIELD.groundY - 90 - ((i * 37) % 70), w, 200);
    }
    // Sandy ring floor with a painted circle.
    ctx.fillStyle = PALETTE.arenaFloor;
    ctx.fillRect(-12, FIELD.groundY, FIELD.width + 24, FIELD.height - FIELD.groundY + 12);
    ctx.fillStyle = PALETTE.arenaFloorDark;
    ctx.fillRect(-12, FIELD.groundY, FIELD.width + 24, 10);
    ctx.strokeStyle = PALETTE.ringLine;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(FIELD.width / 2, FIELD.groundY + 62, 430, 34, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawHealthBar(fighter, index) {
    const left = index === 0;
    const x = left ? 40 : FIELD.width - 40 - BAR.width;
    const ratio = Math.max(0, fighter.health / FIGHTER.health);
    ctx.fillStyle = PALETTE.healthBack;
    roundRect(ctx, x, BAR.top, BAR.width, BAR.height, 8);
    ctx.fill();
    ctx.fillStyle = ratio > 0.3 ? PALETTE.healthFull : PALETTE.healthLow;
    const inner = BAR.width - 8;
    const fillW = Math.max(0, inner * ratio);
    if (left) roundRect(ctx, x + 4, BAR.top + 4, fillW, BAR.height - 8, 5);
    else roundRect(ctx, x + 4 + (inner - fillW), BAR.top + 4, fillW, BAR.height - 8, 5);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    roundRect(ctx, x, BAR.top, BAR.width, BAR.height, 8);
    ctx.stroke();
    // Name, round pips and meter under the bar.
    text(ctx, fighter.name, left ? x + 4 : x + BAR.width - 4, BAR.top + BAR.height + 22, 26, PALETTE.text, left ? 'left' : 'right');
    for (let p = 0; p < ROUND.winsNeeded; p += 1) {
      ctx.beginPath();
      ctx.arc((left ? x + 14 : x + BAR.width - 14) + (left ? p * 30 : -p * 30), BAR.top + BAR.height + 52, 9, 0, Math.PI * 2);
      ctx.fillStyle = p < fighter.wins ? PALETTE.banner : '#4a4260';
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    const meterRatio = fighter.meter / FIGHTER.meterMax;
    ctx.fillStyle = PALETTE.healthBack;
    roundRect(ctx, x, BAR.top + BAR.height + 66, BAR.width, 12, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.meter;
    if (meterRatio > 0) roundRect(ctx, left ? x : x + BAR.width * (1 - meterRatio), BAR.top + BAR.height + 66, BAR.width * meterRatio, 12, 6);
    ctx.fill();
    text(ctx, 'SPECIAL READY', left ? x + 4 : x + BAR.width - 4, BAR.top + BAR.height + 92, 15, fighter.meter >= 30 ? PALETTE.meter : PALETTE.muted, left ? 'left' : 'right');
  }

  function drawHud(state) {
    drawHealthBar(state.fighters[0], 0);
    drawHealthBar(state.fighters[1], 1);
    // Round clock in the middle.
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, FIELD.width / 2 - 52, 14, 104, 64, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    roundRect(ctx, FIELD.width / 2 - 52, 14, 104, 64, 12);
    ctx.stroke();
    text(ctx, String(Math.ceil(state.clock)), FIELD.width / 2, 47, 40, PALETTE.text);
    text(ctx, `ROUND ${state.round}`, FIELD.width / 2, 100, 20, PALETTE.muted);
    // Pause button, top right.
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, BUTTONS.pause.x, BUTTONS.pause.y, BUTTONS.pause.width, BUTTONS.pause.height, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, BUTTONS.pause.x, BUTTONS.pause.y, BUTTONS.pause.width, BUTTONS.pause.height, 8);
    ctx.stroke();
    text(ctx, BUTTONS.pause.label, BUTTONS.pause.x + BUTTONS.pause.width / 2, BUTTONS.pause.y + 21, 18, PALETTE.text);
  }

  /** One fighter, drawn from shapes: head, torso, limbs and a coloured crest. */
  function drawFighter(fighter, index) {
    const colors = index === 0
      ? { main: PALETTE.bara, dark: PALETTE.baraDark, trim: PALETTE.baraTrim }
      : { main: PALETTE.ombak, dark: PALETTE.ombakDark, trim: PALETTE.ombakTrim };
    const feetY = FIELD.groundY - fighter.y;
    const cx = fighter.x;
    const dir = fighter.facing;
    const bob = fighter.phase === PHASE_WALK ? Math.sin(fighter.walkCycle) * 4 : Math.sin(fighter.phaseTime * 3) * 2;
    const flash = fighter.flash > 0;
    const body = flash ? '#ffffff' : colors.main;
    const dark = flash ? '#ffffff' : colors.dark;

    ctx.save();
    if (fighter.phase === PHASE_KO) {
      // Fallen flat on the sand.
      ctx.translate(cx, FIELD.groundY - 14);
      ctx.rotate(dir * 0.06);
      ctx.fillStyle = dark;
      roundRect(ctx, -70, -16, 140, 28, 12);
      ctx.fill();
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(dir * 78, -8, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1c1430';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(dir * 70, -16);
      ctx.lineTo(dir * 86, -2);
      ctx.moveTo(dir * 86, -16);
      ctx.lineTo(dir * 70, -2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const hipY = feetY - 78 + bob * 0.3;
    const shoulderY = feetY - 122 + bob;
    const headY = feetY - 138 + bob;
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#1c1430';
    ctx.lineCap = 'round';

    // Legs: a planted stance, or tucked while jumping.
    const legSwing = fighter.phase === PHASE_WALK ? Math.sin(fighter.walkCycle) * 14 : 0;
    const legLift = fighter.phase === PHASE_JUMP ? 26 : 0;
    ctx.beginPath();
    ctx.moveTo(cx - 6, hipY);
    ctx.lineTo(cx - 20 + legSwing, feetY - legLift);
    ctx.moveTo(cx + 6, hipY);
    ctx.lineTo(cx + 20 - legSwing, feetY - legLift * 0.6);
    ctx.strokeStyle = dark;
    ctx.lineWidth = 13;
    ctx.stroke();

    // Torso.
    ctx.fillStyle = body;
    roundRect(ctx, cx - 26, shoulderY, 52, 52, 12);
    ctx.fill();
    ctx.strokeStyle = '#1c1430';
    ctx.lineWidth = 4;
    roundRect(ctx, cx - 26, shoulderY, 52, 52, 12);
    ctx.stroke();
    // Belt with the fighter's trim colour.
    ctx.fillStyle = colors.trim;
    ctx.fillRect(cx - 26, hipY - 10, 52, 10);

    // Head with a crest: flame tuft for Bara, wave crest for Ombak.
    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath();
    ctx.arc(cx, headY, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1c1430';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, headY, 21, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = colors.trim;
    ctx.beginPath();
    if (index === 0) {
      ctx.moveTo(cx - 16, headY - 14);
      ctx.lineTo(cx - 4, headY - 36);
      ctx.lineTo(cx + 4, headY - 20);
      ctx.lineTo(cx + 14, headY - 34);
      ctx.lineTo(cx + 18, headY - 10);
    } else {
      ctx.moveTo(cx - 18, headY - 12);
      ctx.quadraticCurveTo(cx, headY - 38, cx + 18, headY - 12);
      ctx.quadraticCurveTo(cx, headY - 22, cx - 18, headY - 12);
    }
    ctx.closePath();
    ctx.fill();
    // Eyes look toward the opponent.
    ctx.fillStyle = '#1c1430';
    ctx.beginPath();
    ctx.arc(cx + dir * 8, headY - 2, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Arms: guard, jab, kick pose, block shield or hurt flail.
    const guardY = shoulderY + 22;
    ctx.strokeStyle = dark;
    ctx.lineWidth = 12;
    if (fighter.phase === PHASE_ATTACK && fighter.attack === 'jab') {
      const reach = 34 + Math.min(1, fighter.attackTime / 0.07) * 40;
      ctx.beginPath();
      ctx.moveTo(cx + dir * 10, guardY);
      ctx.lineTo(cx + dir * reach, guardY - 4);
      ctx.stroke();
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(cx + dir * (reach + 6), guardY - 4, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1c1430';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx + dir * (reach + 6), guardY - 4, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = dark;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(cx - dir * 10, guardY + 4);
      ctx.lineTo(cx - dir * 22, guardY + 16);
      ctx.stroke();
    } else if (fighter.phase === PHASE_ATTACK && fighter.attack === 'kick') {
      const lift = Math.min(1, fighter.attackTime / 0.15);
      ctx.beginPath();
      ctx.moveTo(cx + dir * 8, hipY - 6);
      ctx.lineTo(cx + dir * (30 + lift * 62), hipY - 34 - lift * 8);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - dir * 10, guardY);
      ctx.lineTo(cx - dir * 24, guardY + 14);
      ctx.stroke();
    } else if (fighter.phase === PHASE_ATTACK && fighter.attack === 'special') {
      const glow = Math.min(1, fighter.attackTime / 0.24);
      ctx.fillStyle = colors.trim;
      ctx.globalAlpha = 0.35 + glow * 0.6;
      ctx.beginPath();
      ctx.arc(cx + dir * 30, guardY, 14 + glow * 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(cx + dir * 10, guardY);
      ctx.lineTo(cx + dir * 34, guardY);
      ctx.stroke();
    } else if (fighter.phase === PHASE_BLOCK) {
      ctx.strokeStyle = colors.trim;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(cx + dir * 26, shoulderY + 26, 34, -Math.PI / 2.4, Math.PI / 2.4);
      ctx.stroke();
    } else if (fighter.phase === PHASE_HURT) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * 10, guardY);
      ctx.lineTo(cx + dir * 30, guardY - 22);
      ctx.moveTo(cx - dir * 10, guardY);
      ctx.lineTo(cx - dir * 28, guardY - 18);
      ctx.stroke();
    } else {
      // Guard: both fists up in front.
      ctx.beginPath();
      ctx.moveTo(cx + dir * 8, guardY);
      ctx.lineTo(cx + dir * 26, guardY - 10);
      ctx.moveTo(cx - dir * 8, guardY + 6);
      ctx.lineTo(cx + dir * 14, guardY + 12);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawProjectiles(state) {
    for (const p of state.projectiles) {
      if (!p.alive) continue;
      const colors = p.owner === 0
        ? { main: PALETTE.bara, trim: PALETTE.baraTrim }
        : { main: PALETTE.ombak, trim: PALETTE.ombakTrim };
      ctx.fillStyle = colors.main;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, PROJECTILE.width / 2 + 8, PROJECTILE.height / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = colors.trim;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, PROJECTILE.width / 2, PROJECTILE.height / 2 - 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1c1430';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, PROJECTILE.width / 2 + 8, PROJECTILE.height / 2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawBanner(state) {
    if (state.bannerTime <= 0) return;
    const alpha = Math.min(1, state.bannerTime / 0.3, (state.bannerTotal - state.bannerTime) / 0.15 + 0.4);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.fillStyle = 'rgba(20, 14, 36, 0.55)';
    ctx.fillRect(0, 268, FIELD.width, 120);
    outlineText(ctx, state.banner, FIELD.width / 2, 328, 64, PALETTE.banner);
    ctx.restore();
  }

  function drawButton(button, label) {
    ctx.fillStyle = PALETTE.banner;
    roundRect(ctx, button.x, button.y, button.width, button.height, 12);
    ctx.fill();
    ctx.strokeStyle = '#1c1430';
    ctx.lineWidth = 4;
    roundRect(ctx, button.x, button.y, button.width, button.height, 12);
    ctx.stroke();
    text(ctx, label, button.x + button.width / 2, button.y + button.height / 2 + 1, 30, '#1c1430');
  }

  function drawTitle(state) {
    drawArena(state);
    // The two fighters face off behind the panel, mid-stance.
    drawFighter(state.fighters[0], 0);
    drawFighter(state.fighters[1], 1);
    ctx.fillStyle = 'rgba(20, 14, 36, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    outlineText(ctx, 'DUEL ARENA', FIELD.width / 2, 108, 92, PALETTE.banner);
    text(ctx, 'BARA  vs  OMBAK  —  a two-player fighting duel', FIELD.width / 2, 172, 30, PALETTE.text);
    text(ctx, 'Best of 3 rounds  •  60 seconds a round  •  first to 2 round wins takes the match', FIELD.width / 2, 212, 22, PALETTE.muted);
    // Controls, two columns.
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 190, 248, 420, 250, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    roundRect(ctx, 190, 248, 420, 250, 14);
    ctx.stroke();
    text(ctx, 'PLAYER 1 — BARA', 400, 282, 26, PALETTE.baraTrim);
    const p1 = ['A / D — move', 'W — jump', 'S — block', 'F — jab (fast, close)', 'G — kick (mid range)', 'H — special (30 meter)'];
    p1.forEach((line, i) => text(ctx, line, 400, 316 + i * 28, 20, PALETTE.text, 'center', 600));
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 670, 248, 420, 250, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    roundRect(ctx, 670, 248, 420, 250, 14);
    ctx.stroke();
    text(ctx, 'PLAYER 2 — OMBAK', 880, 282, 26, PALETTE.ombakTrim);
    const p2 = ['◀ / ▶ — move', '▲ — jump', '▼ — block', 'K — jab (fast, close)', 'L — kick (mid range)', '; — special (30 meter)'];
    p2.forEach((line, i) => text(ctx, line, 880, 316 + i * 28, 20, PALETTE.text, 'center', 600));
    drawButton(BUTTONS.start, BUTTONS.start.label);
    text(ctx, 'Mouse: click START, or click a fighter mid-fight to jab  •  P pause  •  M mute', FIELD.width / 2, 652, 20, PALETTE.muted, 'center', 600);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(20, 14, 36, 0.78)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    outlineText(ctx, 'PAUSED', FIELD.width / 2, 300, 80, PALETTE.text);
    text(ctx, 'Press P or click anywhere to resume', FIELD.width / 2, 380, 26, PALETTE.muted);
  }

  function drawOver(state) {
    ctx.fillStyle = 'rgba(20, 14, 36, 0.82)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const winner = state.matchWinner === null ? null : state.fighters[state.matchWinner];
    if (winner) {
      outlineText(ctx, `${winner.name} WINS!`, FIELD.width / 2, 250, 88, PALETTE.banner);
      text(ctx, `Final score — BARA ${state.fighters[0].wins} : ${state.fighters[1].wins} OMBAK`, FIELD.width / 2, 330, 30, PALETTE.text);
    } else {
      outlineText(ctx, 'DRAW', FIELD.width / 2, 250, 88, PALETTE.text);
    }
    text(ctx, 'Two fighters, one arena, no mercy — rematch?', FIELD.width / 2, 380, 24, PALETTE.muted);
    drawButton(BUTTONS.rematch, BUTTONS.rematch.label);
    text(ctx, 'Press Space or click REMATCH to play again', FIELD.width / 2, 622, 20, PALETTE.muted, 'center', 600);
  }

  /** Paint one frame. `best` is unused here (no stored best in a duel) and kept for the loop's shape. */
  function draw(state, screen) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    if (screen === SCREEN_TITLE) {
      drawTitle(state);
      return;
    }
    drawArena(state);
    drawProjectiles(state);
    drawFighter(state.fighters[0], 0);
    drawFighter(state.fighters[1], 1);
    drawHud(state);
    if (screen === SCREEN_PLAY) drawBanner(state);
    if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state);
  }

  return { draw, buttons: BUTTONS };
}
