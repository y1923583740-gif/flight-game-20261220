[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/y1923583740-gif/flight-game-20261220/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/y1923583740-gif/flight-game-20261220/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

# EMBERWING — Ridge & River

A complete original flight game in plain canvas JavaScript. You fly a cream-and-ember
bush plane over one wild valley — snow-capped ridge, winding river, farm fields, a lit
town and a single runway — across three sorties with different goals. No engine, no
assets, no network: every pixel is drawn and every sound is synthesised at runtime.

## The three sorties

1. **Ridge Ring Run** — thread 8 gold rings in order as the course climbs the valley.
   Centred passes score more; the nav arrow and valley map keep you honest.
2. **Town Mail Drop** — swoop over the rooftops and press SPACE to drop mail sacks
   into four lit circles. Sacks keep your forward speed, so lead the target.
3. **Storm Approach** — rain, gusting crosswind and turbulence on final for runway 36.
   Line up, watch the PAPI lights, and touch down gently and aligned.

## Flying model

- Throttle, pitch and banked turns with speed-sensitive control authority.
- Energy trade-offs: climbing and hard turns bleed speed, diving buys it back.
- Stall below ~58 kt (horn, nose drop), fuel burn tied to throttle, hull damage
  from rough ground, bounce-offs, ground roll and take-off again after a safe landing.
- Score, clock, fuel and hull feed a final S–D grade on the debrief scorecard.

## Controls

| Input | Action |
| --- | --- |
| W / S (or Shift / Ctrl) | throttle up / down |
| ← → or A / D | bank left / right |
| ↑ ↓ | pitch up / down |
| Mouse | click the sky, then mouse position is the stick |
| SPACE | drop a mail sack (cargo sortie) |
| 1 / 2 / 3, ENTER | choose and launch a sortie |
| P / R / ESC / M | pause / restart / mission board / mute |

## Run it

Serve the `game/` folder with any static file server and open `index.html`.
`main.ts` is the hand-in program: it copies `game/` and `screenshots/` to
`MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json` via the kit's
`buildDossier` in `vendor/makefun-game.ts`.

## Source layout

- `game/js/terrain.js` — valley geography, camera projection, sky/peaks/river/town/runway painting
- `game/js/aircraft.js` — flight model (throttle, turns, stall, fuel, hull) and the chase-view plane
- `game/js/missions.js` — the three sorties, objective logic, scoring and grading
- `game/js/hud.js` — ALT/SPD/HDG instruments, compass tape, bars, nav arrow, minimap
- `game/js/render.js` — flight scene composition, title/mission board, debrief scorecard
- `game/js/audio.js` — synthesised engine, wind, chimes and warnings (WebAudio)
- `game/js/main.js` — state machine, input, frame loop, screenshot poses, debug readout

Screenshot poses are deterministic: `game/index.html?shot=cover|landing|title|debrief`
freezes a composed scene and sets `window.__shotReady`; `window.__debugState()`
reports screen, mission, score, objective progress, fuel, hull, altitude and speed.
