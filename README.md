# Bannerfall Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Jihuayz/bannerfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Jihuayz/bannerfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Six raiders are crossing the ford. Your four — Ser Bram the knight, Wren the archer, Odile the mage and Brother Ansel the cleric — hold the west bank. Units act in initiative order, terrain is the tactics, and every shot previews its hit chance, damage and counterattack before you commit. The map ends when one banner falls.

## How to play

| Control | Action |
| --- | --- |
| Click blue tile | Move the active unit (forest/hills cost 2) |
| Hover red enemy | Preview hit %, damage range, counterattack |
| Click red enemy | Attack (green ally = heal, for Ansel) |
| Arrows + Enter | Keyboard cursor, same as clicking |
| E | Wait / end this unit's turn |
| R / M | Restart battle / mute |

## Features

- A complete tactics battle: 11×8 grid, 4 player units with distinct moves and ranges (melee, 2–3 bow, splashing ember bolt, healing mace) against 6 raiders (brute, spearmen, bowmen, hexmother).
- Initiative turn order across the top, so you always see who acts next and can plan around the enemy bowmen.
- Terrain that decides fights: forest cover (−25% to be hit), hills (+1 range for bows and bolts, +10 hit), a fort (+3 defence), and a river that only crosses at the ford.
- Honest combat maths: damage previews with cover and counterattack shown, misses explained in the battle log, floating damage numbers, fallen markers.
- Raider AI that scores every reachable tile — finishing blows, focusing the wounded, liking cover, fearing counters — and advances on the ford when it has no shot.
- Synthesised WebAudio (bows, steel, hexfire, heal chimes, turn bells), no libraries, no network, no external assets.

## Run locally

```sh
node serve.ts --port=8080
```

Then open <http://localhost:8080>. Deterministic screenshot presets: `?shot=battle&seed=14`, `?shot=title`, `?shot=enemy`, `?shot=victory`.

## Code structure

| File | Job |
| --- | --- |
| `game/index.html` | Page + canvas |
| `game/src/world.js` | Ford map, terrain rules, unit classes and warbands |
| `game/src/main.js` | Initiative, movement, combat, counterattacks, raider AI, shot presets |
| `game/src/render.js` | Map, ranges, tokens, turn order, preview sidebar, overlays |
| `game/src/audio.js` | WebAudio synth sound board |
| `main.ts` | Builds `dossier.json` for make.fun |
| `serve.ts` | Local static server |

## License

MIT — see [LICENSE](LICENSE).

---

Built for the [best-turn-based-tactics-game-20261213-1600](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600) competition on make.fun.
