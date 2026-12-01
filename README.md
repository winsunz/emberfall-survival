# EMBERFALL — 余烬之地

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/winsunz/emberfall-survival/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/winsunz/emberfall-survival/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

**One line:** the long night is coming — you are the last firekeeper; gather, craft and build by firelight, and live through 7 nights.

An entry for the [make.fun "Make the best survival game" bounty](https://make.fun/c/best-survival-game-20261130-2200). Static files only: open `game/index.html` in desktop Chrome and play. No build step, no network requests, all art drawn in code and all sound synthesised with WebAudio.

## How to play

You wake in a procedurally generated wild: pine forest, meadow, lake, rock field and old ruins. Each day lasts 100 seconds, each night 70. At night the temperature falls away from firelight and the night beasts come out of the dark. **Survive 7 nights** — dawn of day 8 is victory.

- **Gather** — stand by a pine, rock, berry bush or flint shard and hold `E`. Trees give wood, rocks give stone, bushes give berries, flint gives flint. Nodes regrow elsewhere, slowly.
- **Craft** — press `B` (or `Tab`) for the craft panel, or keys `1–8`. Stone Axe and Stone Pick gather 3× faster; a Torch carries light with you; a Bandage heals 35 HP.
- **Build** — a Campfire is light, warmth and safety: beasts will not enter its glow, but they will circle it and chew your walls. A Workbench unlocks Wood Walls, Spike Traps and Torches. Click the ground to place a build ghost.
- **Fight** — `Space` or click swings your axe. Beasts fear firelight but charge in bold rushes; spikes wound anything that steps on them. By day, crows steal berries — swat them.
- **Stay alive** — watch four readouts: **HP**, **Hunger** (eat berries with `F`), **Warmth** (falls at night away from fire; below 25 it eats your HP), **Stamina** (sprinting drains it).

| Key | Action |
| --- | --- |
| WASD / arrows | Move |
| Shift | Sprint |
| E (hold) | Gather |
| Space / click | Attack |
| B / Tab | Craft & build panel |
| 1–8 | Craft a recipe |
| F | Eat a berry |
| Q | Use a bandage |
| P / Esc | Pause |
| M | Mute |
| R | Restart after death or victory |

## Systems

- **Procedural world** — seeded generation (try `?seed=N`): forest, lake, rock field, ruins, scattered resources and decor.
- **Day/night cycle** — light is a mechanic, not a backdrop: firelight radius, darkness overlay, dawn burning beasts, dusk warnings.
- **Four survival readouts** — health, hunger, warmth, stamina, each with its own drain, recovery and consequence.
- **Gather → craft → build chain** — 8 recipes; workbench-gated building; walls have HP and are chewed down; spikes trigger and break.
- **Enemy AI** — night beasts that circle firelight, test walls, charge in bold rushes (at most two at once), burn in firelight and at dawn; daytime crows that steal food.
- **Win / lose** — victory at dawn of day 8; death screen with nights survived, resources gathered, things built, beasts slain and score.
- **Feel** — particles (embers, leaves, hit sparks), screen shake, hurt flash, low-HP pulse, floating pickups, toasts, and fully synthesised WebAudio (chop, craft, growl, nightfall, win/lose stingers).

## Screenshots

All four are real renders of the game's own code (`game/src/shots.js` stages each scene through the same rules; `shots.json` lists the URLs).

1. `1-day.jpg` — day 1, chopping a pine by the lake, pack filling up.
2. `2-dusk.jpg` — dusk, camp built (fire, walls, workbench), craft panel open.
3. `3-night.jpg` — night 3, seven beasts ringing the firelight, a spike triggered.
4. `4-dawn.jpg` — dawn of day 8, victory over a large camp.

## Layout

```
main.ts                  hands the entry in (copies game/ + screenshots/, writes dossier.json)
serve.ts                 `node serve.ts` → http://localhost:8080 for local play
shots.json               the four screenshot scenes
vendor/makefun-game.ts   kit library, unchanged
game/
  index.html
  src/
    config.js            tuning, recipes, palette, fixed geography
    random.js            seeded RNG (mulberry32)
    world.js             generation, survival rules, crafting, building, enemy AI
    render.js            canvas drawing: terrain, firelight, HUD, panels, end screens
    input.js             keyboard + mouse
    audio.js             synthesised WebAudio effects
    shots.js             the four screenshot scenes
    main.js              boot, fixed-step loop, screens, headless self-test (?selftest=1)
```

## Self-test

`http://localhost:8080/?selftest=1` runs a scripted player through full games in the page and reports the result: the bot wins by surviving 7 nights, an idle player dies on night 1, and the run reports zero console errors. The same checks run headlessly in Node against `world.js` (see `BUILD_RESULT.md` in the trial notes).

## Design notes

The whole game is built around one sentence: **light is safety**. That makes the day/night cycle the core mechanic instead of decoration, and it makes the screenshots tell the story by themselves — bright gathering by the lake, a camp glowing at dusk, a ring of red eyes outside the firelight, dawn over a camp that held. Every system answers that sentence: gathering feeds crafting, crafting feeds building, building buys light, and light buys another morning.
