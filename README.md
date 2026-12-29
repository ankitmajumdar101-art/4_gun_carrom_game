# 4-Gun Rotational Shooter (Phase 3)

A browser-based, top-down 2D rotational shooting game built with **Phaser.js** and **Vite**. Phase 3 builds on Phase 1 and Phase 2 with progressive survival-time difficulty stages, slower interceptable enemy bombs, standardized aircraft colors, scoring with floating point popups, persistent `localStorage` high score, procedural Web Audio sound effects, and a persistent mute/unmute toggle.

## Technology Stack

- **Phaser.js** (`^3.90.0`) — 2D rendering, Arcade Physics, scaling, particles, and UI
- **Web Audio API** — procedural arcade sound effects (zero external audio assets)
- **JavaScript (ES6+ Modules)**
- **HTML5 & CSS3**
- **Vite** (`^6.2.0`) — development server and production bundler
- **Node.js & npm** — dependency management

No external image/audio assets, backend services, or UI frameworks are used.

## Installation & Running

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (default: `http://localhost:5173`).

Production build & preview:

```bash
npm run build
npm run preview
```

## Game Controls

| Action | Input |
| --- | --- |
| Rotate clockwise | `Right Arrow`, `Up Arrow`, or Mouse Scroll Up |
| Rotate anticlockwise | `Left Arrow`, `Down Arrow`, or Mouse Scroll Down |
| Fire volley (all unblocked barrels) | `Left Mouse Button`, `Right Mouse Button`, or `Enter` |
| Toggle sound effects | Click the `SFX` / `MUTE` button (top-right corner) |

- Holding an arrow key produces continuous, frame-rate-independent rotation.
- Mouse scrolling rotates incrementally (smoothed across each step).
- Holding a fire button does **not** auto-fire; each press/click fires one volley (minimum `200 ms` cooldown).
- While rotation is disabled, rotation inputs are ignored and **not** queued.
- Clicking the `SFX` / `MUTE` button does not trigger firing.

## Project Structure

```text
4_gun_carrom_game/
├── index.html
├── package.json
├── vite.config.js
├── README.md
├── public/
│   └── assets/
└── src/
    ├── main.js
    ├── style.css
    ├── config/
    │   ├── gameConfig.js
    │   ├── EnemyTypeConfig.js
    │   ├── BombConfig.js
    │   ├── DifficultyConfig.js
    │   └── ScoreConfig.js
    ├── scenes/
    │   └── GameScene.js
    ├── entities/
    │   ├── Turret.js
    │   ├── Bullet.js
    │   ├── EnemyAircraft.js
    │   └── EnemyBomb.js
    ├── systems/
    │   ├── InputSystem.js
    │   ├── BulletSystem.js
    │   ├── EnemySpawner.js
    │   ├── BombSystem.js
    │   ├── StatusEffectSystem.js
    │   ├── HealthSystem.js
    │   ├── DifficultySystem.js
    │   ├── ScoreSystem.js
    │   └── AudioSystem.js
    ├── ui/
    │   ├── HUD.js
    │   └── GameOverUI.js
    └── utils/
        └── MathUtils.js
```

## Progressive Difficulty Stages

Configured in `src/config/DifficultyConfig.js` and driven by active gameplay survival time (`MM:SS`):

| Stage | Name | Survival Time | Scout | Barrel Jammer | Rotation Disabler | Bullet Disruptor | Heavy Destroyer |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | **EASY** | 0–20 s | 100% | 0% | 0% | 0% | 0% |
| 2 | **BEGINNER** | 20–40 s | 75% | 25% | 0% | 0% | 0% |
| 3 | **MEDIUM** | 40–60 s | 60% | 25% | 15% | 0% | 0% |
| 4 | **HARD** | 60–90 s | 50% | 25% | 15% | 10% | 0% |
| 5 | **EXTREME** | 90 s+ | 45% | 20% | 15% | 15% | 5% |

- When a new stage unlocks, the next available spawn slot prioritizes introducing the newly unlocked aircraft without exceeding `maxActive` (`6`).
- Existing aircraft, bombs, health, score, and active status effects carry smoothly across stage transitions.
- A brief non-blocking stage notification banner appears for ~`2.2 s` accompanied by a short transition chime.

## Enemy Aircraft & Colours

Configured in `src/config/EnemyTypeConfig.js`:

| Enemy Type | Primary Colour | Hex | Silhouette | Speed (px/s) | Bomb Type | Cooldown |
| --- | --- | --- | --- | ---: | --- | ---: |
| **Scout Aircraft** | Silver grey | `#94A3B8` | Slim dart fuselage, narrow wings | 115–165 | None | — |
| **Barrel Jammer Aircraft** | Yellow | `#EAB308` | Boxy mechanical wings, clamp pods | 85–130 | `BARREL_JAM` | 3.5 s |
| **Rotation Disabler Aircraft** | Electric blue | `#0EA5E9` | Wide triangular delta wings | 90–140 | `ROTATION_DISABLE` | 4.0 s |
| **Bullet Disruptor Aircraft** | Purple | `#A855F7` | Angular asymmetric wings, coil nodes | 85–135 | `BULLET_DISRUPTION` | 4.5 s |
| **Heavy Destroyer Aircraft** | Red | `#EF4444` | Large quad-engine heavy bomber | 65–100 | `HEALTH_DAMAGE` | 6.0 s |

## Specialized Enemy Bombs & Speeds

Configured in `src/config/BombConfig.js` (reduced in Phase 3 for fair interception):

| Bomb Type | Speed | Lifetime | Effect | Damage |
| --- | ---: | ---: | --- | ---: |
| **`BARREL_JAM`** | `90 px/s` | `14 s` | Disables only the hit rotated firing mouth for `2.0 s` (body-only hits consume without jamming) | 0 |
| **`ROTATION_DISABLE`** | `80 px/s` | `16 s` | Locks arrow-key and wheel rotation for `2.0 s` (inputs ignored, angle preserved) | 0 |
| **`BULLET_DISRUPTION`** | `75 px/s` | `17 s` | Newly fired bullets weave in purple zigzag paths for `3.0 s` | 0 |
| **`HEALTH_DAMAGE`** | `60 px/s` | `20 s` | Strong explosion + red damage flash (slowest bomb) | 15–25 HP |

Player bullet speed remains `600 px/s`. Bullet-to-bomb interception runs **before** bomb-to-turret collisions within the same frame so neutralized bombs never damage the player or apply debuffs.

## Scoring & High Score

Configured in `src/config/ScoreConfig.js`:

| Event | Points |
| --- | ---: |
| Destroy Scout Aircraft | `+10` |
| Destroy Barrel Jammer Aircraft | `+20` |
| Destroy Rotation Disabler Aircraft | `+30` |
| Destroy Bullet Disruptor Aircraft | `+40` |
| Destroy Heavy Destroyer Aircraft | `+60` |
| Neutralize any enemy bomb | `+5` |

- Floating points popups rise and fade over `0.8 s` at the destruction/neutralization site.
- High score persists locally via `localStorage` (`four_gun_carrom_shooter_high_score_v1`) with graceful fallback if storage is unavailable.
- Game Over displays Final Score, High Score, Survival Time (`MM:SS`), Highest Stage Reached, and a **NEW HIGH SCORE** badge when beaten during the run.

## Audio System & Controls

- Implemented in `src/systems/AudioSystem.js` using procedural Web Audio API synthesis with a `DynamicsCompressorNode` limiter and per-sound cooldown throttling.
- Covers all 11 events: firing (once per volley, skipped when all barrels are blocked), enemy destruction (heavier for Heavy Destroyer), bomb release, bomb neutralization, barrel jam, rotation disable, bullet disruption, player damage, stage transition, game over, and restart.
- Initial master volume is `50%` (`GAME_CONFIG.audio.defaultMasterVolume`).
- Mute/unmute preference persists via `localStorage` (`four_gun_carrom_shooter_audio_muted_v1`).

## Known Limitations (Phase 3 Scope)

- No weapon upgrades, coins, shops, health recovery, shields, boss battles, online leaderboards, multiplayer, background music, accounts, or backend services are implemented yet.
- Graphics and sound effects are procedurally generated rather than external sprite/audio files.
- Holding a fire button intentionally does not auto-fire.
