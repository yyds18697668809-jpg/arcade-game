# LUMENMOTH — Catch the Light, Dodge the Dark

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/yyds18697668809-jpg/arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/yyds18697668809-jpg/arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

You are a moth made of light in a night garden. Collect the drifting pollen-light,
chain one colour to raise your combo, and dodge — or dash straight through — the
dusk thorns. Every fifth wave the Dusk Herald comes for you.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no network requests: `game/` is
plain static files (HTML + ES modules, WebAudio synth for sound).

## How to play

- **Move** — WASD / arrow keys, or the mouse (the moth follows your pointer)
- **Dash** — Space or click: a burst of speed with brief invincibility. Dashing
  through a thorn shatters it (+150 × combo); dashing through the Dusk Herald
  wounds it. 1 second cooldown.
- **Collect** — pollen-light orbs: amber 10, cyan 25, violet 50. Collecting the
  same colour in a row builds a combo up to ×8; a new colour restarts the chain.
- **Graze** — skim a thorn without touching it: +50 × combo.
- **Gold orbs** — worth ×10 and drop a power-up (Petal Shield, Pollen Magnet,
  Dew Slow). They always spawn hugging a thorn: the risk is the price.
- **Waves** — collect the wave's orb quota to clear it (+200 × wave). Thorns get
  faster and more numerous; Gloom Bats (wave 3+) hunt you; the Dusk Herald
  (every 5th wave) shoots thorn shards. +1 life every 3 waves, up to 5.
- **Lives** — 3 to start. Every death tells you why, on the game-over screen.
- **Keys** — P / Esc pause, M mute, R instant restart (also Enter / click).

## Screenshots

`?shot=title|action|boss|gameover&seed=1` stages a deterministic scene from the
real rules (the same seed always gives the same frame) for screenshots.

## Layout

- `game/src/main.js` — boot + fixed-step loop + screen state machine
- `game/src/world.js` — the simulation: moth, orbs, thorns, boss, waves, scoring
- `game/src/render.js` — canvas drawing: garden, sprites, labels, HUD, screens
- `game/src/config.js` — every tuning number in one place
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesized WebAudio sound, no audio files
- `game/src/shots.js` — deterministic screenshot scenes + autopilot
- `game/src/random.js` — seeded RNG (mulberry32)
- `main.ts` — hands `game/` + `screenshots/` to the grader as `/output/dossier.json`

---

<sub>Entered on [make.fun](https://make.fun/?ref=golden-puffin-82-9705&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
