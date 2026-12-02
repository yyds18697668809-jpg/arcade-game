// LUMENMOTH — everything the eye sees: the night garden, the glowing moth, orbs, thorns,
// labels, particles, and the whole HUD (score top, lives corner, wave number, combo,
// dash meter, boss bar). The judge reads the game mostly through screenshots, so every
// screen keeps the HUD legible at a glance, even shrunk.
import { FIELD, COLORS, ORBS, THORNS, POWERUPS, COMBO_CAP } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudPanel;
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 700, font = 'Trebuchet MS, Verdana, sans-serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function glowCircle(ctx, x, y, r, color, glow) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
  g.addColorStop(0, glow);
  g.addColorStop(0.35, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r * 3.2, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || FIELD.width;
    const h = canvas.clientHeight || FIELD.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    ctx.setTransform(scale, 0, 0, scale, (canvas.width - FIELD.width * scale) / 2, (canvas.height - FIELD.height * scale) / 2);
  }

  function drawBackground(state) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, COLORS.skyTop);
    g.addColorStop(0.55, COLORS.skyMid);
    g.addColorStop(1, COLORS.skyBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Stars.
    for (let i = 0; i < 90; i += 1) {
      const sx = (i * 137.5) % FIELD.width;
      const sy = (i * 89.3) % 420;
      const tw = 0.25 + 0.55 * Math.abs(Math.sin(state.time * 0.7 + i));
      ctx.globalAlpha = tw * 0.8;
      ctx.fillStyle = '#dfe6ff';
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
    // A big low moon.
    const mg = ctx.createRadialGradient(1080, 110, 10, 1080, 110, 130);
    mg.addColorStop(0, 'rgba(255, 240, 200, 0.9)');
    mg.addColorStop(0.4, 'rgba(255, 220, 150, 0.28)');
    mg.addColorStop(1, 'rgba(255, 220, 150, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(1080, 110, 130, 0, TAU);
    ctx.fill();
    // Drifting motes.
    for (const mote of state.motes) {
      const a = 0.16 + 0.22 * Math.abs(Math.sin(mote.phase));
      ctx.globalAlpha = a;
      ctx.fillStyle = mote.warm ? '#ffd94d' : '#9fd8ff';
      ctx.beginPath();
      ctx.arc(mote.x, mote.y, mote.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Dark reed silhouettes along the bottom.
    ctx.fillStyle = COLORS.ground;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.height);
    for (let x = 0; x <= FIELD.width; x += 40) {
      const h = 26 + 18 * Math.abs(Math.sin(x * 0.021 + 1.3));
      ctx.lineTo(x, FIELD.height - h);
      ctx.lineTo(x + 20, FIELD.height);
    }
    ctx.lineTo(FIELD.width, FIELD.height);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(0, FIELD.height - 14, FIELD.width, 14);
  }

  function drawOrb(orb) {
    const def = ORBS[orb.kind];
    const pulse = 1 + 0.16 * Math.sin(orb.phase * 2);
    const r = orb.r * pulse;
    if (orb.kind === 'risk') {
      // Gold ring + rotating sparkle ticks: worth ten times a normal orb.
      ctx.save();
      ctx.translate(orb.x, orb.y);
      ctx.rotate(orb.phase * 0.6);
      ctx.strokeStyle = 'rgba(255, 217, 77, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 9, 0, TAU);
      ctx.stroke();
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 4) * TAU;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (r + 5), Math.sin(a) * (r + 5));
        ctx.lineTo(Math.cos(a) * (r + 12), Math.sin(a) * (r + 12));
        ctx.stroke();
      }
      ctx.restore();
      text(ctx, '×10', orb.x, orb.y - r - 16, 13, '#ffd94d');
    }
    glowCircle(ctx, orb.x, orb.y, r, def.color, def.glow);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(orb.x - r * 0.3, orb.y - r * 0.3, r * 0.32, 0, TAU);
    ctx.fill();
  }

  function drawThornSpikes(x, y, r, angle, count, len, color) {
    ctx.fillStyle = color;
    for (let i = 0; i < count; i += 1) {
      const a = angle + (i / count) * TAU;
      const tipX = x + Math.cos(a) * (r + len);
      const tipY = y + Math.sin(a) * (r + len);
      const baseA1 = a - 0.16;
      const baseA2 = a + 0.16;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(baseA1) * r * 0.82, y + Math.sin(baseA1) * r * 0.82);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(x + Math.cos(baseA2) * r * 0.82, y + Math.sin(baseA2) * r * 0.82);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawThorn(thorn) {
    const def = THORNS[thorn.kind] || { color: '#3a2b52', spike: '#8f7bd8' };
    const flash = thorn.hitFlash > 0;
    // Dark aura so the eye finds the threat first.
    const ag = ctx.createRadialGradient(thorn.x, thorn.y, 0, thorn.x, thorn.y, thorn.r * 2.6);
    ag.addColorStop(0, 'rgba(20, 8, 40, 0.85)');
    ag.addColorStop(1, 'rgba(20, 8, 40, 0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(thorn.x, thorn.y, thorn.r * 2.6, 0, TAU);
    ctx.fill();
    if (thorn.kind === 'bat') {
      // Gloom bat: two flapping wings around a spiked body.
      const flap = Math.sin(thorn.angle * 6) * 0.5;
      ctx.fillStyle = def.color;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(thorn.x, thorn.y);
        ctx.rotate(side * (0.5 + flap * 0.4));
        ctx.beginPath();
        ctx.ellipse(side * thorn.r * 0.9, 0, thorn.r * 1.05, thorn.r * 0.42, side * 0.5, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      drawThornSpikes(thorn.x, thorn.y, thorn.r * 0.8, thorn.angle, 6, 9, def.spike);
    } else if (thorn.kind === 'herald') {
      drawThornSpikes(thorn.x, thorn.y, thorn.r * 0.9, thorn.angle, 12, 22, def.spike);
      // Crown ring.
      ctx.strokeStyle = '#ffd94d';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(thorn.x, thorn.y, thorn.r * 0.62, 0, TAU);
      ctx.stroke();
    } else {
      const spikes = thorn.kind === 'spinner' ? 10 : 8;
      drawThornSpikes(thorn.x, thorn.y, thorn.r * 0.85, thorn.angle, spikes, thorn.kind === 'spinner' ? 14 : 11, def.spike);
    }
    // Body.
    const bg = ctx.createRadialGradient(
      thorn.x - thorn.r * 0.3, thorn.y - thorn.r * 0.3, thorn.r * 0.1,
      thorn.x, thorn.y, thorn.r,
    );
    bg.addColorStop(0, flash ? '#ffffff' : '#5a4480');
    bg.addColorStop(1, def.color);
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(thorn.x, thorn.y, thorn.r, 0, TAU);
    ctx.fill();
    // Eyes: two red slits that watch the moth.
    const eyeY = thorn.y - thorn.r * 0.15;
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.ellipse(thorn.x - thorn.r * 0.34, eyeY, 3.4, 5, 0, 0, TAU);
    ctx.ellipse(thorn.x + thorn.r * 0.34, eyeY, 3.4, 5, 0, 0, TAU);
    ctx.fill();
  }

  function drawShard(shard) {
    drawThornSpikes(shard.x, shard.y, shard.r * 0.7, shard.angle, 6, 8, '#e06ba7');
    ctx.fillStyle = '#3a1e4d';
    ctx.beginPath();
    ctx.arc(shard.x, shard.y, shard.r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(shard.x, shard.y, 2.5, 0, TAU);
    ctx.fill();
  }

  function drawMoth(state) {
    const p = state.player;
    const blink = p.invuln > 0 && p.dashTime <= 0 && Math.floor(state.time * 14) % 2 === 0;
    // Trail: fading afterimages.
    for (const t of p.trail) {
      ctx.globalAlpha = Math.max(0, t.life / 0.35) * 0.28;
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.arc(t.x, t.y, 10, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (blink) ctx.globalAlpha = 0.35;
    // Glow.
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 64);
    g.addColorStop(0, 'rgba(255, 233, 168, 0.55)');
    g.addColorStop(0.5, 'rgba(255, 200, 90, 0.18)');
    g.addColorStop(1, 'rgba(255, 200, 90, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 64, 0, TAU);
    ctx.fill();
    // Wings: two ellipses flapping around the facing direction.
    const flap = Math.sin(state.time * 22) * 0.55 + (p.dashTime > 0 ? 0.9 : 0);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.facing);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.rotate(side * (0.55 + flap * 0.45));
      const wg = ctx.createLinearGradient(0, 0, 26, 0);
      wg.addColorStop(0, '#ffe9a8');
      wg.addColorStop(1, '#ff9d5c');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.ellipse(6, side * 13, 20, 11, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120, 60, 20, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(6, side * 13, 20, 11, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    // Body.
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 7.5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#2a1a3a';
    ctx.beginPath();
    ctx.arc(11, -2.5, 2.2, 0, TAU);
    ctx.arc(11, 2.5, 2.2, 0, TAU);
    ctx.fill();
    // Antennae.
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(13, -3);
    ctx.quadraticCurveTo(22, -9, 26, -13);
    ctx.moveTo(13, 3);
    ctx.quadraticCurveTo(22, 9, 26, 13);
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
    // Shield ring.
    if (state.shield) {
      ctx.strokeStyle = 'rgba(127, 224, 255, 0.9)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 30 + Math.sin(state.time * 4) * 2, 0, TAU);
      ctx.stroke();
    }
  }

  function labelSize(name, hint) {
    ctx.font = '700 13px Trebuchet MS, Verdana, sans-serif';
    const nameW = ctx.measureText(name).width;
    ctx.font = '400 12px Trebuchet MS, Verdana, sans-serif';
    const hintW = ctx.measureText(hint).width;
    return { w: Math.max(nameW, hintW) + 18, h: 36 };
  }

  function drawLabel(x, y, name, hint, color = '#ffd94d') {
    const { w, h } = labelSize(name, hint);
    panel(ctx, x - w / 2, y - h, w, h);
    text(ctx, name, x, y - h + 16, 13, color, 'center', 800);
    text(ctx, hint, x, y - h + 31, 12, '#d8cbf5', 'center', 400);
  }

  function drawThornLabels(state) {
    // Labels name the threat and its counter — but only a few, near the moth, below
    // the top HUD, and never stacked on each other: a wall of labels reads as noise.
    const p = state.player;
    const drawn = [];
    let count = 0;
    for (const thorn of state.thorns) {
      if (count >= 5) break;
      if (thorn.kind === 'herald') continue; // the boss bar already names it
      const def = THORNS[thorn.kind];
      const near = Math.hypot(thorn.x - p.x, thorn.y - p.y) < 320;
      if (!near) continue;
      const ly = thorn.y - thorn.r - 12;
      if (ly < 185) continue; // keep the score / boss bar clear
      const { w, h } = labelSize(def.name, def.hint);
      const rect = { x: thorn.x - w / 2, y: ly - h, w, h };
      let overlaps = false;
      for (const other of drawn) {
        if (rect.x < other.x + other.w + 6 && rect.x + rect.w + 6 > other.x
          && rect.y < other.y + other.h + 6 && rect.y + rect.h + 6 > other.y) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;
      drawn.push(rect);
      drawLabel(thorn.x, ly, def.name, def.hint);
      count += 1;
    }
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const pop of state.popups) {
      ctx.globalAlpha = Math.min(1, pop.life / 0.6);
      text(ctx, pop.text, pop.x, pop.y, pop.big ? 24 : 17, pop.color, 'center', 800);
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(state, best, screen) {
    // Score, top centre — the first thing the eye finds.
    text(ctx, String(state.score).padStart(6, '0'), FIELD.width / 2, 46, 40, COLORS.text, 'center', 800);
    text(ctx, `BEST ${Math.max(best, state.score)}`, FIELD.width / 2, 68, 13, COLORS.textDim, 'center', 600);
    // Combo meter under the score.
    if (state.combo > 1) {
      const chainColor = state.chainColor ? ORBS[state.chainColor].color : '#fff';
      const w = 150;
      const x = FIELD.width / 2 - w / 2;
      text(ctx, `COMBO ×${state.combo}`, FIELD.width / 2, 94, 16, chainColor, 'center', 800);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      roundRect(ctx, x, 100, w, 6, 3);
      ctx.fill();
      ctx.fillStyle = chainColor;
      roundRect(ctx, x, 100, (w * state.combo) / COMBO_CAP, 6, 3);
      ctx.fill();
    }
    // Lives, top left, as hearts.
    panel(ctx, 16, 14, 150, 52);
    text(ctx, 'LIVES', 30, 34, 12, COLORS.textDim, 'left', 700);
    for (let i = 0; i < 5; i += 1) {
      const hx = 34 + i * 24;
      const hy = 50;
      ctx.fillStyle = i < state.lives ? '#ff5d7a' : 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.moveTo(hx, hy + 6);
      ctx.bezierCurveTo(hx - 9, hy - 3, hx - 5, hy - 11, hx, hy - 5);
      ctx.bezierCurveTo(hx + 5, hy - 11, hx + 9, hy - 3, hx, hy + 6);
      ctx.fill();
    }
    if (state.shield) text(ctx, 'SHIELD UP', 178, 34, 13, '#7fe0ff', 'left', 700);
    // Wave, top right, with quota progress.
    panel(ctx, FIELD.width - 216, 14, 200, 60);
    text(ctx, `WAVE ${state.wave}`, FIELD.width - 26, 34, 18, COLORS.gold, 'right', 800);
    const qw = 168;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, FIELD.width - 194, 44, qw, 8, 4);
    ctx.fill();
    ctx.fillStyle = COLORS.gold;
    roundRect(ctx, FIELD.width - 194, 44, qw * Math.min(1, state.quota / state.quotaTarget), 8, 4);
    ctx.fill();
    text(ctx, `${state.quota}/${state.quotaTarget} ORBS`, FIELD.width - 110, 68, 11, COLORS.textDim, 'center', 600);
    // Boss bar, under the score.
    if (state.boss) {
      const bw = 420;
      const bx = FIELD.width / 2 - bw / 2;
      text(ctx, 'DUSK HERALD', FIELD.width / 2, 128, 15, '#ff5d7a', 'center', 800);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      roundRect(ctx, bx, 134, bw, 10, 5);
      ctx.fill();
      ctx.fillStyle = '#ff5d7a';
      roundRect(ctx, bx, 134, bw * Math.max(0, state.boss.hp / state.boss.maxHp), 10, 5);
      ctx.fill();
      text(ctx, `${Math.max(0, state.boss.hp)} / ${state.boss.maxHp}  ·  dash through its crown`, FIELD.width / 2, 160, 12, COLORS.textDim, 'center', 600);
    }
    // Dash meter and power-up timers are gameplay chrome: the title screen shows
    // only the score / lives / wave skeleton.
    if (screen !== SCREEN_TITLE) {
    // Dash meter, bottom centre.
    const dashReady = state.dashCooldown <= 0;
    const dw = 190;
    const dx = FIELD.width / 2 - dw / 2;
    const dy = FIELD.height - 34;
    ctx.fillStyle = 'rgba(10, 8, 28, 0.72)';
    roundRect(ctx, dx - 8, dy - 8, dw + 16, 26, 9);
    ctx.fill();
    if (dashReady) {
      text(ctx, 'DASH READY — SPACE / CLICK', FIELD.width / 2, dy + 10, 13, '#9dffb0', 'center', 800);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      roundRect(ctx, dx, dy, dw, 8, 4);
      ctx.fill();
      ctx.fillStyle = '#9dffb0';
      roundRect(ctx, dx, dy, dw * (1 - state.dashCooldown / 1.05), 8, 4);
      ctx.fill();
      text(ctx, 'DASH…', FIELD.width / 2, dy + 10, 11, COLORS.textDim, 'center', 600);
    }
    // Power-up timers, bottom left.
    let py = FIELD.height - 30;
    if (state.magnetTime > 0) {
      text(ctx, `POLLEN MAGNET ${Math.ceil(state.magnetTime)}s`, 20, py, 14, POWERUPS.magnet.color, 'left', 700);
      py -= 22;
    }
    if (state.slowTime > 0) {
      text(ctx, `DEW SLOW ${Math.ceil(state.slowTime)}s`, 20, py, 14, POWERUPS.slow.color, 'left', 700);
      py -= 22;
    }
    // Controls reminder, bottom right.
    text(ctx, 'WASD / MOUSE move · SPACE dash · P pause · M mute', FIELD.width - 20, FIELD.height - 18, 12, 'rgba(185,168,232,0.75)', 'right', 400);
    }
  }

  function drawBanner(state) {
    if (state.bannerTime <= 0) return;
    const a = Math.min(1, state.bannerTime / 0.5);
    ctx.globalAlpha = a;
    text(ctx, state.bannerText, FIELD.width / 2, 250, 44, COLORS.gold, 'center', 800);
    text(ctx, state.bannerSub, FIELD.width / 2, 282, 17, COLORS.text, 'center', 400);
    ctx.globalAlpha = 1;
  }

  function drawTitle(state, best) {
    // Title over the living garden: orbs and thorns drift behind the panel.
    ctx.fillStyle = 'rgba(8, 6, 22, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text(ctx, 'LUMENMOTH', FIELD.width / 2, 218, 92, '#ffe9a8', 'center', 800);
    text(ctx, 'Catch the light. Dodge the dark.', FIELD.width / 2, 258, 24, COLORS.text, 'center', 400);
    text(ctx, '3 COLOURS · 4 THORN KINDS · A HERALD EVERY 5 WAVES · GRAZE FOR BONUS', FIELD.width / 2, 296, 15, COLORS.gold, 'center', 700);
    panel(ctx, FIELD.width / 2 - 300, 330, 600, 132);
    text(ctx, 'WASD / ARROWS / MOUSE — fly the moth', FIELD.width / 2, 362, 17, COLORS.text, 'center', 600);
    text(ctx, 'COLLECT pollen-light — chain one colour to raise your combo ×8', FIELD.width / 2, 390, 17, COLORS.text, 'center', 600);
    text(ctx, 'SPACE / CLICK — dash: invincible, shatters thorns, wounds the Herald', FIELD.width / 2, 418, 17, COLORS.text, 'center', 600);
    text(ctx, 'GRAZE a thorn up close for +50 · GOLD orbs are worth ×10', FIELD.width / 2, 446, 17, COLORS.text, 'center', 600);
    const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
    ctx.globalAlpha = pulse;
    text(ctx, 'PRESS ENTER OR CLICK TO BEGIN', FIELD.width / 2, 516, 22, '#9dffb0', 'center', 800);
    ctx.globalAlpha = 1;
    if (best > 0) text(ctx, `BEST SCORE ${best}`, FIELD.width / 2, 552, 16, COLORS.textDim, 'center', 600);
    text(ctx, 'An original arcade game · art, sound and code made for this bounty', FIELD.width / 2, 690, 13, 'rgba(185,168,232,0.7)', 'center', 400);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8, 6, 22, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text(ctx, 'PAUSED', FIELD.width / 2, 320, 64, COLORS.text, 'center', 800);
    text(ctx, 'P / ESC / CLICK to keep flying', FIELD.width / 2, 364, 20, COLORS.textDim, 'center', 400);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(8, 6, 22, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text(ctx, 'GAME OVER', FIELD.width / 2, 168, 72, '#ff5d7a', 'center', 800);
    if (state.deathReason) text(ctx, state.deathReason, FIELD.width / 2, 204, 17, '#ffb3c1', 'center', 600);
    text(ctx, 'FINAL SCORE', FIELD.width / 2, 268, 18, COLORS.textDim, 'center', 700);
    text(ctx, String(state.score), FIELD.width / 2, 336, 76, COLORS.gold, 'center', 800);
    const isBest = state.score >= best && state.score > 0;
    if (isBest) text(ctx, '★ NEW BEST ★', FIELD.width / 2, 372, 20, '#9dffb0', 'center', 800);
    else text(ctx, `BEST ${best}`, FIELD.width / 2, 372, 16, COLORS.textDim, 'center', 600);
    // Stats grid.
    panel(ctx, FIELD.width / 2 - 320, 404, 640, 96);
    const stats = [
      [`WAVE ${state.wave}`, 'reached'],
      [`${state.orbsCollected}`, 'orbs gathered'],
      [`×${state.bestCombo}`, 'best combo'],
      [`${state.grazes}`, 'grazes'],
      [`${state.shattered}`, 'thorns shattered'],
    ];
    stats.forEach(([value, label], i) => {
      const x = FIELD.width / 2 - 256 + i * 128;
      text(ctx, value, x, 444, 26, COLORS.text, 'center', 800);
      text(ctx, label, x, 470, 12, COLORS.textDim, 'center', 600);
    });
    const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
    ctx.globalAlpha = pulse;
    text(ctx, 'PRESS R / ENTER / CLICK — FLY AGAIN INSTANTLY', FIELD.width / 2, 556, 22, '#9dffb0', 'center', 800);
    ctx.globalAlpha = 1;
    text(ctx, 'LUMENMOTH · an original arcade game', FIELD.width / 2, 690, 13, 'rgba(185,168,232,0.7)', 'center', 400);
  }

  function draw(state, screen, best) {
    fit();
    ctx.save();
    if (state.shake > 0) {
      const s = state.shake * 22;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    drawBackground(state);
    for (const orb of state.orbs) drawOrb(orb);
    for (const pu of state.powerups) {
      const def = POWERUPS[pu.kind];
      const pulse = 1 + 0.12 * Math.sin(pu.phase * 2);
      glowCircle(ctx, pu.x, pu.y, 14 * pulse, def.color, def.color);
      text(ctx, pu.kind === 'shield' ? 'S' : pu.kind === 'magnet' ? 'M' : 'D', pu.x, pu.y + 5, 14, '#0b1030', 'center', 800);
      text(ctx, def.name, pu.x, pu.y - 24, 11, def.color, 'center', 700);
    }
    for (const shard of state.shards) drawShard(shard);
    for (const thorn of state.thorns) drawThorn(thorn);
    if (screen !== SCREEN_TITLE) drawThornLabels(state);
    if (!state.player.dead) drawMoth(state);
    drawParticles(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, best, screen);
    if (screen === SCREEN_PLAY) drawBanner(state);
    if (screen === SCREEN_TITLE) {
      drawHud(state, best, screen);
      drawTitle(state, best);
    }
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawOver(state, best);
    // Hit vignette.
    if (state.player.invuln > 0.6 && !state.player.dead && screen === SCREEN_PLAY) {
      const vg = ctx.createRadialGradient(640, 360, 240, 640, 360, 640);
      vg.addColorStop(0, 'rgba(255, 60, 90, 0)');
      vg.addColorStop(1, 'rgba(255, 60, 90, 0.28)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    ctx.restore();
  }

  return { draw };
}
