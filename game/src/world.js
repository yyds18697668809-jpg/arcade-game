// LUMENMOTH — the simulation. One moth of light, drifting pollen-light orbs to collect,
// dusk thorns to dodge or dash through, waves that escalate, and a Dusk Herald boss every
// fifth wave. Everything here advances in fixed STEP slices; rendering lives in render.js.
import {
  FIELD, STEP, LIVES, MAX_LIVES, PLAYER, ORBS, THORNS, GRAZE_DISTANCE, GRAZE_VALUE,
  COMBO_CAP, WAVE_QUOTA_BASE, WAVE_QUOTA_PER_WAVE, BOSS_EVERY, LIFE_EVERY_WAVES, POWERUPS,
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_COLLECT = 4;
export const EVENT_GRAZE = 8;
export const EVENT_DASH = 16;
export const EVENT_WAVE_CLEAR = 32;
export const EVENT_POWERUP = 64;
export const EVENT_SHATTER = 128;
export const EVENT_BOSS = 256;
export const EVENT_RISK = 512;

const TAU = Math.PI * 2;
const ORB_KEYS = ['amber', 'cyan', 'violet'];
const ORB_WEIGHTS = ORB_KEYS.map((k) => ORBS[k].weight);
const POWERUP_KEYS = Object.keys(POWERUPS);

function pickWeighted(random, keys, weights) {
  let total = 0;
  for (const w of weights) total += w;
  let roll = random() * total;
  for (let i = 0; i < keys.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return keys[i];
  }
  return keys[keys.length - 1];
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const state = {
    time: 0,
    score: 0,
    lives: LIVES,
    wave: 1,
    /** Orbs collected toward this wave's quota. */
    quota: 0,
    quotaTarget: WAVE_QUOTA_BASE + WAVE_QUOTA_PER_WAVE,
    combo: 0,
    chainColor: null,
    bestCombo: 0,
    orbsCollected: 0,
    grazes: 0,
    shattered: 0,
    riskCollected: 0,
    boss: null,
    /** Seconds left on the wave-clear banner (0 when not showing). */
    bannerTime: 0,
    bannerText: '',
    bannerSub: '',
    shake: 0,
    slowTime: 0,
    magnetTime: 0,
    shield: false,
    dashCooldown: 0,
    /** Why the moth last lost a life — shown so every death has a clear reason. */
    deathReason: '',
    player: {
      x: FIELD.width / 2, y: FIELD.height / 2 + 80, vx: 0, vy: 0,
      facing: -Math.PI / 2, dashTime: 0, dashDirX: 0, dashDirY: -1,
      invuln: 0, dead: false, trail: [],
    },
    orbs: [],
    thorns: [],
    shards: [],
    powerups: [],
    particles: [],
    popups: [],
    motes: [],
  };

  function spawnMotes() {
    for (let i = 0; i < 46; i += 1) {
      state.motes.push({
        x: random() * FIELD.width,
        y: random() * FIELD.height,
        r: 1 + random() * 2.2,
        drift: 6 + random() * 14,
        phase: random() * TAU,
        warm: random() < 0.5,
      });
    }
  }

  function farFromPlayer(x, y, minDist) {
    return dist(x, y, state.player.x, state.player.y) > minDist;
  }

  function spawnOrb(kind, x, y) {
    const def = ORBS[kind];
    state.orbs.push({
      kind, x, y, r: def.radius, value: def.value,
      vx: (random() - 0.5) * 14, vy: (random() - 0.5) * 14,
      phase: random() * TAU, born: state.time,
    });
  }

  function spawnRandomOrb() {
    const kind = pickWeighted(random, ORB_KEYS, ORB_WEIGHTS);
    let x = 60 + random() * (FIELD.width - 120);
    let y = 90 + random() * (FIELD.height - 180);
    for (let tries = 0; tries < 8 && !farFromPlayer(x, y, 130); tries += 1) {
      x = 60 + random() * (FIELD.width - 120);
      y = 90 + random() * (FIELD.height - 180);
    }
    spawnOrb(kind, x, y);
  }

  function spawnRiskOrb() {
    if (state.thorns.length === 0) { spawnRandomOrb(); return; }
    const thorn = state.thorns[Math.floor(random() * state.thorns.length)];
    const angle = random() * TAU;
    const x = Math.min(FIELD.width - 40, Math.max(40, thorn.x + Math.cos(angle) * 70));
    const y = Math.min(FIELD.height - 40, Math.max(90, thorn.y + Math.sin(angle) * 70));
    spawnOrb('risk', x, y);
  }

  function spawnThorn(kind, x, y) {
    const def = THORNS[kind];
    const angle = random() * TAU;
    const speed = def.speed * (1 + (state.wave - 1) * 0.06);
    state.thorns.push({
      kind, x, y, r: def.radius, hp: def.hp,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      angle: random() * TAU, spin: (random() < 0.5 ? -1 : 1) * (0.8 + random() * 1.2),
      grazeTimer: 0, hitFlash: 0, wobble: random() * TAU,
    });
  }

  function spawnThornAtEdge(kind) {
    const side = Math.floor(random() * 4);
    let x;
    let y;
    if (side === 0) { x = random() * FIELD.width; y = 80; }
    else if (side === 1) { x = random() * FIELD.width; y = FIELD.height - 30; }
    else if (side === 2) { x = 30; y = 90 + random() * (FIELD.height - 120); }
    else { x = FIELD.width - 30; y = 90 + random() * (FIELD.height - 120); }
    spawnThorn(kind, x, y);
  }

  function spawnBoss() {
    const def = THORNS.herald;
    state.boss = {
      kind: 'herald', x: FIELD.width / 2, y: 210, r: def.radius,
      hp: def.hp + state.wave, maxHp: def.hp + state.wave,
      vx: 0, vy: 0, angle: 0, spin: 0.5, grazeTimer: 0, hitFlash: 0,
      wobble: 0, shootTimer: 2.0, waypoint: 0,
    };
    state.thorns.push(state.boss);
  }

  function spawnPowerup(x, y) {
    const kind = POWERUP_KEYS[Math.floor(random() * POWERUP_KEYS.length)];
    state.powerups.push({ kind, x, y, r: 16, phase: random() * TAU, born: state.time });
  }

  function addPopup(x, y, text, color, big = false) {
    // A little horizontal jitter so simultaneous popups don't print on each other.
    state.popups.push({ x: x + (random() - 0.5) * 36, y, text, color, life: 1.1, big });
    if (state.popups.length > 24) state.popups.shift();
  }

  function burst(x, y, color, count, speed = 160) {
    for (let i = 0; i < count; i += 1) {
      const a = random() * TAU;
      const s = speed * (0.3 + random() * 0.7);
      state.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 0.5 + random() * 0.5, maxLife: 1, r: 1.5 + random() * 2.5, color,
      });
    }
    if (state.particles.length > 420) state.particles.splice(0, state.particles.length - 420);
  }

  function startWave(wave) {
    state.wave = wave;
    state.quota = 0;
    state.quotaTarget = WAVE_QUOTA_BASE + WAVE_QUOTA_PER_WAVE * wave;
    // Each wave starts from a clean field: last wave's thorns are gone, so the
    // threat count stays readable instead of piling up across waves.
    state.thorns = state.thorns.filter((t) => t.kind === 'herald');
    const thornCount = Math.min(2 + wave, 10);
    if (wave % BOSS_EVERY === 0 && !state.boss) {
      spawnBoss();
      state.bannerText = `WAVE ${wave} — THE DUSK HERALD`;
      state.bannerSub = 'Break its crown: dash through it. Its shards are grazable.';
    } else {
      state.bannerText = `WAVE ${wave}`;
      state.bannerSub = wave === 1
        ? 'Collect the pollen-light. Chain one colour to raise your combo.'
        : `Collect ${state.quotaTarget} orbs to clear the wave.`;
    }
    state.bannerTime = 2.4;
    for (let i = 0; i < thornCount; i += 1) {
      const roll = random();
      const kind = wave >= 3 && roll < 0.3 ? 'bat' : roll < 0.55 ? 'spinner' : 'drifter';
      spawnThornAtEdge(kind);
    }
    while (state.orbs.length < 10) spawnRandomOrb();
  }

  function clearWave() {
    const bonus = 200 * state.wave;
    state.score += bonus;
    // No popup here: the wave banner already announces the bonus.
    let sub = `Wave ${state.wave + 1} approaches`;
    if ((state.wave + 1) % BOSS_EVERY === 0) sub = 'Something huge stirs in the dark…';
    if (state.wave % LIFE_EVERY_WAVES === 0 && state.lives < MAX_LIVES) {
      state.lives += 1;
      sub += '  ·  +1 LIFE';
    }
    state.bannerText = `WAVE ${state.wave} CLEAR  +${bonus}`;
    state.bannerSub = sub;
    state.bannerTime = 2.2;
    startWave(state.wave + 1);
    // The new wave's banner replaces the clear banner after a beat.
    state.bannerTime = 2.2;
    return EVENT_WAVE_CLEAR;
  }

  function collectOrb(orb, index) {
    const def = ORBS[orb.kind];
    state.orbs.splice(index, 1);
    state.orbsCollected += 1;
    state.quota += 1;
    if (orb.kind === state.chainColor) state.combo = Math.min(state.combo + 1, COMBO_CAP);
    else { state.chainColor = orb.kind; state.combo = 1; }
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    const gained = def.value * state.combo;
    state.score += gained;
    burst(orb.x, orb.y, def.color, orb.kind === 'risk' ? 22 : 10);
    addPopup(orb.x, orb.y - 14, `+${gained}`, def.color, orb.kind === 'risk');
    if (orb.kind === 'risk') {
      state.riskCollected += 1;
      spawnPowerup(orb.x, orb.y);
      return EVENT_COLLECT | EVENT_RISK;
    }
    if (state.orbsCollected % 30 === 0) spawnPowerup(orb.x, orb.y);
    return EVENT_COLLECT;
  }

  function shatterThorn(thorn, index, byDash) {
    state.thorns.splice(index, 1);
    if (state.boss === thorn) state.boss = null;
    state.shattered += 1;
    const gained = byDash ? 150 * Math.max(state.combo, 1) : 0;
    if (gained > 0) {
      state.score += gained;
      addPopup(thorn.x, thorn.y - 20, `SHATTER +${gained}`, '#ff9d7a', true);
    }
    burst(thorn.x, thorn.y, THORNS[thorn.kind].spike, 26, 220);
    burst(thorn.x, thorn.y, '#ffffff', 8, 120);
  }

  function damageBoss(amount) {
    const boss = state.boss;
    if (!boss) return 0;
    boss.hp -= amount;
    boss.hitFlash = 0.25;
    if (boss.hp <= 0) {
      const gained = 1000 + 200 * state.wave;
      state.score += gained;
      addPopup(boss.x, boss.y - 60, `HERALD DOWN  +${gained}`, '#ffd94d', true);
      burst(boss.x, boss.y, '#ff5d7a', 60, 320);
      burst(boss.x, boss.y, '#ffd94d', 40, 240);
      const idx = state.thorns.indexOf(boss);
      if (idx >= 0) state.thorns.splice(idx, 1);
      state.boss = null;
      state.shield = true;
      return EVENT_BOSS | EVENT_SHATTER;
    }
    return EVENT_SHATTER;
  }

  function hitPlayer(thorn) {
    const p = state.player;
    if (state.shield) {
      state.shield = false;
      p.invuln = 1.2;
      burst(p.x, p.y, '#7fe0ff', 30, 260);
      addPopup(p.x, p.y - 30, 'SHIELD HELD', '#7fe0ff', true);
      const idx = state.thorns.indexOf(thorn);
      if (idx >= 0 && thorn.kind !== 'herald') shatterThorn(thorn, idx, false);
      return EVENT_HIT;
    }
    state.lives -= 1;
    p.invuln = PLAYER.hitInvuln;
    state.shake = 0.5;
    state.combo = 0;
    state.chainColor = null;
    const def = THORNS[thorn.kind];
    state.deathReason = thorn.kind === 'herald'
      ? 'CAUGHT BY THE DUSK HERALD — dash through its crown to break it'
      : thorn.kind === 'bat'
        ? 'CAUGHT BY A GLOOM BAT — dash through it, never outrun it'
        : thorn.kind === 'spinner'
          ? 'CLIPPED BY A THORN SPINNER — watch the arms, graze the gaps'
          : 'CAUGHT BY A DUSK THORN — graze it for +50, dash through it to shatter it';
    burst(p.x, p.y, '#ff5d7a', 40, 300);
    const away = Math.atan2(p.y - thorn.y, p.x - thorn.x);
    p.vx = Math.cos(away) * 420;
    p.vy = Math.sin(away) * 420;
    if (state.lives <= 0) {
      p.dead = true;
      // The game-over screen must read clean: drop floating popups and banners.
      state.popups = [];
      state.bannerTime = 0;
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function reset() {
    state.time = 0;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.quota = 0;
    state.quotaTarget = WAVE_QUOTA_BASE + WAVE_QUOTA_PER_WAVE;
    state.combo = 0;
    state.chainColor = null;
    state.bestCombo = 0;
    state.orbsCollected = 0;
    state.grazes = 0;
    state.shattered = 0;
    state.riskCollected = 0;
    state.boss = null;
    state.bannerTime = 0;
    state.bannerText = '';
    state.bannerSub = '';
    state.shake = 0;
    state.slowTime = 0;
    state.magnetTime = 0;
    state.shield = false;
    state.dashCooldown = 0;
    state.deathReason = '';
    state.player.x = FIELD.width / 2;
    state.player.y = FIELD.height / 2 + 80;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.facing = -Math.PI / 2;
    state.player.dashTime = 0;
    state.player.invuln = 0;
    state.player.dead = false;
    state.player.trail = [];
    state.orbs = [];
    state.thorns = [];
    state.shards = [];
    state.powerups = [];
    state.particles = [];
    state.popups = [];
    state.motes = [];
    spawnMotes();
    startWave(1);
  }

  function step(dt, move, dash, pointer) {
    const p = state.player;
    let events = 0;
    state.time += dt;
    if (state.bannerTime > 0) state.bannerTime -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
    if (state.slowTime > 0) state.slowTime -= dt;
    if (state.magnetTime > 0) state.magnetTime -= dt;
    if (state.dashCooldown > 0) state.dashCooldown -= dt;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.dashTime > 0) p.dashTime -= dt;

    // --- steering: keyboard direction, else follow the pointer ---
    let mx = move.x;
    let my = move.y;
    if (!move.keyboard && pointer) {
      const dx = pointer.x - p.x;
      const dy = pointer.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 8) { mx = dx / d; my = dy / d; }
      else { mx = 0; my = 0; }
    }
    if (dash && state.dashCooldown <= 0 && !p.dead) {
      p.dashTime = PLAYER.dashTime;
      p.invuln = Math.max(p.invuln, PLAYER.dashInvuln);
      state.dashCooldown = PLAYER.dashCooldown;
      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        p.dashDirX = mx / len;
        p.dashDirY = my / len;
      }
      burst(p.x, p.y, '#ffe9a8', 12, 140);
      events |= EVENT_DASH;
    }
    const speed = PLAYER.speed * (p.dashTime > 0 ? PLAYER.dashSpeed : 1);
    const tx = mx * speed;
    const ty = my * speed;
    const accel = p.dashTime > 0 ? 1 : 0.22;
    p.vx += (tx - p.vx) * accel;
    p.vy += (ty - p.vy) * accel;
    p.x = Math.min(FIELD.width - 20, Math.max(20, p.x + p.vx * dt));
    p.y = Math.min(FIELD.height - 20, Math.max(76, p.y + p.vy * dt));
    if (mx !== 0 || my !== 0) p.facing = Math.atan2(my, mx);
    // Glowing trail.
    p.trail.push({ x: p.x, y: p.y, life: 0.35 });
    if (p.trail.length > 26) p.trail.shift();
    for (const t of p.trail) t.life -= dt;
    while (p.trail.length > 0 && p.trail[0].life <= 0) p.trail.shift();

    const slow = state.slowTime > 0 ? 0.5 : 1;

    // --- orbs: drift, magnet pull, pickup ---
    const magnetR = PLAYER.pickupRadius * (state.magnetTime > 0 ? 3 : 1);
    for (let i = state.orbs.length - 1; i >= 0; i -= 1) {
      const orb = state.orbs[i];
      orb.phase += dt * 3;
      const d = dist(orb.x, orb.y, p.x, p.y);
      if (d < magnetR && !p.dead) {
        const pull = 900 * (1 - d / magnetR);
        orb.x += ((p.x - orb.x) / (d || 1)) * pull * dt;
        orb.y += ((p.y - orb.y) / (d || 1)) * pull * dt;
      } else {
        orb.x += orb.vx * dt;
        orb.y += orb.vy * dt;
        if (orb.x < 30 || orb.x > FIELD.width - 30) orb.vx *= -1;
        if (orb.y < 84 || orb.y > FIELD.height - 30) orb.vy *= -1;
      }
      if (!p.dead && d < PLAYER.radius + orb.r + 6) {
        events |= collectOrb(orb, i);
      }
    }
    // Keep the field stocked; risk orbs hug a thorn.
    const targetOrbs = Math.min(9 + state.wave, 16);
    if (state.orbs.length < targetOrbs && random() < 0.06) spawnRandomOrb();
    if (random() < 0.004 + state.wave * 0.0006) spawnRiskOrb();

    // --- thorns: move, graze, collide, dash-shatter ---
    for (let i = state.thorns.length - 1; i >= 0; i -= 1) {
      const thorn = state.thorns[i];
      const def = THORNS[thorn.kind];
      thorn.angle += thorn.spin * dt;
      thorn.wobble += dt;
      if (thorn.grazeTimer > 0) thorn.grazeTimer -= dt;
      if (thorn.hitFlash > 0) thorn.hitFlash -= dt;
      if (thorn.kind === 'bat') {
        const dx = p.x - thorn.x;
        const dy = p.y - thorn.y;
        const d = Math.hypot(dx, dy) || 1;
        const sp = def.speed * (1 + (state.wave - 1) * 0.06) * slow;
        thorn.vx += ((dx / d) * sp - thorn.vx) * 0.03;
        thorn.vy += ((dy / d) * sp - thorn.vy) * 0.03;
        thorn.vx += Math.cos(thorn.wobble * 2.4) * 26 * dt;
        thorn.vy += Math.sin(thorn.wobble * 2.1) * 26 * dt;
      } else if (thorn.kind === 'spinner') {
        thorn.vx += Math.cos(thorn.wobble * 0.9) * 60 * dt * slow;
        thorn.vy += Math.sin(thorn.wobble * 0.7) * 60 * dt * slow;
      } else if (thorn.kind === 'herald') {
        // Drift between waypoints across the top half, then shoot shards.
        const wps = [
          [FIELD.width * 0.25, 220], [FIELD.width * 0.5, 190],
          [FIELD.width * 0.75, 220], [FIELD.width * 0.5, 260],
        ];
        const wp = wps[thorn.waypoint % wps.length];
        const dx = wp[0] - thorn.x;
        const dy = wp[1] - thorn.y;
        const d = Math.hypot(dx, dy);
        if (d < 24) thorn.waypoint += 1;
        else {
          thorn.vx += ((dx / d) * def.speed - thorn.vx) * 0.02;
          thorn.vy += ((dy / d) * def.speed - thorn.vy) * 0.02;
        }
        thorn.shootTimer -= dt;
        if (thorn.shootTimer <= 0) {
          thorn.shootTimer = 2.1;
          for (let k = -1; k <= 1; k += 1) {
            const a = Math.atan2(p.y - thorn.y, p.x - thorn.x) + k * 0.35;
            state.shards.push({
              x: thorn.x, y: thorn.y, r: 10,
              vx: Math.cos(a) * 150, vy: Math.sin(a) * 150,
              angle: random() * TAU, spin: 3, grazeTimer: 0, kind: 'shard',
            });
          }
        }
      }
      thorn.x += thorn.vx * dt * slow;
      thorn.y += thorn.vy * dt * slow;
      if (thorn.x < thorn.r + 8 || thorn.x > FIELD.width - thorn.r - 8) thorn.vx *= -1;
      if (thorn.y < 76 + thorn.r || thorn.y > FIELD.height - thorn.r - 8) thorn.vy *= -1;
      thorn.x = Math.min(FIELD.width - thorn.r - 8, Math.max(thorn.r + 8, thorn.x));
      thorn.y = Math.min(FIELD.height - thorn.r - 8, Math.max(76 + thorn.r, thorn.y));

      const d = dist(thorn.x, thorn.y, p.x, p.y);
      const touch = thorn.r + PLAYER.radius - 4;
      if (!p.dead && p.dashTime > 0 && d < touch + 14) {
        // Dashing through a thorn shatters it — or wounds the Herald.
        if (thorn.kind === 'herald') {
          events |= damageBoss(2);
          p.invuln = Math.max(p.invuln, 0.5);
        } else {
          shatterThorn(thorn, i, true);
          events |= EVENT_SHATTER;
        }
        continue;
      }
      if (!p.dead && d < touch && p.invuln <= 0) {
        events |= hitPlayer(thorn);
        if (events & EVENT_OVER) return events;
        continue;
      }
      if (!p.dead && d < touch + GRAZE_DISTANCE && d >= touch && thorn.grazeTimer <= 0) {
        thorn.grazeTimer = 1;
        state.grazes += 1;
        const gained = GRAZE_VALUE * Math.max(state.combo, 1);
        state.score += gained;
        addPopup(p.x, p.y - 26, `GRAZE +${gained}`, '#9dffb0');
        events |= EVENT_GRAZE;
      }
    }

    // --- boss shards: drift, graze, collide ---
    for (let i = state.shards.length - 1; i >= 0; i -= 1) {
      const shard = state.shards[i];
      shard.angle += shard.spin * dt;
      if (shard.grazeTimer > 0) shard.grazeTimer -= dt;
      shard.x += shard.vx * dt * slow;
      shard.y += shard.vy * dt * slow;
      if (shard.x < -30 || shard.x > FIELD.width + 30 || shard.y < 60 || shard.y > FIELD.height + 30) {
        state.shards.splice(i, 1);
        continue;
      }
      const d = dist(shard.x, shard.y, p.x, p.y);
      const touch = shard.r + PLAYER.radius - 4;
      if (!p.dead && p.dashTime > 0 && d < touch + 12) {
        state.shards.splice(i, 1);
        burst(shard.x, shard.y, '#e06ba7', 14, 200);
        state.score += 50 * Math.max(state.combo, 1);
        state.shattered += 1;
        events |= EVENT_SHATTER;
        continue;
      }
      if (!p.dead && d < touch && p.invuln <= 0) {
        events |= hitPlayer({ kind: 'drifter', x: shard.x, y: shard.y });
        if (events & EVENT_OVER) return events;
        state.shards.splice(i, 1);
        continue;
      }
      if (!p.dead && d < touch + GRAZE_DISTANCE && d >= touch && shard.grazeTimer <= 0) {
        shard.grazeTimer = 1;
        state.grazes += 1;
        const gained = GRAZE_VALUE * Math.max(state.combo, 1);
        state.score += gained;
        addPopup(p.x, p.y - 26, `GRAZE +${gained}`, '#9dffb0');
        events |= EVENT_GRAZE;
      }
    }

    // --- power-ups: drift, pickup ---
    for (let i = state.powerups.length - 1; i >= 0; i -= 1) {
      const pu = state.powerups[i];
      pu.phase += dt * 2;
      pu.y += Math.sin(pu.phase) * 8 * dt;
      if (state.time - pu.born > 12) { state.powerups.splice(i, 1); continue; }
      if (!p.dead && dist(pu.x, pu.y, p.x, p.y) < PLAYER.radius + pu.r + 8) {
        state.powerups.splice(i, 1);
        if (pu.kind === 'shield') state.shield = true;
        else if (pu.kind === 'magnet') state.magnetTime = POWERUPS.magnet.duration;
        else if (pu.kind === 'slow') state.slowTime = POWERUPS.slow.duration;
        addPopup(p.x, p.y - 30, POWERUPS[pu.kind].name, POWERUPS[pu.kind].color, true);
        burst(p.x, p.y, POWERUPS[pu.kind].color, 18, 180);
        events |= EVENT_POWERUP;
      }
    }

    // --- particles, popups, motes ---
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.popups.length - 1; i >= 0; i -= 1) {
      const pop = state.popups[i];
      pop.life -= dt;
      pop.y -= 34 * dt;
      if (pop.life <= 0) state.popups.splice(i, 1);
    }
    for (const mote of state.motes) {
      mote.phase += dt * 0.5;
      mote.y -= mote.drift * dt * 0.2;
      mote.x += Math.sin(mote.phase) * 6 * dt;
      if (mote.y < 70) { mote.y = FIELD.height - 10; mote.x = random() * FIELD.width; }
    }

    // --- wave clear: quota met and no boss alive ---
    if (state.quota >= state.quotaTarget && !state.boss) {
      events |= clearWave();
    }
    return events;
  }

  /** Ambient drift for the title screen: orbs float, thorns wander, nothing can hurt. */
  function stepAmbient(dt) {
    state.time += dt;
    for (const orb of state.orbs) {
      orb.phase += dt * 3;
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
      if (orb.x < 30 || orb.x > FIELD.width - 30) orb.vx *= -1;
      if (orb.y < 84 || orb.y > FIELD.height - 30) orb.vy *= -1;
    }
    for (const thorn of state.thorns) {
      thorn.angle += thorn.spin * dt;
      thorn.x += thorn.vx * dt * 0.4;
      thorn.y += thorn.vy * dt * 0.4;
      if (thorn.x < thorn.r + 8 || thorn.x > FIELD.width - thorn.r - 8) thorn.vx *= -1;
      if (thorn.y < 76 + thorn.r || thorn.y > FIELD.height - thorn.r - 8) thorn.vy *= -1;
    }
    for (const mote of state.motes) {
      mote.phase += dt * 0.5;
      mote.y -= mote.drift * dt * 0.2;
      if (mote.y < 70) { mote.y = FIELD.height - 10; mote.x = random() * FIELD.width; }
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
  }

  reset();
  return { state, reset, step, stepAmbient, startWave };
}
