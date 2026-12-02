// All sound is synthesized with WebAudio — no audio files. A soft pad hums under the
// game; collecting orbs plays a pentatonic blip that climbs with the combo, grazing
// shimmers, dashing whooshes, hits thud, and waves open with a little fanfare.

export function createAudio() {
  let ctx = null;
  let master = null;
  let padNodes = null;
  let muted = false;
  let musicTimer = 0;
  let musicStep = 0;
  /** Pentatonic ladder the collect blip climbs as the combo grows. */
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function startPad() {
    if (!ensure() || padNodes) return;
    const gain = ctx.createGain();
    gain.gain.value = 0.045;
    gain.connect(master);
    const oscs = [110, 164.81, 220].map((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = i === 1 ? 4 : -3;
      osc.connect(gain);
      osc.start();
      return osc;
    });
    padNodes = { gain, oscs };
  }

  function stopPad() {
    if (!padNodes) return;
    try {
      padNodes.gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
      padNodes.oscs.forEach((o) => o.stop(ctx.currentTime + 0.5));
    } catch { /* already stopped */ }
    padNodes = null;
  }

  return {
    /** Call on the first user gesture; browsers need one before audio runs. */
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
      startPad();
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
      if (muted) stopPad();
      else startPad();
    },
    isMuted() { return muted; },
    collect(combo) {
      const step = Math.min(Math.max(combo - 1, 0), SCALE.length - 1);
      tone(SCALE[step], 0.16, 'sine', 0.5);
      tone(SCALE[step] * 2, 0.1, 'sine', 0.14);
    },
    risk() {
      tone(1318.51, 0.2, 'sine', 0.5);
      tone(1760, 0.24, 'sine', 0.35, 0.05);
    },
    graze() {
      tone(2093, 0.12, 'triangle', 0.22, 0, 2637);
    },
    dash() {
      tone(320, 0.18, 'sawtooth', 0.12, 0, 920);
    },
    hit() {
      tone(140, 0.3, 'sawtooth', 0.5, 0, 55);
      tone(70, 0.35, 'square', 0.3, 0, 40);
    },
    powerup() {
      [660, 880, 1320].forEach((f, i) => tone(f, 0.14, 'sine', 0.35, i * 0.06));
    },
    waveClear() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.22, 'triangle', 0.4, i * 0.09));
    },
    bossRoar() {
      tone(98, 0.6, 'sawtooth', 0.4, 0, 49);
      tone(147, 0.5, 'sawtooth', 0.25, 0.1, 73.5);
    },
    gameOver() {
      [392, 311.13, 233.08, 155.56].forEach((f, i) => tone(f, 0.4, 'triangle', 0.35, i * 0.16));
    },
    /** A soft tick each second while the wave timer runs low — called from the loop. */
    tick(dt) {
      if (!ctx || muted) return;
      musicTimer += dt;
      if (musicTimer < 0.5) return;
      musicTimer = 0;
      musicStep = (musicStep + 1) % 8;
      if (musicStep === 0 || musicStep === 4) {
        const f = musicStep === 0 ? 261.63 : 329.63;
        tone(f, 0.5, 'sine', 0.05);
      }
    },
  };
}
