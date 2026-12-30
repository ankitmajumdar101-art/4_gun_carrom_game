# 4-Gun Rotational Shooter (Phase 4)

A browser-based, top-down 2D rotational shooting game built with **Phaser.js** and **Vite**. Phase 4 builds on Phases 1–3 by adding **six rare non-attacking RGB power-up aircraft** that grant instant or timed player powers when destroyed, bringing the total to **11 distinct aircraft types** (5 normal enemies + 6 special power-up aircraft).

## Technology Stack

- **Phaser.js** (`^3.90.0`) — 2D rendering, Arcade Physics, scaling, particles, and UI
- **Web Audio API** — procedural arcade sound effects (zero external audio assets)
- **JavaScript (ES6+ Modules)**
- **HTML5 & CSS3**
- **Vite** (`^6.2.0`) — development server and production bundler
- **Node.js & npm** — dependency management

## Installation & Running

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (default: `http://localhost:5173`).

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
| Toggle sound effects | Click `SFX` / `MUTE` button (top-right corner) |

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
    │   ├── ScoreConfig.js
    │   └── PowerUpConfig.js
    ├── scenes/
    │   └── GameScene.js
    ├── entities/
    │   ├── Turret.js
    │   ├── Bullet.js
    │   ├── EnemyAircraft.js
    │   ├── EnemyBomb.js
    │   └── PowerUpAircraft.js
    ├── systems/
    │   ├── InputSystem.js
    │   ├── BulletSystem.js
    │   ├── EnemySpawner.js
    │   ├── BombSystem.js
    │   ├── StatusEffectSystem.js
    │   ├── HealthSystem.js
    │   ├── DifficultySystem.js
    │   ├── ScoreSystem.js
    │   ├── PowerUpSystem.js
    │   ├── PowerUpSpawner.js
    │   └── AudioSystem.js
    ├── ui/
    │   ├── HUD.js
    │   ├── PowerUpHUD.js
    │   └── GameOverUI.js
    └── utils/
        └── MathUtils.js
```

## Special RGB Power-Up Aircraft (Phase 4)

Configured in `src/config/PowerUpConfig.js` and spawned independently by `src/systems/PowerUpSpawner.js`:

- **Movement speed:** `40–60 px/s` (slower than normal enemies, unaffected by Time Slow)
- **First eligible spawn:** `15 s` after gameplay starts
- **Subsequent interval:** Random `15–25 s`
- **Max simultaneous active:** `1` (does not consume normal enemy spawn limits or alter difficulty progression)
- **Selection:** Equal weighted random selection across all six types
- **Visual design:** Six unique futuristic silhouettes with pre-generated additive outline layers smoothly HSV-cycling through rainbow RGB colours, plus a consistent coloured power symbol
- **Rules:** Non-attacking, one-hit destructible by normal/disrupted/Multi-Shot bullets, grant no destruction points, and grant no power if they escape un-destroyed

| Aircraft | Symbol | Colour | Power | Duration / Value | Effect |
| --- | :---: | --- | --- | ---: | --- |
| **Repair Aircraft** | `+` | Green `#22C55E` | Health Recovery | Instant `+25 HP` | Clamped to `100 HP`; never revives; shows actual restored HP; keeps negative effects |
| **Shield Aircraft** | `◈` | Cyan `#22D3EE` | Protective Shield | `10 s` | Cyan energy dome neutralizes all incoming bombs (no damage, no new debuffs, no interception points); existing debuffs expire normally |
| **Rapid Fire Aircraft** | `⚡` | Orange `#F97316` | Rapid Fire | `10 s` | Firing cooldown multiplier `0.4` (`200 ms → 80 ms`); manual firing & blocked barrels preserved |
| **Multi-Shot Aircraft** | `⫶` | Purple `#A855F7` | Triple Shot | `8 s` | `3` bullets per unblocked mouth (`-12°`, `0°`, `+12°`); combines with Bullet Disruption & Rapid Fire |
| **Freeze Aircraft** | `❄` | Ice blue `#38BDF8` | Time Slow | `8 s` | `0.5×` movement speed for existing and newly spawned normal enemies & bombs; turret, player bullets, power-ups & timers unaffected |
| **Bonus Aircraft** | `×2` | Gold `#FACC15` | Double Score | `15 s` | `2×` points on enemy destructions & bullet bomb interceptions; golden `×2` HUD badge & doubled floating popups |

### Compatibility & Stacking
- Different powers can be active simultaneously and expire independently using active gameplay time.
- Re-collecting an active timed power **refreshes** its duration without stacking strength (no `4×` score, `0.16×` cooldown, or extra bullets).
- The bullet pool is expanded (`120` initial / `360` max) to support **Rapid Fire + Triple Shot** simultaneously without exhaustion.
- **ACTIVE POWER-UPS** HUD cards stack cleanly in the bottom-left corner with icon, name, remaining seconds, and countdown progress bar. Power notifications appear briefly at bottom-center without pausing gameplay.

## Normal Enemy Aircraft & Difficulty Stages

Configured in `src/config/EnemyTypeConfig.js` and `src/config/DifficultyConfig.js`:

| Stage | Name | Time | Scout (`#94A3B8`) | Barrel Jammer (`#EAB308`) | Rotation Disabler (`#0EA5E9`) | Bullet Disruptor (`#A855F7`) | Heavy Destroyer (`#EF4444`) |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | **EASY** | 0–20 s | 100% | 0% | 0% | 0% | 0% |
| 2 | **BEGINNER** | 20–40 s | 75% | 25% | 0% | 0% | 0% |
| 3 | **MEDIUM** | 40–60 s | 60% | 25% | 15% | 0% | 0% |
| 4 | **HARD** | 60–90 s | 50% | 25% | 15% | 10% | 0% |
| 5 | **EXTREME** | 90 s+ | 45% | 20% | 15% | 15% | 5% |

## Enemy Bomb Speeds & Scoring

| Bomb Type | Speed | Effect | Damage |
| --- | ---: | --- | ---: |
| **`BARREL_JAM`** | `90 px/s` | Blocks hit rotated barrel (`2 s`) | 0 |
| **`ROTATION_DISABLE`** | `80 px/s` | Locks rotation (`2 s`) | 0 |
| **`BULLET_DISRUPTION`** | `75 px/s` | Zigzag bullets (`3 s`) | 0 |
| **`HEALTH_DAMAGE`** | `60 px/s` | Heavy impact blast | 15–25 HP |

Scoring (`src/config/ScoreConfig.js`, doubled during **Double Score**): Scout `+10`, Barrel Jammer `+20`, Rotation Disabler `+30`, Bullet Disruptor `+40`, Heavy Destroyer `+60`, Bomb neutralization `+5`. High score and audio mute preference persist via `localStorage`.

## Audio System

`src/systems/AudioSystem.js` synthesizes all arcade SFX procedurally via Web Audio API (`50%` default master volume, compressor limiter, repeat throttling, persistent mute button). Phase 4 adds special aircraft destruction, tailored per-power acquisition chimes, shield impact, and power expiration sounds.

## Known Limitations (Phase 4 Scope)

- No power-up inventory, manual activation buttons, shops, coins, permanent upgrades, boss battles, multiplayer, background music, accounts, or backend services are implemented yet.
- Graphics and audio are procedurally generated rather than external sprite/audio files.
- Holding a fire button intentionally does not auto-fire.
