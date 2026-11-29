# Duel Arena — Bara vs Ombak

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/alfeindumalang/makefun-fighting-game-20261129/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/alfeindumalang/makefun-fighting-game-20261129/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

An original two-player fighting game for the make.fun best-two-player-fighting-game bounty. Two fighters share one screen and one keyboard in a dusk-lit arena ring: Bara, the ember fighter, against Ombak, the wave fighter. Best of 3 rounds, 60 seconds a round — first to two round wins takes the match.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests, no downloaded assets: every fighter is drawn with canvas shapes and every sound is a WebAudio oscillator beep.

## How to play

- **Player 1 — Bara:** A / D move, W jump, S block, F jab (fast, close), G kick (mid range), H special (30 meter)
- **Player 2 — Ombak:** arrow keys move / jump / block, K jab, L kick, ; (semicolon) special (30 meter)
- **Mouse:** click START DUEL, click a fighter mid-fight to throw their jab, click the pause button
- **Pause:** P or Esc — **Sound:** M

Jabs are quick but short, kicks reach further and hit harder, and the special fires a projectile across the whole ring once the meter is full. Landing hits builds meter; blocking soaks most of a hit but not all of it. A round ends by knockout or when the clock runs out (higher health wins); a drawn round is replayed.

## Layout

- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library
- `game/` — the playable game as static files (`index.html` + ES modules)
- `game/src/` — one file per job: `config` (tuning, moves, palette), `world` (rules, combat, rounds), `render` (all drawing), `input` (keyboard and pointer), `sound` (synthesised sounds), `shots` (the screenshot scenes), `main` (boot and the game loop), `random` (seeded RNG)
- `screenshots/` — four real renders of the game's own code
- `vendor/makefun-game.ts` — the kit's library, copied unchanged

## License

MIT — see `LICENSE`.
