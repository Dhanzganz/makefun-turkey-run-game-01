# Gobble Rush: The Great Turkey Escape

[![Competition](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01)
[![Rank](https://make.fun/badge/turkey-run-game-01/Dhanzganz/makefun-turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01)
[![Reward](https://make.fun/badge/turkey-run-game-01/Dhanzganz/makefun-turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01)

Thanksgiving dinner is off the menu — at least, if this turkey has anything to say about it. Gobble Rush is a fast 2D canvas runner where one very determined turkey bolts for freedom across 1,500 metres of farmyard, barn, and kitchen, with the farmer hot on its tail feathers the whole way. Leap hay bales, slide under swinging cleavers, snatch corn and pie for points, and chain pickups into combos — just don't get caught, because three hits and you're the main course.

Built for the [turkey-run-game-01 bounty on make.fun](https://make.fun/bounty/turkey-run-game-01).

## How to play

Run locally:

```
node serve.ts
```

Then open http://localhost:8080 in your browser and start running.

Controls:

- **Space / W / ↑** — jump (press again mid-air for a double jump)
- **↓** — slide under low obstacles
- **Shift** — dash for a burst of speed
- **P** — pause
- **R** — restart
- **M** — mute

Scoring: grab corn, feathers, and pie slices as you run. Consecutive pickups build a combo multiplier, so a clean streak is worth far more than playing it safe. You have 3 lives — every collision with an obstacle (or the farmer catching up) costs one.

## What's inside

- `game/` — the static game files (HTML, CSS, and JavaScript) that run entirely in the browser
- `main.ts` — the dossier builder that assembles the entry package
- `screenshots/` — screenshots of the game in action
