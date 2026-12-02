// LUMENMOTH — all the numbers that tune the game in one place.
// The field is a fixed 1280x720 stage; the canvas scales it to the window.
export const FIELD = { width: 1280, height: 720 };

/** One fixed simulation step (seconds); the loop runs the world in these. */
export const STEP = 1 / 60;

/** Local-storage key for the best score. */
export const BEST_KEY = 'lumenmoth.best.v1';

export const LIVES = 3;
export const MAX_LIVES = 5;

export const PLAYER = {
  radius: 17,
  speed: 350,
  /** Dash: burst speed multiplier, i-frames, cooldown (seconds). */
  dashSpeed: 3.1,
  dashTime: 0.16,
  dashCooldown: 1.05,
  dashInvuln: 0.45,
  /** Seconds of mercy after a hit, with the moth blinking. */
  hitInvuln: 1.6,
  /** Magnet pickup radius (base); the magnet power-up triples it. */
  pickupRadius: 92,
};

/** Orb kinds: colour, base value, radius, weight in the spawn mix. */
export const ORBS = {
  amber: { color: '#ffc857', glow: '#ff9d00', value: 10, radius: 9, weight: 5 },
  cyan: { color: '#5ef2e0', glow: '#00c2a8', value: 25, radius: 8, weight: 3 },
  violet: { color: '#c99aff', glow: '#8a4dff', value: 50, radius: 7, weight: 2 },
  /** Risk orbs spawn hugging a thorn: worth 10x, and they drop a power-up. */
  risk: { color: '#ffd94d', glow: '#ff5d00', value: 100, radius: 11, weight: 1 },
};

/** Thorn (hazard) kinds: what they look like, how they move, their label. */
export const THORNS = {
  drifter: {
    name: 'DUSK THORN', hint: 'graze it for +50', radius: 20, speed: 55,
    color: '#3a2b52', spike: '#8f7bd8', hp: 1,
  },
  spinner: {
    name: 'THORN SPINNER', hint: 'watch the arms', radius: 22, speed: 85,
    color: '#33244d', spike: '#b48cff', hp: 1,
  },
  bat: {
    name: 'GLOOM BAT', hint: 'dash through it', radius: 19, speed: 120,
    color: '#241a38', spike: '#e06ba7', hp: 1,
  },
  herald: {
    name: 'DUSK HERALD', hint: 'break its crown', radius: 46, speed: 46,
    color: '#1c1030', spike: '#ff5d7a', hp: 8,
  },
};

/** Graze: pass this close to a thorn without touching it. */
export const GRAZE_DISTANCE = 30;
export const GRAZE_VALUE = 25;
/** Chain: same-colour orbs in a row raise the multiplier, to this cap. */
export const COMBO_CAP = 8;
/** Orbs to collect to clear a wave (plus 2 per wave). */
export const WAVE_QUOTA_BASE = 8;
export const WAVE_QUOTA_PER_WAVE = 2;
/** Boss waves. */
export const BOSS_EVERY = 5;
/** A life is earned every 3 waves cleared, up to MAX_LIVES. */
export const LIFE_EVERY_WAVES = 3;

/** Power-ups: duration in seconds. */
export const POWERUPS = {
  shield: { name: 'PETAL SHIELD', duration: 0, color: '#7fe0ff' },
  magnet: { name: 'POLLEN MAGNET', duration: 8, color: '#ffd94d' },
  slow: { name: 'DEW SLOW', duration: 5, color: '#9dffb0' },
};

/** Palette: deep indigo night, neon pollen light. */
export const COLORS = {
  skyTop: '#0b1030',
  skyMid: '#171238',
  skyBottom: '#241640',
  ground: '#0a0716',
  hudPanel: 'rgba(10, 8, 28, 0.72)',
  hudBorder: 'rgba(255, 216, 120, 0.35)',
  text: '#fff6d8',
  textDim: '#b9a8e8',
  danger: '#ff5d7a',
  gold: '#ffd94d',
};
