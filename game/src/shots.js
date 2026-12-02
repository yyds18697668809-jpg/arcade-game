// The screenshot scenes behind ?shot=title|action|boss|gameover. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (chase the nearest orb, keep clear of thorns, dash through a thorn when the
// dash is ready and the way through is clear), so the frame is what a short game really
// looks like and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 5;
const ACTION_SECONDS = 15;
const BOSS_SECONDS = 8;
const END_LIMIT_SECONDS = 90;
const SAMPLE = 1 / 30;
/** How far ahead, in seconds, the autopilot checks for danger. */
const HORIZON_ACTION = 0.55;
const HORIZON_BOSS = 0.7;
const HORIZON_END = 0.12;

/** Nearest live orb, or null. */
function nearestOrb(state) {
  let best = null;
  let bestD = Infinity;
  for (const orb of state.orbs) {
    const d = Math.hypot(orb.x - state.player.x, orb.y - state.player.y);
    if (d < bestD) { bestD = d; best = orb; }
  }
  return best;
}

/** Is there a thorn (or shard) within `margin` of the line from the player in `dir`? */
function dangerAhead(state, dx, dy, horizon, margin) {
  const p = state.player;
  const speed = 350;
  const hazards = state.thorns.concat(state.shards);
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = p.x + dx * speed * t;
    const y = p.y + dy * speed * t;
    for (const h of hazards) {
      const r = (h.r || 10) + 16 + margin;
      if (Math.hypot(h.x - x, h.y - y) < r) return t;
    }
  }
  return Infinity;
}

function dangerAt(state, x, y, margin) {
  const hazards = state.thorns.concat(state.shards);
  for (const h of hazards) {
    if (Math.hypot(h.x - x, h.y - y) < (h.r || 10) + 16 + margin) return true;
  }
  return false;
}

/**
 * Steer toward the nearest orb while keeping clear of thorns. Returns
 * { x, y, dash } in field space. `reckless` chases orbs and ignores thorns.
 */
function autopilot(state, horizon, reckless) {
  const p = state.player;
  const orb = nearestOrb(state);
  let tx = FIELD.width / 2;
  let ty = FIELD.height / 2;
  if (orb) { tx = orb.x; ty = orb.y; }
  let dx = tx - p.x;
  let dy = ty - p.y;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;
  if (reckless) return { x: dx, y: dy, dash: false };
  // If the way ahead is dangerous, sidestep: try eight directions, keep the safest
  // that still moves toward the orb.
  if (dangerAhead(state, dx, dy, horizon, 6) < Infinity) {
    let bestDir = null;
    let bestScore = -Infinity;
    for (let k = 0; k < 8; k += 1) {
      const a = (k / 8) * Math.PI * 2;
      const ux = Math.cos(a);
      const uy = Math.sin(a);
      const t = dangerAhead(state, ux, uy, horizon, 6);
      const toward = ux * dx + uy * dy;
      const score = (t === Infinity ? 10 : t) + toward * 2;
      if (score > bestScore) { bestScore = score; bestDir = { x: ux, y: uy }; }
    }
    if (bestDir) { dx = bestDir.x; dy = bestDir.y; }
  }
  // Dash through a thorn when it is close ahead and the dash is ready: the moth
  // shatters it instead of dying, which is also how the boss takes damage.
  let dash = false;
  if (state.dashCooldown <= 0 && dangerAhead(state, dx, dy, 0.25, 0) < Infinity) {
    dash = true;
  }
  // Never fly into a wall-hugging corner: pull back toward the centre when close.
  if (p.x < 70 || p.x > FIELD.width - 70 || p.y < 130 || p.y > FIELD.height - 70) {
    dx = (FIELD.width / 2 - p.x) / (FIELD.width / 2);
    dy = (FIELD.height / 2 - p.y) / (FIELD.height / 2);
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
  }
  return { x: dx, y: dy, dash };
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * score to show. Scenes: title (ambient garden), action (mid-wave play), boss
 * (wave 5, the Dusk Herald), gameover (a reckless run that ends, as a hurried
 * player would end it).
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'action' && name !== 'boss' && name !== 'gameover') {
    for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) world.stepAmbient(STEP);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'boss') {
    // Jump to wave 5 through the same startWave the game itself calls, then play
    // the Herald fight for a few seconds.
    world.startWave(5);
    for (let i = 0; i < BOSS_SECONDS / STEP; i += 1) {
      const move = autopilot(world.state, HORIZON_BOSS, false);
      world.step(STEP, { x: move.x, y: move.y, keyboard: true }, move.dash, null);
      if (world.state.lives === 0) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  const limit = name === 'gameover' ? END_LIMIT_SECONDS : ACTION_SECONDS;
  const horizon = name === 'gameover' ? HORIZON_END : HORIZON_ACTION;
  const reckless = name === 'gameover';
  let over = false;
  for (let i = 0; i < limit / STEP; i += 1) {
    const move = autopilot(world.state, horizon, reckless);
    const events = world.step(STEP, { x: move.x, y: move.y, keyboard: true }, move.dash, null);
    if (events & EVENT_OVER) { over = true; break; }
  }
  // The action frame is pure mid-wave play: hide any wave-transition banner.
  if (name === 'action') world.state.bannerTime = 0;
  if (name === 'gameover' && !over) {
    // The reckless pilot survived: end it the honest way — keep flying blind into
    // the nearest thorn until the last life is gone.
    for (let guard = 0; guard < 600 && !over; guard += 1) {
      const p = world.state.player;
      let nearest = null;
      let bestD = Infinity;
      for (const h of world.state.thorns) {
        const d = Math.hypot(h.x - p.x, h.y - p.y);
        if (d < bestD) { bestD = d; nearest = h; }
      }
      if (!nearest) break;
      const dx = nearest.x - p.x;
      const dy = nearest.y - p.y;
      const len = Math.hypot(dx, dy) || 1;
      const events = world.step(STEP, { x: dx / len, y: dy / len, keyboard: true }, false, null);
      if (events & EVENT_OVER) over = true;
    }
  }
  return {
    screen: over ? SCREEN_OVER : SCREEN_PLAY,
    best: over ? Math.max(world.state.score, 0) : world.state.score,
  };
}
